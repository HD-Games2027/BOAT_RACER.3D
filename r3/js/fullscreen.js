// 一人称3D 操作確認 — 全画面ボタン（12回目）
// ブラウザは本人の操作（タップ）がないと全画面にできないので、ボタンで切り替える。
// 全画面にできないアプリ・端末（iPhone の Safari、全画面を許していない枠の中など）ではボタンを出さない。
// 全画面にすると Claude の枠（上のメニューなど）も隠れる。Android では横向きに固定もする（できる端末だけ）
(function () {
  var btn = document.getElementById('fsBtn'), d = document, el = d.documentElement;
  var can = !!(d.fullscreenEnabled || d.webkitFullscreenEnabled) && !!(el.requestFullscreen || el.webkitRequestFullscreen);
  if (!can) { btn.hidden = true; return; }
  btn.hidden = false;
  function isFs() { return !!(d.fullscreenElement || d.webkitFullscreenElement); }
  function label() { btn.textContent = isFs() ? '⛶ 解除' : '⛶'; btn.classList.toggle('on', isFs()); }
  btn.addEventListener('click', function () {
    if (isFs()) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
    var p = (el.requestFullscreen || el.webkitRequestFullscreen).call(el, { navigationUI: 'hide' });
    var lock = function () { try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function () {}); } catch (e) {} };
    if (p && p.then) p.then(lock).catch(function () { btn.hidden = true; }); else lock(); // 枠が許していなかったらボタンを消す
  });
  d.addEventListener('fullscreenchange', label); d.addEventListener('webkitfullscreenchange', label);
  label();
})();
