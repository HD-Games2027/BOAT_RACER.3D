// ===== 年間キャリアと3D版のレースのつなぎ（CRB） =====
// 画面・保存に依存しない単独のモジュール（node でも動く）。物理には手を出さない：入口で条件を渡し、レース中は読むだけ、出口で結果を2D版と同じ形にする
//  入口 put(w,q)     … 出走表の条件（画面側の js/ui/13c_race3d.js の pack が作る）を世界に入れる
//  途中 watch(r)     … 決まり手を決めるための記録（1マークをどちら側から回ったか・直線の先頭）。RACE.tick のあとに毎コマ呼ぶ
//  出口 res(r,wt,ids) … 着順・F/L・ST・残り体力・タイム・決まり手・不良航法・失格の責任。成績への反映は画面側（13c の fill → 各モードの record）
var CRB = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, B = '../';
  var _R = rq ? rq(B + 'race.js') : RACE, _C = rq ? rq(B + 'course.js') : CRS;
  var K = {
    BACK: 200,          // 1周1Mのあと、向こう側の直線をここまで来たときの先頭で決まり手を分ける [m]（2Mの約100m手前）
    NEAR: 2.5           // 1Mの真横を通った時刻の差がこれより大きい艇は、まくった・差した相手に数えない [s]
  };
  // 画面の world にレースの条件 q（{ ids, nos, opt }）を入れる。motOf・abOf・tuneOf（自分で抽選する関数）は、渡した値を返すものに差し替える
  function put(w, q) {
    var k; for (k in q.opt) w.opt[k] = q.opt[k];
    w.motOf = function (b) { return w.opt.mot[b.fr - 1] || null; }; w.abOf = function (b) { return w.opt.ab[b.fr - 1] || null; }; w.tuneOf = function (b) { return w.opt.tune[b.fr - 1]; };
  }
  // ---------- レース中の記録 ----------
  function watch(r) {
    var X = _C.M1.x, P0 = X - _C.LINE_X, A = P0 + Math.PI * _R.K.R0 / 2, BK = P0 + Math.PI * _R.K.R0 + K.BACK, m = r.es.map(function () { return { p: null, t1: null, z1: 0, t2: null, stam: null }; });
    return { m: m, tick: function () {
      r.es.forEach(function (e, i) {
        var q = m[i]; if (e.dq || e.wd != null) return;
        if (q.t1 == null && e.p >= A && e.p < A + 60) { q.t1 = r.w.t; q.z1 = Math.hypot(e.b.S.x - X, e.b.S.z); }   // 1Mの真横：ブイからの距離
        if (q.t2 == null && e.p >= BK && e.p < BK + 200) q.t2 = r.w.t;
        if (e.fin == null && e.b.sk) q.stam = e.b.sk.stam;
      });
    } };
  }
  // 決まり手（1着の艇）：公式の分け方に合わせ、枠番ではなくコース（b.co）で見る。1周1Mで先頭に立ったなら 逃げ・差し・まくり・まくり差し、そのあとなら抜き、前の艇のF・L・欠場で繰り上がったら恵まれ
  function kim(r, wt) {
    var w1 = _R.first(r); if (!w1) return 'レース不成立';
    var i1 = r.es.indexOf(w1), q1 = wt.m[i1], lead = null, bad = r.es.some(function (e) { return e.b.co < w1.b.co && e.dq; });
    wt.m.forEach(function (q, i) { if (q.t2 != null && (lead == null || q.t2 < wt.m[lead].t2)) lead = i; });
    if (lead !== i1) return lead != null && r.es[lead].fin == null ? '恵まれ' : '抜き';
    if (w1.b.co === 1) return '逃げ';
    var out = 0, ins = 0;
    r.es.forEach(function (e, i) { var q = wt.m[i]; if (e.b.co >= w1.b.co || q.t1 == null || Math.abs(q.t1 - q1.t1) > K.NEAR) return; if (q1.z1 > q.z1) out++; else ins++; });
    if (!out && !ins) return bad ? '恵まれ' : 'まくり';
    return !ins ? 'まくり' : !out ? '差し' : 'まくり差し';
  }
  // ---------- 結果 ----------
  function r2(x) { return Math.round(x * 100) / 100; }
  // 返す形は2D版の race.res と同じ { order 着順の選手番号, flags 選手番号→F・L・失（マークを回らない近道）・不, kim, stam, st }。time（秒）と foul（不良航法の回数）は3D版で増えた分
  //  不＝完走できなかった、転＝転覆、妨＝妨害失格（rs＝責任。'責' 自分・'外' ほかの艇に当てられた）（2D版の「欠」は出走回数にも入らないので使わない。出走1回・0点になる）
  function res(r, wt, ids) {
    var o = { order: [], flags: {}, kim: kim(r, wt), stam: {}, st: {}, time: {}, foul: {}, co: {}, rs: {} };
    _R.result(r).rows.forEach(function (x) {
      var id = ids[x.fr - 1], i = r.es.findIndex(function (e) { return e.b.fr === x.fr; }), s = wt.m[i].stam;
      o.co[id] = x.co; if (x.dq) { o.flags[id] = x.dq; if (x.rs) o.rs[id] = x.rs; } else if (x.time == null) o.flags[id] = '不'; else { o.order.push(id); o.time[id] = r2(x.time); }
      if (s != null) o.stam[id] = Math.round(s * 10) / 10; if (x.sT != null) o.st[id] = r2(x.sT);
    });
    r.fouls.forEach(function (f) { var id = ids[f.a - 1]; o.foul[id] = (o.foul[id] || 0) + 1; if (f.ov) (o.ov = o.ov || {})[id] = (o.ov[id] || 0) | (f.bd ? 2 : 1); }); return o;
  }
  return { put: put, watch: watch, res: res };
})();
if (typeof module !== 'undefined') module.exports = CRB;
