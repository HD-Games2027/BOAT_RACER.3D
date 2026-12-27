// ===== リプレイの記録（RPR）：1レースの全艇の動きを、0.1秒ごとに残す =====
// 画面に依存しない単独のモジュール（node でも動く）。走りには手を出さず、読むだけ。乱数も使わない
// 使い方： race.onTick = RPR.watch(race).tick; レースのあと data() が、再生（replay.js）と振り返り（review.js）の材料になる
//  data() ＝ { v, dt, n コマ数, t0 最初のコマの大時計の秒, me 自分の枠, laps, env, wake, venue, flow 川の流れ, bs 艇（枠番・コース・ST・ゴール・失格・動き f）, hits, marks, fouls }
//  時刻はどれも大時計の秒（0＝スタート）。そのまま postMessage で渡せる形（関数を持たない）
var RPR = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, _R = rq ? rq('./race.js') : RACE;
  var K = { DT: 0.1, PRE: 14 };   // 記録の刻み [s]・スタートの何秒前から残すか（6コースの起こしが約12秒前）
  // 1艇1コマの項目。p＝コース上の進み（race.js と同じ）、st＝体力、vent＝引き波で噛んだ量・sv＝切りすぎで噛んだ量・cap＝泡の中の推力、bar＝帯へのめり込み、fl＝1 転覆（16 右へ返った）・2 競走から外れた・4 自動運転・8 技ターン
  var F = ['x', 'z', 'psi', 'u', 'v', 'r', 'dig', 'side', 'delta', 'thr', 'xr', 'yr', 'st', 'vent', 'sv', 'cap', 'bar', 'p', 'fl'], NF = F.length, I = {};
  F.forEach(function (k, i) { I[k] = i; });
  function watch(r) {
    var w = r.w, buf = r.es.map(function () { return []; }), next = null, t0 = null;
    function row(e) {
      var b = e.b, S = b.S;
      return [S.x, S.z, S.psi, S.u, S.v, S.r, S.dig || 0, S.side || 0, S.delta, S.thr, S.xr || 0, S.yr || 0, b.sk ? b.sk.stam : -1, S.wvVent || 0, S.sv || 0, S.wvCapNow == null ? 1 : S.wvCapNow, S.bar || 0, e.p, (S.cap ? S.cap < 0 ? 17 : 1 : 0) + (b.rt ? 2 : 0) + (b.auto ? 4 : 0) + (b.tp ? 8 : 0)];
    }
    function tick() {
      if (!w.sg || w.sg.t0 == null) return; var t = w.t - w.sg.t0;
      if (t < -K.PRE || next != null && t < next - 1e-6) return; if (next == null) { t0 = next = t; } next += K.DT;
      r.es.forEach(function (e, i) { buf[i].push.apply(buf[i], row(e)); });
    }
    function data() {
      if (!buf[0].length) return null; var z = w.sg.t0, at = function (t) { return t == null ? null : t - z; };
      return { v: 1, dt: K.DT, n: buf[0].length / NF, t0: t0, me: w.me.fr, laps: r.laps, env: w.opt.env, wake: !!w.opt.wake, venue: w.opt.venue || null, flow: w.opt.flow || 0,
        bs: r.es.map(function (e, i) { return { fr: e.b.fr, co: e.b.co, st: _R.stOf(r, e), oko: e.b.sg ? e.b.sg.oko : null, at: e.at.map(at), fin: at(e.fin), dq: e.dq, rs: e.rs || '', out: at(e.wd), cap: at(e.capT), stam: e.b.ab ? e.b.ab.stam : null, f: new Float32Array(buf[i]) }; }),
        hits: r.hits.map(function (h) { return { t: at(h.t), a: h.a, b: h.b, J: h.J }; }), marks: r.marks.map(function (h) { return { t: at(h.t), a: h.a }; }), fouls: r.fouls.map(function (f) { return { t: at(f.t), a: f.a, b: f.b, k: f.k, ov: !!f.ov }; }) };
    }
    return { tick: tick, data: data };
  }
  // 時刻 t の値をコマの間で補って、入れ物 o に入れる（項目名どおり）。fl は前のコマの値
  function at(D, i, t, o) {
    var f = D.bs[i].f, q = Math.max(0, Math.min(D.n - 1, (t - D.t0) / D.dt)), a = Math.min(D.n - 2, Math.floor(q)), k = q - a, j; if (D.n < 2) a = k = 0;
    for (j = 0; j < NF; j++) { var u = f[a * NF + j], v = D.n < 2 ? u : f[(a + 1) * NF + j]; if (j === I.psi) v = u + Math.atan2(Math.sin(v - u), Math.cos(v - u)); o[F[j]] = j === I.fl ? (k > 0.999 ? v : u) : u + (v - u) * k; }
    return o;
  }
  function get(D, i, n, k) { return D.bs[i].f[n * NF + I[k]]; }   // n コマ目の項目 k
  return { K: K, F: F, watch: watch, at: at, get: get };
})();
if (typeof module !== 'undefined') module.exports = RPR;
