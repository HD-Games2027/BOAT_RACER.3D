// 一人称3D 操作確認 — スティックに触れている指の管理（33回目）
// ※ 画面のファイルはページ全体で変数を共有する（input.js の後に読む）。指の位置→レバー・ハンドルは input.js の stickSet
//  ・2本目（親指の付け根・手のひら）が触れても、先に触れた指を使い続ける。先の指が離れたとき、まだ触れている指があればそれに引き継ぐ
//  ・「離した」（pointerup）と「スマホ側がタッチを取り消した」（pointercancel：画面の端のスワイプ・通知など）を分ける。取り消しなら CANCEL_T 秒は今の操作を保ち、その間に触れ直せば途切れない
//  ・33回目c：指がスティックの外まで出て離れ、外で触れ直すと反応しなかった。離れてから RE_T 秒以内に、離れた所から RE_D px 以内へ触れ直したら、そこがスティックの外（振り返りボタンの上も含む）でも続きとして受ける。ふだんも外側 PAD px までは受ける
//  ・起きたことを STK.ev に残し、航跡の先頭に書く（走りが途切れた原因を後から見るため）
var STK = { CANCEL_T: 0.8, RE_T: 1.2, RE_D: 130, PAD: 45, up: null, pts: {}, id: null, wait: 0, ev: [] };
function stkLog(k, e) { STK.ev.push({ t: world.t, k: k, th: Math.round(IN.th), r: IN.r.toFixed(2), x: e ? Math.round(e.clientX) : '', y: e ? Math.round(e.clientY) : '' }); if (STK.ev.length > 300) STK.ev.shift(); }
// 159回目：「離しても保持」なら、レバーも離した所のまま。中心から HOLD_R より内側で離したら、ハンドルもレバーも放す。レースの外・待機行動の間は、レバーは保持しない（あとで勝手な起こしにならないように）
STK.HOLD_R = 0.25;
function stkHeld() { return !IN.active && IN.hold && !world.me.auto && (IN.r > 0 || !!IN.th); }
function stkFree(e, drop) { if (e) STK.up = { x: e.clientX, y: e.clientY, t: performance.now() }; STK.id = null; STK.wait = 0; IN.active = false; IN.rel = 0;
  var c = IN.hold && IN.r < STK.HOLD_R; if (!IN.hold || c || drop || !world.go || PIT.on(world.me)) IN.r = 0; if (c || !IN.hold && IN.relT <= 0) IN.th = 0; }
function stkNext() { for (var k in STK.pts) return STK.pts[k]; return null; } // まだ触れている別の指
function stkTake(e) { STK.id = e.pointerId; STK.wait = 0; stickSet(e); }
function stkDown(e, out) {
  if (world.me.auto) setAuto(false);
  STK.pts[e.pointerId] = e; STK.last = String(e.pointerId); try { stick.setPointerCapture(e.pointerId); } catch (x) {}
  if (STK.id == null) { stkTake(e); stkLog(out ? '外で触れた' : '触れた', e); } else stkLog('2本目', e);
  e.preventDefault();
}
stick.addEventListener('pointerdown', function (e) { stkDown(e, false); });
// スティックの外で触れたとき（ページ全体で先に受ける）：続き、またはすぐ外側ならスティックの操作にする。それ以外は場所だけ記録する
document.addEventListener('pointerdown', function (e) {
  if (stick.contains(e.target) || PAUSE.on()) return;   // 一時停止中は、レバーの操作にしない
  var b = stick.getBoundingClientRect(), u = STK.up, again = u && performance.now() - u.t < STK.RE_T * 1000 && Math.hypot(e.clientX - u.x, e.clientY - u.y) < STK.RE_D;
  var btn = e.target.closest && e.target.closest('button,input,select,textarea,a,label,.pan,#rlog'), near = e.clientX > b.left - STK.PAD && e.clientY > b.top - STK.PAD;
  if (world.go && STK.id == null && (again && !(btn && !btn.classList.contains('lb')) || near && !btn)) { stkDown(e, true); e.stopPropagation(); }
  else if (world.go) stkLog('別の所（' + (btn ? btn.id || btn.tagName : '何もない所') + '）', e);
}, true);
stick.addEventListener('pointermove', function (e) { if (!STK.pts[e.pointerId]) return; STK.pts[e.pointerId] = e; if (e.pointerId === STK.id) { stickSet(e); TECUI.move(e); } });
function stkEnd(e, cancel) {
  if (!STK.pts[e.pointerId]) return; delete STK.pts[e.pointerId];
  if (e.pointerId !== STK.id) return;
  stkLog(cancel ? '取り消し' : '離した', e);
  var n = stkNext(); if (n) { stkTake(n); stkLog('引き継ぎ', n); return; }
  if (cancel) { STK.id = null; STK.wait = STK.CANCEL_T; } else stkFree(e); // 取り消しのときは IN をそのまま残す
}
stick.addEventListener('pointerup', function (e) { stkEnd(e, false); });
stick.addEventListener('pointercancel', function (e) { stkEnd(e, true); });
// iPhone・iPad：スティックの上で始まった指の動きを、ページやアプリの動き（スクロール・戻る）に使わせない
['touchstart', 'touchmove'].forEach(function (k) { stick.addEventListener(k, function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false }); });
// 115回目：「離した」（pointerup・pointercancel）が届かないことがあると、触れたままの扱いで曲がり続け、次の指も2本目になって効かない。
//  画面に実際に触れている指の数（touches）で確かめ、もういない指は離したことにする
var stkN = 0;
function stkLost(n) { var k = Object.keys(STK.pts); if (k.length <= n) return; if (n === 0) { STK.pts = {}; if (STK.id != null) { stkLog('離した（届かず）'); stkFree(); } return; }
  k = k.filter(function (q) { return q !== STK.last; }); k.slice(0, k.length + 1 - n).forEach(function (q) { delete STK.pts[q]; }); if (STK.id != null && !STK.pts[STK.id]) { stkLog('離した（届かず）'); stkTake(STK.pts[STK.last]); } }
['touchend', 'touchcancel', 'touchstart'].forEach(function (k) { document.addEventListener(k, function (e) { stkN = e.touches.length; setTimeout(function () { stkLost(stkN); }, 50); }, { capture: true, passive: true }); });
// 画面が隠れたら全部離したことにする
function stkReset() { STK.pts = {}; if (STK.id != null || STK.wait > 0 || stkHeld()) { stkLog('画面が隠れた'); stkFree(null, true); } }
document.addEventListener('visibilitychange', function () { if (document.hidden) stkReset(); });
// 毎コマ：取り消しのあと保つ時間を数える
function stkTick(dt) { if (STK.wait > 0 && STK.id == null) { STK.wait -= dt; if (STK.wait <= 0) { stkLog('時間切れ'); stkFree(); } } }
// 航跡の先頭に書く文字。t はその航跡と同じ時計
function stkText() { var a = STK.ev.filter(function (v) { return v.t >= world.t0; }); return '# 指の記録（t秒 できごと スティック° 中心からの距離 画面x,y／画面 ' + innerWidth + '×' + innerHeight + '）：' + (a.length ? a.map(function (v) { return (v.t - world.t0).toFixed(1) + ' ' + v.k + ' ' + v.th + '° ' + v.r + ' ' + v.x + ',' + v.y; }).join(' ／ ') : 'なし'); }
