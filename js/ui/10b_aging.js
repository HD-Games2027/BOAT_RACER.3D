  // ---------- ③ 成長・引退・新人（2026-12-03）----------
  //  月の数え方：t＝デビュー（20歳の年の1月の初め）から終わった月数。55歳の年の12月の終わり＝432（AG_END）
  //  CPU：早熟25歳・普通30歳・晩成35歳で成長上限 cap に届く（シグモイド）→15年そのまま→55歳の年の12月の終わりに cap×0.8
  //  能力の増減は、戦法タイプ tt × 部品タイプ pt の比率（固定）で5能力に配る。端数は r.gf に持ち越す
  //  あなた：50歳の1月から下がり、55歳の年の12月の終わりに320（49歳12月の終わりが320以下なら、320を超えないようにするだけ）
  //  ライバル：伸びは今までどおり（rvGrow）。維持の期間が終わったら、CPUと同じ形で cap×0.8 まで下がる
  const AG_END = 432, AG_PEAK = { early: 25, norm: 30, late: 35 }, AG_HOLD = 180, AG_DROP = 0.2, PL_END = 320, PL_DEC_T = 360;
  const RK0 = 200, RK_Y = 5, RK_VAR = 0.05;   // 新人の初期能力 200＋5×(年−1)（450まで）、初期能力と上限に±5%
  const TT4 = ['nige', 'sashi', 'makuri', 'all'], PT3 = ['prop', 'motor', 'all'];
  const TT_W = { nige: { start: 1.25, stam: 0.95, turn: 1.2 }, sashi: { start: 0.95, stam: 1, turn: 1.35 }, makuri: { start: 1.3, stam: 1.15, turn: 1.05 }, all: { start: 1.1, stam: 1.05, turn: 1.15 } };
  const PT_W = { prop: { prop: 1.35, maint: 0.75 }, motor: { prop: 0.75, maint: 1.35 }, all: { prop: 1.05, maint: 1.05 } };
  function typeW(tt, pt) {
    const a = TT_W[tt] || TT_W.all, b = PT_W[pt] || PT_W.all, w = { start: a.start, stam: a.stam, turn: a.turn, prop: b.prop, maint: b.maint };
    const s = S5.reduce((t, k) => t + w[k], 0); S5.forEach(k => { w[k] /= s; }); return w;
  }
  const sig = x => { x = Math.max(0, Math.min(1, x)); const L = z => 1 / (1 + Math.exp(-z)), K = 8, a = L(-K / 2), b = L(K / 2); return (L(K * (x - 0.5)) - a) / (b - a); };
  const rkBase = y => Math.min(450, RK0 + RK_Y * Math.max(0, y - 1));
  const agT = (C, r) => (C.year - r.dy) * 12 + (C.month - 1);   // この月の初めの t
  const agPh = r => { const tp = ((AG_PEAK[r.gt] || 30) - 20) * 12; return { tp, th: tp + AG_HOLD }; };
  // 成長曲線の値（能力合計の目安）
  function curveAt(r, t) {
    const { tp, th } = agPh(r), cap = r.cap, g0 = r.g0 ?? Math.min(cap, RK0);
    if (t <= tp) return g0 + (cap - g0) * sig(t / tp);
    if (t <= th) return cap;
    return cap * (1 - AG_DROP * sig((t - th) / (AG_END - th)));
  }
  // n（整数、±）を比率 w で5能力に配る。各能力は5〜100
  function spread(ab, n, w) {
    let left = n;
    for (let it = 0; it < 6 && left; it++) {
      const ks = S5.filter(k => left > 0 ? ab[k] < 100 : ab[k] > 5); if (!ks.length) break;
      const ws = ks.reduce((t, k) => t + w[k], 0), raw = ks.map(k => left * w[k] / ws), fl = raw.map(v => Math.trunc(v));
      let rest = left - fl.reduce((a, b) => a + b, 0);
      raw.map((v, i) => [Math.abs(v - fl[i]), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (rest) { const s = Math.sign(rest); fl[i] += s; rest -= s; } });
      ks.forEach((k, i) => { const v0 = ab[k]; ab[k] = Math.max(5, Math.min(100, v0 + fl[i])); left -= ab[k] - v0; });
    }
    return n - left;
  }
  function abApply(r, n) {
    if (!n) return 0;
    const d = spread(r.ab, n, typeW(r.tt, r.pt));
    KY.relearn(r.ab);   // 覚えた技は忘れない
    return d;
  }
  // 能力の型（tt×pt）に沿った初期能力（比率に±15%のばらつき）
  function abByType(rng, total, tt, pt) {
    const w = typeW(tt, pt), raw = S5.map(k => Math.max(0.02, w[k] * (1 + 0.15 * KY.gauss(rng)))), s = raw.reduce((a, b) => a + b, 0);
    const ab = {}; S5.forEach((k, i) => { ab[k] = 5; });
    spread(ab, total - 25, Object.fromEntries(S5.map((k, i) => [k, raw[i] / s])));
    return ab;
  }
  // 新人を1人作る（y年目にデビュー、20歳）。tt・pt・性別を指定
  function makeRookie(rng, used, id, y, tt, pt, sex, extra = {}) {
    const u = () => 1 + RK_VAR * (2 * rng() - 1);
    const tot = Math.round(rkBase(y) * u()), cap = Math.max(tot, Math.min(450, Math.round(capOfY(y) * u())));
    const ftac = tt === 'all' ? ['nige', 'sashi', 'makuri'][Math.floor(rng() * 3)] : tt;
    const ab = abByType(rng, tot, tt, pt);
    ab.style = Math.round(rng() * 100); ab.ftac = ftac; ab.tprof = KY.cpuTprof(rng, 'B2', ftac);
    ab.fav = KY.zoneOfTac(ftac); KY.relearn(ab);
    const r = bioSet({ id, isPlayer: false, name: sexName(rng, used, sex), cls: 'B2', ab, total: tot, prev: 0, per: emptyPer(), ...extra }, sex, 20, y, rng);
    r.tt = tt; r.pt = pt; r.cap = cap; r.g0 = tot; r.gf = 0;
    return r;
  }
  // 1期12人の型（12種を1人ずつ）と性別（女性3人）。n が12を超えたら繰り返す
  function rookieSlots(rng, n, nF = 3, ex = []) {
    const ty = []; for (const tt of TT4) for (const pt of PT3) if (!ex.some(e => e[0] === tt && e[1] === pt)) ty.push([tt, pt]);   // ex：使わない型（1年目の同期：あなた・ライバルの型）
    const out = [];
    for (let i = 0; i < n; i += ty.length) {
      const t = ty.slice(); for (let j = t.length - 1; j > 0; j--) { const k = Math.floor(rng() * (j + 1)); [t[j], t[k]] = [t[k], t[j]]; }
      const m = Math.min(ty.length, n - i), fem = new Set(); while (fem.size < Math.min(nF, m)) fem.add(Math.floor(rng() * m));
      for (let j = 0; j < m; j++) out.push({ tt: t[j][0], pt: t[j][1], sex: fem.has(j) ? 'f' : 'm' });
    }
    return out;
  }
  // 最初の選手（と古いセーブ）：今の能力を「今の年齢の時点の曲線の値」として、曲線を逆算する
  function fitCurve(C, r, rng) {
    if (!r.gt) r.gt = GT3[Math.floor(rng() * 3)];
    const cur = abSum(r.ab), t = agT(C, r), { tp, th } = agPh(r);
    r.gf = 0;
    if (t < tp) {
      let cap = Math.max(cur, Math.min(450, Math.round(capOfY(r.dy) * (1 + RK_VAR * (2 * rng() - 1)))));
      const s = sig(t / tp); let g0 = s >= 1 ? cur : (cur - cap * s) / (1 - s);
      if (g0 < 150) { g0 = Math.min(cur, 150); cap = s > 0 ? Math.max(cur, Math.min(450, (cur - g0 * (1 - s)) / s)) : cap; }
      r.cap = Math.round(cap); r.g0 = Math.round(g0);
    } else if (t <= th) { r.cap = cur; r.g0 = Math.min(cur, RK0); }
    else { const s = sig((t - th) / (AG_END - th)); r.cap = Math.min(450, Math.round(cur / (1 - AG_DROP * s))); r.g0 = Math.min(cur, RK0); }
  }
  // あなたの上限（50歳から下がる）
  function plCapAt(C, t) {
    const v0 = C.plDec ? C.plDec.v0 : null; if (v0 == null) return AB_CAP;
    if (v0 <= PL_END) return PL_END;
    return Math.round(v0 - (v0 - PL_END) * sig((t - PL_DEC_T) / (AG_END - PL_DEC_T)));
  }
  // ライバルの下がり方（維持の期間のあと）
  function rvCapAt(r, t) {
    const { th } = agPh(r); if (t <= th) return AB_CAP;
    const v0 = r.dv0 ?? abSum(r.ab), end = Math.round((r.cap || AB_CAP) * (1 - AG_DROP));
    if (v0 <= end) return end;
    return Math.round(v0 - (v0 - end) * sig((t - th) / (AG_END - th)));
  }
  // 月末の成長・衰え（endMonth から）。t は今月が終わったあとの値
  function ageMonth(C) {
    for (const r of C.racers) {
      if (!r || r.isSub || r.b == null || r.dy == null) continue;
      const t = agT(C, r) + 1;
      if (r.isPlayer) {
        if (t === PL_DEC_T && !C.plDec) C.plDec = { v0: abSum(r.ab) };   // 49歳12月の終わりの能力
        if (t > PL_DEC_T && !C.plDec) C.plDec = { v0: abSum(r.ab) };     // 途中から（古いセーブ）
        if (C.plDec) { const cap = plCapAt(C, t), sum = abSum(r.ab); if (sum > cap) { r.tt = r.tt || r.ab.ftac; r.pt = ptOf(r.ab); abApply(r, cap - sum); } }
        continue;
      }
      if ((r.isRival && !r.rvCur) || r.oRv) {   // ⑦c1：元のライバル・元のあなたも、伸びは止まって維持のあと下がる
        const { th } = agPh(r); if (t <= th) continue;
        if (r.dv0 == null) r.dv0 = abSum(r.ab);
        r.capNow = rvCapAt(r, t); const sum = abSum(r.ab); if (sum > r.capNow) abApply(r, r.capNow - sum);
        continue;
      }
      if (r.cap == null) continue;
      const d = curveAt(r, t) - curveAt(r, t - 1) + (r.gf || 0), n = d >= 0 ? Math.floor(d) : -Math.floor(-d);
      r.gf = d - n;
      if (n > 0 && r.lvs && lvOn(r, nowN(C))) continue;   // ⑦d：産休・育休の間は伸びない（衰えは進む）
      let got = r.isKid && n > 0 ? kidGrow(C, r, n) : abApply(r, n);   // ⑦c2：CPUの子供の伸びは成長方針で配分（端数は能力ごとに持ち越す）
      const sum = abSum(r.ab); if (sum > r.cap) got += abApply(r, r.cap - sum);
    }
  }
  // 補助の選手：級別審査のあと、その級の能力の平均（項目ごと）に合わせる。ペラと整備の配分は部品タイプで
  function subAvg(C) {
    const avg = {};
    for (const lv of CLS) { const g = C.racers.filter(r => r && !r.isSub && r.cls === lv); if (!g.length) continue;
      avg[lv] = Object.fromEntries(S5.map(k => [k, g.reduce((t, r) => t + (r.ab[k] || 0), 0) / g.length])); }
    for (const r of C.racers) { if (!r || !r.isSub || !avg[r.subLv]) continue;
      const a = avg[r.subLv]; S5.forEach(k => { r.ab[k] = Math.max(5, Math.min(100, Math.round(a[k]))); });
      const pm = r.ab.prop + r.ab.maint, pt = r.pt || 'all';
      if (pt !== 'all') { const p = Math.round(pm * (pt === 'prop' ? 0.58 : 0.42)); r.ab.prop = Math.min(100, p); r.ab.maint = Math.min(100, pm - r.ab.prop); }
      r.ab.learn = KY.learnOf({ ...r.ab, learn: [] }); r.ab.tech = KY.techOf(r.ab);
    }
  }
  // 最初の選手の年齢と級：21〜55歳の12人ずつを、若いほどB級・年長ほどA級になるように並べて定員で切る
  const lvAge = a => a <= 24 ? 0.2 + 0.1 * (a - 21) : a <= 35 ? 0.7 + 0.15 * (a - 25) : a <= 50 ? 2.4 : 1.8;
  function ageClassPlan(rng, n) {   // n＝21〜55歳の人数（420）
    const arr = []; for (let a = 21; a <= 55; a++) for (let i = 0; i < 12; i++) arr.push({ a, k: lvAge(a) + KY.gauss(rng) * (a <= 24 ? 0.4 : 0.65) });
    arr.sort((x, y) => y.k - x.k);
    const q = [['A1', QUOTA.A1], ['A2', QUOTA.A2], ['B1', QUOTA.B1], ['B2', n - QUOTA.A1 - QUOTA.A2 - QUOTA.B1]];
    let i = 0; for (const [c, m] of q) for (let j = 0; j < m && i < arr.length; j++) arr[i++].c = c;
    return arr;
  }
  // 古いセーブ：あなた・ライバル・師匠以外の年齢を、各年齢12人になるように振り直す（新人は本当の年齢を優先）。曲線にも乗せる
  function ageFix(C) {
    const rng = KY.mulberry32((rnd() * 4294967296) >>> 0), msId = C.ms && !C.ms.ret ? C.ms.id : -1;
    const slots = {}; for (let a = 20; a <= 55; a++) slots[a] = 12;
    const fixed = C.racers.filter(r => r && !r.isSub && (r.isPlayer || r.isRival || r.id === msId));
    for (const r of fixed) { const a = ageOf(C, r); if (slots[a] > 0) slots[a]--; }
    const rest = C.racers.filter(r => r && !r.isSub && !fixed.includes(r));
    const setAge = (r, a) => { r.b = C.year - a; r.dy = r.b + 20; };
    const free = [];
    for (const r of rest.filter(r => r.rookie)) { const a = 20 + (C.year - r.rookie); if (slots[a] > 0) { slots[a]--; setAge(r, a); r._ok = 1; } }
    for (let a = 20; a <= 55; a++) for (let i = 0; i < slots[a]; i++) free.push({ a, k: lvAge(Math.max(21, a)) + KY.gauss(rng) * 0.65 });
    const LV = { B2: 0, B1: 1, A2: 2, A1: 3 }, todo = rest.filter(r => !r._ok);
    todo.sort((x, y) => (LV[x.cls] + abSum(x.ab) / 1000) - (LV[y.cls] + abSum(y.ab) / 1000));
    free.sort((x, y) => x.k - y.k);
    todo.forEach((r, i) => { setAge(r, free[Math.min(i, free.length - 1)] ? free[Math.min(i, free.length - 1)].a : 40); });
    for (const r of rest) delete r._ok;
    for (const r of C.racers) if (r && !r.isSub && !r.isPlayer && !r.isRival) fitCurve(C, r, rng);   // 師匠も曲線に乗せる
    for (const r of C.racers) if (r && r.isSub) r.sb = ageOf(C, r);   // 補助の選手は年を取らない
  }
  // 生涯成績（エンディング用）
  function lifeSum(C) {
    const me = C.racers[0], lt = me.lt || emptyLt(), h = C.hist || [];
    const GR = ['SG', 'G1', 'G2', 'G3', '一般'], v = {}, yu = {};
    for (const x of h) { if (!x.res) continue; if (x.res.code === 'V') v[x.grade] = (v[x.grade] || 0) + 1; if (x.res.code === 'V' || x.res.code === 'Y') yu[x.grade] = (yu[x.grade] || 0) + 1; }
    const LVn = { B2: 0, B1: 1, A2: 2, A1: 3 }; let best = 'B2'; for (const x of C.reviews || []) if (LVn[x.to] > LVn[best]) best = x.to;
    const n = lt.n || 0, p = lt.p || [0, 0, 0, 0, 0, 0];
    return { name: me.name, sex: me.sex, years: C.year - (me.dy ?? 1) + 1, y: C.year, age: ageOf(C, me), cls: me.cls, best, n, w1: p[0], r2: n ? (p[0] + p[1]) / n : 0, r3: n ? (p[0] + p[1] + p[2]) / n : 0,
      st: lt.stn ? lt.sts / lt.stn : null, F: lt.F || 0, L: lt.L || 0, T: lt.T || 0, v: GR.map(g => [g, v[g] || 0]), yu: GR.map(g => [g, yu[g] || 0]),
      vAll: Object.values(v).reduce((a, b) => a + b, 0), yuAll: Object.values(yu).reduce((a, b) => a + b, 0), prize: Math.round(C.lifePrize || 0),
      awards: (C.awardLog || []).reduce((t, x) => t + (x.got ? x.got.length : 0), 0), from: C.ltFrom || null, ab: abSum(me.ab) };
  }
