// 一人称3D 操作確認 — レース（6艇・3周）の進行、順位の表示、結果の画面
// ※ 計算は race.js（RACE）。ここは表示とボタンだけ
// 41回目：起動したら必ずレース。横一列の練習は使わない（73回目に画面と入口を消した。同時スタートそのものは world.js の opt.start＝false に残してあり、node での測定に使う）
var race = null; // レースの数え方（RACE.make の入れもの）。リセットのたびに作り直す
var MODE = (function () {
  var el = function (id) { return document.getElementById(id); }, st = { raceN: 5 }, shownAt = null, rec = null;   // rec：リプレイの記録（replay_rec.js）
  try { var j = JSON.parse(localStorage.getItem('fpvMode') || 'null'); if (j) { if (j.raceN >= 0 && j.raceN <= RV_MAX) st.raceN = j.raceN | 0; } } catch (e) {}
  function save() { UTL.save('fpvMode', st); }
  // レースログに1回だけ残す（全艇が終わったとき。自分がゴールした後にやり直したときは、その時点の順位で）
  function log() { if (race && !race.logged && (race.over || race.es[0].fin != null)) { race.logged = true; RLOGV.add(RACE.result(race)); } }
  // リセットのたびに呼ぶ：レースの数え方を作り直す
  function arm() {
    log(); el('res').hidden = el('resOpen').hidden = true; el('resMsg').textContent = ''; el('resBox').hidden = true; shownAt = null; world.onHit = world.onMark = world.onWall = world.onFoul = null;
    race = RACE.make(world); STUI.arm();
    rec = RPR.watch(race); race.onTick = rec.tick; el('resRep').hidden = true;
    race.onOver = function () { recKeep(); log(); el('resRep').hidden = !rec.data(); };
    el('hPos').hidden = false;
  }
  // 「相手・天気」タブで艇数を変えたとき
  function setN(n) { recKeep(); st.raceN = n; save(); rvSetN(n); reset(); }
  // 毎コマの表示
  function lapT(e) { return e.fin != null ? '　ゴール' : '　' + RACE.lapOf(race, e) + '<small>/' + race.laps + '周</small>'; }   // 周回（79回目：順位の横にいつも出す）
  function draw() {
    if (!race) return;
    var me = world.me, e = race.es[0], n = race.es.length;
    STUI.draw();
    if (world.sg && (race.t0 == null || world.t < race.t0)) el('hPos').textContent = PIT.on(me) && world.go ? '待機行動' : 'スタート前'; else if (e.dq) el('hPos').innerHTML = (e.dq === '失' ? '<b>失格</b>' : '<b>' + RACE.dqName(e.dq) + '</b> 失格') + lapT(e);
    else el('hPos').innerHTML = '<b>' + RACE.place(race, me) + '</b>位<small>/' + n + '</small>' + lapT(e);
    if (e.fin != null || race.over) { if (shownAt == null) { shownAt = world.t; var r0 = race; setTimeout(function () { if (race === r0) showRes(el('panel').hidden); }, 1200); } rows(); }
  }
  // 結果の画面を出す／しまう。しまっている間は「結果を見る」を出す（どちらも記録は消えない）
  function showRes(on) { el('res').hidden = !on; el('resOpen').hidden = on; }
  function name(b) { return b === world.me ? 'あなた' : STRAT[b.A.cfg.ST1 || b.A.cfg.ST].name + '・' + persName(RV.pr[b.i]); }
  var key = '';
  function rows() {
    var k = race.done.length + '-' + race.over + race.es.map(function (e) { return e.dq; }).join() + race.fouls.length; if (k === key && el('resRows').dataset.r === String(race.t0)) return; key = k; el('resRows').dataset.r = String(race.t0);
    var lead = RACE.first(race) ? RACE.first(race).fin : 0, box = el('resRows'); box.innerHTML = '';
    race.order.forEach(function (e, i) {
      var d = document.createElement('div'), F = FRAMES[e.b.fr], fin = e.fin != null; d.className = 'rr' + (e.b === world.me ? ' me' : '');
      d.innerHTML = '<span class="pl">' + (e.dq ? e.dq : fin ? i + 1 : '—') + '</span><span class="fr" style="background:' + F.main + ';color:' + (e.b.fr === 1 || e.b.fr === 5 ? '#111' : '#fff') + '">' + e.b.fr + '</span><span class="nm">' + name(e.b) + (world.sg ? '<small class="st">ST ' + STG.stText(RACE.stOf(race, e), e.dq) + (world.lu && world.lu.tac ? '・' + e.b.co + 'コース' : '') + '</small>' : '') + (race.fouls.some(function (f) { return f.a === e.b.fr; }) ? '<small class="flb">不良航法</small>' : '') + '</span><span class="tm">' + (fin ? SIM.clk(e.fin - race.t0) + (e.dq ? '<small>失格</small>' : i ? '<small>+' + (e.fin - lead).toFixed(1) + '</small>' : '') : race.over ? '完走せず' : '走行中') + '</span>';
      box.appendChild(d);
    });
    var a = race.es[0].at, l = []; for (var q = 1; q < a.length; q++) l.push(q + '周 ' + (a[q] - a[q - 1]).toFixed(1) + '秒');
    el('resLaps').textContent = l.length ? 'あなたの周回：' + l.join('　') : '';
  }
  el('resClose').addEventListener('click', function () { showRes(false); });
  el('resOpen').addEventListener('click', function () { el('panel').hidden = true; showRes(true); });
  el('gear').addEventListener('click', function () { if (!el('res').hidden) showRes(false); }); // 設定を開いたら結果はしまう
  el('resCopy').addEventListener('click', function () { lastRace(copyBrief, el('resMsg'), el('resBox')); });
  el('resSave').addEventListener('click', function () { lastRace(saveTrack, el('resMsg'), el('resBox')); });
  el('resAgain').addEventListener('click', function () { reset(); });
  el('resRep').addEventListener('click', function () { var D = rec && rec.data(); if (D) RPV.open(D); });
  el('resLog').addEventListener('click', function () { RLOGV.open(); });
  return { arm: arm, replay: function () { return rec && rec.data(); }, setN: setN, draw: draw, boot: function () { world.opt.start = world.opt.pit = world.opt.fight = true; WLD.setN(world, st.raceN); } };
})();
