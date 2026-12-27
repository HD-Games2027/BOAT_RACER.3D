// 一人称3D — 指の誤動作を止める（135回目）：ダブルタップ・2本指での拡大、長押しや連打での文字選択と拡大鏡・メニュー。画面だけで、走りには影響しない。単独で動く（ほかの画面でもそのまま読める）
// ※ 触れた・離したの読み取り（pointer～）は止めないので、レバー・ハンドル・ボタンの連打はそのまま効く。文字を選ぶ欄（EDIT）と、中でスクロールする欄はブラウザに任せる
(function () {
  var EDIT = 'textarea,input,select,[contenteditable=true]', CTRL = EDIT + ',button,label,a,summary';
  var TAP = 350, NEAR = 40;   // ダブルタップと見る間隔 [ms]・離れ [px]
  var t0 = -1e9, x0 = 0, y0 = 0;
  function at(e, q) { var t = e.target; if (t && t.nodeType === 3) t = t.parentNode; return !!(t && t.closest && t.closest(q)); }
  // 中でスクロールする欄か（続けてはじくスクロールを止めないため。拡大は css の touch-action で起きない）
  function scr(t) { for (; t && t.nodeType === 1 && t !== document.body; t = t.parentNode) if (t.scrollHeight > t.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(t).overflowY) || t.scrollWidth > t.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(t).overflowX)) return true; return false; }
  function stop(e) { if (e.cancelable) e.preventDefault(); }
  function on(k, f) { document.addEventListener(k, f, { passive: false }); }
  // 2回目のタップだけ止める（1回目を止めると、ボタンでない欄の「押した」が消える）。ボタンの連打は css の touch-action で拡大しない
  on('touchstart', function (e) {
    var p = e.changedTouches[0], t = e.timeStamp, two = t - t0 < TAP && Math.abs(p.clientX - x0) < NEAR && Math.abs(p.clientY - y0) < NEAR;
    t0 = t; x0 = p.clientX; y0 = p.clientY;
    if (!at(e, CTRL) && (e.target.tagName === 'CANVAS' || two && !scr(e.target))) stop(e);
  });
  ['gesturestart', 'gesturechange'].forEach(function (k) { on(k, stop); });   // iPhone の2本指の拡大
  on('dblclick', function (e) { if (!at(e, EDIT)) stop(e); });
  ['selectstart', 'contextmenu', 'dragstart'].forEach(function (k) { on(k, function (e) { if (!at(e, EDIT)) stop(e); }); });
})();
