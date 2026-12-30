// ===== シミュレーションの中身（SIM）：1レースを描画なしで走らせる・まとめて集計する =====
// 画面に依存しない単独のモジュール（node・Worker でも動く）。ボタンや表示は racelog.js
var SIM = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null;
  var _W = rq ? rq('./world.js') : WLD, _R = rq ? rq('./race.js') : RACE, _P = (rq ? rq('./phys.js') : PH).P, _MO = rq ? rq('./motor.js') : MOT, _SK = rq ? rq('./skill.js') : SKL, _TN = rq ? rq('./tune.js') : TUN;
  var VER = '203回目'; // 走りに関わるファイルを変えたら上げる（結果に付く）
  var DEF = {}; for (var k0 in _P) DEF[k0] = _P[k0]; // 設定のスライダーで変わる前の物理の値。シミュレーションはいつもこの値で走る
  var rng = (rq ? rq('./util.js') : UTL).rng;
  // レース番号 no（1〜）の組み合わせ。同じ番号ならいつも同じ → 直す前と後を同じ相手どうしで比べられる
  function setup(no) {
    var r = rng(no * 7919), st = [], pr = [], PR = [0.2, 0.5, 0.8];
    for (var i = 0; i < 5; i++) { st.push(r() < 0.5 ? 'sashi' : 'makuri'); pr.push(PR[Math.floor(r() * 3)]); }
    var rm = _MO.rng(no * 6271 + 17), mo = []; for (i = 0; i < 6; i++) mo.push(_MO.gen(rm));   // 47回目：機力（戦法・性格の乱数とは別の列なので、組み合わせは前の回と同じ）
    var ra = _MO.rng(no * 5231 + 29), ab = []; for (i = 0; i < 6; i++) ab.push(_SK.byClass(ra, 'A1'));   // 48回目：選手の能力（全員A1級・合計400）
    var rt = _MO.rng(no * 4441 + 41), tn = []; for (i = 1; i <= 6; i++) tn.push(_TN.pick(rt, i, null));   // 62回目：チルトとペラ（枠ごとの選び方）
    return { mot: mo, ab: ab, tune: tn, n: 5, meFr: 1, meSt: 'sen', mePr: PR[Math.floor(r() * 3)], st: st, pr: pr, wake: true, hit: true, cap: 90, seed: no, start: true };
  }
  // 1レース。返り値は数字だけの軽いデータ
  function one(no) {
    var keep = {}, k; for (k in DEF) { keep[k] = _P[k]; _P[k] = DEF[k]; }
    try {
      var w = _W.make(setup(no)); _W.setAuto(w, true); var r = _R.make(w, { wait: 40 }); _W.begin(w);
      while (!r.over) { _W.step(w); _R.tick(r); }
      var o = _R.result(r); o.no = no; return o;
    } finally { for (k in keep) _P[k] = keep[k]; }
  }
  function avg(a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : NaN; }
  function sd(a) { var m = avg(a); return Math.sqrt(avg(a.map(function (x) { return (x - m) * (x - m); }))); }
  var ST = { sen: '先マイ', sashi: '差し', makuri: 'まくり' };
  function sum(list) {
    var s = { n: list.length, pl: {}, win: [], all: [], l1: [], l2: [], hit: 0, J: 0, big: 0, turn: {}, str: 0, mk: 0, wall: 0, stall: 0, stT: 0, dnf: 0, foul: 0, fa: [0, 0, 0, 0, 0, 0, 0], st: {}, go: {}, mo: [0, 1, 2, 3, 4, 5].map(function () { return [0, 0, 0]; }), ab: [0, 1, 2, 3, 4, 5].map(function () { return [0, 0, 0]; }) }; // mo：レースの中の機力（3項目の合計）の順位ごとの [艇数, 1着, 2着まで]
    for (var f = 1; f <= 6; f++) { s.pl[f] = [0, 0, 0, 0, 0, 0, 0]; s.go[f] = { t: [], F: 0, L: 0 }; } // go：スタート
    list.forEach(function (r) {
      r.rows.forEach(function (o) {
        s.pl[o.fr][o.pl]++; if (s.go[o.fr][o.dq] != null) s.go[o.fr][o.dq]++; if (o.sT != null) s.go[o.fr].t.push(o.sT); if (o.pl === 1) s.win.push(o.time); if (o.time == null) s.dnf++; else if (!o.dq) s.all.push(o.time);
        if (o.laps.length) s.l1.push(o.laps[0]); for (var i = 1; i < o.laps.length; i++) s.l2.push(o.laps[i]);
        if (o.stN) s.stall++; s.stT += o.stT;
        var q = s.st[o.st] || (s.st[o.st] = { n: 0, stall: 0, pl: [] }); q.n++; if (o.stN) q.stall++; if (o.pl) q.pl.push(o.pl);
      });
      var mr = r.rows.filter(function (o) { return o.mo; }).sort(function (a, b) { return b.mo[0] + b.mo[1] + b.mo[2] - a.mo[0] - a.mo[1] - a.mo[2] || a.fr - b.fr; });
      function put(q, o) { q[0]++; if (o.pl === 1) q[1]++; if (o.pl === 1 || o.pl === 2) q[2]++; }
      mr.forEach(function (o, i) { put(s.mo[i], o); });
      r.rows.filter(function (o) { return o.ab; }).sort(function (a, b) { return b.ab[2] - a.ab[2] || a.fr - b.fr; }).forEach(function (o, i) { put(s.ab[i], o); });
      r.hits.forEach(function (h) { s.hit++; s.J += h.J; if (h.J > 500) s.big++; if (h.turn > 0) s.turn[h.turn] = (s.turn[h.turn] || 0) + 1; else s.str++; });
      (r.fouls || []).forEach(function (f) { s.foul++; s.fa[f.a]++; }); s.mk += r.marks.length; s.wall += r.walls;
    });
    return s;
  }
  function COND(s) { return s.go ? '枠なり3対3・大時計のスタート・無風' : '横一線の同時スタート'; }
  function clk(t) { if (t == null || !isFinite(t)) return '—'; var m = Math.floor(t / 60), x = (t - m * 60).toFixed(1); return m + ':' + (x < 10 ? '0' : '') + x; }
  // 集計を見出しと行の並びにする（画面の表とコピー用の文字の両方に使う）
  function table(s) {
    var n = s.n || 1, p = function (x) { return (x / n).toFixed(2); }, f1 = function (x) { return isFinite(x) ? x.toFixed(1) : '—'; }, T = [];
    T.push({ h: ['枠', '1着', '2着', '3着', '4着', '5着', '6着', s.go ? '着外（失格・完走せず）' : '完走せず'], r: [1, 2, 3, 4, 5, 6].map(function (f) { var a = s.pl[f]; return [f].concat(a.slice(1).map(function (x) { return (x / n * 100).toFixed(0) + '%'; }), [a[0]]); }), t: '枠ごとの着順（参考：' + COND(s) + (s.ab && s.ab[0][0] ? '・A1級どうし' : '・全艇同じ腕') + (s.mo && s.mo[0][0] ? '・機力の差あり' : '') + '）' });
    if (s.go) T.push({ h: ['枠', '平均ST', 'ばらつき', 'いちばん早い', 'F', '出遅れ'], t: 'スタート', r: [1, 2, 3, 4, 5, 6].map(function (f) { var g = s.go[f], f2 = function (x) { return isFinite(x) ? x.toFixed(3) : '—'; }; return [f, f2(avg(g.t)), '±' + f2(sd(g.t)), f2(Math.min.apply(null, g.t)), g.F, g.L]; }) });
    if (s.mo && s.mo[0][0]) T.push({ h: ['機力の順位', '1着', '2連対'], t: '機力（出足・伸び・パワーの合計）のレース内の順位ごと', r: s.mo.map(function (q, i) { return [i + 1, (q[1] / (q[0] || 1) * 100).toFixed(0) + '%', (q[2] / (q[0] || 1) * 100).toFixed(0) + '%']; }) });
    if (s.ab && s.ab[0][0]) T.push({ h: ['ターン能力の順位', '1着', '2連対'], t: 'ターン能力のレース内の順位ごと', r: s.ab.map(function (q, i) { return [i + 1, (q[1] / (q[0] || 1) * 100).toFixed(0) + '%', (q[2] / (q[0] || 1) * 100).toFixed(0) + '%']; }) });
    T.push({ h: ['項目', '値'], t: 'タイム', r: [['1着のタイム 平均', clk(avg(s.win))], ['完走した艇のタイム 平均', clk(avg(s.all))], ['1周目の平均', f1(avg(s.l1)) + '秒（ばらつき±' + f1(sd(s.l1)) + '）'], ['2・3周目の平均', f1(avg(s.l2)) + '秒（ばらつき±' + f1(sd(s.l2)) + '）']] });
    T.push({ h: ['項目', '1レースあたり', '合計'], t: '混み合い', r: [['艇どうしの接触', p(s.hit) + '回', s.hit], ['　うち強い接触（500N·s超）', p(s.big) + '回', s.big], ['　うち直線', p(s.str) + '回', s.str]].concat([1, 2, 3, 4, 5, 6].map(function (k) { return ['　うち' + Math.ceil(k / 2) + '周' + (k % 2 ? 1 : 2) + 'M', p(s.turn[k] || 0) + '回', s.turn[k] || 0]; }), [['不良航法', p(s.foul || 0) + '回', s.foul || 0], ['　枠ごと（1〜6号艇）', '', (s.fa || []).slice(1).join('・') || '—'], ['マークに接触', p(s.mk) + '回', s.mk], ['中央の壁に接触', p(s.wall) + '回', s.wall], ['止まった・回り続けた艇', p(s.stall) + '艇', s.stall], ['　その時間', f1(s.stT / n) + '秒', f1(s.stT) + '秒'], ['完走しなかった艇', p(s.dnf) + '艇', s.dnf]]) });
    T.push({ h: ['戦法', '艇数', '平均着順', '止まった・回り続けた'], t: '戦法ごと', r: Object.keys(s.st).map(function (k) { var q = s.st[k]; return [ST[k] || k, q.n, isFinite(avg(q.pl)) ? avg(q.pl).toFixed(2) : '—', (q.stall / q.n * 100).toFixed(1) + '%']; }) });
    return T;
  }
  function text(s, head) {
    return ['# 3D版シミュレーション ' + VER + '・' + s.n + 'レース' + (head ? '・' + head : ''), '# 条件：6艇・3周・' + COND(s) + '。1号艇＝先マイ、2〜6号艇＝差し／まくり半々（差しの艇も、1周1Mで内の艇の前を横切れるほど前に出ていれば、まくりに変える）、性格は慎重／普通／強気を均等、機力は1艇ごとに抽選、チルトとペラは枠ごとの選び方で抽選（内は−0.5°・出足型、外は跳ねて伸び型が多い）、選手は全員A1級（能力の合計400）、ターン80以上は覚える技あり（1周1Mは必ず・1回の体力10）。引き波・接触あり。レース番号1〜' + s.n + '（毎回同じ組み合わせ）']
      .concat(table(s).map(function (t) { return '\n## ' + t.t + '\n' + t.h.join(',') + '\n' + t.r.map(function (r) { return r.join(','); }).join('\n'); })).join('\n');
  }
  return { VER: VER, ST: ST, setup: setup, one: one, sum: sum, table: table, text: text, clk: clk };
})();
if (typeof module !== 'undefined') module.exports = SIM;
