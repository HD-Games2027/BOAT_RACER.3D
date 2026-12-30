// ---------- 航跡の送信：手で走ったレースの航跡を、匿名で受け取り役のサーバーへ送る（2026-12-30 決定：お知らせだけ。設定で止められる） ----------
// 送り先 TO が空の版（統合版）では、設定もお知らせも出さず、何も送らない。公開版だけ build.py が送り先を入れる
// お知らせ（open）を読んで閉じるまでは送らない。選手名・日時・画面の大きさは送らない。送れなくても、ゲームには何も出さない
const TRKS = (() => {
  const TO = 'https://boat-racer-server.hd-games2027.workers.dev/t', KEY = 'hagashira.trk', KEEP = 3, on = !!TO;
  const row = on ? [['trk', '航跡の送信', '走りの調整のため、レースの航跡を匿名で送る。選手名やセーブデータは送らない', [['1', '送る'], ['0', '送らない']]]] : [];
  const wait = []; let busy = false;
  // 表紙で1回だけ。ほかのお知らせが出ている間は出さない（閉じたあとに NEWS からもう一度呼ばれる）
  function open() {
    if (!on || store.get(KEY) || document.querySelector('.rvmodal')) return;
    const el = document.createElement('div'); el.className = 'rvmodal';
    el.innerHTML = `<div role="dialog" aria-modal="true" aria-label="航跡の送信のお知らせ"><div class="rvt">お知らせ</div><h3>走りの調整のため、レースの航跡を匿名で送ります</h3><div class="nwi"><b>送るもの</b><p>レースの航跡（6艇の動きと、あなたの操作）、レース場、風と波、コース、着順、能力とモーターの数字、操作の設定、ゲームのバージョン</p></div><div class="nwi"><b>残さないもの</b><p>選手名とセーブデータは送りません。通信で相手に伝わるIPアドレスも、保存しません。</p></div><p style="font-size:14px;line-height:1.6;margin:8px 0 0">1レースで約0.1MBの通信を使います。止めたいときは、表紙の「操作の設定」の「航跡の送信」で「送らない」を選んでください。</p><div class="cta" style="margin:12px 0 0"><button class="btn primary">わかった</button></div></div>`;
    document.body.appendChild(el); el.querySelector('button').onclick = () => { store.set(KEY, '1'); el.remove(); };
  }
  const ok = () => on && store.get(KEY) === '1' && OPT3.get().trk === '1';
  // 1レース分：頭に条件の行を足し、残してはいけない行（日時・指の記録）を外す
  function text(all, R) {
    const P = R.player, v = VN.race(SC && SC.at), w = x => String(x ?? '-').replace(/[\s<>@]/g, '');
    return [`# 送信 形=1 Ver=${w(VER.replace(' ', '_'))} 場=${w(v && v.name)} 格=${w(SC && SC.grade)} 種別=${w(SC && SC.kind)} R=${w(SC && SC.rno)} 枠=${P.waku} コース=${P.course} 着=${w(P.flag || P.place)} 級=${w(P.cls)} 種=${1 + (R.seed >>> 0) % 1e6}`]
      .concat(all.split('\n').filter(l => !/^# (一人称3D 航跡|指の記録)/.test(l))).join('\n');
  }
  const pack = async s => { const b = new Blob([s]); return typeof CompressionStream === 'function' ? new Response(b.stream().pipeThrough(new CompressionStream('gzip'))).blob() : b; };   // 古い iPhone（16.3まで）は縮めずに送る
  async function run() {
    if (busy) return; busy = true;
    try { while (wait.length && ok()) { const r = await fetch(TO, { method: 'POST', body: new Blob([await pack(wait[0])]), credentials: 'omit', referrerPolicy: 'no-referrer' }); if (r.status === 429 || r.status >= 500) break; wait.shift(); } } catch (e) { /* 通信できないときは、次のレースのあとにもう一度 */ }
    busy = false;
  }
  // 結果の画面を先に出し、落ち着いてから送る
  function send(all, R) { if (!ok()) return; try { wait.push(text(all, R)); if (wait.length > KEEP) wait.shift(); } catch (e) { return; } setTimeout(run, 2500); }
  return { row, open, send };
})();
