// 一人称3D — 一時停止（PAUSE、144回目）：「真上」ボタンのすぐ下。走り・大時計・音を止め、「再開」か同じボタンでそのまま続ける
// ※ 止めている間は main.js のループが世界を進めない（レースログを開いているときと同じ止め方）。統合版の並び（#r3Row）では、その3つ目「真上」の下に同じ幅で置く（fpv.css）
var PAUSE = (function () {
  var bt = document.createElement('button'), bx = document.createElement('div'), on = false;
  bt.id = 'pzBtn'; bt.type = 'button'; bt.textContent = '一時停止'; bt.setAttribute('aria-label', '一時停止'); bt.hidden = true; document.getElementById('mapWrap').appendChild(bt);
  bx.id = 'pzBox'; bx.hidden = true; bx.innerHTML = '<div role="dialog" aria-label="一時停止中"><b>一時停止中</b><button type="button">再開</button></div>'; document.body.appendChild(bx);
  function live() { return !!world.go && !!race && !race.over && !VICT.on() && !RPV.on(); }   // 走り出してから、全艇が終わるまで
  function set(k) { if (k === on) return; on = k; bx.hidden = !k; bt.textContent = k ? '再開' : '一時停止'; MSND.hold(k); }
  bt.addEventListener('click', function () { if (live()) set(true); });
  // 止めている間は、画面全体を覆ってほかの操作を受けない。元のボタンの場所を押しても再開する
  bx.addEventListener('click', function (e) { var r = bt.getBoundingClientRect(); if (e.target.id === 'gear') return; if (e.target.tagName === 'BUTTON' || e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) set(false); });
  addEventListener('keydown', function (e) { if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && !e.repeat && live() && !(document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName))) set(!on); });   // PC：2D版と同じ P・Esc
  // 毎コマ（main.js のループの初め）。止まっていれば true
  function frame() { var k = live(); if (bt.hidden === k) bt.hidden = !k; if (on && !k) set(false); return on; }
  return { frame: frame, on: function () { return on; } };
})();
