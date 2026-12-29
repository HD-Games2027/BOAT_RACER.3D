// 一人称3D 操作確認 — 近くの艇マーク（33回目b）：画面に映っていない横・後ろの艇を、左右の端に枠番入りの艇の形で出す
// ※ 画面のファイルはページ全体で変数を共有する（hud.js の後に読む）。world を読むだけで、走りには手を出さない
//  ・33回目p：遠くても、今の進み方のまま 2.6 秒以内にくっつきそうな艇は先に出す（near_calc.js の NRC）。濃さは「近さ」と「当たるまでの短さ」の濃いほう
//  ・左右＝どちら側か、高さ＝前後（上＝斜め前、中ほど＝真横、下＝後ろ）、濃さ＝近さ（33回目e。大きさと端からの位置は一定）。距離の数字は出さない
//  ・このまま進むと WARN_T 秒以内に当たりそうなら、いちばん濃くしてフチを光らせる。33回目j：自分の不良航法（後ろから突っ込む・後ろの艇の頭に当てる）になりそうなら赤の点滅（1秒に約2.5回）、そうでなければ緑（判定は foul.js の FOUL.risk）
var NEAR = {
  R: 6,              // 艇と艇のすき間がこれより狭いと出す [m]
  OUT: 1,            // 一度出したら、すき間が R＋これ になるまで消さない [m]（ちらつき防止）
  MINU: 5,           // 自分がこれより遅いとき（待機中・停止中）は出さない [m/s]
  W: 1.36, L: 2.9,   // 艇の幅・長さ [m]
  SZ: 46, INS: 12,   // マークの大きさ・画面の端からの距離 [px]
  A0: 0.2, FULL: 1,  // 濃さ：R で A0、すき間が FULL [m] 以下で 1（いちばん濃い）
  WARN_T: 0.8, WARN_G: 0.25 // 当たりそう：この秒数以内に、すき間がこれ[m]より狭くなる
};
var nearEls = [], nearP = new THREE.Vector3(), nearBand = null;
(function () {
  var box = document.createElement('div'); box.id = 'near'; document.body.appendChild(box);
  for (var i = 0; i < 5; i++) {
    var d = document.createElement('div'); d.className = 'nb'; d.hidden = true;
    d.innerHTML = '<svg viewBox="-20 -20 40 40"><path class="ol" d="M0 -18 C6 -12 8 -5 8 2 L8 16 L-8 16 L-8 2 C-8 -5 -6 -12 0 -18Z"/><path class="bt" d="M0 -18 C6 -12 8 -5 8 2 L8 16 L-8 16 L-8 2 C-8 -5 -6 -12 0 -18Z"/></svg><b></b>';
    box.appendChild(d); nearEls.push({ el: d, svg: d.firstChild, path: d.querySelector('.bt'), no: d.lastChild, on: false, hold: 0, s: 0, fr: 0, warn: '', rt: 0, bad: false });
  }
})();
// マークを並べる高さの範囲（左は振り返りボタンの上まで、右はスティックの上まで）。画面の大きさが変わったら測り直す
function nearMeasure() {
  var H = innerHeight, low = H <= 480, sb = document.getElementById('stickWrap').getBoundingClientRect(), lb = document.getElementById('looks').getBoundingClientRect();
  var hudB = document.getElementById('hud').getBoundingClientRect().bottom, mpB = document.getElementById('mapWrap').getBoundingClientRect().bottom;
  nearBand = { l0: Math.max(hudB + 30, H * 0.36), l1: lb.top - 32, r0: Math.max(mpB + 30, H * 0.36), r1: sb.top - 32, rx: 0 };
  if (low && nearBand.r1 - nearBand.r0 < 60) { nearBand.rx = innerWidth - sb.left; nearBand.r0 = H * 0.36; nearBand.r1 = H - 40; } // 横画面：スティックの左わきに並べる
  if (nearBand.l1 - nearBand.l0 < 60) nearBand.l0 = nearBand.l1 - 60;
}
addEventListener('resize', function () { nearBand = null; });
function nearGap(f, l) { return Math.hypot(Math.max(0, Math.abs(f) - NEAR.L), Math.max(0, Math.abs(l) - NEAR.W)); } // 向きがほぼ同じときの、艇と艇のすき間 [m]
// 今の速度のまま WARN_T 秒進めて、当たりそうか（円の中の印 near_ring.js と共通）。f・l＝相手の前後・左右 [m]、g＝今のすき間
function nearWarn(S, O, f, l, g) {
  var c = Math.cos(S.psi), sn = Math.sin(S.psi), co = Math.cos(O.psi), so = Math.sin(O.psi);
  var vx = (O.u * co - O.v * so) - (S.u * c - S.v * sn), vz = (-O.u * so - O.v * co) - (-S.u * sn - S.v * c), vf = vx * c - vz * sn, vl = -vx * sn - vz * c, warn = g < NEAR.WARN_G;
  for (var t = 0.2; t <= NEAR.WARN_T + 1e-6 && !warn; t += 0.2) warn = nearGap(f + vf * t, l + vl * t) < NEAR.WARN_G;
  return warn;
}
function nearDraw(dt) {
  var S = world.me.S, R = world.rivals, c = Math.cos(S.psi), sn = Math.sin(S.psi), on = VIEW.near && world.go && !world.me.rt && !PIT.any(world) && Math.hypot(S.u, S.v) > NEAR.MINU;
  if (NRR.draw(dt, on)) on = false;   // 160回目：円の中に出しているときは、端の印は出さない
  if (on && !nearBand) nearMeasure();
  var put = [];
  for (var i = 0; i < 5; i++) {
    var N = nearEls[i], o = on && R[i] && !R[i].rt ? R[i] : null, show = false;
    if (o) {
      var O = o.S, dx = O.x - S.x, dz = O.z - S.z, f = dx * c - dz * sn, l = -dx * sn - dz * c, g = nearGap(f, l), soon = NRC.look(S, O, N.on ? NRC.K.G_OFF : NRC.K.G_ON).t;
      N.hold -= dt; if (g < NEAR.R + (N.on ? NEAR.OUT : 0) || soon < Infinity || N.on && N.hold > 0) {
        nearP.set(O.x + Math.cos(O.psi) * P.hullC, 0.4, O.z - Math.sin(O.psi) * P.hullC).project(camera);
        show = !(nearP.z < 1 && Math.abs(nearP.x) < (N.on ? 0.88 : 0.96) && Math.abs(nearP.y) < 1); // 画面に見えている艇には出さない
      }
    }
    if (!show) { if (N.on) { N.on = false; N.s = 0; N.el.hidden = true; } continue; }
    // 近さ 0〜1、当たりそうか（今の速度のまま進めた先のすき間）
    var x = Math.max(0, Math.min(1, (NEAR.R - g) / (NEAR.R - NEAR.FULL)), soon < Infinity ? 1 - 0.6 * soon / NRC.K.T : 0), warn = nearWarn(S, O, f, l, g);
    if (!N.on) { N.on = true; N.hold = NRC.K.HOLD; N.el.hidden = false; N.s = x; }
    N.s += (x - N.s) * Math.min(1, dt * 12);
    if (N.fr !== o.fr) { N.fr = o.fr; var F = FRAMES[o.fr]; N.path.setAttribute('fill', F.main); N.no.textContent = o.fr; N.no.style.color = o.fr === 1 || o.fr === 5 ? '#111' : '#fff'; }
    if (warn) { N.rt -= dt; if (N.rt <= 0) { N.rt = 0.12; N.bad = FOUL.risk(world, 0, i + 1); } } else { N.rt = 0; N.bad = false; } // 0.12秒ごとに見直す
    var wk = warn ? (N.bad ? 'bad' : 'ok') : ''; if (N.warn !== wk) { N.warn = wk; N.el.classList.toggle('bad', wk === 'bad'); N.el.classList.toggle('ok', wk === 'ok'); }
    var left = l >= 0, be = Math.atan2(Math.abs(l), f) / Math.PI, q = Math.max(0, Math.min(1, (be - 0.2) / 0.75)); // q：0＝斜め前、0.4＝真横、1＝真後ろ
    var y0 = left ? nearBand.l0 : nearBand.r0, y1 = left ? nearBand.l1 : nearBand.r1, sz = NEAR.SZ, ins = NEAR.INS + (left ? 0 : nearBand.rx);
    N.el.style.width = N.el.style.height = sz + 'px';
    N.el.style.opacity = warn ? 1 : (NEAR.A0 + (1 - NEAR.A0) * N.s).toFixed(2);
    put.push({ el: N.el, left: left, x: left ? ins : innerWidth - ins - sz, y: y0 + (y1 - y0) * q, sz: sz });
    N.svg.style.transform = 'rotate(' + (-(O.psi - S.psi) / D).toFixed(0) + 'deg)'; N.no.style.fontSize = (sz * 0.4).toFixed(0) + 'px';
  }
  // 同じ側で重なるときは、後ろの艇を下へずらす
  put.sort(function (a, b) { return a.y - b.y; });
  for (var j = 0; j < put.length; j++) {
    var p = put[j]; for (var k = 0; k < j; k++) if (put[k].left === p.left) p.y = Math.max(p.y, put[k].y + (put[k].sz + p.sz) * 0.45);
    p.el.style.transform = 'translate(' + p.x.toFixed(0) + 'px,' + (p.y - p.sz / 2).toFixed(0) + 'px)';
  }
}
