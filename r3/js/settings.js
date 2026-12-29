// 一人称3D 操作確認 — 設定のタブ（操作・自動運転・並走・艇・記録）
// ※ 画面のファイル（scene〜main）はページ全体で変数を共有し、index.html の順に実行する。phys・autopilot・assist・wake は単独のモジュール（node でも読める）
// ---------- 設定 ----------
function bindRange(id, fmt, set) {
  var el = document.getElementById(id), out = document.getElementById(id + 'V');
  function f() { set(+el.value); out.textContent = fmt(+el.value); }
  el.addEventListener('input', f); f();
}
bindRange('sMax', function (v) { return v + '°'; }, function (v) { P.MOTOR_MAX_DEG = v; drawStick(); });
bindRange('sLin', function (v) { return v + '°'; }, function (v) { P.LIN_DEG = v; drawStick(); });
bindRange('sRate', function (v) { return v + '°/s'; }, function (v) { P.MOTOR_RATE = v; });
bindRange('aLane', function (v) { return v + 'm'; }, function (v) { AP.C.LANE = v; });
bindRange('aTrig', function (v) { return v + '°'; }, function (v) { AP.C.TRIG = v; });
bindRange('aLev', function (v) { return v + '%'; }, function (v) { AP.C.DROP_LEV = v / 100; });
bindRange('aT', function (v) { return v.toFixed(1) + 's'; }, function (v) { AP.C.DROP_T = v; });
bindRange('sDz', function (v) { return v + '%'; }, function (v) { IN.dz = v / 100; });
bindRange('sRel', function (v) { return v.toFixed(1) + '秒'; }, function (v) { IN.relT = v; });
var showVel = true;
document.getElementById('sVel').addEventListener('change', function (e) { showVel = e.target.checked; });
try { var cv0 = JSON.parse(localStorage.getItem('fpvCurve') || 'null'); if (cv0 === '' || SLOW.CV[cv0]) SLOW.K.CV = cv0; } catch (e) {}   // 154回目：スティックの角度→モーター角の形
document.getElementById('sCurve').value = SLOW.K.CV;
document.getElementById('sCurve').addEventListener('change', function (e) { SLOW.K.CV = e.target.value; UTL.save('fpvCurve', SLOW.K.CV); drawStick(); });
// 155回目：レバーを緩めたときの減り方（全艇に同じ。比べるための試作）
//  [まっすぐのとき digC0, 横に滑っているとき digCq]。soft2（157回目）＝曲がりながら緩めたときの抵抗も弱める
var CST = { '': [8.204, 8.204], soft: [1.0, 8.204], soft2: [P.digC0, P.digCq] };   // 170回目から soft2 が標準（phys.js の値そのもの）。端末で選んである人は、その選択のまま
function coastSet(k) { var c = CST[k] || CST['']; P.digC0 = c[0]; P.digCq = c[1]; }
(function () { var el = document.getElementById('sCoast'), k = 'soft2'; try { k = JSON.parse(localStorage.getItem('fpvCoast') || '"soft2"'); } catch (e) {} el.value = CST[k] ? k : 'soft2'; coastSet(el.value); el.addEventListener('change', function () { coastSet(el.value); UTL.save('fpvCoast', el.value); }); })();
document.getElementById('sKnee').value = String(IN.knee);
document.getElementById('sKnee').addEventListener('change', function (e) { IN.knee = +e.target.value; UTL.save('fpvKnee', IN.knee); drawStick(); });   // 77回目：スティックの距離→レバーの形
// 158回目：保持のチェックも端末に残す
// 176回目（の決定 2026-12-29「3Dの方、スティック保持を基本にして」）：3D版だけで開いたときは、保持を標準にする。新しい名前 fpvHold2 で覚えるので、前に外してあった端末でも最初は入る。統合版（R3L）では入れない（link.js が「操作の設定」の値を入れる）
addEventListener('DOMContentLoaded', function () { if (typeof R3L !== 'undefined') return; var v = null; try { v = localStorage.getItem('fpvHold2'); } catch (e) {} document.getElementById('sHold').checked = IN.hold = v !== 'false'; });
document.getElementById('sHold').addEventListener('change', function (e) { IN.hold = e.target.checked; if (!IN.hold && !IN.active) IN.th = IN.r = 0; UTL.save('fpvHold2', IN.hold); });
document.getElementById('sQ').addEventListener('change', function (e) { qMode = e.target.value; if (qMode !== 'auto') applyQ(qMode); else { qAuto.done = false; qAuto.t = 0; qAuto.n = 0; applyQ('mid'); } });
document.getElementById('gear').onclick = function () { document.getElementById('panel').hidden = !document.getElementById('panel').hidden; };
// ---- 艇：枠番・モーター番号 ----
(function () {
  var st = { fr: 4, no: 57 };
  try { var j = JSON.parse(localStorage.getItem('fpvBoat') || 'null'); if (j && FRAMES[j.fr]) st.fr = j.fr; if (j && j.no >= 1 && j.no <= 99) st.no = j.no | 0; } catch (e) {}
  var box = document.getElementById('frBtns'), noIn = document.getElementById('bNo'), btns = [];
  function apply() {
    paintBoat(st.fr, st.no); noIn.value = st.no; MOTUI.setNo(st.no); WLD.setFrame(world, st.fr); rvPaint(); MOTUI.table(); if (rvUI) rvUI.apply();
    btns.forEach(function (b, i) { b.style.outline = (i + 1 === st.fr) ? '3px solid #ffd84a' : 'none'; });
    try { localStorage.setItem('fpvBoat', JSON.stringify(st)); } catch (e) {}
  }
  [1, 2, 3, 4, 5, 6].forEach(function (k) {
    var b = document.createElement('button'); b.textContent = k; var F = FRAMES[k];
    b.style.cssText = 'flex:1;margin:0;padding:7px 0;font-size:15px;font-weight:800;border-radius:6px;border:1px solid #888;outline-offset:1px;background:' + F.main + ';color:' + (k === 1 || k === 5 ? '#111' : '#fff');
    b.addEventListener('click', function () { st.fr = k; apply(); }); box.appendChild(b); btns.push(b);
  });
  noIn.addEventListener('change', function () { var v = Math.round(+noIn.value); if (v >= 1 && v <= 99) st.no = v; apply(); });
  apply();
})();
// ---- 並走：相手の艇（0〜5艇） ----
var rvUI = (function () {
  var nBox = document.getElementById('rvN'), list = document.getElementById('rvList'), nB = [];
  function rows() {
    list.innerHTML = '';
    world.rivals.forEach(function (o, i) {
      var row = document.createElement('div'); row.style.cssText = 'display:flex;gap:5px;align-items:center;margin:4px 0';
      var chip = document.createElement('span'); var F = FRAMES[o.fr]; chip.textContent = o.fr;
      chip.style.cssText = 'flex:0 0 30px;text-align:center;padding:6px 0;font-weight:800;border-radius:6px;border:1px solid #888;background:' + F.main + ';color:' + (o.fr === 1 || o.fr === 5 ? '#111' : '#fff');
      row.appendChild(chip);
      Object.keys(STRAT).forEach(function (k) {
        var b = document.createElement('button'); b.textContent = STRAT[k].name;
        b.style.cssText = 'flex:1;margin:0;padding:7px 0;font-size:13px;font-weight:700;border-radius:6px;border:1px solid #888;outline-offset:1px;background:rgba(255,255,255,.14);color:#fff;outline:' + (RV.st[i] === k ? '3px solid #ffd84a' : 'none');
        b.addEventListener('click', function () { WLD.setStrat(world, i, k); apply(); });
        row.appendChild(b);
      });
      list.appendChild(row);
      // 14回目：性格（慎重・普通・強気）
      var row2 = document.createElement('div'); row2.style.cssText = 'display:flex;gap:5px;align-items:center;margin:0 0 8px 35px';
      PERS.forEach(function (p) {
        var b = document.createElement('button'); b.textContent = p.name;
        b.style.cssText = 'flex:1;margin:0;padding:5px 0;font-size:12px;font-weight:700;border-radius:6px;border:1px solid #666;outline-offset:1px;background:rgba(255,255,255,.08);color:#ddd;outline:' + (persName(RV.pr[i]) === p.name ? '2px solid #9fd6ff' : 'none');
        b.addEventListener('click', function () { SKLUI.fixPers(i, p.v); apply(); });
        row2.appendChild(b);
      });
      list.appendChild(row2);
    });
  }
  function apply() {
    nB.forEach(function (b, k) { b.style.outline = k === RV.n ? '3px solid #ffd84a' : 'none'; });
    document.getElementById('rvWake').checked = RV.wake; document.getElementById('rvHit').checked = RV.hit;
    document.getElementById('rvCap').value = RV.cap; document.getElementById('rvCapV').textContent = RV.cap + '%';
    rows(); rvSave();
  }
  for (var k = 0; k <= RV_MAX; k++) (function (k) {
    var b = document.createElement('button'); b.textContent = k;
    b.style.cssText = 'flex:1;margin:0;padding:7px 0;font-size:15px;font-weight:800;border-radius:6px;border:1px solid #888;outline-offset:1px;background:rgba(255,255,255,.14);color:#fff';
    b.addEventListener('click', function () { MODE.setN(k); apply(); });
    nBox.appendChild(b); nB.push(b);
  })(k);
  document.getElementById('rvWake').addEventListener('change', function (e) { RV.wake = e.target.checked; apply(); });
  document.getElementById('rvCap').addEventListener('input', function (e) { WLD.setCap(world, +e.target.value); apply(); });
  document.getElementById('rvHit').addEventListener('change', function (e) { RV.hit = e.target.checked; apply(); });
  return { apply: apply };
})();
Array.prototype.forEach.call(document.querySelectorAll('#tabs button'), function (b) {
  b.onclick = function () {
    Array.prototype.forEach.call(document.querySelectorAll('#tabs button'), function (x) { x.classList.toggle('on', x === b); document.getElementById(x.dataset.t).hidden = x !== b; });
    document.getElementById('panel').scrollTop = 0; if (b.dataset.t === 'tRv' || b.dataset.t === 'tDev') rvUI.apply();   // 性格はレースごとに引き直すので、開くたびに描き直す
  };
});
document.getElementById('resetBtn').onclick = reset;
var recInfo = document.getElementById('recInfo'), recBox = document.getElementById('recBox');
document.getElementById('copyBtn').onclick = function () { copyBrief(recText(), recInfo, recBox); };
document.getElementById('saveBtn').onclick = function () { saveTrack(recText(), recInfo, recBox); };
document.getElementById('copyRace').onclick = function () { lastRace(copyBrief, recInfo, recBox); };
document.getElementById('saveRace').onclick = function () { lastRace(saveTrack, recInfo, recBox); };

// スティックの目盛り（10°・モーター角）
function drawStick() {
  var svg = document.getElementById('stickSvg'), cx = 120, cy = 120, R = 106;
  var h = '<path d="M' + (cx - R) + ',' + cy + ' A' + R + ',' + R + ' 0 0 1 ' + (cx + R) + ',' + cy + ' Z" fill="rgba(10,25,35,.55)" stroke="rgba(255,255,255,.5)" stroke-width="1.5"/>';
  var rf = R * (1 + IN.full) / 2; // 全開の帯（ここに指があればレバー100%）
  h += '<path d="M' + (cx - rf) + ',' + cy + ' A' + rf + ',' + rf + ' 0 0 1 ' + (cx + rf) + ',' + cy + '" fill="none" stroke="rgba(255,225,74,.2)" stroke-width="' + R * (1 - IN.full) + '"/>';
  [[1, .25], [.66, .18], [.33, .12]].forEach(function (q) { h += '<path d="M' + (cx - R * q[0]) + ',' + cy + ' A' + R * q[0] + ',' + R * q[0] + ' 0 0 1 ' + (cx + R * q[0]) + ',' + cy + '" fill="none" stroke="rgba(255,255,255,' + q[1] + ')"/>'; });
  var cv = !!SLOW.K.CV, L = cv ? SLOW.K.PLAY : P.LIN_DEG, angs = [-90, -75, -60, -45, -30, -L, 0, L, 30, 45, 60, 75, 90].filter(function (a, i, arr) { return arr.indexOf(a) === i; });
  angs.forEach(function (a) {
    var t = a * D, x2 = cx + Math.sin(t) * R, y2 = cy - Math.cos(t) * R, lab = Math.abs(SLOW.hand(PH, a) / D), lin = Math.abs(a) === L;
    h += '<line x1="' + cx + '" y1="' + cy + '" x2="' + x2 + '" y2="' + y2 + '" stroke="rgba(255,255,255,' + (lin ? .6 : .15) + ')" stroke-dasharray="' + (lin ? '4 3' : '') + '"/>';
    if (a && Math.abs(a) !== 90 && !(cv && lin)) h += '<text x="' + (cx + Math.sin(t) * (R - 13)) + '" y="' + (cy - Math.cos(t) * (R - 13) + 3) + '" fill="#ffe680" font-size="10" font-weight="700" text-anchor="middle">' + lab.toFixed(lab < 10 ? 1 : 0) + '</text>';
  });
  h += '<circle cx="' + cx + '" cy="' + cy + '" r="' + (R * IN.dz) + '" fill="rgba(255,255,255,.12)"/>';
  if (IN.knee) h += '<path d="M' + (cx - R * KR) + ',' + cy + ' A' + R * KR + ',' + R * KR + ' 0 0 1 ' + (cx + R * KR) + ',' + cy + '" fill="none" stroke="rgba(255,225,74,.55)"/>';   // 握りの折れ目（距離30%）
  svg.innerHTML = h;
}
