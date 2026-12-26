// 一人称3D — 覚える技の画面：技を選ぶメニュー・技のひとこと（55回目、選び方は55回目eで統一）
// ※ 計算は tech.js（TEC）と world.js。ここは表示と指だけ。main.js から draw（毎コマ）、stick_touch.js から move（指が動いたとき）を呼ぶ
//  ・選べる時間：1周1Mは起こしてからスタートラインを越えるまで（b.tc1 に入れる）、2マーク以降は直線の中央（b.tcS に入れる）。何もしなければ技なし
//  ・メニューは指の UP px 上（1周1Mはこれから全開へ握るので、スティックの弧の UP1 px 上）。指を上へ滑らせて入れるか、別の指でタップすると選ぶ
//  ・選ぶと BL ms 点滅して消える。取り消しはない（55回目iでなくした）
var TECUI = (function () {
  var el = function (id) { return document.getElementById(id); }, UP = 50, UP1 = 40, SIDE = 24, MSG = 1.6, BL = 600;
  var live = false, fid = null, box = null, W = 0, H = 0, selT = -1e9, x0 = 0, key = '';
  function show(id, on) { if (el(id).hidden === on) el(id).hidden = !on; }
  function name(b) { return TEC.NAME[b.S.tk]; }
  function mark(b) { return b.tcH % 2 ? '2M' : '1M'; }
  function first(b) { return !!(world.sg && world.go && b.sg && !b.sg.over && b.tcH === 0); }     // 1周1Mのぶんを選ぶ時期か（ラインを越えるまで）
  function sel(b) { return !!(first(b) ? b.tc1 : b.tcS); }
  function can(b) { return !b.auto && b.cr == null && b.wd == null && !b.tp && (first(b) ? b.sg.oko != null && !PIT.on(b) && TEC.can(b) : !!b.tcW); }   // いま選べるか
  function left(b) { return first(b) ? (CRS.LINE_X - b.S.x) / Math.max(1, CRS.LINE_X - x0) : (TEC.K.MX - b.S.x * b.tcD) / (2 * TEC.K.MX); }              // 残り時間のめやす 0〜1
  function pick(b) { if (first(b)) b.tc1 = 1; else b.tcS = 1; selT = performance.now(); stkLog('技を選んだ'); }
  // メニューの場所。指（なければスティックの真ん中の上）が基準
  function place(b) {
    var p = STK.id != null && STK.pts[STK.id], g = stickGeom(), m = el('tcMenu'), f = first(b), x = p && !f ? p.clientX : g.cx, y = f ? g.cy - g.R + UP - UP1 : p ? p.clientY : g.cy - g.R * 0.85;
    fid = STK.id; if (!m.hidden) { W = m.offsetWidth; H = m.offsetHeight; }
    var l = Math.max(8, Math.min(innerWidth - W - 8, x - W / 2)), t = Math.max(8, y - UP - H); m.style.left = l + 'px'; m.style.top = t + 'px'; box = { l: l - SIDE, r: l + W + SIDE, b: t + H };
  }
  // 指が動いたとき：枠に入ったら選ぶ
  function move(e) { var b = world.me; if (live && box && !sel(b) && e.clientY < box.b && e.clientX > box.l && e.clientX < box.r) pick(b); }
  // 技を予約しているか（選んでから自動に入るまで）。進行方向の円の色に使う（vel_dir.js）
  function reserved() { var b = world.me; return !b.auto && !b.tp && b.cr == null && b.wd == null && sel(b); }
  function draw() {
    var b = world.me, w = can(b), s = sel(b), vis = w && !(s && performance.now() - selT > BL), k;
    if (w && !live) { x0 = b.S.x; stkLog('技メニュー'); } else if (!w && live && !(b.tcH === 0 ? b.tc1 : b.tcS)) stkLog('選ばず終了');   // 66回目：航跡の「指の記録」に残す
    show('tcMenu', vis); document.body.classList.toggle('tcf', w && first(b)); document.body.classList.toggle('tcp', !!b.tp);
    if (vis) {
      k = [s, b.tcH, b.S.tk].join(); if (k !== key) { key = k; el('tcMenu').classList.toggle('on', s); el('tcMenuN').textContent = (s ? '✓ ' : '') + name(b); el('tcMenuS').textContent = s ? mark(b) + 'で使う' : '↑ 指を上へ・体力' + TEC.K.COST; }
      el('tcLeft').style.width = Math.max(0, Math.min(100, left(b) * 100)).toFixed(0) + '%';
    }
    if (w && (!live || fid !== STK.id && STK.id != null)) place(b);   // 字を入れてから置く（高さが決まる）
    live = w;
  }
  // 自動運転の札に出す文字（なければ ''）
  function text() {
    var b = world.me, d = world.t - b.tcMT; if (b.auto || b.wd != null) return ''; if (b.tcM && d < MSG && d >= 0) return b.tcM;
    if (b.hz != null && b.cr == null) return '全開で直進中／触れると手動';   // 61回目：指を離している間
    return '';
  }
  el('tcMenu').addEventListener('pointerdown', function (e) { if (live && !sel(world.me)) pick(world.me); e.preventDefault(); });
  // PC：T キーで選ぶ（メニューの時間のあいだ）
  addEventListener('keydown', function (e) { if (e.repeat || e.key.toLowerCase() !== 't' || e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; if (live && !sel(world.me)) pick(world.me); });
  return { draw: draw, move: move, text: text, reserved: reserved };
})();
