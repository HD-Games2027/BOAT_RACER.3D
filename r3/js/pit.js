// ===== ピット離れ〜待機位置（PIT）：ピットから、小回り防止ブイと2マークを左に見て回り、自分のコースの待機位置へ入る =====
// 33回目l（段階4の2）：進入は3対3。どのコースに入るかは lineup.js（93回目）。画面に依存しない単独のモジュール（node でも require できる）
//  ・通り道は艇ごとに1本（直線と円弧）。ピット → スタンド側 → 小回り防止ブイの右（帯の開いた所）を左回り → 向こう側 → 2マークを左回り → コース
//  ・通り道を追うのはレバーとハンドルだけ。走りはすべて phys.js（位置を直接動かすことはしない）
//  ・手動の艇：スティックに触れている間は自分で動かせる。放して REL 秒たつと、自動で通り道へ戻る。2マークを回り終えてラインの方を向いたら、入った場所がそのまま自分のコースになり（96回目：enter）、あとは直進（start.js が引き継ぐ）
//  ・速すぎるとコースに早く着き、微速で流されて起こす位置がラインに近くなる（助走が短い）。遅いと遠くなる
// 艇 b.pt = { P 通り道, s 進んだ距離[m], set 進入が決まったか, late 間に合わず移したか, dly 動き出しの遅れ[s], rel 放してからの秒, man 手で動かしているか, bk ブイを回って向こう側へ出たか, rd 2マークを回り終えたか, hm 回り終えたあと手で動かしたか, full 入ろうとした所が埋まっているか }
var PIT = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null;
  var _PH = rq ? rq('./phys.js') : PH, _C = rq ? rq('./course.js') : CRS, _SG = rq ? rq('./start.js') : STG, _LU = rq ? rq('./lineup.js') : LUP, _RJ = rq ? rq('./rejoin.js') : typeof RJN !== 'undefined' ? RJN : null;
  var K = {
    T: 80,                       // 【92回目：67→】 ピットを離れる時刻（大時計の0秒の何秒前か。80秒は、大村の2014年の大会で実際にあった長さ。ふだんの現実はもっと長い）
    X: -255, Z1: 27, DZ: 6,      // ピット（−229だと5・6号艇の回り込みが桟橋に当たり、その場で5〜17m戻されていた）：1号艇の位置と間隔（2Mの奥・スタンド側に縦一列、内から1号艇）
    R1: 20, DR: 2,               // ブイを回る半径：1号艇と、1枠ごとに足す分（1Mと2Mの向こう側の線も同じ）[m]
    XS: [0, -147, -147, -147, 0, 0, 0], BK: 12, // 2Mを回り終えて向き直る x（スロー）。ダッシュは待機位置の BK m 手前で向き直る
    V0: 11, V1: 7.2, V2: 6.4,    // 速さの目安 [m/s]：ピットを離れた所、ブイの回り、向こう側〜2Mの回り
    VMAX: 12, SC0: 0.5, SC1: 1.25, SC2: 1.5, // 速さの上限と、時刻に合わせて伸び縮みさせる範囲（SC2＝手を離して道へ戻った艇の上限）
    LOOK: 8, LOOKT: 0.8, KM: 0.11, KD: 1.2, // 追う点：艇の前 LOOK＋LOOKT·速さ [m]
    LATE: -12,                   // この時刻（大時計の秒）までにコースへ向き直れなかった艇は、待機位置へ移す（手動で2マークを回り終えている艇は、移さずにその場所で決める）
    NEARZ: 5,                    // 手動：時間切れのとき、この距離までの空きコースなら、そこへ寄せて入ったことにする [m]
    FACE: 0.17, FACER: 0.15,     // 手動：ラインの方を向いたと見なす向き [sin]（約10°）と、回る速さ [rad/s]
    VT: 5.5,                     // 大きく向きを変えるときの速さ [m/s]：いちばん小さく回れる速さ（これより遅いと、舵の水の力が弱くてかえって大回りになる）
    VA: 4.5, AL: 0.1,            // コースに入ったあと、向き直るまでの速さ [m/s] と、向き直ったと見なす向き [sin]
    REL: 1.5,                    // 手動：放してから自動に戻るまで [s]
    FOL: 9, FOLW: 1.9,           // 前の艇に詰まる：前後・横の距離 [m]
    YT: 2, YD: 3.0, YS: 1, YV: 2.5,  // 寄ってくる艇に譲る：見る時間 [s]・中心どうしの間 [m]・相手より遅くする速さ・下限 [m/s]
    DLY: 0.25                    // 動き出しのばらつきの最大 [s]
  };
  // 一定のレバーで行き着く速さ／そのときの、曲率 [1/m] に対するモーター角 [°·m]（phys.js の実測）
  //  80回目までの表は36回目の測定のまま古くなっていて、モーター角が必要な量の半分以下だった → 今の phys.js で測り直し（検証/pitcal.js・pitcal2.js）
  var TV = [1.6, 2.0, 2.5, 3.0, 3.5, 4.0, 4.4, 5.4, 7.4, 10.3, 11.3, 12.9], TT = [0.05, 0.07, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.55, 0.6, 0.7];
  var CU = [1.9, 2.4, 3, 3.5, 4, 5, 6, 8, 10, 12], CK = [1030, 820, 660, 575, 515, 460, 445, 470, 515, 610];
  function lerp(X, Y, x) { var i = 0, n = X.length; if (x <= X[0]) return Y[0]; if (x >= X[n - 1]) return Y[n - 1]; while (x > X[i + 1]) i++; return Y[i] + (Y[i + 1] - Y[i]) * (x - X[i]) / (X[i + 1] - X[i]); }
  var clamp = (rq ? rq('./util.js') : UTL).clamp;
  var memo = {}, memoN = 0;
  // 枠 fr の通り道。p＝約1mおきの点、L＝長さ、sB ブイの回り始め、sC 向こう側の始まり、sA コースに向き直る所（進入が決まる所）、xW 0秒の LEAD 秒前にいる位置
  // 60回目：S（艇の状態）に風・波があれば、待機位置・着く時刻をその日の微速と助走の時間で決める
  function eS(S) { return S && (S.eT != null || S.cX) ? S : undefined; }
  // xF：2Mの奥で向き直る x を指定する（96回目：向こう側で並びが変わった艇は、もう通り過ぎた所や、まだ先の所へは行き直さず、向かっていた所で回る）
  // sl：スローか（省くと3コースまでスロー）
  function path(fr, co, S0, xF, sl) {
    if (sl == null) sl = co <= 3;
    S0 = eS(S0); var key = S0 ? [fr, co, S0.eX, Math.abs(S0.eZ), S0.eH, S0.eB, S0.wA || 0, S0.wW || 0, S0.wP || 0, S0.wQ || 0, S0.mB, S0.mN, S0.mW, S0.tl || 0, S0.cX || 0].join('_') : fr + '_' + co; if (xF != null) key += '_x' + xF.toFixed(1); if (sl !== (co <= 3)) key += sl ? '_s' : '_d'; if (_C.V.tilt) key += '_v' + _C.V.tilt + '_' + _C.V.lane; if (memo[key]) return memo[key]; if (S0 && ++memoN > 40) { memo = {}; memoN = 1; }
    var z0 = K.Z1 + (fr - 1) * K.DZ, R = K.R1 + (fr - 1) * K.DR, zl = _C.lineZ(co), ui = _SG.table(S0).idle, ug = _SG.table(S0).gnd, run = _SG.runOf(co, sl), i, n, a;
    var xW = _C.LINE_X - run - ug * Math.max(0, _SG.K.LEAD - _SG.need(ui, run, S0)) - (_PH.P.hullC + 1.5), bx = _C.BUOY_X, hs = 0, xl = _C.LINE_X;
    if (_C.V.tilt) { hs = _SG.headFor(co, sl); xl = _C.lineX(zl); xW = xl - (_C.LINE_X - xW) / Math.sqrt(1 + hs * hs); }   // 振りのあるコース：助走は向き hs の線の上（start.js）
    var xA = xF != null ? xF : sl ? K.XS[1] : xW - K.BK, zA = hs ? zl + hs * (xl - xA) : zl, p = [], R2 = (R + zA) / 2;
    function ln(x0, z0, x1, z1) { n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0))); for (i = 0; i < n; i++) p.push([x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n]); }
    function half(cx, cz, r, dir) { n = Math.round(Math.PI * r); for (i = 0; i < n; i++) { a = Math.PI * i / n; p.push([cx + dir * r * Math.sin(a), cz + dir * r * Math.cos(a)]); } } // 左回りの半円。dir 1＝右側（+x）を回る、−1＝左側
    var x1 = K.X + 14, x2 = bx - 8; ln(K.X, z0, x1, z0);
    for (i = 0; i < x2 - x1; i++) { a = i / (x2 - x1); p.push([x1 + i, z0 + (R - z0) * (1 - Math.cos(Math.PI * a)) / 2]); } // なめらかに内へ寄せる
    ln(x2, R, bx, R); var iB = p.length; half(bx, 0, R, 1); var iC = p.length; ln(bx, -R, xA, -R); half(xA, (zA - R) / 2, R2, -1); var iA = p.length; ln(xA, zA, xl, zl);
    var S = [0]; for (i = 1; i < p.length; i++) S.push(S[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    var P = { fr: fr, co: co, sG: S[iC] + bx - _LU.K.GX, p: p, S: S, L: S[S.length - 1], sB: S[iB], sC: S[iC], sA: S[iA], zl: zl, hs: hs, xW: xW, xA: xA, R: R };
    // 目安の速さで A点まで残り何秒か（点ごと）。A点に着いてほしい時刻 tA＝そこから微速で流れて、0秒の LEAD 秒前にちょうど待機位置
    var T = new Array(p.length).fill(0); for (i = iA - 1; i >= 0; i--) T[i] = T[i + 1] + (S[i + 1] - S[i]) / vAt(P, S[i]); P.T = T;
    P.tA = -_SG.K.LEAD - Math.max(0, xW - xA - 6) / ug; P.late = Math.min(K.LATE, -_SG.need(ui, run, S0) - 0.7); return memo[key] = P; // late：この時刻までに向き直れなければ待機位置へ移す（向かい風で助走の長いダッシュは早める）。 6m＝着いてから微速に落ちるまでに余分に進む分
  }
  function vAt(P, s) { var f = function (a, b, x) { x = clamp(x, 0, 1); return a + (b - a) * x * x * (3 - 2 * x); }; return s < P.sC ? f(K.V0, K.V1, (s - (P.sB - 55)) / 45) : f(K.V1, K.V2, (s - P.sC) / 20); }
  function idx(P, s) { var lo = 0, hi = P.S.length - 1; while (lo < hi) { var m = (lo + hi + 1) >> 1; if (P.S[m] <= s) lo = m; else hi = m - 1; } return lo; }
  function pos(P, s) { var i = Math.min(idx(P, s), P.p.length - 2), k = clamp((s - P.S[i]) / (P.S[i + 1] - P.S[i]), 0, 1), a = P.p[i], b = P.p[i + 1]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }
  // ピットに置く（艇首は +x 向き、止まっている）。b.sg は start.js の put で作ったもの（狙いのSTなど）を使う
  function put(w, b) {
    var P = path(b.fr, b.co, b.S, null, b.sl), S = b.S, q = w.opt.seed == null ? Math.random() : Math.abs(Math.sin(w.opt.seed * 3.7 + b.fr * 2.3)); S.x = K.X; S.z = P.p[0][1]; S.psi = 0; S.u = 0; S.thr = 0;
    b.A.pre = false; b.A.hold = null; b.pt = { P: P, s: 0, set: false, dly: _LU.sup(b) ? 0 : q * K.DLY, rel: 9, man: false, t: 0, re: reE, cross: cross, lead: lead, eta: eta };
  }
  function reP(b, keep) { if (b.pt.P.sJ > b.pt.s) b.pt.rj = true; b.pt.P = path(b.fr, b.co, b.S, keep ? b.pt.P.xA : null, b.sl); }   // 進入争いでコースが変わった：ピットから門までは同じ道なので、進んだ距離 s はそのまま
  // 試作（回り終えた順）：回り始めていたら、向き直る x はそのまま、回った割合も同じにして、内か外の線へ移る
  function sT(P) { return P.sC + _C.BUOY_X - P.xA; }   // 回り始める所
  function onto(b, co, sl) { var P = b.pt.P, t = b.pt.s > sT(P), N = path(b.fr, co, b.S, t ? P.xA : null, sl); return { P: N, s: t ? sT(N) + (b.pt.s - sT(P)) * (N.sA - sT(N)) / (P.sA - sT(P)) : b.pt.s }; }
  function reE(b) { if (!_LU.K.END || b.pt.P.sJ) return reP(b); var o = onto(b, b.co, b.sl); b.pt.P = o.P; b.pt.s = o.s; }
  // b が内（co）、d が1つ外へ入るとして、向き直るまでを先読みする（いまの速さの差は約2秒で消え、回りの速さ V2 にそろう）。どちらも内の線を通るとして b が GAP m 以上先に向き直り、中心の間がずっと YD m 以上なら true
  function cross(w, b, d, co, sb, sd) {
    if (b.pt.P.sJ || d.pt.P.sJ) return false;
    // 回り始めたあとは、スローとダッシュ（回る場所）は入れ替えられない
    if (sb !== isS(b) && b.pt.s > sT(path(b.fr, co, b.S, null, sb)) || sd !== isS(d) && d.pt.s > sT(d.pt.P)) return false;
    var B = onto(b, co, sb), D = onto(d, co + 1, sd), V = K.V2, T = Math.max(B.P.sA - B.s, D.P.sA - D.s) / V, m, I = onto(d, co, sb), t, p, q, e, p0 = pos(B.P, B.s), q0 = pos(D.P, D.s);
    if (B.P.sA - B.s > I.P.sA - I.s - _LU.K.GAP) return false; p0 = [b.S.x - p0[0], b.S.z - p0[1]]; q0 = [d.S.x - q0[0], d.S.z - q0[1]];
    for (t = 0; t < T; t += 0.25) { m = 2 * (1 - Math.exp(-t / 2)); p = pos(B.P, B.s + V * t + (b.S.u - V) * m); q = pos(D.P, D.s + V * t + (d.S.u - V) * m); e = Math.exp(-t / 2);   // いまの線からのずれは、追う点までの約2秒で消える
      if (Math.hypot(p[0] + p0[0] * e - q[0] - q0[0] * e, p[1] + p0[1] * e - q[1] - q0[1] * e) < K.YD) return false; }
    return true;
  }
  // b が d よりどれだけ先に向き直るか [m]：どちらも b のコースへ入るとして比べる（手で動かしている艇も同じ）
  function lead(b, d) { var I = onto(d, b.co, isS(b)); return I.P.sA - I.s - (b.pt.P.sA - b.pt.s); }
  // 急いで回ったとき、向き直るまであと何秒か（回りの速さの目安から。いまの速さで割ると、回りで落ちる分を見落として早く着きすぎると見積もる）
  function eta(b) { var P = b.pt.P; return P.T[idx(P, b.pt.s)] / K.SC1; }
  function isS(b) { return b.sl == null ? b.co <= 3 : b.sl; }
  // 96回目：手動の艇が2マークを回り終えたか。通り道からの外れ方に関係なく、z=0 の線をどこで越えたかだけで数える（ブイと2Mの間は帯があって通れない）
  function rounded(g, S) {
    var z = g.zp == null ? S.z : g.zp; g.zp = S.z; if ((z < 0) === (S.z < 0)) return;
    if (S.x > _C.BUOY_X) g.bk = S.z < 0; else if (S.x < _C.M2.x) { g.rd = S.z >= 0 && !!g.bk; g.hm = false; }
  }
  // 114回目：手を離したあと、または戻る途中でコースが変わったとき。いまの向きから合流する道を作る（rejoin.js）。ほぼ道の上なら何もしない
  function rejoin(b) {
    var g = b.pt, S = b.S, P = path(b.fr, b.co, S, g.P.xA, b.sl), q = pos(P, Math.max(0, g.s)), q2 = pos(P, Math.max(0, g.s) + 2), dh = S.psi - Math.atan2(-(q2[1] - q[1]), q2[0] - q[0]), N;
    g.rj = false; if (!_RJ) return; if (Math.hypot(q[0] - S.x, q[1] - S.z) < 3 && Math.cos(dh) > 0.8) { g.P = P; return; }
    if (S.z < 0 && !g.bk) return;   // ブイを回らずに向こう側へ出た艇
    N = _RJ.plan(P, S, S.z < 0 ? 1 : g.rd ? 2 : 0, g.s, K.X, K.Z1 - K.DZ / 2 - 2); if (N) { g.P = N; g.s = N.s0; } else { g.rj = true; g.rjT = g.t + 0.5; }   // 帯に当たっているなどで線が引けなければ、少し動いてからもう一度
  }
  // 入った場所のコースに決める。近いコースにもう艇が入っていれば決めない（force＝時間切れなら、NEARZ m までの空きにする。それもなければ、割り込みになるので決めない→待機位置へ移す）。まだ入っていない艇は、残ったコースへ内から順に入る。戻り値＝決まったか
  function enter(w, b, force) {
    var all = [w.me].concat(w.rivals).filter(function (o) { return o !== b && o.pt; }).sort(function (x, y) { return x.co - y.co; }), used = {}, k, best = 0, near = 0, d, bd = 1e9, nd = 1e9;
    all.forEach(function (o) { if (o.pt.set) used[o.co] = 1; });
    if (b.lu && b.lu.cm > 1) for (k = 1; k < b.lu.cm; k++) used[k] = 1;   // 103回目：新人の進入制限のコースには入れない
    for (k = 1; k <= Math.max(all.length + 1, b.co); k++) { d = Math.abs(_C.V.tilt ? _C.lineZ(k) - _C.zLine(b.S.x, b.S.z, _SG.headFor(k, k <= 3)) : _C.lineZ(k) - b.S.z); if (d < nd) { nd = d; near = k; } if (!used[k] && d < bd) { bd = d; best = k; } }
    b.pt.full = best !== near; if (!best || b.pt.full && !(force && bd < K.NEARZ)) return false;   // full：いる所のコースにもう艇が入っている（画面で知らせる）
    if (best !== b.co) {
      var free = []; for (k = 1; k <= 6; k++) if (!used[k] && k !== best) free.push(k);
      // mv：回っている途中で隣のコースへ変わった艇。向き直ったら決まりにし、残りの横のずれは微速で寄せる
      all.forEach(function (o) { if (o.pt.set) return; k = free.shift(); if (o.co !== k) { o.co = k; o.pt.mv = o.pt.s > o.pt.P.sG; if (!o.pt.mv) o.sl = null; else if (o.sl == null) o.sl = o.pt.P.xA > K.XS[1] - 1; reP(o, o.pt.mv); } }); b.co = best;
    }
    b.sl = slowAt(w, b); reP(b);
    if (w.lu) { b.lu.done = true; w.lu.line.sort(function (x, y) { return x.co - y.co; }); }
    fix(b); if (zl(b) > b.pt.P.zl && best === 6) b.sg.z0 = b.A.hold = zl(b);   // 6コースより外は空いているので、入った所のまま
    return true;
  }
  function on(b) { return !!(b.pt && !b.pt.set); }
  function any(w) { return on(w.me) || w.rivals.some(on); }
  // スローかダッシュか：決まった所から微速で流れて、スローの起こしの時刻にいる所が150m見透し線より前ならスロー（早く入った艇は、決まった所が150mより後ろでも、流れて前へ出る）
  function slowAt(w, b) {
    var ui = _SG.table(eS(b.S)).idle, run = _SG.runOf(Math.min(b.co, 3), true);
    return _SG.togo(b.S) - _SG.table(eS(b.S)).gnd * Math.max(0, -_SG.clock(w) - _SG.need(ui, run, eS(b.S))) < 150;
  }
  // 待機位置に入って、あとは start.js（微速 → 起こし → ラインまで直進）
  function zl(b) { return _C.zLine(b.S.x, b.S.z, b.pt.P.hs); }   // いまの線のまま進むと、ラインを越えるときの z
  function fix(b) { if (b.lu) b.lu.done = true; if (_C.V.tilt) b.S.hs = b.pt.P.hs; b.pt.set = true; b.pt.man = false; b.S.psi = Math.atan2(Math.sin(b.S.psi), Math.cos(b.S.psi)); b.sg.z0 = b.pt.P.zl; b.A.next = 0; _SG.hold(b); b.A.hold = b.pt.P.zl; }
  // 間に合わなかった：いまの時刻にいるはずの待機位置へ移す
  function late(w, b, out) {
    var P = b.pt.P, u = _SG.table(eS(b.S)).idle, N = _PH.make(), k; for (k in N) b.S[k] = N[k];
    var a = Math.atan(P.hs); b.S.x = P.xW + _SG.table(eS(b.S)).gnd * (_SG.clock(w) + _SG.K.LEAD) * Math.cos(a); b.S.z = P.hs ? P.zl + P.hs * (_C.lineX(P.zl) - b.S.x) : P.zl; b.S.psi = a; b.S.u = u; b.S.thr = _SG.K.IDLE; b.W.pts.length = 0; b.wall.side = 1; b.pt.late = true; fix(b); out.thr = _SG.K.IDLE; out.delta = 0;
  }
  // 通り道の追い方（57回目：ピットへ戻る艇 retire.js と共用）。look 追う点までの距離、err その点への向きのずれ、steer モーター角 [rad]、lever 速さ v にするレバー
  function look(S) { return K.LOOK + K.LOOKT * Math.max(0, S.u); }
  function err(S, q) { var e = Math.atan2(-(q[1] - S.z), q[0] - S.x) - S.psi - Math.atan2(S.v, Math.max(1.5, S.u)) * 0.5; return Math.atan2(Math.sin(e), Math.cos(e)); }
  function steer(S, q) {
    var e = err(S, q), D = Math.max(2, Math.hypot(q[0] - S.x, q[1] - S.z)), kp = clamp(Math.abs(e) > Math.PI / 2 ? Math.sign(e) * 0.12 : 2 * Math.sin(e) / D, -K.KM, K.KM);
    return clamp(lerp(CU, CK, S.u) * kp + K.KD * (kp * S.u - S.r) / _PH.D, -30, 30) * _PH.D;
  }
  function lever(S, v) { return clamp(lerp(TV, TT, v) + 0.16 * (v - S.u), v < 1.5 ? 0 : 0.05, 1); }
  // 1コマの操作を決める。out = { thr, delta }。inp＝自分の入力 { on 触れているか, thr }、hd＝自分のハンドル [rad]
  function drive(w, b, h, out, inp, hd) {
    var g0 = b.pt.P;
    if (inp || _LU.K.END) rounded(b.pt, b.S);   // 114回目：自動運転の間も数える（途中で手動に変えても、どこまで回ったかが分かる）
    if (!b.auto && inp) { // 96回目：手動の艇は、2マークを回り終えてラインの方を向いたら、入った場所が自分のコース
      var h0 = b.pt, S0 = b.S, tl = _SG.clock(w) >= g0.late, c0 = Math.cos(S0.psi) > 0; if (h0.rd && inp.on) h0.hm = true;
      if (h0.rd && c0 && (tl || h0.hm && Math.abs(Math.sin(S0.psi)) < K.FACE && Math.abs(S0.r) < K.FACER) && enter(w, b, tl)) { out.thr = _SG.K.IDLE; out.delta = _SG.keep(b); return; }
    }
    if (_LU.K.END && b.auto !== false && _SG.clock(w) >= g0.late && b.pt.rd && Math.cos(b.S.psi) > 0 && enter(w, b, true)) { out.thr = _SG.K.IDLE; out.delta = _SG.keep(b); return; }   // 試作：自動の艇も、回り終えていれば移さずにその場所で決める
    if (_SG.clock(w) >= g0.late) { late(w, b, out); return; }
    var g = b.pt, S = b.S; if (g.rj && !g.man && !(g.t < g.rjT)) rejoin(b); var P = g.P, i, d, best = 1e9, i0 = idx(P, Math.max(P.S[0], g.s - 8)), bi = i0; g.t += h;
    if (S.x < K.X - 1 && S.z > K.Z1 - K.DZ / 2 - 2) { S.x = K.X - 1; if (Math.cos(S.psi) * S.u < 0) S.u *= 0.5; } // 桟橋より奥へは行けない（36回目f：桟橋のある所 z≧約22 だけ。ダッシュは2Mとピットの間で向き直るので、桟橋の手前の水面は奥まで回れる）
    for (i = i0; i < P.p.length && P.S[i] < g.s + 25; i++) { d = Math.hypot(P.p[i][0] - S.x, P.p[i][1] - S.z) + Math.abs(P.S[i] - g.s) * 0.02; if (d < best) { best = d; bi = i; } } // いちばん近い点（近くだけを見る）
    g.s = P.S[bi]; var ru = _LU.tick(w, b); P = b.pt.P; var last = g.s >= P.sA;
    if (Math.cos(S.psi) > 0 && (last && Math.abs(Math.sin(P.hs ? S.psi - Math.atan(P.hs) : S.psi)) < 0.08 && Math.abs(zl(b) - P.zl) < 2.5 && Math.abs(S.r) < 0.15 || g.mv && g.s >= P.sA - 10 && Math.abs(Math.sin(S.psi)) < 0.2)) { fix(b); out.thr = _SG.K.IDLE; out.delta = _SG.keep(b); return; } // 36回目f：0.05・0.5・0.08 → 0.08・2.5・0.15（深い起こしの外の艇は桟橋の手前で回るので、残りのずれは start.js の進路の保持で直す）
    if (!b.auto && inp) { g.rel = inp.on ? 0 : g.rel + h; if (g.man && g.rel >= K.REL) g.rj = true; g.man = g.rel < K.REL; if (g.man) { out.thr = inp.thr; out.delta = hd; return; } }
    if (g.t < g.dly) { out.thr = 0; out.delta = 0; return; }
    // ハンドル：少し先の点へ向かう円弧の曲がり（pure pursuit）→ モーター角
    var q = pos(P, g.s + look(S)), e = err(S, q); out.delta = steer(S, q);
    // 速さ：A点に着いてほしい時刻に合わせて目安を伸び縮みさせる。コースに入ったら微速
    var v = _SG.table(eS(S)).idle, al = Math.abs(Math.sin(S.psi)) > K.AL || Math.cos(S.psi) < 0;   // al：まだ向き直れていない。微速では舵が効かず向き直れないので、向き直るまで VA で回る
    if (last && al) v = K.VA;
    if (!last) { var left = P.tA - _SG.clock(w), sx = P.sJ ? K.SC2 : K.SC1, sc = left > 0.5 ? clamp(P.T[bi] / left, K.SC0, sx) : sx; v = Math.min(K.VMAX, vAt(P, g.s) * (ru ? K.SC1 : sc), (al ? K.VA : 2.9) + (P.sA - g.s) * 0.45); }
    if (Math.abs(e) > 0.6) v = Math.min(v, K.VT);
    if (P.sJ > g.s) v = Math.abs(e) > 0.6 ? K.VT : _RJ.cap(P, g.s);   // 合流するまで
    var c = Math.cos(S.psi), sn = Math.sin(S.psi), all = w._all; // 前の艇に詰まる：近いほど、その艇の速さに合わせる
    for (i = 0; i < all.length; i++) { var O = all[i]; if (O === S) continue; var ox = O.x - S.x, oz = O.z - S.z, f = ox * c - oz * sn, l = -ox * sn - oz * c; if (f > 1.5 && f < K.FOL && Math.abs(l) < K.FOLW) v = Math.min(v, Math.max(0, O.u * Math.cos(O.psi - S.psi) + (f - 5) * 0.8)); }
    // 105回目：横から寄ってくる艇。今の速さと向きのまま YT 秒先までに YD m より近づくなら、少しでも後ろの艇がゆるめて先に行かせる（争って急いでいる艇はゆるめない）
    if (!ru) for (i = 0; i < all.length; i++) {
      O = all[i]; if (O === S) continue; ox = O.x - S.x; oz = O.z - S.z; f = ox * c - oz * sn; if (f <= 0 || ox * ox + oz * oz > 144) continue;
      if (-ox * Math.cos(O.psi) + oz * Math.sin(O.psi) > 0 && i > all.indexOf(S)) continue;   // 互いに相手が前に見える（向かい合う）ときは、片方だけがゆるめる
      var rx = O.u * Math.cos(O.psi) - S.u * c, rz = -O.u * Math.sin(O.psi) + S.u * sn, rr = rx * rx + rz * rz, tm = clamp(-(ox * rx + oz * rz) / Math.max(0.01, rr), 0, K.YT);
      if (Math.hypot(ox + rx * tm, oz + rz * tm) < K.YD) v = Math.min(v, Math.max(K.YV, O.u - K.YS));
    }
    out.thr = lever(S, v);
  }
  // 画面の案内：いま何をするところか
  function stage(b) { var g = b.pt, P = g && g.P; return !g ? '' : g.set ? 'set' : g.s < P.sB - 4 ? 'out' : g.s < P.sC ? 'buoy' : g.s < P.sA ? 'mark' : 'in'; }
  return { K: K, path: path, pos: pos, put: put, on: on, any: any, drive: drive, look: look, steer: steer, lever: lever, stage: stage };
})();
if (typeof module !== 'undefined') module.exports = PIT;
