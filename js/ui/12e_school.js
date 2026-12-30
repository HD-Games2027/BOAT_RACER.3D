  // ---- 養成所の授業（卒業記念の前）：教官が、画面と数値・スタート・旋回・レースを教える ----
  // 受けなくても先へ進める。何度でも受けられる。進み具合は C.school に残すだけで、能力・成績には入れない
  //  C.school＝{ num, look：済んだら1, pit：済んだら1, start・turn：{ n 本数, ok 合格, best }, race：{ place, time } }
  const TC = '堂島 教官';   // 架空の人物
  const SCHOOL = [
    ['num', '数値の見方', '得点率・勝率・級別・能力・モーター・出走表。画面に出る数の意味'],
    ['look', 'レース画面の見方', '実際のレース画面を止めて、一つずつ'],
    ['pit', 'ピット離れと待機行動', 'ピットを離れて、スタートの位置に着くまで。艇が自分で進むのを見ながら説明。成績には入らない'],
    ['start', 'スタート練習', '大時計に合わせて起こす。スロー、ダッシュ、6艇で'],
    ['turn', '旋回練習', '手本を見てから、1艇で3周・6回ターン'],
    ['race', 'レース練習', '同期6人で、ピット離れから3周。選手の記録には残らない'],
    ['maint', 'モーターの座学', 'モーターの選ばれ方、チルト、安定板、整備'],
    ['prop', 'ペラの座学', 'ペラの寄せ方と、戦い方への合わせ方']
  ];
  const EXM = { start: 's', turn: 't', race: 'g', maint: 'm', prop: 'p' }, DRILL = { start: 1, turn: 1, race: 1 };   // 授業ごとの筆記試験の分野・実技試験のある授業
  const abCell = (me, k) => me ? `<td class="num">${me[k]}</td>` : '';
  // 5つの能力が何で、レースのどこに効くか（授業の最初の話と「5つの能力」の頁で使う）
  const ABW = { start: 'スタートを読む力。高いほど、平均のスタートが早い', stam: '体力の量。切れると、最高速が落ち、ターンの体重移動も鈍る', turn: '旋回のうまさ。高いほど、マークを速く回れる。80で技を覚える', prop: 'プロペラを叩いて、足を自分の戦い方に合わせる腕', maint: 'モーターを整備して、力を引き出す腕' };
  const abWhat = me => `<table class="st schab">${KY.AB5.map(k => `<tr><td><b>${ABL[k]}</b></td>${abCell(me, k)}<td>${ABW[k]}</td></tr>`).join('')}</table>`;
  // 授業で見せる画面：ゲームの画面を見本の中身で描いて、写しを取る（表示を変えれば、授業も一緒に変わる）
  //  shot(sel)＝その部品の写し（押せない・id なし）
  const shot = sel => { const e = $(sel).cloneNode(true); [e, ...e.querySelectorAll('[id]')].forEach(x => x.removeAttribute('id')); return `<div class="shot" inert>${e.outerHTML}</div>`; };
  const SHOT_NO = 24, SHOT_M = [[50, 51, 50], [62, 74, 58], [72, 52, 55], [38, 46, 41], [58, 47, 45], [33, 36, 40]].map(([burst, start, power]) => ({ burst, start, power })), SHOT_T = [0, 1, 1.5, -2, 0, -1];   // 見本のモーターと、回り足（枠の順。3号艇＝自分）
  // 見本の出走表：同期の6人、自分は3号艇
  function shotCard() {
    const keep = [R, SC], L = drillAb(), me = L.shift(); L.splice(2, 0, C.abWait ? { ...me, ...schBase() } : me);
    R = KY.createRace(L.map((ab, i) => ({ id: ab.id, isPlayer: ab.id === 0, cls: ab.cls, name: ab.name, rv: racer(ab.id).isRival ? { c: E.rvDef(racer(ab.id)).col } : null, ab, motor: SHOT_M[i], mawari: SHOT_T[i], motorNo: [41, 7, SHOT_NO, 18, 33, 52][i] })), { ws: 3, dir: 'head', wave: 3, weather: '晴', hard: 50 }, -0.5);
    R.boats.forEach((b, i) => { b.ast = [.16, .19, .17, .14, .21, .18][i]; }); R.boats[0].eff.burst += 4;   // ▲の見本
    SC = { mod: {}, label: '' }; buildCard(); [R, SC] = keep;
  }
  const NUMP = [
    ['着順点と得点率', `<p>レースは6艇で3周。着順ごとに点が付く。</p><div style="overflow-x:auto"><table class="st"><tr><th>着順</th>${[1, 2, 3, 4, 5, 6].map(n => `<th>${n}着</th>`).join('')}</tr><tr><td>一般戦・卒業記念</td>${E.SER_PTS.map(n => `<td class="num">${n}</td>`).join('')}</tr></table></div><p>その開催の予選の点の合計を、走った回数で割ったものが<b>得点率</b>だ。<b>予選の勝ち上がりは得点率の順で決まる。</b>不良航法は1走につき${KY.FOUL_PT}点引かれる。</p>`],
    ['勝率と級別', `<p><b>勝率</b>は、半年間の着順点の平均だ。得点率は1つの開催、勝率は半年。混同するな。</p><p>半年ごとに勝率の順で級が決まる。上から<b>A1・A2・B1・B2</b>。卒業後はB2だ。級が上がると、大きなレースに呼ばれるようになる。</p>`],
    ['フライングと出遅れ', '<p>大時計の0秒より前にスタートラインを越えると<b>フライング（F）</b>、1秒より遅れると<b>出遅れ（L）</b>。どちらも、その場で競走から外れる。</p><p>フライングをすると、後の月に1か月走れない<b>「フライング休み」</b>が来る。その期の残りは、SG・G1にも選ばれない。1着を急いでFを切るのは、いちばん高くつく。</p>'],
    ['事故点と事故率', `<p>違反や失格には、内容ごとに<b>事故点</b>が付く。</p><table class="st schacc"><tr><th>内容</th><th>事故点</th></tr>${[['フライング・出遅れ', E.ACC.FL], ['フライング・出遅れ（優勝戦）', E.ACC.FIN], ['妨害失格', E.ACC.INT], ['自分の責任での失格・欠場（マークを回らない近道、転覆など）', E.ACC.OUT], ['自分の責任ではない失格・欠場', 0], ['不良航法・待機行動違反', E.ACC.FOUL]].map(([t, n]) => `<tr><td>${t}</td><td class="num"><b>${n}点</b></td></tr>`).join('')}</table><p><b>事故率＝半年間の事故点の合計÷走った回数</b>。0.70を超えると、勝率に関係なく<b>B2</b>だ。</p><p>35回走ってフライング1回なら、${E.ACC.FL}÷35で${(E.ACC.FL / 35).toFixed(2)}。4回なら${(E.ACC.FL * 4 / 35).toFixed(2)}で、B2に落ちる。</p><p><b>不良航法は、2つの所に響く。</b>別の点だ、混同するな。</p><table class="st schacc"><tr><td>開催の<b>得点</b></td><td>${KY.FOUL_PT}点引かれる。予選の勝ち上がりに響く</td></tr><tr><td>半年の<b>事故点</b></td><td>${E.ACC.FOUL}点付く。級別に響く</td></tr></table><p class="note">このゲームでは、2回目以降のフライングも、点と休みは1回目と同じ。<b>転覆</b>したら、その場で失格だ。モーターの性能も下がる。ほかの艇に当てられた転覆なら、事故点は付かない。自分の不良航法で相手を転覆させると<b>妨害失格</b>だ。<b>転覆した艇の近くで、ほかの艇を追い越す</b>のも、水面に出る<b>赤い線を越えて、転覆した艇の側を走る</b>のも、不良航法になる。線のある所は、6艇とも自動で時速30kmくらいに抑えられる。待機行動違反は、今のレースではまだ起きない。卒業記念では事故点は付かない。</p>`],
    ['5つの能力', me => `<p>選手の力は、<b>5つの能力</b>で決まる。${me ? '数字は、いまの君の値だ。' : ''}</p>${abWhat(me)}<p>訓練とレースで伸びる。3Dの画面で自分で走るときは、<b>スタートの時機と走る線は君の腕しだい</b>だ。能力は、艇の動きと体力に効く。</p>${me ? '' : `<h3>最初の能力の決まり方</h3><p>君の能力は、養成所の成績で決まる。全部${BASE.min}から始まり、<b>成績が良いほど、高い能力で始まる</b>。</p><p><b>実技試験</b>は、スタートがスタート練習、ターンが旋回練習、スタミナがレース練習で、それぞれ${PT_MAX}点満点。あとは<b>筆記試験</b>の正解の数だ。モーター整備とペラ調整は、${EXN.m}問ずつの筆記試験だけで決まる。</p><p>実技試験の点が入るのは、どれも${TRY}回目まで。<b>回を重ねるほど、能力の伸びは小さくなる。</b>いちばん良い回を使うから、やり直して悪くなることはない。</p><p>合計が${BASE.low}に届かない者は、<b>補習</b>だ。低い所から順に、${BASE.low}まで引き上げる。授業を受けなければ、全部${BASE.none}で始まる。最後に、卒業記念の前にボーナス${KY.BONUS0}点を自分で割り振れ。</p>`}`],
    ['モーター', () => { drawShow({ motorNo: SHOT_NO, motor: SHOT_M[2] }, null); return `<p>モーターは開催ごとに<b>抽選</b>だ。良し悪しは選べない。引くと、こう出る。</p>${shot('#scr-draw .drawbox')}
      <h3>右上の札：評価</h3><p>全体の力を、5段階で表す。良い順に、</p><p class="schrk">${[186, 165, 135, 114, 0].map(s => mGrade(s)).map(([t, c]) => `<span class="drrank ${c}">${t}</span>`).join('')}</p><p>2月からは、そのモーターがその場で残した<b>勝率の順位</b>で付く。まだ使われていないモーターは、当初の評価だ。</p>
      <h3>3本の棒：足の中身</h3><p>長いほど強い。</p><table class="st schab"><tr><td><b>出足</b></td><td>止まった所や遅い所からの加速。起こしと、ターンの出口で効く</td></tr><tr><td><b>伸び</b></td><td>直線の最高速</td></tr><tr><td><b>パワー</b></td><td>全体の力。引き波や波に負けない強さにもなる</td></tr></table>
      <h3>下の「型」</h3><p>3本のうち、どれが抜けているかだ。この例は出足が長いから<b>${motType(SHOT_M[2])}</b>。偏りが小さければ「寄り」、ほぼ無ければ「バランス型」と出る。</p><p>引いたモーターは、開催の画面の<b>「いまのモーター」</b>と、次に見せる<b>出走表</b>でも確かめられる。</p>`; }],
    ['出走表', () => { shotCard(); return `<p>レースの前に、必ずこの表が出る。相手と水面を読む所だ。上から順に見ろ。中の数字は見本だ。</p>
      <h3>水面</h3>${shot('#cond')}<p>天候・風・波の高さだ。荒れて安定板が付く日は、ここに<b>「安定板　使用」</b>も出る。</p>
      <h3>君の欄</h3>${shot('#cardList .bc.me')}<p>1段目は、<b>枠番の色・級・名前</b>と、右に<b>チルト</b>。</p><p>2段目は、君の<b>5つの能力</b>と、<b>性格・得意戦法・平均ST</b>。平均STは過去6か月のスタートの平均で、小さいほど速い。デビューしたばかりは「—」だ。</p><p>点線の下は<b>モーター</b>だ。番号と、いま教えた<b>評価・型</b>が並ぶ。</p>
      <h3>相手の欄</h3>${shot('#cardList .bc:not(.me)')}<p>相手の<b>能力の数字は出ない</b>。読めるのは、性格と得意戦法、平均ST、モーター、チルトだ。強気でまくりが得意な艇が外にいれば、攻めてくると思え。</p><p>型の横の<b>▲</b>は職人や調整で上向き、<b>▼</b>は下向きのしるし。名前の横には、<b>ライバル</b>や、覚えたターンの技の札が付くこともある。</p>
      <h3>6艇を並べると</h3>${shot('#scr-card .tblwrap')}${shot('#cardList')}<p>枠番の順に並ぶ。コースも枠番の順が基本だが、<b>得意なコースが近い強気な艇は、内へ動いてくる</b>ことがある。君も、待機行動を自分で操作すれば、入った場所がコースになる。内から順に、<b>内の3艇がスロー、外の3艇がダッシュ</b>だ。</p><h3>進入を選ぶ</h3>${shot('#entBox')}<p><b>狙うコース</b>と<b>隊形</b>は、ここで決める。内を狙うのが<b>前付け</b>だ。コースは、<b>2マークを回り終えてラインの方を向いたとき</b>に決まる。内の艇より先に回り終えなければ入れない。取れても、早く回った分だけ助走は短くなる。迷ったら「枠なり」と「おまかせ」でいい。デビューしてしばらくは、<b>新人の進入制限</b>で外のコースから始まる。入れるコースは、この欄の説明に出る。</p><p><b>チルト</b>も選んだら、「レース開始」で水面へ出る。チルトは次で教える。</p>`; }],
    ['チルトと水面', () => { tiltMeters({ ...SHOT_M[2], turn: Math.round(50 + KY.LEG_R * SHOT_T[2]) }, 1.5); return `<p><b>チルト</b>はモーターの取付角度。基準は−0.5だ。上げると直線が伸びるが、滑走に乗るのが遅れ、ターンが難しくなる。</p><p>出走表の棒には、ペラの分も入る。さっきの3本に<b>回り足</b>が加わって、4本だ。回り足は、ターンを回る間と出口の足。棒は半分の長さが普通で、長いほど鋭く回れる。</p><p>さっきのモーターでチルトを+1.5にすると、こう変わる。</p>${shot('#meters')}<p><b>オレンジが増えた分、青が減った分</b>だ。チルトを上げるほど<b>ターンの踏ん張りが減り、回り足の棒が短くなる</b>。+2.0からは特に大きい。最初は−0.5のままでいい。</p>` + '<p><b>風と波</b>は出走表で見ておけ。追い風はターンが流れやすく、向かい風はスタートの助走が鈍る。風7m以上か波8cm以上で<b>安定板</b>が付く。</p>'; }]
  ];
  // 能力のベース（数字は BASE の1行だけ）：全部 min から始めて、成績の点をそのまま足す。1つの能力につき10点＝実技試験 PT_MAX 点＋筆記試験1問1点、モーター整備・ペラ調整は筆記試験だけで10問10点（出す数は 12e_exam.js の EXN）
  //  合計が low に届かなければ「補習」：低い能力から順に1ずつ足して low にする。能力に効く授業を1つも受けなければ、全部 none
  // 実技試験の点は drill.js から 0〜PT_MAX で返ってくる：スタート練習（4種類の平均）・旋回練習・レース練習（着順）
  const BASE = { min: 30, low: 160, none: 32 };
  const AB_STD = KY.TOTAL0 / KY.AB5.length, PT_MAX = 6, TRY = 3, RATE = [1, 0.85, 0.7];   // AB_STD＝練習で全員が走る能力、PT_MAX・TRY（成績に入る回数。スタートは種類ごと）・RATE（回ごとの上昇率）は drill.js の K と同じ
  const ABX = { start: ['s', 'start'], turn: ['t', 'turn'], stam: ['g', 'race'], maint: ['m'], prop: ['p'] };   // 能力ごとの［筆記試験の分野, 実技試験の授業］
  const mean = L => L.reduce((a, b) => a + b, 0) / L.length, top = L => Math.max(0, ...L);
  // 練習 k の点：回の上昇率を掛けた値の、いちばん良い回（スタートは種類ごとに取って4種類で平均。受けていない種類は0点）。成績に1回も入っていなければ null
  function schPt(k) {
    const h = ((C.school || {})[k] || {}).h, L = !h ? [] : k === 'start' ? h : [h];
    return L.some(x => x.length) ? mean(L.map(x => top(x.map((v, n) => Math.min(PT_MAX, +v || 0) * RATE[n])))) : null;
  }
  // 能力 k の成績 { a 実技試験の点, q 正解数, up 足す点 }。受けていなければ a・q は null
  function schSc(k) {
    const [x, d] = ABX[k], a = d ? schPt(d) : null, q = exOk(x);
    return { a, q, up: (a || 0) + (q || 0) };
  }
  // { ab 能力, add 補習で足した点, none 授業を受けていない }
  function schCalc() {
    const K5 = KY.AB5, S = K5.map(schSc), ab = {}, sum = () => K5.reduce((t, k) => t + ab[k], 0);
    if (S.every(x => x.a == null && x.q == null)) { K5.forEach(k => { ab[k] = BASE.none; }); return { ab, add: 0, none: true }; }
    K5.forEach((k, i) => { ab[k] = BASE.min + Math.round(S[i].up + 1e-9); });
    const add = Math.max(0, BASE.low - sum());
    while (sum() < BASE.low) ab[K5.reduce((x, k) => ab[k] < ab[x] ? k : x)]++;
    return { ab, add, none: false };
  }
  const schBase = () => schCalc().ab;
  // 能力ごとの成績とベースの表
  function schTable() {
    const c = schCalc();
    return `<table class="st schab"><tr><th></th><th>実技<br>試験</th><th>筆記<br>試験</th><th>能力</th></tr>${AB5.map(k => { const x = schSc(k); return `<tr><td>${ABL[k]}</td><td class="num">${!ABX[k][1] ? '—' : x.a == null ? '未' : x.a.toFixed(1) + '／' + PT_MAX}</td><td class="num">${x.q == null ? '未' : x.q + '／' + EXN[ABX[k][0]]}</td><td class="num"><b>${c.ab[k]}</b></td></tr>`; }).join('')}</table>${c.none ? `<p class="note">授業を受けなければ、全部${BASE.none}で始まる</p>` : c.add ? `<p class="note">合計が${BASE.low}に届くように、補習で低い所を引き上げた</p>` : ''}`;
  }
  const schRes = (k, S) => { const r = S[k]; if (!r) return '未受講'; if (k === 'start') return `${r.n}本中 合格${r.ok}本${r.best == null ? '' : `・最高 ST ${KY.fmtST(r.best)}`}`; if (k === 'turn') return `${r.n}回中 合格${r.ok}回${r.best == null ? '' : `・最高 ${r.best.toFixed(2)}秒`}`; if (k === 'race') return r.place ? `最高 ${r.place}着・${clkT(r.time)}` : '完走なし'; return '受講済み'; };
  // 授業の一覧に出す、判定の点
  function ptNote(k) {
    const hs = ((C.school || {})[k] || {}).h || [], used = k === 'start' ? [0, 1, 2, 3].map(i => (hs[i] || []).length) : [hs.length], n = !['start', 'turn', 'race'].includes(k) ? '' : (l => k === 'start' ? `成績に入る：あと ${l.join('・')}回` : l[0] ? `成績に入る：あと${l[0]}回` : '自由練習')(used.map(x => Math.max(0, TRY - x)));
    return ptSc(k) + (n && `<br>${n}`);
  }
  function ptSc(k) { const p = ['start', 'turn', 'race'].includes(k) ? schPt(k) : null; return p == null ? '' : `<br>成績 ${p.toFixed(1)}／${PT_MAX}点`; }
  function schoolView() {
    // 次に受けるもの：上から順に、授業 → その試験
    const S = C.school || {}, todo = SCHOOL.flatMap(([k]) => [...(EXM[k] && !DRILL[k] ? [] : S[k] ? [] : [k]), ...(EXM[k] && !exEnd(EXM[k]) ? ['x' + k] : [])]), nx = todo[0];
    // 授業ごとの中身：[名前, 進み具合（2 済み・1 途中・0 まだ）, ひとこと, ボタンの文字, ボタンの行き先, 次に受けるものか]。スタートは、4種類とも成績に入るまで「途中」
    const parts = k => {
      const x = EXM[k], L = [];
      if (!x || DRILL[k]) { const mid = k === 'start' && C.abWait && S[k] && [0, 1, 2, 3].some(i => !((S[k].h || [])[i] || []).length);
        L.push([DRILL[k] ? C.abWait ? '実技試験' : '練習' : '授業', S[k] ? mid ? 1 : 2 : 0, S[k] ? (DRILL[k] ? schRes(k, S) : '') + (C.abWait ? ptNote(k) : '') : '', S[k] ? 'もう一度' : '受ける', `data-sch="${k}"`, k === nx]); }
      if (x) L.push([DRILL[k] ? '筆記試験' : '座学と筆記試験', exEnd(x) ? 2 : exNow(x) ? 1 : 0, exText(x), exEnd(x) ? '見返す' : exNow(x) ? '続きから' : '受ける', `data-ex="${x}"`, nx === 'x' + k]);
      return L;
    };
    const ST = [['yet', 'まだ'], ['mid', '途中'], ['done', '✓ 済み']], tag = n => `<span class="schst ${ST[n][0]}">${ST[n][1]}</span>`;
    const LS = SCHOOL.map(([k, t, s]) => { const P = parts(k); return { t, s, P, n: P.every(p => p[1] === 2) ? 2 : P.some(p => p[1]) ? 1 : 0, now: P.some(p => p[5]) }; });
    const lesson = (l, i) => `<div class="nextcard schc ${ST[l.n][0]}${l.now ? ' now' : ''}"><div class="schh"><div class="h">${i + 1}. ${l.t}</div>${l.P.length > 1 || l.n !== l.P[0][1] ? '' : tag(l.n)}</div>${l.n === 2 ? '' : `<div class="s">${l.s}</div>`}
      ${l.P.map(([t, n, x, b, d, p]) => `<div class="schp">${l.P.length > 1 ? tag(n) : ''}<b>${t}</b><button class="btn${p ? ' primary' : ''}" ${d}>${b}</button>${x ? `<small>${x}</small>` : ''}</div>`).join('')}</div>`;
    const cnt = [2, 1, 0].map(n => [n, LS.filter(l => l.n === n).length]).filter(x => x[1]);
    const prog = `<div class="schprog"><div>${LS.map((l, i) => `<i class="${ST[l.n][0]}">${l.n === 2 ? '✓' : i + 1}</i>`).join('')}</div><p>${cnt.map(([n, c]) => `${ST[n][1].replace('✓ ', '')} <b>${c}</b>`).join('　')}</p></div>`;
    const abCard = `<div class="nextcard schrow"><div><div class="h">能力</div><div class="s">合計${KY.AB5.reduce((t, x) => t + schBase()[x], 0)}。前検の前にボーナス${KY.BONUS0}点を割り振って決める</div></div><button class="btn${nx ? '' : ' primary'}" id="schAb">決める</button></div>${schTable()}`;
    $('#crSub').textContent = '養成所　授業';
    $('#crBody').innerHTML = `<div class="mecard"><div class="mehead"><b>${TC}</b></div><p class="lead" style="margin:6px 0">「${!C.abWait ? '復習と練習の時間だ。能力はもう決まっている。ここで何度やっても、能力には反映しない。座学を読み返すのも、スタート・ターン・レースを練習するのも自由だ。' : !C.school ? `${esc(E.meiOf(racer(0).name))}、卒業記念の前に、教えることが${SCHOOL.length}つある。上から順にやれ。${C.abWait ? 'その前に、選手の力は5つの能力で決まる。下の表を見ておけ。実技試験と筆記試験の成績で、その5つの伸びが決まる。得意も不得意も、選手の個性だ。実技試験で成績に入るのは三回目まで。回を重ねるほど、伸びは小さくなる。そのあとは、好きなだけ練習していい。思いきってやってみろ。' : 'わかっている所は飛ばしていい。'}` : nx ? '続きだ。実技試験は何度やり直してもいい。筆記試験は一回きりだ。' : `ひと通り終わったな。${C.abWait ? '最後に、能力を決めろ。' : 'あとは水面で見せてみろ。'}`}」</p>${!C.school && C.abWait ? abWhat(null) : ''}${prog}</div>
      ${LS.map(lesson).join('')}${C.abWait ? abCard : ''}
      <div class="cta" style="margin-top:16px"><button class="btn${nx || C.abWait ? '' : ' primary'}" id="schBack">${C.abWait ? '養成所の入口へ' : '卒業記念へ'}戻る</button></div>`;
    if (C.abWait) $('#schAb').onclick = () => abView(gradView, schoolView);
    $('#schBack').onclick = () => { gradView(); window.scrollTo(0, 0); };
    document.querySelectorAll('[data-sch]').forEach(b => { b.onclick = () => { const k = b.dataset.sch; if (k === 'num') return numView(0); if (EXM[k] && !DRILL[k]) return examView(EXM[k]); R3D.drill(k, TC, drillAb(), r => { schoolDone(k, r); }, !!C.abWait, ((C.school || {})[k] || {}).h); }; });
    document.querySelectorAll('[data-ex]').forEach(b => { b.onclick = () => examView(b.dataset.ex); });
    show('#scr-career');
  }
  const drillAb = () => C.cur.ids.slice().sort((a, b) => a - b).map(id => ({ ...E.raceAb(C, C.cur, id), ...(C.abWait ? Object.fromEntries(KY.AB5.map(k => [k, AB_STD])) : {}), cls: racer(id).cls, id, name: racer(id).name }));   // 先頭が自分（0）。能力を決める前は、全員が標準の能力で走る（結果に能力の差を混ぜない）
  // 結果を足して残す。途中でやめて何もしていなければ（r＝null）残さない
  function schoolDone(k, r) {
    if (r) {
      const S = C.school = C.school || {}, o = S[k];
      if (k === 'num' || k === 'look' || k === 'pit') S[k] = 1;
      else if (k === 'race') S[k] = !o || (r.place && (!o.place || r.place < o.place || (r.place === o.place && r.time < o.time))) ? r : o;
      else S[k] = o ? { n: o.n + r.n, ok: o.ok + r.ok, best: o.best == null ? r.best : r.best == null ? o.best : Math.min(o.best, r.best) } : r;
      if (r.h) S[k] = { ...S[k], h: r.h };
      save();
    }
    schoolView();
  }
  function numView(i) {
    const [t, h] = NUMP[i], end = i === NUMP.length - 1;
    $('#crSub').textContent = `数値の見方　${i + 1}／${NUMP.length}`;
    $('#crBody').innerHTML = `<div class="sec" style="margin-top:0"><h2>${t}</h2><span>${TC}</span></div><div class="schtext">${typeof h === 'function' ? h(C.abWait ? null : racer(0).ab) : h}</div>
      <div class="cta" style="margin-top:18px"><button class="btn" id="nmPrev">${i ? '戻る' : 'やめる'}</button><button class="btn primary" id="nmNext">${end ? '授業を終える' : '次へ'}</button></div>`;
    $('#nmPrev').onclick = () => { if (i) numView(i - 1); else schoolView(); };
    $('#nmNext').onclick = () => { if (end) schoolDone('num', 1); else numView(i + 1); };
    show('#scr-career'); window.scrollTo(0, 0);
  }
