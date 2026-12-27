// ===== マークの間の帯（BAR）：1M〜2Mの間に浮く、つなぎ留めた浮き。近道を止める =====
// 25回目：固い壁（艇の中心だけを見て跳ね返す）をやめた。艇体の前・中・後の3か所（PH.P.hitC）ごとに、めり込みに応じた力をかける
//  ① 強く止める：ぶつかる速さに比例する抵抗（めり込むほど効く）。跳ね返さない
//  ② 外へ押す：めり込みに比例。全開で押しても突き抜けない。艇首に当たれば艇首が外へ向くので、前に進めば離れられる
//  ③ こすれ：前へ進む速さも落ちる
// 26回目：帯は何本かの区間に分けられる（スタートの通り道を開けるため）。開いた端は丸い先端として扱い、当たった向きへ押し返す
// 29回目：マーク側の端もマークの中心に置いた丸い先端にした（マークそのものは見た目だけ）
// 画面に依存しない。W＝{ side：艇の中心がどちら側か, s：[艇体の円ごとの側] }
var BAR = (function () {
  var _H = typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./phys.js') : PH, _P = _H.P;
  var K = {
    HW: 0.3,        // 帯の半幅 [m]
    KN: 1100,       // 外へ押す力 [N/m]（全開の推力 約1370N は、めり込み約1.2mでつり合う）
    K3: 1500,       // 深いところで急に強くなる分 [N/m³]（1m を超えた分の3乗）
    WS: 0.3, WM: 0.6, WB: 2.5,   // 押す力の配分（艇尾・中央・艇首）。艇首は浮きを前から押し分けるので強く、艇尾は後ろへ流れる浮きに触れるだけなので弱い
    CN: 2200, D0: 0.4, // ぶつかる速さへの抵抗 [N/(m/s)]、全部効くめり込み [m]
    CO: 900,        // 押し出されるときの抵抗 [N/(m/s)]（跳ね返らず、ゆっくり出る）
    MU: 0.15,       // こすれの摩擦
    CT: 120         // 浮きと乱れた水の、前へ進む抵抗 [N/(m/s)]
  };
  function segAt(segs, x) { for (var k = 0; k < segs.length; k++) if (x > segs[k].a && x < segs[k].b) return true; return false; }
  // 円の中心 x が、開いた端からどれだけ外か。0＝帯の横、正負＝端の外（近いとき）、null＝届かない（マーク側の端 openA/openB なし はマークが受ける）
  function endGap(segs, x, r) {
    for (var k = 0; k < segs.length; k++) {
      var g = segs[k]; if (x > g.a && x < g.b) return 0;
      if (g.openA && x <= g.a && g.a - x < r) return x - g.a;
      if (g.openB && x >= g.b && x - g.b < r) return x - g.b;
    }
    return null;
  }
  // S に h 秒ぶんの力をかける。segs＝帯の区間 [{ a, b 端のx, openA, openB その端が開いた端か }]（course.js）。戻り値＝いちばん深いめり込み [m]（0＝触れていない）
  function push(S, W, segs, h) {
    var inX = segAt(segs, S.x); if (!inX) W.side = S.z >= 0 ? 1 : -1;
    if (Math.abs(S.z) > 4) return 0;
    var c = Math.cos(S.psi), sn = Math.sin(S.psi), deep = 0, P = _P, MY = P.m * _H.myOf(S);   // 33回目m：横の付加質量を艇の物理・艇どうしの接触と同じ決め方に（前は速くても1.8倍のまま）
    W.s = W.s || [0, 0, 0]; S.barJ = 0;
    for (var i = 0; i < P.hitC.length; i++) {
      var H = P.hitC[i], rx = P.hullC + H[0], px = S.x + c * rx, pz = S.z - sn * rx;
      var gx = endGap(segs, px, K.HW + H[1]); if (gx === null) { W.s[i] = 0; continue; }  // 帯に届かない（マークの向こう・開けた所）
      if (inX) W.s[i] = W.side; else if (!W.s[i]) W.s[i] = pz >= 0 ? 1 : -1;
      var nx = 0, n = W.s[i], pen;                                  // 法線＝(nx,n)
      if (gx) { var ds = Math.hypot(gx, pz) || 1e-6; nx = gx / ds; n = pz / ds; pen = K.HW + H[1] - ds; W.s[i] = 0; } // 開いた端：先端から放射状
      else pen = K.HW + H[1] - pz * n;
      if (pen <= 0) continue;
      deep = Math.max(deep, pen);
      S.barJ += force(S, i, H, rx, c, sn, gx ? nx : 0, n, gx ? -n : 1, gx ? nx : 0, pen, h, MY);
    }
    // 浮きと、その上で乱れた水の抵抗：艇全体の前へ進む速さを落とす（向きは変えない）
    if (deep) { var d = Math.max(0, 1 - K.CT * Math.min(1, deep / K.D0) * h / P.m); S.u *= d; }
    return deep;
  }
  // 艇体の円 i（H＝[前後の位置, 半径]、rx＝重心からの前後の位置）が、法線 (nx,n)＝壁から艇へ、めり込み pen で触れたときの h 秒ぶんの力。(tx,tz)＝こすれの向き。戻り値＝法線の撃力 [N·s]
  // 36回目：帯とスタンドで同じ計算を使う（前は push の中に書いてあった。中身は同じ）
  function force(S, i, H, rx, c, sn, nx, n, tx, tz, pen, h, MY) {
    var P = _P;
    var ry = -H[1] * n * -c + H[1] * nx * sn, rX = rx + (-H[1] * n) * -sn - H[1] * nx * c;         // 縁の点＝円の中心から法線の逆へ半径ぶん
    var pu = S.u - S.r * ry, pv = S.v + S.r * rX, vx = pu * c - pv * sn, vz = -pu * sn - pv * c, vn = vz * n + vx * nx, vt = vx * tx + vz * tz;
    var wet = Math.min(1, pen / K.D0), over = Math.max(0, pen - 1);
    var F = K.KN * (i === 0 ? K.WS : i === 1 ? K.WM : K.WB) * pen + K.K3 * over * over * over, iN = inv(nx, n), iT = inv(tx, tz);
    var J = F * h + (vn < 0 ? Math.min(K.CN * wet * h, 0.5 / iN) : Math.min(K.CO * wet * h, 0.5 / iN)) * -vn;
    J = Math.max(0, J);
    var Jt = Math.min(K.MU * J, 0.5 * Math.abs(vt) / iT) * -Math.sign(vt);
    var Jx = Jt * tx + J * nx, Jz = J * n + Jt * tz, bx = Jx * c - Jz * sn, by = -Jx * sn - Jz * c;
    S.u += bx / P.m; S.v += by / (MY); S.r += (rX * by - ry * bx) / (P.I * P.iK);
    return J;
    function inv(ux, uz) { var bx = ux * c - uz * sn, by = -ux * sn - uz * c, k = rX * by - ry * bx; return bx * bx / P.m + by * by / (MY) + k * k / (P.I * P.iK); }
  }
  // 36回目：スタンドの壁（z＝z0 より向こうへ行けない。法線は −z）。小回り防止ブイ・帯と同じ力のかけ方（めり込みで押す・ぶつかる速さに抵抗・跳ね返さない・こすれ）
  //  前は重心が z0 を越えると1コマごとに 前速×0.5・横速×0.3 で、浅い角度でもほぼ一瞬で止まっていた。戻り値＝いちばん深いめり込み [m]。S.stJ＝このコマの撃力
  function stand(S, z0, h, tl) {   // tl＝壁の傾き（1mあたり。z0 は艇の重心の x での面）
    S.stJ = 0; S.stD = 0; if (S.z < z0 - 4) return 0;
    var c = Math.cos(S.psi), sn = Math.sin(S.psi), deep = 0, P = _P, MY = P.m * _H.myOf(S), q = tl ? 1 / Math.sqrt(1 + tl * tl) : 1, nx = tl ? -tl * q : 0;
    for (var i = 0; i < P.hitC.length; i++) {
      var H = P.hitC[i], rx = P.hullC + H[0], pz = S.z - sn * rx, pen = H[1] - (tl ? (z0 - tl * c * rx - pz) * q : z0 - pz);
      if (pen <= 0) continue;
      deep = Math.max(deep, pen);
      S.stJ += force(S, i, H, rx, c, sn, nx, -q, q, nx, pen, h, MY);
    }
    if (deep) { var d = Math.max(0, 1 - K.CT * Math.min(1, deep / K.D0) * h / P.m); S.u *= d; }
    S.stD = deep; return deep;
  }
  return { K: K, push: push, stand: stand };
})();
if (typeof module !== 'undefined') module.exports = BAR;
