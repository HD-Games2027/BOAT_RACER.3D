  // ---- ペラ（2026-11-25）：モーターと一緒に1枚貸与。出足・伸び・回り足の3つ。1月は中間（0）で、乗り手がレース間のペラ調整で寄せる ----
  //  叩く方向（2026-11-26 ver.1126-94）：出足と伸びは逆相関（出足を+1なら伸び−1、その逆も）。回り足を+1すると出足・伸びが各−0.5
  //  −1（失敗）のときはその逆（出足−1なら伸び+1、回り足−1なら出足・伸び各+0.5）。相手側が枠を超えるときは叩けない（変化なし）
  //  1節で動かせるのは節の始め（pr0）から各±6、通しては各±15まで。次の節へ引き継ぐ（場のモーターに付いて12月まで）
  const PR_K = ['burst', 'start', 'turn'], PR_STEP = 6, PR_CAP = 15, PR_L = { burst: '出足', start: '伸び', turn: '回り足' };
  const PR_FX = { burst: { burst: 1, start: -1, turn: 0 }, start: { burst: -1, start: 1, turn: 0 }, turn: { burst: -0.5, start: -0.5, turn: 1 } };   // 1回 +1 叩いたときの3つの動き
  const peraOf = (meet, id) => { const M = meet && meet.motors && meet.motors[id]; return (M && M.pera) || { burst: 0, start: 0, turn: 0 }; };
  const prDirOf = ftac => ftac === 'makuri' ? 'start' : ftac === 'sashi' ? 'turn' : 'burst';   // 得意戦法から選びがちな方向（逃げ＝出足・まくり＝伸び・差し＝回り足）
  function prLim(M, k) { const b = (M.pr0 && M.pr0[k]) || 0; return [Math.max(-PR_CAP, b - PR_STEP), Math.min(PR_CAP, b + PR_STEP)]; }
  function peraRoom(M, k) { if (!M) return 0; const p = (M.pera && M.pera[k]) || 0; return prLim(M, k)[1] - p; }
  // この節で寄せた分（pr0 からの差）を「出足−伸びの軸 x」と「回り足 y」に分ける：差＝x×(1,−1,0)＋y×(−0.5,−0.5,1)
  // 方向を変えたとき（2026-11-25、2026-11-26 新しい叩き方に合わせて作り直し）：前の方向へ叩いた回数分を、新しい方向へ叩いたことにする。そのレースから効く
  function peraTune(M, dir, d) {
    if (!M || !d || !PR_K.includes(dir)) return 0;
    M.pera = M.pera || { burst: 0, start: 0, turn: 0 }; M.pr0 = M.pr0 || { ...M.pera };
    const nx = { ...M.pera }, fx = PR_FX[dir];
    for (const k of PR_K) {
      nx[k] = Math.round((nx[k] + d * fx[k]) * 100) / 100;
      const [lo, hi] = prLim(M, k); if (fx[k] && (nx[k] > hi + 1e-9 || nx[k] < lo - 1e-9)) return 0;   // どれか1つでも枠を超えるなら叩けない
    }
    M.pera = nx; return d;
  }
  // 転覆：次のレースからモーター性能が下がる（エース機ほど大きく最大30%、ワースト機は5%）
  function capDamage(meet, id) {
    const M = meet.motors[id]; if (!M) return 0;
    const f = 0.05 + 0.25 * mPos(meet, mAvg(M.motor));
    for (const k of ['burst', 'start', 'power']) M.motor[k] = Math.max(1, Math.round(M.motor[k] * (1 - f)));
    M.cap = (M.cap || 0) + 1; return f;
  }
  function maintain(C, meet, id) {
    const M = meet.motors[id]; if (!M || meet.mAce == null) return 0;
    const r = C.racers[id], mt = r.ab.maint ?? 30, cur = mAvg(M.motor);
    if (mt <= 50) return 0;
    // 強いモーターほど上がりにくい：(100−今の強さ)÷50 を掛ける（強さ50で今のまま・75で半分・100で0）
    const gain = (mt - 50) / 50 * (5 - 4 * mPos(meet, cur)) * Math.max(0, (100 - cur) / 50);
    if (gain <= 0) return 0;
    // 3項目に同じだけ足す（端数は持ち越し）。99を超える項目の分はほかへ回す
    M.carry = (M.carry || 0) + gain * 3; let pts = Math.floor(M.carry); M.carry -= pts;
    const ks = ['burst', 'start', 'power']; let guard = 0, i = Math.floor(rnd() * 3);
    while (pts > 0 && guard++ < 60) { const k = ks[i++ % 3]; if (M.motor[k] < 99) { M.motor[k]++; pts--; } }
    M.gain = (M.gain || 0) + gain;
    return gain;
  }
  function maintainRace(C, meet, race) {
    const out = {}; if (!race.lineup) return out;
    for (const id of race.lineup) if (!(race.res && race.res.flags && race.res.flags[id] === '欠')) out[id] = maintain(C, meet, id);
    if (race.res && race.res.flags) for (const id of race.lineup) if (race.res.flags[id] === '転') { const f = capDamage(meet, id); (race.capDmg = race.capDmg || {})[id] = Math.round(f * 100); }
    return out;
  }
  // 影響力の配分：機力（モーター）70%・選手（能力）30%。それぞれを選手全体のばらつきで割って揃えてから混ぜる
  const MOT_W = 0.70, MOT_SD = 10.4;   // MOT_SD：モーター3項目の平均のばらつき（各項目±18の3つの平均）
  let popKey = null, popVal = null;
  function popOf(C) {
    const key = C.year * 100 + C.month;
    if (key !== popKey || !popVal || popVal.C !== C) {
      const v = C.racers.filter(r => !r.isSub).map(r => rating(r.ab)), m = v.reduce((a, b) => a + b, 0) / v.length;
      popVal = { C, m, sd: Math.max(1, Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length)) }; popKey = key;
    }
    return popVal;
  }
  // CPU同士のレース（コース別基礎勝率×実力×モーター）
  function simRace(C, meet, race) {
    cpuTune(C, meet, race);
    const flags = {}, alive = [];
    const crs = KY.placeMin(race.lineup, id => meet.grad ? 1 : cMin(C, id));   // 新人の進入制限（外のコースへ）
    race.lineup.forEach((id) => {
      const i = crs.indexOf(id);
      const r = C.racers[id], m = motEff(C, meet, id), mot = (m.burst + m.start + m.power) / 3;
      const fav = r.ab.fav === (i < 2 ? 'in' : i < 4 ? 'center' : 'out') ? 2 : 0;
      const ab1 = raceAb(C, meet, id); ab1.turn = (ab1.turn ?? 30) + mawariOf(C, meet, id);   // 回り足（ペラ7：モーター3、1203-170）はターン能力に足す
      const P = popOf(C), zA = (rating(ab1) - P.m) / P.sd, zM = (mot - 50) / MOT_SD;
      const sc = 50 + (P.sd + 0.35 * MOT_SD) * (MOT_W * zM + (1 - MOT_W) * zA) + fav;   // 効きの合計は前と同じまま、機力65%・選手35%に配分
      const u = rnd(), st = Math.max(0, Math.min(100, r.ab.start ?? 30)) / 100, sty = r.ab.style ?? 50;
      const fR = (0.002 + 0.006 * (1 - st)) * (1 + 0.6 * Math.max(0, (sty - 50) / 50));   // レースと同じフライング確率
      const cR = CAP_RATE * (0.6 + sty / 100) * (1 - 0.45 * (r.ab.stam ?? 30) / 100) * (1 + 0.3 * Math.max(0, [-0.5, -0.5, 0, 0, 0.5, 0.5][i] + 0.5));      // 強気ほど・スタミナが低いほど・チルトが高いほど（外枠ほど跳ねる想定）転覆
      if (u < fR) flags[id] = 'F'; else if (u < fR + cR) flags[id] = '転';
      else alive.push({ id, w: BASE[i] * Math.exp(K * (sc - 50) / 10) });
    });
    const order = [];
    while (alive.length) {
      const sum = alive.reduce((s, x) => s + x.w, 0); let t = rnd() * sum, k = 0;
      while (k < alive.length - 1 && t > alive[k].w) { t -= alive[k].w; k++; }
      order.push(alive.splice(k, 1)[0].id);
    }
    // 残りの体力（全艇CPUのレースは物理を回さないので、ふつうに回った場合の消費＝ゴールで30減を見込む）
    const stam = {}; race.lineup.forEach(id => { stam[id] = Math.max(0, (raceAb(C, meet, id).stam ?? 30) - 30); });
    // ST（2026-12-02 ②）：物理のレースのCPUと同じ決め方（平均＝スタート能力、ばらつき＝性格）。Fは −0.01〜−0.05
    const st = {}; race.lineup.forEach(id => { const ab = C.racers[id].ab;
      st[id] = flags[id] === 'F' ? -Math.round((0.01 + rnd() * 0.04) * 100) / 100 : Math.round(Math.max(0, KY.cpuStMean(ab.start) * (1 + (rnd() * 2 - 1) * KY.cpuStSpread(ab.style))) * 100) / 100; });
    return { order, flags, sim: true, stam, st };
  }
  // 当日2回走り：同じ日の前の走りの体力の残りから、間のレース1つごとに4回復して2走目に挑む（体力の上限まで）
  const STAM_REC = 4;
  const prevRun = (meet, race, id) => meet.races.filter(r => r.day === race.day && r.rno < race.rno && r.res && !r.res.skip && r.lineup && r.lineup.includes(id) && r.res.flags[id] !== '欠').sort((a, b) => b.rno - a.rno)[0];
  const stamLeft = (r, id, max) => r.res.stam && r.res.stam[id] != null ? r.res.stam[id] : Math.max(0, max - 30);
  function stamStart(C, meet, race, id) {
    const max = Math.max(1, raceAb(C, meet, id).stam ?? 30);
    const prev = prevRun(meet, race, id);
    // あなた：レース間の過ごし方を順に当てる。休養＝上限の15%回復、準備・片付け＝5%回復、水面に出る＝5使う（0〜上限）。モーター・ペラ調整は変わらない。CPUは間のレース1つごとに4回復
    if (id === 0 && meet.slotRes) {
      const from = prev ? prev.rno : 1;
      let v = prev ? stamLeft(prev, id, max) : max, used = false;
      const sl = daySlots(meet, race.day);
      for (let k = from; k < race.rno; k++) {
        if (sl[k - 1] && sl[k - 1].type === 'prep') { v = Math.min(max, v + PREP_REC * max); continue; }   // 準備・片付けの間：上限の5%回復
        const o = meet.slotRes[slotKey(race.day, k)]; if (!o) continue;
        if (o.kind === 'rest') v = Math.min(max, v + REST_REC * max);
        if (o.kind === 'water') { v = Math.max(0, v - WATER_STAM); used = true; }
      }
      return prev || used ? Math.round(v * 10) / 10 : null;
    }
    if (!prev) return null;
    return Math.min(max, stamLeft(prev, id, max) + STAM_REC * (race.rno - prev.rno - 1));
  }
  // その節の勝率（期の勝率と同じ数え方：格の着順点、優勝戦は+1/+2、F・L・失格などは出走1・0点、欠場は数えない）
  function meetRate(meet, id) {
    if (!meet || meet.grad) return null;
    const T = RATE_PTS[meet.grade]; if (!T) return null;
    let n = 0, pts = 0;
    for (const race of meet.races) {
      if (!race.res || race.res.skip || !race.lineup || !race.lineup.includes(id)) continue;
      const f = race.res.flags[id], pl = race.res.order.indexOf(id);
      if (f === '欠') continue;
      n++; if (f || pl < 0) continue;
      pts += T[pl] + (race.kind === '優勝戦' ? (pl <= 2 ? 1 : 2) : 0);
    }
    return n ? { n, pts, rate: pts / n } : null;
  }
  // 結果を期の勝率へ反映
  function applyRes(C, meet, race) {
    if (race.res.skip || race.applied) return;
    race.applied = true;
    h2hAdd(C, race);
    logRace(C, meet, race);   // 全艇の着・STを記録（2026-12-02 ②）
    if (meet.grad) return;   // 卒業記念は期の勝率・賞金に入らない
    const T = RATE_PTS[meet.grade];
    race.lineup.forEach(id => {
      const p = C.racers[id].per, f = race.res.flags[id], pl = race.res.order.indexOf(id);
      if (f === '欠') return;
      p.pt = accPt(p) + accAdd(race.kind, f, race.res.foul && race.res.foul[id], race.res.rs && race.res.rs[id]); p.n++;
      if (f) {
        if (f === 'F') { p.F++; if (id === 0) C.pRestNext = true; else if (!C.racers[id].isSub && !C.fQueue.includes(id)) C.fQueue.push(id); }
        return;
      }
      let pts = T[pl];
      if (race.kind === '優勝戦') pts += pl <= 2 ? 1 : 2;
      p.pts += pts;
      if (pl === 0) p.w1++; if (pl === 1) p.w2++;
      if (race.kind === '優勝戦') { p.yu++; if (pl === 0) p.v++; }
      p.prize = (p.prize || 0) + prizeOf(meet.grade, race.kind, pl, race.sect);
    });
    msGradCheck(C, meet);   // 予選が終わったら師匠の卒業を判定
  }
  // 次のあなたのレース（なければ null）まで進める
  function advance(C, meet) {
    fillLineups(meet);
    for (const race of meet.races) {
      if (race.res) continue;
      if (!race.lineup) { fillLineups(meet); if (!race.lineup) return false; }
      if (!race.lineup.length) { race.res = { order: [], flags: {}, skip: true }; continue; }
      if (race.lineup.includes(0) && !meet.autoPlayer) return race;
      race.res = simRace(C, meet, race); applyRes(C, meet, race); maintainRace(C, meet, race); fillLineups(meet);
    }
    meet.done = true;
    return null;
  }
  function recordPlayer(C, meet, race, res) { race.res = res; applyRes(C, meet, race); race.maint = maintainRace(C, meet, race); rtPre(C, race, meet); rtPost(C, race, meet); fillLineups(meet); return race.maint; }
  function simPlayer(C, meet, race) { recordPlayer(C, meet, race, simRace(C, meet, race)); }

  // 開催中の1着の数（フライング・欠場などは除く）。1勝ごとに成績ポイント+1
  function meetWins(meet, id = 0) {
    let n = 0;
    for (const r of meet.races) if (r.lineup && r.lineup.includes(id) && r.res && !r.res.flags[id] && r.res.order[0] === id) n++;
    return n;
  }
  // 開催中のフライングの本数（2026-11-24）
  function meetFs(meet, id = 0) { let n = 0; for (const r of meet.races) if (r.lineup && r.lineup.includes(id) && r.res && r.res.flags && r.res.flags[id] === 'F') n++; return n; }
  // 予選・準優・優勝戦のある開催の、選手1人の成績（t＝頭に付けることば。グランプリのシリーズは「シリーズ」）
  function serResult(meet, id, fin, t) {
    const semis = meet.races.filter(r => r.kind === '準優勝戦'), st = standings(meet), si = st.findIndex(s => s.id === id), me = st[si], yrank = si + 1;
    if (fin.lineup && fin.lineup.includes(id)) {
      const pl = fin.res ? fin.res.order.indexOf(id) : -1;
      return { code: pl === 0 ? 'V' : 'Y', text: t + (pl === 0 ? '優勝' : pl > 0 ? `優出${pl + 1}着` : `優出（${fin.res ? fin.res.flags[id] || '失格' : '—'}）`), yrank };
    }
    if (semis.some(r => r.lineup && r.lineup.includes(id))) return { code: 'S', text: t + '準優敗退', yrank };
    if (me && me.out) return { code: 'X', text: t + '賞典除外', yrank };
    return { code: 'Q', text: `${t}予選${yrank}位`, yrank };
  }
  function meetResultOf(meet, id) {
    if (meet.gp) return gpResultOf(meet, id);
    return serResult(meet, id, meet.races.find(r => r.kind === '優勝戦'), '');
  }
  function summarize(C, mm, meet) {
    const fin = meet.gp ? gpFin(meet, 'gp') : meet.races.find(r => r.kind === '優勝戦');
    mm.winner = fin.res && fin.res.order.length ? fin.res.order[0] : null;
    mm.final = fin.lineup ? fin.lineup.slice() : [];
    mm.finalOrder = fin.res ? fin.res.order.slice() : [];
    if (mm.hasPlayer) mm.playerRes = meetResultOf(meet, 0);
    ladyDone(C, mm, meet);   // 女子のG3：11月のG1の選出用に順位を残す
    yngDone(C, mm, meet);   // ルーキーシリーズとヤングレーサーチャンピオン
    // ライバルの節の成績（比較表用）と通算優勝
    mm.rv = {}; for (const id of meet.ids) if (C.racers[id].isRival || C.racers[id].isMaster || C.racers[id].isKid) { const x = meetResultOf(meet, id); mm.rv[id] = { code: x.code, text: x.text, w: meetWins(meet, id), f: meetFs(meet, id) }; }
    if (!mm.rvCounted) { mm.rvCounted = true; C.rvV = C.rvV || {};
      for (const w of [mm.winner, meet.gp ? (gpFin(meet, 'ser') && gpFin(meet, 'ser').res && gpFin(meet, 'ser').res.order[0]) : null]) if (w != null && C.racers[w] && C.racers[w].isRival) C.rvV[w] = (C.rvV[w] || 0) + 1; }
    // SGの優勝者（過去1年のSG優勝者の選出用。シリーズ優勝もSG優勝として数える）
    if (mm.grade === 'SG') { C.sgV = C.sgV || [];
      for (const [w, nm] of [[mm.winner, mm.name], [meet.gp ? (gpFin(meet, 'ser') && gpFin(meet, 'ser').res && gpFin(meet, 'ser').res.order[0]) : null, mm.serName]])
        if (w != null && !C.sgV.some(x => x.y === C.year && x.m === C.month && x.name === nm)) C.sgV.push({ y: C.year, m: C.month, name: nm, id: w }); }
    // 年間表彰用：その年の優勝者を格つきで記録
    if (mm.winner != null) {
      C.yrV = C.yrV || [];
      if (!C.yrV.some(x => x.y === C.year && x.m === C.month && x.name === mm.name)) C.yrV.push({ y: C.year, m: C.month, g: mm.grade, name: mm.name, id: mm.winner });
    }
    // グランプリシリーズの優勝（SGの優勝として数える）
    if (meet.gp) {
      const sf = gpFin(meet, 'ser');
      mm.serWinner = sf && sf.res && sf.res.order.length ? sf.res.order[0] : null;
      if (mm.serWinner != null && !C.yrV.some(x => x.y === C.year && x.m === C.month && x.name === mm.serName)) C.yrV.push({ y: C.year, m: C.month, g: mm.grade, name: mm.serName, id: mm.serWinner });
    }
  }

  // あなたの開催が終わったら月を締める
  function finishMeet(C) {
    if (C.phase === 'grad' && C.cur && C.cur.done) return finishGrad(C);
    if (C.phase !== 'meet' || !C.cur || !C.cur.done) return;
    const meet = C.cur, mm = C.monthMeets[meet.idx];
    festHome(C);   // 開催にいなかった人からの電話（10i_fest.js）
    applyPlan(C, meet, 99, 0);   // 残りの訓練の枠をまとめて反映
    summarize(C, mm, meet); poolBack(C, meet);
    const rides = [];
    for (const r of meet.races) if (r.lineup && r.lineup.includes(0) && r.res) {
      const f = r.res.flags[0], pl = r.res.order.indexOf(0);
      rides.push({ kind: r.kind, day: r.day, rno: r.rno, p: f || pl + 1 });
    }
    // 能力ポイント：開催中に1回でも1着を取れば1ポイント（勝ち数は問わない）。付与は月末の一括処理（endMonth）で行う
    const wins = meetWins(meet), pts = wins > 0 ? 1 : 0;
    const hName = meet.gp && !meet.gpIds.includes(0) ? mm.serName : mm.name;   // シリーズから出た場合はシリーズの名前
    const mr = meetRate(meet, 0);
    C.hist.push({ year: C.year, month: C.month, grade: mm.grade, name: hName, res: mm.playerRes, rides, pts, wins, fs: meetFs(meet), ...(mr ? { mRate: mr.rate } : {}) });
    C.cur = null;
    endMonth(C);
  }
  function restMonth(C) {
    if (C.phase !== 'rest') return;
    // フライング休み：4週とも訓練所（スタート）。月の休みの3週間はなし
    const st0 = C.racers[0].ab.start, wk = []; for (let i = 0; i < 4; i++) wk.push(fTrainWeek(C));
    C.fTrain = { year: C.year, month: C.month, from: st0, to: C.racers[0].ab.start, wk, exp: 4 }; C.trainLeft = 0;
    C.hist.push({ year: C.year, month: C.month, grade: '—', name: 'F休み（30日）', res: { code: 'R', text: '休み' }, rides: [], fTrain: C.fTrain });
    endMonth(C, true);
  }
  function endMonth(C, rest = false) {
    ageMonth(C);   // ③：成長・衰え（CPUは成長曲線、あなたは50歳から上限が下がる、ライバルは維持のあと下がる）
    m12Push(C);   // 過去1年の成績（SGの選出用）に今月分を足す
    // ライバル：毎月の成長と、節ごとの比較表（級別審査の前の当期成績で）
    if (rvIds(C).length) { rvGrow(C, (C.restIds || []).filter(id => !(C.lvIds || []).includes(id))); loveMonth(C); }   // ⑦d：産休・育休はF休みの訓練所の分なし
    famMonth(C); kidMonth(C);   // ⑦c1：ライバルの結婚・二世・30歳のイベント・選手以外との結婚（ライバルがいなくても子供・二世は進む）
    mrMonth(C);   // マイルームの記録
    if (rvIds(C).length) rvSnap(C);   // ⑥：今月のあなたの成績で好感度（ひとことの前に）
    // 月末の一括処理：この月の成績ポイント（節の成績＋開催中の勝利）をまとめて付与
    C.monthPts = 0;   // 毎月の能力ポイントはなし（2026-11-21：成長は経験値だけ）。たまっている分は使える
    C.pRest = !!C.pRestNext || !!C.pRestHold; C.pRestNext = false; C.pRestHold = false;   // ⑦d：産休・育休の間のF休みは復帰のあとへ
    if (C.month === 12) { review(C); C.award = awards(C); C.phase = 'award'; return; }   // SG（12月）が終わったら年間表彰 → 後期の級別審査
    if (C.month === 6) { review(C); C.phase = 'review'; return; }
    C.month++; startMonth(C);
  }

