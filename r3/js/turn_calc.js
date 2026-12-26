// ===== 旋回の向きガイドの計算（TGD） 33回目t =====
// 画面に依存しない単独のモジュール（node でも読める）。走りには手を出さない。描くのは turn_draw.js
//  ・次の直線の向き tgt：1マークのまわり・向こう側の直線なら 2M へ（180°）、2マークのまわり・スタンド側の直線なら 1M へ（0°）
//  ・rem：艇首から次の直線の向きまでの残り（左＋）。pre：いまハンドルを戻したら、艇首からさらに回る角度（左＋）＝物理を先へ走らせて求める
var TGD = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null;
  var _PH = rq ? rq('./phys.js') : PH, D = Math.PI / 180;
  var K = {
    X: 100,                  // |x| がこれより外＝マークのまわり [m]
    R_ON: 12, A_ON: 25,      // 出す：マークのまわりで、左へこれ以上の速さで回り [°/s]、残りがこれ以上 [°]
    A_LOST: 70,              // 出す：直線なのに、向きがこれ以上ずれている（逆走・回りすぎ）[°]
    A_OFF: 10, R_OFF: 12, T_OFF: 0.6, // 消す：残りも回頭もこれ未満の状態が T_OFF 秒続いた（直線に出たあとは、残りが A_ON 未満でよい）
    A_IN: 150, R_IN: 6,      // 消す：まだ回り始めていない（マークの手前で少し切って戻しただけ）
    EV: 0.1, T: 1.2,         // 先読みの間隔・先読みする時間 [s]
    REACT: 0.2, OK: 6        // 「戻す」を出す：反応の時間 [s]・向きのゆとり [°]
  };
  var wrap = (rq ? rq('./util.js') : UTL).wrapTan;
  function target(S) { return S.x > K.X ? Math.PI : S.x < -K.X ? 0 : S.z < 0 ? Math.PI : 0; }
  // いまハンドルを中央へ戻した（レバーはそのまま）ときに、T 秒でさらに回る角度
  var io = { thr: 0, delta: 0, wv: null };
  function settle(S, thr) { var g = {}; for (var k in S) if (typeof S[k] === 'number') g[k] = S[k]; io.thr = thr; for (var n = 0; n < 120 * K.T; n++) _PH.step(g, io, 1 / 120); return g.psi - S.psi; }
  function make() { return { on: false, ev: 0, off: 0, tgt: 0, rem: 0, pre: 0, go: false, done: false }; }
  // 毎コマ。g＝make() の状態、S＝艇、thr＝レバー、cut＝ハンドルを切っているか
  function step(g, S, thr, cut, dt) {
    var r = S.r / D; g.tgt = target(S); g.rem = wrap(g.tgt - S.psi); var a = g.rem / D, b = Math.abs(a);
    if (!g.on) {
      if (Math.abs(S.x) > K.X ? r > K.R_ON && b > K.A_ON : b > K.A_LOST) { g.on = true; g.off = g.ev = 0; } else return g;
    }
    g.done = b < K.A_OFF && Math.abs(r) < K.R_OFF;
    g.off = g.done || Math.abs(S.x) <= K.X && b < K.A_ON && Math.abs(r) < K.R_OFF || Math.abs(S.x) > K.X && b > K.A_IN && Math.abs(r) < K.R_IN ? g.off + dt : 0;
    if (g.off > K.T_OFF) { g.on = g.go = false; return g; }
    g.ev -= dt; if (g.ev <= 0) { g.ev = K.EV; g.pre = settle(S, thr); }
    var left = (g.rem - g.pre) / D;                                        // 戻したあとに残る角度
    g.go = cut && r > 0 && b < 120 && left < Math.max(K.OK, r * K.REACT);  // もう戻してよい（回りすぎも含む）
    return g;
  }
  return { K: K, make: make, step: step, target: target };
})();
if (typeof module !== 'undefined') module.exports = TGD;
