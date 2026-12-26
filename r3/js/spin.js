// ===== 接触のあとの立て直し（SPIN）：はじかれて回りすぎたら、切るのをやめて逆へ当てる =====
// 33回目m：前は、接触で毎秒130°回っていても自動の艇が左いっぱい・レバー全開のままで、真横を向いて止まっていた
// 画面に依存しない単独のモジュール（node でも require できる）。autopilot.js のターン中だけ呼ばれる。接触していない艇・手動の艇には何もしない
var SPIN = (function () {
  var D = Math.PI / 180;
  var K = {
    ON: 1,       // 0 で前の動き
    J: 30,       // これより弱い接触は数えない [N·s]（1コマの撃力）
    KEEP: 2,     // 接触してから、この間だけ働く [s]
    LAG: 0.15,   // 接触してから操作が変わるまでの遅れ（人の反応）[s]
    R0: 75, R1: 100, // 回頭がこの速さを超えたら切りを戻し始め、R1 で完全に「当て舵」になる [°/s]（普通のターンは最大 約75°/s）
    SL: 25, TS: 1,   // 横滑りがこれ [°] を超えたら、残りの角度 ÷ TS [s] より速い回頭も抑える
    G: 1, LIM: 25    // 当て舵：超えた分1°/sあたりのモーター角 [°]・上限 [°]
  };
  var clamp = (typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./util.js') : UTL).clamp;
  // 当たったときに world.js が呼ぶ：いまの接触の始まりと最後からの時間を持たせる（J 撃力 [N·s]）
  function touch(S, J) { if (J < K.J) return; if (!S.spn || S.spn.last > 0.5) S.spn = { first: 0, last: 0 }; S.spn.last = 0; }
  // S 艇、dl ふだんのモーター角 [rad]（左＋）、dt 1コマの秒。rem 次の直線の向きまでの残り [rad]。戻り値＝直したモーター角。何もしないときは null
  function delta(A, S, dl, dt, rem) {
    var q = S.spn; if (!K.ON || !q) return null;
    q.first += dt; q.last += dt; if (q.last > K.KEEP) { S.spn = null; return null; }
    if (q.first < K.LAG) return null;
    // 横向きに大きく滑っている間は、次の直線の向き（残り rem）で回転が止まる速さまで抑える。滑っていなければ R0
    var sl = Math.atan2(Math.abs(S.v), Math.max(S.u, 0.01)) / D, r = Math.abs(S.r) / D, m0 = K.R0;
    if (sl > K.SL && rem != null) m0 = Math.min(m0, Math.max(0, rem / D) / K.TS);
    if (r <= m0) return null;
    var w = clamp((r - m0) / (K.R1 - K.R0), 0, 1), ct = -Math.sign(S.r) * Math.min(K.LIM, (r - m0) * K.G) * D;
    A.spT = (A.spT || 0) + 1;
    return dl + (ct - dl) * w;
  }
  return { K: K, touch: touch, delta: delta };
})();
if (typeof module !== 'undefined') module.exports = SPIN;
