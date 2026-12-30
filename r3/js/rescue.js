// ===== 救助艇（RSC） 111回目 =====
// 転覆した艇のところへ来て、選手を引き上げ、そばに止まる。絵だけの艇：レースの艇からは見えず、当たらず、レースの状態（w・b・S）には何も書かない。
// 待っている場所・速さ・引き上げる時間は仮（公式の資料では確かめていない）。画面に依存しない（node でも動く）
var RSC = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, _C = rq ? rq('./course.js') : CRS, _U = rq ? rq('./util.js') : UTL, _B = rq ? rq('./band.js') : typeof BAND !== 'undefined' ? BAND : null;
  var K = {
    WX: 251, WZ: 44, GO: 2,       // 待つ場所：マークの外側の端（中央線から WZ m）・転覆から動き出すまで [s]
    WM: 6,                        // 狭い場（変形コース）：壁・岸からこれだけ空けて待つ [m]
    V: 9, A: 2.5, TR: 1.6,        // 速さの上限 [m/s]・加減速 [m/s²]・向きを変える速さ [rad/s]
    IN: 4, AL: 9, MK: 5,          // 止まる所：転覆艇の内側 IN m。その手前 AL m から内側を寄っていく。マークからは MK m 以上離す
    LT: 3, LR: 10,                // レースの艇を待つ：LT 秒以内に、これから通る所の LR m 以内へ来る艇がいれば進まない
    GET: 5                        // 着いてから引き上げ終わるまで [s]
  };
  var w0 = null, t0 = 0, L = [];
  function racing(o) { return !o.S.cap && !o.rt && o.S.u > 2; }
  // これから通る所へ、レースの艇が来るか
  function busy(all, q, x, z) {
    return all.some(function (o) {
      if (!racing(o)) return false; var S = o.S, vx = _U.velX(S), vz = _U.velZ(S), rx = x - S.x, rz = z - S.z, v2 = vx * vx + vz * vz, t = _U.clamp((rx * vx + rz * vz) / v2, 0, K.LT);
      return Math.hypot(rx - vx * t, rz - vz * t) < K.LR;
    });
  }
  // 止まる所と、その手前の点（転覆艇は少し流されるので、毎回求める）
  function goal(q) {
    var S = q.b.S, f = _C.along(S.x, S.z), nx = -f.nx, nz = -f.nz, room = f.r || Math.abs(S.z), ax = q.x - S.x, az = q.z - S.z, s = ax * f.tx + az * f.tz >= 0 ? 1 : -1;
    if (_B && _B.of(S.x, S.z).side < 0) { nx = f.nx; nz = f.nz; }   // 通る所が線の内側のときは、外側に止まる（通り道をふさがない）
    else if (room < K.IN + K.MK) { nx = f.tx; nz = f.tz; s = 1; }   // 内側にすき間がなければ、先の側に止まる
    q.gx = S.x + nx * K.IN; q.gz = S.z + nz * K.IN; q.px = q.gx + f.tx * s * K.AL; q.pz = q.gz + f.tz * s * K.AL;
  }
  function move(q, all, h) {
    if (q.at != null) return; goal(q);
    var x = q.ph ? q.gx : q.px, z = q.ph ? q.gz : q.pz, dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz), a = Math.atan2(-dz, dx);
    if (!q.ph && d < 3) { q.ph = 1; return; } if (q.ph && d < 0.7) { q.v = 0; q.at = q.t; return; }
    var n = Math.min(d, 6), v = Math.min(K.V, Math.sqrt(2 * K.A * d) + 0.4); if (!q.ph && busy(all, q, q.x + dx / d * n, q.z + dz / d * n)) v = 0;
    var e = _U.wrapTan(a - q.psi); q.psi += _U.clamp(e, -K.TR * h, K.TR * h); if (Math.abs(e) > 0.6) v = Math.min(v, 2);
    q.v += _U.clamp(v - q.v, -K.A * 1.5 * h, K.A * h); q.x += Math.cos(q.psi) * q.v * h; q.z -= Math.sin(q.psi) * q.v * h;
  }
  // 画を描くたびに呼ぶ。前に呼んでからレースの時計が進んだ分だけ動かす。戻り値＝出ている救助艇
  function tick(w) {
    var all = [w.me].concat(w.rivals), T = w.t - t0; if (w !== w0 || T < 0) { w0 = w; L = []; T = 0; } t0 = w.t;
    L = L.filter(function (q) { return q.b.S.cap; });
    all.forEach(function (b) { if (b.S.cap && !L.some(function (q) { return q.b === b; })) { var S = b.S, sx = S.x >= 0 ? 1 : -1, n = L.length, m = (S.z >= 0 ? _C.standZ(sx * K.WX) : -_C.bankZ(sx * K.WX)) - K.WM; L.push({ b: b, x: sx * K.WX, z: (S.z >= 0 ? 1 : -1) * (m < K.WZ ? m - 6 * n : K.WZ + 6 * n), psi: sx > 0 ? Math.PI : 0, v: 0, t: 0, ph: 0, at: null }); } });
    for (; T > 1e-6; T -= 0.05) { var h = Math.min(T, 0.05); L.forEach(function (q) { q.t += h; if (q.t > K.GO) move(q, all, h); }); }
    return L;
  }
  // 選手を引き上げ終わったか
  function got(b) { return L.some(function (q) { return q.b === b && q.at != null && q.t - q.at > K.GET; }); }
  return { K: K, tick: tick, got: got };
})();
if (typeof module !== 'undefined') module.exports = RSC;
