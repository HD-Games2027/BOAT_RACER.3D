// 一人称3D — 進行方向の印の中（33回目u〜x、37回目で向きを変更）
// ※ 画面のファイルはページ全体で変数を共有する（main.js が毎コマ velDir(S) を呼ぶ）。走りには手を出さない
//  ・37回目：白い艇はいつも上向き（艇首＝画面の上）。円の外の「1M」「2M」の札と目盛りが、艇の向きに合わせて回る
//    札の位置＝コースの1M側（+x）・2M側（−x）が艇から見てどちらか。次に向かうマークの札を黄色
//  ・円の位置そのものが、いま実際に進んでいる方向
//  ・旋回中（turnGuide.st がある間）：もう戻してよいと緑の輪＋「戻す」
var velDir = (function () {
  var RT = 50, RS = 35, RK0 = 29, RK1 = 37; // 札の半径・目盛りの内外・体力の弧の半径（viewBox の単位＝px、円の半径30）
  var vm = document.getElementById('velMark');
  vm.insertAdjacentHTML('afterbegin', '<svg viewBox="-30 -30 60 60"><g class="st" transform="rotate(-90)">' + ['s0', 's1', 's2'].map(function (k) { return '<circle class="' + k + '" r="' + RS + '" pathLength="100"/>'; }).join('') + '</g><path class="tk m2"/><path class="tk m1"/>' +
    '<text class="lb m2" text-anchor="middle" dominant-baseline="central">2M</text><text class="lb m1" text-anchor="middle" dominant-baseline="central">1M</text>' +
    '<g class="bt" transform="rotate(-90)"><path d="M15 0C9 -5.2 3 -6.6 -3 -6.6L-12 -6.6L-12 6.6L-3 6.6C3 6.6 9 5.2 15 0Z"/></g><text class="au" text-anchor="middle" dominant-baseline="central">AUTO</text></svg><b>戻す</b>');
  var q = function (s) { return vm.querySelector(s); }, t1 = q('path.m1'), t2 = q('path.m2'), l1 = q('text.m1'), l2 = q('text.m2'), nx = -1, cl = '', s0 = q('.s0'), s1 = q('.s1'), s2 = q('.s2'), sg = q('.st'), sv = '';
  // 55回目i：体力。円の外側の弧（1周＝100。真上から時計回り）。10ごとに切れ目＝技1回分。暗い所は使った分。技1回分を切ったら赤
  function stam(b) {
    var k = b.sk ? b.sk.stam.toFixed(1) + '/' + b.ab.stam : ''; if (k === sv) return; sv = k; sg.style.display = k ? '' : 'none'; if (!k) return;
    var a = Math.max(0, b.sk.stam), m = b.ab.stam; s0.setAttribute('stroke-dasharray', m + ' 200'); s1.setAttribute('stroke-dasharray', a.toFixed(1) + ' 200'); s1.style.display = a > 0 ? '' : 'none'; for (var d = '', i = 0; i < m; i += 10) d += '1.2 ' + (i + 10 < m ? '8.8 ' : '200'); s2.setAttribute('stroke-dasharray', d);
    sg.classList.toggle('low', a < TEC.K.COST);
  }
  function put(tk, lb, a) { // a：画面の角度（ラジアン、0＝右、時計回りが正）
    var c = Math.cos(a), s = Math.sin(a);
    tk.setAttribute('d', 'M' + (c * RK0).toFixed(1) + ' ' + (s * RK0).toFixed(1) + 'L' + (c * RK1).toFixed(1) + ' ' + (s * RK1).toFixed(1));
    lb.setAttribute('x', (c * RT).toFixed(1)); lb.setAttribute('y', (s * RT).toFixed(1));
  }
  return function (S) {
    stam(world.me);
    // コースの +x（1M側）は、艇首（画面の上＝−90°）から psi だけ時計回りの位置。左回り（psi が増える）で札は時計回りに回る
    var a1 = S.psi - Math.PI / 2;
    put(t1, l1, a1); put(t2, l2, a1 + Math.PI);
    var g = turnGuide.st;
    var c = WLD.driven(world.me) ? 'auto' : g ? (g.go ? 'tg go' : g.done ? 'tg ok' : 'tg') : ''; if (c !== 'auto' && TECUI.reserved()) c += ' rsv';
    if (!world.me.auto && world.me.cr == null && world.me.wd == null && TEC.soon(world.me, world.t)) c += ' fast';   // 55回目g：入る直前・戻る直前は早い点滅
      // 55回目e：自動が動かしている間は、円の中で AUTO を点滅。55回目f：技の予約中（rsv）は円を黄色に
    if (c !== cl) { cl = c; vm.className = c; }
    var n = Math.abs(TGD.target(S)) > 1 ? 2 : 1;
    if (n !== nx) { nx = n; [t2, l2].forEach(function (e) { e.classList.toggle('on', n === 2); }); [t1, l1].forEach(function (e) { e.classList.toggle('on', n === 1); }); }
  };
})();
