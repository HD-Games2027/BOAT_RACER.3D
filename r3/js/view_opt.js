// 一人称3D 操作確認 — 見た目の設定（近くの艇マーク・旋回の向きガイド・引き波の揺れ・左上の開発用の数字）。端末に覚えておく
// nbr（165回目、の決定 2026-12-29）：近くの艇を、進行方向の円の中に出す。前のお試しの値（ring）は読まない
var VIEW = { near: true, nbr: true, turn: true, dev: false, shake: !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) };
// 76回目：左上の枠に何を出すか。ふだんは順位と周回だけ。VIEWHUD.speed(true) の間は速度も出す（旋回の練習など。端末には覚えない）
var VIEWHUD = (function () {
  var box = document.getElementById('hud'), spd = false;
  function apply() { box.classList.toggle('dev', VIEW.dev); box.classList.toggle('spd', spd); }
  return { apply: apply, speed: function (on) { spd = !!on; apply(); }, on: function () { return spd; } };
})();
(function () {
  try { var j = JSON.parse(localStorage.getItem('fpvView') || 'null'); if (j) for (var k in VIEW) if (typeof j[k] === 'boolean') VIEW[k] = j[k]; } catch (e) {}
  [['vNear', 'near'], ['vRing', 'nbr'], ['vTurn', 'turn'], ['vShake', 'shake'], ['vDev', 'dev']].forEach(function (a) {
    var el = document.getElementById(a[0]); el.checked = VIEW[a[1]];
    el.addEventListener('change', function () { VIEW[a[1]] = el.checked; try { localStorage.setItem('fpvView', JSON.stringify(VIEW)); } catch (e) {} VIEWHUD.apply(); });
  });
  VIEWHUD.apply();
})();
