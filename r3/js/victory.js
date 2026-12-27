// 一人称3D — 優勝したあとのウイニングラン（VICT、131回目）：スタンド前へ戻って止まり、観客に応える。優勝の表示・紙吹雪・花火は2D版の 06_show.js（VIC）と同じ
// ※ レースが終わり、結果を計算したあとに start を呼ぶ。世界は進めず、自分の艇を決まった道の上で動かすだけなので、着順・タイム・記録は変わらない
//  VICT.start({ g 格 '一般'〜'SG', rib 帯の文字, title 大会名, name 選手名, note 決まり手などの1行, end 終わったら呼ぶ関数 })
var VICT = (function () {
  var K = { X0: 24, X1: 58, Z0: 32, Z1: 57, STOP: -4, V: 14, VT: 8.5, DEC: 2.2 };   // 道（スタンドに平行な座標。z は岸が66）：X0 から1マークの方へ流し、X1 で右へ回り、Z1 の線を戻って STOP で止まる [m]。速さ・回るときの速さ [m/s]・止まる減速 [m/s²]
  var G = { G3: 1, G2: 2, G1: 3, SG: 4 }, R = (K.Z1 - K.Z0) / 2, L1 = K.X1 - K.X0, L2 = L1 + Math.PI * R, LEN = L2 + K.X1 - K.STOP;
  var on = false, o = null, s = 0, v = 0, t = 0, at = -1, acc = 0, ban = false, ui = null, fx = null, c = null, conf = [], fw = [], tier = 0;
  function at0(q) { // 道の上の位置と向き（スタンドに平行な座標）
    if (q < L1) return [K.X0 + q, K.Z0, 0]; if (q > L2) return [K.X1 - (q - L2), K.Z1, -Math.PI]; var a = (q - L1) / R; return [K.X1 + R * Math.sin(a), K.Z0 + R - R * Math.cos(a), -a];
  }
  function put(r) { // 道の上に艇を置く（場の形に合わせて、スタンドと一緒に回す）
    var S = world.me.S, p = at0(s), a = SHORE_G.rotation.y, C = Math.cos(a), N = Math.sin(a), sw = at < 0 ? 0 : 0.03 * Math.sin(t * 1.8); S.x = SHORE_G.position.x + p[0] * C + p[1] * N; S.z = SHORE_G.position.z - p[0] * N + p[1] * C; S.psi = p[2] + a + sw;
    S.u = v; S.v = 0; S.r = r; S.ay = v * r; S.du = 0; S.phi = -0.09 * r; S.delta += (r * 0.32 - S.delta) * 0.05; S.thr = at < 0 ? 0.35 : 0;
  }
  function el(h) { var d = document.createElement('div'); d.innerHTML = h; return d.firstChild; }
  function esc(q) { return String(q == null ? '' : q).replace(/[&<>"]/g, function (k) { return '&#' + k.charCodeAt(0) + ';'; }); }
  function start(q) {
    if (on) return; o = q || {}; tier = G[o.g] || 0; on = true; s = t = acc = 0; v = K.V; at = -1; ban = false; conf = []; fw = [];
    if (TOPUI.on()) document.getElementById('topBtn').click(); if (world.me.auto) setAuto(false); stkFree(); venueDraw();
    var S = world.me.S; S.cap = 0; S.sv = S.vnt = S.dig = 0; S.wvHb = S.wvHs = 0; S.delta = 0; world.me.W.pts.length = 0; world.me.W.acc = 0;
    world.rivals.forEach(function (b, i) { b.S.u = b.S.v = 0; b.W.pts.length = 0; rvView(i).m.g.visible = false; }); trail.length = 0;
    ui = el('<div id="vicUI"><canvas></canvas><div class="vtag">ウイニングラン　スタンド前へ</div><button class="vskip">スキップ ▶</button></div>'); document.body.appendChild(ui); document.body.classList.add('vic'); fx = ui.firstChild; c = fx.getContext('2d');
    ui.querySelector('.vskip').addEventListener('click', skip); put(0);
  }
  function skip() { if (on && at < 0) { s = LEN; v = 0; world.me.W.pts.length = 0; arrive(); } }
  function arrive() { at = 0; v = 0; ui.querySelector('.vtag').remove(); ui.querySelector('.vskip').remove(); }
  function banner() {
    ban = true; var F = FRAMES[world.me.fr], W = tier >= 4 ? ['#ffd23f', '#fff2b0', '#e8b923', '#ffffff', '#c99a2e'] : ['#ffd23f', '#ffffff', '#e5484d', '#2f6fdf', '#2fbf71', '#f0a020', '#b56cf0', '#111111'];
    var d = el('<div class="ban vg' + tier + '">' + (o.rib ? '<div class="rib">' + esc(o.rib) + '</div>' : '') + (o.title ? '<div class="mt">' + esc(o.title) + '</div>' : '') + '<div class="g">優勝</div><div class="nm"><i style="background:' + F.main + ';color:' + (world.me.fr === 1 || world.me.fr === 5 ? '#111' : '#fff') + '">' + world.me.fr + '</i>' + esc(o.name) + '</div>' + (o.note ? '<div class="km">' + esc(o.note) + '</div>' : '') + '<button>表彰・結果へ</button></div>');
    ui.appendChild(d); d.querySelector('button').addEventListener('click', stop);
    for (var i = 0; i < 120 + 70 * tier; i++) conf.push({ x: Math.random(), y: -Math.random() * 0.9, vy: 0.10 + Math.random() * 0.12, sw: Math.random() * 6.28, sp: 1.5 + Math.random() * 2.5, w: 4 + Math.random() * 5, h: 2.5 + Math.random() * 3, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 8, c: W[i % W.length] });
    VSND.fanfare(tier);
  }
  function stop() { if (!on) return; on = false; ui.remove(); ui = null; document.body.classList.remove('vic'); lookT = 0; CROWDV.o.up = CROWDV.o.flash = 0; VSND.stop(); world.rivals.forEach(function (b, i) { rvView(i).m.g.visible = true; }); if (o.end) o.end(); }
  // 毎コマ（main.js から。世界を進める代わりに呼ぶ）
  function step(dt) {
    t += dt; acc = Math.min(acc + dt, 0.1); var S = world.me.S, r = 0;
    while (acc >= WLD.H) {
      acc -= WLD.H; world.t += WLD.H; if (at >= 0) continue;
      var tgt = s < L1 ? Math.min(K.V, Math.sqrt(K.VT * K.VT + 2 * K.DEC * (L1 - s))) : K.VT, e = LEN - s; tgt = Math.min(tgt, Math.sqrt(2 * K.DEC * Math.max(0, e)) + 0.3); v += UTL.clamp(tgt - v, -4 * WLD.H, 2 * WLD.H); s = Math.min(LEN, s + v * WLD.H);
      r = s > L1 && s < L2 ? -v / R : 0; put(r); WK.emit(world.me.W, S, world.t, WLD.H, PH.P); if (LEN - s < 0.1) arrive();
    }
    if (at >= 0) { at += dt; put(0); if (at > 0.35 && !ban) banner(); }
    // 頭の向き：回るあいだからスタンドを見て、止まったら左手のスタンドを見渡す
    lookT = at >= 0 ? 0.55 + 0.1 * Math.sin(at * 0.5) : s < L1 ? -0.12 : s < L2 ? -0.25 : 0.4 * UTL.smooth((s - L2) / 25); var near = at >= 0 ? 1 : UTL.smooth(s / LEN);
    CROWDV.o.up = 0.35 + 0.65 * near; CROWDV.o.flash = (0.3 + 0.7 * near) * (1 + tier) / 2; VSND.cheer(dt, tier, near); draw(dt);
  }
  // 紙吹雪・後光（G1以上）・花火（G2以上）。画面の上に重ねる
  function draw(dt) {
    var q = Math.min(1.5, window.devicePixelRatio || 1), W = innerWidth, H = innerHeight; if (fx.width !== Math.round(W * q) || fx.height !== Math.round(H * q)) { fx.width = Math.round(W * q); fx.height = Math.round(H * q); }
    c.setTransform(q, 0, 0, q, 0, 0); c.clearRect(0, 0, W, H); if (!ban) return; var i, g;
    if (tier >= 3) { var n = tier >= 4 ? 18 : 12, L = Math.max(W, H) * 0.9; c.save(); c.globalCompositeOperation = 'lighter'; c.translate(W / 2, H * 0.26); c.rotate(at * 0.25); g = c.createRadialGradient(0, 0, 0, 0, 0, L); g.addColorStop(0, 'rgba(255,215,90,' + (tier >= 4 ? 0.28 : 0.18) + ')'); g.addColorStop(1, 'rgba(255,215,90,0)'); c.fillStyle = g; c.beginPath(); for (i = 0; i < n; i++) { var a = i * 2 * Math.PI / n; c.moveTo(0, 0); c.lineTo(L * Math.cos(a - 0.09), L * Math.sin(a - 0.09)); c.lineTo(L * Math.cos(a + 0.09), L * Math.sin(a + 0.09)); } c.fill(); c.restore(); }
    if (tier >= 2) {
      if (Math.random() < dt * [0, 0, 0.8, 2.2, 4.5][tier]) { var P = tier >= 4 ? ['#ffd23f', '#fff2b0', '#ffb347'] : ['#ff5d73', '#ffd23f', '#5ad1ff', '#8dff8a', '#c79bff'], m = 36 + 14 * tier, sp = 70 + 30 * tier, p = []; for (i = 0; i < m; i++) p.push([i / m * 2 * Math.PI + Math.random() * 0.1, sp * (0.75 + Math.random() * 0.4)]); fw.push({ x: W * (0.12 + Math.random() * 0.76), y: H * (0.08 + Math.random() * 0.3), t: at, c: P[Math.floor(Math.random() * P.length)], p: p }); }
      c.save(); c.globalCompositeOperation = 'lighter'; fw = fw.filter(function (f) { return at - f.t < 1.8; });
      fw.forEach(function (f) { var d = at - f.t, k = 1 - d / 1.8, e = (1 - Math.exp(-d * 2.2)) / 1.1, z = 1.6 + 1.2 * k; c.fillStyle = f.c; c.globalAlpha = Math.max(0, k); c.beginPath(); f.p.forEach(function (u) { var x = f.x + Math.cos(u[0]) * u[1] * e, y = f.y + Math.sin(u[0]) * u[1] * e + 18 * d * d; c.moveTo(x + z, y); c.arc(x, y, z, 0, 7); }); c.fill(); }); c.restore();
    }
    conf.forEach(function (f) { f.y += f.vy * dt; f.sw += f.sp * dt; f.r += f.vr * dt; if (f.y > 1.05) { f.y = -0.05; f.x = Math.random(); } c.save(); c.translate(f.x * W + Math.sin(f.sw) * 14, f.y * H); c.rotate(f.r); c.scale(1, Math.cos(f.sw * 2)); c.fillStyle = f.c; c.fillRect(-f.w / 2, -f.h / 2, f.w, f.h); c.restore(); });
  }
  return { K: K, start: start, skip: skip, stop: stop, step: step, on: function () { return on; }, pitch: function () { return on ? 0.2 * UTL.clamp(Math.abs(look) / 0.5, 0, 1) : 0; } };
})();
// 単独で開いたとき：1着なら、結果の画面から見られる（統合版では優勝戦だけ。結果の画面は統合版では出ない）
(function () {
  var b = document.createElement('button'), res = document.getElementById('res'), d = document.createElement('div'); d.className = 'br'; b.textContent = 'ウイニングランを見る'; b.id = 'vicTry'; d.appendChild(b); d.hidden = true; document.getElementById('resAgain').parentNode.after(d);
  b.addEventListener('click', function () { res.hidden = true; VICT.start({ g: 'SG', rib: 'SG 制覇', title: '見本　優勝戦', name: 'あなた', note: '', end: function () { res.hidden = false; } }); });
  setInterval(function () { var w = race && race.over && race.order[0] === race.es[0] && race.es[0].fin != null && !race.es[0].dq; if (d.hidden === !!w) d.hidden = !w; }, 500);
})();
