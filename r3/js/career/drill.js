// ===== 養成所の授業（DRL）：教官が教える 画面の見方・ピット離れと待機行動・スタート練習・旋回練習・レース練習 =====
// link.js のあとに読む。3D版の走り・画面のファイルには手を入れず、条件を入れて走らせ、読んで、教官のことばを重ねるだけ。成績には何も残さない
//  受け取る { r3: 'drill', key, kind: 'look'|'pit'|'start'|'turn'|'race', tc 教官の名前, me 自分の能力, cls 同期5人の能力, std 能力を決める前か（全員が標準の能力で走り、点 h を能力に直す）}
//  送る     { r3: 'drillEnd', key, kind, res }  res＝look { ok }／pit { n 見た・走った回数 }（合否も成績もなし）／start { n, ok, best, h }／turn { n, ok, best, h }／race { place, time, h }
//  h＝成績に入れた回の点を、回の順に並べたもの（受け取る h に足して返す）：start は種類ごとの並び [[点…]×4]、turn は [点…]、race は [点…]
//  点は、どの練習も 0〜PT。レース練習は着順で、1着から 6・5・4・3・2・1点、F・L・失格は0点、不良航法は1回につき −1点。成績に入るのは TRY 回目まで（スタートは種類ごと）で、回を重ねるほど伸びが小さくなる（能力への直し方は 12e_school.js）。自動運転を使った回・途中でやめた回は数えない
var DRL = (function () {
  if (!R3L) return null;
  // 合格の目安（仮）。旋回は、同じ能力の自動運転の艇がその場で走った値（refTurn）と比べる。WIDE＝出口の膨らみ [m]。緑の「戻す」どおりに戻しても8〜19m膨らむので、7から広げた
  var K = { ST_OK: 0.30, ST_RISK: 0.05, TURN_OK: 1.5, FAR: 5, DEEP: 6, WIDE: 20, SLOW: 6, IN: 60, PT: 6, ST_TOP: 0.10, TRY: 3, NEAR: 70, PIT_EARLY: 4, BUOY_AT: 30 };   // 能力の成績に使う点（仮。直し方は 12e_school.js）：スタートは ST_TOP 以内で満点・ST_OK で0点、旋回は手本と同じ時間で満点・TURN_OK 秒遅れで0点（6回の平均）。NEAR＝レース練習で、マークの手前これ以内とターン中は吹き出しを出さない [m]。PIT_EARLY＝目安よりこの秒数を超えて早くコースに入ったら早すぎ
  var used = false, demoOn = false;   // この回に自動運転を使ったか（待機行動の間は数えない）・手本を見せている間か
  var cfg = null, paused = false, tick = null, job = 0, tSay = 0, el = {}, css = document.createElement('style');
  css.textContent = '#resOpen,#res,#stGo,#envLine{display:none!important}' +
    '#drSay{position:fixed;left:10px;right:10px;top:calc(68px + var(--mw)/3 + env(safe-area-inset-top,0px));z-index:5;pointer-events:none;background:rgba(10,24,32,.84);color:#fff;border-left:4px solid #ffd84a;border-radius:8px;padding:7px 10px;font-size:14px;line-height:1.5}#drSay b{color:#ffd84a}#drSay small,#drBox small{opacity:.75}' +
    '#drWait{position:fixed;left:50%;transform:translateX(-50%);z-index:4;pointer-events:none;white-space:nowrap;background:rgba(10,24,32,.88);color:#fff;border-radius:8px;padding:3px 12px;font-size:13px;line-height:1.5;top:calc(143px + env(safe-area-inset-top,0px))}@media(max-height:480px){#drWait{left:42%;top:calc(57vh + 48px + env(safe-area-inset-top,0px))}}@media(min-height:481px) and (max-height:620px){body.stg #drQuit{bottom:calc(92px + env(safe-area-inset-bottom,0px))}}#drWait b{color:#ffd84a}#drWait.go{background:#c21d1d}body.drck #drWait{display:none}' +
    'body.stg #drSay{display:none}@media(max-height:480px){#drSay{top:calc(108px + env(safe-area-inset-top,0px));right:auto;max-width:270px;box-sizing:border-box}#apTag{left:290px;transform:none}}@media(min-height:481px){#stRow{top:calc(208px + env(safe-area-inset-top,0px))}#apTag{left:10px;transform:none}}' +
    // 大時計が出ている間のカード（drck）：大時計と目安の文をいちばん上へ寄せ、カードはその下（横画面は右）に収める。長い文はカードの中で送る
    'body.drck{--ck:min(64vw,31vh,340px)}body.drck #stClock{top:calc(12px + env(safe-area-inset-top,0px))!important;width:var(--ck)!important}body.drck #stHint{left:50%!important;right:auto!important;transform:translateX(-50%)!important;width:auto!important;white-space:nowrap!important;top:calc(20px + var(--ck) + env(safe-area-inset-top,0px))!important}body.drck #stTag,body.drck #stRow,body.drck #mapWrap,body.drck #hud,body.drck #apTag,body.drck #drQuit,body.drck #velMark{display:none!important}' +
    '#drQuit{position:fixed;left:max(8px,env(safe-area-inset-left,0px));bottom:calc(150px + env(safe-area-inset-bottom,0px));z-index:5;border:1px solid rgba(255,255,255,.4);border-radius:9px;background:rgba(10,24,32,.72);color:#fff;font-size:13px;font-weight:700;padding:11px 10px;touch-action:manipulation}' +
    '@media (orientation:landscape) and (max-height:500px) and (min-width:640px){#drWait{left:auto;right:calc(10px + env(safe-area-inset-right,0px));transform:none;top:calc(153px + env(safe-area-inset-top,0px))}body.drw #stTag{display:none}}' +   // 横画面の「待て」は、大時計と起こしの目安を避けてコース図の下へ。出ている間は、同じ所の進入の札を隠す
    '#drDim{position:fixed;inset:0;z-index:300;background:rgba(4,16,24,.5);touch-action:none}#drDim.spot{background:none}' +
    '#drHole{position:fixed;border:3px solid #ffd84a;border-radius:12px;box-shadow:0 0 0 200vmax rgba(4,16,24,.62);pointer-events:none}' +
    '#drBox{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(420px,calc(100vw - 20px));box-sizing:border-box;max-height:calc(100dvh - 24px);overflow-y:auto;touch-action:pan-y;background:#fff;color:#16262e;border-radius:14px;padding:14px;font-size:15px;line-height:1.65;box-shadow:0 10px 40px rgba(0,0,0,.4)}' +
    '#drBox.up{top:calc(12px + env(safe-area-inset-top,0px));transform:translateX(-50%)}#drBox.dn{top:auto;bottom:calc(12px + env(safe-area-inset-bottom,0px));transform:translateX(-50%)}' +
    'body.drck #drBox{top:auto;bottom:calc(10px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);max-height:calc(100dvh - 32px - var(--ck) - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px))}body.drck.drht #drBox{max-height:calc(100dvh - 78px - var(--ck) - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px))}' +
    '@media (orientation:landscape) and (max-height:500px){body.drck{--ck:54vh}body.drck #stClock,body.drck #stHint{left:24%!important}body.drck #drBox,body.drck.drht #drBox{left:auto;right:calc(10px + env(safe-area-inset-right,0px));top:50%;bottom:auto;transform:translateY(-50%);width:50vw;max-height:calc(100dvh - 16px)}}' +
    '#drBox .tc{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700;color:#5a6b74;margin-bottom:4px}#drBox .tc i{font-style:normal;background:#12384a;color:#ffd84a;border-radius:6px;padding:2px 8px}#drBox .tc span{margin-left:auto}' +
    '#drBox h3{margin:0 0 4px;font-size:18px}#drBox p{margin:4px 0}#drBox .big{font-size:34px;font-weight:800;line-height:1.2}#drBox .big small{font-size:14px}#drBox .ok{color:#0b7a45}#drBox .ng{color:#c21d1d}' +
    '#drBox table{width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums;margin:6px 0}#drBox th,#drBox td{padding:4px;border-bottom:1px solid #dde4e8;text-align:right;white-space:nowrap}#drBox th:first-child,#drBox td:first-child{text-align:left}' +
    '#drBox .tn{font-size:12px}#drBox .tn th{font-weight:600;line-height:1.25}#drBox .tn th,#drBox .tn td{padding:4px 2px}' +
    '#drBox .bt{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}#drBox .bt:last-child{position:sticky;bottom:-14px;background:#fff;padding:6px 0 14px;margin-bottom:-14px}#drBox .bt button{flex:1 1 40%;min-height:46px;border:0;border-radius:10px;background:#e4eaed;color:#16262e;font-size:15px;font-weight:800;padding:8px;touch-action:manipulation}#drBox .bt button.pri{background:#ffd84a}#drBox .bt.six button{flex:1 1 13%;padding:8px 0}';
  // ---------- 教官の吹き出し・カード ----------
  var wk = 0, el0 = document.getElementById('velMark'), vm0 = null;   // 進行方向の円。説明の間だけ見た目を変えるときの、元の姿
  function mk(tag, id, up) { var e = document.createElement(tag); e.id = id; (up || document.body).appendChild(e); return el[id] = e; }
  function say(h, sec) { clearTimeout(tSay); el.drSay.hidden = !h; el.drSay.innerHTML = h ? '<small>' + cfg.tc + '</small>　' + h : ''; if (h && sec) tSay = setTimeout(function () { el.drSay.hidden = true; }, sec * 1000); }
  // 大時計が出ている間のひとこと：針が薄い間は待たせ、濃くなったら知らせる
  function waitSay() { if (!cfg) return; var on = document.body.classList.contains('stg') && !paused && world.sg, t = on ? STG.clock(world) : 0, k = on && t > -40 && t < -12 ? 1 : on && t >= -12 && t < -10 ? 2 : 0; if (k === wk) return; wk = k; el.drWait.hidden = !k; document.body.classList.toggle('drw', !!k); el.drWait.className = k === 2 ? 'go' : ''; el.drWait.innerHTML = k === 1 ? 'オレンジの針が薄い間は、まだ1周前。<b>待て</b>' : '<b>オレンジの針が濃くなった。</b>最後の1周だ'; }
  // o＝{ t 見出し, h 本文, n 進み具合, clk 大時計も見せるか（出ていれば、いつも見せる）, b [[ことば, 処理, 主ボタンか]…], six 枠を選ぶ並び, spot 指す部品, pos }。出している間は走りを止める
  function card(o) {
    shut(); paused = true; say('');
    var ck = document.getElementById('stClock'), ht = document.getElementById('stHint'); if (o.clk) ck.hidden = false; document.body.classList.toggle('drck', !ck.hidden); document.body.classList.toggle('drht', !ck.hidden && !ht.hidden);
    if (o.on) { vm0 = el0.className; el0.className = o.on; } if (o.nr) nrShow();
    var d = mk('div', 'drDim'), b; if (o.spot) spot(d, o); b = mk('div', 'drBox', d); if (o.pos) b.className = o.pos;
    b.innerHTML = '<div class="tc"><i>教官</i>' + cfg.tc + (o.n ? '<span>' + o.n + '</span>' : '') + '</div>' + (o.t ? '<h3>' + o.t + '</h3>' : '') + o.h;
    [o.six, o.b].forEach(function (L, k) {
      if (!L) return; var r = document.createElement('div'); r.className = 'bt' + (k ? '' : ' six'); b.appendChild(r);
      L.forEach(function (x) { var u = document.createElement('button'); u.textContent = x[0]; if (x[2]) u.className = 'pri'; u.onclick = function () { shut(); x[1](); }; r.appendChild(u); });
    });
    if (o.at && ck.hidden) place(b, o.at);
  }
  // 説明の間だけ、円の中に近くの艇の見本を2つ出す（左＝4号艇の色、右＝2号艇の色でフチが緑）
  var nrs = [];
  function nrShow() { var a = el0.querySelector('.nr'); if (!a) return; [[-24, 14, 4, 'nr'], [21, -16, 2, 'nr ok']].forEach(function (x) { var c = a.cloneNode(true); c.setAttribute('class', x[3]); c.style.display = ''; c.style.opacity = 0.85; c.firstChild.setAttribute('fill', FRAMES[x[2]].main); c.setAttribute('transform', 'translate(' + x[0] + ' ' + x[1] + ') rotate(-90) scale(' + (NRR.K.PX * 2.9 / 27).toFixed(3) + ')'); a.parentNode.insertBefore(c, a); nrs.push(c); }); }
  function shut() { nrs.splice(0).forEach(function (c) { c.remove(); }); if (el.drDim) { el.drDim.remove(); el.drDim = null; } document.body.classList.remove('drck', 'drht'); if (vm0 != null) { el0.className = vm0; vm0 = null; } paused = false; }
  function spot(d, o) { // 部品の所だけ明るくする。カードの置き場所は place
    var r = null; [].concat(o.spot).forEach(function (s) { var e = typeof s === 'string' ? document.querySelector(s) : null, q; if (typeof s === 'string' ? !e : !s) return; q = e ? e.getBoundingClientRect() : s; if (!q.width) return; r = r ? { l: Math.min(r.l, q.left), t: Math.min(r.t, q.top), r: Math.max(r.r, q.right), b: Math.max(r.b, q.bottom) } : { l: q.left, t: q.top, r: q.right, b: q.bottom }; });
    if (!r) return; d.className = 'spot'; var p = o.pad == null ? 5 : o.pad, h; r.r += (o.padR || p) - p; h = document.createElement('div'); h.id = 'drHole'; d.appendChild(h);
    h.style.left = r.l - p + 'px'; h.style.top = r.t - p + 'px'; h.style.width = r.r - r.l + 2 * p + 'px'; h.style.height = r.b - r.t + 2 * p + 'px'; o.at = { l: r.l - p, t: r.t - p, r: r.r + p, b: r.b + p };
  }
  // カードを部品に重ねない：上・下・左・右のうち、カードがそのまま入る所へ置く。どこにも入らなければ、いちばん広い所で高さを抑えて中を送る
  function place(b, a) {
    var G = 8, W = innerWidth, H = innerHeight, S = [['dn', W, H - a.b], ['up', W, a.t], ['rt', W - a.r, H], ['lt', a.l, H]], best = null;
    S.forEach(function (s) { var w = Math.min(420, s[1] - 2 * G), h = s[2] - 2 * G, n; if (w < 230 || h < 60) return; b.style.width = w + 'px'; b.style.maxHeight = 'none'; n = b.offsetHeight; if (!best || (n <= h ? 1 : h / n) > best.f + 0.001) best = { f: n <= h ? 1 : h / n, k: s[0], w: w, h: h }; });
    if (!best) return; var k = best.k, up = k === 'up', side = k === 'rt' || k === 'lt'; b.style.width = best.w + 'px'; b.style.maxHeight = best.h + 'px';
    b.style.top = side ? '50%' : up ? G + 'px' : 'auto'; b.style.bottom = side || up ? 'auto' : G + 'px'; b.style.left = k === 'rt' ? 'auto' : k === 'lt' ? G + 'px' : '50%'; b.style.right = k === 'rt' ? G + 'px' : 'auto'; b.style.transform = side ? 'translateY(-50%)' : 'translateX(-50%)';
  }
  // 水面の物（x, z, 高さ h）の方へ顔を向けてから f を呼ぶ。スマホの縦画面は横に狭く、横にあるブイやマークが画面に入らないため。向けるのは見る向きだけで、艇の動きは変わらない
  function face(x, z, f) {
    var j = job, t0 = performance.now(); (function turn() {
      if (j !== job) return; var S = world.me.S, a = Math.atan2(-(z - S.z), x - S.x) - S.psi; a = Math.atan2(Math.sin(a), Math.cos(a)); lookT = Math.max(-1, Math.min(1, a / (135 * Math.PI / 180)));
      if (Math.abs(look - lookT) < 0.02 || performance.now() - t0 > 1500) f(); else requestAnimationFrame(turn);
    })();
  }
  // 水面の物の、画面の中の位置（下端と上端を囲む四角）。画面の外なら null
  function seen(x, z, h) {
    var a = new THREE.Vector3(x, 0, z).project(camera), b = new THREE.Vector3(x, h, z).project(camera); if (a.z > 1 || Math.abs(a.x) > 0.95) return null;
    var X = (a.x + 1) / 2 * innerWidth, Y0 = (1 - b.y) / 2 * innerHeight, Y1 = (1 - a.y) / 2 * innerHeight, w = Math.max(14, (Y1 - Y0) * 0.4); return { left: X - w, right: X + w, top: Y0 - 6, bottom: Y1 + 6, width: 2 * w };
  }
  // ---------- 走らせる ----------
  var open0 = RLOGV.isOpen; RLOGV.isOpen = function () { return paused || open0(); };   // main.js は、レースログを開いている間は走りも描画も止める。カードを出している間も同じ止め方にする
  var tick0 = RACE.tick; RACE.tick = function (r) { tick0(r); if (r !== race) return; if (world.me.auto && !demoOn && !PIT.on(world.me) && r.es[0].fin == null) used = true; waitSay(); if (tick) tick(); };
  // fr＝自分の枠、n＝相手の数、st＝大時計のスタートか（いいえ＝水面の途中から、握ると走り出す）。風・波なし、モーターは全艇同じ
  function OFF() { return R3L.stay() ? 'スティックを中央に戻しておく' : '指を放しておく'; }   // 「離した所に残る」の設定のとき、言い方を変える
  function ready(fr, n, st) {
    var ab = cfg.cls.slice(), j = ++job, rv; ab.splice(fr - 1, 0, cfg.me); rv = ab.filter(function (a, i) { return i !== fr - 1; });
    var tac = function (a, i) { return LUP.tacOf(a.ftac, i + 1); }, sts = ab.map(tac); tick = null; used = demoOn = false; setAuto(false);
    var o = { n: n, start: st, pit: st, fight: false, entry: null, cmin: null, lure: false, wake: true, hit: true, cap: 90, seed: 1 + Math.floor(Math.random() * 1e6), crowd: 0, env: ENV.cond(0, 'calm', 0), mot: ab.map(function () { return null; }), ab: ab, tune: ab.map(function () { return { tilt: TUN.K.BASE, prop: 'bal' }; }),
      coach: (cfg.kind === 'turn' || cfg.kind === 'race') && R3L.guide() ? { tac: cfg.kind === 'turn' ? 'sen' : sts[fr - 1], pr: 0.5, ab: cfg.me, show: 'both', who: '教官', go: true } : false,   // お手本：教官があなたの艇と能力で走る線と、スティックの赤い印
      meFr: fr, meSt: sts[fr - 1], mePr: 0.5, st: sts.filter(function (x, i) { return i !== fr - 1; }), pr: rv.map(function (a) { return (a.style == null ? 50 : a.style) / 100; }) };
    R3L.put({ opt: o, nos: [1, 2, 3, 4, 5, 6] }); return { o: o, on: function () { return j === job; } };
  }
  function skipTo(ok, lim) { for (var i = 0; i < lim * 120 && !ok(); i++) { WLD.step(world, WLD.H); RACE.tick(race); } }
  function after(ms, f) { var j = job; setTimeout(function () { if (j === job) f(); }, ms); }
  function finish(res) { job++; tick = null; paused = true; R3L.send({ r3: 'drillEnd', key: cfg.key, kind: cfg.kind, res: res }); }
  function lin(x, top, zero) { return K.PT * Math.max(0, Math.min(1, (zero - x) / (zero - top))); }
  // 能力の成績に使う点のひとこと（能力を決めたあとの練習では出さない）
  var H = [[]], cur = null;   // H＝成績に入れた回の点（スタートは種類ごと、ほかは H[0]）、cur＝途中でやめるときに返す、終わった回までの結果
  function left(i) { return Math.max(0, K.TRY - H[i || 0].length); }
  // この回の点 v を成績に入れる。入れなければ false
  function count(v, i) { if (!cfg.std || used || !left(i)) return false; H[i || 0].push(v); return true; }
  function leftText(i) { return !cfg.std ? '' : left(i) ? '<b>成績に入る：あと' + left(i) + '回</b><small>（回を重ねるほど、伸びは小さい）</small>' : '<b>自由練習</b>（成績は変わらない。好きなだけ走っていい）'; }
  // c＝この回が成績に入ったか
  function ptText(h, c, i) { return !cfg.std ? '' : '<p>' + (used ? '<b class="ng">自動運転を使ったので、成績には入らない。</b>' : c ? h + '<small>（' + H[i || 0].length + '回目）</small>' : '自由練習なので、成績は変わらない。') + (c || used ? '<br>' + leftText(i) : '') + '</p>'; }
  function ptOne(name, p, c, i) { return ptText('<b>' + name + 'の成績 ' + p.toFixed(1) + '／' + K.PT + '点</b>', c, i); }
  function s2(x) { return x.toFixed(2); }

  // ---------- 1. 画面の見方 ----------
  var RUN = [
    { s: '#hPos', t: '順位と周回', h: '左が、6艇の中の<b>いまの順位</b>。右が、<b>3周のうちの何周目か</b>だ。' },
    { s: '#envIc', t: '風と波', h: '左が<b>風</b>、右が<b>波</b>だ。絵の上が、<b>自分の艇の前</b>。矢印は進む向きで、艇が曲がると回る。' },
    { s: '#velMark', pad: 26, t: '進行方向の円', h: '<b>いちばん大事な印だ。</b>円の位置が、艇が<b>実際に進んでいる先</b>だ。' },
    { s: '#velMark', pad: 26, t: '円の中の白い艇', h: '白い艇は、<b>艇首の向き</b>。ボートは滑りながら曲がるので、進む先とはずれる。' },
    { s: '#velMark', pad: 26, nr: 1, t: '円の中の色の付いた艇', h: '<b>近くの相手</b>だ。枠の色で、近いほど濃い。<b>当たりそうだとフチが緑か赤になる。赤は、君の反則になりそうな合図</b>だ。' },
    { s: '#velMark', pad: 26, t: '円の「1M」「2M」', h: '<b>マークのある方向</b>だ。次に向かうマークが黄色になる。' },
    { s: '#velMark', pad: 26, t: '円のまわりの弧', h: '<b>残りの体力</b>だ。走ると減り、接触や技でも減る。少ないと直線が伸びず、切り返しも遅れる。' },
    { s: '#velMark', pad: 26, padR: 72, on: 'tg go', t: '緑の円と「戻す」', h: 'ターンの途中で円が<b>緑</b>になり「戻す」と出たら、<b>ハンドルを戻してよい合図</b>だ。' },
    { s: '#mini', t: 'コース図', h: '右端が1マーク、左端が2マーク。左回りに3周する。縦の線がスタートとゴールの線だ。' },
    { s: '#asBtn', t: 'セミ', h: 'ターンの出口の<b>切り戻しと当て舵だけ</b>、手伝う。もう一度押すと切れる。' },
    { s: '#apBtn', t: '自動', h: '運転を<b>全部、艇に任せる</b>。もう一度押すと自分の運転に戻る。' },
    { s: '#topBtn', t: '真上', h: '<b>上から見た画面</b>に変える。もう一度押すと元に戻る。' },
    { s: '#stickWrap', t: 'スティック：レバー', h: '<b>中心から指を離すほど、レバーを握る。</b>真上へいっぱいで、まっすぐ全開だ。' },
    { s: '#stickWrap', t: 'スティック：ハンドル', get h() { return '<b>指の左右の角度がハンドル</b>だ。左へ倒すと左に曲がる。' + (R3L.stay() ? '指を放しても、スティックはその位置に残る。直線に戻すときは、真上へ動かせ。' : '指を放すと、スティックは中央へ戻る。') + '放した後の動きと握り方は、トップの<b>「操作の設定」</b>で変えられる。'; } },
    { s: '#thWrap', t: 'レバーの棒', h: 'いま握っている量だ。棒がいっぱいなら全開。' },
    { s: '#looks button', all: 1, t: '振り返り', h: '押している間、左後ろ・右後ろを見る。後ろの艇がどちらから来るかを見るときに使う。' }
  ], STC = [
    { s: '#stClock', t: '大時計の読み方', h: '秒の表示は無い。<b>オレンジの針の位置で読む。</b><br>三角の目盛り1つで1秒。数字は、0秒までの残りの秒数だ。<b>10、5と進んで、真上の0でスタート。</b>' },
    { s: '#stClock', t: '大時計の薄い針', clk: -17, h: 'オレンジの針が<b>薄い</b>間は、<b>まだ1周前</b>だ。このとき針が5を指していても、残りは5秒ではなく、<b>17秒</b>。針が真上を一度通って<b>濃くなったら、最後の1周</b>が始まる。<br>白く細い針は、1分で1周する針だ。読まなくていい。' },
    { s: '#stClock', t: '大時計の黄色', h: '0秒から1秒の間だ。<b>針が黄色の中にある間に、艇の先がスタートラインを越える。</b>' },
    { s: '#stClock', t: 'フライングと出遅れ', h: '針が真上より前に越えたら<b>フライング（F）</b>、黄色を過ぎたら<b>出遅れ（L）</b>。どちらも、その場で競走から外れる。' },
    { s: '#stHint', t: '起こしの目安', h: '<b>君のスタート能力で読んだ、起こしの時間</b>だ。いまの位置からなら、0秒の何秒前に起こせばいいかを示す。起こす時刻の' + STUI.K.AHEAD + '秒前になると出る。<b>起こす＝レバーを握って加速を始めること。</b>' },
    { s: '#stHint', t: '目安の使い方', h: '針では、5の数字から三角の目盛りを数えると読みやすい。能力が上がるほど、読みは0秒に近い、きわどいスタートになる。この目安は、<b>一気にいっぱいまで握ったとき</b>の時間だ。ゆっくり握れば、その分だけ遅く着く。最後は針とスタートラインを見て合わせろ。' }
  ];
  function look() {
    // sceneA だけ弱い風と波を入れる（アイコンの矢印を見せるため。練習ではないので、成績には関係しない）
    var i = 0, L = RUN;
    function show() {
      if (i < 0) i = 0; if (i >= L.length) return L === RUN ? sceneB() : end();
      var x = L[i], s = x.all ? ['#lookL', '#lookR'] : x.s;
      if (L === STC) dial(x.clk);
      card({ t: x.t, h: '<p>' + x.h + '</p>', n: (L === RUN ? i : RUN.length + i) + 1 + '／' + (RUN.length + STC.length), spot: s, pad: x.pad, padR: x.padR, on: x.on, nr: x.nr, b: [i ? ['戻る', function () { i--; hold(show); }] : ['やめる', function () { finish(null); }], ['次へ', function () { i++; hold(show); }, 1]] });
    }
    function dial(t) { var c = STG.clock; if (t != null) STG.clock = function () { return t; }; STUI.draw(); STG.clock = c; }   // 説明用に、大時計だけを t 秒の姿で描く（なければいまの時刻）
    function hold(f) { paused = true; f(); }
    function sceneA() { paused = false; ready(3, 0, false); world.opt.env = ENV.cond(3, 'head', 3); setAuto(true); skipTo(function () { return world.me.S.x > 40; }, 20); setAuto(false); after(120, function () { paused = true; show(); }); }
    function sceneB() { paused = false; L = STC; i = 0; ready(3, 5, true); WLD.skipPit(world); skipTo(function () { return STG.clock(world) > -10; }, 60); after(120, function () { paused = true; show(); }); }
    function end() { card({ t: '画面の説明は以上だ', h: '<p>全部を一度に見る必要はない。<b>直線は前と相手、ターンは進行方向の円、スタートは大時計。</b>まずこの3つだ。</p>', b: [['もう一度', function () { L = RUN; i = 0; sceneA(); }], ['授業を終える', function () { finish({ ok: true }); }, 1]] }); }
    card({ t: '画面の見方', h: '<p>これがレース中の画面だ。止めたまま、一つずつ説明する。</p>', b: [['やめる', function () { finish(null); }], ['始める', sceneA, 1]] });
  }

  // ---------- 2. ピット離れと待機行動（成績には入れない） ----------
  // 手本＝触らずに走らせ、場面ごとに止めて説明する。自分の番（受けなくてもよい）＝触れている間は手動。間に合わなければ、本番と同じ pit.js の決まりで待機位置へ移される
  var PS = [
    { fr: 1, t: 'スロー（1号艇）', in: '2マークを回ったら、すぐ向き直る。', h: '内の3艇は<b>スロー</b>。2マークを回って早めにコースへ入り、スタートの時を待つ。待つ間も、艇はゆっくり進み続ける。' },
    { fr: 5, t: 'ダッシュ（5号艇）', in: '2マークを過ぎても、奥まで下がってから向き直る。', h: '外の3艇は<b>ダッシュ</b>。2マークの奥まで下がり、長い助走を取る。向き直ってから起こすまでが短いので、忙しい。' }
  ];
  var DIMT = 'オレンジの針が<b>薄い</b>間は、<b>まだ1周前</b>だ。0秒まで、12秒より長く残っている。このとき針が5を指しても、5秒前ではない。<br>針は真上を一度通ると<b>濃くなる。そこからが最後の1周</b>だ。目安の秒は、濃くなってから数えろ。';
  // いまの場面（pit.js の stage）。ブイは、回り始める BUOY_AT m 手前から（真横に来てからでは、見て回る備えができない）
  function stageOf(b) { if (!PIT.on(b)) return 'set'; var k = PIT.stage(b); return k === 'out' && b.pt.s > b.pt.P.sB - K.BUOY_AT ? 'buoy' : k; }
  function pit() {
    var i = 0, res = { n: 0 }, LT = Math.round(-PIT.K.LATE), LP = PIT.K.T - LT;   // LT＝移されるのは0秒の何秒前か、LP＝ピットを離れて何秒か
    cur = function () { return res.n ? res : null; };
    function out() { finish(res.n ? res : null); }
    function rule() { return '<p>・<b>何も触らなくていい。</b>艇が自分で進み、スタートの位置に着く。この授業も、見ているだけで終わる。<br>・触れている間だけ、<b>自分で全部操作できる</b>。難しいから、やりたい者だけでいい。放して' + PIT.K.REL + '秒たつと、自動に戻る。<br>・操作したときは、<b>ピットを離れて約' + LP + '秒</b>（スタートの約' + LT + '秒前）までに、2マークを回り、ラインの方へまっすぐ向く。<b>入った場所が、そのまま君のコースになる。</b>ただし、もう艇が入っている場所には入れない。回り終えなければ、<b>待機位置へ移される</b>。</p>'; }
    function intro() {
      var x = PS[i];
      card({ t: i ? x.t : 'ピット離れと待機行動', n: i + 1 + '／' + PS.length, h: (i ? '' : '<p>ピットを離れてから、スタートの位置に着くまでの動きだ。大時計が0を指す' + PIT.K.T + '秒前に始まる。</p>' + rule()) + '<p>' + (i ? '' : 'まず' + x.t + 'からだ。') + x.h + '</p><p><small>能力の成績には入らない。気楽にやれ。</small></p>', b: [['授業を終える', out], ['自分で触ってみる', run], ['手本を見る', demo, 1]] });
    }
    function nx(L) { return L.concat(i + 1 < PS.length ? [['授業を終える', out], ['次へ', function () { i++; intro(); }, 1]] : [['授業を終える', out, 1]]); }
    function setOff() { ready(PS[i].fr, 5, true); WLD.begin(world); }
    function demo() {
      setOff(); demoOn = true; var me = world.me, e = race.es[0], x = PS[i], stage = '', oko = false, fin = false, busy = false;
      var T = {
        out: ['ピット離れ', '6艇が一斉に離れた。水面とコース図の<b>黄色い点線</b>が、君の通り道だ。いまは指を放しているので、艇が自分で進んでいる。', '#mini'],
        buoy: ['小回り防止ブイ', '近道をさせないためのブイだ。<b>必ず左に見て回る。</b>ここで速すぎると、外へふくらむ。', '#mini', [CRS.BUOY_X, 0, 1.1]],
        mark: ['2マークへ', '向こう側を通って、2マークも左に見て回る。手本では、コースは枠番の順だ。内の3艇がスロー、外の3艇がダッシュになる。' + x.in, '#mini', [CRS.M2.x, CRS.M2.z, 2]],
        set: ['待機', 'コースに入った。<b>スロットルレバーを放しても、艇はゆっくり進み続ける</b>。止まっては待てない。早く入りすぎると、その分ラインに近づいて<b>助走が短くなる</b>。', '#stClock'],
        dim: ['大時計の薄い針', DIMT, '#stClock']
      };
      function stop(t, h, s, next) { card({ t: t, h: '<p>' + h + '</p>', spot: s, clk: t === '起こし', b: [['続ける', next || function () {}, 1]] }); }
      tick = function () {
        if (fin) return; if (busy) return; var k = stageOf(me);
        if (k !== stage && T[k] && !(k === 'out' && me.pt.t < 1.5)) { stage = k; busy = true; var q = T[k], go = function () { var a = q[3] && seen(q[3][0], q[3][1], q[3][2]); lookT = 0; busy = false; stop(q[0], q[1], a || q[2], k === 'set' ? function () { setAuto(true); if (STG.clock(world) < -12.5) stop(T.dim[0], T.dim[1], T.dim[2]); } : null); }; return q[3] ? face(q[3][0], q[3][1], go) : after(k === 'set' ? 250 : 0, go); }
        if (!oko && me.sg.oko != null) { oko = true; var d = STG.togo(me.S), t = -STG.clock(world); return after(0, function () { stop('起こし', 'いま、レバーを握って加速を始めた。スタートの<b>' + t.toFixed(1) + '秒前</b>、ラインまで<b>約' + d.toFixed(0) + 'm</b>。この間合いは、次のスタート練習でやる。', '#stClock'); }); }
        if (e.at.length || e.dq) { fin = true; after(900, function () { res.n++; card({ t: '手本はここまで', n: i + 1 + '／' + PS.length, h: '<p>ここまでが、レースの前の流れだ。<b>触らなければ、本番でもこの通りに進む。</b></p>', b: nx([['もう一度見る', demo], ['自分で触ってみる', run]]) }); }); }
      };
    }
    function run() {
      setOff(); var me = world.me, e = race.es[0], P = me.pt.P, stage = '', man = 0, set = null, late = false, why = 0, run0 = null, fin = false, warn = false, hit = 0, full = false;
      var T = { out: '点線に沿って進め。<b>軽く握り、少しずつ曲げる。</b>', buoy: 'ブイを左に見て回る。握りすぎるな。', mark: '2マークも左だ。' + PS[i].in, in: '空いた所に入って、<b>ラインの方へまっすぐ向け</b>。そこが君のコースだ。' };
      tick = function () {
        if (fin) return; var t = STG.clock(world), k;
        if (PIT.on(me)) {
          if (me.pt.man) man += WLD.H; k = stageOf(me); why = !me.pt.rd ? 0 : me.pt.full ? 1 : 2; if (k !== stage) { stage = k; say(T[k], 7); }
          if (me.pt.full && !full) say('<b>ここは埋まっている。</b>空いた所へ動け。', 4); full = !!me.pt.full;
          if (!warn && t > me.pt.P.late - 10) { warn = true; say('<b>あと10秒。</b>間に合わなければ、待機位置へ移される。', 5); }
          return;
        }
        if (set == null) { set = t; late = !!me.pt.late; hit = race.hits.filter(function (h) { return h.a === me.fr || h.b === me.fr; }).length; say(''); }
        if (run0 == null && me.sg.oko != null) run0 = STG.togo(me.S);
        if (e.at.length || e.dq) { fin = true; after(1200, function () { judge(); }); }
      };
      function judge() {
        var co = me.co, aim = me.pt.P.tA + 2.5, early = !late && set < aim - K.PIT_EARLY, x;   // P.tA＋2.5＝触らずに走った艇がコースに入り終わる時刻
        res.n++;
        x = late ? ['2マークを回り終える前に時間が来て、待機位置へ移された。<b>もう少し握って進め。</b>点線から外れたら、早めに指を放して艇に任せるのも手だ。', '2マークは回ったが、入ろうとした場所にはもう艇がいた。それで待機位置へ移された。<b>コース図を見て、空いた所を狙え。</b>', '2マークは回ったが、まっすぐ向ききれず、待機位置へ移された。<b>ラインの方へ向けて、指を放せ。</b>'][why] : hit ? 'ほかの艇に当たった。前が詰まったら、レバーを緩めて間を空けろ。' : early ? '早く着きすぎだ。待つ間にラインへ近づき、助走が短くなる。<b>向こう側で速度を落とせ。</b>' : '時間までに入れた。それでいい。';
        if (!late && co !== PS[i].fr) x = '<b>' + PS[i].fr + '号艇だが、' + co + 'コースに入った。</b>そこが君のコースだ。ほかの艇は残ったコースに入り、君は<b>' + ((me.sl == null ? co <= 3 : me.sl) ? 'スロー' : 'ダッシュ') + '</b>になる。</p><p>' + x;
        card({ t: PS[i].t, n: i + 1 + '／' + PS.length, h: '<div class="big ' + (late ? 'ng' : 'ok') + '">' + (late ? '待機位置へ移された' : co + 'コースに入れた') + '</div><p>' + x + '</p><table><tr><th></th><th>今回</th><th>目安</th></tr><tr><td>コースに入った</td><td>' + (late ? '×' : (-set).toFixed(0) + '秒前') + '</td><td>' + (-aim).toFixed(0) + '秒前</td></tr><tr><td>自分で操作した時間</td><td>' + man.toFixed(0) + '秒</td><td>自由</td></tr><tr><td>起こした位置</td><td>' + (run0 == null ? '−' : run0.toFixed(0) + 'm') + '</td><td>約' + STG.runOf(co, me.sl).toFixed(0) + 'm</td></tr></table><p><small>秒はスタートの何秒前か、mはラインまでの距離。スタートの時機は、次のスタート練習で合わせる。ここでは気にしなくていい。</small></p>',
          b: nx([['もう一度', run], ['手本を見る', demo]]) });
      }
    }
    intro();
  }

  // ---------- 3. スタート練習 ----------
  var SS = [
    { fr: 1, n: 0, t: 'スロー（1コース・1艇）', h: 'ラインの近くで待ち、約90m手前から起こす。助走は短いが、合わせやすい。' },
    { fr: 5, n: 0, t: 'ダッシュ（5コース・1艇）', h: '約200m手前から起こす。長く助走するので、ラインを越えるときの速度が乗る。そのぶん、起こしはずっと早い。' },
    { fr: 3, n: 5, t: '6艇で（3コース）', h: '同期と並んでスタートする。隣につられるな。合わせる相手は大時計だけだ。' },
    { fr: 6, n: 5, t: '6艇で（6コース・大外）', h: 'いちばん外からのダッシュだ。内の艇が先に動いて見えても、自分の時計で起こせ。<b>向かい風が強い日</b>は助走に時間がかかり、目安が12秒前より早くなることがある。そのときだけは、針が濃くなる少し前に起こせ。' }
  ];
  function start() {
    var i = 0, res = { n: 0, ok: 0, best: null, h: H };
    cur = function () { return res.n ? res : null; };
    function out() { finish(res.n ? res : null); }
    function intro() {
      var x = SS[i];
      card({ t: x.t, n: i + 1 + '／' + SS.length, h: '<p>' + x.h + '</p>' + (i ? '' : '<p>手順は4つ。<br>1. 待機中は<b>' + OFF() + '</b>。スロットルレバーを放しても、艇はゆっくり進み続ける。<br>2. オレンジの針が<b>薄い間は、まだ1周前</b>。起こすな。真上を通って濃くなったら、最後の1周だ。<br>3. 濃い針が<b>目安の秒</b>の目盛りに来たら、スティックを<b>真上へいっぱい</b>。これが起こしだ。<br>4. 起こすと水面に出る黄色い横線は、<b>目安どおりに起こした艇が、いまいる位置</b>だ。0秒の線ではない。艇の先が線より前なら目安より早い。後ろなら遅い。</p><p>ラインを越えるまでハンドルは効かない。レバーだけに集中しろ。</p>') + '<p>' + leftText(i) + '</p>', b: [['授業を終える', out], ['始める', run, 1]] });
    }
    function run() {
      ready(SS[i].fr, SS[i].n, true); WLD.skipPit(world); var e = race.es[0], fin = false;
      say(R3L.stay() ? '大時計を見ろ。スティックは中央に戻しておけ。' : '大時計を見ろ。指は放しておけ。', 3);
      tick = function () { if (!fin && (e.at.length || e.dq)) { fin = true; after(1500, function () { judge(e); }); } };
    }
    function judge(e) {
      var st = RACE.stOf(race, e), g = world.me.sg, dq = e.dq, aim = SKL.stMean(cfg.me.start), ok = !dq && st >= 0 && st <= K.ST_OK, x, d, pt = ok && !used ? lin(st, K.ST_TOP, K.ST_OK) : 0;
      var c = count(pt, i);
      res.n++; if (ok) { res.ok++; if (res.best == null || st < res.best) res.best = Math.round(st * 100) / 100; }
      if (dq === 'F') x = '早い。ラインを' + s2(Math.abs(st)) + '秒前に越えた。フライングは失格、本番なら期の成績にも響く。<b>起こしをその分遅らせるか、途中で緩めろ。</b>';
      else if (dq === 'L') x = g.oko == null ? (g.free ? '起こしていない。目安の秒で、スティックを上へいっぱいまで。' : 'レバーを握ったまま待っていたな。<b>一度' + (R3L.stay() ? 'スティックを中央に戻さないと' : '指を放さないと') + '、起こしにならない。</b>') : '出遅れだ。起こしが遅すぎる。目安の秒を待ちすぎるな。';
      else { d = st - aim; x = st < K.ST_RISK ? '決まったが、際どい。次に同じことをすればフライングだ。もう少し余裕を持て。' : d > 0.1 ? '遅い。起こしを<b>約' + s2(d) + '秒早く</b>。起こしたら一気に全開まで握れ。' : ok && d < -0.03 ? 'いいスタートだ。'+ (cfg.std ? '' : '君のふだんの力より速い。') : 'よし。その間合いを体で覚えろ。'; }
      var nx = i + 1 < SS.length;
      card({ t: SS[i].t, n: i + 1 + '／' + SS.length, h: '<div class="big ' + (ok ? 'ok' : 'ng') + '">' + (dq === 'L' ? '出遅れ' : dq === 'F' ? 'フライング ' + STG.stText(st, dq) : 'ST ' + STG.stText(st, dq)) + ' <small>' + (ok ? '合格' : 'やり直し') + '（合格は .00〜.30）</small></div><p>' + x + '</p>' + ptOne('スタート', pt, c, i) + '<p><small>' + (g.oko == null ? '' : '起こし ' + s2(Math.max(0, -g.oko)) + '秒前　') + (cfg.std ? '標準の' : '君の') + '能力の平均ST ' + STG.stText(aim, '') + '<br>ここまで' + res.n + '本中 合格' + res.ok + '本</small></p>',
        b: [['もう一度', run, !ok]].concat(nx ? [['次へ', function () { i++; intro(); }, ok]] : [], [['授業を終える', out, !nx && ok]]) });
    }
    intro();
  }

  // ---------- 4. 旋回練習 ----------
  // ターン1回ごとの記録。f(g, 途中か) を、入口・切り始めの手前・出口で呼ぶ。g＝{ d 1＝1M・−1＝2M, t 時間, ds マークとの最短, vo 出口の速度, X 奥行き, wz 出口のふくらみ, vi 入りの速度, vm いちばん落ちた速度, hit マークに当たった, cx cz 切り始め }
  function meter(w, f) {
    var g = null, n0 = 0;
    return function () {
      var S = w.me.S, d = S.x > 0 ? 1 : -1, X = d * S.x - CRS.M1.x, Z = d * S.z, v = Math.hypot(S.u, S.v) * 3.6;
      if (!g) { if (X > -K.IN && X < 0 && Z > 0) { g = { d: d, t0: w.t, ds: 99, X: -99, cx: null, vi: v, vm: v }; n0 = w.ev.mkN; f('in', g); } return; }
      if (d !== g.d) return void (g = null);
      g.ds = Math.min(g.ds, Math.hypot(X, Z)); g.X = Math.max(g.X, X); g.x = X; g.z = Z; g.vm = Math.min(g.vm, v);
      if (g.cx == null && S.delta > 0.1) { g.cx = X; g.cz = Z; } else if (g.cx != null && Z > 0 && g.X < -10 && S.delta < 0.05) g.cx = null;   // 直線での小さな当て舵は、戻したら数えない
      f('on', g); if (X < -K.IN && Z < 0) { g.t = w.t - g.t0; g.vo = v; g.wz = -Z; g.hit = w.ev.mkN > n0; var q = g; g = null; f('out', q); }
    };
  }
  // 手本の値：いまの自分と同じ能力の自動運転の艇を、描画なしで走らせて測る（2〜4回目のターンの平均。旋回の前後60mの間）
  function refTurn(o) {
    var q = {}, k, L = [], w, m, i; for (k in o) q[k] = o[k]; q.meSt = 'sen'; w = WLD.make(q); WLD.setAuto(w, true); m = meter(w, function (a, g) { if (a === 'out') L.push(g); });
    for (i = 0; i < 120 * 90 && L.length < 4; i++) { WLD.step(w, WLD.H); m(); } L.shift(); var r = {}; ['t', 'ds', 'vi', 'vm', 'vo', 'X', 'wz', 'cx', 'cz'].forEach(function (k) { r[k] = L.reduce(function (a, g) { return a + g[k]; }, 0) / L.length; }); return r;
  }
  // 切り始めの目印：手本の切り始めの位置に、黄色い門（2本の柱と水面の線）を1M・2Mに1つずつ置く。線は、艇の先が着いた時が切り始めになる位置
  var gates = null;
  function gate(R) {
    if (!gates) {
      gates = new THREE.Group(); var mat = new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.85, fog: false }), W = 5;
      [1, -1].forEach(function (d) {
        var g = new THREE.Group(), add = function (w, h, l, y, z) { var b = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), mat); b.position.set(0, y, z); g.add(b); };
        add(0.7, 0.05, 2 * W, 0.3, 0); add(0.25, 2.4, 0.25, 1.2, W); add(0.25, 2.4, 0.25, 1.2, -W);
        g.position.set(d * (CRS.M1.x + R.cx + PH.P.hullC + 1.5), 0, d * R.cz); gates.add(g);
      });
      scene.add(gates);
    }
  }
  function advise(g, R) { // いちばん大きな直し所を1つだけ
    if (g.hit) return ['マークに当たった。<b>切り始めをひと呼吸遅らせるか</b>、もう少し外から入れ。', 0];
    if (g.X > R.X + K.DEEP) return ['奥まで行きすぎだ。<b>もっと手前から切れ</b>。黄色い線に着いたら切り始めだ。', 0];
    if (g.ds > R.ds + K.FAR) return ['マークから' + g.ds.toFixed(0) + 'm離れている。<b>もう少し内を回れ</b>。間が空けば、そこを差される。', 0];
    if (g.wz > R.wz + K.WIDE) return ['出口でふくらんだ。円が緑になる前に戻したか、向きが足りないまま握っている。', 0];
    if (g.vo < R.vo - K.SLOW) return ['出口の速度が足りない。<b>円が緑になったらハンドルを戻し、すぐ全開</b>だ。', 0];
    if (g.t > R.t + K.TURN_OK) return ['形はいい。ターンの間も、握れる所は握り続けろ。', 0];
    return [g.t <= R.t ? '見事だ。手本より速い。' : 'よし、それでいい。', 1];
  }
  function turn() {
    var R = null, res = { n: 0, ok: 0, best: null, h: H[0] };
    cur = function () { return res.n ? res : null; };
    function out() { finish(res.n ? res : null); }
    function intro() {
      prep(); card({ t: '旋回練習', h: '<p>1艇だけで3周、6回ターンする。相手はいない。<b>必ずマークの外を回れ。回らずに反対側の直線へ入ると、近道で失格だ。</b></p><p>1. 直線は真上へいっぱい、マークの手前にある<b>黄色い門の間</b>を目指す。<br>2. <b>艇の先が黄色い線に着いたら</b>、左へいっぱい。レバーは少しだけ緩める。<br>3. 艇が向きを変え始めたら、また握る。<br>4. 円が<b>緑</b>になって「戻す」と出たら、ハンドルを戻して全開。</p>' + (R3L.guide() ? '<p><b>水面の白い線</b>が私の走る道、<b>スティックの赤い丸</b>が指を置く所だ。</p>' : '') + '<p><small>黄色い門と速度の表示は、この練習だけだ。本番では、赤い光の柱と景色で同じ場所を覚えろ。</small></p><p>まず手本を見ろ。' + (cfg.std ? '6回のターンで1回に数える。' : '') + leftText() + '</p>', b: [['授業を終える', out], ['自分で走る', run], ['手本を見る', demo, 1]] });
    }
    function prep() { var r = ready(3, 0, false); if (!R) R = refTurn(r.o); gate(R); }
    function demo() {
      prep(); demoOn = true; world.opt.meSt = 'sen'; setAuto(true); skipTo(function () { return world.me.S.z < 0 && world.me.S.x < CRS.M1.x - K.IN; }, 40);   // 最初の1マークは近い所から始まって線が内になるので、回り終えた所から見せる
      say('手本だ。直線は全開で、黄色い門の間へ寄せていく。'); var n = 0, st = 0;
      var m = meter(world, function (a, g) {
        if (a === 'in') { st = 0; say('黄色い門へ向かう。まだ切るな。'); }
        else if (a === 'on') { if (st < 1 && g.cx != null && g.x > R.cx - 10) { st = 1; say('<b>いま。</b>左へいっぱい。レバーは少し緩める。'); } else if (st === 1 && g.x > -8) { st = 2; say('向きが変わり始めた。<b>もう握っていい。</b>'); } else if (st === 2 && world.me.A.mode !== 'turn') { st = 3; say('ここで戻し始める。<b>自分で走るときは、円が緑になるのが合図だ。</b>'); } }
        else if (++n === 2) after(700, function () { card({ t: '手本はここまで', h: '<p>切り始めは<b>黄色い線</b>。いちばん落ちた所で時速' + R.vm.toFixed(0) + 'km、出口は<b>時速' + R.vo.toFixed(0) + 'km</b>まで戻る。同じ能力の艇の走りだ。</p>', b: [['もう一度見る', demo], ['自分で走る', run, 1]] }); });
        else say('出口。まっすぐ全開で、次のマークへ。');
      });
      tick = m;
    }
    function run() {
      prep(); var L = [], cue = false; say('握れば走り出す。<b>真上へいっぱい。</b>'); 
      var m = meter(world, function (a, g) {
        if (a === 'in') { cue = false; if (L.length < 2) say('黄色い門の間へ。まだ切るな。'); }
        else if (a === 'on') { if (!cue && L.length < 2 && g.x > R.cx - 6) { cue = true; say('<b>いま！　左へいっぱい！</b>'); } }   // 最初の2回だけ声をかける（指が動くまでの約0.3秒＝6m早く）
        else { var v = advise(g, R); g.ok = v[1]; L.push(g); res.n++; if (g.ok) res.ok++; if (!g.hit && (res.best == null || g.t < res.best)) res.best = Math.round(g.t * 100) / 100; say(L.length + '回目 <b>' + s2(g.t) + '秒</b>　' + v[0], L.length < 6 ? 6 : 0); if (L.length >= 6) { tick = null; after(1600, function () { sum(L); }); } }
      });
      tick = function () { m(); if (race.es[0].dq) { tick = null; say(race.es[0].dq === '転' ? '<b>転覆だ。</b>速すぎるまま、切り込みすぎた。' : '<b>失格だ。</b>マークを回らずに近道をした。'); return after(2200, function () { sum(L); }); } if (race.over) { tick = null; after(300, function () { sum(L); }); } };
    }
    // 切り始めは手本の線との差（＋＝遅い）[m]
    function row(n, g, c) { var d = g.cx == null ? null : Math.round(g.cx - R.cx); return '<tr><td>' + n + '</td><td class="' + c + '">' + s2(g.t) + '</td><td>' + (g === R ? '線' : d == null ? '−' : d === 0 ? '±0' : (d > 0 ? '+' : '−') + Math.abs(d)) + '</td><td>' + g.vi.toFixed(0) + '</td><td>' + g.vm.toFixed(0) + '</td><td>' + g.vo.toFixed(0) + '</td><td>' + (g.hit ? '接触' : g.ds.toFixed(1)) + '</td><td>' + g.wz.toFixed(0) + '</td></tr>'; }
    function sum(L) {
      var ok = L.filter(function (g) { return g.ok; }).length, c = {}, top = null, pt = used ? 0 : L.reduce(function (a, g) { return a + (g.hit ? 0 : lin(g.t, R.t, R.t + K.TURN_OK)); }, 0) / 6; var cn = count(pt); L.forEach(function (g) { if (!g.ok) { var a = advise(g, R)[0]; c[a.slice(0, 6)] = (c[a.slice(0, 6)] || { n: 0, a: a }); c[a.slice(0, 6)].n++; } });
      Object.keys(c).forEach(function (k) { if (!top || c[k].n > top.n) top = c[k]; });
      card({ t: '旋回練習の結果', h: '<div class="big ' + (ok >= 4 ? 'ok' : 'ng') + '">' + ok + '<small>／' + L.length + '回 合格</small></div><table class="tn"><tr><th></th><th>時間<br>秒</th><th>切り<br>始め</th><th>入り<br>km/h</th><th>最低<br>km/h</th><th>出口<br>km/h</th><th>間<br>m</th><th>膨らみ<br>m</th></tr>' + L.map(function (g, i) { return row(i + 1 + '回目', g, g.ok ? 'ok' : 'ng'); }).join('') + row('<b>手本</b>', R, '') + '</table><p>' + (race.es[0].dq === '転' ? '<b class="ng">転覆。</b>レバーを少し緩めてから切れ。' : race.es[0].dq ? '<b class="ng">失格。</b>マークを回らずに近道をした。必ずマークの外を回れ。' : top ? 'いちばんの直し所：' + top.a : '全部合格だ。言うことはない。') + '</p>' + ptOne('旋回', pt, cn) + '<p><small>切り始めは黄色い線との差（＋は遅い）[m]。間はマークにいちばん近い所、膨らみは60m先での外への広がり。時間はマークの60m手前から、回って60m先まで。合格は手本から' + K.TURN_OK + '秒以内で、膨らみが手本+' + K.WIDE + 'mまで、マークに当たらず、離れすぎないこと</small></p>', b: [['もう一度', run, ok < 4], ['手本を見る', demo], ['授業を終える', out, ok >= 4]] });
    }
    intro();
  }

  // ---------- 5. レース練習 ----------
  function raceDrill() {
    var res = null, fr = 1;
    cur = function () { return res; };
    function out() { finish(res); }
    function intro() {
      var go = function (k) { return function () { fr = k; run(); }; };
      card({ t: 'レース練習', h: '<p>同期5人と、ピット離れから3周。本番と同じ流れだ。要所で声をかける。選手の記録には残らない。</p>' + (cfg.std ? '<p>着順がスタミナの成績になる。<b>1着で6点、6着で1点。</b>フライングや失格は0点、不良航法は1回ごとに1点引く。' + leftText() + '</p>' : '') + '<p>走る枠を選べ。<b>内ほど1マークまでが近く、有利だ。</b>まずは1号艇から。</p>', six: [1, 2, 3, 4, 5, 6].map(function (k) { return [k, go(k), k === fr]; }), b: [['授業を終える', out]] });
    }
    function run() {
      ready(fr, 5, true);
      var e = race.es[0], me = world.me, seen = {}, nh = 0, nf = 0, nm = 0, fin = false, stage = '', wait = null, near = false;
      WLD.begin(world);
      // 直線の間だけ短く話す。マークが近い間に出来事があったら、ターンを出てから話す
      function talk(h, s) { if (near) wait = [h, s || 3]; else say(h, s || 3); }
      function once(k, h) { if (!seen[k]) { seen[k] = 1; talk(h); } }
      var PT = { out: 'ピット離れだ。点線に沿って進む。スティックに触れなければ、艇が自分で走る。', buoy: '小回り防止ブイを左に見て回る。', mark: '2マークを回って、スタートの位置へ向かう。', in: 'コースに入る。ここから先は指を放し、<b>大時計を待て</b>。' };
      tick = function () {
        if (fin) return; var t = STG.clock(world), a = e.at.length, x = me.S.x, p, k;
        if (PIT.on(me)) { k = stageOf(me); if (k !== stage) { stage = k; say(PT[k], 7); } return; }
        if (e.dq) { fin = true; say(''); return after(2200, function () { sum(); }); }
        if (e.fin != null) { fin = true; say(RACE.place(race, me) + '着だ。おつかれ。'); return after(2200, function () { sum(); }); }
        if (!a) return;
        k = Math.abs(x) > CRS.M1.x - K.NEAR; if (k !== near) { near = k; if (near) say(''); else if (wait) { say(wait[0], wait[1]); wait = null; } }
        for (k = nh; k < race.hits.length; k++) if (race.hits[k].a === fr || race.hits[k].b === fr) talk('接触だ。<b>空いた所を回れ。</b>'); nh = race.hits.length;
        for (k = nf; k < race.fouls.length; k++) if (race.fouls[k].a === fr) talk((race.fouls[k].bd ? '<b>赤い帯から外れた。不良航法だ。</b>' : race.fouls[k].ov ? '<b>転覆艇の近くで追い越した。不良航法だ。</b>' : '<b>不良航法だ。</b>') + '本番なら10点引かれる。'); nf = race.fouls.length;
        for (k = nm; k < race.marks.length; k++) if (race.marks[k].a === fr) talk('マークに当たった。もう少し外から入れ。'); nm = race.marks.length;
        once('go', fr === 1 ? 'よし、先に回れ。' : '握ったまま。<b>前が流れたら内、詰まったら外だ。</b>');
        p = RACE.place(race, me);
        if (a === 1 && x < 60 && me.S.z < -5) once('b1', '<b>' + p + '番手</b>だ。' + (p === 1 ? '次のマークだけ考えろ。' : '引き波を避けて走れ。'));
        if (a === 2) once('l2', '2周目。' + (me.sk && me.sk.stam < 0.45 * cfg.me.stam ? '体力が減ってきた。' : 'いま' + p + '番手だ。') );
        if (a === 3) once('l3', '<b>最後の1周。</b>いま' + p + '番手だ。' + (p === 1 ? '無理をするな。' : '出口で詰めろ。'));
      };
    }
    function sum() {
      var p = RACE.place(race, world.me), e = race.es[0], st = RACE.stOf(race, e), tm = e.fin != null ? e.fin - race.t0 : null, mine = function (L) { return L.filter(function (x) { return x.a === fr; }).length; };
      var h = race.hits.filter(function (x) { return x.a === fr || x.b === fr; }).length, m = mine(race.marks), f = mine(race.fouls);
      if (!e.dq && tm != null) { if (!res || p < res.place) res = { place: p, time: Math.round(tm * 10) / 10 }; } else if (!res) res = { place: null, time: null };
      var pt = e.dq || tm == null ? 0 : Math.max(0, 7 - p - f), cn = count(pt); res.h = H[0];
      var x = e.dq === 'F' ? 'フライングだ。スタート練習に戻ってもいい。' : e.dq === 'L' ? '出遅れだ。目安の秒で、ためらわずに握れ。' : e.dq === '転' ? (e.rs === '外' ? '当てられて転覆した。<b>並んだ艇との間を空けて回れ。</b>' : '転覆だ。<b>ターンの前でレバーを緩め、無理に当てに行くな。</b>') : e.dq === '妨' ? '不良航法で相手を転覆させた。妨害失格だ。<b>並んだ艇の進む先へ切り込むな。</b>' : e.dq ? 'マークを回らずに近道をした。<b>1マークも2マークも、必ず外を回れ。</b>' : f ? (race.fouls.some(function (q) { return q.a === fr && q.bd; }) ? '赤い帯から外れた。<b>転覆した艇を過ぎるまで、帯の中を順番のまま走れ。</b>' : race.fouls.some(function (q) { return q.a === fr && q.ov; }) ? '転覆艇の近くで追い越した。<b>転覆した艇を過ぎるまで、前の艇を抜くな。</b>' : '不良航法があった。内の艇を押し出さない線を選べ。') : m ? 'マークとの接触が多い。旋回練習で切り始めを確かめろ。' : h >= 3 ? '接触が多い。相手の動きを見てから、空いた所へ入れ。' : st > 0.3 ? 'スタートで後手を踏んだ。起こしをもう少し早く。' : p === 1 ? '言うことはない。卒業記念もこの調子で行け。' : p <= 3 ? 'まとまっていた。あとは1マークで、どこが空くかを読め。' : '大きな失敗はない。だが前に出る場面がなかった。1マークで、どこが空くかを先に読め。';
      card({ t: fr + '号艇のレース', h: '<div class="big ' + (e.dq ? 'ng' : 'ok') + '">' + (e.dq === 'F' ? 'フライング' : e.dq === 'L' ? '出遅れ' : e.dq === '転' ? '転覆' : e.dq === '妨' ? '妨害失格' : e.dq ? '失格' : tm != null ? p + '着' : '完走できず') + (tm != null ? ' <small>' + Math.floor(tm / 60) + '分' + (tm % 60).toFixed(1).padStart(4, '0') + '秒</small>' : '') + '</div><p>' + x + '</p>' + ptOne('レース', pt, cn) + '<p><small>ST ' + STG.stText(st, e.dq) + '　接触' + h + '回・マーク' + m + '回・不良航法' + f + '回。選手の記録には残らない</small></p>', b: [['枠を選んでもう一度', intro], ['授業を終える', out, 1]] });
    }
    intro();
  }

  var GO = { look: look, pit: pit, start: start, turn: turn, race: raceDrill };
  addEventListener('message', function (e) {
    var m = e.data; if (e.source !== window.parent || !m || m.r3 !== 'drill' || cfg || !GO[m.kind]) return; cfg = m; H = m.h || (m.kind === 'start' ? SS.map(function () { return []; }) : [[]]); if (m.kind !== 'start' && m.h) H = [m.h]; document.head.appendChild(css); if (m.kind === 'turn') VIEWHUD.speed(true); if (m.kind === 'pit') css.textContent += '#pitSkip{display:none}';
    mk('div', 'drSay').hidden = true; mk('div', 'drWait').hidden = true; var q = mk('button', 'drQuit'); q.textContent = '授業をやめる'; q.onclick = function () { card({ t: '授業をやめるか？', h: '<p>いま走っている回は数えない。終わった回の結果は残る。</p>', b: [['続ける', function () {}, 1], ['やめる', function () { finish(cur && cur()); }]] }); };
    GO[m.kind]();
  });
  return { K: K, meter: meter, refTurn: refTurn };
})();
