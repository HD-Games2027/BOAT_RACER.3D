  // ---- ⑦c2 子供の成長方針の口出し・親（師匠）としてのことば（2026-12-03）----
  //  成長方針：子供がデビューしてから切り替えるまで（子供はCPU）、前期（1〜6月）・後期（7〜12月）の初めに、方針を1つ決める
  //   方針＝戦法の方向（逃げ・差し・まくり・万能）と部品の方向（ペラ派・モーター派・万能派）。どちらも「口出ししない」でもよい
  //   聞く度合い a（0〜0.95）：性格で 慎重0.75・ふつう0.55・強気0.35。戦法の方向は、得意戦法と同じなら+0.2、万能なら±0、違えば−0.2。期ごとに±0.1のゆらぎ
  //   その期の伸び（成長曲線の増えた分）を配る比率＝本人の型の比率×(1−a)＋方針の型の比率×a（戦法の3能力と部品の2能力で別々に混ぜる）
  //  親（師匠）としてのことば：代替わりのあと、元のあなたが師匠のときは、親としてのことば（PAR_LINES・PAR_TALK ほか）に置き換える。{oya}＝父さん／母さん
  //  子供の毎月のひとこと：子供がCPUで走っている間、毎月のひとことに子供の1文（成績・方針への反応・あなたの活躍）
  const KP_BASE = { calm: 0.75, mid: 0.55, hot: 0.35 }, KP_FIT = 0.2, KP_NOISE = 0.1, KP_MAX = 0.95;
  const PAR_LINES = {
    hot: {
      intro: '{mei}、今日から{oya}が師匠だ。{tac}一本で食ってきた{oya}のやり方、全部叩き込んでやる。親だからって甘やかさんぞ、ついて来い！',
      head: ['いいか{mei}、', '{mei}、よく聞け。', 'ビビるなよ{mei}。'], tail: ['迷ったら握れ！', '{oya}の子だ、攻めて覚えろ！', '思い切りだけは忘れるな！'],
      day: '体力のあるうちは乗って覚えろ。レースの前だけはしっかり休め。{oya}もそうやってきた。', mon: '家でも水面でも、{oya}は見てるぞ！',
      cele: '予選で{oya}の上を行くとは……やりやがったな、{mei}！ A級に上がって、親を抜いた。こんなにうれしい負けはない！',
      celeA1: 'A1か……やりやがったな、{mei}！ もう{oya}と同じ番組で当たることもそうはない。自慢の子だ！',
      celeA1s: 'A1か……やりやがったな、{mei}！ これで{oya}と同じA1の番組だ。親子でも同じレースじゃ真っ向勝負、手加減はせんぞ。自慢の子だ！',   // 1203-167：親（師匠）もA1のとき
      grad: 'もう{oya}が教えることは何もない。今日で卒業だ。次からは親子でも同じ水面の敵だ、手加減はせんぞ！',
      retG: '{oya}はこの年で引退する。最後に我が子に抜かれて終われるなら本望だ。{mei}、てっぺんを獲れよ！',
      retN: '悪いな{mei}、お前の卒業を見届ける前に{oya}は引退だ。だが{oya}の走りは全部お前の中にある。必ず超えてみせろ！',
      alert: { ahead: '親子対決だな。まだまだ{oya}の方が上だ、胸を貸してやる！', even: '親子だからって道は譲らん。真っ向勝負だ、{mei}！', behind: '今じゃお前の方が格上か。だが{oya}も簡単には負けてやらんぞ！' },
      force: '{mei}、最近は{oya}の言うことを聞いてないな。今月の訓練は全部{oya}が決める。黙ってついて来い！',
    },
    mid: {
      intro: '今日から{oya}が{mei}の師匠だ。{tac}を武器にやってきた{oya}の全部を伝えるよ。親子でも水面では師弟だ。焦らず一つずつ積み上げていこう。',
      head: ['{mei}、', 'いいか{mei}。', ''], tail: ['落ち着いていけ。', '自分のレースをすればいい。', '{oya}は見ているからね。'],
      day: '空いた間は調整に使って、レースの前は体力を戻しておこう。', mon: '一つずつ積み上げていこう。{oya}もそうしてきた。',
      cele: '予選で{oya}を上回ったか……見事だ、{mei}。A級に上がって、親を越えた。こんなにうれしいことはない。',
      celeA1: 'A1昇格、見事だ、{mei}。これからはA1の番組で走る身だ。{oya}が同じレースで教えることも、もうないだろう。本当におめでとう。',
      celeA1s: 'A1昇格、見事だ、{mei}。これからは{oya}と同じA1の番組だ。親子でも、同じレースを争う選手同士だよ。本当におめでとう。',
      grad: 'これで{mei}は卒業だ。もう{oya}が教えることはない。これからは一人の選手として、全力でぶつかってきなさい。',
      retG: 'この年をもって{oya}は引退する。我が子の成長を同じ水面で見届けられて、本当に幸せだった。',
      retN: '{mei}の卒業を見届けられないまま引退するのは心残りだ。だが{mei}ならきっと大丈夫。自分を信じて走りなさい。',
      alert: { ahead: '親子で同じ開催か。まだ道は譲らないよ、胸を貸そう。', even: '同じ開催だね。親子でも遠慮はいらない、正々堂々やろう。', behind: '今では{mei}の方が上だね。だが{oya}もまだ現役だ、簡単にはいかないよ。' },
      force: '{mei}、このところ方針から外れることが多いね。今月の訓練は{oya}の言うとおりにやってもらうよ。',
    },
    calm: {
      intro: '今日から{oya}が{mei}の師匠になるね。{tac}で長く走ってこられたのは、無理をしなかったから。まずは事故なく、確実にいこう。',
      head: ['{mei}、', 'いいかい、', ''], tail: ['無理はしないこと。', '事故だけは避けようね。', '確実に、一つでも上の着を。'],
      day: 'まずは体力。余裕のある間だけ調整しようね。', mon: '地道な積み重ねが一番の近道だよ。',
      cele: '予選で{oya}より上に……よくここまで来たね、{mei}。A級に上がって、親を越えた。おめでとう。',
      celeA1: 'A1昇格、おめでとう、{mei}。これからはA1の番組だから、{oya}と同じレースで走ることも少なくなるね。よくここまで来たよ。',
      celeA1s: 'A1昇格、おめでとう、{mei}。これからは{oya}と同じA1の番組だね。同じレースで走るときは、親子でも一人の選手同士。よくここまで来たよ。',
      grad: '今日で卒業だよ。もう{oya}から教えることはない。これからは同じ水面の選手として、よろしくね。',
      retG: 'この年で{oya}は引退するよ。事故なく走り切れたこと、そして{mei}の卒業を見届けられたことが誇りだよ。',
      retN: '{mei}の卒業を見届ける前に引退することになったよ。焦らず、確実に。{mei}ならきっと{oya}を越えられる。',
      alert: { ahead: 'まだ{oya}の方が上みたいだね。卒業した今こそ、気を抜かずに。', even: '同じ開催だね。お互い事故なく、いいレースをしよう。', behind: '今では{mei}の方が強いね。でも、隙があれば遠慮なく突くよ。' },
      force: '{mei}、最近は方針どおりに過ごせていないね。今月の訓練は{oya}が決めた内容でお願いね。',
    },
  };
  const PAR_TALK = {
    hot: { pw: ['{what}か！ よくやった{mei}！ さすが{oya}の子だ、次も獲れ！', '見てたぞ{mei}、{what}だ！ {oya}は鼻が高いぞ！'],
      pgood: ['今月の{mei}は悪くない。その調子で攻め続けろ！', '握れてたな、{mei}。{oya}の若いころより思い切りがいい！'],
      pbad: ['なんだ今月の走りは！ {mei}、ビビって握れてないぞ！', '負けた日こそ水面に出ろ。{oya}もそうやって這い上がった！'],
      win: ['{oya}もまだまだ現役だ、{what}よ！ {mei}、親の背中を見とけ！', '{what}だ！ 子供に負けてられんからな！'],
      yu: ['優勝戦まで行ったが届かなかった。くそっ、次は獲る！ お前もよく見とけ！'],
      good: ['今月は{oya}も調子がいい。まだまだ若いのには負けん！', 'エンジンも体も絶好調だ。親子で上を目指すぞ！'],
      bad: ['{oya}としたことが、今月はさっぱりだ。……お前は真似するなよ！', '今月は散々だった。だが、ここから巻き返すのが{oya}の流儀だ！'],
      rest: ['今月は乗れなかった。体がなまる、早く走りたいぜ！'],
      old: ['{age}歳にもなると、体が言うことを聞かん日もある。だが{mei}と同じ水面に立てるうちは引かんぞ！', '定年まであと{left}年か。最後まで、お前に背中を見せて走る！'],
      ret: ['引退しても、朝は水面を見に行っちまう。{mei}のレースは全部見てるぞ！', '家でお前のレースを見ると、つい声が出る。近所迷惑だと叱られたわ！', '{oya}の現役のころのビデオを見返してる。……お前の方が思い切りがいいな！', '若いのにまくりを教えてる。お前の走りが一番の教材だ！', 'たまには顔を見せに帰ってこい。メシくらい食わせてやる！'],
      wedM: ['所帯を持ったなら、なおさら負けられんぞ！ ……幸せになれよ、{mei}！'],
      wed: '{mei}、結婚おめでとう！ {oya}もうれしいぞ。守るものができた選手は強い。これからが本当の勝負だ！' },
    mid: { pw: ['{what}、おめでとう、{mei}。親として、こんなにうれしいことはないよ。', '{mei}の{what}、見ていたよ。よくここまで来たね。'],
      pgood: ['今月はいい流れだった。この感覚を忘れないように。', '{mei}、落ち着いて走れていたね。{oya}も安心して見ていられたよ。'],
      pbad: ['今月は噛み合わなかったね。原因を一つずつ潰していこう。', '負けた月こそ学びが多い。焦らずいこう、{mei}。{oya}もそうだった。'],
      win: ['{oya}も{what}を取れたよ。まだまだ子供には負けられないね。', '{what}だ。この歳でも、積み上げればちゃんと結果は出る。{mei}も覚えておきなさい。'],
      yu: ['優勝戦まで行けたが、あと一歩だった。{oya}にもまだ伸びしろがあるらしい。'],
      good: ['今月は{oya}も調子がよかった。親子で上向きだね。', 'いいエンジンに当たってね。今月は気持ちよく走れたよ。'],
      bad: ['今月の{oya}は反省ばかりだ。こういう月の過ごし方も覚えておきなさい。', '思うようにいかない月だった。まあ、こういう時もある。'],
      rest: ['今月は走れなかった。休むのも仕事のうちだ。'],
      old: ['{age}歳になって、回復に時間がかかるようになった。{mei}は若いうちに体を作っておきなさい。', '定年まであと{left}年。{mei}と同じ水面に立てる時間を大事にしたい。'],
      ret: ['引退してから、{mei}のレースを観るのが一番の楽しみだ。', '家で{mei}のレースを観ていると、昔の自分を思い出すよ。', '今は養成所で少し教えている。{mei}の話をすると、みんな目を輝かせるよ。', 'たまには家に帰っておいで。ゆっくり話そう。', '最近は朝の散歩が日課だ。水面の色で、その日の風が分かるのは変わらないね。'],
      wedM: ['家族ができると、走りに深みが出る。二人で支え合いなさい、{mei}。'],
      wed: '{mei}、結婚おめでとう。{oya}もうれしいよ。家族ができると、走りにも深みが出る。二人で支え合いなさい。' },
    calm: { pw: ['{what}、おめでとう、{mei}。地道に積み上げてきたね。{oya}はうれしいよ。', '{mei}の{what}、ちゃんと見ていたよ。よく頑張ったね。'],
      pgood: ['今月は無理のない、いいレースだったね。この調子で。', '{mei}、事故なく着をまとめられたね。それが一番だよ。'],
      pbad: ['今月は苦しかったね。でも、無事に帰ってきてくれたのが何よりだよ。', '結果が出ない月もあるよ。基本に戻ろうね、{mei}。'],
      win: ['{oya}も{what}を取れたよ。確実に走れば、ちゃんと結果はついてくるね。'],
      yu: ['優勝戦まで進めたよ。結果は届かなかったけど、内容には満足してる。'],
      good: ['今月は{oya}も安定して走れたよ。整備がうまくいったみたい。'],
      bad: ['今月はなかなか着が取れなかった。焦らず立て直すよ。'],
      rest: ['今月は走れなかった。体を休める、いい機会にするよ。'],
      old: ['{age}歳になると、無理はきかないね。だからこそ、確実に。', '定年まであと{left}年。最後まで事故なく、{mei}と同じ水面を走りたいな。'],
      ret: ['引退してからは、毎日のんびりしているよ。{mei}のレース、欠かさず観ているからね。', '庭いじりを始めたよ。ペラと同じで、手をかけた分だけ応えてくれる。', '{mei}の記録は、ノートに全部まとめてあるよ。', '体には気をつけてね。けがだけはしないで、元気に帰ってきてね。', '今は地元の子ども教室で、水面の安全を教えているよ。'],
      wedM: ['帰りを待つ人ができたね。それだけで、無事故の理由になるよ。おめでとう、{mei}。'],
      wed: '{mei}、結婚おめでとう。帰りを待つ人がいる。それだけで、無事故の理由になるね。{oya}も本当にうれしいよ。' },
  };
  const PAR_KID = {
    hot: { born: '{mei}、子供が生まれたか！ {oya}にも孫ができたぞ、めでたい！ 親になっても、走りは攻め続けろよ！', adopt: '{mei}、家族が増えたな！ {oya}にとっても大事な孫だ。背中を見せてやれ！' },
    mid: { born: '{mei}、おめでとう。{oya}にも孫ができたんだね。守るものが増えると、走りはもっと強くなる。', adopt: '{mei}、おめでとう。縁あって家族になった子だ。{oya}にとっても大事な孫だよ。' },
    calm: { born: '{mei}、おめでとう。{oya}にも孫ができたんだね。……体を大事に、家族を大事にね。', adopt: '{mei}、おめでとう。新しい家族を、みんなで大切にしようね。' },
  };
  const msTalkSet = C => C.ms && C.ms.par ? PAR_TALK : MS_TALK;
  const msKidSet = C => C.ms && C.ms.par ? PAR_KID : MS_KID;
  // 親（師匠）の呼び名：父さん／母さん（師匠になった元のあなたの性別）
  function oyaOf(C) {
    if (!C.ms || !C.ms.par) return '';
    const r = C.racers[C.ms.id], g = (C.gen || []).find(x => x.n === C.ms.par);
    const sex = r && r.oPl === C.ms.par ? r.sex : g ? g.sex : 'm';
    return sex === 'f' ? '母さん' : '父さん';
  }

  // ---- 子供の成長方針 ----
  const KP_TT = ['nige', 'sashi', 'makuri', 'all'], KP_PT = ['prop', 'motor', 'all'];
  const kpH = C => C.month <= 6 ? 1 : 2;
  // 子供がCPUで走っているか（デビュー後・切り替え前）
  const kidCpu = C => { const k = kidRacer(C); return k && k.id !== 0 ? k : null; };
  // 方針の文（「まくり・モーター派」の方向）。両方なしは null
  function kpTxt(tt, pt) { const a = []; if (tt) a.push(BIO_L.tt[tt]); if (pt) a.push(BIO_L.pt[pt]); return a.length ? `「${a.join('・')}」の方向` : null; }
  // 聞く度合いの目安（ゆらぎの前）
  function kidPolFit(r, tt, pt) {
    const band = msBand(r.ab.style ?? 50), b = KP_BASE[band];
    const aT = tt ? b + (tt === 'all' ? 0 : tt === r.ab.ftac ? KP_FIT : -KP_FIT) : 0, aP = pt ? b : 0;
    const cl = v => Math.max(0, Math.min(KP_MAX, v));
    return { band, aT: cl(aT), aP: cl(aP) };
  }
  const kpLv = a => a >= 0.6 ? 'hi' : a >= 0.35 ? 'mid' : 'lo';
  // 期の初め（startMonth から。1月・7月）：前の期を締めて、今の期の方針を聞く
  function kidPolOpen(C) {
    const L = C.love; if (!L || C.ff || (C.month !== 1 && C.month !== 7)) return null;
    const k = kidCpu(C); if (!k) return null;
    const h = kpH(C), P = C.kidPol;
    if (P && P.y === C.year && P.h === h) return P;
    if (P && !P.done) kidPolClose(C, k);
    const prev = C.kidPol;
    C.kidPol = { y: C.year, h, rid: k.id, set: false, tt: null, pt: null, aT: 0, aP: 0, ab0: Object.fromEntries(S5.map(x => [x, k.ab[x]])), last: prev && prev.tt !== undefined ? { tt: prev.tt, pt: prev.pt } : null };
    L.q = L.q.filter(x => x.k !== 'kpol'); L.q.push({ k: 'kpol', y: C.year, h });
    return C.kidPol;
  }
  // 期を締める：この期の伸びを記録（C.kidPolH、新しい順に12期まで）
  function kidPolClose(C, k) {
    const P = C.kidPol; if (!P || P.done) return null; P.done = true;
    k = k || C.racers[P.rid]; if (!k) return null;
    const d = Object.fromEntries(S5.map(x => [x, (k.ab[x] || 0) - (P.ab0[x] || 0)]));
    const rec = { y: P.y, h: P.h, tt: P.tt, pt: P.pt, aT: P.aT, aP: P.aP, set: P.set, d, tot: S5.reduce((t, x) => t + d[x], 0), sum: abSum(k.ab) };
    (C.kidPolH = C.kidPolH || []).unshift(rec); if (C.kidPolH.length > 12) C.kidPolH.length = 12;
    return rec;
  }
  function kidPolOk(C, q) { const P = C.kidPol; return !!(P && !P.set && !P.done && P.y === q.y && P.h === q.h && kidCpu(C) && kidCpu(C).id === P.rid); }
  // 方針を決める（tt・pt は null で「口出ししない」）。子供の返事と、聞く度合いを返す
  function kidPolSet(C, tt, pt) {
    const L = C.love, q = loveNext(C); if (!q || q.k !== 'kpol') return null;
    L.q.shift();
    const P = C.kidPol, k = C.racers[P.rid];
    tt = KP_TT.includes(tt) ? tt : null; pt = KP_PT.includes(pt) ? pt : null;
    const F = kidPolFit(k, tt, pt), nz = () => (rnd() * 2 - 1) * KP_NOISE, cl = v => Math.max(0, Math.min(KP_MAX, v));
    P.tt = tt; P.pt = pt; P.aT = tt ? cl(F.aT + nz()) : 0; P.aP = pt ? cl(F.aP + nz()) : 0; P.set = true;
    const pol = kpTxt(tt, pt), n = (tt ? 1 : 0) + (pt ? 1 : 0), a = n ? (P.aT + P.aP) / n : 0, lv = pol ? kpLv(a) : 'free';
    const text = kidSay(C, k, KP_RE[F.band][lv], { pol: pol || '' });
    P.lv = lv; P.text = text;
    (L.ev = L.ev || []).push({ y: C.year, m: C.month, k: 'kpol', tt, pt });
    return { k: 'kpol', id: k.id, name: k.name, h: P.h, tt, pt, pol, aT: P.aT, aP: P.aP, lv, text, rep: (C.kidPolH || [])[0] || null };
  }
  // ageMonth から：子供の伸びを配る比率（方針がなければ null）
  function kidPolW(C, r) {
    const P = C.kidPol; if (!P || !P.set || P.done || P.rid !== r.id || !r.isKid || (!P.tt && !P.pt)) return null;
    if (P.y !== C.year || P.h !== kpH(C)) return null;
    const a = TT_W[r.tt] || TT_W.all, b = PT_W[r.pt] || PT_W.all, ta = TT_W[P.tt] || a, tb = PT_W[P.pt] || b;
    const mx = (u, v, f) => u * (1 - f) + v * f;
    const w = { start: mx(a.start, ta.start, P.aT), stam: mx(a.stam, ta.stam, P.aT), turn: mx(a.turn, ta.turn, P.aT), prop: mx(b.prop, tb.prop, P.aP), maint: mx(b.maint, tb.maint, P.aP) };
    const s = S5.reduce((t, k) => t + w[k], 0); S5.forEach(k => { w[k] /= s; }); return w;
  }
  // 画面用：今の方針・選べるもの・聞く度合いの目安
  function kidPolInfo(C) {
    const k = kidCpu(C); if (!k) return null;
    const fit = {}; for (const tt of [...KP_TT, null]) for (const pt of [...KP_PT, null]) { const F = kidPolFit(k, tt, pt); fit[`${tt}|${pt}`] = F; }
    return { id: k.id, name: k.name, tt: k.tt, pt: k.pt, ftac: k.ab.ftac, style: k.ab.style, band: msBand(k.ab.style ?? 50), cur: C.kidPol || null, hist: C.kidPolH || [], fit, base: KP_BASE[msBand(k.ab.style ?? 50)] };
  }
  // 子供のことば：{oya}＝あなたの呼び名（強気・ふつう＝父さん／母さん、慎重＝お父さん／お母さん）
  function kidSay(C, k, arr, v = {}) {
    const me = C.racers[0], band = msBand(k.ab.style ?? 50), f = me.sex === 'f';
    const oya = band === 'calm' ? (f ? 'お母さん' : 'お父さん') : (f ? '母さん' : '父さん');
    const t = Array.isArray(arr) ? arr[Math.floor(rnd() * arr.length)] : arr;
    return famFill(t, { oya, mei: meiOf(me.name), ...v });
  }
  const KP_RE = {
    hot: { hi: '{pol}か。……{oya}が言うなら、やってやるよ。見てろよ！', mid: '{pol}ねえ。半分は聞いとく。残りは自分のやり方でいく。', lo: 'は？ {pol}なんて性に合わねえ。自分の走りは自分で決める！', free: '任せてくれるのか。よっしゃ、好きにやらせてもらうぜ！' },
    mid: { hi: '{pol}だね。わかった、{oya}の言うとおりやってみる。', mid: '{pol}か……。うん、できるところから取り入れてみるよ。', lo: '{pol}って言われても、ピンとこないな。もう少し自分で考えさせて。', free: '自分で考えてやってみるよ。ありがとう、{oya}。' },
    calm: { hi: '{pol}だね。うん、{oya}の言うとおりにしてみる。', mid: '{pol}かあ……。少しずつ、やってみるね。', lo: '{pol}は、ちょっと自信がないな……。今の走りを大事にしたいんだ。', free: '自分で決めていいの？ ……うん、がんばってみる。' },
  };
  // 子供の毎月のひとこと（rvSnap から。CPUで走っている間）
  const KID_TALK = {
    hot: { win: ['{what}！ {oya}、見てたか？ これが実力だ！', '{what}だ！ {oya}にも、すぐ追いついてやる！'], yu: ['優勝戦まで行ったのに……くそっ、次は絶対に獲る！'],
      good: ['今月はいい感じに握れた。{oya}、うかうかしてらんねえぞ！', '今月は勝ち星を拾えた。まだまだこれからだ！'], bad: ['今月は全然ダメだった……。でも、ここで腐るかよ！', '負けが込んだ。悔しいけど、来月は取り返す！'],
      rest: ['今月はF休み……。家で{oya}のレースを見てた。早く走りてえ！'], pw: ['{oya}の{what}、見てたぞ！ ……やっぱすげえな。いつか超えてやる！'],
      polY: ['{pol}、意識して練習してる。言われたからじゃねえ、強くなるためだ！'], polN: ['{pol}って言われたけど、やっぱ自分の型でいく。結果で見せてやるよ！'], free: ['方針は自分で決めてる。{oya}に口出しされなくても、ちゃんと伸びてみせる！'] },
    mid: { win: ['{what}を取れたよ！ {oya}、見ててくれた？', '{what}！ 少しは{oya}に近づけたかな。'], yu: ['優勝戦まで行けたけど、あと一歩だった。次こそ！'],
      good: ['今月はいい流れだったよ。この感覚を大事にしたいな。', '今月はうまく着をまとめられた。少しずつ自信がついてきたよ。'], bad: ['今月はなかなか噛み合わなかった。原因を考えてみるよ。', '負けが続いちゃった。でも、学ぶことは多かったよ。'],
      rest: ['今月はF休み。{oya}のレースを見て勉強してた。'], pw: ['{oya}の{what}、見てたよ！ やっぱりすごいや。'],
      polY: ['{pol}、言われたとおり意識してるよ。少しずつ形になってきた気がする。'], polN: ['{pol}って言われたけど、正直まだしっくりこないんだ。'], free: ['方針は自分で考えてるよ。任せてくれて、ありがとう。'] },
    calm: { win: ['{what}を取れたよ。{oya}、見ててくれたかな。', '{what}……まだ信じられないな。{oya}のおかげだよ。'], yu: ['優勝戦まで進めたよ。届かなかったけど、無事に走り切れた。'],
      good: ['今月は事故なく、いい着が取れたよ。', '今月は落ち着いて走れたよ。少しずつ慣れてきたみたい。'], bad: ['今月は苦しかったな……。でも、けがはしてないから安心してね。', 'なかなか着が取れなかった。基本からやり直してみるね。'],
      rest: ['今月はF休みだったよ。家で{oya}のレースを見てた。'], pw: ['{oya}の{what}、見てたよ。……{oya}みたいになりたいな。'],
      polY: ['{pol}、言われたとおりに練習してるよ。'], polN: ['{pol}って言われたけど、まだ自信がなくて……。もう少し待ってね。'], free: ['自分で考えて練習してるよ。見守っていてね。'] },
  };
  function kidTalk(C, rows) {
    const k = kidCpu(C); if (!k || C.phase === 'grad') return null;
    const T = KID_TALK[msBand(k.ab.style ?? 50)], me = rows.find(x => x.id === 0), P = C.kidPol;
    const out = t => ({ id: k.id, ms: true, kidT: true, who: 'あなたの子供', name: k.name, cls: k.cls, text: t });
    const say = (key, v) => out(kidSay(C, k, T[key], v));
    const mm = C.monthMeets.find(x => x.ids.includes(k.id)), x = mm && mm.rv && mm.rv[k.id];
    if (x && x.code === 'V') return say('win', { what: mm.grade === '一般' ? '優勝' : mm.grade + '優勝' });
    const e = me && me.ev && me.ev[0];
    if (e && ((e.kind === 'win') || (e.kind === 'first' && e.sc >= 42) || (e.kind === 'yu' && e.sc >= 40)) && rnd() < 0.5) return say('pw', { what: e.what });
    if (P && P.set && P.y === C.year && P.h === kpH(C) && rnd() < 0.3) {
      if (!P.tt && !P.pt) return say('free');
      const n = (P.tt ? 1 : 0) + (P.pt ? 1 : 0), a = (P.aT + P.aP) / n;
      return say(rnd() < a ? 'polY' : 'polN', { pol: kpTxt(P.tt, P.pt) });
    }
    if (!x) return say('rest');
    if (x.code === 'Y') return say('yu');
    return say(x.code === 'S' || (x.w || 0) >= 1 ? 'good' : 'bad');
  }
  // ageMonth から：CPUの子供の伸び n（>0）を配る。比率は方針（なければ本人の型）。月に1〜2ずつなので、端数は能力ごとに r.kf に持ち越す（いちばん重い能力にばかり入らないように）
  function kidGrow(C, r, n) {
    const w = kidPolW(C, r) || typeW(r.tt, r.pt), f = r.kf = r.kf || {}, ks = S5.filter(k => r.ab[k] < 100);
    if (!ks.length) return 0;
    const ws = ks.reduce((t, k) => t + w[k], 0), want = {}, g = {};
    for (const k of ks) { want[k] = n * w[k] / ws + (f[k] || 0); g[k] = Math.max(0, Math.floor(want[k])); }
    let s = ks.reduce((t, k) => t + g[k], 0);
    const ord = ks.slice().sort((a, b) => (want[b] - g[b]) - (want[a] - g[a]));
    for (let i = 0; s < n && i < 20; i++) { const k = ord[i % ord.length]; g[k]++; s++; }
    for (let i = 0; s > n && i < 20; i++) { const k = ord[ord.length - 1 - (i % ord.length)]; if (g[k] > 0) { g[k]--; s--; } }
    let got = 0;
    for (const k of ks) { const v0 = r.ab[k]; r.ab[k] = Math.min(100, v0 + g[k]); got += r.ab[k] - v0; f[k] = Math.max(-1, Math.min(1, want[k] - g[k])); }
    for (const k of S5) if (!ks.includes(k)) f[k] = 0;
    KY.relearn(r.ab);
    if (got < n) got += abApply(r, n - got);   // 100で頭打ちの分はふつうに配る
    return got;
  }
