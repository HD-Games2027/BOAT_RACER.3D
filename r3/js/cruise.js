// ===== ゴール後の流し方（CRZ）：ゴールした瞬間に急に切らず、今の線のまま次のマークへ向かう（33回目g） =====
// 画面に依存しない単独のモジュール（node・Worker でも動く）。world.js から begin（ゴールの瞬間）・shape（毎コマ、自動運転の出力を整える）を呼ぶ
//  前は、ゴールと同時に最後の直線の固定（A.fin）が外れて自動運転が線を選び直し、76km/h でモーターを9°切って艇が32°傾いていた
var CRZ = (function () {
  var D = Math.PI / 180;
  var K = {
    LIM: 1.5,      // ゴールした直線で使うモーター角の上限 [°]（76km/h の9°で32°傾く）
    RATE: 2,       // 上限の中で切りを変える速さ [°/s]（手動のハンドルから引き継いだ所から動かす）
    BACK: 10,      // ゴールの瞬間に切っていたハンドルを、上限まで戻す速さ [°/s]
    U: 10,         // これより遅いとき・向きが A_OK° 以上ずれているとき（スピンのあとなど）は自動運転にまかせる [m/s]
    A_OK: 20,
    AV_T: 1.5, AV_D: 3.5, AV_F: 1.5, AV_THR: 0.2, AV_SIDE: 4, AV_SLEV: 0.6, // 36回目b：流している艇どうしで当たらない。AV_T 秒先までに中心どうしが AV_D m より近づくなら、前の相手には緩め（レバー AV_THR）、横の相手からは AV_SIDE° 離れる（レバー AV_SLEV まで）
    T: 3, LEV: 0.85 // この秒数は全開のまま（後ろの艇のゴールをじゃましない）。その後、直線のレバーをここまで落とす（ターンで落とすと小さく回りすぎてマークに当たる）
  };
  var clamp = (typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./util.js') : UTL).clamp;
  // ゴールの瞬間：次のマークまで今の線に固定する（A.fin＝コースを変えない）
  function begin(b) {
    var A = b.A, S = b.S, d = S.z * (A.next === 0 ? 1 : -1);
    A.fin = true; A.finD = A.hold = d; A.ep = null; A.adj = null; A.ei = 0; b.crK = A.k; b.crD = S.delta;
  }
  // 自動運転の出力 thr・delta[rad] を整えて返す。t＝ゴールからの秒数、all＝全艇の状態（36回目b：当たらないように）
  function shape(b, t, thr, delta, h, out, all) {
    var A = b.A, S = b.S, st = A.mode !== 'turn';
    if (b.crK != null && (A.k !== b.crK || !st)) { A.fin = false; b.crK = null; } // 回り始めたら、ふだんの走り
    if (b.crK != null) {
      var dir = A.next === 0 ? 1 : -1, off = Math.cos(S.psi) * dir < Math.cos(K.A_OK * D) || S.u < K.U || A.rcv || A.wkC;
      if (off) b.crD = delta;
      else { var q = (Math.abs(b.crD) > K.LIM * D ? K.BACK : K.RATE) * D * h; b.crD += clamp(clamp(delta, -K.LIM * D, K.LIM * D) - b.crD, -q, q); delta = b.crD; }
    }
    out.thr = t > K.T && st ? Math.min(thr, K.LEV) : thr; out.delta = delta;
    if (all) avoid(S, all, out);
    return out;
  }
  // 36回目b：ゴール後に艇どうしが当たらないように。前にいる艇（相手が AV_F m より前）には緩める、横に並ぶ艇からは離れる。後ろの艇は相手がよける
  function avoid(S, all, out) {
    var c = Math.cos(S.psi), sn = Math.sin(S.psi), vx = S.u * c - S.v * sn, vz = -S.u * sn - S.v * c;
    for (var i = 0; i < all.length; i++) {
      var O = all[i]; if (!O || O === S || O.cap) continue;   // 転覆した艇は wreck.js がよける
      var dx = O.x - S.x, dz = O.z - S.z; if (dx * dx + dz * dz > 900) continue;
      var oc = Math.cos(O.psi), os = Math.sin(O.psi), wx = O.u * oc - O.v * os - vx, wz = -O.u * os - O.v * oc - vz, w2 = wx * wx + wz * wz;
      var tm = w2 > 1e-6 ? clamp(-(dx * wx + dz * wz) / w2, 0, K.AV_T) : 0, mx = dx + wx * tm, mz = dz + wz * tm;
      if (mx * mx + mz * mz > K.AV_D * K.AV_D) continue;
      var f = dx * c - dz * sn, l = -dx * sn - dz * c;
      if (f < -K.AV_F) continue;
      if (f > K.AV_F) out.thr = Math.min(out.thr, K.AV_THR);
      else { out.thr = Math.min(out.thr, Math.max(K.AV_SLEV, 0)); out.delta += (l > 0 ? -1 : 1) * K.AV_SIDE * D; }
    }
  }
  return { K: K, begin: begin, shape: shape };
})();
if (typeof module !== 'undefined') module.exports = CRZ;
