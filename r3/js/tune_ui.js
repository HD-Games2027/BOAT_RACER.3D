// 一人称3D — チルトとペラの画面：出走前に自分の分を選ぶ・相手の分をレースごとに決める・効きの見込みを出す（62回目）
// ※ 選び方と物理への直し方は tune.js（TUN）。ここは割り当てと表示だけ。motor_ui.js・skill_ui.js のあとに読む
var TUNUI = (function () {
  var el = function (id) { return document.getElementById(id); }, KEY = 'fpvTune', st = { tilt: -0.5, prop: 'bal' }, sd = [], box = el('tnBox');
  try { var j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j) { if (TUN.TILTS.indexOf(j.tilt) >= 0) st.tilt = j.tilt; if (TUN.PNAME[j.prop]) st.prop = j.prop; } } catch (e) {}
  function save() { UTL.save(KEY, st); }
  function draw() { sd = []; for (var i = 0; i < RV_MAX; i++) sd.push(1 + Math.floor(Math.random() * 1e9)); }   // 相手の好みを引き直す（レースをやり直すたび）
  draw();
  world.tuneOf = function (b) { return b.i < 0 ? st : TUN.pick(TUN.rng(sd[b.i]), b.fr, world.opt.env); };   // 枠と風波が決まってから選ぶ
  // 見込み：ホームの最高速 [km/h] と、起こしてからスタートラインまでの時間 [s]
  function calc(tilt, prop) {
    var b = world.me, S = TUN.fit(MOT.fit(PH.make(), TUN.prop(SKL.tune(b.mo, b.ab, b.ab && b.ab.tac), b.ab, prop)), TUN.limit(tilt, world.opt.env)); ENV.apply(S, world.opt.env, 0);
    var T = STG.table(S); return { v: T.U[T.U.length - 1] * 3.6, t: STG.need(T.idle, STG.runOf(b.co, b.sl), S) };
  }
  function sg(x, n) { var t = Math.abs(x).toFixed(n); return +t ? (x < 0 ? '−' : '+') + t : '±0'; }
  function row(name, k, list, now, txt, off) { return '<div class="tn"><span>' + name + '</span>' + list.map(function (v) { return '<button data-' + k + '="' + v + '"' + (v === now ? ' class="on"' : '') + (off && off(v) ? ' disabled' : '') + '>' + txt(v) + '</button>'; }).join('') + '</div>'; }
  function show() {
    if (!world.sg) { box.innerHTML = ''; return; } var env = world.opt.env, t = TUN.limit(st.tilt, env), a = calc(t, st.prop), o = calc(TUN.K.BASE, 'bal'), mot = !!world.me.mo;
    box.innerHTML = row('チルト', 't', TUN.TILTS, t, TUN.deg, function (v) { return TUN.limit(v, env) !== v; }) + (mot ? row('ペラ', 'p', TUN.PROPS, st.prop, function (v) { return TUN.PNAME[v]; }) : '') +
      '<p>ホームの最高速 <b>' + a.v.toFixed(1) + '</b>km/h（' + sg(a.v - o.v, 1) + '）・助走 <b>' + a.t.toFixed(2) + '</b>秒（' + sg(a.t - o.t, 2) + '）<small>かっこ内は −0.5・バランスとの差' + (env && env.stab ? '。安定板のためチルトは0.0まで' : '') + '</small></p>';
  }
  box.addEventListener('click', function (e) {
    var d = e.target.dataset; if (!d || d.t == null && d.p == null || world.go) return; if (d.t != null) st.tilt = +d.t; else st.prop = d.p;
    save(); WLD.setFrame(world, world.me.fr); MOTUI.table();
  });
  return { draw: draw, show: show, text: function (b) { return b.tn ? 'チルト' + TUN.deg(b.tn.tilt) + (b.mo ? '・ペラ' + TUN.PNAME[b.tn.prop] : '') : ''; } };
})();
