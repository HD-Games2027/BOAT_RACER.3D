// ===== 真上から見た画：水面と、動かないもの（TOPW） =====
// 描くだけ。コース・ピットの位置は CRS・PIT（3D版と共通）、見た目は2D版（03a_draw・03c_water）から。座標は m、画面の右＝+x（1マーク側）、下＝+z（スタンド側）
// どの関数も、ctx はすでに「1＝1m」の座標になっている。V＝見えている範囲 { x0, y0, w, h, sc }、T＝絵の時計 [s]
//  V.rot＝画面の回転。読む物（ピットの番号・岸の大時計）と影の向きは、画面に対してまっすぐに戻して描く
var TOPW = (function () {
  var L = -265, R = 265, T0 = -92, B = CRS.STAND_Z + 1.2, LX = CRS.LINE_X, Z0 = 2.5;   // 水面の左右・向こう岸・スタンド側の岸、スタートラインの内側の端
  function round(c, x, y, w, h, r) { c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function hit(V, x, y, m) { return x > V.x0 - m && x < V.x0 + V.w + m && y > V.y0 - m && y < V.y0 + V.h + m; }
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  // ---------- 水面 ----------
  // 風が吹いていく向き（追い風＝右、向かい風＝左、左横風＝下、右横風＝上。env.js の eX・eZ と同じ）
  function wind(e) { return { tail: [1, 0], head: [-1, 0], left: [0, 1], right: [0, -1] }[e && e.dir] || [0.6, 0.8]; }
  // 風波の模様（1枚 256px・細かいほうは96px。画面での大きさに近くして、縮めたときのちらつきを防ぐ。上下左右につながる）
  function tile(wave, fine, seed) {
    var N = fine ? 96 : 256, cv = canvas(N, N), g = cv.getContext('2d'), h = Math.min(1, wave / 10), n = fine ? 5 : Math.max(5, Math.round(9 - wave * 0.4)), r = seed, TAU = 6.2832;
    function rnd() { return (r = (r * 16807) % 2147483647) / 2147483647; }
    for (var i = 0; i < n; i++) {
      var xc = (i + rnd() * 0.35) * N / n, amp = fine ? 1 : 1.5 + h * 2.5, k1 = 1 + Math.floor(rnd() * 3), k3 = 2 + Math.floor(rnd() * 3), k4 = 1 + Math.floor(rnd() * 3), p1 = rnd() * 7, p3 = rnd() * 7, p4 = rnd() * 7;
      for (var y = 0; y < N; y += 4) {
        var s = Math.max(0, (0.3 + 0.7 * Math.sin(y / N * TAU * k3 + p3)) * (0.2 + 0.8 * Math.max(0, Math.sin(y / N * TAU * k4 + p4)))); if (s < 0.05) continue;
        var xa = xc + amp * Math.sin(y / N * TAU * k1 + p1), xb = xc + amp * Math.sin((y + 4) / N * TAU * k1 + p1), d = fine ? 1.5 : 3 + 3 * h;
        for (var o = -N; o <= N; o += N) {
          line(xa + o - d, xb + o - d, 'rgba(2,16,26,' + (fine ? 0.13 : 0.12 + 0.3 * h) * s + ')', fine ? 1.6 : 4 + 5 * h);
          line(xa + o, xb + o, 'rgba(150,205,228,' + (fine ? 0.1 : 0.1 + 0.28 * h) * s + ')', fine ? 0.9 : 1.1 + 1.5 * h);
          if (!fine && wave >= 4 && s > 0.5 && rnd() < (wave - 3) * 0.04) { g.fillStyle = 'rgba(235,248,252,' + (0.45 + 0.4 * rnd()) + ')'; g.beginPath(); g.ellipse(xa + o + 1, y, 0.8 + 0.8 * h, 3 + 6 * h * rnd(), 0, 0, 7); g.fill(); }   // 白波（波高4cmくらいから）
        }
      }
    }
    function line(a, b, st, w) { if (Math.max(a, b) < -9 || Math.min(a, b) > N + 9) return; g.strokeStyle = st; g.lineWidth = w; g.beginPath(); g.moveTo(a, y); g.lineTo(b, y + 4); g.stroke(); }
    return cv;
  }
  var pat = null, patKey = '';
  // q：画質（2 高・1 中・0 低）
  function water(c, V, T, e, q) {
    var wave = e ? e.wave : 0, ws = e ? e.ws : 0, g = c.createLinearGradient(0, T0, 0, B), h = Math.min(1, wave / 10);
    g.addColorStop(0, '#05344a'); g.addColorStop(0.5, '#0a4862'); g.addColorStop(1, '#0f5670'); c.fillStyle = g; c.fillRect(V.x0 - 2, V.y0 - 2, V.w + 4, V.h + 4);
    if (patKey !== 'w' + wave) { patKey = 'w' + wave; pat = [tile(wave, true, 4711), tile(wave, false, 1234)].map(function (t) { var p = c.createPattern(t, 'repeat'); p.n = t.width; return p; }); }
    var d = wind(e), a0 = Math.atan2(d[1], d[0]), cx = V.x0 + V.w / 2, cy = V.y0 + V.h / 2, r = Math.hypot(V.w, V.h) / 2 + 4, v1 = ws ? 0.9 + 0.18 * wave : 0.25;
    if (V.sc > 1.6) for (var i = q > 0 ? 0 : 1; i < 2; i++) {   // 細かいさざ波・風波。全体を見るときは細かすぎて見えないので描かない
      var S = i ? 26 + wave * 2.4 : 9, a = a0 + (i ? 0 : 0.35), ca = Math.cos(a), sa = Math.sin(a), sh = (T * v1 * (i ? 1 : 0.7)) % S;
      c.save(); c.translate(cx, cy); c.rotate(a); pat[i].setTransform(new DOMMatrix([S / pat[i].n, 0, 0, S / pat[i].n, sh - (cx * ca + cy * sa) % S, (cx * sa - cy * ca) % S]));
      c.globalAlpha = (i ? 1 : 0.8) * (ws || wave ? 1 : 0.5); c.fillStyle = pat[i]; c.fillRect(-r, -r, r * 2, r * 2); c.restore();
    }
    if (q > 1 && V.sc > 2.2) glint(c, V, T, h, a0);
  }
  // 日の照り返し：明るさ4段にまとめて描く
  function hs(a, b) { var v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); }
  function glint(c, V, T, h, ang) {
    var G = 10, pr = 0.35 + h * 0.5, l = 0.45 + h * 0.6, dx = -Math.sin(ang) * l, dy = Math.cos(ang) * l, P = [null, null, null, null], i;
    for (var x = Math.floor(V.x0 / G); x * G < V.x0 + V.w; x++) for (var y = Math.floor(V.y0 / G); y * G < V.y0 + V.h; y++) {
      if (y * G < T0 || y * G > B - G) continue; var ph = hs(x, y), t = T * 1.4 + ph * 5, ep = Math.floor(t); if (hs(x * 3 + ep, y * 7) > pr * 1.6) continue;
      i = Math.min(3, Math.floor(Math.sin((t - ep) * Math.PI) * 4)); var p = P[i] || (P[i] = new Path2D()), gx = (x + hs(x, y * 5 + ep)) * G, gy = (y + hs(x * 9 + ep, y)) * G; p.moveTo(gx - dx, gy - dy); p.lineTo(gx + dx, gy + dy);
    }
    c.lineWidth = 0.22; for (i = 0; i < 4; i++) if (P[i]) { c.strokeStyle = 'rgba(220,240,250,' + (0.12 + 0.1 * h) * (i + 0.5) / 4 * 2 + ')'; c.stroke(P[i]); }
  }

  // ---------- 岸・ピット（水面の上にかぶせる） ----------
  // 場の形（CRS.V）。lineB＝スタートラインの所の岸。skew＝ラインの絵を、傾いたラインと岸に合わせてずらす（z0 の高さの x は動かさない）
  function lineB() { return CRS.V.tilt ? CRS.standZ(CRS.lineX(50)) + 1.2 : B; }
  function skew(c, z0) { var t = CRS.V.tilt, q; if (!t) return; q = (lineB() - Z0) / (B - Z0); c.transform(1, 0, t * q, q, t * (Z0 * (1 - q) - (z0 || 0)), Z0 * (1 - q)); }
  function basin(c) { if (!CRS.V.tilt) return round(c, L, T0, R - L, B - T0, 14); c.moveTo(L, CRS.bankZ(L)); c.lineTo(R, CRS.bankZ(R)); c.lineTo(R, CRS.standZ(R) + 1.2); c.lineTo(L, CRS.standZ(L) + 1.2); c.closePath(); }
  function shore(c, V) {
    c.fillStyle = '#1a2c33'; c.beginPath(); c.rect(V.x0 - 5, V.y0 - 5, V.w + 10, V.h + 10); basin(c); c.fill('evenodd');
    c.beginPath(); basin(c); c.strokeStyle = 'rgba(190,235,250,.22)'; c.lineWidth = 0.8; c.stroke();
    if (CRS.V.tilt) { var za = CRS.standZ(L) + 1.2, zb = CRS.standZ(R) + 1.2; c.fillStyle = '#2a3f47'; c.beginPath(); c.moveTo(L, za); c.lineTo(R, zb); c.lineTo(R, za + 90); c.lineTo(L, za + 90); c.fill(); }
    else if (V.y0 + V.h > B) { c.fillStyle = '#2a3f47'; c.fillRect(L - 60, B, R - L + 120, V.y0 + V.h - B + 5); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(L, B, R - L, 0.5); }
    if (V.x0 < -215) pit(c, V);
  }
  function pit(c, V) {
    var K = PIT.K, x = K.X - 2.6, a = K.Z1 - K.DZ / 2, i;
    c.fillStyle = '#2a3f47'; c.fillRect(x - 10, a - 1, 10, B - a + 2); c.fillStyle = 'rgba(255,255,255,.35)'; for (i = 0; i <= 6; i++) c.fillRect(x, a + i * K.DZ - 0.35, 4.2, 0.7);
    c.fillStyle = 'rgba(255,255,255,.7)'; c.font = 'bold 3px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (i = 0; i < 6; i++) { c.save(); c.translate(x - 2.6, K.Z1 + i * K.DZ); c.rotate(-V.rot || 0); c.fillText(i + 1, 0, 0.2); c.restore(); }
  }

  // ---------- 浮き・帯・ターンマーク ----------
  var floats = []; (function () { for (var x = -230; x <= 230; x += 20) floats.push([x, -78]); for (var z = -78; z <= 62; z += 20) { floats.push([245, z]); if (z < 20) floats.push([-258, z]); } })();   // 外側のブイ（scene.js と同じ位置）
  function buoys(c, V, T) {
    var m = 1 / V.sc, r = Math.max(0.48, 1.2 * m); c.fillStyle = '#fbbf24'; c.beginPath(); floats.forEach(function (p) { var z = CRS.V.tilt ? Math.max(CRS.bankZ(p[0]) + 5, Math.min(CRS.standZ(p[0]) - 4, p[1])) : p[1]; if (hit(V, p[0], z, 2)) { c.moveTo(p[0] + r, z); c.arc(p[0], z, r, 0, 7); } }); c.fill();
    // 小回り防止の帯（物理の当たりと同じ区間・同じ半幅）と小回り防止ブイ
    c.lineWidth = Math.max(CRS.WALL_HALF * 2, 1.5 * m); c.strokeStyle = 'rgba(255,170,110,.75)'; c.setLineDash([1.6, 1.2]); c.beginPath(); CRS.SEGS.forEach(function (g) { c.moveTo(g.a, 0); c.lineTo(g.b, 0); }); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#ff6a1f'; c.beginPath(); c.arc(CRS.BUOY_X, 0, Math.max(0.6, 2 * m), 0, 7); c.fill();
    [CRS.M1, CRS.M2].forEach(function (M) {
      if (!hit(V, M.x, M.z, 6)) return; var k = Math.max(1, 4 / V.sc / 1.4), q = (T * 0.5) % 1;
      c.save(); c.translate(M.x, M.z); c.scale(k, k); c.strokeStyle = 'rgba(220,245,255,' + 0.28 * (1 - q) + ')'; c.lineWidth = 0.18; c.beginPath(); c.arc(0, 0, 1.6 + q * 2.4, 0, 7); c.stroke();
      c.fillStyle = 'rgba(0,10,16,.38)'; var a = -V.rot || 0; c.beginPath(); c.arc(0.4 * Math.cos(a) - 0.5 * Math.sin(a), 0.4 * Math.sin(a) + 0.5 * Math.cos(a), 1, 0, 7); c.fill();
      c.fillStyle = '#ff6a1f'; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 0.28; c.beginPath(); c.arc(0, 0, 0.58, 0, 7); c.stroke(); c.restore();
    });
  }

  // ---------- スタート・ゴールライン ----------
  // 水に沈んだ絵：横の筋ごとに揺らした絵を別の画布に作り、半透明で1回だけ貼る（毎秒20回だけ作り直す）
  function sunk(src, ppm, n, amp) { var pad = Math.ceil(1.2 * ppm), w = canvas(src.width + pad * 2, src.height); return { src: src, w: w, g: w.getContext('2d'), pad: pad, ppm: ppm, n: n, amp: amp, t: -1 }; }
  function sway(o, T) {
    if (Math.abs(T - o.t) < 0.05) return o.w; o.t = T; var h = o.src.height / o.n, W = o.src.width; o.g.clearRect(0, 0, o.w.width, o.w.height);
    for (var i = 0; i < o.n; i++) { var p = i / o.n * o.amp[2]; o.g.drawImage(o.src, 0, Math.floor(i * h), W, Math.ceil(h) + 1, o.pad + (o.amp[0] * Math.sin(p + T * 2.6) + o.amp[1] * Math.sin(p * 2.4 - T * 4.1)) * o.ppm, Math.floor(i * h), W, Math.ceil(h) + 1); }
    return o.w;
  }
  var ck = null, gl = null;
  function checker(c, V, T, a) {   // 1マーク側へ幅10m・2.5m角（3D版 goal_line.js と同じ位置）
    if (a <= 0 || !(V.x0 < LX + 12 && V.x0 + V.w > LX - 2)) return; var W = 10, H = B - 1.2 - Z0 + 1.2, P = 6;
    if (!ck) { var s = canvas(W * P, Math.round(H * P)), g = s.getContext('2d'); for (var i = 0; i < 4; i++) for (var j = 0; j * 2.5 < H; j++) { g.fillStyle = (i + j) % 2 ? '#0d2733' : '#eaf7ff'; g.fillRect(i * 2.5 * P, j * 2.5 * P, 2.5 * P, 2.5 * P); } ck = sunk(s, P, 40, [0.35, 0.2, 31]); }
    var w = sway(ck, T); c.save(); skew(c); c.globalAlpha = 0.3 * a; c.drawImage(w, LX - ck.pad / P, Z0, w.width / P, H); c.restore();
  }
  function goalText(c, V, T, a) {   // 「GOAL」：文字の上端がゴールライン。右へ90度回して、艇が来る側に置く
    if (a <= 0 || !(V.x0 < LX + 2 && V.x0 + V.w > LX - 24)) return; var P = 8, F = 17;
    if (!gl) { var f = '900 ' + F * P + 'px "Zen Kaku Gothic New","Hiragino Kaku Gothic ProN","Noto Sans JP",sans-serif', s = canvas(8, 8), g = s.getContext('2d'); g.font = f; var m = g.measureText('GOAL'), as = m.actualBoundingBoxAscent; s.width = Math.ceil(m.width) + 8; s.height = Math.ceil(as) + 8; g = s.getContext('2d'); g.font = f; g.fillStyle = '#eaf7ff'; g.fillText('GOAL', 4, 4 + as); gl = sunk(s, P, 40, [0.55, 0.3, 9]); }
    var w = sway(gl, T); c.save(); skew(c); c.translate(LX, (Z0 + B) / 2); c.rotate(Math.PI / 2); c.globalAlpha = 0.5 * a; c.drawImage(w, -w.width / P / 2, -4 / P, w.width / P, w.height / P); c.restore();
  }
  function line(c, V) { c.fillStyle = 'rgba(255,255,255,.75)'; c.save(); skew(c); c.fillRect(LX - Math.max(0.12, 0.6 / V.sc), Z0, Math.max(0.24, 1.2 / V.sc), B - Z0); c.restore(); }

  // ---------- 岸の大時計・吹き流し ----------
  function clock(c, V, t) {   // 1周12秒、真上が0秒。扇＝スタート有効（0〜1秒。色は dial.js）
    var Y = lineB() + 7, X = CRS.lineX(CRS.V.tilt ? Y : 0), r = 3.6; if (!hit(V, X, Y, 8)) return; function an(s) { return -Math.PI / 2 + s / 6 * Math.PI; }
    c.save(); c.translate(X, Y); c.rotate(-V.rot || 0); X = Y = 0; c.fillStyle = '#10181c'; c.fillRect(X - 6, Y - 5, 12, 10); c.fillStyle = '#05090b'; c.strokeStyle = '#fff'; c.lineWidth = 0.35; c.beginPath(); c.arc(X, Y, r, 0, 7); c.fill(); c.stroke();
    c.fillStyle = DIAL.band('rgba(34,211,107,.6)', .85); c.beginPath(); c.moveTo(X, Y); c.arc(X, Y, r - 0.35, an(0), an(1)); c.fill();
    for (var i = 0; i < 12; i++) { var a = an(i), l = i % 3 ? 0.75 : 1.1; c.strokeStyle = i ? 'rgba(230,240,245,.9)' : '#ff6a1f'; c.lineWidth = i ? 0.22 : 0.45; c.beginPath(); c.moveTo(X + Math.cos(a) * (r - 0.3), Y + Math.sin(a) * (r - 0.3)); c.lineTo(X + Math.cos(a) * (r - l), Y + Math.sin(a) * (r - l)); c.stroke(); }
    var n = an(t == null || t > 1.5 ? 0 : t); c.strokeStyle = '#fff'; c.lineWidth = 0.4; c.beginPath(); c.moveTo(X, Y); c.lineTo(X + Math.cos(n) * (r - 0.7), Y + Math.sin(n) * (r - 0.7)); c.stroke(); c.restore();
  }
  function sock(c, T, e, x, y, k) {   // 風下へなびく。強いほどまっすぐ長い（単位：長さ約0.7〜4.3×k）
    var ws = e ? e.ws : 0, d = wind(e), len = ws ? 1.4 + Math.min(7, ws) * 0.42 : 0.7, fl = ws ? 0.5 / (1 + ws * 0.35) + 0.08 : 0.25, fq = 5 + ws * 1.3;
    c.save(); c.translate(x, y); c.scale(k, k); c.fillStyle = '#cfd8dc'; c.beginPath(); c.arc(0, 0, 0.38, 0, 7); c.fill(); c.rotate(ws ? Math.atan2(d[1], d[0]) : Math.PI / 2);
    for (var i = 0; i < 5; i++) { var a = i / 5, b = a + 0.2, xa = 0.4 + a * len, xb = 0.4 + b * len, wa = 0.375 - 0.175 * a, wb = 0.375 - 0.175 * b, ya = Math.sin(T * fq - a * 4) * fl * a * 1.6, yb = Math.sin(T * fq - b * 4) * fl * b * 1.6; c.fillStyle = i % 2 ? '#f4f4f4' : '#e8402a'; c.beginPath(); c.moveTo(xa, ya - wa); c.lineTo(xb, yb - wb); c.lineTo(xb, yb + wb); c.lineTo(xa, ya + wa); c.fill(); }
    c.restore();
  }
  function socks(c, V, T, e) { [[CRS.lineX(CRS.V.tilt ? 50 : 0) - 12, lineB() + (CRS.V.tilt ? 6 : 5)], [-207, (CRS.V.tilt ? CRS.bankZ(-207) : T0) - 3], [185, (CRS.V.tilt ? CRS.bankZ(185) : T0) - 3]].forEach(function (p) { if (hit(V, p[0], p[1], 9)) sock(c, T, e, p[0], p[1], 1.5); }); }
  return { skew: skew, L: L, R: R, T: T0, B: B, Z0: Z0, hit: hit, water: water, shore: shore, buoys: buoys, checker: checker, goalText: goalText, line: line, clock: clock, sock: sock, socks: socks, fonts: function () { gl = null; } };
})();
