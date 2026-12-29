// 一人称3D — 俯瞰リプレイの画面（RPV）：replay_rec.js の記録を、真上から見た画（top_view.js）で再生する
// ※ レースの世界（world・race）には触らない。記録から、描くためだけの入れ物を作って渡す。引き波は、記録した動きから本番と同じ式（WK.emit）で立て直す
//  RPV.open(D, { marks: [{ t 大時計の秒, label, text }], onClose })  marks＝場面の並びに足す目印（師匠の助言など）。その場面を通ると text を出す
var RPV = (function () {
  var K = { SHOW: 6, HZ: 10, LEAD: 3, SPD: [0.5, 1, 2, 4] };   // SHOW 助言の文を出しておく時間 [s]、HZ 文字を書き換える回数 [1/s]、LEAD 場面の何秒前へ飛ぶか、SPD 再生の速さ
  var box = document.getElementById('rpBox'), D = null, opt = null, v = null, h = null, w = null, r = null, B = [], t = 0, tw = null, run = false, spd = 1, fol = 0, all = false, sc = [], acc = 9, was = '', cur = null;
  box.innerHTML = '<canvas id="rpCv"></canvas><div id="rpHud"></div>' +
    '<div class="rp-tl"><b id="rpAt"></b><span id="rpClk"></span><div id="rpOrd" aria-label="順位"></div></div><button id="rpX">閉じる</button>' +
    '<div class="rp-bt"><p id="rpTx" hidden></p><div class="rp-sc" id="rpSc"></div><div class="rp-sk"><button id="rpGo" aria-label="再生・一時停止"></button><input id="rpBar" type="range" step="0.1" aria-label="場面の位置"><button id="rpSp" aria-label="再生の速さ"></button></div><div class="rp-fo" id="rpFo"></div></div>';
  function el(i) { return document.getElementById(i); }
  function btn(p, tx, f, c) { var b = document.createElement('button'); b.textContent = tx; if (c) b.className = c; b.onclick = f; p.appendChild(b); return b; }
  function css(fr) { var C = TOPV.BOAT[fr]; return 'background:' + C.bg + ';color:' + C.fg; }

  // ---------- 記録 → 描く用の入れ物 ----------
  function world_() {
    B = D.bs.map(function (q) { return { fr: q.fr, co: q.co, S: {}, W: WK.make(), A: {}, auto: true, rt: null, ab: { stam: q.stam }, sk: q.stam == null ? null : { stam: 0 }, q: q }; });
    w = { t: 0, go: true, sg: { t0: 0 }, opt: { env: D.env, wake: D.wake, flow: D.flow || 0 }, me: B[0], rivals: B.slice(1), ev: {} };
    r = { w: w, laps: D.laps, t0: 0, es: B.map(function (b) { return { b: b, at: [], fin: null, dq: '', q: 0 }; }), order: [] };
  }
  // 入れ物を時刻 x の姿にする
  function pose(x) {
    B.forEach(function (b, i) { RPR.at(D, i, x, b.S); var f = b.S.fl; b.S.cap = f & 1 ? f & 16 ? -1 : 1 : 0; b.rt = f & 2 ? {} : null; if (b.sk) b.sk.stam = b.S.st; });
  }
  function wake(x) {
    if (tw == null || x < tw || x - tw > WK.C.LIFE) { B.forEach(function (b) { b.W.pts.length = 0; b.W.acc = 0; }); tw = Math.max(D.t0, x - WK.C.LIFE); }
    for (; tw + WK.C.DT <= x; tw += WK.C.DT) { pose(tw); B.forEach(function (b) { if (!b.rt && !b.S.cap) WK.emit(b.W, b.S, tw, WK.C.DT + 1e-6, PH.P); }); }
  }
  // 順位の並び：race.js の order と同じ決まり
  function rank(x) {
    r.es.forEach(function (e) { var q = e.b.q, S = e.b.S; e.at = q.at.filter(function (a) { return a <= x; }); e.fin = q.fin != null && q.fin <= x ? q.fin : null; e.dq = q.dq && (q.out == null || q.out <= x) ? q.dq : ''; e.q = S.p + (PH.P.hullC + 1.5) * Math.cos(S.psi); });
    r.order = r.es.slice().sort(function (a, b) { return !a.dq !== !b.dq ? a.dq ? 1 : -1 : a.fin != null && b.fin != null ? a.fin - b.fin : a.fin != null ? -1 : b.fin != null ? 1 : b.q - a.q; });
  }
  // ---------- 場面 ----------
  function scenes() {
    var L = [{ t: -4, label: 'スタート' }].concat(RVW.turns(D).map(function (q) { return { t: q.t, label: q.name }; })), f = D.bs[0].fin != null ? D.bs[0].fin : Math.min.apply(0, D.bs.map(function (b) { return b.fin == null ? 1e9 : b.fin; }));
    if (f < 1e9) L.push({ t: f, label: 'ゴール' });
    sc = L.map(function (s) { return { t: s.t, label: s.label }; }).concat((opt.marks || []).map(function (m) { return { t: m.t, label: m.label, text: m.text, adv: true }; })).sort(function (a, b) { return a.t - b.t; });
    el('rpSc').innerHTML = ''; sc.forEach(function (s) { s.b = btn(el('rpSc'), s.label, function () { go(s.t - (s.label === 'スタート' ? 0 : K.LEAD)); play(true); }, s.adv ? 'adv' : ''); });
  }
  // ---------- 操作 ----------
  function end() { return D.t0 + (D.n - 1) * D.dt; }
  function go(x) { t = Math.max(D.t0, Math.min(end(), x)); acc = 9; was = ''; }
  function play(on) { run = on; if (on && t >= end() - 0.05) go(D.t0); el('rpGo').textContent = run ? '⏸' : '▶'; }
  function speed(s) { spd = s; el('rpSp').textContent = '×' + s; }
  function follow(i) { all = i < 0; if (!all) fol = i; v.mode = all ? 'all' : 'std'; v.cut(); [].forEach.call(el('rpFo').children, function (b, j) { b.classList.toggle('on', j === (all ? 0 : i + 1)); b.setAttribute('aria-pressed', j === (all ? 0 : i + 1)); }); }
  function size() { if (D) { v.size(innerWidth, innerHeight, window.devicePixelRatio || 1); v.cut(); } }
  function text() {
    var now = sc.filter(function (s) { return !s.adv && s.t - K.LEAD <= t; }).pop(), a = sc.filter(function (s) { return s.adv && t >= s.t - K.LEAD && t < s.t - K.LEAD + K.SHOW * Math.max(1, spd); }).pop(), k;
    el('rpAt').textContent = now ? now.label : 'スタート前'; el('rpClk').textContent = t < 0 ? 'スタートまで ' + (-t).toFixed(1) + '秒' : SIM.clk(t); el('rpBar').value = t;
    el('rpTx').hidden = !a; if (a && el('rpTx').textContent !== a.text) el('rpTx').textContent = a.text;
    k = r.order.map(function (e) { return e.b.fr + e.dq; }).join(); if (k !== was) { was = k; el('rpOrd').innerHTML = t < 0 ? '' : r.order.map(function (e) { return '<i style="' + css(e.b.fr) + '">' + e.b.fr + '</i>' + (e.dq ? '<small>' + e.dq + '</small>' : ''); }).join(''); }
    var c = a || now, S = el('rpSc'); sc.forEach(function (s) { s.b.classList.toggle('on', s === c); }); if (c && c !== cur) { cur = c; S.scrollLeft = c.b.offsetLeft - (S.clientWidth - c.b.offsetWidth) / 2; }
  }
  function open(d, o) {
    if (!d || !d.n) return; D = d; opt = o || {}; if (!v) { v = TOPV.make(el('rpCv')); v.fixLab = true; h = TOPH.make(el('rpHud'), { clock: false }); if (document.fonts) document.fonts.ready.then(v.fonts); }
    CRS.setVenue(D.venue); box.hidden = false; document.body.classList.add('rep'); tw = null; world_(); size(); scenes();
    var F = el('rpFo'); F.innerHTML = ''; btn(F, '全体', function () { follow(-1); });
    D.bs.forEach(function (b, i) { var q = btn(F, b.fr, function () { follow(i); }); q.style.cssText = css(b.fr) + ';order:' + b.fr; q.setAttribute('aria-label', b.fr + '号艇を追う'); if (!i) q.classList.add('me'); });
    el('rpBar').min = D.t0; el('rpBar').max = end(); speed(1); follow(0); go(o && o.at != null ? o.at - K.LEAD : -4); play(true);
  }
  function close() { if (!D) return; var f = opt.onClose; D = w = r = opt = null; B = []; sc = []; cur = null; box.hidden = true; document.body.classList.remove('rep'); if (f) f(); }
  el('rpX').onclick = close; el('rpGo').onclick = function () { play(!run); }; el('rpSp').onclick = function () { speed(K.SPD[(K.SPD.indexOf(spd) + 1) % K.SPD.length]); };
  el('rpBar').addEventListener('input', function () { go(+this.value); }); addEventListener('resize', size);
  addEventListener('keydown', function (e) { if (!D) return; if (e.key === 'Escape') close(); else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { play(!run); e.preventDefault(); } });
  // 毎コマ main.js から呼ぶ（開いている間は、レースの計算も一人称の描画も止める）
  function frame(dt) {
    if (run) { t += dt * spd; if (t >= end()) { t = end(); play(false); } }
    wake(t); pose(t); w.t = t; rank(t);
    var bt = box.querySelector('.rp-bt').getBoundingClientRect(), f = B[fol];
    v.draw(w, r, { dt: dt, focus: f, band: { top: h.band() + 6, bot: bt.top - 6 } }); h.draw(w, f, dt, 0);
    acc += dt; if (acc > 1 / K.HZ) { acc = 0; text(); }
  }
  return { K: K, open: open, close: close, on: function () { return !!D; }, frame: frame, go: function (x) { go(x); play(false); }, state: function () { return { t: t, order: r && r.order.map(function (e) { return e.b.fr; }), w: w }; } };
})();
