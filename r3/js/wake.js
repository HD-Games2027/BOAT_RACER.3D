// ===== 引き波の場（2026-12-09 並走・10回目に範囲を2D版に合わせた） =====
// 艇は艇尾から0.08秒ごとに「波の種」を置く。種からは左右へ1本ずつ波頭が広がる（拡散波）。
// 横への広がり c＝min(0.354·U, 2.17)×0.5（旋回の内側は ×0.35）、出る位置は横0.95m、高さは横の距離の−1/2乗で減り、帯の幅は1/3乗で太る。寿命10秒。
// 33回目n：高さは艇の抵抗から決める。波が持ち去るエネルギー（進む1mあたり ρg∫h²dy）＝抵抗のうち波を作る分。形は山と谷（水の量は足して0）。旋回中は外側が高い。
// 航跡の真後ろ（半幅1.1＋0.15·秒、強さ exp(−秒/1.3)）は泡で、ペラが空気を噛む。
var WK = (function () {
  // 2026-12-09（10回目）引き波の範囲を2D版（本体 ver.1209-187 の 12_tick_path・21_params）に合わせた
  //  横への広がり c＝min(0.354·U, 0.40·√(g·3m))×0.5（ケルビン角 19.47° → 速いと Fr に反比例して狭まる。滑走中は波を作る長さが短いので半分）
  //  旋回中の内側は浅い波で、広がりは min(c, 0.354·U·0.35·0.5)
  //  出る位置は艇の中心から横 0.95m（船首の角）。高さは横の距離 y の −DEC 乗で減る（65回目：−1/3→−1/2。−1/3 は遅い船のケルビン角の縁の値。滑走のように速い船では波の山が縁より内側にでき、−1/2 で減る）。帯の幅は y の 1/3 乗で太る
  //  寿命 10 秒（最後の1秒で消す）。真後ろの泡は半幅 1.1＋0.15·秒、強さ exp(−秒/1.3)
  // 33回目n：高さ（前は 0.156m×13.5/U×… で、ハンプとターンでは艇の全抵抗より大きいエネルギーを波が持ち去っていた）
  //  波を作る抵抗 [N] ＝ 平水の抵抗×SW（滑走で18%、遅いほど増えて最大70%）＋ 旋回の横滑りの抵抗×ST ＋ 艇首の沈みの抵抗×SD。割合は仮定
  //  山の内側に谷がつく（CK 谷の深さ・CW 谷の幅・CD 山から谷までの距離。幅 W の何倍か）。CK·CW＝1 で山と谷の水の量が同じ
  var C = { DEC: 1 / 2, DT: 0.08, LIFE: 10, Y0: 0.95, SW: 0.18, SN: 1.2, SMAX: 0.7, ST: 0.6, SD: 0.3, CK: 0.667, CW: 1.5, CD: 2.4, IN: -5.1, MIX: 0.5, OUT: 2.2, KEL: 0.354, MACH: 0.40 * Math.sqrt(9.8 * 3.0), SPK: 0.5, INC: 0.35, W0: 0.6, AMAX: 0.4, FOAM0: 1.1, FOAMA: 0.15, FOAMT: 1.3, FOAMP: 0.7, ON: true };
  function make() { return { pts: [], acc: 0 }; }
  // 波の断面（e＝山の位置からの距離÷幅。＋が外）：山＋内側の谷。prof＝高さ、dprof＝傾き（d/de）。山の高さ1に対する値
  function prof(e) { if (e < C.IN || e > C.OUT) return 0; var t = (e + C.CD) / C.CW; return Math.exp(-e * e) - C.CK * Math.exp(-t * t); }
  function dprof(e) { if (e < C.IN || e > C.OUT) return 0; var t = (e + C.CD) / C.CW; return -2 * e * Math.exp(-e * e) + C.CK * 2 * t / C.CW * Math.exp(-t * t); }
  var PE = 0; for (var i0 = -600; i0 <= 300; i0++) { var q0 = prof(i0 / 100); PE += q0 * q0 / 100; } // ∫prof²de
  // 波を作る抵抗 [N]（P＝PH.P）
  function waveR(S, P) {
    var U = Math.hypot(S.u, S.v), h = (U - P.humpU) / P.humpW, R0 = P.cl * U + (P.wkCq || P.cq) * U * U + P.hump * Math.exp(-h * h);
    var tb = Math.min(0.7, Math.abs(S.v) / Math.max(1, Math.abs(S.u)));
    return R0 * Math.min(C.SMAX, C.SW * Math.pow(P.vTop / Math.max(U, 1), C.SN)) + C.ST * P.m * Math.abs(U * S.r) * tb + C.SD * P.digCq * (S.dig || 0) * U * U;
  }
  // 左右の強さの割合 kL・kR のときの山の高さの基準 [m]
  function amp(S, P, kL, kR) { return Math.sqrt(waveR(S, P) / (9810 * C.W0 * PE * Math.max(0.1, kL * kL + kR * kR))); }
  function spread(U) { return Math.min(C.KEL * U, C.MACH) * C.SPK; }
  function emit(src, S, t, dt, P) {
    src.acc += dt; if (src.acc < C.DT) return; src.acc = 0;
    var U = Math.hypot(S.u, S.v); if (U < 1.5) return;
    var c = Math.cos(S.psi), sn = Math.sin(S.psi);
    var cr = S.psi + Math.atan2(S.v, Math.max(1, S.u)); // 実際に進んでいる方向
    var sd = S.side || 0, out = S.r > 0 ? -1 : 1; // 外側（左回りなら右）
    // 旋回中に出た波は外へ飛ぶ：通った線より内側（ブイ側）には効かない（2D版 12_tick_path の p.turn と同じ）
    // 33回目n：54回目：サイド（外の腹の沈み）は内へ傾ききると sMin なので、そこからの増え分 tn で見る。前は 0.2〜0.5 で内側を消していて、直線でも片側（右）にしか波が出ていなかった
    var tn = Math.max(0, Math.min(1, (sd - P.sMin) / (1 - P.sMin))) * Math.min(1, Math.abs(U * S.r) / 4), inK = 1 - tn, outK = 1 + 0.8 * tn;
    var kL = out > 0 ? inK : outK, kR = out > 0 ? outK : inK;
    var a = amp(S, P, kL, kR), aL = Math.min(C.AMAX, a * kL), aR = Math.min(C.AMAX, a * kR);
    var cs = spread(U), ci = tn > 0.3 ? Math.min(cs, C.KEL * U * C.INC * C.SPK) : cs; // 旋回の内側は浅い波（広がりが遅い）
    var xs = P.hullC - 1.5;
    src.pts.unshift({ x: S.x + c * xs, z: S.z - sn * xs, hx: Math.cos(cr), hz: -Math.sin(cr), U: U, aL: aL, aR: aR, cL: out > 0 ? ci : cs, cR: out > 0 ? cs : ci, t: t });
    while (src.pts.length && t - src.pts[src.pts.length - 1].t > C.LIFE) src.pts.pop();
  }
  // 一つの種の、年齢 age での波頭の横の位置（左右）・帯の幅（左右）・高さ（左右）
  function crest(p, age) {
    var yL = C.Y0 + p.cL * age, yR = C.Y0 + p.cR * age, end = Math.max(0, Math.min(1, C.LIFE - age));
    var kL = Math.pow(yL / C.Y0, -C.DEC) * end, kR = Math.pow(yR / C.Y0, -C.DEC) * end;
    return { yL: yL, yR: yR, y: (yL + yR) / 2, wL: C.W0 * Math.pow(yL / C.Y0, 1 / 3), wR: C.W0 * Math.pow(yR / C.Y0, 1 / 3), aL: p.aL * kL, aR: p.aR * kR };
  }
  // 真後ろの泡の帯：半幅と強さ。a＝水面の白さ（描く用）、ap＝ペラの深さに残っている泡（走りの計算用。83回目：1〜3mmの泡は1秒に約0.23m浮くので、深さ5〜25cmのペラの前からは約1秒で消える。前は水面の白さと同じ1.3秒で弱まるとしていた）
  function foam(p, age) { var g = Math.min(1, p.U / 10) * Math.max(0, Math.min(1, C.LIFE - age)); return { hw: C.FOAM0 + C.FOAMA * age, a: Math.exp(-age / C.FOAMT) * g, ap: Math.exp(-age / C.FOAMP) * g }; }
  // 横の位置 d（＋が左）での高さと傾き。左右の波は真ん中の幅 ±MIX m でなめらかにつなぐ（谷がつながって艇尾の後ろのくぼみになる）
  function mix(d) { var t = Math.max(0, Math.min(1, 0.5 + d / (2 * C.MIX))); return t * t * (3 - 2 * t); }
  function both(c, d) { var m = mix(d); return (m > 0 ? m * c.aL * prof((d - c.yL) / c.wL) : 0) + (m < 1 ? (1 - m) * c.aR * prof((-d - c.yR) / c.wR) : 0); }
  function bothD(c, d) {
    var m = mix(d), t = Math.max(0, Math.min(1, 0.5 + d / (2 * C.MIX))), md = 6 * t * (1 - t) / (2 * C.MIX), eL = (d - c.yL) / c.wL, eR = (-d - c.yR) / c.wR;
    return m * c.aL * dprof(eL) / c.wL - (1 - m) * c.aR * dprof(eR) / c.wR + (md ? md * (c.aL * prof(eL) - c.aR * prof(eR)) : 0);
  }
  // 点 (x,z) の波：高さ h・傾き gx,gz・泡 aer。skipSrc の新しい種（skipAge 秒以内）は数えない（自分の艇の真後ろ）
  function query(srcs, x, z, t, skipSrc, skipAge) {
    var H = 0, GX = 0, GZ = 0, AER = 0;
    if (!C.ON) return { h: 0, gx: 0, gz: 0, aer: 0 };
    for (var k = 0; k < srcs.length; k++) {
      var P_ = srcs[k].pts, bh = 0, bgx = 0, bgz = 0, baer = 0;
      for (var i = 0; i + 1 < P_.length; i++) {
        var p = P_[i], q = P_[i + 1];
        var age = t - p.t; if (srcs[k] === skipSrc && age < skipAge) continue;
        var sx = q.x - p.x, sz = q.z - p.z, L2 = sx * sx + sz * sz; if (L2 < 1e-6) continue;
        var ymax = C.Y0 + Math.max(p.cL, p.cR) * (age + 0.2), reach = ymax + 3 * C.W0 * 2.2 + Math.sqrt(L2);
        var dx = x - p.x, dz = z - p.z; if (dx * dx + dz * dz > reach * reach) continue;
        var tt = (dx * sx + dz * sz) / L2; if (tt < 0 || tt > 1) continue;
        var a2 = age + (p.t - q.t) * tt; // 古い種の方へ年齢が増える
        var c2 = crest(p, a2);
        var nx = p.hz, nz = -p.hx; // 進行方向の左（前 (hx,hz) を左へ90°）。d>0 が左
        var d = (dx - tt * sx) * nx + (dz - tt * sz) * nz, ad = Math.abs(d);
        var h = both(c2, d), g = bothD(c2, d);
        if (Math.abs(h) > Math.abs(bh)) { bh = h; bgx = g * nx; bgz = g * nz; }
        var fo = foam(p, a2);
        if (ad < fo.hw) baer = Math.max(baer, fo.ap * (1 - 0.5 * ad / fo.hw));
      }
      H += bh; GX += bgx; GZ += bgz; AER = Math.max(AER, baer);
    }
    return { h: H, gx: GX, gz: GZ, aer: AER };
  }
  return { C: C, make: make, emit: emit, query: query, crest: crest, foam: foam, amp: amp, mix: mix, prof: prof, dprof: dprof, both: both, bothD: bothD };
})();
if (typeof module !== 'undefined') module.exports = WK;
