// ===== 1周1Mの差しの入り方（S1M） 56回目 =====
// 得意戦法が差しの自動の艇が、スタートラインを越えたあと、いくつかの入り方を物理で裏の直線まで走らせて比べ、いちばんいいものを選ぶ
//  調べた結果（56回目）：4〜6コースの差しは、1〜3コースより約0.15秒（3m）前で1Mへ来るので、下げて内へ入る損と小さく回る得が打ち消し合い、決まった走り方1つではどれも得にならない。
//  場面ごとに選べば得になる：握ったまま早めに切って先行艇の後ろへ斜めに入る（まくり差し）・内へ寄せてから差す・今までどおり外を回る、のどれがよいかは並びで変わる
//  ・先読みの読み方は think.js と同じ（自分や相手の切り遅れは読めない、ほかの艇は今の作戦のまま）。ただし自分が踏む引き波は読む（読まないと、接触が1.5倍・着順の見込みが約1つ甘くなった）。先に決めた艇の入り方は、あとの艇の先読みに写る
// 画面に依存しない単独のモジュール（node・Worker でも動く）。world.js が毎コマ tick を呼び、選んだ入り方を A.xp に入れる（使うのは autopilot.js）
var S1M = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null;
  var _PH = rq ? rq('./phys.js') : PH, _AP = rq ? rq('./autopilot.js') : AP, _C = rq ? rq('./course.js') : CRS, _TH = rq ? rq('./think.js') : THK, _WK = rq ? rq('./wake.js') : WK, _WM = rq ? rq('./wakemap.js') : WM;
  var K = {
    ON: 1,
    X0: 18, X1: 75,             // 考え始める位置・ここまでに答えが出なければ今までどおり（直線の座標。スタートライン10・マーク150）[m]
    T: 9, XE: -50, H: 1 / 30,   // 先読みの長さの上限 [s]・ここ（裏の直線の x）まで来たら終わり・刻み [s]
    DM: 11,                     // これより内の線の艇は使わない [m]。68回目：16→11（2コースの差しも選ぶ。前は差し構えだけで、内から小さく回っても出口が1号艇と同じ幅24mまで膨らみ、100レースで1着1回だった）
    X2: 78, X3: 116, TOP: 2,   // 見直し（1マークの手前でもう一度だけ読む）：始める位置・ここまでに答えが出なければ1回目のまま [m]・1回目の次点をいくつ比べるか
    BUD: 160,                   // 1コマに進める計算の量 [艇・刻み]（think.js と同じ。区間が重ならないので、重さの最大は変わらない）
    VW: 1, RANK: 7, HITP: 25, NEARP: 10, NEARD: 3.3,   // 終わりの速さの重み [s]・着順1つの重み・当たる入り方・際どい入り方から引く量 [m]（性格で0.4〜1.6倍）
    WE: 2, WD: 14,        // 先読みで自分が踏む引き波を計算する：何刻みごとに・これより遠い波の種は見ない [m]
    MARG: 5                     // 今までの走りより、これ以上よいときだけ選ぶ [m]
  };
  // 入り方：s0 ここから始める [m]、dT 寄せる線（なし＝今の線のまま）[m]、ov 前の艇の後ろを横切ってよい差 [m]、lk 前を見る距離 [m]
  //  f 切り始め（マークの手前 m）、ty 回り方の型（0 差し・1 先マイ）、tl・tt 回り始めのレバーと時間 [s]
  //  マークの近く：横の位置ごとの、マークの約2.7mを回る切り方。[横の位置, 少し切り始める所 f1, その角 d1, 大きく切る所 f2, その角 d2, レバー, 時間, 寄せる量]（1艇・平水・スタート後の速さで、裏の直線までがいちばん速い値。間は直線でつなぐ）
  //  前の先マイの型は大きくふくらみ、差しの型はマークから4〜10m離れて回るので、内が空いていた
  var NR = [[10, 50, 3.5, 29.2, 31.6, 0.46, 1.6, 2.3], [12, 48, 4.5, 29.4, 31, 0.53, 1.77, 1.9], [14, 48.5, 4.8, 29.6, 31.9, 0.48, 1.56, 1.4], [17, 58, 5.6, 29.5, 30.9, 0.54, 1.66, 1], [20, 59, 6.1, 30.1, 30.6, 0.6, 1.7, 0.2], [23, 62, 6.3, 29.8, 30.4, 0.58, 1.7, -0.5], [26, 67, 6.5, 29.8, 29.5, 0.63, 1.74, -0.9], [30, 71, 7, 29.7, 30.6, 0.56, 1.47, -1]];
  function near(z, own) {   // own：寄せずに今の線のまま
    z = Math.max(10, Math.min(30, z)); var i = 0; while (i < NR.length - 2 && NR[i + 1][0] < z) i++;
    var a = NR[i], b = NR[i + 1], k = (z - a[0]) / (b[0] - a[0]), q = a.map(function (x, j) { return x + (b[j] - x) * k; });
    return { s0: 30, ov: 3.3, lk: 40, dT: own ? null : z + q[7], f: q[3] - 5, f1: q[1] - 5, d1: q[2], d2: q[4], sw: 1, ty: 2, tl: q[5], tt: q[6] };
  }
  var WAYS = [
    { s0: 55, dT: 16, ov: 3.3, lk: 28, f: 30, ty: 0, tl: 1, tt: 1.5 },
    { s0: 70, dT: 8, ov: 5, lk: 28, f: 30, ty: 1, tl: 0.85, tt: 1.5 },
    { s0: 40, dT: 12, ov: 3.3, lk: 18, f: 24, ty: 0, tl: 0.45, tt: 0.7 },
    near(14, true), near(14), near(17)
  ];
  // 上から：16mの線へ寄せ、30m手前で握ったまま切る／内へ深く寄せ、30m手前から先マイの型／12mの線へ寄せ、大きく落として差す／今の線のまま・約15mの線・18mの線から、マークの近くを回る（前の6つのうち、選ばれることが少なかった3つは外した）
  var N = { job: 0, way: WAYS.map(function () { return 0; }), none: 0 };
  function wants(w, b) { var A = b.A; return b.auto && b.cr == null && b.wd == null && A.k === 0 && A.mode === 'straight' && (A.cfg && A.cfg.ST) === 'sashi' && !A.pre && !(b.sg && !b.sg.over) && b.S.z > 0 && (!b.s1 ? b.S.z > K.DM && b.S.x > K.X0 && b.S.x < K.X1 : !!(b.s1.end && b.s1.top && b.S.x > K.X2 && b.S.x < K.X3 - 12)); }
  function begin(w, b, all) {
    var L = [b].concat(all.filter(function (o) { return o !== b && o.cr == null && !o.rt; })), p0 = _TH.sAt(b.S.x, b.S.z), two = !!b.s1, r1 = two ? b.s1.r : 0;
    // way：比べる入り方の番号（0＝今までどおり）。2回目は、1回目に選んだもの・今までどおり・次点
    var way = [0]; if (two) b.s1.top.forEach(function (i) { if (way.indexOf(i) < 0) way.push(i); }); else WAYS.forEach(function (q, i) { way.push(i + 1); });
    b.s1 = { m: 0, t0: w.t, wv: w.opt.wake, way: way, two: two, r1: r1, sim: null, res: [], src: _TH.snap(L, p0) };
    N.job++;
  }
  function setup(J) {
    J.n = 0; J.t = J.t0; J.w = null; J.hit = 0; J.gap = 1e9;
    J.sim = J.src.map(function (q, i) { var A = _TH.copyA(q.A), S = _TH.copyS(q.S); if (!i) { A.xp = J.way[J.m] ? WAYS[J.way[J.m] - 1] : null; if (J.way[J.m] !== J.r1) A.xpD = null; if (A.mode === 'straight') A.tk = null; } S._A = q.man ? null : A; return { S: S, A: A, W: _TH.copyW(q.W), K: { pts: q.pts.slice(), acc: 0 }, man: q.man, thr: q.thr, del: q.del, p: q.p, s: _TH.sAt(S.x, S.z) }; });
    J.os = J.sim.map(function (q) { return q.S; });
  }
  // 先読みの中の引き波：ほかの艇の波の種（wake.js）から、点 (x,z) の波を直接計算する（自分の艇のまわりだけなので、強度マップは作らない）
  function waveAt(J, x, z) {
    var h = 0, gx = 0, gz = 0, aer = 0, D2 = K.WD * K.WD;
    for (var k = 1; k < J.sim.length; k++) {
      var P = J.sim[k].K.pts, bh = 0, bx = 0, bz = 0;
      for (var i = 0; i + 1 < P.length; i++) {
        var p = P[i], dx = x - p.x, dz = z - p.z, f; if (dx * dx + dz * dz > D2) continue; f = dx * p.hx + dz * p.hz; if (f > 3 || f < -6) continue;
        var r = _WM.seg(p, P[i + 1], J.t - p.t, x, z); if (!r) continue;
        if (Math.abs(r.h) > Math.abs(bh)) { bh = r.h; bx = r.gx; bz = r.gz; } if (r.aer > aer) aer = r.aer;
      }
      h += bh; gx += bx; gz += bz;
    }
    return { h: h, gx: gx, gz: gz, aer: aer, I: _WM.intensity(h, aer) };
  }
  function stepSim(J) {
    var h = K.H, i, j, q, M = J.sim;
    if (J.wv && J.n % K.WE === 0) J.w = _PH.wave(M[0].S, function (x, z) { return waveAt(J, x, z); });
    for (i = 0; i < M.length; i++) {
      q = M[i]; var thr = q.thr, del = q.del;
      if (!q.man) { _AP.sense(q.A, q.S, J.os, h, null); var o = _AP.step(_PH, q.A, q.S, h); thr = o.r; del = _PH.holdCut(q.S, _PH.stickToDelta(o.th), 19); }
      if (!i) { q.lv = thr; q.dl = del; }   // 先頭の艇の操作（coach.js が読む）
      _PH.step(q.S, { thr: thr, delta: del, wv: i || !J.wv ? null : J.w }, h); _C.hitWall(q.S, q.W, h); _C.hitStand(q.S, h);
    }
    for (i = 0; i < M.length; i++) for (j = i + 1; j < M.length; j++) { var jj = _PH.collide(M[i].S, M[j].S); if (!i) { if (jj > 30) J.hit = Math.max(J.hit, Math.min(1, jj / 300)); var gx = M[0].S.x - M[j].S.x, gz = M[0].S.z - M[j].S.z, gg = gx * gx + gz * gz; if (gg < J.gap) J.gap = gg; } }
    for (i = 0; i < M.length; i++) { q = M[i]; var s = _TH.sAt(q.S.x, q.S.z); q.p += _TH.wrap(s - q.s); q.s = s; }
    J.t += h; if (J.wv) for (i = 1; i < M.length; i++) _WK.emit(M[i].K, M[i].S, J.t, h, _PH.P);
    J.n++;
  }
  // 終わりの位置（裏の直線を進む速さも足す）
  function score(J) {
    var e = J.sim.map(function (q) { var S = q.S, on = S.z < 0 && S.x < 150; return q.p + (on ? K.VW * Math.max(0, -(S.u * Math.cos(S.psi) - S.v * Math.sin(S.psi))) : 0); }), rank = 0;
    for (var i = 1; i < e.length; i++) if (e[i] > e[0]) rank++;
    return { e: e[0], T: J.n * K.H, rank: rank, pen: _TH.risk(J.src[0].A) * (K.HITP * J.hit + (J.gap < K.NEARD * K.NEARD ? K.NEARP : 0)) };
  }
  function val(r) { return r.e - 20 * r.T - K.RANK * r.rank - r.pen; }   // 終わりの時刻が入り方で違うので、20m/s で距離に直してそろえる
  // いちばんいい入り方。いま決めてあるもの（1回目は「今までどおり」）より MARG m 以上よくなければ変えない
  function done(b, J) {
    var sc = J.res.map(val), now = Math.max(0, J.way.indexOf(J.r1)), best = now, o = J.way.map(function (q, i) { return i; });
    o.forEach(function (i) { if (sc[i] > sc[best]) best = i; }); if (sc[best] < sc[now] + K.MARG) best = now;
    var r = J.way[best]; set(b, r, J.r1); if (r) N.way[r - 1]++; else N.none++;
    o.sort(function (x, y) { return sc[y] - sc[x]; });
    b.s1 = { end: true, r: r, top: J.two ? null : [r].concat(o.slice(0, K.TOP).map(function (i) { return J.way[i]; })), res: api.dbg ? J.res : null, bi: best };
  }
  function set(b, r, r1) { if (r === r1) return; b.A.xp = r ? WAYS[r - 1] : null; b.A.xpD = null; b.A.tk = null; }
  // いちばん内の艇：内の線からマークの近くを回り、内を空けない。隣の艇には寄せない
  function lead(w) {
    var all = [w.me].concat(w.rivals);
    all.forEach(function (b) {
      var A = b.A, S = b.S, inn = true, nx = 99, d = S.z - _C.warp(S.x, 1).z;   // d：帯からの横の位置（帯が折れて張り出している場では、その分を引く）
      if (!b.auto || !A || A.k !== 0 || A.mode !== 'straight' || A.pre || A.xp || b.cr != null || b.rt || A.ld1 || (b.sg && !b.sg.over) || !(S.x > 40 && S.x < 70 && S.z > 4 && Math.cos(S.psi) > 0.9)) return;
      A.ld1 = 1;
      all.forEach(function (o) { if (o === b || o.cr != null || o.rt || Math.abs(o.S.x - S.x) > 12 || Math.cos(o.S.psi) < 0.5) return; if (o.S.z - _C.warp(o.S.x, 1).z < d - 1) inn = false; else nx = Math.min(nx, A.m1 != null && o.A && o.A.k === 0 && o.A.m1 != null ? Math.max(o.S.z - _C.warp(o.S.x, 1).z, o.A.m1) : o.S.z - _C.warp(o.S.x, 1).z); });   // 折れのある場：隣の艇も1マークへ向けて外へ動いている途中なので、行き先で見る
      if (!inn || d > 17) return;
      var q = near(A.m1 != null && _C.V.bend < 0 ? Math.min(d, A.m1) : d); q.ld = 1; if (q.dT > nx - 2.9) q.dT = Math.max(d, nx - 2.9); A.xp = q; A.xpD = null; A.tk = null;
    });
  }
  function tick(w, used) {   // 戻り値＝このコマで使った計算の量（think.js はその残りを使う）
    if (!K.ON) return 0; lead(w); var all = [w.me].concat(w.rivals), i, b, left = K.BUD - (used || 0), on = null;
    for (i = 0; i < all.length; i++) { b = all[i]; if (b.s1 && !b.s1.end) { if (b.S.x > (b.s1.two ? K.X3 : K.X1) || b.A.k !== 0 || b.A.mode !== 'straight' || b.A.sw || !b.auto || b.rt) b.s1 = { end: true, r: b.s1.r1 }; else on = b; } }
    while (left > 0) {
      if (!on) { for (i = 0; i < all.length; i++) if (wants(w, all[i]) && (!on || all[i].S.x > on.S.x)) on = all[i]; if (!on) break; begin(w, on, all); }   // マークに近い艇から
      var J = on.s1, end = false; if (!J.sim) setup(J);
      while (left > 0 && !end) { stepSim(J); left -= J.sim.length; end = J.n * K.H >= K.T || J.sim[0].S.z < 0 && J.sim[0].S.x < K.XE; }
      if (!end) break;
      J.res.push(score(J)); J.sim = null; J.m++; if (J.m >= J.way.length) { done(on, J); on = null; }
    }
    return K.BUD - (used || 0) - left;
  }
  var api = { K: K, N: N, WAYS: WAYS, tick: tick, stepSim: stepSim }; return api;
})();
if (typeof module !== 'undefined') module.exports = S1M;
