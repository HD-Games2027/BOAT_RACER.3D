  // ---- ⑦c1 ライバルの結婚・二世・30歳で結婚を迫るイベント・選手以外との結婚・子供のデビュー・代替わり・早送り（2026-12-03）----
  //  ライバルの結婚：あなたが婚約（選手以外との結婚も）した月と、25歳の年の1月の早い方から。翌月から毎月1/12で、婚約者・交際中・結婚相手以外のうち
  //   その時点で好感度がいちばん低いライバルが、選手ではない異性と結婚（名字は変わらない）。結婚から12か月たった月の末から毎月1/12で子供（二世）が1人
  //  30歳：交際相手が30歳の年の1月の末（30歳を過ぎてから交際を始めたら、その月の末）に結婚を迫る。婚約する／断る（別れる）
  //   断ったら：相手の好感度は0になり、この先0のまま。別れて6か月たった月の末から、相手もあなたも毎月1/12で選手ではない異性と結婚（別々に判定）。その間、交際・告白はなし
  //  選手ではない人との結婚：名前は自動（下の名前だけ）、名字はそのまま。子供の能力はあなたの8割（その年の新人の初期能力まで）
  //  子供のデビュー：生まれ年＋20年目の1月に新人枠で（CPU、生涯の記録を残す）。同じ年の二世・結婚相手の家の甥姪（旧姓）も新人枠に
  //  代替わり：子供のデビューの年から、毎年12月の審査のあとに選べる。デビューの年なら卒業記念から。元のあなたはCPUとして定年まで走り、子供の師匠になる
  //  定年の時点で子供がデビュー前なら、1年ずつ早送り（ほかの選手は毎年ふつうに走る）
  const RM_P = 1 / 12, RM_AGE = 25, P30_AGE = 30, P30_WAIT = 6, NP_P = 1 / 12;
  const RV_FAM = {
    gou: { rwed: '{mei}、報告がある。オレ、結婚することになった！ 相手は{pt}っていうんだ。……レースじゃ変わらず全速だからな！',
      rkid: '{mei}、聞いてくれ！ オレに子供が生まれた！ 名前は{kid}だ。いつか水面に連れてくぜ！',
      p30: '{mei}、オレももう30だ。……そろそろハッキリさせてえ。オレと結婚してくれ。ダメなら、ここで終わりにしよう。',
      p30y: 'よっしゃあ！ 待ったかいがあったぜ！ 一生大事にする！', p30n: '……そうか。わかった。おまえの答えなら受け止める。……じゃあな。' },
    toru: { rwed: '{mei}、報告しておく。結婚することになった。相手は{pt}さんだ。……計算外の幸せというやつだ。',
      rkid: '{mei}、子供が生まれた。{kid}と名付けた。成長の記録は、もうつけ始めている。',
      p30: '{mei}、僕も30になった。結論を先延ばしにはできない。……結婚してほしい。断るなら、この関係も終わりにする。',
      p30y: '……ありがとう。この答えを、ずっと待っていた。', p30n: '……そうか。結論が出たなら、それでいい。君の幸せを祈っている。' },
    akane: { rwed: '{mei}、報告よ。私、結婚するの。相手は{pt}さん。……べ、別にあなたに言う必要もないけど。',
      rkid: '{mei}、子供が生まれたの。名前は{kid}。……私に似て、きっとスタートが速いわよ。',
      p30: '{mei}、私ももう30よ。……いつまで待たせるつもり？ 結婚して。できないなら、もう終わりにしましょう。',
      p30y: '……遅いのよ、ばか。でも、うれしい。', p30n: '……そう。わかったわ。もう振り向かないから。さよなら。' },
    shizuku: { rwed: '{mei}〜、しずくね、結婚することになったよ〜。相手は{pt}さん。のんびりした人なんだ〜。',
      rkid: '{mei}〜、赤ちゃん生まれたよ〜。{kid}っていうの〜。ちっちゃいペラ、叩いてあげるんだ〜。',
      p30: '{mei}〜、しずくも30になっちゃった〜。……そろそろ結婚してほしいな〜。だめなら、お別れしよっか〜。',
      p30y: 'ほんと〜？ わ〜い、しずく、ずっと待ってたんだ〜。', p30n: 'そっか〜……。うん、わかった〜。いままで、ありがとね〜。' },
    himari: { rwed: '{mei}、聞いて！ 私、結婚することになったの！ 相手は{pt}さん！ これからも同期としてよろしくね！',
      rkid: '{mei}、赤ちゃん生まれたよ！ 名前は{kid}！ いつか一緒に走れたらいいな！',
      p30: '{mei}、私も30になったんだ。……ずっと一緒にいたいから、結婚してほしい。ダメなら、ここでお別れにしよう。',
      p30y: 'ほんと！？ うれしい！ ずっと一緒だね！', p30n: 'そっか……。うん、わかった。いっぱい笑わせてくれて、ありがとう。' },
  };
  // 選手ではない結婚相手の誓い・子供の誕生（あなたが選手以外と結婚したとき）
  const NP_VOW = ['{mei}、これからはずっと一緒。レースの日は、家で無事を祈ってるね。', '{mei}、選手のあなたを、いちばん近くで応援させてね。', '{mei}、水面の上のあなたも、家にいるあなたも、どっちも大好きだよ。'];
  const NP_KID = '{mei}、生まれたよ。……あなたに似て、元気な子。{kid}、パパ（ママ）はボートレーサーなんだよ。';
  const ymN = (y, m) => y * 12 + (m - 1);
  const nowN = C => ymN(C.year, C.month);
  const ym2N = v => v == null ? null : ymN(Math.floor(v / 100), v % 100);
  const npName = (rng, sex) => { const G = sex === 'f' ? NM_F : NM_M; return G[Math.floor(rng() * G.length)]; };
  const famKey = r => { const P = rvDef(r); return P ? P.key : null; };
  // 交際を始めた月（古いセーブは出来事の記録から）
  function dateStartN(L) {
    if (L.dateYM) return ym2N(L.dateYM);
    const e = (L.ev || []).filter(x => x.k === 'date' && x.id === L.date).pop(); return e ? ymN(e.y, e.m) : null;
  }
  // ライバルの結婚の始まり（月の通し番号）。婚約・選手以外との結婚の月と、25歳の年の1月の早い方
  function rmStartN(C) {
    const L = C.love, me = C.racers[0]; let s = ymN((me.dy ?? 1) + (RM_AGE - 20), 1);
    if (L.engYM && L.eng >= 0) s = Math.min(s, ym2N(L.engYM));
    if (L.wed) s = Math.min(s, ymN(L.wed.y, L.wed.m));
    return s;
  }
  // ライバルが選手ではない人と結婚（id のライバル）
  function rvMarry(C, id, why) {
    const L = C.love, r = C.racers[id]; if (!r || r.rwed) return null;
    const sex = r.sex === 'f' ? 'm' : 'f', pt = npName(rnd, sex);
    r.rwed = { y: C.year, m: C.month, pt, sex, why };
    L.ev.push({ y: C.year, m: C.month, k: 'rwed', id, pt });
    const T = RV_FAM[famKey(r)]; L.q.push({ k: 'rwed', id, pt, y: C.year, m: C.month, text: T ? loveTxt(C, id, famFill(T.rwed, { pt })) : '' });
    return r.rwed;
  }
  // あなたが選手ではない人と結婚
  function npMarry(C) {
    const L = C.love, me = C.racers[0]; if (L.wed) return null;
    const sex = me.sex === 'f' ? 'm' : 'f', pt = npName(rnd, sex), mei = meiOf(me.name);
    L.wed = { id: null, np: true, pt, sex, y: C.year, m: C.month, ym: C.year * 100 + C.month, sur: 'none', n0: { me: me.name }, n1: { me: me.name } };
    L.eng = -1;   // 結婚したので、ほかのライバルは49が上限（交際の確認は出ない）
    for (const x of rvIds(C)) if ((L.v[x] || 0) > LOVE_ENG) L.v[x] = LOVE_ENG;
    L.ev.push({ y: C.year, m: C.month, k: 'npwed', pt });
    const vow = famFill(NP_VOW[Math.floor(rnd() * NP_VOW.length)], { mei });
    const ms = C.ms ? msSays(C, msTalkSet(C)[msBandNow(C)].wed) : null;
    L.q.push({ k: 'npwed', pt, y: C.year, m: C.month, vow, ms });
    return L.wed;
  }
  // 30歳の結婚を迫るイベントの返事（yes：婚約する／no：断る＝別れる）
  function loveP30(C, yes) {
    const L = loveInit(C), q = loveNext(C); if (!q || q.k !== 'p30') return null;
    L.q.shift();
    const id = q.id, T = RV_FAM[famKey(C.racers[id])], res = { k: 'p30', id, yes: !!yes, lines: [{ id, text: T ? loveTxt(C, id, T[yes ? 'p30y' : 'p30n']) : '' }], d: {} };
    if (yes) {
      engage(C, id, res);
      L.q = L.q.filter(x => x.k !== 'date' && x.k !== 'prop');
      L.ev.push({ y: C.year, m: C.month, k: 'eng', id, p30: true });
      return res;
    }
    const v0 = L.v[id] || 0; (L.zero = L.zero || []).push(id); if (!L.ex.includes(id)) L.ex.push(id); L.v[id] = 0; res.d[id] = -v0;
    L.date = null; L.ref = { id, n: nowN(C) }; L.noDate = true;
    L.q = L.q.filter(x => x.k !== 'date' && x.k !== 'prop');
    L.ev.push({ y: C.year, m: C.month, k: 'p30no', id });
    return res;
  }
  // お知らせ（ライバルの結婚・二世の誕生・選手以外との結婚）を閉じる
  function famAck(C) { const L = C.love, q = L && loveNext(C); if (q && ['rwed', 'rkid', 'npwed', 'preg', 'div', 'dkid'].includes(q.k)) L.q.shift(); return true; }
  // 月末に1回（endMonth から）
  function famMonth(C) {
    const L = C.love; if (!L || C.phase === 'end') return;
    const now = nowN(C);
    // 30歳：交際相手が30歳の年の1月の末（30歳を過ぎてから交際を始めたら、その月の末）
    if (L.date != null && L.eng == null && !L.wed && L.p30id !== L.date && !L.q.some(x => x.k === 'p30')) {
      const r = C.racers[L.date];
      if (r && r.b != null) { const t = Math.max(ymN(r.b + P30_AGE, 1), dateStartN(L) ?? 0); if (now >= t) { L.p30id = L.date; L.q.push({ k: 'p30', id: L.date, y: C.year, m: C.month }); } }
    }
    // 断ったあと：6か月たった月の末から、相手もあなたも毎月1/12で選手ではない異性と結婚
    if (L.ref && now - L.ref.n >= P30_WAIT) {
      const r = C.racers[L.ref.id]; if (r && r.isRival && !r.rwed && rnd() < NP_P) rvMarry(C, L.ref.id, 'ref');
      if (!L.wed && rnd() < NP_P) npMarry(C);
    }
    // ライバルの結婚：始まった翌月から毎月1/12で1人
    if (now > rmStartN(C) && rnd() < RM_P) {
      const cand = rvIds(C).filter(id => { const r = C.racers[id]; return !r.rwed && id !== L.eng && id !== L.date && !(L.wed && L.wed.id === id) && !(L.ref && L.ref.id === id); });
      if (cand.length) { const lo = Math.min(...cand.map(id => L.v[id] || 0)), pool = cand.filter(id => (L.v[id] || 0) === lo); rvMarry(C, pool[Math.floor(rnd() * pool.length)], 'rm'); }
    }
    // ライバルの子供（二世）：⑦d（2026-12-09）結婚の翌月の末から毎月1/12で妊娠、9か月後に誕生。再婚の相手もここで（10g_leave.js）
    famLeaveMonth(C);
  }
  // 子供の能力（選手ではない人と結婚したとき）：あなたの8割（項目ごと）。合計がデビューの年の新人の初期能力を超えたら同じ割合で減らす
  function kidAbNp(C, dy, fk = 0.8) {   // ⑦d：再婚の連れ子は6割
    const me = C.racers[0], ab = {}; S5.forEach(k => { ab[k] = (me.ab[k] || 0) * fk; });
    return capAb(ab, dy);
  }
  // ---- 子供・二世・甥姪のデビュー（retireDebut から）----
  //  y年目にデビューする決まった新人の一覧：子供・ライバルの子（二世）・結婚相手の家の甥姪（子供と同じ年、相手の旧姓）
  function genFixed(C, y) {
    const out = [], K = C.kid;
    if (K && K.dy === y && K.rid == null) out.push({ kind: 'kid', sex: K.sex, tt: K.tt, pt: K.pt });
    for (const r of C.racers) if (r && r.rkid && r.rkid.dy === y && !r.rkid.done) out.push({ kind: 'nisei', par: r, sex: r.rkid.sex, tt: r.tt || r.ab.ftac, pt: r.pt || ptOf(r.ab) });
    const D = C.dkid;   // ⑦d：離婚して選手ではない相手が引き取った子
    if (D && D.dy === y && !D.done) out.push({ kind: 'dkid', par: { name: D.par, ab: { style: D.style, ftac: D.ftac } }, sex: D.sex, tt: D.tt, pt: D.pt });
    const L = C.love;
    if (K && K.dy === y && K.rid == null && L && L.wed && L.wed.id != null && (L.wed.sp || C.racers[L.wed.id])) {
      const sp = L.wed.sp || C.racers[L.wed.id]; out.push({ kind: 'neph', par: sp, sex: rnd() < 0.5 ? 'm' : 'f', tt: sp.tt || sp.ab.ftac, pt: sp.pt || ptOf(sp.ab), sur: surOf(L.wed.n0.pt) || surOf(sp.name) });
    }
    return out;
  }
  function genMake(C, rng, used, id, y, F, extra) {
    const r = makeRookie(rng, used, id, y, F.tt, F.pt, F.sex, extra);
    const setAb = src => { for (const k of ['style', 'ftac']) if (src[k] != null) r.ab[k] = src[k];
      r.ab.fav = KY.zoneOfTac(r.ab.ftac); r.ab.tprof = KY.cpuTprof(rng, 'B2', r.ab.ftac); KY.relearn(r.ab); };
    if (F.kind === 'kid') {
      const K = C.kid; used.delete(r.name); r.name = K.name; used.add(r.name);
      S5.forEach(k => { r.ab[k] = K.ab[k]; }); setAb(K.ab);
      const tot = abSum(r.ab); r.total = tot; r.g0 = tot; r.cap = Math.max(tot, r.cap); r.gt = K.gt; r.keep = true; r.isKid = 1;
      K.rid = id;
    } else {
      const P = rvDef(F.par); used.delete(r.name);
      const dv = F.kind === 'dkid' || (F.kind === 'nisei' && !!F.par.rkid.div);   // ⑦d：離婚で相手が引き取った子
      if (F.kind === 'nisei') { r.name = F.par.rkid.name; F.par.rkid.done = true; F.par.rkid.rid = id; }
      else if (F.kind === 'dkid') { r.name = C.dkid.name; C.dkid.done = true; C.dkid.rid = id; }
      else { let nm = ''; for (let i = 0; i < 50; i++) { nm = (F.sur ? F.sur + ' ' : '') + npName(rng, F.sex); if (!used.has(nm)) break; } r.name = nm; }
      used.add(r.name); setAb(F.par.ab);
      r.nisei = { key: P ? P.key : null, par: F.par.name, neph: F.kind === 'neph', house: F.kind === 'neph' ? F.sur : null, dv };
      if (dv) r.keep = true;
    }
    return r;
  }
  // ---- 代替わり（12月の審査の画面から）----
  //  選べること：stay（自分で続ける）／switch（子供に切り替える）／ff（子供のデビューまで早送り）／end（引退してエンディング）
  function kidRacer(C) { const K = C.kid; if (!K || K.rid == null) return null; const r = C.racers[K.rid]; return r && r.isKid && r.name === K.name ? r : null; }
  function genOpt(C) {
    if (C.phase !== 'review' || C.month !== 12 || !C.review) return null;
    const K = C.kid, ret = !!(C.review.plEnd || C.ff), now = !!kidRacer(C), next = !!(K && K.rid == null && K.dy === C.year + 1), wait = !!(K && K.rid == null && K.dy > C.year + 1);
    const opts = [];
    if (now || next) opts.push('switch');
    if (ret) { if (wait && !C.ff) opts.push('ff'); opts.push('end'); } else opts.push('stay');
    return { ret, ff: !!C.ff, now, next, wait, opts, kid: K ? { name: K.name, dy: K.dy, age: C.year - K.b } : null };
  }
  function genGo(C, act) {
    const G = genOpt(C); if (!G || !G.opts.includes(act)) return false;
    if (act === 'switch') C.genSw = 1;
    if (act === 'ff') C.ff = { y: C.year + 1 };
    if (act === 'end' && C.ff) { C.review.plEnd = true; C.endFF = C.ff.y - 1; C.ff = null; }   // 早送りのあとのエンディング：成績は定年の年で
    afterReview(C);
    return true;
  }
  // 元のライバル（代替わりのあと）。成長は止まり、維持の期間のあとは下がる。55歳で定年
  function rvRetire(r) { r.isRival = false; r.oRv = true; r.keep = true; }
  // 子供の代のライバル：同期11人から5人。二世（甥姪も）は必ず入れる。残りは5つのセリフの型を使い回す。子供と違う性別を最低2人
  const ABJ = { start: 'スタート', stam: 'スタミナ', turn: 'ターン', prop: 'ペラ', maint: '整備' };
  function rvdOf(r, key, nisei) {
    const i = RIVALS.findIndex(P => P.key === key), P = RIVALS[i] || RIVALS[0], ks = S5.slice().sort((a, b) => r.ab[b] - r.ab[a]);
    return { key: P.key, name: r.name, yomi: '', sex: r.sex, col: P.col, ftac: r.ab.ftac, style: r.ab.style, per: P.per, type: r.gt || 'norm', gm: 1, w: P.w, ws: P.ws, tt: r.tt, pt: r.pt,
      good: `${ABJ[ks[0]]}と${ABJ[ks[1]]}が持ち味（${BIO_L.tt[r.tt] || '—'}・${BIO_L.pt[r.pt] || '—'}）`, bad: `${ABJ[ks[4]]}がまだ課題`, intro: P.intro, nisei: nisei || null, ri: i < 0 ? 0 : i };
  }
  function genRivals(C, kidSex, dy) {
    const pool = C.racers.filter(r => r && !r.isSub && r.id !== 0 && r.rookie === dy && !r.isRival);
    const ni = pool.filter(r => r.nisei).slice(0, 5), rest = pool.filter(r => !r.nisei);
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    const pick = ni.slice(), opp = () => pick.filter(r => r.sex !== kidSex).length;
    for (const r of rest.filter(r => r.sex !== kidSex)) { if (pick.length >= 5 || opp() >= 2) break; pick.push(r); }
    for (const r of rest) { if (pick.length >= 5) break; if (!pick.includes(r)) pick.push(r); }
    const usedK = new Set(pick.filter(r => r.nisei && r.nisei.key).map(r => r.nisei.key)), free = RIVALS.map(P => P.key).filter(k => !usedK.has(k));
    let fi = Math.floor(rnd() * Math.max(1, free.length));
    for (const r of pick) {
      let key = r.nisei && r.nisei.key;
      if (!key) { const arr = free.length ? free : RIVALS.map(P => P.key); key = arr[fi++ % arr.length];
        const P = RIVALS.find(x => x.key === key); r.ab.style = Math.max(0, Math.min(100, Math.round(P.style + (rnd() * 2 - 1) * 8))); }   // 性格はセリフの型に合わせる
      r.rvd = rvdOf(r, key, r.nisei ? { par: r.nisei.par, neph: r.nisei.neph, house: r.nisei.house, dv: !!r.nisei.dv } : null); r.rv = r.rvd.ri;
      r.isRival = true; r.rvCur = true; r.keep = true; r.gx = {};
    }
    return pick.map(r => r.id);
  }
  // 子供と元のあなたの中身を入れ替える（afterReview の年替わりのあと）。デビューの年なら true（卒業記念から）
  function genSwitch(C) {
    const K = C.kid, kid = kidRacer(C); if (!K || !kid) return false;
    const old = C.racers[0], k = kid.id, n = (C.gen || []).length + 1;
    if (C.kidPol && !C.kidPol.done) kidPolClose(C, kid);   // ⑦c2：成長方針の期を締める（記録は C.kidPolH に残る）
    const endY = C.ff ? C.ff.y - 1 : C.year - 1;   // 元のあなたの最後の年（早送りなら定年の年）
    const rec = { n, name: old.name, sex: old.sex, to: K.name, y: endY, sum: lifeSum(C), love: C.love, kid: { ...K }, ms: C.ms ? { name: C.ms.name } : null, mr: mrArc(C, endY) };
    Object.assign(rec.sum, { y: endY, years: endY - (old.dy ?? 1) + 1, age: endY - (old.b ?? 0) }); (C.gen = C.gen || []).push(rec);
    const retired = !!C.ff || (old.b != null && C.year - old.b > 55);
    // 前の師匠の印を外す
    if (C.ms && C.racers[C.ms.id] && C.racers[C.ms.id].isMaster) delete C.racers[C.ms.id].isMaster;
    // ライバル：元のライバルに
    for (const r of C.racers) if (r && r.isRival) rvRetire(r);
    // 入れ替え
    kid.id = 0; kid.isPlayer = true; kid.keep = true; delete kid.isKid;
    old.id = k; old.isPlayer = false; old.keep = true; old.oPl = n; old.oRv = true; old.gt = old.gt || 'norm'; old.cap = old.cap || AB_CAP;
    old.tt = old.tt || old.ab.ftac; old.pt = old.pt || ptOf(old.ab); delete old.ret;
    C.racers[0] = kid; C.racers[k] = old;
    const sw = id => id === 0 ? k : id === k ? 0 : id;
    C.sgV = (C.sgV || []).map(x => ({ ...x, id: sw(x.id) })); C.yrV = (C.yrV || []).map(x => ({ ...x, id: sw(x.id) }));
    C.fQueue = (C.fQueue || []).filter(id => id !== 0 && id !== k);
    // 元のあなたが定年（または早送り中）なら、その枠には新人をもう1人
    if (retired) {
      rec.obj = old;
      const rng = KY.mulberry32((rnd() * 4294967296) >>> 0), used = new Set(C.racers.map(r => r && r.name)), s = rookieSlots(rng, 1, rng() < FEMALE_P ? 1 : 0)[0];
      const reg = Math.max(5400, ...C.racers.map(r => (r && r.regNo) || 0)) + 1;
      const nr = makeRookie(rng, used, k, C.year, s.tt, s.pt, s.sex, { yr: emptyPer(), rookie: C.year, regNo: reg }); nr.prev = null; C.racers[k] = nr;
      if (C.rookies && C.rookies.y === C.year) C.rookies.inn.push(nr.name);
    }
    // 師匠＝元のあなた（定年後も親として・師匠として残る）
    const band = msBand(old.ab.style ?? 50);
    if (!retired) { old.isMaster = true; C.ms = { id: k, name: old.name, band, intro: false, grad: null, ret: null, par: n }; }
    else C.ms = { id: -1, name: old.name, band, intro: false, grad: null, ret: { y: endY, grad: false }, par: n };
    // プレイヤーの記録をリセット（子供の選手生活として数え直す）
    const ab = kid.ab; ab.tprof = ab.tprof || {}; for (const t of KY.TACF) ab.tprof[t] = Math.max(t === ab.ftac ? 30 : 0, ab.tprof[t] || 0);
    C.ab0 = Object.fromEntries(S5.map(x => [x, ab[x]])); C.style0 = ab.style;
    C.hist = []; C.reviews = []; C.lifePrize = 0; C.plDec = null; C.awardLog = []; C.ltFrom = null;
    const LVn = { B2: 0, B1: 1, A2: 2, A1: 3 }; C.got = { B1: LVn[kid.cls] >= 1, A2: LVn[kid.cls] >= 2, A1: LVn[kid.cls] >= 3 };
    C.xp = null; initXP(C); C.bonusPts = 0; C.pendingPts = 0; C.rankPts = 0; C.revAlloc = {}; C.freePts = 0;
    C.h2h = {}; C.rvCmp = null; C.rvHist = []; C.rvMs = null; C.rvV = {}; C.rvAlert = null; C.rvSk0 = null; C.newSk = []; C.fest = null;
    C.msOb = {}; C.msF = null; C.msMon = null; delete C.msCand; C.fTrain = null; C.pRest = false; C.pRestNext = false;
    C.love = null; C.kid = null; C.preg = null; C.ff = null; C.kidPol = null; C.gradRes = null; C.ending = null;
    // 子供の代のライバル5人
    rec.rv = genRivals(C, kid.sex, K.dy).map(id => C.racers[id].name);
    loveInit(C);
    return K.dy === C.year;
  }
  // ---- 早送り（定年のあと、子供のデビューまで）：1年ずつ。ほかの選手のレース・審査・入れ替え・成長はふつうに回す ----
  function ffYear(C) {
    if (!C.ff) return null;
    const y0 = C.year, L0 = C.love && C.love.ev ? C.love.ev.length : 0;
    for (let i = 0; i < 80; i++) {
      if (C.phase === 'rest') { if (C.year > y0) break; C.trainLeft = 0; endMonth(C, true); continue; }
      if (C.phase === 'award') { closeAward(C); continue; }
      if (C.phase === 'review') { if (C.month === 12 && C.kid && C.kid.rid == null && C.kid.dy <= C.year + 1) break; afterReview(C); continue; }
      break;
    }
    if (C.love && C.love.q) C.love.q = C.love.q.filter(x => x.k !== 'rwed' && x.k !== 'rkid');
    C.ff && (C.ff.last = { y: y0, ev: C.love && C.love.ev ? C.love.ev.slice(L0) : [] });
    return true;
  }
