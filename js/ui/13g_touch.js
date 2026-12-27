/* 指の誤動作を止める：ダブルタップの拡大、長押しでの文字選択とメニュー（の依頼）。css の touch-action・user-select（theme.css の末尾）と組で働く
   3D画面の r3/js/touch_guard.js と同じ役目。こちらは縦に長くスクロールする画面なので、触れた瞬間（touchstart）は止めない（続けてはじくスクロールが止まるため）。2本指の拡大も残す */
(() => {
  const EDIT = 'textarea,input,select,[contenteditable=true]', CTRL = EDIT + ',button,label,a,summary', TAP = 350, NEAR = 40;   // ダブルタップと見る間隔 [ms]・離れ [px]
  const at = (e, q) => { const t = e.target.nodeType === 3 ? e.target.parentNode : e.target; return !!(t && t.closest && t.closest(q)); };
  let down = null, last = null;
  document.addEventListener('touchstart', e => { const p = e.touches[0]; down = e.touches.length === 1 ? { x: p.clientX, y: p.clientY } : null; }, { passive: true });
  document.addEventListener('touchend', e => {   // 動かさずに2回続けて触れたときだけ、2回目を止める
    const p = e.changedTouches[0], near = q => q && Math.abs(p.clientX - q.x) < NEAR && Math.abs(p.clientY - q.y) < NEAR;
    if (e.touches.length || !near(down)) { last = null; return; }
    if (near(last) && e.timeStamp - last.t < TAP && e.cancelable && !at(e, CTRL)) e.preventDefault();
    last = { x: p.clientX, y: p.clientY, t: e.timeStamp };
  }, { passive: false });
  ['dblclick', 'selectstart', 'contextmenu', 'dragstart'].forEach(k => document.addEventListener(k, e => { if (!at(e, EDIT)) e.preventDefault(); }));
})();
