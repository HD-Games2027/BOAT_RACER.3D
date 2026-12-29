// 一人称3D — 選手の画面：自分の能力・相手の級・出走前の一覧の切り替え（48回目）
// ※ 能力の作り方と効き方は skill.js（SKL）。ここは割り当てと表示だけ。motor_ui.js のあと、settings.js の前に読む
var SKLUI = (function () {
  var el = function (id) { return document.getElementById(id); }, KEY = 'fpvSkill', CLS = { A1: 'A1級', A2: 'A2級', B1: 'B1級', B2: 'B2級', mix: '混合' }, TAC = { sen: '逃げ', sashi: '差し', makuri: 'まくり' };
  var st = { on: true, cls: 'A1', tac: 'sen', per: 50, prR: true, ab: { start: 80, stam: 80, turn: 80, prop: 80, maint: 80 } }, rv = [], tab = 'mo';   // 自分の初めの値＝A1級の平均
  try {
    var j = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (j) { if (typeof j.on === 'boolean') st.on = j.on; if (CLS[j.cls]) st.cls = j.cls; if (TAC[j.tac]) st.tac = j.tac; if (j.per >= 0 && j.per <= 100) st.per = Math.round(j.per); if (typeof j.prR === 'boolean') st.prR = j.prR; SKL.KEYS.forEach(function (k) { var v = j.ab && +j.ab[k]; if (v >= 1 && v <= 100) st.ab[k] = Math.round(v); }); }
  } catch (e) {}
  function save() { UTL.save(KEY, st); }
  function draw() { rv = []; for (var i = 0; i < RV_MAX; i++) rv.push(SKL.byClass(Math.random, st.cls)); if (st.prR) drawPers(); }   // 相手の選手を引き直す（レースをやり直すたび）
  // 50回目：性格（0＝慎重〜100＝強気。2D版と同じく均等）。「相手・天気」タブで1人ずつ決めたら、抽選はやめてその性格のままにする
  function drawPers() { for (var i = 0; i < RV_MAX; i++) RV.pr[i] = Math.round(Math.random() * 100) / 100; }
  function fixPers(i, v) { st.prR = false; WLD.setPers(world, i, v); again(); }
  function persOf(b) { return b.i < 0 ? world.opt.mePr : RV.pr[b.i]; }
  world.abOf = function (b) { if (!st.on) return null; if (b.i < 0) { var a = {}; SKL.KEYS.forEach(function (k) { a[k] = st.ab[k]; }); a.tac = st.tac; return a; } return rv[b.i] || null; };
  // 並んでいる間なら、すぐ次のレースに入れる（走っている間は次のレースから）
  function again() { save(); if (!world.go) WLD.setFrame(world, world.me.fr); mine(); MOTUI.table(); }
  function f3(v) { return '.' + ('0' + Math.round(v * 100)).slice(-2); }
  function mine() {
    var a = st.ab, m = world.motOf(world.me), t = m && SKL.tune(m, a, st.tac);
    el('skSum').textContent = SKL.sum(a); el('skOn').checked = st.on; el('skBody').hidden = !st.on; el('skCls').value = st.cls; el('skTac').value = st.tac;
    el('skPer').value = st.per; el('skPerV').textContent = st.per + '（' + persName(st.per / 100) + '）'; el('skPrR').checked = st.prR;
    SKL.KEYS.forEach(function (k) { el('sk_' + k).value = a[k]; el('sk_' + k + 'V').textContent = a[k]; });
    var q = SKL.arm(a, st.tac) - SKL.K.A0, sg = function (x, n) { return (x < 0 ? '−' : '+') + Math.abs(x).toFixed(n); };   // 52回目：ターン能力（とペラ）の効き。手動でも効く
    var tk = TEC.known(a, st.tac); el('skEff').innerHTML = '覚えている技：' + (tk ? '<b>' + TEC.NAME[tk] + '</b>' : 'なし（ターン' + TEC.K.LV + 'で覚えます）') + '<br>起こす目安：ST ' + f3(SKL.stMean(a.start)) + '<br>ターンの効き：右足で外を踏める量 ' + Math.round(PH.P.yMax * (SKL.K.Y0 + (SKL.K.Y1 - SKL.K.Y0) * (q + SKL.K.A0)) * 100) + 'cm（A1級の平均は50cm）・後ろへ乗れる量 ' + Math.round((SKL.K.X0 + (SKL.K.X1 - SKL.K.X0) * (q + SKL.K.A0)) * 100) + 'cm（A1級の平均は18cm）・ペラが空気を噛み始める角 ' + sg(SKL.K.VA * q, 1) + '°（同じく平均との差）' + (t ? '<br>整備・ペラ込みの機力：' + MOT.KEYS.map(function (k) { var d = t[k] - m[k]; return MOT.NAME[k] + ' ' + Math.round(t[k]) + (d > 0.05 ? '（+' + d.toFixed(1) + '）' : ''); }).join('・') : '');
  }
  function cls(v) { return v >= 90 ? 'hi' : v < 50 ? 'lo' : ''; }
  // 出走前の一覧（選手）
  function html(chip) {
    return '<table class="sk"><tr><th>枠</th><th>級</th><th>スタ</th><th>体力</th><th>ターン</th><th>ペラ</th><th>整備</th><th>性格</th></tr>' + [world.me].concat(world.rivals).sort(function (a, b) { return a.fr - b.fr; }).map(function (b) {
      var a = b.ab; return a ? '<tr' + (b.i < 0 ? ' class="me"' : '') + '><td>' + chip(b) + '</td><td>' + (a.cls || '—') + '</td>' + SKL.KEYS.map(function (k) { return '<td class="' + cls(a[k]) + '">' + a[k] + '</td>'; }).join('') + '<td class="per">' + persName(persOf(b)) + '<small>' + Math.round(persOf(b) * 100) + '</small></td></tr>' : ''; }).join('') + '</table>';
  }
  var box = el('skRows');
  SKL.KEYS.forEach(function (k) {
    var l = document.createElement('label'), r = document.createElement('input'); l.innerHTML = SKL.NAME[k] + ' <span class="v" id="sk_' + k + 'V"></span>'; r.type = 'range'; r.id = 'sk_' + k; r.min = 1; r.max = 100; r.step = 1;
    r.addEventListener('input', function () { st.ab[k] = +r.value; mine(); }); r.addEventListener('change', again); box.appendChild(l); box.appendChild(r);
  });
  el('skOn').addEventListener('change', function (e) { st.on = e.target.checked; again(); });
  el('skCls').addEventListener('change', function (e) { st.cls = e.target.value; if (!world.go) draw(); again(); });
  el('skTac').addEventListener('change', function (e) { st.tac = e.target.value; again(); });
  el('skPer').addEventListener('input', function (e) { st.per = +e.target.value; mine(); });
  el('skPer').addEventListener('change', function () { setMe(); again(); });
  el('skPrR').addEventListener('change', function (e) { st.prR = e.target.checked; if (st.prR && !world.go) drawPers(); again(); rvUI.apply(); });
  function setMe() { world.opt.mePr = st.per / 100; if (world.me.A) PL.setPers(world.me.A, world.opt.mePr); }
  setMe();
  // 体力のバー（レース中）
  var hs = el('hStam'), hv = -1;
  function hud() { var q = world.me.sk, v = q ? Math.round(q.stam) : -2; if (v === hv) return; hv = v; el('hStamRow').hidden = !q; hs.textContent = q ? '・' + v : ''; hs.style.color = q && q.f > 0 ? '#ff8a7a' : ''; }
  return { draw: draw, html: html, mine: mine, hud: hud, on: function () { return st.on; }, tab: function (t) { if (t) tab = t; return tab; },
    info: function (b) { var a = b.ab; return a ? (a.cls ? a.cls + ' ' : '') + SKL.KEYS.map(function (k) { return SKL.NAME[k] + a[k]; }).join('・') + '・性格' + Math.round(persOf(b) * 100) : '能力なし・性格' + Math.round(persOf(b) * 100); }, fixPers: fixPers };
})();
