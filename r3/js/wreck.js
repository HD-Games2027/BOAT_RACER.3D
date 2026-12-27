// ===== 転覆した艇のまわりの走り方（WRK） =====
// 画面に依存しない単独のモジュール（node・Worker でも動く）。転覆した艇（S.cap ≠ 0）は水面に残り、ほかの自動の艇がその外を回る
//  ・lane：直線で、前に転覆艇があれば、ねらう線をその外へ（間に合わない・外に水面がないときだけ内）
//  ・orbit：ターンの所に転覆艇があれば、マークを中心に、転覆艇より ORB m 外の円に沿って回る
//  ・guard：目の前（NEAR m 以内）では、本番と同じ物理で PRE 秒先まで試し、当たらない操作のうち、いまの操作にいちばん近いものを選ぶ
//  ・follow：転覆艇の近くでは前の艇を追い越さない（後ろに付いたら同じ速さまで）
var WRK = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, _C = null;
  function crs() { return _C || (_C = rq ? rq('./course.js') : CRS); }   // index.html では course.js のほうがあとに読まれる
  var K = {
    LOOK: 150, BACK: 6,       // 前後のこの範囲にある転覆艇を見る [m]
    GAP: 6, OUT: 44,          // 通り過ぎる横の間隔・これより外の線は使わない [m]
    TX: 25,                   // マークの手前この距離から先は「ターンの所」とみなす [m]
    SLOPE: 0.35,              // 横へ動ける割合（前へ1m進む間に）
    ORB: 5.5, RM: 32, IN: 4, KR: 14, LD: 0.7, LV: 0.5, OF: 1.5, UL: 14, KE: 1.6, KI: 1.2, KD: 0.35, DL: 35,   // 円の間隔 [m]・マークからこの距離までの転覆艇を見る・これより内にいる艇は内のまま・円へ寄せる距離・先を見る時間 [s]・ふくらんだときのレバー・舵の強さ・上限 [°]
    NEAR: 45, PRE: 2.6, H: 1 / 45, EV: 0.1,   // 目の前とみなす距離・試す時間・刻み・選び直す間隔
    CLR: 3.6, HIT: 2,                 // 艇の中心どうしで空ける間隔 [m]（艇長 約2.9m）
    Z0: 40, Z1: 12, TAIL: 14, FU: 8  // 追い越さない範囲：転覆艇の手前・先 [m]、前の艇との間隔 [m]・これより遅い艇は数えない [m/s]
  };
  function any(OS) { for (var i = 0; OS && i < OS.length; i++) if (OS[i] && OS[i].cap) return true; return false; }
  function lane(S, OS, dir, d, tgt) {
    var t = tgt;
    for (var i = 0; OS && i < OS.length; i++) {
      var O = OS[i]; if (!O || !O.cap || O === S) continue;
      var rl = (O.x - S.x) * dir, od = O.z * dir; if (rl < -K.BACK || rl > K.LOOK) continue;
      var ox = O.x * dir - crs().M1.x; if (ox > -K.TX ? Math.hypot(ox, od) > K.RM : od < -4) continue;
      var R = ox > -K.TX ? Math.max(od, Math.hypot(ox, od)) : od, out = R + K.GAP, inn = od - K.GAP;   // ターンの所にあるときは、マークからの距離の分だけ大きく回る
      if (ox > -K.TX) inn = 0;
      if (out < K.OUT && (d > od - 1 || rl * K.SLOPE > out - d)) t = Math.max(t, out);
      else if (inn > 3) t = Math.min(t, inn);
    }
    return t;
  }
  function orbit(PH, A, S, OS, dir, out, dt) {
    var m = dir > 0 ? crs().M1 : crs().M2, R = 0;
    for (var i = 0; OS && i < OS.length; i++) {
      var O = OS[i]; if (!O || !O.cap || O === S) continue; var ox = (O.x - m.x) * dir, q = Math.hypot(O.x - m.x, O.z - m.z);
      if (q < K.RM && ox > -10) R = Math.max(R, q);
    }
    var rx = S.x - m.x, rz = S.z - m.z, r = Math.hypot(rx, rz); if (!R || r < R - K.IN) { A.wkI = null; return out; }
    R += K.ORB;
    var UT = rq ? rq('./util.js') : UTL, c = Math.cos(S.psi), sn = Math.sin(S.psi), px = rx + (S.u * c - S.v * sn) * K.LD, pz = rz - (S.u * sn + S.v * c) * K.LD, bf = px * dir < 0 && pz * dir > 0;   // LD 秒先の位置で決める（舵が効くまでの遅れ）
    var off = (bf ? Math.abs(pz) : Math.hypot(px, pz)) - R, w = (bf ? (dir > 0 ? 0 : Math.PI) : Math.atan2(px, pz)) + Math.max(-0.7, Math.min(0.7, off / K.KR)), e = UT.wrapStep(w - S.psi), D = Math.PI / 180;
    A.wkI = Math.max(-0.5, Math.min(0.5, (A.wkI || 0) + e * dt));
    var dl = K.KE * e + K.KI * A.wkI - K.KD * (S.r - (bf ? 0 : S.u / R)); dl = Math.max(-K.DL * D, Math.min(K.DL * D, dl));
    var AP_ = rq ? rq('./autopilot.js') : AP; out.th = AP_.deltaToStick(PH, dl); if (!bf && off > K.OF && S.u > K.UL) out.r = Math.min(out.r, K.LV); return out;   // ふくらんだら、レバーを落として小さく回る（UL より遅くしない）
  }
  var CAND = [[0, 1], [15, 1], [30, 1], [60, 1], [100, 1], [180, 1], [30, 0.3], [180, 0.3], [0, 0.4], [-30, 1], [-60, 1], [-100, 1], [-180, 0.3]];   // 舵（+＝右・外）を足す量 [スティック°]・レバーの上限
  function copy(S) { var o = {}; for (var k in S) if (typeof S[k] !== 'object') o[k] = S[k]; return o; }
  function test(PH, S, W, th, r) {
    var a = copy(S), b = copy(W), g = 1e9, q0 = Math.hypot(S.x - W.x, S.z - W.z), q = q0, dl = PH.stickToDelta(th), m = S.x > 0 ? crs().M1 : crs().M2, mk = PH.markGap(S, m.x, m.z), io = { thr: r, delta: dl };
    for (var t = 0; t < K.PRE; t += K.H) {
      PH.step(a, io, K.H); PH.step(b, io, K.H); q = Math.hypot(a.x - b.x, a.z - b.z); g = Math.min(g, q);
      if (PH.markGap(a, m.x, m.z) < Math.min(0.05, mk - 0.05)) g = Math.min(g, 1);
      if (Math.abs(a.x) < 150 && a.z * S.z < 0 && Math.abs(S.z) > 0.8 || Math.abs(a.z) > _C.standZ(a.x) - 2) g = Math.min(g, 1.5);
    }
    return q0 < K.CLR && g > K.HIT ? Math.min(g + 0.3 * (q - q0), K.CLR + q) : g;   // もう近くにいるときは、当たらずに離れていくほど良い
  }
  // out＝{ th, r }（いまの操作）を書き換えて返す
  function guard(PH, A, S, OS, out, dt) {
    var W = null, dm = K.NEAR;
    for (var i = 0; OS && i < OS.length; i++) { var O = OS[i]; if (!O || !O.cap || O === S) continue; var q = Math.hypot(O.x - S.x, O.z - S.z); if (q < dm && (O.x - S.x) * Math.cos(S.psi) - (O.z - S.z) * Math.sin(S.psi) > -8) { dm = q; W = O; } }
    if (!W) { A.wkC = null; return out; }
    if (A.wkC == null || (A.wkT = (A.wkT || 0) - dt) <= 0) {
      A.wkT = K.EV; var bg = -1, bc = 0, lim = K.CLR;
      for (var c = 0; c < CAND.length; c++) {
        var g = test(PH, S, W, Math.max(-90, Math.min(90, out.th + CAND[c][0])), Math.min(out.r, CAND[c][1]));
        if (g >= lim) { bc = c; break; } if (g > bg + 0.05) { bg = g; bc = c; }
      }
      A.wkC = bc;
    }
    if (A.wkC) { var C = CAND[A.wkC]; out.th = Math.max(-90, Math.min(90, out.th + C[0])); out.r = Math.min(out.r, C[1]); A.wkN = (A.wkN || 0) + dt; }
    return out;
  }
  // 追い越し禁止：転覆艇の近くで、前にいる艇へ詰めたらレバーをゆるめる。戻り値＝レバーの上限（いらなければ null）
  function follow(S, OS) {
    var c = Math.cos(S.psi), sn = Math.sin(S.psi), i, z = false, lv = null;
    for (i = 0; OS && i < OS.length; i++) { var W = OS[i]; if (!W || !W.cap || W === S) continue; var f = (W.x - S.x) * c - (W.z - S.z) * sn; if (f > -K.Z1 && f < K.Z0 && Math.hypot(W.x - S.x, W.z - S.z) < K.Z0) z = true; }
    if (!z) return null;
    for (i = 0; i < OS.length; i++) {
      var O = OS[i]; if (!O || O.cap || O === S || O.u < K.FU) continue; var dx = O.x - S.x, dz = O.z - S.z, a = dx * c - dz * sn;
      if (a < 3 || Math.hypot(dx, dz) > K.TAIL) continue;
      var cl = S.u - (O.u * Math.cos(O.psi - S.psi) - O.v * Math.sin(O.psi - S.psi)); if (cl > 0) lv = Math.min(lv == null ? 1 : lv, Math.max(0.3, 1 - 0.35 * cl));
    }
    return lv;
  }
  return { K: K, any: any, lane: lane, orbit: orbit, guard: guard, follow: follow };
})();
if (typeof module !== 'undefined') module.exports = WRK;
