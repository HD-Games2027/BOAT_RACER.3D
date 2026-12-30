// 一人称3D — レース画面の並び（RUI、169回目）：3D版だけで開いたときも、シナリオ版（統合版）と同じ並びにする（の決定 2026-12-29「3Dの画面はシナリオ版に合わせる」）
//  右上：水面だけを切り出した大きいコース図。その下に セミ・自動・真上 を同じ幅で横一列、真上の下に一時停止。左上：順位・周回、その下に風と波
//  設定：レース中は出さない。スタート前の欄と、一時停止中の画面から開く（統合版ではトップの「操作の設定」）
// ※ 統合版（R3L がある）では、同じ並びを link.js が作るので何もしない。寸法は link.js と同じ値にしておく
addEventListener('DOMContentLoaded', function () {
  if (typeof R3L !== 'undefined') return;
  var g = function (i) { return document.getElementById(i); }, css = document.createElement('style'), row = document.createElement('div'), gear = g('gear'), pn = g('panel'), k = Math.min(3, window.devicePixelRatio || 1) * 0.9, W = 300, H = 100;
  css.textContent = ':root{--mw:min(62vw,270px)}body.flow,body.swl{--mw:min(62vw,270px,calc(100vw - 180px))}#mapWrap,body.topv #mapWrap{display:grid;grid-template-columns:auto var(--mw);grid-template-rows:auto auto;justify-items:end;align-items:start;gap:6px}#mapWrap .br{display:none}#mini{grid-column:2;grid-row:1;width:var(--mw);height:calc(var(--mw)/3)}#mapWrap>#fsBtn{grid-column:1;grid-row:2;min-height:44px}@media(orientation:portrait) and (max-width:480px){#mapWrap>#fsBtn{position:fixed;left:10px;top:calc(118px + env(safe-area-inset-top))}}' +
    '#r3Row{grid-column:2;grid-row:2;width:100%;display:grid;grid-template-columns:repeat(3,1fr);gap:6px}#r3Row button{min-width:0;min-height:44px;padding:4px 0;font-size:0}#r3Row button::after{font-size:15px;font-weight:700}#asBtn::after{content:"セミ"}#apBtn::after{content:"自動"}#topBtn::after{content:"真上"}body.topv #topBtn::after{content:"一人称"}' +
    '.tv-hud{padding-right:10px}.tv-r{flex-direction:row!important;width:var(--mw)}.tv-sock,.tv-mini{height:56px!important}.tv-sock{width:46px!important}.tv-mini{width:auto!important;flex:1;min-width:0}body.topv #mapWrap{top:calc(72px + env(safe-area-inset-top))!important}' +
    '@media(max-height:480px){#stGo #gear{min-height:32px;margin:0;font-size:13px}#stRow{top:calc(10px + env(safe-area-inset-top));right:calc(56px + var(--mw))}}' +
    // ここから3D版だけの分：設定と「結果を見る」の置き場所
    '#stGo #gear{width:100%;margin:0 0 8px;padding:0;color:#fff;min-height:44px;font-size:14px;font-weight:700;background:rgba(255,255,255,.14);border-radius:8px}#pzBox #gear{min-height:48px;min-width:180px;background:rgba(255,255,255,.16);color:#fff;font-size:16px}' +
    // 174回目（「設定を開いていると見えにくくて、閉じるときに不都合」）：設定は手前に1枚で開く。後ろは透かさず暗くし、閉じるボタンはいつも上に出す。外側を押しても閉じる
    '#panel{z-index:260;touch-action:pan-y;left:10px;right:10px;width:auto;max-width:440px;margin:0 auto;top:calc(10px + env(safe-area-inset-top));max-height:calc(100dvh - 20px - env(safe-area-inset-top) - env(safe-area-inset-bottom));background:#0b1c26;font-size:13px}#pnTop{position:sticky;top:0;z-index:2;margin:0 -12px;padding:8px 12px 6px;background:#0b1c26;border-bottom:1px solid rgba(255,255,255,.2)}#pnHd{display:flex;justify-content:space-between;align-items:center;font-size:17px;font-weight:800;margin-bottom:8px}#panel #pnClose{width:auto;min-width:128px;min-height:44px;margin:0;background:#ffd84a;color:#111;font-size:16px;font-weight:800}#pnTop #tabs{position:static;margin:0;padding:0;background:none}#panel #tabs button{flex:1 1 auto;min-height:36px;padding:6px 2px;white-space:nowrap}#pnBack{position:fixed;inset:0;z-index:259;background:rgba(2,10,16,.72);touch-action:none}#panel[hidden]+#pnBack{display:none}' +
    '#mapWrap>#resOpen{grid-column:2;grid-row:4;min-height:44px}';
  document.head.appendChild(css);
  row.id = 'r3Row'; row.append(g('asBtn'), g('apBtn'), g('topBtn')); g('mini').after(row); g('mapWrap').append(g('fsBtn'), g('resOpen'));
  // コース図は、水面のある所だけを切り出して大きく描く（hud.js の drawMini は mini.width×height を画の大きさとして使う）
  mini.width = W * k; mini.height = H * k; mc.setTransform(k, 0, 0, k, 0, 0); mini = { width: W, height: H };
  // リプレイでは、岸の大時計と吹き流しを描かない（統合版と同じ）
  ['clock', 'socks'].forEach(function (n) { var f = TOPW[n]; TOPW[n] = function () { if (!RPV.on()) f.apply(TOPW, arguments); }; });
  // 設定のボタン：いつもはスタート前の欄。一時停止の間だけ、止めた画面の「再開」の下へ
  var bx = g('pzBox'), tp = document.createElement('div'), hd = document.createElement('div'), cl = document.createElement('button'), bk = document.createElement('div');
  function shut() { pn.hidden = true; }
  tp.id = 'pnTop'; hd.id = 'pnHd'; hd.textContent = '設定'; cl.id = 'pnClose'; cl.type = 'button'; cl.textContent = '✕ 閉じる'; cl.addEventListener('click', shut); hd.appendChild(cl); tp.append(hd, g('tabs')); pn.prepend(tp);
  bk.id = 'pnBack'; bk.addEventListener('click', shut); pn.after(bk);
  function put() { if (bx.hidden) { if (gear.parentNode !== g('stGo')) { g('stSkip').after(gear); pn.hidden = true; } } else bx.firstElementChild.appendChild(gear); }
  put(); new MutationObserver(put).observe(bx, { attributes: true, attributeFilter: ['hidden'] });
});
