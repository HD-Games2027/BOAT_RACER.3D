  // ---- 経験値（年間版の成長）----
  const XP_KEYS = KY.AB5;
  // 節の始まりの能力を控える（節の分析で変化を出す）
  function snapMeet(C, meet) { if (!meet.ab0 && C.xp) meet.ab0 = { ...C.racers[0].ab }; }
  function initXP(C) {
    if (C.xp) return false;
    C.xp = Object.fromEntries(XP_KEYS.map(k => [k, 0]));
    C.yxp = Object.fromEntries(XP_KEYS.map(k => [k, 0]));
    const z = C.racers[0].ab.fav || 'in';
    C.cxp = [1, 2, 3, 4, 5, 6].map(c => KY.courseZone(c) === z ? 10 : 0);   // 最初に選んだ得意区分のコースは少し得意な状態から
    return true;
  }
  // グレードごとの出場選手の能力合計の目安（今の前期成績・賞金で斡旋を組んだ場合の平均）
  //  一般戦：上位48人以外／G3・G2：前期成績の上位48人／G1：A2以上の上位48人／SG：A2以上・賞金上位48人
  // 級ごと（今の級）のCPUの能力合計の平均
  // そのレースで実際に使う能力（あなたは補正なし）
  function raceAb(C, meet, id) {
    return { ...C.racers[id].ab };   // レース中の能力補正はしない
  }
  const a1Cap = C => { const me = C.racers && C.racers[0]; return C.plDec && me ? Math.min(AB_CAP, plCapAt(C, agT(C, me))) : AB_CAP; };   // A1平均（400）。50歳からは下がる（③）
  // 表彰の経験値：その年に経験値を得た能力の比率で配分（何も得ていなければ均等）

  // ---- 年間表彰（12月のSG終了後）----
  // 最優秀選手・優秀選手：優勝の格（SG→G1→G2→G3→一般の優勝数）で比べ、同じなら年間勝率
  // 最高勝率：年間出走が全選手の中央値以上の選手が対象／最多勝利：1着数／最多優勝：優勝数（同数は格の高い優勝が多い方→勝率）
  function awards(C) {
    const Y = C.year, GR = ['SG', 'G1', 'G2', 'G3', '一般'];
    const vs = (C.yrV || []).filter(x => x.y === Y);
    const list = C.racers.filter(r => !r.isSub).map(r => {
      const yr = r.yr || emptyPer(), wins = { SG: 0, G1: 0, G2: 0, G3: 0, '一般': 0 };
      vs.filter(x => x.id === r.id).forEach(x => { wins[x.g] = (wins[x.g] || 0) + 1; });
      return { id: r.id, name: r.name, cls: r.cls, n: yr.n, w1: yr.w1, w2: yr.w2, yu: yr.yu, v: yr.v, F: yr.F, rate: rateOf(yr), prize: yr.prize || 0, wins };
    });
    const byGrade = (a, b) => { for (const g of GR) if (b.wins[g] !== a.wins[g]) return b.wins[g] - a.wins[g]; return 0; };
    const mvpOrd = list.slice().sort((a, b) => byGrade(a, b) || (b.rate - a.rate) || (b.w1 - a.w1));
    const ns = list.map(x => x.n).filter(n => n > 0).sort((a, b) => a - b), minN = ns.length ? ns[Math.floor(ns.length / 2)] : 0;
    const rateOrd = list.filter(x => x.n >= minN && x.n > 0).sort((a, b) => (b.rate - a.rate) || (b.w1 - a.w1));
    const winOrd = list.slice().sort((a, b) => (b.w1 - a.w1) || (b.rate - a.rate));
    const vOrd = list.slice().sort((a, b) => (b.v - a.v) || byGrade(a, b) || (b.rate - a.rate));
    const mOrd = list.slice().sort((a, b) => (b.prize - a.prize) || (b.rate - a.rate));
    const top = (arr, k) => arr.slice(0, k).map(x => ({ ...x }));
    const A = { year: Y, minN, mvp: top(mvpOrd, 1)[0], yu: top(mvpOrd.slice(1), 2), rate: top(rateOrd, 1)[0], win: top(winOrd, 1)[0], v: top(vOrd, 1)[0], money: top(mOrd, 1)[0],
      ranks: { mvp: mvpOrd.findIndex(x => x.id === 0) + 1, money: mOrd.findIndex(x => x.id === 0) + 1, rate: list.slice().sort((a, b) => b.rate - a.rate).findIndex(x => x.id === 0) + 1 },
      me: list.find(x => x.id === 0), grand: vs.filter(x => x.g !== '一般').sort((a, b) => a.m - b.m || GR.indexOf(a.g) - GR.indexOf(b.g)), got: [], pts: 0 };
    const LBL = { mvp: '最優秀選手', yu: '優秀選手', rate: '最高勝率選手', win: '最多勝利選手', v: '最多優勝選手', money: '最多賞金獲得選手' };
    if (A.mvp && A.mvp.id === 0) A.got.push('mvp');
    if (A.yu.some(x => x.id === 0)) A.got.push('yu');
    for (const k of ['rate', 'win', 'v', 'money']) if (A[k] && A[k].id === 0 && (k !== 'v' || A[k].v > 0) && (k !== 'win' || A[k].w1 > 0)) A.got.push(k);
    A.pts = 0;   // 表彰の能力ポイントはなし（2026-11-21）
    A.gotL = A.got.map(k => LBL[k]);
    A.xp = null; if (A.pts) C.bonusPts = (C.bonusPts || 0) + A.pts;   // 表彰ポイントは成績ポイントとして（能力調整でどの能力にも使える）
    C.awardLog = C.awardLog || [];
    C.awardLog.push({ year: Y, got: A.gotL, mvp: A.mvp ? A.mvp.name : '', ...(A.got.length ? { me: [Math.round(A.me.rate * 100) / 100, A.me.w1, A.me.v, Math.round(A.me.prize)] } : {}) });
    return A;
  }
  // 表彰画面を閉じて後期の級別審査へ（年間の集計はここでリセット）
  function closeAward(C) {
    if (C.phase !== 'award') return;
    C.awardPtsNote = 0;
    C.award = null;
    C.lifePrize = (C.lifePrize || 0) + ((C.racers[0].yr && C.racers[0].yr.prize) || 0);   // 生涯獲得賞金（エンディング用）
    for (const r of C.racers) r.yr = emptyPer();
    C.yrV = (C.yrV || []).filter(x => x.y > C.year);
    C.yxp = Object.fromEntries(XP_KEYS.map(k => [k, 0]));
    C.phase = 'review';
  }

  // ---- 級別審査（半年ごと） ----
  const byRate = (a, b) => (rateOf(b.per) - rateOf(a.per)) || (b.per.w1 - a.per.w1) || ((b.prev ?? 0) - (a.prev ?? 0));   // 期の勝率→1着数→前期勝率の順
  function review(C) {
    const arr = C.racers.filter(r => !r.isSub && !(C.ff && r.isPlayer)).sort(byRate);   // ⑦c1：早送り中のあなたは審査に入れない
    const before = {}; C.racers.forEach(r => { before[r.id] = r.cls; });
    arr.forEach((r, i) => { r.rankP = i + 1; });
    // ジャンプアップあり：上の級から順に、勝率の順で枠を埋める（昇級・降級とも何段でも）
    // 事故率が0.70を超えたら勝率に関係なくB2（級の枠からも外す）
    const accd = new Set(arr.filter(r => accBad(r.per)).map(r => r.id));
    const lvd = new Set(arr.filter(r => lvOn(r, nowN(C))).map(r => r.id)); lvd.forEach(id => accd.add(id));   // ⑦d：産休・育休中は強制B2（級の枠から外す）
    const left = arr.filter(r => !accd.has(r.id));
    for (const [c, q] of [['A1', QUOTA.A1], ['A2', QUOTA.A2], ['B1', QUOTA.B1]]) {
      let n = 0;
      for (let i = 0; i < left.length && n < q; i++) {
        const r = left[i];
        r.cls = c; left.splice(i, 1); i--; n++;
      }
    }
    left.forEach(r => { r.cls = 'B2'; });
    arr.forEach(r => { if (accd.has(r.id)) r.cls = 'B2'; });
    const me = C.racers[0];
    let gain = 0; const gained = [];
    const lvl = { B2: 0, B1: 1, A2: 2, A1: 3 };
    // 昇級の能力ポイント：過去最高の級からの差 d 段で、通常分 5×d、ジャンプアップのボーナス 5×(d−1)
    //  B2→B1・B1→A2・A2→A1 +5／B2→A2・B1→A1 +10＋5／B2→A1 +15＋10。過去最高の級以下へ上がり直してももらえない
    const best = Math.max(lvl[before[0]], ...['B1', 'A2', 'A1'].filter(c => C.got[c]).map(c => lvl[c]));
    const d = lvl[me.cls] - best;
    C.gainN = 0; C.gainB = 0;
    if (d > 0) {
      C.gainN = 5 * d; C.gainB = 5 * (d - 1); gain = C.gainN + C.gainB;
      gained.push(`${before[0]}→${me.cls}`); if (C.gainB) gained.push('ジャンプアップ');
    }
    for (const c of ['B1', 'A2', 'A1']) if (lvl[me.cls] >= lvl[c]) C.got[c] = true;
    const rows = arr.map(r => ({ id: r.id, name: r.name, from: before[r.id], to: r.cls, rate: Math.round(rateOf(r.per) * 100) / 100, n: r.per.n, w1: r.per.w1, v: r.per.v, F: r.per.F || 0, acc: accOf(r.per), accB2: accd.has(r.id) && !lvd.has(r.id), lvB2: lvd.has(r.id) }));
    C.review = { year: C.year, half: C.month === 6 ? '前期' : '後期', rvTalk: rvIds(C).length ? rvTalkTerm(C, before) : null, rows, me: { from: before[0], to: me.cls, rank: me.rankP, rate: rateOf(me.per), n: me.per.n, w1: me.per.w1, v: me.per.v, yu: me.per.yu, F: me.per.F || 0, ap: accPt(me.per), acc: accOf(me.per), accB2: accd.has(0) && !lvd.has(0), lvB2: lvd.has(0), prize: me.per.prize || 0 }, gain, gained, gainN: C.gainN || 0, gainB: C.gainB || 0, accN: accd.size - lvd.size, lvN: lvd.size };
    msGradA1(C);   // A1に上がったら師匠を卒業（引退の判定より前：同じ年末なら「卒業した弟子に見送られて」の引退になる）
    // 引退（③ 2026-12-03）：55歳の年の12月のあと（定年）だけ。成績では引退しない。入れ替えは審査画面を閉じたとき
    if (C.month === 12) { const M = msR(C);
      const ret = arr.filter(r => !r.isPlayer && !r.isSub && ageOf(C, r) >= 55).sort((a, b) => a.rankP - b.rankP);   // ⑦c1：ライバルも55歳で定年（代替わり・早送りのため）
      if (M && ret.includes(M)) C.review.msRet = { id: M.id, name: M.name, cls: M.cls, age: msAge(C), grad: !!C.ms.grad, text: msText(C, msLines(C)[C.ms.grad ? 'retG' : 'retN']) };
      C.review.retire = { ids: ret.map(r => r.id), rows: ret.map(r => ({ id: r.id, name: r.name, cls: r.cls, age: ageOf(C, r), rank: r.rankP, rate: Math.round(rateOf(r.per) * 100) / 100, n: r.per.n, sum: abSum(r.ab), v: lifeV(r) })), tot: rkBase(C.year + 1) };
      C.review.retire.promo = promoPlan(C, C.review.retire.ids);   // 空いた枠は下の級の上位から繰り上げ
      if (!C.ff && ageOf(C, C.racers[0]) >= 55) C.review.plEnd = true; }   // あなたの定年（エンディング）
    subAvg(C);   // 補助の選手：級の平均に合わせる（③）
    if (!C.ff) C.reviews.push({ year: C.year, half: C.review.half, from: before[0], to: me.cls, rank: me.rankP, rate: rateOf(me.per), n: me.per.n, v: me.per.v });
    // 昇級の能力ポイントはなし（2026-11-21：成長は経験値だけ）。表示用に gain は残す   // 昇級の能力ポイントは、毎月の能力調整でまとめて振る（審査画面では振らない）
    for (const r of C.racers) {
      const y = r.yr || (r.yr = emptyPer()); for (const k in r.per) y[k] = (y[k] || 0) + r.per[k];   // 年間成績（年間表彰用）
      r.prev = r.per.n ? Math.round(rateOf(r.per) * 100) / 100 : (r.prev ?? 0) * 0.9; r.per = emptyPer(); r.mk = emptyPer();
    }
  }
  // 審査画面を閉じて次の月へ
  function afterReview(C) {
    if (C.phase !== 'review') return;
    C.revAlloc = {};   // 審査で振ったポイントはここで確定（戻せなくなる）
    if (C.month === 12 && C.review && C.review.plEnd && !C.genSw && !C.ff) { C.ending = lifeSum(C); if (C.endFF) { const me = C.racers[0]; C.ending.y = C.endFF; C.ending.years = C.endFF - (me.dy ?? 1) + 1; C.ending.age = C.endFF - me.b; } if (C.gen && C.gen.length) C.ending.gen = C.gen.map(g => ({ n: g.n, name: g.name, to: g.to, sum: g.sum })); C.review = null; C.phase = 'end'; return; }   // 55歳の年の12月のあと：生涯成績を出してエンディング（③。⑦ができるまでは必ず）
    if (C.month === 12 && C.review && C.review.msRet && C.ms) C.ms.ret = { y: C.year, grad: !!C.ms.grad };   // 師匠の引退（枠には新人が入る）
    if (C.month === 12 && C.review && C.review.retire) retireDebut(C, C.review.retire);
    if (C.month === 12) pruneLogs(C);   // 生涯保存の選手以外は、レースの明細を今年と前の年だけに（2026-12-02 ②）
    C.review = null; C.awardPtsNote = 0;
    const sw = C.genSw; delete C.genSw;
    if (C.month === 12) { C.year++; C.month = 1; } else C.month++;
    if (sw && genSwitch(C)) { startGrad(C); return; }   // ⑦c1：子供に切り替え（デビューの年なら卒業記念から）
    startMonth(C);
  }
  // 定年で空いた枠の繰り上げ（2026-12-03）：A1の空き→A2の上位、A2の空き（繰り上げ分も）→B1の上位、B1の空き→B2の上位。新人はB2の一番下
  //  順位は後期の級別審査の順位（rankP）。引退する選手・補助は除く
  function promoPlan(C, retIds) {
    const out = new Set(retIds), vac = { A1: 0, A2: 0, B1: 0, B2: 0 }, cls = {};
    for (const id of retIds) { const r = C.racers[id]; if (r && vac[r.cls] != null) vac[r.cls]++; }
    for (const r of C.racers) if (r && !r.isSub) cls[r.id] = r.cls;
    const list = [];
    for (const [up, lo] of [['A1', 'A2'], ['A2', 'B1'], ['B1', 'B2']]) {
      const n = vac[up]; if (!n) continue;
      const cand = C.racers.filter(r => r && !r.isSub && !out.has(r.id) && cls[r.id] === lo && !lvOn(r, nowN(C))).sort((a, b) => (a.rankP ?? 9999) - (b.rankP ?? 9999)).slice(0, n);
      for (const r of cand) { cls[r.id] = up; list.push({ id: r.id, name: r.name, from: lo, to: up, rank: r.rankP ?? null }); }
      vac[up] -= cand.length; vac[lo] += cand.length;
    }
    return list;
  }
  function promoApply(C, list) {
    const LVn = { B2: 0, B1: 1, A2: 2, A1: 3 };
    for (const x of list) { const r = C.racers[x.id]; if (!r || r.isSub || r.cls !== x.from) continue; r.cls = x.to;
      if (r.isPlayer) for (const c of ['B1', 'A2', 'A1']) if (LVn[r.cls] >= LVn[c]) C.got[c] = true; }
  }
  // 優勝の合計（通算）
  const lifeV = r => r && r.lt && r.lt.v ? Object.values(r.lt.v).reduce((a, b) => a + b, 0) : 0;
  // 引退した選手の枠（id はそのまま）に新人を入れる。級はB2、前期勝率0、成績・F待ちは消す
  //  ③：能力タイプ12種（tt×pt）を1人ずつ、女性6人。初期能力 200＋5×(年−1)、成長上限 capOfY、どちらも±5%
  function retireDebut(C, R) {
    const rng = KY.mulberry32((rnd() * 4294967296) >>> 0), used = new Set(C.racers.map(r => r.name)), y = C.year + 1;
    let reg = Math.max(5400, ...C.racers.map(r => r.regNo || 0)) + 1 + Math.floor(rnd() * 20);
    const out = [], inn = [], ids = R.ids.filter(id => { const o = C.racers[id]; return o && !o.isPlayer && !o.isSub; });
    for (const id of ids) { const o = C.racers[id]; if (o.oPl && C.gen && C.gen[o.oPl - 1]) C.gen[o.oPl - 1].obj = o; }   // 元のあなたの記録は残す
    { const W = C.love && C.love.wed; if (W && W.id != null && !W.sp && ids.includes(W.id)) { const o = C.racers[W.id]; W.sp = { name: o.name, sex: o.sex, tt: o.tt, pt: o.pt, rv: o.rv, rvd: o.rvd, ab: { style: o.ab.style, ftac: o.ab.ftac, prop: o.ab.prop, maint: o.ab.maint } }; } }   // 結婚相手が定年：甥姪の型のために控える
    promoApply(C, R.promo || promoPlan(C, ids));   // 先に繰り上げ（新人の入る枠はB2）
    // ⑦c1：子供・二世・甥姪は決まった枠。残りは型が重ならないように、女性は全部で6人
    const fx = genFixed(C, y).slice(0, ids.length), nF = Math.max(0, COHORT_F - fx.filter(F => F.sex === 'f').length);
    const sl = fx.concat(rookieSlots(rng, ids.length - fx.length, nF, fx.map(F => [F.tt, F.pt])));
    const fam = [];
    ids.forEach((id, i) => { const old = C.racers[id];
      out.push(old.name);
      const ex = { yr: emptyPer(), rookie: y, regNo: reg++ };
      const r = sl[i].kind ? genMake(C, rng, used, id, y, sl[i], ex) : makeRookie(rng, used, id, y, sl[i].tt, sl[i].pt, sl[i].sex, ex);
      if (sl[i].kind) fam.push({ name: r.name, kind: sl[i].kind, par: sl[i].par ? (sl[i].kind === 'neph' ? `${sl[i].sur}家（${sl[i].par.name}の実家）` : sl[i].par.name) : null });
      r.prev = null;   // 前期勝率なし＝斡旋の並びでB2の一番下
      C.racers[id] = r; inn.push(r.name); });
    for (const r of C.racers) if (r && r.isSub) r.b++;   // 補助の選手は年を取らない（生まれ年も1つずらす）
    C.fQueue = (C.fQueue || []).filter(id => !R.ids.includes(id));
    C.rookies = { y, tot: R.tot, out, inn, fam, promo: (R.promo || []).map(x => ({ name: x.name, from: x.from, to: x.to })) };
    (C.rookieLog = C.rookieLog || []).push({ y, tot: R.tot, n: inn.length });
  }
  // 毎月の能力調整：経験値で伸びた能力は、初期値を下限に下げられる（下げた分は振り直しポイントになる）。
  // 上げるときは振り直しポイント→その能力にたまった経験値の順に使う（経験値はその能力にしか使えない）。合計はA1平均を超えない
