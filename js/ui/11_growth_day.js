  // ---- 成長：休みの週の訓練・フライング休みの訓練所・レース当日の過ごし方（あなただけ）----
  // ---- 経験値制（2026-11-21）：行動1回＝経験値1。能力÷10（切り捨て）回で+1、90台だけ10回。スタート・スタミナは必要な経験値が1/4。上限は各100、合計 AB_CAP 400（2026-12-01）----
  // ペラ調整・モーター調整（レース間に選んだとき）1回の結果：成功＝+1（確率＝能力−20%、最低30%）、失敗＝−1（残りの1/3）、±0（残りの2/3）（2026-11-24）。1203-169からモーター調整は TUNE_M（下）
  const TUNE_P = a => { const ok = Math.max(0.30, (Math.max(0, Math.min(100, a ?? 30)) - 20) / 100), r = 1 - ok; return [[-1, r / 3], [0, r * 2 / 3], [1, ok]]; };
  // モーター調整の結果は M.tuneK に項目ごとに記録（開催後の50%減の対象外。消耗で毎開催40%ずつ戻る。1月に新しくなる）
  // ---- モーター整備（1203-169 作り直し）：方向は選ばない。「整備する」だけで、伸び方はモーターの素性に沿う ----
  //  1回の結果：成功の確率＝整備÷100×(1−0.5×位置)、失敗＝残りの(0.2＋0.3×位置)、ほかは±0
  //   位置＝この開催の最下位機〜エース機の中のいまの機力の位置（最下位0・エース1）。良いモーターほど成功しにくく、崩れやすい（「いいモーターは触るな」）
  //  動く量（3項目の合計）：成功＋(1＋整備÷100)、失敗−1。配り方＝パワーに半分、残り半分を出足・伸びに素性（M.s0＝1月の値）の比で
  //  補正（悪いモーターの伸びしろ）：1回ごとに 2×b0、1開催の合計 6×b0 まで。b0＝1−（開催前の機力の位置）。エース機は0、最下位機は合計+6（機力の平均で+2）
  //  上限：1開催で3項目の合計、上げは開催前から 3×（100−開催前の機力の平均）÷10 まで、下げは−30まで（M.tk0 からの差）。合計で見るので型は崩れない。値は1〜99
  //  増減は M.tuneK に記録。開催後は消耗で MT_WEAR（40%）だけ0へ戻る（09 の poolBack）
  const MD_K = ['burst', 'start', 'power'], MD_CAP = 10, MT_WEAR = 0.4, MT_BON = { per: 2, max: 6 };
  const mdW = M => { const s = M.s0 || M.m0 || M.motor, t = (s.burst || 0) + (s.start || 0), sb = t > 0 ? s.burst / t : 0.5; return { power: 0.5, burst: 0.5 * sb, start: 0.5 * (1 - sb) }; };
  const mtPos = (meet, M) => meet && meet.mAce != null ? mPos(meet, mAvg(M.motor)) : 0.5;
  const TUNE_M = (a, pos = 0) => { const ok = Math.max(0, Math.min(1, (a ?? 30) / 100)) * (1 - 0.5 * pos), r = 1 - ok, ng = r * (0.2 + 0.3 * pos); return [[-1, ng], [0, r - ng], [1, ok]]; };
  function motTune(meet, M, v, maint) {
    if (!M) return 0;
    M.tuneK = M.tuneK || { burst: 0, start: 0, power: 0 }; M.tk0 = M.tk0 || { ...M.tuneK };
    const r2 = x => Math.round(x * 100) / 100, W = mdW(M), sm = o => MD_K.reduce((t, k) => t + ((o && o[k]) || 0), 0);
    const base = mAvg(M.m0 || M.motor), upCap = 3 * Math.max(0, (100 - base) / 10), dnCap = -3 * MD_CAP;
    let ch = 0;
    const move = tot => {   // 合計 tot を W の比で配る。上限・下限は3項目の合計で見る（型を崩さないため）。値は1〜99。実際に動いた合計を返す
      if (!tot) return 0;
      const used = sm(M.tuneK) - sm(M.tk0), room = tot > 0 ? Math.max(0, upCap - used) : Math.min(0, dnCap - used), d = tot > 0 ? Math.min(tot, room) : Math.max(tot, room);
      let got = 0;
      for (const k of MD_K) { const v0 = M.motor[k], v1 = r2(Math.max(1, Math.min(99, v0 + d * W[k]))); M.motor[k] = v1; M.tuneK[k] = r2((M.tuneK[k] || 0) + v1 - v0); got += v1 - v0; }
      ch += got; return got;
    };
    const x = v > 0 ? 1 + Math.max(0, Math.min(100, maint ?? 30)) / 100 : v < 0 ? -1 : 0;
    if (x) move(x);
    // 補正：開催前の機力で決めた b0 で、1回 2×b0、1開催 6×b0 まで（結果に関係なく）
    if (meet && meet.mAce != null) {
      const b0 = 1 - mPos(meet, mAvg(M.m0 || M.motor)), g = Math.min(MT_BON.per * b0, MT_BON.max * b0 - (M.bonG || 0));
      if (g > 1e-9) { move(g); M.bonG = r2((M.bonG || 0) + g); }
    }
    return r2(ch);
  }
  const roll = (P, r) => { let t = 0; for (const [v, w] of P) { t += w; if (r < t) return v; } return P[P.length - 1][0]; };
  //  2026-11-24：成長しきるまで約5年に。ターン・ペラ・整備は 能力÷6（切り捨て）回で+1、90台は16回（以前は ÷10・90台10回で約3年）。スタート・スタミナは従来どおり（÷10・90台10回の1/4）
  function expNeed(v, k) { if (k === 'start' || k === 'stam') return (v >= 90 ? 10 : Math.max(1, Math.floor(v / 10))) / 4; return v >= 90 ? 16 : Math.max(1, Math.floor(v / 6)); }
  // 経験値 n を k に足す。上がった数を返す
  function gainExp(C, k, n) {
    const ab = C.racers[0].ab; C.gx = C.gx || {}; C.gx[k] = (C.gx[k] || 0) + n; let up = 0;
    // 2026-12-01 ver.1201-128（指定）：能力合計は AB_CAP（400＝A1平均）で止める。届いたら経験値はたまらない
    while (ab[k] < 100 && abSum(ab) < a1Cap(C) && C.gx[k] >= expNeed(ab[k], k) - 1e-9) { C.gx[k] -= expNeed(ab[k], k); ab[k]++; up++; }
    if (ab[k] >= 100 || abSum(ab) >= a1Cap(C)) C.gx[k] = 0;
    if (up && (k === 'turn' || k === 'start' || k === 'prop' || k === 'maint')) { const b4 = new Set(ab.learn || []); KY.relearn(ab); const nw = ab.learn.filter(x => !b4.has(x)); if (nw.length) (C.newSk = C.newSk || []).push(...nw); }
    return up;
  }
  // 休日の1週：カラダづくり＝スタミナ1／訓練所＝スタート0.75（2026-11-24、1→0.75。代わりにレースのトップスタートで0.5）／ペラ理論・モーター学習（座学）＝0.5／バランス＝スタミナ1/3・ペラ1/6・モーター1/6
  const HOL_EXP = { stam: { stam: 1 }, start: { start: 0.75 }, prop: { prop: 0.5 }, maint: { maint: 0.5 }, bal: { stam: 1 / 3, prop: 1 / 6, maint: 1 / 6 } };
  function trainWeek(C, kind, mul = 1) {
    const out = { _x: {} };
    for (const [k, n0] of Object.entries(HOL_EXP[kind] || {})) { const n = n0 * mul, up = gainExp(C, k, n); out._x[k] = n; if (up) out[k] = up; }
    if (mul > 1) out._ms = true;
    return out;
  }
  // フライング休みの訓練所（1週）：スタートの経験値1
  function fTrainWeek(C) { return gainExp(C, 'start', 1); }
  // 月の休み（開催の間の3週間）：その月の最初のレースの前に、1週ずつ選ぶ
  function weeksLeft(C) { return C.trainYM === C.year * 100 + C.month ? (C.trainLeft || 0) : 0; }
  function trainStep(C, kind) {
    if (weeksLeft(C) <= 0) return null;
    const adv = msWeeks(C), wk = (C.trainLog || []).length;
    if (adv && adv.weeks[wk] && msForced(C)) kind = adv.weeks[wk];   // ⑤ 強制の月：師匠の方針の週に固定
    if (adv && adv.weeks[wk]) msObs(C, adv.weeks[wk] === kind);
    const mul = adv && adv.weeks[wk] === kind ? MS_BONUS : 1;   // 師匠の方針どおりの週は経験値1.1倍
    const out = trainWeek(C, kind, mul); C.trainLeft--; (C.trainLog = C.trainLog || []).push({ kind, out });
    return out;
  }
  // レース当日の過ごし方（あなたのレースの後に決める）：次のあなたのレースまでの「間のレース」の数だけ効く
  //  出場レースの直後の1レースと、次の出場レースの直前の1レースは数えない（準備・片付け）。次が翌日なら、その日の残り＋翌日の朝（直前の1レースを除く）
  //  water＝水面に出る：1レースごとに10%でターン+1（70まで）／rest＝休養：1レースごとにスタミナ上限の1割回復／motor・prop＝調整の値が−1〜+1（能力100で−1 5%・0 70%・+1 25%、能力0で−1 25%・+1 5%、その間は比例）
  const DAY_RACES = 12;
  // その日の最初の出場レースの前（朝）：1Rから、出場の直前の1レースを除いたところまで。前の日の選択で済んでいなければ、ここで選ぶ
  // ---- CPUのレース間の調整（2026-11-24）：あなたと同じ処理（TUNE_P・ペラはその開催だけ・モーターは12月まで残る） ----
  //  CPUの空き枠（準備・片付けでない間）1つごとに：70%で調整（モーターの平均が50未満ならモーター調整、50以上ならペラ調整。ペラが+6なら何もしない）、30%はそれ以外（休養・水面）
  //   どの空き枠でもモーター調整にすると、場のモーターの平均が1年で約59→約76に上がるため（Node、12か月）。この方式で約60
  //  このレースより前の枠をまだ処理していなければ処理する（simRace・あなたのレースの直前に呼ぶ）
  const CPU_TUNE = { act: 0.7, weak: 50 };
  function cpuTune(C, meet, race) {
    if (!race || !race.lineup || meet.grad) return;
    meet.cpuSlot = meet.cpuSlot || {}; meet.ptuneBy = meet.ptuneBy || {};
    for (const id of race.lineup) {
      if (id === 0) continue;
      const r = C.racers[id], M = meet.motors[id]; if (!r || !M) continue;
      let last = meet.cpuSlot[id] || 0;   // 処理済みの最後の枠（日×100＋枠）
      for (let d = 1; d <= race.day; d++) {
        if (d * 100 + DAY_RACES <= last) continue;
        const sl = daySlots(meet, d, id);
        for (const x of sl) {
          const key = d * 100 + x.rno; if (key <= last) continue;
          if (d === race.day && x.rno >= race.rno) break;
          last = key;
          if (x.type !== 'train') continue;
          const u = rnd(), dir = prDirOf(r.ab.ftac);
          let kind = u < CPU_TUNE.act ? (mAvg(M.motor) < CPU_TUNE.weak ? 'motor' : 'prop') : null;
          if (kind === 'prop' && peraRoom(M, dir) < 1) kind = null;   // その方向へもう寄せられない
          if (kind === 'prop') peraTune(M, dir, roll(TUNE_P(r.ab.prop ?? 30), rnd()));   // ペラ：得意戦法の方向へ（逃げ＝出足・まくり＝伸び・差し＝回り足）
          if (kind === 'motor') motTune(meet, M, roll(TUNE_M(r.ab.maint, mtPos(meet, M)), rnd()), r.ab.maint);   // 1203-169：整備するだけ（素性に沿う）
        }
      }
      meet.cpuSlot[id] = last;
    }
  }
  // ---- 当日の予定表：レースとレースの間（1R〜2Rの間 … 11R〜12Rの間）に訓練を選ぶ ----
  //  出場レースの直前・直後の間（例：5Rに出るなら4R〜5Rと5R〜6Rの間）は準備・片付けで使えない
  //  訓練の枠は1つにつき1回効く。選んだ内容は、その間を過ぎたあと（次の出場レースの出走表を開くとき・節の終わり）に反映し、以後は変えられない
  const SLOT_KINDS = ['water', 'rest', 'motor', 'prop'];
  const WATER_STAM = 5;   // 水面に出た間1つで使うスタミナ
  const PREP_REC = 0.05;  // 準備・片付けの間1つで回復する割合（上限の5%）
  const REST_REC = 0.15;  // 休養の間1つで回復する割合（上限の15%）
  function daySlots(meet, day, id = 0) {
    const own = new Set(meet.races.filter(r => r.day === day && r.lineup && r.lineup.includes(id)).map(r => r.rno));
    const known = meet.races.filter(r => r.day === day).every(r => r.lineup || r.res);   // その日の組み合わせが決まっているか
    // k＝k R と k+1 R の間
    return Array.from({ length: DAY_RACES - 1 }, (_, i) => { const k = i + 1; return { rno: k, type: own.has(k) || own.has(k + 1) ? 'prep' : 'train', known }; });
  }
  const slotKey = (d, r) => d + '-' + r;
  function setPlan(meet, day, rno, kind) {
    meet.plan = meet.plan || {}; meet.slotRes = meet.slotRes || {};
    if (meet.slotRes[slotKey(day, rno)] || !SLOT_KINDS.includes(kind)) return false;
    if (meet.msF && meet.msAdv && meet.msAdv[slotKey(day, rno)] && meet.msAdv[slotKey(day, rno)] !== kind) return false;   // ⑤ 強制の月は師匠の方針から変えられない
    meet.plan[slotKey(day, rno)] = kind; return true;
  }
  const planOf = (meet, day, rno) => (meet.plan && meet.plan[slotKey(day, rno)]) || 'rest';
  // 当日のあなたのスタミナの見込み（2026-11-22）：朝は上限から。予定（休養・水面）と準備・片付けの回復、出場レースの消費（結果が出ていれば残り、まだなら30減の見込み）を順にたどる
  //  水面に出ると5使う。足りない（マイナスになる）間は水面に出られない（休養として扱う）
  function dayStam(C, meet, day) {
    const max = Math.max(1, raceAb(C, meet, 0).stam ?? 30), sl = daySlots(meet, day), out = [];
    let v = max;
    for (let r = 1; r <= DAY_RACES; r++) {
      const rr = meet.races.find(x => x.day === day && x.rno === r && x.lineup && x.lineup.includes(0));
      if (rr) v = rr.res && rr.res.stam && rr.res.stam[0] != null ? rr.res.stam[0] : Math.max(0, v - 30);
      if (r === DAY_RACES) break;
      const x = sl[r - 1], done = meet.slotRes && meet.slotRes[slotKey(day, r)];
      const can = v >= WATER_STAM;
      let kind = x.type === 'prep' ? 'prep' : done ? done.kind : planOf(meet, day, r);
      if (kind === 'water' && !can && !done) kind = 'rest';
      out.push({ rno: r, v: Math.round(v * 10) / 10, kind, canWater: can });
      if (kind === 'prep') v = Math.min(max, v + PREP_REC * max);
      else if (kind === 'rest') v = Math.min(max, v + REST_REC * max);
      else if (kind === 'water') v = Math.max(0, v - WATER_STAM);
    }
    return out;
  }
  // (day, rno) のレースより前の間を反映（組み合わせが決まっている日だけ）。upDay=99 で全部
  function applyPlan(C, meet, upDay, upRno) {
    meet.slotRes = meet.slotRes || {};
    const ab = C.racers[0].ab;
    const tune = TUNE_P;
    for (let d = 1; d <= Math.min(meet.days, upDay); d++) {
      for (const sl of daySlots(meet, d)) {
        if (sl.type !== 'train' || !sl.known || (d === upDay && sl.rno + 1 > upRno)) continue;
        const key = slotKey(d, sl.rno); if (meet.slotRes[key]) continue;
        const e = dayStam(C, meet, d).find(y => y.rno === sl.rno), kind = e ? e.kind : planOf(meet, d, sl.rno), o = { kind, d: 0 };   // 体力が足りない間の「水面」は休養になる
        if (msOn(C)) { msDay(C, meet, d); const mk = msSlot(meet, d, sl.rno); if (mk) msObs(C, mk === kind); }   // ⑤ 方針に従ったか
        const xm = msOn(C) && msSlot(meet, d, sl.rno) === kind ? MS_BONUS : 1; if (xm > 1) o.ms = true; o.xe = xm;   // 師匠の方針どおり：経験値1.1倍
        if (kind === 'water') o.up = gainExp(C, 'turn', 1 * xm);   // 水面：ターンの経験値1（スタミナ−5）
        if (kind === 'motor') { const M = meet.motors[0]; if (M) o.d = motTune(meet, M, roll(TUNE_M(ab.maint, mtPos(meet, M)), rnd()), ab.maint); }   // 1203-169：整備するだけ（素性に沿う）
        if (kind === 'prop') { const dir = meet.pdir || prDirOf(ab.ftac), v = roll(tune(ab.prop ?? 30), rnd()); o.d = peraTune(meet.motors[0], dir, v); o.dir = dir; }   // ペラ：選んだ方向へ±1（出足⇔伸びは逆に∓1、回り足±1なら出足・伸び各∓0.5）
        if (kind === 'motor') o.up = gainExp(C, 'maint', 1 * xm);   // モーター調整：調整値に加えて経験値1
        if (kind === 'prop') o.up = gainExp(C, 'prop', 1 * xm);
        meet.slotRes[key] = o;
      }
    }
  }
  // 同じ日の前の出場から今の出場までに、休養を選んで過ぎた枠の数
  function adjInfo(C) {
    const ab = C.racers[0].ab;
    return { cap: a1Cap(C), sum: abSum(ab), free: C.freePts || 0, bonus: C.bonusPts || 0, rank: C.rankPts || 0, ab0: C.ab0 };
  }
  function adjStep(C, k, d) {
    // 能力ポイント（毎月1・昇級）で上げるだけ。各能力100まで、合計は AB_CAP（400）まで（2026-12-01 ver.1201-128）。下げる・振り直し・経験値はなし（2026-11-21）
    const ab = C.racers[0].ab;
    if (d < 0 || ab[k] >= 100 || abSum(ab) >= a1Cap(C)) return false;
    if ((C.bonusPts || 0) > 0) C.bonusPts--;
    else if ((C.rankPts || 0) > 0) C.rankPts--;
    else return false;
    ab[k]++;
    return true;
  }

  // 保存データの補い（v2）：経験値の器だけ用意する（旧形式のデータは読み込まない）
  function capScale(ab, cap) {
    const tot = abSum(ab), raw = S5.map(k => ab[k] * cap / tot), fl = raw.map(Math.floor);
    let rest = cap - fl.reduce((a, b) => a + b, 0);
    raw.map((v, i) => [v - fl[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (rest > 0) { fl[i]++; rest--; } });
    S5.forEach((k, i) => { ab[k] = Math.min(100, fl[i]); });
    ab.tech = KY.techOf(ab);   // 覚えた技（ab.learn）は忘れない
  }
  function migrate(C) {
    let changed = initXP(C);
    if (!C.yngFrom) { C.yngFrom = C.month === 1 ? C.year : C.year + 1; changed = true; }   // ヤングレーサーチャンピオンは年の初めから（09e_series.js）
    if (!C.ms && !C.msCand && C.racers && C.racers[0] && msCandPick(C)) changed = true;   // ⑤ 師匠がいなければ候補6人（次にキャリア画面を開いたときに選ぶ）
    if (!C.rvTyVer) { for (const r of C.racers) if (r.isRival && RIVALS[r.rv]) { r.tt = RIVALS[r.rv].tt; r.pt = RIVALS[r.rv].pt; } C.rvTyVer = 1; changed = true; }   // ④ ライバル5人の型
    if (C.bonusPts == null) { C.bonusPts = 0; changed = true; }
    if (C.pendingPts > 0) { C.rankPts = (C.rankPts || 0) + C.pendingPts; C.pendingPts = 0; C.revAlloc = {}; changed = true; }   // 審査画面で振り残した昇級ポイントは、毎月の能力調整へ
    // 補充選手の増員（各級3人 → … → A1 10・A2 9・B1 17・B2 7 → A1 14・A2 13・B1 21・B2 11）：足りない分を足す
    { const rng = KY.mulberry32((rnd() * 4294967296) >>> 0), used = new Set(C.racers.map(r => r.name));
      for (const lv of CLS) { let n = C.racers.filter(r => r.isSub && r.subLv === lv).length;
        for (; n < SUB_N[lv]; n++) { const r = makeSub(rng, used, lv, C.racers.length, C.year); C.racers.push(r); C.subIds.push(r.id); changed = true; } } }
    // ライバル（2026-11-24）：前の保存データには、あなたと同じ級のCPU5人を同期のライバルに置き換えて入れる（成績はそのまま、能力はあなたの今の合計に合わせて各自の配分で）
    if (!C.racers.some(r => r.isRival) && !C.gen && !C.ff && C.phase !== 'end' && !C.racers.some(r => r && r.oRv)) {   // ⑦c1：代替わり・早送り・定年のあとは足さない
      const me = C.racers[0], tot = abSum(me.ab), LVc = { A1: 3, A2: 2, B1: 1, B2: 0 };
      const cand = C.racers.filter(r => !r.isPlayer && !r.isSub).sort((a, b) => Math.abs(LVc[a.cls] - LVc[me.cls]) - Math.abs(LVc[b.cls] - LVc[me.cls]) || Math.abs(abSum(a.ab) - tot) - Math.abs(abSum(b.ab) - tot)).slice(0, RIVALS.length);
      cand.forEach((old, i) => {
        const P = RIVALS[i], b = abSum(P.ab), ab = {};
        for (const k of S5) ab[k] = Math.max(5, Math.min(100, Math.round(P.ab[k] * tot / b)));
        const r = makeRival(i, old.id, old.cls, ab); r.prev = old.prev; r.per = old.per; r.yr = old.yr;
        C.racers[old.id] = r;
      });
      changed = true;
    }
    // 経験値による成長は廃止：ためていた経験値は消す（すでに上がった能力はそのまま）
    if (!C.noXP) { for (const k of XP_KEYS) { C.xp[k] = 0; C.yxp[k] = 0; } C.noXP = 1; changed = true; }
    // 得意コース → 得意戦法（v2の途中データ）：CPUは今の級で得意度を付け直し、技も得意戦法から。あなたは得意区分から得意戦法を決めて30から
    if (!C.tacVer) {
      const rng = KY.mulberry32((rnd() * 4294967296) >>> 0);
      for (const r of C.racers) {
        const ab = r.ab;
        if (r.isPlayer) { ab.ftac = { in: 'nige', center: 'sashi', out: 'makuri' }[ab.fav] || 'nige'; ab.tprof = Object.fromEntries(KY.TACF.map(k => [k, k === ab.ftac ? 30 : 0])); ab.tech = null; }
        else { ab.ftac = ['nige', 'sashi', 'makuri'][Math.floor(rng() * 3)]; ab.tprof = KY.cpuTprof(rng, r.isSub ? r.subLv : r.cls, ab.ftac); ab.tech = null; ab.tech = KY.techOf(ab); }
        ab.fav = KY.zoneOfTac(KY.favTac(ab));
      }
      C.tacVer = 1; changed = true;
    }
    // 技を系統で覚える方式（v2）：前に覚えた技は残し、得意度から覚えている技を足す
    if ((C.tacVer || 0) < 2) {
      for (const r of C.racers) { const ab = r.ab; ab.learn = [...new Set([...(ab.learn || []), ...(ab.tech ? [ab.tech] : []), ...KY.learnOf(ab)])]; ab.tech = KY.techOf(ab); }
      C.tacVer = 2; changed = true;
    }
    // スーパーピット離れをスタート80で覚える方式（v3）：逃げのターン60で覚えた分は外し、スタート80以上なら付け直す
    if ((C.tacVer || 0) < 3) {
      for (const r of C.racers) { const ab = r.ab; ab.learn = (ab.learn || []).filter(k => k !== 'pit'); KY.relearn(ab); }
      C.tacVer = 3; changed = true;
    }
    // 下の段の技をターン60で覚える方式に戻す（v4、2026-11-24）：ターン50〜59で覚えた落としマイ・差し構え・高速まくり差しは外す
    if ((C.tacVer || 0) < 4) {
      for (const r of C.racers) { const ab = r.ab; if ((ab.turn || 0) < 60) ab.learn = (ab.learn || []).filter(k => k !== 'o' && k !== 'k' && k !== 'mz'); KY.relearn(ab); }
      C.tacVer = 4; changed = true;
    }
    if (msGradA1(C, true)) changed = true;   // 師匠の卒業（2026-11-27）：A1昇格で卒業する前の保存で、すでにA1なら読み込んだ時点で卒業
    // 2026-12-01 ver.1201-129（指定）：合計400を超えているあなたとライバルだけ、各能力の割合を保って合計400まで下げる（1回だけ・端数は大きい順に配る）
    if (!C.cap400) {
      for (const r of C.racers) if (r && (r.isPlayer || r.isRival) && abSum(r.ab) > AB_CAP) { capScale(r.ab, AB_CAP); r.gx = {}; changed = true; }
      C.cap400 = true; changed = true;
    }
    // 選手の身上（2026-12-02 ②）：前の保存は今の状態から決める。あなたは男性・1年目20歳、ライバルは設定どおり、師匠は師匠の年齢、
    //  新人はデビュー年から、ほかは級ごとの幅で抽選（54歳まで）。CPUの性別は名前から。通算成績はここから数える（C.ltFrom）
    if (!C.bioVer) {
      const rng = KY.mulberry32((rnd() * 4294967296) >>> 0), msId = C.ms ? C.ms.id : -1;
      for (const r of C.racers) { if (!r || r.sex) continue;
        const given = String(r.name || '').split(/[\s　]+/).pop();
        const sex = r.isPlayer ? 'm' : r.isRival ? rvDef(r).sex : NM_F.includes(given) ? 'f' : 'm';
        const age = r.isPlayer || r.isRival ? 20 + (C.year - 1) : r.id === msId ? msAge(C) : r.rookie ? 20 + (C.year - r.rookie) : Math.min(54, initAge(rng, r.isSub ? r.subLv : r.cls) + (C.year - 1));
        bioSet(r, sex, age, C.year, rng);
        if (r.isRival) r.gt = rvDef(r).type;
      }
      C.bioVer = 1; C.ltFrom = { y: C.year, m: C.month }; changed = true;
    }
    // ③（2026-12-03）：あなた・ライバル・師匠以外の年齢を各年齢12人に振り直し、成長曲線に乗せる。師匠は55歳定年に（retY はやめた）
    if (!C.ageVer) { ageFix(C); if (C.ms) delete C.ms.retY; if (C.lifePrize == null) C.lifePrize = 0; C.ageVer = 1; changed = true; }
    if (mrSeed(C)) changed = true;   // マイルームの記録
    return changed;
  }
  return { restart, limNews, limTold, avgSt, msReview, mrData, half, sexHalf, ladyRank, yngOn, yngOk, yngRank, cMin, byRate, prevRun, stamLeft, fillTrials, allRun, rtPre, festScan, festNext, festDone, festTel, festTelDone, festIv, festAnswer, leaveMonth, loveRem, lvName, nTxt, kidPolSet, kidPolInfo, kpTxt, KP_TT, KP_PT, loveTxt, famAck, loveP30, genOpt, genGo, ffYear, kidRacer, RV_FAM, loveWed, surOf, kidName, kidAge, loveLike, loveLikeOk, loveNext, loveDate, loveProp, loveAsk, lovePropTxt, loveKind, loveYM, lifeSum, ageOf, BIO_L, meetRate, peraOf, peraRoom, prDirOf, PR_K, PR_L, msR, msOn, msTag, msAge, msText, msLines, msRaceAdv, msDay, msSlot, msWeeks, msChoose, msForce, msForced, msTypeTxt, MS_TACJ, meiOf, RV_LINES, RIVALS, RV_TYPE, rvIds, rvRel, rvDef, TOP_ST_EXP: 0.5, gainExp, trainStep, weeksLeft, daySlots, dayStam, setPlan, cpuTune, applyPlan, buildMeet, maintainRace, motEff, mawariOf, motorEval, daysOf, adjInfo, adjStep, raceAb, migrate, closeAward, snapMeet, XP_KEYS, prizeOf, gpStand, shuffle, emptyPer, gpFin, stamStart, accOf, yearPrize, ACC, accPt, accBad, ACC_LINE, SCHED, RATE_PTS, SER_PTS, DREAM_PTS, create, advance, recordPlayer, simPlayer, standings, fillLineups, finishMeet, restMonth, review, afterReview, rateOf, meetResultOf, simRace,  };
}

