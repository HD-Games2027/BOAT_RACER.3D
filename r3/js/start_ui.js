// 一人称3D — スタートの画面：「レース開始」・大時計・目安のひとこと・STの並び
// ※ 計算は start.js（STG）と race.js。ここは表示とボタンだけ。mode.js から arm（やり直すたび）・draw（毎コマ）を呼ぶ
var STUI = (function () {
  var el = function (id) { return document.getElementById(id); }, cv = el('stClock'), c = cv.getContext('2d'), N = cv.width, hint = null, fix = false, said = null, key = '', tEnd = 0, lk = 0, cap0 = el('stickCap').textContent;
  var K = { AHEAD: 10 };   // 起こしの目安は、起こす時刻のこの秒数前から出す [s]。針は1周12秒なので、12より短ければ、出たときには1周前の同じ目盛りを過ぎている
  var SHOW = 2.5; // STの並び・失格の札を出しておく時間（大時計の0秒から [s]。1Mの入口は約5秒）
  function show(id, on) { if (el(id).hidden === on) el(id).hidden = !on; }
  // k：0 ふだん、1 ラインまで直進、2 ピット離れ〜コースに入るまで（33回目l）
  function lockUI(k) { if (k === lk) return; lk = k; document.body.classList.toggle('stlock', k > 0); el('stickCap').textContent = k === 1 ? 'ラインまで直進／レバーだけ' : k === 2 ? '触れている間は手動／放すと自動' : cap0; }
  function lkOf(me) { return me.auto || !world.sg ? 0 : PIT.on(me) ? 2 : STG.locked(world, me) ? 1 : 0; }
  function arm() {
    hint = said = null; fix = false; key = ''; tEnd = 0; startBar(null); var on = !!world.sg;
    show('stGo', on); ENVUI.show(); MOTUI.table(); ['stClock', 'stHint', 'stRow', 'stTag'].forEach(function (k) { show(k, false); }); document.body.classList.toggle('stg', on); lockUI(lkOf(world.me)); PITUI.arm();
  }
  function face(t) { // 文字盤：1周12秒。0が真上、針が真上に来たら0秒。見た目は dial.js（コースに立つ大時計と同じ）。12秒前より前は針を薄く
    c.clearRect(0, 0, N, N); c.save(); c.translate(N / 2, N / 2); DIAL.draw(c, N / 2 - 2, t, { px: N, a: 0.94, dim: t < -12 }); c.restore();
  }
  function strip() { // 全艇のST（コースの順）
    var es = race.es.slice().sort(function (a, b) { return a.b.co - b.b.co; }), k = es.map(function (e) { return e.at.length + e.dq; }).join(); if (k === key) return; key = k;
    el('stRow').innerHTML = es.map(function (e) { var F = FRAMES[e.b.fr], me = e.b === world.me; return '<span class="' + (me ? 'me' : '') + (e.dq ? ' ng' : '') + '"><i style="background:' + F.main + ';color:' + (e.b.fr === 1 || e.b.fr === 5 ? '#111' : '#fff') + '">' + e.b.fr + '</i>' + STG.stText(RACE.stOf(race, e), e.dq) + '</span>'; }).join('');
  }
  function draw() {
    if (!race || !world.sg) return; var t = STG.clock(world), me = world.me, g = me.sg, S = me.S; lockUI(lkOf(me)); PITUI.draw(); if (t == null || PIT.on(me)) return;
    var due = hint != null && !fix && t >= hint - K.AHEAD;   // 178回目：早くから計算しておいた目安は、出す時にいまの位置と水面で1回だけ計算し直す（出したあとは変えない）
    if (hint == null && (S.u < 2.2 || t > -STG.K.LEAD) || due) { hint = STG.tapAt(t, STG.togo(S), STG.hintST(me), S); if (due) fix = true; el('stHint').innerHTML = 'この位置なら <b>' + (-hint).toFixed(1) + '<small>秒前</small></b> に起こす感じだな…'; }
    var wait = g.oko == null && t < STG.K.LATE && !g.over; show('stClock', wait); if (!wait && !me.auto && said == null && g.oko != null && !g.over && (me.inT >= 0.95 || t - g.oko >= STSAY.K.WAIT)) { said = { t: t, s: g.lure ? '隣の艇に釣られて起こした！' : STSAY.text(STG.early(world, me), world.opt.mePr) }; if (said.s) el('stHint').textContent = said.s; }
    show('stHint', wait ? fix && t >= hint - K.AHEAD : !!(said && said.s) && t - said.t < STSAY.K.SHOW); if (wait) face(t);
    var x = STG.barX(world, me), e = race.es[0], tag = '';
    startBar(x);
    if (me.pt && me.pt.late && t < me.pt.P.late + 2.5) tag = '間に合わないので、待機位置へ移しました';
    else if (wait && !me.auto && !g.free && (me.pt || t > -STG.K.LEAD + 0.3)) tag = '一度スティックから指を放す';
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
