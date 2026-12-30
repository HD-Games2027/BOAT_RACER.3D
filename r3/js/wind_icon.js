// 一人称3D — 風と波のアイコン（WINDI、137回目）：左上の順位の下に出す。画面の上＝自分の艇の前。艇が向きを変えると、風と波の矢印も回る。世界を読むだけで、走りには影響しない
// ※ 向きと強さは、走りの計算（env.js の force）と同じ条件 world.opt.env から出す。波は風が起こすので、向きは風と同じ（force の波の抵抗も同じ向き）
var WINDI = (function () {
  var K = { R: 19, HZ: 15 };                                             // 円の半径 [px]・1秒に書き換える回数
  var DIR = { tail: [1, 0], head: [-1, 0], left: [0, 1], right: [0, -1] };  // 風が吹いていく向き（世界の x・z）
  var box = document.createElement('div'), cv = document.createElement('canvas'), tx = document.createElement('div'), x = cv.getContext('2d'), acc = 9, key = '';
  box.id = 'envIc'; box.setAttribute('role', 'img'); tx.className = 'rn'; box.append(cv, tx); document.getElementById('hud').appendChild(box);
  // 艇から見て、風が吹いていく向き [rad]（0＝前へ＝追い風、右回り。π＝向かい風、π/2＝左から右へ）
  function angle(c, psi) { var d = c.a != null ? [Math.cos(c.a * D), Math.sin(c.a * D)] : DIR[c.dir], cs = Math.cos(psi), sn = Math.sin(psi); return Math.atan2(d[0] * sn + d[1] * cs, d[0] * cs - d[1] * sn); }
  // 強さの段階：本数 1〜3 と色。いちばん上の段は、安定板を付ける強さ（env.js の SWS・SWH）
  function level(v, a, b, top) { return { n: !v ? 0 : v < a ? 1 : v < b ? 2 : 3, col: v >= top ? '#ff9a3c' : v >= b ? '#ffd84a' : '#8fdcff', hi: v >= top }; }
  function disc() { x.fillStyle = 'rgba(8,24,34,.6)'; x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = 1; x.beginPath(); x.arc(0, 0, K.R - 0.5, 0, 7); x.fill(); x.stroke(); }
  function hull() { x.beginPath(); x.moveTo(0, -7); x.quadraticCurveTo(4, -3, 3.1, 5.5); x.lineTo(-3.1, 5.5); x.quadraticCurveTo(-4, -3, 0, -7); x.strokeStyle = 'rgba(8,24,34,.95)'; x.lineWidth = 2.5; x.stroke(); x.fillStyle = '#fff'; x.fill(); }
  function clip() { x.beginPath(); x.arc(0, 0, K.R - 1, 0, 7); x.clip(); }
  // 風：風上の側から艇へ向かう矢印
  function wind(c, a) {
    disc(); var l = level(c.ws, 3, 5, ENV.K.SWS), w = l.hi ? 5 : 4.2, i, p;
    if (l.n) { x.save(); clip(); x.rotate(a); x.fillStyle = l.col; for (i = 0; i < l.n; i++) { p = (i - (l.n - 1) / 2) * 9; var y = l.n === 2 ? 4 : i === 1 || l.n === 1 ? 8 : 3; x.beginPath(); x.moveTo(p, y); x.lineTo(p + w, y + 6); x.lineTo(p + w * 0.38, y + 6); x.lineTo(p + w * 0.38, K.R); x.lineTo(p - w * 0.38, K.R); x.lineTo(p - w * 0.38, y + 6); x.lineTo(p - w, y + 6); x.fill(); } x.restore(); }
    hull();
  }
  // 波：波の筋（進む向きに直角）と、進む向きの三角
  function wave(c, a) {
    disc(); var l = level(c.wave, 3, 6, ENV.K.SWH), am = 1 + Math.min(1.8, c.wave * 0.2), i, u;
    x.save(); clip(); x.rotate(c.ws ? a : 0); x.strokeStyle = l.col; x.lineWidth = 1.9;
    for (i = 0; i < l.n; i++) { var y = (i - (l.n - 1) / 2) * 9 + (l.n === 1 ? 5 : 3); x.beginPath(); for (u = -20; u <= 20; u++) x[u === -20 ? 'moveTo' : 'lineTo'](u, y + am * Math.sin(u * 0.62)); x.stroke(); }
    if (c.ws && l.n) { x.fillStyle = l.col; x.beginPath(); x.moveTo(0, -18); x.lineTo(5, -11); x.lineTo(-5, -11); x.fill(); } x.restore(); hull();
  }
  // 川の流れ：水の筋と、流れていく向きの矢印（向きは水が動いていく向き＝風と同じ数え方）
  function flow(f, a) {
    disc(); x.save(); clip(); x.rotate(a); x.strokeStyle = 'rgba(143,220,255,.55)'; x.lineWidth = 1.6; [-9, 9].forEach(function (p) { x.beginPath(); for (var u = -18; u <= 18; u++) x[u === -18 ? 'moveTo' : 'lineTo'](p + 1.4 * Math.sin(u * 0.45), u); x.stroke(); });
    x.fillStyle = Math.abs(f) >= 0.6 ? '#ffd84a' : '#8fdcff'; x.beginPath(); x.moveTo(0, -18); x.lineTo(6.5, -9.5); x.lineTo(2.2, -9.5); x.lineTo(2.2, 16); x.lineTo(-2.2, 16); x.lineTo(-2.2, -9.5); x.lineTo(-6.5, -9.5); x.fill(); x.restore(); hull();
  }
  // うねり：長い波の太い筋2本と、進む向きの三角
  function swell(h, a) {
    disc(); var col = h >= 15 ? '#ff9a3c' : h >= 10 ? '#ffd84a' : '#8fdcff'; x.save(); clip(); x.rotate(a); x.strokeStyle = col; x.lineWidth = 1.6 + h * 0.16; x.lineCap = 'round';
    [9, -4].forEach(function (y) { x.beginPath(); x.moveTo(-15, y + 3); x.quadraticCurveTo(0, y - 6, 15, y + 3); x.stroke(); }); x.fillStyle = col; x.beginPath(); x.moveTo(0, -18); x.lineTo(5, -11); x.lineTo(-5, -11); x.fill(); x.restore(); hull();
  }
  function word(c, a) { if (!c.ws) return '無風'; var q = Math.cos(a); return q > 0.707 ? '追い風' : q < -0.707 ? '向かい風' : Math.sin(a) > 0 ? '左横風' : '右横風'; }
  function draw(dt) {
    acc += dt; if (acc < 1 / K.HZ) return; acc = 0;
    var c = world.opt.env || ENV.cond(0, 'calm', 0), a = c.ws ? angle(c, world.me.S.psi) : 0, d = Math.min(3, window.devicePixelRatio || 1), f = world.opt.flow || 0, af = f ? angle({ dir: f > 0 ? 'tail' : 'head' }, world.me.S.psi) : 0, sw = c.sw, as = sw ? angle(sw, world.me.S.psi) : 0, X = K.R * 5 + 8, W = K.R * 4 + 4 + (f ? K.R * 2 + 4 : 0) + (sw ? K.R * 2 + 6 : 0), H = K.R * 2 + 14;
    var k = [c.ws, c.wave, c.rain, world.opt.month, Math.round(a * 60), d, f, Math.round(af * 60), sw ? sw.h : 0, Math.round(as * 60)].join(); if (k === key) return; key = k;
    if (cv.width !== Math.round(W * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
    x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, W, H); x.textAlign = 'center'; x.font = '700 12px sans-serif';
    [[K.R, wind, c.ws ? '風' + c.ws + 'm' : '無風'], [K.R * 3 + 4, wave, '波' + c.wave + 'cm']].forEach(function (q) { x.save(); x.translate(q[0], K.R); q[1](c, a); x.restore(); x.fillStyle = '#fff'; x.fillText(q[2], q[0], K.R * 2 + 12); });
    if (f) { x.save(); x.translate(K.R * 5 + 8, K.R); flow(f, af); x.restore(); x.fillStyle = '#fff'; x.fillText('流' + Math.abs(f) + 'm', K.R * 5 + 8, K.R * 2 + 12); }
    if (sw) { if (f) X += K.R * 2 + 4; x.save(); x.translate(X, K.R); swell(sw.h, as); x.restore(); x.fillStyle = '#fff'; x.font = '700 11px sans-serif'; x.fillText('うねり' + sw.h, X - 2, K.R * 2 + 12, 33); }
    var r = c.rain ? ENV.falls(world.opt.month)[c.rain].n : ''; if (tx.textContent !== r) tx.textContent = r;
    box.setAttribute('aria-label', word(c, a) + (c.ws ? ' ' + c.ws + 'm' : '') + '、波 ' + c.wave + 'cm' + (sw ? '、うねり ' + sw.h + 'cm ' + (Math.cos(as) > 0.5 ? '後ろから' : Math.cos(as) < -0.5 ? '前から' : Math.sin(as) > 0 ? '左から' : '右から') : '') + (f ? '、川の流れ ' + (Math.cos(af) > 0.5 ? '前へ' : Math.cos(af) < -0.5 ? '後ろへ' : Math.sin(af) > 0 ? '右へ' : '左へ') + ' 秒速' + Math.abs(f) + 'm' : '') + (r ? '、' + r : ''));
  }
  return { draw: draw, angle: angle, word: word };
})();
