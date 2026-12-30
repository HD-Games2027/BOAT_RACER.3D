// 一人称3D — 3D版だけで開いたときの「場」の選択（142回目）：9つの場の景色とスタンド、その場の昼の太陽の向き、早瀬の川の流れを、出走前の画面で選んで試し走りできる
// 統合版（R3L がある）では、場は番組が決めて渡すので、何も作らず何も変えない。並び・方位・流れは統合版の 02_venue.js（VN.LIST）と同じ
var VPICK = (function () {
  // [名前, 特徴, スタンドの向く方位 °, 川の流れ m/s（＋＝1マークへ）, 時間帯の番号（env_ui.js の SN。夕凪だけナイター）, コースの形（course.js の setVenue。なければ今までのコース）]
  var L = [['薄暮', '1マークの振り', 75, 0, 0, { name: '薄暮', tilt: 0.0917, stand: 37, bank: 70.5, bend: 5.2, lane: 0 }], ['早瀬', '川・流れあり', 330, 0.3], ['落陽', '海', 270, 0, 0, null, { a: 135, T: 2.5, p: [[5, 0.7], [10, 0.3]] }], ['潮騒', '港', 0, 0, 0, null, { a: 180, T: 2.5, p: [[5, 0.6], [10, 0.27], [15, 0.13]] }], ['疾風', '山のふもと', 225], ['夕凪', 'ナイター', 180, 0, 5], ['蒼天', '1マークが遠い', 100, 0, 0, { name: '蒼天', tilt: -0.0917, stand: 93.5, bank: 64.5, bend: -14.67, lane: 14.67 }], ['水鏡', '湖', 45], ['残照', '城下町', 150]];
  var KEY = 'fpvVenue', DAY = { day: 110, hour: 14 }, cur = -1, sel = null;   // DAY：「昼」を選んでいるときの日（1月1日から数えて）と時刻
  function put(i) { var q = L[i], o = world.opt; cur = q ? i : -1; o.look = q ? i : null; o.flow = q && q[3] || 0; o.venue = q && q[5] || null; o.sea = q && q[6] || null; day(); }
  // その場の「昼」の太陽。季節（月）を選んでいれば、その月のまん中の日の高さになる（日付の数え方は統合版の 02_venue.js と同じ）
  function day() { var q = L[cur], m = world.opt.month; world.opt.day = q ? { head: (q[2] + 90) % 360, day: m ? Math.round((m - 0.5) * 30.4) : DAY.day, hour: DAY.hour } : null; }
  // 選んだとき：走り出す前なら艇を並べ直して（流れは艇の状態に入る）、すぐ景色に出す
  function pick(i) {
    var a = L[cur] && L[cur][4] || 0, b = L[i] && L[i][4] || 0; put(i); UTL.save(KEY, cur); if (a !== b) ENVUI.setSun(b); else ENVUI.sun();
    if (!world.go) { ENVUI.draw(); WLD.setFrame(world, world.me.fr); ENVUI.show(); MOTUI.table(); }
  }
  addEventListener('load', function () {
    if (typeof R3L !== 'undefined') return; document.body.classList.add('vp');
    var d = document.createElement('label'); d.id = 'vnBox'; d.innerHTML = '場<select aria-label="レース場"><option value="-1">いつもの景色</option>' + L.map(function (q, i) { return '<option value="' + i + '">' + q[0] + '（' + q[1] + '）</option>'; }).join('') + '</select>';
    document.getElementById('stGo').insertBefore(d, document.getElementById('envLine')); sel = d.querySelector('select'); sel.addEventListener('change', function () { pick(+sel.value); });
    var j = -1; try { j = JSON.parse(localStorage.getItem(KEY) || '-1'); } catch (e) {} if (L[j]) { put(j); sel.value = j; ENVUI.sun(); if (!world.go) { ENVUI.draw(); WLD.setFrame(world, world.me.fr); ENVUI.show(); } }
  });
  return { L: L, pick: pick, day: day };
})();
