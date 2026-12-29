// 一人称3D 操作確認 — 画面側の状態：世界（world）を1つ持ち、設定の保存・相手の見た目・ボタンをつなぐ
// ※ 画面のファイル（scene〜main）はページ全体で変数を共有し、index.html の順に実行する。計算は world.js（WLD）ほか単独のモジュールにあり、画面側は world を読むだけ
// ---------- 並走の設定（保存と読み込み） ----------
var STRAT = WLD.STRAT, RV_MAX = WLD.RV_MAX, RV_NO = [23, 41, 12, 68, 35]; // RV_NO：相手のモーター番号（レースごとに motor_ui.js が引く）
var PERS = [{ name: '慎重', v: 0.2 }, { name: '普通', v: 0.5 }, { name: '強気', v: 0.8 }];
function persName(v) { return PERS.reduce(function (p, q) { return Math.abs(q.v - v) < Math.abs(p.v - v) ? q : p; }).name; }   // 0〜1 → いちばん近い呼び名
function rvLoad() {
  var o = { st: ['sen', 'sashi', 'makuri', 'sen', 'makuri'], pr: [0.5, 0.5, 0.5, 0.5, 0.5] };
  try {
    var j = JSON.parse(localStorage.getItem('fpvRival') || 'null'); if (!j) return o;
    if (Array.isArray(j.st)) j.st.forEach(function (k, i) { if (STRAT[k] && i < RV_MAX) o.st[i] = k; }); else if (STRAT[j.st]) o.st[0] = j.st;
    if (Array.isArray(j.pr)) j.pr.forEach(function (v, i) { if (typeof v === 'number' && i < RV_MAX) o.pr[i] = Math.max(0, Math.min(1, v)); });
    if (typeof j.wake === 'boolean') o.wake = j.wake; if (typeof j.hit === 'boolean') o.hit = j.hit; if (typeof j.cap === 'number' && !(j.cap === 85 && !j.v)) o.cap = Math.max(60, Math.min(100, j.cap)); // 63回目：初期値を85→90%に変えたので、前の初期値のまま保存されていたら新しい初期値にする
  } catch (e) {}
  return o;
}
var world = WLD.make(rvLoad()), RV = world.opt;
function rvSave() { try { localStorage.setItem('fpvRival', JSON.stringify({ st: RV.st, pr: RV.pr, wake: RV.wake, hit: RV.hit, cap: RV.cap, v: 63 })); } catch (e) {} }
// ---------- 相手の見た目（揺れ AT・しぶき sp・模型 m）：世界の艇とは別に持つ ----------
var RVV = [];
function rvView(i) { var b = world.rivals[i], v = RVV[i]; if (!v || v.b !== b) v = RVV[i] = { b: b, AT: newAT(), sp: { acc: 0 }, m: rvModel(i) }; return v; }
function rvPaint() { world.rivals.forEach(function (b, i) { rvView(i).m.paint(b.fr, RV_NO[i]); }); R3.forEach(function (m, i) { m.g.visible = i < world.rivals.length; }); }
function rvSetN(n) { WLD.setN(world, n); rvPaint(); }
// ---------- 記録・リセット ----------
var trail = []; // ミニマップの自分の航跡
function recClear() { REC.length = 0; recT = 0; }
world.onStart = recClear;
function reset() { recKeep(); recClear(); if (!IN.active) IN.th = IN.r = 0; trail.length = 0; MOTUI.draw(); SKLUI.draw(); ENVUI.draw(); TUNUI.draw(); WLD.reset(world); rvPaint(); MODE.arm(); }
// ---------- 自動運転 ----------
var apBtn = document.getElementById('apBtn'), apTag = document.getElementById('apTag');
function setAuto(on) {
  WLD.setAuto(world, on); apBtn.classList.toggle('on', on); apBtn.textContent = on ? '自動運転を止める' : '自動運転';
  apTag.hidden = !on;
  if (on) { STK.wait = 0; IN.active = false; IN.r = 0; IN.th = 0; }
}
apBtn.addEventListener('click', function () { setAuto(!world.me.auto); });
// ---------- セミアシスト ----------
var asBtn = document.getElementById('asBtn'), sSemi = document.getElementById('sSemi');
function setSemi(on) { AS.C.ON = on; AS.reset(); asBtn.classList.toggle('on', on); asBtn.textContent = on ? 'セミON' : 'セミ'; sSemi.checked = on; }
asBtn.addEventListener('click', function () { setSemi(!AS.C.ON); });
sSemi.addEventListener('change', function (e) { setSemi(e.target.checked); });
