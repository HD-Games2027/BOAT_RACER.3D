// ===== 先読み（THK） 42回目・ユーザー決定（2026-12-23） =====
// マークの手前〜ターンの前半で、いくつかの手を物理で数秒先まで走らせて比べ、いちばんいい手を選ぶ
//  ・前の艇を抜けそう（どれかの手で、先読みの終わりに前の艇と並ぶ・前に出る）→ 抜くための最善手
//  ・抜けそうにない差 → 後ろの艇に抜かれないための最善手
//  ・自分や相手の切り遅れ（腕のずれ A.er）は前もってわからないので、予定どおりに切るとして読む
// 当てたほうが得なら当てる手も選ばれる（艇どうし・帯の当たりは本番と同じ計算）。引き波は入れない
// 画面に依存しない単独のモジュール（node・Worker でも動く）。world.js が毎コマ tick を呼び、選んだ手は A.tk に入れる（使うのは autopilot.js）
var THK = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null;
  var _PH = rq ? rq('./phys.js') : PH, _AP = rq ? rq('./autopilot.js') : AP, _C = rq ? rq('./course.js') : CRS, D = Math.PI / 180;
  var K = {
    ON: 1,
    T: 3.2, H: 1 / 30,            // 先読みの長さ・刻み [s]
    F0: 52, F1: 10, TURN: 100,  // 考える区間：マークの手前 F0〜F1 m と、ターンに入って向きが TURN° 変わるまで
    RE: 0.6,                    // 考え直す間隔 [s]
    NEAR: 18, NB: 3,            // 相手：これより近い艇だけ [m]・多くてもこの数（自分のほかに）
    MVN: 4,                     // 比べる手の数（MOVES の先頭から）
    LAT: 0.4,                     // 考える時間 [s]：まず今の動きのまま LAT 秒先まで進めた状況を作り、そこから手を比べる。選んだ手は LAT 秒たってから使う（計算を小分けにしても、答えが古くならない）
    BUD: 160,                   // 1コマ（1/120秒）に進める計算の量 [艇・刻み]
    PASS: 0.5,                  // 先読みの終わりに、前の艇よりこれ以上前なら「抜けそう」[m]
    AHEAD: 25,                  // 前の艇として見る距離 [m]
    MARG: 1.5,                  // 今のままより、これ以上よい手だけ選ぶ [m]
    HITP: 20, NEARP: 8, NEARD: 2.9, // 67回目：10・5→20・8（1周1Mの入り方 sashi1m.js・2マーク以降の線 turnline.js は25・10。ここだけ半分以下で、回り始めてから当たる手を選びやすかった）。
    // 先読みの中で当たる手・中心どうしが NEARD m より近づく手から引く量 [m]（相手は予定どおりに動くとは限らないので、際どい手を割り引く）
    PR0: 1.6, PR1: 1.2,          // 50回目：性格。際どい手・当たる手から引く量の倍率＝PR0−PR1×性格（慎重0で1.6倍・ふつう1倍・強気100で0.4倍）。当たったときの損は物理どおりで、性格では変わらない
    VW: 1.0,                    // 先読みの終わりの速さの重み [s]
    RANK: 12, OWN: 0.5, GAPM: 12 // 着順1つの重み [m]・守りのときの自分の進みの重み・後ろとの差を数える上限 [m]
  };
  // 手：lv レバーの上限、dk 切りの倍率、dl 切り始めを遅らせる量 [m]（−で早める）、ns 寄せ・絞りをやめる、ty 回り方の型（autopilot の TURNS：0 差し・2 まくり）、d 続ける時間 [s]
  var MOVES = [
    { n: 'そのまま' },
    { n: '早く切る', dl: -4, d: 2 },
    { n: '外を大きく', dk: 0.7, ns: 1, d: 1 },
    { n: '落として差す', lv: 0.4, ns: 1, d: 0.8 },
    { n: 'まくる', ty: 2, d: 3 },
    { n: '差す', ty: 0, ns: 1, d: 3 }
  ];
  var N = { job: 0, atk: 0, def: 0, step: 0, mv: MOVES.map(function () { return 0; }) };
  var R0 = _C.R0, X1 = _C.M1.x, X2 = _C.M2.x, wrap = _C.lapWrap;
  function sAt(x, z) { return x > X1 ? X1 + R0 * Math.atan2(x - X1, z) : x < X2 ? X1 + Math.PI * R0 + (X1 - X2) + R0 * Math.atan2(X2 - x, -z) : z >= 0 ? x : X1 + Math.PI * R0 + (X1 - x); }
  // 写しは { ...x } で丸ごと作ってから、要らない項目を空にする（1項目ずつ足して作ると、ブラウザの中で「表引き」の遅い形になり、先読みの計算が全部遅くなる）
  function cS(S) { var o = { ...S }; for (var k in o) if (typeof o[k] !== 'number') o[k] = undefined; if (S.spn) o.spn = { first: S.spn.first, last: S.spn.last }; return o; }
  function cA(A) { var o = { ...A }; o._os = o._wq = o.onSw = o.log = undefined; o.tch = {}; o.skO = null; o.er = A.em || 0; return o; }
  var cW = (rq ? rq('./util.js') : UTL).copyWall;
  // 手動の艇の読み：操作は見えないが、「いまの線のまま走り、次のマークを回る」とほかの艇と同じように読む。向きと位置だけから、自動運転の頭を1つ作って先読みの中で走らせる
  //  前は、手動の艇だけ「いまのハンドルとレバーのまま」進むと読んでいた。直線では1マークを回らずに通り過ぎることになり、CPUには自艇の内がいつも空いて見えていた
  function guess(b, mk, t) {
    var S = b.S, A = b.gA || (b.gA = mk()), dir = S.x > X1 || S.x < X2 ? (S.x > 0 ? 1 : -1) : S.z >= 0 ? 1 : -1, c = Math.cos(S.psi) * dir;
    if (S.x * dir < 150 && S.z * dir > 0 && c < 0.5 && S.x * dir < 0) dir = -dir;                                     // 前のターンの出口で、まだ向きが戻りきっていない艇は、そのターンの途中
    var tn = !(S.x * dir < 150 && S.z * dir > -0.3 && Math.cos(S.psi) * dir > 0.5);
    A.tt = t; A.id = b.fr; A.k = b.tcH || 0; A.next = dir > 0 ? 0 : 1; A.er = A.em = 0; A.pre = !!(b.sg && !b.sg.over); A.mode = tn ? 'turn' : 'straight'; A.ep = null; A.fin = b.A && b.A.fin;
    if (tn) { var r = wrap2(S.psi - (dir > 0 ? 0 : Math.PI)); if (r < -Math.PI / 2) r += 2 * Math.PI; A.h0 = S.psi - r; A.t = 99; A.tc = null; }
    return A;
  }
  function wrap2(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
  // 先読みに入れる写し。直線では、いまの線のまま次のマークへ向かう
  function mind(o) {
    if (o.rt || !manual(o) || !o.gA) return cA(o.A);
    var A = cA(o.gA), S = o.S, d = A.next === 0 ? 1 : -1, s = S.x * d, z = Math.max(4, Math.min(34, S.z * d));
    if (A.mode === 'straight') { A.ep = { k: A.k, eT: z, s0: s, d0: z, s1: 80, sm: 80, cost: 0, m0: 0, ln: true }; A.epT = t0(A); A.reT = 1e9; A.adjT = 1e9; A.slK = A.k; A.slD = z; }
    return A;
  }
  function t0(A) { return A.tt || 0; }
  function blind(o) { return manual(o) && (!o.gA || o.rt); }
  function risk(A) { return Math.max(0, K.PR0 - K.PR1 * (A.pers != null ? A.pers : 0.5)); }   // 性格：危ない手をどれだけ嫌うか
  function manual(b) { return !!b.rt || !(b.auto || b.cr != null || b.wd != null || b.tp); }
  function wants(w, b) {
    var A = b.A, S = b.S; if (A.en && A.en.k === A.k && A.mode !== 'turn') return false;   // 59回目：技ターンの入り方は entry.js が決める
    if (A.xp && A.k === 0 && A.mode !== 'turn') return false;   // 56回目：1周1Mの差しの入り方を選んだ艇は、それをやり切る（sashi1m.js）
    if (A.mode === 'turn' && A.sw_ && A.sw_.ld) return false;   // 185回目：いちばん内の艇がマークの近くを回る線は、出口までで得をする。ここの先読み（T 秒＝ターンの途中まで）で比べると「外を大きく」が良く見え、途中でやめて遅れていた
    if (!(b.auto || b.tp) || b.cr != null || b.wd != null || b.pt && !b.pt.set || A.pre || A.rd || A.rcv || A.wd || A.fin || b.thJ) return false;
    if (b.sg && !b.sg.over && w.sg) return false;
    if (b.thT != null && w.t - b.thT < K.RE && w.t >= b.thT) return false;
    var dir = A.next === 0 ? 1 : -1, f = 150 - S.x * dir;
    return A.mode === 'turn' ? S.psi - A.h0 < K.TURN * D : f < K.F0 && f > K.F1;
  }
  function begin(w, b, all) {
    b.thC = (b.thC || 0) + 1;
    var S = b.S, L = []; b.thT = w.t;
    for (var i = 0; i < all.length; i++) { var o = all[i]; if (o === b || o.cr != null || o.rt) continue; var d = Math.hypot(o.S.x - S.x, o.S.z - S.z); if (d < K.AHEAD) L.push({ b: o, d: d }); }
    L.sort(function (p, q) { return p.d - q.d; }); if (!L.length || L[0].d > K.NEAR) { b.A.tk = null; return; }
    L = [b].concat(L.slice(0, K.NB).map(function (q) { return q.b; }));
    var p0 = sAt(S.x, S.z);
    var mv = []; for (i = 0; i < K.MVN; i++) if (MOVES[i].lv == null || b.A.mode !== 'turn') mv.push(i);
    b.thJ = { rk: risk(b.A), mv: mv, t0: w.t, pre: K.LAT > 0, k: b.A.k, m: 0, n: 0, sim: null, res: [], src: L.map(function (o) { return { S: cS(o.S), A: mind(o), W: cW(o.wall), man: blind(o), thr: o.inT || 0, del: o.inD || 0, p: wrap(sAt(o.S.x, o.S.z) - p0) }; }) };
    N.job++;
  }
  function setup(J) {
    var mv = J.pre ? MOVES[0] : MOVES[J.mv[J.m]]; J.n = 0; J.hit = 0; J.gap = 1e9;
    J.sim = J.src.map(function (q, i) { var A = cA(q.A), S = cS(q.S); if (q.S.spn) S.spn = { first: q.S.spn.first, last: q.S.spn.last }; if (!i && !J.pre) A.tk = J.m ? tkOf(mv, A.tt) : null; S._A = q.man ? null : A; return { S: S, A: A, W: cW(q.W), man: q.man, thr: q.thr, del: q.del, p: q.p, s: sAt(S.x, S.z) }; });
    J.os = J.sim.map(function (q) { return q.S; });
  }
  function tkOf(m, t) { return { n: m.n, lv: m.lv, dk: m.dk, dl: m.dl || 0, ns: m.ns, ty: m.ty, tE: t + (m.d || 1) }; }
  function stepSim(J) {
    var h = K.H, i, j, q, M = J.sim;
    for (i = 0; i < M.length; i++) {
      q = M[i]; var thr = q.thr, del = q.del;
      if (!q.man) { _AP.sense(q.A, q.S, J.os, h, null); var o = _AP.step(_PH, q.A, q.S, h); thr = o.r; del = _PH.holdCut(q.S, _PH.stickToDelta(o.th), 19); }
      _PH.step(q.S, { thr: thr, delta: del, wv: null }, h); _C.hitWall(q.S, q.W, h); _C.hitStand(q.S, h);
    }
    for (i = 0; i < M.length; i++) for (j = i + 1; j < M.length; j++) { var jj = _PH.collide(M[i].S, M[j].S); if (!i) { if (jj > 30) J.hit = 1; var gx = M[0].S.x - M[j].S.x, gz = M[0].S.z - M[j].S.z, gg = gx * gx + gz * gz; if (gg < J.gap) J.gap = gg; } }
    for (i = 0; i < M.length; i++) { q = M[i]; var s = sAt(q.S.x, q.S.z); q.p += wrap(s - q.s); q.s = s; }
    N.step += M.length; J.n++;
  }
  // 先読みの終わりの位置（速さも足す）
  function end(J) { return J.sim.map(function (q) { var c = Math.cos(q.S.psi), sn = Math.sin(q.S.psi), vx = q.S.u * c - q.S.v * sn, vz = -q.S.u * sn - q.S.v * c, x = q.S.x, z = q.S.z, tx, tz, m = x > X1 ? X1 : x < X2 ? X2 : null; if (m == null) { tx = z >= 0 ? 1 : -1; tz = 0; } else { var r = Math.hypot(x - m, z) || 1; tx = z / r; tz = -(x - m) / r; } return q.p + K.VW * (vx * tx + vz * tz); }); }
  function pick(J) {
    var R = J.res, src = J.src, fr = -1, i, m;
    for (i = 1; i < src.length; i++) if (src[i].p > 0 && (fr < 0 || src[i].p < src[fr].p)) fr = i;     // すぐ前の艇（進みで見る）
    var can = false; if (fr > 0) for (m = 0; m < R.length; m++) if (R[m][0] - R[m][fr] > K.PASS) can = true;
    var best = 0, sc = [];
    for (m = 0; m < R.length; m++) {
      var e = R[m], rank = 0, back = K.GAPM; for (i = 1; i < e.length; i++) { if (e[i] > e[0]) rank++; if (src[i].p <= 0) back = Math.min(back, e[0] - e[i]); }
      sc[m] = can ? -K.RANK * rank + Math.min(e[0] - e[fr], K.GAPM) + K.OWN * e[0] : -K.RANK * rank + back + K.OWN * e[0];
      sc[m] -= e.pen;
      if (sc[m] > sc[best]) best = m;
    }
    if (best && sc[best] < sc[0] + K.MARG) best = 0;
    return { m: J.mv[best], atk: can };
  }
  function use(b, r) { b.A.tk = r.m ? tkOf(MOVES[r.m], b.A.tt) : null; N[r.atk ? 'atk' : 'def']++; N.mv[r.m]++; }
  function tick(w, used) {
    if (!K.ON) return; var all = [w.me].concat(w.rivals), i, b, left = K.BUD - (used || 0), any = true;
    for (i = 0; i < all.length; i++) if (wants(w, all[i])) begin(w, all[i], all);
    while (left > 0 && any) {
      any = false;
      for (i = 0; i < all.length && left > 0; i++) {
        b = all[i]; var J = b.thJ; if (!J) continue;
        if (J.k !== b.A.k || !(b.auto || b.tp) || b.cr != null || b.rt || b.A.rd) { b.thJ = null; continue; }
        if (J.ans) { if (w.t - J.t0 >= K.LAT) { b.thJ = null; use(b, J.ans); } continue; }
        any = true; if (!J.sim) setup(J);
        var need = Math.round((J.pre ? K.LAT : K.T) / K.H), c = Math.min(need - J.n, 10); while (c-- > 0) { stepSim(J); left -= J.sim.length; }
        if (J.n < need) continue;
        if (J.pre) { J.pre = false; J.src = J.sim.map(function (q) { return { S: q.S, A: q.A, W: q.W, man: q.man, thr: q.thr, del: q.del, p: q.p }; }); var p0 = J.src[0].p; J.src.forEach(function (q) { q.p -= p0; }); J.sim = null; continue; }
        var en = end(J); en.pen = J.rk * ((J.hit ? K.HITP : 0) + (J.gap < K.NEARD * K.NEARD ? K.NEARP : 0)); J.res.push(en); J.sim = null; J.m++;
        if (J.m >= J.mv.length) { J.ans = pick(J); if (w.t - J.t0 >= K.LAT) { b.thJ = null; use(b, J.ans); } }
      }
    }
  }
  // 先読みのもと：いまの各艇の写し（sashi1m.js・turnline.js が使う）。p0＝自分の進み
  function snap(L, p0) { return L.map(function (o) { return { S: cS(o.S), A: mind(o), W: cW(o.wall), pts: o.W.pts, man: blind(o), thr: o.inT || 0, del: o.inD || 0, p: wrap(sAt(o.S.x, o.S.z) - p0) }; }); }
  // 先読みの1本を始める用意（entry.js・turnline.js）：写し J.src から艇を作る。先頭（自分）だけ first(A) で試す入り方を持たせる
  function start(J, first) {
    J.n = 0; J.t = J.t0; J.w = null; J.hit = 0; J.gap = 1e9;
    J.sim = J.src.map(function (q, i) { var A = cA(q.A), S = cS(q.S); if (!i) { first(A); A.tk = null; } S._A = q.man ? null : A; return { S: S, A: A, W: cW(q.W), K: { pts: q.pts.slice(), acc: 0 }, man: q.man, thr: q.thr, del: q.del, p: q.p, s: sAt(S.x, S.z) }; });
    J.os = J.sim.map(function (q) { return q.S; });
  }
  return { K: K, N: N, start: start, tick: tick, copyS: cS, copyA: cA, guess: guess, mind: mind, blind: blind, copyW: cW, snap: snap, sAt: sAt, wrap: wrap, risk: risk };
})();
if (typeof module !== 'undefined') module.exports = THK;
