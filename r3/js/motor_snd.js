// 一人称3D — モーター音を鳴らす（MSND）。音の元は motor_tone.js（MTN）。世界を読むだけで、走りには影響しない
// ※ 1艇の音は、回転の違う波形を何本か同時に回し、回転に合わせて速さと混ぜ方を変えて作る。波形は最初の1回だけ計算し、あとは端末が再生するだけ（毎コマの計算は回転と大きさの数字だけ）
//  ・ほかの艇：距離に反比例して小さく、遠いほど高い音が弱く、向きで左右に分かれ、近づく・離れる速さで高さが変わる（ドップラー）
//  ・画面を隠した・レースログを開いた・コマが止まったときは、0.4秒で無音にする
var MSND = (function () {
  var K = { C: 343, OWN: 1.1, REF: 3, FAR: 0.9, TAU: 0.04, AIR: 90 };   // 音速 [m/s]・自分の艇の大きさ・ほかの艇が自分の艇と同じ大きさに聞こえる距離 [m]・ほかの艇の大きさ・なめらかにする時間 [s]・高い音が半分に落ちる距離の目安 [m]
  var opt = { vol: 70, mute: false }, ctx = null, G = null, bank = null, e = {}, w = [];
  try { var j = JSON.parse(localStorage.getItem('fpvSnd') || 'null'); if (j) { if (j.vol >= 0 && j.vol <= 100) opt.vol = +j.vol; opt.mute = !!j.mute; } } catch (x) {}
  function level() { return opt.mute ? 0 : opt.vol * opt.vol / 10000 * 1.3; }   // 耳の感じ方に合わせて2乗（2D版の音量と同じ考え方）

  // 波形は、ページを開いたあとに1本ずつ計算する（全部で13本。まとめて計算すると画面が止まるため）。raw＝数字のまま、bank＝再生用
  var raw = { hi: [], lo: [], far: [] }, todo = [];
  MTN.K.RPM.forEach(function (n, i) { todo.push(['hi', i, n, 1, false], ['lo', i, n, 0.2, false]); }); MTN.K.RPMF.forEach(function (n, i) { todo.push(['far', i, n, 0.9, true]); });
  function one() { var q = todo.shift(); raw[q[0]][q[1]] = MTN.wave(q[2], q[3], q[4]); }
  function buf(c, v) { var b = c.createBuffer(1, v.d.length, MTN.K.FS); b.getChannelData(0).set(v.d); return { b: b, n: v.n }; }
  // 1艇分の部品。L＝波形の組の並び（自分は 全開・絞り の2組、ほかの艇は1組）。どの波形も同じ角度から始め、同じ割合で速さを変えるので、混ぜても音が打ち消し合わない
  function voice(c, out, L, R, k) {
    var g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner ? c.createStereoPanner() : null, s = [], t = c.currentTime + 0.05;
    g.gain.value = 0; f.type = 'lowpass'; f.Q.value = 0.5; f.frequency.value = 12000; f.connect(g); if (p) { g.connect(p); p.connect(out); } else g.connect(out);
    L.forEach(function (B, q) { B.forEach(function (b, i) {
      var a = c.createBufferSource(), v = c.createGain(); a.buffer = b.b; a.loop = true; a.playbackRate.value = MTN.K.IDLE / b.n; v.gain.value = 0; a.connect(v); v.connect(f); a.start(t, k * 2 / b.n); s.push({ a: a.playbackRate, v: v.gain, n: b.n, q: q, i: i });
    }); });
    return { g: g.gain, f: f.frequency, p: p && p.pan, s: s, R: R, two: L.length > 1 };
  }
  function build(c) {
    bank = {}; for (var k in raw) bank[k] = raw[k].map(function (v) { return buf(c, v); });
    G = { m: c.createGain(), own: null, rv: [] }; G.m.gain.value = 0; G.m.connect(c.destination);
    G.own = voice(c, G.m, [bank.hi, bank.lo], MTN.K.RPM, 0); G.rv = [];
  }
  function to(a, v, t) { a.setTargetAtTime(v, t, K.TAU); }
  // n 回転/秒・load 燃やす量・dop ドップラーの倍率・g 大きさ・fc 高い音の限り・pan 左右
  function set(V, n, load, dop, g, fc, pan, t) {
    MTN.mix(V.R, n, w); var x = Math.sqrt(load);
    V.s.forEach(function (o) { if (n > 0) to(o.a, n * dop / o.n, t); to(o.v, w[o.i] * (V.two ? o.q ? 1 - x : x : 1), t); });
    to(V.g, g * MTN.loud(n, load), t); to(V.f, fc, t); if (V.p) to(V.p, pan, t);
  }
  // 世界 W と、頭の向き yaw（世界の向き）から、全艇の音を時刻 t に合わせる
  function apply(W, yaw, t) {
    var S = W.me.S, vx = UTL.velX(S), vz = UTL.velZ(S); MTN.engine(S, e); set(G.own, e.n, e.load, 1, K.OWN, 12000, 0, t);
    W.rivals.forEach(function (b, i) {
      var V = G.rv[i] || (G.rv[i] = voice(ctx, G.m, [bank.far], MTN.K.RPMF, i + 1)), s = b.S, dx = S.x - s.x, dz = S.z - s.z, d = Math.max(1, Math.hypot(dx, dz)); dx /= d; dz /= d;   // d：相手 → 自分
      var dop = (K.C - vx * dx - vz * dz) / (K.C - UTL.velX(s) * dx - UTL.velZ(s) * dz);
      var fr = -dx * Math.cos(yaw) + dz * Math.sin(yaw), lf = dx * Math.sin(yaw) + dz * Math.cos(yaw);   // 頭から見て 前・左
      MTN.engine(s, e); set(V, e.n, e.load, dop, K.FAR * K.REF / Math.max(K.REF, d), (fr < 0 ? 5500 : 8000) / (1 + d / K.AIR), -lf * 0.85, t);
    });
    for (var i = W.rivals.length; i < G.rv.length; i++) to(G.rv[i].g, 0, t);
  }
  // 端末の決まりで、画面に触れるまでは音を出せない。触れたときに用意する
  var seen = 0, live = false, held = false;
  function wake() {
    if (held || opt.mute || !opt.vol || document.hidden) return;
    if (!ctx) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { ctx = new C({ latencyHint: 'interactive' }); } catch (x) { ctx = null; return; } }
    if (ctx.state !== 'running') { var p = ctx.resume(); if (p && p.catch) p.catch(function () {}); }
  }
  ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach(function (k) { addEventListener(k, wake, { capture: true, passive: true }); });
  function quiet() { if (ctx && G && live) { live = false; G.m.gain.cancelScheduledValues(ctx.currentTime); to(G.m.gain, 0, ctx.currentTime); } }
  function hold(k) { held = k; if (!ctx) return; if (k) { quiet(); ctx.suspend(); } else wake(); }   // 一時停止（pause.js）：ファンファーレなども、止めた所から続く
  setInterval(function () { if (live && Date.now() - seen > 400) quiet(); }, 200);
  document.addEventListener('visibilitychange', function () { if (!ctx) return; if (document.hidden) { quiet(); ctx.suspend(); } else wake(); });
  (function next() { if (!todo.length) return; if (level()) one(); setTimeout(next, level() ? 30 : 1000); })();   // 音なしの設定なら計算しない
  // 毎コマ main.js から呼ぶ。end：レースが終わったら消す
  function frame(W, look, end) {
    if (!ctx || ctx.state !== 'running' || todo.length) return; if (!G) build(ctx); var v = end ? 0 : level(); if (!v) { quiet(); return; }
    seen = Date.now(); var t = ctx.currentTime; if (!live) live = true; to(G.m.gain, v, t); apply(W, W.me.S.psi + look, t);
  }
  function setOpt(o) { if (o.vol != null) opt.vol = Math.max(0, Math.min(100, +o.vol)); if (o.mute != null) opt.mute = !!o.mute; UTL.save('fpvSnd', opt); if (!level()) quiet(); else wake(); show(); }
  // 設定「操作」の音量
  var el = document.getElementById('sSnd'), ev = document.getElementById('sSndV');
  function show() { if (el) { el.value = opt.mute ? 0 : opt.vol; ev.textContent = level() ? opt.vol + '%' : 'なし'; } }
  if (el) el.addEventListener('input', function () { setOpt({ vol: +el.value, mute: false }); }); show();
  // 確認用：決めた時刻で並べて書き出すときに使う（検証/snd_render.js）
  function offline(c) { live = false; while (todo.length) one(); ctx = c; build(c); G.m.gain.value = level(); return apply; }
  // ほかの音（victory_snd.js）の出口：音を出せる状態なら、入れ物と音量
  function out() { return ctx && ctx.state === 'running' && level() ? { ctx: ctx, v: level() } : null; }
  return { K: K, frame: frame, hold: hold, out: out, set: setOpt, get: function () { return { vol: opt.vol, mute: opt.mute }; }, offline: offline };
})();
