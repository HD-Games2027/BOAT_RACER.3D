// ===== 当てられたときの抵抗（RES） 36回目・ユーザー決定「抵抗することで好転しそうなら抵抗する」 =====
// 画面に依存しない単独のモジュール（node・Worker でも動く）。world.js が自動運転の艇の操作を決めたあとに呼ぶ。手動の艇には何もしない
//  当てられている間（相手のほうが強く寄ってきている）、DT 秒ごとに次を T 秒先まで物理で走らせて比べ、いちばん得なものを選ぶ
//   ・そのまま（自動運転が決めた操作＝譲る・よける・当て舵を含む）
//   ・抵抗：レバー全開で、モーターを相手の側へ STK° 足して押し返す（STK の数だけ候補）
//  得の測り方：T 秒で進んだ距離（コースに沿って）＋ T 秒後の速さ×VW 秒。自分が壁に入る・相手を壁へ押しつける（③の反則になる）は大きく引く
//  90回目：ターン中の進みは、マークを回った角度で測る（大回りした分は進みにしない）。速さも、コースに沿った分だけ数える。前は大回りしても得に見え、外の艇を押し返したまま壁まで一緒に行っていた。先読みも1→2秒（刻みを倍にして計算の量は同じ）
//  先の読みでは、相手は今の操作のまま。艇どうしの接触・帯・マーク・スタンドの当たりは本番と同じ計算。引き波は入れない
var RES = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null;
  var _PH = rq ? rq('./phys.js') : PH, _C = rq ? rq('./course.js') : CRS, D = Math.PI / 180;
  var K = {
    ON: 1,
    T: 2.0, DT: 0.2, H: 1 / 30,   // 先読みの長さ・決め直す間隔 [s]・先読みの刻み [s]
    HOLD: 0.3,                    // 最後の接触からこの秒数のうちは「当てられている」とみなす [s]
    V: 0.3,                       // 相手のほうがこれだけ速く寄ってきていたら「当てられた」[m/s]
    STK: [8, 16],                 // 抵抗：相手の側へ足すモーター角 [°]
    VW: 1.0,                      // T 秒後の速さの重み [s]
    WD: 0.15, WALL: 6, FOUL: 12   // 壁に入ったとみなす深さ [m]・自分が壁に入ったときに引く量 [m]・相手を壁へ押しつけたときに引く量 [m]
  };
  var UT = rq ? rq('./util.js') : UTL, velX = UT.velX, velZ = UT.velZ, copy = UT.copyNum, wclone = UT.copyWall;
  function tang(x, z) { var f = _C.along(x, z); return [f.tx, f.tz, f.r]; }   // コースに沿って進む向きと、マークからの距離（直線は0）
  function deep(S) { return Math.max(S.bar || 0, S.stD || 0); }
  // 自分 b・相手 o を、それぞれ ib・io の操作のまま T 秒走らせる
  function run(b, o, ib, io) {
    var a = copy(b.S), c = copy(o.S), wa = wclone(b.wall), wc = wclone(o.wall), h = K.H, p = 0, R0 = tang(b.S.x, b.S.z)[2], tg, kr = 1, da = 0, dc = 0;
    for (var t = 0; t < K.T - 1e-9; t += h) {
      _PH.step(a, ib, h); _PH.step(c, io, h);
      _C.hitWall(a, wa, h); _C.hitStand(a, h); _C.hitWall(c, wc, h); _C.hitStand(c, h);
      _PH.collide(a, c);
      tg = tang(a.x, a.z); kr = tg[2] ? Math.min(1.5, (R0 || Math.max(12, tg[2])) / Math.max(4, tg[2])) : 1; p += (velX(a) * tg[0] + velZ(a) * tg[1]) * kr * h;
      da = Math.max(da, deep(a)); dc = Math.max(dc, deep(c));
    }
    return { v: p + K.VW * (velX(a) * tg[0] + velZ(a) * tg[1]) * kr, da: da, dc: dc };
  }
  // 相手が寄ってきているか（1＝相手のほうが強く寄ってきた）
  function pressedBy(S, O) {
    var dx = O.x - S.x, dz = O.z - S.z, d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d;
    return -(velX(O) * nx + velZ(O) * nz) - (velX(S) * nx + velZ(S) * nz) > K.V;
  }
  // b の操作（thr・delta）を受け取り、抵抗するなら変えて返す。しないなら null
  function decide(w, b, thr, delta) {
    var S = b.S, o = S.ctB;
    if (!K.ON || !o || !(w.t - S.ctT < K.HOLD && w.t >= S.ctT) || o.cr != null || o.rt) { b.rs = null; return null; }
    var q = b.rs;
    if (q && q.o === o && w.t - q.t < K.DT && w.t >= q.t) { if (q.k) b.rsRow = Math.max(b.rsRow || 0, q.k); return q.k ? { thr: 1, delta: lim(delta + q.add) } : null; }
    if (!(q && q.o === o && q.k) && !pressedBy(S, o.S)) { b.rs = null; return null; }   // 抵抗を始めるのは当てられたときだけ。始めたら同じ相手のうちは比べ続ける
    var io = { thr: o.inT || 0, delta: o.inD || 0, wv: null };
    var l = -(o.S.x - S.x) * Math.sin(S.psi) - (o.S.z - S.z) * Math.cos(S.psi), side = l >= 0 ? 1 : -1;   // 相手が左（＋）か右か。左へ切る＝モーター角＋
    var base = run(b, o, { thr: thr, delta: delta, wv: null }, io), best = score(base, base), k = 0, add = 0;
    for (var i = 0; i < K.STK.length; i++) {
      var ad = side * K.STK[i] * D, r = run(b, o, { thr: 1, delta: lim(delta + ad), wv: null }, io), sc = score(r, base);
      if (sc > best) { best = sc; k = i + 1; add = ad; }
    }
    if (k) { b.rsN = (b.rsN || 0) + 1; b.rsRow = Math.max(b.rsRow || 0, k); }
    b.rs = { o: o, t: w.t, k: k, add: add };
    return k ? { thr: 1, delta: lim(delta + add) } : null;
  }
  function score(r, base) {
    return r.v - (r.da > K.WD ? K.WALL : 0) - (r.dc > Math.max(K.WD, base.dc + K.WD) ? K.FOUL : 0);
  }
  function lim(d) { var m = _PH.P.MOTOR_MAX_DEG * D; return Math.max(-m, Math.min(m, d)); }
  return { K: K, decide: decide };
})();
if (typeof module !== 'undefined') module.exports = RES;
