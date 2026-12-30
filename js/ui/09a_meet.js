  // ---- 過去1年の成績（2026-11-26：SG 海神賞・ダービーの選出用）----
  //  r.m12＝直近12か月の月ごとの成績（pts・n・w1・v）。r.mk＝月の始めの当期成績（差分で今月分を出す）
  //  古い保存データは、最初の月末に「年間＋当期のこれまで」を1か月分としてまとめて入れる（12か月で消える）
  const M12_K = ['pts', 'n', 'w1', 'v'];
  function m12Push(C) {
    for (const r of C.racers) {
      const per = r.per || emptyPer(), mk = r.mk || emptyPer(), d = {};
      if (!r.m12) { r.m12 = []; if (!r.mk) { const y = r.yr || emptyPer(), o = {}; M12_K.forEach(k => { o[k] = (y[k] || 0); }); if (o.n) r.m12.push(o); } }
      M12_K.forEach(k => { d[k] = Math.max(0, (per[k] || 0) - (r.mk ? (mk[k] || 0) : 0)); });
      r.m12.push(d); if (r.m12.length > 12) r.m12.splice(0, r.m12.length - 12);
      r.mk = { ...per };
    }
    if (!C.sgVinit) { C.sgVinit = 1; C.sgV = C.sgV || (C.yrV || []).filter(x => x.g === 'SG').map(x => ({ y: x.y, m: x.m, name: x.name, id: x.id })); }
    const now = C.year * 12 + C.month; C.sgV = (C.sgV || []).filter(x => now - (x.y * 12 + x.m) < 12);
  }
  // 過去1年（直近12か月、今月は入らない）の合計
  function pastYear(r) {
    const o = { pts: 0, n: 0, w1: 0, v: 0 };
    if (r.m12) r.m12.forEach(x => M12_K.forEach(k => { o[k] += x[k] || 0; }));
    else { const y = r.yr || emptyPer(), p = r.per || emptyPer(); M12_K.forEach(k => { o[k] = (y[k] || 0) + (p[k] || 0); }); }
    return o;
  }
  const PY_MIN = 30;   // ダービー：過去1年の勝率は30走以上を優先
  // SGの選出順（2026-11-26）：[選手, 理由] を選ぶ順に並べる。list＝選んでよい選手。①過去1年のSG優勝者（級は問わない）
  function sgList(C, list, m) {
    const py = new Map(list.map(r => [r.id, pastYear(r)])), P = r => py.get(r.id), pyR = r => P(r).n ? P(r).pts / P(r).n : 0, out = [];
    const sgw = new Set((C.sgV || []).map(x => x.id)), add = (r, why) => out.push([r, why]);
    list.filter(r => sgw.has(r.id)).sort((a, b) => (pyR(b) - pyR(a))).forEach(r => add(r, '過去1年のSG優勝者'));
    const A = list.filter(r => !sgw.has(r.id) && !r.isSub && (r.cls === 'A1' || r.cls === 'A2'));
    if (m === 6) {
      // 海神賞：②A1・A2で過去1年の優勝数の多い順 → ③足りなければA1・A2で過去1年の1着数の多い順
      A.filter(r => P(r).v > 0).sort((a, b) => (P(b).v - P(a).v) || (P(b).w1 - P(a).w1) || (pyR(b) - pyR(a))).forEach(r => add(r, `過去1年の優勝${P(r).v}回`));
      A.sort((a, b) => (P(b).w1 - P(a).w1) || (pyR(b) - pyR(a))).forEach(r => add(r, `過去1年の1着${P(r).w1}回`));
    } else pySort(A).forEach(r => add(r, `過去1年の勝率${pyR(r).toFixed(2)}（${P(r).n}走）`));   // ダービー：②A1・A2で過去1年の勝率順（30走以上を優先）
    return out;
  }
  function startMonth(C) {
    const m = C.month;
    kidPolOpen(C);   // ⑦c2：前期（1月）・後期（7月）の初めに、子供の成長方針を聞く
    famStart(C);   // ⑦d：妊娠の発覚・誕生・産休／育休からの復帰（10g_leave.js）
    const big = (SCHED[m] || []).slice().sort((a, b) => GRADE_RANK[a] - GRADE_RANK[b]);
    const grades = [...big, ...Array(Math.max(0, 9 - big.length)).fill('一般')];
    const lvlOf = r => ({ A1: 3, A2: 2, B1: 1, B2: 0 }[r.isSub ? r.subLv : r.cls] ?? 0);
    // F休み：休めるのは級ごとに補充の人数まで（あなたが優先）。入りきらない選手は翌月以降へ
    const rest = new Set(), subFree = {}; CLS.forEach(c => { subFree[c] = C.subIds.filter(id => C.racers[id].subLv === c); });
    C.subIn = [];
    // 12月：グランプリ（賞金1〜60位＝GP18人＋シリーズ42人）が60人なので、一般戦8開催の12席を補充選手でまかなう。
    //  F休みの補充よりレース運営を優先して先に確保（A1級から、足りなければA2・B1級）。補充が足りずに休めない選手は翌月以降へ（2026-11-24）
    C.gpSubs = [];
    if (m === 12) for (const c of ['A1', 'A2', 'B1']) while (C.gpSubs.length < 12 && subFree[c].length) C.gpSubs.push(subFree[c].shift());
    const tryRest = id => { const c = C.racers[id].cls, s = subFree[c]; if (!s || !s.length) return false; rest.add(id); C.subIn.push(s.shift()); return true; };
    let restNote = null;
    // ⑦d：産休・育休は補助の選手を最優先（同じ級がいなければほかの級から）。休みの間のF休みは、復帰のあとに回す
    const lvIds = C.ff ? [] : leaveIds(C); C.lvIds = lvIds;
    for (const id of lvIds) { if (tryRest(id)) continue; const c = ['B2', 'B1', 'A2', 'A1'].find(x => subFree[x].length); rest.add(id); if (c) C.subIn.push(subFree[c].shift()); }
    C.pRestHold = !!C.pRest && (lvIds.includes(0) || mustRun(C, 0));
    if (lvIds.includes(0)) restNote = 'leave';
    else if (((C.pRest && !C.pRestHold) || C.ff) && tryRest(0)) restNote = C.ff ? 'ff' : 'player';   // ⑦c1：早送り中のあなたは走らない（補充が入る）
    const q = C.fQueue.slice(); C.fQueue = [];
    for (const id of q) if (lvIds.includes(id) || mustRun(C, id) || !tryRest(id)) C.fQueue.push(id);
    const part = C.racers.filter(r => ((!r.isSub && !rest.has(r.id)) || C.subIn.includes(r.id) || C.gpSubs.includes(r.id)) && !(C.ff && r.id === 0));
    const hot = hotSet(C);
    // 並び：級（高い順）→ 前期勝率（同点は抽選）。あなたの初期値は級の最下位扱い
    const tie = new Map(part.map(r => [r.id, rnd()]));
    const order = part.slice().sort((a, b) => (lvlOf(b) - lvlOf(a)) || ((b.prev ?? -1) - (a.prev ?? -1)) || (tie.get(a.id) - tie.get(b.id)));
    const slots = grades.map(g => ({ grade: g, ids: [] }));
    const placed = new Set(), fHold = id => (C.racers[id].per.F || 0) > 0;
    const put = (sl, id) => { sl.ids.push(id); placed.add(id); };
    // SG
    C.sgWhy = {};
    for (const sl of slots.filter(s => s.grade === 'SG')) {
      const cap = m === 12 ? 60 : 48;   // 12月はグランプリ18人＋シリーズ42人（実際どおり賞金19〜60位）
      const aCls = r => !r.isSub && (r.cls === 'A1' || r.cls === 'A2');   // 補充選手は選ばない
      const ok = r => !placed.has(r.id) && !fHold(r.id) && !r.isSub;
      const add = (r, why) => { if (sl.ids.length >= cap || !ok(r)) return; put(sl, r.id); C.sgWhy[r.id] = why; };
      if (m === 12) {
        // 12月 グランプリ：A1・A2の年間獲得賞金の上位60人。F持ちは除く
        const curRate = r => (r.per && r.per.n >= HOT_MIN) ? rateOf(r.per) : -1;
        const cand = order.filter(r => ok(r) && aCls(r)).sort((a, b) => (yearPrize(b) - yearPrize(a)) || (curRate(b) - curRate(a)));
        cand.forEach((r, i) => add(r, `年間獲得賞金${i + 1}位`));
      } else sgList(C, order.filter(ok), m).forEach(([r, why]) => add(r, why));   // 6月 海神賞・9月 ダービー
      // A1・A2で届かないとき（F持ちが多いなど）は、級の高い順に補う
      for (const r of order) { if (sl.ids.length >= cap) break; add(r, '欠員の補充'); }   // 補充選手は入れない
    }
    spBig(C, slots, order, placed, put, C.sgWhy, fHold);   // マスターズ・女子の予選とG3・G1（09e_series.js）
    // 特別選出：G1にA2（当期18位以内）・G2にB1（当期24位以内）・G3にB2（期の後半、当期A2ボーダー以上）。1開催につき3人まで（G1はF持ちを除く）
    for (const g of ['G1', 'G2', 'G3']) {
      const sls = slots.filter(s => s.grade === g && !s.sp1); if (!sls.length) continue;
      const cand = hot[g].filter(r => !placed.has(r.id) && !rest.has(r.id) && !(g === 'G1' && fHold(r.id)) && part.includes(r));
      for (const sl of sls) for (const r of cand) { if (placed.has(r.id)) continue; if ((sl.sp || 0) >= SP_N) break; put(sl, r.id); sl.sp = (sl.sp || 0) + 1; }
    }
    // 残りを上から順に流し込む（F持ちはG1を飛ばす）。同じグレードの開催は1つの塊として埋めてから、中で抽選して分ける
    const groups = []; for (const sl of slots) { if (sl.grade === 'SG' || sl.sp1) continue; const g = groups.find(x => x.grade === sl.grade); if (g) g.sl.push(sl); else groups.push({ grade: sl.grade, sl: [sl] }); }
    for (const g of groups) {
      if (g.grade === '一般') { spGen(C, slots, part, placed, put, C.sgWhy); g.sl = g.sl.filter(s => !s.sp1); }   // 期内未勝利戦
      const cap = g.sl.length * 48, pre = g.sl.flatMap(s => s.ids), pick = [];
      for (const r of order) { if (pre.length + pick.length >= cap) break; if (placed.has(r.id) || (g.grade === 'G1' && fHold(r.id))) continue; pick.push(r.id); placed.add(r.id); }
      // F持ちしか残っていなければG1にも入れる
      for (const r of order) { if (pre.length + pick.length >= cap) break; if (!placed.has(r.id)) { pick.push(r.id); placed.add(r.id); } }
      const all = shuffle(pre.concat(pick));
      g.sl.forEach(s => { s.ids = []; });
      if (g.grade === '一般' && g.sl.length > 1) {
        dealLv(C, g.sl, all);   // 一般戦：各級の比率がある程度揃うように配る
      } else {
        // 例外で入った選手もそのグレードの塊の中で抽選
        all.forEach((id, i) => { g.sl[Math.floor(i / 48)].ids.push(id); });
      }
    }
    const genNames = shuffle(GEN.slice()), g3n = [G3N[(m - 1) * 2], G3N[(m - 1) * 2 + 1]];
    let gi = 0, g3i = 0; const bigUsed = {};
    C.calY ??= m === 1 && C.year > 1 ? C.year - 1 : C.year; const vy = C.year - C.calY;   // 場の持ち回り：calY＝表のとおりの年（前からのセーブは、いまの年＝次の1月からずれる）
    C.monthMeets = slots.map((mt, i) => {
      let name;
      if (mt.sp1 && SP_NAME[mt.sp1]) name = SP_NAME[mt.sp1];
      else if (mt.sp1 === 'lg3') name = `G3 レディースシリーズ${C.lady.b.length || mt.leg > 1 ? `第${mt.leg}戦` : ''}`;
      else if (mt.sp1 === 'rook') name = `一般 ルーキーシリーズ第${mt.leg}戦`;
      else if (mt.sp1 === 'lgen') name = `一般 レディースシリーズ${genNames[gi++]}`;
      else if (mt.grade === '一般') name = `一般 ${genNames[gi++]}`;
      else if (mt.grade === 'G3') name = `G3 ${g3n[g3i++]}企業杯`;
      else { const L = NAMES[mt.grade][m] || [mt.grade]; const k = bigUsed[mt.grade] = (bigUsed[mt.grade] ?? -1) + 1; name = L[k] || `${mt.grade} 波頭杯`; }
      const gp = mt.grade === 'SG' && m === 12;
      return { idx: i, ven: VN.of(i, m, vy), nt: VN.night(VN.of(i, m, vy), m, vy), grade: mt.grade, name, days: daysOf(mt.grade), ids: mt.ids, hasPlayer: mt.ids.includes(0), winner: null, playerRes: null, ...(mt.sp1 ? { sp: mt.sp1, leg: mt.leg } : {}), ...(gp ? { gp: true, serName: 'SG 波頭グランプリシリーズ' } : {}) };
    });
    C.restIds = [...rest];
    C.restNote = restNote;
    C.cur = null;
    C.trainYM = C.year * 100 + C.month; C.trainLeft = restNote === 'leave' ? 0 : 3; C.trainLog = [];   // 今月の休み（開催の間の3週間）。⑦d：産休・育休の月は訓練なし
    for (const mm of C.monthMeets) {
      const meet = mm.gp ? buildGP(C, mm) : buildMeet(C, mm);
      if (mm.hasPlayer) { C.cur = meet; snapMeet(C, meet); continue; }
      while (advance(C, meet)) {}            // CPUだけの開催は即決着
      summarize(C, mm, meet); poolBack(C, meet);
    }
    C.phase = C.cur ? 'meet' : 'rest';
    rvAlertSet(C);
    if (C.month === 1 && !C.sexVer && half.before(C)) sexHalf(C);   // 前のセーブ：年の変わり目に男女半々へ
  }

  // ---- 開催 ----
  // 予選の番組：1回分（全員1走ずつ）。節の中で同じ枠番に2度入らないよう、まだ入っていない枠番へ割り当てる
  //  （選手×枠番の二部マッチング。各枠番はレース数ぶんの席。前の回が全員違う枠なら必ず全員に割り当てられる）
  function makeRound(ids, used6, nRaces) {
    const rs = shuffle(ids.slice(0, nRaces * 6)), slots = [];
    for (let w = 0; w < 6; w++) for (let c = 0; c < nRaces; c++) slots.push(w);
    const order = shuffle(slots.map((_, i) => i)), owner = new Array(slots.length).fill(-1);
    const tryAssign = (ri, seen) => {
      for (const si of order) {
        if (seen[si] || used6[rs[ri]].has(slots[si])) continue;
        seen[si] = true;
        if (owner[si] < 0 || tryAssign(owner[si], seen)) { owner[si] = ri; return true; }
      }
      return false;
    };
    const got = new Array(rs.length).fill(-1);
    rs.forEach((_, ri) => { tryAssign(ri, new Array(slots.length).fill(false)); });
    owner.forEach((ri, si) => { if (ri >= 0) got[ri] = si; });
    // 万一割り当てられない選手がいたら、空いた席に入れる（枠番の重複はやむなし）
    const free = slots.map((_, si) => si).filter(si => owner[si] < 0);
    rs.forEach((_, ri) => { if (got[ri] < 0) { const si = free.shift(); got[ri] = si; owner[si] = ri; } });
    // 枠番ごとに並べて、各レースに1人ずつ
    const byW = [[], [], [], [], [], []];
    rs.forEach((id, ri) => byW[slots[got[ri]]].push(id));
    byW.forEach(a => shuffle(a));
    const races = [];
    for (let k = 0; k < nRaces; k++) { const lineup = byW.map(a => a[k]); lineup.forEach((id, w) => used6[id].add(w)); races.push(lineup); }
    return races;
  }
  // ドリーム戦の6人（2026-12-01 指定）
  //  SG：選出条件の上位6人（ids は選出の順に並んでいる）
  //  G1：出場選手の過去1年（直近12か月）の勝率上位6人／G2：過去半年（直近6か月）／G3：過去3か月（2026-12-01 G3も6日間に）
  //  ※今月は入らない（月末に m12 へ入る）。同率は 1着数 → 前期勝率 → 抽選。一般戦は4日間なのでドリーム戦なし
  const DREAM_MON = { G1: 12, G2: 6, G3: 3 };
  function pastN(r, n) {
    if (!r.m12) return pastYear(r);   // 古い保存データ（m12がまだない）は年間＋当期で代用
    const o = { pts: 0, n: 0, w1: 0 };
    if (r.m12) r.m12.slice(-n).forEach(x => { o.pts += x.pts || 0; o.n += x.n || 0; o.w1 += x.w1 || 0; });
    return o;
  }
  function pickDream(C, mm) {
    const ids = mm.ids, nm = DREAM_MON[mm.grade];
    if (!nm) return ids.slice(0, 6);
    const tie = new Map(ids.map(id => [id, rnd()]));
    const st = new Map(ids.map(id => { const r = C.racers[id], p = pastN(r, nm); return [id, { rate: p.n ? p.pts / p.n : 0, w1: p.w1, prev: r.prev ?? -1 }]; }));
    return ids.slice().sort((a, b) => { const x = st.get(a), y = st.get(b); return (y.rate - x.rate) || (y.w1 - x.w1) || (y.prev - x.prev) || (tie.get(a) - tie.get(b)); }).slice(0, 6);
  }
  // 当日2回走り：同じ日の2走は最低3レース空ける（レース番号の差が4以上）
  const GAP = 4;
  // 同じ日の間隔違反の数（予選の番組を組むとき用）。dream：ドリーム戦の6人（ドリーム戦が初戦。初日のほかのレースに入れたら大きな罰）
  function gapViol(races, dream) {
    const at = {}; let v = 0;
    for (const r of races) if (r.lineup) for (const id of r.lineup) { if (id == null) continue; const k = id + ':' + r.day; (at[k] = at[k] || []).push(r.rno); if (dream && r.day === 1 && r.kind !== 'ドリーム戦' && dream.has(id)) v += 100; }
    for (const k in at) { const a = at[k]; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (Math.abs(a[i] - a[j]) < GAP) v++; }
    return v;
  }
