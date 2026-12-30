// ===== スタート（STG）：待機位置・大時計・起こし・STの見込み =====
// 28回目（段階4の1）：待機位置で微速のまま流れ、大時計を見て起こし、助走して切っ先でラインを越える。進入は枠なり3対3（1〜3号艇スロー・4〜6号艇ダッシュ）
// 画面に依存しない単独のモジュール（node でも require できる）。世界（world.js）から呼ばれ、レバーだけを決める。走りはすべて phys.js
//
// w.sg = { t0：大時計の0秒の時刻（null＝まだ動いていない） }
// 艇 b.sg = { aim 狙いのST[s], oko 起こした時刻（大時計の秒、null＝まだ）, over ラインを越えたか, free レバーを一度放したか }
var STG = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null;
  var _PH = rq ? rq('./phys.js') : PH, _C = rq ? rq('./course.js') : CRS, _SK = rq ? rq('./skill.js') : SKL, _LR = rq ? rq('./lure.js') : LURE;
  var K = {
    LEAD: 15,                                  // 大時計を動かし始める時刻（0秒の何秒前か）
    RUN: [0, 90, 95, 100, 195, 203, 211],      // 起こす位置の目安：切っ先からラインまで [m]（枠番ごと。36回目f：スロー80〜100m・ダッシュは2マークとピットの間から（ユーザー確認）。前は 100・105・112／155・163・171）
    SKIP: 15,                                  // 位置どりを飛ばしたとき、最初の艇が起こすまでに最低あける時間 [s]
    IDLE: 0.07,                                // 待機中のレバー（エンジンをかけたままの微速。約1.9m/s＝7km/h）
    OKO: 0.2,                                  // 手動：レバーがこれを超えたら起こし
    GON: 0.98,                                 // 177回目：レバーがここまで上がったら、力が戻りきったとみなす
    HINT: 0.15,                                // 目安のひとことが狙うST [s]（48回目：能力があるときはスタート能力の平均ST）
    ST_M: 0.165, ST_S0: 0.035, ST_S1: 0.04, ST_MAX: 0.45, // 自動の艇の狙いのST：平均、ばらつき（標準偏差）＝S0＋S1×性格（2D版と同じく強気ほど大きい）、上限
    GRIP: 0,                                   // 49回目：手動の目安に足す時間 [s]。指では全開まで約1秒かかり、一気に全開のときよりこれだけ遅れて着く（12/23の航跡の実測）。97回目：0.15→0（ユーザー決定 2026-12-26 14:51。一気に握れば、ちょうど狙いのSTになる目安にする）
    FREE_T: 0.5,                               // 33回目h：ラインを越えてから、手動のハンドルがふだんどおり効くまでにかける時間 [s]（切ったまま越えても急に曲がらない）
    WE0: 0.14, WE1: 0.08, WEM: 0.02,           // 60回目：風の読み違いの大きさ（割合）・読み違えてもこれより早くは狙わない [s]
    LATE: 1.0                                  // これより遅れてラインを越えたら出遅れ [s]
  };
  var DT = 1 / 120, tb = null, tm = {}, tn = 0;
  // 微速から全開にしたときの、1/120秒ごとの進んだ距離 X・速さ U の表（平水・まっすぐ。phys.js で1回だけ計算する）
  //  47回目：S（艇の状態）を渡すと、その艇の機力での表。微速は全艇同じ
  function table(S) {
    if (S && (S.eT != null || S.cX)) return tableE(S);
    if (S && S.mB && (S.mB !== 1 || S.mN !== 1 || S.tl)) return tableM(S);
    if (tb) return tb;
    var s = _PH.make(), i; for (i = 0; i < 120 * 12; i++) _PH.step(s, { thr: K.IDLE, delta: 0 }, DT);
    return tb = full(s);
  }
  function str8(s) { return s.eT == null || !s.eZ ? 0 : Math.max(-0.0873, Math.min(0.0873, 1.6 * (Math.atan2(s.z, 40) - s.psi - Math.atan2(s.v, Math.max(1, s.u))) - 0.35 * s.r)); }   // keep と同じ当て舵
  // 178回目：微速で流れる、岸から見た速さ。風が水面の水を流す分（env.js の CU、風速の3%）と川の流れが入る。前は風の分が抜けていて、向かい風では起こしの目安が遅く、追い風では早くなっていた
  function gnd(s) { if (s.eT == null) return s.u + (s.cX || 0); var a = {}, k; for (k in s) a[k] = s[k]; _PH.step(a, { thr: K.IDLE, delta: str8(a) }, DT); return (a.x - s.x) / DT; }
  function full(s) { // 微速の状態 s から全開
    var X = [], U = [], x0 = s.x, T = { X: X, U: U, idle: s.u, gnd: gnd(s), s0: {} }, k; for (k in s) T.s0[k] = s[k];
    for (var i = 0; i < 120 * 22; i++) { X.push(s.x - x0); U.push(s.u); _PH.step(s, { thr: 1, delta: str8(s) }, DT); }
    return T;
  }
  function tableM(S) {
    var key = S.mB.toFixed(4) + '_' + S.mN.toFixed(4) + '_' + (S.tl || 0); if (tm[key]) return tm[key];
    if (++tn > 60) { tm = {}; tn = 1; }
    var s = _PH.make(), b = table().s0, k; for (k in b) s[k] = b[k]; s.mB = S.mB; s.mN = S.mN; if (S.tl) s.tl = S.tl; return tm[key] = full(s);
  }
  // 60回目：風・波のある日の表（選手は風を見て起こしを合わせる）。風の息は入れない。横風のときは、コースを保つ当て舵をしながら走る
  function tableE(S) {
    var key = ['e', (S.mB || 1).toFixed(4), (S.mN || 1).toFixed(4), (S.mW || 1).toFixed(3), S.eX, Math.abs(S.eZ), S.eH, S.eB, S.wA || 0, S.wW || 0, S.wP || 0, S.wQ || 0, S.tl || 0, S.cX || 0].join('_'); if (tm[key]) return tm[key]; if (++tn > 60) { tm = {}; tn = 1; }
    var s = _PH.make(), i; if (S.tl) s.tl = S.tl; if (S.cX) s.cX = S.cX; if (S.mW) s.mW = S.mW; if (S.eT != null) { s.eX = S.eX; s.eZ = Math.abs(S.eZ); s.eH = S.eH; var mi = S.eZ < 0 ? -1 : 1; if (S.wA) { s.wA = S.wA; s.wW = S.wW; s.wP = S.wP; s.wQ = S.wQ * mi; s.hz = s.hv = 0; } s.eB = S.eB; s.eT = 0; s.eN = 1; }
    for (i = 0; i < 120 * 12; i++) _PH.step(s, { thr: K.IDLE, delta: str8(s) }, DT); s.x = 0; s.mB = S.mB; s.mN = S.mN; return tm[key] = full(s);
  }
  function eS(S) { return S && (S.eT != null || S.cX) ? S : undefined; }   // 風・波がなければ、これまでどおり平均の艇の表を使う所
  function find(a, v) { var lo = 0, hi = a.length - 1; while (lo < hi) { var m = (lo + hi) >> 1; if (a[m] >= v) hi = m; else lo = m + 1; } return lo; } // v 以上になる最初の番号
  function at(a, f) { var i = Math.max(0, Math.min(a.length - 2, Math.floor(f))); return a[i] + (a[i + 1] - a[i]) * (f - i); }
  // 速さ u から全開で d m 進むのにかかる時間 [s]
  function need(u, d, S) {
    if (d <= 0) return 0; var T = table(S), i = find(T.U, u), x = T.X[i] + d, j = find(T.X, x), p = j ? (x - T.X[j - 1]) / Math.max(1e-6, T.X[j] - T.X[j - 1]) : 1;
    return (j - 1 + p - i) * DT;
  }
  // 速さ u から全開で t 秒走ると進む距離 [m]
  function dist(u, t, S) { var T = table(S), i = find(T.U, u); return t <= 0 ? 0 : at(T.X, i + t / DT) - T.X[i]; }
  function bowX(S) { return S.x + (_PH.P.hullC + 1.5) * Math.cos(S.psi); } // 切っ先の x
  // 起こす位置の目安 [m]。sl＝スローか（省くと3コースまでスロー）。98回目：4コースのスローと、3コースのダッシュ（カド）
  function runOf(co, sl) { var s0 = co <= 3; if (sl == null || !!sl === s0) return K.RUN[co]; return sl ? K.RUN[3] + 5 * (co - 3) : K.RUN[4] - 8 * (4 - co); }
  function togo(S) { var t = _C.V.tilt; if (!t) return _C.LINE_X - bowX(S); var a = Math.atan(S.hs || 0); return (_C.lineX(S.z) - S.x) / (Math.cos(a) + t * Math.sin(a)) - (_PH.P.hullC + 1.5) * Math.cos(S.psi - a); }                          // 切っ先からラインまで [m]
  function clock(w) { return w.sg && w.sg.t0 != null ? w.t - w.sg.t0 : null; } // 大時計の秒（0秒前は負）。動いていなければ null
  // 今の距離 d・速さ u で流れ続けるとき、起こせば ST が aim になる時刻（大時計の秒）。t＝今の大時計の秒
  function tapAt(t, d, aim, S) { var T = table(eS(S)), ui = T.idle, ug = T.gnd; for (var q = t; q < 0; q += 0.02) if (q + need(ui, d - ug * (q - t), S) >= aim) return q; return 0; }
  function rnd(seed) { return seed == null ? Math.random() : (rq ? rq('./util.js') : UTL).rnd(seed); }
  function aimOf(pers, seed) { // 正規分布（Box–Muller）
    var a = Math.max(1e-9, rnd(seed)), b = rnd(seed == null ? null : seed + 0.37), z = Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * b);
    return Math.min(K.ST_MAX, K.ST_M + (K.ST_S0 + K.ST_S1 * pers) * z);
  }
  // 1艇を待機位置に置く。0秒の LEAD 秒前にここから流れ始めると、目安の時刻にちょうど RUN の位置へ来る
  // 48回目：能力があれば、2D版と同じ決め方（平均はスタート能力・ばらつきは性格・まれにフライング）
  function aimAb(ab, pers, seed) { function r(k) { return rnd(seed == null ? null : seed * 1.37 + k); } return _SK.aim(ab, pers, r(0.11), r(0.53), r(0.79)); }
  function put(w, b, pers) {
    var S = b.S, ui = table(eS(S)).idle, ug = table(eS(S)).gnd, run = runOf(b.co, b.sl);
    S.x = _C.LINE_X - run - ug * Math.max(0, K.LEAD - need(ui, run, eS(S))) - (_PH.P.hullC + 1.5); S.z = _C.lineZ(b.co); S.psi = 0; tilt(b); S.u = ui; S.thr = K.IDLE;
    b.sg = { z0: _C.lineZ(b.co), ovT: null, aim: (b.ab ? aimAb.bind(null, b.ab) : aimOf)(pers, w.opt.seed == null ? null : w.opt.seed * 7.13 + b.fr * 1.71), oko: null, over: false, free: false };
    if (w.opt.lure !== false) { var sl = w.opt.seed == null ? null : w.opt.seed * 2.39 + b.fr * 4.17; _LR.put(b.sg, rnd(sl), rnd(sl == null ? null : sl + 0.61)); }   // つられて出る（lure.js）
    // 60回目：風の読み違い。風で変わる助走の時間を、選手が割合 WE0−WE1×スタート能力（標準偏差）だけ読み違える。読み違いだけではフライングしない（WEM まで）
    if (S.eT != null || S.cX) { var sd = w.opt.seed == null ? null : w.opt.seed * 3.71 + b.fr * 2.93, a1 = Math.max(1e-9, rnd(sd)), z1 = Math.sqrt(-2 * Math.log(a1)) * Math.cos(2 * Math.PI * rnd(sd == null ? null : sd + 0.41)), er = z1 * (K.WE0 - K.WE1 * (b.ab ? b.ab.start : 80) / 100) * Math.abs(need(ui, run, S) - need(table().idle, run)); if (b.sg.aim > K.WEM) b.sg.aim = Math.max(K.WEM, b.sg.aim + er); }
    hold(b);
  }
  // 振りのあるコース：助走の向き S.hs を決め（course.js の headOf）、ラインまでの道のりを変えずに、その線の上へ置き直す（S.z＝ラインを越えるときの z）
  function slow(b) { return b.sl == null ? b.co <= 3 : !!b.sl; }
  function headFor(co, sl) { return _C.headOf(_C.lineZ(sl ? 1 : Math.min(4, co))); }   // 組のいちばん内：スローは1コース、ダッシュは4コース（3コースのカドは自分）
  function tilt(b) { var S = b.S; if (!_C.V.tilt) return; S.hs = headFor(b.co, slow(b)); var a = Math.atan(S.hs), d = _C.LINE_X - S.x, z = S.z; S.x = _C.lineX(z) - d * Math.cos(a); S.z = z + d * Math.sin(a); S.psi = a; }
  function hold(b) { b.A.pre = true; b.A.hold = b.S.z; } // ラインを越えるまで、自分の進路をまっすぐ（自動運転が最初のコマで進路を決めないよう、置いた時点で印を付ける）
  function begin(w) { w.sg.t0 = w.t + K.LEAD; }
  // 位置どりを飛ばしたあと（119回目、ユーザー決定 2026-12-27）：いちばん先に起こす艇（ふつうはダッシュ）の起こしまで、最低 SKIP 秒あける。
  //  足りない秒数だけ全艇を微速で流れる分うしろへ下げ、大時計も同じだけ戻す（起こす位置・助走・STは変わらない）
  function wait(w) {
    var t = clock(w), bs = [w.me].concat(w.rivals), ex = K.SKIP - (Math.min.apply(null, bs.map(function (b) { return tapAt(t, togo(b.S), b.sg.aim, b.S); })) - t);
    if (ex > 0) { bs.forEach(function (b) { var dx = table(eS(b.S)).gnd * ex, t = b.S.hs || 0; if (t) { dx /= Math.sqrt(1 + t * t); b.S.z += t * dx; } b.S.x -= dx; }); w.sg.t0 += ex; }
  }
  function fire(g, t, a0) { g.oko = t; g.lure = g.la != null && g.la < a0; }   // 起こし。lure＝つられて出た
  function lured(w, b, t, a0) { if (!_LR.on(b.sg, b.i < 0 ? w.opt.mePr : w.opt.pr[b.i])) return a0; return b.sg.la = _LR.aim(b, a0, t, [w.me].concat(w.rivals).sort(function (p, q) { return p.co - q.co; }), function (c) { return t + need(c.S.u, togo(c.S), c.S); }); }
  // ラインを越えるまでのレバー。thr＝自分の入力か自動運転が出したレバー
  function lever(w, b, thr) {
    var g = b.sg, t = clock(w), S = b.S; if (!g || g.over) return thr;
    if (_C.V.bend) b.A.m1 = _C.m1Z(g.z0, b.co);   // 折れのある場：ラインのあとは、1マークの手前のこの位置へ向かう
    var d = togo(S); if (d <= 0) { g.over = true; g.ovT = w.t; b.A.pre = false; b.A.ei = 0; if (b.A.m1 != null) b.A.hold = b.A.m1; return thr; }   // 163回目：斜めの助走でなくても、いつも消す。ラインまでのハンドルは keep なので、待機行動の間にたまった積分がラインのあとで急に効き、内の艇が外へ約3mふくらんで隣に触れていた
      // S.hs：斜めの助走の間にたまった「向きのずれ」（自動運転の積分）は、越えたら忘れる
    if (b.auto || b.wd != null) { // 56回目b：欠場の手動の艇も自動で起こす
      b.A.pre = true; if (b.A.hold == null) b.A.hold = S.z;      // 越えるまでは自分の進路をまっすぐ
      // 38回目：起こす前（微速）は速さを微速の値として見積もる。隣の波で微速が少し速くなると、表の「全開で加速し始めた所」と取り違えて、残りの時間を短く見ていた（3号艇が2号艇の波で約0.03秒遅れた）
      if (g.oko == null && t + need(Math.min(S.u, table(eS(S)).idle), d, S) >= lured(w, b, t, g.aim)) fire(g, t, g.aim);
      return g.oko == null ? K.IDLE : Math.max(K.IDLE, thr);
    }
    if (g.oko == null && t > -14) { var a0 = hintST(b), a1 = lured(w, b, t, a0); if (a1 < a0 && t + need(Math.min(S.u, table(eS(S)).idle), d, S) >= a1) { fire(g, t, a0); g.pull = t; } }   // プレイヤーもつられる：自動で起こして全開。HOLD 秒たって、指で触れたら自分の操作に戻る
    if (g.pull != null) { if (t - g.pull < _LR.K.HOLD || !w.inp.on) return 1; g.pull = null; }
    if (thr < 0.05) g.free = true;                                // 大時計が動いたとき握ったままなら、一度放すまで起こしにしない
    if (g.oko == null && g.free && thr > K.OKO) g.oko = t;
    return g.oko == null ? K.IDLE : Math.max(K.IDLE, thr);
  }
  // ラインを越えるまではコースを変えられない（手動の艇。自動の艇は A.pre でまっすぐ）。スティックはレバーだけ効く。実際も、150m見透し線からはラインに正対して直進
  function locked(w, b) { return !!(w.sg && b.sg && !b.sg.over && !(b.pt && !b.pt.set)); } // ピット離れ〜コースに入るまで（pit.js）は動かせる
  // ラインまで自分の進路 z0 を保つモーター角 [rad]（波などで流されたときだけ、最大5°で戻す）
  function keep(b) {
    var S = b.S, hs = S.hs || 0, dz = _C.zLine(S.x, S.z, hs) - b.sg.z0, e = Math.atan2(dz, 40) + (hs ? Math.atan(hs) : 0) - S.psi - Math.atan2(S.v, Math.max(1, S.u)), lim = (S.u < 3 && Math.abs(dz) > 0.5 ? 14 : 5) * _PH.D;   // 60回目：微速で0.5m以上ずれているとき（ピット離れから入った直後）は14°まで
    return Math.max(-lim, Math.min(lim, 1.6 * e - 0.35 * S.r));
  }
  // 越えたあと：自分のハンドルの効き 0〜1（FREE_T 秒でなめらかに戻る）
  function ease(w, b) { var g = b.sg; if (!w.sg || !g || g.ovT == null) return 1; var x = (w.t - g.ovT) / K.FREE_T; return x >= 1 ? 1 : x * x * (3 - 2 * x); }
  // 起こしの目安が狙うST [s]。目安のひとこと（start_ui.js）と黄色いバーの両方がこれを使う
  function hintST(b) { return (b.ab ? _SK.stMean(b.ab.start) : K.HINT) - K.GRIP; }
  // 177回目：いまの艇を全開にして、レバー（ペラの力）が上がりきるまで先へ走らせる。t かかる時間 [s]・x 進む距離 [m]・u そのときの速さ。
  //  need と dist の表は「もう全開」の艇なので、緩めたあとに使うと、握り直して力が戻るまでの遅れ（約0.1秒）を見落としていた
  function grip(S) {
    if (S.thr >= K.GON) return { t: 0, x: 0, u: S.u }; var s = {}, k, n = 0, x0 = S.x, z0 = S.z; for (k in S) s[k] = S[k];
    while (s.thr < K.GON && n < 180) { _PH.step(s, { thr: 1, delta: 0 }, DT); n++; }
    return { t: n * DT, x: Math.sqrt((s.x - x0) * (s.x - x0) + (s.z - z0) * (s.z - z0)), u: s.u };
  }
  // いまから全開で行くと、目安のSTより何秒早くラインに着くか [s]（遅ければ負）
  function early(w, b) { var p = grip(b.S); return hintST(b) - clock(w) - p.t - need(p.u, togo(b.S) - p.x, b.S); }
  // 起こした後の黄色いバー：目安の時刻に起こして全開で行った艇が、今いるはずの切っ先の x。なければ null
  //  151回目（ユーザー決定 2026-12-28）：前は大時計の0秒が基準で、早めに起こしてバーまで緩めれば ST を0の近くへ合わせられた。今は合わせても目安のSTになる。0秒の位置は画面のどこにも出さない
  function barX(w, b) { var t = clock(w), g = b.sg, q = g && hintST(b) - t; if (!g || g.oko == null || g.over || q <= 0) return null; var p = grip(b.S); return _C.lineX(b.S.z) - (q > p.t ? p.x + dist(p.u, q - p.t, b.S) : p.x * q / p.t); }
  function stText(st, dq) { return dq === 'L' ? 'L' : st == null ? '—' : (dq === 'F' ? 'F' : '') + '.' + ('0' + Math.min(99, Math.floor(Math.abs(st) * 100 + 1e-6))).slice(-2); } // ST の書き方：.15／F.03／L
  return { K: K, headFor: headFor, runOf: runOf, table: table, need: need, bowX: bowX, togo: togo, clock: clock, tapAt: tapAt, put: put, hold: hold, begin: begin, wait: wait, lever: lever, locked: locked, keep: keep, ease: ease, hintST: hintST, early: early, barX: barX, stText: stText };
})();
if (typeof module !== 'undefined') module.exports = STG;
