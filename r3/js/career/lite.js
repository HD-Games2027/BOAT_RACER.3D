// 3D画面で起きたエラーを控える（開けなかったとき、親の画面が理由として出す）
window.R3E = []; addEventListener('error', function (e) { if (e.message) R3E.push(e.message); });
// 俯瞰リプレイだけを開くとき（住所の末尾が #rp）は、一人称の3Dの絵を使わないので、GPU の画面を作らない。レースの直後に2つ目を作って、スマホの描く力や記憶が足りなくなるのを防ぐ
// three.js のすぐあと、3D版の部品より先に読む。3D版が使う分の名前だけを持つ、描かない入れ物に差し替える
if (window.parent !== window && location.hash === '#rp') THREE.WebGLRenderer = function (o) {
  var no = function () {}, r = 1;
  return { domElement: o.canvas, shadowMap: {}, info: { render: {}, memory: {} }, capabilities: { getMaxAnisotropy: function () { return 1; } }, setPixelRatio: function (x) { r = x; }, getPixelRatio: function () { return r; }, setSize: no, setClearColor: no, render: no, dispose: no };
};
