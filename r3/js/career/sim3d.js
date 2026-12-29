// ===== 3D版の走りを描画なしで回す（SIM3） =====
// 使い方は3通り：⓪13d_sim3d.js が、下の並びのファイルとこのファイルを1つにまとめて Worker にする（ふつう。SIM3_PACK が目印） ①このファイルを Worker として開く ②Worker が使えない環境では、画面がふつうの <script> として読む（13d_sim3d.js）
//  走り・レースの数え方・集計は3D版の sim.js・world.js・race.js をそのまま使う。3D版のシミュレーションとのちがいは「級を混ぜる」組み合わせがあることだけ
var SIM3_LIST = ["util.js", "hull.js", "body.js", "env.js", "phys.js", "motor.js", "skill.js", "tune.js", "tech.js", "spin.js", "band.js", "wreck.js", "autopilot.js", "shibori.js", "plan.js", "stick_low.js", "assist.js", "wake.js", "wakemap.js", "barrier.js", "course.js", "lure.js", "start.js", "cruise.js", "foul.js", "resist.js", "lineup.js", "pit.js", "retire.js", "think.js", "sashi1m.js", "turnline.js", "entry.js", "world.js", "race.js", "sim.js"];   // build.py が、3D版の simworker.js と同じ並びを入れる
if (typeof importScripts === 'function' && typeof SIM3_PACK === 'undefined') importScripts.apply(null, SIM3_LIST.map(function (f) { return '../' + f; }));
var SIM3 = (function () {
  // レース番号 no の組み合わせ。戦法・性格・機力・チルトは SIM.setup と同じ。cls が 'mix' なら、選手の級だけを実際の人数の割合で引き直す
  function setup(no, cls) {
    var o = SIM.setup(no), r, i; if (cls !== 'mix') return o;
    r = MOT.rng(no * 5231 + 29); o.ab = []; for (i = 0; i < 6; i++) o.ab.push(SKL.byClass(r, 'mix')); return o;
  }
  function one(no, cls) {
    var w = WLD.make(setup(no, cls)), r = RACE.make(w, { wait: 40 }), o; WLD.setAuto(w, true); WLD.begin(w);
    while (!r.over) { WLD.step(w); RACE.tick(r); }
    o = RACE.result(r); o.no = no; o.cls = w.opt.ab.map(function (a) { return a.cls; }); return o;
  }
  // 集計：表（画面用）と文字（コピー用）。級を混ぜたときは、級ごとの成績も付ける
  function sum(list, cls) {
    var s = SIM.sum(list), fix = function (t) { return cls === 'mix' ? t.replace('A1級どうし', '級を混ぜる').replace('選手は全員A1級（能力の合計400）', '選手の級は実際の人数の割合で抽選') : t; }, T = SIM.table(s), txt = SIM.text(s, ''), C;
    T.forEach(function (t) { t.t = fix(t.t); });
    if (cls === 'mix') {
      C = { t: '級ごと', h: ['級', '艇数', '1着', '3着まで'], r: ['A1', 'A2', 'B1', 'B2'].map(function (c) { var n = 0, a = 0, b = 0; list.forEach(function (r) { r.rows.forEach(function (x) { if (r.cls[x.fr - 1] === c) { n++; if (x.pl === 1) a++; if (x.pl && x.pl <= 3) b++; } }); }); return [c, n, n ? Math.round(a / n * 100) + '%' : '—', n ? Math.round(b / n * 100) + '%' : '—']; }) };
      T.splice(1, 0, C); txt += '\n\n## ' + C.t + '\n' + [C.h].concat(C.r).map(function (r) { return r.join(','); }).join('\n');
    }
    return { n: list.length, cls: cls, ver: SIM.VER, T: T, txt: fix(txt) };
  }
  return { one: one, sum: sum };
})();
if (typeof importScripts === 'function') onmessage = function (e) { var m = e.data; postMessage(m.list ? { sum: SIM3.sum(m.list, m.cls) } : { one: SIM3.one(m.no, m.cls) }); };
