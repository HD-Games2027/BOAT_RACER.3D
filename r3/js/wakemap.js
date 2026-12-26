// ===== 引き波の強度マップ（2026-12-10 12回目） =====
// 水面を 0.5m の格子に分け、各マスに「波の高さ h」と「泡 aer」を持たせる（0.1秒ごとに作り直す）。
// 強度 I＝min(1, max(h/0.2m, aer))。物理はこの強度で「そのエリアでの最高速度」を決める（phys.js：推力×p²、p＝1−CAP·I）。
// ・マップに入れるのは、種ができて 1 秒以上たった波だけ（自分の艇の真後ろを自分で踏まないため）。
//   1 秒以内の新しい波は、他の艇のぶんだけ問い合わせのときに直接計算して足す（数が少ないので軽い）。
// ・傾き（波に押される力・波を横切る速さ）は、マップの中心差分で出す。
// 波の種・形（広がり・高さ・帯の幅・泡）は wake.js（WK）のものをそのまま使う。単独のモジュール（node でも require できる）
var WM = (function () {
  var WKm = typeof WK !== 'undefined' ? WK : (typeof require !== 'undefined' ? require('./wake.js') : null);
  var C = {
    CELL: 0.5,           // マスの大きさ [m]（帯の幅 0.6〜1.3m を拾える細かさ）
    X0: -185, X1: 185,   // マップの範囲（1M・2M の外まで）
    Z0: -66, Z1: 70,     //  （向こう岸〜スタンド）
    RATE: 0.1,           // 作り直す間隔 [s]（波頭が外へ広がる速さは最大1.1m/s → 0.1秒で0.11m＝マスの1/4以下）
    SKIP: 1.0,           // これより新しい波はマップに入れない（問い合わせで直接計算する）[s]
    IH: 0.2,             // 強度1になる波の高さ [m]
    H0: 0.06,            // これより低い波は強度0（10時14分：寿命10秒の古い弱い波で直線の最高速度がずっと下がっていたため。滑走艇は5cm前後のさざ波ではほぼ減速しない）
    NR: 8,               // 作るときに near を渡したら、near の点からこれより遠いマスは計算しない [m]（問い合わせは艇底の点だけで、0.1秒に進む分を入れても艇の中心から5m以内。近くのマスの値は全部計算したときと同じ）
    EC: 2.2,             // 帯の端（e＝(距離−Y)/W がこの値まで書く。exp(−2.2²)＝0.008）
  };
  function make() {
    var nx = Math.round((C.X1 - C.X0) / C.CELL) + 1, nz = Math.round((C.Z1 - C.Z0) / C.CELL) + 1, n = nx * nz;
    return { nx: nx, nz: nz, H: new Float32Array(n), A: new Float32Array(n), sH: new Float32Array(n), sA: new Float32Array(n), st: new Int32Array(n), sg: new Int32Array(n), segN: 0, list: new Int32Array(n), used: new Int32Array(n), nU: 0, sq: new Int32Array(n), nB: 0, stamp: 0, t: -1e9 };
  }
  // 一つの線分（新しい種 p → 古い種 q）の、点 (x,z) での波：高さ・傾き・泡。線分の範囲外なら null
  var R0 = { h: 0, gx: 0, gz: 0, aer: 0 };
  function seg(p, q, age, x, z) {
    var sx = q.x - p.x, sz = q.z - p.z, L2 = sx * sx + sz * sz; if (L2 < 1e-6) return null;
    var dx = x - p.x, dz = z - p.z, tt = (dx * sx + dz * sz) / L2; if (tt < 0 || tt > 1) return null;
    var a2 = age + (p.t - q.t) * tt, c2 = WKm.crest(p, a2), nx = p.hz, nz = -p.hx;
    var d = (dx - tt * sx) * nx + (dz - tt * sz) * nz, ad = Math.abs(d);
    var h = WKm.both(c2, d), g = WKm.bothD(c2, d), fo = WKm.foam(p, a2);
    R0.h = h; R0.gx = g * nx; R0.gz = g * nz; R0.aer = ad < fo.hw ? fo.ap * (1 - 0.5 * ad / fo.hw) : 0;
    return R0;
  }
  // 作るとき用：線分の両端の波の形を先に出しておき、途中は直線で補う（Math.pow を点ごとに呼ばない）
  var G = { px: 0, pz: 0, sx: 0, sz: 0, L2: 1, nx: 0, nz: 0, yL0: 0, yL1: 0, yR0: 0, yR1: 0, wL0: 0, wL1: 0, wR0: 0, wR1: 0, aL0: 0, aL1: 0, aR0: 0, aR1: 0, h0: 0, h1: 0, f0: 0, f1: 0 };
  function prep(p, q, age) {
    var c0 = WKm.crest(p, age), a1 = age + (p.t - q.t), c1 = WKm.crest(p, a1), f0 = WKm.foam(p, age), f1 = WKm.foam(p, a1);
    G.px = p.x; G.pz = p.z; G.sx = q.x - p.x; G.sz = q.z - p.z; G.L2 = G.sx * G.sx + G.sz * G.sz; G.nx = p.hz; G.nz = -p.hx;
    G.yL0 = c0.yL; G.yL1 = c1.yL; G.yR0 = c0.yR; G.yR1 = c1.yR; G.wL0 = c0.wL; G.wL1 = c1.wL; G.wR0 = c0.wR; G.wR1 = c1.wR;
    G.aL0 = c0.aL; G.aL1 = c1.aL; G.aR0 = c0.aR; G.aR1 = c1.aR; G.h0 = f0.hw; G.h1 = f1.hw; G.f0 = f0.ap; G.f1 = f1.ap;
    return { c0: c0, c1: c1, hw: Math.max(f0.hw, f1.hw) };
  }
  // マスの中心で、いま prep した線分を評価して、その艇の下書き（sH・sA：艇ごとに一番大きいもの）に書く。同じ線分で同じマスは1回だけ
  // 断面の形は表にしておく（Math.exp をマスごとに呼ばない）
  var PN = 100, PT = []; for (var pi = 0; pi <= 10 * PN; pi++) PT.push(WKm.prof(pi / PN - 6));
  function PR(e) { var x = (e + 6) * PN; return x > 0 && x < 10 * PN ? PT[x | 0] : 0; }
  function put(M, ix, iz) {
    if (ix < 0 || iz < 0 || ix >= M.nx || iz >= M.nz) return;
    var ci = iz * M.nx + ix; if (M.sg[ci] === M.segN) return; M.sg[ci] = M.segN;
    var dx = C.X0 + ix * C.CELL - G.px, dz = C.Z0 + iz * C.CELL - G.pz, tt = (dx * G.sx + dz * G.sz) / G.L2; if (tt < 0 || tt > 1) return;
    var d = (dx - tt * G.sx) * G.nx + (dz - tt * G.sz) * G.nz, ad = Math.abs(d), h, aer;
    var m = WKm.mix(d); h = 0;
    if (m > 0) h += m * (G.aL0 + (G.aL1 - G.aL0) * tt) * PR((d - G.yL0 - (G.yL1 - G.yL0) * tt) / (G.wL0 + (G.wL1 - G.wL0) * tt));
    if (m < 1) h += (1 - m) * (G.aR0 + (G.aR1 - G.aR0) * tt) * PR((-d - G.yR0 - (G.yR1 - G.yR0) * tt) / (G.wR0 + (G.wR1 - G.wR0) * tt));
    var hw = G.h0 + (G.h1 - G.h0) * tt; aer = ad < hw ? (G.f0 + (G.f1 - G.f0) * tt) * (1 - 0.5 * ad / hw) : 0;
    if (M.st[ci] !== M.stamp) { M.st[ci] = M.stamp; M.sH[ci] = 0; M.sA[ci] = 0; M.list[M.nL++] = ci; }
    if (Math.abs(h) > Math.abs(M.sH[ci])) M.sH[ci] = h; // 山も谷も大きい方
    if (aer > M.sA[ci]) M.sA[ci] = aer;
  }
  // 線分に沿って、横（左右の波頭の帯・真ん中の泡）を マスの 0.7 倍おきに見て、当たるマスを評価する
  //  near：この点から NR m 以内を通る所だけを見る（null なら全部）
  function raster(M, p, q, age, near) {
    var sx = q.x - p.x, sz = q.z - p.z, L = Math.hypot(sx, sz); if (L < 1e-3) return;
    var E = prep(p, q, age), c0 = E.c0, c1 = E.c1, nx = p.hz, nz = -p.hx, bands = [];
    var yL = Math.max(c0.yL, c1.yL), wL = Math.max(c0.wL, c1.wL), yR = Math.max(c0.yR, c1.yR), wR = Math.max(c0.wR, c1.wR);
    if (Math.max(c0.aL, c1.aL) > 1e-3) bands.push([Math.max(-WKm.C.MIX, Math.min(c0.yL, c1.yL) + WKm.C.IN * wL), yL + C.EC * wL]); // 内側は谷の端まで
    if (Math.max(c0.aR, c1.aR) > 1e-3) bands.push([-(yR + C.EC * wR), Math.min(WKm.C.MIX, -(Math.min(c0.yR, c1.yR) + WKm.C.IN * wR))]);
    if (Math.max(G.f0, G.f1) > 1e-3) bands.push([-E.hw, E.hw]); // 泡（年齢とともに太る）
    for (var bi = 0; bi < bands.length; bi++) for (var bj = bands.length - 1; bj > bi; bj--) if (bands[bj][0] <= bands[bi][1] && bands[bi][0] <= bands[bj][1]) { bands[bi] = [Math.min(bands[bi][0], bands[bj][0]), Math.max(bands[bi][1], bands[bj][1])]; bands.splice(bj, 1); bj = bands.length; } // 重なる帯は1本にまとめる（同じマスを何度も見ない）
    M.segN++;
    var step = C.CELL * 0.7, nt = Math.max(1, Math.ceil(L / step)), inv = 1 / C.CELL;
    for (var b = 0; b < bands.length; b++) {
      var d0 = bands[b][0], d1 = bands[b][1], nd = Math.max(1, Math.ceil((d1 - d0) / step));
      for (var i = 0; i <= nt; i++) {
        var tt = i / nt, bx = p.x + sx * tt, bz = p.z + sz * tt, j0 = 0, j1 = nd;
        if (near) { // この列（中心の線に直角）で、どれかの点から R m 以内に入る範囲だけにする
          var R = C.NR + C.CELL, e0 = 1e9, e1 = -1e9, ds = (d1 - d0) / nd;
          for (var k = 0; k < near.length; k++) { if (!near[k]) continue; var ex = near[k].x - bx, ez = near[k].z - bz, e = ex * nx + ez * nz, f2 = R * R - (ex * ex + ez * ez - e * e); if (f2 > 0) { f2 = Math.sqrt(f2); if (e - f2 < e0) e0 = e - f2; if (e + f2 > e1) e1 = e + f2; } }
          if (e0 > d1 || e1 < d0) continue; if (e0 > d0) j0 = Math.floor((e0 - d0) / ds); if (e1 < d1) j1 = Math.min(nd, Math.ceil((e1 - d0) / ds));
        }
        for (var j = j0; j <= j1; j++) {
          var d = d0 + (d1 - d0) * j / nd;
          put(M, Math.round((bx + nx * d - C.X0) * inv), Math.round((bz + nz * d - C.Z0) * inv));
        }
      }
    }
  }
  // 線分 p→q が、near（{x,z} の配列）のどれかから r m 以内にあるか（端点と長さでゆるめに見る）
  function isNear(p, q, near, r) {
    var L = Math.abs(q.x - p.x) + Math.abs(q.z - p.z) + r, L2 = L * L;
    for (var i = 0; i < near.length; i++) { if (!near[i]) continue; var dx = near[i].x - p.x, dz = near[i].z - p.z; if (dx * dx + dz * dz < L2) return true; }
    return false;
  }
  // マップを作り直す（t：今の時刻）。srcs：WK.make() の配列（全艇）。near・r：これらの点から r m 以内の波だけ作る（問い合わせるのが艇のまわりだけなら結果は同じで、計算が軽い）。null なら全部
  function build(M, srcs, t, near, r) {
    for (var u = 0; u < M.nU; u++) M.H[M.used[u]] = M.A[M.used[u]] = 0; M.nU = 0; M.nB++; M.t = t; // 前に書いたマスだけ消す
    for (var k = 0; k < srcs.length; k++) {
      var P_ = srcs[k].pts; M.stamp++; M.nL = 0;
      for (var i = 0; i + 1 < P_.length; i++) {
        var p = P_[i], age = t - p.t; if (age < C.SKIP || near && !isNear(p, P_[i + 1], near, r)) continue;
        raster(M, p, P_[i + 1], age, near);
      }
      for (var m = 0; m < M.nL; m++) { var ci = M.list[m]; if (M.sq[ci] !== M.nB) { M.sq[ci] = M.nB; M.used[M.nU++] = ci; } M.H[ci] += M.sH[ci]; if (M.sA[ci] > M.A[ci]) M.A[ci] = M.sA[ci]; } // 艇どうしは高さを足す・泡は大きい方
    }
  }
  function bil(G, M, x, z) {
    var fx = (x - C.X0) / C.CELL, fz = (z - C.Z0) / C.CELL, ix = Math.floor(fx), iz = Math.floor(fz);
    if (ix < 0 || iz < 0 || ix + 1 >= M.nx || iz + 1 >= M.nz) return 0;
    var ax = fx - ix, az = fz - iz, i0 = iz * M.nx + ix, i1 = i0 + M.nx;
    return (G[i0] * (1 - ax) + G[i0 + 1] * ax) * (1 - az) + (G[i1] * (1 - ax) + G[i1 + 1] * ax) * az;
  }
  // 強度 0〜1：高さ H0〜IH を 0〜1 に（H0 以下は 0）、泡はそのまま。大きい方
  function intensity(h, aer) { return Math.min(1, Math.max(Math.max(0, (Math.abs(h) - C.H0) / (C.IH - C.H0)), aer)); }
  // 問い合わせ：点 (x,z) の波 { h, gx, gz, aer, I }。own：自分の艇の種（新しい波は数えない）
  function query(M, srcs, x, z, t, own) {
    var e = C.CELL;
    var h = bil(M.H, M, x, z), gx = (bil(M.H, M, x + e, z) - bil(M.H, M, x - e, z)) / (2 * e), gz = (bil(M.H, M, x, z + e) - bil(M.H, M, x, z - e)) / (2 * e);
    var aer = Math.min(1, bil(M.A, M, x, z));
    // 他の艇の新しい波（マップを作ったときに SKIP 秒より新しかった種）を直接足す
    var tLim = M.t - C.SKIP;
    for (var k = 0; k < srcs.length; k++) {
      if (srcs[k] === own) continue;
      var P_ = srcs[k].pts; if (!P_.length || P_[0].t <= tLim) continue;
      var p0 = P_[0], dd = (x - p0.x) * (x - p0.x) + (z - p0.z) * (z - p0.z); if (dd > 1600) continue; // 40m より遠い（新しい波は艇の後ろ25m以内）
      var bh = 0, bgx = 0, bgz = 0, ba = 0;
      for (var i = 0; i + 1 < P_.length && P_[i].t > tLim; i++) {
        var r = seg(P_[i], P_[i + 1], t - P_[i].t, x, z); if (!r) continue;
        if (Math.abs(r.h) > Math.abs(bh)) { bh = r.h; bgx = r.gx; bgz = r.gz; }
        if (r.aer > ba) ba = r.aer;
      }
      h += bh; gx += bgx; gz += bgz; if (ba > aer) aer = ba;
    }
    return { h: h, gx: gx, gz: gz, aer: aer, I: intensity(h, aer) };
  }
  return { C: C, make: make, build: build, query: query, seg: seg, intensity: intensity };
})();
if (typeof module !== 'undefined') module.exports = WM;
