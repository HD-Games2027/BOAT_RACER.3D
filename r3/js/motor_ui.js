// 一人称3D — 機力の画面：モーターの割り当て（自分＝号機の番号、相手＝レースごとに抽選）・出走前の一覧・「艇」タブ（47回目）
// ※ 性能の作り方と物理への直し方は motor.js（MOT）。ここは割り当てと表示だけ。state.js のあと、settings.js の前に読む
var MOTUI = (function () {
  var el = function (id) { return document.getElementById(id); }, KEY = 'fpvMotor', N0 = 11, N1 = 70; // 号機は11〜70（2D版と同じ60機）
  var st = { on: true, seed: 1 + Math.floor(Math.random() * 1e6) }, no = 57, rv = [];
  try { var j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j) { if (typeof j.on === 'boolean') st.on = j.on; if (j.seed > 0) st.seed = j.seed | 0; } } catch (e) {}
  function save() { UTL.save(KEY, st); }
  save();
  function rnd() { return N0 + Math.floor(Math.random() * (N1 - N0 + 1)); }
  function of(n) { return MOT.byNo(st.seed, n); }
  world.motOf = function (b) { return st.on ? (b.i < 0 ? of(no) : rv[b.i] || null) : null; };
  // 相手のモーターを引き直す（レースをやり直すたび）
  function draw() {
    var used = {}; used[no] = 1; rv = [];
    for (var i = 0; i < RV_MAX; i++) { var n; do n = rnd(); while (used[n]); used[n] = 1; rv.push(of(n)); RV_NO[i] = n; }
  }
  function setNo(n) { no = n; for (var i = 0; i < rv.length; i++) if (rv[i].no === n) { draw(); break; } mine(); }
  function cls(v) { return v >= 68 ? 'hi' : v <= 32 ? 'lo' : ''; } // 平均からばらつき1つ分以上
  function cells(m) { return MOT.KEYS.map(function (k) { return '<td class="' + cls(m[k]) + '">' + m[k] + '</td>'; }).join(''); }
  function head() { return MOT.KEYS.map(function (k) { return '<th>' + MOT.NAME[k] + '</th>'; }).join(''); }
  function chip(b) { return '<i style="background:' + FRAMES[b.fr].main + ';color:' + (b.fr === 1 || b.fr === 5 ? '#111' : '#fff') + '">' + b.fr + '</i>'; }
  el('motTb').addEventListener('click', function (e) { var k = e.target.dataset && e.target.dataset.k; if (k) { SKLUI.tab(k); table(); } });
  // 出走前の一覧（枠番の順）
  function table() {
    if (typeof ENTUI !== 'undefined') ENTUI.show();   // 98回目：進入の選択
    if (typeof TUNUI !== 'undefined') TUNUI.show();   // 62回目：チルトとペラの選択
    var box = el('motTb'), sk = typeof SKLUI !== 'undefined' && SKLUI.on(); if (!st.on && !sk || !world.sg) { box.innerHTML = ''; return; }
    var t = st.on && sk ? SKLUI.tab() : sk ? 'sk' : 'mo', bar = st.on && sk ? '<div class="sw"><button data-k="mo"' + (t === 'mo' ? ' class="on"' : '') + '>機力</button><button data-k="sk"' + (t === 'sk' ? ' class="on"' : '') + '>選手</button></div>' : '';   // 48回目：機力と選手を切り替える
    if (t === 'sk') { box.innerHTML = bar + SKLUI.html(chip); return; }
    box.innerHTML = bar + '<table><tr><th>枠</th><th>号機</th>' + head() + '<th>チルト</th><th>ペラ</th></tr>' + [world.me].concat(world.rivals).sort(function (a, b) { return a.fr - b.fr; }).map(function (b) {
      var m = b.mo; return m ? '<tr' + (b.i < 0 ? ' class="me"' : '') + '><td>' + chip(b) + '</td><td>' + m.no + '</td>' + cells(m) + '<td>' + TUN.deg(b.tn.tilt) + '</td><td>' + { burst: '出足', bal: '—', start: '伸び' }[b.tn.prop] + '</td></tr>' : ''; }).join('') + '</table>';
  }
  function mine() { var m = of(no); el('moMine').innerHTML = st.on ? '<table><tr><th>号機</th>' + head() + '<th>最高速</th></tr><tr><td>' + no + '</td>' + cells(m) + '<td>' + (MOT.vTop(m) * 3.6).toFixed(1) + '<small>km/h</small></td></tr></table>' : ''; el('moOn').checked = st.on; if (typeof SKLUI !== 'undefined') SKLUI.mine(); }
  el('moOn').addEventListener('change', function (e) { st.on = e.target.checked; save(); mine(); WLD.setFrame(world, world.me.fr); table(); }); // 走っている間は次のレースから
  el('moDraw').addEventListener('click', function () { var i = el('bNo'), n; do n = rnd(); while (n === no); i.value = n; i.dispatchEvent(new Event('change')); });
  return { draw: draw, setNo: setNo, table: table, info: function (b) { return (typeof TUNUI !== 'undefined' ? TUNUI.text(b) + '・' : '') + (b.mo ? b.mo.no + '号機 出足' + b.mo.burst + '・伸び' + b.mo.start + '・パワー' + b.mo.power : '機力なし'); } };
})();
