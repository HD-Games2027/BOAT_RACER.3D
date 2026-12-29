// 一人称3D — 旋回の向きガイド（33回目t）：艇を真上から見た小さな円。旋回を始めると出て、次の直線を向くと消える
// ※ 画面のファイルはページ全体で変数を共有する（hud.js の後に読む）。計算は turn_calc.js（TGD）。走りには手を出さない
//  ・円の上＝艇首。黄の三角と「2M」＝次の直線の向き。白い扇と針＝いまハンドルを戻したら向く方向。針が三角に届くと緑＋「戻す」
//  ・次のマークが画面に入ったら、その上にも「2M」の札を出す。手動のときだけ
var turnGuide = (function () {
  var TOP = false; // 33回目v：上の丸は出さず、進行方向の円の中に描く（vel_dir.js が fn.st を読む）。true で33回目tの上の丸に戻る
  var g = TGD.make(), R = 37, box = document.createElement('div'), tag = document.createElement('div'), v = new THREE.Vector3(), cls = '', nm = '';
  box.id = 'tgd'; tag.id = 'tgdTag'; box.hidden = tag.hidden = true;
  box.innerHTML = '<svg viewBox="-50 -50 100 100"><circle class="bg" r="46"/><circle class="rim" r="' + R + '"/><path class="fan"/><g class="ndl"><path d="M0 -6L0 -' + R + '"/></g><path class="bt" d="M0 -15C5 -9 6 -4 6 2L6 13L-6 13L-6 2C-6 -4 -5 -9 0 -15Z"/><g class="tg"><path d="M0 -' + (R - 7) + 'L8 -' + (R + 8) + 'L-8 -' + (R + 8) + 'Z"/></g><text class="nm" text-anchor="middle" dominant-baseline="central"></text></svg><b>戻す</b>';
  document.body.appendChild(box); document.body.appendChild(tag);
  var q = function (s) { return box.querySelector(s); }, fan = q('.fan'), ndl = q('.ndl'), tg = q('.tg'), tx = q('.nm');
  function place() { var h = document.getElementById('hud').getBoundingClientRect(); box.style.left = Math.max(innerWidth / 2, box.offsetTop < h.bottom - 24 ? h.right + 47 : 0).toFixed(0) + 'px'; } // レース中は左上の表示が広いので、重ならない所まで右へ
  function hide() { if (!box.hidden || !tag.hidden) { box.hidden = tag.hidden = true; document.body.classList.remove('tgd'); } } // 35回目：33回目vから上の丸（box）はいつも隠れているので、box だけを見ていると札（tag）が消えずに残っていた
  addEventListener('resize', function () { if (!box.hidden) place(); });
  function fn(dt) {
    var b = world.me, S = b.S;
    fn.st = null;
    if (!VIEW.turn || !world.go || b.auto || b.tp || b.cr != null || S.pre || PIT.any(world)) { if (g.on) g = TGD.make(); hide(); return; }
    TGD.step(g, S, Math.max(inThr, 0), lastStick < -12, dt);
    if (COACHV.on()) g.go = false;   // 師匠の印が出ている間は、そちらが戻す時機を示す（「戻す」と二重に出さない）
    fn.st = g.on ? g : null;
    if (!g.on) { hide(); return; }
    if (TOP && box.hidden) { box.hidden = false; document.body.classList.add('tgd'); place(); }
    // 画面の角度：左＋ → 反時計回り
    var a = -g.rem / D, p = -Math.max(-179, Math.min(179, g.pre / D)), pr = p * D, rf = R - 4;
    tg.setAttribute('transform', 'rotate(' + a.toFixed(1) + ')'); ndl.setAttribute('transform', 'rotate(' + p.toFixed(1) + ')');
    fan.setAttribute('d', 'M0 0L0 -' + rf + 'A' + rf + ' ' + rf + ' 0 0 ' + (p > 0 ? 1 : 0) + ' ' + (Math.sin(pr) * rf).toFixed(1) + ' ' + (-Math.cos(pr) * rf).toFixed(1) + 'Z');
    var n = Math.abs(g.tgt) > 1 ? '2M' : '1M'; if (n !== nm) { nm = n; tx.textContent = n; tag.textContent = n; }
    tx.setAttribute('x', (Math.sin(a * D) * 21).toFixed(1)); tx.setAttribute('y', (-Math.cos(a * D) * 21).toFixed(1)); // 三角の内側
    tx.style.opacity = Math.abs(a) < 55 ? 0 : 1; // 針と重なる前寄りでは字を消す
    var c = g.go ? 'go' : g.done ? 'ok' : ''; if (c !== cls) { cls = c; box.className = c; }
    // 次のマークの札
    var m = n === '2M' ? M2 : M1; v.set(m.x, 1.6, m.z).project(camera);
    var vr = document.getElementById('velMark').getBoundingClientRect(), sx = (v.x + 1) / 2 * innerWidth, sy = (1 - v.y) / 2 * innerHeight;
    var on = !(vr.width && Math.abs(sx - vr.left - vr.width / 2) < 50 && sy > vr.top - 10 && sy < vr.bottom + 34) && v.z < 1 && Math.abs(v.x) < 0.94 && Math.abs(v.y) < 0.9 && Math.abs(look) < 0.3; tag.hidden = !on;
    if (on) tag.style.transform = 'translate(' + ((v.x + 1) / 2 * innerWidth).toFixed(0) + 'px,' + ((1 - v.y) / 2 * innerHeight).toFixed(0) + 'px) translate(-50%,-100%)';
  }
  return fn;
})();
