// 一人称3D — 近くの艇を「進行方向」の円の中に出す（NRR、160回目。165回目から標準。設定で切れる）
// ※ 画面のファイルはページ全体で変数を共有する（vel_dir.js・near_draw.js の後に読む）。走りには手を出さない
//  ・真ん中の自分の艇（上が艇首）のまわりに、近くの艇を実際の位置・向き・大きさの比で、艇の形と色だけの半透明で出す。番号は出さない
//  ・近いほど濃い。当たりそうなときは、画面の端の印と同じ決まり（near_draw.js の nearWarn）でフチを赤（自分の不良航法になりそう）か緑に
var NRR = (function () {
  var K = { PX: 7, R: 7, OUT: 1, EDGE: 58, A0: 0.4, A1: 0.85 };   // 1mを何pxで描くか、出すすき間 [m]・消すまでの余裕 [m]、円の中心からの限り [px]（遠くても当たりそうな艇はここに出す）、濃さ
  var H = 'M15 0C9 -5.2 3 -6.6 -3 -6.6L-12 -6.6L-12 6.6L-3 6.6C3 6.6 9 5.2 15 0Z', sc = K.PX * 2.9 / 27;   // 自分の艇と同じ形（長さ27）
  var vm = document.getElementById('velMark'), me = vm.querySelector('.bt'), NS = 'http://www.w3.org/2000/svg', E = [], was = false;
  for (var i = 0; i < 5; i++) { var g = document.createElementNS(NS, 'g'), p = document.createElementNS(NS, 'path'); g.setAttribute('class', 'nr'); p.setAttribute('d', H); g.appendChild(p); me.parentNode.insertBefore(g, me); g.style.display = 'none'; E.push({ g: g, p: p, on: false, fr: 0, rt: 0, bad: false, cl: '', a: 0 }); }
  function mode(on) { if (on === was) return; was = on; me.setAttribute('transform', 'rotate(-90)' + (on ? ' scale(' + sc.toFixed(3) + ')' : '')); if (!on) E.forEach(hide); }
  function hide(e) { if (e.on) { e.on = false; e.g.style.display = 'none'; } }
  // 円が画面に出ていて、設定が入っているときだけ。使えないときは false（near_draw.js が端の印を出す）
  function draw(dt, go) {
    var ok = VIEW.nbr && vm.style.display !== 'none'; mode(ok); if (!ok) return false;
    var S = world.me.S, R = world.rivals, c = Math.cos(S.psi), n = Math.sin(S.psi);
    E.forEach(function (e, i) {
      var o = go && R[i] && !R[i].rt ? R[i] : null; if (!o) return hide(e);
      var O = o.S, h = PH.P.hullC, dx = O.x - S.x + h * (Math.cos(O.psi) - c), dz = O.z - S.z - h * (Math.sin(O.psi) - n), f = dx * c - dz * n, l = -dx * n - dz * c, q = NRC.look(S, O, e.on ? NRC.K.G_OFF : NRC.K.G_ON);
      if (!(q.now < K.R + (e.on ? K.OUT : 0) || q.t < Infinity)) return hide(e);
      var x = -l * K.PX, y = -f * K.PX, d = Math.hypot(x, y), m = d > K.EDGE ? K.EDGE / d : 1, a = K.A0 + (K.A1 - K.A0) * Math.max(0, Math.min(1, (K.R - q.now) / (K.R - 1)));
      if (!e.on) { e.on = true; e.g.style.display = ''; e.a = 0; e.rt = 0; }
      if (e.fr !== o.fr) { e.fr = o.fr; e.p.setAttribute('fill', FRAMES[o.fr].main); }
      var w = nearWarn(S, O, f, l, nearGap(f, l)); if (w) { e.rt -= dt; if (e.rt <= 0) { e.rt = 0.12; e.bad = FOUL.risk(world, 0, i + 1); } } else e.rt = 0;
      var cl = 'nr' + (w ? e.bad ? ' bad' : ' ok' : ''); if (cl !== e.cl) { e.cl = cl; e.g.setAttribute('class', cl); }
      e.a += ((w ? 0.9 : a) - e.a) * Math.min(1, dt * 10); e.g.style.opacity = e.a.toFixed(2);
      e.g.setAttribute('transform', 'translate(' + (x * m).toFixed(1) + ' ' + (y * m).toFixed(1) + ') rotate(' + (-90 - (O.psi - S.psi) / D).toFixed(0) + ') scale(' + sc.toFixed(3) + ')');
    });
    return true;
  }
  return { K: K, draw: draw };
})();
