// 一人称3D — スタートの画面：「レース開始」・大時計・目安のひとこと・STの並び
// ※ 計算は start.js（STG）と race.js。ここは表示とボタンだけ。mode.js から arm（やり直すたび）・draw（毎コマ）を呼ぶ
var STUI = (function () {
  var el = function (id) { return document.getElementById(id); }, cv = el('stClock'), c = cv.getContext('2d'), N = cv.width, hint = null, key = '', tEnd = 0, lk = 0, cap0 = el('stickCap').textContent;
  var K = { AHEAD: 10 };   // 起こしの目安は、起こす時刻のこの秒数前から出す [s]。針は1周12秒なので、12より短ければ、出たときには1周前の同じ目盛りを過ぎている
  var SHOW = 2.5; // STの並び・失格の札を出しておく時間（大時計の0秒から [s]。1Mの入口は約5秒）
  function show(id, on) { if (el(id).hidden === on) el(id).hidden = !on; }
  // k：0 ふだん、1 ラインまで直進、2 ピット離れ〜コースに入るまで（33回目l）
  function lockUI(k) { if (k === lk) return; lk = k; document.body.classList.toggle('stlock', k > 0); el('stickCap').textContent = k === 1 ? 'ラインまで直進／レバーだけ' : k === 2 ? '触れている間は手動／放すと自動' : cap0; }
  function lkOf(me) { return me.auto || !world.sg ? 0 : PIT.on(me) ? 2 : STG.locked(world, me) ? 1 : 0; }
  function arm() {
    hint = null; key = ''; tEnd = 0; startBar(null); var on = !!world.sg;
    show('stGo', on); ENVUI.show(); MOTUI.table(); ['stClock', 'stHint', 'stRow', 'stTag'].forEach(function (k) { show(k, false); }); document.body.classList.toggle('stg', on); lockUI(lkOf(world.me)); PITUI.arm();
  }
  function face(t) { // 文字盤：1周12秒。0が真上、針が真上に来たら0秒
    var R = N / 2, i, a; c.clearRect(0, 0, N, N); c.save(); c.translate(R, R);
    c.fillStyle = 'rgba(250,251,248,.9)'; c.beginPath(); c.arc(0, 0, R - 4, 0, 7); c.fill();
    if (DIAL.band(null, 1)) { c.fillStyle = DIAL.band(null, 1); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R - 4, -Math.PI / 2, -Math.PI / 3); c.fill(); }   // 0〜1秒
    c.lineWidth = 8; c.strokeStyle = '#16262e'; c.beginPath(); c.arc(0, 0, R - 4, 0, 7); c.stroke();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (i = 0; i < 60; i++) { a = i * Math.PI / 30; c.lineWidth = i % 5 ? 2 : 6; c.beginPath(); c.moveTo(Math.sin(a) * (R - 12), -Math.cos(a) * (R - 12)); c.lineTo(Math.sin(a) * (R - (i % 5 ? 22 : 30)), -Math.cos(a) * (R - (i % 5 ? 22 : 30))); c.stroke(); }
    for (i = 0; i < 12; i++) { if (!DIAL.num(i ? 12 - i : 0)) continue; a = i * Math.PI / 6; c.fillStyle = i ? '#16262e' : '#d3131b'; c.font = '800 ' + (i ? 40 : 56) + 'px sans-serif'; c.fillText(i ? 12 - i : 0, Math.sin(a) * (R - 58), -Math.cos(a) * (R - 58)); }
    if (DIAL.digital()) { c.fillStyle = '#16262e'; c.font = '800 64px sans-serif'; c.fillText(Math.max(0, -t).toFixed(1), 0, R * 0.34); }
    { a = t / 12 * 2 * Math.PI; c.rotate(a); c.fillStyle = t < -12 ? 'rgba(211,19,27,.35)' : '#d3131b'; // 12秒前より前は薄く
      c.beginPath(); c.moveTo(-8, 26); c.lineTo(-4, -(R - 34)); c.lineTo(4, -(R - 34)); c.lineTo(8, 26); c.closePath(); c.fill(); }
    c.fillStyle = '#16262e'; c.beginPath(); c.arc(0, 0, 14, 0, 7); c.fill(); c.restore();
  }
  function strip() { // 全艇のST（コースの順）
    var es = race.es.slice().sort(function (a, b) { return a.b.co - b.b.co; }), k = es.map(function (e) { return e.at.length + e.dq; }).join(); if (k === key) return; key = k;
    el('stRow').innerHTML = es.map(function (e) { var F = FRAMES[e.b.fr], me = e.b === world.me; return '<span class="' + (me ? 'me' : '') + (e.dq ? ' ng' : '') + '"><i style="background:' + F.main + ';color:' + (e.b.fr === 1 || e.b.fr === 5 ? '#111' : '#fff') + '">' + e.b.fr + '</i>' + STG.stText(RACE.stOf(race, e), e.dq) + '</span>'; }).join('');
  }
  function draw() {
    if (!race || !world.sg) return; var t = STG.clock(world), me = world.me, g = me.sg, S = me.S; lockUI(lkOf(me)); PITUI.draw(); if (t == null || PIT.on(me)) return;
    if (hint == null && (S.u < 2.2 || t > -STG.K.LEAD)) { hint = STG.tapAt(t, STG.togo(S), (me.ab ? SKL.stMean(me.ab.start) : STG.K.HINT) - STG.K.GRIP, S); el('stHint').innerHTML = 'この位置なら <b>' + (-hint).toFixed(1) + '<small>秒前</small></b> に起こす感じだな…'; }
    var wait = g.oko == null && t < STG.K.LATE && !g.over; show('stClock', wait); show('stHint', wait && hint != null && t >= hint - K.AHEAD); if (wait) face(t);
    var x = STG.barX(world, me), early = x != null && x < STG.bowX(S), e = race.es[0], tag = '';
    startBar(x, early);
    if (me.pt && me.pt.late && t < me.pt.P.late + 2.5) tag = '間に合わないので、待機位置へ移しました';
    else if (wait && !me.auto && !g.free && (me.pt || t > -STG.K.LEAD + 0.3)) tag = '一度スティックから指を放す';
    else if (early) tag = '早い！レバーを緩める';
    else if (e.dq === '失' && world.t - e.wd < 5) tag = 'マークを回らずに近道：失格（自動でピットへ）';
    else if (e.dq === '妨' && world.t - e.wd < 5) tag = '不良航法で相手が転覆：妨害失格（自動でピットへ）';
    else if ((e.dq === 'F' || e.dq === 'L') && t < SHOW) tag = e.dq === 'F' ? 'フライング：失格（1マークのあと自動でピットへ）' : '出遅れ：失格（自動でピットへ）';
    else if (wait && world.lu && world.lu.tac && t < -5) tag = LUP.text(world);   // 並びが決まったら
    if (el('stTag').textContent !== tag) { el('stTag').textContent = tag; el('stTag').classList.toggle('info', tag.indexOf('進入') === 0); show('stTag', !!tag); }
    var row = t > 0 && (e.at.length > 0 || t > 1) && t < SHOW; show('stRow', row); if (row) strip();
    document.body.classList.toggle('stg', wait); if (t > 6 && !tEnd) { tEnd = 1; startBar(null); }
  }
  el('stGo').querySelector('button').addEventListener('click', function () { show('stGo', false); WLD.begin(world); });
  el('stSkip').addEventListener('click', function () { show('stGo', false); WLD.skipPit(world); }); // 待機位置から
  addEventListener('keydown', function (e) { if (e.key === 'Enter' && !el('stGo').hidden && !RLOGV.isOpen()) { show('stGo', false); WLD.begin(world); } });
  return { K: K, arm: arm, draw: draw };
})();
