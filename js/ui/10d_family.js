  // ---- ⑦ 結婚・師匠のひとこと（2026-12-03）----
  //  婚約相手の好感度が100に届くと結婚。結婚後の名字はあなたか相手のどちらかを選ぶ（相手の名前も変わる）
  //  結婚式では、相手の誓いのことばと、ほかのライバル（元恋人も）・師匠（卒業後・引退後も）から祝福のコメント
  //  毎月のひとことに師匠を加える（卒業前・卒業後・引退後も）。あなたの大きな出来事への祝福、師匠自身の近況（成績・年齢・引退後の暮らし）
  const RV_WED = {
    gou: { wed: ['{mei}、今日のメシもうまかったぜ！ 帰ったら一緒に整備の話しようぜ！', '夫婦で同じ水面ってのも悪くねえな。けど、レースじゃ手加減しねえぞ！'],
      vow: '{mei}、今日からオレたちは家族だ！ 一生、全速でおまえを守ってやるからな！',
      cele: '{who}と結婚か！ やるじゃねえか{mei}！ 幸せになれよ。レースじゃ容赦しねえけどな！',
      celeEx: '……結婚か。ま、おめでとさん。{who}を泣かせんじゃねえぞ。' },
    toru: { wed: ['{mei}、今夜の献立は栄養計算済みだ。……君の好物も入れておいた。', '夫婦で同じ斡旋か。データ上、僕たちは最強の組み合わせだ。'],
      vow: '{mei}。今日という日が正しかったことを、僕は一生かけて証明し続ける。よろしく頼む。',
      cele: '{who}と結婚か。……おめでとう、{mei}。君たちの幸福度は、計算するまでもない。',
      celeEx: '……そうか。おめでとう。過去のデータは、ここで閉じておく。' },
    akane: { wed: ['{mei}、帰りが遅いと心配するでしょ。……べ、別に寂しかったわけじゃないわ。', '夫婦だからって、スタートは譲らないわよ。……でも、お弁当は作ってあげる。'],
      vow: '{mei}……今日から私はあなたの家族。泣かせたら承知しないんだから。……ずっと一緒よ。',
      cele: '{who}と結婚？ ……ふん、おめでとう、{mei}。幸せにならなかったら許さないから。',
      celeEx: '……結婚おめでとう。私のことなんて、もう気にしなくていいから。' },
    shizuku: { wed: ['{mei}〜、晩ごはんできてるよ〜。今日はペラの形のハンバーグ〜。', '夫婦でペラ叩くの、楽しいね〜。しずく、毎日しあわせ〜。'],
      vow: '{mei}、しずくの家族になってくれてありがと〜。これからずーっと、のんびり一緒だよ〜。',
      cele: '{mei}、{who}と結婚だ〜。おめでと〜！ お祝いにペラ叩いてあげるね〜。',
      celeEx: 'そっか〜、結婚したんだね〜。……うん、おめでと〜。しずくも前向くね〜。' },
    himari: { wed: ['{mei}、今日のレースもおつかれさま！ 帰ったらいっぱいお話しよ！', '夫婦で走れるなんて最高！ 家でも水面でも、ずっと一緒だね！'],
      vow: '{mei}、私と家族になってくれてありがとう！ 毎日笑顔にしてみせるからね！',
      cele: '{mei}、{who}と結婚おめでとう！ 二人とも大好きだから、すっごくうれしい！',
      celeEx: '結婚おめでとう、{mei}。……うん、ちゃんと笑ってお祝いするよ！' },
  };
  // 師匠の毎月のひとこと（性格ごと）。{mei} あなた／{what} 出来事／{age} 年齢／{left} 定年までの年数
  const MS_TALK = {
    hot: { pw: ['{what}か！ よくやった{mei}！ だが浮かれるなよ、次も獲れ！', '見てたぞ{mei}、{what}だ！ 俺の目に狂いはなかった！'],
      pgood: ['今月の{mei}は悪くない。その調子で攻め続けろ！', '握れてたな、{mei}。迷いのない走りだった！'],
      pbad: ['なんだ今月の走りは！ {mei}、ビビって握れてないぞ！', '負けた日こそ水面に出ろ。来月は取り返せ、{mei}！'],
      win: ['俺もまだまだ現役だ、{what}よ！ {mei}、師匠の背中を見とけ！', '{what}だ！ 弟子に負けてられんからな！'],
      yu: ['優勝戦まで行ったが届かなかった。くそっ、次は獲る！', '優出止まりだ。まくり切れなかった自分に腹が立つ！'],
      good: ['今月は俺も調子がいい。まだまだ若いのには負けん！', 'エンジンも体も絶好調だ。来月も攻めるぞ！'],
      bad: ['俺としたことが、今月はさっぱりだ。……お前は真似するなよ！', '今月は散々だった。だが、ここから巻き返すのが俺の流儀だ！'],
      rest: ['今月は乗れなかった。体がなまる、早く走りたいぜ！'],
      old: ['{age}歳にもなると、体が言うことを聞かん日もある。だが気持ちはまだ全速だ！', '定年まであと{left}年か。最後まで攻めて終わるぞ！'],
      ret: ['引退しても、朝は水面を見に行っちまう。{mei}のレースは全部見てるぞ！', '今は若いのにまくりを教えてる。お前の走りが一番の教材だ！', '釣りを始めたが、どうにも性に合わん。やっぱり水面は走るもんだな！', '解説の仕事が来た。弟子のレースだけは、つい声が大きくなっちまう！', 'ジムには今でも通ってる。体だけは現役のつもりだ！'],
      wedM: ['所帯を持ったなら、なおさら負けられんぞ！ ……幸せにな、{mei}！'],
      wed: '{mei}、結婚おめでとう！ 守るものができた選手は強いぞ。これからが本当の勝負だ！' },
    mid: { pw: ['{what}、おめでとう、{mei}。積み上げてきたものが形になったね。', '{mei}の{what}、見ていたよ。師匠として誇らしい。'],
      pgood: ['今月はいい流れだった。この感覚を忘れないように。', '{mei}、落ち着いて走れていたね。それでいい。'],
      pbad: ['今月は噛み合わなかったね。原因を一つずつ潰していこう。', '負けた月こそ学びが多い。焦らずいこう、{mei}。'],
      win: ['私も{what}を取れたよ。まだまだ弟子には負けられないね。', '{what}だ。この歳でも、積み上げればちゃんと結果は出る。'],
      yu: ['優勝戦まで行けたが、あと一歩だった。まだ伸びしろがあるということだ。'],
      good: ['今月は私も調子がよかった。体の手入れのおかげかな。', 'いいエンジンに当たってね。今月は気持ちよく走れたよ。'],
      bad: ['今月の私は反省ばかりだ。君も、こういう月の過ごし方を覚えておきなさい。', '思うようにいかない月だった。まあ、こういう時もある。'],
      rest: ['今月は走れなかった。休むのも仕事のうちだ。'],
      old: ['{age}歳になって、回復に時間がかかるようになった。君は若いうちに体を作っておきなさい。', '定年まであと{left}年。一走一走を大事にしたいね。'],
      ret: ['引退してから、君のレースを観るのが一番の楽しみだ。', '今は養成所で少し教えている。君の話をすると、みんな目を輝かせるよ。', '水面から離れて、ようやく家族とゆっくり過ごせている。君も体を大事にね。', '先日、昔の仲間と集まってね。みんな君の走りを話題にしていたよ。', '最近は朝の散歩が日課だ。水面の色で、その日の風が分かるのは変わらないね。'],
      wedM: ['家族ができると、走りに深みが出る。二人で支え合いなさい、{mei}。'],
      wed: '{mei}、結婚おめでとう。家族ができると、走りにも深みが出る。二人で支え合いなさい。' },
    calm: { pw: ['{what}、おめでとうございます、{mei}。地道に積み上げてきた成果ですね。', '{mei}の{what}、ちゃんと見ていましたよ。よく頑張りました。'],
      pgood: ['今月は無理のない、いいレースでした。この調子で。', '{mei}、事故なく着をまとめられましたね。立派です。'],
      pbad: ['今月は苦しかったですね。でも、事故がなかったのが何よりです。', '結果が出ない月もあります。基本に戻りましょう、{mei}。'],
      win: ['私も{what}を取れました。確実に走れば、ちゃんと結果はついてきます。', '{what}です。弟子に負けないよう、私も地道に。'],
      yu: ['優勝戦まで進めました。結果は届きませんでしたが、内容には満足しています。'],
      good: ['今月は安定して走れました。整備がうまくいったようです。', '大きな事故もなく、いい月でした。'],
      bad: ['今月はなかなか着が取れませんでした。焦らず立て直します。', '少し無理をしてしまいました。君は真似しないように。'],
      rest: ['今月は走れませんでした。体を休める、いい機会にします。'],
      old: ['{age}歳になると、無理はききません。だからこそ、確実に。', '定年まであと{left}年です。最後まで事故なく走り切りたいですね。'],
      ret: ['引退してからは、毎日のんびり過ごしています。{mei}のレース、欠かさず観ていますよ。', '今は地元の子ども教室で、水面の安全を教えています。', '庭いじりを始めました。ペラと同じで、手をかけた分だけ応えてくれます。', '昔のレースの記録を整理しています。{mei}の分は、別のノートにまとめていますよ。', '体の調子はいいですよ。現役のころより、よく眠れるようになりました。'],
      wedM: ['帰りを待つ人がいる。それだけで、無事故の理由になりますね。おめでとう、{mei}。'],
      wed: '{mei}、ご結婚おめでとうございます。帰りを待つ人がいる。それだけで、無事故の理由になりますね。' },
  };
  const surOf = nm => { const p = String(nm || '').trim().split(/[\s　]+/); return p.length > 1 ? p[0] : ''; };
  const famFill = (t, v) => { for (const k in v) t = String(t).split('{' + k + '}').join(v[k]); return t; };
  // 結婚の確認を積む（婚約相手が100）
  function wedQ(C) {
    const L = C.love; if (!L || L.eng == null || L.wed || (L.v[L.eng] || 0) < 100 || L.q.some(x => x.k === 'wed')) return;
    L.q.push({ k: 'wed', id: L.eng, y: C.year, m: C.month });
  }
  const msBandNow = C => { const M = msR(C); return M ? msBand(M.ab.style ?? 50) : (C.ms && C.ms.band) || 'mid'; };
  const msWho = C => !C.ms ? '' : C.ms.par ? (C.ms.ret ? '親・師匠（引退）' : C.ms.grad ? '親・元師匠' : '親・師匠') : C.ms.ret ? '元師匠（引退）' : C.ms.grad ? '元師匠' : '師匠';
  // 結婚：sur＝'me'（あなたの名字）／'pt'（相手の名字）。結果（誓い・祝福・名前の変化）を返す
  function loveWed(C, sur) {
    const L = loveInit(C), q = loveNext(C); if (!q || q.k !== 'wed') return null;
    L.q.shift();
    const id = q.id, me = C.racers[0], pt = C.racers[id], P = rvDef(pt), n0 = { me: me.name, pt: pt.name };
    if (sur === 'pt' && surOf(pt.name)) me.name = surOf(pt.name) + ' ' + meiOf(me.name);
    else if (surOf(me.name)) { sur = 'me'; pt.name = surOf(me.name) + ' ' + meiOf(pt.name); pt.yomi = String(P.yomi || '').split(/\s+/).pop(); }
    else sur = 'none';
    L.wed = { id, y: C.year, m: C.month, ym: C.year * 100 + C.month, sur, n0, n1: { me: me.name, pt: pt.name } };
    L.ev.push({ y: C.year, m: C.month, k: 'wed', id });
    const res = { k: 'wed', id, sur, n0, n1: L.wed.n1, lines: [{ id, text: loveTxt(C, id, RV_WED[P.key].vow) }], ms: null, d: {} };
    for (const x of rvIds(C)) if (x !== id) { const K = rvDef(C.racers[x]).key, T = RV_WED[K];
      res.lines.push({ id: x, text: loveTxt(C, x, famFill(L.ex.includes(x) ? T.celeEx : T.cele, { who: callOf(C, K, id) })) }); }
    if (C.ms) res.ms = msSays(C, msTalkSet(C)[msBandNow(C)].wed);
    return res;
  }
  // 師匠のひとこと（結婚・誕生などの画面に出す形）
  const msSays = (C, t) => { const M = msR(C); return { name: C.ms.name, who: msWho(C), cls: M ? M.cls : null, text: msText(C, t) }; };
  // 毎月のひとことの師匠の分（rvSnap から）。rows[0]＝あなた
  function msTalk(C, rows) {
    if (!C.ms || C.phase === 'grad') return null;
    const T = msTalkSet(C)[msBandNow(C)], M = msR(C), me = rows.find(x => x.id === 0), mei = meiOf(C.racers[0].name), L = C.love;
    const say = (k, v = {}) => { const a = T[k]; return msText(C, famFill(a[Math.floor(rnd() * a.length)], { mei, ...v })); };
    const out = t => ({ id: C.ms.id, ms: true, who: msWho(C), name: C.ms.name, cls: M ? M.cls : null, text: t });
    if (L && L.wed && !L.wed.msT) { L.wed.msT = 1; return out(say('wedM')); }   // 結婚のあと最初のひとことは祝福
    const e = me && me.ev && me.ev[0];
    if (e && ((e.kind === 'win') || (e.kind === 'first' && e.sc >= 42) || (e.kind === 'yu' && e.sc >= 40))) return out(say('pw', { what: e.what }));
    if (!M) return out(me && me.res.code !== 'R' && rnd() < 0.4 ? say(me.res.code === 'V' || me.res.code === 'Y' || me.res.code === 'S' || (me.mw || 0) >= 2 ? 'pgood' : 'pbad') : say('ret'));   // 引退後：近況、ときどき弟子の今月の走り
    const mm = C.monthMeets.find(x => x.ids.includes(M.id)), x = mm && mm.rv && mm.rv[M.id];
    if (x && x.code === 'V') return out(say('win', { what: mm.grade === '一般' ? '優勝' : mm.grade + '優勝' }));
    const pGood = me && (me.res.code === 'V' || me.res.code === 'Y' || me.res.code === 'S' || (me.mw || 0) >= 2);
    if (msOn(C) && me && me.res.code !== 'R' && rnd() < 0.6) return out(say(pGood ? 'pgood' : 'pbad'));   // 卒業前は弟子の走りを見ることが多い
    const age = ageOf(C, M); if (age >= 50 && rnd() < 0.35) return out(say('old', { age, left: Math.max(0, 55 - age) }));
    if (!x) return out(say('rest'));
    if (x.code === 'Y') return out(say('yu'));
    return out(say(x.code === 'S' || (x.w || 0) >= 1 ? 'good' : 'bad'));
  }

  // ---- ⑦b 子供（2026-12-03）----
  //  結婚から12か月たった月の末から、毎月 1/12 の確率で誕生（1人だけ）。同性の夫婦は0歳の子と養子縁組
  //  能力＝そのときの2人の能力の平均（項目ごと）。合計がその年の新人の初期能力（rkBase）を超えたら、同じ割合で減らす
  //  性別・性格・得意戦法・成長タイプはランダム。名前は入力か自動（名字はあなたの今の名字）
  const KID_P = 1 / 12, KID_WAIT = 1;   // ⑦d（2026-12-09）：結婚の翌月の末から判定（妊娠・養子縁組は 10g_leave.js）
  const RV_KID = {
    gou: { born: '{mei}！ 生まれたぞ、オレたちの子だ！ ……やべえ、泣けてきた。全速で育てるからな！', adopt: '{mei}、今日からこいつもオレたちの家族だ！ 血なんか関係ねえ、全速で守ってやる！',
      kid: ['{kid}がオレのヘルメットかぶって遊んでたぞ。こりゃ将来有望だな！', '{kid}が水面を指さして笑うんだ。{mei}、こいつは乗るぞ、絶対に！'] },
    toru: { born: '{mei}、無事に生まれた。……計算では説明できない感情だ。ありがとう。', adopt: '{mei}、手続きはすべて済ませた。{kid}は僕たちの子だ。最適な環境を約束しよう。',
      kid: ['{kid}の成長曲線を記録している。……順調だ。君に似て、よく笑う。', '{kid}が初めて立った。データとしても、父親としても、記念すべき日だ。'] },
    akane: { born: '{mei}……見て、ちっちゃい手。……泣いてないわよ。ちょっと目にゴミが入っただけ。', adopt: '{mei}、今日から{kid}は私たちの子よ。……私、ちゃんとお母さんになれるかな。',
      kid: ['{kid}ったら、夜泣きがひどくて。……でも、寝顔はあなたにそっくりよ。', '{kid}がスタートの真似してたの。……誰に似たのかしらね。'] },
    shizuku: { born: '{mei}〜、生まれたよ〜。ふにゃふにゃで、あったかいね〜。しずく、しあわせ〜。', adopt: '{mei}〜、{kid}が家族になったよ〜。三人でのんびり、なかよく暮らそうね〜。',
      kid: ['{kid}にペラのおもちゃあげたら、ずーっとカンカンしてるの〜。', '{kid}と一緒にお昼寝したよ〜。{mei}も早く帰ってきてね〜。'] },
    himari: { born: '{mei}、生まれたよ！ 私たちの赤ちゃん！ うれしくて、涙が止まらないよ！', adopt: '{mei}、{kid}が今日から家族！ いっぱい笑わせて、いっぱい愛してあげようね！',
      kid: ['{kid}が初めて「パパ」「ママ」って言ったの！ ……どっちが先かは内緒！', '{kid}、今日も元気いっぱい！ 将来は一緒に水面を走れたらいいね！'] },
  };
  const MS_KID = {
    hot: { born: '{mei}、子供が生まれたか！ めでたい！ 親になっても、走りは攻め続けろよ！', adopt: '{mei}、家族が増えたな！ 背中を見せてやれ、それが一番の教育だ！' },
    mid: { born: '{mei}、おめでとう。守るものが増えると、走りはもっと強くなる。', adopt: '{mei}、おめでとう。縁あって家族になった子だ。大切に育てなさい。' },
    calm: { born: '{mei}、おめでとうございます。無事故で帰る理由が、また一つ増えましたね。', adopt: '{mei}、おめでとうございます。新しい家族を、どうか大事に。' },
  };
  const kidAge = C => C.kid ? C.year - C.kid.b : null;
  // 能力の合計を、その年の新人の初期能力までに収める（超えたら同じ割合で減らして整数に）
  function capAb(ab, y) {
    const sum0 = S5.reduce((t, k) => t + ab[k], 0), lim = rkBase(y), f = sum0 > lim ? lim / sum0 : 1, tgt = Math.round(Math.min(sum0, lim));
    const raw = S5.map(k => ab[k] * f), fl = raw.map(v => Math.max(5, Math.floor(v)));
    let rest = tgt - fl.reduce((a, b) => a + b, 0);
    raw.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (rest > 0 && fl[i] < 100) { fl[i]++; rest--; } });
    S5.forEach((k, i) => { ab[k] = Math.min(100, fl[i]); });
    return { ab, avg: Math.round(sum0), lim, f };
  }
  // 子供の能力：2人の平均 → 上限（その年の新人の初期能力）を超える分は同じ割合で減らす
  function kidAb(C, ids) {
    const rs = ids.map(id => C.racers[id]).filter(r => r && r.ab), ab = {};
    S5.forEach(k => { ab[k] = rs.reduce((t, r) => t + (r.ab[k] || 0), 0) / rs.length; });
    return capAb(ab, C.year);
  }
  function kidAutoName(C, sex, rng = rnd) {
    const G = sex === 'f' ? NM_F : NM_M, used = new Set(C.racers.map(r => r && r.name)), sur = surOf(C.racers[0].name);
    for (let i = 0; i < 200; i++) { const mei = G[Math.floor(rng() * G.length)]; if (mei === meiOf(C.racers[0].name)) continue;
      const n = sur ? sur + ' ' + mei : mei; if (!used.has(n) && !KY.ngName(n)) return n; }
    return sur ? sur + ' ' + G[0] : G[0];
  }
  // 月末に1回（endMonth から）。生まれたら確認（k:'kid'）を積む
  function kidMonth(C, force = false) { return pregMonth(C, force); }   // ⑦d：妊娠（発覚2か月後・誕生9か月後）・同性は養子縁組（10g_leave.js）
  // 名前を決める（mei：下の名前。空なら自動の名前のまま）。お祝いのことばを返す
  function kidName(C, mei) {
    const L = loveInit(C), q = loveNext(C); if (!q || q.k !== 'kid' || !C.kid) return null;
    L.q.shift();
    const K = C.kid, sur = surOf(C.racers[0].name); mei = String(mei || '').trim().replace(/[\s　]+/g, '').slice(0, 8);
    if (mei) K.name = sur ? sur + ' ' + mei : mei;
    K.named = true;
    const id = L.wed.id, kn = meiOf(K.name), res = { k: 'kid', id, adopt: K.adopt, name: K.name, lines: [], ms: null, d: {}, np: L.wed.np ? L.wed.pt : null };
    if (L.wed.np) res.npLine = famFill(NP_KID, { mei: meiOf(C.racers[0].name), kid: kn });   // ⑦c1：選手ではない相手
    else { const P = rvDef(C.racers[id]), T = RV_KID[P.key]; if (T) res.lines.push({ id, text: loveTxt(C, id, famFill(K.adopt ? T.adopt : T.born, { kid: kn })) }); }
    if (C.ms) res.ms = msSays(C, famFill(msKidSet(C)[msBandNow(C)][K.adopt ? 'adopt' : 'born'], { mei: meiOf(C.racers[0].name), kid: kn }));
    return res;
  }
  // 夫婦の1文に、ときどき子供の話（kidLine。loveLine から）
  function kidLine(C, id) {
    if (!C.kid || !C.kid.named || !C.love || !C.love.wed || C.love.wed.id == null || C.love.wed.id !== id || rnd() >= 0.5) return null;
    const T = RV_KID[rvDef(C.racers[id]).key]; if (!T) return null;
    return loveTxt(C, id, famFill(T.kid[Math.floor(rnd() * T.kid.length)], { kid: meiOf(C.kid.name) }));
  }
