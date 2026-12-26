// 公開版だけの部品：表紙の「全画面で遊ぶ」と、端末の保存を消えにくくするお願い
(function () {
  var b = document.getElementById('ttFs'), d = document, el = d.documentElement;
  var app = navigator.standalone === true || matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: standalone)').matches;   // ホーム画面から開いた
  var req = el.requestFullscreen || el.webkitRequestFullscreen, can = !!(d.fullscreenEnabled || d.webkitFullscreenEnabled) && !!req;
  if (can && !app) {   // iPhone の Safari のように、ページを全画面にできない端末では出さない
    var on = function () { return !!(d.fullscreenElement || d.webkitFullscreenElement); }, label = function () { b.textContent = on() ? '全画面をやめる' : '全画面で遊ぶ'; };
    b.hidden = false; label(); d.addEventListener('fullscreenchange', label); d.addEventListener('webkitfullscreenchange', label);
    b.onclick = function () {
      if (on()) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
      var p = req.call(el, { navigationUI: 'hide' }); if (p && p.catch) p.catch(function () { b.hidden = true; });
    };
  }
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {}); } catch (e) {}
})();
