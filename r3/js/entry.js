// ===== 技ターンの入り方（ENT） 59回目 =====
// 手動から自動の技ターンに切り替わったとき、いまの位置・向きから「どこで切り始めるか」を決め、そこへまっすぐ向かう
//  ・前は、戦法ごとの決まった線（先マイ8・差し9・まくり20m）へ60mの間に寄ろうとして、艇首が大きく振れてから戻っていた
//  ・まず式 G（1艇・平水で総当たりした、いちばん速い入り方）で決め、そのあと、まわりの艇と引き波を入れて物理で裏の直線まで走らせ、よりよい入り方があれば直す
//  ・狙うのは線ではなく、切り始めるときの艇首の向き。線に乗せようとすると、寄せてから戻す動き（艇首の振れ）が必ず出る。いまの向きから狙いの向きへなめらかに変え、そのまま切り始める
// 画面に依存しない単独のモジュール（node・Worker でも動く）。入り方 A.en = { k 何個目のターンか, f 切り始め（マークの手前 m）, a 切り始めまで保つ艇首の向き [°]（直線に対して。内＝＋）, tl・tt 回り始めのレバーと時間 [s], ty 回り方の型 }
var ENT = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, D = Math.PI / 180;
  var K = {
    ON: 1, 
    SM: 0.2, KP: 1.8, KR: 0.35, LIM: 9, LIM2: 25,   // 狙う向きのなめらかさ [s]・向きのずれと回頭への効き・舵の上限 [°]（LIM2：向きが大きくずれて入ったとき）
    AMIN: -9, AMAX: 12,                   // 切り始めの向きの範囲 [°]
    BUD: 110, FEND: 6,                    // 1コマの計算の量 [艇・刻み]・切り始めの何m手前まで直してよいか
    NB: 3, NBD: 25, T: 9, XE: 80,         // 一緒に走らせる相手の数・範囲 [m]・長さの上限 [s]・ここ（次の直線）まで来たら終わり [m]
    HITP: 25, NEARP: 10,             // 当たる／際どい入り方から引く量 [m]（性格で0.4〜1.6倍）
    MARG: 2.5                             // 今の入り方より、これ以上よいときだけ変える [m]
  };
  // 線 d m・いまの向き c° から、切り始めの向き a と位置 f を出す式。いる線を CS×c ずらした q で引く（内を向いているほど、着くころには内にいる）
  //  1艇・平水で、線3〜33m・向き−16〜16° ごとに約200通りを総当たりして合わせた。内にいれば外へ、外にいれば内へ、1mあたり約1°だけ向ける
  //  ウイリーは握ったまま（レバー1）、Vは 0.56 に落として切るのがいちばん速い
  //  63回目：旋回の合わせ直しに合わせ、q0 を 17・14.5→14.5・12、f を 31→33 に。ウイリーのレバーは 1→0.7（握ったままだと、手動の技ターンだけが同じ艇の自動より3周で約5秒速くなる）（自動運転の K.CUT も足される）
  var CS = 0.25, G = { 1: { q0: 14.5, kq: 1.1, f: 33, fc: 0.15, fi: 0.6, fo: 0, tl: 0.7, tt: 1.2 }, 2: { q0: 12, kq: 1, f: 24.5, fc: 0, fi: 0.4, fo: 0.4, tl: 0.56, tt: 0.7 } };   // fc：内へ1°向いているごとに遅く切る量 [m]。fi・fo：q が8より内・21より外のとき、1mあたり遅く・早く切る量 [m]
  var wrap = (rq ? rq('./util.js') : UTL).wrapRound;
  var clamp = (rq ? rq('./util.js') : UTL).clamp;
  var sg = (rq ? rq('./util.js') : UTL).sgn;
  function mk(k, f, a, tl, tt, tk) { return { k: k, f: f, a: a, tl: tl, tt: tt, ty: tk === 2 ? 0 : tl < 1 ? 1 : 2 }; }
  function course(A, S) { return wrap(S.psi - (sg(A) > 0 ? 0 : Math.PI)) + Math.atan2(S.v, Math.max(1, S.u)); }   // 直線に対する進みの向き（内＝＋）
  // いまの線と向きから、入り方を決める
  function plan(A, S) {
    var v = S.tk === 2, g = G[v ? 2 : 1], c = course(A, S) / D, q = S.z * sg(A) - CS * c, far = !v && q > 24.5 + 0.35 * Math.max(0, c);   // far：外すぎる線のウイリーは、大きく内へ向けずに早めに切る（同じくらい速く、振れが小さい）
    var f = far ? 36 : g.f - g.fc * c - g.fi * clamp(8 - q, 0, 12) + g.fo * clamp(q - 21, 0, 15), h = far ? 1.05 * (q - 27.5) : g.kq * (q - g.q0);
    return mk(A.k, f, clamp(h, K.AMIN, K.AMAX), g.tl, g.tt, S.tk);
  }
  function set(A, S, e) { A.en = e; if (A.enC == null) A.enC = A.enB = course(A, S); }
  // 技ターンに入るとき（world.js の techStart から）
  //  1周1Mは艇が密集しているので、いまの線を保つ計画だけを渡し、回り方・切り始めは自動の艇と同じ混戦の判断（autopilot・think）に任せる
  function enter(A, S) {
    if (!K.ON) return; if (A.k > 0) { set(A, S, plan(A, S)); return; }
    var s = S.x * sg(A), d = clamp(S.z * sg(A) - Math.sin(course(A, S)) * S.u * 0.5, 4, 34); A.ep = { k: A.k, eT: d, s0: s, d0: S.z * sg(A), s1: s + 20, sm: s + 20, cost: 0 }; A.epT = A.tt; A.hold = d;
  }
  // 1コマの舵 [rad]（直線の間。autopilot.js から）。狙う向き enC を、いまの進みの向きから e.a へなめらかに移して保つ
  function steer(A, S, dt) {
    var e = A.en, c = course(A, S), q = Math.min(1, dt / K.SM); A.enB += (e.a * D - A.enB) * q; A.enC += (A.enB - A.enC) * q;
    var L = (K.LIM + (K.LIM2 - K.LIM) * clamp((Math.abs(A.enC - c) / D - 5) / 5, 0, 1)) * D; return clamp(K.KP * (A.enC - c) - K.KR * S.r, -L, L);
  }
  // ---------- 物理で走らせて直す ----------
  function cands(b) {
    var A = b.A, S = b.S, e = A.en, a = [e], v = S.tk === 2;
    function add(df, da, tl) { a.push(mk(A.k, e.f + df, clamp(e.a + da, K.AMIN, K.AMAX), tl == null ? e.tl : tl, e.tt, S.tk)); }
    add(0, 3); add(0, -3); add(3, 0); add(-3, 0); add(3, -4); add(-3, 4); add(0, 0, v ? 0.45 : 0.75);
    add(-7, 0); add(-7, -5); add(-5, 0, v ? 0.45 : 0.75); add(6, 2);   // 遅く切って内の艇を先に行かせる・落として後ろへ回る・早く切って前へ出る
    return a;
  }
  function begin(w, b, all) {
    var T = _T(), S = b.S, L = all.filter(function (o) { return o !== b && o.cr == null && !o.rt; }).map(function (o) { return { b: o, d: Math.hypot(o.S.x - S.x, o.S.z - S.z) }; }).filter(function (q) { return q.d < K.NBD; }).sort(function (p, q) { return p.d - q.d; }).slice(0, K.NB).map(function (q) { return q.b; });
    var p0 = T.sAt(S.x, S.z);
    b.enJ = { m: 0, k: b.A.k, t0: w.t, wv: w.opt.wake, c: cands(b), res: [], sim: null, src: [b].concat(L).map(function (o) { return { S: T.copyS(o.S), A: T.copyA(o.A), W: T.copyW(o.wall), pts: o.W.pts, man: !!o.rt || !(o.auto || o.tp || o.wd != null), thr: o.inT || 0, del: o.inD || 0, p: T.wrap(T.sAt(o.S.x, o.S.z) - p0) }; }) };
  }
  function _AP() { return rq ? rq('./autopilot.js') : AP; }
  function _T() { return rq ? rq('./think.js') : THK; }
  function _S() { return rq ? rq('./sashi1m.js') : S1M; }
  function score(J) {
    var T = _T(), H = _S().K.H, e = J.sim.map(function (q) { return q.p; }), rank = 0, i, S = J.sim[0].S; for (i = 1; i < e.length; i++) if (e[i] > e[0]) rank++;
    return e[0] + S.u - 20 * J.n * H - 7 * rank - T.risk(J.src[0].A) * (K.HITP * J.hit + (J.gap < 10.9 ? K.NEARP : 0)) - (S.tF ? 0 : 8);   // 技が出ない入り方は選ばない
  }
  // 毎コマ。戻り値＝使った計算の量（think.js は残りを使う）
  function tick(w) {
    var b = w.me, A = b.A, S = b.S; if (!K.ON || !b.tp || !A.en) { b.enJ = null; return 0; }
    var room = 150 - S.x * sg(A) - A.en.f - _AP().K.CUT; if (A.mode !== 'straight' || A.k !== A.en.k || room < K.FEND) { b.enJ = null; return 0; }
    if (!b.enJ) { if (A.enN >= 2 || room < 14) return 0; A.enN = (A.enN || 0) + 1; begin(w, b, [w.me].concat(w.rivals)); }
    var J = b.enJ, left = K.BUD, X = _S();
    while (left > 0) {
      if (!J.sim) _T().start(J, function (A) { A.en = J.c[J.m]; });
      var end = false; while (left > 0 && !end) { X.stepSim(J); left -= J.sim.length; var q = J.sim[0].S, dr = sg(A); end = J.n * X.K.H >= K.T || q.z * dr < 0 && q.x * dr < K.XE; }
      if (!end) break;
      J.res.push(score(J)); J.sim = null;
      if (++J.m >= J.c.length) { var best = 0; J.res.forEach(function (v, i) { if (v > J.res[best]) best = i; }); if (best && J.res[best] > J.res[0] + K.MARG) { A.en = J.c[best]; } b.enJ = null; break; }
    }
    return K.BUD - left;
  }
  return { K: K, plan: plan, set: set, enter: enter, steer: steer, mk: mk, tick: tick, G: G };
})();
if (typeof module !== 'undefined') module.exports = ENT;
