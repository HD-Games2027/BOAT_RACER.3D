// ===== 真上から見た画（TOPV）：カメラ・艇・名札と、描く順番 =====
// 世界 w（WLD）とレース r（RACE）を「読むだけ」で描く。走り・順位には手を出さない。3D版の画面のファイル（scene〜main）には依存しない
//  先に読むもの：hull・phys・course・start・pit・wake・race（計算のモジュール）、top_water・top_wake
// 使い方： var v = TOPV.make(canvas); v.size(幅, 高さ, devicePixelRatio); 毎コマ v.draw(w, r, { dt 秒, band 見えている帯 { top, bot, right（右側がふさがっているとき） } [px], focus 追う艇（なければ自分）})
//  sig（自分で動かすときだけ）：{ auto 自動運転中, rsv 技の予約中, fast 切り替わる直前, go もう戻してよい, ok 戻した }。艇のまわりの輪の色・塗り・文字で知らせる。渡さなければ2D版の黄色い破線の輪
//  up：true＝追う艇を画面の真ん中・艇首を真上に固定し、水面のほうを回す（71回目・ユーザー要望）。false＝いままでどおり、画面の右がいつも1マーク側
//  座標：v.V ＝ { x0, y0, w, h 見えている範囲を囲む四角 [m]（描く・描かないの判定用）, sc 倍率, rot 画面の回転, cx, cy, px, py カメラ }。世界→画面は scr()
//  v.mode：'std' 標準（2D版と同じ大きさ）・'near' 近く・'all' コース全体
var TOPV = (function () {
  var BOAT = [null, { bg: '#f4f4f1', fg: '#111' }, { bg: '#1c1c1c', fg: '#fff' }, { bg: '#d8262f', fg: '#fff' }, { bg: '#1e5bd0', fg: '#fff' }, { bg: '#f3cd1c', fg: '#111' }, { bg: '#1c9a4b', fg: '#fff' }];   // 2D版の枠の色
  var K = { MINPX: 11, NEAR: 2, RATE: 15, ZR: 5, STT: 5, SIGR: 19, AHEAD: 60 };   // MINPX 艇の長さの最小 [px]（それより大きく映るときは実寸）、NEAR 「近く」の倍率、RATE・ZR カメラと倍率が追う速さ [1/s]、STT スタート後にSTを出す時間 [s]、SIGR 知らせの輪の最小の半径 [px]、AHEAD 艇首を上にするとき、前にこれだけは映す [m]（横長の画面で倍率を下げる）
  var HP = new Path2D(); (function () { var H = HULL.HW, i; H.forEach(function (p, j) { j ? HP.lineTo(p[0], p[1]) : HP.moveTo(p[0], p[1]); }); for (i = H.length - 2; i >= 0; i--) HP.lineTo(H[i][0], -H[i][1]); HP.closePath(); })();   // 艇の輪郭＝物理・3Dの模型と同じ形
  function sprite(w, h, dpr, f) { var c = document.createElement('canvas'); c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr); var g = c.getContext('2d'); g.scale(dpr, dpr); f(g); return { c: c, w: w, h: h }; }

  function make(cv) {
    var c = cv.getContext('2d', { alpha: false }), v = { cv: cv, mode: 'std', q: 2, W: 0, H: 0, sc: 0, cam: { x: 0, y: 0 }, cy: null, cx: 0, V: null, T: 0 }, spr = {}, lab = {}, vg = null, ln = { r: null, off: null, goal: null }, slow = { t: 0, n: 0 }, dp = 1, box = null;
    v.size = function (W, H, dpr) { box = [W, H, dpr]; dp = Math.min(dpr || 1, [1, 1.5, 2][v.q]); v.W = W; v.H = H; cv.width = Math.round(W * dp); cv.height = Math.round(H * dp); spr = {}; vg = null; };
    v.setQ = function (q) { v.q = q; if (box) v.size(box[0], box[1], box[2]); };
    v.fonts = function () { spr = {}; TOPW.fonts(); };   // 字体が読み込まれたら名札を作り直す
    v.cut = function () { v.cy = null; };                 // 次のコマで、カメラをなめらかに動かさず一気に合わせる

    // ---------- カメラ ----------
    function camera(S, o) {
      if (o.up && v.mode !== 'all') { camUp(S, o); return; }
      var b = o.band || { top: 0, bot: v.H }, Hv = Math.max(60, b.bot - b.top), std = Math.max(2.6, Math.min(9, v.W / 100, Hv / 70)), all = v.mode === 'all';
      var sc = all ? Math.min(v.W / 536, Hv / (176 + 500 * Math.abs(CRS.V.tilt))) : std * (v.mode === 'near' ? K.NEAR : 1), tx = all ? 0 : S.x + PH.P.hullC * Math.cos(S.psi), ty = all ? (TOPW.T + TOPW.B + 12) / 2 : S.z - PH.P.hullC * Math.sin(S.psi), cy = (b.top + b.bot) / 2, cx = all || b.right == null ? v.W / 2 : b.right / 2;
      if (v.cy == null || !all && Math.hypot(tx - v.cam.x, ty - v.cam.y) > 400) { v.sc = sc; v.cam.x = tx; v.cam.y = ty; v.cy = cy; v.cx = cx; }
      var k = 1 - Math.exp(-o.dt * K.RATE), z = 1 - Math.exp(-o.dt * K.ZR), far = Math.hypot(tx - v.cam.x, ty - v.cam.y) > 12; if (far) k = 1 - Math.exp(-o.dt * 6);
      v.sc += (sc - v.sc) * z; v.cy += (cy - v.cy) * z; v.cx += (cx - v.cx) * z; v.cam.x += (tx - v.cam.x) * k; v.cam.y += (ty - v.cam.y) * k;
      frameV(Math.atan(CRS.V.tilt));   // 変形コース：画面ではスタンドを真横に置く（斜めになるのはマークを結ぶ線）
    }
    // 艇首が真上：位置と向きは遅らせずに合わせる（艇は画面の真ん中から動かない）。倍率だけなめらかに
    function camUp(S, o) {
      var b = o.band || { top: 0, bot: v.H }, sc = Math.max(2.6, Math.min(9, v.W / 100, Math.max(60, b.bot - b.top) / 70, v.H / 2 / K.AHEAD)) * (v.mode === 'near' ? K.NEAR : 1);
      v.sc = v.cy == null ? sc : v.sc + (sc - v.sc) * (1 - Math.exp(-o.dt * K.ZR)); v.cx = v.W / 2; v.cy = v.H / 2; v.cam.x = S.x + PH.P.hullC * Math.cos(S.psi); v.cam.y = S.z - PH.P.hullC * Math.sin(S.psi);
      frameV(S.psi - Math.PI / 2);
    }
    function frameV(rot) {
      var a = Math.cos(rot), s = Math.sin(rot), l = v.cx, r = v.W - v.cx, t = v.cy, b = v.H - v.cy, X = [], Y = []; [[-l, -t], [r, -t], [-l, b], [r, b]].forEach(function (p) { X.push((p[0] * a + p[1] * s) / v.sc); Y.push((p[1] * a - p[0] * s) / v.sc); });
      var x = Math.min.apply(0, X), y = Math.min.apply(0, Y); v.V = { x0: v.cam.x + x, y0: v.cam.y + y, w: Math.max.apply(0, X) - x, h: Math.max.apply(0, Y) - y, sc: v.sc, rot: rot, ca: a, sa: s, cx: v.cx, cy: v.cy, px: v.cam.x, py: v.cam.y };
    }
    function scr(x, y) { var V = v.V, X = (x - V.px) * V.sc, Y = (y - V.py) * V.sc; return { x: V.cx + X * V.ca - Y * V.sa, y: V.cy + X * V.sa + Y * V.ca }; }
    function hull(S) { return scr(S.x + PH.P.hullC * Math.cos(S.psi), S.z - PH.P.hullC * Math.sin(S.psi)); }   // 艇体の中央の、画面での位置
    // ---------- ライン ----------
    // 市松：スタートを越えるまでと、最終周の1マークを回ったあと（3D版の決まり。goal_line.js と同じ）。「GOAL」：先頭が最終周の2マークを出たとき（2D版）
    function lines(w, r, f, dt) {
      if (ln.r !== r) ln = { r: r, a: 1, g: 0 }; if (!r) { TOPW.checker(c, v.V, v.T, 0.7); return; }
      var e = r.es.filter(function (q) { return q.b === f; })[0], X = CRS.M1.x - CRS.LINE_X, RR = Math.PI * RACE.K.R0, last = (r.laps - 1) * RACE.LEN;
      var on = !e || !e.at.length && !e.dq || e.fin == null && !e.dq && e.at.length >= r.laps && e.q >= last + X + RR, go = r.order[0] && r.order[0].q >= last + X + 2 * RR + CRS.M1.x - CRS.M2.x;
      ln.a += Math.max(-dt, Math.min(dt / 0.8, (on ? 1 : 0) - ln.a)); ln.g += Math.max(-dt, Math.min(dt / 0.8, (go ? 1 : 0) - ln.g));
      TOPW.checker(c, v.V, v.T, ln.a); TOPW.goalText(c, v.V, v.T, ln.g); TOPW.line(c, v.V);
    }
    // 事故のときに通る帯（band_draw.js の点）：赤い帯と、進む向きの白い山形
    function wband(w) {
      var P = typeof BANDV !== 'undefined' && w === world ? BANDV.poly() : null, i, p, q; if (!P) return;
      c.beginPath(); P.forEach(function (p, i) { i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); for (i = P.length - 1; i >= 0; i--) c.lineTo(P[i][2], P[i][3]); c.closePath();
      c.fillStyle = 'rgba(232,24,24,.36)'; c.fill(); c.strokeStyle = 'rgba(255,80,64,.9)'; c.lineWidth = Math.max(0.5, 2 / v.sc); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = Math.max(0.8, 2.5 / v.sc);
      for (i = 6; i < P.length - 6; i += 9) { p = P[i]; q = P[i + 2]; c.beginPath(); c.moveTo(p[0] * 0.75 + p[2] * 0.25, p[1] * 0.75 + p[3] * 0.25); c.lineTo((q[0] + q[2]) / 2, (q[1] + q[3]) / 2); c.lineTo(p[0] * 0.25 + p[2] * 0.75, p[1] * 0.25 + p[3] * 0.75); c.stroke(); }
    }
    // 自分で動かす艇だけ：ピットから待機位置への通り道、起こしたあとの黄色いバー（起こしの目安が基準。start.js の barX）
    function guides(w, f) {
      if (f !== w.me || f.auto) return; var m = 1 / v.sc;
      if (PIT.on(f)) { var P = f.pt.P, a = true; c.strokeStyle = 'rgba(255,220,70,.85)'; c.lineWidth = Math.max(0.45, 2 * m); c.setLineDash([2.2, 1.8]); c.lineDashOffset = -v.T * 3; c.beginPath(); for (var i = 0; i < P.p.length && P.S[i] < P.sA + 8; i += 2) if (P.S[i] > f.pt.s + 3) { a ? c.moveTo(P.p[i][0], P.p[i][1]) : c.lineTo(P.p[i][0], P.p[i][1]); a = false; } c.stroke(); c.setLineDash([]); return; }
      var x = STG.barX(w, f); if (x == null) return; var rgb = '255,210,63', h = TOPW.B - TOPW.Z0, g = c.createLinearGradient(x - 9, 0, x, 0); g.addColorStop(0, 'rgba(' + rgb + ',0)'); g.addColorStop(1, 'rgba(' + rgb + ',.42)'); c.fillStyle = g; c.save(); TOPW.skew(c, f.S.z); c.fillRect(x - 9, TOPW.Z0, 9, h); c.fillStyle = 'rgb(' + rgb + ')'; c.fillRect(x - m, TOPW.Z0, m * 1.5, h); c.restore();
    }
    // ---------- 追っている艇の輪 ----------
    // 2D版の輪：やわらかい光と、ゆっくり回る破線
    function glow(x, y, k, rgb) {
      var g = spr['g' + rgb] || (spr['g' + rgb] = sprite(128, 128, 1, function (q) { var r = q.createRadialGradient(64, 64, 8, 64, 64, 64); r.addColorStop(0, 'rgba(' + rgb + ',.55)'); r.addColorStop(0.6, 'rgba(' + rgb + ',.22)'); r.addColorStop(1, 'rgba(' + rgb + ',0)'); q.fillStyle = r; q.fillRect(0, 0, 128, 128); }));
      var R = (5.6 + 0.9 * Math.sin(v.T * 3.85)) * k, a = v.T * 0.5236; c.drawImage(g.c, x - R, y - R, R * 2, R * 2); c.strokeStyle = 'rgba(' + rgb + ',.6)'; c.lineWidth = Math.max(0.55 * k, 2 / v.sc); c.lineCap = 'butt';
      for (var i = 0; i < 3; i++) { c.beginPath(); c.arc(x, y, 3.9 * k, a + i * 2.0944, a + i * 2.0944 + 1.92); c.stroke(); }
    }
    // 自分で動かすときの輪：色の意味は3D版の進行方向の円と同じ。水色の破線＝ふだん、黄色で塗る＝技の予約中、黄色の太い輪＝自動、緑の太い輪＝戻してよい
    function ringR(k) { return Math.max(3.9 * k, K.SIGR / v.sc); }
    function signal(x, y, k, s) {
      if (!s.auto && !s.rsv && !s.go && !s.ok) { glow(x, y, k, '77,252,255'); return; }
      var r = ringR(k), g = !s.auto && (s.go || s.ok); c.beginPath(); c.arc(x, y, r, 0, 7);
      if (s.rsv && !g) { c.fillStyle = 'rgba(255,216,74,.42)'; c.fill(); }
      c.strokeStyle = 'rgba(6,18,26,.55)'; c.lineWidth = 6 / v.sc; c.stroke(); c.strokeStyle = g ? '#35f07a' : '#ffd84a'; c.lineWidth = (s.auto ? 3 : 4) / v.sc; c.stroke();
    }
    // 79回目：体力。輪の外側の弧（1周＝100。真上から時計回り）。見方は一人称の進行方向の円（vel_dir.js）と同じ。暗い所は使った分、技1回分を切ったら赤
    function stam(b, x, y, k) {
      if (!b.sk) return; var a = Math.max(0, b.sk.stam), r = ringR(k) + 7 / v.sc, s0 = -Math.PI / 2 - v.V.rot, t = Math.PI / 50; c.lineCap = 'butt'; c.lineWidth = 4 / v.sc;
      c.strokeStyle = 'rgba(6,18,26,.6)'; c.beginPath(); c.arc(x, y, r, s0, s0 + b.ab.stam * t); c.stroke();
      if (a > 0) { c.strokeStyle = a < TEC.K.COST ? '#ff5a4a' : '#5fe08a'; c.beginPath(); c.arc(x, y, r, s0, s0 + a * t); c.stroke(); }
    }
    // 輪の下の文字：AUTO（ふだん0.8秒・切り替わる直前0.15秒の点滅）、「戻す」。戻り値＝文字の場所（名札がよける）
    function word(S, s) { return !s ? '' : s.auto || s.fast ? 'AUTO' : s.go ? '戻す' : ''; }
    function wordAt(S) { var k = Math.max(1, K.MINPX / (3 * v.sc)), p = hull(S); return { x: p.x, y: p.y + ringR(k) * v.sc + 21 }; }
    function drawWord(S, s) {
      var t = word(S, s), per, p; if (!t) return; if (t === 'AUTO') { per = s.fast ? 0.15 : 0.8; if (v.T % per > per * (s.fast ? 0.55 : 0.65)) return; } p = wordAt(S);
      c.font = '900 18px "Zen Kaku Gothic New","Hiragino Sans",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = '#0b1418'; c.strokeText(t, p.x, p.y); c.fillStyle = t === 'AUTO' ? '#ffd84a' : '#35f07a'; c.fillText(t, p.x, p.y);
    }
    // ---------- 艇 ----------
    // 転覆した艇：裏返しの艇底（V字の筋・水の上に出たプロペラ側）と、投げ出された側の水面に浮く選手のヘルメット
    function over(S, C, px, got) {
      c.fillStyle = '#d9d2c0'; c.fill(HP); c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = px; c.stroke(HP);
      c.strokeStyle = 'rgba(70,60,45,.55)'; c.lineWidth = 0.09; c.beginPath(); c.moveTo(1.3, 0); c.lineTo(-1.4, 0); c.moveTo(1.0, 0.3); c.lineTo(-1.4, 0.42); c.moveTo(1.0, -0.3); c.lineTo(-1.4, -0.42); c.stroke();
      c.fillStyle = '#10181d'; c.fillRect(-1.95, -0.13, 0.6, 0.26);
      if (got) return; var y = -S.cap * 1.5; c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 0.1; c.beginPath(); c.arc(-0.7, y, 0.55, 0, 7); c.stroke();
      c.fillStyle = C.bg; c.beginPath(); c.arc(-0.7, y, 0.32, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = px; c.stroke();
    }
    function boat(b, me, sg) {
      var S = b.S, C = BOAT[b.fr], k = Math.max(1, K.MINPX / (3 * v.sc)), px = 1 / (v.sc * k), x = S.x + PH.P.hullC * Math.cos(S.psi), y = S.z - PH.P.hullC * Math.sin(S.psi);
      if (!TOPW.hit(v.V, x, y, 10)) return;
      if (me) { if (sg) signal(x, y, k, sg); else glow(x, y, k, '255,210,63'); stam(b, x, y, k); }
      c.save(); if (b.rt && !me) c.globalAlpha = 0.45; c.translate(x, y); c.rotate(-S.psi); c.scale(k, k);   // 競走から外れた艇（F・L）は半透明
      c.save(); var ca = Math.cos(S.psi - v.V.rot), sa = Math.sin(S.psi - v.V.rot); c.translate(0.3 * ca - 0.38 * sa, 0.3 * sa + 0.38 * ca); c.fillStyle = 'rgba(0,8,14,.34)'; c.fill(HP); c.restore();   // 影はいつも画面の右下
      if (S.cap) { over(S, C, px, RSC.got(b)); c.restore(); return; }
      c.save(); c.translate(-1.5, 0); c.rotate(-S.delta); c.fillStyle = '#10181d'; c.fillRect(-0.5, -0.17, 0.65, 0.34); c.restore();   // モーター（振れ角どおり）
      c.fillStyle = C.bg; c.fill(HP); c.strokeStyle = b.fr === 2 ? '#aab4b9' : 'rgba(0,0,0,.6)'; c.lineWidth = px; c.stroke(HP);
      c.strokeStyle = b.fr === 1 || b.fr === 5 ? 'rgba(0,0,0,.3)' : 'rgba(255,255,255,.45)'; c.lineWidth = 0.12; c.beginPath(); c.moveTo(1.25, 0); c.lineTo(0.2, 0); c.stroke();
      c.fillStyle = 'rgba(6,14,20,.75)'; c.fillRect(-1.2, -0.42, 1.1, 0.84); c.fillStyle = C.fg; c.beginPath(); c.arc(-0.6 + (S.xr || 0), -(S.yr || 0), 0.3, 0, 7); c.fill();   // ヘルメット：体重移動（xr・yr）どおりに動く
      c.restore();
    }
    // 救助艇（rescue.js）：白い艇体にオレンジの帯、乗員2人。引き上げた選手は艇の中に乗る
    function rescue(q) {
      if (!TOPW.hit(v.V, q.x, q.z, 10)) return; var k = Math.max(1, K.MINPX / (3 * v.sc)), px = 1 / (v.sc * k);
      c.save(); c.translate(q.x, q.z); c.rotate(-q.psi); c.scale(k, k);
      if (q.v > 1) { c.strokeStyle = 'rgba(235,250,255,' + 0.05 * q.v + ')'; c.lineWidth = 0.35; c.beginPath(); c.moveTo(-1.9, 0.6); c.lineTo(-7, 1.7); c.moveTo(-1.9, -0.6); c.lineTo(-7, -1.7); c.stroke(); }
      c.beginPath(); c.moveTo(2.3, 0); c.quadraticCurveTo(1.7, 0.9, 0.5, 0.95); c.lineTo(-2, 0.9); c.lineTo(-2, -0.9); c.lineTo(0.5, -0.95); c.quadraticCurveTo(1.7, -0.9, 2.3, 0); c.closePath();
      c.fillStyle = '#f6f8f8'; c.fill(); c.strokeStyle = '#ff6a1f'; c.lineWidth = Math.max(0.24, 1.5 * px); c.stroke();
      c.fillStyle = 'rgba(20,40,50,.35)'; c.fillRect(-1.6, -0.55, 2.2, 1.1); c.fillStyle = '#ff6a1f'; [[0.2, 0], [-1.1, 0.25]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 0.27, 0, 7); c.fill(); });
      if (RSC.got(q.b)) { c.fillStyle = BOAT[q.b.fr].bg; c.beginPath(); c.arc(-0.5, -0.25, 0.28, 0, 7); c.fill(); }
      // パトランプ：赤い光の筋が回る（一人称と同じ角度）
      var g = c.createRadialGradient(-0.1, 0, 0, -0.1, 0, 8), t = typeof RSCV !== 'undefined' ? -RSCV.ang(performance.now() / 1000) : 0; g.addColorStop(0, 'rgba(255,60,40,.95)'); g.addColorStop(0.25, 'rgba(255,40,30,.55)'); g.addColorStop(1, 'rgba(255,20,10,0)'); c.fillStyle = g;
      [0, Math.PI].forEach(function (o) { c.beginPath(); c.moveTo(-0.1, 0); c.arc(-0.1, 0, 8, t + o - 0.38, t + o + 0.38); c.closePath(); c.fill(); });
      c.fillStyle = '#ff2a18'; c.strokeStyle = '#fff'; c.lineWidth = Math.max(0.1, px); c.beginPath(); c.arc(-0.1, 0, 0.42, 0, 7); c.fill(); c.stroke();
      c.restore();
    }
    // ---------- 名札 ----------
    // 2D版は艇の真上。3D版の並びは詰まっている（艇の間 約2.8m）ので、上が混んでいれば、ほかの艇・名札に重ならない側へずらして細い線でつなぐ
    var DIR = [[0, -1], [-0.8, -0.6], [0.8, -0.6], [-1, 0], [1, 0], [-0.8, 0.6], [0.8, 0.6], [0, 1]];
    function labels(w, r, bs, f, dt, sg) {
      var wd = word(f.S, sg) ? wordAt(f.S) : null;   // 点滅の消えている間も場所を空けておく（名札が揺れない）
      var P = bs.map(function (b) { var p = hull(b.S); return { b: b, x: p.x, y: p.y }; }), done = [], hr = Math.max(5, 1.3 * v.sc), t = STG.clock(w); c.textBaseline = 'middle';
      // 161回目：俯瞰リプレイ（v.fixLab）では、名札をいつも艇の真上に置く。よけて動かさない
      var UP = v.fixLab ? DIR.slice(0, 1) : DIR, RN = v.fixLab ? 1 : 2;
      P.slice().sort(function (a, b) { return (b.b === f) - (a.b === f) || a.b.fr - b.b.fr; }).forEach(function (p) {
        if (p.x < -20 || p.y < -20 || p.x > v.W + 20 || p.y > v.H + 20) { delete lab[p.b.fr]; return; }
        var me = p.b === f, lr = (v.sc < 5 ? 7.5 : 10) * (me ? 1.3 : 1), o = lab[p.b.fr], best = null, bc = 1e9;
        for (var ring = 0; ring < RN; ring++) UP.forEach(function (d, i) {
          var L = (me ? 4.6 : 2.4) * v.sc * (me ? Math.max(1, K.MINPX / 3 / v.sc) : 1) * 0.75 + lr + 4 + (me && sg ? Math.max(0, K.SIGR - 3.45 * v.sc) : 0) + ring * (lr * 2 + 2), x = p.x + d[0] * L, y = p.y + d[1] * L, s = i * 1.2 + ring * 7 - (o && o.k === i + ring * 8 ? 6 : 0);
          if (wd) [-18, 0, 18].forEach(function (q) { s += 4 * Math.max(0, lr + 10 - Math.hypot(wd.x + q - x, wd.y - y)); }); P.forEach(function (q) { if (q !== p) s += 2.2 * Math.max(0, lr + hr - Math.hypot(q.x - x, q.y - y)); }); done.forEach(function (q) { s += 4 * Math.max(0, lr + q.lr + 1 - Math.hypot(q.x - x, q.y - y)); }); if (s < bc) { bc = s; best = { k: i + ring * 8, dx: d[0] * L, dy: d[1] * L }; }
        });
        if (!o || v.fixLab) o = lab[p.b.fr] = { dx: best.dx, dy: best.dy }; var k = 1 - Math.exp(-dt * 9); o.k = best.k; o.dx += (best.dx - o.dx) * k; o.dy += (best.dy - o.dy) * k; done.push({ b: p.b, x: p.x + o.dx, y: p.y + o.dy, px: p.x, py: p.y, lr: lr, me: me, up: best.k === 0 });
      });
      done.reverse().forEach(function (p) {
        var n = p.b.fr, C = BOAT[n], lr = p.lr, m = lr + 6;
        if (!p.up) { c.strokeStyle = p.me ? 'rgba(255,210,63,.8)' : 'rgba(255,255,255,.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(p.px, p.py); c.lineTo(p.x, p.y); c.stroke(); }
        var s = spr[n + '_' + p.me + '_' + lr] || (spr[n + '_' + p.me + '_' + lr] = sprite(m * 2, m * 2, dp, function (g) {
          g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 6 * dp; g.shadowOffsetY = 2 * dp; g.fillStyle = C.bg; g.beginPath(); g.arc(m, m, lr, 0, 7); g.fill(); g.restore();
          var q = g.createLinearGradient(0, m - lr, 0, m + lr); q.addColorStop(0, 'rgba(255,255,255,.28)'); q.addColorStop(0.5, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(0,0,0,.18)'); g.fillStyle = q; g.beginPath(); g.arc(m, m, lr, 0, 7); g.fill();
          g.strokeStyle = p.me ? '#ffd23f' : 'rgba(255,255,255,.75)'; g.lineWidth = p.me ? 2.5 : 1.2; g.stroke(); g.fillStyle = C.fg; g.font = '700 ' + lr * 1.5 + 'px "Barlow Condensed",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, m, m + 1);
        }));
        c.drawImage(s.c, p.x - m, p.y - m, m * 2, m * 2);
        var e = r && r.es.filter(function (q) { return q.b === p.b; })[0]; if (!e) return; c.textAlign = 'left';
        if (e.dq) { c.fillStyle = '#ff8a8d'; c.font = '900 13px "Zen Kaku Gothic New",sans-serif'; c.fillText(e.dq, p.x + lr + 4, p.y); }
        else if (e.at.length && t != null && t < K.STT && v.mode !== 'all') { c.fillStyle = '#e9f4f8'; c.font = '600 13px "Barlow Condensed",sans-serif'; c.fillText(STG.stText(RACE.stOf(r, e), ''), p.x + lr + 3, p.y + 1); }
      });
    }
    // 重いときは画質を自動で下げる（1秒あたり45コマを切る状態が2秒続いたら1段）
    function watch(dt) { if (!(dt > 0) || dt > 0.2) return; slow.t += dt; slow.n++; if (slow.t > 2) { if (slow.n / slow.t < 45 && v.q > 0 && slow.warm) v.setQ(v.q - 1); slow = { t: 0, n: 0, warm: true }; } }

    v.draw = function (w, r, o) {
      o = o || {}; var dt = o.dt == null ? 1 / 60 : o.dt, f = o.focus || w.me, e = w.opt.env, bs = [w.me].concat(w.rivals), d; if (o.auto !== false) watch(dt); v.T += dt; camera(f.S, { dt: dt, band: o.band, up: o.up }); d = dp * v.sc;
      var m = v.V, A = d * m.ca, B = d * m.sa; c.setTransform(A, B, -B, A, dp * m.cx - A * m.px + B * m.py, dp * m.cy - B * m.px - A * m.py);
      TOPW.water(c, v.V, v.T, e, v.q, w.opt.flow); if (typeof FLOWV !== 'undefined') FLOWV.top(c, v.V, v.T, w.opt.flow); wband(w); lines(w, r, f, dt); TOPK.draw(c, v.V, w, v.q); TOPW.buoys(c, v.V, v.T); TOPW.shore(c, v.V); TOPW.clock(c, v.V, STG.clock(w)); TOPW.socks(c, v.V, v.T, e); guides(w, f); if (o.under) o.under(c, v.V);
      RSC.tick(w).forEach(rescue);
      bs.forEach(function (b) { if (b !== f) boat(b, false); }); boat(f, true, o.sig);
      c.setTransform(dp, 0, 0, dp, 0, 0);
      if (v.q > 0) { if (!vg) { vg = c.createRadialGradient(v.W / 2, v.H / 2, Math.min(v.W, v.H) * 0.35, v.W / 2, v.H / 2, Math.hypot(v.W, v.H) * 0.62); vg.addColorStop(0, 'rgba(2,10,16,0)'); vg.addColorStop(1, 'rgba(2,10,16,.42)'); } c.fillStyle = vg; c.fillRect(0, 0, v.W, v.H); }
      labels(w, r, bs, f, dt, o.sig); drawWord(f.S, o.sig);
    };
    return v;
  }
  return { K: K, BOAT: BOAT, make: make };
})();
