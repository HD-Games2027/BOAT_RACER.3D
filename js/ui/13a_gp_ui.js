  // 得点率の表：L＝並べる成績、st＝全員の順位表（順位と、cut 番目の区切り線のため）、note(x)＝名前のあとに付ける印
  const rateTab = (L, st, cut, note) => `<div style="overflow-x:auto"><table class="st"><tr><th></th><th>選手</th><th>級</th><th style="text-align:right">得点率</th><th style="text-align:right">得点</th><th>着順</th></tr>${L.map(x => { const r = racer(x.id), i = st.indexOf(x);
    return `<tr class="${trC(x.id)} ${i === cut ? 'cut' : ''} ${x.out ? 'out' : ''}"><td class="r">${i + 1}</td><td class="nm">${esc(r.name)}${rvS(x.id)}${note(x)}${x.out ? '　除外' : ''}</td><td>${cB(r.isSub && C.cur.gp ? r.subLv : r.cls)}</td>
      <td class="pt">${x.n ? x.rate.toFixed(2) : '—'}</td><td class="num" style="text-align:right">${x.pts}${KY.foulTxt(x)}</td><td>${rides(x.rides, x.dream)}</td></tr>`; }).join('')}</table></div>`;
  // ---- グランプリ（12月）の開催表：トライアル・シリーズ ----
  function gpBody(meet, st) {
    let h = '';
    const last = meet.races.filter(r => r.res && !r.res.skip && r.lineup && r.lineup.includes(0)).sort((a, b) => (b.day - a.day) || (b.rno - a.rno))[0];
    if (last) h += `<div class="sec"><h2>前走</h2><span>${last.kind}</span></div><div class="lineups">${lineupBox(last, last.kind)}</div>${raceTalk(last, 'post')}`;
    const gf = E.gpFin(meet, 'gp'), jun = meet.races.find(r => r.kind === '順位決定戦'), sf = E.gpFin(meet, 'ser');
    if (gf.lineup && gf.lineup.length) h += `<div class="sec"><h2>グランプリ優勝戦</h2><span>トライアル2ndの得点率1〜6位（枠番は得点率順）　優勝 1億円</span></div><div class="lineups">${lineupBox(gf, 'グランプリ優勝戦')}${jun.lineup && jun.lineup.length ? lineupBox(jun, '順位決定戦') : ''}</div>`;
    const tTable = (kind, cut, note) => {
      const s = E.gpStand(meet, kind);
      return `<div class="sec"><h2>${kind}</h2><span>${note}</span></div>${rateTab(s, s, cut - 1, x => `<small style="color:var(--muted)">　賞金${meet.gpIds.indexOf(x.id) + 1}位</small>`)}`;
    };
    if (meet.s2Ids) h += tTable('トライアル2nd', 6, '3〜5日目 11R・12R（1人3走）　上位6人が優勝戦・7〜12位は順位決定戦');
    h += tTable('トライアル1st', 6, '初日・2日目 11R・12R（賞金7〜18位、1人2走）　上位6人が2ndへ・7〜12位は3日目からシリーズへ');
    if (!meet.s2Ids) h += `<p class="note" style="margin:6px 0 0">トライアル2ndから出場（賞金1〜6位、2連対率上位6機を抽選）：${meet.gpIds.slice(0, 6).map((id, i) => `${i + 1}位 ${esc(racer(id).name)}`).join('・')}</p>`;
    // シリーズ
    const semis = meet.races.filter(r => r.kind === '準優勝戦');
    if (sf.lineup && sf.lineup.length) h += `<div class="sec"><h2>シリーズ優勝戦</h2><span>最終日11R　勝率点：1〜3着+1・4〜6着+2</span></div><div class="lineups">${lineupBox(sf, 'シリーズ優勝戦')}</div>`;
    if (semis[0].lineup) h += `<div class="sec"><h2>シリーズ準優勝戦</h2><span>各レース2着までが優勝戦へ</span></div><div class="lineups">${semis.slice().reverse().map(r => lineupBox(r, '準優勝戦')).join('')}</div>`;
    const cutAt = (() => { let k = 0; for (let i = 0; i < st.length; i++) if (!st[i].out && ++k === 18) return i; return -1; })();
    const nShow = Math.max(24, cutAt + 4), rows = st.slice(0, nShow); st.forEach((x, i) => { if (i >= nShow && (x.id === 0 || rvOf(x.id))) rows.push(x); });
    h += `<div class="sec"><h2>シリーズ予選順位</h2><span>${(meet.subs || []).length ? `賞金19位以下の${meet.ser0.length - meet.subs.length}人＋補充${meet.subs.length}人` : `賞金19〜${18 + meet.ser0.length}位の${meet.ser0.length}人`}、3日目から1st敗退の6人が加わる　上位18名が準優勝戦へ（F・Lは賞典除外）</span></div>
      ${rateTab(rows, st, cutAt, x => (meet.lose1 && meet.lose1.includes(x.id) ? '<small style="color:var(--muted)">　1st敗退</small>' : '') + (x.sub ? '<small style="color:var(--muted)">　補充</small>' : ''))}
      <p class="note" style="margin:6px 0 0">トライアル・シリーズ予選の得点：1着10・2着8・3着6・4着4・5着2・6着1、不良航法は10点引く。期の勝率に入る点（SG）：${E.RATE_PTS.SG.map((x, k) => `${k + 1}着${x}`).join('・')}、優勝戦は1〜3着+1・4〜6着+2。</p>`;
    return h;
  }
  function meetHub() {
    const meet = C.cur; if (!meet) return hub();
    if (!meet.ab0) { E.snapMeet(C, meet); meet.snapLate = true; }
    const next = E.advance(C, meet); E.festScan(C, meet); save();   // 節目のイベント（10i・12f）を見つける。見せるのは開催表を出したあと
    const st = E.standings(meet), meIdx = st.findIndex(s => s.id === 0), me = st[meIdx];
    const curDay = next ? next.day : meet.days;
    const mName = meet.gp ? (meet.gpIds.includes(0) && !(meet.lose1 && meet.lose1.includes(0)) ? meet.name : meet.serName) : meet.name;
    $('#srSub').innerHTML = meet.grad ? `養成所　${gB('卒業')} 卒業記念競走　7日間（1日1レース）` : `${C.year}年目 ${C.month}月　${gB(meet.grade)} ${esc(mName.replace(/^(SG|G1|G2|G3|一般) /, ''))}　${VN.tag(meet.venue, meet.nt)}　${meet.days}日間`;
    $('#srDays').style.gridTemplateColumns = `repeat(${meet.days}, minmax(0, 1fr))`;
    $('#srDays').innerHTML = (meet.gp ? DAYL_GP : DAYL[meet.days]).map((l, i) => { const d = i + 1; return `<div class="${d === curDay && !meet.done ? 'now' : d < curDay || meet.done ? 'done' : ''}"><b>${meet.days > 6 ? d + '日' : d + '日目'}</b><span>${l}</span></div>`; }).join('');
    // 当日の予定表（訓練の枠を選ぶ）：前の出場の日〜次の出場の日のうち、まだ反映していない枠がある日
    const KN = { water: '水面に出る', rest: '休養', motor: 'モーター調整', prop: 'ペラ調整' };
    const KS = { water: '水面', motor: 'モーター', prop: 'ペラ', rest: '休養' }, SEG = ['water', 'motor', 'prop', 'rest'];   // ボタンの表記と並び
    // 2026-12-03：経験値・機力の数値は出さない（上向き／下向き と、上がった能力だけ）
    const udT = d => d > 0 ? '上向き' : d < 0 ? '下向き' : '変わらず';
    const resTxt = o => (o.kind === 'water' ? `ターンの訓練${o.up ? `（ターン↑）` : ''}` : o.kind === 'rest' ? '回復' : o.kind === 'motor' ? `機力${udT(o.d)}${o.up ? `（整備↑）` : ''}` : `ペラ：${E.PR_L[o.dir] || ''}${o.d > 0 ? 'へ寄った' : o.d < 0 ? 'と逆に振れた' : 'は変わらず'}${o.up ? `（ペラ↑）` : ''}`) + (o.ms ? '　<b style="color:#5f3dc4">師</b>' : '');
    const pdir = meet.pdir || E.prDirOf(racer(0).ab.ftac), prNow = E.peraOf(meet, 0), M0 = meet.motors[0];
    // ペラ（2026-11-25）：目立つ枠で。方向はレース間の「ペラ調整」で寄せる向き（ペラはモーターに付いた1枚）
    const prBox = () => `<div class="prbox"><div class="prh">モーター・ペラ<small>${M0 ? M0.motorNo + '号機' : ''}</small></div>
      <div class="prl">ペラを叩く</div><div class="seg prseg">${E.PR_K.map(k => `<button class="${pdir === k ? 'on' : ''}" aria-pressed="${pdir === k}" data-pdir="${k}">${E.PR_L[k]}</button>`).join('')}</div>
      <div class="prnow">${M0 ? (() => { const tk = M0.tuneK || {}, t = ['burst', 'start', 'power'].reduce((a, k) => a + (tk[k] || 0), 0);   // 2026-12-03：モーターの状況（型だけ・数値なし）
        // 1203-166：抽選画面と同じ表記（評価＝2月以降は実際の勝率の順位・未使用と1月は抽選時の機力、型＝抽選時＝開催前の機力 m0）。調整で型が変わったら「いまは〜」を添える
        const mb = M0.m0 || M0.motor, ev = E.motorEval(C, meet, 0), g = ev ? (ev.kind === 'rate' ? ev.grade : mGrade(ev.sum0)) : mGrade(mSum(mb));
        const ty0 = motType(mb), ty1 = motType(M0.motor);
        return `<span class="${t > 0 ? 'up' : t < 0 ? 'dn' : ''}"><b>いまのモーター</b>${g[0]}・${ty0}<small>${t > 0 ? '調整で上向き' : t < 0 ? '調整で下向き' : '調整なし'}${ty1 !== ty0 ? `・いまは${ty1}` : ''}</small></span>`; })() : ''}<span><b>いまのペラ</b>${peraType(prNow)}${M0 && E.peraRoom(M0, pdir) <= 0 ? '<small>この方向はもう寄せられない</small>' : ''}</span></div>
      <small>レース間に「モーター」を選ぶと整備する。上向く分はパワー（全体）が中心で、出足・伸びはそのモーターの素性に沿って伸びる（型は大きく変わらない）。うまくいくかは整備の腕しだい。悪いモーターほど伸びしろがあり、良いモーターほど手を入れると崩れやすい（「いいモーターは触るな」）。整備の結果は次の節にも残るが、使ううちに少しずつ元へ戻る<br>「ペラ」を選ぶと、この方向へ1回叩く（うまくいかず逆に振れることもある）。出足と伸びは逆に動く。寄せられる幅には限りがあり、次の節に引き継ぐ（1月に中間へ戻る）</small></div>`;
    const planDays = [];
    // 当日の予定は朝イチ（その日のあなたの最初のレースの前）だけ表示する。その日に1走でも走ったら出さない（選んだ予定はそのまま反映される）
    const ranToday = next && meet.races.some(r => r.day === next.day && r.res && r.lineup && r.lineup.includes(0));
    if (next && !ranToday && !meet.grad) {
      // グランプリの賞金1〜6位：初日・2日目はレースなし。3日目の朝に、まだ反映していない初日・2日目の間もまとめて選べる
      if (meet.gp && meet.gpIds.slice(0, 6).includes(0) && next.day === 3) for (const d of [1, 2]) if (E.daySlots(meet, d).some(x => !(meet.slotRes && meet.slotRes[d + '-' + x.rno]))) planDays.push(d);
      planDays.push(next.day);
    }   // その日の朝から、その日1日分だけ（準優・優勝戦の日は、組み合わせが決まってから）
    const planHtml = planDays.map(d => {
      const sl = E.daySlots(meet, d), ds = E.dayStam(C, meet, d), meR = r => meet.races.find(x => x.day === d && x.rno === r), rows = [];
      const MA = E.msOn(C) ? E.msDay(C, meet, d) : null, msk = r => MA ? E.msSlot(meet, d, r) : null;   // 師匠の方針
      for (let r = 1; r <= 12; r++) {
        const rr = meR(r), mine = rr && rr.lineup && rr.lineup.includes(0);
        rows.push(mine ? `<div class="pr race"><span>${r}R</span><b>出場　${rr.kind}・${rr.lineup.indexOf(0) + 1}号艇${rr.res ? `　${rr.res.flags[0] || (rr.res.order.indexOf(0) + 1) + '着'}` : ''}</b></div>` : `<div class="pr off"><span>${r}R</span><small>出場なし</small></div>`);
        if (r === 12) break;
        const x = sl[r - 1], k = d + '-' + r, done = meet.slotRes && meet.slotRes[k], e = ds[r - 1], lab = `<span class="gap">${r}〜${r + 1}R間<small class="stv">体力${Math.round(e.v)}</small></span>`;
        if (x.type === 'prep') rows.push(`<div class="pr gp prep">${lab}<small>準備・片付け</small></div>`);
        else if (done) rows.push(`<div class="pr gp">${lab}<small>${KN[done.kind]}：${resTxt(done)}</small></div>`);
        else rows.push(`<div class="pr gp">${lab}<div class="seg">${SEG.map(t => { const off = t === 'water' && !e.canWater; const lk = meet.msF && msk(r) && msk(r) !== t; return `<button class="${e.kind === t ? 'on' : ''} ${msk(r) === t ? 'msr' : ''}" ${off ? 'disabled title="体力が足りない（水面は5使う）"' : lk ? 'disabled title="今月は師匠の方針に固定"' : `data-seg="${k}:${t}"`}>${KS[t]}</button>`; }).join('')}</div></div>`);
      }
      return `<div class="plan"><div class="ph"><b>${d}日目の予定</b><small>レースとレースの間に訓練する（出場の直前・直後の間は準備・片付け：スタミナ上限の5%回復）。1つの間で1回効く：水面に出る＝ターンの訓練（体力を使う）／休養＝体力の回復／モーター調整＝整備する（素性に沿って上向く。良いモーターは崩れることもある。次の節にも残る）／ペラ調整＝選んだ方向（出足・伸び・回り足）へ寄せる（下の「ペラを叩く方向」）</small></div>
        ${MA ? `<div class="msbox"><div class="msh">${meet.ids.includes(E.msR(C).id) ? '' : '出発前に聞いた、'}師匠 ${esc(E.msR(C).name)}の方針（${MA.sum}${MA.pdir ? `・ペラは${E.PR_L[MA.pdir]}へ` : ''}）</div><p>「${esc(MA.text)}」</p><small>「師」の付いた行動が方針。方針どおりの間は伸びやすい。${MA.tgt ? `出場の前は体力${MA.tgt}以上に戻す（レース1回でおよそ30使う）` : ''}${meet.msF ? '　<b style="color:#c92a2a">今月は強制（方針のとおりになる）</b>' : ''}</small></div>` : ''}
        ${prBox()}
        ${rows.join('')}
        <div class="pall pall-day"><div class="plh">まとめて設定<small>この日の訓練の間を全部同じにする</small></div><div class="plb">${meet.msF ? '' : SEG.map(t => `<button class="btn" data-all="${d}:${t}">${KS[t]}</button>`).join('')}${MA ? `<button class="btn" data-msall="${d}" style="color:#5f3dc4;font-weight:900">師匠の方針</button>` : ''}</div></div></div>`;
    }).join('');
    if (next) {
      const pos = next.lineup.indexOf(0) + 1, c = meet.conds[next.day - 1];
      const rvIn = next.lineup.filter(id => rvOf(id));
      $('#srNext').innerHTML = `<div class="nextcard"><div><div class="t">あなたの次のレース</div><div class="h">${next.day}日目 ${meet.grad ? '' : next.rno + 'R '}${next.kind}</div>
        <div class="s">${meet.venue == null ? '' : VN.race({ v: meet.venue, month: C.month, rno: next.rno, nt: meet.nt }).time + '発走　'}${pos}号艇　${VN.wx(c.weather, meet.venue == null ? 0 : C.month)}・${c.ws ? dirLbl[c.dir] + c.ws + 'm' : '無風'}・波${c.wave}cm${VN.seaT(VN.sea(meet.venue, meet.conds, next.day))}</div>${rvIn.length && !meet.grad ? `<div class="s" style="font-weight:900;color:#c2255c">ライバル対決：${rvIn.map(id => `${next.lineup.indexOf(id) + 1}号艇 ${esc(racer(id).name)}`).join('・')}</div>` : ''}</div>
        </div>${planHtml}<div class="cta" style="margin:8px 0 0"><button class="btn primary" id="crPlay">出走表へ</button></div>`;   // 当日の予定は出走表へのボタンの上
      $('#crPlay').onclick = () => { if (!meet.grad) E.applyPlan(C, meet, next.day, next.rno); save(); play(next); };
      bindPlan(meet);
      document.querySelectorAll('[data-msall]').forEach(el => el.onclick = () => { const d = +el.dataset.msall; E.daySlots(meet, d).filter(x => x.type === 'train').forEach(x => { const t = E.msSlot(meet, d, x.rno); if (t) E.setPlan(meet, d, x.rno, t); }); const A = E.msDay(C, meet, d); if (A && A.pdir) meet.pdir = A.pdir; save(); keepScroll(meetHub); });
      document.querySelectorAll('[data-pdir]').forEach(el => el.onclick = () => { if (meet.msF) return; meet.pdir = el.dataset.pdir; save(); keepScroll(meetHub); });

    } else {
      const r = E.meetResultOf(meet, 0), fin = meet.gp ? E.gpFin(meet, 'gp') : meet.races.find(x => x.kind === '優勝戦'), w = fin.res && fin.res.order.length ? racer(fin.res.order[0]) : null;
      const sf = meet.gp ? E.gpFin(meet, 'ser') : null, sw = sf && sf.res && sf.res.order.length ? racer(sf.res.order[0]) : null;
      $('#srNext').innerHTML = `<div class="champ"><div class="eyebrow">${meet.gp ? 'グランプリ優勝' : meet.grad ? '卒業記念 優勝' : '優勝'}</div><b>${w ? esc(w.name) : '—'}${w && w.id === 0 ? '' : ''}</b>
        ${meet.gp ? `<div style="margin-top:4px">シリーズ優勝：<b>${sw ? esc(sw.name) : '—'}</b></div>` : ''}
</div>
        <div class="nextcard"><div><div class="t">あなたの成績</div><div class="h">${r.text}</div>${me && !meet.grad ? `<div class="s">${meet.gp ? 'シリーズ予選' : '予選'} ${me.rate.toFixed(2)}点（${meIdx + 1}位）</div>` : ''}${(() => { const mr = E.meetRate(meet, 0); return mr ? `<div class="s">節の勝率 ${mr.rate.toFixed(2)}（${mr.n}走）</div>` : ''; })()}</div></div>
        ${planHtml}${meet.grad ? '' : meetReport(meet)}
        <div class="cta" style="margin-bottom:16px"><button class="btn primary" id="crEnd">${meet.grad ? '卒業してデビューへ' : '今月を終える'}</button></div>`;
      $('#crEnd').onclick = () => { E.finishMeet(C); save(); hub(); };
      bindPlan(meet);
    }
    let body = '';
    if (meet.grad) { $('#srBody').innerHTML = gradBody(meet, st); $('#srQuit').hidden = false; $('#srQuit').textContent = '養成所へ'; $('#srQuit').onclick = () => hub(); show('#scr-series'); return; }
    if (meet.gp) { $('#srBody').innerHTML = gpBody(meet, st); $('#srQuit').hidden = false; $('#srQuit').textContent = 'キャリア表へ'; $('#srQuit').onclick = () => hub(); show('#scr-series'); festShow(); return; }
    const fin = meet.races.find(r => r.kind === '優勝戦'), semis = meet.races.filter(r => r.kind === '準優勝戦'), dream = meet.races.find(r => r.kind === 'ドリーム戦');
    if (fin.lineup && fin.lineup.length) body += `<div class="sec"><h2>優勝戦</h2><span>勝率点：1〜3着+1・4〜6着+2</span></div><div class="lineups">${lineupBox(fin, '優勝戦')}</div>`;
    const jun = meet.races.filter(r => r.kind === '順位決定戦' && r.lineup && r.lineup.length);
    if (jun.length) body += `<div class="sec"><h2>順位決定戦</h2><span>11R＝準優勝戦の3・4着、10R＝5・6着</span></div><div class="lineups">${jun.slice().reverse().map(r => lineupBox(r, '順位決定戦')).join('')}</div>`;
    if (semis[0].lineup) body += `<div class="sec"><h2>準優勝戦</h2><span>各レース2着までが優勝戦へ${meet.races.some(r => r.kind === '順位決定戦') ? '、3〜6着は最終日の順位決定戦へ' : ''}</span></div><div class="lineups">${semis.slice().reverse().map(r => lineupBox(r, '準優勝戦')).join('')}</div>`;
    // 前走：あなたが最後に走ったレースの結果（着順順）
    const last = meet.races.filter(r => r.res && !r.res.skip && r.lineup && r.lineup.includes(0)).sort((a, b) => (b.day - a.day) || (b.rno - a.rno))[0];
    if (last) body = `<div class="sec"><h2>前走</h2><span>${last.kind}${last.kind === 'ドリーム戦' ? '（予選得点 12・10・9・7・6・5点）' : ''}</span></div><div class="lineups">${lineupBox(last, last.kind)}</div>${raceTalk(last, 'post')}` + body;
    // ドリーム戦（初日12R・G2以上）：あなたが出ていなくても表示する
    if (dream && dream.lineup && dream !== last) body += `<div class="sec"><h2>ドリーム戦</h2><span>予選得点 12・10・9・7・6・5点（通常の予選は10・8・6・4・2・1点）</span></div><div class="lineups">${lineupBox(dream, 'ドリーム戦')}</div>`;
    const rows = st.slice(0, 20); st.forEach((x, i) => { if (i >= 20 && (x.id === 0 || rvOf(x.id))) rows.push(x); });
    body += `<div class="sec"><h2>予選順位</h2><span>上位18名が準優勝戦へ（F・Lは賞典除外）　1着10・2着8・3着6・4着4・5着2・6着1、不良航法は10点引く</span></div>
      ${rateTab(rows, st, 17, () => '')}
      <p class="note" style="margin:6px 0 0">着順が<b style="background:#d4a72c;color:#1d1605;padding:0 4px;border-radius:2px">金色</b>のものはドリーム戦（予選得点 12・10・9・7・6・5点）。期の勝率に入る点（${meet.grade}）：${E.RATE_PTS[meet.grade].map((x, k) => `${k + 1}着${x}`).join('・')}、優勝戦は1〜3着+1・4〜6着+2。</p>`;
    $('#srBody').innerHTML = body;
    $('#srQuit').hidden = false; $('#srQuit').textContent = 'キャリア表へ'; $('#srQuit').onclick = () => hub();
    show('#scr-series');
    meetModal();
  }
  // 同じレースに乗ったライバル・師匠・両親のひとこと。k＝pre（出走表）か post（結果・前走）
  const RT_WHO = { ms: '師匠', par: '親・師匠', par2: '親' };
  function raceTalk(race, k) {
    const L = race.tk && race.tk[k]; if (!L) return '';
    return `<div class="rvtalk rtalk"><div class="th">${k === 'pre' ? 'レース前のひとこと' : 'レース後のひとこと'}</div>${L.map(x => { const r = racer(x.id), who = x.k === 'ms' && E.msTag(C, x.id) === 'old' ? '元師匠' : RT_WHO[x.k] || 'ライバル'; return `<div class="rvsay" style="--rc:${x.k === 'rv' ? E.rvDef(r).col : '#5f3dc4'}">「${esc(x.text)}」<small>${chip(race.lineup.indexOf(x.id) + 1)} ${who} ${esc(r.name)}</small></div>`; }).join('')}</div>`;
  }
  function play(race) {
    const meet = C.cur;
    E.cpuTune(C, meet, race);
    const lineup = race.lineup.map(id => { const r = racer(id); return { id, isPlayer: id === 0, cls: r.cls, name: r.name, rv: r.isRival ? { c: E.rvDef(r).col } : null, ms: E.msTag(C, id), mawari: E.mawariOf(C, meet, id), cmin: meet.grad ? 1 : E.cMin(C, id), pera: id === 0 ? { ...E.peraOf(meet, 0) } : null, ab: E.raceAb(C, meet, id), motor: E.motEff(C, meet, id), motorNo: meet.motors[id].motorNo, stam0: E.stamStart(C, meet, race, id) }; });
    const msA = E.msRaceAdv(C, meet, race);   // 師匠のアドバイス（1マークの戦法）
    R = KY.createRace(lineup, raceCond(meet.conds[race.day - 1]), lastTilt);
    R.boats.forEach(b => { b.ast = meet.grad ? null : E.avgSt(C, b.rid); });
    const scName = race.sect === 'ser' ? meet.serName : meet.name, scKind = race.sect === 'gp' && race.kind === '優勝戦' ? 'グランプリ優勝戦' : race.sect === 'ser' && race.kind === '優勝戦' ? 'シリーズ優勝戦' : race.kind;
    SC = { mod: CR, raceId: race.id, kind: race.kind, sect: race.sect, meet: scName, grade: meet.grade, rno: race.rno, grad: !!meet.grad, msAdv: msA, at: meet.venue == null ? null : { v: meet.venue, month: C.month, rno: race.rno, nt: meet.nt, sea: VN.sea(meet.venue, meet.conds, race.day) }, label: `${meet.venue == null ? '' : VN.get(meet.venue).name + '　'}${scName.replace(/^(SG|G1|G2|G3|一般) /, '')} ${race.day}日目 ${race.rno}R ${scKind}` };
    E.rtPre(C, race, meet); save(); SC.talk = raceTalk(race, 'pre');
    buildCard(); show('#scr-card');
  }
  // 当日の予定（レースの間に何をするか）のボタン
  function bindPlan(meet) {
    document.querySelectorAll('[data-seg]').forEach(el => el.onclick = () => { const [k, t] = el.dataset.seg.split(':'), [d, r] = k.split('-').map(Number); E.setPlan(meet, d, r, t); save(); keepScroll(meetHub); });
    document.querySelectorAll('[data-all]').forEach(el => el.onclick = () => { const [d, t] = el.dataset.all.split(':'); E.daySlots(meet, +d).filter(x => x.type === 'train').forEach(x => E.setPlan(meet, +d, x.rno, t)); save(); keepScroll(meetHub); });
  }
  const STY_RATE = 0.01;   // 1走で性格が動く割合
  function record(raceId, Rr) {
    const meet = C.cur, race = meet.races[raceId];
    if (race.res) return;
    const mg = E.recordPlayer(C, meet, race, raceRes(Rr)) || {};
    const myGain = mg[0] || 0;
    Rr.xpNote = (C.newSk && C.newSk.length ? `<b style="color:#c2410c">技を覚えた：${C.newSk.map(k => KY.SKILL_L[k]).join('・')}</b>　` : '') + (myGain > 0 ? 'モーター整備：機力が上向いた　' : meet.motors[0] ? 'モーター整備：エース機の水準で頭打ち　' : '');
    if (race.capDmg && race.capDmg[0]) Rr.xpNote += `<b style="color:var(--bad)">転覆で、モーターの性能が下がった</b>　`;
    // トップスタート（フライング・出遅れを除く6艇で最速のST。同タイムも含む）：スタートの経験値0.5（2026-11-24）
    try {
      const P = Rr.boats.find(b => b.rid === 0), okB = Rr.boats.filter(b => b.st != null && b.st >= 0 && b.st < 1 && b.flag !== 'F' && b.flag !== 'L');
      if (P && okB.includes(P) && okB.every(b => P.st <= b.st + 1e-9)) {
        const xe = E.TOP_ST_EXP, up = E.gainExp(C, 'start', xe);
        Rr.xpNote = (Rr.xpNote || '') + `　<b>トップスタート${up ? '：スタート↑' : ''}</b>`;
      }
    } catch (e) {}
    // 性格：この走りの攻め具合（0〜100）へ、測れた割合×1%だけ近づける。小数のまま残し、画面に出すのはことばだけ（数値の増減は出さない、2026-12-27 決定）。自動運転・「結果だけ」では動かない
    if (Rr.sty) {
      const ab = racer(0).ab, v = ab.style ?? 50; ab.style = Math.round((v + (Rr.sty.s - v) * STY_RATE * Rr.sty.w) * 1000) / 1000;
      Rr.xpNote += `　この走り：<b>${styleLbl(Rr.sty.s)}</b>${Math.abs(ab.style - v) < 0.005 ? '' : `（性格は少し${ab.style > v ? '強気' : '慎重'}へ）`}`;
    }
    Rr.talk = raceTalk(race, 'post'); save();
    try { NOTES.add(NOTES.fromRace(Rr, { y: C.year, m: C.month, grade: meet.grade, kind: race.kind })); } catch (e) {}
  }
  function autoRace(raceId) {
    const meet = C.cur, race = meet.races[raceId];
    if (!race.res) { E.simPlayer(C, meet, race); save(); }
    SC = null; meetHub();
  }
  function ptsText(sc, p) {
    const pr = p.status === 'fin' && C && C.cur ? E.prizeOf(C.cur.grade, sc.kind, p.place - 1, sc.sect) : 0, prT = pr ? `　賞金 +${fmtM(pr)}` : '';
    return ptsText0(sc, p) + prT;
  }
  function ptsText0(sc, p) {
    if (p.status !== 'fin') return sc.kind === '予選' || sc.kind === 'ドリーム戦' ? '　予選得点 0' : '';
    if (sc.kind === '予選') return `　予選得点 +${E.SER_PTS[p.place - 1]}`;
    if (sc.kind === 'トライアル1st' || sc.kind === 'トライアル2nd') return `　トライアル得点 +${E.SER_PTS[p.place - 1]}`;
    if (sc.kind === 'ドリーム戦') return `　予選得点 +${E.DREAM_PTS[p.place - 1]}`;
    return '';
  }

