  // ---- ⑦d 妊娠・産休・育休・離婚・再婚（2026-12-09）----
  //  妊娠：結婚の翌月の末から毎月1/12で判定（kidMonth）。発覚は2か月後の月の初め、誕生は9か月後の月の初め
  //  産休：女性は発覚した月から「1年後以降の最初の期末（6月・12月）」まで。育休：男性は誕生月から「3か月後以降の最初の期末」まで
  //   同性の夫婦は養子縁組の翌月から「6か月後以降の最初の期末」まで、2人とも育休。ライバルが選手以外と結婚したときも同じ
  //  休みの間：斡旋なし（補助の選手を最優先で割り当て）・訓練なし・成長なし。期末の審査は強制B2（級の枠から外す）
  //  復帰：B2級。能力は復帰月 100−10×k%→翌月 100−5×k%→3か月目100%。k＝休んだ月数÷18（いちばん長い産休＝18か月で k=1＝90%→95%）
  //   （時間でだけ戻る。F休みの月は戻らない。2026-12-09 指定：休みの長さで下げ幅を変える）
  //  毎月のひとこと：産休〜育休の間、結婚相手のひとことは妊娠の経過・育児の報告に。相手にイイね！しない月が増えるほど不機嫌に
  //   （ほかの人にイイね！した翌月はやきもち）。発覚〜誕生の間に5回、相手にイイね！しない月があると離婚
  //  離婚：子供の親権は相手。後継にはならず、デビューすると子の代のライバル（二世扱い）。相手の家の甥姪は出ない。相手の好感度は0のまま
  //  再婚：離婚から3年たった月の末から毎月1/12で、子連れの選手ではない人が現れる。結婚すると連れ子（離婚した子と同じ生まれ・違う性別）を
  //   後継に選べる。能力は今のあなたの6割（その子のデビューの年の新人の初期能力まで）
  const LV_REC = [0.9, 0.95], LV_FULL = 18, PREG_DISC = 2, PREG_BIRTH = 9, LV_MAT = 12, LV_PAT = 3, LV_ADO = 6, DIV_MISS = 5, REM_WAIT = 36, REM_P = 1 / 12, REM_RE = 12, STEP_K = 0.6;
  const termEnd = N => N + (5 - ((N % 12) % 6));   // N 以降の最初の期末（6月・12月）
  const nYM = N => ({ y: Math.floor(N / 12), m: (N % 12) + 1 });
  const nTxt = N => { const o = nYM(N); return `${o.y}年目${o.m}月`; };
  const lvOn = (r, N) => !!(r && r.lvs && r.lvs.from <= N && N <= r.lvs.to);
  const lvName = r => r && r.lvs ? (r.lvs.k === 'mat' ? '産休' : '育休') : '休み';
  function lvSet(C, r, from, to, k) {
    if (!r || r.isSub) return;
    if (r.lvs && r.lvs.to >= from) { r.lvs.to = Math.max(r.lvs.to, to); return; }   // 続けて休むときはつなげる
    r.lvs = { from, to, k }; delete r.lvRec;
    (r.lvH = r.lvH || []).push({ from, to, k });
  }
  // 今月休んでいる選手
  const leaveIds = C => { const N = nowN(C); return C.racers.filter(r => r && !r.isSub && lvOn(r, N)).map(r => r.id); };
  // 能力を下げる・戻す（復帰の段階）
  function lvBack(C, r) {
    const mo = r.lvs ? r.lvs.to - r.lvs.from + 1 : LV_FULL, kk = Math.min(1, mo / LV_FULL), p = (1 - LV_REC[0]) * kk;   // 休みの長さで下げ幅（最大10%）
    const d = {}; S5.forEach(k => { const v = r.ab[k] || 0, x = Math.round(v * p); d[k] = x; r.ab[k] = Math.max(1, v - x); });
    r.lvRec = { d, st: 0, n: nowN(C), mo, p: Math.round(p * 1000) / 10 };
    if (r.cls && r.cls !== 'B2') { r.lvCls = r.cls; r.cls = 'B2'; }   // 復帰はB2級
    r.lvLast = r.lvs; r.lvs = null;
  }
  function lvStep(C, r) {
    const R = r.lvRec, d = R.d;
    if (R.st === 0) { S5.forEach(k => { const h = Math.round(d[k] / 2); r.ab[k] = Math.min(100, (r.ab[k] || 0) + h); d[k] -= h; }); R.st = 1; R.n = nowN(C); }
    else { S5.forEach(k => { r.ab[k] = Math.min(100, (r.ab[k] || 0) + d[k]); d[k] = 0; }); delete r.lvRec; }
    if (r.ab.learn) { KY.relearn(r.ab); }
  }
  // 夫婦（あなたと結婚相手）の休みが続いているか
  function famOn(C, N) {
    const L = C.love; if (!L || !L.fam || !L.wed) return false;
    if (C.preg && !C.preg.div) return true;
    const ids = [0]; if (L.wed.id != null) ids.push(L.wed.id);
    return ids.some(id => { const r = C.racers[id]; return r && r.lvs && r.lvs.from >= L.fam.from - 1 && N <= r.lvs.to; });
  }
  const spId = L => L && L.wed ? (L.wed.np ? -2 : L.wed.id) : null;

  // ---- 子供を作る（誕生・養子縁組・連れ子）----
  function kidMake(C, o) {
    const L = C.love, np = !!L.wed.np;
    const sex = o.sex || (rnd() < 0.5 ? 'm' : 'f'), dy = (o.b ?? C.year) + 20;
    const A = o.step ? kidAbNp(C, dy, STEP_K) : np ? kidAbNp(C, C.year + 20) : kidAb(C, [0, L.wed.id]), ftac = ['nige', 'sashi', 'makuri'][Math.floor(rnd() * 3)];
    const ab = A.ab; ab.style = Math.round(rnd() * 100); ab.ftac = ftac; ab.fav = KY.zoneOfTac(ftac);
    C.kid = { name: o.name || kidAutoName(C, sex), sex, b: o.b ?? C.year, bm: o.bm ?? C.month, adopt: !!o.adopt, step: !!o.step, ab, avg: A.avg, lim: A.lim, cut: A.f < 1,
      tt: ftac, pt: ptOf(ab), gt: GT3[Math.floor(rnd() * 3)], dy, named: !!o.step, np };
    if (!o.step) { L.ev.push({ y: C.year, m: C.month, k: 'kid' }); if (!L.q.some(x => x.k === 'kid')) L.q.push({ k: 'kid', y: C.year, m: C.month }); }
    return C.kid;
  }
  // 月末（kidMonth から）：妊娠の判定・同性なら養子縁組
  function pregMonth(C, force) {
    const L = C.love; if (!L || !L.wed || C.kid || C.preg || C.phase === 'end' || L.wed.rem) return null;
    const now = nowN(C), n = now - ymN(L.wed.y, L.wed.m); if (!force && (n < KID_WAIT || rnd() >= KID_P)) return null;
    const me = C.racers[0], pt = L.wed.np ? null : C.racers[L.wed.id];
    if (pt && me.sex && pt.sex && me.sex === pt.sex) {   // 同性：養子縁組。翌月から6か月後以降の期末まで2人とも育休
      kidMake(C, { adopt: true }); const to = termEnd(now + 1 + LV_ADO);
      lvSet(C, me, now + 1, to, 'ado'); lvSet(C, pt, now + 1, to, 'ado');
      L.fam = { from: now + 1, miss: 0, missP: 0, jl: null };
      return C.kid;
    }
    C.preg = { c: now, disc: now + PREG_DISC, birth: now + PREG_BIRTH };
    return C.preg;
  }
  // 月の初め（startMonth の最初）：発覚・誕生・復帰・ライバルの妊娠
  function famStart(C) {
    const now = nowN(C), L = C.love, me = C.racers[0];
    // 休みの終わり → 復帰（B2・休みの長さに応じて最大90%）／復帰の段階（先月走っていれば1段戻る）
    const rested = new Set(C.restIds || []);
    for (const r of C.racers) {
      if (!r || r.isSub) continue;
      if (r.lvs && now > r.lvs.to) { lvBack(C, r); if (r.id === 0) C.lvBackN = now; continue; }
      if (r.lvRec && r.lvRec.n < now && !rested.has(r.id)) lvStep(C, r);
    }
    // あなたの家の妊娠
    const P = C.preg;
    if (P && L) {
      if (now === P.disc && !P.dd) {
        P.dd = 1; const wd = L.wed, mom = me.sex === 'f' ? me : (wd && wd.id != null ? C.racers[wd.id] : null);
        if (mom && mom.sex === 'f') lvSet(C, mom, now, termEnd(now + LV_MAT), 'mat');
        P.mom = me.sex === 'f' ? 0 : wd && wd.np ? -2 : wd ? wd.id : null;
        if (wd) L.fam = { from: now, miss: 0, missP: 0, jl: null };
        L.ev.push({ y: C.year, m: C.month, k: 'preg' });
        L.q.push({ k: 'preg', y: C.year, m: C.month, mom: P.mom, birth: P.birth, lv: me.lvs && me.lvs.k === 'mat' ? { from: me.lvs.from, to: me.lvs.to } : null });
      }
      if (now >= P.birth) {
        C.preg = null;
        if (P.div) famExKid(C, P.div, { b: C.year, bm: C.month });
        else if (L.wed) {
          kidMake(C, {});
          const dad = me.sex === 'm' ? me : (L.wed.id != null ? C.racers[L.wed.id] : null);
          if (dad && dad.sex === 'm') lvSet(C, dad, now, termEnd(now + LV_PAT), 'pat');
        }
      }
    }
    // ライバル（今・元）の家の妊娠（選手以外と結婚）
    for (const r of C.racers) {
      const R = r && r.rpreg; if (!R) continue;
      if (now === R.disc && r.sex === 'f') lvSet(C, r, now, termEnd(now + LV_MAT), 'mat');
      if (now >= R.birth) { delete r.rpreg; rvKidBorn(C, r); if (r.sex === 'm') lvSet(C, r, now, termEnd(now + LV_PAT), 'pat'); }
    }
    if (L && L.fam && !famOn(C, now)) L.fam = null;
  }
  // ライバルの子（二世）の誕生
  function rvKidBorn(C, r) {
    const L = C.love, sex = rnd() < 0.5 ? 'm' : 'f', used = new Set(C.racers.map(x => x && x.name)), sur = surOf(r.name);
    let nm = ''; for (let i = 0; i < 50; i++) { nm = (sur ? sur + ' ' : '') + npName(rnd, sex); if (!used.has(nm)) break; }
    r.rkid = { name: nm, sex, b: C.year, bm: C.month, dy: C.year + 20 };
    if (r.isRival && L) { L.ev.push({ y: C.year, m: C.month, k: 'rkid', id: r.id, kid: nm });
      const T = RV_FAM[famKey(r)]; L.q.push({ k: 'rkid', id: r.id, kid: nm, y: C.year, m: C.month, text: T ? loveTxt(C, r.id, famFill(T.rkid, { kid: meiOf(nm) })) : '' }); }
  }
  // あなたの今月（産休・育休）：斡旋も訓練もなし
  function leaveMonth(C) {
    if (C.phase !== 'rest' || C.restNote !== 'leave') return;
    C.trainLeft = 0;
    C.hist.push({ year: C.year, month: C.month, grade: '—', name: lvName(C.racers[0]), res: { code: 'R', text: lvName(C.racers[0]) }, rides: [], lv: true });
    endMonth(C, true);
  }

  // ---- 毎月のひとこと：結婚相手の報告と機嫌 ----
  const FAM_T = {
    gou: { pS: ['{n}か月目に入ったぜ。腹の中でもう全速で暴れてやがる！', '検診行ってきた。順調だってよ。{mei}、オレたちの子だぞ！'],
      pP: ['{mei}、体調どうだ？ 重いもんはオレが全部持つ！ 無理すんなよ！', '{n}か月か。{mei}、腹の子に毎晩エンジン音聞かせてるからな！'],
      bb: ['{kid}の夜泣きが全速だぜ……。けど寝顔見たら疲れも吹っ飛ぶ！', '{kid}のオムツ替え、もうピット離れより速くなったぜ！', '{kid}が笑った！ {mei}、見たか今の！'],
      m: ['……なあ{mei}、最近ちょっと冷たくねえか？', 'おい{mei}、オレのことちゃんと見てるか？ 正直さみしいぜ。', '{mei}、いいかげんにしろよ。家のこと、オレ一人でやってんだぞ。', '……もう限界だ、{mei}。このままなら、こっちにも考えがある。'],
      jl: '{who}にはイイね！して、オレにはなしかよ。……別にいいけどよ。', div: '……もういい、{mei}。オレたち、ここまでだ。子供はオレが育てる。',
      lv: ['育休中だ。ヘルメットの代わりに抱っこ紐だぜ！', '休みの間も体は鍛えてる。戻ったら全速だ！'] },
    toru: { pS: ['妊娠{n}か月。経過は予定どおりだ。……データでは説明できない幸福感がある。', '検診の結果は良好。{mei}、心配はいらない。'],
      pP: ['{mei}、体調の記録をつけている。無理だけはしないでくれ。', '{n}か月か。栄養の計算は僕に任せてくれ。'],
      bb: ['{kid}の睡眠時間を記録している。……僕のほうが寝不足だ。', '{kid}が僕の指を握った。握力は想定以上だ。', '{kid}の成長曲線は順調だ。君にも見せたい。'],
      m: ['{mei}、最近、連絡が少ない。何か問題があるのか？', '{mei}、正直に言う。君の関心がこちらに向いていない気がする。', '{mei}、家庭のことを僕一人で回すのは、計算上も無理がある。', '{mei}、これが最後の確認だ。このままなら、結論を出さざるを得ない。'],
      jl: '{who}にはイイね！か。……なるほど、優先順位はよくわかった。', div: '{mei}、結論が出た。離婚しよう。子供は僕が引き取る。',
      lv: ['休み中だ。育児もデータを取りながら進めている。', '復帰の計画は立ててある。焦りはない。'] },
    akane: { pS: ['{n}か月よ。お腹、少し目立ってきたかも。……触ってもいいわよ。', '検診、順調だって。……べ、別にあなたに報告したかったわけじゃないけど。'],
      pP: ['{mei}、ちゃんと食べてる？ ……心配なんかしてないけど、無理したら怒るわよ。', '{n}か月ね。……体、冷やさないでよ。'],
      bb: ['{kid}ったら、夜泣きがすごいの。……でも、寝顔はかわいいわね。', '{kid}が私の顔見て笑ったの。……あなたにも見せたかった。', 'お風呂に入れたら、{kid}ったら気持ちよさそうに寝ちゃったの。'],
      m: ['……{mei}、最近ちょっとそっけなくない？', 'ねえ{mei}、私のこと、ちゃんと見てる？ ……さみしいんだけど。', '{mei}、いいかげんにして。一人で全部やってるのよ、私。', '……もう無理かも。{mei}、このままなら、本気で考えるから。'],
      jl: '{who}にはイイね！なのね。……ふーん。別にいいけど。', div: 'さよなら、{mei}。……この子は、私が一人で育てるから。',
      lv: ['休み中よ。……戻ったら、すぐ取り返すんだから。', '子供が寝たらスタートのイメトレしてるの。'] },
    shizuku: { pS: ['{n}か月だよ〜。お腹の子、ぽこぽこ動くんだ〜。', '検診いってきたよ〜。順調だって〜。のんびり育ってね〜。'],
      pP: ['{mei}〜、体だいじょうぶ〜？ しずく、あったかいスープ作るね〜。', '{n}か月だね〜。{mei}はゆっくり休んでて〜。'],
      bb: ['{kid}がね、ペラのおもちゃ握って離さないの〜。', '{kid}とお昼寝したよ〜。ふにゃふにゃ〜。', '{kid}、今日はいっぱい笑ったよ〜。'],
      m: ['{mei}〜、最近あんまりお話してくれないね〜……。', '{mei}〜、しずく、ちょっとさみしいな〜。', '{mei}……しずく、ひとりでがんばるの、つかれちゃった〜。', '{mei}……しずく、もうどうしたらいいかわかんないよ〜。'],
      jl: '{who}にはイイね！したんだ〜……。しずくには〜？', div: '{mei}……しずく、もう待てないよ〜。この子は、しずくが育てるね。さよなら。',
      lv: ['お休み中だよ〜。のんびり子育てしてる〜。', '戻ったら、またペラ叩くね〜。'] },
    himari: { pS: ['{n}か月目！ お腹の子、元気いっぱいだよ！', '検診いってきた！ 順調だって！ 早く会いたいね！'],
      pP: ['{mei}、体調どう？ つらいときは何でも言ってね！', '{n}か月だね！ 名前、一緒に考えようね！'],
      bb: ['{kid}が初めて寝返りしたよ！ 大事件だよ！', '{kid}、今日もいっぱい泣いていっぱい笑った！', '{kid}の手、ちっちゃくてかわいいの！'],
      m: ['{mei}、最近ちょっと元気ない？ 話してくれたらうれしいな。', '{mei}……最近、私のことあんまり見てくれないね。', '{mei}、ごめん、今は笑えない。ひとりでいっぱいいっぱいなの。', '{mei}……このままだと、私たち、ダメになっちゃうかも。'],
      jl: '{who}にはイイね！したんだね……。私にも、してほしかったな。', div: '{mei}……ごめんね。もう一緒にはいられない。この子は私が守るから。',
      lv: ['お休み中！ 毎日が大冒険だよ！', '戻ったら、また一緒に走ろうね！'] },
    np: { pS: ['{n}か月になったよ。お腹の子、元気に動いてる。', '検診、順調だって。安心してね。'],
      pP: ['体調はどう？ 家のことは任せて、ゆっくりしてね。', '{n}か月だね。無理しないでね。'],
      bb: ['{kid}、今日もよく笑ってたよ。', '{kid}の夜泣き、ちょっと落ち着いてきたかも。', '{kid}がね、あなたの写真を見て手をのばすの。'],
      m: ['最近、あまり話せてないね。', '……ちょっとさみしいな。気にかけてほしい。', '家のこと、ずっとひとりでやってるんだよ。', 'もう限界かも。このままなら、考えさせてね。'],
      jl: '{who}さんにはイイね！なんだね。……そっか。', div: 'ごめんなさい。もう一緒には暮らせない。子供は私が育てます。' },
  };
  const REM_T = ['いつもレースを見ています。{kid}と二人で暮らしています。……私たちと、家族になってくれませんか。', '{kid}があなたのレースが大好きで。……よかったら、三人で暮らしませんか。'];
  const pick = a => a[Math.floor(rnd() * a.length)];
  const famSet = (C, id) => id === -2 ? FAM_T.np : (FAM_T[famKey(C.racers[id])] || FAM_T.np);
  // 機嫌：相手にイイね！しなかった月の数（休みの間の通算）0〜4
  const famLvl = F => Math.min(4, F ? F.miss : 0);
  // ひとことを作る（rvSnap で C.rvCmp を作ったあと）
  function famTalk(C) {
    const cmp = C.rvCmp, L = C.love; if (!cmp || !L) return;
    const now = nowN(C), mei = meiOf(C.racers[0].name);
    // 休み中のライバル（結婚相手以外）は休みのひとことに
    for (const t of cmp.talk) { if (t.ms || t.id < 0) continue; const r = C.racers[t.id]; if (!lvOn(r, now)) continue;
      const T = FAM_T[famKey(r)]; if (T && T.lv) { t.text = pick(T.lv); t.lvT = 1; } }
    if (!L.wed || !L.fam || !famOn(C, now)) return;
    const sp = spId(L), T = famSet(C, sp), F = L.fam, lvl = famLvl(F), P = C.preg && !C.preg.div ? C.preg : null;
    const kid = C.kid && C.kid.named ? meiOf(C.kid.name) : 'この子';
    const rep = P ? famFill(pick(P.mom === 0 ? T.pP : T.pS), { n: now - P.c + 1, mei }) : famFill(pick(T.bb), { kid, mei });
    let text = lvl >= 3 ? T.m[lvl - 1] : rep + (lvl ? '　' + T.m[lvl - 1] : '');
    if (F.jl != null) { const who = F.jl === -2 ? '' : F.jl >= 0 && C.racers[F.jl] ? (sp >= 0 ? callOf(C, famKey(C.racers[sp]), F.jl) : meiOf(C.racers[F.jl].name)) : ''; if (who) text = famFill(T.jl, { who, mei }) + '　' + text; }
    text = famFill(text, { mei });
    if (sp >= 0) { let t = cmp.talk.find(x => x.id === sp && !x.ms);
      if (!t) { t = { id: sp }; cmp.talk.unshift(t); }
      t.text = loveTxt(C, sp, text); delete t.love; t.fam = lvl; t.lv = L.v[sp]; t.lk = loveKind(C, sp); }
    else cmp.talk.unshift({ id: -2, np: true, name: L.wed.pt, text, fam: lvl });
    cmp.fam = { sp, preg: !!P };
  }
  // 前の月のひとことを締める（rvSnap の最初）：相手にイイね！したか。発覚〜誕生の間に5回しなければ離婚
  function famEval(C) {
    const L = C.love, cmp = C.rvCmp; if (!L || !cmp || !cmp.fam || cmp.famDone) return;
    cmp.famDone = 1;
    const F = L.fam; if (!F || !L.wed || spId(L) !== cmp.fam.sp) return;
    const ym = loveYM(cmp), liked = L.like === ym ? L.likeId : null;
    if (liked === cmp.fam.sp) { F.jl = null; F.ok = (F.ok || 0) + 1; return; }
    F.miss++; if (cmp.fam.preg) F.missP++;
    F.jl = liked;
    (F.log = F.log || []).push(ym);
    if (cmp.fam.preg && F.missP >= DIV_MISS) famDivorce(C);
  }
  // 離婚：親権は相手。名字を戻す。相手の好感度は0のまま
  function famDivorce(C) {
    const L = C.love, W = L.wed, me = C.racers[0], now = nowN(C); if (!W) return null;
    const sp = spId(L), T = famSet(C, sp), mei = meiOf(me.name);
    let ptName = W.np ? W.pt : null, sur = null;
    if (W.id != null) { const pt = C.racers[W.id];
      if (pt) { if (W.sur === 'me' && W.n0 && W.n0.pt) { pt.name = W.n0.pt; delete pt.yomi; } ptName = pt.name; sur = surOf(pt.name); }
      (L.zero = L.zero || []).push(W.id); if (!L.ex.includes(W.id)) L.ex.push(W.id); L.v[W.id] = 0; }
    else sur = KY.randomName(rnd, new Set()).split(' ')[0];   // 選手ではない相手：旧姓は新しく決める
    if (W.sur === 'pt' && W.n0 && W.n0.me) me.name = W.n0.me;
    const dv = { id: W.id, np: !!W.np, pt: ptName, sex: W.np ? W.sex : (C.racers[W.id] || {}).sex, sur, ab: { style: me.ab.style, ftac: me.ab.ftac, prop: me.ab.prop, maint: me.ab.maint } };
    L.div = { y: C.year, m: C.month, n: now, ...dv };
    L.wed = null; L.eng = -1; L.date = null; L.noDate = true; L.fam = null;
    L.q = L.q.filter(x => x.k !== 'kid');
    let kidTxt = null;
    if (C.preg) C.preg.div = dv;   // 生まれる子は相手が育てる
    else if (C.kid && C.kid.rid == null) { const K = C.kid; C.kid = null; kidTxt = famExKid(C, dv, { b: K.b, bm: K.bm, sex: K.sex, mei: meiOf(K.name), quiet: true }); }
    // 離婚：男性側の育休はその月で終わり、翌月（期の途中でも）B2で復帰（能力の下げ幅は休んだ月数で）（2026-12-09 指定）。女性側の産休は期末まで
    for (const r of [me, W.id != null ? C.racers[W.id] : null]) if (r && r.sex === 'm' && r.lvs && r.lvs.k === 'pat' && r.lvs.to > now) r.lvs.to = now;
    L.ev.push({ y: C.year, m: C.month, k: 'div', id: W.id, pt: ptName });
    L.q.push({ k: 'div', id: W.id, np: !!W.np, pt: ptName, text: sp >= 0 ? loveTxt(C, sp, famFill(T.div, { mei })) : famFill(T.div, { mei }), kid: kidTxt });
    return L.div;
  }
  // 離婚した相手の子（相手の名字）。相手がライバル（元を含む）なら二世、選手ではない相手なら C.dkid
  function famExKid(C, dv, o) {
    const L = C.love, sex = o.sex || (rnd() < 0.5 ? 'm' : 'f'), used = new Set(C.racers.map(x => x && x.name));
    let nm = ''; for (let i = 0; i < 50; i++) { nm = (dv.sur ? dv.sur + ' ' : '') + (o.mei && i === 0 ? o.mei : npName(rnd, sex)); if (!used.has(nm)) break; }
    const K = { name: nm, sex, b: o.b, bm: o.bm, dy: o.b + 20, div: true };
    const r = dv.id != null ? C.racers[dv.id] : null;
    if (r && r.name === dv.pt && !r.rkid) r.rkid = K;
    else C.dkid = { ...K, par: dv.pt, sur: dv.sur, style: dv.ab.style, ftac: dv.ab.ftac, tt: dv.ab.ftac, pt: ptOf(dv.ab) };
    L.dk = { name: nm, sex, b: o.b, bm: o.bm, par: dv.pt };
    L.ev.push({ y: C.year, m: C.month, k: 'dkid', kid: nm });
    if (!o.quiet) L.q.push({ k: 'dkid', kid: nm, pt: dv.pt, dy: K.dy });
    return nm;
  }
  // 月末（famMonth から）：ライバルの妊娠・再婚の相手
  function famLeaveMonth(C) {
    const L = C.love, now = nowN(C);
    for (const r of C.racers) {   // ライバル（今・元）が選手以外と結婚：翌月の末から毎月1/12で妊娠
      if (!r || !r.rwed || r.rkid || r.rpreg || !(r.isRival || r.oRv)) continue;
      if (now - ymN(r.rwed.y, r.rwed.m) < KID_WAIT || rnd() >= KID_P) continue;
      r.rpreg = { c: now, disc: now + PREG_DISC, birth: now + PREG_BIRTH };
    }
    if (!L || !L.div || L.wed || C.kid || !L.dk || C.ff || C.phase === 'end') return;
    if (now - L.div.n < REM_WAIT || (L.remNo != null && now - L.remNo < REM_RE) || L.q.some(x => x.k === 'rem') || rnd() >= REM_P) return;
    const me = C.racers[0], sex = me.sex === 'f' ? 'm' : 'f', ks = L.dk.sex === 'm' ? 'f' : 'm', kmei = npName(rnd, ks);
    L.q.push({ k: 'rem', pt: npName(rnd, sex), sex, kid: { mei: kmei, sex: ks, b: L.dk.b, bm: L.dk.bm }, text: famFill(pick(REM_T), { kid: kmei }), y: C.year, m: C.month });
  }
  // 再婚の返事
  function loveRem(C, yes) {
    const L = loveInit(C), q = loveNext(C); if (!q || q.k !== 'rem') return null;
    L.q.shift();
    const res = { k: 'rem', yes: !!yes, pt: q.pt, d: {} };
    if (!yes) { L.remNo = nowN(C); L.ev.push({ y: C.year, m: C.month, k: 'remNo', pt: q.pt }); return res; }
    const me = C.racers[0];
    L.wed = { id: null, np: true, rem: true, pt: q.pt, sex: q.sex, y: C.year, m: C.month, ym: C.year * 100 + C.month, sur: 'none', n0: { me: me.name }, n1: { me: me.name } };
    L.eng = -1;
    const sur = surOf(me.name), K = kidMake(C, { step: true, sex: q.kid.sex, b: q.kid.b, bm: q.kid.bm, name: sur ? sur + ' ' + q.kid.mei : q.kid.mei });
    L.ev.push({ y: C.year, m: C.month, k: 'rem', pt: q.pt, kid: K.name });
    Object.assign(res, { kid: K.name, kidSex: K.sex, dy: K.dy, age: C.year - K.b, sum: S5.reduce((t, k) => t + K.ab[k], 0), cut: K.cut });
    if (C.ms) res.ms = msSays(C, msTalkSet(C)[msBandNow(C)].wed);
    return res;
  }
