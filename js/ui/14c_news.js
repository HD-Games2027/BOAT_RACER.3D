// ---------- 更新のお知らせ：遊び方が変わる更新だけ、起動したとき表紙のウインドウで説明する（2026-12-29 依頼） ----------
// 書き足し方：LIST の先頭に1つ足す。id は日付＋記号で、前より後ろの順になる文字にする（読んだ所を id で覚える）。細かい直しは載せない
//  its：t 見出し、was 前（なければ省く）、now 今、how 遊び方への影響
// 読んだ印はセーブと同じようにアカウントにも置くので、別の端末でも1回だけ。初めての人（セーブなし）には出さず、読んだことにする（授業で今の遊び方を習うため）
const NEWS = (() => {
  const KEY = 'hagashira.news', MAX = 3;   // 久しぶりに開いた人に出すのは、新しい方から MAX 回分まで
  const LIST = [
    { id: '2026-12-29c', d: '12/29', t: 'ターンで大きく切ると、小さく回れる代わりに速度が落ちます', its: [
      { t: 'ターン中の水の抵抗', was: '大きく切っても速度があまり落ちず、外へ大きくふくらんだ', now: '大きく切るほど小さく回れるが、水の抵抗が増えて速度が落ちる',
        how: 'スティックを横いっぱいに倒すと、前より内側を小さく回れます。そのぶん遅くなるので、向きが変わったら早めに戻して、全開で加速してください。切る量を少し抑えると、大きめに回る代わりに速度が残ります。相手の艇にも同じ抵抗がかかります。感覚は、養成所の旋回練習で確かめられます。' }] },
    { id: '2026-12-29b', d: '12/29', t: '外の艇につられて、早く起こすことがあります', its: [
      { t: '「隣の艇に釣られて起こした！」と出たら', now: '外の艇が先に起こして前へ出てきそうなとき、選手がまれにつられて、自分のタイミングより早く起こします。相手の選手も、あなたも同じです',
        how: '強気な選手ほど起きやすくなります。つられると自動で全開になり、フライングになることもあります。スティックに触れれば操作が戻るので、早いと思ったら緩めてください。養成所の授業では起きません。' }] },
    { id: '2026-12-29a', d: '12/29', t: 'スタートの黄色いバーが変わりました', its: [
      { t: 'バーの意味', was: '全開のままなら、0秒ちょうどにラインへ着く位置', now: '起こしの目安どおりに起こした艇が、いまいる位置',
        how: 'バーに合わせると、STは0ではなく、あなたのスタート能力の平均くらいになります。もっと早いSTを狙うときは、大時計とスタートラインを見て、自分で攻めてください。' }] }
  ];
  const itH = x => `<div class="nwi"><b>${x.t}</b><dl>${x.was ? `<dt>前</dt><dd>${x.was}</dd>` : ''}<dt class="nw">今</dt><dd>${x.now}</dd></dl><p>${x.how}</p></div>`;
  // 表紙が出ていて、まだ読んでいないお知らせがあれば出す。データの確認が終わってから呼ぶ
  function open() {
    const rd = store.get(KEY) || '', L = LIST.filter(n => n.id > rd).slice(0, MAX); if (!L.length || document.querySelector('.rvmodal')) return;
    const done = () => store.set(KEY, LIST[0].id);
    if (!CR.summary()) return done();
    const el = document.createElement('div'); el.className = 'rvmodal';
    el.innerHTML = `<div role="dialog" aria-modal="true" aria-label="更新のお知らせ"><div class="rvt">更新のお知らせ</div>${L.map(n => `<h3>${n.t}<small class="nwd">${n.d}</small></h3>${n.its.map(itH).join('')}`).join('')}<div class="cta" style="margin:12px 0 0"><button class="btn primary">わかった</button></div></div>`;
    document.body.appendChild(el); el.querySelector('button').onclick = () => { done(); el.remove(); };
  }
  return { open };
})();
