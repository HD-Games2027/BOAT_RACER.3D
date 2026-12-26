// ===== 選手の能力（SKL）：スタート・スタミナ・ターン・ペラ調整・モーター整備を、操作と物理の値に直す（48回目） =====
// 画面に依存しない単独のモジュール（node・Worker でも動く）。能力は各1〜100・級ごとの合計・効き方の考え方は2D版（02_course_gen・03_tune_stb・08a_career_core）と同じ。性格と得意戦法は能力とは別
//  ・スタート start：自動の艇の狙いのST（平均は能力、ばらつきは性格）。手動の艇では「起こす目安」のST
//  ・ターン turn（とペラの回り足）：切り始めの時刻の読みのずれ。早すぎるとマークに寄って大きく損をするので、ずれの大きい選手ほど余裕を取って遅く切る（1m遅れで約0.11秒の損）。体重移動の速さ・量にも効く。52回目：回頭の軽さ（53回目：後ろへ乗る量 X0・X1）とペラの噛みにくさ（VA）にも効く＝手動の艇にも差が出る
//  ・スタミナ stam：残り体力。30ならふつうに3周してちょうど0。0に近づくと、ずれが増え・体重移動が弱り・体を伏せていられず最高速が3%落ちる。当てられたときの体のずれにも効く
//  ・ペラ調整 prop：腕の15%分（回り足）と、60からのペラ職人（得意戦法の足に最大+4）。モーター整備 maint：60からのモーター職人（いちばん弱い項目に最大+4）
// 判断力は能力にしない（先読みは全員同じ）
var SKL = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, _PH = rq ? rq('./phys.js') : PH, _MO = rq ? rq('./motor.js') : MOT;
  var KEYS = ['start', 'stam', 'turn', 'prop', 'maint'], NAME = { start: 'スタート', stam: 'スタミナ', turn: 'ターン', prop: 'ペラ', maint: '整備' };
  var TOTAL = { A1: 400, A2: 300, B1: 250, B2: 200 }, QUOTA = [['A1', 96], ['A2', 96], ['B1', 192], ['B2', 48]];   // 級ごとの能力の合計・人数（2D版）
  var K = {
    SPREAD: 0.2, MIN: 5,   // 63回目：旋回が大きくなって腕の差が1艇3周で約2倍（80→40で2.6秒）に広がったので、TS1・TS0（0.042・0.152→）と X0・X1（0.02・0.2175→）を縮めて約1.5秒に戻した。腕80の値は同じ
    ST: [[0, 0.300], [50, 0.200], [80, 0.150], [100, 0.100]],   // 平均ST（2D版の指定。間は直線）
    ST_P0: 0.2, ST_P1: 0.6,           // STのばらつき：平均の ±(P0＋P1×性格)
    F0: 0.002, F1: 0.006, FP: 0.6,    // フライングの確率：F0＋F1×(1−スタート)、強気はさらに最大 FP 倍増し
    TS1: 0.05125, TS0: 0.115,            // 切り始めの読みのずれ（標準偏差）[s]：腕100・腕0。間は直線。52回目：0.02・0.24→0.048・0.128（腕80はほぼ同じ0.064。差の一部を回頭の軽さに移し、1艇の自動3周で能力80→40の差は1.52→1.51秒と同じ）。1艇・3周の実測で、腕40点の差が約1.7秒（伸び18点＝1.25秒）。級を混ぜた100レースで、着順への効きは機力69%・選手31%（2D版の配分は約7：3）
    TM: 1.5, TZ: 2.5,                 // 遅らせる余裕（ずれの何倍か）・ずれの上限（標準偏差の何倍まで）
    A0: 0.8,                          // 52回目：この腕（A1級の平均）で、下の2つの差は0
    X0: 0.1, X1: 0.1975,               // 54回目：0.05・0.21→0.02・0.2175（TS1・TS0 も 0.048・0.128 から広げた。傾きの直しで腕の差が1艇3周で1.30→0.89秒に縮んだ分を戻す。腕80の値は同じ）。53回目：ターンで後ろへ乗れる量 [m]：腕0・腕100（腕80で0.178＝BODY.K.XR）。艇首が軽くなって向きが変わりやすい（body.js）
    VA: 2,                            // ペラが空気を噛み始める角の差 [°]：VA×(腕−A0)。上手いほど、握ったまま深く切っても噛みにくい
    TQ: 0.82,                         // 腕＝ターン×TQ＋ペラ×(1−TQ)（2D版の 70：15）
    Y1: 1, Y0: 0.5, T0: 2,            // 体重移動の量（腕0で半分）・遅れ（腕0で2倍）
    H0: 1.2, H1: 0.6,                 // 当てられたときの体のずれ：H0−H1×スタミナ（2D版のダンプの耐性）
    RUN: 20, TURN: 10, HIT: 1.5, LEN: 2026, HJ: 300,   // 体力の減り：3周の直線で RUN・ターン6回で TURN・接触1回で HIT（撃力 HJ N·s 以上）
    TI: 3, TI_S: 1.45, TI_Y: 0.6, TI_V: 0.03,          // 疲れ：残り TI から効き始める・ずれの倍率・体重移動の倍率・最高速の低下
    CR: 60, PC: 4, MC: 4              // 職人が効き始める能力・上乗せの最大（モーター値の点）
  };
  var SPLIT = { sen: { burst: 1 }, makuri: { start: 1 }, sashi: { burst: 0.5, turn: 0.5 } };   // ペラ職人の配分（逃げ＝出足、まくり＝伸び、差し＝出足と回り足）
  var clamp = (rq ? rq('./util.js') : UTL).clamp;
  function sum(ab) { return KEYS.reduce(function (s, k) { return s + ab[k]; }, 0); }
  // 合計 total を5つに配る（平均の±spread でばらつかせ、合計をぴったり合わせる）
  function gen(r, total, spread) {
    var m = total / 5, sp = spread == null ? K.SPREAD : spread, v = KEYS.map(function () { return m * (1 + (r() * 2 - 1) * sp); }), s = v.reduce(function (a, b) { return a + b; }, 0), g = 0;
    var a = v.map(function (x) { return clamp(Math.round(x * total / s), K.MIN, 100); }), d = total - a.reduce(function (p, q) { return p + q; }, 0);
    while (d && g++ < 5000) { var i = Math.floor(r() * 5); if (d > 0 && a[i] < 100) { a[i]++; d--; } else if (d < 0 && a[i] > K.MIN) { a[i]--; d++; } }
    var o = {}; KEYS.forEach(function (k, j) { o[k] = a[j]; }); return o;
  }
  // 級の選手を1人。cls='mix' なら人数の割合で級を引く
  function byClass(r, cls) {
    if (!TOTAL[cls]) { var x = r() * 432, i = 0; while (i < 3 && x >= QUOTA[i][1]) x -= QUOTA[i++][1]; cls = QUOTA[i][0]; }
    var a = gen(r, TOTAL[cls]); a.cls = cls; return a;
  }
  function craft(v) { return clamp((v - K.CR) / (100 - K.CR), 0, 1); }
  // 整備とペラ職人を足したモーター（3項目のコピー）
  function tune(m, ab, tac) {
    if (!m || !ab) return m; var o = {}, k, w = _MO.KEYS[0], sp = SPLIT[tac] || SPLIT.sen; for (k in m) o[k] = m[k];
    _MO.KEYS.forEach(function (q) { if (m[q] < m[w]) w = q; });
    o[w] += K.MC * craft(ab.maint); for (k in sp) if (k !== 'turn') o[k] += K.PC * craft(ab.prop) * sp[k];
    return o;
  }
  // 腕 0〜1。69回目：年間キャリア用の値（なければ前と同じ）。ab.mw＝回り足（ターン能力の点に足す）、ab.st0＝走る前の体力（1日2走の2走目）
  function arm(ab, tac) { var sp = SPLIT[tac] || SPLIT.sen; return clamp((K.TQ * (ab.turn + (ab.mw || 0) + (sp.turn ? K.PC * craft(ab.prop) * sp.turn : 0)) + (1 - K.TQ) * ab.prop) / 100, 0, 1); }
  function stMean(a) { a = clamp(a, 0, 100); for (var i = 1; i < K.ST.length; i++) { var p = K.ST[i - 1], q = K.ST[i]; if (a <= q[0]) return p[1] + (q[1] - p[1]) * (a - p[0]) / (q[0] - p[0]); } return K.ST[K.ST.length - 1][1]; }
  // 自動の艇の狙いのST。u1〜u3＝0〜1の乱数、pers＝性格 0〜1
  function aim(ab, pers, u1, u2, u3) {
    if (u1 < (K.F0 + K.F1 * (1 - ab.start / 100)) * (1 + K.FP * Math.max(0, pers - 0.5) * 2)) return -(0.01 + 0.04 * u2);
    return Math.max(0, stMean(ab.start) * (1 + (u3 * 2 - 1) * (K.ST_P0 + K.ST_P1 * pers)));
  }
  // 艇 b に能力を付ける（b.S・b.ab ができたあと）。ab が null なら全艇同じ腕（47回目と同じ動き）
  function fit(b, tac) {
    var S = b.S, ab = b.ab; if (!ab) { b.sk = null; S.mY = S.mT = S.mH = 1; S.mX = null; S.vA = 0; return; }
    var a = arm(ab, tac); b.sk = { arm: a, stam: ab.st0 == null ? ab.stam : ab.st0, f: 0, mN: S.mN, sg: K.TS0 + (K.TS1 - K.TS0) * a, y: K.Y0 + (K.Y1 - K.Y0) * a, x: K.X0 + (K.X1 - K.X0) * a };
    S.mY = b.sk.y; S.mT = K.T0 + (1 - K.T0) * a; S.mH = K.H0 - K.H1 * ab.stam / 100; S.mX = b.sk.x; S.vA = K.VA * (a - K.A0);
  }
  var tv = null;
  // 1コマごとの体力の減り。S.r＝回頭・速さから数えるので、手動でも自動でも同じ
  function tick(b, h) {
    var q = b.sk; if (!q) return; var S = b.S;
    q.stam = Math.max(0, q.stam - (K.RUN * Math.abs(S.u) / K.LEN + K.TURN * Math.abs(S.r) / (6 * Math.PI)) * h);
    var f = clamp(1 - q.stam / K.TI, 0, 1); if (f === q.f) return; q.f = f;
    if (tv == null) { var v = _PH.P.vTop; tv = 1 - _PH.needAt(v * (1 - K.TI_V)) / _PH.needAt(v); }
    S.mY = q.y * (1 + (K.TI_Y - 1) * f); S.mX = q.x * (1 + (K.TI_Y - 1) * f); S.mN = q.mN * (1 - tv * f);
  }
  function hit(b, J) { if (b.sk) b.sk.stam = Math.max(0, b.sk.stam - K.HIT * Math.min(1, J / K.HJ)); }
  var rnd = (rq ? rq('./util.js') : UTL).rnd;
  // k個目のターンで切り遅れる時間 [s]（0以上）。同じ艇・同じターンなら同じ値
  function mean(b) { var q = b.sk; return q ? q.sg * (1 + (K.TI_S - 1) * q.f) * K.TM : 0; }   // 65回目：切り遅れの平均（ずれを見込んで、いつも取る余裕）[s]
  function late(b, A) {
    var q = b.sk; if (!q) return 0;
    if (A.erK !== A.k) { var s = (A.seed || 1) * 0.731 + b.fr * 17.3 + A.k * 5.77; A.erK = A.k; A.erZ = clamp(Math.sqrt(-2 * Math.log(Math.max(1e-9, rnd(s)))) * Math.cos(2 * Math.PI * rnd(s + 0.37)), -K.TZ, K.TZ); }
    return Math.max(0, q.sg * (1 + (K.TI_S - 1) * q.f) * (K.TM + A.erZ));
  }
  return { K: K, KEYS: KEYS, NAME: NAME, sum: sum, gen: gen, byClass: byClass, tune: tune, arm: arm, stMean: stMean, aim: aim, fit: fit, tick: tick, hit: hit, late: late, mean: mean };
})();
if (typeof module !== 'undefined') module.exports = SKL;
