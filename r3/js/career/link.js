// ===== 年間キャリアの1レースを受け取って走らせ、結果を返す（R3L）。2D版の画面の中に開いた3D版の側 =====
// 走り・画面のファイルには手を入れない。main.js のあとに読み、レースの前に条件を差し替え、レース中は読むだけ、終わったら結果を1回送る
// 1レースごとにページごと開き直す前提（終わったら親が閉じる）ので、元に戻す処理は持たない
//  受け取る { r3: 'race', key, label, q, set 操作の設定 }  q＝{ ids 枠の順の選手番号, nos 号機, names, opt WLD の設定（13c_race3d.js の pack が作る）}
//  受け取る { r3: 'replay', key, D リプレイの記録, marks 助言の場面, at 始める場面 }：俯瞰リプレイだけを開き、閉じたら { r3: 'replayEnd', key } を返す
//  送る     { r3: 'shown', key } 中身を描き終えた ・ { r3: 'bad', key } 開けなかった
//  送る     { r3: 'ready' } ・ { r3: 'res', key, o, trk 航跡, rp リプレイの記録, fx 振り返り, more } ・ more（ウイニングランがある）のときは、終わったら { r3: 'bye', key }  o＝CRB.res の形（着順・F/L・決まり手・体力・ST・タイム・不良航法）
var R3L = (function () {
  if (window.parent === window) return null;   // 単独で開いたときは何もしない（いつもの3D版）
  var cur = null, wt = null, sy = null, sent = false, btn = null, FF_MS = 24, WAIT = 1.5, ff = false;
  function send(m) { window.parent.postMessage(m, '*'); }
  // キャリアの条件を変えてしまう操作（やり直し・抽選・艇や選手や風の設定）は出さない
  var css = document.createElement('style');
  css.textContent = '#gear,#panel,#envLine,#envPick,#tnBox,#enBox,#motTb,#res,#resOpen,#tabs button:not([data-t="tOp"]){display:none!important}#r3Info{font-weight:700;margin:8px 0}#r3Go{position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:60;min-height:52px;padding:12px 28px;font:800 18px sans-serif;border:0;border-radius:12px;background:#ffd84a;color:#111}';
  // 右上：コース図と、その下のセミ・自動・真上を同じ幅（--mw）にそろえる。全画面のボタンは列の左、幅の狭い縦画面では風と波の枠の下（使える端末だけ）。名前は短く固定し、入り切りは色で見せる
  // 左上：順位と周回の下に、風と波のアイコン（3D版の wind_icon.js）。川の流れがある場は円が3つになるので、右上の列を細くする。真上の画でも、コース図の幅と並びは同じ
  css.textContent += ':root{--mw:min(62vw,270px)}body.flow{--mw:min(62vw,270px,calc(100vw - 178px))}#mapWrap,body.topv #mapWrap{display:grid;grid-template-columns:auto var(--mw);grid-template-rows:auto auto;justify-items:end;align-items:start;gap:6px}#mapWrap .br{display:none}#mini{grid-column:2;grid-row:1;width:var(--mw);height:calc(var(--mw)/3)}#mapWrap>#fsBtn{grid-column:1;grid-row:2;min-height:44px}@media(orientation:portrait) and (max-width:480px){#mapWrap>#fsBtn{position:fixed;left:10px;top:calc(118px + env(safe-area-inset-top))}}' +
    '#r3Row{grid-column:2;grid-row:2;width:100%;display:grid;grid-template-columns:repeat(3,1fr);gap:6px}#r3Row button{min-width:0;min-height:44px;padding:4px 0;font-size:0}#r3Row button::after{font-size:15px;font-weight:700}#asBtn::after{content:"セミ"}#apBtn::after{content:"自動"}#topBtn::after{content:"真上"}body.topv #topBtn::after{content:"一人称"}' +
    '.tv-hud{padding-right:10px}.tv-r{flex-direction:row!important;width:var(--mw)}.tv-sock,.tv-mini{height:56px!important}.tv-sock{width:46px!important}.tv-mini{width:auto!important;flex:1;min-width:0}body.topv #mapWrap{top:calc(72px + env(safe-area-inset-top))!important}' +
    '@media(max-width:374px){#evTag.big{font-size:15px}}@media(max-width:340px){#evTag.big{font-size:14px}}@media(max-height:480px) and (max-width:739px){#evTag.big{left:176px!important}}' +   // 反則・注意の大きい札：狭い画面でも1行のまま、画面の端とボタンにかからない
    '@media(max-height:480px){#stRow{top:calc(10px + env(safe-area-inset-top));right:calc(56px + var(--mw))}}';
  document.head.appendChild(css);
  (function () { var g = function (i) { return document.getElementById(i); }, row = document.createElement('div'); row.id = 'r3Row'; row.append(g('asBtn'), g('apBtn'), g('topBtn')); g('mini').after(row); g('mapWrap').append(g('fsBtn')); })();
  // コース図は、水面のある所だけを切り出して大きく描く（hud.js の drawMini は mini.width×height を画の大きさとして使うので、倍率を掛けた紙に描かせる）
  (function () { var k = Math.min(3, window.devicePixelRatio || 1) * 0.9, W = 300, H = 100; mini.width = W * k; mini.height = H * k; mc.setTransform(k, 0, 0, k, 0, 0); mini = { width: W, height: H }; })();
  [ENVUI, MOTUI, SKLUI, TUNUI].forEach(function (u) { u.draw = function () {}; });
  reset = function () {};
  var tick0 = RACE.tick; RACE.tick = function (r) { tick0(r); if (wt && r === race) { wt.tick(); sy.tick(); } };

  // 「スティックを離したとき」が「離した所に残る」のとき：指を離しても、レバーもハンドルもその位置のまま（中央へ戻して離せば放したことになる）
  //  待機行動の間は残さない（放すと自動に戻る決まりのため）。自動運転・ゴールのあと・画面を隠したときも、いつもどおり放す
  //  「レバーだけ戻る」（lvb）のとき：3D版の「保持」（sHold。159回目からハンドルもレバーも残す）を使い、レバーだけ放す
  var stay = false, lvb = false, guide = true, free0 = stkFree;   // guide＝授業でお手本を出すか
  stkFree = function (e, drop) {
    var m = world.me; if (!stay || document.hidden || !IN.active || IN.r < IN.dz || PIT.on(m) || m.auto || m.cr != null || m.wd != null) { free0(e, drop); if (lvb) IN.r = 0; return; }
    if (e) STK.up = { x: e.clientX, y: e.clientY, t: performance.now() }; STK.id = null; STK.wait = 0;
  };
  // 遊ぶ人の設定（親のトップの「操作の設定」。レースと授業の両方で受け取る）。3D版の設定の欄に入れて、元の処理に任せる。開発用の数字は出さない
  function opts(o) {
    function put1(id, v, ev) { var el = document.getElementById(id), ck = el.type === 'checkbox'; if (ck ? el.checked === v : el.value === v) return; if (ck) el.checked = v; else el.value = v; el.dispatchEvent(new Event(ev)); }
    put1('vDev', false, 'change'); put1('sCurve', 'mix', 'change'); put1('sCoast', 'soft2', 'change'); put1('vRing', true, 'change');   // ハンドルは半々・緩めは曲がりながらも・近くの艇は円の中（決定 2026-12-29）。選択肢には出さないので、端末に前の値が残っていても、いつもこれにする
    if (!o) return; guide = o.coach !== '0';
    put1('sKnee', o.knee, 'change'); put1('sDz', o.dz, 'input'); stay = o.rel === 'stay'; lvb = o.rel === 'hold'; put1('sHold', o.rel === 'hold', 'change'); if (o.rel !== 'hold' && !stay) put1('sRel', o.rel, 'input');
    put1('vTurn', o.turn === '1', 'change'); put1('vNear', o.near === '1', 'change'); put1('vShake', o.shake === '1', 'change'); put1('sQ', o.q, 'change'); if (o.snd != null) put1('sSnd', o.snd, 'input');
  }
  // 条件を入れて、スタート前の状態にする（レースと、養成所の授業 drill.js の両方で使う）
  function put(q) {
    var o = q.opt, k = 0; free0();
    CRB.put(world, q); WLD.setCap(world, o.cap);
    q.nos.forEach(function (n, j) { if (j + 1 !== o.meFr) RV_NO[k++] = n; });
    paintBoat(o.meFr, q.nos[o.meFr - 1]); world.me.fr = o.meFr; world.me.auto = false;
    WLD.reset(world); rvPaint(); MODE.arm(); trail.length = 0; recClear(); ENVUI.look();
  }
  function load(m) {
    if (cur) return; cur = m; var o = m.q.opt; o.coach = o.coach || false; put(m.q);   // coach＝師匠のお手本（出走表のボタンで選んだものだけ。3D版の coach_draw.js）
    wt = CRB.watch(race); sy = STY.watch(race);
    var p = document.createElement('p'); p.id = 'r3Info'; p.textContent = m.label + '　' + o.meFr + '号艇　' + ENV.text(o.env, o.month) + FLOWV.text(o.flow); document.getElementById('stGo').prepend(p);
    requestAnimationFrame(watch);
  }
  function done() { if (sent || !race.over) return; sent = true; var o = CRB.res(race, wt, cur.q.ids), s = STY.score(sy.m); if (s) o.sty = s; var v = cur.q.vic, me = cur.q.opt.meFr, win = !!v && o.order[0] === me && !o.flags[me], D = null, fx = null; try { D = MODE.replay(); fx = D ? RVW.facts(D) : null; } catch (e) { cur.rpe = String(e.message || e); } send({ r3: 'res', rpe: cur.rpe, key: cur.key, o: o, trk: track(), rp: D, fx: fx, more: win }); if (win) victory(v, o); }   // sty＝自分の走りの攻め具合（性格を動かす材料。自動運転を使ったら付けない）
  // 優勝戦で1着：ウイニングラン（victory.js）。結果は先に渡して記録してもらい（途中で閉じても優勝が消えない）、終わったら画面を閉じてもらう
  function victory(v, o) {
    var bye = function () { send({ r3: 'bye', key: cur.key }); };
    try { VICT.start({ g: v.g, rib: v.rib, title: v.title, name: v.name, note: '決まり手「' + o.kim + '」' + (o.order.length > 2 ? '　3連単 ' + o.order.slice(0, 3).join('-') : ''), end: bye }); } catch (e) { bye(); }
  }
  // 航跡（要点と全文）。この画面は結果のあと閉じるので、コピーと保存は親の結果画面で行う。端末に残すとセーブの場所を1MBほど使うので、渡したら消す
  function track() { recKeep(); try { localStorage.removeItem(LAST_KEY); } catch (e) {} try { return lastTrack ? { brief: TRB.brief(lastTrack), all: lastTrack } : null; } catch (e) { return null; } }
  // 自分がゴールした（F・Lで外れた）ら「結果へ」。押すと、残りの艇のゴールまでを描画なしで進める（計算は同じなので結果は変わらない）
  function watch() {
    if (sent) return; if (race.over) return done();
    var e = race.es[0], t = e.fin != null ? e.fin : e.wd;
    if (t != null && world.t > t + WAIT && !btn) { btn = document.createElement('button'); btn.id = 'r3Go'; btn.textContent = '結果へ'; btn.onclick = function () { ff = true; btn.disabled = true; btn.textContent = '計算中…'; }; document.body.appendChild(btn); }
    if (ff) for (var t0 = performance.now(); !race.over && performance.now() - t0 < FF_MS;) { WLD.step(world, WLD.H); RACE.tick(race); }
    requestAnimationFrame(watch);
  }
  // リプレイでは、岸の大時計と吹き流しを描かない（低い画面で操作の段の後ろに半分隠れる。残り秒と風は左上・右上に出ている）
  ['clock', 'socks'].forEach(function (k) { var f = TOPW[k]; TOPW[k] = function () { if (!RPV.on()) f.apply(TOPW, arguments); }; });
  function replay(m) { if (cur) return; cur = m; if (!m.D || !m.D.n) throw new Error('リプレイの記録がない'); RPV.open(m.D, { marks: m.marks, at: m.at, onClose: function () { send({ r3: 'replayEnd', key: m.key }); } }); }
  addEventListener('message', function (e) { if (e.source !== window.parent || !e.data) return; var m = e.data;
    try { if (m.r3 === 'race' || m.r3 === 'drill') opts(m.set); if (m.r3 === 'race') load(m); if (m.r3 === 'replay') replay(m); } catch (x) { send({ r3: 'bad', key: m.key, e: String(x.message || x) }); throw x; }
    requestAnimationFrame(function () { requestAnimationFrame(function () { send({ r3: 'shown', key: m.key }); }); });   // 中身を描き終えた。親はここで準備の幕を外す
  });
  addEventListener('load', function () { send({ r3: 'ready', v: '12/30 01:37', q: 'cfee01c4' }); });   // drill.js まで読み終えてから知らせる
  return { put: put, send: send, stay: function () { return stay; }, guide: function () { return guide; } };
})();
