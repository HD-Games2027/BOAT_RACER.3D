// ===== 師匠のお手本（CCH）：師匠が今この艇に乗っていたらどう走るかを、CPUと同じ考え方で計算する =====
// 画面に依存しない単独のモジュール（node でも require できる）。世界は読むだけで、走りには手を出さない。描くのは coach_draw.js
//  ・師匠＝もう1人の自動運転。艇の状態（位置・速さ・機力）は自分の艇そのもの、頭（戦法・性格・腕）は師匠。進路・譲り合い・差しの入り方・線選び・先読みは、CPUと同じ autopilot・plan・sashi1m・turnline・think をそのまま使う
//    → CPUのターンや水の力の計算を直すと、お手本も一緒に変わる。ここには線の形も切り始めの位置も書いていない
//  ・毎コマ、今の自分の艇を見て考える（艇が線から外れれば、そこからの直し方になる）。EV 秒ごとに T 秒先まで物理で走らせ、その通り道を線に、LEAD 秒先の操作を印にする（人が見て手を動かすまでの遅れの分、先を見せる）
//  ・LEAD 秒先までは、いまの自分のスティックが印へ動いていくと見て走らせる（人のほうが早く切っていれば、その分を印が戻す。前は師匠がすぐ操作すると見ていて、印にすぐ付いていく人ほど早く切ることになり、1マークの手前の小回り防止ブイに当たった）
//  ・印は RTH・RR より速くは動かさない（考えが変わっても飛ばない）。小さな直しでは動かさず、滑り出して滑り込む（tick の終わり）
// 使い方： var c = CCH.make(w, { tac, pr, ab }); 毎コマ WLD.step のあとに CCH.tick(c, h)。c.on・c.mark { th, r }・c.path・c.cut を読む
var CCH = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null;
  var _W = rq ? rq('./world.js') : WLD, _PH = rq ? rq('./phys.js') : PH, _AP = rq ? rq('./autopilot.js') : AP, _TH = rq ? rq('./think.js') : THK, _S1 = rq ? rq('./sashi1m.js') : S1M, _TL = rq ? rq('./turnline.js') : TLN, _SK = rq ? rq('./skill.js') : SKL, _LU = rq ? rq('./lineup.js') : LUP, _SL = rq ? rq('./stick_low.js') : SLOW, _U = rq ? rq('./util.js') : UTL, _AS = rq ? rq('./assist.js') : AS, D = Math.PI / 180;
  var K = {
    EV: 0.25, T: 5, NB: 3, NEAR: 40,   // 線を作り直す間隔・先の長さ [s]、一緒に走らせる相手の数・範囲 [m]
    W: 10, S0: 8, S1: 4, Z0: 0.3,      // 印の動き：なめらかさ [1/s]・直線とターンで、これ以上変わったときだけ動かす [°]・直線でこれより小さい舵は中央 [°]
    BUD: 40, THB: 60,                  // 1コマに進める計算の量 [艇・刻み]：線・考え（think.js などの BUD のうち、師匠に使う分）
    LEAD: 0.4,                         // 印が見せる先 [s]
    AVG: 0.3,                          // 印にする操作は、この幅の前後をならす [s]
    RTH: 330, RR: 5,                   // 印の動く速さの上限 [°/s]・[1/s]
    SEMI: 45,                          // セミアシストが出口で戻し始めたら、直線に出るまで、印をこれより内に置く [°]（外のままだと、セミが直線の向きを保ち続けて次のターンを切れない）
    CUT: 12                            // モーター角がこれを越えたら「切り始め」[°]
  };
  var AB0 = { start: 85, stam: 80, turn: 85, prop: 80, maint: 70 };   // 師匠の能力を渡されないとき
  // モーター角 [rad 左＋] → スティックの角度 [° 右＋]。いまの設定の逆を探す：ハンドルの効き方（SLOW.K.CV）・低速の効き・セミアシストが補う分も含める。S＝その時の艇の速さと回頭
  function stickOf(S, dl) {
    var semi = _AS.C.ON && S.u >= 4, lo = -90, hi = 90, d, i, m; if (!semi && Math.abs(dl) < 0.15 * D) return 0;
    for (i = 0; i < 13; i++) { m = (lo + hi) / 2; d = _SL.delta(_PH, S, m); if (semi) d += _AS.damp(_PH, S, m, d); if (d > dl) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }
  // 相手の艇の写し：師匠の考えの中だけで使う。先読みの計算を始めさせない（本物の艇の考えには触らない）
  function other(w, b) { return Object.create(b, { tl: { value: null, writable: true }, tlK: { get: function () { return b.A.k; } }, thJ: { value: null, writable: true }, thT: { get: function () { return w.t; } }, s1: { value: { end: true }, writable: true } }); }
  function make(w, m) { m = m || {}; var c = { w: w, m: { tac: m.tac || 'sen', pr: m.pr == null ? 0.5 : m.pr, ab: m.ab || AB0 }, g: null, on: false, path: null, cut: null, mark: { th: 0, r: 0 }, ev: 0, J: null }; return c; }
  function off(c) { c.on = false; c.g = c.path = c.cut = c.J = null; }
  // いま手本を出してよいか：手動で、ラインを越えてからゴールまで
  function can(w) { var b = w.me, S = b.S; return w.go && !b.auto && !b.tp && b.cr == null && b.wd == null && !b.rt && !S.cap && !!(!w.sg || b.sg && b.sg.over) && !(b.pt && !b.pt.set); }
  function begin(c) {
    var w = c.w, me = w.me, m = c.m, t = _LU.tacOf(m.tac, me.co), A = _W.mindA(me, t, m.pr), q = { S: {}, ab: m.ab };
    _SK.fit(q, t); A.next = Math.cos(me.S.psi) >= 0 ? 0 : 1; A.k = me.tcH || 0; A._pOff = 0;
    c.t0 = w.t0; c.S = me.S;
    var g = { i: -1, fr: me.fr, co: me.co, S: me.S, W: me.W, wall: me.wall, A: A, sk: q.sk, ab: m.ab, auto: true, tp: null, cr: null, wd: null, rt: null, sg: me.sg, pt: me.pt, inT: 0, inD: 0 };
    c.g = { me: g, rivals: w.rivals.map(function (b) { return other(w, b); }), opt: w.opt, sg: w.sg, t: w.t };
    c.ev = 0; c.J = null; c.on = true; c.path = null; c.mark.th = 0; c.mark.r = 1; c.mark.on = false; c.mark.v = c.mark.to = 0;
  }
  // スティックの角度 → モーター角 [rad]。stickOf の逆
  function dlOf(S, th) { var d = _SL.delta(_PH, S, th); return _AS.C.ON && S.u >= 4 ? d + _AS.damp(_PH, S, th, d) : d; }
  // 切り始めたとき：出口の向きを、コースの向きから測り直す。CPU は切り始めの艇の向きから測るので、人が先に曲がり始めていると、その分だけ回りすぎるまで出口と見なさず、直線でもターンの操作のままになる（59回目の技ターンと同じ決め方）
  function base(A, S, was) { if (A.mode === 'turn' && was !== 'turn' && !A.rd) A.h0 = S.psi - _U.wrapStep(S.psi - (A.next === 0 ? 0 : Math.PI)); return A.mode; }
  // LEAD 秒先までは、人の手が動かしている：今のスティックから、いま見えている印へ動いていくと見る。師匠の操作はそのあと
  function hand(J, q) {
    var f = (J.n + 1) * _S1.K.H / Math.max(0.01, K.LEAD); q.man = f <= 1; if (!q.man) return;
    q.thr = J.r0 + (J.r1 - J.r0) * f; q.del = J.d0 + (J.d1 - J.d0) * f;
  }
  // ---- 線：今の操作の考えのまま、物理で T 秒先まで走らせる ----
  function planTick(c) {
    var w = c.w, g = c.g.me, J = c.J, left = K.BUD, i, q, o;
    if (!J) {
      if (w.t < c.ev) return; c.ev = w.t + K.EV; var S = g.S, L = [];
      c.g.rivals.forEach(function (b) { if (b.cr != null || b.rt || b.S.cap) return; var d = Math.hypot(b.S.x - S.x, b.S.z - S.z); if (d < K.NEAR) L.push({ b: b, d: d }); });
      L = [g].concat(L.sort(function (a, b) { return a.d - b.d; }).slice(0, K.NB).map(function (e) { return e.b; }));
      J = c.J = { t0: w.t, wv: w.opt.wake && L.length > 1, src: _TH.snap(L, _TH.sAt(S.x, S.z)), P: [] }; var tk = g.A.tk; _TH.start(J, function () {}); J.sim[0].A.tk = tk;
      J.d0 = w.me.inD || 0; J.r0 = w.me.inT || 0; J.d1 = c.mark.on ? dlOf(w.me.S, c.mark.th) : J.d0; J.r1 = c.mark.on ? c.mark.r : J.r0;
      J.md = g.A.mode; left -= 10;
    }
    while (left > 0 && J.n * _S1.K.H < K.T) {
      q = J.sim[0]; hand(J, q); _S1.stepSim(J); J.md = base(q.A, q.S, J.md); left -= J.sim.length; o = q.S;
      J.P.push({ t: J.t0 + J.n * _S1.K.H, x: o.x, z: o.z, psi: o.psi, u: o.u, v: o.v, r: o.r, dl: q.dl, th: q.lv, turn: q.A.mode === 'turn', k: q.A.k });
    }
    if (J.n * _S1.K.H < K.T) return;
    c.J = null; c.path = J.P; c.cut = null;
    for (i = 0; i < J.P.length; i++) if (J.P[i].turn && Math.abs(J.P[i].dl) > K.CUT * D) { if (i) c.cut = J.P[i]; break; }   // もう切っているときは出さない
  }
  // 時刻 t の操作（前後 AVG 秒の平均）
  function at(P, t) { var h = _S1.K.H, i = (t - P[0].t) / h, a = Math.max(0, Math.round(i - K.AVG / h)), b = Math.min(P.length - 1, Math.round(i + K.AVG / h)), d = 0, r = 0, n = 0; for (var j = Math.min(a, P.length - 1); j <= b; j++) { d += P[j].dl; r += P[j].th; n++; } j = P[Math.max(0, Math.min(P.length - 1, Math.round(i)))]; return n ? { dl: d / n, r: r / n, q: j } : { dl: j.dl, r: j.th, q: j }; }
  function step1(v, to, m) { return v + Math.max(-m, Math.min(m, to - v)); }
  function tick(c, h) {
    var w = c.w; if (!can(w)) { if (c.on || c.g) off(c); return; }
    if (!c.g || c.t0 !== w.t0 || c.S !== w.me.S || c.g.rivals.length !== w.rivals.length) begin(c);
    var g = c.g.me, A = g.A, S = g.S, u; c.g.t = w.t; g.inT = w.me.inT; g.inD = w.me.inD; A.cch = 1; A.fin = w.me.A.fin; A.er = A.em = _SK.mean(g);
    // 考え：CPU と同じ順番（world.js の step）。使う計算の量だけ小さくする
    var use = _TL.K.BUD - K.THB; u = use + _S1.tick(c.g, use); _TH.tick(c.g, u + _TL.tick(c.g, u));
    _AP.sense(A, S, w._all, h, w.opt.wake ? w.waveOf(w.me) : null); var md = A.mode; _AP.step(_PH, A, S, h); base(A, S, md);
    planTick(c); if (!c.path) return;
    // 印：手で追えるように、小さな直しでは動かさず（直線は S0°、ターンは S1° 以上変わったとき）、動くときは滑り出して滑り込む。その遅れ 2/W 秒の分だけ、先の操作を読む
    var M = c.mark, tl = w.t + K.LEAD + 2 / K.W, p = at(c.path, tl), st = !p.q.turn && !at(c.path, tl + 0.4).q.turn, th, a;
    th = Math.abs(p.dl) < K.Z0 * D && st ? 0 : stickOf(p.q, p.dl);
    if (_AS.C.ON && _AS.st.mode === 1) c.sx = true; else if (Math.abs(S.x) < _AS.C.X_MARK) c.sx = false; if (c.sx) th = Math.max(-K.SEMI, th);
    if (Math.abs(th - M.to) > (st ? K.S0 : K.S1) || th === 0) M.to = th;
    a = K.W * K.W * (M.to - M.th) - 2 * K.W * M.v; M.v = Math.max(-K.RTH, Math.min(K.RTH, M.v + a * h)); M.th += M.v * h;
    M.r = step1(M.r, at(c.path, w.t + K.LEAD).r, K.RR * h); M.dl = p.dl; M.on = true;
  }
  return { K: K, make: make, tick: tick, can: can, off: off, stickOf: stickOf };
})();
if (typeof module !== 'undefined') module.exports = CCH;
