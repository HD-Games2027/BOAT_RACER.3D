// ===== 真上から見た画：上に重ねる情報（TOPH） =====
// 右上に「風」「コース図」、スタート前は透ける大時計。世界を読むだけ。左上の順位と周回は、一人称と同じ枠（index.html の #hud）を使う（79回目。前は速さ・体力・順位の札）。体力は自艇の輪の外側（top_view.js）
// 使い方： var h = TOPH.make(入れもの, { clock: false }); 毎コマ h.draw(w, 追う艇, dt, 画の回転); h.band() ＝ 情報の下端 [px]
//  コース図と風は1秒に15回だけ書き換える（軽くするため）
var TOPH = (function () {
  function tag(p, n, k, h) { var e = document.createElement(n); if (k) e.className = k; if (h != null) e.innerHTML = h; p.appendChild(e); return e; }
  function fit(cv) { var d = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight, x = cv.getContext('2d'); if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); } x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, W, H); return { x: x, W: W, H: H }; }

  function make(root, o) {   // o.clock＝false：大時計を出さない（3D版の画面の大時計を使うとき）
    var hud = tag(root, 'div', 'tv-hud'), rr = tag(hud, 'div', 'tv-r'), sock = tag(rr, 'canvas', 'tv-sock'), mini = tag(rr, 'canvas', 'tv-mini'), clk = tag(root, 'canvas', 'tv-clock'); clk.hidden = true;
    var T = 0, a2 = 9, me = null; sock.setAttribute('aria-hidden', 'true'); mini.setAttribute('aria-hidden', 'true'); clk.setAttribute('aria-hidden', 'true');
    function drawSock(w, rot) { var q = fit(sock), e = w.opt.env, ws = e ? e.ws : 0, d = { tail: [1, 0], head: [-1, 0], left: [0, 1], right: [0, -1] }[ws ? e.dir : 'left'], ah = q.H - 14, sp = rot ? Math.min(q.W - 12, ah - 6) : d[0] ? q.W - 12 : ah - 6, k = sp / 4.6; q.x.save(); q.x.translate(q.W / 2, 3 + ah / 2); q.x.rotate(rot || 0); TOPW.sock(q.x, T, e, -d[0] * sp / 2, -d[1] * sp / 2, k); q.x.restore(); q.x.fillStyle = 'rgba(255,255,255,.92)'; q.x.font = 'bold 10px sans-serif'; q.x.textAlign = 'center'; q.x.fillText(ws ? ws + 'm' : '無風', q.W / 2, q.H - 4); }
    function drawMini(w, f) {
      var q = fit(mini), x = q.x, k = Math.min((q.W - 10) / 520, (q.H - 6) / 150), R = 20, a = CRS.M1.x; x.translate(q.W / 2, q.H / 2 - 4 * k); x.scale(k, k); x.rotate(Math.atan(CRS.V.tilt)); x.lineWidth = 1.2 / k; x.strokeStyle = 'rgba(160,215,235,.4)'; x.beginPath(); x.arc(a, 0, R, -Math.PI / 2, Math.PI / 2); x.arc(-a, 0, R, Math.PI / 2, Math.PI * 1.5); x.closePath(); x.stroke();
      x.strokeStyle = 'rgba(255,255,255,.6)'; x.beginPath(); x.moveTo(CRS.lineX(3 + CRS.midZ(CRS.LINE_X)), 3 + CRS.midZ(CRS.LINE_X)); var zs = Math.min(60, CRS.standZ(CRS.LINE_X) - 2); x.lineTo(CRS.lineX(zs), zs); x.stroke(); x.fillStyle = '#ff6a1f'; [a, -a].forEach(function (m) { x.beginPath(); x.arc(m, 0, 1.8 / k, 0, 7); x.fill(); });
      [w.me].concat(w.rivals).filter(function (b) { return b !== f; }).concat(f).forEach(function (b) { var s = b === f; x.fillStyle = TOPV.BOAT[b.fr].bg; x.strokeStyle = s ? '#ffd23f' : 'rgba(0,0,0,.6)'; x.lineWidth = (s ? 2 : 0.8) / k; x.beginPath(); x.arc(b.S.x, b.S.z, (s ? 3.6 : 2.6) / k, 0, 7); x.fill(); x.stroke(); });
    }
    // 大時計：待機位置に入ってから、起こすまで（2D版：起こしたら消す）。1周12秒、目盛りの数字＝スタートまでの秒数
    function bigClock(w, f) {
      var t = STG.clock(w), on = !(o && o.clock === false) && t != null && !PIT.on(f) && f.sg && f.sg.oko == null && !f.sg.over && t < STG.K.LATE; if (clk.hidden === on) clk.hidden = !on; if (!on) return;
      var q = fit(clk), x = q.x; x.translate(q.W / 2, q.H / 2); DIAL.draw(x, Math.max(8, Math.min(q.W, q.H) / 2 - 4), t, { px: 512, a: 0.8, dim: t < -12 });
    }
    return {
      el: hud, band: function () { return hud.getBoundingClientRect().bottom; },
      draw: function (w, f, dt, rot) {   // rot：真上の画の回転。吹き流しを、画の中の風向きと合わせる
        T += dt; a2 += dt; if (f !== me) { me = f; a2 = 9; } bigClock(w, f);
        if (a2 > 1 / 15) { a2 = 0; drawMini(w, f); drawSock(w, rot); }
      }
    };
  }
  return { make: make };
})();
