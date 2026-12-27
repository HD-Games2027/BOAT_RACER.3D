  // ---- ⑥ 交際の確認・プロポーズ（2026-12-03）----
  function loveShow() {
    if (!C || !C.love || C.phase === 'grad' || C.phase === 'review' || C.phase === 'award' || C.phase === 'end' || (C.gradRes && C.gradRes.cer === false)) return false;
    const q = E.loveNext(C); if (!q) return false;
    const old = document.querySelector('.rvmodal'); if (old) old.remove();
    const el = document.createElement('div'); el.className = 'rvmodal lvmodal';
    const L = C.love, nm = id => esc(racer(id).name), col = id => E.rvDef(racer(id)).col;
    const sayH = (id, t) => `<div class="rvsay" style="--rc:${col(id)}">「${esc(t)}」<small>${cB(racer(id).cls)} ${nm(id)}　${lvTag(id)}</small></div>`;
    const msH = R => R.ms ? `<div class="rvsay" style="--rc:#5f3dc4">「${esc(R.ms.text)}」<small>${R.ms.cls ? cB(R.ms.cls) + ' ' : ''}${R.ms.who} ${esc(R.ms.name)}</small></div>` : '';
    const wedH = R => `<div class="rvt" style="color:#d6336c">♥ WEDDING</div><h3>${nm(R.id)}と結婚！</h3>
      ${R.sur === 'none' ? '' : `<p class="note" style="margin:0 0 4px">名字は${R.sur === 'me' ? 'あなた' : '相手'}の「${esc(E.surOf(R.n1.me))}」に。${R.sur === 'me' ? `${esc(R.n0.pt)} → <b>${esc(R.n1.pt)}</b>` : `あなた：${esc(R.n0.me)} → <b>${esc(R.n1.me)}</b>`}</p>`}
      ${sayH(R.lines[0].id, R.lines[0].text)}
      <div class="rvtalk"><div class="th">祝福のことば</div>${R.lines.slice(1).map(x => sayH(x.id, x.text)).join('')}${msH(R)}</div>
      <div class="cta" style="margin:12px 0 0"><button class="btn primary" id="lvOk">閉じる</button></div>`;
    const kidH = R => `<div class="rvt" style="color:#d6336c">${R.adopt ? '♥ FAMILY' : '♥ BIRTH'}</div><h3>${esc(R.name)}${R.adopt ? 'と家族に' : 'が誕生'}</h3>
      ${R.lines.map(x => sayH(x.id, x.text)).join('')}${(() => { const a = [racer(0), L.wed && L.wed.id != null ? racer(L.wed.id) : null].filter(r => r && r.lvs); return a.length ? `<p class="note" style="margin:4px 0;color:#a61e4d">${a.map(r => `${r.id === 0 ? 'あなた' : nm(r.id)}：${lvTxt(r)}`).join('／')}</p>` : ''; })()}${R.npLine ? `<div class="rvsay" style="--rc:#d6336c">「${esc(R.npLine)}」<small>${esc(R.np)}（結婚相手）</small></div>` : ''}${msH(R)}
      <p class="note" style="margin:6px 0 0">${esc(R.name)}は${C.kid.dy}年目に20歳でデビューの年を迎える。</p>
      <div class="cta" style="margin:12px 0 0"><button class="btn primary" id="lvOk">閉じる</button></div>`;
    const p30H = R => `<div class="rvt" style="color:#d6336c">♥</div><h3>${R.yes ? `${nm(R.id)}と婚約` : `${nm(R.id)}と別れた`}</h3>${R.lines.map(x => sayH(x.id, x.text)).join('')}
      <div class="cta" style="margin:12px 0 0"><button class="btn primary" id="lvOk">閉じる</button></div>`;
    const kpolH = R => `<div class="rvt" style="color:#d6336c">♥ FAMILY</div><h3>${R.pol ? `${esc(R.name)}に${esc(R.pol)}を伝えた` : `${esc(R.name)}に任せた`}</h3>
      <div class="rvsay" style="--rc:#d6336c">「${esc(R.text)}」<small>${cB(racer(R.id).cls)} ${esc(R.name)}（あなたの子供）</small></div>
      <p class="note" style="margin:6px 0 0">次の方針は${R.h === 1 ? '7月' : '1月'}に決める。</p>
      <div class="cta" style="margin:12px 0 0"><button class="btn primary" id="lvOk">閉じる</button></div>`;
    const lvTxt = r => r && r.lvs ? `${E.lvName(r)}：${E.nTxt(r.lvs.from)}〜${E.nTxt(r.lvs.to)}` : '';
    const remH = R => `<div class="rvt" style="color:#d6336c">♥ ${R.yes ? 'WEDDING' : 'NEWS'}</div><h3>${R.yes ? `${esc(R.pt)}さんと再婚` : '再婚は見送った'}</h3>
      ${R.yes ? `<p class="note" style="margin:0 0 6px">連れ子の${esc(R.kid)}（${R.age}歳・${E.BIO_L.sex[R.kidSex]}）が家族に。${R.dy}年目（20歳）にデビューの年を迎え、後継に選べる。能力はいまのあなたの6割（合計${R.sum}${R.cut ? '・新人の初期能力までに抑えた' : ''}）。</p>${msH(R)}` : '<p class="note" style="margin:0">また縁があれば、別の人が現れるかもしれない。</p>'}
      <div class="cta" style="margin:12px 0 0"><button class="btn primary" id="lvOk">閉じる</button></div>`;
    const resH = R => R.k === 'rem' ? remH(R) : R.k === 'kpol' ? kpolH(R) : R.k === 'p30' ? p30H(R) : R.k === 'kid' ? kidH(R) : R.k === 'wed' ? wedH(R) : `<div class="rvt" style="color:#d6336c">♥</div><h3>${R.k === 'prop' ? (R.yes ? `${nm(R.id)}と婚約` : 'プロポーズを保留') : R.pick != null ? `${nm(R.pick)}と交際スタート` : '今はやめておいた'}</h3>
      ${R.lines.map(x => sayH(x.id, x.text)).join('')}
      ${R.old != null ? `<p class="note" style="margin:4px 0 0">${nm(R.old)}とは別れた。</p>` : ''}
      <div class="cta" style="margin:12px 0 0"><button class="btn primary" id="lvOk">閉じる</button></div>`;
    const done = R => { save(); el.querySelector('div').innerHTML = resH(R); el.querySelector('#lvOk').onclick = () => { el.remove(); if (R.k === 'wed' || R.k === 'kid' || R.k === 'p30' || R.k === 'rem') keepScroll(hub); modalNext(); }; };   // 結婚は名前が変わるので画面を描き直す
    let html;
    const infoBtn = '<div class="cta" style="margin:12px 0 0"><button class="btn primary" id="famOk">閉じる</button></div>';
    if (q.k === 'kpol') {   // ⑦c2：子供の成長方針（前期・後期の初め）
      const I = E.kidPolInfo(C), k = racer(I.id), last = I.cur && I.cur.last, rp = I.hist[0];
      const repH = rp ? `<p class="note" style="margin:0 0 6px;padding:6px 8px;border-radius:6px;background:#fff0f6">${rp.y}年目${rp.h === 1 ? '前期' : '後期'}の方針：${rp.set && (rp.tt || rp.pt) ? esc(E.kpTxt(rp.tt, rp.pt)) : '口出しなし'}</p>` : '';   // 2026-12-03：伸びの数値・聞いた度合いは出さない
      const ttB = [...E.KP_TT, null].map(t => `<button class="btn${(last ? last.tt : null) === t ? ' primary' : ''}" data-kptt="${t || ''}" style="flex:1 1 30%;min-width:0;width:auto;padding:6px 4px;font-size:13px;margin:0;line-height:1.3">${t ? E.BIO_L.tt[t] : '口出ししない'}</button>`).join('');
      const ptB = [...E.KP_PT, null].map(t => `<button class="btn${(last ? last.pt : null) === t ? ' primary' : ''}" data-kppt="${t || ''}" style="flex:1 1 30%;min-width:0;width:auto;padding:6px 4px;font-size:13px;margin:0;line-height:1.3">${t ? E.BIO_L.pt[t] : '口出ししない'}</button>`).join('');
      html = `<div class="rvt" style="color:#d6336c">♥ FAMILY</div><h3>${esc(k.name)}の成長方針（${C.year}年目 ${q.h === 1 ? '前期' : '後期'}）</h3>
        <p class="note" style="margin:0 0 6px">${cB(k.cls)} ${E.ageOf(C, k)}歳・型：${esc(E.BIO_L.tt[k.tt] || '—')}・${esc(E.BIO_L.pt[k.pt] || '—')}・得意戦法：${TACJ[k.ab.ftac] || '—'}・性格：${styleLbl(k.ab.style)}</p>${repH}
        <p class="note" style="margin:0 0 4px">この半年の伸びをどの型に寄せるか、口出しできる。そのとおりに育つかは本人しだい。</p>
        <p class="note" style="margin:6px 0 2px"><b>戦法の方向</b></p><div class="kpg" style="display:flex;flex-wrap:wrap;gap:4px">${ttB}</div>
        <p class="note" style="margin:6px 0 2px"><b>部品の方向</b></p><div class="kpg" style="display:flex;flex-wrap:wrap;gap:4px">${ptB}</div>
        <div class="cta" style="margin:12px 0 0"><button class="btn primary" id="kpOk">この方針を伝える</button></div>`;
    } else if (q.k === 'rwed' || q.k === 'rkid') {   // ⑦c1：ライバルの結婚・二世の誕生（お知らせ）
      html = `<div class="rvt" style="color:#d6336c">♥ ${q.k === 'rwed' ? 'NEWS' : 'BIRTH'}</div><h3>${q.k === 'rwed' ? `${nm(q.id)}が結婚` : `${nm(q.id)}に子供が誕生`}</h3>${q.text ? sayH(q.id, q.text) : ''}
        <p class="note" style="margin:6px 0 0">${q.k === 'rwed' ? `お相手は${esc(q.pt)}さん（選手ではない）。名字はそのまま。` : `${esc(q.kid)}。20年後にデビューの年を迎える（二世）。`}</p>${infoBtn}`;
    } else if (q.k === 'preg') {   // ⑦d：妊娠の発覚
      const W = L.wed, ptN = W ? (W.np ? `${esc(W.pt)}さん` : nm(W.id)) : '', me = racer(0), sp = W && W.id != null ? racer(W.id) : null;
      html = `<div class="rvt" style="color:#d6336c">♥ BABY</div><h3>${q.mom === 0 ? '妊娠がわかった' : `${ptN}の妊娠がわかった`}</h3>
        <p class="note" style="margin:0 0 6px">${E.nTxt(q.birth)}に誕生の予定（妊娠3か月）。</p>
        <p class="note" style="margin:0 0 6px">${q.mom === 0 ? `あなたは今月から産休（${lvTxt(me).replace(/^産休：/, '')}）。斡旋・訓練なし。` : sp && sp.lvs ? `${nm(W.id)}は今月から${lvTxt(sp)}。` : ''}${me.sex === 'm' ? 'あなたは誕生の月から育休（3か月後以降の期末まで）。' : ''}復帰はB2級、能力は休んだ長さに応じて下がり、3か月目に元へ戻る。</p>
        <p class="note" style="margin:0;color:#a61e4d">休みの間、${ptN}の毎月のひとことは経過・育児の報告になる。イイね！をしない月が続くと不機嫌になり、誕生までに5回しないと離婚される。</p>${infoBtn}`;
    } else if (q.k === 'div') {   // ⑦d：離婚
      html = `<div class="rvt" style="color:#c92a2a">✕ DIVORCE</div><h3>${esc(q.pt)}と離婚</h3>${q.np ? `<div class="rvsay" style="--rc:#868e96">「${esc(q.text)}」<small>${esc(q.pt)}</small></div>` : sayH(q.id, q.text)}
        <p class="note" style="margin:6px 0 0">子供${q.kid ? `（${esc(q.kid)}）` : ''}の親権は相手に。後継にはならず、デビューすると次の代のライバルになる。${q.np ? '' : `${nm(q.id)}の好感度は0のまま。`}3年たつと、新しい出会いがあるかもしれない。</p>${infoBtn}`;
    } else if (q.k === 'dkid') {   // ⑦d：離婚した相手の子の誕生
      html = `<div class="rvt" style="color:#868e96">BIRTH</div><h3>${esc(q.pt)}が子供を出産</h3><p class="note" style="margin:0">${esc(q.kid)}。親権は${esc(q.pt)}。${q.dy}年目（20歳）にデビューの年を迎える。</p>${infoBtn}`;
    } else if (q.k === 'rem') {   // ⑦d：子連れの再婚相手
      html = `<div class="rvt" style="color:#d6336c">♥ PROPOSAL</div><h3>${esc(q.pt)}さんとの出会い</h3><div class="rvsay" style="--rc:#d6336c">「${esc(q.text)}」<small>${esc(q.pt)}（選手ではない・${E.BIO_L.sex[q.kid.sex]}の子連れ）</small></div>
        <p class="note" style="margin:6px 0 0">結婚すると、連れ子の${esc(q.kid.mei)}（${C.year - q.kid.b}歳）を後継に選べる。能力はいまのあなたの6割。断ると、また1年以上先に別の出会いがあるかもしれない。</p>
        <div class="cta" style="margin:12px 0 0"><button class="btn primary" id="remYes">結婚する</button><button class="btn" id="remNo">断る</button></div>`;
    } else if (q.k === 'npwed') {   // ⑦c1：あなたが選手ではない人と結婚
      html = `<div class="rvt" style="color:#d6336c">♥ WEDDING</div><h3>${esc(q.pt)}さんと結婚</h3><p class="note" style="margin:0 0 4px">お相手は選手ではない人。名字はあなたの「${esc(E.surOf(racer(0).name) || racer(0).name)}」のまま。</p>
        <div class="rvsay" style="--rc:#d6336c">「${esc(q.vow)}」<small>${esc(q.pt)}</small></div>${q.ms ? `<div class="rvtalk"><div class="th">祝福のことば</div><div class="rvsay" style="--rc:#5f3dc4">「${esc(q.ms.text)}」<small>${q.ms.cls ? cB(q.ms.cls) + ' ' : ''}${q.ms.who} ${esc(q.ms.name)}</small></div></div>` : ''}
${infoBtn}`;
    } else if (q.k === 'p30') {   // ⑦c1：30歳で結婚を迫る
      const T = E.RV_FAM[E.rvDef(racer(q.id)).key];
      html = `<div class="rvt" style="color:#d6336c">♥ PROPOSAL</div><h3>${nm(q.id)}が結婚を迫ってきた</h3>${sayH(q.id, T ? E.loveTxt(C, q.id, T.p30) : '')}
        <p class="note" style="margin:6px 0 0">断ると${nm(q.id)}とは別れることになる。</p>
        <div class="cta" style="margin:12px 0 0"><button class="btn primary" id="p30Yes">婚約する</button><button class="btn" id="p30No">断る（別れる）</button></div>`;
    } else if (q.k === 'date') {
      const multi = q.ids.length > 1, cur = L.date;
      html = `<div class="rvt" style="color:#d6336c">♥ CONFESSION</div><h3>${multi ? `${q.ids.length}人から告白された` : `${nm(q.ids[0])}から告白された`}</h3>
        ${q.ids.map(id => sayH(id, E.loveAsk(C, id))).join('')}
        ${multi || cur != null ? `<p class="note" style="margin:6px 0 0">${multi ? '付き合えるのは1人だけ。' : ''}${cur != null ? `いま${nm(cur)}と交際中。付き合うと${nm(cur)}とは別れることになる。` : ''}</p>` : ''}
        <div class="cta" style="margin:12px 0 0;flex-wrap:wrap">${q.ids.map(id => `<button class="btn primary" data-lvpick="${id}">${multi ? `${nm(id)}と付き合う` : '付き合う'}</button>`).join('')}<button class="btn" data-lvpick="-1">今はやめておく</button></div>`;
    } else if (q.k === 'kid') {   // ⑦b：子供の誕生・養子縁組 → 名前を決める
      const K = C.kid, sur = E.surOf(racer(0).name), auto = E.meiOf(K.name);
      const ptN = L.wed.np ? `${esc(L.wed.pt)}さん` : nm(L.wed.id);
      html = `<div class="rvt" style="color:#d6336c">${K.adopt ? '♥ FAMILY' : '♥ BIRTH'}</div><h3>${K.adopt ? `${ptN}と養子縁組` : `${ptN}との子供が生まれた`}</h3>
        <p class="note" style="margin:0 0 6px">${K.adopt ? '0歳の子供と縁を結んだ。' : ''}${E.BIO_L.sex[K.sex]}・性格：${styleLbl(K.ab.style)}・得意戦法：${TACJ[K.ab.ftac]}・成長タイプ：${E.BIO_L.gt[K.gt]}<br>
        ${K.dy}年目（20歳）にデビューの年を迎える。</p>
        <p class="note" style="margin:6px 0 2px">名前（下の名前。空のままなら「${esc(auto)}」）</p>
        <div style="display:flex;gap:6px;align-items:center"><b>${esc(sur)}</b><input id="kidMei" maxlength="8" placeholder="${esc(auto)}" style="flex:1;min-width:0;font-size:16px;padding:6px 8px;border:1px solid #ccc;border-radius:6px;background:#fff;color:#222"></div>
        <div class="cta" style="margin:12px 0 0;flex-wrap:wrap"><button class="btn primary" id="kidOk">この名前にする</button><button class="btn" id="kidAuto">自動の名前（${esc(auto)}）</button></div>`;
    } else if (q.k === 'wed') {
      const me = racer(0), pt = racer(q.id), s1 = E.surOf(me.name), s2 = E.surOf(pt.name);
      html = `<div class="rvt" style="color:#d6336c">♥ WEDDING</div><h3>${nm(q.id)}と結婚</h3>
        <p class="note" style="margin:0 0 6px">いよいよ結婚式。結婚したあとの名字をどちらにするか選ぶ（選ばなかった方の名前が変わる）。</p>
        <div class="cta" style="margin:12px 0 0;flex-wrap:wrap">${s1 ? `<button class="btn primary" data-wed="me">「${esc(s1)}」にする（あなたの名字）</button>` : ''}${s2 && s2 !== s1 ? `<button class="btn primary" data-wed="pt">「${esc(s2)}」にする（${nm(q.id)}の名字）</button>` : ''}${!s1 && !s2 ? `<button class="btn primary" data-wed="none">結婚する</button>` : ''}</div>`;
    } else {
      html = `<div class="rvt" style="color:#d6336c">♥ PROPOSAL</div><h3>${nm(q.id)}からプロポーズ</h3>${sayH(q.id, E.lovePropTxt(C, q.id))}
        <p class="note" style="margin:6px 0 0">断っても交際は続く。</p>
        <div class="cta" style="margin:12px 0 0"><button class="btn primary" id="lvYes">承諾する</button><button class="btn" id="lvNo">まだ早い</button></div>`;
    }
    el.innerHTML = `<div>${html}</div>`;
    document.body.appendChild(el);
    el.querySelectorAll('[data-lvpick]').forEach(b => b.onclick = () => { const v = +b.dataset.lvpick, R = E.loveDate(C, v < 0 ? null : v); if (R) done(R); });
    el.querySelectorAll('[data-wed]').forEach(b => b.onclick = () => { const R = E.loveWed(C, b.dataset.wed); if (R) done(R); });
    const ko = el.querySelector('#kidOk'), ka = el.querySelector('#kidAuto');
    if (ko) ko.onclick = () => { const R = E.kidName(C, el.querySelector('#kidMei').value); if (R) done(R); };
    if (ka) ka.onclick = () => { const R = E.kidName(C, ''); if (R) done(R); };
    const kpOk = el.querySelector('#kpOk');
    if (kpOk) {   // ⑦c2：方針の選択（押した方を選び中に）
      const last = C.kidPol && C.kidPol.last; let sT = last ? last.tt : null, sP = last ? last.pt : null;
      const mark = () => { el.querySelectorAll('[data-kptt]').forEach(b => b.classList.toggle('primary', (b.dataset.kptt || null) === sT)); el.querySelectorAll('[data-kppt]').forEach(b => b.classList.toggle('primary', (b.dataset.kppt || null) === sP)); };
      el.querySelectorAll('[data-kptt]').forEach(b => b.onclick = () => { sT = b.dataset.kptt || null; mark(); });
      el.querySelectorAll('[data-kppt]').forEach(b => b.onclick = () => { sP = b.dataset.kppt || null; mark(); });
      mark(); kpOk.onclick = () => { const R = E.kidPolSet(C, sT, sP); if (R) done(R); };
    }
    const fo = el.querySelector('#famOk'); if (fo) fo.onclick = () => { E.famAck(C); save(); el.remove(); modalNext(); };
    const ry = el.querySelector('#remYes'), rn = el.querySelector('#remNo');
    if (ry) ry.onclick = () => { const R = E.loveRem(C, true); if (R) done(R); };
    if (rn) rn.onclick = () => { const R = E.loveRem(C, false); if (R) done(R); };
    const py = el.querySelector('#p30Yes'), pn = el.querySelector('#p30No');
    if (py) py.onclick = () => { const R = E.loveP30(C, true); if (R) done(R); };
    if (pn) pn.onclick = () => { const R = E.loveP30(C, false); if (R) done(R); };
    const y = el.querySelector('#lvYes'), n = el.querySelector('#lvNo');
    if (y) y.onclick = () => { const R = E.loveProp(C, true); if (R) done(R); };
    if (n) n.onclick = () => { const R = E.loveProp(C, false); if (R) done(R); };
    return true;
  }
  // ---- 師匠（2026-11-25）：初対面・卒業のお知らせ（1回ずつ）----
  // ⑤ 師匠を選ぶ（卒業式のあと、候補6人から）
  function msPickShow() {
    if (!C || C.ms || !C.msCand || C.phase === 'grad' || C.phase === 'review' || C.phase === 'award' || (C.gradRes && C.gradRes.cer === false)) return false;
    const me = racer(0);
    const card = id => { const r = racer(id);
      return `<div class="rvcard" style="border-color:#5f3dc4;margin:6px 0"><p style="margin:0"><b>${cB(r.cls)} ${esc(r.name)}</b>（${E.ageOf(C, r)}歳・${E.BIO_L.sex[r.sex] || ''}）</p>
        <p class="note" style="margin:2px 0 0">型：<b>${esc(E.msTypeTxt(r))}</b>　性格：${styleLbl(r.ab.style)}　前期勝率 ${r.prev != null ? r.prev.toFixed(2) : '—'}</p>
        <div class="cta" style="margin:6px 0 0"><button class="btn primary" data-mspick="${id}">この人に弟子入りする</button></div></div>`; };
    const old = document.querySelector('.rvmodal'); if (old) old.remove();
    const el = document.createElement('div'); el.className = 'rvmodal';
    el.innerHTML = `<div><div class="rvt" style="color:#5f3dc4">師匠を選ぶ</div><h3>弟子入りする師匠を1人選ぶ</h3>
      <p class="note" style="margin:0 0 6px">候補はA1・A2の49歳以下で、得意戦法があなたと同じ（${E.MS_TACJ[me.ab.ftac] || '—'}）選手。師匠は毎月の休みとレース間の訓練に、<b>師匠と同じ型（戦法タイプ×部品タイプ）</b>に育つ方針を出す。方針どおりに訓練すると伸びやすい。<br>方針に従わないことが続くと、その月の訓練の中身は師匠の方針に固定される。</p>
      ${C.msCand.map(card).join('')}</div>`;
    document.body.appendChild(el);
    el.querySelectorAll('[data-mspick]').forEach(b => b.onclick = () => { if (E.msChoose(C, +b.dataset.mspick)) { save(); el.remove(); modalNext(); } });
    return true;
  }
  // 進入制限の節目（デビュー・4〜6コース・自由）。月の画面と開催表の上に、段階が変わるたびに1回
  function limShow() {
    if (!C || C.phase === 'grad' || C.phase === 'review' || C.phase === 'award' || C.phase === 'end' || C.ff || (C.gradRes && C.gradRes.cer === false)) return false;
    const N = E.limNews(C); if (!N) return false;
    const old = document.querySelector('.rvmodal'); if (old) old.remove();
    const el = document.createElement('div'); el.className = 'rvmodal';
    const st = [[6, '6コースだけ', 'デビューから半年、または初めて1着を取るまで'], [4, '4〜6コース', 'デビューから1年、またはB1に上がるか、初めて優勝するまで'], [1, '自由', '枠なりでも前付けでも、自分で選べる']];
    el.innerHTML = `<div><div class="rvt" style="color:#5f3dc4">新人の進入制限</div><h3>${N.s === 6 ? 'いまは6コースだけ' : N.s === 4 ? '4〜6コースに入れる' : '制限がなくなった'}</h3>
      ${N.text ? `<div class="msbox"><div class="msh">師匠 ${esc(N.name)}${N.here ? '' : 'なら、こう言うはずだ'}</div><p>「${esc(N.text)}」</p></div>` : ''}
      <table class="st limst">${st.map(([s, a, b]) => `<tr class="${s === N.s ? 'on' : ''}"><th>${s === N.s ? '▶ ' : ''}${a}</th><td>${b}</td></tr>`).join('')}</table>
      <p class="note" style="margin:8px 0 0">コースは、出走表の「狙うコース」で確かめられる。${N.s === 4 ? '1〜3号艇のときは、そこで選ぶ。' : ''}</p>
      <div class="cta" style="margin:12px 0 0"><button class="btn primary" id="limOk">わかった</button></div></div>`;
    document.body.appendChild(el);
    el.querySelector('#limOk').onclick = () => { E.limTold(C, N.s); save(); el.remove(); if (!(C.cur && C.cur.drawn)) modalNext(); };
    return true;
  }
  function msShow() {
    if (msPickShow()) return true;
    if (!C || !C.ms || C.phase === 'grad' || C.phase === 'review' || C.phase === 'award' || (C.gradRes && C.gradRes.cer === false)) return false;
    const M = E.msR(C); let html = null, done = null, F = null;
    if (M && !C.ms.intro) {
      html = `<div class="rvt" style="color:#5f3dc4">${C.ms.par ? '師匠は親' : '師匠が決まった'}</div><h3>${esc(M.name)}（${M.cls}・${E.msAge(C)}歳${C.ms.par ? '・親' : ''}）</h3><p class="note" style="margin:0 0 4px">得意戦法：${E.MS_TACJ[M.ab.ftac] || '—'}　型：${esc(E.msTypeTxt(M))}　性格：${styleLbl(M.ab.style)}</p>
        <div class="rvsay" style="--rc:#5f3dc4">「${esc(E.msText(C, E.msLines(C).intro))}」</div>
        <p class="note" style="margin:8px 0 0">レースごとのアドバイス（1マークの戦法）、レース間の行動、月の休みの過ごし方に方針を出してくれる。方針は師匠と同じ型（${esc(E.msTypeTxt(M))}）に育つ向き。方針どおりに過ごすと伸びやすい。方針に従わないことが続くと、その月の訓練は師匠の方針に固定。A2以上に上がり、同じ開催の予選順位で師匠を上回るか、A1に上がると卒業。</p>`;
      done = () => { C.ms.intro = true; };
    } else if (C.ms.intro && (F = E.msForce(C)) && F.on && !F.seen) {
      html = `<div class="rvt" style="color:#c92a2a">師匠の指導（強制）</div><h3>今月の訓練は師匠が決める</h3>
        <div class="rvsay" style="--rc:#5f3dc4">「${esc(F.text)}」<small>師匠 ${esc(M.name)}</small></div>
        <p class="note" style="margin:8px 0 0">方針に従わないことが続いた。今月の休みの週とレース間の訓練は、師匠の方針のとおりになる（選べない）。</p>`;
      done = () => { F.seen = true; };
    } else if (C.ms.grad && !C.ms.grad.seen) {
      const G = C.ms.grad, nm = M ? M.name : C.ms.name;
      html = `<div class="rvt" style="color:#5f3dc4">🎉 ${G.a1 ? 'A1昇格' : '師匠超え'}</div><h3>${esc(nm)}から卒業！</h3><p class="note" style="margin:0 0 4px">${G.a1 ? `${G.y}年目 ${esc(G.name)}` : `${gB(G.grade)} ${esc(G.name.replace(/^(SG|G1|G2|G3|一般) /, ''))}の予選順位　あなた ${G.rp}位・師匠 ${G.rm}位`}</p>
        <div class="rvsay" style="--rc:#5f3dc4">「${esc(G.cele)}」</div><div class="rvsay" style="--rc:#5f3dc4">「${esc(G.text)}」</div>
        <p class="note" style="margin:8px 0 0">これからは師匠のアドバイスは出ない。同じ開催になればライバルとして意思表明してくる。</p>`;
      done = () => { G.seen = true; };
    }
    if (!html) return false;
    const old = document.querySelector('.rvmodal'); if (old) old.remove();
    const el = document.createElement('div'); el.className = 'rvmodal';
    el.innerHTML = `<div>${html}<div class="cta" style="margin:12px 0 0"><button class="btn primary" id="msOk">${F ? 'はい！' : C.ms.intro && C.ms.grad && C.ms.grad.seen === false ? 'ありがとうございました' : 'よろしくお願いします'}</button></div></div>`;
    document.body.appendChild(el);
    el.querySelector('#msOk').onclick = () => { done(); save(); el.remove(); modalNext(); };
    return true;
  }
  function msCard() {
    if (!C.ms) return '';
    const M = E.msR(C);
    if (!M) return `<div class="sec"><h2>師匠</h2><span>${esc(C.ms.name)}${C.ms.par ? '（親）' : ''}　${C.ms.ret ? `${C.ms.ret.y}年目の年末に引退` : ''}</span></div>`;
    const st = C.ms.grad ? `卒業（${C.ms.grad.y}年目 ${C.ms.grad.m}月・${esc(C.ms.grad.name.replace(/^(SG|G1|G2|G3|一般) /, ''))}）` : '指導中';
    return `<div class="sec"><h2>師匠</h2><span>${st}　${M.b != null ? `${M.b + 55}年目の年末に引退予定（55歳）` : ''}</span></div>
      <div class="rvcard" style="border-color:#5f3dc4"><p style="margin:0"><b>${cB(M.cls)} ${esc(M.name)}</b>（${E.msAge(C)}歳${C.ms.par ? '・親' : ''}）　得意戦法：${E.MS_TACJ[M.ab.ftac] || '—'}・型：${esc(E.msTypeTxt(M))}・性格：${styleLbl(M.ab.style)}</p>${(() => { const F = E.msForce(C); return F && F.on ? `<p class="note" style="margin:4px 0 0"><b style="color:#c92a2a">今月の訓練は師匠の方針に固定</b></p>` : ''; })()}
      <p class="note" style="margin:4px 0 0">${C.ms.grad ? '卒業後はライバルと同じ扱い（同じ開催で意思表明）。' : `レース間の行動・休みの週を方針どおりにすると伸びやすい。卒業条件：A2以上に上がり、同じ開催の予選順位で師匠を上回る。またはA1に上がる。`}</p></div>`;
  }
  // ---- ⑦c1 早送り（定年のあと、子供のデビューまで1年ずつ）----
  function ffView() {
    const K = C.kid, last = C.ff.last, me = racer(0);
    $('#crSub').textContent = `${C.year}年目　早送り`;
    const evT = e => { const n = id => esc((racer(id) || {}).name || ''); return e.k === 'rwed' ? `${n(e.id)}が結婚` : e.k === 'rkid' ? `${n(e.id)}に子供（${esc(e.kid)}）` : e.k === 'kid' ? '子供が誕生' : e.k === 'div' ? `${esc(e.pt || '')}と離婚` : e.k === 'rem' ? `${esc(e.pt || '')}さんと再婚` : ''; };
    let h = `<div class="review"><div class="eyebrow">定年のあと</div><h3 style="margin:4px 0">${esc(me.name)}は引退。${K ? `${esc(K.name)}のデビューを待つ` : ''}</h3>
      <p class="note" style="margin:0">${K ? `${esc(K.name)}は${C.year - K.b}歳。${K.dy}年目（20歳）にデビューの年を迎える（あと${Math.max(0, K.dy - C.year)}年）。` : ''}ほかの選手のレース・審査・引退と新人・成長は、毎年ふつうに進む。1年ずつ進めて、デビューの前の年の12月に「子供に切り替える／エンディング」を選ぶ。</p></div>`;
    if (last) { const ev = last.ev.map(evT).filter(Boolean); h += `<div class="sec"><h2>${last.y}年目の出来事</h2></div><p class="note">${ev.length ? ev.join('、') : '大きな出来事はなし'}</p>`; }
    if (C.rookies && C.rookies.y === C.year) h += `<p class="note">新人${C.rookies.inn.length}人がデビュー：${C.rookies.inn.map(esc).join('、')}${C.rookies.fam && C.rookies.fam.length ? `（${C.rookies.fam.map(x => `${esc(x.name)}＝${x.kind === 'neph' ? esc(x.par) + 'の甥姪' : esc(x.par) + 'の子'}`).join('、')}）` : ''}</p>`;
    h += `<div class="cta" style="margin-top:18px"><button class="btn" id="crSetup">中断してトップへ（保存済み）</button><button class="btn primary" id="ffGo">1年進める（${C.year}年目）</button></div>`;
    $('#crBody').innerHTML = h;
    $('#crSetup').onclick = () => goTop();
    $('#ffGo').onclick = e => { e.target.disabled = true; e.target.textContent = '進めています…'; setTimeout(() => { E.ffYear(C); save(); hub(); window.scrollTo(0, 0); }, 30); };
    show('#scr-career');
  }
  function rivalView() {
    $('#crSub').textContent = 'ライバル（養成所の同期）';
    let h = msCard() + `<p class="lead">養成所の同期5人。あなたと同じくB2でデビューし、それぞれの伸び方で成長していく（早熟は2年目まで伸びが速く、晩成は3年目から伸びる）。同じ開催になると意思表明があり、力関係で言うことが変わる。</p>`;
    { const W = E.rvIds(C).filter(id => racer(id).rwed); if (W.length) h += `<p class="note">結婚した同期：${W.map(id => `${esc(racer(id).name)}（${racer(id).rwed.y}年目・お相手 ${esc(racer(id).rwed.pt)}さん${racer(id).rkid ? `・子供 ${esc(racer(id).rkid.name)}（${racer(id).rkid.dy}年目にデビューの年）` : ''}）`).join('、')}</p>`; }
    if (C.gen && C.gen.length) h += `<p class="note">家系：${C.gen.map(g => `${g.n}代目 ${esc(g.name)}（${g.y}年目まで・優勝${g.sum.vAll}）`).join(' → ')} → いま ${esc(racer(0).name)}</p>`;
    if (C.gradRes) h += `<p class="note">卒業記念競走：${C.gradRes.order.map((id, i) => `${i + 1}着 ${esc(racer(id).name)}${C.gradRes.flags[id] ? `（${C.gradRes.flags[id]}）` : ''}`).join('・')}</p>`;
    if (C.rvCmp) h += `<div class="sec"><h2>比較表</h2><span>${C.rvCmp.y}年目 ${C.rvCmp.m}月の節を終えて</span></div>${rvCmpTable(C.rvCmp)}`;
    if (C.love) { const L = C.love, fam = [];   // 2026-12-03：好感度の値・上がり方のルールは出さない。関係（交際・婚約・結婚・子供）だけ
      if (L.wed) fam.push(`<b>${L.wed.np ? `${esc(L.wed.pt)}さん（選手ではない）` : esc(racer(L.wed.id).name)}と結婚（${L.wed.y}年目 ${L.wed.m}月）</b>`);
      else if (L.eng != null) fam.push(`<b>${esc(racer(L.eng).name)}と婚約中</b>`);
      else if (L.date != null) fam.push(`<b>${esc(racer(L.date).name)}と交際中</b>`);
      if (L.zero && L.zero.length) fam.push(`${L.zero.filter(id => !(L.div && L.div.id === id)).map(id => esc(racer(id).name)).join('・')}とは30歳で別れた`.replace(/^とは30歳で別れた$/, ''));
      if (L.div) fam.push(`${esc(L.div.pt || '')}と離婚（${L.div.y}年目 ${L.div.m}月）${L.dk ? `　子供：${esc(L.dk.name)}（親権は相手・${L.dk.b + 20}年目にデビューの年）` : C.preg && C.preg.div ? '　子供は相手のもとで誕生の予定' : ''}`);   // ⑦d
      if (C.preg && !C.preg.div && C.preg.dd) fam.push(`<b>妊娠中</b>：${E.nTxt(C.preg.birth)}に誕生の予定`);
      { const a = [racer(0), L.wed && L.wed.id != null ? racer(L.wed.id) : null].filter(r => r && r.lvs); if (a.length) fam.push(a.map(r => `${r.id === 0 ? 'あなた' : esc(r.name)}：${E.lvName(r)}（${E.nTxt(r.lvs.from)}〜${E.nTxt(r.lvs.to)}）`).join('／')); }
      if (C.kid) { const K = E.kidRacer(C), I = E.kidPolInfo(C);
        fam.push(`<b>子供：${esc(C.kid.name)}</b>（${E.BIO_L.sex[C.kid.sex]}・${E.kidAge(C)}歳・${C.kid.step ? `連れ子・${C.kid.b}年目${C.kid.bm}月生まれ` : C.kid.adopt ? '養子' : `${C.kid.b}年目${C.kid.bm}月生まれ`}・${C.kid.dy}年目にデビューの年）　性格：${styleLbl(C.kid.ab.style)}・得意戦法：${TACJ[C.kid.ab.ftac]}・成長タイプ：${E.BIO_L.gt[C.kid.gt]}`
          + (K ? `<br>${C.kid.dy}年目にデビュー：${cB(K.cls)}（CPUとして走っている。12月の審査のあとに切り替えられる）` : '')
          + (I && I.cur && I.cur.set ? `<br>成長方針（${I.cur.y}年目${I.cur.h === 1 ? '前期' : '後期'}）：${I.cur.tt || I.cur.pt ? esc(E.kpTxt(I.cur.tt, I.cur.pt)) : '口出ししない'}` : '')); }
      const rel = E.rvIds(C).filter(id => lvTag(id)).map(id => `${esc(racer(id).name)} ${lvTag(id)}`);
      if (fam.length || rel.length) h += `<div class="sec"><h2>家族・関係</h2></div><p class="note">${fam.concat(rel.length ? [rel.join('　')] : []).join('<br>')}</p>`; }
    h += `<div class="sec"><h2>プロフィール</h2></div><div class="rvcards">${E.rvIds(C).map(id => rvCard(id)).join('')}</div>`;
    const H = (C.rvHist || []).slice(-12).reverse();
    if (H.length) {
      const ids = [0, ...E.rvIds(C)];
      h += `<div class="sec"><h2>月ごとの推移</h2><span>級・その月の節（直近12か月）。数字はあなたの能力合計</span></div><div style="overflow-x:auto"><table class="st"><tr><th></th>${ids.map(id => `<th style="color:${id ? E.rvDef(racer(id)).col : 'inherit'}">${esc(racer(id).name.split(/[\s　]/)[0])}</th>`).join('')}</tr>
        ${H.map(e => `<tr><td class="num" style="white-space:nowrap">${e.y}年${e.m}月</td>${ids.map(id => { const x = e.r.find(z => z.id === id); return `<td style="white-space:nowrap;font-size:12px">${x ? `${cB(x.c)}${id === 0 ? ` <b class="num">${x.s}</b>` : ''}<br><small>${esc(x.res)}</small>` : '—'}</td>`; }).join('')}</tr>`).join('')}</table></div>`;
    }
    h += `<div class="cta" style="margin-top:18px"><button class="btn primary" id="rvBack">キャリア表へ</button></div>`;
    $('#crBody').innerHTML = h; $('#rvBack').onclick = () => hub(); show('#scr-career'); window.scrollTo(0, 0);
  }

