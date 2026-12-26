// ---------- 画面の下がブラウザのバーで隠れる分（--sb）：レース・授業・各画面の下を、その分だけ空ける（2026-12-26 依頼：Chromeの下のアドレスバー） ----------
// ゲームは claude.ai の枠（iframe）の中なので、バーの高さは直接わからない。2つの方法で求める
//  1. 枠いっぱいの見えない板が、実際に見えている範囲（IntersectionObserver は外のページの表示範囲まで見る）
//  2. 1で0と出たときの控え：スマホのChrome系だけ、端末の画面の高さから、時計・ページの見出し・バーの分（TOT）を引いた高さを、枠が超えた分
// 設定の「画面の下の余白」で、自分で決めることもできる
const BOT = (() => {
  const css = document.createElement('style'), U = navigator.userAgent, H = Math.max(screen.width, screen.height);
  css.textContent = 'body{padding-bottom:var(--sb,0px)}#r3Box iframe{height:calc(100% - var(--sb,0px))}#resultUI,.rvmodal{padding-bottom:calc(16px + var(--sb,0px))}#sbProbe{position:fixed;inset:0;z-index:-1;visibility:hidden;pointer-events:none}';
  document.head.append(css);
  const MAX = 160, EST = 96, ios = /CriOS|EdgiOS/.test(U), mob = window !== window.top && (ios || /Android.*Chrome\/.*Mobile/.test(U) && !/; wv\)/.test(U));
  const TOT = !ios ? 150 : H >= 780 ? 190 : 116;   // iPhone は 時計・見出し・バー。画面の低い機種（ホームボタンあり）は小さい
  const probe = document.createElement('div'); probe.id = 'sbProbe'; document.body.append(probe);
  let seen = 0, now = 0;
  const est = () => mob && innerHeight > innerWidth ? Math.max(0, Math.min(EST, Math.round(innerHeight - (H - TOT)))) : 0;
  function apply() {
    const s = OPT3.get().bot, v = s === 'auto' ? seen || est() : +s;
    if (v === now || (v < now && $('#r3Box'))) return;   // レース・授業の最中は、広げるだけ（画面がちらつかないように）
    now = v; document.documentElement.style.setProperty('--sb', v + 'px');
  }
  try {
    const io = new IntersectionObserver(L => {
      const e = L[L.length - 1], d = Math.round(e.boundingClientRect.bottom - e.intersectionRect.bottom);
      seen = e.intersectionRect.height && d > 0 && d <= MAX ? d : 0; apply();   // 大きすぎる値は、ページを送っている途中など（バーではない）
    }, { threshold: Array.from({ length: 101 }, (_, i) => i / 100) });
    const look = () => { io.unobserve(probe); io.observe(probe); };
    look(); addEventListener('resize', look); document.addEventListener('visibilitychange', look); setInterval(() => { if (!document.hidden) look(); }, 3000);
  } catch (e) { /* 使えないブラウザでは、2 と設定だけ */ }
  addEventListener('resize', apply); apply();
  return { apply, get: () => ({ sb: now, seen, est: est() }) };
})();
