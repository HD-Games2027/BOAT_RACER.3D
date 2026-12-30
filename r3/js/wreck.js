// ===== 転覆した艇のまわりの走り方（WRK） =====
// 画面に依存しない単独のモジュール（node・Worker でも動く）。転覆した艇（S.cap ≠ 0）は水面に残り、ほかの自動の艇がその外を回る
//  ・lane：直線で、前に転覆艇があれば、ねらう線をその外へ（間に合わない・外に水面がないときだけ内）
//  ・orbit：ターンの所に転覆艇があれば、マークを中心に、線の外の円に沿って回る（線が効いてから）
//  ・guard：目の前（NEAR m 以内）では、本番と同じ物理で PRE 秒先まで試し、当たらない操作のうち、いまの操作にいちばん近いものを選ぶ
//  ・follow：転覆艇の手前 COL m から、その時の順位のままほぼ1列になり、前の艇を追い越さない
//  182回目：follow と赤い線（band.js）は、転覆した次のターンから（race.js が A.wkz を立てる）。それまでは避けるだけ
var WRK = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, _C = null;
  function bnd() { return rq ? rq('./band.js') : BAND; }
  function crs() { return _C || (_C = rq ? rq('./course.js') : CRS); }   // index.html では course.js のほうがあとに読まれる
  var K = {
    LOOK: 150, BACK: 6,       // 前後のこの範囲にある転覆艇を見る [m]
    GAP: 6, OUT: 44,          // 通り過ぎる横の間隔・これより外の線は使わない [m]
    TX: 25,                   // マークの手前この距離から先は「ターンの所」とみなす [m]
    SLOPE: 0.35,              // 横へ動ける割合（前へ1m進む間に）
    RM: 55, IN: 4, KR: 14, LD: 0.7, LV: 0.5, OF: 1.5, UL: 14, KE: 1.6, KI: 1.2, KD: 0.35, DL: 35,   // マークからこの距離までの転覆艇を見る・これより内にいる艇は内のまま・円へ寄せる距離・先を見る時間 [s]・ふくらんだときのレバー・舵の強さ・上限 [°]
    NEAR: 45, PRE: 2.6, H: 1 / 45, EV: 0.1,   // 目の前とみなす距離・試す時間・刻み・選び直す間隔
    CLR: 3.6, HIT: 2,                 // 艇の中心どうしで空ける間隔 [m]（艇長 約2.9m）
    Z0: 40, Z1: 12, COL: 95, TAIL: 26, GAPF: 7, BI: 4.5, RIN: 17, LDI: 1.9, ULI: 9, LB: 90, FU: 5, FS: 12, VS: 8.33, VM: 5.5, TG: 0.5  // TG＝速いときにあける間 [秒]。VS・VM＝事故のときに抑える速さ（30km/h）と、その間の遅いほうの限り [m/s]。 FS＝これより遅くなったら、ターンの順番（角度）では譲らない（譲り続けると、滑走に戻れず動けなくなる） [m/s]。追い越さない範囲：転覆艇の手前・先 [m]、前の艇との間隔 [m]・これより遅い艇は数えない [m/s]。COL＝1列になり始める手前 [m]・GAPF＝列の艇の間 [m]（艇の中心どうし）・BI＝帯の内のふちから入る分・帯へ寄せ始めを早める分 [m]・RIN＝内を通すときの線（マークからの距離）・そのときの LD と UL
  };
  function any(OS) { for (var i = 0; OS && i < OS.length; i++) if (OS[i] && OS[i].cap) return true; return false; }
  function lane(S, OS, dir, d, tgt, act) {
    var t = tgt;
    for (var i = 0; OS && i < OS.length; i++) {
      var O = OS[i]; if (!O || !O.cap || O === S) continue;
      var rl = (O.x - S.x) * dir, od = O.z * dir;
      if (act) {   // 通る所：外なら赤い線の少し外、内なら赤い線の内側
        var B = bnd(), dw = B.of(O.x, O.z), ds = B.wrap(B.sOf(S.x, S.z) - dw.s), b = ds > -(dw.C + K.LB) ? B.at(dw, Math.max(ds, 0.1 - dw.C)) : null; if (b) { if (dw.side > 0) t = Math.max(t, b[0] + K.BI); else t = Math.min(t, K.RIN); continue; }
        if (ds > -K.LOOK && ds < 0) continue;   // まだ遠い：線の LB m 手前から寄せる
      }
      if (rl < -K.BACK || rl > K.LOOK) continue; var ox = O.x * dir - crs().M1.x; if (ox > -K.TX ? Math.hypot(ox, od) > K.RM : od < -4) continue;
      var R = ox > -K.TX ? Math.max(od, Math.hypot(ox, od)) : od, out = R + K.GAP, inn = od - K.GAP;   // ターンの所にあるときは、マークからの距離の分だけ大きく回る
      if (ox > -K.TX) inn = 0;
      if (out < K.OUT && (d > od - 1 || rl * K.SLOPE > out - d)) t = Math.max(t, Math.min(out, (dir > 0 ? Math.min(crs().standZ(S.x), crs().standZ(crs().M1.x)) : -Math.max(crs().bankZ(S.x), crs().bankZ(crs().M2.x))) - bnd().K.EDGE));   // スタンドや向こう岸の外はねらわない
      else if (inn > 3) t = Math.min(t, inn);
    }
    return t;
  }
  function orbit(PH, A, S, OS, dir, out, dt) {
    var m = dir > 0 ? crs().M1 : crs().M2, B = bnd(), R = 0, In = 0, sl = 0, rx = S.x - m.x, rz = S.z - m.z, r = Math.hypot(rx, rz), c = Math.cos(S.psi), sn = Math.sin(S.psi);
    var ps = B.sOf(S.x + (S.u * c - S.v * sn) * K.LD, S.z - (S.u * sn + S.v * c) * K.LD), s0 = B.sOf(S.x, S.z);   // LD 秒先の位置で、線に沿う
    for (var i = 0; OS && i < OS.length; i++) {
      var O = OS[i]; if (!O || !O.cap || O === S) continue; var w0 = B.of(O.x, O.z), d2 = Math.max(B.wrap(ps - w0.s), B.wrap(s0 - w0.s)), b2 = B.at(w0, d2), b3; if (!b2) continue;
      if (w0.side < 0) { In = K.RIN; continue; }   // 内を通すとき：線の中の円に沿う
      if (b2[0] + K.BI > R) { R = b2[0] + K.BI; b3 = B.at(w0, d2 + 1); sl = b3 ? Math.atan((b3[0] - b2[0]) * B.K.R0 / R) : 0; }   // sl＝線が外へ開いていく向き [rad]（岸が近いときだけ）
    }
    if (In && !R) { if (r < In - 6) { A.wkI = null; return out; } R = In; } else if (!R) { A.wkI = null; return out; }
    var iN = In && R === In, LD = iN ? K.LDI : K.LD, UT = rq ? rq('./util.js') : UTL, px = rx + (S.u * c - S.v * sn) * LD, pz = rz - (S.u * sn + S.v * c) * LD, bf = px * dir < 0 && pz * dir > 0, af = px * dir < 0 && pz * dir < 0;   // LD 秒先の位置で決める（舵が効くまでの遅れ）
    var off = (bf || af ? Math.abs(pz) : Math.hypot(px, pz)) - R, w = (bf || af ? (dir > 0) === bf ? 0 : Math.PI : Math.atan2(px, pz)) + Math.max(-0.7, Math.min(0.7, off / K.KR)) - (bf || af ? 0 : sl), e = UT.wrapStep(w - S.psi), D = Math.PI / 180;
    var pd = K.KE * e - K.KD * (S.r - (bf || af ? 0 : S.u / R)), I0 = A.wkI || 0; if (Math.abs(pd + K.KI * I0) < K.DL * D || (pd + K.KI * I0) * e < 0) I0 = Math.max(-0.5, Math.min(0.5, I0 + e * dt));   // 舵がいっぱいの間は、ずれを足しためない（足すと、円に着いてから内へ切りすぎる）
    A.wkI = I0; var dl = pd + K.KI * I0; dl = Math.max(-K.DL * D, Math.min(K.DL * D, dl));
    var AP_ = rq ? rq('./autopilot.js') : AP; out.th = AP_.deltaToStick(PH, dl); if (!bf && off > K.OF && S.u > (iN ? K.ULI : K.UL)) out.r = Math.min(out.r, K.LV); return out;   // ふくらんだら、レバーを落として小さく回る（UL より遅くしない）
  }
  var CAND = [[0, 1], [15, 1], [30, 1], [60, 1], [100, 1], [180, 1], [30, 0.3], [180, 0.3], [0, 0.4], [-30, 1], [-60, 1], [-100, 1], [-180, 0.3]];   // 舵（+＝右・外）を足す量 [スティック°]・レバーの上限
  function copy(S) { var o = {}; for (var k in S) if (typeof S[k] !== 'object') o[k] = S[k]; return o; }
  function test(PH, S, W, th, r) {
    var a = copy(S), b = copy(W), g = 1e9, q0 = Math.hypot(S.x - W.x, S.z - W.z), q = q0, dl = PH.stickToDelta(th), m = S.x > 0 ? crs().M1 : crs().M2, mk = PH.markGap(S, m.x, m.z), io = { thr: r, delta: dl };
    for (var t = 0; t < K.PRE; t += K.H) {
      PH.step(a, io, K.H); PH.step(b, io, K.H); q = Math.hypot(a.x - b.x, a.z - b.z); g = Math.min(g, q);
      if (PH.markGap(a, m.x, m.z) < Math.min(0.05, mk - 0.05)) g = Math.min(g, 1);
      if (Math.abs(a.x) < 150 && a.z * S.z < 0 && Math.abs(S.z) > 0.8 || (a.z > 0 ? a.z > _C.standZ(a.x) - 2 : a.z < _C.bankZ(a.x) + 2)) g = Math.min(g, 1.5);
    }
    return q0 < K.CLR && g > K.HIT ? Math.min(g + 0.3 * (q - q0), K.CLR + q) : g;   // もう近くにいるときは、当たらずに離れていくほど良い
  }
  // out＝{ th, r }（いまの操作）を書き換えて返す
  function guard(PH, A, S, OS, out, dt, act) {
    var W = null, dm = K.NEAR;
    for (var i = 0; OS && i < OS.length; i++) { var O = OS[i]; if (!O || !O.cap || O === S) continue; var q = Math.hypot(O.x - S.x, O.z - S.z); if (q < dm && (O.x - S.x) * Math.cos(S.psi) - (O.z - S.z) * Math.sin(S.psi) > -8) { dm = q; W = O; } }
    if (!W) { A.wkC = null; return out; } var sg = act && bnd().of(W.x, W.z).side < 0 ? -1 : 1;   // 内を通すときは、内へよけるほうを先に試す
    if (A.wkC == null || (A.wkT = (A.wkT || 0) - dt) <= 0) {
      A.wkT = K.EV; var bg = -1, bc = 0, lim = K.CLR;
      for (var c = 0; c < CAND.length; c++) {
        var g = test(PH, S, W, Math.max(-90, Math.min(90, out.th + sg * CAND[c][0])), Math.min(out.r, CAND[c][1]));
        if (g >= lim) { bc = c; break; } if (g > bg + 0.05) { bg = g; bc = c; }
      }
      A.wkC = bc;
    }
    if (A.wkC) { var C = CAND[A.wkC]; out.th = Math.max(-90, Math.min(90, out.th + sg * C[0])); out.r = Math.min(out.r, C[1]); A.wkN = (A.wkN || 0) + dt; }
    return out;
  }
  // 1列：転覆艇の手前 COL m〜先 Z1 m で、自分より前にいる艇（横に並んだら艇首が前のほう）の後ろへ、GAPF m あけて付く。戻り値＝レバーの上限（いらなければ null）
  function follow(S, OS) {
    var c = Math.cos(S.psi), sn = Math.sin(S.psi), i, z = false, lv = null;
    for (i = 0; OS && i < OS.length; i++) { var W = OS[i]; if (!W || !W.cap || W === S) continue; var f = (W.x - S.x) * c - (W.z - S.z) * sn, h = Math.hypot(W.x - S.x, W.z - S.z); if (f > -K.Z1 && h < K.COL) z = true; else if (h < K.COL && S.u > K.FS) { var B = bnd(), ds = B.wrap(B.sOf(S.x, S.z) - B.sOf(W.x, W.z)); if (ds > -K.Z0 && ds < K.Z1 + 1) z = true; } }   // 反則の区間（race.js の zone）と同じ、コース上の進みで見る。ターンでは、転覆艇を過ぎてもまだ区間の中
    if (!z) return null;
    for (i = 0; i < OS.length; i++) {
      var O = OS[i]; if (!O || O.cap || O === S || O.u < K.FU) continue; var dx = O.x - S.x, dz = O.z - S.z, a = dx * c - dz * sn, l = Math.abs(dx * sn + dz * c);
      if (S.u > K.FS && (Math.max(S.x, O.x) > crs().M1.x || Math.min(S.x, O.x) < crs().M2.x)) {   // ターンでは、前後をマークのまわりの進みで見る（反則の数え方と同じ。内側の艇が角度だけ先へ出るのも追い越し）
        var B3 = bnd(), da = B3.wrap(B3.sOf(O.x, O.z) - B3.sOf(S.x, S.z)) * Math.min(B3.dOf(S.x, S.z), B3.dOf(O.x, O.z)) / B3.K.R0; if (da > 0.3) { a = Math.min(Math.max(a, 0.3), da); l = Math.min(l, 14); }
      }
      if (a < 0.3 || Math.hypot(dx, dz) > K.TAIL || Math.cos(O.psi - S.psi) < -0.2 || l > 14) continue;
      var cl = S.u - (O.u * Math.cos(O.psi - S.psi) - O.v * Math.sin(O.psi - S.psi)), v = 1 - 0.35 * (cl - 0.35 * (a - K.GAPF)); if (v < 1) lv = Math.min(lv == null ? 1 : lv, Math.max(0.3, v));   // 間が GAPF より広ければ、その分だけ速く寄ってよい
    }
    return lv;
  }
  // 事故のときの速さ（212回目、ユーザーの指定：全艇を自動で約30km/hに抑える）。race.js が b.slow を立てた艇だけ。位置や速さは書き換えず、レバーの上限だけを決める
  //  pace：ねらう速さ [m/s]。ふだんは VS。前の艇（ターンではマークのまわりの進みで見る）との間が GAPF より詰まっていたら、その艇より遅く。VM より遅くはしない（譲り合って止まらないように）
  function pace(S, OS, z) {
    var c = Math.cos(S.psi), sn = Math.sin(S.psi), B = bnd(), s0 = B.sOf(S.x, S.z), vt = z > 1 ? K.VS : 99, G = Math.max(K.GAPF, K.TG * S.u);
    for (var i = 0; OS && i < OS.length; i++) {
      var O = OS[i]; if (!O || O.cap || O === S) continue; var dx = O.x - S.x, dz = O.z - S.z; if (dx * dx + dz * dz > K.TAIL * K.TAIL) continue; var cp = Math.cos(O.psi - S.psi); if (cp < -0.2) continue;
      var a = dx * c - dz * sn, l = Math.abs(dx * sn + dz * c);
      if (Math.max(S.x, O.x) > crs().M1.x || Math.min(S.x, O.x) < crs().M2.x) { a = B.wrap(B.sOf(O.x, O.z) - s0) * Math.min(B.dOf(S.x, S.z), B.dOf(O.x, O.z)) / B.K.R0; l = Math.abs(B.dOf(O.x, O.z) - B.dOf(S.x, S.z)); }
      if (a < 0.3 || l > 14) continue; vt = Math.min(vt, Math.max(K.VM, O.u * cp + 0.5 * (a - G)));
    }
    return vt;
  }
  // ねらう速さ vt に合わせるレバーの上限。30km/h はちょうど滑走に乗りかける速さで、同じレバーのままでは19か45km/hに分かれるので、速さを見て調整し続ける。S.gvI＝ずれの足しため
  function gov(S, vt, h) {
    if (vt > 50) { S.gvI = 0; return 1; } var e = vt - S.u; if (e < -2) return 0; S.gvI = Math.max(-0.25, Math.min(0.3, (S.gvI || 0) + 0.1 * e * h)); return Math.max(0, Math.min(vt > K.VS + 1 ? 1 : 0.8, 0.38 + 0.2 * e + S.gvI));
  }
  return { K: K, pace: pace, gov: gov, any: any, lane: lane, orbit: orbit, guard: guard, follow: follow };
})();
if (typeof module !== 'undefined') module.exports = WRK;
