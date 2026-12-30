// ===== レースの形（RACE）：周回・順位・ゴール・着順 =====
// 世界（WLD）を見て数えるだけの単独のモジュール（node でも require できる）。動きに手を出すのは「最後の直線」の印と、ゴール後の巡航だけ
// 使い方： var r = RACE.make(w); while (!r.over) { WLD.step(w); RACE.tick(r); } RACE.result(r)
var RACE = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null;
  var _W = rq ? rq('./world.js') : WLD, _C = rq ? rq('./course.js') : CRS, _WR = rq ? rq('./wreck.js') : WRK, _BD = rq ? rq('./band.js') : BAND, _P = (rq ? rq('./phys.js') : PH).P, _SG = rq ? rq('./start.js') : STG, _PT = rq ? rq('./pit.js') : PIT;
  var K = {
    LAPS: 3,
    R0: 12,                       // ターンの進みを距離に直す半径 [m]（順位を比べるためだけの値）
    FIN: 180,                     // ゴールの手前これ以内＝最後の直線（コースを変えない）[m]
    WAIT: 90, TMAX: 300,          // 1着のあと待つ時間・1着が出ないときの打ち切り [s]
    ST_D: 15, ST_T: 5,            // 停滞：ST_T 秒で ST_D m 進めない（止まった・同じ所を回り続けた）
    CAP_T: 2.5,                   // 当たってからこの時間のうちに転覆したら、その当たりのせいとみる（仮） [s]
    CUT_T: 4,                     // 近道をしたあと、この時間のうちに来た所へ戻れば失格にしない [s]
    OV_S: 2.9, OV_B: 170, ON: 60,  // 並んでいるとみなす前後の差（艇の長さ）・赤い線を見せ始める距離・効き始めの距離 [m]
    OV_L: 2.9, OV_W: 40, // 転覆艇の近くの追い越し：これだけ前へ出たら抜いた [m]・区間の何m手前から知らせるか
    GAP: 0.8                      // 同じ相手との接触は、これだけ離れたら別の1回と数える [s]
  };
  var X1 = _C.M1.x, X2 = _C.M2.x, LX = _C.LINE_X, LEN = _C.LEN, wrap = _C.lapWrap;
  // コース上の進み：ゴールラインからの距離 [m]（1周＝LEN）。直線は x、ターンはマークを中心に回った角度×R0
  function sAt(x, z) {
    if (x > X1) return X1 - LX + K.R0 * Math.atan2(x - X1, z);
    if (x < X2) return (X1 - LX) + Math.PI * K.R0 + (X1 - X2) + K.R0 * Math.atan2(X2 - x, -z);
    return z >= 0 ? _C.V.tilt ? x - LX - _C.V.tilt * z * Math.max(0, Math.min(1, (X1 - x) / (X1 - LX), (x - X2) / 80)) : x - LX : (X1 - LX) + Math.PI * K.R0 + (X1 - x);
  }
  function bow(S) { return (_P.hullC + 1.5) * Math.cos(S.psi); } // 切っ先が重心より前に出ている分（ラインは切っ先で判定）
  function make(w, o) {
    [w.me].concat(w.rivals).forEach(function (b) { b.slow = 0; });
    var r = { w: w, laps: (o && o.laps) || K.LAPS, wait: (o && o.wait) || K.WAIT, es: [], t0: null, over: false, done: [], order: [], hits: [], marks: [], fouls: [], walls: 0, ov: {} };
    r.es = [w.me].concat(w.rivals).map(function (b) {
      var s = wrap(sAt(b.S.x, b.S.z));
      return { b: b, s: s, p: s, q: s + bow(b.S), at: [], fin: null, dnf: false, dq: '', mp: s, mt: w.t, st: false, stN: 0, stT: 0, z: b.S.z, cut: null, lo: 0, go: {}, on: {} };
    });
    r.order = r.es.slice(); var last = {};
    function once(key) { var ok = !(w.t - last[key] < K.GAP); last[key] = w.t; return ok; }
    w.onHit = function (i, j, J) { if (!r.over && once(i + '-' + j)) r.hits.push({ t: w.t, a: r.es[i].b.fr, b: r.es[j].b.fr, turn: turnNo(r.es[i]), J: J }); };
    w.onFoul = function (f, i) { if (!r.over) { f.turn = turnNo(r.es[i]); r.fouls.push(f); obstruct(r, f); } }; // 不良航法（foul.js）
    w.onMark = function (b) { if (!r.over && once('m' + b.fr)) r.marks.push({ t: w.t, a: b.fr }); };
    w.onWall = function (b) { if (!r.over && once('w' + b.fr)) r.walls++; };
    return r;
  }
  // 88回目：マークを回らない近道（短絡）。1マークと2マークの間で中央の線（z＝0）を越えて、進みが先へ飛んだら近道（小回り防止ブイの横は、ピットを出るために40m開いている）
  //  飛んだ分は進みに数えない。そのまま次の直線を走り出すか、CUT_T 秒たったら失格（公式の失格の内容「周回の誤認」）。押し出されたときなど、来た所へ戻れば取り消し
  //  d＝このコマの進み [m]。戻り値＝数えてよい進み。e.cut＝近道の途中 { g 飛んだ分, t 時刻 }、e.lo＝逆向きに越えて後ろへ飛んだ分（同じ所を戻るだけなら近道ではない）
  function cutCheck(r, e, d) {
    var S = e.b.S, z0 = e.z; e.z = S.z; if (!e.at.length || e.fin != null || e.wd != null) return d;
    if ((z0 >= 0) !== (S.z >= 0)) {
      if (S.x <= X2 || S.x >= X1) { e.lo = 0; if (e.cut) { d += e.cut.g; e.cut = null; } }              // マークの外を通った
      else if (d < 0) { if (e.cut) { d += e.cut.g; e.cut = null; } else e.lo += d; }                     // 来た所へ戻った／後ろへ飛んだ
      else if (e.lo < 0) e.lo = 0;                                                                       // 後ろへ飛んだ所から戻った
      else { e.cut = { g: d, t: r.w.t }; d = 0; }
    }
    if (e.cut && (r.w.t - e.cut.t > K.CUT_T || Math.abs(S.z) > 2 && Math.cos(S.psi) * (S.z > 0 ? 1 : -1) > 0.5)) { e.dq = '失'; e.cut = null; }
    return d;
  }
  // 転覆：失格。艇は水面に残る（world.js）。e.rs＝責任：'外'＝ほかの艇に当てられた、'責'＝自分（接触なし・自分がしかけた当たり）
  function capsize(r, e) {
    var w = r.w, S = e.b.S, me = e.b.fr, hit = w.t - S.ctT < K.CAP_T, own = false;
    r.fouls.forEach(function (f) { if (w.t - f.t < K.CAP_T) { if (f.a === me) own = true; else if (f.b === me) hit = true; } });
    e.dq = e.dq || '転'; e.rs = hit && !own ? '外' : '責'; e.wd = e.b.wd = e.capT = w.t; mark(r, e);
    r.fouls.forEach(function (f) { obstruct(r, f); });
  }
  // 妨害失格：不良航法（foul.js）で当てた相手が、CAP_T 秒以内に転覆した
  function obstruct(r, f) {
    var a, b; r.es.forEach(function (e) { if (e.b.fr === f.a) a = e; if (e.b.fr === f.b) b = e; });
    if (!a || !b || b.capT == null || b.capT < f.t || b.capT - f.t > K.CAP_T || a.dq) return;
    a.dq = '妨'; a.rs = '責'; b.rs = '外'; f.cap = true;
  }
  // 事故のときの決まり（182回目、ユーザー決定 2026-12-29）：転覆艇の近く（手前 WRK.K.Z0〜先 Z1 m）での追い越しと、通る帯（band.js）からのはみ出しは不良航法。どの艇も同じ
  //  効き始めは「次のターンから」：転覆したターンを出た所（直線で転覆したら、次のターンの入口）を過ぎた艇から。それまでは、避けて通るだけで何も取らない
  //  並んでいる2艇（前後 OV_S m 以内＝1艇身）は、まだ順番が決まっていないので、どちらが前へ出ても数えない。止まりかけの艇（WRK.K.FU 未満）を抜いた分も数えない
  var T1 = X1 - LX - 25, T1o = X1 - LX + Math.PI * K.R0 + 25, T2 = T1o + X1 - X2 - 50, T2o = T2 + 50 + Math.PI * K.R0;   // ターンの入口・出口の進み（マークの25m手前・先）
  function startS(s) { s = ((s % LEN) + LEN) % LEN; var o2 = T2o - LEN; return s < T1 ? (s < o2 ? o2 : T1) : s < T1o ? T1o : s < T2 ? T2 : s < T2o ? T2o : T1; }
  function mark(r, q) { q.ws = wrap(sAt(q.b.S.x, q.b.S.z)); var g = startS(q.ws); r.es.forEach(function (e) { e.go[q.b.fr] = e.p + Math.max(0, wrap(g - e.s)); }); }   // 転覆した時に1回：各艇が、どの進みから効くか
  function live(e, q) { return !!(q.b.S.cap && e.on[q.b.fr]); }
  function turnOn(e, q) { if (!e.on[q.b.fr] && e.go[q.b.fr] != null && e.p >= e.go[q.b.fr] && dsOf(e, q) < -K.ON) e.on[q.b.fr] = true; }   // go を過ぎて、次に転覆艇が前（ON m より先）に来た時から効く
  function dsOf(e, q) { return wrap(e.s - wrap(sAt(q.b.S.x, q.b.S.z))); }
  function racing(e) { return !e.b.S.cap && e.wd == null && e.fin == null; }
  function zone(r, e, pre) { return racing(e) && r.es.some(function (q) { if (!live(e, q)) return false; var d = dsOf(e, q); return d > -_WR.K.Z0 - pre && d < _WR.K.Z1; }); }
  function flag(r, f, i) { var w = r.w; w.ev.foul = f; w.ev.foulT = 2.5; if (w.onFoul) w.onFoul(f, i); }
  function overtake(r) {
    var w = r.w, W = r.es.filter(function (e) { return e.b.S.cap; }); if (!W.length) return;
    var Z = r.es.map(function (e) { return zone(r, e, 0); });
    r.es.forEach(function (e, i) { W.forEach(function (q) { turnOn(e, q); }); e.b.A.wkz = racing(e) && W.some(function (q) { return live(e, q); }); e.b.slow = 0; if (racing(e)) W.forEach(function (q) { if (live(e, q)) e.b.slow = Math.max(e.b.slow, _BD.slow(_BD.of(q.b.S.x, q.b.S.z), dsOf(e, q))); }); band(r, e, i, W); });
    for (var i = 0; i < Z.length; i++) for (var j = i + 1; j < Z.length; j++) {
      var k = i + '-' + j, d = Z[i] && Z[j] ? wrap(r.es[i].s - r.es[j].s) : null; if (d == null) { delete r.ov[k]; continue; }
      if (Math.abs(d) < K.OV_S && !r.ov[k]) continue;
      var n = d > K.OV_L ? 1 : d < -K.OV_L ? -1 : 0, a = n > 0 ? i : j, b = n > 0 ? j : i; if (!n || r.ov[k] === n) continue;
      if (r.ov[k] && r.es[b].b.S.u > _WR.K.FU) flag(r, { t: w.t, a: r.es[a].b.fr, b: r.es[b].b.fr, k: '追い越し', ov: true, dv: 0, push: 0, turn: 0 }, a);
      r.ov[k] = n;
    }
  }
  // 帯からのはみ出し：効いている区間で TOL m を超えて T 秒続いたら1回（そこを出るまで）
  function band(r, e, i, W) {
    var w = r.w, B = _BD.K, S = e.b.S, o = 0, c = false, x = null;
    if (racing(e)) W.forEach(function (q) { if (!live(e, q)) return; var ds = dsOf(e, q); var bw = _BD.of(q.b.S.x, q.b.S.z); if (!_BD.core(bw, ds)) return; c = true; var v = _BD.out(bw, ds, _BD.dOf(S.x, S.z)); if (v > o) { o = v; x = q; } });
    e.bo = o; if (!c) { e.bT = 0; e.bF = false; return; }
    e.bT = o > B.TOL && !(w.t - S.ctT < B.PUSH) ? (e.bT || 0) + _W.H : 0;
    if (e.bT > B.T && !e.bF) { e.bF = true; flag(r, { t: w.t, a: e.b.fr, b: x.b.fr, k: '赤い線を越えた', ov: true, bd: true, dv: 0, push: 0, turn: 0 }, i); }
  }
  // まだ効いていない転覆艇が前の OV_W＋40 m 以内にあるか（いつもどおり回って、避けて通るだけ）
  function ahead(r) { var e = r.es[0]; return !r.over && racing(e) && r.es.some(function (q) { if (!q.b.S.cap || live(e, q)) return false; var d = dsOf(e, q); return d > -K.OV_W - _WR.K.Z0 && d < 0; }); }
  // 自分がいま見る帯：前の OV_B m 以内にある、効いている転覆艇。{ q 転覆艇, ds 自分から見た位置, w 帯の決め方 }。なければ null
  function bandOf(r, e) {
    var b = null; if (r.over || !racing(e)) return null;
    r.es.forEach(function (q) { if (!live(e, q)) return; var ds = dsOf(e, q); if (ds > -K.OV_B && ds < _BD.K.C1 && (!b || ds < b.ds)) b = { q: q, ds: ds, w: _BD.of(q.b.S.x, q.b.S.z) }; }); return b;
  }
  // いま何個目のターンか（1〜6。直線は次のターンの番号に −。例 −3＝3個目のターンへ向かう直線）
  function turnNo(e) {
    var u = ((e.p % LEN) + LEN) % LEN, lap = Math.floor(e.p / LEN), half = LEN / 2, inT = Math.abs(e.b.S.x) > X1 - 25;
    var m = inT ? (e.b.S.x > 0 ? 1 : 2) : u < X1 - LX ? 1 : u < X1 - LX + half ? 2 : 3;
    return (inT ? 1 : -1) * Math.max(1, lap * 2 + m);
  }
  function lapOf(r, e) { return Math.max(1, Math.min(r.laps, Math.floor(e.q / LEN) + 1)); }
  function tick(r) {
    if (r.over) return; var w = r.w, i, e, goal = r.laps * LEN;
    if (w.sg && !r.es.some(function (e) { return e.at.length; })) r.t0 = w.sg.t0; // 時計の0＝大時計の0秒（横一線のときは、先頭の切っ先がラインを越えた時）
    var pre = w.sg && !(w.t > r.t0 && r.t0 != null);
    for (i = 0; i < r.es.length; i++) {
      e = r.es[i]; var S = e.b.S, s = sAt(S.x, S.z), q0 = e.q;
      if (_PT.on(e.b)) { e.p = e.s = wrap(s); e.q = Math.min(e.p + bow(S), -1); e.mp = e.p; e.mt = w.t; e.z = S.z; continue; } // コースに入るまで（待機行動）は数えない
      e.p += cutCheck(r, e, wrap(s - e.s)); e.s = s; e.q = e.p + bow(S);
      if (e.fin != null) continue;
      if (S.cap && e.wd == null) capsize(r, e);
      if (e.dq && e.wd == null) { e.wd = w.t; _W.withdraw(w, e.b); } // 72回目（ユーザー決定）：F・L（88回目：近道も）になったら、その場で競走から外す（前は1周1Mを回ったあと）
      if (e.wd != null) continue;
      var next = e.at.length * LEN; // 次に越えるライン（0＝スタート）
      if (e.q >= next && e.q > q0) {
        var t = w.t - _W.H * Math.min(1, (e.q - next) / (e.q - q0)); e.at.push(t);   // 越えた瞬間（コマの間は直線で補う）
        if (r.t0 == null) r.t0 = t;
        if (w.sg && !next && t < r.t0) e.dq = 'F';                                    // フライング：0秒より前に越えた
        if (next >= goal) { e.fin = t; e.b.A.fin = false; r.done.push(e); _W.cruise(w, e.b); if (r.onFin) r.onFin(e); continue; }
      }
      if (w.sg && !e.at.length && r.t0 != null && w.t - r.t0 > _SG.K.LATE) e.dq = 'L'; // 出遅れ
      e.b.A.fin = e.p > goal - K.FIN;
      if (e.p > e.mp + K.ST_D || !w.go || pre) { e.mp = Math.max(e.p, w.go && !pre ? e.mp : e.p); e.mt = w.t; e.st = false; }
      else if (w.t - e.mt > K.ST_T) { if (!e.st) { e.st = true; e.stN++; } e.stT += _W.H; }
    }
    overtake(r);
    r.done.sort(function (a, b) { return a.fin - b.fin; });
    r.order.sort(function (a, b) { return !a.dq !== !b.dq ? (a.dq ? 1 : -1) : a.fin != null && b.fin != null ? a.fin - b.fin : a.fin != null ? -1 : b.fin != null ? 1 : b.q - a.q; });
    if (r.onTick) r.onTick();   // リプレイの記録（replay_rec.js。読むだけ）
    var w1 = first(r), lim = w1 ? w1.fin + r.wait : (r.t0 == null ? Infinity : r.t0 + K.TMAX);
    var nw = 0; for (i = 0; i < r.es.length; i++) if (r.es[i].wd != null && r.es[i].fin == null) nw++;
    if (r.done.length + nw === r.es.length || w.t > lim) { r.es.forEach(function (e) { e.dnf = e.fin == null; }); r.over = true; if (r.onOver) r.onOver(r); }
  }
  function first(r) { for (var i = 0; i < r.done.length; i++) if (!r.done[i].dq) return r.done[i]; return null; } // 1着（失格を除く）
  function stOf(r, e) { return r.w.sg && e.at.length && r.t0 != null ? e.at[0] - r.t0 : null; }                 // ST [s]
  function place(r, b) { for (var i = 0; i < r.order.length; i++) if (r.order[i].b === b) return i + 1; return 0; }
  function clock(r) { var f = r.es[0].fin; return r.t0 == null ? 0 : Math.max(0, (f != null ? f : r.w.t) - r.t0); } // 画面の時計（自分がゴールしたら止まる）
  // 結果（保存・集計用のふつうのデータ）。time＝時計の0からゴールまで、laps＝1周ごとの時間
  function result(r) {
    return {
      rows: r.order.map(function (e, i) {
        var l = []; for (var k = 1; k < e.at.length; k++) l.push(e.at[k] - e.at[k - 1]);
        return { pl: e.dnf || e.dq ? 0 : i + 1, dq: e.dq, rs: e.rs || '', sT: stOf(r, e), fr: e.b.fr, co: e.b.co, st: e.b.A.cfg ? e.b.A.cfg.ST1 || e.b.A.cfg.ST : null, tn: e.b.tn ? [e.b.tn.tilt, e.b.tn.prop] : null, mo: e.b.mo ? [e.b.mo.burst, e.b.mo.start, e.b.mo.power] : null, ab: e.b.ab ? [e.b.ab.start, e.b.ab.stam, e.b.ab.turn, e.b.ab.prop, e.b.ab.maint] : null, me: e.b === r.w.me, time: e.fin == null ? null : e.fin - r.t0, laps: l, stN: e.stN, stT: e.stT };
      }), hits: r.hits, marks: r.marks, fouls: r.fouls, walls: r.walls
    };
  }
  function dqName(q) { return q === '転' ? '転覆' : q === '妨' ? '妨害' : q; }
  return { K: K, ahead: ahead, bandOf: bandOf, dqName: dqName, LEN: LEN, sAt: sAt, make: make, tick: tick, place: place, lapOf: lapOf, clock: clock, first: first, stOf: stOf, result: result };
})();
if (typeof module !== 'undefined') module.exports = RACE;
