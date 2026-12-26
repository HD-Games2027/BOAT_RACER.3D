  // ---- 節目のイベント（2026-12-26 決定）：水神祭と優勝インタビュー。走り・成績には触れない ----
  //  水神祭：初1着・初優勝・G1初勝利・SG初優勝。同じ開催に出ているライバルの初1着・初優勝・SG初優勝も祝う
  //  インタビュー：重賞（G3以上）で優勝するたびに。答えは3つ、聞いていたライバルの好感度が1だけ動く（量は仮）
  //  C.fest = { d: 済んだあなたの節目, q: これから見せる場面, log: 水神祭の記録, n: ことばの回し番 }。調べ終わったレースには race.fe
  //  乱数は使わない（使うと、同じ乱数での進み方が前の版と変わる）
  const FE_L = { w1: '初1着', v1: '初優勝', g1w: 'G1初勝利', sgv: 'SG初優勝' };
  const FE_IV_Q = ['優勝おめでとうございます！ いまのお気持ちは？', 'おめでとうございます！ 今節を振り返って、いかがでしたか？', '見事な優勝でした！ この喜びを、どう伝えますか？'];
  const FE_IV_A = {   // go 強気／th 感謝／re 反省
    go: ['獲れると思っていました。次も優勝します！', '自分の走りができれば、負けません！', 'まだ通過点です。もっと上を獲りにいきます！'],
    th: ['応援と、支えてくれた人たちのおかげです。', '一緒に走ったみんなに、感謝しています。', '背中を押してくれた皆さんと、分け合いたいです。'],
    re: ['うれしいですが、直すところも見つかりました。', 'まだ足りない所があります。明日からまた練習です。', '次も同じ走りができるように、見直してきます。'],
  };
  const FE_IV_K = ['go', 'th', 're'], FE_IV_LB = { go: '強気に', th: '感謝を', re: '冷静に' };
  // ライバルのことば：go 投げ込む前・af 投げ込んだあと・tel その場にいないとき・my0 自分が祝われる前・my1 水から上がって・iv 答えへの反応 [好感度の増減, ことば]
  const FE_RV = {
    gou: { go: ['{what}だな、{mei}！ さあ、覚悟はいいか！', '祝いは派手にいくぜ！ {mei}、暴れるなよ！'], af: ['ハハッ、いい水しぶきだ！ {mei}、次はもっとでけえ祝いにしようぜ！', 'これでお前も水神様に顔を覚えられたな、{mei}！'], tel: ['{what}だってな、{mei}！ 投げ込めなかったのが悔しいぜ！'],
      my0: ['おう、来い！ オレは逃げも隠れもしねえぜ！'], my1: ['ぷはっ、最高だ！ {mei}、次はお前の番だぜ！'],
      iv: { go: [1, 'いいこと言うじゃねえか、{mei}！ その勝負、オレが受けて立つ！'], th: [0, '律儀だな、{mei}。ま、そういうのも嫌いじゃねえよ。'], re: [-1, '優勝した日に反省かよ、{mei}。もっと胸を張りやがれ！'] } },
    toru: { go: ['{what}か。水温は確かめてある。{mei}、安心するといい。', '{mei}、あきらめることだ。逃げられる人数ではない。'], af: ['きれいな放物線だった。{mei}、おめでとう。', '{what}は一度きりだ。{mei}、よく覚えておくといい。'], tel: ['{what}の結果を見た。{mei}、おめでとう。記録に残しておく。'],
      my0: ['……逃げても無駄だな。覚悟はできている。やってくれ。'], my1: ['……冷たい。だが、悪くない気分だ。{mei}、礼を言う。'],
      iv: { go: [-1, '強気だな、{mei}。根拠のない自信は、隙になる。'], th: [0, '模範的な答えだ。{mei}らしい。'], re: [1, '勝った日に直す所を探せるのか。……{mei}、手ごわいな。'] } },
    akane: { go: ['{what}なんでしょ。{mei}、おとなしく落ちなさい。', 'ほら{mei}、行くわよ。……遠慮なんかしないから。'], af: ['ふふ、いい顔。{mei}、……おめでとう。', 'ずぶ濡れじゃない。……まあ、今日くらいは似合ってるわ。'], tel: ['{what}、聞いたわよ。{mei}、……おめでとう。直接言えなくて残念だわ。'],
      my0: ['ちょっと、心の準備くらいさせなさいよ！ ……もう、好きにして。'], my1: ['冷たいじゃない、もう！ ……でも、ありがと。{mei}も、よ。'],
      iv: { go: [1, '言ってくれるわね、{mei}。そのくらいじゃないと、倒しがいがないわ。'], th: [-1, '優等生ね、{mei}。……勝った人は、もっと堂々としてなさいよ。'], re: [0, 'まだ直すところがあるの？ ……こっちも休めないじゃない。'] } },
    shizuku: { go: ['{what}だ〜。{mei}、せーのでいくよ〜。', '水、つめたくないよ〜。……たぶん〜。{mei}、いってらっしゃ〜い。'], af: ['わ〜、いい音した〜。{mei}、おめでと〜。', '虹が見えたよ〜。{mei}、いいことあるね〜。'], tel: ['{mei}、{what}おめでと〜。しずくも投げ込みたかったな〜。'],
      my0: ['え〜、しずくの番〜？ やさしくしてね〜。'], my1: ['ぷかぷか〜。気持ちいい〜。{mei}も一緒に入ろ〜。'],
      iv: { go: [0, '{mei}、かっこいい〜。しずくも言ってみたい〜。'], th: [1, 'えへへ、しずくのことかな〜。{mei}、ありがと〜。'], re: [-1, 'え〜、今日くらい喜ぼうよ〜、{mei}〜。'] } },
    himari: { go: ['{mei}、{what}おめでとう！ さあ、みんなでいくよー！', '待ってました！ {mei}、いち、にの、さん、だよ！'], af: ['やったね{mei}！ 私まで濡れちゃった！', '最高の笑顔！ {mei}、またみんなで集まろうね！'], tel: ['{mei}、{what}おめでとう！ 飛んでいきたかったよー！'],
      my0: ['わ、わ、みんな待って！ ……よーし、思いっきりお願い！'], my1: ['気持ちいいー！ {mei}、ありがとう！ 忘れないよ！'],
      iv: { go: [0, 'すごい自信！ {mei}、私も追いつくからね！'], th: [1, '聞いてて泣きそうになっちゃった。{mei}、本当におめでとう！'], re: [-1, '{mei}、まじめだなあ。今日はいっぱい喜んでいいんだよ！'] } },
  };
  const FE_MS = {   // 師匠（MS_LINES と同じ3つの話し方）／par は師匠が親のとき
    hot: ['{what}か、よくやった{mei}！ その冷たさを忘れるな、ここからだぞ！'], mid: ['{what}おめでとう、{mei}。今日の水の冷たさを、よく覚えておきなさい。'], calm: ['{what}、おめでとうございます、{mei}さん。風邪をひかないうちに、着替えてきなさい。'],
  };
  const FE_PAR = {
    hot: ['{what}だ！ よくやった{mei}！ {oya}もそうやって落とされたもんだ！'], mid: ['{what}おめでとう、{mei}。{oya}が落とされた日を、思い出したよ。'], calm: ['{what}おめでとう、{mei}。ほら、早く体を拭いて。風邪をひくよ。'],
  };
  const festOf = C => C.fest || (C.fest = { d: {}, q: [], log: [], n: {} });
  const feVar = (C, L, k) => { const N = festOf(C).n, n = N[k] = (N[k] || 0) + 1; return L[(n - 1) % L.length]; };   // 順に回して、同じことばが続かないようにする
  const feRv = (C, id, k, what) => ({ id, tel: k === 'tel', text: loveTxt(C, id, feVar(C, FE_RV[rvDef(C.racers[id]).key][k], id + k)).split('{what}').join(what) });
  // 同じ開催のライバル。だれもいなければ、好感度がいちばん高い1人（電話）
  function festPeople(C, meet, not) {
    const at = rvIds(C).filter(id => id !== not && meet.ids.includes(id)), N = festOf(C).n, c = id => N['p' + id] || 0;
    const a = at.sort((x, y) => c(x) - c(y) || x - y).slice(0, 2); a.forEach(id => { N['p' + id] = c(id) + 1; });
    if (a.length) return { at: true, ids: a };
    const v = loveInit(C).v, t = rvIds(C).filter(id => id !== not).sort((x, y) => (v[y] || 0) - (v[x] || 0) || x - y)[0];
    return { at: false, ids: t == null ? [] : [t] };
  }
  const feSum = o => Object.values(o || {}).reduce((a, b) => a + b, 0);
  // この1着は、どの節目か。今節より前に済んでいたかは、通算の着度数・優勝の記録・月ごとの記録のどれかで分かる（古いセーブは記録の始まりがそろわないため）
  function festKinds(C, meet, race, id) {
    const lt = C.racers[id].lt || {}, ms = (C.rvMs || {})[id] || {}, fin = rtFin(race), me = id === 0, out = [], h = me ? C.hist || [] : [];
    const won = x => x.res && x.res.code === 'V';
    if (!ms.w1 && (lt.p ? lt.p[0] : 0) <= meetWins(meet, id) && !h.some(x => x.wins > 0 || won(x))) out.push('w1');
    if (me && meet.grade === 'G1' && !h.some(x => x.grade === 'G1' && (x.wins > 0 || won(x)))) out.push('g1w');
    if (fin) {
      const now = race.kind === '優勝戦' ? 1 : 0;   // 通算の優勝は、いまの優勝戦を足したあとの数
      if (!ms.v1 && !((C.rvV || {})[id] > 0) && feSum(lt.v) <= now && !h.some(won)) out.push('v1');
      if (meet.grade === 'SG' && !ms.sgv1 && ((lt.v || {}).SG || 0) <= now && !h.some(x => x.grade === 'SG' && won(x))) out.push('sgv');
    }
    return out;
  }
  // 開催表へ戻るたびに、まだ調べていないレースを見る（3Dで走っても「結果だけ」でも同じ）
  function festScan(C, meet) {
    if (!meet || meet.grad || !meet.ids) return;
    const F = festOf(C), rv = rvIds(C);
    for (const race of meet.races) {
      if (race.fe || !race.res || race.res.skip || !race.lineup) continue;
      race.fe = 1;
      const id = race.res.order[0]; if (id == null || race.res.flags[id] || (id !== 0 && !rv.includes(id))) continue;
      const base = { id, y: C.year, m: C.month, grade: meet.grade, name: race.sect === 'ser' ? meet.serName : meet.name, kind: race.kind };
      if (id === 0 && rtFin(race) && isJusho(meet.grade)) F.q.push({ ...base, k: 'iv', n: (F.n.iv = (F.n.iv || 0) + 1) - 1, p: festPeople(C, meet) });
      const ks = festKinds(C, meet, race, id).filter(k => !F.d[id + k]); if (!ks.length) continue;
      ks.forEach(k => { F.d[id + k] = 1; });
      const lb = ks.includes('sgv') ? ['SG初優勝'] : ks.filter(k => !(k === 'w1' && ks.includes('v1'))).map(k => FE_L[k]), what = lb[0];   // 上の節目に含まれるものは名前を重ねない
      const P = festPeople(C, meet, id), s = { ...base, k: 'sui', lb };
      if (id !== 0) { s.b = [{ id, text: loveTxt(C, id, feVar(C, FE_RV[rvDef(C.racers[id]).key].my0, id + 'my0')) }]; s.a = [{ id, text: loveTxt(C, id, feVar(C, FE_RV[rvDef(C.racers[id]).key].my1, id + 'my1')) }]; }
      else {
        s.b = P.at ? P.ids.map(x => feRv(C, x, 'go', what)) : [];
        s.a = P.ids.slice(0, 1).map(x => feRv(C, x, P.at ? 'af' : 'tel', what));
        const M = msR(C); if (M) s.a.push({ id: M.id, ms: 1, tel: !meet.ids.includes(M.id), text: msText(C, (C.ms.par ? FE_PAR : FE_MS)[msBand(M.ab.style ?? 50)][0]).split('{what}').join(what) });
        F.log.push({ lb, y: C.year, m: C.month, g: meet.grade, name: base.name });
      }
      F.q.push(s);
    }
  }
  const festNext = C => (C.fest && C.fest.q[0]) || null;
  const festDone = C => { if (C.fest) C.fest.q.shift(); };
  const festIv = q => ({ q: FE_IV_Q[q.n % FE_IV_Q.length], a: FE_IV_K.map(k => ({ k, lb: FE_IV_LB[k], text: FE_IV_A[k][q.n % FE_IV_A[k].length] })) });
  // インタビューに答える：聞いていたライバルの反応と好感度
  function festAnswer(C, q, k) {
    const L = q.p.ids.filter(id => C.racers[id] && C.racers[id].isRival).map(id => { const [d, t] = FE_RV[rvDef(C.racers[id]).key].iv[k]; return { id, d, tel: !q.p.at, text: loveTxt(C, id, t) }; });
    const got = loveApply(C, Object.fromEntries(L.filter(x => x.d).map(x => [x.id, x.d])));
    L.forEach(x => { x.d = got[x.id] || 0; });
    return L;
  }
