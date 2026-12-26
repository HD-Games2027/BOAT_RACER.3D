// ===== モーター音の元（MTN）：回転数の計算と、音の波形づくり =====
// 画面・WebAudio に依存しない単独のモジュール（node でも動く）。世界は読むだけで、走りには影響しない。鳴らすのは motor_snd.js
//  ・モーター：公式の「LEVEL.2 モーターのスペック」＝水冷・直列2気筒・2サイクル・396.9cc・31馬力。全開の回転数 6,600rpm はヤマト302型の説明書の値（331型の値は見つかっていない）
//  ・2サイクルの2気筒は1回転に2回燃える → 音の高さ＝回転数÷60×2。6,600rpm で 220Hz
//  ・回転数は、物理（phys.js）の推力から逆に解く。ペラの推力 T ＝ A·n² − B·n·u（n 回転/秒・u 前の速さ。ピッチが固定のペラの、いちばん単純な式）
//    A・B は、止まって全開のとき（回転が pLow 倍までしか上がらない。phys.js と同じ仮定）と、最高速で全開のとき（N1）に合う値。ほかに調整の係数はない
//  ・ペラが空気を噛む・泡の中：水をつかめない分だけ負荷が抜け、同じ推力の式で回転が跳ね上がる
var MTN = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, _PH = rq ? rq('./phys.js') : PH, _U = rq ? rq('./util.js') : UTL;
  var P = _PH.P, TAU = 2 * Math.PI;
  var K = {
    N1: 110,          // 最高速で全開の回転 [回転/秒]（6,600rpm）
    IDLE: 20,         // いちばん遅い回転 [回転/秒]（1,200rpm。仮）
    MAX: 125,         // 空回りの上限 [回転/秒]（7,500rpm。仮。302型の説明書は8,000rpmを超えないこと、としている）
    FS: 32000, N: 32768, // 波形の標本の数/秒・1本の長さ（約1秒。FFT のため2の累乗）
    // 音色の目標：帯域 [Hz] の境目と、それぞれの強さ [dB]。録音の実測の平均（2サイクル2気筒の車 freesound 412819・2サイクル3.5馬力の船外機 564422。どちらも CC0。音そのものは使っていない）
    BAND: [100, 160, 250, 400, 630, 1000, 1600, 2500, 4000, 6300, 10000], LEV: [-15, -9.5, -9.5, -6, -7.5, -10.5, -10.5, -13, -15, -21],
    NOISE: 0.5,       // 雑音（ガスの乱れ・水）の割合。同じ録音の「音と雑音の比」2〜5dB は回転が動いている間の値なので、それより澄んだ側。一定の回転で、できあがりは 0.4〜4kHz で約8〜18dB
    RPM: [24, 42, 62, 84, 110],   // 自分の艇の波形を作っておく回転 [回転/秒]。間は隣どうしを混ぜる
    RPMF: [30, 66, 110]           // ほかの艇
  };
  var A = _PH.thrust(0) / Math.pow(K.N1 * P.pLow, 2), B = (A * K.N1 * K.N1 - _PH.thrust(P.vTop)) / (K.N1 * P.vTop);
  // 艇の状態 S → { n 回転/秒, load 燃やしている量 0〜1 }。転覆したらモーターは止まる
  function engine(S, o) {
    o = o || {}; if (S.cap) { o.n = o.load = 0; return o; }
    var u = Math.max(0, S.u), m = S.mW || 1, vn = 1 - (1 - Math.min(1, (S.vnt || 0) * m)) * (1 - (S.sv || 0)), c = S.wvCapNow == null ? 1 : S.wvCapNow;
    var grip = (1 - P.wvVentT * vn) * (1 - m * (1 - Math.pow(c, P.capN)) * Math.min(1, u / P.capU));   // 水をつかめている割合（phys.js の推力の減り方と同じ）
    var T = _PH.thrust(u) * S.thr / Math.max(0.3, grip);
    o.n = _U.clamp((B * u + Math.sqrt(B * B * u * u + 4 * A * T)) / (2 * A), K.IDLE, K.MAX); o.load = _U.clamp(S.thr, 0, 1); return o;
  }

  // ---- 波形 ----
  function lp(f) { var a = 1 - Math.exp(-TAU * f / K.FS), y = 0; return function (x) { return y += a * (x - y); }; }
  function hp(f) { var l = lp(f); return function (x) { return x - l(x); }; }
  function ring(f, q) { // 共鳴（金属の鳴り・吸気の箱）
    var w = TAU * f / K.FS, r = Math.exp(-w / (2 * q)), a1 = 2 * r * Math.cos(w), a2 = -r * r, g = 1 - r, y1 = 0, y2 = 0;
    return function (x) { var y = g * x + a1 * y1 + a2 * y2; y2 = y1; y1 = y; return y; };
  }
  function pipe(L, c, k, f) { // 排気管：開いた端で逆さに跳ね返る圧力の波（長さ L m・音速 c m/s・跳ね返り k・高い音ほど弱い f Hz）
    var d = Math.max(1, Math.round(2 * L / c * K.FS)), b = new Float32Array(d), i = 0, l = lp(f);
    return function (x) { var y = x - k * l(b[i]); b[i] = y; if (++i === d) i = 0; return y; };
  }
  // 複素FFT（長さ2の累乗）。inv＝逆変換（割り算なし）
  function fft(re, im, inv) {
    var n = re.length, i, j = 0, k, L, t;
    for (i = 1; i < n; i++) { k = n >> 1; for (; j & k; k >>= 1) j ^= k; j ^= k; if (i < j) { t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (L = 2; L <= n; L <<= 1) { var a = (inv ? 1 : -1) * TAU / L, h = L >> 1; for (k = 0; k < h; k++) { var c = Math.cos(a * k), s = Math.sin(a * k); for (i = k; i < n; i += L) { var m = i + h, x = re[m] * c - im[m] * s, y = re[m] * s + im[m] * c; re[m] = re[i] - x; im[m] = im[i] - y; re[i] += x; im[i] += y; } } }
  }
  // 音色合わせ：帯域ごとの強さが K.LEV になるよう、なめらかな山谷を掛ける（±20dB まで）。輪になった波形のまま掛けるので、つなぎ目はできない
  function shape(x, dull) {
    var N = x.length, re = Float64Array.from(x), im = new Float64Array(N), B = K.BAND, m = K.LEV.length, G = [], C = [], b, i, df = K.FS / N;
    fft(re, im);
    for (b = 0; b < m; b++) { var p = 1e-9; for (i = Math.ceil(B[b] / df); i < B[b + 1] / df; i++) p += re[i] * re[i] + im[i] * im[i]; C[b] = Math.log(Math.sqrt(B[b] * B[b + 1])); G[b] = K.LEV[b] - (b > 4 ? dull : 0) - 10 * Math.log10(p); }
    var avg = G.reduce(function (a, q) { return a + q; }, 0) / m; b = 0;
    for (i = 0; i <= N / 2; i++) {
      var l = Math.log(Math.max(1, i * df)); while (b < m - 2 && l > C[b + 1]) b++;
      var q = _U.clamp((l - C[b]) / (C[b + 1] - C[b]), 0, 1), g = Math.pow(10, _U.clamp(G[b] + (G[b + 1] - G[b]) * q - avg, -20, 20) / 20); if (i * df < 100) g *= i * df < 40 ? 0 : i * df / 100;
      re[i] *= g; im[i] *= g; if (i && i < N / 2) { re[N - i] *= g; im[N - i] *= g; }
    }
    fft(re, im, true); for (i = 0; i < N; i++) x[i] = re[i];
  }
  // 1本作る。n 回転/秒・load 燃やす量・far ほかの艇（外で聞く音）か。ちょうど整数回転なので、つなぎ目なしで繰り返せる
  function wave(n, load, far) {
    var N = K.N, rev = Math.round(n * N / K.FS), out = new Float32Array(N), am = new Float32Array(N), g = _U.rng(Math.round(n * 1000 + load * 100 + (far ? 7 : 0))), i, k, c;
    function nrm() { return Math.sqrt(-2 * Math.log(1 - g())) * Math.cos(TAU * g()); }
    // 1回ごとの燃え方：全開ではそろい、絞ると燃え残りで弱い回・抜ける回が混じる（2サイクルの「ばらつき」）。抜けた次は強い
    var pw = [[], []], miss = 0.45 * Math.pow(1 - load, 2), sd = 0.12 + 0.18 * (1 - load);
    for (c = 0; c < 2; c++) for (k = 0; k < rev; k++) { var pv = k ? pw[c][k - 1] : 1; pw[c][k] = g() < miss ? 0.15 : (0.35 + 0.65 * load) * Math.max(0.2, 1 + sd * nrm()) * (pv < 0.2 ? 1.35 : 1) * (c ? 0.82 : 1); }
    var nz = new Float32Array(N); for (i = 0; i < N; i++) nz[i] = g() * 2 - 1;
    var ex = [pipe(0.40, 520, 0.62, 3500), pipe(0.43, 520, 0.62, 3500)], ex2 = pipe(0.75, 480, 0.45, 1500), wet = lp(far ? 2600 : 1700), wet2 = lp(far ? 5200 : 3400);
    var box = ring(430, 3), inH = hp(180), bl = [ring(950, 9), ring(1720, 12), ring(2650, 14)], dc = hp(45), nl = lp(3800), wEx = far ? 1 : 0.8, wIn = far ? 0.35 : 0.75, wBl = far ? 0.25 : 0.6;
    var KN = [1, 0.7, 0.5];
    for (var pass = 0; pass < 2; pass++) for (i = 0; i < N; i++) { // 1周目で管の中の波を落ち着かせ、2周目を使う
      var ph = i / N * rev, e = 0, s = 0, kn = 0, nn = nl(nz[i]);
      for (c = 0; c < 2; c++) {
        var q = ph + c * 0.5, r = Math.floor(q), th = (q - r) * 360, a = pw[c][r % rev]; // th：上死点からの角度
        // 排気：95°で口が開いて一気に抜け、掃気の間も少し流れ、265°で閉じる
        if (th > 95 && th < 265) { var y = th - 95, f = a * ((1 - Math.exp(-y / 4)) * Math.exp(-y / 24) + 0.12 * Math.sin(Math.PI * y / 170)); e += ex[c](f * (1 + 0.35 * nn)); } else e += ex[c](0);
        // 吸気：上死点の前後60°、クランク室が吸う
        var z = th > 180 ? th - 360 : th; if (Math.abs(z) < 60) { var h = Math.cos(z * 1.5 * Math.PI / 180); s -= (0.4 + 0.6 * load) * h * h * (1 + 0.5 * nn) * (c ? 0.93 : 1); }
        // 燃えた瞬間の、シリンダーの鳴り
        if (th < 14) kn += a * Math.exp(-th / 5);
      }
      var m = bl[0](kn) * KN[0] + bl[1](kn) * KN[1] + bl[2](kn) * KN[2], E = ex2(e); E = 0.65 * wet(E) + 0.35 * wet2(E);   // 排気は水の中と脚を通って出るので、高い音が弱い
      var v = dc(wEx * E + wIn * (0.8 * inH(s) + 2.2 * box(inH(s))) + wBl * 6 * m);
      if (pass) { out[i] = v; am[i] = 0.35 + Math.min(2, Math.abs(e) + 0.6 * Math.abs(s)); }
    }
    // ガスが流れている間だけ強くなる雑音を足し（シューという音）、録音の音色に合わせる
    shape(out, 0); var e1 = 0, e2 = 0; for (i = 0; i < N; i++) { nz[i] *= am[i]; } shape(nz, 0); for (i = 0; i < N; i++) { e1 += out[i] * out[i]; e2 += nz[i] * nz[i]; }
    e2 = K.NOISE * Math.sqrt(e1 / e2); for (i = 0; i < N; i++) out[i] += nz[i] * e2; shape(out, (1 - load) * 5);
    var sum = 0, pk = 0; for (i = 0; i < N; i++) sum += out[i] * out[i]; sum = 0.16 / Math.sqrt(sum / N); for (i = 0; i < N; i++) { out[i] *= sum; pk = Math.max(pk, Math.abs(out[i])); }
    return { d: out, n: rev / N * K.FS, pk: pk };
  }
  // 音の大きさ 0〜1。燃やす量と回転の両方で大きくなる（音の圧力は1回の燃え方、エネルギーは1秒の回数に比例）
  function loud(n, load) { return n <= 0 ? 0 : Math.sqrt(n / K.N1) * (0.3 + 0.7 * load); }
  // 混ぜ方：回転 n が、作っておいた回転の表 R のどこにあるか。w に重み（合計1）を入れる
  function mix(R, n, w) {
    var j = 0, L = R.length; while (j < L - 2 && n > R[j + 1]) j++; var x = _U.clamp((n - R[j]) / (R[j + 1] - R[j]), 0, 1);
    for (var i = 0; i < L; i++) w[i] = i === j ? 1 - x : i === j + 1 ? x : 0; return w;
  }
  return { K: K, A: A, B: B, engine: engine, wave: wave, loud: loud, mix: mix };
})();
if (typeof module !== 'undefined') module.exports = MTN;
