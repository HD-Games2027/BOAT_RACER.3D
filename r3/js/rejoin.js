// ===== 通り道への戻り方（RJN）：待機行動で手を離したあと、いまの向きから、いちばん早くコースに着ける形で通り道へ合流する =====
// 114回目：前は、手を離した所にいちばん近い点をそのまま追っていた。通り過ぎた点が後ろにあると、大きく回り続けた（触った時間が長いほど、20秒近く曲がり続ける）
// 画面に依存しない単独のモジュール（node でも require できる）。pit.js の手動の艇だけが使う
//  ・「円弧→直線→円弧」の4通り（左左・右右・左右・右左）で、この先の点へつなぐ。長さ＋残りの道のりがいちばん短いものを選ぶ
//  ・ブイの右・2マークの左を回る順番は守る：帯のある所（z=0）を横切る線、ブイ・マーク・桟橋・スタンドに近い線は使わない
var RJN = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, _C = rq ? rq('./course.js') : CRS;
  var K = { RS: [18, 15.5], TI: 1, TR: 0.8, V: 5.8, VS: 9, DC: 0.3, PRE: [0, 25, -25, 50, -50, 75, -75], STEP: 6, CLR: 3.5, BND: 2.5, ZMAX: 60, ZMIN: -100, XMAX: 40 };   // 回る半径 [m]（5m/s・モーター30°の実測が約14m）・小さく回る線を選ぶための差 [s]・回る量を減らすための重み [s/rad]・円弧の速さ・直線の速さ [m/s]・手前で落とす割合 [1/s]・はじめに反対へ振る角度 [°]（狭い所で大きく回り込むため）・合流点の間隔 [m]・ブイやマーク・帯からの間 [m]・使う水面 [m]
  var TP = 2 * Math.PI, TYPE = [[1, 1], [-1, -1], [1, -1], [-1, 1]];
  function mod(a) { a %= TP; return a < 0 ? a + TP : a; }
  // a・b＝{ x, y（=-z）, h }。戻り値＝{ L 長さ, a 最初の回り角, d 直線, b 最後の回り角 }。s＝左+1／右−1
  function dubins(a, b, s1, s2, R) {
    var ax = a.x - s1 * R * Math.sin(a.h), ay = a.y + s1 * R * Math.cos(a.h), bx = b.x - s2 * R * Math.sin(b.h), by = b.y + s2 * R * Math.cos(b.h), dx = bx - ax, dy = by - ay, q = Math.hypot(dx, dy), t = Math.atan2(dy, dx), d = q;
    if (s1 !== s2) { if (q < 2 * R) return null; d = Math.sqrt(q * q - 4 * R * R); t += s1 * Math.atan2(2 * R, d); }
    else if (q < 1e-6) t = a.h;
    var u = mod(s1 * (t - a.h)), v = mod(s2 * (b.h - t)); if (u > TP - 0.02) u = 0; if (v > TP - 0.02) v = 0;
    return { L: R * (u + v) + d, a: u, d: d, b: v };
  }
  function points(a, q, s1, s2, R, pre) {   // 約1mおきの点 [x, z]
    var p = [], x = a.x, y = a.y, h = a.h, n, i, ds;
    function arc(w, s) { n = Math.ceil(R * w); if (!n) return; ds = w / n; var cx = x - s * R * Math.sin(h), cy = y + s * R * Math.cos(h); for (i = 1; i <= n; i++) { h += s * ds; x = cx + s * R * Math.sin(h); y = cy - s * R * Math.cos(h); p.push([x, -y]); } }
    p.push([x, -y]); if (pre) arc(Math.abs(pre), Math.sign(pre)); arc(q.a, s1); n = Math.ceil(q.d); var c = Math.cos(h), sn = Math.sin(h), x0 = x, y0 = y; for (i = 1; i <= n; i++) p.push([x0 + c * q.d * i / n, -(y0 + sn * q.d * i / n)]); if (n) { x = x0 + c * q.d; y = y0 + sn * q.d; } arc(q.b, s2); return p;
  }
  // leg：0＝ブイを回る前（スタンド側）、1＝向こう側、2＝2マークを回り終えた。横切りの数が合い、近づきすぎない線か
  function ok(p, from, to, x0, zp) {
    var X = [_C.BUOY_X, _C.M2.x, _C.POLE_X], leg = from, i, k, f, a, b, c = K.CLR * K.CLR, m = _C.M2;
    for (i = 0; i < p.length; i++) {
      b = p[i]; if (b[1] > Math.max(K.ZMAX, i < 40 ? p[0][1] + 0.5 : 0) || b[1] < K.ZMIN || b[0] > K.XMAX || b[1] > zp && b[0] < x0 + 6) return false;
      f = i < 15 ? 0.7 : 1;   // 出だしは、いまの近さから離れていけばよい
      for (k = 0; k < 3; k++) if (sq(b, X[k]) < Math.min(c, f * sq(p[0], X[k]))) return false;
      if ((b[0] > m.x && b[0] < _C.BUOY_X || b[0] > _C.POLE_X) && Math.abs(b[1]) < Math.min(K.BND, f * Math.abs(p[0][1]))) return false;
      if (i) { a = p[i - 1]; if (a[1] < 0 !== b[1] < 0) { if (leg === 0 && b[1] < 0 && b[0] > _C.BUOY_X && b[0] < _C.POLE_X) leg = 1; else if (leg === 1 && b[1] >= 0 && b[0] < m.x) leg = 2; else return false; } }
    }
    return leg === to;
  }
  function sq(b, x) { return (b[0] - x) * (b[0] - x) + b[1] * b[1]; }
  // P＝今の通り道、S＝艇、leg＝いまどこまで回ったか、s＝進んだ距離、x0・zp＝桟橋の奥の端と手前の端。戻り値＝合流した新しい通り道（なければ null）
  function plan(P, S, leg, s, x0, zp) {
    var a = { x: S.x, y: -S.z, h: S.psi }, D2 = Math.PI / 180, best = null, i, j, k, m, q, R, n = P.p.length, L1 = null, L2 = null, tr = [], pre;
    for (i = 1; i < n; i++) if (P.p[i - 1][1] < 0 !== P.p[i][1] < 0) { if (L1 == null) L1 = i; else if (L2 == null) L2 = i; }
    for (i = 0; i < n - 1; i += K.STEP) {
      if (P.S[i] < s - 30) continue; var lj = i < L1 ? 0 : i < L2 ? 1 : 2; if (lj < leg || lj > leg + 1) continue;
      var A = P.p[i], B = P.p[Math.min(n - 1, i + 1)], b = { x: A[0], y: -A[1], h: Math.atan2(-(B[1] - A[1]), B[0] - A[0]) };
      for (m = 0; m < K.RS.length; m++) for (R = K.RS[m], k = 0; k < K.PRE.length; k++) {
        var w = K.PRE[k] * D2, g = Math.sign(w), a2 = w ? { x: a.x - g * R * (Math.sin(a.h) - Math.sin(a.h + w)), y: a.y + g * R * (Math.cos(a.h) - Math.cos(a.h + w)), h: a.h + w } : a;
        for (j = 0; j < 4; j++) if (!w || TYPE[j][0] !== g) { q = dubins(a2, b, TYPE[j][0], TYPE[j][1], R); if (q) tr.push([(q.L - q.d + R * Math.abs(w)) / K.V + q.d / K.VS + P.T[i] + m * K.TI + K.TR * (q.a + q.b + Math.abs(w)), i, j, q, lj, R, w]); }
      }
    }
    tr.sort(function (x, y) { return x[0] - y[0]; });
    for (k = 0; k < tr.length; k++) { q = tr[k]; var p = points(a, q[3], TYPE[q[2]][0], TYPE[q[2]][1], R = q[5], pre = q[6]); if (ok(p, leg, q[4], x0, zp)) { best = p; j = q[1]; q = q[3]; w = Math.abs(pre); break; } }
    if (!best) return null;
    // つなぎの点の「進んだ距離」は、合流点から逆に数える（ブイ・2マーク・コースの目印の距離はそのまま使える）
    var N = {}, o = [], D = [], sj = P.S[j], c = 0; for (k in P) N[k] = P[k];
    best.pop(); D = new Array(best.length); for (i = best.length - 1; i >= 0; i--) { var e = i === best.length - 1 ? P.p[j] : best[i + 1]; c += Math.hypot(e[0] - best[i][0], e[1] - best[i][1]); D[i] = sj - c; }
    o = best.concat(P.p.slice(j)); N.p = o; N.S = D.concat(P.S.slice(j)); N.sJ = sj; N.sa = N.S[0] + R * (w + q.a); N.sb = N.sa + q.d; N.s0 = D.length ? D[0] : sj;
    N.T = P.T.slice(j); for (i = best.length - 1; i >= 0; i--) N.T.unshift(N.T[0] + (N.S[i + 1] - N.S[i]) / K.V);
    return N;
  }
  // つなぎの上の速さの上限：円弧は V、直線は VS まで（次の円弧の手前で落とす）
  function cap(P, s) { return s > P.sa && s < P.sb ? Math.min(K.VS, K.V + (P.sb - s) * K.DC) : K.V; }
  return { K: K, cap: cap, dubins: dubins, points: points, plan: plan };
})();
if (typeof module !== 'undefined') module.exports = RJN;
