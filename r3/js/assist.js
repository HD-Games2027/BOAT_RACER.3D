// ===== セミアシスト（人間と同じ入力だけを出す：モーター角の指示を補うだけ。物理のずるはなし） =====
// ① 出口：マークのまわりで切り続けていても、次の直線の向きの手前から先回りしてモーターを戻し、向きをぴたりと合わせる
//    （モーターの首振りには速さの上限があるので、正面を向いてから戻すと回りすぎる。人間なら早めに戻す操作）
// ② 当て舵・直線：スティックが中央寄りなら、意図より余計な回頭を反対へ当てて止める（ふらつき止め）
var AS = (function () {
  var D = Math.PI / 180, _SL = typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./stick_low.js') : SLOW; // 低速のときのスティック
  var C = {
    ON: false,
    // ① 出口
    X_MARK: 100,    // |x| がこれより外（マークのまわり）で働く [m]
    TH_CUT: 55,     // スティックがこれより外＝切っている最中 [°]
    LEAD_T: 0.2,    // 先回りの見込み：向きの残りが r·(0.5·|δ|/MOTOR_RATE＋LEAD_T) 以下で戻し始める [s]
    KH: 1.6,        // 戻すときの向きのずれへの効き [rad/rad]
    KR: 0.5,        // 戻すときの回頭への効き [rad/(rad/s)]
    // ② 当て舵・直線
    K: 0.45,        // 余計な回頭 1rad/s あたりに当てるモーター角 [rad]
    TH_FULL: 30,    // スティックがこれより内側なら全部効かせる [°]
    LIM: 25,        // 補助で使うモーター角の上限 [°]
    DB: 3,          // 余計な回頭がこれ以下なら何もしない [°/s]
    KSS: 0.11,      // モーター角から見込む回頭の速さ r ≈ KSS·u·δ（定常の実測から。7回目：0.09→0.11、16回目：0.11→0.12、17回目：0.12→0.18、18回目：0.165、22回目：0.11＝実測0.094〜0.115）
  };
  var st = { mode: 0, act: 0 }; // mode 0:なし 1:出口 2:当て舵
  var wrap = (typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./util.js') : UTL).wrapStep;
  function make() { return { exit: false, tgt: 0 }; }
  var A = make();
  function reset() { A = make(); }
  function delta(PH, S, th) {
    var dp = _SL.delta(PH, S, th);
    st.mode = 0; st.act = 0;
    if (!C.ON || S.u < 4) { A.exit = false; return dp; }
    var lim = C.LIM * D;
    // ① 出口（左回り。1Mのまわりなら次は −x 方向＝180°、2Mなら +x＝0°）
    var nearMark = Math.abs(S.x) > C.X_MARK;
    var cutting = th <= -C.TH_CUT;
    if (A.exit && cutting) { // 出口に入ったら、スティックを戻すまで直線の向きを保つ
      var rem0 = wrap(A.tgt - S.psi);
      var d0 = Math.max(-lim, Math.min(PH.P.MOTOR_MAX_DEG * D, C.KH * rem0 - C.KR * S.r));
      st.mode = 1; st.act = d0 - dp; return d0;
    }
    if (nearMark && cutting && S.r > 0.2) {
      var tgt = S.x > 0 ? Math.PI : 0;
      var rem = wrap(tgt - S.psi); // 残り（左回りで +）
      var lead = S.r * (0.5 * Math.abs(S.delta) / (PH.P.MOTOR_RATE * D) + C.LEAD_T);
      if (rem > -0.3 && rem <= lead) { A.exit = true; A.tgt = tgt; return delta(PH, S, th); }
      return dp;
    }
    if (!cutting) A.exit = false;
    // ② 当て舵・直線
    st.act = damp(PH, S, th, dp); if (Math.abs(st.act) > 0.5 * D) st.mode = 2;
    return dp + st.act;
  }
  // ② の補う量 [rad]。状態は変えない（師匠の印 coach.js が、スティックの位置を逆に求めるときにも使う）
  function damp(PH, S, th, dp) {
    var lim = C.LIM * D, w = Math.max(0, Math.min(1, (C.TH_CUT - Math.abs(th)) / (C.TH_CUT - C.TH_FULL))) * Math.min(1, S.u / 8);
    if (w <= 0) return 0;
    var rss = Math.max(-0.75, Math.min(0.75, C.KSS * S.u * dp));
    var e = S.r - rss, db = C.DB * D;
    e = Math.sign(e) * Math.max(0, Math.abs(e) - db);
    return w * (Math.max(-lim, Math.min(lim, dp - C.K * e)) - dp);
  }
  return { C: C, delta: delta, damp: damp, reset: reset, st: st };
})();
if (typeof module !== 'undefined') module.exports = AS;
