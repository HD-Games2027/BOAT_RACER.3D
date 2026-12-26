// ===== 不良航法の判定（FOUL） 33回目j・33回目s =====
// 画面に依存しない単独のモジュール（node・Worker でも動く）。走りには手を出さない。world.js から before → hit → after を毎コマ呼ぶ
//  考え方（33回目r・s・ユーザー決定）：優先は前の艇だけ。当てて大きな不利を与えたときだけ、次の2つを不良航法にする
//   ① 後ろの艇が、前の艇に突っ込んだ（追突・突っ込み）　② 前の艇が横へ寄って、後ろの艇の頭に当てた（切り込み）
//  ・並んで（前後の差 LEAD m 未満）当たったのは競り合い。当たらずに前へ入る・狭める・引き波にはめるのも反則にしない
//  ・ターン中（|x| が TX より外）は、前の艇が後ろの艇を叩いても反則にしない（33回目z・ユーザー決定）。前の艇が急に切って失速したところへ後ろが当たったときも後ろのせいにしない
//  ③（36回目・ユーザー決定）壁へのぶつけ：当てて、相手を帯・マーク・スタンドへ押しつけた。前後・並び・ターン中を問わない。押した側＝相手へ近づく速さが大きいほう
//    「当たらなかったら」の分身（同じ操作・壁の当たりも入れる）より WD m 以上深く壁に入ったら反則
//  ・相手の不利：「当たらなかったら」の分身を、同じ操作・同じ引き波で同時に走らせ、1秒以内の差で測る（引き波・自分のターン・自分で落とした分は、分身も同じだけ落ちるので入らない）
var FOUL = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null;
  var _PH = rq ? rq('./phys.js') : PH, _C = rq ? rq('./course.js') : CRS, D = Math.PI / 180;
  var K = {
    T: 1,                    // 当たってからこの秒数の間の差を見る [s]
    DV: 10 / 3.6,            // 大きな減速 [m/s]（10km/h。仮定）
    PUSH: 3.5, TURN: 35,     // 弾き飛ばされた：横へのずれ [m]（89回目：2.5→3.5。追突で前へ押された分も入るため）・向きの変わり [°]（仮定）
    SIDE: 0.8, MORE: 1,      // 横へ寄せていたとみなす速さ [m/s]・相手よりこれだけ多く寄せていれば、そちらから寄ってきたとみなす
    TAU: 0.3,                // 横へ寄せる速さのならし [s]（当たった後の動きは入れない）
    LEAD: 1.5,               // 前後の差がこれ以上なら「前の艇・後ろの艇」、未満なら並び [m]（plan.js の FR_L と同じ）
    CLOSE: 0.5, ASL: 1.1,    // 後ろの艇が前後に近づく速さ [m/s]・横のずれがこれ以内なら「追突」、それより横なら「突っ込み」[m]
    TX: 110, R_L: 25, R_R: 10, R_T: 0.5, R_ON: 15, // ターン中の「急に切った」：回っている途中（R_ON °/s 超）から、R_T 秒前の回頭・マークを回る分より R_L °/s 以上速く左へ／右へ R_R °/s 以上（1艇だけの普通の旋回での急増は最大22°/s）
    GAP: 1.5,                // 同じ相手への反則は、これだけ離れたら別の1回。続けて当たったら、最初の見方のまま [s]
    WP_V: 0.3, WD: 0.2,      // 36回目：押した側とみなす近づく速さの差 [m/s]・分身より深く壁に入ったら反則とするめり込みの差 [m]
    AHEAD: 0.8, WARN: 0.8    // 予告：何秒先までに当たるか [s]・不利がしきい値のこの割合を超えそうなら反則の予告
  };
  var frame = _C.along;   // コースに沿った向き（course.js）
  var UT = rq ? rq('./util.js') : UTL, velX = UT.velX, velZ = UT.velZ, copy = UT.copyNum;
  function cx(S) { return S.x + Math.cos(S.psi) * _PH.P.hullC; }  // 艇体の中央
  function cz(S) { return S.z - Math.sin(S.psi) * _PH.P.hullC; }
  function out(S) { var f = frame(cx(S), cz(S)); return velX(S) * f.nx + velZ(S) * f.nz; } // 外へ動く速さ
  // 2艇の位置関係（a から見た b）：s＝b が前なら＋、n＝b が外なら＋、cl＝前後に近づく速さ
  function rel(a, b) {
    var ax = cx(a), az = cz(a), bx = cx(b), bz = cz(b), f = frame((ax + bx) / 2, (az + bz) / 2), dx = bx - ax, dz = bz - az;
    var s = dx * f.tx + dz * f.tz, va = velX(a) * f.tx + velZ(a) * f.tz, vb = velX(b) * f.tx + velZ(b) * f.tz;
    return { s: s, n: dx * f.nx + dz * f.nz, va: va, vb: vb };
  }
  // 前の艇 f が、後ろの艇 o の側へ急に切ったか。直線ではいつも true（横へ寄っていれば②）。r0＝R_T 秒前の回頭 [rad/s]
  function swerve(f, o, r0) {
    if (Math.abs(f.x) < K.TX) return true;
    if (-(o.x - f.x) * Math.sin(f.psi) - (o.z - f.z) * Math.cos(f.psi) < 0) return -f.r > K.R_R * D; // 相手が右（外）
    var m = f.x > 0 ? _C.M1 : _C.M2, nat = Math.hypot(f.u, f.v) / Math.max(8, Math.hypot(f.x - m.x, f.z - m.z));
    return r0 > K.R_ON * D && f.r - Math.max(r0, nat) > K.R_L * D;
  }
  // しかけた艇：1＝a、-1＝b、0＝なし（競り合い）。oa・ob＝それぞれが外へ動いていた速さ、ra・rb＝R_T 秒前の回頭
  function blame(a, b, oa, ob, ra, rb) {
    var q = rel(a, b); if (Math.abs(q.s) < K.LEAD) return 0;
    var rear = q.s > 0 ? 1 : -1, sg = q.n >= 0 ? 1 : -1, pa = oa * sg, pb = -ob * sg; // pa・pb：相手のほうへ横に寄せていた速さ
    var vr = rear > 0 ? pa : pb, vf = rear > 0 ? pb : pa, close = (q.va - q.vb) * rear;
    if (vf > K.SIDE && vf - vr > K.MORE) { var fb = rear > 0 ? b : a; if (Math.abs(fb.x) >= K.TX) return 0; return (rear > 0 ? swerve(b, a, rb) : swerve(a, b, ra)) ? -rear : 0; } // 前の艇が寄ってきた。33回目z：ターン中に前の艇が後ろの艇を叩くのは反則にしない
    var f = rear > 0 ? b : a; if (Math.abs(f.x) >= K.TX && swerve(f, rear > 0 ? a : b, rear > 0 ? rb : ra)) return 0; // ターン中、前の艇が急に切って失速したところへ当たった：後ろの艇のせいにしない
    return close > K.CLOSE || vr > K.SIDE && vr - vf > K.MORE ? rear : 0;
  }
  function kindOf(a, b, f) { var q = rel(a, b); return q.s > 0 !== f > 0 ? '切り込み' : Math.abs(q.n) <= K.ASL ? '追突' : '突っ込み'; }
  // 当たりの見方：GAP 秒以内に続けて当たったら、最初の見方のまま
  function judge(w, i, j, A, B, oa, ob, t) { var o = w.fl.bl[i + '-' + j]; return o && t - o.t < K.GAP ? o.f : blame(A, B, oa, ob, r0(w, i), r0(w, j)); }
  function r0(w, i) { var h = w.fl.all[i].rh; return h && h.length ? h[0] : 0; }
  // 分身 g と比べた不利
  function harm(S, g, h) {
    h.dv = Math.max(h.dv, Math.hypot(g.u, g.v) - Math.hypot(S.u, S.v));
    var f = frame(cx(g), cz(g)); h.push = Math.max(h.push, Math.abs((S.x - g.x) * f.nx + (S.z - g.z) * f.nz));
    h.turn = Math.max(h.turn, Math.abs(S.psi - g.psi) / D); return h;
  }
  function size(h) { return Math.max(h.dv / K.DV, h.push / K.PUSH, h.turn / K.TURN); }

  function reset(w) { w.fl = { watch: [], wall: [], pre: [], bl: {}, last: {} }; }
  function list(w) { return w.fl.all = [w.me].concat(w.rivals); }
  // 当たりの計算の前：全艇の状態をとっておく（分身の始まり）と、横へ寄せる速さのならし
  function before(w, h) {
    var st = w.fl; if (!st) { reset(w); st = w.fl; }
    var all = list(w);
    for (var i = 0; i < all.length; i++) {
      var b = all[i], S = b.S, p = st.pre[i] || (st.pre[i] = {}); p.x = S.x; p.z = S.z; p.u = S.u; p.v = S.v; p.r = S.r; p.p = S.p;
      if (b.fo == null || !(w.t - b.foT < 0.1 && w.t >= b.foT)) b.fo = out(S); else if (!(w.t - b.hitT < 0.3 && w.t >= b.hitT)) b.fo += (out(S) - b.fo) * Math.min(1, h / K.TAU);
      if (!b.rh || !(w.t - b.rhT < 0.3 && w.t >= b.rhT)) { b.rh = [S.r]; b.rhT = w.t; } else if (w.t - b.rhT >= 0.1) { b.rh.push(S.r); b.rhT = w.t; if (b.rh.length > K.R_T * 10) b.rh.shift(); } // 0.1秒ごとの回頭
      b.foT = w.t;
    }
  }
  function busy(st, i, j) { return st.watch.some(function (q) { return q.i === i && q.j === j || q.i === j && q.j === i; }); }
  function add(w, i, j, kind, J) { // i＝しかけた艇、j＝相手
    var st = w.fl, g = copy(st.all[j].S), p = st.pre[j]; for (var k in p) g[k] = p[k];
    st.watch.push({ i: i, j: j, kind: kind, t: w.t, g: g, h: { dv: 0, push: 0, turn: 0 }, J: J, oth: 0 });
  }
  function was(st, i) { var p = st.pre[i], S = st.all[i].S; return { x: p.x, z: p.z, u: p.u, v: p.v, r: p.r, psi: S.psi }; }
  // 当たった（i < j、J＝撃力）
  function hit(w, i, j, J) {
    var st = w.fl, a = st.all[i], b = st.all[j]; a.hitT = b.hitT = w.t;
    [st.watch, st.wall].forEach(function (L) { L.forEach(function (q) { var me = q.i === i && q.j === j || q.i === j && q.j === i; if (me) q.J += J; else if (q.j === i || q.j === j) q.oth += J; }); });
    if (a.cr != null || b.cr != null || a.S.cap || b.S.cap || J < 5) return;   // 転覆した艇との当たりは数えない
    wallWatch(w, i, j, J);
    if (busy(st, i, j)) return;
    var A = was(st, i), B = was(st, j), f = judge(w, i, j, A, B, a.fo, b.fo, w.t); st.bl[i + '-' + j] = { f: f, t: w.t }; // 当たる直前の位置と速さで見る
    if (f) add(w, f > 0 ? i : j, f > 0 ? j : i, kindOf(A, B, f), J);
  }
  // 36回目：③ 壁へのぶつけ。当たる直前の速さで、どちらが相手へ寄っていったか（1＝i、−1＝j、0＝同じくらい）
  function pusher(A, B) {
    var dx = cx(B) - cx(A), dz = cz(B) - cz(A), d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d;
    var ca = velX(A) * nx + velZ(A) * nz, cb = -(velX(B) * nx + velZ(B) * nz);
    return ca - cb > K.WP_V ? 1 : cb - ca > K.WP_V ? -1 : 0;
  }
  function wallWatch(w, i, j, J) {
    var st = w.fl, A = was(st, i), B = was(st, j), f = pusher(A, B); if (!f) return;
    var pi = f > 0 ? i : j, pj = f > 0 ? j : i;
    if (st.wall.some(function (q) { return q.i === pi && q.j === pj; })) return;
    var o = st.all[pj], g = copy(o.S), p = st.pre[pj]; for (var k in p) g[k] = p[k];
    st.wall.push({ i: pi, j: pj, t: w.t, g: g, gw: { side: o.wall.side, s: (o.wall.s || [0, 0, 0]).slice() }, J: J, oth: 0, dr: 0, dg: 0, where: '' });
  }
  function wallDeep(S) { var a = S.bar || 0, b = S.stD || 0; return { d: Math.max(a, b), k: b > a ? 'スタンド' : _C.nearMark(S) ? 'マーク' : '帯' }; }
  function wallAfter(w, h) {
    var st = w.fl;
    for (var n = st.wall.length - 1; n >= 0; n--) {
      var q = st.wall[n], b = st.all[q.j], g = q.g, Q = w.opt.wake ? w.waveOf(b) : null;
      if (b.cr != null || b.rt || w.t < q.t) { st.wall.splice(n, 1); continue; }
      if (w.t - q.t > K.T) {
        st.wall.splice(n, 1);
        if (q.dr - q.dg >= K.WD && q.oth <= q.J) put(w, { i: q.i, j: q.j, t: q.t, kind: q.where + 'へ押しつけ', h: { dv: 0, push: q.dr, turn: 0 } });
        continue;
      }
      _PH.step(g, { thr: b.inT, delta: b.inD, wv: Q ? _PH.wave(g, Q) : null }, h);
      _C.hitWall(g, q.gw, h); _C.hitStand(g, h);
      var r = wallDeep(b.S), gd = wallDeep(g).d; if (r.d > q.dr) { q.dr = r.d; q.where = r.k; } q.dg = Math.max(q.dg, gd);
    }
  }
  function put(w, q) {
    var st = w.fl, a = st.all[q.i], b = st.all[q.j], key = q.i + '-' + q.j; if (w.t - st.last[key] < K.GAP) return; st.last[key] = w.t;
    var f = { t: q.t, a: a.fr, b: b.fr, k: q.kind, dv: q.h.dv * 3.6, push: q.h.push, turn: q.h.turn };
    w.ev.foul = f; w.ev.foulT = 2.5; if (w.onFoul) w.onFoul(f, q.i);
  }
  // 全艇が動いたあと：分身を進めて、相手の不利を測る
  function after(w, h) {
    var st = w.fl; w.ev.foulT -= h; wallAfter(w, h);
    for (var n = st.watch.length - 1; n >= 0; n--) {
      var q = st.watch[n], b = st.all[q.j], g = q.g, Q = w.opt.wake ? w.waveOf(b) : null;
      if (w.t - q.t > K.T || b.cr != null || b.rt || w.t < q.t) { st.watch.splice(n, 1); continue; }
      _PH.step(g, { thr: b.inT, delta: b.inD, wv: Q ? _PH.wave(g, Q) : null }, h);
      harm(b.S, g, q.h);
      if (size(q.h) >= 1 && q.oth <= q.J) { st.watch.splice(n, 1); put(w, q); }          // ほかの艇にもっと強く当てられた分は、この艇のせいにしない
    }
  }
  // 予告：i の艇が今の操作のまま進むと、AHEAD 秒以内に j に当たって不良航法になりそうか
  function risk(w, i, j) {
    var st = w.fl; if (!st || !st.all || !st.all[i] || !st.all[j]) return false;
    var A = st.all[i], B = st.all[j], a = copy(A.S), b = copy(B.S), g = null, h = 1 / 120, f = 0, m = { dv: 0, push: 0, turn: 0 }, n, t0 = 0;
    if (A.cr != null || B.cr != null) return false;
    var ia = { thr: A.inT || 0, delta: A.inD || 0, wv: null }, ib = { thr: B.inT || 0, delta: B.inD || 0, wv: null };
    for (n = 0; n < 120 * (K.AHEAD + K.T); n++) {
      _PH.step(a, ia, h); _PH.step(b, ib, h);
      if (g) _PH.step(g, ib, h); else if (n > 120 * K.AHEAD) return false;
      var oa = g ? 0 : out(a), ob = g ? 0 : out(b), pb = g ? null : copy(b), pa = g ? null : copy(a), J = _PH.collide(a, b);
      if (J > 5 && !g) { g = pb; t0 = n; var t = w.t + n * h, va = n ? oa : A.fo, vb = n ? ob : B.fo; f = i < j ? judge(w, i, j, pa, pb, va, vb, t) : -judge(w, j, i, pb, pa, vb, va, t); if (f !== 1) return false; }
      if (g) { if (size(harm(b, g, m)) >= K.WARN) return true; if (n - t0 > 120 * K.T) return false; }
    }
    return false;
  }
  return { K: K, reset: reset, before: before, hit: hit, after: after, risk: risk };
})();
if (typeof module !== 'undefined') module.exports = FOUL;
