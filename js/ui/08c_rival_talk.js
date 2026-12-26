  // ---- ライバルのひとこと（2026-11-24）：月末（節の出来事）・期末（昇級・降級）----
  //  出来事：初優勝・初優出・重賞（G3以上）初出場・重賞初勝利（重賞で初1着）・重賞初優勝・G1優勝・SG初出場・SG優勝・優出・優勝
  //  各ライバル1人1言：自分に出来事があればそれを、なければ同期（あなた・ほかのライバル）の大きな出来事に反応、なければ自分の節の出来・不出来
  const RV_TALK = {
    gou: { win: ['見たか！ {what}だ！ 全部まくって獲ってやったぜ！', '{what}！ オレの全速まくり、誰も止められねえ！'], first: ['{what}だ！ ここからオレの時代が始まるぜ！', 'やっと{what}か。遅すぎたくらいだ、次はてっぺんだ！'],
      yu: ['{what}……。あと一歩、次はまくり切る！', '優勝戦まで来てこれか。くそっ、次は獲る！'], good: ['今月は悪くねえ。この勢いで上まで行くぜ！', 'エンジンも腕も上向きだ。来月も全開だ！'], bad: ['くそっ、今月はダメだった……。来月まくり返す！', '転んでも起きりゃいい。次はぶっちぎる！'],
      ow: ['{who}が{what}だと？ ……チッ、やるじゃねえか。次はオレの番だ！', '{who}の{what}か。燃えてきたぜ、すぐ追いつく！'], of: ['{who}が{what}か。先越されたのは悔しいが、オレもすぐ行く！', '{what}おめでとさん、{who}。でもな、オレは止まらねえぞ！'],
      owR: ['{who}がまた{what}かよ……。チッ、強えな。次こそオレがまくる！', '{who}の{what}、もう見飽きたぜ。そろそろオレに獲らせろ！'], oyu: ['{who}、また{what}か。いつも乗ってやがるな。オレもそこに並ぶぜ！', '{who}の{what}、さすがだな。次の優勝戦はオレも一緒だ！'], ofH: ['{who}、やっと{what}か！ 待ってたぜ！', '{what}おめでとさん、{who}。こっちはもう通った道だ、早く上まで来い！'],
      up: ['{cls}昇級だ！ まだまだ上がるぜ！', '{cls}に上がったぜ。てっぺんまで一直線だ！'], down: ['{cls}に落ちた……。くそっ、這い上がってやる！', '降級か。笑いたきゃ笑え、すぐ戻る！'], stay: ['{cls}のままか。来期こそ上だ！', '足踏みだな。来期は勝ちまくる！'], stayTop: ['{cls}キープだ！ ここがオレの居場所だぜ！', '{cls}残留、当然だ。次は記念も全部まくって獲る！'],
      fly: ['フライングかよ……。攻めた結果だ、後悔はしてねえ！', 'くそっ、勇み足だ。次はギリギリで決めてやる！'], ofly: ['{who}、フライングかよ！ 攻めすぎだぜ。……まあ、オレも人のこと言えねえけどな！', '{who}のF、見てたぜ。気持ちはわかる。次はきっちり決めろよ！'], frest: ['F休みで乗れねえのがいちばんキツい……。訓練所でスタート叩き込んでくる！', '休みは退屈だぜ。戻ったら全速で行く！'],
      sk: ['『{what}』を覚えたぜ！ これでまた一段速くなった！', '新しい武器だ、『{what}』！ 次のレースで見せてやる！'], osk: ['{who}が『{what}』を覚えた？ ……チッ、オレも負けてらんねえ！', '{who}の『{what}』か。上等だ、まとめてまくってやる！'],
      oup: ['{who}も{cls}か。置いてかれてたまるか！'], oupH: ['{who}、やっと{cls}か。早く上まで来い、待ってるぜ！'], oupB: ['{who}が{cls}か……先に行かれた。すぐ追いつくから待ってろ！'], odownH: ['{who}、{cls}落ちか……。上で待ってるぜ、早く戻ってこい！'], odown: ['{who}、{cls}落ちか……。一緒に這い上がるぞ！'] },
    toru: { win: ['{what}。想定通りの結果だ。', 'データの積み重ねが{what}につながった。それだけのことだ。'], first: ['{what}。統計的には遅いくらいだ。', '{what}か。ようやく数字が追いついてきた。'],
      yu: ['{what}。優勝戦の進入で読みを誤った。修正する。', '{what}止まりか。差し場は見えていたんだが。'], good: ['今月の数字は悪くない。この調子を維持する。', 'ターンの精度が上がっている。計算通りだ。'], bad: ['今月は誤差の範囲……と言いたいが、修正点が多い。', 'スタートの遅れが響いた。データを洗い直す。'],
      ow: ['{who}が{what}か……。認めよう、計算外だった。', '{who}の{what}。分析させてもらう。次は僕が上だ。'], of: ['{who}が{what}。悪くないペースだ。', '{who}の{what}か。僕も遅れを取るつもりはない。'],
      owR: ['{who}がまた{what}。もはや偶然とは言えないな。', '{who}の{what}、これで何度目だ。データを取り直す。'], oyu: ['{who}の{what}。安定感は数字にも出ている。', '{who}がまた{what}か。優出率が高すぎる。'], ofH: ['{who}が{what}。順当な成長曲線だ。', '{who}の{what}か。ようやくだな。'],
      up: ['{cls}昇級。予定通りだ。', '{cls}へ。ここからが本当の勝負だ。'], down: ['{cls}降級……。原因は分かっている。立て直す。', '計算が狂った。{cls}から組み直す。'], stay: ['{cls}残留。次の期で上を取る。', '現状維持か。数字を積み上げるだけだ。'], stayTop: ['{cls}維持。数字は嘘をつかない。', '{cls}残留。次は勝率をもう一段上げる。'],
      fly: ['フライング……。僕としたことが、タイミングの読みを誤った。', 'F。計算が0.01秒狂った。二度と同じミスはしない。'], ofly: ['{who}がフライングか。スタート勘の再計算が必要だな。', '{who}のF……。焦りはデータを狂わせる。落ち着いていこう。'], frest: ['F休み。この時間でスタートのデータを取り直す。', '休みも計画のうちだ。……そう思うことにする。'],
      sk: ['『{what}』を習得。理論はもう頭に入っていた。', '『{what}』。これで戦術の選択肢が一つ増えた。'], osk: ['{who}が『{what}』を……。対策を組み直す必要があるな。', '{who}の『{what}』、データを取らせてもらう。'],
      oup: ['{who}も{cls}か。データ通りだな。'], oupH: ['{who}が{cls}か。上がってくるのは予測していた。'], oupB: ['{who}が{cls}か。先を越されたが、差はすぐ詰める。'], odownH: ['{who}が{cls}に……。君なら戻ってこられるはずだ。'], odown: ['{who}が{cls}に……。立て直しのデータなら、いつでも見せる。'] },
    akane: { win: ['{what}。当然の結果ね。', '見た？ {what}よ。私が主役なの。'], first: ['{what}。ここからが私の本番よ。', 'やっと{what}。ふん、遅いくらいだわ。'],
      yu: ['{what}……。スタートは勝ってたのに、悔しい！', '優勝戦で負けるなんて……次は絶対に逃げ切る。'], good: ['今月はまあまあね。もっと上に行けるわ。', 'スタートが決まってる。調子いいわよ。'], bad: ['……今月のことは聞かないで。', 'こんな成績、私じゃない。来月見てなさい。'],
      ow: ['{who}が{what}？ ……べ、別に悔しくなんかないわ。', '{who}の{what}……。次は私が獲るから。'], of: ['{who}、{what}ね。……まあ、おめでとう。', '{who}に先を越されるなんて。すぐ追い抜くわ。'],
      owR: ['{who}がまた{what}？ ……いい加減、私にも獲らせなさいよ。', '{who}の{what}……。次は私の番だから。'], oyu: ['{who}、また{what}ね。……別に、羨ましくなんかないわ。', '{who}の{what}ね。優勝戦で待ってなさい。'], ofH: ['{who}、やっと{what}？ ……まあ、おめでとう。', '{who}の{what}ね。私はとっくに通った道よ。'],
      up: ['{cls}昇級。私なら当然よ。', '{cls}に上がったわ。次も上を目指すから。'], down: ['{cls}なんて……。すぐに戻ってみせる。', '降級……悔しい。でも、このままじゃ終わらない。'], stay: ['{cls}のまま？ 納得いかないわ。', '残留ね。次の期は絶対に上がる。'], stayTop: ['{cls}キープ。当然よ。', '{cls}残留ね。でも、ここで満足する私じゃないわ。'],
      fly: ['フライング……。スタートは私の武器なのに、こんなの屈辱よ。', '……Fのことは聞かないで。次はぴったり決めるから。'], ofly: ['{who}、フライング？ スタートは度胸だけじゃダメなのよ。', '{who}がFね……。スタートなら私に聞けばよかったのに。'], frest: ['F休みなんて……。スタート練習、誰よりもやってくるわ。', '休んでる間に置いていかれるなんて、絶対イヤ。'],
      sk: ['『{what}』、覚えたわ。私にふさわしい技ね。', '『{what}』をものにしたわ。もう誰にも負けない。'], osk: ['{who}が『{what}』？ ……私だってすぐ覚えるわ。', '{who}の『{what}』ね。ふん、使いこなせるのかしら。'],
      oup: ['{who}も{cls}？ ……負けないから。'], oupH: ['{who}、やっと{cls}？ ……私はもっと上にいるわよ。'], oupB: ['{who}が先に{cls}？ ……すぐ追いつくから、見てなさい。'], odownH: ['{who}、{cls}に落ちたの？ ……早く戻ってきなさいよ。'], odown: ['{who}、{cls}に落ちたの？ ……しっかりしなさいよ。'] },
    shizuku: { win: ['えへへ、{what}しちゃった〜。ペラのおかげかな〜？', '{what}だって〜。しずく、びっくり〜。'], first: ['{what}だ〜。ペラ叩いた甲斐あったな〜。', 'わ〜、{what}〜。なんかうれしいね〜。'],
      yu: ['{what}だった〜。でも楽しかったよ〜。', '優勝戦、あとちょっとだったね〜。ペラもっと叩こ〜。'], good: ['今月はペラがばっちりだった〜。', 'なんか調子いいかも〜。このままのんびりいくね〜。'], bad: ['うーん、今月はペラが合わなかった〜。', 'ちょっと疲れちゃったかも〜。来月がんばる〜。'],
      ow: ['{who}、{what}すご〜い。しずくもがんばろ〜。', '{who}の{what}、見てたよ〜。かっこよかった〜。'], of: ['{who}、{what}おめでと〜。', '{who}が{what}だって〜。しずくも続くね〜。'],
      owR: ['{who}、また{what}〜？ すごすぎ〜。', '{who}の{what}、もう見慣れちゃったかも〜。'], oyu: ['{who}、また{what}だ〜。いつもすごいね〜。', '{who}の{what}、しずくも見習お〜。'], ofH: ['{who}、{what}おめでと〜。待ってたよ〜。', '{who}も{what}だ〜。うれしいね〜。'],
      up: ['{cls}になったよ〜。ペラのおかげだね〜。', 'わ〜い、{cls}昇級〜。'], down: ['{cls}になっちゃった〜。まあ、のんびりいこ〜。', 'あれ〜、降級しちゃった〜。ペラ叩き直すね〜。'], stay: ['{cls}のまま〜。マイペースでいくよ〜。', '変わらずだね〜。次もがんばろ〜。'], stayTop: ['{cls}のままだ〜。ペラが合ってたのかな〜。', '{cls}キープ〜。のんびりでも、ちゃんと勝てるんだね〜。'],
      fly: ['あれ〜、フライングしちゃった〜。ペラが伸びすぎたかな〜？', 'F切っちゃった〜。ちょっと焦っちゃったかも〜。'], ofly: ['{who}、フライングだって〜。大丈夫〜？', '{who}のF、ドキッとしたよ〜。休みの間、一緒にペラ叩こ〜。'], frest: ['F休み〜。ペラいっぱい叩けるね〜。', 'お休み中だよ〜。訓練所でスタートの練習してる〜。'],
      sk: ['『{what}』覚えちゃった〜。なんかできちゃった〜。', 'わ〜、『{what}』だって〜。ペラ叩いてたらいつの間にか〜。'], osk: ['{who}、『{what}』覚えたの〜？ すご〜い。', '{who}の『{what}』、今度しずくにも教えて〜。'],
      oup: ['{who}も{cls}だ〜。おめでと〜。'], oupH: ['{who}、{cls}だ〜。おめでと〜、上で待ってるね〜。'], oupB: ['{who}、{cls}だって〜。すご〜い、しずくも追いかけるね〜。'], odownH: ['{who}、{cls}になっちゃったの〜？ 上で待ってるね〜。'], odown: ['{who}、{cls}になっちゃったの〜？ 一緒にがんばろ〜。'] },
    himari: { win: ['やったー！ {what}！ 応援ありがとう！', '{what}だよ！ みんなのおかげ！'], first: ['{what}！ うれしい〜！ 次も頑張る！', 'ついに{what}！ 夢みたい！'],
      yu: ['{what}！ 悔しいけど、楽しかった！', '優勝戦、最後まで全開でいけた！ 次は勝つよ！'], good: ['今月、いい感じ！ 体力も絶好調！', '最後まで粘れた！ 来月もこの調子で！'], bad: ['今月はダメだった〜。でも元気だけは負けない！', '落ち込んでる暇はない！ 来月取り返す！'],
      ow: ['{who}、{what}おめでとう！ 私も続くよ！', '{who}の{what}、すごい！ 刺激もらった！'], of: ['{who}、{what}だって！ おめでとう！', '{who}が{what}！ 同期として誇らしいな！'],
      owR: ['{who}、また{what}！ ほんとにすごい！ 私も負けないよ！', '{who}の{what}、何度見てもかっこいい！'], oyu: ['{who}、また{what}だね！ 私もそこまで行くよ！', '{who}の{what}、さすが！ 刺激もらってる！'], ofH: ['{who}、{what}おめでとう！ やっと一緒だね！', '{who}が{what}！ ずっと応援してたよ！'],
      up: ['{cls}昇級！ みんなありがとう！', '{cls}になったよ！ もっと上を目指す！'], down: ['{cls}かぁ……。でも、ここから巻き返す！', '降級しちゃった。悔しいけど、笑顔で頑張る！'], stay: ['{cls}残留！ 来期こそ昇級するぞ！', '変わらずだけど、力はついてる気がする！'], stayTop: ['{cls}キープ！ 応援してくれるみんなのおかげ！', '{cls}残留！ この位置、絶対に守り抜くよ！'],
      fly: ['フライングしちゃった……。ごめんなさい！ 次は気をつける！', 'F切っちゃった……。でも下は向かない！ 休み明けからまた全開！'], ofly: ['{who}、フライング……。元気出して！ また一緒に走ろうね！', '{who}のF、心配だよ〜。休み明け、待ってるからね！'], frest: ['F休み中！ 体力づくりとスタート練習、頑張ってる！', '早くレースしたいな〜。休み明けは全開でいくよ！'],
      sk: ['やった！『{what}』覚えたよ！ 早くレースで試したい！', '『{what}』、ついにできた！ 練習の成果だ！'], osk: ['{who}、『{what}』覚えたんだ！ すごい、私も頑張る！', '{who}の『{what}』、近くで見てみたい！ おめでとう！'],
      oup: ['{who}も{cls}だね！ おめでとう！'], oupH: ['{who}、{cls}おめでとう！ 早く一緒に走ろうね！'], oupB: ['{who}、{cls}おめでとう！ すぐ追いつくからね！'], odownH: ['{who}、{cls}に……。また上で一緒に走ろうね！'], odown: ['{who}、{cls}に……。一緒に這い上がろうね！'] },
  };
  const RV_SUF = { gou: '', toru: '', akane: 'さん', shizuku: 'っち', himari: 'さん' };   // 同期の呼び方（名前＋）
  const G_LV = { '一般': 0, G3: 1, G2: 2, G1: 3, SG: 4 };
  const isJusho = g => (G_LV[g] || 0) >= 1;   // 重賞＝G3以上
  const callOf = (C, spkKey, id) => (id === 0 ? meiOf(C.racers[0].name) : meiOf(rvDef(C.racers[id]).name)) + (RV_SUF[spkKey] || '');
  const talkPick = (arr, vars) => { let t = arr[Math.floor(rnd() * arr.length)] || ''; for (const k in vars) t = t.split('{' + k + '}').join(vars[k]); return t; };
  // これまでに達成したこと（初物の判定用）。古いセーブは、今月より前の成績から作る
  function rvMsSeed(C) {
    if (C.rvMs) return;
    C.rvMs = {};
    const mark = (id, g, text, code) => { const m = C.rvMs[id] = C.rvMs[id] || {}; text = text || '';
      if (isJusho(g)) { m.g1st = 1; m.gw1 = 1; } if (g === 'SG') m.sg1 = 1;
      if (code === 'V' || /優勝/.test(text)) { m.v1 = 1; if (isJusho(g)) m.gv1 = 1; if (g === 'G1') m.g1v1 = 1; if (g === 'SG') m.sgv1 = 1; }
      if (code === 'V' || code === 'Y' || /優出|優勝/.test(text)) m.yu1 = 1; };
    for (const id of [0, ...rvIds(C)]) C.rvMs[id] = {};
    for (const h of C.hist) if (!(h.year === C.year && h.month === C.month) && h.res) { mark(0, h.grade, h.res.text, h.res.code); if (h.wins > 0) C.rvMs[0].w1 = 1; }
    C.rvMs[0].w1 = C.rvMs[0].w1 || 0;
    for (const id of rvIds(C)) { const m = C.rvMs[id]; if (m.v1 || C.rvHist && C.rvHist.some(e => e.y < C.year)) m.w1 = 1; else m.w1n = 1; }   // ライバルの初1着：古いセーブは前の年があれば済み扱い。今年の分は今月の rvEvents で、年間＋当期の1着数から決める
    for (const e of (C.rvHist || [])) if (!(e.y === C.year && e.m === C.month)) for (const x of e.r) if (x.id) mark(x.id, x.g, x.res, '');
  }
  // その月の出来事（点数の高い順）。初物の印もここで付ける
  function rvEvents(C, id, res, wins, sk) {
    const m = C.rvMs[id] = C.rvMs[id] || {}, g = res.g, code = res.code, text = res.text || '', ev = [];
    if (sk && sk.length) { const big = sk.some(k => k === 'v' || k === 'w' || k === 't'), nm = sk.map(k => KY.SKILL_L[k] || k); ev.push({ sc: big ? 65 : 52, what: nm.join('』と『'), bd: nm.map(n => n + '習得').join('・'), kind: 'sk' }); }   // 技を覚えた（2026-11-24）：80の技65点、ほか52点。F休みの月でも出す
    if (!g || g === '—' || code === 'R') return ev.sort((a, b) => b.sc - a.sc);
    if (m.w1n) { const r = C.racers[id]; m.w1 = ((r.yr && r.yr.w1) || 0) + ((r.per && r.per.w1) || 0) - wins > 0 ? 1 : 0; delete m.w1n; }
    if (wins > 0 && !m.w1) { m.w1 = 1; ev.push({ sc: 48, what: '初1着', kind: 'first', mk: 'w1' }); }   // レースの初1着（2026-11-24）
    const J = isJusho(g), V = code === 'V', Y = V || code === 'Y', gp = /グランプリ|トライアル/.test(text);
    const add = (sc, what, kind, x) => ev.push(Object.assign({ sc, what, kind }, x));   // x：mk＝初物の印（聞き手が済みかを見る）、rep＝2度目以降の優勝（2026-12-02）
    if (V) {
      if (g === 'SG') add(m.sgv1 ? 95 : 100, gp && /グランプリ優勝/.test(text) ? 'グランプリ優勝' : m.sgv1 ? 'SG優勝' : 'SG初優勝', 'win', { rep: !!m.sgv1 });
      else if (g === 'G1') add(m.g1v1 ? 85 : 90, m.g1v1 ? 'G1優勝' : 'G1初優勝', 'win', { rep: !!m.g1v1 });
      else if (J) add(m.gv1 ? 70 : 80, m.gv1 ? `${g}優勝` : '重賞初優勝', 'win', { rep: !!m.gv1 });
      else add(m.v1 ? 55 : 75, m.v1 ? '優勝' : '初優勝', 'win', { rep: !!m.v1 });
      m.v1 = 1; if (J) m.gv1 = 1; if (g === 'G1') m.g1v1 = 1; if (g === 'SG') m.sgv1 = 1;
    } else if (Y) { add(m.yu1 ? (J ? 40 : 25) : 45, m.yu1 ? (J ? `${g}優出` : '優出') : '初優出', m.yu1 ? 'yu' : 'first', m.yu1 ? null : { mk: 'yu1' }); }
    if (Y) m.yu1 = 1;
    if (g === 'SG' && !m.sg1) { add(50, gp ? 'グランプリ初出場' : 'SG初出場', 'first', { mk: 'sg1' }); m.sg1 = 1; }
    if (J && !m.g1st) { add(35, '重賞初出場', 'first', { mk: 'g1st' }); m.g1st = 1; }
    if (J && wins > 0 && !m.gw1) { add(42, '重賞初勝利', 'first', { mk: 'gw1' }); m.gw1 = 1; }
    if (J) { m.g1st = 1; if (wins > 0) m.gw1 = 1; }
    if (res.f > 0) add(60, res.f >= 2 ? `フライング${res.f}本` : 'フライング', 'fly');   // フライング（2026-11-24）：本人は反省、同期は反応
    return ev.sort((a, b) => b.sc - a.sc);
  }
  function rvTalkMonth(C, rows) {
    const evOf = {}; for (const x of rows) evOf[x.id] = x.ev || [];
    return rows.filter(x => x.id !== 0).map(x => {
      const P = rvDef(C.racers[x.id]), T = RV_TALK[P.key], mine = evOf[x.id][0];
      if (mine && mine.sc >= 25) return { id: x.id, text: talkPick(T[mine.kind], { what: mine.what }) };
      if (x.res.code === 'R') return { id: x.id, text: talkPick(T.frest, {}) };   // F休みの月
      // 同期の大きな出来事に反応（あなたの出来事は少し優先）
      let best = null; for (const y of rows) if (y.id !== x.id && evOf[y.id][0]) { const e = evOf[y.id][0], s = e.sc + (y.id === 0 ? 5 : 0); if (e.sc >= 35 && (!best || s > best.s)) best = { id: y.id, e, s }; }
      // 反応の使い分け（2026-12-02）：2度目以降の優勝＝owR、優出の常連＝oyu、初物でも聞き手がもう済ませていれば ofH（「先を越された」を言わない）
      const rk = e => e.kind === 'win' ? (e.rep && T.owR ? 'owR' : 'ow') : e.kind === 'fly' ? 'ofly' : e.kind === 'sk' ? 'osk' : e.kind === 'yu' ? (T.oyu ? 'oyu' : 'of') : (e.mk && (C.rvMs[x.id] || {})[e.mk] && T.ofH ? 'ofH' : 'of');
      if (best) return { id: x.id, about: best.id, text: talkPick(T[rk(best.e)], { who: callOf(C, P.key, best.id), what: best.e.what }) };
      const good = x.res.code === 'S' || x.res.code === 'Y' || (x.mw || 0) >= 1;   // 準優・優出・1着1回以上なら「よかった」
      return { id: x.id, text: talkPick(T[good ? 'good' : 'bad'], {}) };
    });
  }
  // 期末：自分の昇級・降級・残留＋あなたが動いたらひとこと
  function rvTalkTerm(C, before) {
    const LV = { B2: 0, B1: 1, A2: 2, A1: 3 }, me = C.racers[0], md = LV[me.cls] - LV[before[0]];
    return rvIds(C).map(id => { const r = C.racers[id], P = rvDef(r), T = RV_TALK[P.key], d = LV[r.cls] - LV[before[id]];
      let t = talkPick(T[d > 0 ? 'up' : d < 0 ? 'down' : (r.cls === 'A1' && T.stayTop ? 'stayTop' : 'stay')], { cls: r.cls });   // A1の残留は上がないので「キープ」の言い方（2026-12-02）
      // あなたの昇級・降級へのひとこと：ライバルの今の級とあなたの新しい級で言い方を変える（昇級：同じ級なら「も」、上にいれば「上で待ってる」、下なら「先を越された」／降級：上にいれば「上で待ってる」）
      if (md) { const rl = LV[r.cls] - LV[me.cls], k = md > 0 ? (rl > 0 ? 'oupH' : rl === 0 ? 'oup' : 'oupB') : (rl > 0 ? 'odownH' : 'odown'); t += '　' + talkPick(T[k] || T[md > 0 ? 'oup' : 'odown'], { who: callOf(C, P.key, 0), cls: me.cls }); }
      return { id, from: before[id], to: r.cls, text: t }; });
  }
  // 節ごとの比較表（その月の開催が終わったとき。級別審査の前の、当期の成績で）
  function rvSnap(C) {
    famEval(C);   // ⑦d：前の月のひとことに結婚相手へイイね！したか（離婚の判定も）
    rvMsSeed(C);
    const ids = [0, ...rvIds(C)];
    const arr = C.racers.filter(r => !r.isSub).sort(byRate);
    const rk = new Map(arr.map((r, i) => [r.id, i + 1])), prevSum = (C.rvCmp && C.rvCmp.sums) || {};
    const resOf = id => {
      if (id === 0) { const h = C.hist.filter(x => x.year === C.year && x.month === C.month).pop(); return h ? { g: h.grade, name: h.name, text: h.res.text, code: h.res.code, w: h.wins || 0, f: h.fs || 0 } : { g: '—', name: '—', text: '—', code: '' }; }
      const mm = C.monthMeets.find(x => x.ids.includes(id));
      if (!mm) { const r = C.racers[id]; const lv = lvOn(r, nowN(C)); return { g: '—', name: lv ? lvName(r) : 'F休み', text: lv ? lvName(r) : '休み', code: 'R' }; }   // ⑦d：産休・育休
      const x = mm.rv && mm.rv[id]; return { g: mm.grade, name: mm.name, text: x ? x.text : '—', code: x ? x.code : '', w: x ? x.w || 0 : 0, f: x ? x.f || 0 : 0 };
    };
    const vTot = id => id === 0 ? C.hist.filter(x => x.res && x.res.code === 'V').length : ((C.rvV || {})[id] || 0);
    const meL = KY.learnOf(C.racers[0].ab), meSk = C.rvSk0 ? meL.filter(k => !C.rvSk0.includes(k)) : []; C.rvSk0 = meL;   // あなたが今月覚えた技（前回の比較表のときとの差）
    const rows = ids.map(id => { const r = C.racers[id], sum = abSum(r.ab);
      return { id, cls: r.cls, rate: rateOf(r.per), n: r.per.n, w1: r.per.w1, v: r.per.v, vt: vTot(id), prize: yearPrize(r), rank: rk.get(id), sum, dSum: prevSum[id] != null ? sum - prevSum[id] : 0, ab: Object.fromEntries(S5.map(k => [k, r.ab[k]])), res: resOf(id), newSk: id === 0 ? meSk : (r.newSk || []).splice(0) }; });
    for (const x of rows) { x.mw = x.res.w || 0; x.ev = rvEvents(C, x.id, x.res, x.mw, x.newSk); }
    const talk = rvTalkMonth(C, rows);
    const mt = msTalk(C, rows); if (mt) talk.push(mt);   // ⑦：師匠（元・引退後も）のひとこと
    const kt = kidTalk(C, rows); if (kt) talk.push(kt);   // ⑦c2：CPUで走っている子供のひとこと
    for (const t of talk) { if (t.ms) continue; const l = loveLine(C, t.id); if (l) t.love = l; t.lv = C.love.v[t.id]; t.lk = loveKind(C, t.id); }   // ⑥：好感度30・50・80で好意的な1文
    C.rvCmp = { y: C.year, m: C.month, rows, talk, sums: Object.fromEntries(rows.map(x => [x.id, x.sum])), seen: false };
    famTalk(C);   // ⑦d：結婚相手の妊娠の経過・育児の報告と機嫌、休み中のライバル
    (C.rvHist = C.rvHist || []).push({ y: C.year, m: C.month, r: rows.map(x => ({ id: x.id, c: x.cls, s: x.sum, rt: Math.round(x.rate * 100) / 100, res: x.res.text, g: x.res.g })) });
    if (C.rvHist.length > 120) C.rvHist.splice(0, C.rvHist.length - 120);
  }
  // 今月、あなたと同じ開催になったライバルの意思表明（性格と今の力関係で変わる）
  function rvAlertSet(C) {
    C.rvAlert = null;
    const mm = C.monthMeets.find(x => x.hasPlayer); if (!mm) return;
    const ids = mm.ids.filter(id => C.racers[id].isRival), M = msR(C), ms = M && C.ms.grad && mm.ids.includes(M.id) ? msAlertLine(C) : null;   // 卒業後の師匠もライバルと同じ扱い
    if (!ids.length && !ms) return;
    C.rvAlert = { y: C.year, m: C.month, name: mm.name, grade: mm.grade, lines: ids.map(id => rvLine(C, id, mm.grade)), ms, seen: false };
  }

