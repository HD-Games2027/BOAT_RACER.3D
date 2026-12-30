// ---------- 研究ノート：あなたが3D版で走ったレースの記録と傾向 ----------
const NOTES = (() => {
  const KEY = 'hagashira.notes', MAX = 800, STB = ['〜.09', '.10〜.14', '.15〜.19', '.20〜'];
  const list = () => { const d = store.get(KEY); return d && Array.isArray(d.list) ? d.list.filter(n => n.r3) : []; };   // r3 のない記録は2D版の走り
  let cache = null;
  function add(n) { store.set(KEY, { v: 1, list: list().concat([n]).slice(-MAX) }); cache = null; }
  function reset() { store.set(KEY, { v: 1, list: [] }); cache = null; }
  // レース1本分の記録
  function fromRace(Rr, meta) {
    const P = Rr.player, c = Rr.cond;
    return { r3: 1, t: Date.now(), ...meta, course: P.course, st: P.st == null ? null : Math.round(P.st * 100) / 100, flag: P.flag || null,
      place: P.status === 'fin' ? P.place : null, kim: Rr.kimarite, ws: c.ws, dir: c.dir, wave: c.wave, stab: c.stab ? 1 : 0, tilt: P.tilt, time: P.time3, foul: P.foul3 || 0 };
  }
  // 集計：項目ごとに { n 回数, avgPl 平均着順（完走できなければ6.5着）, w 1着 }
  function stats() {
    if (cache) return cache;
    const L = list(), o = { n: L.length, course: {}, stB: {}, wind: {}, tilt: {}, kim: {} };
    const acc = (g, k, pl) => { const e = g[k] = g[k] || { n: 0, pl: 0, w: 0 }; e.n++; e.pl += pl; if (pl === 1) e.w++; e.avgPl = e.pl / e.n; };
    for (const n of L) {
      const pl = n.place ?? 6.5;
      acc(o.course, n.course, pl); acc(o.tilt, tiltStr(n.tilt), pl);
      if (n.st != null && !n.flag) acc(o.stB, STB[n.st < 0.095 ? 0 : n.st < 0.145 ? 1 : n.st < 0.195 ? 2 : 3], pl);
      acc(o.wind, n.stab ? '安定板' : !n.ws ? '無風' : n.dir === 'tail' ? '追い風' : n.dir === 'head' ? '向かい風' : '横風', pl);
      if (n.place === 1) o.kim[n.kim] = (o.kim[n.kim] || 0) + 1;
    }
    return cache = o;
  }
  return { add, reset, fromRace, stats, list, STB };
})();

// ---------- 年間キャリア（UI） ----------
const CR = (() => {
  const E = makeCareerEngine(KY);
  const KEY = 'hagashira.career.s2';   // 2026-11-17 データクリア：通常のストーリーモードへ戻したので、保存先を新しくして最初から
  let C = store.get(KEY);
  if (C && C.v !== 2) C = null;   // 能力の項目を作り直した（v2）：前の形式のデータは読み込まない
  const save = () => store.set(KEY, C);
  if (C && E.migrate(C)) store.keep(KEY, C);   // 開いた直後の直しは端末にだけ残す（save だと「この端末で進めた」扱いになり、アカウントの進んだセーブを読まずに上書きする）
  const racer = id => C.racers[id];
  const GCLS = { SG: 'sg', G1: 'g1', G2: 'g2', G3: 'g3', '一般': 'ip', '卒業': 'gr' };
  // ライバルの印（名前の後ろ）と行の色
  const rvOf = id => { const r = C && C.racers[id]; return r && r.isRival ? E.rvDef(r) : null; };
  const rvB = id => { const P = rvOf(id); return P ? `<span class="rvb" style="background:${P.col}">ライバル</span>` : ''; };
  const rvS = id => { const P = rvOf(id); if (P) return `<b class="rvs" style="color:${P.col}">★</b>`; const t = C && E.msTag(C, id); return t ? `<b class="rvs" style="color:#5f3dc4">師</b>` : ''; };   // 表の中の短い印
  const trC = id => id === 0 ? 'me' : rvOf(id) ? 'rv' : '';
  const TACJ = { nige: '逃げ', sashi: '差し', makuri: 'まくり' };
  const gB = g => `<span class="gb ${GCLS[g] || ''}">${g}</span>`;
  const cB = c => c === 'SUB' ? '<span class="cb cSUB">補充</span>' : `<span class="cb c${c}">${c}</span>`;
  const r2 = x => (Math.round(x * 100) / 100).toFixed(2);
  const fmtMs = m => { m = Math.round(m || 0); return m >= 10000 ? `${(m / 10000).toFixed(2)}億` : `${m.toLocaleString()}万`; };   // 表の中の短い表記（年間獲得賞金）
const fmtM = m => { m = Math.round(m || 0); return m >= 10000 ? `${Math.floor(m / 10000)}億${m % 10000 ? (m % 10000).toLocaleString() + '万' : ''}円` : `${m.toLocaleString()}万円`; };
  const moneyRank = id => { const arr = C.racers.filter(r => !r.isSub).map(r => ({ id: r.id, m: E.yearPrize(r) })).sort((a, b) => b.m - a.m); return arr.findIndex(x => x.id === id) + 1; };
  const ABL = { start: 'スタート', stam: 'スタミナ', turn: 'ターン', prop: 'ペラ調整', maint: 'モーター整備' };
  // 着順の並び（dream＝ドリーム戦の走の番号）・覚えた技の印
  const rides = (L, dream) => `<span class="rides">${L.map((x, k) => `<i class="${x === 1 ? 'w1' : x === 2 ? 'w2' : typeof x === 'string' ? 'bad' : ''}${k === dream ? ' dr' : ''}">${x}</i>`).join('')}</span>`;
  const skRow = r => { const L = KY.learnOf(r.ab); return L.length ? `<div class="skrow">${L.map(k => `<span class="badge ${k === 'v' || k === 'w' ? k : 't'}">${KY.SKILL_L[k]}</span>`).join('')}</div>` : ''; };
  const NR = () => C.racers.filter(r => !r.isSub).length;
  // 得意戦法の技（ターン能力で覚える：60・80）
  function tacBox(me) {
    const ab = me.ab, ft = KY.favTac(ab), L = KY.learnOf(ab), tu = ab.turn;
    const SK = KY.SKILLS.filter(([t]) => t === ft).map(([, th, k]) => [k, 'ターン', tu, th]).concat([['pit', 'スタート', ab.start, KY.PIT_START], ['pc', 'ペラ', ab.prop, KY.CRAFT_AT], ['mc', '整備', ab.maint, KY.CRAFT_AT]]);
    const nw = new Set(C.newSkSeen || []);
    const rows = SK.map(([k, lb, v, th]) => { const got = L.includes(k), a = Math.min(100, Math.round(v / th * 100));
      return `<div><b>${KY.SKILL_L[k]}${nw.has(k) ? ' <span class="badge t">NEW</span>' : ''}</b><i><em style="width:${got ? 100 : a}%"></em></i><small class="num">${got ? '習得 ✓' : `${a}%`}</small></div>`; }).join('');
    const extra = L.filter(k => !SK.some(x => x[0] === k));
    return `<div class="gt"><span>技 <small>（得意戦法：${TACL[ft] || '—'}　％＝習得までの進み具合。戦法の技はターン、スーパーピット離れはスタート、ペラ職人はペラ、モーター職人は整備が伸びると覚える。忘れない。スーパーピット離れがあると、進入で自分のコースを狙われにくくなる）</small></span>${rows}${extra.length ? `<small class="nx">ほかに覚えている技：${extra.map(k => KY.SKILL_L[k]).join('・')}</small>` : ''}</div>`;
  }

  const CUTS = [95, 191, 383];   // A1 96・A2 96・B1 192 の境目
  let quitArm = false;

  function start() { cfg.base = cfg.bonus = null; normCfg(); store.set('hagashira.cfg2', cfg); C = E.create(cfg); C.abWait = 1; C.run = Date.now(); save(); hub(); }
  // 能力を決める画面。next＝決めたあと、back＝あとで決めるとき
  function abView(next, back) {
    cfg.name = racer(0).name; cfg.base = schBase(); buildSetup(); $('#abSub').textContent = `養成所　${cfg.name}`;
    $('#abGo').onclick = () => { setAb(); next(); window.scrollTo(0, 0); }; $('#abBack').onclick = () => { back(); window.scrollTo(0, 0); };
    show('#scr-ab'); window.scrollTo(0, 0);
  }
  // 同期の型の組み合わせ・師匠の候補はあなたの能力に合わせて決まるので、キャリアごと作り直す。もう見せた卒業記念の番組と、授業の進み具合は引き継ぐ
  function setAb() {
    normCfg(); store.set('hagashira.cfg2', cfg); const o = C, N = E.create(cfg);
    if (o.cur.ids.join() === N.cur.ids.join()) N.cur = o.cur;
    if (o.school) N.school = o.school; N.run = o.run; C = N; save();
  }
  const hasSaved = () => !!C;

  // 期の途中順位（145人中）
  function liveRank() {
    const arr = C.racers.filter(r => !r.isSub).sort((a, b) => (E.rateOf(b.per) - E.rateOf(a.per)) || (b.per.w1 - a.per.w1) || ((b.prev ?? 0) - (a.prev ?? 0)));
    return arr;
  }
  function monthStrip() {
    return `<div class="months">${Array.from({ length: 12 }, (_, i) => {
      const m = i + 1, g = (E.SCHED[m] || []).slice().sort((a, b) => ({ SG: 0, G1: 1, G2: 2, G3: 3 }[a] - { SG: 0, G1: 1, G2: 2, G3: 3 }[b]));
      const h = C.hist.find(x => x.year === C.year && x.month === m);
      const res = h ? ({ V: '優勝', Y: '優出', S: '準優', Q: '予選', X: '除外', R: '休み', T: 'TR' }[h.res.code] || '') : '';
      return `<div class="${m === C.month ? 'now' : m < C.month ? 'done' : ''}"><b>${m}月</b><span>${m === 12 ? 'GP' : [...new Set(g)].map(x => { const n = g.filter(y => y === x).length; return n > 1 ? x + '×' + n : x; }).join('・') || '一般'}</span>${h ? `<em class="r${h.res.code}">${h.grade !== '—' ? h.grade + ' ' : ''}${res}</em>` : '<em></em>'}</div>`;
    }).join('')}</div>`;
  }
  // 出場する選手が決まっている大会の案内。あなたが女子なら、予選の順位と、11月のG1に出られるかも
  function spNote() {
    if (!C.sexVer) return '<p class="note">マスターズ・女子の大会・若手の大会・期内未勝利戦は、来年1月に選手が男女半々になってから始まる</p>';
    const Y = C.lady && C.lady.y === C.year ? C.lady : null, x = Y && Y.s[0], k = Y ? Y.res.findIndex(o => o && o.includes(0)) : -1; let t = '';
    if (k >= 0 && C.month < 11) { const i = Y.res[k].indexOf(0), n = Y.b.length || Y.res.length > 1 ? 24 : 48; t = i < n ? `11月のレディースチャンピオンに出場できる（女子G3で${i < 18 ? '準優出' : '勝率上位'}。フライングをすると外れる）` : '11月のレディースチャンピオンは補欠'; }
    else if (Y && Y.b.includes(0) && C.month < 10) t = '10月の女子G3に出場できる';
    else if (x && x[2] && C.month < 8) t = `女子の予選：${x[0]}回出場・勝率${(x[1] / x[2]).toFixed(2)}・いま${E.ladyRank(C).indexOf(0) + 1}位（上位96人が8・10月のG3へ）`;
    // 30歳未満のあなた：9月のG1に出られるか
    let y = ''; const me = racer(0), Z = C.yng && C.yng.y === C.year ? C.yng : null, z = Z && Z.s[0];
    if (me.yng) y = `${me.yng}年目のヤングレーサーチャンピオンで優勝（このG1には、もう出られない）`;
    else if (Z && Z.a.includes(0) && C.month < 9) y = '9月のヤングレーサーチャンピオンに出場できる（A1はルーキーシリーズを免除。フライングをすると外れる）';
    else if (z && z[2] && C.month < 9) y = Z.w.includes(0) ? '9月のヤングレーサーチャンピオンに優先で出場できる（ルーキーシリーズ優勝。フライングをすると外れる）' : `ルーキーシリーズ：${z[0]}回出場・勝率${(z[1] / z[2]).toFixed(2)}・選考の${E.yngRank(C).indexOf(0) + 1}位（A1と合わせて48人が9月のG1へ）`;
    const yn = E.yngOn(C) ? `<br>30歳未満：1・3・5月 ルーキーシリーズ（A1は免除） → 9月 G1 ヤングレーサーチャンピオン${y ? `<br><b>${y}</b>` : ''}` : '<br>30歳未満のルーキーシリーズとヤングレーサーチャンピオンは、来年1月から始まる';
    return `<p class="note">4月 マスターズ（45歳以上）　6・12月 期内未勝利戦<br>女子：2・4・7月 予選 → 8・10月 G3 → 11月 G1${t ? `<br><b>${t}</b>` : ''}${yn}</p>`;
  }
  // 期のランキング（2026-11-26：勝率・賞金・出走・優勝・1着で並べ替え）
  const RK_KEYS = [['rate', '勝率'], ['prize', '賞金'], ['n', '出走'], ['v', '優勝'], ['w1', '1着']];
  let rkSort = 'rate';
  const rkVal = { rate: r => r.per.n ? E.rateOf(r.per) : -1, prize: r => E.yearPrize(r), n: r => r.per.n, v: r => r.per.v, w1: r => r.per.w1 };
  function rankSorted(arr, key) {
    if (key === 'rate' || !rkVal[key]) return arr;
    const pos = new Map(arr.map((r, i) => [r.id, i])), f = rkVal[key];
    return arr.slice().sort((a, b) => (f(b) - f(a)) || (pos.get(a.id) - pos.get(b.id)));   // 同じ値は勝率順
  }
  function rankTable(arr0, opts = {}) {
    const key = opts.key || 'rate', arr = rankSorted(arr0, key), cuts = key === 'rate' ? CUTS : [];
    const me = arr.findIndex(r => r.id === 0), rows = pickRows(arr.length, me, arr.map((r, i) => r.isRival || (C && E.msTag(C, r.id)) ? i : -1).filter(i => i >= 0), cuts).map(i => i < 0 ? null : [arr[i], i]);
    const hs = k => k === key ? 'color:#c2255c;text-decoration:underline' : '';
    const td = (k, v) => `<td class="${k === 'rate' ? 'pt' : 'num'}" style="text-align:right;${k === 'prize' ? 'white-space:nowrap;' : ''}${k === key && k !== 'rate' ? 'font-weight:900;' : ''}">${v}</td>`;
    return `<div style="overflow-x:auto"><table class="st"><tr><th></th><th>選手</th><th>級</th>${[['rate', '勝率'], ['n', '出走'], ['w1', '1着'], ['v', '優勝'], ['prize', '賞金']].map(([k, l]) => `<th data-rk="${k}" style="text-align:right;cursor:pointer;${hs(k)}">${l}</th>`).join('')}</tr>${rows.map(x => !x ? GAP(8) : (([r, i]) => `
      <tr class="${trC(r.id)} ${cuts.includes(i) ? 'cut' : ''}"><td class="r">${i + 1}</td><td class="nm">${esc(r.name)}${rvS(r.id)}</td><td>${cB(r.cls)}</td>
      ${td('rate', r.per.n ? r2(E.rateOf(r.per)) : '—')}${td('n', r.per.n)}${td('w1', r.per.w1)}${td('v', r.per.v)}${td('prize', fmtMs(E.yearPrize(r)))}</tr>`)(x)).join('')}</table></div>`;
  }
  function rankBox(half, arr) {
    const note = rkSort === 'rate' ? '点線＝A1・A2・B1の境目（96・192・384位）　' : '同じ数は勝率順　';
    return `<div class="sec"><h2>${half}のランキング</h2><span>${note}賞金＝今年の獲得賞金　★＝ライバル</span></div>
      <div class="rksort" style="display:flex;gap:6px;flex-wrap:wrap;margin:0 0 8px">${RK_KEYS.map(([k, l]) => `<button class="btn${k === rkSort ? ' primary' : ''}" data-rk="${k}" style="padding:6px 12px;min-width:0">${l}</button>`).join('')}</div>
      ${rankTable(arr, { key: rkSort })}`;
  }
  function rankBind(half, arr) {
    const box = $('#rkBox'); if (!box) return;
    box.querySelectorAll('[data-rk]').forEach(b => b.onclick = () => { rkSort = b.dataset.rk; box.innerHTML = rankBox(half, arr); rankBind(half, arr); });
  }
  // 432人の表は、上位10人・級の境目の前後・あなたの前後だけ出す（間は…）
  const GAP = n => `<tr class="gap"><td colspan="${n}">…</td></tr>`;
  function pickRows(n, me, extra = [], cuts = CUTS) {
    const set = new Set(extra);
    for (let i = 0; i < Math.min(10, n); i++) set.add(i);
    for (const c of cuts) { set.add(c); set.add(c + 1); }
    if (me >= 0) for (let i = me - 4; i <= me + 4; i++) set.add(i);
    const idx = [...set].filter(i => i >= 0 && i < n).sort((a, b) => a - b), out = [];
    idx.forEach((i, k) => { if (k && i !== idx[k - 1] + 1) out.push(-1); out.push(i); });
    return out;
  }

