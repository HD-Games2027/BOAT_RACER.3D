// 一人称3D — 風と波の画面：レースごとの抽選・出走前の表示・水面の見た目・「水面」の設定（60回目）。レース中の風と波は wind_icon.js
// ※ 条件の決め方と物理は env.js（ENV）。ここは割り当てと表示だけ。state.js のあとに読む
var ENVUI = (function () {
  var el = function (id) { return document.getElementById(id); }, KEY = 'fpvEnv', st = { m: 'draw', ws: 3, dir: 'tail', rn: -1, sn: 0, mo: 0 }, SN = [['昼', null], ['西日（1マークの正面）', { el: 7.7, rel: 5 }], ['西日（スタンドが隠す）', { el: 11.3, rel: 80 }], ['夕焼け（日の入り）', { el: 0, rel: 20 }], ['日没のあと', { el: -5, rel: 20 }], ['ナイター', { el: -14, rel: 20 }]], U = waterMat.uniforms, CL = ENV.RAIN.length;
  try { var j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j) { if (/^(draw|calm|set)$/.test(j.m)) st.m = j.m; if (j.ws >= 0 && j.ws <= 8) st.ws = j.ws | 0; if (ENV.DIR[j.dir] && j.dir !== 'calm') st.dir = j.dir; if (j.rn >= -1 && j.rn <= ENV.RAIN.length) st.rn = j.rn | 0; if (SN[j.sn]) st.sn = j.sn | 0; if (j.mo >= 0 && j.mo <= 12) st.mo = j.mo | 0; } } catch (e) {}
  function save() { UTL.save(KEY, st); }
  // このレースの条件を決める（やり直すたび。state.js の reset から）
  function draw() {
    var c = null; if (st.m === 'draw') c = ENV.draw(Math.random); else if (st.m === 'set') { c = ENV.cond(st.ws, st.dir, ENV.waveOf(st.ws, 0.5)); c.ph = Math.random() * 100; }
    // 天気は風と別に選べる。st.rn：−1＝抽選、0＝晴れ、1〜4＝雨の強さ（ENV.RAIN）、5＝曇り
    var ws = c ? c.ws : 0, hit = c && st.m === 'draw', rn = st.rn === CL ? 0 : st.rn >= 0 ? st.rn : hit ? c.rain : ENV.drawRain(Math.random, ws), cl = st.rn >= 0 ? +(st.rn === CL) : rn ? 0 : hit ? c.cloud : ENV.drawCloud(Math.random, ws);
    if ((rn || cl) && !c) c = ENV.cond(0, 'calm', 0); if (c) { c.rain = rn; c.cloud = cl; }
    if (world.opt.sea) c = ENV.sea(c, world.opt.sea, Math.random()); world.opt.env = c; month(); sun();   // opt.sun：太陽の向き（sun_draw.js の set）。場の方位・日付・時刻を渡すときは、このあとで入れ直して look() を呼ぶ
  }
  function sun() { world.opt.sun = SN[st.sn][1] || world.opt.day || null; look(); }   // opt.day：選んだ場の「昼」の太陽（venue_pick.js。3D版だけで開いたとき）
  // 季節（月）：3D版だけで開いたときに選ぶ。0＝季節なし。統合版（R3L がある）では、開催の月が world.opt.month に入ってくるので触らない
  function month() { if (typeof R3L === 'undefined') { world.opt.month = st.mo || null; if (typeof VPICK !== 'undefined') VPICK.day(); } }
  function setSun(i) { st.sn = i; save(); apply(); pick(); sun(); }
  // 水面の見た目：さざ波の向きと高さ・白波
  function look() {
    var c = world.opt.env, a = !c || !c.ws ? 0.6 : c.dir === 'tail' ? 0 : c.dir === 'head' ? Math.PI : c.dir === 'left' ? Math.PI / 2 : -Math.PI / 2;
    U.uWv.value.set(Math.cos(a), Math.sin(a), c ? c.wave / 100 : 0, c ? Math.max(0, Math.min(1, (c.ws - 4) / 4)) : 0); RAINV.set(c); SUNV.set(c, world.opt.sun);
    var s = c && c.sw; document.body.classList.toggle('swl', !!s); var b = s ? s.a * Math.PI / 180 : 0; U.uSw.value.set(Math.cos(b), Math.sin(b), s ? 6.2832 / s.T : 1, s ? s.h / 400 : 0);
  }
  function text() { return ENV.text(world.opt.env, world.opt.month) + FLOWV.text(world.opt.flow); }
  function show() { el('envTx').textContent = text(); pick(); }
  // 出走前の画面：風と波の欄をタップすると開き、その場で選べる。開いている間は、下の機力・選手の表をしまう
  var open = false;
  function pick() {
    names();
    var on = st.m === 'set' ? st.dir : st.m; el('envPick').hidden = !open; el('motTb').hidden = open; el('envLine').setAttribute('aria-expanded', open); el('envOp').textContent = open ? '閉じる ▲' : '変える ▼';
    el('envDirs').querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.dataset.d === on); });
    el('envWs').classList.toggle('off', st.m !== 'set'); el('envWsV').textContent = '風速 ' + st.ws + 'm'; el('envRain').value = st.rn; el('envSun').value = st.sn; el('envMon').value = st.mo;
  }
  el('envLine').addEventListener('click', function () { open = !open; pick(); });
  el('envDirs').addEventListener('click', function (e) { var d = e.target.dataset.d; if (!d) return; if (d === 'draw' || d === 'calm') st.m = d; else { st.m = 'set'; st.dir = d; if (!st.ws) st.ws = 1; } change(); });
  el('envWs').addEventListener('click', function (e) { var q = +e.target.dataset.s; if (!q) return; st.ws = Math.max(1, Math.min(8, st.ws + q)); st.m = 'set'; change(); });
  // 天気の選択肢。冬の開催（world.opt.month）では、雨の名前を雪に替える
  var wn = null;
  function names() {
    var w = ENV.winter(world.opt.month); if (w === wn) return; wn = w; var F = ENV.falls(world.opt.month);
    ['envRain', 'evRain'].forEach(function (id) { el(id).innerHTML = '<option value="-1">レースごとに抽選</option>' + [0, CL, 1, 2, 3, 4].map(function (i) { return '<option value="' + i + '">' + (i === CL ? '曇り' : i ? F[i].n : '晴れ') + '</option>'; }).join(''); el(id).value = st.rn; });
  }
  names(); ['envRain', 'evRain'].forEach(function (id) { el(id).addEventListener('change', function (e) { st.rn = +e.target.value; change(); }); });
  ['envSun', 'evSun'].forEach(function (id) { el(id).innerHTML = SN.map(function (q, i) { return '<option value="' + i + '">' + q[0] + '</option>'; }).join(''); el(id).addEventListener('change', function (e) { st.sn = +e.target.value; change(); }); });
  ['envMon', 'evMon'].forEach(function (id) { el(id).innerHTML = '<option value="0">季節なし</option>' + ['雪', '雪', '桜の咲き始め', '桜の満開', '若葉', '初夏', '夏', '夏', '初秋', '色づき始め', '紅葉', '雪'].map(function (q, i) { return '<option value="' + (i + 1) + '">' + (i + 1) + '月（' + q + '）</option>'; }).join(''); el(id).addEventListener('change', function (e) { st.mo = +e.target.value; save(); apply(); month(); sun(); show(); }); });   // 見た目だけなので、走っている間もすぐ変わる
  function apply() { el('evBody').hidden = st.m !== 'set'; el('evM').value = st.m; el('evWs').value = st.ws; el('evWsV').textContent = st.ws + 'm'; el('evDir').value = st.dir; el('evRain').value = st.rn; el('evSun').value = st.sn; el('evMon').value = st.mo; }
  function change() { save(); apply(); if (!world.go) { draw(); WLD.setFrame(world, world.me.fr); show(); MOTUI.table(); } }   // 走っている間は次のレースから
  el('evM').addEventListener('change', function (e) { st.m = e.target.value; change(); });
  el('evWs').addEventListener('input', function (e) { st.ws = +e.target.value; change(); });
  el('evDir').addEventListener('change', function (e) { st.dir = e.target.value; change(); });
  apply();
  return { draw: draw, look: look, show: show, text: text, sun: sun, setSun: setSun };
})();
