// 一人称3D 操作確認 — 引き波を艇の揺れで感じさせる（33回目b。見た目だけ。物理には影響しない）
// ※ 画面のファイルはページ全体で変数を共有する（hud.js の後に読む）。強さは縁の光と同じ wkGlowE（0〜1）
var WFEEL = { Y: 0.045, P: 1.1, F1: 5.3, F2: 8.1 }; // 縦揺れの幅 [m]・前後の傾きの幅 [°]（強さ1のとき）・揺れの速さ [Hz]（2つ重ねて単調にしない）
var wfT = 0, wfOut = { y: 0, p: 0 };
function wakeFeel(S, dt) {
  var x = VIEW.shake ? Math.min(1, wkGlowE) * Math.min(1, Math.hypot(S.u, S.v) / 12) : 0; wfT += dt; // 遅いときは揺らさない
  var a = Math.sin(wfT * 6.283 * WFEEL.F1), b = Math.sin(wfT * 6.283 * WFEEL.F2 + 1.1);
  wfOut.y = x * WFEEL.Y * (0.6 * a + 0.4 * b); wfOut.p = x * WFEEL.P * D * (0.4 * a - 0.6 * b);
  return wfOut;
}
