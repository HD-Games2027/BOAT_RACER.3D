// 一人称3D — ピット離れ〜待機位置の画面：いまやること・残り時間・飛ばすボタン・ミニマップの通り道
// ※ 計算は pit.js（PIT）と world.js（WLD.skipPit）。ここは表示とボタンだけ。start_ui.js から arm・draw を呼ぶ
var PITUI = (function () {
  var el = function (id) { return document.getElementById(id); }, TX = { out: 'ピット離れ', buoy: '小回り防止ブイを左に回る', mark: '2マークを左に回る', in: 'コースに入る' }, key = '';
  function arm() { key = ''; el('pitBar').hidden = true; pitRoute(null); }
  function draw() {
    var me = world.me, on = !!race && world.go && PIT.on(me); pitRoute(race && PIT.on(me) && !me.auto ? me : null);
    if (el('pitBar').hidden === on) el('pitBar').hidden = !on; if (!on) return;
    var t = Math.ceil(-STG.clock(world)), k = PIT.stage(me) + t + me.pt.man + me.auto + me.pt.full; if (k === key) return; key = k;
    el('pitMsg').textContent = me.pt.full && !me.auto ? 'ここは埋まっている。空いた所へ' : TX[PIT.stage(me)]; el('pitSub').textContent = 'スタートまで ' + t + '秒・' + (me.pt.man ? '手動' : '自動で移動中');
  }
  // ミニマップ：自分の通り道（残り）
  function mini(mc, X, Y) {
    var b = world.me; if (!race || !PIT.on(b)) return; var P = b.pt.P, first = true; mc.strokeStyle = 'rgba(255,220,70,.9)'; mc.setLineDash([2, 2]); mc.beginPath();
    for (var i = 0; i < P.p.length && P.S[i] < P.sA; i += 4) { if (P.S[i] < b.pt.s) continue; if (first) mc.moveTo(X(P.p[i][0]), Y(P.p[i][1])); else mc.lineTo(X(P.p[i][0]), Y(P.p[i][1])); first = false; }
    mc.stroke(); mc.setLineDash([]);
  }
  el('pitSkip').addEventListener('click', function () { WLD.skipPit(world); trail.length = 0; });
  return { arm: arm, draw: draw, mini: mini };
})();
