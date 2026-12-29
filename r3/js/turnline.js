// ===== 2マーク以降のターンの線（TLN） 64回目 =====
// 自動の艇が、直線の中ほどで「どの線から・どこで・どう切るか」を、前の艇の引き波も入れて物理で次の直線まで走らせて比べ、いちばん早く抜けられるものを選ぶ
//  ・前は、直線で引き波の筋に乗る損は見ていたが、ターン中に踏む引き波は見ていなかった。後ろの艇は毎ターン引き波で0.2〜0.6秒遅れ、着差が実際の約2倍に開いていた
//  ・先読みのしかたは sashi1m.js と同じ（ほかの艇は今の作戦のまま・切り遅れは読めない）。先頭も選ぶ（74回目から）
// 画面に依存しない単独のモジュール（node・Worker でも動く）。world.js が毎コマ tick を呼び、選んだ入り方を A.xp に入れる（k＝何個目のターンか。使うのは autopilot.js）
var TLN = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null;
  var _TH = rq ? rq('./think.js') : THK, _S1 = rq ? rq('./sashi1m.js') : S1M;
  var K = {
    ON: 1, LB: 999,             // LB：先頭（前 AH m に艇がいない）が線を選ぶのは、後ろ LB m 以内に艇がいるとき [m]。999＝いつも選ぶ（74回目。前は25で、余裕のある先頭は遅い線のまま回り、まくりに追いつかれていた）
    X0: 10, X1: 92,             // 考え始める位置・ここまでに答えが出なければ今までどおり（直線の座標。中央0・マーク150）[m]。87回目：38→10（決めるのが遅く、寄せる動きが遅れる艇がいた）
    AH: 110, SIDE: 20, NB: 3,   // 一緒に走らせる相手：前 AH m・後ろと横 SIDE m まで、近い順に NB 艇
    T: 13, XE: 60,              // 先読みの長さの上限 [s]・次の直線のここまで来たら終わり（直線の座標で中央の手前）[m]
    BUD: 160,                   // 1コマに進める計算の量 [艇・刻み]（think.js・sashi1m.js と合わせてこの量まで）
    HITP: 25, NEARP: 10, NEARD: 3.3,   // 当たる・際どい線から引く量 [m]（性格で0.4〜1.6倍）
    NEAR: 2.5, MARG: 2                     // 今までの走りより、これ以上よいときだけ選ぶ [m]
  };
  // 線の候補。dT 寄せる線 [m]、f 切り始め（マークの手前 m。K.CUT が足される）、ty 回り方の型（0 差し・1 先マイ・2 まくり）、tl・tt 回り始めのレバーと時間 [s]
  function way(dT, f, ty, tl, tt) { return { s0: 0, ov: 3.3, lk: 34, dT: dT, f: f, ty: ty, tl: tl, tt: tt }; }
  // 87回目：候補を今の旋回（78回目の物理）に合わせ直した。前は曲がりやすかったころの値のままで、線の好みが1m違うだけで1周0.5秒遅い回り方しか選べない艇がいた
  //  どの線でも、先頭がふつうに回るときと同じレバー（0.55×1.2秒）と切り始め（マークの手前 23.5〜24.5m）＝どの線でも同じ速さ（検証/tlgrid.js。1艇・平水。もっと速い切り始めもあるが、1着のタイムが実測より1.5秒速くなるので使わない）
  var WAYS = [way(8, 23, 0, 0.5, 1.1), way(10, 24, 0, 0.5, 1.1), way(12, 23.5, 1, 0.55, 1.2), way(14, 23.5, 1, 0.55, 1.2), way(16, 23.5, 1, 0.55, 1.2), way(18, 23.5, 1, 0.55, 1.2), way(20, 23.5, 1, 0.55, 1.2), way(23, 24.5, 1, 0.55, 1.2), way(23, 30, 2, 1, 0), way(26, 23, 1, 0.55, 1.2), way(26, 30, 2, 1, 0), way(29, 23, 1, 0.55, 1.2), way(29, 30, 2, 1, 0), way(32, 30, 2, 1, 0)];
  var N = { job: 0, way: WAYS.map(function () { return 0; }), none: 0, late: 0 };
  var sg = (rq ? rq('./util.js') : UTL).sgn;
  function wants(b) {
    var A = b.A, S = b.S, s; if (!b.auto || b.cr != null || b.wd != null || b.rt || A.k < 1 || A.mode !== 'straight' || A.fin || A.rcv || A.rd || A.wd || A.pre || b.tlK === A.k) return false;
    s = S.x * sg(A); return s > K.X0 && s < K.X1 - 25 && S.z * sg(A) > 2 && Math.cos(S.psi) * sg(A) > 0.9 && S.u > 12;
  }
  function begin(w, b, all) {
    var p0 = _TH.sAt(b.S.x, b.S.z), L = [], lead = true, back = 999; b.tlK = b.A.k;
    all.forEach(function (o) { if (o === b || o.cr != null || o.rt) return; var p = _TH.wrap(_TH.sAt(o.S.x, o.S.z) - p0); if (p > 0 && p < K.AH) lead = false; if (p <= 0) back = Math.min(back, -p); if (p < K.AH && p > -K.SIDE) L.push({ b: o, d: Math.abs(p) }); });
    if (lead && back > K.LB) return;
    L.sort(function (x, y) { return x.d - y.d; }); L = [b].concat(L.slice(0, K.NB).map(function (q) { return q.b; }));
    b.tl = { m: 0, k: b.A.k, t0: w.t, eT: b.A.ep && b.A.ep.k === b.A.k ? b.A.ep.eT : null, wv: w.opt.wake && L.length > 1, res: [], sim: null, src: _TH.snap(L, p0) };
    N.job++;
  }
  function pack(m, k) { if (!m) return null; var o = {}, q = WAYS[m - 1]; for (var i in q) o[i] = q[i]; o.k = k; return o; }
  function score(J) {
    var q = J.sim[0], S = q.S, V = S.u * Math.cos(S.psi) - S.v * Math.sin(S.psi);
    return q.p + Math.abs(V) - 21 * J.n * _S1.K.H - _TH.risk(J.src[0].A) * (K.HITP * J.hit + (J.gap < K.NEARD * K.NEARD ? K.NEARP : 0));   // 終わりの速さ1m/s＝約1m。時間は21m/sで距離に直す
  }
  function tick(w, used) {   // 戻り値＝このコマで使った計算の量
    if (!K.ON) return 0; var all = [w.me].concat(w.rivals), i, b, J, left = K.BUD - (used || 0), on = null;
    for (i = 0; i < all.length; i++) { b = all[i]; J = b.tl; if (!J) continue; if (b.A.k !== J.k || b.A.mode !== 'straight' || !b.auto || b.cr != null || b.wd != null || b.S.x * sg(b.A) > K.X1) { b.tl = null; N.late++; } else on = b; }
    while (left > 0) {
      if (!on) { for (i = 0; i < all.length; i++) if (wants(all[i]) && (!on || all[i].S.x * sg(all[i].A) > on.S.x * sg(on.A))) on = all[i]; if (!on) break; begin(w, on, all); if (!on.tl) { on = null; continue; } }
      J = on.tl; if (!J.sim) _TH.start(J, function (A) { A.xp = pack(J.m, J.k); }); var end = false, q = J.sim[0].S, dr = sg(on.A);
      while (left > 0 && !end) { _S1.stepSim(J); left -= J.sim.length; end = J.n * _S1.K.H >= K.T || q.z * dr < 0 && q.x * dr < K.XE; }
      if (!end) break;
      J.res.push(score(J)); J.sim = null;
      while (K.NEAR && J.eT != null && J.m < WAYS.length && Math.abs(WAYS[J.m].dT - J.eT) > K.NEAR) { J.m++; J.res.push(-1e9); }   // 直線は、決めた線の近くだけから選ぶ
      if (++J.m > WAYS.length) { var r = J.res, best = 0; r.forEach(function (v, n) { if (v > r[best]) best = n; }); if (best && r[best] < r[0] + K.MARG) best = 0; if (best) { on.A.xp = pack(best, J.k); N.way[best - 1]++; } else N.none++; if (api.dbg) api.dbg(on, J, best); on.tl = null; on = null; }
    }
    return K.BUD - (used || 0) - left;
  }
  var api = { K: K, N: N, WAYS: WAYS, tick: tick }; return api;
})();
if (typeof module !== 'undefined') module.exports = TLN;
