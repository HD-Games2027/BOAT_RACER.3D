  // ---- 節目のイベントの画面（2026-12-26）：判定とことばは 10i_fest.js ----
  // 水面の絵：岸壁と水面だけ（選手の体は描かない）。on で水しぶきと波紋が動く
  const feSvg = on => { const D = [[-46, 30], [-34, 52], [-20, 66], [-8, 76], [6, 72], [19, 62], [32, 50], [45, 28], [-27, 38], [26, 34], [-13, 50], [12, 48]];
    return `<svg class="feart${on ? ' on' : ''}" viewBox="0 0 320 120" aria-hidden="true"><rect width="320" height="120" fill="#cfe8f7"/><rect y="70" width="320" height="50" fill="#1c7ea6"/>
      ${[80, 92, 106].map((y, i) => `<path d="M0 ${y}q20 -5 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0" fill="none" stroke="#7cc3de" stroke-width="1.5" opacity="${.8 - i * .2}"/>`).join('')}
      <path d="M0 52h84v14H0z" fill="#adb5bd"/><path d="M0 66h78v54H0z" fill="#868e96"/><path d="M0 52h84" stroke="#fab005" stroke-width="4"/>
      ${on ? `<g transform="translate(190 88)">${[0, .25, .5].map(d => `<ellipse class="fering" rx="62" ry="14" style="animation-delay:${d}s"/>`).join('')}<path class="fecol" d="M-26 4C-20 -20 -24 -44 -30 -58 -14 -48 -10 -40 -6 -22 -4 -44 0 -60 4 -72 8 -54 8 -40 10 -22 14 -40 20 -50 32 -56 24 -40 22 -18 26 4z"/>${D.map(([x, y], i) => `<circle class="fedrop" r="${2 + i % 3}" style="--x:${x * 1.5}px;--y:${-y}px;animation-delay:${(i % 4) * .04}s"/>`).join('')}</g>` : ''}</svg>`; };
  function festShow() {
    if (!C || !C.fest || C.phase !== 'meet') return false;
    const q = E.festNext(C); if (!q) return false;
    const old = document.querySelector('.rvmodal'); if (old) old.remove();
    const el = document.createElement('div'); el.className = 'rvmodal femodal'; document.body.appendChild(el);
    const put = (h, on) => { el.innerHTML = `<div>${h}</div>`; for (const k in on) el.querySelectorAll(k).forEach(b => b.onclick = () => on[k](b)); };
    const say = x => { const r = racer(x.id), P = x.ms || x.ot ? null : E.rvDef(r); return `<div class="rvsay" style="--rc:${P ? P.col : x.ot ? '#868e96' : '#5f3dc4'}">「${esc(x.text)}」<small>${cB(r.cls)} ${x.ms ? '師匠 ' : ''}${esc(r.name)}${x.d ? `　<b class="${x.d > 0 ? 'feup' : 'fedn'}">好感度${x.d > 0 ? '↑' : '↓'}</b>` : ''}</small></div>`; };
    const where = `<p class="note fewh">${gB(q.grade)} ${esc(q.name.replace(/^(SG|G1|G2|G3|一般) /, ''))}　${esc(q.kind)}</p>`, btn = t => `<div class="cta" style="margin:12px 0 0"><button class="btn primary" id="feOk">${t}</button></div>`;
    const next = () => { el.remove(); meetModal(); }, end = () => { E.festDone(C); save(); next(); };
    if (q.k === 'iv') {
      const I = E.festIv(q), hd = `<div class="rvt" style="color:#b8860b">★ WINNER</div><h3>優勝インタビュー</h3>${where}<p class="feq"><b>インタビュアー</b>${esc(I.q)}</p>`;
      put(`${hd}<div class="feans">${I.a.map(a => `<button data-fea="${a.k}"><small>${a.lb}</small>${esc(a.text)}</button>`).join('')}</div>`, { '[data-fea]': b => {
        const a = I.a.find(x => x.k === b.dataset.fea), L = E.festAnswer(C, q, a.k); E.festDone(C); save();   // 答えたところで済みにする（閉じても2回は聞かれない）
        put(`${hd}<div class="rvsay" style="--rc:#1c7ea6">「${esc(a.text)}」<small>あなた</small></div>${L.length ? `<div class="rvtalk"><div class="th">聞いていたライバル</div>${L.map(say).join('')}</div>` : ''}${btn('次へ')}`, { '#feOk': next });
      } });
      return true;
    }
    const me = q.id === 0, nm = me ? '' : esc(racer(q.id).name), hd = `<div class="rvt" style="color:#1c7ea6">水神祭</div><h3>${me ? '' : nm + '、'}${q.lb.join('・')}！</h3>${where}`;
    put(`${hd}${feSvg(false)}<p class="fetx">${me ? `ピットへ戻ると、${q.b.some(x => !x.ot) ? '同期の仲間たち' : '同じ開催の選手たち'}が待っていた。${q.lb[0]}の祝いは、水神祭と決まっている。` : `ピットに選手たちが集まってきた。${nm}の${q.lb[0]}を祝う水神祭だ。`}</p>${q.b.map(say).join('')}${btn(me ? '水面へ！' : '一緒に投げ込む')}`, { '#feOk': () => {
      put(`${hd}${feSvg(true)}<p class="fetx">${me ? '水面から顔を出すと、ピットじゅうから拍手が起きた。' : '大きな水しぶきが上がり、ピットに笑い声が広がった。'}</p>${q.a.map(say).join('')}${btn('次へ')}`, { '#feOk': end });
    } });
    return true;
  }
  // 開催から帰ったあとの電話：同じ開催にいなかった人からの、お祝いやインタビューの感想（キャリア表の上に出す）
  function telShow() {
    const T = E.festTel(C); if (!T) return false;
    const old = document.querySelector('.rvmodal'); if (old) old.remove();
    const el = document.createElement('div'); el.className = 'rvmodal';
    el.innerHTML = `<div><div class="rvt" style="color:#1c7ea6">☎ 帰宅</div><h3>開催から帰ると、電話が鳴った</h3><p class="note" style="margin:0 0 4px">開催中は、電話などの通信機器を持ち込めない。同じ開催にいなかった人からの連絡は、帰ってから届く。</p>
      ${T.L.map(x => `<div class="rvsay" style="--rc:${x.col}">「${esc(x.text)}」<small>${cB(x.cls)} ${x.ms ? '師匠 ' : ''}${esc(x.nm)}${x.tv ? '（優勝インタビューを見て）' : ''}${x.d ? `　<b class="${x.d > 0 ? 'feup' : 'fedn'}">好感度${x.d > 0 ? '↑' : '↓'}</b>` : ''}</small></div>`).join('')}
      <div class="cta" style="margin:12px 0 0"><button class="btn primary" id="telOk">閉じる</button></div></div>`;
    document.body.appendChild(el);
    el.querySelector('#telOk').onclick = () => { E.festTelDone(C); save(); el.remove(); modalNext(); };
    return true;
  }
  // 開催表の上に出すもの：節目のイベント → 師匠 → 進入制限 の順に1つずつ
  function meetModal() { if (!festShow() && !msShow()) limShow(); }
  // 水神祭の記録（キャリア表と、引退のときの生涯成績）
  const festLog = () => { const L = (C.fest && C.fest.log) || []; return L.length ? `<div class="sec"><h2>水神祭</h2></div><table class="st">${L.map(x => `<tr><th>${x.lb.join('・')}</th><td class="nm">${x.y}年目 ${x.m}月　${gB(x.g)} ${esc(x.name.replace(/^(SG|G1|G2|G3|一般) /, ''))}</td></tr>`).join('')}</table>` : ''; };
