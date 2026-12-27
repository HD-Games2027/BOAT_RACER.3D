// ===== レースの振り返り（RVW）：リプレイの記録から、自分のレースで実際に起きたことを割り出す =====
// 画面に依存しない単独のモジュール（node でも動く）。ことばは作らない（統合版の師匠の助言が、ここの結果を口調に直す）
//  facts(D) ＝ { pl 着順（失格は 0）, n 完走した艇の数, auto 自動運転の割合 0〜1, items: [{ k 種類, good, t 場面の時刻, name 場面, ... }] }  items は大事な順
//  損は「同じ所を走るのにかかった時間」を、同じレースのほかの艇の真ん中の値と比べて出す。原因は、その間の記録に実際に残っていることだけを挙げる（なければ cause は null）
var RVW = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, _C = rq ? rq('./course.js') : CRS, _R = rq ? rq('./race.js') : RACE, _P = rq ? rq('./replay_rec.js') : RPR;
  var K = {
    IN: 60, OUT: 60,        // ターンとして見る範囲：マークの手前・過ぎたあと [m]（航跡の要点 track_brief.js と同じ）
    LOSS: 0.4,              // これより多くかかったら「損」とみる [s]
    ST_BAD: 0.20, ST_GOOD: 0.12, ST_REF: 0.13,   // 遅いスタート・良いスタート・目標にする ST [s]
    SV: 0.2, SV_T: 0.3,     // 切りすぎ：ペラが空気を噛んだ量と、続いた時間 [s]
    WK_T: 0.5, WK_S: 1.5,   // 引き波：ターン・直線で、泡の中か空気を噛んでいた時間 [s]
    WIDE: 5, LATE: 4,       // ほかの艇の真ん中の値より、出口が何m外か・切り始めが何m遅いか
    LEV_HI: 0.75, SLOW: 1.5, // 落としが足りない：いちばん放したときのレバー。落としすぎ：最低の速さが真ん中の値より何m/s遅いか
    GAS: 0.4,               // 全開に戻すのが、ほかの艇の真ん中の値より何秒遅いか
    AUTO: 0.3               // 自動運転がこの割合を超えた区間は、操作のことを言わない
  };
  var HALF = _R.LEN / 2, E1 = _C.M1.x - _C.LINE_X, T = HALF - 2 * _C.M1.x;   // 半周・ラインから1Mまで・ターン1つの進み
  function med(a) { if (!a.length) return null; a = a.slice().sort(function (x, y) { return x - y; }); var m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; }
  function name(k) { return (Math.floor(k / 2) + 1) + '周' + (k % 2 + 1) + 'マーク'; }
  // 艇 i が進み s [m] に届いた時刻。競走から外れたあとは数えない
  function cross(D, i, s) {
    var out = D.bs[i].out; for (var n = 1; n < D.n; n++) { var b = _P.get(D, i, n, 'p'); if (b < s) continue; var a = _P.get(D, i, n - 1, 'p'), t = D.t0 + (n - 1 + (b > a ? Math.max(0, Math.min(1, (s - a) / (b - a))) : 0)) * D.dt; return out != null && t > out ? null : t; } return null;
  }
  function lead(D) { var j = 0, m = -1e9; D.bs.forEach(function (b, i) { var p = _P.get(D, i, D.n - 1, 'p') + (b.dq ? -1e6 : 0); if (p > m) { m = p; j = i; } }); return j; }
  // 場面の並び：自分が各ターンに入る時刻（途中で外れたあとは先頭の艇）
  function turns(D) {
    var L = [], j = lead(D), k, t; for (k = 0; k < D.laps * 2; k++) { t = cross(D, 0, k * HALF + E1 - K.IN); if (t == null) t = cross(D, j, k * HALF + E1 - K.IN); if (t != null) L.push({ k: k, t: t, name: name(k) }); } return L;
  }
  // 艇 i の、時刻 a〜b の数字。sg＝1：1マーク・−1：2マーク・0：直線
  function stat(D, i, a, b, sg) {
    var o = { umin: 1e9, lev: 1, low: 0, sv: 0, wk: 0, bar: 0, zMax: 0, cut: null, gas: null, auto: 0, tech: 0, n: 0, tU: a, tSv: null, tWk: null }, n0 = Math.max(0, Math.ceil((a - D.t0) / D.dt)), n1 = Math.min(D.n - 1, Math.floor((b - D.t0) / D.dt)), g = function (n, k) { return _P.get(D, i, n, k); };
    for (var n = n0; n <= n1; n++) {
      var t = D.t0 + n * D.dt, u = g(n, 'u'), th = g(n, 'thr'), fl = g(n, 'fl'), x = g(n, 'x') * sg, z = g(n, 'z') * sg; o.n++;
      if (u < o.umin) { o.umin = u; o.tU = t; } if (th < o.lev) o.lev = th; if (th < 0.9) o.low += D.dt; if (fl & 4) o.auto++; if (fl & 8) o.tech++;
      if (g(n, 'sv') > K.SV) { o.sv += D.dt; if (o.tSv == null) o.tSv = t; } if (g(n, 'cap') < 0.97 || g(n, 'vent') > 0.25) { o.wk += D.dt; if (o.tWk == null) o.tWk = t; } if (g(n, 'bar') > 0.1) o.bar += D.dt;
      if (sg) { if (z < 0) o.zMax = Math.max(o.zMax, -z); if (o.cut == null && x > _C.M1.x - 45 && g(n, 'delta') > 8 * Math.PI / 180) o.cut = x - _C.M1.x; if (th < 0.9) o.gas = null; else if (o.gas == null && z < 0) o.gas = t; }
    }
    o.auto = o.n ? o.auto / o.n : 1; o.tech = o.n ? o.tech / o.n : 0; if (sg && o.gas == null) o.gas = b; return o;
  }
  // 時刻 t の並び（枠番）。外れた艇は入れない
  function order(D, t) {
    return D.bs.map(function (b, i) { return { fr: b.fr, i: i, x: b.out != null && b.out <= t, f: b.fin != null && b.fin <= t ? b.fin : 1e9, p: _P.at(D, i, t, {}).p }; }).filter(function (q) { return !q.x; }).sort(function (a, b) { return a.f - b.f || b.p - a.p; }).map(function (q) { return q.fr; });
  }
  function hitsIn(D, a, b) { var me = D.me; return D.hits.filter(function (h) { return h.t >= a && h.t <= b && (h.a === me || h.b === me); }).map(function (h) { return { t: h.t, fr: h.a === me ? h.b : h.a, J: h.J }; }); }
  // 区間ごとの損得。ターン（マークの手前 IN〜過ぎて OUT）と、その間の直線
  function parts(D) {
    var L = [], k, s1, s2; for (k = 0; k < D.laps * 2; k++) { var c = k * HALF + E1; s1 = c - K.IN; s2 = c + T + K.OUT; L.push({ k: k, turn: true, a: s1, b: s2, name: name(k) }); s1 = s2; s2 = Math.min(c + HALF - K.IN, D.laps * _R.LEN - 1); L.push({ k: k, turn: false, a: s1, b: s2, name: k === D.laps * 2 - 1 ? '最後の直線' : name(k) + 'のあとの直線' }); }
    // 1周1マークの「前」は、並び（コース）で見る。助走の差で外の艇が先に近づくので、その時点の前後では比べられない
    return L.map(function (q) {
      var a = cross(D, 0, q.a), b = cross(D, 0, q.b); if (a == null || b == null) return null; var sg = q.turn ? q.k % 2 ? -1 : 1 : 0;
      q.t0 = a; q.t1 = b; q.me = stat(D, 0, a, b, sg); q.ot = []; for (var i = 1; i < D.bs.length; i++) { var c = cross(D, i, q.a), d = cross(D, i, q.b); if (c != null && d != null) q.ot.push({ d: d - c, s: stat(D, i, c, d, sg), gas: 0, c: c }); }
      if (q.ot.length < 2) return null; q.loss = b - a - med(q.ot.map(function (o) { return o.d; })); q.best = q.ot.every(function (o) { return o.d > b - a; });
      var o0 = q.k || !q.turn ? order(D, a) : D.bs.filter(function (x) { return !x.dq || x.out > b; }).sort(function (x, y) { return x.co - y.co; }).map(function (x) { return x.fr; }), o1 = order(D, b), m0 = o0.indexOf(D.me), m1 = o1.indexOf(D.me); q.r0 = m0 + 1; q.r1 = m1 + 1;
      q.lost = o1.slice(0, m1).filter(function (f) { return o0.indexOf(f) > m0; }); q.won = o1.slice(m1 + 1).filter(function (f) { var j = o0.indexOf(f); return j >= 0 && j < m0; }); return q;
    }).filter(Boolean);
  }
  // 損の原因：記録に残っていることを、はっきりしている順に見る
  function why(D, q) {
    var m = q.me, md = function (f) { return med(q.ot.map(f).filter(function (x) { return x != null; })); }, h = hitsIn(D, q.t0, q.t1).filter(function (x) { return x.J > 60; }).sort(function (a, b) { return b.J - a.J; })[0];
    if (h) return { cause: 'hit', fr: h.fr, t: h.t };
    var mk = D.marks.filter(function (x) { return x.a === D.me && x.t >= q.t0 && x.t <= q.t1; })[0]; if (mk) return { cause: 'mark', t: mk.t };
    if (m.auto > K.AUTO) return { cause: null };
    if (!q.turn) return m.wk > K.WK_S ? { cause: 'wakeS', t: m.tWk } : m.low > 1 ? { cause: 'lever' } : { cause: null };
    if (m.tech > K.AUTO) return m.wk > K.WK_T ? { cause: 'wake', t: m.tWk } : { cause: null };
    if (m.sv >= K.SV_T) return { cause: m.lev > K.LEV_HI ? 'overFast' : 'over', t: m.tSv };
    if (m.wk > Math.max(K.WK_T, md(function (o) { return o.s.wk; }) + 0.3)) return { cause: 'wake', t: m.tWk };
    var wide = m.zMax - md(function (o) { return o.s.zMax; }), late = m.cut != null ? m.cut - md(function (o) { return o.s.cut; }) : 0, slow = md(function (o) { return o.s.umin; }) - m.umin, gas = m.gas - q.t0 - md(function (o) { return o.s.gas - o.c; });
    if (wide > K.WIDE) return { cause: m.lev > K.LEV_HI ? 'fast' : late > K.LATE ? 'late' : 'wide', m: Math.round(wide) };
    if (slow > K.SLOW) return { cause: 'slow', kmh: Math.round(slow * 3.6) };
    if (gas > K.GAS) return { cause: 'gas', s: gas };
    return { cause: null };
  }
  function start(D) {
    var b = D.bs[0], st = b.st, i, a = 0, n = 0, off = false; if (st == null) return null;
    for (i = 0; i < D.n; i++) { var t = D.t0 + i * D.dt; if (t > st) break; if (t < -2) continue; n++; if (_P.get(D, 0, i, 'fl') & 4) a++; if (b.oko != null && t > b.oko + 0.8 && _P.get(D, 0, i, 'thr') < 0.85) off = true; }
    var o = D.bs.filter(function (x) { return x.st != null && x.dq !== 'F' && x !== b; }).map(function (x) { return x.st; });
    return { st: st, auto: n ? a / n > K.AUTO : true, off: off, rank: o.filter(function (x) { return x < st; }).length + 1, med: med(o) };
  }
  function facts(D) {
    var b = D.bs[0], fin = D.bs.filter(function (x) { return x.fin != null && !x.dq; }).sort(function (p, q) { return p.fin - q.fin; }), pl = fin.indexOf(b) + 1, L = [], S = start(D), P = parts(D), i, n = 0, a = 0;
    for (i = 0; i < D.n; i++) { var t = D.t0 + i * D.dt; if (t < -2 || b.fin != null && t > b.fin || b.out != null && t > b.out) continue; n++; if (_P.get(D, 0, i, 'fl') & 4) a++; }
    var F = { pl: pl, n: fin.length, dq: b.dq, auto: n ? a / n : 1, st: S && S.st, items: L };
    // 失格・反則
    if (b.dq === 'F') L.push({ k: 'F', t: 0, name: 'スタート', st: S ? S.st : null, auto: S ? S.auto : false }); if (b.dq === 'L') L.push({ k: 'L', t: 0, name: 'スタート' }); if (b.dq === '失') L.push({ k: 'short', t: b.out, name: '近道' });
    if (b.dq === '転') { var h = hitsIn(D, b.out - _R.K.CAP_T, b.out + 0.1).pop(); L.push({ k: b.rs === '外' ? 'capHit' : 'cap', t: b.out, name: '転覆', fr: h ? h.fr : null }); }
    var fo = D.fouls.filter(function (f) { return f.a === D.me; })[0]; if (fo) L.push({ k: b.dq === '妨' ? 'foulCap' : fo.ov ? 'foulOv' : 'foul', t: fo.t, name: '反則', fr: fo.b, how: fo.k });
    // いちばん損をした所（多くて2つ）
    P.filter(function (q) { return q.loss >= K.LOSS && !(q.me.auto > K.AUTO && !hitsIn(D, q.t0, q.t1).length); }).map(function (q) { var w = why(D, q), it = { k: q.turn ? 'turn' : 'str', t: w.t != null ? w.t : q.turn ? q.t0 + 1.5 : q.t0, name: q.name, n: q.k, loss: q.loss, lost: q.lost, r0: q.r0, r1: q.r1 }; for (var j in w) if (j !== 't') it[j] = w[j]; return it; })
      .sort(function (x, y) { return (y.cause ? y.loss : y.loss * 0.5) + y.lost.length * 0.3 - (x.cause ? x.loss : x.loss * 0.5) - x.lost.length * 0.3; }).slice(0, 2).forEach(function (x) { L.push(x); });
    if (S && !S.auto && !b.dq && S.st >= K.ST_BAD && S.med != null && S.st > S.med + 0.03) L.push({ k: 'stBad', t: 0, name: 'スタート', st: S.st, off: S.off, s: S.st - K.ST_REF });
    // 体力：ゴールの前になくなった
    if (b.stam != null && !b.dq) for (i = 0; i < D.n; i++) { t = D.t0 + i * D.dt; if (b.fin != null && t > b.fin - 8) break; if (t > 0 && _P.get(D, 0, i, 'st') <= 0.05) { L.push({ k: 'stam', t: t, name: '体力切れ' }); break; } }
    // 良かった所（1つ）
    var g = null; P.forEach(function (q) { if (q.me.auto > K.AUTO) return; var v = q.won.length * 0.6 + (q.turn && q.best ? 0.4 : 0) - q.lost.length; if (q.turn && v > 0.3 && (!g || v > g.v)) g = { k: q.won.length ? 'pass' : 'best', good: true, t: q.t0 + 1.5, name: q.name, won: q.won, r0: q.r0, r1: q.r1, v: v }; });
    if (S && !S.auto && !b.dq && S.st <= K.ST_GOOD && S.rank <= 2 && (!g || g.v < 0.7)) g = { k: 'stGood', good: true, t: 0, name: 'スタート', st: S.st, rank: S.rank };
    if (g) { delete g.v; L.push(g); }
    return F;
  }
  return { K: K, turns: turns, facts: facts, parts: parts };
})();
if (typeof module !== 'undefined') module.exports = RVW;
