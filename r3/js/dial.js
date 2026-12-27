// ===== 大時計の見た目（DIAL） =====
// 139回目（ユーザーの依頼）：本物の大時計（発走信号用時計）の見た目を描き起こした。黒い文字盤・1秒ごとのオレンジの三角の目盛り・白い数字・オレンジの12秒針・白く細い60秒針
//   見た写真：公式サイトの用語辞典「大時計」・LEVEL.1 のスタートの写真（福岡）・Wikimedia Commons の桐生（2010年）
// 86・91回目（ユーザー決定）：デジタルの秒を出さず、0〜1秒（スタート有効）を黄色に、数字は10と5と0だけ。難しすぎたら SIMPLE を false に（全部の数字とデジタルの秒が出て、黄色は消える）。本物には黄色と0の数字はない
// 使うのは start_ui.js（画面の大時計）・clock_draw.js（コースに立つ大時計）・top_hud.js（2D版の画面の大時計）・top_water.js（真上の画の岸の大時計）。どれも同じ絵で、針の角度だけを毎コマ変える
var DIAL = (function () {
  var K = { SIMPLE: true, NUM: [10, 5, 0], FACE: '#0b0e11', RIM: '#262c31', MARK: '#ffa726', HAND: '#ff9a14', NUMC: '#ffffff', W0: -60, W1: -15 };   // W0〜W1：60秒針が見えている時間 [s]。本物は、残り15秒で遮蔽板の後ろに隠れる
  function digital() { return !K.SIMPLE; }                              // デジタルの秒を出すか
  function num(s) { return !K.SIMPLE || K.NUM.indexOf(s) >= 0; }        // 「s 秒前」の数字を書くか
  // 文字盤（動かない所）。中心が原点、半径 100 の大きさで描く。a＝地の濃さ
  function plate(c, a) {
    var i, w, l; c.fillStyle = K.RIM; c.globalAlpha = a; c.beginPath(); c.arc(0, 0, 100, 0, 7); c.fill(); c.fillStyle = K.FACE; c.beginPath(); c.arc(0, 0, 96, 0, 7); c.fill(); c.globalAlpha = 1;
    c.strokeStyle = 'rgba(150,165,175,.35)'; c.lineWidth = 1.2; c.beginPath(); c.arc(0, 0, 76, -1.4, 1.75); c.stroke();   // 右側の段差（左は60秒針を隠す遮蔽板と同じ高さ）
    if (K.SIMPLE) { c.fillStyle = 'rgba(255,214,10,.92)'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 75, -Math.PI / 2, -Math.PI / 3); c.fill(); }   // 0〜1秒
    for (i = 0; i < 12; i++) { w = i ? 7 : 9.5; l = i ? 15 : 21; c.save(); c.rotate(i * Math.PI / 6); c.fillStyle = K.MARK; c.beginPath(); c.moveTo(-w, -95); c.lineTo(w, -95); c.lineTo(0, -95 + l); c.fill(); c.restore(); }
    c.fillStyle = K.NUMC; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 27px "Arial Narrow","Helvetica Neue",Arial,sans-serif';
    for (i = 0; i < 12; i++) { var s = i ? 12 - i : 0; if (!num(s)) continue; c.save(); c.translate(Math.sin(i * Math.PI / 6) * 60, -Math.cos(i * Math.PI / 6) * 60); c.scale(0.86, 1); if (!i && K.SIMPLE) { c.lineWidth = 5; c.strokeStyle = K.FACE; c.strokeText(s, 0, 0); } c.fillText(s, 0, 0); c.restore(); }
  }
  function needle(c, a, w, l, col, tail) { c.save(); c.rotate(a); c.beginPath(); c.moveTo(-w, tail); c.lineTo(-w, 0); c.lineTo(-w * 0.28, -l); c.lineTo(w * 0.28, -l); c.lineTo(w, 0); c.lineTo(w, tail); c.closePath(); c.fillStyle = col; c.strokeStyle = K.FACE; c.lineWidth = 5; c.lineJoin = 'round'; c.stroke(); c.fill(); c.restore(); }
  // 針の角度 [rad]。t＝大時計の秒（0秒前は負。null は動いていない）。12秒で1周・60秒で1周、どちらも真上が0秒
  function ang(t) { return t == null ? 0 : t / 6 * Math.PI; }
  function ang60(t) { return t == null || t <= K.W0 ? 0 : t < K.W1 ? t / 30 * Math.PI : null; }   // null＝隠れている
  function hands(c, t, dim) {
    var b = ang60(t); if (b != null) needle(c, b, 2.4, 74, '#fff', 0);
    c.globalAlpha = dim ? 0.42 : 1; needle(c, ang(t), 7.5, 78, K.HAND, 9); c.globalAlpha = 1;
    c.fillStyle = K.HAND; c.beginPath(); c.arc(0, 0, 8, 0, 7); c.fill(); c.fillStyle = '#7a4a08'; c.beginPath(); c.arc(0, 0, 2.6, 0, 7); c.fill();
  }
  // 文字盤は大きさごとに1回だけ描いて使い回す
  var kept = {};
  function face(px, a) { var k = px + '_' + (a || 1) + K.SIMPLE; if (kept[k]) return kept[k]; var v = document.createElement('canvas'), c; v.width = v.height = px; c = v.getContext('2d'); c.translate(px / 2, px / 2); c.scale(px / 200, px / 200); plate(c, a || 1); return (kept[k] = v); }
  // c の原点を中心に、半径 r で大時計を描く。o＝{ px 文字盤の細かさ, a 地の濃さ, dim 針を薄く }
  function draw(c, r, t, o) { c.save(); c.scale(r / 100, r / 100); c.drawImage(face(o && o.px || 256, o && o.a), -100, -100, 200, 200); hands(c, t, o && o.dim); if (digital() && t != null) { c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 24px sans-serif'; c.fillText(Math.max(0, -t).toFixed(1), 0, 34); } c.restore(); }
  return { K: K, digital: digital, num: num, ang: ang, ang60: ang60, face: face, draw: draw };
})();
if (typeof module !== 'undefined') module.exports = DIAL;
