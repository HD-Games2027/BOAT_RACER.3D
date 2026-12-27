  // ---- マイルームの記録（2026-12-27 依頼）：トロフィー・表彰状・あなたとライバルの成績の移り変わり ----
  //  r.ml = { 年: [[月, 級, 期の勝率×100, 今年の賞金（万円）, その月に優勝したか], …] }。あなたとライバルだけ、月の終わりに1行ずつ
  //  着順とSTは r.lg（明細）から数える。代替わりのときは、その代の分を C.gen[].mr にまとめて残す（ライバルは年ごとの合計だけ）
  //  乱数は使わない
  const MR_LG = { i: '一般', 3: 'G3', 2: 'G2', 1: 'G1', S: 'SG' };
  const mrPeople = C => [C.racers[0], ...rvIds(C).map(id => C.racers[id])];
  function mrMonth(C) {
    if (C.ff) return;
    for (const r of mrPeople(C)) {
      const mm = C.monthMeets.find(x => x.ids.includes(r.id)), res = r.id === 0 ? mm && mm.playerRes : mm && mm.rv && mm.rv[r.id];
      const L = (r.ml = r.ml || {})[C.year] || (r.ml[C.year] = []);
      L.push([C.month, CLS.indexOf(r.cls), r.per.n ? Math.round(rateOf(r.per) * 100) : null, Math.round(yearPrize(r)), res && res.code === 'V' ? 1 : 0]);
    }
  }
  // 前のセーブ：ライバル比較の控え（直近120か月）から、級・勝率・優勝をさかのぼって入れる。賞金は控えがないので null
  function mrSeed(C) {
    if (C.mrVer) return false;
    for (const e of C.rvHist || []) for (const x of e.r) { const r = C.racers[x.id]; if (!r || !(r.isPlayer || r.isRival)) continue;
      const L = (r.ml = r.ml || {})[e.y] || (r.ml[e.y] = []); if (L.some(a => a[0] === e.m)) continue;
      L.push([e.m, CLS.indexOf(x.c), !x.rt ? null : Math.round(x.rt * 100), null, /優勝$/.test(x.res || '') ? 1 : 0]); }
    C.mrVer = 1; return true;
  }
  // 明細を月ごとに数える：{ 月: { n, p:[1着…6着], F, sts, stn, pts } }
  function mrLog(str) {
    const o = {};
    for (let i = 0; i + 6 <= (str || '').length; i += 6) {
      const m = parseInt(str[i], 36), g = MR_LG[str[i + 1]], pc = str[i + 3], st = str.slice(i + 4, i + 6); if (!g || pc === 'K') continue;
      const e = o[m] = o[m] || { n: 0, p: [0, 0, 0, 0, 0, 0], F: 0, sts: 0, stn: 0, pts: 0 }, pl = +pc; e.n++;
      if (pl) { e.p[pl - 1]++; e.pts += RATE_PTS[g][pl - 1] + (str[i + 2] === 'f' ? (pl <= 3 ? 1 : 2) : 0); } else if (pc === 'F') e.F++;
      if (st !== 'zz' && pc !== 'F' && pc !== 'L') { const v = (parseInt(st, 36) - 100) / 100; if (v >= 0) { e.sts += v; e.stn++; } }
    }
    return o;
  }
  // 1人の1年：月ごとの行と合計。lim＝数えてよい最後の月（開催の途中は数えない）、full＝明細がその年の始めからある
  //  hist＝あなたの開催ごとの記録。明細がない年の着順は、ここから数える
  function mrYear(r, y, lim, full, hist) {
    const hs = !full && hist ? hist.filter(x => x.y === y && x.m <= lim && x.r) : null, L0 = mrLog((r.lg || {})[y]), lg = hs ? {} : L0, ml = ((r.ml || {})[y] || []).filter(a => a[0] <= lim), t = { n: 0, p: [0, 0, 0, 0, 0, 0], F: 0, sts: 0, stn: 0, pts: 0, v: 0, prize: null, h: [null, null], c: null }, mo = [];
    for (const x of hs || []) { const e = lg[x.m] = { n: 0, p: [0, 0, 0, 0, 0, 0], F: 0, sts: 0, stn: 0, pts: 0 }; for (const q of x.r.split(',')) { if (q === '欠') continue; e.n++; if (+q) e.p[q - 1]++; else if (q === 'F') e.F++; } const s = L0[x.m]; if (s) { e.sts = s.sts; e.stn = s.stn; } }
    for (let m = 1; m <= lim; m++) { const e = lg[m], a = ml.find(x => x[0] === m);
      if (e) { t.n += e.n; t.F += e.F; t.sts += e.sts; t.stn += e.stn; t.pts += e.pts; e.p.forEach((x, i) => { t.p[i] += x; }); }
      if (a) { t.v += a[4]; t.c = a[1]; if (a[3] != null) t.prize = a[3]; if (a[2] != null) t.h[m <= 6 ? 0 : 1] = a[2] / 100; }
      mo.push(a || e ? { m, rate: a && a[2] != null ? a[2] / 100 : null, prize: a ? a[3] : null, w1: full || hs ? t.p[0] : null, v: t.v } : null);
    }
    return { y, mo, ...t, full: full || !!hs, st: full };
  }
  // 年ごとの合計だけの形（代替わりのあとのライバル）
  const mrPack = q => [q.y, q.n, q.p, q.F, Math.round(q.sts * 100), q.stn, q.pts, q.v, q.prize, q.h, q.c, q.full ? 1 : 0];
  const mrOpen = a => ({ y: a[0], mo: null, n: a[1], p: a[2], F: a[3], sts: a[4] / 100, stn: a[5], pts: a[6], v: a[7], prize: a[8], h: a[9], c: a[10], full: !!a[11], st: !!a[11] });
  const mrHist = h => ({ y: h.year, m: h.month, g: h.grade, name: h.name, code: h.res.code, text: h.res.text, r: (h.rides || []).map(x => x.p).join(','), mr: h.mRate != null ? Math.round(h.mRate * 100) / 100 : null });
  // 明細が年の始めからあるか（前のセーブは C.ltFrom の月から）
  const mrFull = (C, y) => !C.ltFrom || y > C.ltFrom.y || (y === C.ltFrom.y && C.ltFrom.m === 1);
  function mrArc(C, endY) {
    const y0 = mrFrom(C), ys = r => { const o = []; for (let y = y0; y <= endY; y++) if ((r.ml && r.ml[y]) || (r.lg && r.lg[y])) o.push(mrPack(mrYear(r, y, 12, mrFull(C, y)))); return o; };
    const a = { y0, hist: C.hist.map(mrHist), aw: C.awardLog || [], rev: C.reviews || [], fest: (C.fest && C.fest.log) || [], lf: C.ltFrom || null, rv: rvIds(C).map(id => { const r = C.racers[id], P = rvDef(r); return { name: r.name, col: P.col, ys: ys(r) }; }) };
    for (const id of rvIds(C)) delete C.racers[id].ml;
    return a;
  }
  const mrFrom = C => C.gen && C.gen.length ? C.gen[C.gen.length - 1].y + 1 : 1;
  // 画面へ渡す形。n＝何代目（省くと今の代）
  function mrData(C, n) {
    const G = C.gen || [], g = n && n <= G.length ? G[n - 1] : null;
    if (!g) {
      const fin = C.phase === 'award' || C.phase === 'review' || C.phase === 'end', y0 = Math.min(mrFrom(C), C.year), y1 = C.phase === 'end' && C.ending ? C.ending.y : !fin && C.month === 1 && C.year > y0 ? C.year - 1 : C.year, lim = y => y < C.year || fin ? (y === C.year ? C.month : 12) : C.month - 1;
      const hist = C.hist.map(mrHist), P = mrPeople(C).map(r => ({ me: r.id === 0, name: r.name, col: r.id ? rvDef(r).col : null, yr: {} }));
      mrPeople(C).forEach((r, i) => { for (let y = y0; y <= y1; y++) P[i].yr[y] = mrYear(r, y, lim(y), mrFull(C, y), i ? null : hist); });
      return { n: G.length + 1, now: true, name: C.racers[0].name, y0, y1, hist, aw: C.awardLog || [], rev: C.reviews || [], fest: (C.fest && C.fest.log) || [], P, lf: C.ltFrom || null };
    }
    const A = g.mr, o = g.obj || C.racers.find(r => r && r.oPl === g.n) || {};
    if (!A) return { n: g.n, name: g.name, y0: g.y - g.sum.years + 1, y1: g.y, old: g.sum };   // この記録ができる前に代替わりした代：合計しか残っていない
    const P = [{ me: true, name: g.name, col: null, yr: {} }, ...A.rv.map(r => ({ name: r.name, col: r.col, yr: Object.fromEntries(r.ys.map(a => [a[0], mrOpen(a)])) }))];
    for (let y = A.y0; y <= g.y; y++) P[0].yr[y] = mrYear(o, y, 12, !A.lf || y > A.lf.y || (y === A.lf.y && A.lf.m === 1), A.hist);
    return { n: g.n, name: g.name, y0: A.y0, y1: g.y, hist: A.hist, aw: A.aw, rev: A.rev, fest: A.fest, P, lf: A.lf };
  }
