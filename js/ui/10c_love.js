  // ---- ⑥ 好感度・交際・婚約（2026-12-03）----
  //  好感度はライバル5人それぞれ 0〜100（0から始まる）。上がり方：毎月のひとことに月1人だけ「イイね！」で+1／あなたの1着1回ごとに全員+1・6着で−1
  //   ／優勝で全員 一般+1・G3/G2+2・G1+3・SG（グランプリを含む）+5／卒業記念を優勝すると全員に0〜20（1人ずつ抽選）
  //  30・50・80でひとことが好意的に変わる（ひとことの後ろに1文足す）
  //  50に届いたライバル（交際中の相手を除く）から交際の確認（断った相手は80に届いたときにもう一度）。同時に2人以上なら1人を選ぶ（選ばなかった相手は−10）
  //   交際中に別の相手を選ぶと、それまでの相手とは別れる：元の相手は−50（上限29、以後ずっと29まで）、新しい相手と元の相手以外の全員は−20
  //  交際中の相手が80に届くとプロポーズ。承諾で婚約：ほかのライバルは49まで下げ、以後49が上限（交際の確認は出なくなる）
  //  婚約相手が100に届くと結婚（⑦ 10d_family.js）
  const LOVE_V = 1, LOVE_DATE = 50, LOVE_PROP = 80, LOVE_EX = 29, LOVE_ENG = 49;
  const LOVE_VB = { '一般': 1, G3: 2, G2: 2, G1: 3, SG: 5 };
  const RV_LOVE = {
    gou: { t30: ['{mei}、最近おまえの走り、つい目で追っちまうんだよな。', '{mei}と同じ水面だと、妙に力が入るぜ。悪い意味じゃねえ。'],
      t50: ['……なあ{mei}、レースのあと、メシでも行かねえか？', '{mei}が勝つと、なんでかオレまでうれしいんだよな。'],
      date: ['{mei}、今月もおまえの走り、いちばん近くで見てたぜ！', '次の休みはどこ行く？ {mei}の行きたいとこでいいぜ！'],
      t80: ['{mei}と一緒なら、どこまでも全速で行ける気がするんだ。', 'おまえのいない毎日なんて、もう考えらんねえよ。'],
      eng: ['{mei}、式のこと考えると、レースより緊張するぜ……！', '婚約者が見てると思うと、まくりにも気合いが入るってもんだ！'],
      ex: ['……{mei}か。別に、なんとも思っちゃいねえよ。', 'もう終わったことだ。水面の上じゃ敵同士だぜ。'],
      ask: '{mei}！ ……オレ、まわりくどいのは苦手だ。おまえが好きだ。オレと付き合ってくれ！', yes: 'よっしゃあ！ 大事にする……いや、まずは今日からだな！',
      no: '……そっか。わかった。けど、オレの気持ちは変わんねえからな！', lose: '……そうか、そっちを選んだか。チッ、まくり損ねたぜ。',
      dump: 'なんだよそれ……。わかったよ。もうおまえのことなんか知らねえ！',
      prop: '{mei}、聞いてくれ。オレと結婚してくれ！ 一生、隣で全速で走らせてくれ！', pyes: 'ほ、ほんとか！？ うおおお、今日は最高の日だ！', pno: '……まだ早かったか。いいさ、オレは待つ。何度でもまくりにいくぜ。' },
    toru: { t30: ['{mei}、君のデータを見ている時間が、最近少し長い気がする。', '君と同じ節だと、なぜか集中が乱れる。原因は分析中だ。'],
      t50: ['……{mei}、今度、ペラの話でもしながら食事をどうだろう。', '君の勝利を、僕は自分のことのように喜んでいるらしい。'],
      date: ['{mei}、次の休みに行きたい場所をリストにしておいた。', '君と過ごす時間は、計算では説明できない。'],
      t80: ['{mei}、君のいない未来は、どう計算しても成り立たない。', '僕の人生の最適解は、君なんだと思う。'],
      eng: ['式の段取りは任せてくれ。……緊張で計算が合わないが。', '婚約者として、君に恥じない走りをする。'],
      ex: ['……{mei}か。過去のデータだ。もう分析はしない。', '君とはただの同期だ。それ以上でも以下でもない。'],
      ask: '{mei}。何度も検証したが、結論は変わらなかった。……君が好きだ。僕と付き合ってほしい。', yes: '……ありがとう。この結果は、どんな勝利よりもうれしい。',
      no: '……そうか。想定はしていた。それでも、伝えてよかった。', lose: '……そうか。データ通りの結果だ。……そう思うことにする。',
      dump: '……理解した。感情を数値にするのは、やはり無理だったようだ。',
      prop: '{mei}、僕と結婚してほしい。これは計算じゃない。心からの答えだ。', pyes: '……ありがとう。一生をかけて、君を幸せにすると誓う。', pno: '……そうか。まだ時期尚早だったか。待つのは得意だ。' },
    akane: { t30: ['べ、別に{mei}のレースばかり見てるわけじゃないから。', '{mei}、最近ちょっとはやるじゃない。……少しだけね。'],
      t50: ['……{mei}、今度の休み、空いてる？ べ、別に深い意味はないわ。', '{mei}が勝つと、なんだか私までうれしいの。……変よね。'],
      date: ['{mei}、次のデート、遅れたら許さないから。', '私の隣を走っていいのは、{mei}だけなんだから。'],
      t80: ['……{mei}のいない毎日なんて、もう考えられないの。', 'こんな気持ち、スタートを合わせるより難しいわ。'],
      eng: ['ドレスはもう決めてあるの。……{mei}には当日まで秘密よ。', '婚約者がフライングなんてしたら、許さないんだから。'],
      ex: ['……今さら何？ 私、もう前しか見てないから。', '{mei}のことなんて、とっくに忘れたわ。'],
      ask: '{mei}……一度しか言わないから、よく聞いて。あなたが好き。私と付き合いなさい……ううん、付き合ってください。', yes: '……ほんとに？ ふ、ふん、当然よね。……ありがとう。',
      no: '……そう。べ、別に泣いてなんかないから。', lose: '……そっちを選ぶのね。いいわ。後悔させてあげるんだから。',
      dump: '最低……。もう二度と、あなたの前は走らせない。',
      prop: '{mei}、私と結婚して。……返事は、イエス以外受け付けないから。', pyes: '……ほんとに？ もう、泣かせないでよ……ばか。', pno: '……そう。まだなのね。待ってあげる。でも、そんなに長くは待たないわよ。' },
    shizuku: { t30: ['{mei}といると、なんかほわ〜ってなるんだよね〜。', '{mei}のペラ、今度しずくが叩いてあげよっか〜？'],
      t50: ['{mei}、今度一緒にごはん行こ〜？ しずく、いいお店知ってるよ〜。', '{mei}が勝つと、しずくもうれしくなっちゃう〜。なんでかな〜。'],
      date: ['{mei}〜、次のお休み、どこ行こっか〜。', '{mei}の隣、いちばん落ち着くんだ〜。'],
      t80: ['しずく、{mei}とずっと一緒にいたいな〜。', '{mei}のこと考えてたら、ペラ叩くの忘れちゃった〜。'],
      eng: ['結婚式のケーキ、ペラの形がいいな〜。', '{mei}の婚約者って、なんか照れるね〜。'],
      ex: ['あ、{mei}……。うん、しずくは大丈夫だよ〜。', 'もう昔のことだよ〜。しずく、のんびり前向くね〜。'],
      ask: '{mei}……。しずく、{mei}のことが好きみたい〜。付き合ってくれる〜？', yes: 'えへへ、うれしい〜。これからよろしくね〜。',
      no: 'そっか〜。うん、わかった〜。……ちょっとだけ、さみしいね〜。', lose: 'そっか〜。しずくじゃなかったんだね〜。……うん、おめでと〜。',
      dump: 'え〜……。しずく、なにか悪いことしたかな〜。……さよなら、だね。',
      prop: '{mei}、しずくと結婚してくれる〜？ ずっと一緒にいたいんだ〜。', pyes: 'ほんと〜？ わ〜い、しずく、世界でいちばん幸せかも〜。', pno: 'そっか〜、まだ早かったか〜。しずく、のんびり待ってるね〜。' },
    himari: { t30: ['{mei}のレース、気づいたら応援しちゃってる！', '{mei}と話してると元気出るんだよね！'],
      t50: ['{mei}、今度一緒に出かけない？ 絶対楽しいよ！', '{mei}が勝つと、自分のことみたいにうれしい！'],
      date: ['{mei}、次のお休みどこ行く？ 私、計画立てちゃった！', '{mei}がいるから、毎日がもっと楽しい！'],
      t80: ['{mei}となら、ずっと笑っていられる気がする！', '大好きだよ、{mei}！ ……言っちゃった！'],
      eng: ['結婚式、みんな呼んでにぎやかにしようね！', '婚約者がいるって、こんなに力が出るんだね！'],
      ex: ['……{mei}。うん、私は大丈夫！ 前向いて走るよ。', 'いい同期でいようね。……それだけ！'],
      ask: '{mei}、あのね……。私、{mei}のことが好き！ 付き合ってください！', yes: 'やったー！ ありがとう！ これからもっと楽しくなるね！',
      no: 'そっか……。うん、言えてすっきりした！ これからも同期としてよろしくね！', lose: 'そっか、そっちを選んだんだね。……うん、応援するよ！',
      dump: 'え……。そっか……。ごめん、今は笑えないや。',
      prop: '{mei}、私と結婚してください！ ずっと一緒に笑っていたいの！', pyes: 'ほんと！？ うれしい……！ ずっと大事にするね！', pno: 'そっか、まだだよね！ 待ってる、ずーっと待ってるから！' },
  };
  // 好感度が上がると呼び方がくだける：50からは下の名前（＋ライバルごとの付け方）、交際・婚約したら下の名前だけ
  const loveCall = (C, key, id) => { const L = C.love || {}, mei = meiOf(C.racers[0].name);
    return L.date === id || L.eng === id || (L.wed && L.wed.id === id) ? mei : mei + (RV_SUF[key] || ''); };
  const loveTxt = (C, id, t) => { const P = rvDef(C.racers[id]); return String(t || '').split('{mei}').join(loveCall(C, P.key, id)); };
  function loveInit(C) {
    if (!C.love) C.love = { ver: LOVE_V, v: {}, ex: [], date: null, eng: null, like: null, q: [], ev: [], ask: {} };
    for (const id of rvIds(C)) if (C.love.v[id] == null) C.love.v[id] = 0;
    return C.love;
  }
  function loveCap(C, id) { const L = loveInit(C); let c = 100; if (L.ex.includes(id)) c = LOVE_EX; if ((L.zero || []).includes(id)) return 0;   // ⑦c1：30歳で断った相手は0のまま
    if (L.eng != null && L.eng !== id) c = Math.min(c, LOVE_ENG); return c; }
  const loveSet = (C, id, v) => { const L = loveInit(C); if (L.wed && L.wed.id === id) return (L.v[id] = 100);   // ⑦：結婚した相手は100のまま
    L.v[id] = Math.max(0, Math.min(loveCap(C, id), Math.round(v))); return L.v[id]; };
  const loveKind = (C, id) => { const L = loveInit(C); return L.wed && L.wed.id === id ? 'wed' : L.eng === id ? 'eng' : L.date === id ? 'date' : L.ex.includes(id) ? 'ex' : ''; };
  // 好感度を動かして、50・80をまたいだら確認を積む（d：{id: 増減}）
  function loveApply(C, d) {
    const L = loveInit(C), up50 = [], out = {};
    for (const k in d) { const id = +k, v0 = L.v[id] || 0, v1 = loveSet(C, id, v0 + d[k]); out[id] = v1 - v0;
      if (((v0 < LOVE_DATE && v1 >= LOVE_DATE) || (v0 < LOVE_PROP && v1 >= LOVE_PROP)) && L.eng == null && L.date !== id && !L.ex.includes(id) && !L.noDate && !(C.racers[id] && C.racers[id].rwed)) up50.push(id);   // 断った相手は80に届いたときにもう一度
      if (L.date === id && L.eng == null && v0 < LOVE_PROP && v1 >= LOVE_PROP && !L.q.some(x => x.k === 'prop')) L.q.push({ k: 'prop', id, y: C.year, m: C.month });
      if (L.eng === id && !L.wed && v0 < 100 && v1 >= 100) wedQ(C); }   // ⑦：婚約相手が100で結婚
    if (up50.length) { const pend = L.q.find(x => x.k === 'date'); if (pend) pend.ids = [...new Set([...pend.ids, ...up50])]; else L.q.push({ k: 'date', ids: up50, y: C.year, m: C.month }); }
    return out;
  }
  // 月末：今月のあなたの成績（1着・6着・優勝）を全員に
  function loveMonth(C) {
    const L = loveInit(C), h = C.hist.filter(x => x.year === C.year && x.month === C.month).pop();
    wedQ(C);   // 古いセーブで100に届いていた場合も
    if (!h || !h.rides || !h.rides.length) { L.mon = null; return; }
    const w = h.rides.filter(r => r.p === 1).length, s6 = h.rides.filter(r => r.p === 6).length, vb = h.res && h.res.code === 'V' ? (LOVE_VB[h.grade] || 0) : 0, dd = w - s6 + vb;
    L.mon = { y: C.year, m: C.month, w, s6, vb, g: vb ? h.grade : null, d: {} };
    if (dd) L.mon.d = loveApply(C, Object.fromEntries(rvIds(C).map(id => [id, dd])));
  }
  // 卒業記念を優勝したら、5人それぞれ0〜20
  function loveGrad(C) {
    const L = loveInit(C), G = C.gradRes; if (!G || L.grad) return;
    L.grad = {}; if (G.order[0] !== 0 || G.flags[0]) return;
    const d = Object.fromEntries(rvIds(C).map(id => [id, Math.floor(rnd() * 21)])); L.grad = loveApply(C, d);
  }
  // 月末のひとことに、好感度に応じた1文を足す
  function loveLine(C, id) {
    const L = loveInit(C), T = RV_LOVE[rvDef(C.racers[id]).key], v = L.v[id] || 0, k = loveKind(C, id);
    const key = k === 'wed' ? 'wed' : k === 'eng' ? 'eng' : k === 'ex' ? 'ex' : k === 'date' ? (v >= LOVE_PROP ? 't80' : 'date') : v >= LOVE_DATE ? 't50' : v >= 30 ? 't30' : null;
    if (!key || !T) return null;
    if (key === 'wed') { const kl = kidLine(C, id); if (kl) return kl; }   // ⑦b：ときどき子供の話
    const a = key === 'wed' ? RV_WED[rvDef(C.racers[id]).key].wed : T[key]; if (!a) return null; return loveTxt(C, id, a[Math.floor(rnd() * a.length)]);
  }
  // 「イイね！」：月末のひとこと（C.rvCmp）に、その月1人だけ
  const loveYM = cmp => cmp ? cmp.y * 100 + cmp.m : 0;
  function loveLikeOk(C) { const L = loveInit(C); return !!C.rvCmp && C.rvCmp.talk && L.like !== loveYM(C.rvCmp); }
  function loveLike(C, id) {
    if (!loveLikeOk(C) || !C.rvCmp.talk.some(x => x.id === id && !x.ms)) return false;
    const L = C.love; L.like = loveYM(C.rvCmp); L.likeId = id; if (id >= 0) loveApply(C, { [id]: 1 }); return true;   // ⑦d：選手ではない結婚相手（id −2）は好感度なし
  }
  // 確認の先頭（もう当てはまらないものは捨てる）
  function loveNext(C) {
    const L = loveInit(C);
    while (L.q.length) {
      const q = L.q[0];
      if (q.k === 'date') { q.ids = q.ids.filter(id => (L.v[id] || 0) >= LOVE_DATE && L.eng == null && L.date !== id && !L.ex.includes(id) && !L.noDate && C.racers[id] && C.racers[id].isRival && !C.racers[id].rwed); if (q.ids.length) return q; }
      else if (q.k === 'p30') { if (L.date === q.id && L.eng == null && !L.wed) return q; }   // ⑦c1：30歳で結婚を迫る
      else if (q.k === 'rwed' || q.k === 'rkid' || q.k === 'npwed' || q.k === 'preg' || q.k === 'div' || q.k === 'dkid') return q;   // ⑦c1・⑦d：お知らせ
      else if (q.k === 'rem') { if (L.div && !L.wed && !C.kid) return q; }   // ⑦d：子連れの再婚相手
      else if (q.k === 'prop') { if (L.date === q.id && L.eng == null && (L.v[q.id] || 0) >= LOVE_PROP) return q; }
      else if (q.k === 'wed') { if (L.eng === q.id && !L.wed) return q; }
      else if (q.k === 'kid') { if (C.kid && !C.kid.named) return q; }   // ⑦b：子供の名前
      else if (q.k === 'res') return q;
      else if (q.k === 'kpol') { if (kidPolOk(C, q)) return q; }   // ⑦c2：子供の成長方針
      L.q.shift();
    }
    return null;
  }
  // 交際の返事：pick＝付き合う相手（null＝今はやめておく）。結果（セリフと増減）を返す
  function loveDate(C, pick) {
    const L = loveInit(C), q = loveNext(C); if (!q || q.k !== 'date') return null;
    L.q.shift();
    const res = { k: 'date', pick, ids: q.ids.slice(), lines: [], d: {} };
    const say = (id, key) => { const T = RV_LOVE[rvDef(C.racers[id]).key]; res.lines.push({ id, key, text: loveTxt(C, id, T[key]) }); };
    const add = (id, dv) => { const v0 = L.v[id] || 0, v1 = loveSet(C, id, v0 + dv); res.d[id] = (res.d[id] || 0) + v1 - v0; };
    if (pick == null || !q.ids.includes(pick)) { for (const id of q.ids) say(id, 'no'); L.ev.push({ y: C.year, m: C.month, k: 'no', ids: q.ids }); return res; }
    say(pick, 'yes');
    for (const id of q.ids) if (id !== pick) { say(id, 'lose'); add(id, -10); }   // 同時に50：選ばなかった相手は−10
    const old = L.date;
    if (old != null && old !== pick) {   // 乗り換え：元の相手は−50（上限29・以後29まで）、新しい相手と元の相手以外は−20
      say(old, 'dump'); L.ex.push(old); const v0 = L.v[old] || 0, v1 = loveSet(C, old, Math.min(LOVE_EX, v0 - 50)); res.d[old] = v1 - v0; res.old = old;
      for (const id of rvIds(C)) if (id !== pick && id !== old) add(id, -20);
      L.ev.push({ y: C.year, m: C.month, k: 'break', id: old });
    }
    L.date = pick; L.dateYM = C.year * 100 + C.month; L.ev.push({ y: C.year, m: C.month, k: 'date', id: pick });
    // 交際を始めた時点で80以上なら、そのままプロポーズへ
    if ((L.v[pick] || 0) >= LOVE_PROP && L.eng == null) L.q.unshift({ k: 'prop', id: pick, y: C.year, m: C.month });
    return res;
  }
  // 婚約する。ほかのライバルは49まで
  function engage(C, id, res) {
    const L = C.love; L.eng = id; L.engYM = C.year * 100 + C.month;
    for (const x of rvIds(C)) if (x !== id && (L.v[x] || 0) > LOVE_ENG) { res.d[x] = LOVE_ENG - L.v[x]; L.v[x] = LOVE_ENG; }
  }
  // プロポーズの返事
  function loveProp(C, yes) {
    const L = loveInit(C), q = loveNext(C); if (!q || q.k !== 'prop') return null;
    L.q.shift();
    const id = q.id, T = RV_LOVE[rvDef(C.racers[id]).key], res = { k: 'prop', id, yes: !!yes, lines: [{ id, text: loveTxt(C, id, T[yes ? 'pyes' : 'pno']) }], d: {} };
    if (!yes) { L.ev.push({ y: C.year, m: C.month, k: 'pno', id }); return res; }
    engage(C, id, res);
    L.q = L.q.filter(x => x.k !== 'date');
    L.ev.push({ y: C.year, m: C.month, k: 'eng', id });
    return res;
  }
  const loveAsk = (C, id) => loveTxt(C, id, RV_LOVE[rvDef(C.racers[id]).key].ask);
  const lovePropTxt = (C, id) => loveTxt(C, id, RV_LOVE[rvDef(C.racers[id]).key].prop);
