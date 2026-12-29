// ===== 低速のときのスティック（SLOW）：止まりかけ・立て直しのとき、スティックの中間でもモーターを大きく切る =====
// 33回目d：手動だけ（セミアシスト assist.js から呼ぶ）。画面に依存しない単独のモジュール（node でも require できる）
//  ・ふだんの対応は、中間が鈍い。速いときの微調整には良いが、止まったあと向きを変えるのに何秒もかかっていた
//  ・U1 以下でいっぱい、U0 以上ではふだんと完全に同じ。間はなめらかにつなぐ。スティック A0°まではふだんどおり（まっすぐ立ち上がるときにふらつかない）
//  ・スタートの起こし〜ライン通過までは使わない（S.pre。遅い速度から起こすので、指の少しのずれで曲がってしまうため）
// 49回目：手動のふだんの対応 hand。自動運転は PH.stickToDelta のまま（走りは変わらない）
//  ・モーター25〜30°が一番速い（35°を保つとペラが空気を噛んで1ターン0.3〜0.5秒遅い・20°では足りない）のに、前は約80〜85°の狭い所にあり、指は73°前後で止まっていた → 75°で28°・90°で35°
//  ・LIN_DEG（30°）までは前と同じ。その外は 75°までなめらかに増え、75〜90°はゆるく増える
// 154回目：手動の対応を4つから選べる（設定「操作」。。166回目から標準は「半々」＝の決定 2026-12-29）。t＝遊び5°の外の割合 (a−5)/85：lin＝t、sq＝t²、mix＝その真ん中。どれも90°で最大。自動運転・CPUは変わらない
var SLOW = (function () {
  var CV = { lin: function (t) { return t; }, sq: function (t) { return t * t; }, mix: function (t) { return (t + t * t) / 2; } };
  var K = { ON: 1, U0: 9, U1: 7, A0: 15, A1: 35, HA: 75, HD: 28, HP: 0.3, CV: 'mix', PLAY: 5 }; // 速さ [m/s]（32km/h・25km/h）、スティック [°]（A1 より外は、倒した角度に比例＝90°で最大）
  var s3 = (typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./util.js') : UTL).smooth;
  function hand(PH, th) {
    var a = Math.min(90, Math.abs(th)), P = PH.P, M = P.MOTOR_MAX_DEG, L = P.LIN_DEG, top = K.HD / 35 * M, b = M * Math.min(a, K.HA) / 540, g;
    if (CV[K.CV]) g = M * CV[K.CV](Math.max(0, a - K.PLAY) / (90 - K.PLAY));
    else if (a <= L) g = b; else if (a <= K.HA) { var x = (a - L) / (K.HA - L), q = x * x; g = b + (top - M * K.HA / 540) * q * (1 + K.HP - K.HP * q); } else g = top + (M - top) * (a - K.HA) / (90 - K.HA);
    return -Math.sign(th) * g * PH.D;
  }
  function delta(PH, S, th) {
    var d = hand(PH, th), V = Math.hypot(S.u, S.v), a = Math.min(90, Math.abs(th));
    if (!K.ON || S.pre || V >= K.U0 || a <= K.A0) return d;
    var lin = -Math.sign(th) * PH.P.MOTOR_MAX_DEG * PH.D * a / 90;
    return d + (lin - d) * s3((K.U0 - V) / (K.U0 - K.U1)) * s3((a - K.A0) / (K.A1 - K.A0));
  }
  return { K: K, CV: CV, hand: hand, delta: delta };
})();
if (typeof module !== 'undefined') module.exports = SLOW;
