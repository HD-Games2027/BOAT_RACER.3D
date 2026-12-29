// ===== レースの形（RACE）：周回・順位・ゴール・着順 =====
// 世界（WLD）を見て数えるだけの単独のモジュール（node でも require できる）。動きに手を出すのは「最後の直線」の印と、ゴール後の巡航だけ
// 使い方： var r = RACE.make(w); while (!r.over) { WLD.step(w); RACE.tick(r); } RACE.result(r)
var RACE = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null;
  var _W = rq ? rq('./world.js') : WLD, _C = rq ? rq('./course.js') : CRS, _WR = rq ? rq('./wreck.js') : WRK, _P = (rq ? rq('./phys.js') : PH).P, _SG = rq ? rq('./start.js') : STG, _PT = rq ? rq('./pit.js') : PIT;
  var K = {
    LAPS: 3,
    R0: 12,                       // ターンの進みを距離に直す半径 [m]（順位を比べるためだけの値）
    FIN: 180,                     // ゴールの手前これ以内＝最後の直線（コースを変えない）[m]
    WAIT: 90, TMAX: 300,          // 1着のあと待つ時間・1着が出ないときの打ち切り [s]
    ST_D: 15, ST_T: 5,            // 停滞：ST_T 秒で ST_D m 進めない（止まった・同じ所を回り続けた）
    CAP_T: 2.5,                   // 当たってからこの時間のうちに転覆したら、その当たりのせいとみる（仮） [s]
    CUT_T: 4,                     // 近道をしたあと、この時間のうちに来た所へ戻れば失格にしない [s]
    OV_T: 2, OV_S: 2.9,  // 転覆のあと、避けようのない時間 [s]（気づく約0.5秒＋緩めて毎秒8mの速さの差がなくなる約1.5秒）・並んでいるとみなす前後の差 [m]（艇の長さ）
    OV_L: 1.5, OV_W: 40, // 転覆艇の近くの追い越し：これだけ前へ出たら抜いた [m]・区間の何m手前から知らせるか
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
    var r = { w: w, laps: (o && o.laps) || K.LAPS, wait: (o && o.wait) || K.WAIT, es: [], t0: null, over: false, done: [], order: [], hits: [], marks: [], fouls: [], walls: 0, ov: {} };
    r.es = [w.me].concat(w.rivals).map(function (b) {
      var s = wrap(sAt(b.S.x, b.S.z));
      return { b: b, s: s, p: s, q: s + bow(b.S), at: [], fin: null, dnf: false, dq: '', mp: s, mt: w.t, st: false, stN: 0, stT: 0, z: b.S.z, cut: null, lo: 0 };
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
    e.dq = e.dq || '転'; e.rs = hit && !own ? '外' : '責'; e.wd = e.b.wd = e.capT = w.t;
    r.fouls.forEach(function (f) { obstruct(r, f); });
  }
  // 妨害失格：不良航法（foul.js）で当てた相手が、CAP_T 秒以内に転覆した
  function obstruct(r, f) {
    var a, b; r.es.forEach(function (e) { if (e.b.fr === f.a) a = e; if (e.b.fr === f.b) b = e; });
    if (!a || !b || b.capT == null || b.capT < f.t || b.capT - f.t > K.CAP_T || a.dq) return;
    a.dq = '妨'; a.rs = '責'; b.rs = '外'; f.cap = true;
  }
  // 転覆艇の近くの追い越し（決定：不良航法）。前にいる艇を、転覆艇の手前 WRK.K.Z0〜先 Z1 m の間で OV_L m 以上抜いたら1回。
  //  179回目（ユーザーの指摘 2026-12-29）：転覆した瞬間から取るのをやめた。転覆のあと、避けようのない間（e.ovx）の追い越しは、どの艇も数えない：
  //   ・転覆から OV_T 秒（気づいて緩め、前の艇と速さがそろうまで）・その時にいたターンを回り終えるまで・転覆の時にもう近くにいた艇は、そこを出るまで
  //  並んでいる2艇（前後 OV_S m 以内＝1艇身）は、まだ順番が決まっていないので、どちらが前へ出ても数えない。止まりかけの艇（WRK.K.FU 未満）を抜いた分も数えない
  function zone(r, e, pre) {
    return !e.b.S.cap && e.wd == null && e.fin == null && r.es.some(function (q) { if (!q.b.S.cap) return false; var d = wrap(e.s - wrap(sAt(q.b.S.x, q.b.S.z))); return d > -_WR.K.Z0 - pre && d < _WR.K.Z1; });
  }
  function inTurn(e) { return Math.abs(e.b.S.x) > X1 - 25; }
  function overtake(r) {
    var w = r.w, W = r.es.filter(function (e) { return e.b.S.cap; }); if (!W.length) return;
    var Z = r.es.map(function (e) { return zone(r, e, 0); }), now = W.some(function (e) { return w.t - e.capT < 0.02; });
    r.es.forEach(function (e, i) { if (now) { e.ovx = true; e.ovT = w.t; } else if (e.ovx && w.t - e.ovT > K.OV_T && !Z[i] && !inTurn(e)) e.ovx = false; });
    for (var i = 0; i < Z.length; i++) for (var j = i + 1; j < Z.length; j++) {
      var k = i + '-' + j, d = Z[i] && Z[j] ? wrap(r.es[i].s - r.es[j].s) : null; if (d == null) { delete r.ov[k]; continue; }
      if (Math.abs(d) < K.OV_S && (r.ov[k] == null || r.es[i].ovx || r.es[j].ovx)) { r.ov[k] = 0; continue; }
      var n = d > K.OV_L ? 1 : d < -K.OV_L ? -1 : 0, a = n > 0 ? i : j, b = n > 0 ? j : i; if (!n || r.ov[k] === n) continue;
      if (r.ov[k] && !r.es[a].ovx && r.es[b].b.S.u > _WR.K.FU) { var f = { t: w.t, a: r.es[a].b.fr, b: r.es[b].b.fr, k: '追い越し', ov: true, dv: 0, push: 0, turn: 0 }; w.ev.foul = f; w.ev.foulT = 2.5; if (w.onFoul) w.onFoul(f, a); }
      r.ov[k] = n;
    }
  }
  // 自分に「追い越し禁止」を知らせるか（区間の OV_W m 手前から）
  function caution(r) { return !r.over && zone(r, r.es[0], K.OV_W); }
  // いま何個目のターンか（1〜6。直線は次のターンの番号に −。例 −3＝3個目のターンへ向かう直線）
  function turnNo(e) {
    var u = ((e.p % LEN) + LEN) % LEN, lap = Math.floor(e.p / LEN), half = LEN / 2, inT = inTurn(e);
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
  return { K: K, caution: caution, dqName: dqName, LEN: LEN, sAt: sAt, make: make, tick: tick, place: place, lapOf: lapOf, clock: clock, first: first, stOf: stOf, result: result };
})();
if (typeof module !== 'undefined') module.exports = RACE;
