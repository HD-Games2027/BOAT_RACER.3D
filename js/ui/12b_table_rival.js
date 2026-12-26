  // ---- キャリア表 ----
  function hub() {
    if (!C) { goTop(); return; }
    if (C.phase === 'award') return awardView();
    if (C.phase === 'review') return reviewView();
    if (C.phase === 'end') return endView();   // ③：55歳の定年・生涯成績
    if (C.phase === 'grad') return gradView();
    if (C.gradRes && C.gradRes.cer === false) return gradCerView();
    if (C.ff && C.phase === 'rest') return ffView();   // ⑦c1：定年のあと、子供のデビューまで早送り
    quitArm = false;
    const me = racer(0), arr = liveRank(), myRank = arr.findIndex(r => r.id === 0) + 1;
    const half = C.month <= 6 ? '前期' : '後期';
    $('#crSub').textContent = `${C.year}年目 ${C.month}月　${half}（${C.month <= 6 ? '1〜6月' : '7〜12月'}）`;
    C.newSkSeen = C.newSk && C.newSk.length ? C.newSk.slice() : []; const skBan = C.newSkSeen.length ? `<p class="note" style="margin:0 0 8px;padding:8px 10px;border-radius:8px;background:#fff4e5;color:#c2410c;font-weight:900">ターンが伸びて技を覚えた：${C.newSkSeen.map(k => KY.SKILL_L[k]).join('・')}</p>` : ''; C.newSk = []; save();
    const rkBox = C.rookies && C.rookies.y === C.year && C.month === 1 ? `<p class="note" style="margin:0 0 8px;padding:8px 10px;border-radius:8px;background:#eef6ff;color:#1d4ed8"><b>新人${C.rookies.inn.length}人がデビュー</b>：${C.rookies.inn.map(esc).join('、')}${C.rookies.fam && C.rookies.fam.length ? `<br><b>${C.rookies.fam.map(x => `${esc(x.name)}（${x.kind === 'kid' ? 'あなたの子供' : x.kind === 'dkid' ? `${esc(x.par)}が引き取った子` : x.kind === 'neph' ? `${esc(x.par)}の甥姪` : `${esc(x.par)}の子`}）`).join('、')}</b>` : ''}<br><small>引退：${C.rookies.out.map(esc).join('、')}</small>${C.rookies.promo && C.rookies.promo.length ? `<br><small>繰り上げ：${C.rookies.promo.map(x => `${esc(x.name)}（${x.from}→${x.to}）`).join('、')}</small>` : ''}</p>` : '';

    const lvBox = (() => {   // ⑦d：産休・育休・復帰
      const N = C.year * 12 + C.month - 1, v = me.lvs, R = me.lvRec, P = C.preg;
      if (v && N >= v.from && N <= v.to) return `<p class="note" style="margin:0 0 8px;padding:8px 10px;border-radius:8px;background:#fff0f6;color:#a61e4d"><b>${E.lvName(me)}中</b>：${E.nTxt(v.to)}まで（あと${v.to - N + 1}か月）。斡旋・訓練なし。復帰はB2級。能力は休んだ長さに応じて下がり（最長18か月で復帰月90%→翌月95%）、3か月目に100%（F休みの月は戻らない）。今回は休み${v.to - v.from + 1}か月→復帰月${(100 - 10 * Math.min(1, (v.to - v.from + 1) / 18)).toFixed(1)}%</p>`;
      if (R) return `<p class="note" style="margin:0 0 8px;padding:8px 10px;border-radius:8px;background:#fff0f6;color:#a61e4d"><b>復帰${R.st === 0 ? `1か月目：能力${(100 - (R.p ?? 10)).toFixed(1)}%` : `2か月目：能力${(100 - (R.p ?? 10) / 2).toFixed(1)}%`}</b>${R.mo ? `（休み${R.mo}か月）` : ''}　${R.st === 0 ? `来月${(100 - (R.p ?? 10) / 2).toFixed(1)}%・再来月100%` : '来月100%'}に戻る（訓練では戻らない。F休みの月は戻らない）</p>`;
      if (P && !P.div && P.dd) return `<p class="note" style="margin:0 0 8px;padding:8px 10px;border-radius:8px;background:#fff0f6;color:#a61e4d"><b>妊娠${N - P.c + 1}か月</b>：${E.nTxt(P.birth)}に誕生の予定${me.sex === 'm' ? '（誕生月から育休）' : ''}</p>`;
      return ''; })();
    let h = skBan + rkBox + lvBox + rvCmpBox() + `<div class="mecard"><div class="mehead">${cB(me.cls)}<b>${esc(me.name)}</b></div>${skRow(me)}
      <div class="kim"><div><span>今期（${half}）勝率</span><b class="num">${me.per.n ? r2(E.rateOf(me.per)) : '—'}</b></div><div><span>期の順位</span><b class="num">${myRank}<small>／${NR()}</small></b></div>
      <div><span>出走・1着・優出・優勝</span><b class="num">${me.per.n}・${me.per.w1}・${me.per.yu}・${me.per.v}</b></div><div><span>前期勝率</span><b class="num">${me.prev == null ? '—' : r2(me.prev)}</b></div>
      <div><span>今年の獲得賞金</span><b class="num">${fmtM(E.yearPrize(me))}<small>（${moneyRank(0)}位）</small></b></div>
      <div><span>今期の事故率</span><b class="num" style="${E.accBad(me.per) ? 'color:var(--bad)' : E.accPt(me.per) ? 'color:#b86e00' : ''}">${r2(E.accOf(me.per))}<small>（事故点${E.accPt(me.per)}・F${me.per.F || 0}）</small></b></div></div>
      ${me.per.F || E.accBad(me.per) ? (() => { const p = me.per, bad = E.accBad(p), nx = (E.accPt(p) + E.ACC.FL) / (p.n + 1); return `<p class="note" style="margin:0 0 6px;color:${bad ? 'var(--bad)' : '#b86e00'};font-weight:700">${p.F ? `F持ち：今期（${half}）の残りはSG・G1に選ばれない。` : ''}${bad ? '事故率が0.70を超えている：このままだと審査で強制B2（出走を重ねると下がる）' : `もう1回Fを切ると事故率${r2(nx)}で強制B2の線（0.70）${nx > E.ACC_LINE ? 'を超える' : 'の手前'}`}</p>`; })() : ''}
      <div class="abrow">${Object.entries(ABL).map(([k, l]) => `<span>${l}<b>${me.ab[k]}</b></span>`).join('')}<span>性格<b>${Math.round(me.ab.style ?? 50)}</b></span></div>
      ${C.xp ? (() => { const sum = E.XP_KEYS.reduce((t, k) => t + me.ab[k], 0);
        return `<div class="growth"><div class="gh"><b>成長</b><span>能力合計 <b class="num">${sum}</b></span></div>
        <p class="note" style="margin:4px 0">能力は訓練とレースで伸びる（休みの週の訓練・レース間の水面／モーター／ペラ・F休みの訓練所・レースのトップスタート）。</p>
        ${tacBox(me)}${adjBox()}</div>`; })() : ''}
      </div>`;
    // フライング休みの訓練所の結果（翌月の最初に1回だけ出す）
    // 2026-11-24：1回描いたら消えていた（休みの予定を決めると見えなくなる）→ その月の最初のレースまで出し続ける
    const fYM = C.year * 100 + C.month, ridden = !!(C.cur && C.cur.races.some(r => r.res && r.lineup && r.lineup.includes(0)));
    if (C.fTrain && (!C.fTrain.seen || (C.fTrain.seenYM === fYM && !ridden))) {
      const F = C.fTrain; if (!F.seen) F.seenYM = fYM; h += `<div class="trainbox"><b>F休み（${F.month}月）の訓練所：スタート ${F.from} → ${F.to}</b><small>4週の訓練所${F.to > F.from ? `でスタート+${F.to - F.from}` : '（スタートは変わらず）'}</small></div>`; F.seen = true; save();
    }
    // 今月の休み（開催の間の3週間）：1週ずつ過ごし方を選ぶ。開催（前検）の前に済ませる
    const wl = E.weeksLeft(C);
    if (wl > 0 && C.phase === 'meet' && !(C.cur && C.cur.races.some(r => r.res && r.lineup && r.lineup.includes(0)))) h += trainBox(wl);
    else if (C.trainShow && (C.trainLog || []).length) {
      const nm = TW_S, fmt = trFmt;
      h += `<div class="plan trainbox"><div class="ph"><b>今月の休みの結果</b></div>${C.trainLog.map((x, i) => `<div class="pr"><span>${i + 1}週</span><small>${nm[x.kind]}：${fmt(x.out)}</small></div>`).join('')}</div>`;
      C.trainShow = false;
    }
    // 今月のあっせん
    const mm = C.monthMeets.find(x => x.hasPlayer);
    if (C.phase === 'rest' && C.restNote === 'leave') {   // ⑦d：産休・育休
      const v = me.lvs || {};
      h += `<div class="nextcard"><div><div class="t">${C.month}月のあっせん</div><div class="h">${E.lvName(me)}</div><div class="s">${E.nTxt(v.to)}まで斡旋なし（補助の選手が代わりに出場）。ほかの開催は進んでいる。</div><div class="s">休みの間は訓練なし。期末の審査は強制B2。${C.pRestHold ? 'F休みは復帰のあとに回る。' : ''}</div></div><button class="btn primary" id="crLeave">翌月へ</button></div>`;
    } else if (C.phase === 'rest') {
      h += `<div class="nextcard"><div><div class="t">${C.month}月のあっせん</div><div class="h">F休み（30日）</div><div class="s">前月のフライングで今月は斡旋なし。ほかの開催は進んでいる。</div><div class="s">今月は4週間とも訓練所（スタートの訓練）。月の休みの予定（3週間）はなし。結果は翌月のはじめに出る。</div></div><button class="btn primary" id="crRest">翌月へ</button></div>`;
    } else if (mm && !(wl > 0)) {   // 休みの訓練（3週間）を決めている間は前検の窓を出さない
      const meet = C.cur;
      const pos = mm.ids.indexOf(0) + 1;
      h += `<div class="nextcard"><div><div class="t">${C.month}月のあっせん</div><div class="h">${gB(mm.grade)} ${esc(mm.name.replace(/^(SG|G1|G2|G3|一般) /, ''))}</div>
        ${(() => { const L = mm.ids.filter(id => rvOf(id)); return L.length ? `<div class="s" style="font-weight:900;color:#c2255c">ライバルも出場：${L.map(id => esc(racer(id).name)).join('・')}</div>` : ''; })()}
        <div class="s">${mm.days}日間・${mm.ids.length}人　${mm.gp ? (pos <= 18 ? `年間獲得賞金${pos}位でグランプリ出場（${pos <= 6 ? 'トライアル2ndから' : 'トライアル1stから'}）` : `年間獲得賞金${pos}位でグランプリシリーズ出場`) : mm.grade === '一般' ? '一般戦は残りの選手から抽選' : mm.grade === 'SG' && C.sgWhy && C.sgWhy[0] ? `選出理由：${C.sgWhy[0]}` : `前期の成績順で${pos}番目に選出`}</div></div>
        <button class="btn primary" id="crGo" ${wl > 0 ? 'disabled' : ''}>${meet && meet.drawn ? '開催を続ける' : '前検へ（モーター抽選）'}</button></div>`;
    }
    h += monthStrip();
    h += `<div class="sec"><h2>${C.month}月の開催</h2><span>1開催48人×9場</span></div><div class="meets">${C.monthMeets.map(x => `<div class="${x.hasPlayer ? 'me' : ''}">
      <div>${gB(x.grade)} <b>${esc(x.name.replace(/^(SG|G1|G2|G3|一般) /, ''))}</b></div><small>${x.days}日間${x.hasPlayer ? '・あなたが出場' : ''}</small>
      <small>${x.hasPlayer ? (x.playerRes ? `あなた：<b>${x.playerRes.text}</b>` : '開催中') : ''}</small></div>`).join('')}</div>`;
    { const subs = (Array.isArray(C.subIn) ? C.subIn : []).map(id => `${esc(racer(id).name)}（${racer(id).subLv}並み）`);
      const lvI = C.lvIds || [], fI = (C.restIds || []).filter(id => !lvI.includes(id));
      if (lvI.length) h += `<p class="note">今月の産休・育休：${lvI.map(id => esc(racer(id).name)).join('、')}（補助の選手を優先して割り当て）</p>`;
      h += `<p class="note">${fI.length ? `今月のF休み：${fI.map(id => esc(racer(id).name)).join('、')}　→ 補充：${subs.join('、')}が同じ級の代わりに出場` : '今月のF休みはなし（補充選手59人＝A1 14・A2 13・B1 21・B2 11は待機）'}${C.fQueue.length ? `　F休み待ち：${C.fQueue.length}人` : ''}${C.gpSubs && C.gpSubs.length ? `　一般戦の補充（グランプリで抜けた分）：${C.gpSubs.length}人（F休みの補充より優先）` : ''}</p>`; }
    h += `<div id="rkBox">${rankBox(half, arr)}</div>`;
    const ys = C.hist.filter(x => x.year === C.year);
    const histRow = x => `<tr><td class="num">${x.month}月</td><td>${x.grade !== '—' ? gB(x.grade) : ''}</td><td class="nm">${esc(x.name.replace(/^(SG|G1|G2|G3|一般) /, ''))}</td><td style="font-weight:700">${x.res.text}</td><td class="num" style="text-align:right">${x.mRate != null ? x.mRate.toFixed(2) : ''}</td><td><span class="rides">${x.rides.map(r => `<i class="${r.p === 1 ? 'w1' : r.p === 2 ? 'w2' : typeof r.p === 'string' ? 'bad' : ''}">${r.p}</i>`).join('')}</span></td></tr>`;
    if (ys.length) h += `<div class="sec"><h2>${C.year}年目の成績</h2></div><div style="overflow-x:auto"><table class="st">${ys.slice().reverse().map(histRow).join('')}</table></div>`;
    if (C.year > 1) {
      // 過去の年は1年1行にまとめる（直近10年）
      const rowsY = [];
      for (let y = C.year - 1; y >= Math.max(1, C.year - 10); y--) {
        const hy = C.hist.filter(x => x.year === y), rv = C.reviews.filter(v => v.year === y);
        rowsY.push(`<tr><td class="num">${y}年目</td><td>${rv.map(v => cB(v.to)).join(' ')}</td><td class="num">優勝${hy.filter(x => x.res.code === 'V').length}・優出${hy.filter(x => x.res.code === 'V' || x.res.code === 'Y').length}</td><td class="num">${rv.map(v => r2(v.rate)).join('／')}</td></tr>`);
      }
      const tv = C.hist.filter(x => x.res.code === 'V').length, sgv = C.hist.filter(x => x.res.code === 'V' && x.grade === 'SG').length;
      h += `<div class="sec"><h2>過去の年</h2><span>通算 優勝${tv}（SG${sgv}）・${C.hist.length}開催</span></div><div style="overflow-x:auto"><table class="st"><tr><th></th><th>級（前期・後期）</th><th>優勝・優出</th><th>勝率</th></tr>${rowsY.join('')}</table></div>`;
    } else if (C.reviews.length) h += `<div class="sec"><h2>級別の推移</h2></div><table class="st">${C.reviews.map(v => `<tr><td>${v.year}年目 ${v.half}</td><td>${cB(v.from)} → ${cB(v.to)}</td><td class="num">勝率 ${r2(v.rate)}（${v.rank}位）</td><td class="num">優勝${v.v}</td></tr>`).join('')}</table>`;
    h += festLog();
    h += `<div class="cta" style="margin-top:18px"><button class="btn" id="crQuit">キャリアを破棄</button><button class="btn" id="crRv">ライバル</button><button class="btn" id="crNotes">研究ノート</button><button class="btn" id="crSetup">中断してトップへ（保存済み）</button></div>`;
    $('#crBody').innerHTML = h;
    adjBind();
    trainBind();
    rankBind(half, arr);
    $('#crNotes').onclick = () => notesView();
    $('#crRv').onclick = () => rivalView();
    modalNext();
    likeBind();
    const go = $('#crGo'); if (go) go.onclick = () => { if (C.cur && C.cur.drawn) meetHub(); else draw(); };
    const rs = $('#crRest'); if (rs) rs.onclick = () => { E.restMonth(C); save(); hub(); };
    const lb = $('#crLeave'); if (lb) lb.onclick = () => { E.leaveMonth(C); save(); hub(); };
    $('#crSetup').onclick = () => { goTop(); };
    $('#crQuit').onclick = e => { if (!quitArm) { quitArm = true; e.target.textContent = 'もう一度押すと破棄'; return; } C = null; store.set(KEY, null); goTop(); };
    show('#scr-career');
  }


  // ---- ライバル（2026-11-24）----
  const relL = { ahead: ['格上', '#c2255c'], even: ['互角', '#e67700'], behind: ['格下', '#1971c2'] };
  const vsTxt = id => { const e = C.h2h && C.h2h[id]; return e && (e.w + e.l) ? `直接対決 ${e.w}勝${e.l}敗` : '直接対決なし'; };
  function rvCard(id, say) {
    const r = racer(id), P = E.rvDef(r), rel = C.phase === 'grad' ? null : E.rvRel(C, id);
    return `<div class="rvcard" style="--rc:${P.col}"><div class="rh">${cB(r.cls)}<b>${esc(r.name)}</b><small>${r.yomi || P.yomi}</small><span class="sx">${P.sex === 'm' ? '♂ 男性' : '♀ 女性'}</span>${rel ? `<span class="rvb" style="background:${relL[rel][1]}">${relL[rel][0]}</span>` : ''}</div>
      ${skRow(r)}
      <div class="tg"><span>得意戦法 <b>${TACJ[P.ftac]}</b></span><span>性格 <b>${P.per}</b></span><span>成長 <b>${E.RV_TYPE[P.type]}</b></span></div>
      ${P.nisei ? `<div class="gb2"><i style="color:#5f3dc4">家</i> ${P.nisei.neph ? `${esc(P.nisei.house || '')}家の甥姪（${esc(P.nisei.par)}の弟の子）` : P.nisei.dv ? `元のあなたと${esc(P.nisei.par)}の子（離婚で${esc(P.nisei.par)}が引き取った）` : `${esc(P.nisei.par)}の子（二世）`}</div>` : ''}<div class="gb2"><i style="color:#2b8a3e">長所</i> ${P.good}</div><div class="gb2"><i style="color:#c92a2a">短所</i> ${P.bad}</div>
      ${say ? `<div class="rvsay" style="--rc:${P.col}">「${esc(say)}」</div>` : ''}
      ${C.phase !== 'grad' ? `<p class="rvvs">${vsTxt(id)}　通算優勝 ${(C.rvV || {})[id] || 0}</p>` : ''}</div>`;
  }
  // 節ごとの比較表（あなた＋ライバル5人、当期勝率の順）
  function rvCmpTable(cmp) {
    const rows = cmp.rows.slice().sort((a, b) => (a.rank || 999) - (b.rank || 999));
    return `<table class="st rvct"><tr><th></th><th>選手／${cmp.m}月の節</th><th>級</th><th style="text-align:right">勝率</th></tr>
      ${rows.map(x => { const r = racer(x.id), P = rvOf(x.id); return `<tr class="${trC(x.id)}"><td class="r">${x.rank ?? '—'}</td>
        <td style="border-left:4px solid ${P ? P.col : 'transparent'}"><b>${esc(r.name)}</b>${rvS(x.id)}<br><small>${x.res.g && x.res.g !== '—' ? gB(x.res.g) + ' ' : ''}<b>${esc(x.res.text)}</b><br><span class="nw">1着${x.w1}</span>・<span class="nw">優勝${x.v}/${x.vt}</span>・<span class="nw">賞金${fmtMs(x.prize)}</span></small>${(x.ev || []).filter(e => e.sc >= 35).length ? `<br>${x.ev.filter(e => e.sc >= 35).map(e => `<span class="evb ${e.kind}">${e.bd || e.what}</span>`).join('')}` : ''}</td>
        <td>${cB(x.cls)}</td><td class="pt">${x.n ? r2(x.rate) : '—'}</td></tr>`; }).join('')}</table>`;
  }
  // ライバルのひとこと（月末・期末）
  function rvTalkHtml(list, head, like = false) {
    if (!list || !list.length) return '';
    const L = C.love, ok = like && L && E.loveLikeOk(C), liked = like && L && L.like === E.loveYM(C.rvCmp) ? L.likeId : null;
    return `<div class="rvtalk"><div class="th">${head}${like && L ? `<span class="lvhint">${ok ? '♡ イイね！は月に1人だけ' : '今月のイイね！は済み'}</span>` : ''}</div>${list.map(x => {
      const famB = x.fam != null ? ` <span class="lvtag" style="background:${['#fff0f6', '#fff4e6', '#ffe8cc', '#ffc9c9', '#c92a2a'][x.fam]};color:${x.fam >= 4 ? '#fff' : '#a61e4d'}">${['ごきげん', 'ちょっと不満', '不機嫌', '怒っている', '離婚の危機'][x.fam]}</span>` : '';   // ⑦d：結婚相手の機嫌
      if (x.np) return `<div class="rvsay" style="--rc:#d6336c">「${esc(x.text)}」<small>${esc(x.name)}（結婚相手）${famB}</small>
        ${like && L ? `<button class="lvbtn${liked === x.id ? ' on' : ''}" data-like="${x.id}" ${ok ? '' : 'disabled'}>${liked === x.id ? '♥ イイね！済み' : '♡ イイね！'}</button>` : ''}</div>`;   // ⑦d：選手ではない結婚相手
      if (x.ms) return `<div class="rvsay" style="--rc:${x.kidT ? '#d6336c' : '#5f3dc4'}">「${esc(x.text)}」<small>${x.cls ? cB(x.cls) + ' ' : ''}${x.who} ${esc(x.name)}</small></div>`;   // ⑦：師匠のひとこと
      const r = racer(x.id), P = E.rvDef(r);
      return `<div class="rvsay" style="--rc:${P.col}">「${esc(x.text)}${x.love ? `<br><span class="lvline">${esc(x.love)}」</span>` : '」'}<small>${cB(x.to || r.cls)} ${esc(r.name)}${x.from && x.to && x.from !== x.to ? `（${x.from}→${x.to}）` : ''}${like && L ? ` ${lvTag(x.id)}` : ''}${famB}</small>
        ${like && L ? `<button class="lvbtn${liked === x.id ? ' on' : ''}" data-like="${x.id}" ${ok ? '' : 'disabled'}>${liked === x.id ? '♥ イイね！済み' : '♡ イイね！'}</button>` : ''}</div>`; }).join('')}</div>`;
  }
  // ⑥ 好感度の札（ハート＋値＋交際中・婚約・元恋人）
  const LV_KL = { date: '交際中', eng: '婚約中', ex: '元恋人', wed: '夫婦' };
  function lvTag(id) {
    const L = C.love; if (!L) return '';
    const k = E.loveKind(C, id);
    const rw = racer(id) && racer(id).rwed;
    const t = (LV_KL[k] || '') + (rw ? (LV_KL[k] ? ' ' : '') + '既婚' : '');   // 2026-12-03：好感度の値は出さない（関係だけ）
    return t ? `<span class="lvtag ${k}">${t}</span>` : '';
  }
  function likeBind() {
    document.querySelectorAll('[data-like]').forEach(b => b.onclick = () => { if (E.loveLike(C, +b.dataset.like)) { save(); hub(); } });
  }
  // 今月の成績で動いた好感度（全員に同じだけ）
  function loveMonTxt() {
    return '';   // 2026-12-03：好感度の増減は出さない
    const M = C.love && C.love.mon, cmp = C.rvCmp; if (!M || !cmp || M.y !== cmp.y || M.m !== cmp.m) return '';
    const p = []; if (M.w) p.push(`1着${M.w}回 +${M.w}`); if (M.s6) p.push(`6着${M.s6}回 −${M.s6}`); if (M.vb) p.push(`${M.g}優勝 +${M.vb}`);
    return p.length ? `<p class="note" style="margin:6px 0 0">好感度（ライバル全員）：${p.join('・')}</p>` : '';
  }
  function rvCmpBox() {
    const cmp = C.rvCmp; if (!cmp) return '';
    return `<div class="rvcmp"><div class="ch"><b>ライバル比較　${cmp.y}年目 ${cmp.m}月の節を終えて</b><small>順位＝期の勝率順位（${NR()}人中）・優勝＝今期/通算・賞金＝今年　★＝ライバル</small></div>${rvCmpTable(cmp)}${rvTalkHtml(cmp.talk, 'ライバルのひとこと', true)}${loveMonTxt()}</div>`;
  }
  // 同じ開催になったときの意思表明（その月に1回）
  function rvAlertShow() {
    const A = C.rvAlert; if (!A || A.seen || C.phase !== 'meet') return;
    const old = document.querySelector('.rvmodal'); if (old) old.remove();
    const el = document.createElement('div'); el.className = 'rvmodal';
    el.innerHTML = `<div><div class="rvt">⚠ RIVAL ALERT</div><h3>ライバルと同じ開催！</h3><p class="note" style="margin:0 0 4px">${gB(A.grade)} ${esc(A.name.replace(/^(SG|G1|G2|G3|一般) /, ''))}に、${A.lines.length ? `同期のライバル${A.lines.length}人${A.ms ? 'と元師匠' : ''}` : '元師匠'}もあっせんされた。</p>
      ${A.lines.map(x => { const r = racer(x.id), P = E.rvDef(r); return `<div class="rvsay" style="--rc:${P.col}">「${esc(x.text)}」<small>${cB(r.cls)} ${esc(r.name)}（${TACJ[P.ftac]}・${P.per}）　いまの力関係：<b style="color:${relL[x.rel][1]}">${relL[x.rel][0]}</b>　${vsTxt(x.id)}</small></div>`; }).join('')}
      ${A.ms ? (() => { const r = racer(A.ms.id); return `<div class="rvsay" style="--rc:#5f3dc4">「${esc(A.ms.text)}」<small>${cB(r.cls)} 元師匠 ${esc(r.name)}（${TACJ[r.ab.ftac] || '—'}）　いまの力関係：<b style="color:${relL[A.ms.rel][1]}">${relL[A.ms.rel][0]}</b></small></div>`; })() : ''}
      <div class="cta" style="margin:12px 0 0"><button class="btn primary" id="rvOk">受けて立つ</button></div></div>`;
    document.body.appendChild(el);
    el.querySelector('#rvOk').onclick = () => { A.seen = true; save(); el.remove(); };
  }
  // 師匠 → 好感度（交際・プロポーズ）→ ライバルの意思表明 の順に1つずつ
  function modalNext() { if (!msShow() && !loveShow()) rvAlertShow(); }
