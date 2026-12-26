// ===== 大時計の文字盤の見せ方（DIAL） =====
// 86回目（ユーザー決定）：デジタルの秒を出さず、0〜1秒（スタート有効）を黄色に、数字は10と5と0だけ（0は91回目に追加）。難しすぎたら SIMPLE を false に戻す（前の見え方に全部戻る）
// 使うのは start_ui.js（画面の大時計）・top_hud.js（2D版の画面の大時計）・top_water.js（真上の画の岸の大時計）
var DIAL = (function () {
  var K = { SIMPLE: true, NUM: [10, 5, 0] };
  return {
    K: K,
    digital: function () { return !K.SIMPLE; },                              // デジタルの秒を出すか
    num: function (s) { return !K.SIMPLE || K.NUM.indexOf(s) >= 0; },        // 「s 秒前」の数字を書くか
    band: function (old, a) { return K.SIMPLE ? 'rgba(255,208,0,' + a + ')' : old; }   // 0〜1秒の扇の色（old＝前の色。null なら扇なし）
  };
})();
if (typeof module !== 'undefined') module.exports = DIAL;
