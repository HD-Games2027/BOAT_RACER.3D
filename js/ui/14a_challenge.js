// ---------- レースログ（保存・画面） ----------
// ---------- チャレンジモード（2026-11-24）：キャリアのセーブデータの選手（今の能力・技）で、格上の相手に順に挑む ----------
//  各段は開催まるごと（予選から）。①一般戦 B2級／②G3 B1級／③G2 A2級／④G1 A1級：その時のその級の上位47人（期の勝率順）
//  ⑤SGダービー：能力平均90（合計450）の47人／⑥SGグランプリ：全能力100・得意戦法と性格だけ違う17人。グランプリの方式（あなたは賞金18位扱いでトライアル1stから）、シリーズはなし
//  優勝した場合だけ次の段へ。優勝の目がなくなったら（予選敗退・準優敗退・トライアル敗退）、または優勝戦で負けたらそこで終了。やり直しはモーター抽選から（141）
//  当日2回走り：前の走りの体力の残りから30回復して2走目（体力の上限まで。141）
//  開催は makeCareerEngine の別インスタンス（CE）で、チャレンジ用の小さなキャリア（ch.cc）に組む。本物のキャリアの成績・能力・賞金・経験値には入らない
const CH = (() => {
  const CE = makeCareerEngine(KY);
  const LV = [
    { n: 1, grade: '一般', name: '一般戦', vs: 'B2級の上位47人', cls: 'B2' },
    { n: 2, grade: 'G3', name: 'G3', vs: 'B1級の上位47人', cls: 'B1' },
    { n: 3, grade: 'G2', name: 'G2', vs: 'A2級の上位47人', cls: 'A2' },
    { n: 4, grade: 'G1', name: 'G1', vs: 'A1級の上位47人', cls: 'A1' },
    { n: 5, grade: 'SG', name: 'SGダービー', vs: '強豪47人', total: 450 },
    { n: 6, grade: 'SG', name: 'SGグランプリ', vs: '最強の17人', gp: true },
  ];
  const NUM = ['', '①', '②', '③', '④', '⑤', '⑥'];
  const { SER_PTS: SER, DREAM_PTS: DRM, shuffle, emptyPer, gpStand } = CE;
  const TACJ = { nige: '逃げ', sashi: '差し', makuri: 'まくり' };
  const ABL = { start: 'スタート', stam: 'スタミナ', turn: 'ターン', prop: 'ペラ', maint: '整備' };
  const GCLS = { SG: 'sg', G1: 'g1', G2: 'g2', G3: 'g3', '一般': 'ip' };
  const DAYL = { 4: ['予選', '予選', '予選・準優', '優勝戦'], 6: ['初日・ドリーム', '予選', '予選', '予選', '準優勝戦', '優勝戦'], gp: ['1st', '1st', '2nd', '2nd', '2nd', '優勝戦'] };
  const gB = g => `<span class="gb ${GCLS[g] || ''}">${g}</span>`;
  const rnd = Math.random;
  const C = () => CR.peek();
  const st = () => { const c = C(); if (!c) return null; if (!c.chal) c.chal = { clr: 0, rec: {}, cur: null }; return c.chal; };
  const save = () => CR.saveNow();
  const cur = () => { const s = st(); return s ? s.cur : null; };
  const lvOf = ch => LV[ch.n - 1];
  const monOf = m => m.cgp ? 12 : 10;   // チャレンジには月がないので、日差しに使う月だけ決める（グランプリは12月、ほかは10月）
  const meetName = L => `チャレンジ${NUM[L.n]} ${L.name}`;
  const rc = (ch, id) => ch.cc.racers[id];
  const rvTagC = (ch, id) => { const c = rc(ch, id).rvc; return c ? `<span class="rvb" style="background:${c}">ライバル</span>` : ''; };
  const trc = (ch, id) => id === 0 ? 'me' : rc(ch, id).rvc ? 'rv' : '';
  let quitArm = false;

  function dec(ab, style, ftac, lvl) {
    ab.style = style; ab.ftac = ftac; ab.tprof = KY.cpuTprof(rnd, lvl, ftac);
    ab.fav = KY.zoneOfTac(ftac); KY.relearn(ab);
    return ab;
  }
  const rTac = () => ['nige', 'sashi', 'makuri'][Math.floor(rnd() * 3)];

  // ---- 挑戦を始める（その時の上位選手で開催を組む）----
  function start(n) {
    const L = LV[n - 1], c = C(), S = st();
    if (!c || n > S.clr + 1 || (S.cur && !S.cur.done)) return;
    const me = c.racers[0], used = new Set(c.racers.map(r => r.name));
    const racers = [{ id: 0, isPlayer: true, name: me.name, cls: me.cls, ab: JSON.parse(JSON.stringify(me.ab)), prev: null, per: emptyPer() }];
    const add = (name, cls, ab, extra = {}) => { racers.push({ id: racers.length, isPlayer: false, name, cls, ab, prev: extra.prev ?? null, per: emptyPer(), rvc: extra.rvc || null }); };
    let order;   // 開催の ids の並び（前期勝率の順の代わり。ドリーム戦は先頭6人）
    if (L.cls) {
      // その時の上位47人：その級（補充選手・あなたを除く）を期の勝率→1着数→前期勝率の順に
      const E = CR.E;
      const pool = c.racers.filter(r => r.id !== 0 && !r.isSub && r.cls === L.cls).sort(E.byRate).slice(0, 47);
      for (const r of pool) add(r.name, r.cls, JSON.parse(JSON.stringify(r.ab)), { prev: r.prev, rvc: r.isRival ? E.rvDef(r).col : null });
      // あなたも同じ物差しで並びに入れる
      const pos = pool.findIndex(r => E.byRate(me, r) < 0);
      order = racers.slice(1).map(r => r.id); order.splice(pos < 0 ? order.length : pos, 0, 0);
    } else if (!L.gp) {
      for (let i = 0; i < 47; i++) add(KY.randomName(rnd, used), 'A1', dec(KY.randomAb(rnd, L.total, 0.12, 60), Math.round(rnd() * 100), rTac(), 'A1'));
      order = shuffle(racers.map(r => r.id));
    } else {
      // 得意戦法は逃げ・差し・まくりを均等（6・6・5）、性格は0〜100を均等に
      const tacs = shuffle(Array.from({ length: 17 }, (_, i) => ['nige', 'sashi', 'makuri'][i % 3])), sty = shuffle(Array.from({ length: 17 }, (_, i) => Math.round(i * 100 / 16)));
      for (let i = 0; i < 17; i++) add(KY.randomName(rnd, used), 'A1', dec(Object.fromEntries(KY.AB5.map(k => [k, 100])), sty[i], tacs[i], 'A1'));
      order = racers.slice(1).map(r => r.id).concat([0]);   // 賞金順位：あなたは18位（トライアル1stから）
    }
    const cc = { v: 2, year: 1, month: 1, racers, fQueue: [], subIds: [], phase: 'meet', h2h: {} };
    const meet = L.gp ? buildGP(cc, order, L) : CE.buildMeet(cc, { idx: Math.floor(rnd() * 9), grade: L.grade, name: meetName(L), days: CE.daysOf(L.grade), ids: order, hasPlayer: true, nt: rnd() < 1 / 3 });
    delete cc.vpool;   // 場のモーター（1年分）は保存しない
    meet.drawn = false;
    S.cur = { n, cc, meet, done: false };
    quitArm = false; save(); draw();
  }

  // ---- グランプリ（実際の方式。シリーズはなし）----
  //  トライアル1st（初日・2日目の11R・12R）：賞金7〜18位の12人が2走。初日の枠番は賞金順位で固定、2日目は前日の着順でA組・B組（枠番は抽選）。得点率上位6人が2ndへ
  //  トライアル2nd（3〜5日目の11R・12R）：賞金1〜6位＋1st勝ち上がり6人が3走。得点率上位6人が優勝戦（最終日12R、枠番は得点率順）
  //  モーター：18機のうち上位6機を賞金1〜6位に、残り12機をトライアル1stの12人で抽選
  function buildGP(cc, ids, L) {
    const ms = Array.from({ length: 18 }, () => genMotor(rnd)).sort((a, b) => mSum(b) - mSum(a)), nos = shuffle(Array.from({ length: 60 }, (_, i) => i + 11)).slice(0, 18);
    const top = shuffle(ms.slice(0, 6)), rest = shuffle(ms.slice(6)), motors = {};
    ids.forEach((id, k) => { const m = k < 6 ? top[k] : rest[k - 6], z = { burst: 0, start: 0, power: 0 }; motors[id] = { motor: { ...m }, m0: { ...m }, motorNo: nos[k], tuneK: { ...z }, tk0: { ...z } }; });
    const ven = Math.floor(rnd() * 9), conds = Array.from({ length: 6 }, () => KY.makeCond(rnd)); for (const c of conds) c.hard = KY.venueHard(ven);
    const g = k => ids[k - 1], races = [];
    const add = (day, rno, kind, lineup) => races.push({ day, rno, kind, lineup, res: null });
    add(1, 11, 'トライアル1st', [8, 9, 12, 13, 16, 17].map(g)); add(1, 12, 'トライアル1st', [7, 10, 11, 14, 15, 18].map(g));
    add(2, 11, 'トライアル1st', null); add(2, 12, 'トライアル1st', null);
    for (let d = 3; d <= 5; d++) { add(d, 11, 'トライアル2nd', null); add(d, 12, 'トライアル2nd', null); }
    add(6, 12, '優勝戦', null);
    races.forEach((r, i) => { r.id = i; });
    const mv = ids.map(id => (motors[id].motor.burst + motors[id].motor.start + motors[id].motor.power) / 3);
    return { idx: 0, venue: ven, nt: true, vYear: 1, grade: 'SG', name: meetName(L), cgp: true, gpIds: ids.slice(), days: 6, ids: ids.slice(), motors, conds, races, done: false, fillers: {}, mAce: Math.max(...mv), mWorst: Math.min(...mv) };
  }
  function fillGP(meet) {
    CE.fillTrials(meet);
    const f = meet.races.find(r => r.kind === '優勝戦');
    if (!f.lineup && CE.allRun(meet.races.filter(r => r.kind === 'トライアル2nd'))) f.lineup = gpStand(meet, 'トライアル2nd').slice(0, 6).map(x => x.id);
  }
  const fill = ch => ch.meet.cgp ? fillGP(ch.meet) : CE.fillLineups(ch.meet);
  // 当日2回走りの体力：同じ日の前の走りの残り＋30（上限まで）。その日1走目は満タン（null）
  const STAM_REC2 = 30;
  function stamStart(cc, m, race, id) {
    const max = Math.max(1, CE.raceAb(cc, m, id).stam ?? 30);
    const prev = CE.prevRun(m, race, id);
    return prev ? Math.min(max, CE.stamLeft(prev, id, max) + STAM_REC2) : null;
  }

  // 優勝の目がなくなったか（なくなったら、その理由）
  function outOf(ch) {
    const m = ch.meet, fin = m.races.find(r => r.kind === '優勝戦');
    if (m.cgp) {
      if (m.s2Ids && !m.s2Ids.includes(0)) return `トライアル1st ${gpStand(m, 'トライアル1st').findIndex(x => x.id === 0) + 1}位で敗退`;
      if (fin.lineup && !fin.lineup.includes(0)) return `トライアル2nd ${gpStand(m, 'トライアル2nd').findIndex(x => x.id === 0) + 1}位で敗退`;
      return null;
    }
    const semis = m.races.filter(r => r.kind === '準優勝戦');
    if (semis[0].lineup && !semis.some(r => r.lineup && r.lineup.includes(0))) { const s = CE.standings(m), i = s.findIndex(x => x.id === 0); return s[i] && s[i].out ? '賞典除外（予選）' : `予選${i + 1}位で敗退`; }
    if (fin.lineup && !fin.lineup.includes(0)) return '準優勝戦で敗退';
    return null;
  }
  // 次のあなたのレースまで進める（間のCPUだけのレースはシミュ）。優勝の目がなくなったら、または優勝戦が終わったら結果を記録して null
  function advance(ch) {
    if (ch.done) return null;
    const m = ch.meet; fill(ch);
    for (const race of m.races) {
      if (race.res) continue;
      const o = outOf(ch); if (o) { finish(ch, o); return null; }
      if (!race.lineup) { fill(ch); if (!race.lineup) return null; }
      if (!race.lineup.length) { race.res = { order: [], flags: {}, skip: true }; continue; }
      if (race.lineup.includes(0)) return race;
      race.res = CE.simRace(ch.cc, m, race); CE.maintainRace(ch.cc, m, race); fill(ch);
    }
    const o = outOf(ch); finish(ch, o); return null;
  }
  function finish(ch, out) {
    if (ch.done) return;
    const S = st(), L = lvOf(ch), fin = ch.meet.races.find(r => r.kind === '優勝戦');
    let win = false, rank = 9;
    if (out) ch.text = out;
    else {
      const pl = fin.res.order.indexOf(0), f = fin.res.flags[0];
      win = pl === 0; rank = f || pl < 0 ? 7 : pl + 1;
      ch.text = f ? `優勝戦 ${f === '転' ? '転覆' : f === '妨' ? '妨害失格' : f === 'F' ? 'フライング' : f === 'L' ? '出遅れ' : '失格'}` : `優勝戦 ${pl + 1}着`;
    }
    if (out && /準優|2nd/.test(out)) rank = 8;
    ch.win = win; ch.winner = fin.res && fin.res.order.length ? fin.res.order[0] : null;
    const rec = S.rec[L.n] = S.rec[L.n] || { n: 0, v: 0, best: null };
    rec.n++; if (win) rec.v++;
    if (rec.best == null || rank < rec.best) rec.best = rank;
    if (win && L.n > S.clr) { S.clr = L.n; ch.newClr = true; }
    ch.done = true; ch.meet.done = true; save();
  }
  const bestTxt = b => b == null ? '—' : b <= 6 ? `優勝戦${b}着` : b === 7 ? '優勝戦 事故' : b === 8 ? '準優（2nd）敗退' : '予選（1st）敗退';

  // ---- 前検（モーター抽選）----
  function draw() {
    const ch = cur(), L = lvOf(ch), m = ch.meet, ids = m.cgp ? m.gpIds.slice(6) : m.ids, pool = ids.map(id => m.motors[id]);
    openDraw({ title: '前検日　モーター抽選', sub: meetName(L), lead: m.cgp ? 'トライアル1stの12人は、18機のうち上位6機（賞金1〜6位に割り当て）を除いた12機から1機を引きます。この開催の6日間はこのモーターで走ります。' : `全${ids.length}機から1機を引きます。この開催の${m.days}日間はこのモーターで走ります。`,
      pool, onDraw: i => { takeMotor(m, ids[i]); save(); },
      nextLabel: '開催へ', next: meetHub, back: hub });
  }

  // ---- 一覧 ----
  function hub() {
    const c = C(); if (!c) { goTop(); return; }
    const S = st(), me = c.racers[0];
    if (S.cur && S.cur.done) { S.cur = null; save(); }
    const live = S.cur;
    $('#crSub').textContent = 'チャレンジモード';
    let h = `<div class="mecard"><div class="mehead">${CR.cB(me.cls)}<b>${esc(me.name)}</b></div>${(L => L.length ? `<div class="skrow">${L.map(k => `<span class="badge t">${KY.SKILL_L[k]}</span>`).join('')}</div>` : '')(KY.learnOf(me.ab))}
      <div class="abrow">${Object.entries(ABL).map(([k, l]) => `<span>${l}<b>${me.ab[k]}</b></span>`).join('')}<span>得意<b style="font-size:13px">${TACJ[KY.favTac(me.ab)] || '—'}</b></span><span>性格<b style="font-size:13px">${styleLbl(me.ab.style)}</b></span></div>
      <p class="note" style="margin:6px 0 0">ストーリーモードのセーブデータの選手（今の能力・技）で、開催まるごと（予選から）挑む。優勝したときだけ次の段へ。優勝の目がなくなったら（予選敗退・準優敗退・トライアル敗退）優勝戦で負けたときもそこで終了。やり直しはモーター抽選から。当日2回走りの2走目は、1走目の体力の残りから30回復して走る。結果はキャリアの成績・勝率・賞金・能力には入らない。</p></div>`;
    if (live) h += `<div class="nextcard"><div><div class="t">挑戦中</div><div class="h">${NUM[live.n]} ${gB(lvOf(live).grade)} ${lvOf(live).name}</div><div class="s">vs ${lvOf(live).vs}</div></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="chQuit">やめる</button><button class="btn primary" id="chCont">続ける</button></div></div>`;
    h += `<div class="sec"><h2>チャレンジ</h2><span>クリア ${S.clr}／6</span></div>`;
    h += LV.map(L => {
      const clr = S.clr >= L.n, open = L.n <= S.clr + 1, rec = S.rec[L.n], days = CE.daysOf(L.grade);
      const fmt = L.gp ? 'グランプリの方式（18人）：あなたは賞金18位扱いでトライアル1st（2走）→ 上位6人が2nd（3走）→ 上位6人で優勝戦。シリーズはなし' : days === 4 ? '4日間・48人：予選2日（1人3走）→ 準優勝戦 → 優勝戦' : '6日間・48人：初日ドリーム戦・予選4日（1人6走）→ 準優勝戦 → 優勝戦';
      const vsTxt = L.cls ? `その時の${L.cls}級を期の勝率順に上から47人` : L.gp ? '最強の選手ぞろい・得意戦法と性格だけ違う' : '強豪ぞろい';
      return `<div class="chlv ${clr ? 'clr' : open ? '' : 'lock'}"><div class="no">${NUM[L.n]}</div><div class="bd">
        <div>${gB(L.grade)} <b>${L.name}</b>${clr ? ' <span class="ok">クリア ✓</span>' : ''}</div>
        <small>vs ${L.vs}（${vsTxt}）</small><small>${fmt}。優勝でクリア</small>
        <small>${rec ? `挑戦${rec.n}回・優勝${rec.v}回・最高 ${bestTxt(rec.best)}` : open ? 'まだ挑戦していない' : `${NUM[L.n - 1]}で優勝すると挑戦できる`}</small></div>
        <button class="btn ${open && !clr ? 'primary' : ''}" data-ch="${L.n}" ${!open || live ? 'disabled' : ''}>${open ? (clr ? '再挑戦' : '挑戦する') : '🔒'}</button></div>`;
    }).join('');
    h += `<div class="cta" style="margin-top:18px"><button class="btn" id="chTop">トップへ</button></div>`;
    $('#crBody').innerHTML = h;
    document.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => start(+b.dataset.ch));
    $('#chTop').onclick = () => goTop();
    const cn = $('#chCont'); if (cn) cn.onclick = () => { if (live.meet.drawn) meetHub(); else draw(); };
    const qt = $('#chQuit');
    if (qt) qt.onclick = e => {
      const ran = live.meet.races.some(r => r.res && r.lineup && r.lineup.includes(0));
      if (!quitArm) { quitArm = true; e.target.textContent = ran ? 'もう一度押すとやめる（失敗1回）' : 'もう一度押すとやめる'; return; }
      quitArm = false;
      if (ran) { const rec = S.rec[live.n] = S.rec[live.n] || { n: 0, v: 0, best: null }; rec.n++; if (rec.best == null) rec.best = 9; }
      S.cur = null; save(); hub();
    };
    show('#scr-career'); window.scrollTo(0, 0);
  }

  // ---- 開催表 ----
  const lineupBox = (ch, race, title) => CR.luBox(race, title, id => rc(ch, id), id => rvTagC(ch, id));
  function standTable(ch, arr, cut, note) {
    return `<div style="overflow-x:auto"><table class="st"><tr><th></th><th>選手</th><th>級</th><th style="text-align:right">得点率</th><th style="text-align:right">得点</th><th>着順</th></tr>${arr.map(([s, i]) => {
      const r = rc(ch, s.id);
      return `<tr class="${trc(ch, s.id)} ${i === cut - 1 ? 'cut' : ''} ${s.out ? 'out' : ''}"><td class="r">${i + 1}</td><td class="nm" style="white-space:nowrap">${esc(r.name)}${r.rvc ? `<b class="rvs" style="color:${r.rvc}">★</b>` : ''}${s.out ? '　除外' : ''}</td><td>${CR.cB(r.cls)}</td>
        <td class="pt">${s.n ? s.rate.toFixed(2) : '—'}</td><td class="num" style="text-align:right">${s.pts}${KY.foulTxt(s)}</td><td>${CR.rides(s.rides, s.dream)}</td></tr>`;
    }).join('')}</table></div>${note ? `<p class="note" style="margin:6px 0 0">${note}</p>` : ''}`;
  }
  function oppTable(ch) {
    const ids = ch.meet.ids;
    return `<details class="chopp"><summary>出場選手${ids.length}人の能力を見る</summary><div style="overflow-x:auto"><table class="st"><tr><th>選手</th><th>級</th>${Object.values(ABL).map(l => `<th style="text-align:right">${l.replace('スタート', 'ST').replace('スタミナ', '体力')}</th>`).join('')}<th style="text-align:right">計</th><th>得意</th><th>性格</th></tr>${ids.map(id => { const r = rc(ch, id);
      return `<tr class="${trc(ch, id)}"><td class="nm" style="white-space:nowrap">${esc(r.name)}${r.rvc ? `<b class="rvs" style="color:${r.rvc}">★</b>` : ''}</td><td>${CR.cB(r.cls)}</td>${KY.AB5.map(k => `<td class="num" style="text-align:right">${r.ab[k]}</td>`).join('')}<td class="num" style="text-align:right">${KY.AB5.reduce((t, k) => t + r.ab[k], 0)}</td><td>${TACJ[KY.favTac(r.ab)] || '—'}</td><td style="white-space:nowrap">${styleLbl(r.ab.style)}</td></tr>`; }).join('')}</table></div></details>`;
  }
  function meetHub() {
    const ch = cur(); if (!ch) return hub();
    const L = lvOf(ch), m = ch.meet, next = advance(ch); save();
    $('#srSub').innerHTML = `${gB(L.grade)} ${meetName(L)}　${VN.tag(m.venue, m.nt)}　${m.days}日間　vs ${L.vs}`;
    const dl = m.cgp ? DAYL.gp : DAYL[m.days], curDay = next ? next.day : m.days;
    $('#srDays').style.gridTemplateColumns = `repeat(${dl.length}, minmax(0, 1fr))`;
    $('#srDays').innerHTML = dl.map((l, i) => { const d = i + 1; return `<div class="${d === curDay && !ch.done ? 'now' : d < curDay || ch.done ? 'done' : ''}"><b>${d}日目</b><span>${l}</span></div>`; }).join('');
    if (next) {
      const c = m.conds[next.day - 1], rvIn = next.lineup.filter(id => id && rc(ch, id).rvc);
      $('#srNext').innerHTML = `<div class="nextcard"><div><div class="t">あなたの次のレース</div><div class="h">${next.day}日目 ${next.rno}R ${next.kind}</div>
        <div class="s">${VN.race({ v: m.venue, month: monOf(m), rno: next.rno, nt: m.nt }).time}発走　${next.lineup.indexOf(0) + 1}号艇　${VN.wx(c.weather, monOf(m))}・${c.ws ? dirLbl[c.dir] + c.ws + 'm' : '無風'}・波${c.wave}cm${VN.seaT(VN.sea(m.venue, m.conds, next.day))}</div>${rvIn.length ? `<div class="s" style="font-weight:900;color:#c2255c">ライバル対決：${rvIn.map(id => `${next.lineup.indexOf(id) + 1}号艇 ${esc(rc(ch, id).name)}`).join('・')}</div>` : ''}</div>
        <button class="btn primary" id="chPlay">出走表へ</button></div>`;
      $('#chPlay').onclick = () => play(next);
    } else {
      const S = st(), w = ch.winner;
      $('#srNext').innerHTML = `<div class="champ"><div class="eyebrow">優勝</div><b>${w != null ? esc(rc(ch, w).name) : '—'}</b></div>
        <div class="nextcard"><div><div class="t">あなたの成績　${ch.win ? `チャレンジ${NUM[L.n]} クリア！` : `チャレンジ${NUM[L.n]} 失敗`}</div><div class="h">${esc(ch.text)}</div>
        ${ch.newClr ? `<div class="s" style="font-weight:900;color:#c2410c">${L.n < 6 ? `${NUM[L.n + 1]} ${LV[L.n].name}（vs ${LV[L.n].vs}）に挑めるようになった！` : '全チャレンジ制覇！'}</div>` : ''}</div></div>
        <div class="cta" style="margin-bottom:16px"><button class="btn ${ch.win ? '' : 'primary'}" id="chAgain">${ch.win ? 'もう一度挑戦（モーター抽選から）' : 'モーター抽選からやり直す'}</button><button class="btn ${ch.win ? 'primary' : ''}" id="chEnd">チャレンジ表へ</button></div>`;
      $('#chEnd').onclick = () => hub();
      $('#chAgain').onclick = () => { S.cur = null; save(); start(L.n); };
    }
    let body = '';
    const fin = m.races.find(r => r.kind === '優勝戦');
    const last = m.races.filter(r => r.res && !r.res.skip && r.lineup && r.lineup.includes(0)).sort((a, b) => (b.day - a.day) || (b.rno - a.rno))[0];
    if (fin.lineup && fin.lineup.length) body += `<div class="sec"><h2>優勝戦</h2></div><div class="lineups">${lineupBox(ch, fin, m.cgp ? 'グランプリ優勝戦' : '優勝戦')}</div>`;
    if (last && last !== fin) body += `<div class="sec"><h2>前走</h2><span>${last.kind}</span></div><div class="lineups">${lineupBox(ch, last, last.kind)}</div>`;
    if (m.cgp) {
      const t2 = m.races.filter(r => r.kind === 'トライアル2nd' && r.lineup && !r.res);
      if (t2.length) body += `<div class="sec"><h2>トライアル2nd</h2><span>次の番組</span></div><div class="lineups">${t2.slice(0, 2).map(r => lineupBox(ch, r, 'トライアル2nd')).join('')}</div>`;
      if (m.s2Ids) body += `<div class="sec"><h2>トライアル2nd 得点率</h2><span>上位6人が優勝戦（枠番は得点率順）</span></div>` + standTable(ch, gpStand(m, 'トライアル2nd').map((s, i) => [s, i]), 6);
      const t1 = m.races.filter(r => r.kind === 'トライアル1st' && r.lineup && !r.res);
      if (t1.length) body += `<div class="sec"><h2>トライアル1st</h2><span>次の番組</span></div><div class="lineups">${t1.slice(0, 2).map(r => lineupBox(ch, r, 'トライアル1st')).join('')}</div>`;
      body += `<div class="sec"><h2>トライアル1st 得点率</h2><span>賞金7〜18位の12人・上位6人が2ndへ（1着10・8・6・4・2・6着1）</span></div>` + standTable(ch, gpStand(m, 'トライアル1st').map((s, i) => [s, i]), 6);
      body += `<p class="note">賞金1〜6位（2ndから）：${m.gpIds.slice(0, 6).map((id, i) => `${i + 1}位 ${esc(rc(ch, id).name)}`).join('・')}</p>`;
    } else {
      const semis = m.races.filter(r => r.kind === '準優勝戦'), dream = m.races.find(r => r.kind === 'ドリーム戦');
      if (semis[0].lineup) body += `<div class="sec"><h2>準優勝戦</h2><span>各レース2着までが優勝戦へ</span></div><div class="lineups">${semis.slice().reverse().map(r => lineupBox(ch, r, '準優勝戦')).join('')}</div>`;
      if (dream && dream.lineup && dream !== last) body += `<div class="sec"><h2>ドリーム戦</h2><span>予選得点 12・10・9・7・6・5点</span></div><div class="lineups">${lineupBox(ch, dream, 'ドリーム戦')}</div>`;
      const s = CE.standings(m), rows = s.slice(0, 20).map((x, i) => [x, i]); s.forEach((x, i) => { if (i >= 20 && (x.id === 0 || rc(ch, x.id).rvc)) rows.push([x, i]); });
      body += `<div class="sec"><h2>予選順位</h2><span>上位18名が準優勝戦へ（F・Lは賞典除外）　1着10・2着8・3着6・4着4・5着2・6着1</span></div>` + standTable(ch, rows, 18, dream ? '着順が<b style="background:#d4a72c;color:#1d1605;padding:0 4px;border-radius:2px">金色</b>のものはドリーム戦（予選得点 12・10・9・7・6・5点）。' : '');
    }
    body += oppTable(ch);
    $('#srBody').innerHTML = body;
    $('#srQuit').hidden = false; $('#srQuit').textContent = 'チャレンジ表へ'; $('#srQuit').onclick = () => hub();
    show('#scr-series');
  }

