
// ---------- 3D版を画面いっぱいに開く（R3D）：出走表の「レース開始」（結果を結果画面と成績へ渡す）と、養成所の授業 ----------
// 年間キャリア・チャレンジ・単発の中身は変えない。使うのは、出走表ができた時点のレース R と、2D版の結果画面（showResult → record）だけ
const R3D = (() => {
  const SRC = 'r3/index.html?v=' + VERQ, LIMIT = 40000, TAC = { nige: 'sen', sashi: 'sashi', makuri: 'makuri' };
  const css = document.createElement('style');
  css.textContent = '#gdBox:not([hidden]){display:grid;grid-template-columns:1fr 1fr;gap:6px 8px;margin-top:18px}#gdBox .eyebrow{grid-column:1/-1;margin:0}#gdBox button{display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:46px;padding:6px 10px;border:1.5px solid #0f1d2640;border-radius:12px;background:#fff;color:var(--ink);font:700 13px/1.25 inherit;font-family:inherit;text-align:left;cursor:pointer;touch-action:manipulation}#gdBox button b{flex:none;padding:3px 8px;border-radius:99px;background:#0f1d2618;font-size:12px}#gdBox button[aria-pressed=true]{border-color:#c21d1d;background:#fff3f2}#gdBox button[aria-pressed=true] b{background:#c21d1d;color:#fff}#gdBox:not([hidden])+#cardCta{margin-top:12px!important}.r3trk{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:14px 0}.r3trk .btn{min-height:44px;padding:8px 6px;font-size:14px}.r3trk p,.r3trk textarea{grid-column:1/-1;margin:0}.r3trk textarea{height:110px;font-size:12px}.ral{border-top:1px solid #5f3dc433;padding-top:6px;margin-top:6px}.ral.good p{color:#1f6b3a}.ral .btn{min-height:44px;padding:6px 12px;font-size:14px}.r3trk [hidden],.r3trk p:empty{display:none}#r3Box{position:fixed;inset:0;z-index:200;background:#062b3b;color:#fff}#r3Box div{background:#062b3b;z-index:1}#r3Box iframe{position:absolute;inset:0;width:100%;height:100%;border:0}#r3Box div{position:absolute;inset:0;display:grid;place-content:center;gap:14px;text-align:center;font-weight:700;padding:20px}';
  document.head.append(css);
  let on = null, no = 0;
  // 選手1人の能力 → 3D版の形
  const ab = b => { const o = { tac: TAC[b.ab.ftac] || 'sen', cls: b.cls, id: b.rid ?? b.waku, name: b.name, mw: b.mawari || 0, st0: b.stam0 ?? null }; for (const k of KY.AB5) o[k] = b.ab[k] ?? 30; o.sk = KY.learnOf(b.ab).filter(k => k === 'pit' || k === (b.ab.ftac === 'sashi' ? 'v' : 'w')); return o; };
  // 雨の強さ（見た目だけ。走りには効かない）：天候が「雨」のレースだけ、レースの種から決める（やり直しても同じ）。割合は3D版の env.js の抽選と同じ 小雨50・雨30・強い雨15・激しい雨5%（仮）
  const rainOf = R => { if (R.cond.weather !== '雨') return 0; const r = KY.mulberry32((R.seed ^ 0x5261696e) >>> 0)(); return r < 0.5 ? 1 : r < 0.8 ? 2 : r < 0.95 ? 3 : 4; };
  // 師匠のお手本：師匠がついている間（助言が出るのと同じ条件）だけ。6コース限定の間は聞かずに両方出し、4〜6コースから選べるようになったら、出走表の2つのボタンで別々に選ぶ（2026-12-29 決定）
  const master = () => SC && SC.mod === CR && SC.msAdv ? CR.E.msR(CR.peek()) : null;
  const locked = () => R.player.cmin === 6, picked = () => locked() ? { line: true, mark: true } : OPT3.guide();
  function coachOf() { const M = master(), g = picked(); if (!M || !(g.line || g.mark)) return null; return { tac: TAC[M.ab.ftac] || 'sen', pr: (M.ab.style ?? 50) / 100, ab: Object.fromEntries(KY.AB5.map(k => [k, M.ab[k] ?? 30])), show: g.line && g.mark ? 'both' : g.line ? 'line' : 'mark' }; }
  function guideBtns() {
    const box = $('#gdBox'), g = OPT3.guide(); box.hidden = !master() || locked(); if (box.hidden) { box.innerHTML = ''; return; }
    box.innerHTML = '<span class="eyebrow">師匠のお手本</span>' + [['line', '水面の航線'], ['mark', 'スティックの赤い印']].map(([k, t]) => `<button data-gd="${k}" aria-pressed="${g[k]}">${t}<b>${g[k] ? 'オン' : 'オフ'}</b></button>`).join('');
    box.querySelectorAll('[data-gd]').forEach(b => { b.onclick = () => { const k = b.dataset.gd; OPT3.setGuide(k, !OPT3.guide()[k]); guideBtns(); $(`[data-gd="${k}"]`).focus({ preventScroll: true }); }; });
  }
  // 2D版の出走表 R → 3D版（world.js）の設定
  function pack(R) {
    const v = VN.race(SC && SC.at), P = R.player, c = R.cond, L = R.boats.map(b => ({ b, st: entTac(b.ab.ftac, b.waku), pr: (b.ab.style ?? 50) / 100 })), rv = L.filter(x => x.b !== P), me = L[P.waku - 1];
    return { ids: R.boats.map(b => b.waku), nos: R.boats.map(b => b.motorNo), opt: { n: 5, start: true, pit: true, fight: true, ...entSend(), lure: true, wake: true, hit: true, cap: 90, seed: 1 + (R.seed >>> 0) % 1e6,
      env: { ws: c.dir === 'calm' ? 0 : c.ws, dir: c.ws ? c.dir : 'calm', wave: c.wave, stab: !!c.stab, rain: rainOf(R), cloud: c.weather === '曇り' ? 1 : 0, ph: (R.seed >>> 0) % 1000 / 10, ...(v && v.sea ? { sw: v.sea } : {}) },
      venue: v ? v.venue : null, flow: v ? v.flow : 0, look: v ? v.look : null, month: v ? v.month : null, sun: v ? v.sun : null,
      crowd: SC.grad ? 0.3 : { g: SC.grade, r: SC.rno },   // スタンドの混み具合：格とレース番号で決まる（3D版の crowd_draw.js）。卒業記念は0.3（仮）
      fanf: SC.kind === '優勝戦' && VIC_RIB[SC.grade] && !SC.grad ? SC.grade : null,   // グレードレース（G3以上）の優勝戦だけ、入場のファンファーレ（3D版の victory_snd.js）
      mot: L.map(({ b }) => ({ no: b.motorNo, burst: b.motor.burst, start: b.motor.start, power: b.motor.power })), ab: L.map(x => ab(x.b)), tune: L.map(({ b }) => ({ tilt: b.tilt, prop: 'bal' })),
      coach: coachOf(), meFr: P.waku, meSt: me.st, mePr: me.pr, st: rv.map(x => x.st), pr: rv.map(x => x.pr) }, vic: vicOf(P.name) };
  }
  // 優勝戦：1着ならウイニングラン（3D版の victory.js）。帯の文字は格で決まる（一般は帯なし）
  const VIC_RIB = { G3: 'G3 優勝', G2: 'G2 優勝', G1: 'G1 制覇', SG: 'SG 制覇' };
  function vicOf(name) {
    if (!/優勝戦$/.test(SC.kind) || SC.kind === '準優勝戦') return null;
    return { g: SC.grad ? 'G3' : SC.grade, rib: SC.grad ? '卒業記念 優勝' : VIC_RIB[SC.grade] || '', title: `${SC.meet.replace(/^(SG|G1|G2|G3|一般) /, '')}　${SC.kind}`, name };
  }
  // 3D版の結果（枠番で返る）→ R に書き込む。ここから先は2D版のレースが終わったときと同じ
  function fill(R, o) {
    for (const b of R.boats) {
      const w = b.waku, i = o.order.indexOf(w), f = o.flags[w] || null;
      b.status = i >= 0 ? 'fin' : 'out'; b.place = i >= 0 ? i + 1 : null; b.flag = f; b.st = o.st[w] ?? null; b.crossed = b.st != null; b.stam = o.stam[w] ?? 0; b.time3 = o.time[w] ?? null; b.foul3 = o.foul[w] || 0; b.ov3 = (o.ov && o.ov[w]) || 0; b.rs3 = (o.rs && o.rs[w]) || ''; b.course = (o.co && o.co[w]) || w;
    }
    R.kimarite = o.kim; R.result = R.boats.slice().sort((a, b) => (a.place || 9) - (b.place || 9) || a.waku - b.waku); R.trifecta = o.order.length >= 3 ? o.order.slice(0, 3).join('-') : null; R.done = true; R.r3 = true; R.sty = o.sty || null;
  }
  function finish(R0, m) {
    const o = m.o, trk = m.trk;
    if (R !== R0 || R.done) return;
    fill(R, o); $('#resultUI').hidden = true; show('#scr-race'); showResult();
    const cut = SC && /^(予選|ドリーム戦|トライアル)/.test(SC.kind);
    const w = R.result[0], P = R.player, bad = R.boats.filter(b => b.foul3).map(b => `${b.waku}号艇${b.ov3 ? `（${[b.ov3 & 1 && '転覆艇の近くで追い越し', b.ov3 & 2 && '赤い線を越えた'].filter(Boolean).join('・')}）` : ''}`);
    $('#resultUI .cta').insertAdjacentHTML('beforebegin', `<p class="note" style="margin:10px 0 0">${w.time3 ? `1着 ${clkT(w.time3)}` : ''}${P.time3 && P !== w ? `　あなた ${clkT(P.time3)}` : ''}${bad.length ? `　不良航法：${bad.join('・')}${!SC || SC.grad || SC.mod !== CR ? cut ? `（得点から${KY.FOUL_PT}点引く）` : '' : `（${cut ? `得点から${KY.FOUL_PT}点引く・` : ''}事故点${CR.E.ACC.FOUL}点）`}` : ''}</p>`);
    replay(m.rp, m.fx, m.rpe); if (trk) { track(trk); TRKS.send(trk.all, R); }
  }
  // 俯瞰リプレイと、師匠の助言（卒業前だけ。SC.msAdv＝走る前に助言をもらっていたか）。記録はこの画面の間だけ持ち、セーブには入れない
  function replay(D, fx, er) {
    if (!D) { $('#resultUI .cta').insertAdjacentHTML('beforebegin', `<p class="note" style="margin:12px 0 0">このレースのリプレイは記録できませんでした。（コード R0${er ? '：' + esc(er) : ''}）</p>`); return; } const A = SC && SC.mod === CR && SC.msAdv && fx ? CR.E.msReview(CR.peek(), fx) : null, L = A ? A.items : [];
    const marks = L.filter(i => i.t != null).map(i => ({ t: i.t, label: '★ ' + i.label, text: i.text }));
    const line = (i, n) => `<div class="ral${i.good ? ' good' : ''}"><p>「${esc(i.text)}」</p>${i.t == null ? '' : `<button class="btn" data-ra="${n}">▶ ${esc(i.label)}を見る</button>`}</div>`;
    const adv = !A ? '' : `<div class="msbox"><div class="msh">師匠からのアドバイス</div>${A.auto ? '<small>自動運転で走ったレースには、走り方の助言はありません。</small>' : `<p>「${esc(A.head)}」</p>${L.map(line).join('')}`}</div>`;
    $('#resultUI .cta').insertAdjacentHTML('beforebegin', `${adv}<button class="btn" id="rpOpen" style="width:100%;margin-top:12px">俯瞰でリプレイ</button>`);
    const go = at => launch({ r3: 'replay', D, marks, at }, () => {}, () => {}, '結果');
    $('#rpOpen').onclick = () => go(null); document.querySelectorAll('#resultUI [data-ra]').forEach(b => b.onclick = () => go(L[+b.dataset.ra].t));
  }
  // 航跡：要点はコピー、全部入りはファイル保存（claude.ai では downloads の機能を通す）。できない画面では枠に出す
  let saver = null; if (window.claude && window.claude.use) window.claude.use('downloads').then(d => { saver = d; }, () => {});
  function track(t) {
    $('#resultUI .cta').insertAdjacentHTML('beforebegin', '<div class="r3trk"><button class="btn" id="tkCopy">航跡の要点をコピー</button><button class="btn" id="tkSave">航跡をファイル保存</button><p class="note" id="tkMsg"></p><textarea id="tkBox" hidden readonly></textarea></div>');
    const say = x => { $('#tkMsg').textContent = x; }, box = (x, why) => { const b = $('#tkBox'); say(why); b.value = x; b.hidden = false; b.select(); }, hide = () => { $('#tkBox').hidden = true; };
    $('#tkCopy').onclick = () => { const bad = () => box(t.brief, 'コピーできなかったので、下の枠から選んでコピーしてください'); try { navigator.clipboard.writeText(t.brief).then(() => { hide(); say(`要点をコピーしました（約${t.brief.length.toLocaleString()}文字）`); }, bad); } catch (e) { bad(); } };
    $('#tkSave').onclick = () => {
      const z = v => String(v).padStart(2, '0'), d = new Date(), n = `koseki_${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}.txt`, alt = why => box(t.all, why + '代わりに、全部の記録を下の枠に出しました。選んでコピーしてください');
      if (!saver) return alt('この画面ではファイルを保存できません。');
      say('保存の確認を待っています…');
      saver.save({ filename: n, data: t.all }).then(() => { hide(); say(`保存先に渡しました：${n}（約${Math.round(new Blob([t.all]).size / 1024)}KB）`); }, e => { const c = e && e.code; if (c === 'declined') say('保存をやめました'); else if (c === 'rate_limited') say('保存の確認がもう出ています。少し待ってから、もう一度押してください'); else alt('ファイルを保存できませんでした。'); });
    };
  }
  function close() { if (!on) return; clearTimeout(on.tm); on.box.remove(); on = null; document.documentElement.style.overflow = ''; }
  const NG = { race: 'レースの画面を読み込めませんでした。', replay: 'リプレイを開けませんでした。' }, open_ = () => { const d = on && on.box.querySelector('div'); if (d && on.fr.isConnected) d.remove(); };
  // だめだったとき：理由と短いコード（遊ぶ人が伝えられるように）。R1＝3D画面から返事がない、R2＝返事はあったが中身が出ない、R3＝中身を開く途中のエラー、R4＝部品が読めない。続きは3D画面で最初に出たエラー
  function fail(t, c, x) { if (!on) return; const back = on.back; let er = x || ''; try { er = er || (on.fr.contentWindow.R3E || [])[0] || ''; } catch (e) { /* 読めない */ } on.fr.remove(); on.box.innerHTML = `<div><p>${t}<br><small>コード ${c}${er ? '：' + esc(String(er).slice(0, 120)) : ''}　Ver. ${VER}</small></p><button class="btn primary">${on.bl}へ戻る</button></div>`; on.box.querySelector('button').onclick = () => { close(); back(); }; }
  // 準備の幕は、3D画面が中身を入れ終える（shown）まで外さない。外すのが早いと、入れる前の3D画面（スタート前のレース）が見えて、次のレースに進んだように見える
  // msg＝開いたあとに送る内容、end(m)＝結果が返ったとき、back()・bl＝読み込めなかったときの戻り先
  function launch(msg, end, back, bl) {
    if (on) return; const box = document.createElement('div'), fr = document.createElement('iframe');
    box.id = 'r3Box'; box.innerHTML = `<div>${msg.r3 === 'replay' ? 'リプレイを準備しています…' : '水面へ向かっています…'}</div>`; fr.title = 'レース'; fr.allow = 'fullscreen; screen-wake-lock'; const url = x => SRC + x + (msg.r3 === 'replay' ? '#rp' : ''); fr.src = url(''); let re = 0; fr.onload = () => { let ok = 0; try { ok = fr.contentWindow.R3LD; } catch (e) { /* 開けなかった */ } if (!ok && re++ < 3) setTimeout(() => { fr.src = url('-' + re); }, 500 * re); }; box.append(fr); document.body.append(box); document.documentElement.style.overflow = 'hidden';
    on = { msg, end, back, bl, box, fr, url, key: ++no, tm: setTimeout(() => fail(NG[msg.r3] || NG.race, 'R1'), LIMIT) };
  }
  function open() { const R0 = R; if (R0 && !R0.done) launch({ r3: 'race', label: SC.label, q: pack(R0) }, m => finish(R0, m), () => { if (R === R0) show('#scr-card'); }, '出走表'); }
  // 養成所の授業：L＝同期6人の能力（先頭が自分）。end(r)＝結果（途中でやめたら null）
  function drill(kind, tc, L, end, std, h) { const A = L.map(a => ({ ...ab({ ab: a, cls: a.cls, rid: a.id, name: a.name }), ftac: a.ftac, style: a.style })); launch({ r3: 'drill', kind, tc, me: A[0], cls: A.slice(1), std, h }, m => end(m.res), () => end(null), '授業'); }
  addEventListener('message', e => {
    if (!on || e.source !== on.fr.contentWindow || !e.data) return; const m = e.data;
    if (m.r3 === 'ready' && m.q !== VERQ && !on.re) { on.re = true; on.fr.src = on.url('-' + Date.now()); }   // 3D画面だけ前の版が残っていた：住所を変えて1回だけ開き直す
    else if (m.r3 === 'ready') { VUP.r3(m.q === VERQ ? null : m.v || '不明'); clearTimeout(on.tm); on.tm = setTimeout(() => on && on.msg.r3 === 'replay' ? fail(NG.replay, 'R2') : open_(), 8000); on.fr.contentWindow.postMessage({ ...on.msg, key: on.key, set: OPT3.get() }, '*'); on.fr.focus(); }
    else if (m.r3 === 'shown' && m.key === on.key) { clearTimeout(on.tm); open_(); }
    else if (m.r3 === 'bad' && m.key === on.key) { clearTimeout(on.tm); fail(NG[on.msg.r3] || NG.race, 'R3', m.e); }
    else if (m.r3 === 'ng') { clearTimeout(on.tm); fail('レースの画面を読み込めませんでした。通信を確かめて、もう一度開いてください。', 'R4'); }
    else if ((m.r3 === 'res' || m.r3 === 'drillEnd' || m.r3 === 'replayEnd') && m.key === on.key) { const f = on.end; if (!m.more) close(); f(m); }
    else if (m.r3 === 'bye' && m.key === on.key) close();   // ウイニングランが終わった。結果の画面は、もう後ろに出ている
  });
  $('#go').onclick = open;
  // 結果の画面で押した所の記録（見えている所とちがうボタンが動いたとき、「操作の設定」のいちばん下で読める）
  document.addEventListener('click', e => { if ($('#scr-race').hidden) return; const b = e.target.closest('button'), v = window.visualViewport, n = Math.round; $('#opDiag').textContent = `結果の画面で最後に押した所：${b ? b.textContent.slice(0, 14) : '（ボタンの外）'}・縦${n(e.clientY)}・送り${n(window.scrollY)}・ずれ${v ? n(v.offsetTop) : '—'}・高さ${innerHeight}・Ver. ${VER}`; }, true);

  // ---- 2D版で育てたセーブを初めて開いたとき：技を3D版の決まりへ1回だけ直す ----
  //  直す前のセーブは、アカウントの別の場所（career_bak2d~…）に写しを残す。写しが書けなければ直さない
  const UP = { nige: 'v', sashi: 'w', makuri: 't' }, TO = { nige: 'w', sashi: 'v', makuri: 'w' };   // 2D版でターン80の技を覚えていた人は、衰えて80を切っていても3D版の技を持ち続ける
  function convert(C) {
    let n = 0; for (const r of C.racers) if (r && r.ab) { const ab = r.ab, had = ab.learn || []; ab.learn = KY.learnOf({ ...ab, learn: had.filter(k => k === 'pit' || k === 'pc' || k === 'mc').concat(had.includes(UP[ab.ftac]) ? [TO[ab.ftac]] : []) }); ab.tech = KY.techOf(ab); n++; }
    if (C.rvSk0) C.rvSk0 = C.racers[0].ab.learn.slice(); C.newSk = []; C.newSkSeen = []; C.tech3d = 1; return n;
  }
  async function backup(C) {
    if (!window.claude || !window.claude.use) return; const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]), uid = db && user && await user.id(); if (!uid) return;
    const col = db.collection('data/users/' + uid), s = JSON.stringify(C), CH = 60000, n = Math.ceil(s.length / CH);
    if ((await col.doc('career_bak2d~meta').get()).exists) return;
    for (let i = 0; i < n; i++) await col.doc('career_bak2d~' + i).set({ b: s.slice(i * CH, (i + 1) * CH) });   // 項目名 s は「セーブデータの整理」で消えるので使わない
    await col.doc('career_bak2d~meta').set({ n, len: s.length, t: Date.now() });
  }
  async function adopt() { const C = CR.peek(); if (!C || C.tech3d) return; await backup(C); if (CR.peek() === C) { convert(C); CR.saveNow(); } }
  const hub0 = CR.hub; let busy = false;
  CR.hub = () => { const C = CR.peek(); if (!C || C.tech3d) return hub0(); if (busy) return; busy = true;
    adopt().then(() => hub0(), () => { $('#ttWarn').hidden = false; $('#ttWarn').textContent = '前のセーブの写しを作れなかったので、始めるのを止めました。通信を確かめて、もう一度押してください。'; }).finally(() => { busy = false; }); };
  return { pack, fill, convert, open, drill, guideBtns };
})();
