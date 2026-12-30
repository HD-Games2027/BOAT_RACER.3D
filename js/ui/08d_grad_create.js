  // ---- 卒業記念競走（養成所の同期6人・7日間・1日1レース）----
  //  1〜6日目：予選（6人が毎日1レース。枠番は全員が1〜6号艇を1回ずつ。「前の日から全員1つずつずらす」並びは使わない）
  //  7日目：優勝戦（予選の得点順に1号艇から。F・Lは最後）。期の勝率・賞金には入らない
  function gradFrames(n = 6) {
    for (let tries = 0; tries < 2000; tries++) {
      const F = Array.from({ length: n }, () => new Array(n).fill(-1)), used = Array.from({ length: n }, () => new Set());
      const bt = (d, p, taken) => {
        if (d === n) return true;
        if (p === n) return bt(d + 1, 0, new Set());
        for (const f of shuffle([...Array(n).keys()])) {
          if (taken.has(f) || used[p].has(f)) continue;
          F[d][p] = f; taken.add(f); used[p].add(f);
          if (bt(d, p + 1, taken)) return true;
          taken.delete(f); used[p].delete(f);
        }
        return false;
      };
      if (!bt(0, 0, new Set())) continue;
      // ずらし並びの禁止：前の日から同じ向きに1つずつずれた選手が3人以上の日、全員が同じだけずれた日、2日続けて同じ向きに1つずれた選手がいる並びはやめる
      let ok = true;
      for (let d = 1; d < n && ok; d++) {
        const df = F[d].map((f, p) => (f - F[d - 1][p] + n) % n);
        if (df.filter(x => x === 1).length >= 3 || df.filter(x => x === n - 1).length >= 3 || df.every(x => x === df[0])) ok = false;
        if (d >= 2) for (let p = 0; p < n; p++) { const a = (F[d - 1][p] - F[d - 2][p] + n) % n, b = df[p]; if ((a === 1 && b === 1) || (a === n - 1 && b === n - 1)) ok = false; }
      }
      if (ok) return F;
    }
    return null;
  }
  function buildGrad(C) {
    const ids = [0, ...rvIds(C)], motors = {};
    ids.forEach((id, i) => { const m = genMotor(rnd); motors[id] = { motor: { ...m }, m0: { ...m }, motorNo: i + 1 }; });
    const conds = Array.from({ length: 7 }, () => KY.makeCond(rnd)); for (const c of conds) c.hard = 50;
    const F = gradFrames(ids.length), races = [];
    for (let d = 0; d < 6; d++) { const L = new Array(6); ids.forEach((id, p) => { L[F[d][p]] = id; }); races.push({ day: d + 1, rno: 12, kind: '予選', lineup: L, res: null }); }
    races.push({ day: 7, rno: 12, kind: '優勝戦', lineup: null, res: null });
    races.forEach((r, i) => { r.id = i; });
    const mv = ids.map(id => mAvg(motors[id].motor));
    return { idx: -1, grad: true, venue: null, vYear: C.year, grade: '卒業', name: '卒業記念競走', days: 7, ids, motors, conds, races, drawn: false, done: false, fillers: {}, mAce: Math.max(...mv), mWorst: Math.min(...mv) };
  }
  function startGrad(C) {
    C.cur = buildGrad(C); C.phase = 'grad'; C.monthMeets = [];
    const mei = meiOf(C.racers[0].name);
    C.gradIntro = rvIds(C).map(id => ({ id, text: rvDef(C.racers[id]).intro.replace(/\{mei\}/g, mei) }));
  }
  function fillGrad(meet) {
    const fin = meet.races.find(r => r.kind === '優勝戦');
    if (!fin.lineup && meet.races.every(r => r.kind !== '予選' || r.res)) fin.lineup = standings(meet).map(s => s.id);
  }
  function finishGrad(C) {
    const meet = C.cur, fin = meet.races.find(r => r.kind === '優勝戦');
    const st = standings(meet), done = fin.res ? fin.res.order.slice() : [];
    const order = done.concat(fin.lineup.filter(id => !done.includes(id)));
    C.gradRes = { order, flags: fin.res ? { ...fin.res.flags } : {}, yosen: st.map(s => ({ id: s.id, pts: s.pts, rides: s.rides.slice() })), frames: meet.races.filter(r => r.kind === '予選').map(r => r.lineup.slice()) };
    // 登録番号：同期6人は連番（実際の新人に近い5400番台）。並びは抽選
    const base = 5400 + Math.floor(rnd() * 90); shuffle(meet.ids.slice()).forEach((id, i) => { C.racers[id].regNo = base + i; });
    loveGrad(C);   // ⑥：卒業記念を優勝したら5人それぞれ0〜20
    C.gradRes.cer = false;   // 卒業式（同期のひとこと・デビュー発表）をまだ見ていない
    C.cur = null; C.phase = 'month';
    startMonth(C);
  }
  // CPUの能力：級の合計を5能力へ（平均の±20%でばらつかせる）。性格・得意コースはランダム
  // ---- 選手の身上とレースの記録（2026-12-02 ② 土台）----
  //  sex：'m'・'f'。b：生まれ年（年齢＝C.year−b、年が変わるときに1つ上がる）。dy：デビュー年（20歳の年）
  //  tt：戦法タイプ（nige・sashi・makuri・all＝万能）、pt：部品タイプ（prop＝ペラ派・motor＝モーター派・all＝万能派）、gt：成長タイプ（early・norm・late、あなたはnull）
  //  cap：成長上限（デビューした年で固定。1年目400、毎年+2、最高450）
  //  lg：レースの明細（年ごとの文字列。1走6文字＝月・格・種類・着・ST2桁）、lt：通算の集計
  //  明細を生涯残すのは keepLog（あなた・ライバル・keep印＝元ライバル・子供・元プレイヤー）。ほかは12月の入れ替えで直近2年＋進行中の年だけにする
  const FEMALE_P = 0.5, COHORT_F = 6;   // 補充選手などの女性の割合と、1期12人の中の女性の人数：男女半々（2026-12-27 。実際の女子レーサーは約15%）
  const NM_M = ['翔太', '大輔', '健太', '拓也', '雄一', '隆', '誠', '浩二', '直樹', '亮', '和也', '達也', '剛', '修', '祐介', '啓太', '慎吾', '光', '蓮', '陸', '優斗', '大地', '勇気', '颯', '海斗',
    '健一', '隼人', '圭', '悠真', '晴人', '湊', '大和', '拓海', '竜也', '智也', '康平', '将太', '匠', '恭平', '秀樹', '一輝', '裕太', '航', '洋平', '宏'];
  const NM_F = ['美咲', '彩', '遥', '千尋', '真由', '結衣', '葵', 'さくら', '菜々', '真奈美', '由佳', '早紀', '舞', '奈央', '香織', '美穂', '恵', '沙織', '杏', '楓', '陽菜', '莉子', '理沙', '瞳', '加奈', '明日香'];
  const BIO_L = { tt: { nige: '逃げ', sashi: '差し', makuri: 'まくり', all: '万能' }, pt: { prop: 'ペラ派', motor: 'モーター派', all: '万能派' }, gt: { early: '早熟', norm: '普通', late: '晩成' }, sex: { m: '男性', f: '女性' } };
  const GT3 = ['early', 'norm', 'late'];
  const capOfY = y => Math.min(450, 400 + 2 * Math.max(0, y - 1));   // y年目にデビューした選手の成長上限
  const ptOf = ab => { const p = ab.prop || 0, m = ab.maint || 0, a = (p + m) / 2 || 1; return p - m > 0.15 * a ? 'prop' : m - p > 0.15 * a ? 'motor' : 'all'; };
  const initAge = (rng, lv) => { const lo = { A1: 26, A2: 23, B1: 21, B2: 20 }[lv] || 20; return lo + Math.floor(rng() * (55 - lo)); };   // 最初の選手の年齢（級ごとの幅、最高54歳）
  const ageOf = (C, r) => !r ? null : r.isSub && r.sb != null ? r.sb : r.b != null ? C.year - r.b : null;   // 補助の選手は年を取らない（sb）
  const emptyLt = () => ({ n: 0, p: [0, 0, 0, 0, 0, 0], F: 0, L: 0, T: 0, sts: 0, stn: 0, yu: {}, v: {} });
  const keepLog = r => !!(r && (r.isPlayer || r.isRival || r.keep));
  function sexName(rng, used, sex) {
    const G = sex === 'f' ? NM_F : NM_M;
    for (let i = 0; i < 400; i++) { const n = KY.randomName(rng, new Set()).split(' ')[0] + ' ' + G[Math.floor(rng() * G.length)]; if (!used.has(n) && !KY.ngName(n)) { used.add(n); return n; } }
    return KY.randomName(rng, used);
  }
  // 身上を付ける：y年目に age 歳
  function bioSet(r, sex, age, y, rng) {
    r.sex = sex; r.b = y - age; r.dy = r.b + 20;
    r.tt = r.ab.ftac || 'nige'; r.pt = ptOf(r.ab); r.gt = r.isPlayer ? null : GT3[Math.floor(rng() * 3)];
    r.cap = r.isPlayer ? AB_CAP : Math.max(capOfY(r.dy), abSum(r.ab));
    r.lg = r.lg || {}; r.lt = r.lt || emptyLt();
    return r;
  }
  // レースの記録（結果を反映するときに全艇分）。卒業記念は明細だけで通算には入れない。欠場も通算には入れない
  //  明細の1走：月（36進）・格（i一般 3 2 1 S 卒業g）・種類（y予選 dドリーム j準優 f優勝戦 i一般戦 aトライアル1st b 2nd k順位決定 oその他）
  //   ・着（1〜6、F・L・T転覆・K欠場・Xその他）・ST（ST×100+100 を36進の2桁、zz＝不明）
  const LG_G = { '一般': 'i', G3: '3', G2: '2', G1: '1', SG: 'S' };
  const LG_K = { '予選': 'y', 'ドリーム戦': 'd', '準優勝戦': 'j', '優勝戦': 'f', '一般戦': 'i', 'トライアル1st': 'a', 'トライアル2nd': 'b', '順位決定戦': 'k' };
  function logRace(C, meet, race) {
    if (!race.res || race.res.skip || !race.lineup) return;
    const g = meet.grad ? 'g' : (LG_G[meet.grade] || 'i'), kc = LG_K[race.kind] || 'o', mo = C.month.toString(36);
    race.lineup.forEach(id => {
      const r = C.racers[id]; if (!r) return;
      const f = race.res.flags[id], pl = race.res.order.indexOf(id);
      const pc = f === '欠' ? 'K' : f === 'F' ? 'F' : f === 'L' ? 'L' : f === '転' ? 'T' : f ? 'X' : pl >= 0 ? String(pl + 1) : 'X';
      const st = race.res.st && race.res.st[id] != null ? race.res.st[id] : null;
      const sc = st == null ? 'zz' : Math.max(0, Math.min(1294, Math.round(st * 100) + 100)).toString(36).padStart(2, '0');
      const lg = r.lg || (r.lg = {}); lg[C.year] = (lg[C.year] || '') + mo + g + kc + pc + sc;
      if (meet.grad || pc === 'K') return;
      const t = r.lt || (r.lt = emptyLt()); t.n++;
      if (pl >= 0 && !f) t.p[pl]++; else if (f === 'F') t.F++; else if (f === 'L') t.L++; else if (f === '転') t.T++;
      if (st != null && st >= 0 && f !== 'F' && f !== 'L') { t.sts = Math.round((t.sts + st) * 100) / 100; t.stn++; }
      if (race.kind === '優勝戦') { const gk = meet.grade; t.yu[gk] = (t.yu[gk] || 0) + 1; if (pl === 0 && !f) t.v[gk] = (t.v[gk] || 0) + 1; }
    });
  }
  // 明細を置いておく。生涯保存の選手以外は、12月の入れ替えで終わった年だけ残す（常に「前の年＋今年」の2年分。全員で約460KBまで）
  function pruneLogs(C) {
    for (const r of C.racers) if (r && r.lg && !keepLog(r)) for (const y in r.lg) if (+y < C.year) delete r.lg[y];
  }
  // 記録を読む：[{ y, m, g, k, pl, st }]
  function cpuAb(rng, total, lvl) {
    const ab = KY.randomAb(rng, total, 0.2, 5);
    ab.style = Math.round(rng() * 100);
    ab.ftac = ['nige', 'sashi', 'makuri'][Math.floor(rng() * 3)]; ab.tprof = KY.cpuTprof(rng, lvl, ab.ftac);
    ab.fav = KY.zoneOfTac(ab.ftac); KY.relearn(ab);
    return ab;
  }
  function makeSub(rng, used, lv, id, y = 1) {
    const sex = rng() < FEMALE_P ? 'f' : 'm', age = initAge(rng, lv);
    const r = bioSet({ id, isPlayer: false, isSub: true, subLv: lv, name: sexName(rng, used, sex), cls: 'SUB', ab: cpuAb(rng, TOTALS[lv], lv), prev: 0, per: emptyPer() }, sex, age, y, rng);
    r.sb = age; r.gt = null; r.pt = PT3[Math.floor(rng() * 3)]; return r;   // ③：年を取らない・成長しない。部品タイプはランダムで固定
  }

  // ---- 前のセーブを、年齢ごとに男女半々へ（2026-12-27 指定。1つのセーブに1回だけ、sexVer が印）----
  //  変えるのは1月だけ。1月のセーブは開いたとき（13a の toHalf）、2月以降のセーブは次の1月の番組ができたとき（startMonth の最後）。
  //  新しい大会（09e_series.js）も、この印がついてから始まる。half.before は変える直前に呼ぶ（画面側が写しを残す。false なら変えない）
  const half = { before: () => true };
  //  変えない人：あなた・師匠（候補も）・ライバル（元も）・子供や二世・元のあなた・交際や婚約や結婚の相手（前の相手も）
  //  ほかの選手から、足りない性別の人数だけ抽選で変える。名字・能力・級・成績・年齢はそのままで、下の名前だけ合うものにする。補充選手は級ごとに半々
  function sexHalf(C) {
    if (C.sexVer) return false;
    C.sexVer = 1;
    const L = C.love || {}, fix = new Set([C.ms && C.ms.id, L.wed && L.wed.id, L.eng, L.date, ...(L.ex || []), ...(C.msCand || [])]);
    const free = r => !(r.isPlayer || r.isMaster || r.isRival || r.keep || r.oRv || r.oPl || r.isKid || r.nisei || r.rkid || r.rwed || fix.has(r.id));
    const rng = KY.mulberry32((rnd() * 4294967296) >>> 0), used = new Set(C.racers.map(r => r.name)), G = {}, ren = new Map();
    for (const r of C.racers) (G[r.isSub ? r.subLv : ageOf(C, r)] = G[r.isSub ? r.subLv : ageOf(C, r)] || []).push(r);
    for (const g of Object.values(G)) {
      const d = Math.floor(g.length / 2) - g.filter(r => r.sex === 'f').length, to = d > 0 ? 'f' : 'm', pool = g.filter(r => r.sex !== to && free(r));
      if (d < 0 && g.length % 2 && d === -1) continue;   // 奇数のときは1人差まで
      for (let n = Math.abs(d); n > 0 && pool.length; n--) {
        const r = pool.splice(Math.floor(rng() * pool.length), 1)[0], sur = surOf(r.name), N = to === 'f' ? NM_F : NM_M;
        const ok = N.map(x => sur + ' ' + x).filter(x => !used.has(x) && !KY.ngName(x)), nm = ok.length ? ok[Math.floor(rng() * ok.length)] : sexName(rng, used, to);
        ren.set(r.name, nm); used.add(nm); r.sex = to; r.name = nm;
      }
    }
    // 名前を文字で控えている所（審査・表彰・新人の一覧）も合わせる
    const fixN = o => { for (const k in o) { const v = o[k]; if (typeof v === 'string') { if (ren.has(v)) o[k] = ren.get(v); } else if (v && typeof v === 'object') fixN(v); } };
    for (const k of ['review', 'award', 'awardLog', 'rookies']) if (C[k]) fixN(C[k]);
    return true;
  }

  // ---- 新規キャリア ----
  function create(cfg) {
    const rng = KY.mulberry32((rnd() * 4294967296) >>> 0);
    const used = new Set([cfg.name]);
    const pab = Object.fromEntries(S5.map(k => [k, cfg.ab[k]]));
    pab.style = cfg.style; pab.ftac = cfg.ftac || 'nige';
    pab.tprof = Object.fromEntries(KY.TACF.map(k => [k, k === pab.ftac ? 30 : 0]));   // 登録で選んだ得意戦法は30から
    pab.fav = KY.zoneOfTac(pab.ftac); pab.tech = null; pab.learn = [];
    const racers = [bioSet({ id: 0, isPlayer: true, name: cfg.name, cls: 'B2', ab: pab, prev: null, per: emptyPer() }, cfg.sex === 'f' ? 'f' : 'm', 20, 1, rng)];
    let id = 1;
    RIVALS.forEach(P => used.add(P.name));
    // ③（2026-12-03）：年齢は20〜55歳に12人ずつ。20歳＝あなた＋同期11人（ライバル5人＋新人6人、全員B2）。21〜55歳の420人は若いほどB級・年長ほどA級
    const n20 = 12 - 1 - RIVALS.length, plan = ageClassPlan(rng, QUOTA.A1 + QUOTA.A2 + QUOTA.B1 + QUOTA.B2 - 12);
    const nTop = { A1: 0 }, sexQ = {};   // 性別は、どの年齢も12人のうち女性6人（毎年6人ずつ入れ替わるので、人数が変わらない）
    for (let a = 21; a <= 55; a++) sexQ[a] = rookieSlots(rng, 12, COHORT_F).map(o => o.sex);
    for (const c of CLS) for (const x of plan.filter(x => x.c === c)) {
      const total = c === 'A1' && nTop.A1 < A1_TOP.length ? A1_TOP[nTop.A1++] : TOTALS[c], sex = sexQ[x.a].pop();
      racers.push(bioSet({ id: id++, isPlayer: false, name: sexName(rng, used, sex), cls: c, ab: cpuAb(rng, total, c), total, prev: 0, per: emptyPer() }, sex, x.a, 1, rng));
    }
    { const nF = Math.max(0, COHORT_F - RIVALS.filter(P => P.sex === 'f').length - (cfg.sex === 'f' ? 1 : 0));   // 同期の女性は（あなた・ライバルを含めて）6人
      const ex = [[pab.ftac, ptOf(pab)], ...RIVALS.map(P => [P.tt, P.pt])];   // ④：同期12人は能力タイプが全員別々（あなた・ライバルと同じ型は作らない）
      rookieSlots(rng, n20, nF, ex).forEach(o => racers.push(makeRookie(rng, used, id++, 1, o.tt, o.pt, o.sex))); }
    RIVALS.forEach((P, i) => racers.push(makeRival(i, id++)));   // ライバル5人（B2の定員の中）
    // F休みの穴埋め専用の補充選手：A1 10・A2 9・B1 17・B2 7人（その級の能力）。休みが出た月だけ、休んだ選手の級の代わりに斡旋される
    for (const lv of CLS) for (let i = 0; i < SUB_N[lv]; i++) racers.push(makeSub(rng, used, lv, id++));
    // 前期勝率（初期値）：級の帯の中で実力順に並べる
    const band = { A1: [6.4, 8.2], A2: [5.5, 6.4], B1: [4.0, 5.5], B2: [2.4, 4.0] };
    for (const c of CLS) {
      const g = racers.filter(r => !r.isPlayer && !r.isSub && !r.isRival && r.cls === c).sort((a, b) => abSum(b.ab) - abSum(a.ab) || rnd() - 0.5);
      g.forEach((r, i) => { const [lo, hi] = band[c]; r.prev = Math.round((hi - (hi - lo) * (i + rnd() * 0.8) / g.length) * 100) / 100; });
    }
    racers[0].prev = null;
    const C = { v: 2, noXP: 1, tacVer: 2, abVer: 3, ab0fix: true, style0: cfg.style, ab0: Object.fromEntries(S5.map(k => [k, pab[k]])), year: 1, month: 1, racers, fQueue: [], pRest: false, got: { B1: false, A2: false, A1: false }, pendingPts: 0, bonusPts: 0,
      hist: [], cur: null, monthMeets: [], review: null, reviews: [], phase: 'month', yearLog: [], subIds: racers.filter(r => r.isSub).map(r => r.id), bioVer: 1, sexVer: 1, yngFrom: 1, lifePrize: 0 };
    for (const r of racers) if (!r.isPlayer && !r.isRival && !r.isSub && r.g0 == null) fitCurve(C, r, rng);   // 最初の選手を成長曲線に乗せる（③）
    C.ageVer = 1;
    initXP(C);
    msCandPick(C);  // ⑤ 師匠の候補6人（A1・A2・49歳以下・得意戦法があなたと同じ）。卒業式のあとに選ぶ
    startGrad(C);   // デビュー前に卒業記念競走
    return C;
  }

  // ---- 今の選手を、卒業したときの能力（ab0）のまま1年目1月から（2026-12-30 依頼）。養成所と卒業記念は飛ばす ----
  //  名前・性別・得意戦法・登録番号は同じ。ほかの選手・同期・ライバルは作り直す（師匠は候補から選び直す）
  function restart(C, style) {
    const me = C.racers[0], N = create({ name: me.name, sex: me.sex, style, ftac: me.ab.ftac, ab: C.ab0 });
    const L = shuffle(N.cur.ids.slice()), base = (me.regNo || 5400 + Math.floor(rnd() * 90)) - L.indexOf(0); L.forEach((id, i) => { N.racers[id].regNo = base + i; });
    delete N.gradIntro; N.redo = 1; N.cur = null; N.phase = 'month'; startMonth(N);
    return N;
  }

  // ---- 月の斡旋 ----
  //  基本：級の高い選手から、その月のグレードの高い開催から順に48人ずつ（級の中は前期勝率順）。
  //  特別選出（期の後半＝4〜6月・10〜12月、当期成績・6走以上）：1開催につき各3人まで、先に入れる
  //   G1：当期18位以内のA2／G2：当期24位以内のB1／G3：当期勝率がA2ボーダー以上のB2
  //  SG：A1を年間獲得賞金順（足りなければA2）。F持ち（その期にFを切った選手）はSG・G1に選ばれない
  //  同じグレードの開催が複数あるときは、その中で抽選
  const yearPrize = r => ((r.yr && r.yr.prize) || 0) + ((r.per && r.per.prize) || 0);
  const HOT_MIN = 6, SP_N = 3, SP_G1_RANK = 18, SP_G2_RANK = 24;
  function hotSet(C) {
    // 当期の順位（6走以上）と、当期のA2ボーダー（A1・A2の定員の最後の勝率）
    const ranked = C.racers.filter(r => !r.isSub && r.per && r.per.n >= HOT_MIN).sort((a, b) => (rateOf(b.per) - rateOf(a.per)) || (b.per.w1 - a.per.w1));
    const rank = new Map(ranked.map((r, i) => [r.id, i + 1]));
    const nA = QUOTA.A1 + QUOTA.A2, a2Border = ranked.length >= nA ? rateOf(ranked[nA - 1].per) : null;
    const late = [4, 5, 6, 10, 11, 12].includes(C.month);
    const pick = (cls, ok) => ranked.filter(r => r.cls === cls && ok(r));
    return {
      G1: late ? pick('A2', r => rank.get(r.id) <= SP_G1_RANK) : [],
      G2: late ? pick('B1', r => rank.get(r.id) <= SP_G2_RANK) : [],
      G3: late && a2Border != null ? pick('B2', r => rateOf(r.per) >= a2Border) : [],
    };
  }
