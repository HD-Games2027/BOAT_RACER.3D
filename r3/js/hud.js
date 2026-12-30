// 一人称3D 操作確認 — 画面サイズ・ミニマップ・HUD の要素・画質の自動
// ※ 画面のファイル（scene〜main）はページ全体で変数を共有し、index.html の順に実行する。phys・autopilot・assist・wake は単独のモジュール（node でも読める）
// ---------- 画面サイズ ----------
function resize() {
  var w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  var hf = 95 * D; // 横の視野を約95°に
  var vf = 2 * Math.atan(Math.tan(hf / 2) / camera.aspect) / D;
  camera.fov = Math.max(50, Math.min(100, vf)); camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// ---------- ミニマップ ----------
var mini = document.getElementById('mini'), mc = mini.getContext('2d');
function drawMini() {
  var S = world.me.S;
  var w = mini.width, h = mini.height, sc = w / 520;
  mc.clearRect(0, 0, w, h);
  mc.fillStyle = 'rgba(16,50,64,.72)'; mc.fillRect(0, 0, w, h);
  function X(x) { return w / 2 + x * sc; } function Y(z) { return h / 2 + (z - (-8)) * sc; }
  mc.save(); if (CRS.V.tilt) { mc.translate(X(0), Y(0)); mc.rotate(Math.atan(CRS.V.tilt)); mc.translate(-X(0), -Y(0)); }   // 変形コース：スタンドを真横に置く
  mc.fillStyle = '#556'; mc.save(); mc.translate(X(0), Y(CRS.standZ(0) + 4)); mc.rotate(-Math.atan(CRS.V.tilt)); mc.fillRect(-260 * sc, 0, 520 * sc, 4); mc.restore();
  mc.strokeStyle = 'rgba(255,255,255,.35)'; mc.setLineDash([3, 3]); mc.beginPath(); CRS.SEGS.forEach(function (g) { CRS.midPts(g).forEach(function (x, i) { mc[i ? 'lineTo' : 'moveTo'](X(x), Y(CRS.midZ(x))); }); }); mc.stroke(); mc.setLineDash([]); // 小回り防止の帯（切れ目＝スタートの通り道）
  mc.fillStyle = '#ff7a2a'; mc.fillRect(X(CRS.BUOY_X) - 1.5, Y(0) - 1.5, 3, 3); // 小回り防止ブイ
  mc.fillStyle = 'rgba(255,255,255,.6)'; mc.save(); mc.transform(1, 0, CRS.V.tilt, 1, X(CRS.LINE_X) - CRS.V.tilt * Y(0), 0); mc.fillRect(-1, Y(CRS.midZ(CRS.LINE_X)), 2, (CRS.standZ(CRS.LINE_X) - CRS.midZ(CRS.LINE_X)) * sc); mc.restore(); // スタート・ゴールライン
  mc.strokeStyle = 'rgba(255,255,255,.7)'; mc.lineWidth = 1; mc.beginPath();
  trail.forEach(function (p, i) { if (i) mc.lineTo(X(p[0]), Y(p[1])); else mc.moveTo(X(p[0]), Y(p[1])); }); mc.stroke();
  [M1, M2].forEach(function (m) { mc.fillStyle = '#ff7a2a'; mc.beginPath(); mc.arc(X(m.x), Y(m.z), 3.2, 0, 7); mc.fill(); });
  mc.fillStyle = '#fff'; mc.font = '9px sans-serif'; mc.fillText('1M', X(M1.x) - 6, Y(M1.z) - 6); mc.fillText('2M', X(M2.x) - 6, Y(M2.z) - 6);
  PITUI.mini(mc, X, Y);
  world.rivals.forEach(function (o) {
    mc.save(); mc.translate(X(o.S.x), Y(o.S.z)); mc.rotate(-o.S.psi);
    mc.fillStyle = FRAMES[o.fr].main; mc.strokeStyle = o.fr === 2 ? '#fff' : '#111'; mc.lineWidth = 1;
    mc.beginPath(); mc.moveTo(7, 0); mc.lineTo(-5, -4); mc.lineTo(-5, 4); mc.closePath(); mc.fill(); mc.stroke(); mc.restore();
  });
  mc.save(); mc.translate(X(S.x), Y(S.z)); mc.rotate(-S.psi);
  mc.fillStyle = '#ffe14a'; mc.beginPath(); mc.moveTo(7, 0); mc.lineTo(-5, -4); mc.lineTo(-5, 4); mc.closePath(); mc.fill();
  // 視線
  if (Math.abs(look) > 0.05) { mc.rotate(look * 135 * D); mc.strokeStyle = 'rgba(255,225,74,.8)'; mc.beginPath(); mc.moveTo(0, 0); mc.lineTo(16, 0); mc.stroke(); }
  mc.restore(); mc.restore();
}

// ---------- 表示 ----------
// 53回目：選手の体の位置（前後 xr・左右 yr、cm）
function bodyText(S) { var f = Math.round((S.xr || 0) * 100), l = Math.round((S.yr || 0) * 100), t = []; if (Math.abs(f) > 1) t.push((f < 0 ? '後' : '前') + Math.abs(f)); if (Math.abs(l) > 1) t.push((l > 0 ? '左' : '右') + Math.abs(l)); return t.length ? t.join('・') + 'cm' : '中央'; }
var hud = { sp: document.getElementById('hSp'), mo: document.getElementById('hMo'), lv: document.getElementById('hLv'), R: document.getElementById('hR'), b: document.getElementById('hB'), g: document.getElementById('hG'), bd: document.getElementById('hBody'), hd: document.getElementById('hHd'), lap: document.getElementById('hLap'), rv: document.getElementById('hRv') };
var evTag = document.getElementById('evTag');
var thBar = document.getElementById('thBar');

// ---------- 画質の自動 ----------
var qAuto = { done: false, t: 0, n: 0, skip: 1.0 };
function autoQ(dt) {
  if (qMode !== 'auto' || qAuto.done) return;
  qAuto.t += dt; if (qAuto.t < qAuto.skip) return;
  qAuto.n++;
  if (qAuto.t > qAuto.skip + 3) {
    var fps = qAuto.n / 3; qAuto.done = true;
    if (fps > 56 && qNow === 'mid') applyQ('high');
    else if (fps < 40 && qNow === 'mid') applyQ('low');
    else applyQ(qNow);
  }
}

// ---------- 引き波の影響で画面の縁を光らせる（12回目） ----------
// 影響の強さ e＝max(そのエリアの強度 I, 波を横切った一撃 vent)。無色 → 黄 → オレンジ → 赤 を無段階で（色相 60°→0°）
var wkGlowEl = document.getElementById('wkGlow'), wkGlowE = 0, wkGlowKey = '';
function wakeGlow(S, dt) {
  var e = RV.wake ? Math.max(S.wvI || 0, S.wvVent || 0) : 0;
  wkGlowE += (e - wkGlowE) * Math.min(1, dt / (e > wkGlowE ? 0.05 : 0.25)); // 光るのは速く、消えるのはゆっくり（ちらつき防止）
  var x = Math.max(0, Math.min(1, wkGlowE));
  var a = x < 0.02 ? 0 : Math.min(1, (x - 0.02) / 0.28);      // 0.02 で光り始め、0.3 でいっぱい
  a = a * a * (3 - 2 * a) * 0.7;
  var hue = 60 * Math.pow(1 - x, 0.8);                          // 弱い＝黄 60°、中＝オレンジ 30°前後、強い＝赤 0°
  var key = a < 0.01 ? 'none' : 'inset 0 0 ' + Math.round(10 + 10 * x) + 'px ' + Math.round(1 + 3 * x) + 'px hsla(' /* 33回目b：細く薄く（揺れと合わせて伝える。近くの艇はマークで出す） */ + hue.toFixed(0) + ',100%,50%,' + a.toFixed(2) + ')';
  if (key !== wkGlowKey) { wkGlowKey = key; wkGlowEl.style.boxShadow = key; }
}
