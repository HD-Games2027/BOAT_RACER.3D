// ---------- 今の選手を、卒業したときの能力のまま1年目1月から始め直す（2026-12-30 依頼）。「操作の設定」のいちばん下 ----------
//  養成所と卒業記念は飛ばす。始め直す前のセーブは控えを1つ取り、「元のセーブに戻す」で戻せる
//  控えは gzip で縮めて入れる（端末の保存は約5MBまでで、キャリアは1つ約1MB）。縮められないブラウザはそのまま入れる
const REDO = (() => {
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
  const through = async (data, T) => new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(T)).arrayBuffer());
  const gz = typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
  const pack = async C => { const j = JSON.stringify(C); return gz ? { z: 1, s: b64(await through(j, new CompressionStream('gzip'))) } : { z: 0, s: j }; };
  const unpack = async v => JSON.parse(v.z ? new TextDecoder().decode(await through(Uint8Array.from(atob(v.s), c => c.charCodeAt(0)), new DecompressionStream('gzip'))) : v.s);
  const label = C => `${C.racers[0].name}　${C.year}年目 ${C.month}月`;
  // 押せない理由（なければ null）
  function why(C) {
    if (!store.ready()) return 'セーブを確認しています。少し待ってから開き直してください。';
    if (store.status() === 'error') return 'アカウントの保存先を読めないので、今は始め直せません。通信を確かめて、ゲームを開き直してください。';
    if (!C) return 'キャリアのセーブがありません。';
    if (C.abWait || C.phase === 'grad') return '今の選手は、まだデビュー前です。卒業してから使えます。';
    if (!C.ab0fix || !C.ab0 || KY.AB5.some(k => !Number.isFinite(C.ab0[k]))) return 'このセーブには、卒業したときの能力の記録がないので、始め直せません。';
    return null;
  }
  // 性格の最初の値：記録（style0）→ 選手登録の控え（同じ選手とわかるときだけ）→ 今の値
  const style0 = C => { const a = C.racers[0].ab.style ?? 50; return C.style0 ?? (cfg.ab && cfg.name === C.racers[0].name && KY.AB5.every(k => cfg.ab[k] === C.ab0[k]) ? cfg.style : a); };
  let busy = false, arm = '', no = 0;
  // 2度押し：1度目は何が起きるかを出す
  function twice(id, warn, again, f) {
    const b = $(id); b.onclick = async () => {
      if (busy) return; const m = $('#rdMsg');
      if (arm !== id) { arm = id; m.textContent = warn; b.textContent = again; return; }
      busy = true; b.disabled = true; m.textContent = '保存しています…';
      try { await f(); arm = ''; CR.hub(); window.scrollTo(0, 0); } catch (e) { arm = ''; await draw(); $('#rdMsg').textContent = `${e && e.jp || 'うまくいきませんでした'}。今のセーブは変わっていません。`; } finally { busy = false; }
    };
  }
  const stop = jp => Object.assign(new Error(jp), { jp });
  async function draw() {
    const box = $('#rdBody'), my = ++no; arm = ''; const C = CR.peek(), ng = why(C); let old = null, bad = false;
    box.innerHTML = '<p class="note">確認しています…</p>';
    if (store.ready()) try { old = await store.reGet(); } catch (e) { bad = true; }
    if (my !== no) return;
    const free = C && C.redo && old, can = !ng && !bad;   // 始め直したキャリアをもう一度始め直すときは、いちばん元の控えを残す
    box.innerHTML = (can ? `<p class="lead">${esc(C.racers[0].name)}を、卒業したときの能力のまま1年目1月に戻す。養成所と卒業記念は飛ばす。</p>
      <ul class="note"><li>そのまま：名前・性別・得意戦法・登録番号・操作の設定・研究ノート</li><li>最初から：年月・能力・級・成績・賞金・師匠・人間関係。ほかの選手と同期も1年目の顔ぶれを作り直す</li>${C.gen && C.gen.length ? '<li>今の代の選手がデビューした日から始まる。親の代の記録と家系は付かない</li>' : ''}</ul>
      <button class="btn" id="rdGo">1年目1月から始め直す</button>` : `<p class="note">${ng || '控えを読めませんでした。通信を確かめて、開き直してください。'}</p>`)
      + (old ? `<div class="ttsave" style="margin-top:14px"><b>控え</b><span>${esc(old.l)}</span></div><button class="btn" id="rdBack" style="margin-top:8px"${store.status() === 'error' ? ' disabled' : ''}>元のセーブに戻す</button>` : '') + '<p class="note" id="rdMsg" role="status"></p>';
    if (can) twice('#rdGo', free ? `今のキャリア（${label(C)}）は消えます。控え（${old.l}）はそのまま残ります。` : `今のセーブ（${label(C)}）は控えに取り、あとで戻せます。${old ? `前の控え（${old.l}）は消えます。` : ''}`, 'もう一度押して始め直す', async () => {
      const N = CR.E.restart(C, style0(C)); if (C.tech3d) N.tech3d = 1;
      if (!free) { const v = { at: Date.now(), l: label(C), ...await pack(C) }; if (label(await unpack(v)) !== v.l || !await store.rePut(v)) throw stop('控えを保存できませんでした'); }
      if (CR.peek() !== C) throw stop('セーブが読み直されました');
      CR.swap(N);
    });
    if (old && $('#rdBack')) twice('#rdBack', `${C ? `今のキャリア（${label(C)}）は消えて、` : ''}控え（${old.l}）に戻ります。`, 'もう一度押して戻す', async () => { const O = await unpack(old); if (CR.peek() !== C) throw stop('セーブが読み直されました'); CR.swap(O); await store.rePut({ at: Date.now(), l: '', s: '' }); });
  }
  $('#opRedo').addEventListener('toggle', () => { if ($('#opRedo').open) draw(); });
  $('#ttOpt').addEventListener('click', () => { $('#opRedo').open = false; });
  return { why };
})();
