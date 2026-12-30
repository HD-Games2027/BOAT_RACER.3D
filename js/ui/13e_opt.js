
// ---------- 操作の設定（トップから開く。レース中の画面には設定ボタンを出さない）：アカウントに保存し（01a_save.js。更新しても残る）、レースと授業を開くたびに3D版へ渡す（link.js が当てる） ----------
const OPT3 = (() => {
  const KEY = 'hagashira.r3opt';
  // [名前, 見出し, 説明, [[値, 表示]…]]。最初の値が標準
  const L = [
    ['knee', 'レバーの握り方', 'スティックを中心から離した距離と、握る量の関係', [['0.5', '早め（標準。少しの動きで半分まで）'], ['0', 'まっすぐ増える'], ['0.7', 'もっと早め']]],
    ['dz', '中心の遊び', '中心の近くで、指を動かしても反応しない広さ', [['10', '標準'], ['5', '狭い'], ['15', '広い'], ['20', 'もっと広い']]],
    ['rel', 'スティックを離したとき', '標準は、レバーがすぐ、ハンドルが0.5秒後に戻る。残した位置は、中央へ動かして離すと戻る。待機行動の間は、いつも戻る', [['0.5', '中央に戻る（標準）'], ['0', 'すぐ中央に戻る'], ['1', '戻る（ハンドルは1秒後）'], ['hold', 'レバーだけ戻る'], ['stay', '離した所に残る']]],
    ['turn', '旋回の向きガイド', '手で旋回している間の目印', [['1', '出す'], ['0', '出さない']]],
    ['coach', '授業のお手本', '旋回練習とレース練習で、教官の走る線と、スティックの赤い印を出す。本番のレースは、4〜6コースを選べるようになると、出走表のボタンで選べる', [['1', '出す'], ['0', '出さない']]],
    ['near', '近くの艇', '近くの相手を、進行方向の円の中に、枠の色の艇で出す', [['1', '出す'], ['0', '出さない']]],
    ['shake', '引き波での画面の揺れ', '', [['1', '揺らす'], ['0', '揺らさない']]],
    ['snd', 'モーター音', '音の大きさ', [['70', 'ふつう'], ['100', '大きい'], ['45', '小さい'], ['0', '出さない']]],
    ['q', '画質', '重いときは下げる', [['auto', '自動'], ['high', '高'], ['mid', '中'], ['low', '低']]],
    ['bot', '画面の下の余白', 'ブラウザの下のバーで、ボタンや教官の説明が隠れるときに広げる', [['auto', '自動'], ['0', 'なし'], ['50', '小'], ['90', '中'], ['130', '大']]],
    ...TRKS.row
  ];
  const ls = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  let o = store.get(KEY) || {};
  // まだ何も選んでいなければ、3D版が端末に覚えている値から始める
  if (o.knee == null && ['0.5', '0.7'].includes(ls('fpvKnee'))) o.knee = ls('fpvKnee');
  let v0 = {}; try { v0 = JSON.parse(ls('fpvView') || '{}') || {}; } catch (e) {}
  for (const k of ['turn', 'near', 'shake']) if (o[k] == null && typeof v0[k] === 'boolean') o[k] = v0[k] ? '1' : '0';
  if (o.shake == null && matchMedia('(prefers-reduced-motion: reduce)').matches) o.shake = '0';
  const get = () => Object.fromEntries(L.map(([k, , , V]) => [k, V.some(x => x[0] === o[k]) ? o[k] : V[0][0]]));
  function draw() {
    const g = get();
    $('#opBody').innerHTML = L.map(([k, t, s, V]) => `<label class="optrow"><b>${t}</b>${s ? `<small>${s}</small>` : ''}<select data-op="${k}">${V.map(([v, x]) => `<option value="${v}"${v === g[k] ? ' selected' : ''}>${x}</option>`).join('')}</select></label>`).join('');
    document.querySelectorAll('[data-op]').forEach(e => { e.onchange = () => { o[e.dataset.op] = e.value; store.set(KEY, o); BOT.apply(); }; });
  }
  $('#ttOpt').onclick = () => { draw(); show('#scr-opt'); window.scrollTo(0, 0); };
  $('#opBack').onclick = () => goTop();
  store.onReady(() => { const v = store.get(KEY); if (v) { o = v; if (!$('#scr-opt').hidden) draw(); BOT.apply(); } });   // アカウントに保存した設定を読み終えたら使う
  // 師匠のお手本（出走表のボタン）：line 水面の航線・mark スティックの赤い印。最初はオン。選んだ状態は次のレースにも残る
  const guide = () => ({ line: o.gLine !== '0', mark: o.gMark !== '0' });
  const setGuide = (k, v) => { o[k === 'line' ? 'gLine' : 'gMark'] = v ? '1' : '0'; store.set(KEY, o); };
  return { get, guide, setGuide };
})();
