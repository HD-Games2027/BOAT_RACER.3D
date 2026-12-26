// ===== 航跡の要点（TRB）：航跡の全文（record.js の recText）から、貼り付けられる短い文字を作る =====
// 画面に依存しない単独のモジュール（node でも動く）。全文だけから作るので、前のレース・開き直したあとの記録でも同じように使える
// 中身：着順・条件／ターンごとの先頭との差／自分のターンの数字／自分の接触／自分の航跡（STEP 秒ごと）
var TRB = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null;
  var _C = rq ? rq('./course.js') : CRS, _R = rq ? rq('./race.js') : RACE;
  var K = {
    KEEP: ['進入', 'レース', '練習', '選手', '水面', '機力'], // 全文の頭の行のうち、残すもの
    IN: 60, OUT: 60,          // ターンとして見る範囲：マークの手前・過ぎたあと [m]
    CUT: 8,                   // 切り始め：モーター角がこれを超えた所 [°]
    STEP: 1, ROWS: 125,       // 自分の航跡の間隔 [s] と、行の上限（超える長さの記録は間隔を広げる）
    GAP: 0.8                  // これより離れた接触は別の1回 [s]
  };
  var X = _C.M1.x;
  function parse(txt) {
    var L = txt.split('\n'), h = L.filter(function (l) { return l[0] === '#'; }), d = L.filter(function (l) { return l && l[0] !== '#'; }), nm = (d.shift() || '').split(','), ix = {};
    nm.forEach(function (n, i) { ix[n] = i; });
    return { head: h, ix: ix, rows: d.map(function (l) { return l.split(','); }), others: nm.filter(function (n) { return /^x\d$/.test(n); }).map(function (n) { return +n[1]; }) };
  }
  function n1(v) { return (Math.round(v * 10) / 10).toString(); }
  function kmh(u) { return Math.round(u * 3.6); }
  // 1艇分の、時刻と進み（スタートからの距離 [m]。race.js と同じ数え方）
  function prog(D, fr, me, i0) {
    var a = D.ix['x' + (fr === me ? '' : fr)], b = D.ix['z' + (fr === me ? '' : fr)], s0 = null, p = 0, o = [];
    for (var i = i0; i < D.rows.length; i++) { var s = _R.sAt(+D.rows[i][a], +D.rows[i][b]); if (s0 == null) p = s - _R.LEN * Math.round(s / _R.LEN); else p += s - s0 - _R.LEN * Math.round((s - s0) / _R.LEN); s0 = s; o.push(p); }
    return o;
  }
  function when(D, o, i0, s) { for (var i = 1; i < o.length; i++) if (o[i] >= s) { var a = +D.rows[i0 + i - 1][0], b = +D.rows[i0 + i][0]; return a + (b - a) * Math.min(1, Math.max(0, (s - o[i - 1]) / Math.max(1e-6, o[i] - o[i - 1]))); } return null; }
  // 自分のターンの数字
  function turn(D, r, no, sg) {
    var g = function (q, n) { return +q[D.ix[n]]; }, cut = null, u = 1e9, m = 0, lv = 100, zMax = 0, near = 1e9, sd = 1, sv = 0, cap = 100, au = 0;
    var ia = 0; while (ia < r.length - 1 && g(r[ia], 'z') * sg > 0) ia++;   // マークの真横を過ぎる所。そこから、切り続けている間だけさかのぼる
    while (ia > 0 && g(r[ia - 1], 'mot') > K.CUT) ia--; if (g(r[ia], 'mot') > K.CUT) cut = [X - g(r[ia], 'x') * sg, g(r[ia], 'z') * sg];
    r.forEach(function (q) {
      var x = g(q, 'x') * sg, z = g(q, 'z') * sg, w = g(q, 'mot');   // 向きをそろえる：どちらのマークも、手前が z＋・奥が z−
      var ds = Math.hypot(x - X, z); if (ds < near) near = ds;
      if (z < 0) zMax = Math.max(zMax, -z);
      u = Math.min(u, g(q, 'u')); m = Math.max(m, w); lv = Math.min(lv, g(q, 'lev')); sd = Math.min(sd, g(q, 'side')); sv = Math.max(sv, g(q, 'sv')); cap = Math.min(cap, g(q, 'cap')); if (q[D.ix.ap] !== '0') au++;
    });
    return no + '：' + n1(g(r[r.length - 1], 't') - g(r[0], 't')) + '秒 切り始め ' + (cut ? (cut[0] < 0 ? '過ぎて' : '手前') + n1(Math.abs(cut[0])) + 'm・横' + n1(cut[1]) + 'm' : '—') + ' 最低' + kmh(u) + 'km/h 角' + Math.round(m) + '° レバー' + lv + '% マークまで' + n1(near) + 'm 出口の横' + n1(zMax) + 'm サイド' + sd.toFixed(2) +
      (sv > 0.05 ? ' 切りすぎ' + sv.toFixed(2) : '') + (cap < 98 ? ' 引き波の泡' : '') + (au > r.length * 0.9 ? ' 自動' : au ? ' 一部自動' : ' 手動');
  }
  function brief(txt) {
    var D = parse(txt), H = D.head, out = [], ix = D.ix, k;
    var top = (H[0] || '').replace(/^#\s*/, ''), rl = H.filter(function (l) { return /^# (レース（|練習)/.test(l); })[0] || '', race = /^# レース/.test(rl);
    var me = race ? +(/自分は(\d)号艇/.exec(rl) || [])[1] : 0, t0 = race ? parseFloat((/t=([\d.]+)/.exec(rl) || [])[1]) : NaN, ver = (/走りの版=(\S+)/.exec(H.join('\n')) || [])[1];
    out.push('# ' + top + '（要点）' + (ver ? '　走り ' + ver : ''));
    H.slice(1).forEach(function (l) { if (K.KEEP.some(function (w) { return l.indexOf('# ' + w) === 0; })) out.push(l); });
    if (!D.rows.length) return out.join('\n');
    var i0 = 0; if (t0 === t0) while (i0 < D.rows.length - 1 && +D.rows[i0][0] < t0) i0++;
    var lost = race && t0 === t0 && +D.rows[0][0] > t0 + 1; if (lost) { race = false; out.push('# 記録の始めが欠けているので、並びと周の番号は出していません'); }
    var base = t0 === t0 ? t0 : +D.rows[0][0], fin = race ? parseFloat((new RegExp(me + '号艇=([\\d.]+)s').exec(rl) || [])[1]) : NaN, Q = D.rows.slice(i0).filter(function (q) { return !(+q[0] > base + fin + 1); }), pm = prog(D, me, me, i0), half = _R.LEN / 2, e1 = X - _C.LINE_X, T = _R.LEN / 2 - 2 * X;   // e1：ラインから1Mまで、T：ターン1つの進み
    var name = function (n) { return race ? (Math.floor(n / 2) + 1) + '周' + (n % 2 + 1) + 'M' : (n % 2 + 1) + 'M（' + (Math.floor(n / 2) + 1) + '回目）'; };
    // ターンの出口（マークを過ぎて OUT m）での、先頭との差
    if (race) {
      var all = [me].concat(D.others), P = {}; all.forEach(function (f) { P[f] = f === me ? pm : prog(D, f, me, i0); });
      out.push('# ターンを出た所（' + K.OUT + 'm先）の並び：枠番＋先頭との差（秒）');
      for (k = 0; k < 6; k++) {
        var a = all.map(function (f) { return [f, when(D, P[f], i0, k * half + e1 + T + K.OUT)]; }).filter(function (v) { return v[1] != null; }).sort(function (p, q) { return p[1] - q[1]; });
        if (a.length) out.push(name(k) + '：' + a.map(function (v, j) { return v[0] + (j ? '+' + (v[1] - a[0][1]).toFixed(1) : ''); }).join(' '));
      }
    }
    // 自分のターン
    var tl = []; for (k = 0; k < 40; k++) {
      var c = k * half + e1, r = Q.filter(function (q, j) { return pm[j] >= c - K.IN && pm[j] <= c + T + K.OUT; });
      if (r.length > 5 && pm[0] < c && pm[pm.length - 1] > c + T) tl.push(turn(D, r, name(k), k % 2 ? -1 : 1));
    }
    if (tl.length) out.push('# 自分のターン（マークの手前' + K.IN + 'm〜過ぎて' + K.OUT + 'm）' + (tl.length > 12 ? '：最後の12回' : ''), tl.slice(-12).join('\n'));
    // 自分の接触
    var hits = [], lt = -99; Q.forEach(function (q) {
      var J = +q[ix.J], M = +q[ix.mk], t = +q[0]; if (!(J > 0 || M > 0)) return;
      var w = D.others.filter(function (f) { return +q[ix['jw' + f]] === me && me; }).map(function (f) { return f + '号艇'; })[0] || (M > 0 ? 'マーク' : '相手艇');
      if (t - lt > K.GAP || hits[hits.length - 1].w !== w) hits.push({ t: t, w: w, J: Math.max(J, M) }); else hits[hits.length - 1].J = Math.max(hits[hits.length - 1].J, J, M); lt = t;
    });
    out.push('# 自分の接触：' + (hits.length ? hits.slice(0, 15).map(function (h) { return n1(h.t - base) + '秒 ' + h.w + '（' + Math.round(h.J) + 'N·s）'; }).join('・') + (hits.length > 15 ? '・ほか' + (hits.length - 15) + '回' : '') : 'なし'));
    // 自分の航跡
    var step = Math.max(K.STEP, Math.ceil((+Q[Q.length - 1][0] - +Q[0][0]) / K.ROWS)), nx = -1e9, tr = [];
    Q.forEach(function (q) { var t = +q[0]; if (t < nx - 1e-6) return; nx = (nx < -1e8 ? t : nx) + step; tr.push([Math.round(t - base), Math.round(+q[ix.x]), Math.round(+q[ix.z]), kmh(+q[ix.u]), Math.round(+q[ix.mot]), q[ix.lev]].join(',')); });
    out.push('# 自分の航跡（' + step + '秒ごと。1M=(150,0) 2M=(-150,0)）', '秒,x,z,km/h,モーター°,レバー%', tr.join('\n'));
    return out.join('\n');
  }
  return { K: K, parse: parse, brief: brief };
})();
if (typeof module !== 'undefined') module.exports = TRB;
