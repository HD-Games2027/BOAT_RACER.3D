  // ---- グランプリ（12月のSG）：年間獲得賞金の1〜18位がグランプリ、19〜60位がグランプリシリーズ（同じ場・6日間） ----
  //  実際の方式にならう：
  //   トライアル1st（初日・2日目の11R・12R）：賞金7〜18位の12人が2走。初日の枠番は賞金順位で固定、2日目は前日の着順でA組・B組（枠番は抽選）
  //     得点率1〜6位が2ndへ、7〜12位（1st敗退）は3日目からシリーズへ
  //   トライアル2nd（3〜5日目の11R・12R）：賞金1〜6位＋1st勝ち上がり6人が3走。3日目は1〜3号艇が賞金上位、4〜6号艇が1st勝ち上がり。4・5日目はA組・B組（枠番は抽選）
  //     得点率1〜6位が優勝戦（最終日12R、枠番は得点率順）、7〜12位は順位決定戦（最終日10R）
  //   賞金1〜6位の6人には、2連対率の上位6機のモーターを抽選で割り当てる
  //   シリーズ：予選は1〜4日目（初日・2日目は30人で各日2走、3・4日目は1st敗退の6人を加えた36人）、5日目に準優勝戦（8〜10R）、最終日11Rが優勝戦
  //   得点は予選と同じ（1着10・8・6・4・2・6着1）。同じ日の2走は3レース空ける決まりはそのまま
  const GP_N = 18;
  const gpFin = (meet, sect) => meet.races.find(r => r.kind === '優勝戦' && r.sect === sect);
  // 席の割り振り（シリーズの予選・5日目の一般戦）：cnt＝その日に走る回数。同じレースに同じ選手なし・同じ日の2走は3レース空ける・枠番がなるべく重ならない
  function packSeats(meet, races, cnt, tries = 0) {
    const seats = []; for (const id in cnt) for (let k = 0; k < cnt[id]; k++) seats.push(+id);
    shuffle(seats); races.forEach((r, i) => { r.lineup = seats.slice(i * 6, i * 6 + 6); });
    const hist = {}; for (const r of meet.races) if (!races.includes(r) && r.lineup && r.sect === 'ser' && r.kind === '予選') r.lineup.forEach((id, w) => { (hist[id] = hist[id] || [0, 0, 0, 0, 0, 0])[w]++; });
    const day = races[0].day, other = {};
    for (const r of meet.races) if (r.day === day && !races.includes(r) && r.lineup) r.lineup.forEach(id => { (other[id] = other[id] || []).push(r.rno); });
    const cost = () => {
      let c = 0; const at = {}, fw = {};
      for (const r of races) { const seen = new Set(); r.lineup.forEach((id, w) => { if (seen.has(id)) c += 100; seen.add(id); (at[id] = at[id] || (other[id] ? other[id].slice() : [])).push(r.rno); (fw[id] = fw[id] || (hist[id] ? hist[id].slice() : [0, 0, 0, 0, 0, 0]))[w]++; }); }
      for (const id in at) { const a = at[id]; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (Math.abs(a[i] - a[j]) < GAP) c += 1000; }
      for (const id in fw) for (const n of fw[id]) if (n > 1) c += 3 * (n - 1);
      return c;
    };
    const N = races.length * 6;
    let c = cost();
    if (seats.length === N) {   // 差分で数える（2026-12-08 最適化。全体を数え直すのと結果は同じ）
      const at = new Map(), fw = new Map();
      for (const r of races) r.lineup.forEach((id, w) => { if (!at.has(id)) { at.set(id, other[id] ? other[id].slice() : []); fw.set(id, hist[id] ? hist[id].slice() : [0, 0, 0, 0, 0, 0]); } at.get(id).push(r.rno); fw.get(id)[w]++; });
      const idC = id => { let n = slotPairs(at.get(id)) * 1000; for (const v of fw.get(id)) if (v > 1) n += 3 * (v - 1); return n; };
      const mv = (id, r0, r1, w0, w1) => { const a = at.get(id), f = fw.get(id); a[a.indexOf(r0)] = r1; f[w0]--; f[w1]++; };
      for (let it = 0; it < 25000 && c > 0; it++) {
        const x = Math.floor(rnd() * N), y = Math.floor(rnd() * N); if (x === y) continue;
        const ra = races[Math.floor(x / 6)], rb = races[Math.floor(y / 6)], A = ra.lineup, B = rb.lineup, i = x % 6, j = y % 6, p = A[i], q = B[j];
        if (p === q) continue;   // 同じ選手どうしは何も変わらない
        const c0 = idC(p) + idC(q) + (dupN(A) + dupN(B)) * 100;
        A[i] = q; B[j] = p; mv(p, ra.rno, rb.rno, i, j); mv(q, rb.rno, ra.rno, j, i);
        const nc = c - c0 + idC(p) + idC(q) + (dupN(A) + dupN(B)) * 100;
        if (nc <= c) c = nc; else { A[i] = p; B[j] = q; mv(p, rb.rno, ra.rno, j, i); mv(q, ra.rno, rb.rno, i, j); }
      }
    } else for (let it = 0; it < 25000 && c > 0; it++) {
      const x = Math.floor(rnd() * N), y = Math.floor(rnd() * N); if (x === y) continue;
      const A = races[Math.floor(x / 6)].lineup, B = races[Math.floor(y / 6)].lineup, i = x % 6, j = y % 6;
      [A[i], B[j]] = [B[j], A[i]];
      const nc = cost(); if (nc <= c) c = nc; else [A[i], B[j]] = [B[j], A[i]];
    }
    if (c >= 100 && tries < 6) return packSeats(meet, races, cnt, tries + 1);
    return c;
  }
  // その日の走る回数：fix（各1走）を先に、残りの席を others へ1走ずつ→これまでの走数が少ない順に2走目（1日2走まで）
  function serCnt(others, fix, seats, two, tot) {
    const cnt = {}; fix.forEach(id => { cnt[id] = 1; }); Object.keys(two).forEach(id => { cnt[id] = two[id]; });
    let left = seats - Object.values(cnt).reduce((a, b) => a + b, 0);
    const ord = shuffle(others.slice()).sort((a, b) => (tot[a] || 0) - (tot[b] || 0));
    for (const id of ord) if (left > 0) { cnt[id] = 1; left--; }
    for (const id of ord) if (left > 0) { cnt[id]++; left--; }
    for (const id in cnt) tot[id] = (tot[id] || 0) + cnt[id];
    return cnt;
  }
  function buildGP(C, mm) {
    // 賞金順位（同額は斡旋の並び）
    const pos = new Map(mm.ids.map((id, i) => [id, i]));
    const ids = mm.ids.slice().sort((a, b) => (yearPrize(C.racers[b]) - yearPrize(C.racers[a])) || (pos.get(a) - pos.get(b)));
    const gpIds = ids.slice(0, GP_N);
    // シリーズは賞金19〜60位の42人（2026-11-24：実際どおり。補充選手は入れない）。3日目から1st敗退の6人が加わって48人体制
    //  古いセーブ（斡旋が48人のまま）は、従来どおり補充選手12人を足して42人にする
    const freeSub = (C.subIds || []).filter(id => !(C.subIn || []).includes(id) && !(C.gpSubs || []).includes(id) && !mm.ids.includes(id));
    const subs = mm.ids.length >= GP_N + 42 ? [] : ['A1', 'A2', 'B1'].flatMap(lv => freeSub.filter(id => C.racers[id].subLv === lv)).slice(0, GP_N + 42 - mm.ids.length);   // モーターは1場60機
    const ser = ids.slice(GP_N).concat(subs); ids.push(...subs);
    const ven = mm.ven ?? VN.of0(mm.idx, C.month), P = venuePool(C, ven), nos = shuffle(Object.keys(P.m).map(Number)).slice(0, ids.length);
    // モーター：グランプリの18人は実績（2連対率。まだ走っていない機は当初評価で後ろ）の上位18機から抽選
    //  2ndから出る賞金1〜6位は上位1〜6機、トライアル1stの12人は7〜18機、シリーズ（控えを含む）は残りから
    const q = no => { const e = P.rec[no]; return e && e.n > 0 ? e.t2 / e.n + e.n * 1e-6 : -1 + (P.init[no] || 0) / 1000; };
    const rk = nos.slice().sort((a, b) => q(b) - q(a));
    const seedNos = shuffle(rk.slice(0, 6)), firstNos = shuffle(rk.slice(6, GP_N)), restNos = shuffle(rk.slice(GP_N));
    const motors = {};
    ids.forEach(id => { const k = gpIds.indexOf(id), no = k >= 0 && k < 6 ? seedNos[k] : k >= 6 ? firstNos[k - 6] : restNos.pop(); motors[id] = { motor: { ...P.m[no] }, m0: { ...P.m[no] }, motorNo: no, ...tkOf(P, no) }; });
    const conds = Array.from({ length: 6 }, () => KY.makeCond(rnd)); for (const c of conds) c.hard = KY.venueHard(ven);
    const races = [];
    const add = (day, rno, kind, lineup, sect) => races.push({ day, rno, kind, lineup, res: null, sect });
    const g = k => gpIds[k - 1];
    for (let d = 1; d <= 6; d++) {
      if (d <= 4) for (let r = 1; r <= 10; r++) add(d, r, '予選', null, 'ser');
      if (d === 5) { (subs.length >= 6 ? [1, 2, 3, 4, 5, 6, 7] : [1, 2, 3, 5, 6, 7]).forEach(r => add(5, r, '一般戦', null, 'ser')); [8, 9, 10].forEach(r => add(5, r, '準優勝戦', null, 'ser')); }
      if (d === 6) { for (let r = 1; r <= 9; r++) add(6, r, '一般戦', null, 'ser'); add(6, 10, '順位決定戦', null, 'gp'); add(6, 11, '優勝戦', null, 'ser'); add(6, 12, '優勝戦', null, 'gp'); }
      if (d === 1) { add(1, 11, 'トライアル1st', [8, 9, 12, 13, 16, 17].map(g), 'gp'); add(1, 12, 'トライアル1st', [7, 10, 11, 14, 15, 18].map(g), 'gp'); }
      if (d === 2) { add(2, 11, 'トライアル1st', null, 'gp'); add(2, 12, 'トライアル1st', null, 'gp'); }
      if (d >= 3 && d <= 5) { add(d, 11, 'トライアル2nd', null, 'gp'); add(d, 12, 'トライアル2nd', null, 'gp'); }
    }
    races.sort((a, b) => (a.day - b.day) || (a.rno - b.rno));
    races.forEach((r, i) => { r.id = i; });
    const mv = ids.map(id => mAvg(motors[id].motor));
    const meet = { idx: mm.idx, venue: ven, nt: mm.nt, vYear: C.year, grade: mm.grade, name: mm.name, serName: mm.serName, gp: true, gpIds, subs, ser: ser.slice(), ser0: ser.slice(), days: 6, ids, motors, conds, races, drawn: !mm.hasPlayer, done: false, fillers: {}, mAce: Math.max(...mv), mWorst: Math.min(...mv) };
    // 賞金1〜6位は初日・2日目を丸ごと調整に使える。CPUは整備をレース4回分（1日2回分）先に済ませておく（あなたは当日の予定表で選ぶ）
    for (const id of gpIds.slice(0, 6)) if (id !== 0) for (let k = 0; k < 4; k++) maintain(C, meet, id);
    // シリーズの初日・2日目の予選（10R×6＝60席）：予備選手も含めた42人に同じように配る（2日間で走る数がそろうように）
    const tot = {};
    for (const d of [1, 2]) packSeats(meet, races.filter(r => r.day === d && r.kind === '予選'), serCnt(ser.slice(), [], 60, {}, tot));
    return meet;
  }
  // トライアルの順位：得点率→上位着順の数→賞金順位。F・Lは除外（最下位扱い）
  function gpStand(meet, kind) {
    const ids = kind === 'トライアル1st' ? meet.gpIds.slice(6) : (meet.s2Ids || meet.gpIds.slice(0, 6));
    const st = {}; ids.forEach(id => { st[id] = { id, pts: 0, n: 0, rides: [], out: false }; });
    for (const r of meet.races) {
      if (r.kind !== kind || !r.res || r.res.skip || !r.lineup) continue;
      r.lineup.forEach(id => { const s = st[id]; if (!s) return; const f = r.res.flags[id], pl = r.res.order.indexOf(id); s.n++; KY.foulCut(s, r.res, id);
        if (f || pl < 0) { s.rides.push(f || '欠'); if (f === 'F' || f === 'L') s.out = true; } else { s.pts += SER_PTS[pl]; s.rides.push(pl + 1); } });
    }
    const arr = Object.values(st); arr.forEach(s => { s.rate = s.n ? s.pts / s.n : 0; });
    const rk = new Map(meet.gpIds.map((id, i) => [id, i]));
    const byPl = (a, b) => { for (let k = 1; k <= 6; k++) { const d = b.rides.filter(x => x === k).length - a.rides.filter(x => x === k).length; if (d) return d; } return 0; };
    return arr.sort((a, b) => (a.out - b.out) || rateCmp(a, b) || byPl(a, b) || (rk.get(a.id) - rk.get(b.id)));
  }
  // 前日の11R・12R → A組（11Rの1・3・5着＋12Rの2・4・6着）・B組（残り）。事故・欠場は着順の後ろ。枠番は抽選
  function gpAB(prev) {
    const ord = r => { const o = r.res.order.slice(); r.lineup.forEach(id => { if (!o.includes(id)) o.push(id); }); return o; };
    const a = ord(prev[0]), b = ord(prev[1]);
    return [shuffle([a[0], a[2], a[4], b[1], b[3], b[5]].filter(x => x != null)), shuffle([a[1], a[3], a[5], b[0], b[2], b[4]].filter(x => x != null))];
  }
  const dayRaces = (meet, d, k) => meet.races.filter(r => r.day === d && r.kind === k).sort((a, b) => a.rno - b.rno), allRun = rs => rs.length > 0 && rs.every(r => r.res);
  // トライアルの番組（チャレンジのグランプリと共通）。1st が終わったときだけ、7〜12位の6人を返す
  function fillTrials(meet) {
    let lose = null;
    const next = (d, k) => { const p = dayRaces(meet, d - 1, k), c = dayRaces(meet, d, k); if (!c[0].lineup && allRun(p)) [c[0].lineup, c[1].lineup] = gpAB(p); };
    next(2, 'トライアル1st');
    // 1st 終了：上位6人は2ndへ
    if (!meet.s2Ids && allRun(meet.races.filter(r => r.kind === 'トライアル1st'))) {
      const st = gpStand(meet, 'トライアル1st').map(x => x.id), adv = st.slice(0, 6), s = meet.gpIds, c = dayRaces(meet, 3, 'トライアル2nd');
      meet.adv1 = adv; meet.s2Ids = s.slice(0, 6).concat(adv); lose = st.slice(6);
      c[0].lineup = [s[1], s[2], s[5], adv[0], adv[3], adv[4]];   // 3日目11R：賞金2・3・6位＋1st 1・4・5位
      c[1].lineup = [s[0], s[3], s[4], adv[1], adv[2], adv[5]];   // 3日目12R：賞金1・4・5位＋1st 2・3・6位
    }
    next(4, 'トライアル2nd'); next(5, 'トライアル2nd');
    return lose;
  }
  // 準優勝戦3つの番組：予選の上位18人（予備選手も勝ち上がれる）。戻り値＝その18人
  function fillSemis(meet, semis) {
    const top = standings(meet).filter(s => !s.out).slice(0, 18).map(s => s.id);
    semis.forEach((r, k) => { r.lineup = top.filter((id, i) => 2 - (i % 3) === k); });
    return top;
  }
  function fillGP(meet) {
    const RS = (d, k) => dayRaces(meet, d, k), done = allRun, lose = fillTrials(meet);
    if (lose) {   // 1st の7〜12位は、3日目からシリーズへ
      meet.lose1 = lose; meet.ser = meet.ser0.concat(lose);
      // シリーズ3・4日目の予選：1st敗退の6人は各日2走、残りの席をもとの42人（予備選手を含む）へ（これまでの走数が少ない順に2走目）
      const orig = meet.ser0.slice(), subs = [], tot = {};
      for (const r of meet.races) if (r.kind === '予選' && r.lineup && r.day <= 2) r.lineup.forEach(id => { tot[id] = (tot[id] || 0) + 1; });
      const two = Object.fromEntries(lose.map(id => [id, 2]));
      packSeats(meet, RS(3, '予選'), serCnt(orig, subs, 60, two, tot)); packSeats(meet, RS(4, '予選'), serCnt(orig, subs, 60, two, tot));
    }
    // 2nd 終了：1〜6位が優勝戦（枠番は得点率順）、7〜12位が順位決定戦
    { const f = gpFin(meet, 'gp'), j = RS(6, '順位決定戦')[0];
      if (!f.lineup && done(meet.races.filter(r => r.kind === 'トライアル2nd'))) { const st = gpStand(meet, 'トライアル2nd'); f.lineup = st.slice(0, 6).map(s => s.id); j.lineup = st.slice(6, 12).map(s => s.id); } }
    // シリーズ：予選が終わったら準優勝戦（上位18人）と5日目の一般戦（残りの選手が2走ずつ）
    const semis = RS(5, '準優勝戦'), sfin = gpFin(meet, 'ser');
    if (!semis[0].lineup && done(meet.races.filter(r => r.kind === '予選'))) {
      const top = fillSemis(meet, semis);
      const rest = meet.ser.filter(id => !top.includes(id)), gen = RS(5, '一般戦'), S = gen.length * 6, cnt = {};
      // 席の数に合わせて回数を配る（成績の悪い順に多く）。同じ日の2走は3レース空けるので1人2走まで
      const worst = meetRateWorst(meet, top);
      rest.forEach(id => { cnt[id] = 0; });
      for (let left = S, k = 0; left > 0 && k < 4; k++) for (const id of worst) { if (left <= 0) break; if (cnt[id] < 2) { cnt[id]++; left--; } }
      const used = Object.values(cnt).reduce((a, b) => a + b, 0);
      // 人数が足りずに埋まらないレースは行わない
      const nRace = Math.floor(used / 6); gen.slice(nRace).forEach(r => { r.lineup = []; });
      if (used % 6) { let cut = used % 6; for (const id of worst.slice().reverse()) { if (!cut) break; if (cnt[id] > 0) { cnt[id]--; cut--; } } }
      const one = Object.keys(cnt).filter(id => cnt[id] === 1).map(Number), two = shuffle(Object.keys(cnt).filter(id => cnt[id] === 2).map(Number));
      const gq = two.length / 3;
      if (gen.length === 7 && nRace === 7 && Number.isInteger(gq) && gq <= 6 && one.length === 6 + 6 * (6 - gq)) {
        // 1〜7Rで同じ日の2走を3レース空けて組む：2走の人は 1R・5R／2R・6R／3R・7R に同数ずつ、1走の人で4Rと残りの席を埋める
        const R = rno => gen.find(r => r.rno === rno), o = shuffle(one.slice());
        R(4).lineup = o.splice(0, 6);
        [[1, 5], [2, 6], [3, 7]].forEach(([a, b], k) => { const g = two.slice(k * gq, k * gq + gq); R(a).lineup = shuffle(g.concat(o.splice(0, 6 - gq))); R(b).lineup = shuffle(g.concat(o.splice(0, 6 - gq))); });
      } else if (nRace) packSeats(meet, gen.slice(0, nRace), cnt);
      fixSeats(meet, semis.filter(r => r.lineup.length), true);
    }
    // シリーズ優勝戦：準優の1着→2着（同着順は予選順位）。最終日の一般戦は最初の1Rが成績の悪い6人
    if (!sfin.lineup && semis.every(r => r.res)) {
      sfin.lineup = finalSix(meet, semis);
      packDay(RS(6, '一般戦').filter(r => !r.lineup), meetRateWorst(meet, sfin.lineup));
    }
    for (const r of meet.races) if (r.lineup && !r.lineup.length && !r.res) r.res = { order: [], flags: {}, skip: true };
  }
  function gpResultOf(meet, id) {
    const ser = () => serResult(meet, id, gpFin(meet, 'ser'), 'シリーズ');
    if (!meet.gpIds.includes(id)) return ser();
    const f = gpFin(meet, 'gp');
    if (f.lineup && f.lineup.includes(id)) { const pl = f.res ? f.res.order.indexOf(id) : -1; return { code: pl === 0 ? 'V' : 'Y', text: pl === 0 ? 'グランプリ優勝' : pl > 0 ? `グランプリ優出${pl + 1}着` : `グランプリ優出（${f.res ? f.res.flags[id] || '失格' : '—'}）` }; }
    if (meet.s2Ids && meet.s2Ids.includes(id)) { const i = gpStand(meet, 'トライアル2nd').findIndex(s => s.id === id); return { code: 'T', text: `トライアル2nd ${i + 1}位${f.lineup ? '（敗退）' : ''}` }; }
    if (!meet.s2Ids) { const i = gpStand(meet, 'トライアル1st').findIndex(s => s.id === id); return { code: 'T', text: `トライアル1st ${i + 1}位` }; }
    const r = ser(); return { ...r, text: '1st敗退→' + r.text };
  }
  function buildMeet(C, mm) {
    meet_dream = null;
    const ids = mm.ids, used6 = {}; ids.forEach(id => { used6[id] = new Set(); });
    // モーターは場（毎月の開催の枠 idx）ごとに60機（11〜70号機）を1年使い回す。1月に全場を新しくする。開催の初日に出る48人が抽選
    // 場は、月の初めに VN.of で決めて mm.ven に入れてある（ないのは、この決め方になる前に始まった月）
    const ven = mm.ven ?? VN.of0(mm.idx, C.month), P = venuePool(C, ven), nos = shuffle(Object.keys(P.m).map(Number));
    const motors = {}; ids.forEach((id, i) => { const no = nos[i]; motors[id] = { motor: { ...P.m[no] }, m0: { ...P.m[no] }, motorNo: no, ...tkOf(P, no) }; });
    const conds = Array.from({ length: mm.days }, () => KY.makeCond(rnd)); for (const c of conds) c.hard = KY.venueHard(ven);   // 水面の硬さはレース場ごとにいつも同じ
    const races = [];
    const add = (day, rno, kind, lineup) => races.push({ day, rno, kind, lineup, res: null });
    if (mm.days === 4) {
      // 予選は1・2日目（各12R・1人3走、枠番は1-2・3-4・5-6枠から1回ずつ）。3日目：一般戦1〜9R＋準優勝戦10〜12R。4日目：一般戦1〜9R＋順位決定戦10・11R＋優勝戦12R
      for (const r of build4Yosen(ids)) add(r.day, r.rno, '予選', r.lineup);
      for (let i = 0; i < 9; i++) add(3, i + 1, '一般戦', null);
      [10, 11, 12].forEach(r => add(3, r, '準優勝戦', null));
      for (let i = 0; i < 11; i++) add(4, i + 1, i < 9 ? '一般戦' : '順位決定戦', null);
      add(4, 12, '優勝戦', null);
    } else {
      // 6日間（G3・G2・G1・SG）：初日12Rはドリーム戦。予選は4日目まで（1日12R・1人6走・同じ枠番は1回まで）。準優の日・優勝戦の日は4日開催と同じ
      const dream = pickDream(C, mm), others = ids.filter(id => !dream.includes(id));
      dream.forEach((id, w) => used6[id].add(w));
      const nR = mm.days - 2;                       // 初回（ドリーム戦か初回の予選）のあとの予選回数−1（5日間：予選5走、6日間：予選6走）
      const R0 = makeRound(others, used6, 7), RR = Array.from({ length: nR + 1 }, () => makeRound(ids, used6, 8));
      // ドリーム戦の6人は、ドリーム戦（初日12R）が初戦：初日8〜11Rに入る回の前半4レースから、同じ枠番の後半の選手と入れ替えて外す
      { const r0 = RR[0], isD = id => dream.includes(id);
        for (let k = 0; k < 4; k++) for (let w = 0; w < 6; w++) {
          if (!isD(r0[k][w])) continue;
          const j = [4, 5, 6, 7].find(j => !isD(r0[j][w]));
          if (j != null) [r0[k][w], r0[j][w]] = [r0[j][w], r0[k][w]];
        }
        // 同じ枠番に後半の空きがない（まれ）ときは、初日の前半4レースと後半を丸ごと入れ替える
        const bad = r0.slice(0, 4).some(l => l.some(isD));
        if (bad) { const ok = r0.filter(l => !l.some(isD)), ng = r0.filter(l => l.some(isD)); r0.splice(0, 8, ...ok, ...ng); }
      }
      const addR = (day, rno, l, rd) => { add(day, rno, '予選', l); races[races.length - 1].rd = rd; };
      R0.forEach((l, i) => addR(1, i + 1, l, -1)); RR[0].slice(0, 4).forEach((l, i) => addR(1, i + 8, l, 0)); add(1, 12, 'ドリーム戦', dream);
      const rest = RR[0].slice(4).map(l => [l, 0]).concat(...RR.slice(1).map((r, k) => r.map(l => [l, k + 1])));
      const semiDay = mm.days - 1;
      let day = 2, rno = 1;
      for (const [l, rd] of rest) { addR(day, rno, l, rd); if (++rno > 12) { day++; rno = 1; } }
      meet_dream = new Set(dream);
      if (day < semiDay) { day = semiDay; rno = 1; }
      // 準優の日：予選が残っていればその後に一般戦（準優に乗れなかった選手）を9Rまで、10〜12Rが準優勝戦。優勝戦の日：一般戦1〜9R＋順位決定戦10・11R＋優勝戦12R
      for (let k = rno; k <= 9; k++) add(semiDay, k, '一般戦', null);
      [10, 11, 12].forEach(r => add(semiDay, r, '準優勝戦', null));
      for (let i = 0; i < 11; i++) add(mm.days, i + 1, i < 9 ? '一般戦' : '順位決定戦', null);
      add(mm.days, 12, '優勝戦', null);
    }
    fixGaps(races, meet_dream); meet_dream = null;
    races.forEach((r, i) => { r.id = i; delete r.rd; });
    const mv = ids.map(id => mAvg(motors[id].motor));
    return { idx: mm.idx, venue: ven, nt: mm.nt, vYear: C.year, grade: mm.grade, name: mm.name, days: mm.days, ids, motors, conds, races, drawn: !mm.hasPlayer, done: false, fillers: {}, mAce: Math.max(...mv), mWorst: Math.min(...mv) };
  }

  // 準優の1着→2着（同着順は予選順位）で優勝戦の6人。足りなければ3着以下から
  function finalSix(meet, semis) {
    const rankOf = {}; standings(meet).forEach((s, i) => { rankOf[s.id] = i; });
    const byPlace = pl => semis.map(r => r.res.order[pl]).filter(x => x !== undefined).sort((a, b) => rankOf[a] - rankOf[b]);
    let L = [...byPlace(0), ...byPlace(1)];
    for (let pl = 2; L.length < 6 && pl < 6; pl++) L = L.concat(byPlace(pl));
    return L.slice(0, 6);
  }
  // 最終日（準優が3つの開催。2026-12-27 決定）：準優に出た18人は1走だけ。1・2着＝12R優勝戦、3・4着＝11R、5・6着＝10Rの順位決定戦（枠番は着順→予選順位）
  //  準優でF・L・自分の責任の失格になった選手は順位決定戦に出ず、一般戦に1走。ほかの艇に当てられた失格（rs '外'）は順位決定戦のいちばん外の枠（どちらも2025年の公式成績でたしかめた形）
  //  空いた席は、準優に出ていない選手から、賞典除外を除いて節間勝率の良い順に補う
  function fillLast(meet, semis, fin) {
    const last = k => dayRaces(meet, meet.days, k), jun = last('順位決定戦').filter(r => !r.lineup), gen = last('一般戦').filter(r => !r.lineup);
    fin.lineup = finalSix(meet, semis);
    if (jun.length < 2) { packDay(gen, meetRateWorst(meet, fin.lineup)); return; }
    const st = standings(meet), rk = new Map(st.map((s, i) => [s.id, i])), dq = new Set(st.filter(s => s.out).map(s => s.id)), L = [], out = [];
    for (const r of semis) for (const id of r.lineup) {
      if (fin.lineup.includes(id)) continue;
      const pl = r.res.order.indexOf(id);
      if (pl >= 0) L.push([pl, id]); else if (r.res.rs && r.res.rs[id] === '外') L.push([9, id]); else out.push(id);
    }
    const six = L.sort((a, b) => (a[0] - b[0]) || (rk.get(a[1]) - rk.get(b[1]))).map(x => x[1]), semi = semis.flatMap(r => r.lineup);
    for (const id of meetRateWorst(meet, semi).reverse()) { if (six.length >= 12) break; if (!dq.has(id)) six.push(id); }
    jun[0].lineup = six.slice(6, 12); jun[1].lineup = six.slice(0, 6);   // 10R・11R
    // 1〜9R：残りの選手。1Rは成績のいちばん悪い6人。1走だけなのは、準優で除かれた選手と成績の良い順、ほかは2走（3レース空ける）
    const rest = meetRateWorst(meet, fin.lineup.concat(six, out)), n1 = 2 * (rest.length + out.length) - gen.length * 6;   // n1＝1走だけの人数
    if (gen.length < 2 || n1 < out.length || n1 > rest.length + out.length - 6) { packDay(gen, out.concat(rest)); return; }
    const cnt = {}; rest.forEach((id, i) => { cnt[id] = i < 6 ? 1 : i >= rest.length - (n1 - out.length) ? 1 : 2; }); out.forEach(id => { cnt[id] = 1; });
    gen[0].lineup = shuffle(rest.slice(0, 6));
    packSeats(meet, gen.slice(1), cnt);
  }
  // 節間の予選成績（ドリーム戦は 12・10・9・7・6・5点）
  function standings(meet) {
    const st = {}; (meet.gp ? meet.ser : meet.ids).forEach(id => { st[id] = { id, pts: 0, n: 0, rides: [], out: false }; });
    for (const race of meet.races) {
      if ((race.kind !== '予選' && race.kind !== 'ドリーム戦') || !race.res) continue;
      const T = race.kind === 'ドリーム戦' ? DREAM_PTS : SER_PTS;
      race.lineup.forEach(id => {
        const s = st[id], f = race.res.flags[id], pl = race.res.order.indexOf(id);
        s.n++; KY.foulCut(s, race.res, id);
        if (race.kind === 'ドリーム戦') s.dream = s.rides.length;   // 着順の並びの中でドリーム戦の位置（表で印を付ける）
        if (f) { s.rides.push(f); if (f === 'F' || f === 'L') s.out = true; }
        else { s.pts += T[pl]; s.rides.push(pl + 1); }
      });
    }
    const arr = Object.values(st); arr.forEach(s => { s.rate = s.n ? s.pts / s.n : 0; if (meet.subs && meet.subs.includes(s.id)) s.sub = true; });
    const pos = {}; meet.ids.forEach((id, i) => { pos[id] = i; });
    return arr.sort((a, b) => (a.out - b.out) || rateCmp(a, b) || tieOrder(a, b, ((meet.idx ?? 0) * 131 + (meet.ids[0] ?? 0)) | 0));
  }
  // その時点での節間勝率（予選・ドリーム戦・一般戦・準優勝戦の結果すべて）。F・L・欠・転覆などは0点で1走に数える
  function meetRateWorst(meet, exclude) {
    const st = {}; (meet.gp ? meet.ser : meet.ids).forEach(id => { st[id] = { id, pts: 0, n: 0 }; });
    for (const race of meet.races) {
      if (!race.res || race.res.skip || !race.lineup || race.kind === '優勝戦' || race.sect === 'gp') continue;
      const T = race.kind === 'ドリーム戦' ? DREAM_PTS : SER_PTS;
      race.lineup.forEach(id => { const s = st[id]; if (!s) return; s.n++; KY.foulCut(s, race.res, id); const f = race.res.flags && race.res.flags[id], pl = race.res.order.indexOf(id); if (!f && pl >= 0) s.pts += T[pl]; });
    }
    const pos = {}; standings(meet).forEach((s, i) => { pos[s.id] = i; });   // 同率は予選順位の悪いほうを下に
    return Object.values(st).filter(s => !exclude.includes(s.id))
      .sort((a, b) => ((a.n ? a.pts / a.n : 0) - (b.n ? b.pts / b.n : 0)) || (pos[b.id] - pos[a.id])).map(s => s.id);
  }
  const yosenDone = meet => meet.races.every(r => (r.kind !== '予選' && r.kind !== 'ドリーム戦') || r.res);
  function fillLineups(meet) {
    if (meet.gp) return fillGP(meet);
    if (meet.grad) return fillGrad(meet);
    const semis = meet.races.filter(r => r.kind === '準優勝戦'), fin = meet.races.find(r => r.kind === '優勝戦');
    const fdays = meet.days;
    if (!fin.lineup) for (const r of meet.races) if (r.day === fdays && (r.rno === 10 || r.rno === 11) && r.kind === '一般戦' && !r.lineup && !r.res) r.kind = '順位決定戦';   // 前からのセーブ：最終日がまだ決まっていない開催は新しい番組に
    if (!semis[0].lineup && yosenDone(meet)) {
      const top = fillSemis(meet, semis);
      {      // 準優の日の一般戦（準優に乗れなかった選手）：最初の1レースは成績のいちばん悪い6人
        const worst = meetRateWorst(meet, top);
        packDay(meet.races.filter(r => r.day === fdays - 1 && r.kind === '一般戦' && !r.lineup), worst);
      }
      fixSeats(meet, semis.filter(r => r.lineup.length), true);   // 準優：同じ日の予選から3レース空ける（なるべく同じ枠番どうしで入れ替え）
    }
    if (!fin.lineup && semis.every(r => r.res)) {
      fillLast(meet, semis, fin);
    }
    for (const r of meet.races) if (r.lineup && !r.lineup.length && !r.res) r.res = { order: [], flags: {}, skip: true };
  }

  // ---- モーター整備：開催中の1レースごとに、乗った選手の整備能力でモーターが変わる ----
  //  整備50で増減なし。50〜100で上がる：整備100でワースト機+5・エース機+1（その間は機力の位置で比例）。エース機の値も超えられる
  //  49以下は上がらず、モーターの力を出しきれない（整備0・エース機で−20、ワースト機で−4。その間は比例）。出しきれなかった分は翌月その場の開催でモーター能力から引く
  const mAvg = m => (m.burst + m.start + m.power) / 3;
  const mPos = (meet, cur) => meet.mAce > meet.mWorst ? Math.max(0, Math.min(1, (cur - meet.mWorst) / (meet.mAce - meet.mWorst))) : 1;
  const maintPen = (C, meet, id) => { const M = meet.motors[id], mt = C.racers[id].ab.maint ?? 30; if (!M || mt >= 50 || meet.mAce == null) return 0; return (50 - mt) / 50 * (4 + 16 * mPos(meet, mAvg(M.motor))); };
  // ---- 足ごとのモーターとペラの効き具合（1203-170）：モーター：ペラ＝出足40：60・伸び60：40・パワー85：15・回り足30：70 ----
  //  比は「ばらつき1つ分」で比べる（01_rule の KY.LEG_R＝18/7.5）：モーターのばらつき MOT_PT＝18（各項目の標準偏差）、ペラのばらつき PERA_PT＝7.5（上限15の半分）
  //  足の値＝50＋(wm×モーターの差＋wp×(18/7.5)×ペラ)÷√(wm²＋wp²)。全体のばらつきは今のモーターと同じ18のまま、配分だけ変える
  //  パワーのペラ分：どれか1つを大きく叩いたペラほど効率が落ちる（−最大の寄せ幅）。回り足：ペラの回り足＋モーターのパワーの差（ターン能力の点）
  const LEG_W = { burst: [0.4, 0.6], start: [0.6, 0.4], power: [0.85, 0.15], turn: [0.3, 0.7] };
  const legN = k => Math.hypot(LEG_W[k][0], LEG_W[k][1]);
  // レースで使うモーターの値（整備49以下の選手は出しきれない分を引く）。ペラの出足・伸び・パワー分もここで混ぜる
  function motEff(C, meet, id) {
    const M = meet.motors[id], p0 = maintPen(C, meet, id), pr = M.pera || {};
    if (p0) M.pen = Math.max(M.pen || 0, p0);
    const pk = k => pr[k] || 0, ext = Math.max(Math.abs(pk('burst')), Math.abs(pk('start')), Math.abs(pk('turn'))), R = KY.LEG_R;
    const leg = (k, pv) => { const [wm, wp] = LEG_W[k]; return Math.max(1, Math.round(50 + (wm * (M.motor[k] - p0 - 50) + wp * R * pv) / legN(k))); };   // 表示が小数にならないよう整数に丸める
    return { burst: leg('burst', pk('burst')), start: leg('start', pk('start')), power: leg('power', -ext) };
  }
  // 回り足（ターン能力に足す点）：ペラの回り足が主、モーターのパワーの差が少し（30：70）
  function mawariOf(C, meet, id) {
    const M = meet && meet.motors && meet.motors[id]; if (!M) return 0;
    const [wm, wp] = LEG_W.turn, pt = (M.pera && M.pera.turn) || 0, dm = M.motor.power - maintPen(C, meet, id) - 50;
    return Math.round((wp * pt + wm * dm / KY.LEG_R) / legN('turn') * 10) / 10;
  }

