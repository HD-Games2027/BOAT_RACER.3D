// ---------- シミュレーション：3D版の走りを描画なしで回して集計する ----------
// 計算は r3/js/career/sim3d.js（SIM3）。ここはボタン・進み具合・表だけ
(() => {
  const SRC = 'r3/js/career/', KEY = 'hagashira.sim3d', NAME = { A1: 'A1級どうし', mix: '級を混ぜる' };
  let cls = 'A1', run = null, out = null;
  try { out = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* 前の結果が読めなければ、なしで始める */ }
  const msg = t => { $('#smMsg').textContent = t; };
  const sync = () => { document.querySelectorAll('#smCls button').forEach(b => { b.setAttribute('aria-pressed', b.dataset.v === cls); b.disabled = !!run; }); document.querySelectorAll('[data-sim]').forEach(b => { b.disabled = !!run; }); $('#smStop').hidden = $('#smBar').hidden = !run; };
  function prog(r) {
    const k = r.res.length, s = (performance.now() - r.t) / 1000, left = k ? s / k * (r.n - k) : 0;
    $('#smBar i').style.width = k / r.n * 100 + '%';
    msg(`${k}／${r.n}レース${k >= 2 ? `　残り約${left >= 90 ? Math.round(left / 60) + '分' : Math.ceil(left) + '秒'}` : '　計算中…'}`);
  }
  function got(r, o) { if (run !== r) return; r.res.push(o); prog(r); if (r.res.length >= r.n) finish(false); }
  async function start(n) {
    if (run) return; const r = run = { n, cls, res: [], next: 1, ws: [], t: performance.now(), lock: null }; sync(); $('#smOut').innerHTML = ''; $('#smCopy').hidden = true; prog(r);
    if (navigator.wakeLock) navigator.wakeLock.request('screen').then(l => { if (run === r) r.lock = l; else l.release(); }, () => {});   // 途中で画面が消えないように
    const give = w => { if (run === r && r.next <= n) w.postMessage({ no: r.next++, cls }); };
    // 裏で回す方法を順に試す：①計算のファイルを1つにまとめた Worker ②ファイルのまま開く Worker ③どちらもだめなら、画面の側で1レースずつ（同時に動かせないので数倍遅い）
    const ways = [pack, () => SRC + 'sim3d.js'];
    const go = async i => {
      let ok = false, dead = false;
      const next = () => { if (ok || dead || run !== r) return; dead = true; r.ws.forEach(w => w.terminate()); r.ws = []; r.next = 1; if (i + 1 < ways.length) go(i + 1); else { r.main = true; slow(r); } };
      try {
        const u = await ways[i](); if (run !== r) return;
        for (let j = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1, n)); j--;) {
          const w = new Worker(u);
          w.onmessage = e => { ok = true; got(r, e.data.one); give(w); };
          w.onerror = e => { e.preventDefault(); if (!ok) next(); else if (run === r) finish(true, '計算中にエラーが出たので止めました'); };
          r.ws.push(w); give(w);
        }
      } catch (e) { next(); }
    };
    go(0);
  }
  // 計算のファイルを1つにまとめる（1回だけ読む）。ファイルのまま開くと、置き場所によっては Worker の中から続きのファイルを読めない
  let packed = null;
  const text = async (p, n = 0) => { try { const q = await fetch(p, { cache: n ? 'reload' : 'no-cache' }), t = await q.text(); if (!q.ok || /^\s*</.test(t)) throw new Error(p); return t; } catch (e) { if (n > 2) throw e; await new Promise(f => setTimeout(f, 500 * (n + 1))); return text(p, n + 1); } };
  const pack = () => packed = packed || (async () => {
    const t = await text(SRC + 'sim3d.js'), L = await Promise.all(JSON.parse(t.match(/SIM3_LIST = (\[[^\]]*\])/)[1]).map(f => text('r3/js/' + f)));
    return URL.createObjectURL(new Blob(['var SIM3_PACK = 1;\n' + L.concat(t).join('\n;\n')], { type: 'text/javascript' }));
  })().catch(e => { packed = null; throw e; });
  // 画面の側で使うときだけ、3D版の計算のファイルを読み込む
  let mods = null;
  const load = p => new Promise((ok, ng) => { const s = document.createElement('script'); s.src = p; s.onload = ok; s.onerror = ng; document.head.append(s); });
  const need = () => mods = mods || (async () => { const t = await (await fetch(SRC + 'sim3d.js', { cache: 'no-cache' })).text(); for (const f of JSON.parse(t.match(/SIM3_LIST = (\[[^\]]*\])/)[1])) await load('r3/js/' + f); await load(SRC + 'sim3d.js'); })();
  async function slow(r) {
    try { await need(); while (run === r && r.next <= r.n) { const no = r.next++; await new Promise(f => setTimeout(f, 30)); if (run === r) got(r, SIM3.one(no, r.cls)); } }
    catch (e) { mods = null; if (run === r) finish(true, '計算のファイルを読み込めませんでした'); }
  }
  // 速さ：1レースの計算にかかった時間（1本あたり）と、同時に動かした本数
  const speed = r => ({ s: (performance.now() - r.t) / 1000 * (r.main ? 1 : r.ws.length) / r.res.length, w: r.main ? 0 : r.ws.length });
  function finish(stopped, why) {
    const r = run; if (!r) return; const sp = speed(r); run = null; if (r.lock) r.lock.release(); sync();
    // 途中で止めたときは、抜けのない番号までで集計する（直す前と後を、同じ組み合わせで比べられるように）
    r.res.sort((a, b) => a.no - b.no); let k = 0; while (k < r.res.length && r.res[k].no === k + 1) k++;
    const L = r.res.slice(0, k), done = s => { r.ws.forEach(w => w.terminate()); if (!s) return msg(why || '止めました'); out = { ...s, d: Date.now(), stopped, sp }; try { localStorage.setItem(KEY, JSON.stringify(out)); } catch (e) { /* 残せなくても表は出す */ } draw(); if (why) msg(why); };
    if (!k) return done(null); if (r.main) return done(SIM3.sum(L, r.cls));
    const w = r.ws.pop(); r.ws.forEach(x => x.terminate()); r.ws = [w]; w.onmessage = e => { if (e.data.sum) done(e.data.sum); }; w.postMessage({ list: L, cls: r.cls });
  }
  function draw() {
    if (!out) return; const t = new Date(out.d), p = x => String(x).padStart(2, '0');
    msg(`${t.getMonth() + 1}/${t.getDate()} ${t.getHours()}:${p(t.getMinutes())}　${NAME[out.cls]}・${out.n}レース${out.stopped ? '（途中で止めた分まで）' : ''}　走り：${out.ver}${out.sp ? `　計算：1レース${out.sp.s.toFixed(1)}秒・${out.sp.w ? `${out.sp.w}本同時` : '画面の側で1本ずつ'}` : ''}`);
    $('#smOut').innerHTML = out.T.map(x => `<div class="sec"><h2>${esc(x.t)}</h2></div><div style="overflow-x:auto"><table class="st"><tr>${x.h.map(y => `<th>${esc(y)}</th>`).join('')}</tr>${x.r.map(q => `<tr>${q.map((y, i) => `<td${i ? ' class="num"' : ''}>${esc(String(y))}</td>`).join('')}</tr>`).join('')}</table></div>`).join('');
    $('#smCopy').hidden = false;
  }
  $('#smCls').onclick = e => { if (e.target.dataset.v && !run) { cls = e.target.dataset.v; sync(); } };
  document.querySelectorAll('[data-sim]').forEach(b => { b.onclick = () => start(+b.dataset.sim); });
  $('#smStop').onclick = () => finish(true);
  $('#smCopy').onclick = () => navigator.clipboard.writeText(out.txt).then(() => msg('コピーしました'), () => { const b = $('#smBox'); b.value = out.txt; b.hidden = false; b.select(); msg('コピーできなかったので、下の枠から選んでコピーしてください'); });
  $('#smBack').onclick = () => { finish(true); goTop(); };
  $('#ttSim').onclick = () => { sync(); draw(); show('#scr-sim'); };
})();
