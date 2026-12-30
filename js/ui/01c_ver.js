// ---------- バージョン：表紙に出す日時と、更新のあとに前の版が残らないようにする部品 ----------
// VER＝表紙と報告に使う日時、VERQ＝ファイルの読み分けに使う印。どちらも組み立てのときに new/stamp.py が入れる（中身が変わったときだけ新しくなる）
const VER = '12/30 21:50', VERQ = 'a224b170';
const VUP = (() => {
  const KEY = 'hagashira.upd', top = window === window.top;
  let nw = null, old3 = null, bar = null, at = 0;
  // 表紙の表示。3D画面だけ前の版だったときは、その日時も出す
  const draw = () => { $('#ttVer').textContent = `Ver. ${VER}` + (old3 ? `　3D画面は Ver. ${old3}。版がそろっていないので、ページを読み込み直してください` : ''); };
  const go = () => { if (CR.peek()) CR.saveNow(); if (!top) return location.reload(); const u = new URL(location.href); u.searchParams.set('v', nw.q); location.replace(u.href); };   // 住所を変えて開き直す（ブラウザに残った前の表紙を使わせない）
  function act() {
    if (!nw) return;
    let tried = true; try { tried = sessionStorage.getItem(KEY) === nw.q; if (top && !tried && !$('#scr-title').hidden) { sessionStorage.setItem(KEY, nw.q); return go(); } } catch (e) { /* 使えなければ、自動では切り替えない */ }
    if (!bar) { bar = document.createElement('button'); bar.className = 'btn primary'; bar.style.cssText = 'width:100%;margin:0 0 12px'; bar.onclick = go; }
    bar.textContent = `新しい版（Ver. ${nw.v}）に切り替える`;
    const s = [$('#scr-career'), $('#scr-title')].find(e => !e.hidden); if (s) s.querySelector('.sheet').before(bar);
  }
  // 置いてある版をたしかめる：開いたとき、表紙へ戻ったとき、ほかのアプリから戻ったとき（30秒に1回まで）
  async function check() {
    if (nw) return act(); if (Date.now() - at < 30000) return; at = Date.now();
    try { const r = await fetch('ver.json?t=' + at, { cache: 'no-store' }), j = r.ok ? await r.json() : null; if (j && j.q && j.q !== VERQ) { nw = j; act(); } } catch (e) { /* 通信できないときは、今の版のまま */ }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); }); addEventListener('pageshow', check);
  for (const s of ['#scr-title', '#scr-career']) new MutationObserver(() => { if (!$(s).hidden) check(); }).observe($(s), { attributes: true, attributeFilter: ['hidden'] });
  draw(); setTimeout(check, 0);
  return { r3: v => { if (v !== old3) { old3 = v; draw(); if (v) { at = 0; check(); } } }, check };
})();
