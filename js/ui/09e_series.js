  // ---- 出場する選手が決まっている大会（2026-12-27 指定）----
  //  重賞の数は変えず、今ある枠（SCHED）の中身だけを置き換える。1開催48人
  //   mas ：4月のG1　マスターズチャンピオン。45歳以上、過去1年の勝率の上位48人
  //   lgen：2・4・7月の一般戦　レディースシリーズ（女子の予選）。G1と重ならない月に置く（4月のG1はマスターズ）。女子216人が年に2回ずつ走る（216×2÷48＝9開催）
  //         重なる月は、G2・G3より予選を優先する（2026-12-27 指定。SG・G1は予選より先）
  //         まだ走った回数の少ない選手から。同じなら、4月のマスターズに出られる45歳以上は2月に先に・4月は後に入れ、あとは抽選
  //   lg3 ：8月と10月のG3を1つずつ。予選の勝率の上位96人を、上から交互に2戦へ
  //   lg1 ：11月のG1　レディースチャンピオン。lg3 の各戦の24人ずつ＝準優勝戦に出た18人＋残りの選手から最終日までの勝率の上位6人
  //   lose：6月・12月の一般戦　期内未勝利戦。今期まだ優勝のないB級を、B2→B1、勝率の低い順、1着の少ない順に48人
  //  女子が少ない前のセーブ：予選の開催数は人数に合わせて減らす。104人（96人＋休みの分）に足りない年は lg3 を8月の1戦（上位48人）だけにして、11月はその成績順。48人もそろわなければ、ふつうの開催のまま
  const LADY_M = [2, 4, 7], LADY_N = 2;   // 予選の月と、1人の回数
  const MAS_AGE = 45, SPN = 48;
  const SP_NAME = { mas: 'G1 マスターズチャンピオン', lg1: 'G1 レディースチャンピオン', lose: '一般 期内未勝利戦' };
  // 過去1年の勝率順（30走以上を優先。ダービーと同じ）
  function pySort(list) {
    const P = new Map(list.map(r => [r.id, pastYear(r)])), q = r => { const p = P.get(r.id); return p.n ? p.pts / p.n : 0; };
    return list.slice().sort((a, b) => ((P.get(b.id).n >= PY_MIN) - (P.get(a.id).n >= PY_MIN)) || (q(b) - q(a)) || (P.get(b.id).w1 - P.get(a.id).w1));
  }
  // その年の女子の記録：s＝予選 { id: [開催数, 得点, 出走, 1着] }、b＝10月のG3へ回る選手、res＝G3の各戦の順位
  const ladyY = C => C.lady && C.lady.y === C.year ? C.lady : (C.lady = { y: C.year, s: {}, b: [], res: [] });
  const ladies = C => C.racers.filter(r => r.sex === 'f' && !r.isSub && !(C.ff && r.isPlayer));
  // 予選の順位：女子の一般戦だけの勝率 → 1着の数 → 過去1年の勝率。予選を走っていない選手は最後
  function ladyRank(C) {
    const S = ladyY(C).s, q = r => { const x = S[r.id]; return x && x[2] ? x[1] / x[2] : -1; }, w = r => (S[r.id] || [])[3] || 0;
    return pySort(ladies(C)).sort((a, b) => (q(b) - q(a)) || (w(b) - w(a))).map(r => r.id);
  }
  // F休みより女子の予選を優先する（2026-12-27 指定）：今月休むと年2回に届かない選手は、休みを翌月へ回す。残りの予選だけで届くなら、今月休む
  //  4月はマスターズに出るかもしれないので、45歳以上は残りの予選に数えない
  function ladyMust(C, id) {
    const r = C.racers[id]; if (!C.sexVer || r.sex !== 'f' || r.isSub || (C.ff && r.isPlayer) || !ladyGenN(C)) return false;
    const left = LADY_M.filter(m => m > C.month && !(m === 4 && ageOf(C, r) >= MAS_AGE)).length;
    return LADY_N - (ladyY(C).s[id] || [0])[0] > left;
  }
  // 今月の予選の開催数：1人2回ずつになる数を予選の月に分ける（216人なら 3開催ずつ）
  function ladyGenN(C) {
    const k = LADY_M.indexOf(C.month), T = Math.round(ladies(C).length * LADY_N / SPN);
    return k < 0 ? 0 : Math.floor(T / LADY_M.length) + (k < T % LADY_M.length ? 1 : 0);
  }
  // 開催が終わったとき：予選は成績を足す。G3は順位（準優勝戦に出た18人 → 残りは最終日までの勝率の順）を残す
  function ladyDone(C, mm, meet) {
    if ((mm.sp !== 'lgen' && mm.sp !== 'lg3') || mm.spDone) return;
    mm.spDone = 1; const L = ladyY(C);
    if (mm.sp === 'lgen') { for (const id of meet.ids) { const x = L.s[id], t = meetRate(meet, id); if (x && t) { x[1] += t.pts; x[2] += t.n; x[3] += meetWins(meet, id); } } return; }
    const st = standings(meet).map(s => s.id), semi = new Set(meet.races.filter(r => r.kind === '準優勝戦').flatMap(r => r.lineup)), q = id => { const t = meetRate(meet, id); return t ? t.rate : -1; };
    const rest = st.filter(id => !semi.has(id)).sort((a, b) => (q(b) - q(a)) || (meetWins(meet, b) - meetWins(meet, a)));
    L.res[mm.leg - 1] = [...st.filter(id => semi.has(id)), ...rest];
  }
  // ふつうの選出より先に入れる分（SGよりは後）
  function spBig(C, slots, part, placed, put, why, fHold) {
    if (!C.sexVer) return;   // 前のセーブは、次の1月に男女半々へ変えてから始める（08d の sexHalf）
    const m = C.month, ok = r => !r.isSub && !placed.has(r.id), free = f => part.filter(r => ok(r) && f(r));
    const fill = (sl, sp, ids, txt) => { sl.sp1 = sp; ids.slice(0, SPN).forEach(id => { put(sl, id); why[id] = txt(id); }); };
    const slot = g => slots.find(s => s.grade === g && !s.sp1), lady = r => r.sex === 'f';
    if (m === 4) {
      const L = pySort(free(r => ageOf(C, r) >= MAS_AGE && !fHold(r.id))).map(r => r.id);
      if (L.length >= SPN) fill(slot('G1'), 'mas', L, id => `${MAS_AGE}歳以上の過去1年の勝率${L.indexOf(id) + 1}位`);
    }
    const n = ladyGenN(C);
    if (n) {
      const S = ladyY(C).s, c = id => (S[id] || [0])[0], sr = id => (m === 7 ? 0 : m === 4 ? 1 : -1) * (ageOf(C, C.racers[id]) >= MAS_AGE), L = shuffle(free(lady).map(r => r.id)).sort((a, b) => (c(a) - c(b)) || (sr(a) - sr(b))), k = Math.min(n, Math.floor(L.length / SPN));
      const sls = slots.filter(s => s.grade === '一般').slice(0, k), ids = L.slice(0, k * SPN);
      sls.forEach(s => { s.sp1 = 'lgen'; }); dealLv(C, sls, ids);
      for (const id of ids) { placed.add(id); (S[id] || (S[id] = [0, 0, 0, 0]))[0]++; why[id] = `女子の予選（今年${S[id][0]}回目）${id === 0 && C.pRestHold ? '。F休みは来月に回る' : ''}`; }
    }
    if (m === 8 || m === 10) {
      const Y = ladyY(C), R = ladyRank(C).filter(id => !lvOn(C.racers[id], nowN(C))), here = new Set(free(lady).map(r => r.id));
      const go = (leg, first) => {   // first の選手を入れ、欠員は順位の高い順に（もう一方の戦に出る・出た選手は最後）
        const no = new Set(leg === 1 ? Y.b : Y.res[0] || []), ids = [...new Set([...first, ...R.filter(id => !no.has(id)), ...R])].filter(id => here.has(id));
        if (ids.length < SPN) { if (leg === 1) Y.b = []; return; }
        const sl = slot('G3'); sl.leg = leg; fill(sl, 'lg3', ids, id => `女子の${(Y.s[id] || [])[2] ? '予選' : '順位'}${R.indexOf(id) + 1}位`);
      };
      if (m === 8) {
        const two = R.length >= 2 * SPN + 8, top = R.slice(0, two ? 2 * SPN : SPN), a = top.filter(id => here.has(id));
        if (two) {
          const A = []; Y.b = top.filter(id => !here.has(id));   // 1・3・5…位が8月、2・4・6…位が10月。今月休みの選手は10月へ
          a.forEach((id, i) => { (A.length < SPN && (i % 2 === 0 || Y.b.length >= SPN) ? A : Y.b).push(id); });
          go(1, A);
        } else { Y.b = []; go(1, a); }
      } else if (Y.b.length) go(2, Y.b);
    }
    if (m === 11 && ladyY(C).res.length) {
      const W = ladyRank(C), here = new Set(free(lady).map(r => r.id)), R = ladyY(C).res, two = R.length > 1, L = [], txt = {};
      const add = (id, t) => { if (L.length < SPN && here.has(id) && !(id in txt)) { L.push(id); txt[id] = t; return true; } return false; };
      R.forEach((o, k) => { let n = 0; (o || []).forEach((id, i) => { if (n < (two ? SPN / 2 : SPN) && !fHold(id) && add(id, `女子G3${two ? ` 第${k + 1}戦` : ''}の${i < 18 ? '準優出' : '勝率上位'}`)) n++; }); });
      W.forEach(id => { if (!fHold(id)) add(id, '欠員の補充'); }); W.forEach(id => add(id, '欠員の補充'));   // F持ちは、ほかにいないときだけ
      if (L.length === SPN) fill(slot('G1'), 'lg1', L, id => txt[id]);
    }
  }
  // 期内未勝利戦：重賞に全員が入ったあと、残りから
  function spGen(C, slots, part, placed, put, why) {
    if (!C.sexVer || (C.month !== 6 && C.month !== 12)) return;
    const L = part.filter(r => !r.isSub && !placed.has(r.id) && (r.cls === 'B2' || r.cls === 'B1') && !r.per.v), tie = new Map(L.map(r => [r.id, rnd()]));
    if (L.length < SPN) return;
    L.sort((a, b) => ((a.cls === 'B1') - (b.cls === 'B1')) || (rateOf(a.per) - rateOf(b.per)) || (a.per.w1 - b.per.w1) || (tie.get(a.id) - tie.get(b.id)));
    const sl = slots.find(s => s.grade === '一般' && !s.sp1); sl.sp1 = 'lose';
    L.slice(0, SPN).forEach((r, i) => { put(sl, r.id); why[r.id] = `今期まだ優勝のないB級で、勝率の低い順に${i + 1}番目`; });
  }
  // 各級の比率がある程度揃うように配る。級の高い順に（級の中は並びの順で）、その級がいちばん少ない開催（空きのある開催）へ1人ずつ
  function dealLv(C, sls, all) {
    const lvOf = id => { const r = C.racers[id]; return { A1: 3, A2: 2, B1: 1, B2: 0 }[r.isSub ? r.subLv : r.cls] ?? 0; };
    for (const lv of [3, 2, 1, 0]) for (const id of all.filter(id => lvOf(id) === lv)) {
      const cnt = s => s.ids.filter(x => lvOf(x) === lv).length;
      let best = null; for (const s of shuffle(sls.filter(s => s.ids.length < SPN))) if (!best || cnt(s) < cnt(best) || (cnt(s) === cnt(best) && s.ids.length < best.ids.length)) best = s;
      best.ids.push(id);
    }
  }
