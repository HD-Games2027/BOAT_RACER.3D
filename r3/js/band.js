// ===== 事故のときに通る線（BAND） 182回目 → 211回目で「この線より外ならどこでもよい」に =====
// 画面に依存しない単独のモジュール（node・Worker でも動く）。転覆艇から余裕をとった内側の線を1本決める。CPU（wreck.js）・反則（race.js）・絵（band_draw.js）が同じ線を使う
//  ・線は、マークから同じ距離のまま（直線ではまっすぐ、ターンでは円）。途中で外へ振ったり内へ戻したりしない（ユーザーの指摘 2026-12-30）
//  ・座標：s＝コース上の進み [m]（race.js の sAt と同じ）、d＝直線では中央の線から、ターンではマークからの距離 [m]
//  ・現実の決まり：事故艇・救助艇の外側を、安全な間隔をとって通る。「内」の指示灯がついたときだけ内側（外に安全な幅がないとき）
var BAND = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, _C = null;
  function crs() { return _C || (_C = rq ? rq('./course.js') : CRS); }
  var K = {
    GAP: 8, GIN: 5, W: 14,    // 外を通すときの、転覆艇と線の間（艇3つ分。ユーザー決定「ギリギリではなく、余裕を持って」）・内を通すときの間・線の外に要る水面の幅 [m]
    C0: 60, TE: 25, C1: 12, PRE: 50, PRF: 60,   // 線の始まり：転覆艇の手前 C0 m。転覆艇がターンの中か、出口のすぐ先（EX）なら、そのマークの TE m 手前。終わり：転覆艇の先 C1 m。PRE＝線の始まりのこの手前から、終わりまで、全艇を約30km/hに抑える（80km/hからレバーを抜いて30km/hに落ちるまでが約50m）。そのまた手前 PRF m では、減速する前の艇へ追突しないように間をあける
    D0: 4, LIM: 75, EDGE: 8,  // 線のいちばん内・これより外には置かない・スタンドや向こう岸からあける間 [m]
    EX: 95, CS: 40, EXR: 70,                   // ターンの出口からこの距離までの転覆艇は「出口のすぐ先」 [m]。それより先でも、出口から EXR m は外へ寄る余地を残して線を短くする（いちばん短くて CS m。30km/hではターンの出口からすぐに外へ寄れない）
    R0: 12,                   // 進みの数え方のマークの半径（race.js・course.js と同じ） [m]
    CN: 6, TB: [0.2, 0.35, 0.5, 0.7],   // 岸が近いとき：外へ寄せ終える、転覆艇の手前の進み [m]・外へ開く向き（マークのまわりの円に対する傾き。0.7＝35°）。間に合ういちばんゆるい向きを使う
    IN0: 5,                   // 内を通すときの線の内のふち [m]
    TOL: 3, T: .8, PUSH: 1.5   // はみ出しとみなす量 [m]・続いた時間 [s]・当てられてからこの間は取らない [s]
  };
  function dOf(x, z) { var c = crs(), m = x > c.M1.x ? c.M1 : x < c.M2.x ? c.M2 : null; return m ? Math.hypot(x - m.x, z - m.z) : Math.abs(z); }
  // 横 d の向きに測った、スタンド・向こう岸まで [m]。ターンの中の d はマークからの向きなので、斜めの岸（変形コース）ではその向きで岸に届く所まで。今までのコースは前のまま
  function room(c, x, z, d) {
    var m = x > c.M1.x ? c.M1 : x < c.M2.x ? c.M2 : null; if (!m || !c.V.tilt || d < 0.1) return z > 0 ? c.standZ(x) : -c.bankZ(x);
    var q = Math.abs(z) / d + (m === c.M1 === z > 0 ? 1 : -1) * c.V.tilt * Math.abs(x - m.x) / d; return q > 0.05 ? (z > 0 ? c.standZ(m.x) : -c.bankZ(m.x)) / q : 999;
  }
  // 転覆艇（世界の座標 x・z）の線の決め方 { d 横の位置, side 1＝外・−1＝内 }。スタンドや向こう岸が近くて、外に幅 W がとれなければ内
  function of0(x, z) {
    var c = crs(), d = dOf(x, z), lm = Math.min(K.LIM, room(c, x, z, d) - K.EDGE), m = x > c.M1.x || x <= c.M1.x && x >= c.M2.x && z < 0 ? 1 : -1, e = m > 0 ? c.M1.x - x : x - c.M2.x, h = Math.PI * K.R0;   // m＝いちばん近い手前のマーク、e＝その出口から先へ [m]（負＝ターンの中）
    var q = e < 0 ? K.R0 * Math.atan2(-e, z * m) : e < K.EX ? h + e : null; return { d: d, s: sOf(x, z), side: d + K.GAP + K.W <= lm ? 1 : -1, C: q == null ? Math.max(K.CS, Math.min(K.C0, e - K.EXR)) : q + K.TE };   // C：線の始まり（転覆艇の手前）
  }
  // 岸が近くて、同じ距離のままでは水面に入らない所があるとき：そこだけ内へ寄せ、なめらかに開いていく線 b.L（転覆艇の手前 C m から1mごと）を作る。転覆艇の横の決まり（外側・間隔 GAP）は変えない
  function curve(b) {
    var N = Math.ceil(b.C + K.C1) + 1, R = b.d + K.GAP, raw = [], i, t, L, tight = false; for (i = 0; i < N; i++) { raw[i] = Math.min(R, lim(b.s - b.C + i, K.EDGE + K.W)); if (raw[i] < R && i < b.C - K.CN) tight = true; } if (!tight) return null;
    function grow(v, i, g) { var q = pt(b.s - b.C + i, 1, curve.o || (curve.o = {})), c = crs(); return v + g * (q.x > c.M1.x || q.x < c.M2.x ? v / K.R0 : 1); }   // 1m進む間に、g の向きで開ける量
    for (t = 0; t < K.TB.length; t++) {
      L = raw.slice(); for (i = 1; i < N && i < b.C - K.CN; i++) L[i] = Math.min(L[i], grow(L[i - 1], i, K.TB[t])); for (i = Math.floor(b.C - K.CN) - 1; i >= 0; i--) L[i] = Math.min(L[i], grow(L[i + 1], i, K.TB[t]));
      if (L[Math.max(0, Math.floor(b.C - K.CN) - 1)] > R - 1.5) break;
    }
    return L;
  }
  function of(x, z) {
    var V = crs().V, m = of.m; if (m && m.x === x && m.z === z && m.V === V.stand + V.tilt) return m.b;
    var b = of0(x, z); b.L = b.side > 0 ? curve(b) : null;
    of.m = { x: x, z: z, V: V.stand + V.tilt, b: b }; return b;
  }
  // 進み（pt の逆。直線の傾きの分は小さいので見ない）と、その進みで線を置ける限り [m]。寄せる途中で、スタンドや向こう岸へ出さないため
  function sOf(x, z) { var c = crs(), X1 = c.M1.x, X2 = c.M2.x, a = X1 - c.LINE_X, h = Math.PI * K.R0; return x > X1 ? a + K.R0 * Math.atan2(x - X1, z) : x < X2 ? a + h + X1 - X2 + K.R0 * Math.atan2(X2 - x, -z) : z >= 0 ? x - c.LINE_X : a + h + X1 - x; }
  function lim(s, g) { var c = crs(), o = pt(s, 1, lim.o || (lim.o = {})), r = room(c, o.x, o.z, 1), e = o.z > 0 ? c.standZ(Math.min(o.x, c.M1.x)) : -c.bankZ(Math.min(o.x, c.M1.x)); return Math.max(K.D0, Math.min(K.LIM, r * (1 - g / e))); }   // 岸から g [m] の、岸と平行な線まで
  // 転覆艇から先へ ds [m] の所の線 [内のふち, 外のふち]。外を通すときは内のふちだけ、内を通すときは外のふちだけに意味がある（反対のふちは絵と目安のため）。線のない区間では null
  function at(b, ds) {
    if (ds < -b.C || ds > K.C1) return null; if (b.side < 0) return [K.IN0, b.d - K.GIN];
    var lo = b.d + K.GAP, u, i; if (b.L) { u = ds + b.C; i = Math.min(b.L.length - 2, Math.floor(u)); lo = b.L[i] + (b.L[i + 1] - b.L[i]) * (u - i); } return [lo, lo + K.W];
  }
  // 進み s・横 d の点（race.js の sAt の逆）
  function pt(s, d, o) {
    var c = crs(), X1 = c.M1.x, X2 = c.M2.x, R = K.R0, a = X1 - c.LINE_X, h = Math.PI * R, L = 2 * (X1 - X2) + 2 * h; s = ((s % L) + L) % L; if (s > a + 2 * h + X1 - X2) s -= L; o = o || {};
    if (s <= a) { o.x = s + c.LINE_X; o.z = d; if (c.V.tilt) o.x += c.V.tilt * d * Math.max(0, Math.min(1, (X1 - o.x) / a, (o.x - X2) / 80)); return o; }
    s -= a; if (s <= h) { o.x = X1 + d * Math.sin(s / R); o.z = d * Math.cos(s / R); return o; }
    s -= h; if (s <= X1 - X2) { o.x = X1 - s; o.z = -d; return o; } s -= X1 - X2; o.x = X2 - d * Math.sin(s / R); o.z = -d * Math.cos(s / R); return o;
  }
  function slow(b, ds) { return ds >= K.C1 || ds < -b.C - K.PRE - K.PRF ? 0 : ds > -b.C - K.PRE ? 2 : 1; }   // 2＝抑える区間、1＝その手前 PRF m（前の艇との間だけあける）
  function core(b, ds) { return ds > -b.C && ds < K.C1; }
  // 線を越えた量 [m]（通ってよい側なら 0）
  function out(w, ds, d) { var b = at(w, ds); if (!b) return 0; return Math.max(0, w.side > 0 ? b[0] - d : d - b[1]); }
  return { K: K, dOf: dOf, pt: pt, of: of, room: room, at: at, slow: slow, core: core, out: out, sOf: sOf, lim: lim, wrap: function (s) { return crs().lapWrap(s); } };
})();
if (typeof module !== 'undefined') module.exports = BAND;
