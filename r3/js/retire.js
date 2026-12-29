// ===== 競走から外れた艇がピットへ戻る動き（RTR）：フライング・出遅れ =====
// 画面に依存しない単独のモジュール（node・Worker でも動く）。world.js が、外れたときに begin、そのあと毎コマ drive を呼ぶ
//  ・72回目（ユーザー決定）：当たり判定も物理もなし。通り道の上を、決めた速さで動かすだけ。レバー・ハンドルも動かさない
//    （前は、欠場の艇もレバーとハンドルで通り道を追い、ほかの艇を避けていた。57回目）
//  ・通り道：大外で1マークを回り、向こう側の外を通り、2マークの奥から自分のピットへ。外れた所から1回だけ作る（直線と円弧）
// 艇 b.rt = { p 通り道の点, S 始めからの距離[m], sE 止まる所, s 進んだ距離[m], v 速さ[m/s], in ピットに着いたか }
var RTR = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null;
  var _PT = rq ? rq('./pit.js') : PIT, _C = rq ? rq('./course.js') : CRS;
  var K = {
    R: 44,                    // 通る線：中央からの距離＝1マークを回る半径 [m]（競走の艇はふつう中央から20m以内、膨らんで約44m。スタンドの壁は66m）
    RM: 8,                    // 狭い場（変形コース）：壁・岸からこれだけ空ける [m]。今までのコースでは R のまま
    HOLD: 10, OUT: 120,       // 外れてから、まっすぐ進む距離・外の線まで寄せるのに使う距離 [m]
    XT: -190, R1: 15, R2: 12, // 2マークの奥で曲がり始める x・スタンド側へ曲がる半径・ピットへ曲がる半径 [m]
    V: 20, VP: 9, DP: 110,    // 速さ [m/s]：ふだん・ピットの前の曲がり角、角の速さまで落とし終える所（止まる所の何m手前）
    ACC: 4, DEC: 1.2,         // 速さの変わり方の上限・止まるときの減り方 [m/s²]
    LK: 2.5, TAU: 0.4         // 向き：前後 LK m の通り道の向き・始めの向きのずれと傾きが消える速さ [s]
  };
  var smooth = (rq ? rq('./util.js') : UTL).smooth;
  function path(b) {
    var S0 = b.S, p = [], X1 = _C.M1.x, R = K.R, Rs = Math.min(R, _C.standZ(X1) - K.RM), Rb = Math.min(R, -_C.bankZ(K.XT - K.R1) - K.RM), rm = (Rs + R) / 2, zp = _PT.K.Z1 + (b.fr - 1) * _PT.K.DZ, xp = _PT.K.X, i, n, a, x, z;
    function arc(cx, cz, r, a0, a1) { n = Math.max(2, Math.round(Math.abs(a1 - a0) * r)); for (i = 0; i < n; i++) { a = a0 + (a1 - a0) * i / n; p.push([cx + r * Math.cos(a), cz - r * Math.sin(a)]); } } // 角は +x から左回り
    function run(x0, z0, x1, z1) { var d = x1 > x0 ? 1 : -1, L = Math.abs(x1 - x0), w = Math.min(K.OUT, Math.max(1, L - K.HOLD)); for (i = 0; i < L; i++) p.push([x0 + d * i, z0 + (z1 - z0) * smooth((i - Math.min(K.HOLD, L / 4)) / w)]); }
    x = S0.x; z = S0.z;
    if (Math.cos(S0.psi) > 0 && z > 0 && x < X1) { run(x, z, X1, Rs); arc(X1, (Rs - R) / 2, rm, -Math.PI / 2, Math.PI / 2); x = X1; z = -R; }  // まだ1マークの手前
    run(Math.max(x, K.XT + 1), z, K.XT, -Rb);
    var xv = K.XT - K.R1; arc(K.XT, -Rb + K.R1, K.R1, Math.PI / 2, Math.PI);          // 左へ：スタンド側へ向く
    for (z = -Rb + K.R1; z < zp - K.R2; z++) p.push([xv, z]);
    arc(xv - K.R2, zp - K.R2, K.R2, 0, -Math.PI / 2);                                 // 右へ：自分のピットへ向く
    for (x = xv - K.R2; x > xp - 12; x--) p.push([x, zp]);                             // 終わりより先まで（向きを測るため）
    var S = [0]; for (i = 1; i < p.length; i++) S.push(S[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    return { p: p, S: S, sE: S[S.length - 1] - 11, s: 0, i: 0, v: S0.u, dp: 0, in: false };
  }
  function at(g, s) {   // 距離 s の点（点の間は直線で補う）
    var i = g.i; while (i > 0 && g.S[i] > s) i--; while (i < g.p.length - 2 && g.S[i + 1] < s) i++;
    var a = g.p[i], b = g.p[i + 1], k = Math.max(0, Math.min(1, (s - g.S[i]) / (g.S[i + 1] - g.S[i]))); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, i];
  }
  var wrap = (rq ? rq('./util.js') : UTL).wrapTan;
  function head(g) { var a = at(g, Math.max(0, g.s - K.LK)), b = at(g, g.s + K.LK); return Math.atan2(-(b[1] - a[1]), b[0] - a[0]); }
  // 競走から外す：通り道を作り、物理の値（横滑り・回頭・引き波を受けた量など）を消す
  function begin(b) {
    var S = b.S, g = b.rt = path(b); g.v = Math.max(0, S.u); g.dp = wrap(S.psi - head(g));
    ['v', 'r', 'p', 'du', 'ay', 'thr', 'delta', 'side', 'dig', 'vnt', 'sv', 'bar', 'barJ', 'stD', 'wvVent', 'wvLift', 'wvHb', 'wvHs', 'wvI'].forEach(function (k) { if (typeof S[k] === 'number') S[k] = 0; }); if (S.wvCapNow != null) S.wvCapNow = 1; S.pre = false;
    b.inT = b.inD = b.out.th = b.out.r = 0;
  }
  function drive(b, h) {
    var g = b.rt, S = b.S, left = g.sE - g.s, q = Math.exp(-h / K.TAU), v, o; S.phi *= q; S.yr *= q; S.xr *= q; g.dp *= q;
    if (g.in) { S.u = 0; return; }
    v = Math.min(K.V, Math.sqrt(K.VP * K.VP + 2 * K.ACC * 0.5 * Math.max(0, left - K.DP)), Math.sqrt(2 * K.DEC * Math.max(0, left)) + 0.2);
    g.v += Math.max(-K.ACC * h, Math.min(K.ACC * h, v - g.v)); g.s += g.v * h; if (g.s >= g.sE) { g.s = g.sE; g.in = true; }
    o = at(g, g.s); g.i = o[2]; S.x = o[0]; S.z = o[1]; S.psi += wrap(head(g) + g.dp - S.psi); S.u = g.in ? 0 : g.v;
  }
  function text(b) { return b.rt && b.rt.in ? 'ピットに戻りました' : '大外を通ってピットへ戻ります'; }   // 89回目：「欠場」は失格と別の扱いなので付けない
  return { K: K, path: path, begin: begin, drive: drive, text: text };
})();
if (typeof module !== 'undefined') module.exports = RTR;
