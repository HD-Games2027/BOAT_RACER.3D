// ===== 波頭記念 UI =====
(() => {
const $ = s => document.querySelector(s);
const BOAT = [null,
  { bg: '#f4f4f1', fg: '#111' }, { bg: '#1c1c1c', fg: '#fff' }, { bg: '#d8262f', fg: '#fff' },
  { bg: '#1e5bd0', fg: '#fff' }, { bg: '#f3cd1c', fg: '#111' }, { bg: '#1c9a4b', fg: '#fff' }];
const STATS = [
  ['start', 'スタート', 'レースでは大時計を見て自分で起こす。待機中に出る「この位置なら◯秒前に起こす感じ」という目安は、能力が高いほど早いSTに合う（平均ST：能力0で.30・50で.20・80で.15・100で.10）。相手の艇も、この平均でスタートしてくる。'],
  ['stam', 'スタミナ', 'レース中に減っていく（ふつうに3周走ると30）。接触と技（1回10）でも減る。残りが0に近づくと疲れて、最高速が3%落ち、切り遅れも増える。高いほど、当てられても体がずれにくい。'],
  ['turn', 'ターン', '高いほど、ターンで後ろへ大きく乗れる（体は自動で動く）。艇首が浮いて向きが変わりやすくなり、外へ流れにくくなる。80で得意戦法の技を覚える（逃げ・まくり：ウイリーモンキー、差し：Vモンキー）。'],
  ['prop', 'ペラ調整', 'ペラはモーターに付いた1枚。レース間に「ペラ調整」を選ぶと、選んだ方向（出足・伸び・回り足）へ寄せる（うまくいかず逆に振れることもある。出足と伸びは逆に動く）。寄せられる幅には限りがあり、次の節へ引き継ぐ。伸びると「ペラ職人」を覚え、得意戦法の足に上乗せする。'],
  ['maint', 'モーター整備', 'レース間に「モーター調整」を選ぶと整備する。パワーを中心に、出足・伸びはそのモーターの素性に沿って上向く（整備が高いほどうまくいき、上がる量も大きい。良いモーターほど崩れやすい）。結果は次の節にも残り、使ううちに少しずつ戻る。開催中の1レースごとにモーターが上がる。ワースト機ほど強く効く（整備が低いとモーターの力を出しきれない）。伸びると「モーター職人」を覚え、モーターのいちばん弱い項目を強める。'],
];
// ---------- 保存：端末（localStorage）＋ claude.ai アカウント（db） ----------
// 端末にはすぐ書き、アカウントへは少しまとめて書く。開いたとき、アカウント側が新しければそちらを読み込む。
const store = (() => {
  const KEYS = ['hagashira.cfg', 'hagashira.cfg2', 'hagashira.career', 'hagashira.career.s2', 'hagashira.notes', 'hagashira.r3opt', 'hagashira.news', 'hagashira.trk'];
  const BAK = 'hagashira.career.bak';   // 男女半々に変える前のキャリアの写し（1つだけ。あとから上書きしない）
  const RE = 'hagashira.career.re';      // 「1年目1月から始め直す」前のキャリアの控え（1つだけ。13h_redo.js。縮めて入れる）
  const lsGet = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const mem = {}; KEYS.forEach(k => { mem[k] = lsGet(k); });
  const meta = lsGet('hagashira.meta') || {};          // キーごとの最終更新時刻（ms）
  const touched = new Set(), dirty = new Set();
  const CH = 60000;                                     // 1ドキュメントあたりの文字数（日本語でも256KiB未満）
  let col = null, timer = null, busy = false, status = 'local', onApply = null, onStatus = null, isReady = false; const readyCbs = [];
  const markReady = () => { if (isReady) return; isReady = true; for (const f of readyCbs) f(); };   // アカウント側のデータを確かめ終わった
  const docId = (k, s) => k.replace(/\./g, '_') + '~' + s;
  // 1208e：セーブの進み具合（キャリアだけ）。(年×12＋月)×1000＋開催数。meta.p に入れて、進んだデータを遅れたデータで上書きしないために使う
  //  v.run＝始めた（始め直した・控えに戻した）時刻[ms]。後から始めたキャリアは、年月が若くても進んでいる扱い（前のキャリアで上書きし直さない）
  const progOf = (k, v) => k === 'hagashira.career.s2' && v && v.year != null ? (Math.floor((v.run || 0) / 60000) * 1e7 + (v.year * 12 + (v.month || 0)) * 1000 + Math.min(999, (v.hist || []).length)) : null;
  const baseG = {};   // キーごとに、この端末が最後に読んだ／書いた世代 g
  const setStatus = s => { status = s; if (onStatus) onStatus(s); };

  function get(k) { return k in mem ? mem[k] : lsGet(k); }
  function set(k, v) {
    mem[k] = v; lsSet(k, v);
    if (!KEYS.includes(k)) return;
    meta[k] = Date.now(); lsSet('hagashira.meta', meta);
    touched.add(k); dirty.add(k); schedule();
  }
  const keep = (k, v) => { mem[k] = v; lsSet(k, v); };   // アカウントへは送らない（次の保存で送られる）
  // 写しを端末かアカウントに置けたら true
  function backup(v) { if (lsGet(BAK) != null) return true; mem[BAK] = JSON.parse(JSON.stringify(v)); lsSet(BAK, v); meta[BAK] = Date.now(); dirty.add(BAK); schedule(); return lsGet(BAK) != null || !!col; }
  // 控えを置く：端末かアカウントのどちらかに、確かに入ったら true。読むときは新しい方（at）を返す
  async function rePut(v) {
    mem[RE] = v; lsSet(RE, v); meta[RE] = v.at; const s = lsGet(RE), here = !!s && s.at === v.at && s.s === v.s;
    if (!here) try { localStorage.removeItem(RE); } catch (e) {}
    if (!col) return here; try { await writeKey(RE); return true; } catch (e) { dirty.add(RE); schedule(8000); return here; }
  }
  async function reGet() {
    let a = lsGet(RE) || mem[RE] || null; if (col) { const c = await readKey(RE); if (c && !c.bad && c.v && (!a || c.v.at > a.at)) a = c.v; } return a && a.s ? a : null;
  }
  function schedule(ms = 1500) { if (!col) return; clearTimeout(timer); timer = setTimeout(flush, ms); }
  // 1208f（指定「常に上書きでセーブはひとつだけ」）：分割は固定の場所（<key>~0, ~1, …）に上書きする。世代は作らない。
  //  目次（meta）には長さ len と検算値 h を入れ、読むときに合わなければ壊れている扱い（端末側のデータで直す）。前の保存より短くなった分の分割と、古い世代方式の分割はその場で消す
  const hashOf = str => { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); };
  async function writeKey(k) {
    const str = JSON.stringify(mem[k] ?? null), n = Math.max(1, Math.ceil(str.length / CH));
    const mref = col.doc(docId(k, 'meta'));
    const old = await mref.get(), od = old.exists ? old.data() : null;
    if (k === BAK && od) return;
    // ほかの端末・タブがこの端末の知らない保存を書いていて、そちらの方が進んでいたら上書きしない（アカウント側を読み直す）
    const myP = progOf(k, mem[k]), odW = od ? (od.w || od.g || null) : null;
    if (od && odW && baseG[k] !== undefined && odW !== baseG[k] && od.p != null && myP != null && od.p > myP) {
      const c = await readKey(k);
      if (c && !c.bad) { mem[k] = c.v; lsSet(k, c.v); meta[k] = c.t; lsSet('hagashira.meta', meta); baseG[k] = odW; if (onApply) onApply([k]); }
      return;
    }
    const w = Date.now().toString(36);
    for (let i = 0; i < n; i++) await col.doc(docId(k, i)).set({ s: str.slice(i * CH, (i + 1) * CH) });
    const mv = { n, t: meta[k] || Date.now(), len: str.length, h: hashOf(str), w }; if (myP != null) mv.p = myP;
    await mref.set(mv); baseG[k] = w;
    if (od) {
      if (od.g) { for (let i = 0; i < (od.n || 0); i++) { try { await col.doc(docId(k, 'g' + od.g + '_' + i)).delete(); } catch (e) {} } }
      else for (let i = n; i < (od.n || 0); i++) { try { await col.doc(docId(k, i)).delete(); } catch (e) {} }
    }
  }
  async function flush() {
    if (!col || busy || !dirty.size) return;
    busy = true; setStatus('saving');
    try {
      for (const k of [...dirty]) { dirty.delete(k); await writeKey(k); }
      setStatus('cloud');
    } catch (e) {
      setStatus(e && e.code === 'quota_exceeded' ? 'full' : 'error');
      if (e && (e.code === 'unavailable' || e.code === 'resource_exhausted')) { [...KEYS, BAK, RE].forEach(k => { if (meta[k] && mem[k] != null) dirty.add(k); }); schedule(8000); }
    } finally { busy = false; if (dirty.size) schedule(); }
  }
  async function readKey(k) {
    const m = await col.doc(docId(k, 'meta')).get();
    if (!m.exists) return null;
    const { n, t, len, g, h, w } = m.data();
    let str = '';
    // 読めない（分割が欠けている・長さが合わない・壊れている）ときは bad を返す：データなし扱いにはしない
    for (let i = 0; i < n; i++) { const d = await col.doc(g ? docId(k, 'g' + g + '_' + i) : docId(k, i)).get(); if (!d.exists) return { bad: true, t }; str += d.data().s; }
    if (len != null && str.length !== len) return { bad: true, t };
    if (h != null && hashOf(str) !== h) return { bad: true, t };   // 書いている途中で止まった・2台が同時に書いた
    try { return { t, g: w || g || null, v: JSON.parse(str) }; } catch (e) { return { bad: true, t }; }
  }
  async function init() {
    try {
      if (!window.claude || !window.claude.use) return;
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (!db || !user) return;
      const uid = await user.id();
      if (!uid) return;
      col = db.collection('data/users/' + uid);
      setStatus('syncing');
      const applied = [];
      for (const k of KEYS) {
        const c = await readKey(k);
        const lt = meta[k] || 0;
        baseG[k] = c && !c.bad ? c.g : null;
        if (c && c.bad) { if (mem[k] != null) dirty.add(k); continue; }   // アカウント側が読めない：端末にデータがあればそれで直す。なければ何も書かない
        // 1208e：キャリアは保存した時刻だけでなく進み具合（progOf）も比べる。アカウント側が進んでいれば、端末側の時刻が新しくても読み込む（遅れた端末で上書きしない）
        const pa = c ? progOf(k, c.v) : null, pl = progOf(k, mem[k]), accAhead = pa != null && pl != null && pa > pl, locAhead = pa != null && pl != null && pl > pa;
        if (c && (c.t > lt || mem[k] == null || accAhead) && !locAhead && !touched.has(k)) {        // アカウント側が新しい（または端末にデータがない）→ 読み込む
          mem[k] = c.v; lsSet(k, c.v); meta[k] = c.t; applied.push(k);
        } else if (c ? (c.t < lt || locAhead) && !accAhead : mem[k] != null) {      // 端末側が新しい（またはアカウントに未保存）→ アカウントへ
          if (!lt) { meta[k] = Date.now(); }
          dirty.add(k);
        }
      }
      lsSet('hagashira.meta', meta);
      if (applied.length && onApply) onApply(applied);
      markReady();
      if (dirty.size) await flush(); else setStatus('cloud');
    } catch (e) { setStatus('error'); } finally { markReady(); }
  }
  const flushNow = () => { clearTimeout(timer); flush(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushNow(); });
  window.addEventListener('pagehide', flushNow);
  setTimeout(init, 0);
  // ---- 1208f（指定）：今のセーブだけ残して、ほかの保存データを全部消す ----
  //  残すのは各キーの目次（meta）が今指している分割だけ。分割（s を持つドキュメント）を何件かずつ読み、残す分以外を消す。
  //  消すと次の読み込みで先へ進むので、並び順にもカーソルにも頼らない（残す分は数十件以下なので、1回に読む件数より少ない）
  async function fixClean(onProg) {
    if (!col) throw new Error('アカウントの保存先につながっていない');
    while (busy) await new Promise(r => setTimeout(r, 300));
    clearTimeout(timer); busy = true;
    try {
      if (dirty.size) { for (const k of [...dirty]) { dirty.delete(k); await writeKey(k); } }   // 先に今の状態を保存しておく
      const keep = new Set();
      for (const k of [...KEYS, BAK, RE]) {
        const m = await col.doc(docId(k, 'meta')).get(); if (!m.exists) continue;
        const d = m.data(); for (let i = 0; i < (d.n || 0); i++) keep.add(d.g ? docId(k, 'g' + d.g + '_' + i) : docId(k, i));
      }
      const L = Math.max(40, keep.size + 20);
      let del = 0, seen = 0, guard = 0;
      for (;;) {
        if (++guard > 2000) break;
        let snap = null;
        for (let tr = 0; tr < 4 && !snap; tr++) { try { snap = await col.where('s', '>=', '').limit(L).get(); } catch (e) { if (tr === 3 || !(e && (e.code === 'unavailable' || e.code === 'resource_exhausted'))) throw e; await new Promise(r => setTimeout(r, 1500 + tr * 2000)); } }
        const ids = snap.docs.map(d => d.id).filter(id => !keep.has(id));
        if (!ids.length) break;
        let got = 0;
        for (const id of ids) {
          for (let tr = 0; tr < 3; tr++) { try { await col.doc(id).delete(); got++; break; } catch (e) { if (!(e && (e.code === 'resource_exhausted' || e.code === 'unavailable'))) break; await new Promise(r => setTimeout(r, 1500 + tr * 1500)); } }
        }
        del += got; seen += ids.length;
        if (onProg) onProg(del);
        if (!got) throw new Error('消せなかった');
      }
      return { del, keep: keep.size };
    } finally { busy = false; if (dirty.size) schedule(); }
  }
  return { fixClean, get, set, keep, backup, rePut, reGet, onApply: f => { onApply = f; }, onStatus: f => { onStatus = f; f(status); }, status: () => status, ready: () => isReady, onReady: f => { if (isReady) f(); else readyCbs.push(f); } };
})();
let cfg = store.get('hagashira.cfg2') || { name: (store.get('hagashira.cfg') || {}).name || 'プレイヤー', style: 50, fav: 'in' };
let SC = null, R = null, lastTilt = -0.5, pEntry = { c: null, f: 'auto' };   // SC＝いまのレースの番組、R＝出走表と結果、lastTilt＝前に選んだチルト（3D版の基準は−0.5°）

function show(id) { for (const s of document.querySelectorAll('section[id^="scr-"]')) s.hidden = '#' + s.id !== id; window.scrollTo(0, 0); }
const chip = (w, extra = '') => `<span class="wk" style="background:${BOAT[w].bg};color:${BOAT[w].fg}${extra}">${w}</span>`;

