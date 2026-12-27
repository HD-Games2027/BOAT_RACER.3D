// 一人称3D — ピット離れ〜待機位置の画面：いまやること・残り時間・飛ばすボタン・ミニマップの通り道
// ※ 計算は pit.js（PIT）と world.js（WLD.skipPit）。ここは表示とボタンだけ。start_ui.js から arm・draw を呼ぶ
var PITUI = (function () {
  var el = function (id) { return document.getElementById(id); }, TX = { out: 'ピット離れ', buoy: '小回り防止ブイを左に回る', mark: '2マークを左に回る', in: 'コースに入る' }, key = '', fan = 0, tryN = 0;
  function arm() { key = ''; fan = tryN = 0; VSND.introStop(); el('pitBar').hidden = true; pitRoute(null); }
  function draw() {
    if (race && world.go) fanfare(); var me = world.me, on = !!race && world.go && PIT.on(me); pitRoute(race && PIT.on(me) && !me.auto ? me : null);
    if (el('pitBar').hidden === on) el('pitBar').hidden = !on; if (!on) return;
    var t = Math.ceil(-STG.clock(world)), k = PIT.stage(me) + t + me.pt.man + me.auto + me.pt.full; if (k === key) return; key = k;
    el('pitMsg').textContent = me.pt.full && !me.auto ? 'ここは埋まっている。空いた所へ' : TX[PIT.stage(me)]; el('pitSub').textContent = 'スタートまで ' + t + '秒・' + (me.pt.man ? '手動' : '自動で移動中');
  }
  // 優勝戦の入場のファンファーレ（victory_snd.js）：world.opt.fanf＝'G3'・'G2'・'G1'・'SG' のとき、ピット離れと同時に1回。渡さなければ鳴らない
  //  148回目（ユーザーの希望 2026-12-27）：待機位置から始めたときも鳴らし、途中で飛ばしても鳴りやまない。飛ばしたあと、最初の艇の起こしまで15秒あるので（start.js の SKIP）、いちばん長いSG（約10秒）もその前に終わる
  //  押した直後は端末の音の準備が終わっていないことがあるので、120コマ（約2秒）までは待つ。準備できなければ（音量0も）鳴らさない
  function fanfare() { if (fan || !world.opt.fanf) return; if (++tryN < 60 && ENTS.wait(world.opt.fanf)) return; if (tryN > 120 || VSND.intro(world.opt.fanf)) fan = 1; }
  setInterval(function () { if (world.opt.fanf && !world.go) ENTS.prep(world.opt.fanf); }, 500);   // 出走前に曲を計算しておく（149回目）
  // ミニマップ：自分の通り道（残り）
  function mini(mc, X, Y) {
    var b = world.me; if (!race || !PIT.on(b)) return; var P = b.pt.P, first = true; mc.strokeStyle = 'rgba(255,220,70,.9)'; mc.setLineDash([2, 2]); mc.beginPath();
    for (var i = 0; i < P.p.length && P.S[i] < P.sA; i += 4) { if (P.S[i] < b.pt.s) continue; if (first) mc.moveTo(X(P.p[i][0]), Y(P.p[i][1])); else mc.lineTo(X(P.p[i][0]), Y(P.p[i][1])); first = false; }
    mc.stroke(); mc.setLineDash([]);
  }
  el('pitSkip').addEventListener('click', function () { WLD.skipPit(world); trail.length = 0; });
  return { arm: arm, draw: draw, mini: mini };
})();
