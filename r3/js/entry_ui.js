// 一人称3D — 進入の画面：出走前に、狙うコースと並び方（スロー・ダッシュ・カド）を選ぶ（98回目）
// ※ 選べるかどうか・どう動くかは lineup.js（LUP.can・choice）。ここはボタンだけ。選んだ形は world.opt.entry。6艇のレースだけに出す
var ENTUI = (function () {
  var box = document.getElementById('enBox'), KEY = 'fpvEntry', st = { c: null, f: 'auto' }, FN = { auto: 'おまかせ', slow: 'スロー', dash: 'ダッシュ', kado: 'カド' };
  try { var j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j) { if (j.c >= 1 && j.c <= 5) st.c = j.c; if (FN[j.f]) st.f = j.f; } } catch (e) {}
  world.opt.entry = st;
  function row(name, list) { return '<div class="tn"><span>' + name + '</span>' + list.map(function (q) { return '<button data-' + q[0] + '="' + q[1] + '"' + (q[3] ? ' class="on"' : '') + (q[4] ? ' disabled' : '') + '>' + q[2] + '</button>'; }).join('') + '</div>'; }
  // いまの選択の説明
  function note(fr, q) {
    if (fr === 1) return '1号艇は1コースを守ります。';
    if (q.f === 'slow' && q.c === 4) return (fr > 4 ? '4コースを狙い、取れたら' : '') + 'スローの4艇目に入ります（4対2）。';
    if ((q.f === 'dash' || q.f === 'kado') && q.c === 3) return (fr > 3 ? '3コースを狙い、取れたら引いて' : fr === 2 ? '内を1艇に譲り、引いて' : '引いて') + '、3コースのカドから行きます（2対4）。';
    if (q.c < fr) return q.c + 'コースを狙います。内の艇より先に着けなければ入れません。早く着くほど、助走は短くなります。';
    return '枠番のコースに入ります（' + (fr <= 3 ? 'スロー' : fr === 4 ? 'ダッシュ・カド' : 'ダッシュ') + '）。';
  }
  function show() {
    if (!world.lu) { box.innerHTML = ''; return; } var fr = world.me.fr, c = st.c && st.c < fr ? st.c : fr, f = LUP.can(fr, c, st.f) ? st.f : 'auto', L = [];
    for (var k = 1; k <= fr; k++) L.push(['c', k, k === fr ? '枠なり' : k, k === c]);
    box.innerHTML = (fr > 1 ? row('コース', L) : '') + (fr > 1 ? row('並び', Object.keys(FN).map(function (k) { return ['f', k, FN[k], k === f, !LUP.can(fr, c, k)]; })) : '') + '<p>' + note(fr, LUP.choice(fr, st)) + '</p>';
  }
  box.addEventListener('click', function (e) {
    var d = e.target.dataset; if (!d || d.c == null && d.f == null || world.go) return; if (d.c != null) st.c = +d.c < world.me.fr ? +d.c : null; else st.f = d.f;
    UTL.save(KEY, st); WLD.setFrame(world, world.me.fr); MOTUI.table();
  });
  return { show: show };
})();
