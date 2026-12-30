  // ---- 級別審査 ----
  // ---- 年間表彰（12月のSG終了後）----
  // ---- 定年・生涯成績（③ 2026-12-03）：55歳の年の12月のあと ----
  function endView() {
    const L = C.ending || E.lifeSum(C), pc = x => (x * 100).toFixed(1) + '%';
    $('#crSub').textContent = `${L.y || L.years}年目　定年引退`;
    const row = (lb, a) => a.filter(([, n]) => n).map(([g, n]) => `${g !== '一般' ? gB(g) : '一般'} ${n}`).join('　') || '—';
    let h = `<div class="review"><div class="eyebrow">${L.years}年の選手生活、おつかれさまでした</div>
      <h3 style="margin:4px 0 2px">${esc(L.name)}</h3><p class="note" style="margin:0 0 6px">${L.age}歳・最終級別 ${cB(L.cls)}・最高級別 ${cB(L.best)}</p>
      <div class="kim"><div><span>通算出走</span><b class="num">${L.n}</b></div><div><span>1着</span><b class="num">${L.w1}</b></div><div><span>2連対率</span><b class="num">${pc(L.r2)}</b></div><div><span>3連対率</span><b class="num">${pc(L.r3)}</b></div>
      <div><span>優勝</span><b class="num">${L.vAll}</b></div><div><span>優出</span><b class="num">${L.yuAll}</b></div><div><span>平均ST</span><b class="num">${L.st != null ? L.st.toFixed(2) : '—'}</b></div><div><span>F・L・転覆</span><b class="num">${L.F}・${L.L}・${L.T}</b></div>
      <div><span>生涯獲得賞金</span><b class="num">${fmtM(L.prize)}</b></div><div><span>年間表彰</span><b class="num">${L.awards}</b></div></div></div>
      <div class="sec"><h2>格別の優勝・優出</h2></div><table class="st"><tr><th>優勝</th><td>${row('優勝', L.v)}</td></tr><tr><th>優出</th><td>${row('優出', L.yu)}</td></tr></table>
      ${festLog()}${L.gen && L.gen.length ? `<div class="sec"><h2>家系</h2></div><table class="st">${L.gen.map(g => `<tr><td>${g.n}代目</td><td class="nm">${esc(g.name)}</td><td class="num">${g.sum.years}年・${g.sum.n}走・優勝${g.sum.vAll}</td><td class="nm">→ ${esc(g.to)}</td></tr>`).join('')}<tr><td>${L.gen.length + 1}代目</td><td class="nm">${esc(L.name)}</td><td class="num">${L.n}走・優勝${L.vAll}</td><td></td></tr></table>` : ''}
      ${L.from && (L.from.y > 1 || L.from.m > 1) ? `<p class="note">出走・着順・STの通算は ${L.from.y}年目${L.from.m}月から数えています（それより前の保存データには記録がないため）。</p>` : ''}
      <div class="cta" style="margin-top:18px"><button class="btn" id="crRoom">マイルーム</button><button class="btn primary" id="crSetup">トップへ</button></div>`;
    $('#crBody').innerHTML = h; $('#crRoom').onclick = () => roomView();
    $('#crSetup').onclick = () => { goTop(); };
    show('#scr-career');
  }
  function awardView() {
    const A = C.award; if (!A) { E.closeAward(C); save(); return reviewView(); }
    const nm = x => `${cB(x.cls)} <b>${esc(x.name)}</b>${rvB(x.id)}${x.id === 0 ? '<em class="you">あなた</em>' : ''}`;
    const winsTxt = x => ['SG', 'G1', 'G2', 'G3', '一般'].filter(g => x.wins[g]).map(g => `${g}×${x.wins[g]}`).join('・') || '優勝なし';
    const card = (title, x, stat, big) => x ? `<div class="aw ${big ? 'big' : ''} ${x.id === 0 ? 'me' : ''}"><div class="at">${title}</div><div class="an">${nm(x)}</div><div class="as">${stat}</div></div>` : '';
    $('#crSub').textContent = `${A.year}年目　年間表彰`;
    let h = `<div class="awhead"><div class="eyebrow">SG 波頭グランプリが終わり、${A.year}年目の表彰が決まりました</div><h2>${A.year}年目 年間表彰</h2></div>`;
    if (A.got.length) h += `<div class="awgot"><b>受賞：${A.gotL.join('・')}</b></div>`;
    h += `<div class="awgrid">`;
    h += card('最優秀選手', A.mvp, `${winsTxt(A.mvp)}　年間勝率 ${r2(A.mvp.rate)}`, true);
    A.yu.forEach(x => { h += card('優秀選手', x, `${winsTxt(x)}　勝率 ${r2(x.rate)}`); });
    h += card('最高勝率選手', A.rate, `年間勝率 <b class="num">${r2(A.rate ? A.rate.rate : 0)}</b>（${A.rate ? A.rate.n : 0}走）`);
    h += card('最多勝利選手', A.win, `1着 <b class="num">${A.win ? A.win.w1 : 0}</b>回（${A.win ? A.win.n : 0}走）`);
    if (A.money) h += card('最多賞金獲得選手', A.money, `獲得賞金 <b class="num">${fmtM(A.money.prize)}</b>`);
    h += card('最多優勝選手', A.v, `優勝 <b class="num">${A.v ? A.v.v : 0}</b>回（${A.v ? winsTxt(A.v) : ''}）`);
    h += `</div><p class="note">最優秀・優秀選手は優勝の格（SG→G1→G2→G3→一般の優勝数の順）で比べ、同じなら年間勝率。最高勝率は年間${A.minN}走（全選手の出走数の中央値）以上が対象。</p>`;
    const me = A.me;
    if (me) h += `<div class="sec"><h2>あなたの年間成績</h2></div><div class="kim">
      <div><span>年間勝率</span><b class="num">${me.n ? r2(me.rate) : '—'}</b></div><div><span>勝率順位</span><b class="num">${A.ranks.rate}<small>／${NR()}</small></b></div>
      <div><span>出走・1着・2着</span><b class="num">${me.n}・${me.w1}・${me.w2}</b></div><div><span>優出・優勝</span><b class="num">${me.yu}・${me.v}</b></div>
      <div><span>優勝の内訳</span><b style="font-size:15px">${winsTxt(me)}</b></div><div><span>獲得賞金</span><b class="num">${fmtM(me.prize)}<small>（${A.ranks.money || '—'}位）</small></b></div><div><span>表彰順位</span><b class="num">${A.ranks.mvp}<small>位</small></b></div>
      ${me.F ? `<div><span>フライング</span><b class="num">${me.F}</b></div>` : ''}</div>`;
    if (A.grand.length) h += `<div class="sec"><h2>${A.year}年目の重賞優勝者</h2></div><div style="overflow-x:auto"><table class="st">${A.grand.map(x => `<tr class="${x.id === 0 ? 'me' : ''}"><td class="num">${x.m}月</td><td>${gB(x.g)}</td><td class="nm">${esc(x.name.replace(/^(SG|G1|G2|G3|一般) /, ''))}</td><td style="font-weight:700">${esc(racer(x.id).name)}${rvB(x.id)}</td></tr>`).join('')}</table></div>`;
    h += `<div class="cta" style="margin-top:18px"><button class="btn" id="crSetup">中断してトップへ（保存済み）</button><button class="btn primary" id="crAwNext">後期の級別審査へ</button></div>`;
    $('#crBody').innerHTML = h;
    $('#crSetup').onclick = () => { goTop(); };
    $('#crAwNext').onclick = () => { E.closeAward(C); save(); hub(); };
    show('#scr-career');
  }

  function reviewView() {
    const rv = C.review, me = racer(0);
    const lv = { A1: 3, A2: 2, B1: 1, B2: 0 }, dir = lv[rv.me.to] - lv[rv.me.from];
    $('#crSub').textContent = `${rv.year}年目 ${rv.half}　級別審査`;
    let h = C.ff ? `<div class="review"><div class="eyebrow">早送り：${rv.year}年目の年末</div><h3 style="margin:4px 0">${esc(me.name)}は引退。子供のデビューは来年</h3></div><div hidden>` : '';
    h += `<div class="review"><div class="eyebrow">${rv.half}の成績で級別が決まりました</div>
      <div class="clsmove">${cB(rv.me.from)}<span>→</span>${cB(rv.me.to)}<b>${dir > 0 ? '昇級！' : dir < 0 ? '降級' : '残留'}</b></div>
      <div class="kim"><div><span>勝率</span><b class="num">${r2(rv.me.rate)}</b></div><div><span>順位</span><b class="num">${rv.me.rank}<small>／${NR()}</small></b></div><div><span>出走・1着</span><b class="num">${rv.me.n}・${rv.me.w1}</b></div><div><span>優出・優勝</span><b class="num">${rv.me.yu}・${rv.me.v}</b></div>
      <div><span>事故率</span><b class="num" style="${rv.me.accB2 ? 'color:var(--bad)' : ''}">${r2(rv.me.acc || 0)}<small>（事故点${Math.floor(rv.me.ap ?? 0)}・F${rv.me.F || 0}）</small></b></div><div><span>期の賞金</span><b class="num">${fmtM(rv.me.prize)}</b></div></div>
      ${rv.me.accB2 ? `<p class="lead" style="margin:6px 0 0;color:var(--bad)"><b>事故率 ${r2(rv.me.acc)}（0.70を超えた）ため、勝率に関係なくB2</b></p>` : ''}${rv.me.lvB2 ? `<p class="lead" style="margin:6px 0 0;color:#c2255c"><b>産休・育休のため、B2で復帰</b></p>` : ''}</div>${C.ff ? '</div>' : ''}`;
    if (rv.rvTalk) h += rvTalkHtml(rv.rvTalk, `ライバルのひとこと（${rv.half}の級別審査）`);
    if (rv.msRet) h += `<div class="rvtalk"><div class="th">師匠 ${esc(rv.msRet.name)}（${rv.msRet.cls}・${rv.msRet.age}歳）が引退</div><div class="rvsay" style="--rc:#5f3dc4">「${esc(rv.msRet.text)}」<small>${rv.msRet.grad ? '卒業した弟子に見送られての引退' : 'まだ卒業していなかった'}</small></div></div>`;
    if (C.awardPtsNote) h += `<p class="lead" style="margin-top:10px"><b>年間表彰の受賞：能力ポイント +${C.awardPtsNote}</b>（成績ポイントとして、毎月の能力調整で振る）</p>`;
    if (rv.gain) h += `<p class="lead" style="margin-top:10px"><b>${rv.gained.join('・')}</b></p>`;   // 昇級の能力ポイントはなし（2026-11-21）
    const counts = { up: 0, down: 0 }; rv.rows.forEach(r => { const d = lv[r.to] - lv[r.from]; if (d > 0) counts.up++; else if (d < 0) counts.down++; });
    h += `<div class="sec"><h2>審査結果</h2><span>昇級${counts.up}人・降級${counts.down}人${rv.accN ? `（うち事故率で強制B2 ${rv.accN}人）` : ''}${rv.lvN ? `（産休・育休でB2 ${rv.lvN}人）` : ''}</span></div>
      <div style="overflow-x:auto"><table class="st"><tr><th></th><th>選手</th><th>級</th><th style="text-align:right">勝率</th><th style="text-align:right">出走</th><th style="text-align:right">優勝</th></tr>${(() => {
        const mi = rv.rows.findIndex(r => r.id === 0), list = pickRows(rv.rows.length, mi, rv.rows.map((r, i) => rvOf(r.id) ? i : -1).filter(i => i >= 0)).map(i => i < 0 ? null : [rv.rows[i], i]);
        return list.map(x => !x ? GAP(6) : (([r, i]) => `<tr class="${trC(r.id)} ${CUTS.includes(i) ? 'cut' : ''}"><td class="r">${i + 1}</td><td class="nm">${esc(r.name)}${rvS(r.id)}</td><td>${cB(r.from)}→${cB(r.to)}${r.accB2 ? '<span class="cb" style="background:var(--bad);color:#fff;margin-left:4px">事故</span>' : ''}${r.lvB2 ? '<span class="cb" style="background:#c2255c;color:#fff;margin-left:4px">休</span>' : ''}</td><td class="pt">${r.n ? r2(r.rate) : '—'}</td><td class="num" style="text-align:right">${r.n}</td><td class="num" style="text-align:right">${r.v}</td></tr>`)(x)).join('');
      })()}</table></div>`;
    if (rv.half === '後期') {
      const ys = C.hist.filter(x => x.year === rv.year);
      const v = ys.filter(x => x.res.code === 'V').length, y = ys.filter(x => x.res.code === 'V' || x.res.code === 'Y').length;
      h += `<div class="sec"><h2>${rv.year}年目の総括</h2></div><div class="kim"><div><span>優勝</span><b class="num">${v}</b></div><div><span>優出</span><b class="num">${y}</b></div>
        <div><span>重賞出場</span><b class="num">${ys.filter(x => x.grade !== '一般' && x.grade !== '—').length}</b></div><div><span>最終級別</span><b>${cB(rv.me.to)}</b></div></div>
        <table class="st">${ys.map(x => `<tr><td class="num">${x.month}月</td><td>${x.grade !== '—' ? gB(x.grade) : ''}</td><td class="nm">${esc(x.name.replace(/^(SG|G1|G2|G3|一般) /, ''))}</td><td style="font-weight:700">${x.res.text}</td></tr>`).join('')}</table>`;
    }
    if (rv.retire && rv.retire.rows.length) h += `<div class="sec"><h2>引退・新人デビュー</h2><span>${rv.retire.rows.length}人が55歳で定年引退し、${rv.year + 1}年目に新人${rv.retire.rows.length}人がデビュー</span></div>
      <table class="st"><tr><th>級</th><th>引退する選手</th><th>年齢</th><th>勝率</th><th>通算優勝</th></tr>${rv.retire.rows.map(x => `<tr><td>${x.cls ? cB(x.cls) : ''}</td><td class="nm">${esc(x.name)}</td><td class="num">${x.age ?? ''}</td><td class="num">${x.n ? x.rate.toFixed(2) : '—'}</td><td class="num">${x.v ?? ''}</td></tr>`).join('')}</table>`;
    if (rv.retire && rv.retire.promo && rv.retire.promo.length) h += `<div class="sec"><h2>繰り上げ</h2><span>定年で空いた枠に、下の級の上位${rv.retire.promo.length}人が${rv.year + 1}年1月から繰り上がる（新人はB2の一番下）</span></div>
      <table class="st"><tr><th>順位</th><th>選手</th><th>級</th></tr>${rv.retire.promo.map(x => `<tr class="${trC(x.id)}"><td class="num">${x.rank ?? ''}</td><td class="nm">${esc(x.name)}${rvS(x.id)}</td><td>${cB(x.from)}→${cB(x.to)}</td></tr>`).join('')}</table>`;
    const G = E.genOpt(C), K = C.kid;   // ⑦c1：子供への切り替え・早送り・エンディング
    if (rv.plEnd) h += `<p class="lead" style="margin-top:12px;color:#5f3dc4"><b>${rv.year}年目の12月のレースで、あなたは55歳の定年を迎えました。</b>${G && G.opts.length > 1 ? '' : '次の画面で生涯成績を振り返ります。'}</p>`;
    if (G && (G.now || G.next || G.ff || G.wait && G.ret)) h += `<div class="rvtalk" style="margin-top:10px"><div class="th">${G.ff ? '早送り：' : ''}子供 ${esc(K.name)}（${G.kid.age}歳）</div><p class="note" style="margin:4px 0">${G.now ? `${K.dy}年目にデビューして、いまCPUとして走っている。切り替えると${rv.year + 1}年目の1月から${esc(K.name)}で続ける（卒業記念はやり直さない）。` : G.next ? `${rv.year + 1}年目にデビュー。いま切り替えると、${esc(K.name)}の卒業記念競走から始まる。` : `${K.dy}年目（20歳）にデビューの年を迎える（あと${K.dy - rv.year}年）。早送りすると、ほかの選手は毎年ふつうに走り、デビューの前の年の12月にまた選べる。`}<br>切り替えると元には戻せない。元のあなたは${rv.plEnd || G.ff ? '引退して' : 'CPUとして55歳の定年まで走り、'}${esc(K.name)}の師匠（親）になる。ライバルは${esc(K.name)}の同期5人（二世がいれば必ず入る）に代わる。</p></div>`;
    const LBL = { switch: `${K ? esc(K.name) : '子供'}に切り替える`, ff: 'デビューまで早送り', end: '引退してエンディング', stay: rv.half === '後期' ? `${rv.year + 1}年目へ（自分で続ける）` : '後期（7月）へ' };
    const btns = G ? G.opts.map(a => `<button class="btn ${a === 'stay' || (a === 'switch' && G.ret) ? 'primary' : ''}" data-gen="${a}">${LBL[a]}</button>`).join('') : `<button class="btn primary" id="crNextP">${rv.plEnd ? '引退（生涯成績へ）' : rv.half === '後期' ? `${rv.year + 1}年目へ` : '後期（7月）へ'}</button>`;
    h += `<div class="cta" style="margin-top:18px;flex-wrap:wrap"><button class="btn" id="crSetup">中断してトップへ（保存済み）</button>${btns}</div>`;
    $('#crBody').innerHTML = h;
    $('#crSetup').onclick = () => { goTop(); };
    const nx = $('#crNextP'); if (nx) nx.onclick = () => { E.afterReview(C); save(); hub(); };
    let arm = null;
    document.querySelectorAll('[data-gen]').forEach(b => b.onclick = () => { const a = b.dataset.gen;
      if ((a === 'switch' || a === 'end') && arm !== a) { arm = a; document.querySelectorAll('[data-gen]').forEach(x => { x.textContent = LBL[x.dataset.gen]; }); b.textContent = a === 'switch' ? 'もう一度押すと切り替え（戻せない）' : 'もう一度押すとエンディング'; return; }
      b.disabled = true; setTimeout(() => { E.genGo(C, a); save(); hub(); window.scrollTo(0, 0); }, 20); });
    show('#scr-career');
  }

  $('#crStart').onclick = () => start();
  $('#crResume').onclick = () => hub();
  const reload = () => { C = store.get(KEY); if (C && C.v !== 2) C = null; if (C && E.migrate(C)) save(); };
  // 前のセーブを男女半々へ（1回だけ）。アカウントのデータを確かめ終わってから、変える前の写しを残して変える
  //  アカウントを読めなかったとき（error）は変えない：古い端末のデータを変えて保存すると、アカウントの進んだデータを上書きしてしまう。写しを置けないときも変えない
  //  途中でエラーになっても元のままにするため、写し取ったものを変えてから入れ替える
  const canHalf = () => store.ready() && store.status() !== 'error';
  E.half.before = c => canHalf() && store.backup(c);
  function toHalf() {
    if (!C || C.sexVer || C.month !== 1 || !canHalf()) return;   // 2月以降のセーブは、次の1月に変わる（startMonth）
    try { const D = JSON.parse(JSON.stringify(C)); E.sexHalf(D); if (!store.backup(C)) return; C = D; save(); } catch (e) { console.warn('男女半々への変更を見送った', e); }
  }
  function summary() {
    if (!C) return null;
    const me = racer(0), v = C.hist.filter(x => x.res.code === 'V').length;
    return { name: me.name, cls: me.cls, year: C.year, month: C.month, v, phase: C.phase };
  }
  return { hub, record, ptsText, hasSaved, backLabel: '開催表へ', meetHub, reload, toHalf, summary, cB, luBox, rides, autoRace, peek: () => C, swap: N => { N.run = Date.now(); C = N; save(); }, saveNow: () => { if (C) save(); }, E };
})();

