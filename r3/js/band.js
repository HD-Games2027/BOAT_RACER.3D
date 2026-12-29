// ===== 事故のときに通る帯（BAND） 182回目 =====
// 画面に依存しない単独のモジュール（node・Worker でも動く）。転覆艇の外に「通る帯」を決める。CPU（wreck.js）・反則（race.js）・絵（band_draw.js）が同じ帯を使う
//  ・座標：s＝コース上の進み [m]（race.js の sAt と同じ）、d＝直線では中央の線から、ターンではマークからの距離 [m]
//  ・現実の決まり：事故艇・救助艇の外側を、安全な間隔をとって通る。「内」の指示灯がついたときだけ内側（外に安全な幅がないとき）
var BAND = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, _C = null;
  function crs() { return _C || (_C = rq ? rq('./course.js') : CRS); }
  var K = {
    GAP: 8, GIN: 5, W: 14,    // 外を通すときの、転覆艇と帯のふちの間（艇3つ分。ユーザー決定「ギリギリではなく、余裕を持って」）・内を通すときの間・帯の幅 [m]
    C0: 30, C1: 12, RAMP: 60, // 帯が効く区間：転覆艇の手前・先 [m]、そこへ寄っていく（戻る）長さ [m]
    D0: 4, LIM: 75, EDGE: 8,           // ふだんの内のふち・これより外には帯を置かない・スタンドや向こう岸からあける間 [m]
    EX: 80,                   // ターンの出口からこの距離までの転覆艇は「出口のすぐ先」 [m]
    R0: 12,                   // 進みの数え方のマークの半径（race.js・course.js と同じ） [m]
    IN0: 5,                   // 内を通すときの帯の内のふち [m]
    TOL: 3, T: .8, PUSH: 1.5   // はみ出しとみなす量 [m]・続いた時間 [s]・当てられてからこの間は取らない [s]
  };
  function dOf(x, z) { var c = crs(), m = x > c.M1.x ? c.M1 : x < c.M2.x ? c.M2 : null; return m ? Math.hypot(x - m.x, z - m.z) : Math.abs(z); }
  // 横 d の向きに測った、スタンド・向こう岸まで [m]。ターンの中の d はマークからの向きなので、斜めの岸（変形コース）ではその向きで岸に届く所まで。今までのコースは前のまま
  function room(c, x, z, d) {
    var m = x > c.M1.x ? c.M1 : x < c.M2.x ? c.M2 : null; if (!m || !c.V.tilt || d < 0.1) return z > 0 ? c.standZ(x) : -c.bankZ(x);
    var q = Math.abs(z) / d + (m === c.M1 === z > 0 ? 1 : -1) * c.V.tilt * Math.abs(x - m.x) / d; return q > 0.05 ? (z > 0 ? c.standZ(m.x) : -c.bankZ(m.x)) / q : 999;
  }
  // 転覆艇（世界の座標 x・z）の帯の決め方 { d 横の位置, side 1＝外・−1＝内 }。スタンドや向こう岸が近くて、外に幅 W がとれなければ内
  function of(x, z) { var c = crs(), d = dOf(x, z), lim = Math.min(K.LIM, room(c, x, z, d) - K.EDGE); var e = x > c.M1.x || x < c.M2.x ? 0 : z < 0 ? c.M1.x - x : x - c.M2.x; return { d: d, side: d + K.GAP + K.W <= lim ? 1 : -1, C: Math.max(K.C0, e < K.EX ? e : K.EX - (e - K.EX) * 1.6) }; }   // C：帯がまっすぐになる手前の長さ。ターンの出口のすぐ先なら、出口から（寄せるのはターンの中で）
  // 転覆艇から先へ ds [m] の所の帯 [内のふち, 外のふち]。帯の外の区間では null
  function at(b, ds) {
    var q = ds < -b.C ? (-b.C - ds) / K.RAMP : ds > K.C1 ? (ds - K.C1) / K.RAMP : 0; if (q >= 1) return null;
    q = q * q * (3 - 2 * q); if (b.side > 0) { var lo = b.d + K.GAP; lo = lo * (1 - q) + Math.min(K.D0, lo) * q; return [lo, lo + K.W]; }
    var hi = b.d - K.GIN; return [K.IN0, hi * (1 - q) + Math.max(hi, K.LIM) * q];
  }
  // 進み s・横 d の点（race.js の sAt の逆）
  function pt(s, d, o) {
    var c = crs(), X1 = c.M1.x, X2 = c.M2.x, R = K.R0, a = X1 - c.LINE_X, h = Math.PI * R, L = 2 * (X1 - X2) + 2 * h; s = ((s % L) + L) % L; if (s > a + 2 * h + X1 - X2) s -= L; o = o || {};
    if (s <= a) { o.x = s + c.LINE_X; o.z = d; if (c.V.tilt) o.x += c.V.tilt * d * Math.max(0, Math.min(1, (X1 - o.x) / a, (o.x - X2) / 80)); return o; }
    s -= a; if (s <= h) { o.x = X1 + d * Math.sin(s / R); o.z = d * Math.cos(s / R); return o; }
    s -= h; if (s <= X1 - X2) { o.x = X1 - s; o.z = -d; return o; } s -= X1 - X2; o.x = X2 - d * Math.sin(s / R); o.z = -d * Math.cos(s / R); return o;
  }
  function core(ds) { return ds > -K.C0 && ds < K.C1; }
  // 帯からはみ出した量 [m]（中なら 0）。外を通すときは、外へ大きく回るのはかまわない
  function out(w, ds, d) { var b = at(w, ds); if (!b) return 0; return Math.max(0, w.side > 0 ? b[0] - d : d - b[1]); }
  return { K: K, dOf: dOf, pt: pt, of: of, room: room, at: at, core: core, out: out };
})();
if (typeof module !== 'undefined') module.exports = BAND;
