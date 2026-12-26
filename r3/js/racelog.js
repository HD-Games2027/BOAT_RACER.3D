// 一人称3D 操作確認 — レースログの画面：自分のレースの記録と、シミュレーション（ボタンを押したときだけ回す）
// ※ 1レースの計算と集計は sim.js（SIM）。ここはボタン・進み具合・表示・保存だけ
var RLOGV = (function () {
  var el = function (id) { return document.getElementById(id); }, KEY = 'fpvRaces', KS = 'fpvSim', MAX = 30, open_ = false;
  function load(k, d) { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  // ---------- 自分のレースの記録（直近30レース、この端末） ----------
  function add(r) {
    var a = load(KEY, []), me = r.rows.filter(function (x) { return x.me; })[0], my = function (h) { return h.a === me.fr || h.b === me.fr; };
    a.unshift({ d: Date.now(), o: r.rows.map(function (x) { return x.fr; }), fr: me.fr, pl: me.pl, dq: me.dq || '', s: me.sT, t: me.time, l: me.laps, w: r.rows[0].time, h: r.hits.filter(my).length, m: r.marks.filter(my).length, f: r.fouls.filter(function (f) { return f.a === me.fr; }).length });
    store(KEY, a.slice(0, MAX)); if (open_) list();
  }
  function list() {
    var a = load(KEY, []), b = el('rlList'); b.innerHTML = a.length ? '' : '<p>まだ記録がありません。「レース」で完走すると、ここに残ります。</p>';
    a.forEach(function (x) {
      var d = document.createElement('div'), t = new Date(x.d); d.className = 'lg';
      d.innerHTML = '<b>' + (x.dq ? (x.dq === '失' ? '失格' : RACE.dqName(x.dq) + '（失格）') : x.pl ? x.pl + '着' : '完走せず') + '</b> ' + x.fr + '号艇　' + SIM.clk(x.t) + '<small>' + (t.getMonth() + 1) + '/' + t.getDate() + ' ' + t.getHours() + ':' + ('0' + t.getMinutes()).slice(-2) + '　着順 ' + x.o.join('-') + '　1着 ' + SIM.clk(x.w) + '<br>周回 ' + (x.l.map(function (v) { return v.toFixed(1); }).join(' / ') || '—') + (x.s != null ? '　ST ' + STG.stText(x.s, x.dq) : '') + '　接触 ' + x.h + '・マーク ' + x.m + (x.f ? '・<b class="flb">不良航法 ' + x.f + '</b>' : '') + '</small>';
      b.appendChild(d);
    });
    el('rlClear').hidden = !a.length;
  }
  // ---------- シミュレーション ----------
  var run = null; // 回している間の入れもの { n, res, next, ws, t }
  function busy(on) { ['sim10', 'sim50', 'sim200'].forEach(function (k) { el(k).disabled = on; }); el('simStop').hidden = !on; el('simBarW').hidden = !on; }
  function prog() {
    var r = run, k = r.res.length, s = (performance.now() - r.t) / 1000, left = k ? s / k * (r.n - k) : 0;
    el('simBar').style.width = (k / r.n * 100) + '%';
    el('simMsg').textContent = k + '／' + r.n + 'レース' + (k >= 2 ? '　残り約' + (left >= 90 ? Math.round(left / 60) + '分' : Math.ceil(left) + '秒') : '　計算中…');
  }
  function got(r, o) { if (run !== r) return; r.res.push(o); prog(); if (r.res.length >= r.n) finish(false); }
  function start(n) {
    if (run) return; var r = run = { n: n, res: [], next: 1, ws: [], t: performance.now(), lock: null }; busy(true); el('simOut').innerHTML = ''; el('simCopy').hidden = true; prog();
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { if (run === r) r.lock = l; else l.release(); }, function () {}); } catch (e) {} // 途中で画面が消えないように
    var c = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1, n)), ok = false;
    function give(w) { if (run === r && r.next <= n) { w.cur = r.next++; w.postMessage(w.cur); } }
    function fall() { if (ok || run !== r || r.main) return; r.main = true; r.ws.forEach(function (w) { w.terminate(); }); r.ws = []; r.next = 1; r.res = []; slow(r); } // 裏で回せない環境：画面の側で1レースずつ
    try {
      for (var i = 0; i < c; i++) { var w = new Worker('js/simworker.js'); w.onmessage = function (e) { ok = true; var me = this; got(r, e.data); give(me); }; w.onerror = function (e) { if (e.preventDefault) e.preventDefault(); if (!ok) fall(); else if (run === r) finish(true, '計算中にエラーが出たので止めました'); }; r.ws.push(w); give(w); }
    } catch (e) { fall(); }
  }
  function slow(r) { if (run !== r) return; if (r.next > r.n) return; var no = r.next++; setTimeout(function () { if (run !== r) return; var o = SIM.one(no); got(r, o); slow(r); }, 30); }
  function finish(stopped, why) {
    var r = run; if (!r) return; run = null; r.ws.forEach(function (w) { w.terminate(); }); if (r.lock) try { r.lock.release(); } catch (e) {}
    busy(false); if (!r.res.length) { el('simMsg').textContent = why || '止めました'; return; }
    // 途中で止めたときは、抜けのない番号までで集計する（前後の比較で組み合わせがずれないように）
    r.res.sort(function (a, b) { return a.no - b.no; }); var k = 0; while (k < r.res.length && r.res[k].no === k + 1) k++;
    if (!k) { el('simMsg').textContent = '止めました'; return; }
    var s = SIM.sum(r.res.slice(0, k)), o = { s: s, v: SIM.VER, d: Date.now(), stop: stopped };
    store(KS, o); show(o); if (why) el('simMsg').textContent = why;
  }
  function when(o) { var t = new Date(o.d); return (t.getMonth() + 1) + '/' + t.getDate() + ' ' + t.getHours() + ':' + ('0' + t.getMinutes()).slice(-2); }
  function show(o) {
    if (!o) return; el('simMsg').textContent = when(o) + '　' + o.v + '　' + o.s.n + 'レース' + (o.stop ? '（途中で止めた分まで）' : '');
    el('simOut').innerHTML = SIM.table(o.s).map(function (t) { return '<h4>' + t.t + '</h4><div class="tw"><table><tr>' + t.h.map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr>' + t.r.map(function (r) { return '<tr>' + r.map(function (x) { return '<td>' + x + '</td>'; }).join('') + '</tr>'; }).join('') + '</table></div>'; }).join('');
    el('simCopy').hidden = false; el('simCopy').onclick = function () { copy(SIM.text(o.s, when(o))); };
  }
  function copy(txt) {
    var bad = function () { var b = el('simBox'); b.value = txt; b.hidden = false; b.select(); el('simMsg').textContent = 'コピーできなかったので、下の枠から選んでコピーしてください'; };
    try { navigator.clipboard.writeText(txt).then(function () { el('simMsg').textContent = 'コピーしました'; }, bad); } catch (e) { bad(); }
  }
  function open() { open_ = true; el('rlog').hidden = false; el('panel').hidden = true; list(); if (!run) show(load(KS, null)); }
  function close() { open_ = false; el('rlog').hidden = true; }
  el('rlClose').onclick = close; el('rlOpen').onclick = open; el('simStop').onclick = function () { finish(true); };
  el('rlClear').onclick = function () { store(KEY, []); list(); };
  el('rlCopy').onclick = function () { lastRace(copyBrief, el('rlMsg'), el('rlBox')); };
  el('rlSave').onclick = function () { lastRace(saveTrack, el('rlMsg'), el('rlBox')); };
  [10, 50, 200].forEach(function (n) { el('sim' + n).onclick = function () { start(n); }; });
  return { add: add, open: open, isOpen: function () { return open_; } };
})();
