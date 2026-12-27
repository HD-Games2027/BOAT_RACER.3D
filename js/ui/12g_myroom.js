  // ---- マイルーム（2026-12-27 依頼）：トロフィーと表彰状の展示、開催ごとの記録、あなたとライバルのグラフ。記録の形は 10k_myroom.js ----
  const RM_G = ['SG', 'G1', 'G2', 'G3', '一般'], RM_N = { SG: 'SG優勝', G1: 'G1優勝', G2: 'G2優勝', G3: 'G3優勝', '一般': '一般戦優勝' };
  const RM_K = { rate: ['勝率', '期の勝率（1〜6月と7〜12月で数え直す）', '期ごとの勝率（前期・後期）'], prize: ['賞金', 'その年の獲得賞金の積み上げ', '年ごとの獲得賞金'], w1: ['1着', 'その年の1着の数の積み上げ', '年ごとの1着の数'], v: ['優勝', 'その年の優勝の数の積み上げ', '年ごとの優勝の数'] };
  const rm = { tab: 'room', n: 0, y: 0, k: 'rate', who: 1, all: {} };
  const rmNm = s => esc(s.replace(/^(SG|G1|G2|G3|一般) /, ''));
  const rmIsGP = x => x.g === 'SG' && /グランプリ/.test(x.text);
  // 形は1度だけ置き、棚では use で使い回す（スマホで軽くするため）
  const RM_DEF = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    ${[['Au', '#fff3b8', '#e2ad2b', '#8f6210'], ['Ag', '#ffffff', '#b9c4cc', '#66747f'], ['Cu', '#ffe0c2', '#c9834a', '#74421c'], ['Gl', '#ffffff', '#a9dbe6', '#4d9bb0'], ['Wd', '#c98f55', '#8f5a2b', '#5a3516']].map(([k, a, b, c]) => `<linearGradient id="rm${k}" x1="0" x2="1"><stop offset="0" stop-color="${b}"/><stop offset=".28" stop-color="${a}"/><stop offset=".62" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`).join('')}
    <symbol id="rmSG" viewBox="0 0 80 100"><path d="M20 20C2 18 4 46 26 48M60 20C78 18 76 46 54 48" fill="none" stroke="url(#rmAu)" stroke-width="5"/><path d="M18 10h44c1 26-6 44-18 48v10h-8V58C24 54 17 36 18 10z" fill="url(#rmAu)"/><ellipse cx="40" cy="10" rx="22" ry="4" fill="#8f6210"/><path d="M40 22l3.5 7.5 8 1-6 5.6 1.6 8-7.1-4-7.1 4 1.6-8-6-5.6 8-1z" fill="#fff6d0" opacity=".9"/><path d="M28 68h24l4 8H24z" fill="url(#rmAu)"/><path d="M18 76h44v20H18z" fill="#2a2320"/></symbol>
    <symbol id="rmGP" viewBox="0 0 80 100"><path d="M10 46C10 22 24 10 42 10s30 14 30 34v18c0 5-3 8-8 8H50L42 56H12z" fill="url(#rmAu)"/><path d="M8 40h34c4 0 6 3 6 7s-2 7-6 7H9c-2-4-2-10-1-14z" fill="#22333d"/><path d="M12 43h24" stroke="#7fb3c6" stroke-width="2.5" stroke-linecap="round"/><path d="M26 17c12-7 30-3 38 10" fill="none" stroke="#fff9dc" stroke-width="3" stroke-linecap="round" opacity=".85"/><path d="M34 70h12v6H34z" fill="#8f6210"/><path d="M18 76h44v20H18z" fill="#2a2320"/></symbol>
    <symbol id="rmG1" viewBox="0 0 80 100"><path d="M24 24C10 24 12 44 28 46M56 24c14 0 12 20-4 22" fill="none" stroke="url(#rmAg)" stroke-width="4"/><path d="M22 16h36c0 22-5 36-14 40v14h-8V56c-9-4-14-18-14-40z" fill="url(#rmAg)"/><ellipse cx="40" cy="16" rx="18" ry="3.5" fill="#66747f"/><path d="M28 70h24l3 7H25z" fill="url(#rmAg)"/><path d="M20 77h40v19H20z" fill="#3a2a1e"/></symbol>
    <symbol id="rmG2" viewBox="0 0 80 100"><path d="M24 24h32c1 18-5 29-13 32v16h-6V56c-8-3-14-14-13-32z" fill="url(#rmCu)"/><ellipse cx="40" cy="24" rx="16" ry="3" fill="#74421c"/><path d="M28 72h24l3 6H25z" fill="url(#rmCu)"/><path d="M21 78h38v18H21z" fill="#3a2a1e"/></symbol>
    <symbol id="rmG3" viewBox="4 12 72 88"><path d="M40 20l15 14-5 44H30l-5-44z" fill="url(#rmGl)" stroke="#4d9bb0"/><path d="M40 20v58M25 34l15 8 15-8" fill="none" stroke="#fff" stroke-width="1.5" opacity=".9"/><path d="M22 78h36v18H22z" fill="#24404b"/></symbol>
    <symbol id="rmN" viewBox="10 30 60 66"><path d="M20 38h40v30c0 12-11 20-20 24-9-4-20-12-20-24z" fill="url(#rmWd)"/><path d="M27 45h26v22c0 8-7 13-13 16-6-3-13-8-13-16z" fill="url(#rmAu)"/><path d="M34 60l5 5 9-11" fill="none" stroke="#6b4a08" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></symbol></defs></svg>`;
  const rmSym = x => rmIsGP(x) ? 'rmGP' : { SG: 'rmSG', G1: 'rmG1', G2: 'rmG2', G3: 'rmG3' }[x.g] || 'rmN';
  const rmCup = x => `<svg viewBox="0 0 80 100" aria-hidden="true"><use href="#${rmSym(x)}"/></svg>`;

  function roomView() {
    const N = (C.gen || []).length + 1; if (!rm.n || rm.n > N) rm.n = N;
    const D = E.mrData(C, rm.n === N ? 0 : rm.n), tabs = [['room', '部屋'], ['log', '記録'], ['graph', 'グラフ']];
    if (D.old) rm.tab = 'room'; else if (!(rm.y >= D.y0 && rm.y <= D.y1) && rm.y !== -1) rm.y = D.y1;
    $('#crSub').textContent = `マイルーム　${D.name}`;
    let h = `${RM_DEF}<div class="rmhead"><h2>マイルーム</h2>${N > 1 ? `<select id="rmGen" aria-label="だれの部屋か">${Array.from({ length: N }, (_, i) => N - i).map(n => `<option value="${n}"${n === rm.n ? ' selected' : ''}>${n}代目 ${esc(n === N ? racer(0).name : C.gen[n - 1].name)}</option>`).join('')}</select>` : ''}</div>`;
    if (!D.old) h += `<div class="seg rmtab">${tabs.map(([k, l]) => `<button data-rmt="${k}" aria-pressed="${rm.tab === k}">${l}</button>`).join('')}</div>`;
    h += D.old ? rmOld(D) : rm.tab === 'room' ? rmRoom(D) : rm.tab === 'log' ? rmLog(D) : rmGraph(D);
    h += `<div class="cta" style="margin-top:18px"><button class="btn primary" id="rmBack">${C.phase === 'end' ? '生涯成績へ' : 'キャリア表へ'}</button></div>`;
    $('#crBody').innerHTML = h; show('#scr-career');
    const re = () => { const y = window.scrollY; roomView(); window.scrollTo(0, y); }, on = (q, f) => document.querySelectorAll('#crBody ' + q).forEach(b => { b.onclick = () => f(b); });
    $('#rmBack').onclick = () => { hub(); window.scrollTo(0, 0); };
    const sel = $('#rmGen'); if (sel) sel.onchange = () => { rm.n = +sel.value; rm.y = 0; rm.who = 1; rm.all = {}; roomView(); };
    on('[data-rmt]', b => { rm.tab = b.dataset.rmt; re(); });
    on('[data-rmy]', b => { rm.y = +b.dataset.rmy; re(); });
    on('[data-rmk]', b => { rm.k = b.dataset.rmk; re(); });
    on('[data-rmw]', b => { rm.who = +b.dataset.rmw; re(); });
    on('[data-rmall]', b => { rm.all[b.dataset.rmall] = 1; re(); });
    on('[data-rmv]', b => rmModal(rmWin(D.hist[+b.dataset.rmv])));
    on('[data-rma]', b => rmModal(rmCert(D, D.aw[+b.dataset.rma])));
    const yb = document.querySelector('#crBody .rmyr [aria-pressed=true]'); if (yb) yb.parentNode.scrollLeft = yb.offsetLeft - yb.parentNode.clientWidth / 2 + yb.offsetWidth / 2;
    if (rm.tab === 'graph' && !D.old) rmTouch();
  }
  function rmModal(html) {
    const old = document.querySelector('.rvmodal'); if (old) old.remove();
    const el = document.createElement('div'); el.className = 'rvmodal rmmodal'; el.innerHTML = `<div>${html}<div class="cta" style="margin:12px 0 0"><button class="btn primary">閉じる</button></div></div>`;
    el.onclick = e => { if (e.target === el || e.target.closest('.btn')) el.remove(); };
    document.body.appendChild(el);
  }

  // ---- 部屋：壁の表彰状と、格ごとの棚 ----
  function rmRoom(D) {
    const aw = D.aw.map((a, i) => [a, i]).filter(([a]) => a.got && a.got.length).reverse(), V = D.hist.map((x, i) => [x, i]).filter(([x]) => x.code === 'V').reverse();
    let h = `<div class="rmroom"><div class="rmwall"><div class="rmsign">年間表彰</div>${aw.length ? `<div class="rmcerts">${aw.map(([a, i]) => `<button class="rmcert" data-rma="${i}"><i>表彰状</i><b>${esc(a.got[0])}</b>${a.got.length > 1 ? `<small>ほか${a.got.length - 1}つ</small>` : ''}<em>${a.year}年目</em></button>`).join('')}</div>` : `<p class="rmnone">${D.now ? '表彰状はまだない。12月の年間表彰で受賞すると、ここに飾られる。' : 'この代の受賞はなし。'}</p>`}</div>`;
    for (const g of RM_G) {
      const L = V.filter(([x]) => x.g === g), w = g === '一般' ? 5 : 4, cap = w * 2, all = rm.all[g] || L.length <= cap, Q = all ? L : L.slice(0, cap), row = i => Q.slice(i * w, i * w + w);
      h += `<div class="rmshelf${g === '一般' ? ' sm' : ''}"><div class="rmlab">${gB(g)} ${RM_N[g]}<span>${L.length ? `${L.length}回` : D.now ? 'まだない' : 'なし'}</span></div>${Array.from({ length: Math.max(1, Math.ceil(Q.length / w)) }, (_, j) => `<div class="rmrow">${row(j).map(([x, i]) => `<button class="rmtro" data-rmv="${i}" aria-label="${x.y}年目 ${rmNm(x.name)} 優勝">${rmCup(x)}<b>${rmNm(x.name)}</b><small>${x.y}年目 ${x.m}月</small></button>`).join('')}</div>`).join('')}${all ? '' : `<button class="rmmore" data-rmall="${g}">残り${L.length - cap}個も出す</button>`}</div>`;
    }
    h += `</div>${V.length ? '<p class="note">トロフィーと表彰状は、押すと大きく見られる。</p>' : ''}`;
    if (D.fest.length) h += `<div class="sec"><h2>水神祭</h2></div><table class="st">${D.fest.map(x => `<tr><th>${x.lb.join('・')}</th><td class="nm">${x.y}年目 ${x.m}月　${gB(x.g)} ${rmNm(x.name)}</td></tr>`).join('')}</table>`;
    return h;
  }
  const rmRides = r => rides(r ? r.split(',').map(p => +p || p) : []);
  const rmWin = x => `<div class="rmbig">${rmCup(x)}</div><h3>${gB(x.g)} ${rmNm(x.name)}</h3><p class="note" style="margin:0 0 8px">${x.y}年目 ${x.m}月　<b>${esc(x.text)}</b>${rmIsGP(x) ? '　黄金のヘルメット' : ''}</p><div class="kim"><div><span>着順</span>${rmRides(x.r)}</div>${x.mr != null ? `<div><span>節の勝率</span><b class="num">${x.mr.toFixed(2)}</b></div>` : ''}</div>`;
  const rmCert = (D, a) => `<div class="rmpaper"><i>表彰状</i><h3>${esc(D.name)} 殿</h3>${a.got.map(t => `<b>${esc(t)}</b>`).join('')}<p>あなたは${a.year}年目の競走において優秀な成績を収められました。よってここにこれを表彰します。</p>${a.me ? `<small>年間勝率 ${r2(a.me[0])}　1着 ${a.me[1]}回　優勝 ${a.me[2]}回　獲得賞金 ${fmtM(a.me[3])}</small>` : ''}<em>${a.year}年目 12月</em></div>`;
  // この記録ができる前に代替わりした代：格ごとの数だけ
  function rmOld(D) {
    const S = D.old;
    return `<div class="rmroom">${S.v.map(([g, n]) => `<div class="rmshelf${g === '一般' ? ' sm' : ''}"><div class="rmlab">${gB(g)} ${RM_N[g]}<span>${n ? `${n}回` : 'なし'}</span></div><div class="rmrow">${n ? `<div class="rmtro">${rmCup({ g, text: '' })}<b>×${n}</b></div>` : ''}</div></div>`).join('')}</div>
      <div class="kim"><div><span>選手生活</span><b class="num">${S.years}<small>年</small></b></div><div><span>通算出走・1着</span><b class="num">${S.n}・${S.w1}</b></div><div><span>優勝・優出</span><b class="num">${S.vAll}・${S.yuAll}</b></div><div><span>生涯獲得賞金</span><b class="num">${fmtM(S.prize)}</b></div><div><span>年間表彰</span><b class="num">${S.awards}</b></div></div>
      <p class="note">この代の開催ごとの記録は残っていない（マイルームができる前に代替わりしたため）。</p>`;
  }

  // ---- 年の選択（0＝全部の年）----
  const rmYears = D => `<div class="rmyr"><button data-rmy="-1" aria-pressed="${rm.y === -1}">経年</button>${Array.from({ length: D.y1 - D.y0 + 1 }, (_, i) => D.y1 - i).map(y => `<button data-rmy="${y}" aria-pressed="${rm.y === y}">${y}年目</button>`).join('')}</div>`;
  const rmAdd = L => L.reduce((t, q) => { t.n += q.n; t.F += q.F; t.sts += q.sts; t.stn += q.stn; t.pts += q.pts; t.v += q.v; q.p.forEach((x, i) => { t.p[i] += x; }); return t; }, { n: 0, p: [0, 0, 0, 0, 0, 0], F: 0, sts: 0, stn: 0, pts: 0, v: 0 });
  const rmPc = (a, n) => n ? (a / n * 100).toFixed(1) + '%' : '—';
  // ---- 記録：年ごとの成績と、その年の開催 ----
  function rmLog(D) {
    const me = D.P[0], ys = Object.values(me.yr);
    let h = rmYears(D);
    if (rm.y === -1) {
      const t = rmAdd(ys), aw = D.aw.reduce((s, a) => s + (a.got ? a.got.length : 0), 0);
      h += `<div class="kim"><div><span>通算出走・1着</span><b class="num">${t.n}・${t.p[0]}</b></div><div><span>優勝</span><b class="num">${D.hist.filter(x => x.code === 'V').length}</b></div><div><span>3連対率</span><b class="num">${rmPc(t.p[0] + t.p[1] + t.p[2], t.n)}</b></div><div><span>年間表彰</span><b class="num">${aw}</b></div></div>
        <div style="overflow-x:auto"><table class="st rmy"><tr><th></th><th>級</th><th>勝率</th><th>1着</th><th>優勝・優出</th></tr>${ys.slice().reverse().map(q => { const R = D.rev.filter(v => v.year === q.y), H = D.hist.filter(x => x.y === q.y), v = H.filter(x => x.code === 'V').length;
          return `<tr><td><button class="rmlink" data-rmy="${q.y}">${q.y}年目</button></td><td>${R.map(x => cB(x.to)).join(' ')}</td><td class="num">${R.map(x => r2(x.rate)).join('・') || '—'}</td><td class="num">${q.p[0]}<small>／${q.n}</small></td><td class="num">${v}・${v + H.filter(x => x.code === 'Y').length}</td></tr>`; }).join('')}</table></div>`;
      return h;
    }
    const q = me.yr[rm.y], H = D.hist.filter(x => x.y === rm.y), a = D.aw.find(x => x.year === rm.y);
    h += `<div class="kim"><div><span>出走・1着</span><b class="num">${q.n}・${q.p[0]}</b></div><div><span>3連対率</span><b class="num">${rmPc(q.p[0] + q.p[1] + q.p[2], q.n)}</b></div><div><span>優勝</span><b class="num">${H.filter(x => x.code === 'V').length}</b></div><div><span>獲得賞金</span><b class="num">${q.prize != null ? fmtM(q.prize) : '—'}</b></div></div>`;
    if (a && a.got.length) h += `<p class="note"><b>年間表彰</b>：${a.got.map(esc).join('・')}</p>`;
    return h + (H.length ? `<div class="rmev">${H.slice().reverse().map(x => `<div class="${x.code === 'V' ? 'v' : ''}"><span class="num">${x.m}月</span><div>${x.g !== '—' ? gB(x.g) : ''} <b>${rmNm(x.name)}</b><small>${esc(x.text)}${x.mr != null ? `　節の勝率 ${x.mr.toFixed(2)}` : ''}</small>${x.r ? rmRides(x.r) : ''}</div></div>`).join('')}</div>` : '<p class="note">この年の開催はまだ終わっていない。</p>');
  }

  // ---- グラフ：あなた（濃い線）と、選んだライバル（色の線）。ほかのライバルは灰色 ----
  let rmG = null;
  const RM_F = { rate: x => x.toFixed(2), prize: x => fmtMs(x), w1: x => x + '回', v: x => x + '回' };
  function rmGraph(D) {
    const one = rm.y !== -1, k = rm.k; if (rm.who >= D.P.length) rm.who = D.P.length - 1;
    // 点の並び：単年は月、経年は年（勝率だけ期ごと）
    let xs, get, cut = -1;
    if (one) { xs = Array.from({ length: 12 }, (_, i) => ({ l: `${i + 1}月`, t: i + 1 })); get = p => { const q = p.yr[rm.y]; return xs.map((_, i) => { const a = q && q.mo && q.mo[i]; return a ? a[k] : null; }); }; if (k === 'rate') cut = 6; }
    else { const Y = Array.from({ length: D.y1 - D.y0 + 1 }, (_, i) => D.y0 + i);
      xs = k === 'rate' ? Y.flatMap(y => [{ l: `${y}年目 前期`, t: y }, { l: `${y}年目 後期`, t: '' }]) : Y.map(y => ({ l: `${y}年目`, t: y }));
      get = p => k === 'rate' ? Y.flatMap(y => p.yr[y] ? p.yr[y].h : [null, null]) : Y.map(y => { const q = p.yr[y]; return !q ? null : k === 'prize' ? q.prize : k === 'v' ? q.v : q.full ? q.p[0] : null; }); }
    const S = (one && !D.now ? D.P.slice(0, 1) : D.P).map((p, i) => ({ name: p.name, me: p.me, i, col: p.me ? '#14202a' : i === rm.who ? p.col : '#c3ccd3', on: p.me || i === rm.who, v: get(p) }));
    let h = rmYears(D) + `<div class="seg rmk">${Object.keys(RM_K).map(x => `<button data-rmk="${x}" aria-pressed="${k === x}">${RM_K[x][0]}</button>`).join('')}</div>`;
    if (S.length > 1) h += `<div class="rmwho">${D.P.slice(1).map((p, i) => `<button data-rmw="${i + 1}" aria-pressed="${rm.who === i + 1}" style="--rc:${p.col}"><i></i>${esc(p.name)}</button>`).join('')}</div>`;
    h += `<div class="rmcht"><div class="rmct"><b>${one ? `${rm.y}年目の${RM_K[k][0]}` : `${RM_K[k][0]}の移り変わり`}</b><small>${RM_K[k][one ? 1 : 2]}</small></div>`;
    const has = S.some(s => s.v.some(x => x != null));
    if (!has) h += `<p class="rmnone">${k === 'prize' && !(one && rm.y === D.y1) ? '賞金の移り変わりは、これから月ごとに記録していく。それより前の分は残っていない。' : one && !D.now ? '代替わりのあとは、月ごとの記録がない。' : 'まだ記録がない。'}</p></div>`;
    else { rmG = { S, xs, k, cut }; h += rmLine(rmG) + '<div class="rmread" id="rmRead"></div></div>'; }
    // 着順の割合と、同じ範囲の成績表
    const T = D.P.map(p => { const L = one ? [p.yr[rm.y]].filter(Boolean) : Object.values(p.yr), t = rmAdd(L), F = L.filter(q => q.full), pr = L.map(q => q.prize), hs = L.flatMap(q => q.h).filter(x => x != null);
      return { p, t, okN: F.length > 0, part: F.length < L.length, rate: F.length === L.length && t.pts && t.n ? t.pts / t.n : null, avg: hs.length ? hs.reduce((a, b) => a + b, 0) / hs.length : null, prize: pr.length && pr.every(x => x != null) ? pr.reduce((a, b) => a + b, 0) : null }; });
    if (T.some(x => x.okN)) h += `<div class="rmcht"><div class="rmct"><b>着順の割合</b><small>${one ? `${rm.y}年目` : '全部の年'}</small></div><div class="rmkey">${['1着', '2着', '3着', '4〜6着', 'F・失格など'].map((l, i) => `<span><i class="p${i}"></i>${l}</span>`).join('')}</div>${T.filter(x => x.okN && x.t.n).map(({ p, t }) => { const a = [t.p[0], t.p[1], t.p[2], t.p[3] + t.p[4] + t.p[5]], b = a.concat(t.n - a.reduce((x, y) => x + y, 0));
      return `<div class="rmst"><span class="${p.me ? 'me' : ''}">${esc(p.name)}</span><div role="img" aria-label="${b.map((x, i) => ['1着', '2着', '3着', '4から6着', 'Fなど'][i] + x + '回').join('、')}">${b.map((x, i) => x ? `<i class="p${i}" style="flex:${x}">${x / t.n >= .11 ? Math.round(x / t.n * 100) + '%' : ''}</i>` : '').join('')}</div></div>`; }).join('')}</div>`;
    let ap = false;
    h += `<div class="sec"><h2>くらべる表</h2><span>${one ? `${rm.y}年目` : `${D.y0}〜${D.y1}年目`}</span></div><div style="overflow-x:auto"><table class="st rmcmp"><tr><th></th><th>勝率</th><th>3連対率</th><th>平均ST</th><th>優勝</th><th>賞金</th></tr>${T.map(({ p, t, okN, rate, avg, prize }) => { if (rate == null && avg != null) ap = true;
      return `<tr class="${p.me ? 'me' : ''}"><td class="nm">${esc(p.name)}</td><td>${rate != null ? r2(rate) : avg != null ? `約${r2(avg)}` : '—'}</td><td>${okN ? rmPc(t.p[0] + t.p[1] + t.p[2], t.n) : '—'}</td><td>${t.stn ? (t.sts / t.stn).toFixed(2).replace(/^0/, '') : '—'}</td><td>${t.v}</td><td>${prize != null ? fmtMs(prize) : '—'}</td></tr>`; }).join('')}</table></div>`;
    const N = []; if (ap) N.push('「約」は前期と後期の勝率の平均。'); if (D.lf && (D.lf.y > 1 || D.lf.m > 1)) N.push(`ライバルの着順と全員のSTは、${D.lf.y}年目${D.lf.m}月からの記録で数えている。`); if (T.some(x => x.prize == null)) N.push('賞金の「—」は、記録のない年を含むため。');
    return h + (N.length ? `<p class="note">${N.join('')}</p>` : '');
  }
  const rmNice = (a, b) => { const s0 = (b - a) / 5 || 1, m = Math.pow(10, Math.floor(Math.log10(s0))), s = [1, 2, 2.5, 5, 10].map(x => x * m).find(x => x >= s0 - 1e-9); return s; };
  function rmLine(G) {
    const W = 340, H = 210, L = G.k === 'prize' ? 50 : 34, R = 10, T = 10, B = 24, A = G.S.flatMap(s => s.v).filter(x => x != null), cnt = G.k === 'w1' || G.k === 'v';
    let a = G.k === 'rate' ? Math.min(...A) : 0, b = Math.max(...A, cnt ? 4 : 0); if (b - a < .5 && !cnt) b = a + 1;
    let st = rmNice(a, b); if (cnt) st = Math.max(1, Math.ceil(st)); a = Math.floor(a / st) * st; b = Math.ceil(b / st - 1e-9) * st;
    const n = G.xs.length, X = i => n < 2 ? (L + W - R) / 2 : L + 6 + (W - R - L - 12) * i / (n - 1), Y = v => T + (H - T - B) * (1 - (v - a) / (b - a)), f = v => G.k === 'prize' ? (v >= 10000 ? +(v / 10000).toFixed(2) + '億' : v ? v.toLocaleString() + '万' : '0') : G.k === 'rate' ? +v.toFixed(1) : v;
    Object.assign(G, { X, W, T, H, B, Y });
    let o = ''; for (let v = a; v <= b + 1e-9; v += st) o += `<path d="M${L} ${Y(v).toFixed(1)}H${W - R}" stroke="#e3e9ed"/><text x="${L - 5}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${f(v)}</text>`;
    const tk = G.xs.map((x, i) => [x, i]).filter(([x]) => x.t !== ''), sk = Math.ceil(tk.length / 12); tk.forEach(([x, i], j) => { if (j % sk === 0) o += `<text x="${X(i).toFixed(1)}" y="${H - 7}" text-anchor="middle">${x.t}</text>`; });
    for (const s of G.S.slice().sort((p, q) => (p.me ? 2 : p.on ? 1 : 0) - (q.me ? 2 : q.on ? 1 : 0))) {
      let d = '', pen = false, last = -1, dots = '';
      s.v.forEach((v, i) => { if (v == null) { pen = false; return; } if (i === G.cut) pen = false; const p = `${X(i).toFixed(1)} ${Y(v).toFixed(1)}`; d += (pen ? 'L' : 'M') + p; pen = true; last = i;
        const alone = (i === 0 || s.v[i - 1] == null || i === G.cut) && (i === n - 1 || s.v[i + 1] == null || i + 1 === G.cut); if (alone || (s.on && n <= 12)) dots += `<circle cx="${X(i).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="${s.on ? 3 : 2}" fill="${s.col}"/>`; });
      if (last < 0) continue;
      o += `<path d="${d}" fill="none" stroke="${s.col}" stroke-width="${s.on ? 2.25 : 1.5}" stroke-linejoin="round" stroke-linecap="round"/>${dots}`; if (s.on) o += `<circle cx="${X(last).toFixed(1)}" cy="${Y(s.v[last]).toFixed(1)}" r="4.5" fill="${s.col}" stroke="#fff" stroke-width="2"/>`;
    }
    return `<svg id="rmSvg" class="rmsvg" viewBox="0 0 ${W} ${H}" tabindex="0" role="img" aria-label="${RM_K[G.k][0]}のグラフ。左右のキーで1つずつ読める">${o}<path id="rmX" d="" stroke="#64768a"/></svg>`;
  }
  // 触れた所の値を、全員分グラフの下に出す
  function rmTouch() {
    const sv = $('#rmSvg'), G = rmG; if (!sv || !G) return;
    let at = 0; G.S.forEach(s => s.v.forEach((v, i) => { if (v != null) at = Math.max(at, i); }));
    const put = i => { at = Math.max(0, Math.min(G.xs.length - 1, i)); $('#rmX').setAttribute('d', `M${G.X(at).toFixed(1)} ${G.T}V${G.H - G.B}`);
      const L = G.S.slice().sort((p, q) => (q.v[at] ?? -1) - (p.v[at] ?? -1));
      $('#rmRead').innerHTML = `<b>${G.xs[at].l}</b>${L.map(s => `<div class="${s.on ? 'on' : ''}"><i style="background:${s.col}"></i><span>${esc(s.name)}</span><b class="num">${s.v[at] == null ? '—' : RM_F[G.k](s.v[at])}</b></div>`).join('')}`; };
    const mv = e => { const r = sv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * G.W; let b = 0; G.xs.forEach((_, i) => { if (Math.abs(G.X(i) - x) < Math.abs(G.X(b) - x)) b = i; }); if (b !== at) put(b); };
    sv.onpointerdown = mv; sv.onpointermove = mv; sv.onkeydown = e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); put(at + d); } };
    put(at);
  }

