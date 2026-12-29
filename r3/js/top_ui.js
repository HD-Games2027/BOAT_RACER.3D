// 一人称3D — 真上から見た画への切り替え（TOPUI）。3D版の画面と、真上から見た画（top_*.js）をつなぐ
// ※ 走り・入力・技・スタートの画面は3D版のものをそのまま使い、絵だけを入れ替える。真上の間は3Dを描かない（重さは2Dの分だけ）
var TOPUI = (function () {
  var cv = document.createElement('canvas'), root = document.createElement('div'), bt = document.createElement('button'), v, h, on = false, r0 = null;
  cv.id = 'topCv'; root.id = 'topHud'; cvs.insertAdjacentElement('afterend', cv); cv.insertAdjacentElement('afterend', root); bt.id = 'topBtn'; document.getElementById('resOpen').parentNode.prepend(bt); v = TOPV.make(cv); h = TOPH.make(root, { clock: false });
  function size() { if (on) v.size(innerWidth, innerHeight, window.devicePixelRatio || 1); }
  // 自分が転覆したとき：コース全体を真上から見る画へ切り替え、レースをやり直すまで戻さない（ふだんの切り替えの記憶は変えない）
  var was = null;
  function wreck(k) { if (k === (was != null)) return; if (k) { was = on; v.mode = 'all'; on = true; size(); v.cut(); } else { on = was; was = null; v.mode = 'std'; if (on) { size(); v.cut(); } } document.body.classList.toggle('topv', on); bt.hidden = k; bt.textContent = on ? '一人称' : '真上'; }
  function set(k) { on = k; document.body.classList.toggle('topv', on); bt.textContent = on ? '一人称' : '真上'; if (on) { size(); v.cut(); } try { localStorage.setItem('fpvTop', on ? '1' : ''); } catch (e) {} }
  bt.addEventListener('click', function () { set(!on); }); addEventListener('resize', size); if (document.fonts) document.fonts.ready.then(v.fonts);
  var k = ''; try { k = localStorage.getItem('fpvTop'); } catch (e) {} set(!!k);   // 何も覚えていなければ、今までどおり一人称で始める
  // 輪で知らせること。条件は進行方向の円（vel_dir.js）と同じ
  var sg = {};
  function sig(b) { var g = turnGuide.st; sg.auto = WLD.driven(b); sg.rsv = !sg.auto && TECUI.reserved(); sg.fast = !b.auto && b.cr == null && b.wd == null && !!TEC.soon(b, world.t); sg.go = !sg.auto && !!g && g.go; sg.ok = !sg.auto && !!g && !g.go && g.done; return sg; }
  return { on: function () { return on; }, wreck: wreck, draw: function (dt) { if (race !== r0) { r0 = race; v.cut(); } var g = stickGeom(), land = innerWidth > innerHeight; v.draw(world, race, { dt: dt, up: true, under: COACHV.top, band: { top: h.band() + 6, bot: land ? innerHeight : g.cy - g.R - 30 }, sig: world.me.S.cap ? null : sig(world.me) }); h.draw(world, world.me, dt, v.V.rot); } };
})();
