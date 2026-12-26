// ===== 真上から見た画：引き波（TOPK） =====
// 物理が使っている波の種（艇 b.W.pts。wake.js）をそのまま読む。波頭の位置・幅・高さは WK.crest、泡は WK.foam＝見えている引き波と、艇が受ける引き波は同じもの
//  ・左右の筋：淡いうねり（濃さ＝波の高さ）と、新しい所の細い白波 ・中心：プロペラの泡
//  ・軽くするため、濃さと太さの近い所をまとめて1回で塗る（1艇 約125個の種を1つずつ塗らない）。古い所・引いた画では種を間引く
var TOPK = (function () {
  var K = { SW: 1.7, SWM: 0.36, WHITE: 0.6, FOAM: 0.62, LV: 14, GAP: 0.25 };   // SW うねりの濃さ／波高1m・SWM その上限、WHITE 白波、FOAM 泡、LV 濃さの段、GAP これより間があいた種はつながない [s]
  var buk = {};
  function put(kind, sd, al, wd) { var i = Math.round(al * K.LV * 2.5); if (i < 1) return null; var k = kind * 100000 + sd * 10000 + i * 100 + Math.round(wd * 8); return buk[k] || (buk[k] = { kind: kind, al: i / K.LV / 2.5, wd: Math.round(wd * 8) / 8, p: new Path2D() }); }
  function boat(b, t, V, q) {
    var P = b.W.pts, n = P.length; if (!n) return;
    var S = b.S, c = Math.cos(S.psi), s = Math.sin(S.psi), xs = PH.P.hullC - 1.5, U = Math.hypot(S.u, S.v), pv = null, lk = [null, null], lw = [null, null], i = -1, m = 4;
    while (i < n) {
      var p, age, o;
      if (i < 0) { p = P[0]; o = { x: S.x + c * xs, z: S.z - s * xs, hx: p.hx, hz: p.hz, U: U, cL: p.cL, cR: p.cR, aL: p.aL, aR: p.aR, t: t }; p = o; age = 0; if (t - P[0].t > K.GAP) { i = 0; continue; } }   // 艇尾までつなぐ
      else { p = P[i]; age = Math.max(0, t - p.t); }
      var e = WK.crest(p, age), nx = p.hz, nz = -p.hx, w = { x: p.x, z: p.z, t: p.t, age: age, L: [p.x + nx * e.yL, p.z + nz * e.yL], R: [p.x - nx * e.yR, p.z - nz * e.yR], e: e, f: null };
      if (age < 4.5) { var f = WK.foam(p, age), h = Math.min(f.hw, 0.45 + 0.8 * age); w.f = [p.x + nx * h, p.z + nz * h, p.x - nx * h, p.z - nz * h, f.a]; }
      var see = pv && pv.t - w.t < K.GAP * 3 && (TOPW.hit(V, w.x, w.z, m + 12) || TOPW.hit(V, pv.x, pv.z, m + 12));
      if (see) {
        for (var k = 0; k < 2; k++) {
          var A = k ? pv.R : pv.L, B = k ? w.R : w.L, a = (k ? pv.e.aR + e.aR : pv.e.aL + e.aL) / 2, wd = k ? e.wR : e.wL, ag = (pv.age + age) / 2;
          var g = put(0, k, Math.min(K.SWM, K.SW * a), Math.max(wd * 1.7, 1.6 / V.sc)); if (g) { if (lk[k] !== g) g.p.moveTo(A[0], A[1]); g.p.lineTo(B[0], B[1]); } lk[k] = g;
          g = ag < 4 ? put(1, k, K.WHITE * Math.exp(-ag / 1.3) * Math.min(1, a / 0.08), Math.max(0.3, 1 / V.sc)) : null; if (g) { if (lw[k] !== g) g.p.moveTo(A[0], A[1]); g.p.lineTo(B[0], B[1]); } lw[k] = g;
        }
        if (w.f && pv.f) { g = put(2, 0, K.FOAM * (w.f[4] + pv.f[4]) / 2, 0); if (g) { g.p.moveTo(pv.f[0], pv.f[1]); g.p.lineTo(w.f[0], w.f[1]); g.p.lineTo(w.f[2], w.f[3]); g.p.lineTo(pv.f[2], pv.f[3]); g.p.closePath(); } }
      } else lk[0] = lk[1] = lw[0] = lw[1] = null;
      pv = w; var st = i < 0 ? 1 : (age > 3 ? 2 : 1) * (V.sc < 1.6 ? 3 : 1) * (q < 1 && age > 1 ? 2 : 1); i = i >= 0 && i < n - 1 ? Math.min(n - 1, i + st) : i + 1;
    }
  }
  function draw(c, V, w, q) {
    buk = {}; if (!w.opt.wake) return; boat(w.me, w.t, V, q); for (var i = 0; i < w.rivals.length; i++) boat(w.rivals[i], w.t, V, q);
    c.lineCap = 'butt'; c.lineJoin = 'round'; var ks = Object.keys(buk);
    for (i = 0; i < ks.length; i++) { var g = buk[ks[i]]; if (g.kind === 2) { c.fillStyle = 'rgba(250,253,255,' + g.al + ')'; c.fill(g.p); } else { c.strokeStyle = (g.kind ? 'rgba(244,251,255,' : 'rgba(200,234,247,') + g.al + ')'; c.lineWidth = g.wd; c.stroke(g.p); } }
  }
  return { K: K, draw: draw };
})();
