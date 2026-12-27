  // ---- 師匠（2026-11-25）：あなたと同じ得意戦法・性格のA2選手。デビューから付き、レース（1マークの戦法）・レース間の行動・月の休みの方針を出す ----
  //  方針どおりに過ごすと、その行動の経験値が1.1倍。A2以上に上がったあと、同じ開催の予選順位で師匠を上回ったら卒業（以後アドバイスなし・ライバルと同じ扱い）
  //  師匠は5年目の年末に引退（卒業していなくても）。引退した枠には新人が入る（その年のB2の引退は1人少なくなる）
  const MS_BONUS = 1.1, MS_AGE0 = 44;
  const msBand = s => s >= 67 ? 'hot' : s <= 33 ? 'calm' : 'mid';
  const MS_TACJ = { nige: '逃げ', sashi: '差し', makuri: 'まくり' };
  const MS_LINES = {
    hot: {
      intro: '今日からお前の面倒を見る{ms}だ。{tac}一本で食ってきた。甘いレースをしたら容赦なく叱るぞ、ついて来い！',
      head: ['いいか{mei}、', '{mei}、よく聞け。', 'ビビるなよ{mei}。'], tail: ['迷ったら握れ！', '攻めて負けるなら文句は言わん。', '思い切りだけは忘れるな！'],
      day: '体力のあるうちは乗って覚えろ。レースの前だけはしっかり休め。', mon: '休みも勝負のうちだぞ！',
      cele: '予選で俺の上を行くとは……やりやがったな、{mei}！ A級に上がって、師匠を抜いた。おめでとう！',
      celeA1: 'A1か……やりやがったな、{mei}！ これでお前はA1の番組、同じレースで当たることもそうはない。おめでとう！',
      celeA1s: 'A1か……やりやがったな、{mei}！ これで俺と同じA1の番組だ。次からは同じレースで真っ向勝負、手加減はせんぞ。おめでとう！',   // 1203-167：師匠もA1のとき
      grad: 'もう俺が教えることは何もない。今日でお前は卒業だ。次からは同じ水面の敵だ、手加減はせんぞ！',
      retG: '俺はこの年で引退する。最後に弟子に抜かれて終われるなら本望だ。{mei}、てっぺんを獲れよ！',
      retN: '悪いな{mei}、お前の卒業を見届ける前に引退だ。だが俺の教えは全部お前の中にある。必ず俺を超えたと証明しろ！',
      alert: { ahead: 'まだまだ俺の方が上だ。卒業したからって調子に乗るなよ！', even: '元師匠だからって道は譲らん。真っ向勝負だ！', behind: '今じゃお前の方が格上か。だが簡単には負けてやらんぞ！' },
    },
    mid: {
      intro: '今日から君の師匠になる{ms}だ。{tac}を武器にやってきた。焦らず一つずつ積み上げていこう。',
      head: ['{mei}、', 'いいか{mei}。', ''], tail: ['落ち着いていけ。', '自分のレースをすればいい。', '結果は後からついてくる。'],
      day: '空いた間は調整に使って、レースの前は体力を戻しておこう。', mon: '一つずつ積み上げていこう。',
      cele: '予選で私を上回ったか……見事だ、{mei}。A級に上がり、師匠を越えた。本当におめでとう。',
      celeA1: 'A1昇格、見事だ、{mei}。これからはA1の番組で走る身だ。同じレースで教えることももうないだろう。本当におめでとう。',
      celeA1s: 'A1昇格、見事だ、{mei}。これからは私と同じA1の番組で走る。教える側と教わる側ではなく、同じレースを争う選手同士だ。本当におめでとう。',
      grad: 'これで君は卒業だ。もう教えることはない。これからは一人の選手として、全力でぶつかってきなさい。',
      retG: 'この年をもって引退する。弟子の成長を水面で見届けられて幸せだった。これからも精進しなさい。',
      retN: '君の卒業を見届けられないまま引退するのは心残りだ。だが君ならきっと大丈夫。自分を信じて走りなさい。',
      alert: { ahead: '卒業はしたが、まだ道は譲らないよ。胸を貸そう。', even: '同じ開催か。遠慮はいらない、正々堂々やろう。', behind: '今では君の方が上だね。だが私もまだ現役だ、簡単にはいかないよ。' },
    },
    calm: {
      intro: '{ms}です。今日から君を預かります。{tac}で長くやってこられたのは、無理をしなかったからです。まずは事故なく、確実に。',
      head: ['{mei}さん、', 'いいですか、', ''], tail: ['無理はしないこと。', '事故だけは避けましょう。', '確実に、一つでも上の着を。'],
      day: 'まずは体力。余裕のある間だけ調整しましょう。', mon: '地道な積み重ねが一番の近道です。',
      cele: '予選で私より上に……よくここまで来ましたね、{mei}さん。A級に上がって、師匠を越えた。おめでとう。',
      celeA1: 'A1昇格、おめでとう、{mei}さん。これからはA1の番組ですから、同じレースで走ることも少なくなりますね。よくここまで来ました。',
      celeA1s: 'A1昇格、おめでとう、{mei}さん。これからは私と同じA1の番組ですね。同じレースで走るときは、一人の選手として向き合いましょう。よくここまで来ました。',
      grad: '今日で卒業です。もう私から教えることはありません。これからは同じ水面の選手として、よろしくお願いします。',
      retG: 'この年で引退します。大きな事故なく走り切れたこと、そして君の卒業を見届けられたことが誇りです。',
      retN: '君の卒業を見届ける前に引退することになりました。焦らず、確実に。君ならきっと私を越えられます。',
      alert: { ahead: 'まだ私の方が上のようですね。卒業した今こそ、気を抜かずに。', even: '同じ開催ですね。お互い事故なく、いいレースを。', behind: '今では君の方が強い。でも、隙があれば遠慮なく突きますよ。' },
    },
  };
  const msR = C => { if (!C.ms || C.ms.ret) return null; const r = C.racers[C.ms.id]; return r && r.isMaster ? r : null; };   // 師匠（引退後は null）
  const msOn = C => !!(msR(C) && !C.ms.grad);   // アドバイスが出る（卒業前）
  const msTag = (C, id) => { const r = C.racers[id]; return r && r.isMaster && C.ms && !C.ms.ret ? (C.ms.grad ? 'old' : 'ms') : null; };
  const msAge = C => { const r = C.ms && C.racers[C.ms.id]; return r && r.isMaster && r.b != null ? C.year - r.b : MS_AGE0 + (C.year - 1); };   // 師匠の年齢（その選手の年齢）
  function msText(C, t) {
    const M = msR(C) || { name: (C.ms && C.ms.name) || '', ab: { ftac: 'nige' } };
    return t.replace(/\{oya\}/g, oyaOf(C)).replace(/\{mei\}/g, meiOf(C.racers[0].name)).replace(/\{ms\}/g, M.name).replace(/\{tac\}/g, MS_TACJ[M.ab.ftac] || '逃げ');
  }
  function msLines(C) { const M = msR(C); return (C.ms && C.ms.par ? PAR_LINES : MS_LINES)[msBand(M ? (M.ab.style ?? 50) : (C.ms && C.ms.band === 'hot' ? 80 : C.ms && C.ms.band === 'calm' ? 20 : 50))]; }
  const pick1 = a => a[Math.floor(rnd() * a.length)];
  // ⑤（2026-12-03）：師匠はA1・A2の49歳以下で、得意戦法があなたと同じ選手から6人の候補を出し、あなたが選ぶ
  //  師匠の能力・性格・型（戦法タイプ×部品タイプ）はその選手のまま。訓練の方針は「師匠と同じ型」に育てる向き
  //  方針に従った割合（前の3か月）が師匠の性格の閾値（強気60%・ふつう50%・慎重40%）を下回ると、その月の訓練の中身は師匠の方針に固定（強制）
  function msAssign(C, r) {
    r.isMaster = true;
    C.ms = { id: r.id, name: r.name, band: msBand(r.ab.style ?? 50), intro: false, grad: null, ret: null };
    delete C.msCand;
  }
  const msCandOk = (C, r) => r && (r.cls === 'A1' || r.cls === 'A2') && !r.isPlayer && !r.isRival && !r.isSub && !r.isMaster && r.b != null && ageOf(C, r) <= 49 && r.ab.ftac === (C.racers[0].ab.ftac || 'nige');
  function msCandPick(C) {
    const pool = C.racers.filter(r => msCandOk(C, r)); if (!pool.length) return false;
    const a1 = shuffle(pool.filter(r => r.cls === 'A1')), a2 = shuffle(pool.filter(r => r.cls === 'A2'));
    const out = [...a1.slice(0, 3), ...a2.slice(0, 3)]; for (const r of [...a1.slice(3), ...a2.slice(3)]) if (out.length < 6) out.push(r);
    out.sort((a, b) => LVN[b.cls] - LVN[a.cls] || abSum(b.ab) - abSum(a.ab));
    C.msCand = out.map(r => r.id); return true;
  }
  function msChoose(C, id) {
    if (C.ms || !C.msCand || !C.msCand.includes(id) || !msCandOk(C, C.racers[id])) return false;
    msAssign(C, C.racers[id]); return true;
  }
  // 互換：師匠がいない古いセーブは候補を出す
  // 師匠の型（戦法タイプ×部品タイプ）の能力の比率（5能力、合計1）
  const msW = M => typeW(M.tt || M.ab.ftac || 'all', M.pt || ptOf(M.ab));
  const msTypeTxt = M => `${BIO_L.tt[M.tt || M.ab.ftac] || '—'}・${BIO_L.pt[M.pt || ptOf(M.ab)] || '—'}`;
  // 方針に従ったか（月ごと）：C.msOb[ym] = [従った数, 方針の数]
  function msObs(C, ok) {
    const ym = C.year * 100 + C.month, O = C.msOb = C.msOb || {}, e = O[ym] = O[ym] || [0, 0];
    e[1]++; if (ok) e[0]++;
    for (const k of Object.keys(O)) if (+k < ym - 100) delete O[k];   // 1年より前は捨てる
  }
  const MS_TH = { hot: 0.6, mid: 0.5, calm: 0.4 }, MS_OB_MON = 3, MS_OB_MIN = 12;
  // 今月は強制か：前の3か月（今月は入れない）の従った割合が閾値より下、かつ方針が12回以上
  function msForce(C) {
    if (!msOn(C)) return null;
    const ym = C.year * 100 + C.month;
    if (C.msF && C.msF.ym === ym) return C.msF;
    const M = msR(C), th = MS_TH[msBand(M.ab.style ?? 50)], O = C.msOb || {};
    let ok = 0, n = 0, y = C.year, m = C.month;
    for (let i = 0; i < MS_OB_MON; i++) { m--; if (m < 1) { m = 12; y--; } const e = O[y * 100 + m]; if (e) { ok += e[0]; n += e[1]; } }
    const rate = n ? ok / n : null, on = n >= MS_OB_MIN && rate < th;
    C.msF = { ym, on, rate, n, th, seen: !on };
    if (on) { const L = msLines(C); C.msF.text = msText(C, L.force || MS_FORCE[msBand(M.ab.style ?? 50)]); }
    return C.msF;
  }
  const msForced = C => { const F = msForce(C); return !!(F && F.on); };
  const MS_FORCE = {
    hot: '{mei}、最近は俺の言うことを聞いてないな。今月の訓練は全部俺が決める。黙ってついて来い！',
    mid: '{mei}、このところ方針から外れることが多いね。今月の訓練は私の言うとおりにやってもらうよ。',
    calm: '{mei}さん、最近は方針どおりに過ごせていませんね。今月の訓練は私が決めた内容でお願いします。',
  };
  // ---- 新人の進入制限（2026-11-25）：あなた・ライバル（1年目）・新人（デビューの年）。走りを計算しないレース（simRace）と3D版のレース（lineup.js）の両方で使う ----
  //  デビューから半年、または1着を取るまで＝6コースだけ／デビューから1年、またはB1昇格、または優勝1回まで＝4コースより外
  function cMin(C, id) {
    const r = C.racers[id]; if (!r || r.isSub || r.isMaster) return 1;
    const y0 = id === 0 || (r.isRival && !r.rvCur) ? (r.dy ?? 1) : r.rookie; if (!y0) return 1;   // ⑦c1：子供はデビューの年から
    const el = (C.year - y0) * 12 + (C.month - 1); if (el < 0 || el >= 12) return 1;
    const w1 = ((r.yr && r.yr.w1) || 0) + ((r.per && r.per.w1) || 0), v = ((r.yr && r.yr.v) || 0) + ((r.per && r.per.v) || 0);
    if (el < 6 && !w1) return 6;
    if (r.cls === 'B2' && !v) return 4;
    return 1;
  }
  // ---- 進入制限の節目を師匠が説明する（2026-12-27 依頼）：6コースだけ → 4〜6コース → 自由 ----
  //  C.limT = [デビューの年, 最後に伝えた段階]。書き方は [強気, ふつう, 慎重]。HOW は、前の段階から変わったときだけ頭に付ける
  const LIM_HOW = {
    w: ['初めての1着だな、{mei}！ ', '初1着おめでとう、{mei}。', '初めての1着、おめでとうございます、{mei}さん。'],
    h: ['{mei}、デビューから半年だ。', '{mei}、デビューから半年が経ったね。', '{mei}さん、デビューから半年になりました。'],
    v: ['初優勝だな、{mei}！ ', '初優勝おめでとう、{mei}。', '初優勝、おめでとうございます、{mei}さん。'],
    c: ['B1に上がったな、{mei}！ ', 'B1昇格おめでとう、{mei}。', 'B1昇格、おめでとうございます、{mei}さん。'],
    y: ['{mei}、デビューから1年だ。', '{mei}、デビューから1年が経ったね。', '{mei}さん、デビューから1年になりました。'],
  };
  const LIM_T = {
    6: ['新人のうちは、どの枠でも6コースだ。内のコースは艇が密集して、引き波も当たりも多い。まずは外から、握って回る感覚を体に入れろ！', '新人のうちは、どの枠でも6コースから走る。内のコースは艇が密集して、引き波も多い。まずは外から、しっかり握って回ることを覚えよう。', '新人のうちは、どの枠でも6コースから走ります。内のコースは艇が密集して、事故になりやすいからです。まずは外から、確実に回ることを覚えましょう。'],
    4: ['ここからは4〜6コースだ。1〜3号艇なら、4〜6コースのどこから行くか自分で選べ。4〜6号艇なら枠番どおりだ。内の駆け引きはまだ早い。助走の長いコースで、攻め方を覚えろ！', 'ここからは4〜6コースに入れる。1〜3号艇のときは、4〜6コースから自分で選べる。4〜6号艇のときは枠番どおりだ。内の駆け引きは難しいから、まずは助走の長いコースで攻め方を覚えよう。', 'ここからは4〜6コースに入れます。1〜3号艇のときは、4〜6コースから選べます。4〜6号艇のときは枠番どおりです。内の駆け引きは難しいので、まずは助走の長いコースで経験を積みましょう。'],
    1: ['進入の制限はもうない。1号艇なら1コース、ほかの枠でも内を狙うかどうかは自分で決めろ。ただし、内へ動けば助走は短くなる。覚悟して選べ！', 'もう進入の制限はない。枠なりでも、内を狙う前付けでも、自分で選べる。ただし、内へ動くほど助走は短くなるから、よく考えて決めよう。', 'もう進入の制限はありません。枠なりでも、内を狙う前付けでも、自分で選べます。ただし、内へ動くほど助走は短くなります。迷ったら枠なりで構いません。'],
  };
  function limNews(C) {
    const r = C.racers[0], y0 = r.dy ?? 1, el = (C.year - y0) * 12 + (C.month - 1), s = cMin(C, 0), P = C.limT && C.limT[0] === y0 ? C.limT[1] : null;
    if (P === s || el < 0) return null;
    if (P == null && s === 1 && el >= 12) { C.limT = [y0, 1]; return null; }   // 制限がとっくに終わっているセーブ
    const w = ((r.yr && r.yr.w1) || 0) + ((r.per && r.per.w1) || 0), v = ((r.yr && r.yr.v) || 0) + ((r.per && r.per.v) || 0);
    const how = P == null ? null : s === 4 ? (w ? 'w' : 'h') : s === 1 ? (el >= 12 ? 'y' : v ? 'v' : r.cls !== 'B2' ? 'c' : 'y') : null;
    const M = msOn(C) ? msR(C) : null, b = M && msBand(M.ab.style ?? 50), T = !M ? 1 : b === 'hot' ? 0 : b === 'calm' && !C.ms.par ? 2 : 1;
    return { s, name: M && M.name, here: !(C.cur && C.cur.drawn) || !!(M && C.cur.ids.includes(M.id)), text: M && msText(C, (how ? LIM_HOW[how][T] : '') + LIM_T[s][T]) };   // here＝話せる所にいるか（開催中は電話もできない）
  }
  const limTold = (C, s) => { C.limT = [C.racers[0].dy ?? 1, s]; };
  // ---- 出走表の平均ST（2026-12-27 依頼）：前の月までの6か月に、実際に走ったレースから。F・出遅れ・欠場・卒業記念は数えない。1走もなければ null ----
  function avgSt(C, id) {
    const r = C.racers[id]; let s = 0, n = 0;
    for (const y of [C.year - 1, C.year]) { const L = mrLog(((r && r.lg) || {})[y]); for (const m in L) { const d = (C.year - y) * 12 + C.month - m; if (d >= 1 && d <= 6) { s += L[m].sts; n += L[m].stn; } } }
    return n ? s / n : null;
  }
  // ---- 師匠のレースアドバイス：1マークの戦法（コース・モーター・風・内の艇のスタート） ----
  function msRaceAdv(C, meet, race) {
    if (!msOn(C) || meet.grad || !race.lineup || !race.lineup.includes(0)) return null;
    if (race.msAdv) return race.msAdv;
    const M = msR(C), L = msLines(C), ft = M.ab.ftac || 'nige';
    const crs = KY.placeMin(race.lineup, id => cMin(C, id)), c = crs.indexOf(0) + 1;   // 新人の進入制限のあとの並び
    const mot = motEff(C, meet, 0), cond = meet.conds[race.day - 1] || {};
    const inn = crs.slice(0, c - 1).map(id => C.racers[id]);
    const fast = inn.length ? inn.reduce((x, r) => (r.ab.start ?? 30) > (x.ab.start ?? 30) ? r : x) : null;
    const tail = cond.dir === 'tail' && cond.ws >= 3, head = cond.dir === 'head' && cond.ws >= 3;
    const nobi = mot.start >= 60, deashi = mot.burst >= 60;
    let tac;
    if (c === 1) tac = 'nige';
    else if (c === 2) tac = ft === 'makuri' && nobi && head ? 'makuri' : 'sashi';
    else if (c === 3) tac = ft === 'makuri' ? 'makuri' : ft === 'sashi' ? 'sashi' : (nobi || head ? 'makuri' : 'sashi');
    else if (c === 4) tac = ft === 'sashi' ? 'sashi' : fast && (fast.ab.start ?? 30) >= 70 && ft !== 'makuri' ? 'makurizashi' : 'makuri';
    else tac = ft === 'sashi' ? 'sashi' : ft === 'makuri' && nobi && head ? 'makuri' : 'makurizashi';
    const ds = msBand(M.ab.style ?? 50) === 'calm' && !C.ms.par, J = (a, b) => ds ? b : a;   // 慎重な師匠は です・ます（親はふだんの話し方）
    const body = ds ? { nige: 'インは先に回った者の勝ちです。1マークは先マイで押し切りましょう。', sashi: '1マークは差し。内の艇が流れた懐を突きましょう。', makuri: '1マークはまくり。スタートで前に出て、内を一気に叩きましょう。', makurizashi: '1マークはまくり差し。外を回ると見せて、内の艇の間を割りましょう。' }[tac]
      : { nige: 'インは先に回った者の勝ちだ。1マークは先マイで押し切れ。', sashi: '1マークは差し。内の艇が流れた懐を突け。', makuri: '1マークはまくり。スタートで前に出て、内を一気に叩け。', makurizashi: '1マークはまくり差し。外を回ると見せて、内の艇の間を割れ。' }[tac];
    const why = [];
    why.push(J(`${c}コースだ`, `${c}コースです`));
    if (deashi && nobi) why.push(J('足はいい', '足はいいですね')); else if (deashi) why.push(J('出足がいい', '出足がいいですね')); else if (nobi) why.push(J('伸びがある', '伸びがありますね')); else if (mot.burst < 45 && mot.start < 45) why.push(J('足は弱めだ', '足は弱めです'));
    if (tail) why.push(J('追い風で内が残りやすい', '追い風で内が残りやすいです')); else if (head) why.push(J('向かい風でまくりが届きやすい', '向かい風でまくりが届きやすいです'));
    if (fast && c > 1 && (fast.ab.start ?? 30) >= 70) why.push(J(`内の${fast.name.split(/[\s　]/)[0]}はスタートが速い`, `内の${fast.name.split(/[\s　]/)[0]}さんはスタートが速いです`));
    const text = msText(C, pick1(L.head) + why.join('。') + '。' + body + pick1(L.tail));
    race.msAdv = { tac, c, text };
    return race.msAdv;
  }
  // ---- 師匠のレース間の方針（その日の朝に1日分）：次の出場の前に体力の目安（上限の 強気60%・ふつう75%・慎重90%、ただし1レース分30＋余裕 強気3・ふつう6・慎重10 は必ず）まで戻すことを優先し、余裕のある間で訓練 ----
  const MS_DAY_V = 3, MS_RACE_STAM = 30;   // MS_DAY_V：方針の作り方の版（古い保存データの方針は作り直す）。MS_RACE_STAM：ふつうに回ったときの1レースの消費
  function msDay(C, meet, d) {
    if (!msOn(C) || meet.grad) return null;
    meet.msAdv = meet.msAdv || {};
    const c0 = meet.msAdv['d' + d];
    if (c0 && c0.v === MS_DAY_V) return c0;
    const sl = daySlots(meet, d); if (!sl.length || !sl[0].known) return null;
    const M = msR(C), band = msBand(M.ab.style ?? 50), L = msLines(C), ab = C.racers[0].ab, max = Math.max(1, raceAb(C, meet, 0).stam ?? 30);
    // 2026-11-26：レースは上限に関係なく約30使う（直線20＋ターン6回で10）ので、割合だけだと上限が低いうちはレース中に体力が切れる。
    //  目安＝max(上限×割合, 1レース分30＋性格の余裕（強気3・ふつう6・慎重10）)。上限より上にはしない（上限が足りなければ満タンで出る）
    const tgt = Math.min(max, Math.max({ hot: 0.6, mid: 0.75, calm: 0.9 }[band] * max, MS_RACE_STAM + { hot: 3, mid: 6, calm: 10 }[band]));
    const W5 = msW(M), scK = { water: 'turn', prop: 'prop', motor: 'maint' };   // ⑤：師匠と同じ型に近づく順（いちばん足りない能力の訓練から）
    const pri = ['water', 'prop', 'motor'].sort((a, b) => (ab[scK[a]] ?? 30) / W5[scK[a]] - (ab[scK[b]] ?? 30) / W5[scK[b]]);
    const own = r => meet.races.find(x => x.day === d && x.rno === r && x.lineup && x.lineup.includes(0));
    const Mo = meet.motors[0], pdir = prDirOf(M.ab.ftac), pt = -peraRoom(Mo, pdir) + KY.TUNE_MAX;   // ペラは師匠の得意戦法の方向（残りの余地で判断）
    let v = max, nM = 0, nP = 0; const cnt = { water: 0, rest: 0, motor: 0, prop: 0 };
    for (let r = 1; r < DAY_RACES; r++) {
      const rr = own(r); if (rr) v = rr.res && rr.res.stam && rr.res.stam[0] != null ? rr.res.stam[0] : Math.max(0, v - 30);
      const x = sl[r - 1]; if (x.type === 'prep') { v = Math.min(max, v + PREP_REC * max); continue; }
      let nxt = null; for (let q = r + 1; q <= DAY_RACES; q++) if (own(q)) { nxt = q; break; }
      let rec = 0; if (nxt) for (let q = r + 1; q < nxt; q++) rec += sl[q - 1].type === 'prep' ? PREP_REC * max : REST_REC * max;   // この間のあと、次の出場までに回復できる分（残りを全部休養にした場合）
      const need = nxt ? tgt : 0, canW = ab.turn < 100 && v >= WATER_STAM && v - WATER_STAM + rec >= need;
      let k = 'rest';
      if (Math.min(max, v + rec) >= need) {
        for (const t of pri) {
          if (t === 'water' && canW) { k = t; break; }
          if (t === 'motor' && nM < 4) { k = t; break; }
          if (t === 'prop' && pt + nP < KY.TUNE_MAX && nP < 4) { k = t; break; }
        }
        if (k === 'rest' && canW) k = 'water';
      }
      if (k === 'motor') nM++; if (k === 'prop') nP++;
      if (k === 'rest') v = Math.min(max, v + REST_REC * max); if (k === 'water') v = Math.max(0, v - WATER_STAM);
      meet.msAdv[slotKey(d, r)] = k; cnt[k]++;
    }
    const KN = { water: '水面', motor: 'モーター', prop: 'ペラ', rest: '休養' };
    const sum = Object.entries(cnt).filter(([, n]) => n).map(([k, n]) => `${KN[k]}${n}`).join('・');
    meet.msAdv['d' + d] = { v: MS_DAY_V, text: c0 && c0.text ? c0.text : msText(C, L.day), sum, pdir, tgt: Math.ceil(tgt) };
    if (msForced(C)) { meet.msF = true; for (const x of sl) if (x.type === 'train') { const key = slotKey(d, x.rno); if (!(meet.slotRes && meet.slotRes[key]) && meet.msAdv[key]) { meet.plan = meet.plan || {}; meet.plan[key] = meet.msAdv[key]; } } if (pdir) meet.pdir = pdir; }   // 強制の月：予定を師匠の方針に固定
    return meet.msAdv['d' + d];
  }
  const msSlot = (meet, d, r) => meet.msAdv ? meet.msAdv[slotKey(d, r)] || null : null;
  // ---- 師匠の月の休みの方針（3週）：得意戦法で重みを付け、いちばん足りない能力を2週、次を1週（差が小さければバランス） ----
  const MS_TWL = { start: '訓練所（スタート）', stam: 'カラダづくり（スタミナ）', prop: 'ペラ理論（ペラ）', maint: 'モーター学習（整備）', bal: 'バランス' };
  function msWeeks(C) {
    if (!msOn(C)) return null;
    const ym = C.year * 100 + C.month;
    if (C.msMon && C.msMon.ym === ym) return C.msMon;
    const M = msR(C), L = msLines(C), ab = C.racers[0].ab;
    const W5 = msW(M), sc = k => (ab[k] ?? 30) / (W5[k] * 5), ks = ['start', 'stam', 'prop', 'maint'].filter(k => (ab[k] ?? 0) < 100).sort((a, b) => sc(a) - sc(b));
    const J = (a, b) => msBand(M.ab.style ?? 50) === 'calm' && !C.ms.par ? b : a;
    let weeks, why;
    if (!ks.length) { weeks = ['bal', 'bal', 'bal']; why = J('もう鍛えるところはない。体を整えておけ', 'もう鍛えるところはありません。体を整えておきましょう'); }
    else if (ks.length === 1) { weeks = [ks[0], ks[0], ks[0]]; why = J(`残るは${MS_TWL[ks[0]]}だけだ`, `残るは${MS_TWL[ks[0]]}だけです`); }
    else if (sc(ks[ks.length - 1]) - sc(ks[0]) < 8) { weeks = [ks[0], ks[1], 'bal']; why = J('能力の釣り合いは取れている。足りないところを少しずつ', '能力の釣り合いは取れています。足りないところを少しずつ'); }
    else { weeks = [ks[0], ks[0], ks[1]]; why = J(`${MS_TWL[ks[0]].replace(/^.*（|）$/g, '')}が${ab[ks[0]]}でいちばん伸ばしどころだ`, `${MS_TWL[ks[0]].replace(/^.*（|）$/g, '')}が${ab[ks[0]]}で、いちばんの伸ばしどころです`); }
    const main = MS_TWL[weeks[0]].replace(/（.*）/, ''), ty = C.ms.par ? `{oya}と同じ${msTypeTxt(M)}に育てる` : J(`俺と同じ${msTypeTxt(M)}に育てる`, `私と同じ${msTypeTxt(M)}の形に育てます`);
    C.msMon = { ym, weeks, text: msText(C, `今月は${main}を中心に。${ty}。${why}。${L.mon}`) };
    return C.msMon;
  }
  // ---- 卒業②（2026-11-27）：級別審査でA1に上がったら卒業（A1は番組が分かれ、師匠と同じレースにほぼ組まれないため） ----
  //  load＝セーブを読み込んだとき（すでにA1なら審査を待たずに卒業）
  //  1203-167：師匠もA1のときは「同じレースで当たらなくなる」ではなく「同じA1の番組で選手同士」のセリフ（celeA1s）
  function msGradA1(C, load) {
    if (!msOn(C) || C.racers[0].cls !== 'A1') return false;
    const L = msLines(C);
    C.ms.grad = { y: C.year, m: C.month, a1: true, name: load ? 'A1在籍' : `${C.month === 6 ? '前期' : '後期'}の級別審査（A1昇格）`, grade: null, cele: msText(C, (msR(C) || {}).cls === 'A1' && L.celeA1s ? L.celeA1s : L.celeA1), text: msText(C, L.grad), seen: false };
    return true;
  }
  // ---- 卒業①：A2以上に上がったあと、師匠と同じ開催で予選を終えて予選順位が師匠より上 ----
  function msGradCheck(C, meet) {
    if (!msOn(C) || !meet || meet.grad || meet.gp || meet.msChk) return;
    const mid = C.ms.id; if (!meet.ids || !meet.ids.includes(0) || !meet.ids.includes(mid)) return;
    const pre = meet.races.filter(r => r.kind === '予選' || r.kind === 'ドリーム戦'); if (!pre.length || pre.some(r => !r.res)) return;
    meet.msChk = true;
    const me = C.racers[0]; if (me.cls !== 'A2' && me.cls !== 'A1') return;
    const st = standings(meet), a = st.findIndex(x => x.id === 0), b = st.findIndex(x => x.id === mid);
    if (a < 0 || b < 0 || a >= b) return;
    const L = msLines(C);
    C.ms.grad = { y: C.year, m: C.month, name: meet.name, grade: meet.grade, rp: a + 1, rm: b + 1, cele: msText(C, L.cele), text: msText(C, L.grad), seen: false };
  }
  function msAlertLine(C) { const M = msR(C); if (!M || !C.ms.grad) return null; const rel = rvRel(C, M.id); return { id: M.id, rel, text: msText(C, msLines(C).alert[rel]) }; }
  // 力関係：級の差・能力合計の差・勝率（当期6走以上、なければ前期）の差。デビュー直後（1年目の3月まで）は卒業記念の着順も少し効く
  const LVN = { A1: 3, A2: 2, B1: 1, B2: 0 };
  function rvRel(C, id) {
    const a = C.racers[id], p = C.racers[0];
    const rt = r => r.per && r.per.n >= 6 ? rateOf(r.per) : (r.prev ?? null);
    let d = (LVN[a.cls] - LVN[p.cls]) + (abSum(a.ab) - abSum(p.ab)) / 40;
    const ra = rt(a), rp = rt(p); if (ra != null && rp != null) d += (ra - rp) * 0.8;
    if (C.gradRes && C.year === (p.dy ?? 1) && C.month <= 3) { const o = C.gradRes.order; d += (o.indexOf(0) - o.indexOf(id)) * 0.2; }
    return d > 0.75 ? 'ahead' : d < -0.75 ? 'behind' : 'even';
  }
  function rvLine(C, id, grade) {
    const r = C.racers[id], L = RV_LINES[rvDef(r).key], rel = rvRel(C, id), mei = meiOf(C.racers[0].name);
    const big = (grade === 'SG' || grade === 'G1') && rnd() < 0.5;
    const t = big ? L.big : L[rel][Math.floor(rnd() * L[rel].length)];
    return { id, rel, text: t.replace(/\{mei\}/g, mei) };
  }
  // 直接対決（あなたと同じレースを走ったとき、どちらが先着したか。F・転覆などは最下位扱い）
  function h2hAdd(C, race) {
    if (!race.lineup || !race.lineup.includes(0) || !race.res || race.res.skip) return;
    const pos = id => { const f = race.res.flags && race.res.flags[id]; if (f === '欠') return null; const pl = race.res.order.indexOf(id); return f || pl < 0 ? 9 : pl; };
    const me = pos(0); if (me == null) return;
    C.h2h = C.h2h || {};
    for (const id of race.lineup) {
      if (id === 0 || !C.racers[id].isRival) continue;
      const o = pos(id); if (o == null) continue;
      const e = C.h2h[id] = C.h2h[id] || { w: 0, l: 0 };
      if (me < o) e.w++; else if (o < me) e.l++;
    }
  }
  // 毎月の成長（あなたの平均的な訓練量を基準に、ライバルそれぞれの配分・伸び方で）
  const RV_TPM = 37.5, RV_SPM = 3.2;
  function rvGainExp(r, k, n) {
    const ab = r.ab; r.gx = r.gx || {}; r.gx[k] = (r.gx[k] || 0) + n; let up = 0;
    const cap = r.capNow ?? AB_CAP;   // ③：維持の期間のあとは下がっていく上限
    while (ab[k] < 100 && abSum(ab) < cap && r.gx[k] >= expNeed(ab[k], k) - 1e-9) { r.gx[k] -= expNeed(ab[k], k); ab[k]++; up++; }   // 128：ライバルもあなたと同じく合計400まで
    if (ab[k] >= 100 || abSum(ab) >= cap) r.gx[k] = 0;
    return up;
  }
  function rvGrow(C, rested = []) {
    const t = (C.year - 1) * 12 + C.month;   // デビューからの月数
    const lvN = nowN(C);
    for (const r of C.racers) if (r.isRival && !r.rvCur && !lvOn(r, lvN)) {   // ⑦c1：子供の代のライバルは成長曲線（ほかの新人と同じ）。⑦d：産休・育休の間は伸びない
      const P = rvDef(r), tf = P.type === 'early' ? (t <= 24 ? 1.3 : 0.8) : P.type === 'late' ? (t <= 24 ? 0.8 : 1.25) : 1;
      const f = P.gm * tf * (0.6 + 0.8 * rnd()), b4 = new Set(KY.learnOf(r.ab));
      for (const [k, w] of Object.entries(P.w)) rvGainExp(r, k, RV_TPM * w * f);
      for (const [k, w] of Object.entries(P.ws)) rvGainExp(r, k, RV_SPM * w * f);
      if (rested.includes(r.id)) rvGainExp(r, 'start', 4);
      KY.relearn(r.ab);
      const nw = r.ab.learn.filter(x => !b4.has(x)); if (nw.length) (r.newSk = r.newSk || []).push(...nw);
    }
  }
