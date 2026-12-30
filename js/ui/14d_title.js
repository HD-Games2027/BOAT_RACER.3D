// 1208f（指定）：セーブデータの整理＝今のセーブだけ残して、ほかの保存データを全部消す（01_save_setup の fixClean）
(() => {
  const out = h => { $('#fxOut').innerHTML = h; };
  const sumOf = v => { const me = v && v.racers ? v.racers[0] : null, nV = v && v.hist ? v.hist.filter(x => x.res && x.res.code === 'V').length : 0;
    return `${me ? esc(me.name) + '（' + esc(me.cls || '') + '）' : '?'}　${v.year}年目 ${v.month}月・開催${v.hist ? v.hist.length : 0}・通算優勝${nV}`; };
  let busy = false;
  const cur = () => CR.summary() ? `<div class="ttsave"><b>今のセーブ</b><span>${sumOf(CR.peek())}</span></div>` : '<p class="note">キャリアのセーブはない。</p>';
  $('#ttFix').onclick = () => { out(cur()); $('#fxGo').hidden = false; $('#fxGo').disabled = false; $('#fxScan').hidden = true; show('#scr-fix'); };
  $('#fxBack').onclick = () => { if (!busy) goTop(); };
  $('#fxGo').onclick = async () => {
    if (busy) return; busy = true; $('#fxGo').disabled = true;
    try {
      out(cur() + '<p class="note">古い保存データを消しています…</p>');
      const r = await store.fixClean(n => out(cur() + `<p class="note">古い保存データを消しています…（${n}件）</p>`));
      out(cur() + `<p class="note">整理しました。消した分割 ${r.del}件（残したのは今のセーブの ${r.keep}件）。</p>`);
      $('#fxGo').hidden = true;
    } catch (e) { out(cur() + `<p class="note">途中で止まった（${esc(e && (e.message || e.code) || String(e))}）。時間をおいてもう一度。</p>`); $('#fxGo').disabled = false; }
    busy = false;
  };
})();
// ---------- タイトル ----------
let newArm = false;
function goTop() {
  newArm = false; $('#ttWarn').hidden = true; CR.toHalf();
  const sm = CR.summary(), chk = !store.ready() && !topTimedOut;
  // 確認が終わるまでは「続きから」を押せない状態で出しておき、下に「データ確認中…」を点滅
  $('#ttCont').hidden = !sm && !chk; $('#ttCont').disabled = chk; $('#ttChk').hidden = !chk;
  $('#ttChal').hidden = !sm || chk || !!CR.peek().abWait;
  $('#ttNew').className = sm ? 'btn' : 'btn primary';
  $('#ttNew').textContent = '最初からはじめる';
  $('#ttSave').innerHTML = sm ? `<div class="ttsave">${CR.cB(sm.cls)}<b>${esc(sm.name)}</b><span>${sm.year}年目 ${sm.month}月${sm.phase === 'review' ? '（級別審査）' : sm.phase === 'award' ? '（年間表彰）' : sm.phase === 'grad' ? (CR.peek().abWait ? '（養成所）' : '（卒業記念）') : sm.phase === 'end' ? '（定年引退）' : ''}・通算優勝${sm.v}</span></div>` : '';
  show('#scr-title');
  if (store.ready()) { NEWS.open(); TRKS.open(); }
}
$('#ttCont').onclick = () => { if (!$('#ttCont').disabled && CR.summary()) CR.hub(); };
let topTimedOut = false;
store.onReady(() => { if (!$('#scr-title').hidden) goTop(); });
setTimeout(() => { topTimedOut = true; if (!store.ready() && !$('#scr-title').hidden) goTop(); }, 15000);   // 15秒たっても返事がなければ、端末のデータで進める
$('#ttNew').onclick = () => {
  if (CR.hasSaved() && !newArm) { newArm = true; $('#ttWarn').hidden = false; $('#ttWarn').textContent = '今の続きのデータは上書きされます。もう一度押すと選手登録へ進みます。'; $('#ttNew').textContent = 'もう一度押して最初から'; return; }
  buildSetup(); show('#scr-setup');
};
$('#stBack').onclick = () => goTop();
// アカウント側のデータが新しかったら読み直す
store.onApply(keys => {
  if (keys.includes('hagashira.cfg')) cfg = store.get('hagashira.cfg') || cfg;
  if (keys.includes('hagashira.career.s2')) CR.reload();
  if (!$('#scr-setup').hidden) buildSetup();
  else if (!$('#scr-ab').hidden) CR.hub();
  else if (!$('#scr-title').hidden) goTop();
  else if (!$('#scr-career').hidden && keys.includes('hagashira.career.s2')) { const y = window.scrollY; CR.hub(); window.scrollTo(0, y); }   // 読んでいる途中で上へ戻さない
});
store.onStatus(st => {
  const el = $('#syncInfo'); if (!el) return;
  el.textContent = { local: '保存先：この端末のこのブラウザだけ（消すと戻せない）', syncing: '保存先：claude.aiアカウント（読み込み中…）', saving: '保存先：claude.aiアカウント（保存中…）', cloud: '保存先：claude.aiアカウント＋この端末（同期済み）', error: '保存先：この端末（アカウントへの保存に失敗。あとで再試行）', full: '保存先：この端末（アカウントの保存容量がいっぱい）' }[st] || '';
});

// 選手名を1行に（2026-11-29）
//  ① 文の中の選手名（F休み・新人・引退などの一覧）は <span class="pn">（折り返さない）で包む：名前の途中で改行しない
//  ② 名前の欄に入りきらないときは、名前の文字を1pxずつ小さくして収める（最小9px）
(() => {
  let nmKey = '', nmRe = null, nmQ = '', nmR = null;
  const nameRe = () => {
    let C = null; try { C = CR.peek && CR.peek(); } catch (e) {}
    const q = C ? `${C.year}/${C.month}/${C.racers ? C.racers.length : 0}/${C.rookies ? C.rookies.y : ''}` : '';   // 月・人数が変わったら作り直す
    if (q === nmQ && R === nmR && nmKey) return nmRe; nmQ = q; nmR = R;
    const L = new Set();
    if (C && C.racers) for (const r of C.racers) if (r && r.name) L.add(r.name);
    if (C && C.rookies) for (const n of [...(C.rookies.inn || []), ...(C.rookies.out || [])]) if (typeof n === 'string') L.add(n);   // 引退した選手の名前も
    try { if (R && R.boats) for (const b of R.boats) if (b && b.name) L.add(b.name); } catch (e) {}
    const A = [...L].filter(n => n.length >= 3).sort((a, b) => b.length - a.length), k = A.join('|');
    if (k !== nmKey) { nmKey = k; nmRe = A.length ? new RegExp(A.map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g') : null; }
    return nmRe;
  };
  const SKIP = 'script,style,textarea,input,select,canvas,.pn';
  const wrapNames = root => {
    const re = nameRe(); if (!re || !root) return;
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), L = []; let n;
    while ((n = tw.nextNode())) { const v = n.nodeValue; if (!v || v.length < 3) continue; const pe = n.parentElement; if (!pe || pe.closest(SKIP)) continue; re.lastIndex = 0; if (re.test(v)) L.push(n); }
    for (const t of L) {
      const v = t.nodeValue, f = document.createDocumentFragment(); let i = 0, m; re.lastIndex = 0;
      while ((m = re.exec(v))) { if (m.index > i) f.append(v.slice(i, m.index)); const sp = document.createElement('span'); sp.className = 'pn'; sp.textContent = m[0]; f.append(sp); i = m.index + m[0].length; }
      if (i < v.length) f.append(v.slice(i));
      t.replaceWith(f);
    }
  };
  const fitNames = () => {
    // 名前の欄に名前だけで入りきらないときは、名前の文字を小さくする（級・ライバルの札は次の行へ回る）
    for (const e of document.querySelectorAll('.nm .pn')) {
      if (!e.offsetParent) continue; const box = e.closest('.nm');
      if (e.dataset.fs) { e.style.fontSize = ''; delete e.dataset.fs; }
      let fs = parseFloat(getComputedStyle(e).fontSize), g = 0;
      while (e.getBoundingClientRect().width > box.clientWidth + 0.5 && fs > 9 && g++ < 12) { fs -= 1; e.style.fontSize = fs + 'px'; e.dataset.fs = fs; }
    }
    for (const e of document.querySelectorAll('.nm')) {
      if (!e.offsetParent || getComputedStyle(e).textOverflow !== 'ellipsis') continue;
      if (e.dataset.fs) { e.style.fontSize = ''; delete e.dataset.fs; }   // 描き直しや画面幅の変化に合わせて測り直す
      let fs = parseFloat(getComputedStyle(e).fontSize), g = 0;
      while (e.scrollWidth > e.clientWidth + 0.5 && fs > 9 && g++ < 12) { fs -= 1; e.style.fontSize = fs + 'px'; e.dataset.fs = fs; }
    }
  };
  let fitQ = false;
  const qFit = () => { if (fitQ) return; fitQ = true; requestAnimationFrame(() => { fitQ = false; try { fitNames(); } catch (e) {} }); };
  let busy = false;
  const mo = new MutationObserver(ms => {
    if (busy) return; busy = true;
    try {
      const roots = new Set(); let fit = false;
      for (const m of ms) for (const a of m.addedNodes) { const e = a.nodeType === 1 ? a : a.parentElement; if (e && e.isConnected && !e.closest(SKIP)) { roots.add(e); if (!fit && (e.classList.contains('nm') || (e.querySelector && e.querySelector('.nm')) || e.closest('.nm'))) fit = true; } }
      for (const r of roots) wrapNames(r);
      if (fit) qFit();
    } catch (e) {} finally { mo.takeRecords(); busy = false; }
  });
  mo.observe(document.body, { childList: true, subtree: true });
  addEventListener('resize', qFit);
  for (const s of ['#scr-card', '#scr-career', '#scr-series', '#scr-race']) { const el = $(s); if (el) new MutationObserver(qFit).observe(el, { attributes: true, attributeFilter: ['hidden'] }); }
})();

buildSetup(); goTop();
document.querySelectorAll('.ttbtns button:disabled').forEach(b => { if (b.id !== 'ttCont') b.disabled = false; });   // 表紙のボタンは、読み込みが終わるまで押せない（index.html で disabled）。「続きから」だけは goTop が決める
})();
