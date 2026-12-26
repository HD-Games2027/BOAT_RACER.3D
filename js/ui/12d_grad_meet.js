  // ---- 卒業式（卒業記念のあと1回だけ）：同期のひとこと・デビュー発表 ----
  function gradCerView() {
    const G = C.gradRes, me = racer(0), mei = E.meiOf(me.name), myPl = G.order.indexOf(0);
    $('#crSub').textContent = '養成所　卒業式';
    const plTxt = id => { const i = G.order.indexOf(id); return G.flags[id] ? `優勝戦 ${G.flags[id]}` : `卒業記念 ${i + 1}着`; };
    const say = id => { const P = E.rvDef(racer(id)), L = E.RV_LINES[P.key].grad, i = G.order.indexOf(id), k = i === 0 ? 'win' : i < myPl ? 'above' : 'below'; return L[k].replace(/\{mei\}/g, mei); };
    let h = `<div class="review"><div class="eyebrow">卒業おめでとう</div>
      <div style="font-size:22px;font-weight:900;margin:4px 0">${myPl === 0 ? '卒業記念 優勝！' : `卒業記念 ${myPl + 1}着`}</div>
      <p class="note" style="margin:0">同期6人の最終順位：${G.order.map((id, i) => `<span class="pn">${i + 1}着 ${esc(racer(id).name.split(/[\s　]/)[0])}</span>`).join('・')}</p></div>
      <div class="sec"><h2>同期のひとこと</h2><span>着順と直接対決で変わる</span></div>
      ${E.rvIds(C).map(id => { const r = racer(id), P = E.rvDef(r); return `<div class="rvsay" style="--rc:${P.col}">「${esc(say(id))}」<small>${esc(P.name)}（${plTxt(id)}）　${vsTxt(id)}</small></div>`; }).join('')}
`;
    // デビュー発表
    const mm = C.monthMeets.find(x => x.hasPlayer), rvIn = mm ? mm.ids.filter(id => rvOf(id)) : [];
    const ids = [0, ...E.rvIds(C)].sort((a, b) => (racer(a).regNo || 0) - (racer(b).regNo || 0));
    h += `<div class="sec"><h2>デビュー発表</h2></div>
      <div class="nextcard" style="display:block"><div class="t">登録番号</div><div class="h" style="font-size:30px">${me.regNo || '—'}　${esc(me.name)}</div>
      <div class="s">${cB('B2')} B2級でデビュー</div>
      ${mm ? `<div class="s" style="margin-top:6px">初あっせん：${C.month}月 ${gB(mm.grade)} ${esc(mm.name.replace(/^(SG|G1|G2|G3|一般) /, ''))}（${mm.days}日間）${rvIn.length ? `<br><b style="color:#c2255c">同期のライバルも出場：${rvIn.map(id => esc(racer(id).name)).join('・')}</b>` : ''}</div>` : `<div class="s" style="margin-top:6px">${C.month}月はあっせんなし</div>`}</div>
      <div style="overflow-x:auto"><table class="st"><tr><th>登録番号</th><th>選手</th><th>初あっせん</th></tr>${ids.map(id => { const m2 = C.monthMeets.find(x => x.ids.includes(id)); return `<tr class="${trC(id)}"><td class="num">${racer(id).regNo || '—'}</td><td class="nm" style="white-space:nowrap">${esc(racer(id).name)}${rvS(id)}</td><td style="white-space:nowrap">${m2 ? `${gB(m2.grade)} ${esc(m2.name.replace(/^(SG|G1|G2|G3|一般) /, ''))}` : '—'}</td></tr>`; }).join('')}</table></div>
      <div class="cta" style="margin-top:18px"><button class="btn primary" id="cerGo">デビュー！</button></div>`;
    $('#crBody').innerHTML = h;
    $('#cerGo').onclick = () => { G.cer = true; save(); hub(); window.scrollTo(0, 0); };
    show('#scr-career'); window.scrollTo(0, 0);
  }
  // ---- 入学（授業を終えて能力を決めるまで）：同期が目標を語る。能力を決めると gradView（卒業記念の前）に変わる ----
  const rvSec = f => `<div class="sec"><h2>同期のライバル</h2><span>${(n => `男性${5 - n}人・女性${n}人`)(E.rvIds(C).filter(id => racer(id).sex === 'f').length)}</span></div><div class="rvcards">${f}</div>`;
  function entryView() {
    const mei = E.meiOf(racer(0).name);
    $('#crSub').textContent = '養成所　入学';
    $('#crBody').innerHTML = `<div class="mecard"><div class="mehead"><b>入学おめでとう、${esc(mei)}</b></div>
      <p class="lead" style="margin:6px 0">今日から、同期の5人と一緒に養成所で学ぶ。授業の成績で能力が決まり、最後に6人で卒業記念競走を走って、プロになる。</p></div>
      ${rvSec(E.rvIds(C).map(id => rvCard(id, (E.rvDef(racer(id)).goal || '').replace(/\{mei\}/g, mei))).join(''))}
      <div class="nextcard schrow" style="margin-top:16px"><div><div class="t">${TC}</div><div class="h">養成所の授業</div><div class="s">画面と数値の見方、ピット離れ。スタート・旋回・レースの実技試験と、分野ごとの筆記試験。ここでの成績で能力が決まる。受けなくても先へ進める</div></div><button class="btn primary" id="crSchool">${C.school ? '続きを受ける' : '授業を受ける'}</button></div>
      <div class="cta" style="margin-top:16px"><button class="btn" id="crSetup">中断してトップへ（保存済み）</button><button class="btn" id="crGo">授業を終えて、能力を決める</button></div>`;
    $('#crSetup').onclick = () => goTop();
    $('#crSchool').onclick = () => { schoolView(); window.scrollTo(0, 0); };
    $('#crGo').onclick = () => abView(gradView, gradView);
    show('#scr-career');
  }
  // ---- 卒業記念競走（デビュー前）----
  function gradView() {
    const meet = C.cur;
    if (C.abWait) return entryView();
    $('#crSub').textContent = '養成所　卒業記念競走';
    const ids = meet.ids, Y = meet.races.filter(r => r.kind === '予選');
    let h = `<div class="mecard"><div class="mehead">${gB('卒業')}<b>卒業記念競走</b></div>
      <p class="lead" style="margin:6px 0">養成所の同期6人で、7日間・1日1レースの卒業記念。1〜6日目は予選（全員が1〜6号艇を1回ずつ）、7日目の優勝戦は予選の得点順（1着10・2着8・3着6・4着4・5着2・6着1、不良航法は10点引く）で1号艇から枠が決まる。期の勝率・賞金には入らない。</p></div>
      ${rvSec((C.gradIntro || []).map(x => rvCard(x.id, x.text)).join(''))}
      <div class="sec"><h2>番組（枠番）</h2><span>1〜6日目</span></div><div style="overflow-x:auto"><table class="st gradsch"><tr><th>選手</th>${Y.map(r => `<th>${r.day}日</th>`).join('')}<th>優勝</th></tr>
      ${ids.map(id => `<tr class="${trC(id)}"><td class="nm" style="--rc:${rvOf(id) ? rvOf(id).col : 'transparent'}">${esc(racer(id).name.split(/[\s　]/)[0])}</td>${Y.map(r => `<td class="f">${chip(r.lineup.indexOf(id) + 1)}</td>`).join('')}<td class="f">？</td></tr>`).join('')}</table></div>
      <div class="cta" style="margin-top:16px"><button class="btn" id="crSetup">中断してトップへ（保存済み）</button><button class="btn primary" id="crGo">${meet.drawn ? '競走を続ける' : '前検へ（モーター抽選）'}</button></div>
      <div class="nextcard schrow" style="margin-top:22px"><div><div class="t">${TC}</div><div class="h">授業の復習と練習</div><div class="s">座学の復習と、スタート・ターン・レースの練習ができる。<b>能力はもう決まったので、何度やっても能力には反映しない。</b></div></div><button class="btn" id="crSchool">復習・練習する</button></div>`;
    $('#crBody').innerHTML = h;
    $('#crSetup').onclick = () => goTop();
    $('#crSchool').onclick = () => { schoolView(); window.scrollTo(0, 0); };
    $('#crGo').onclick = () => { if (meet.drawn) meetHub(); else draw(); };
    show('#scr-career');
  }
  // 開催表（卒業記念）：優勝戦・前走・番組と結果・予選順位
  function gradBody(meet, st) {
    let h = '';
    const fin = meet.races.find(r => r.kind === '優勝戦');
    if (fin.lineup) h += `<div class="sec"><h2>優勝戦</h2><span>7日目　予選の得点順に1号艇から</span></div><div class="lineups">${lineupBox(fin, '卒業記念 優勝戦')}</div>${raceTalk(fin, 'post')}`;
    const last = meet.races.filter(r => r.res && !r.res.skip && r !== fin).sort((a, b) => b.day - a.day)[0];
    if (last && !fin.res) h += `<div class="sec"><h2>前走</h2><span>${last.day}日目 予選</span></div><div class="lineups">${lineupBox(last, '予選')}</div>${raceTalk(last, 'post')}`;
    const Y = meet.races.filter(r => r.kind === '予選');
    h += `<div class="sec"><h2>番組と結果</h2><span>丸＝枠番、下＝着順</span></div><div style="overflow-x:auto"><table class="st gradsch"><tr><th>選手</th>${Y.map(r => `<th>${r.day}日</th>`).join('')}</tr>
      ${meet.ids.map(id => `<tr class="${trC(id)}"><td class="nm" style="--rc:${rvOf(id) ? rvOf(id).col : 'transparent'}">${esc(racer(id).name.split(/[\s　]/)[0])}</td>${Y.map(r => { const w = r.lineup.indexOf(id) + 1, f = r.res && r.res.flags[id], pl = r.res ? r.res.order.indexOf(id) : -1; return `<td class="f">${chip(w)}<br><small>${r.res ? (f || (pl + 1) + '着') : ''}</small></td>`; }).join('')}</tr>`).join('')}</table></div>`;
    h += `<div class="sec"><h2>予選順位</h2><span>1着10・2着8・3着6・4着4・5着2・6着1、不良航法−10（F・Lは最後）</span></div>
      <div style="overflow-x:auto"><table class="st"><tr><th></th><th>選手</th><th style="text-align:right">得点率</th><th style="text-align:right">得点</th><th>着順</th></tr>${st.map((s, i) => `<tr class="${trC(s.id)} ${s.out ? 'out' : ''}"><td class="r">${i + 1}</td><td class="nm" style="white-space:nowrap;border-left:4px solid ${rvOf(s.id) ? rvOf(s.id).col : 'transparent'}">${esc(racer(s.id).name)}${s.out ? '　除外' : ''}</td>
        <td class="pt">${s.n ? s.rate.toFixed(2) : '—'}</td><td class="num" style="text-align:right">${s.pts}${KY.foulTxt(s)}</td><td><span class="rides">${s.rides.map(x => `<i class="${x === 1 ? 'w1' : x === 2 ? 'w2' : typeof x === 'string' ? 'bad' : ''}">${x}</i>`).join('')}</span></td></tr>`).join('')}</table></div>`;
    return h;
  }
  // ---- 研究ノート ----
  function notesView() {
    const S = NOTES.stats(), stT = x => x.toFixed(2).replace(/^0/, '');
    const tbl = (t, head, rows) => rows.length ? `<div class="sec"><h2>${t}</h2></div><div style="overflow-x:auto"><table class="st"><tr>${head.map(x => `<th>${x}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map((x, i) => `<td${i ? ' class="num"' : ''}>${x}</td>`).join('')}</tr>`).join('')}</table></div>` : '';
    const grp = (t, l, o, ks) => tbl(t, [l, 'レース', '平均着順', '1着'], ks.filter(k => o[k]).map(k => [k, o[k].n, o[k].avgPl.toFixed(2), `${o[k].w}（${Math.round(o[k].w / o[k].n * 100)}%）`]));
    $('#crSub').textContent = `研究ノート　実走 ${S.n}レース`;
    let h = '<p class="lead">あなたが自分で走ったレースを集計（「結果だけ」は除く）。完走できなかったレースは6.5着として平均に入れる。</p>';
    if (S.n < 3) h += '<p class="note">まだ記録が少ない（3レース以上で表示）。</p>';
    else {
      h += grp('コース別の成績', 'コース', S.course, ['1', '2', '3', '4', '5', '6']) + grp('スタート', 'ST', S.stB, NOTES.STB) + grp('風', '風', S.wind, ['無風', '追い風', '向かい風', '横風', '安定板']) + grp('チルト', '角度', S.tilt, Object.keys(S.tilt).sort((a, b) => parseFloat(a.replace('−', '-')) - parseFloat(b.replace('−', '-'))))
        + tbl('1着のときの決まり手', ['決まり手', '回数'], Object.entries(S.kim).sort((a, b) => b[1] - a[1]))
        + tbl('最近のレース', ['', 'コース', 'ST', 'タイム', '着'], NOTES.list().slice(-10).reverse().map(n => [`${n.y}年${n.m}月 ${n.kind}`, n.course, n.flag === 'F' || n.flag === 'L' || n.st == null ? n.flag || '—' : stT(n.st), n.time ? clkT(n.time) : '—', n.place || n.flag || '—']));
    }
    h += `<div class="cta" style="margin-top:18px"><button class="btn" id="ntReset">ノートをリセット</button><button class="btn primary" id="ntBack">キャリア表へ</button></div>`;
    $('#crBody').innerHTML = h;
    $('#ntBack').onclick = () => hub();
    { let arm = false; $('#ntReset').onclick = e => { if (!arm) { arm = true; e.target.textContent = 'もう一度押すとリセット'; return; } NOTES.reset(); notesView(); }; }
    show('#scr-career'); window.scrollTo(0, 0);
  }

  // ---- 前検（モーター抽選） ----
  function draw() {
    const meet = C.cur, seeds = meet.gp ? meet.gpIds.slice(0, 6) : [], isSeed = seeds.includes(0);
    const inFirst = meet.gp && meet.gpIds.slice(6).includes(0);
    const ids = meet.gp ? (isSeed ? seeds : inFirst ? meet.gpIds.slice(6) : meet.ids.filter(id => !meet.gpIds.includes(id))) : meet.ids;
    const pool = ids.map(id => meet.motors[id]);
    const lead = meet.grad ? '養成所の6機から1機を引きます。卒業記念の7日間はこのモーターで走ります。' : meet.gp ? (isSeed ? `賞金ベスト6（トライアル2ndから出場）は、2連対率上位の6機から1機を引きます。初日・2日目はレースがないので、まるごと調整に使えます。` : inFirst ? `トライアル1stの12人は、2連対率7〜18位の12機から1機を引きます。この開催の${meet.days}日間はこのモーターで走ります。` : `グランプリに回る上位18機を除いた${ids.length}機から1機を引きます。この開催の${meet.days}日間はこのモーターで走ります。`) : `全48機から1機を引きます。この開催の${meet.days}日間はこのモーターで走ります。`;
    openDraw({ title: '前検日　モーター抽選', sub: meet.grad ? '養成所　卒業記念競走' : `${C.year}年目 ${C.month}月　${meet.gp && !meet.gpIds.includes(0) ? meet.serName : meet.name}`, lead,
      pool, onDraw: i => { takeMotor(meet, ids[i]); save(); },
      evalOf: i => {
        const ev = E.motorEval(C, meet, ids[i]); if (!ev) return null;
        const tp = `<div><span>型</span><b>${motType(meet.motors[ids[i]].motor)}</b></div>`;   // 2026-12-03：数値は出さない
        if (ev.kind === 'rate') return { grade: ev.grade, html: tp };
        return { grade: mGrade(ev.sum0), html: `<div><span>未使用</span><b>当初評価</b></div>${tp}` };
      },
      nextLabel: '開催へ', next: meetHub, back: hub });
  }

  // ---- 開催表 ----
  const DAYL_GP = ['1st・予選', '1st・予選', '2nd・予選', '2nd・予選', '2nd・準優', '優勝戦'];
  const DAYL = { 7: ['予選', '予選', '予選', '予選', '予選', '予選', '優勝戦'], 4: ['予選', '予選', '予選・準優', '優勝戦'], 5: ['初日・ドリーム', '予選', '予選', '予選・準優', '優勝戦'], 6: ['初日・ドリーム', '予選', '予選', '予選', '準優勝戦', '優勝戦'] };
  // 結果が出ていれば着順で並べる（事故・欠場は最後）。番号の丸は枠番
  function luBox(race, title, rOf, tagOf) {
    const res = race.res;
    let rows = race.lineup.map((id, i) => ({ id, w: i + 1 }));
    if (res && !res.skip) rows.sort((a, b) => { const pa = res.order.indexOf(a.id), pb = res.order.indexOf(b.id); return (pa < 0 ? 9 : pa) - (pb < 0 ? 9 : pb) || a.w - b.w; });
    return `<div class="lu"><h3>${title}<span>${race.day}日目 ${race.rno}R</span></h3><ol>${rows.map(({ id, w }) => {
      const r = rOf(id); let tag = '';
      if (res) { const pl = res.order.indexOf(id); tag = pl >= 0 ? `${pl + 1}着` : (res.flags[id] || ''); }
      return `<li class="${id === 0 ? 'me' : ''}">${chip(w)}<span>${esc(r.name)}${tagOf(id)}</span><em>${cB(r.cls)} ${tag}</em></li>`;
    }).join('')}</ol></div>`;
  }
  const lineupBox = (race, title) => luBox(race, title, racer, rvB);
  // ---- 毎月の能力調整（その月のあなたの最初のレースまで）----
  let adjOpen = false, adjSnap = null;
  function adjAllowed() {
    if (C.phase === 'rest') return true;
    if (C.phase !== 'meet' || !C.cur) return false;
    return !C.cur.races.some(r => r.res && r.lineup && r.lineup.includes(0));
  }
  // 訓練の結果の表記：経験値の分と、上がった分
  // 2026-12-03：経験値は出さない。上がった能力だけ
  const trFmt = o => { if (!o) return '変化なし'; const u = Object.entries(o).filter(([k, d]) => ABL[k] && typeof d === 'number' && d); return u.length ? u.map(([k, d]) => `${ABL[k]}${d > 0 ? '+' : ''}${d}`).join('・') : '変化なし'; };
  // 今月の休み（3週間）の過ごし方：残りの週を一覧で選んで、まとめて決める
  let trainSel = null;
  const TW_S = { start: '訓練所', stam: '体力', prop: 'ペラ', maint: 'モーター', bal: 'バランス' };   // 休みの週のボタン（短い表記）
  function trainBox(wl) {
    const log = C.trainLog || [], done = log.length;
    const opt = [['start', '訓練所', 'スタート'], ['stam', 'カラダづくり', 'スタミナ'], ['prop', 'ペラ理論学習', 'ペラ（座学）'], ['maint', 'モーター調整学習', 'モーター（座学）'], ['bal', 'バランス', 'スタミナ・ペラ・モーターを少しずつ']];
    const fmt = trFmt;
    const MW = E.msWeeks(C);   // 師匠の方針（3週）
    const FO = E.msForced(C);   // ⑤ 強制の月
    if (!trainSel || trainSel.length !== wl || FO) trainSel = Array.from({ length: wl }, (_, i) => (MW && MW.weeks[done + i]) || 'stam');
    return `<div class="plan trainbox"><div class="ph"><b>今月の休みの予定（3週間）</b><small>週ごとに選んで「この予定で過ごす」で決める。訓練所＝スタート・体力＝スタミナ・ペラ／モーター＝座学・バランス＝スタミナ・ペラ・モーターを少しずつ</small></div>
      ${MW ? `<div class="msbox"><div class="msh">師匠 ${esc(E.msR(C).name)}の方針（${MW.weeks.map(k => TW_S[k]).join('→')}）</div><p>「${esc(MW.text)}」</p><small>「師」の付いた過ごし方が方針。方針どおりの週は伸びやすい${FO ? '　<b style="color:#c92a2a">今月は強制（方針のとおりになる）</b>' : ''}</small></div>` : ''}
      ${log.map((x, i) => `<div class="pr"><span>${i + 1}週</span><small>${TW_S[x.kind]}：${fmt(x.out)}${x.out && x.out._ms ? '　<b style="color:#5f3dc4">師</b>' : ''}</small></div>`).join('')}
      ${trainSel.map((v, i) => `<div class="pr"><span>${done + i + 1}週</span><div class="seg seg5">${opt.map(([k]) => `<button type="button" data-tw="${i}" data-k="${k}" class="${v === k ? 'on' : ''} ${MW && MW.weeks[done + i] === k ? 'msr' : ''}" ${FO && v !== k ? 'disabled' : ''}>${TW_S[k]}</button>`).join('')}</div></div>`).join('')}
      ${(() => { const mm = C.monthMeets.find(x => x.hasPlayer); return mm ? `<div class="pr race"><span>4週</span><b>開催　${esc(mm.name.replace(/^(SG|G1|G2|G3|一般) /, ''))}（${mm.days}日間）</b></div>` : ''; })()}
      <div class="pall pall-day" ${FO ? 'style="display:none"' : ''}><div class="plh">まとめて設定<small>残りの週を全部同じにする</small></div><div class="plb plb5">${opt.map(([k]) => `<button class="btn" data-twall="${k}">${TW_S[k]}</button>`).join('')}</div>${MW ? `<div class="plb" style="margin-top:6px"><button class="btn" data-twms="1" style="color:#5f3dc4;font-weight:900">師匠の方針にする</button></div>` : ''}</div>
      <div class="cta" style="margin:8px 0 0"><button class="btn primary" id="twGo">この予定で過ごす</button></div></div>`;
  }
  function trainBind() {
    document.querySelectorAll('[data-tw]').forEach(el => el.onclick = () => { trainSel[+el.dataset.tw] = el.dataset.k; el.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === el)); });
    document.querySelectorAll('[data-twall]').forEach(el => el.onclick = () => { if (E.msForced(C)) return; trainSel = trainSel.map(() => el.dataset.twall); keepScroll(hub); });
    document.querySelectorAll('[data-twms]').forEach(el => el.onclick = () => { const MW = E.msWeeks(C), done = (C.trainLog || []).length; if (MW) trainSel = trainSel.map((v, i) => MW.weeks[done + i] || v); keepScroll(hub); });
    const g = $('#twGo'); if (g) g.onclick = () => { for (const k of trainSel) E.trainStep(C, k); trainSel = null; save(); C.trainShow = true; keepScroll(hub); };
  }
  function adjBox() {
    // 能力ポイントは新しくはもらえない（2026-11-21：経験値制）。前からたまっている分があるときだけ出す
    const I = E.adjInfo(C), me = racer(0), pts = I.bonus + I.rank;
    if (!pts && !adjOpen) return '';
    if (!adjAllowed()) return `<p class="note" style="margin:8px 0 0">残っている能力ポイント（${pts}点）は、その月の最初のレースの前に使える。</p>`;
    if (!adjOpen) return `<div class="adjbar"><span>残っている能力ポイント：${pts}点</span><button class="btn" id="adjOpen" ${pts ? '' : 'disabled'}>能力を上げる</button></div>`;
    return `<div class="adj"><div class="ah"><b>能力ポイントを使う</b><span>残り <b class="num">${pts}</b>点</span></div>
      ${E.XP_KEYS.map(k => `<div class="ar"><span>${ABL[k]}</span><b class="num">${me.ab[k]}</b><button data-k="${k}" data-d="1" ${me.ab[k] >= 100 || !pts ? 'disabled' : ''}>＋</button></div>`).join('')}
      <p class="note" style="margin:6px 0">能力ポイントは新しくはもらえない（成長は訓練とレース）。前からたまっている分だけ、どの能力にも1点ずつ、100まで使える。上げた能力は下げられない。</p>
      <div class="cta" style="margin:0"><button class="btn" id="adjCancel">元に戻す</button><button class="btn primary" id="adjDone">決定</button></div></div>`;
  }
  // 調整中は画面を描き直しても、スクロール位置を保つ
  function keepScroll(fn) { const y = window.scrollY; fn(); window.scrollTo(0, y); }
  function adjBind() {
    const o = $('#adjOpen'); if (o) o.onclick = () => { adjOpen = true; adjSnap = JSON.stringify({ ab: racer(0).ab, xp: C.xp, free: C.freePts || 0, bonus: C.bonusPts || 0, rank: C.rankPts || 0 }); keepScroll(hub); };
    document.querySelectorAll('.adj .ar button').forEach(b => b.onclick = () => { if (E.adjStep(C, b.dataset.k, +b.dataset.d)) keepScroll(hub); });
    const c = $('#adjCancel'); if (c) c.onclick = () => { if (adjSnap) { const S = JSON.parse(adjSnap); Object.assign(racer(0).ab, S.ab); C.xp = S.xp; C.freePts = S.free; C.bonusPts = S.bonus; C.rankPts = S.rank || 0; } adjOpen = false; adjSnap = null; keepScroll(hub); };
    const d = $('#adjDone'); if (d) d.onclick = () => { adjOpen = false; adjSnap = null; save(); keepScroll(hub); };
  }
  // ---- 節の分析（節が終わったとき）----
  function meetReport(meet) {
    const mine = meet.races.filter(r => r.lineup && r.lineup.includes(0) && r.res && !r.res.skip);
    const pl = mine.map(r => { const f = r.res.flags[0]; return f ? f : r.res.order.indexOf(0) + 1; });
    const fin = pl.filter(x => typeof x === 'number'), cnt = k => fin.filter(x => x === k).length;
    const notes = NOTES.list().filter(n => n.y === C.year && n.m === C.month && n.grade === meet.grade);
    const sts = notes.filter(n => n.st != null && !n.flag).map(n => n.st);
    const byC = {}; notes.forEach(n => { const e = byC[n.course] = byC[n.course] || { n: 0, w: 0, pl: 0 }; e.n++; if (n.place) { e.pl += n.place; if (n.place === 1) e.w++; } else e.pl += 6.5; });
    let h = `<div class="mrep"><div class="sec" style="margin-top:6px"><h2>節の分析</h2><span>${mine.length}走（実際に走った${notes.length}走は詳しく集計）</span></div>
      <div class="kim"><div><span>着順</span>${rides(pl)}</div></div>
      <div class="kim"><div><span>1着・2着・3着</span><b class="num">${cnt(1)}・${cnt(2)}・${cnt(3)}</b></div><div><span>1着率</span><b class="num">${fin.length ? Math.round(cnt(1) / pl.length * 100) : 0}%</b></div>
      <div><span>平均着順</span><b class="num">${fin.length ? (fin.reduce((a, b) => a + b, 0) / fin.length).toFixed(2) : '—'}</b></div><div><span>平均ST</span><b class="num">${sts.length ? (sts.reduce((a, b) => a + b, 0) / sts.length).toFixed(2).replace(/^0/, '') : '—'}</b></div>
      <div><span>ST .10以内</span><b class="num">${sts.filter(x => Math.round(x * 100) <= 10).length}/${sts.length}</b></div><div><span>不良航法</span><b class="num">${notes.filter(n => n.foul).length}</b></div></div>`;
    const cs = Object.keys(byC).sort();
    if (cs.length) h += `<div style="overflow-x:auto"><table class="st"><tr><th>コース</th><th style="text-align:right">走</th><th style="text-align:right">1着</th><th style="text-align:right">平均着順</th></tr>${cs.map(c => `<tr><td>${c}</td><td class="num" style="text-align:right">${byC[c].n}</td><td class="num" style="text-align:right">${byC[c].w}</td><td class="num" style="text-align:right">${(byC[c].pl / byC[c].n).toFixed(2)}</td></tr>`).join('')}</table></div>`;
    // 能力の変化
    if (meet.ab0 && C.xp) {
      const me = racer(0);
      h += `<div class="sec"><h2>能力の変化</h2><span>${meet.snapLate ? '節の途中から記録' : '節の前と比べた変化'}</span></div>
        <div style="overflow-x:auto"><table class="st"><tr><th>能力</th><th style="text-align:right">節の前</th><th style="text-align:right">いま</th></tr>
        ${E.XP_KEYS.map(k => { const d = me.ab[k] - meet.ab0[k]; return `<tr><td>${ABL[k]}</td><td class="num" style="text-align:right">${meet.ab0[k]}</td><td class="num" style="text-align:right;font-weight:900;${d > 0 ? 'color:#c2410c' : ''}">${me.ab[k]}${d > 0 ? ` (+${d})` : ''}</td></tr>`; }).join('')}
        </table></div>
        <p class="note" style="margin:6px 0">能力合計 ${E.XP_KEYS.reduce((t, k) => t + me.ab[k], 0)}　技：${KY.learnOf(me.ab).map(k => KY.SKILL_L[k]).join('・') || 'なし'}</p>`;
    }
    return h + '</div>';
  }

