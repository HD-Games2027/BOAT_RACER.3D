// 一人称3D 操作確認 — 入力：半円スティック・後ろを見るボタン・キーボード
// ※ 画面のファイル（scene〜main）はページ全体で変数を共有し、index.html の順に実行する。phys・autopilot・assist・wake は単独のモジュール（node でも読める）
// ---------- 入力：半円スティック ----------
var stick = document.getElementById('stick'), knob = document.getElementById('knob');
var IN = { th: 0, r: 0, active: false, hold: false, dz: 0.1, full: 0.85, relT: 0.5, rel: 0, kb: { up: 0, l: 0, r: 0 } };
// 中心からの距離（0〜1）→ レバー（0〜1）。dz まで＝0、full から外＝全開（27回目：左右に切るとき指が少し内へ入ってもレバーが落ちない）
// 77回目：knee＝距離 KR（30%）の所のレバー。0＝今までの直線、0.5・0.7＝そこまで早く握り、そこから外はゆるやかに全開へ（折れ線。設定「操作」で選ぶ）
var KR = 0.3; IN.knee = 0.5;   // 167回目：標準を「早め」に（の決定 2026-12-29）
try { var kn1 = localStorage.getItem('fpvKnee'), kn0 = +kn1; if (kn1 != null && kn0 === 0 || kn0 === 0.5 || kn0 === 0.7) IN.knee = kn0; } catch (e) {}
function stickLev(r) {
  if (IN.knee && r < IN.full) return r <= KR ? Math.max(0, IN.knee * (r - IN.dz) / (KR - IN.dz)) : IN.knee + (1 - IN.knee) * (r - KR) / (IN.full - KR);
  return Math.max(0, Math.min(1, (r - IN.dz) / (IN.full - IN.dz)));
}
function levToR(v) { // 逆向き（自動運転のつまみの表示用）
  if (IN.knee) return v <= IN.knee ? IN.dz + (KR - IN.dz) * v / IN.knee : KR + (IN.full - KR) * (v - IN.knee) / (1 - IN.knee);
  return IN.dz + (IN.full - IN.dz) * v;
}
function stickGeom() { var b = stick.getBoundingClientRect(); return { cx: b.left + b.width / 2, cy: b.bottom - 14, R: b.width / 2 - 14 }; }
function stickSet(e) {
  var g = stickGeom(), dx = e.clientX - g.cx, dy = g.cy - e.clientY;
  var dist = Math.hypot(dx, dy), rr = Math.min(1, dist / g.R);
  var th = Math.atan2(dx, Math.max(dy, 0)) / D; if (dy < 0) th = dx >= 0 ? 90 : -90;
  IN.r = rr; IN.th = rr < IN.dz ? 0 : Math.max(-90, Math.min(90, th)); IN.active = true; IN.rH = rr;
}
// 触れている指の管理（触れた・離した・取り消し・2本目）は stick_touch.js
// 指を離した直後：レバーはすぐ落ち、ハンドルは relT 秒だけそのまま残ってから戻る（ターン中に一瞬離してレバーだけ落とせるように。21回目）
function stickRelax(dt) { stkTick(dt); if (IN.active || IN.hold && !PIT.on(world.me) || !IN.th) return; IN.rel += dt; if (IN.rel >= IN.relT) IN.th = 0; }
// 振り返り
var look = 0, lookT = 0;
function holdBtn(id, v) {
  var b = document.getElementById(id);
  b.addEventListener('pointerdown', function (e) { lookT = v; b.classList.add('on'); e.preventDefault(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { b.addEventListener(ev, function () { if (lookT === v) lookT = 0; b.classList.remove('on'); }); });
}
holdBtn('lookL', 1); holdBtn('lookR', -1);
// キーボード（PC）
var keys = {};
addEventListener('keydown', function (e) { if (e.target && e.target.tagName === 'INPUT' && e.target.type === 'number') return; var k0 = e.key.toLowerCase(); if (k0 === 'm') { setAuto(!world.me.auto); return; } if (k0 === 's') { setSemi(!AS.C.ON); return; } if (world.me.auto && /^(arrow(up|left|right)|[wad])$/.test(k0)) setAuto(false); keys[k0] = 1; if (e.key === 'q' || e.key === 'Q') lookT = 1; if (e.key === 'e' || e.key === 'E') lookT = -1; });
addEventListener('keyup', function (e) { keys[e.key.toLowerCase()] = 0; if (/^[qe]$/i.test(e.key)) lookT = 0; });
var kbTh = 0, kbR = 0;
function keyInput(dt) {
  var up = keys['arrowup'] || keys['w'], l = keys['arrowleft'] || keys['a'], r = keys['arrowright'] || keys['d'];
  if (!(up || l || r) && !kbTh && !kbR) return false;
  kbR += ((up ? 1 : 0) - kbR) * Math.min(1, dt * 6);
  if (l || r) kbTh = Math.max(-90, Math.min(90, kbTh + (r ? 1 : -1) * 140 * dt));
  else kbTh += (0 - kbTh) * Math.min(1, dt * 5);
  if (Math.abs(kbTh) < 0.5 && kbR < 0.01 && !up) { kbTh = 0; kbR = 0; return false; }
  return true;
}
