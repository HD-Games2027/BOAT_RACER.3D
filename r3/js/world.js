// ===== レースの世界（WLD）：全艇の状態と、1コマ（1/120秒）進める手順 =====
// 画面・音・DOM・localStorage に依存しない単独のモジュール（node でも require できる）。描く側（3D・2D）はここの状態を読むだけにする。
//
// 世界 w = { t 物理の時刻s, t0 スタートの時刻, go 自分がスタートしたか, me 自分の艇, rivals 相手の艇[], opt 設定, inp 自分の入力, ev 出来事, wmap 引き波マップ, onStart・onHit・onMark・onWall 起きたときに呼ぶ関数（なくてよい） }
// 艇   b = { i 相手の番号(自分は-1), fr 枠番, S 物理の状態(PH), A 自動運転(AP), W 引き波の種(WK), wall 壁のどちら側か, auto 自動運転か, out 自動運転の出力{th,r}, cr ゴール後の巡航を始めた時刻（null＝していない） }
// 使い方： var w = WLD.make({ n: 5 }); WLD.setAuto(w, true); WLD.run(w, 120);
var WLD = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null;
  var _PH = rq ? rq('./phys.js') : PH, _AP = rq ? rq('./autopilot.js') : AP, _PL = rq ? rq('./plan.js') : PL, _AS = rq ? rq('./assist.js') : AS;
  var _WK = rq ? rq('./wake.js') : WK, _WM = rq ? rq('./wakemap.js') : WM, _C = rq ? rq('./course.js') : CRS, _SG = rq ? rq('./start.js') : STG, _CZ = rq ? rq('./cruise.js') : CRZ, _FL = rq ? rq('./foul.js') : FOUL, _PT = rq ? rq('./pit.js') : PIT, _LU = rq ? rq('./lineup.js') : LUP, _SL = rq ? rq('./stick_low.js') : SLOW, SPIN_ = rq ? rq('./spin.js') : SPIN, _RS = rq ? rq('./resist.js') : RES, _TH = rq ? rq('./think.js') : THK, _MO = rq ? rq('./motor.js') : MOT, _SK = rq ? rq('./skill.js') : SKL, _TC = rq ? rq('./tech.js') : TEC, _S1 = rq ? rq('./sashi1m.js') : S1M, _RT = rq ? rq('./retire.js') : RTR, _EN = rq ? rq('./entry.js') : ENT, _EV = rq ? rq('./env.js') : ENV, _WR = rq ? rq('./wreck.js') : WRK, _TL = rq ? rq('./turnline.js') : TLN, _TN = rq ? rq('./tune.js') : TUN, czO = { thr: 0, delta: 0 };
  var H = 1 / 120, RV_MAX = 5, IN_T = 0.3;   // IN_T：技ターンに入るとき、手動の操作から自動へつなぐ時間 [s]（59回目）
  var CUT_A = 19;             // 33回目o：自動の艇が保つ脚の迎え角の上限 [°]（ペラが空気を噛み始める 20°＝phys の svA の手前で舵を止める。腕の差はあとでここに入れる）
  var NEAR = 24;              // 引き波マップは艇のまわりだけ作る：波の広がり（10秒で約15m）＋艇の長さ＋0.1秒に進む距離 [m]
  // 戦法ごとの回り方の型
  var STRAT = {
    // LANE2（74回目）：2つ目のターンからの線。1周1Mは進入の並びで決まるので内のまま、そのあとは前が空くので、広く入って切る角を浅くする＝レバーを早く戻せて、出口が49→57km/h（1艇・平水）
    sen: { name: '先マイ', LANE: 10.5, LANE2: 17, TRIG: 46, DROP_LEV: 0.55, DROP_T: 1.2, RG: 14 },   // 78回目：DROP_LEV 0.76→0.55（回る円が大きくなり、前のままだと1周1Mの出口で39mまで膨らむので、しっかり落として小さく回る）。68回目：LANE 8→10.5（舞い幅を取る。線8mでは切り始めが1〜2m早いだけでマークの内へ入りそうになり、舵を戻して大きく膨らむ境目だった）、DROP_LEV 0.66→0.76（落としすぎず速さを残す）。66回目：0.7→0.66（phys の digS で浅い抜きの効きが減った分。1艇のタイムと出口幅が65回目と同じ）
    makuri: { name: 'まくり', LANE: 20, TRIG: 46, DROP_LEV: 1, DROP_T: 0, RG: 22 },
    sashi: { name: '差し', LANE: 9, TRIG: 31, DROP_LEV: 0.4, DROP_T: 1.1, RG: 22 }
  };
  function cfgOf(k) { var c = STRAT[k]; return { ST: k, LANE: c.LANE, LANE2: c.LANE2, LOOK: 40, TRIG: c.TRIG, DROP_LEV: c.DROP_LEV, DROP_T: c.DROP_T, RG: c.RG, CUT: 90, EXIT: 155, EXIT_LIM: 25, GAP: 3.5 }; }
  // 設定の初期値。st・pr は相手ごとの戦法・性格（0＝慎重〜1＝強気）、meSt は自分の自動運転の戦法（null＝共通の設定 AP.C）、seed は好みの線の乱数（null＝毎回ちがう）
  function defOpt() { return { n: 1, st: ['sen', 'sashi', 'makuri', 'sen', 'makuri'], pr: [0.5, 0.5, 0.5, 0.5, 0.5], wake: true, hit: true, cap: 90, meFr: 4, meSt: null, mePr: 0.5, seed: null, start: false, pit: false, mot: null, ab: null, env: null, tune: null, fight: false, fav: null, cmin: null, fixed: false, venue: null };   // fight：ピット離れからのとき、進入争いをする（93回目・lineup.js）。fav：枠番の順の得意戦法（なければ ab.tac、それもなければ st） // pit：start のとき、ピット離れから始める（33回目l）。
    // start：待機位置から大時計でスタートする（レース）。false＝横一線で待ち、握ると走り出す（練習）
  }

  var WLD_K = { CUT_A: CUT_A };
  function newA(w, b) {
    var o = w.opt, k = b.i < 0 ? o.meSt : o.st[b.i], A = k ? _AP.make(cfgOf(k)) : _AP.make();
    _PL.setPers(A, b.i < 0 ? o.mePr : o.pr[b.i]);
    if (o.seed != null) _AP.seed(A, (o.seed * 131 + b.fr * 37) % 1000);
    A.id = b.fr; if (k) tactic(A, k); return A;
  }
  // 戦法を付ける。cfgM＝状況がまくりなら切り替える先（shibori.js の favor）、cfg2＝2つ目のターンからの走り方（87回目：差し・まくりは1周1Mのもの。そのあとは全艇が先マイの型・LANE2 の線。ST1＝1周1Mの戦法）
  function tactic(A, k) { A.cfg = cfgOf(k); A.cfgM = k === 'sashi' ? cfgOf('makuri') : null; A.cfg2 = Object.assign(cfgOf('sen'), { LANE: STRAT.sen.LANE2, ST1: k }); }
  // 師匠のお手本（coach.js）の頭：戦法 k・性格 pers の自動運転を1つ。艇は動かさない
  function mindA(b, k, pers) { var A = _AP.make(cfgOf(k)); _PL.setPers(A, pers); A.id = b.fr; tactic(A, k); return A; }
  function place(S, x, z, psi) { S.x = x; S.z = z; S.psi = psi; return S; }
  // 47回目：艇の状態を新しく作る。機力は w.motOf（画面の側で決める関数）か opt.mot（枠番の順の配列）から。どちらもなければ全艇平均
  function newS(w, b) { b.mo = (w.motOf ? w.motOf(b) : w.opt.mot && w.opt.mot[b.fr - 1]) || null;
    // 48回目：選手の能力。w.abOf（画面）か opt.ab（枠番の順の配列）から。整備とペラはモーターに足してから物理の値にする
    b.ab = (w.abOf ? w.abOf(b) : w.opt.ab && w.opt.ab[b.fr - 1]) || null; var t = b.ab && b.ab.tac || (b.i < 0 ? w.opt.meSt : w.opt.st[b.i]);
    
    // 62回目：チルトとペラ。w.tuneOf（画面）か opt.tune（枠番の順の配列 {tilt, prop}）から。どちらもなければ −0.5°・バランス
    var q = (w.tuneOf ? w.tuneOf(b) : w.opt.tune && w.opt.tune[b.fr - 1]) || { tilt: _TN.K.BASE, prop: 'bal' }; b.tn = { tilt: _TN.limit(q.tilt, w.opt.env), prop: q.prop };
    var S = b.S = _TN.fit(_MO.fit(_PH.make(), _TN.prop(_SK.tune(b.mo, b.ab, t), b.ab, q.prop)), b.tn.tilt); _SK.fit(b, t); _TC.fit(b, t); b.s1 = b.rt = b.tl = b.tlK = null; _EV.apply(S, w.opt.env, w.t); if (w.opt.flow) S.cX = w.opt.flow; return S;
  }
  function newBoat(w, i, fr) {
    var b = { i: i, fr: fr, co: fr, mo: null, ab: null, sk: null, S: null, A: null, W: _WK.make(), wall: { side: 1 }, auto: i >= 0, out: { th: 0, r: 0 }, cr: null };
    b.S = newS(w, b); b.A = newA(w, b); return b;
  }
  function make(opt) {
    var o = defOpt(); for (var k in opt) o[k] = opt[k]; _C.setVenue(o.venue);   // 場の形（null＝今までのコース）
    var w = { t: 0, t0: 0, go: false, opt: o, me: null, rivals: [], inp: { th: 0, thr: 0, on: false }, ev: { hitT: 0, hitJ: 0, hitN: 0, jRow: 0, who: 0, mkT: 0, mkN: 0, mkRow: 0, foul: null, foulT: 0 }, wmap: _WM.make(), onStart: null, onHit: null, onMark: null, onWall: null, onFoul: null, motOf: null, tuneOf: null, _all: [], _src: [] };
    w.waveOf = function (b) { return waveQ(w, b.W); }; _FL.reset(w);
    w.me = newBoat(w, -1, o.meFr); place(w.me.S, _C.START.x, _C.START.z, _C.START.psi);
    setCap(w, o.cap); setN(w, o.n); return w;
  }
  // ---- 設定を変える ----
  function setCap(w, v) { w.opt.cap = v; _PH.P.wvCap = 1 - v / 100; } // 引き波の最も強い所での最高速度 %
  function restFrames(w) { var a = []; for (var k = 1; k <= 6; k++) if (k !== w.me.fr) a.push(k); return a; } // 相手は残りの枠を若い順に使う
  function setFrame(w, fr) { w.opt.meFr = w.me.fr = fr; var f = restFrames(w); w.rivals.forEach(function (b, i) { b.fr = f[i]; }); lineUp(w); }
  function setN(w, n) { // 相手の艇数
    w.opt.n = n = Math.max(0, Math.min(RV_MAX, n)); var f = restFrames(w);
    while (w.rivals.length < n) { var i = w.rivals.length, b = newBoat(w, i, f[i]); place(b.S, _C.START.x, _C.lineZ(b.fr), _C.START.psi); w.rivals.push(b); }
    w.rivals.length = n; lineUp(w);
  }
  function setStrat(w, i, k) { w.opt.st[i] = k; if (w.rivals[i]) tactic(w.rivals[i].A, k); }
  function setPers(w, i, v) { w.opt.pr[i] = v; if (w.rivals[i]) _PL.setPers(w.rivals[i].A, v); }
  function setAuto(w, on) { // 自分の自動運転
    w.me.auto = on; w.me.tp = null; if (on) { w.me.A = newA(w, w.me); w.me.A.k = w.me.tcH || 0; w.me.A.next = Math.cos(w.me.S.psi) >= 0 ? 0 : 1; if (w.sg && w.me.sg && !w.me.sg.over) _SG.hold(w.me); }
  }
  function driven(b) { return b.auto || b.cr != null || b.wd != null || !!b.tp; }   // いま自動運転が動かしているか（55回目：技ターン中の手動の艇も）
  // 55回目：手動の艇の技ターンを始める。自分の得意戦法の型で、いまいる線から回る
  function techStart(w, b) {
    var A = _AP.make(cfgOf(b.ab.tac || w.opt.meSt || 'sen')); _PL.setPers(A, w.opt.mePr); if (w.opt.seed != null) _AP.seed(A, (w.opt.seed * 131 + b.fr * 37) % 1000);
    A.id = b.fr; A.next = Math.cos(b.S.psi) >= 0 ? 0 : 1; A.k = b.tcH; b.A = A; b.thJ = null; b.thT = null; b.tpI = { t: w.t, d: b.inD, r: b.inT }; _TC.start(b, w.t); _EN.enter(A, b.S);
  }
  // 72回目（ユーザー決定）：フライング・出遅れになった艇は、その場で競走から外れる。当たりも物理もなしで、大外を通ってピットへ戻る（retire.js。b.rt が「外れている」印）。手動の艇も同じ
  function withdraw(w, b) {
    if (b.wd != null) return; if (!b.auto) { b.A = newA(w, b); b.A.next = Math.cos(b.S.psi) >= 0 ? 0 : 1; } b.tp = b.thJ = b.tl = null; b.A.pre = b.A.fin = false; b.A.ep = null; b.wd = w.t; if (b.sg) b.sg.over = true; _RT.begin(b);
  }
  function cruise(w, b) { // ゴール後：自動運転で流す（手動の艇も）
    if (b.cr != null) return; if (!b.auto) { b.A = newA(w, b); b.A.next = Math.cos(b.S.psi) >= 0 ? 0 : 1; } b.tp = null; b.cr = w.t; _CZ.begin(b);
  }
  // ---- 並べる・スタート・やり直し ----
  // 複数艇のときは横一直線（内から枠番の順）。相手は自分がスタートするまで止まって待つ
  function lineUp(w) {
    if (w.go) return; _C.setVenue(w.opt.venue);
    if (w.opt.start) { // 待機位置（start.js）
      w.sg = { t0: null }; [w.me].concat(w.rivals).forEach(function (b) { b.S = newS(w, b); b.W.pts.length = 0; b.A = newA(w, b); b.wall.side = 1; b.pt = null; b.co = b.fr; b.sl = null; _SG.put(w, b, b.i < 0 ? w.opt.mePr : w.opt.pr[b.i]); if (w.opt.pit) _PT.put(w, b); }); _LU.plan(w); return;
    }
    w.sg = null; w.me.pt = null; if (!w.rivals.length) return;
    place(w.me.S, _C.START.x, _C.lineZ(w.me.fr), _C.START.psi);
    w.rivals.forEach(function (b) { b.pt = null; b.S = place(newS(w, b), _C.START.x, _C.lineZ(b.fr), _C.START.psi); b.W.pts.length = 0; b.A = newA(w, b); b.wall.side = 1; });
  }
  function start(w) { if (w.go) return; w.go = true; w.t0 = w.t; if (w.onStart) w.onStart(); }
  function begin(w) { if (w.go || !w.sg) return; start(w); _SG.begin(w); if (_PT.on(w.me)) w.sg.t0 = w.t + _PT.K.T; } // 大時計を動かす（レース）
  // ピット離れ〜待機行動を飛ばして、全艇を待機位置へ。まだ始めていなければ始める
  function skipPit(w) {
    if (!w.sg || !_PT.any(w)) return; var go = w.go;
    if (w.lu) { // 進入争いがあるとき：同じ走りを、引き波なし・描画なしで最後まで進める（引き波の計算が時間の8割。待機の速さではほとんど効かない）
      if (!go) begin(w); var wk = w.opt.wake; w.opt.wake = false; w.inp.on = false; w.inp.thr = w.inp.th = 0; while (_PT.any(w)) step(w, H); w.opt.wake = wk; [w.me].concat(w.rivals).forEach(function (b) { b.W.pts.length = 0; b.pt.late = false; }); _SG.wait(w); return;
    }
    [w.me].concat(w.rivals).forEach(function (b) { var a = b.sg.aim; b.S = newS(w, b); b.W.pts.length = 0; b.wall.side = 1; b.pt = null; _SG.put(w, b, 0.5); b.sg.aim = a; b.A.next = 0; });
    if (go) _SG.begin(w); else begin(w);
    _SG.wait(w);
  }
  function reset(w) {
    var m = w.me; m.cr = m.wd = null; m.tc1 = 0; // 56回目b：wd（欠場）も消す。残ると次のレースで自動運転がレバーを握り続け、起こせなかった
    if (m.auto) m.A = newA(w, m);
    m.S = place(newS(w, m), _C.START.x, _C.START.z, _C.START.psi); m.wall.side = 1; m.W.pts.length = 0;
    w.t0 = w.t; w.go = false; w.ev.hitN = 0; w.ev.foulT = 0; _FL.reset(w); w.rivals.length = 0; setN(w, w.opt.n);
  }
  // ---- 1コマ進める ----
  function waveQ(w, own) { var srcs = w._src; return function (x, z) { return _WM.query(w.wmap, srcs, x, z, w.t, own); }; }
  function gather(w) { // 全艇の状態と引き波の種を並べる（0番＝自分）
    var all = w._all, src = w._src, n = w.rivals.length + 1; all.length = src.length = n;
    for (var i = 0; i < n; i++) { var b = i ? w.rivals[i - 1] : w.me; b.S._A = b.rt || b.S.cap ? null : driven(b) ? b.A : _TH.guess(b, function () { return mindA(b, 'sen', 0.5); }, w.t); b.A.id = b.fr; all[i] = b.rt ? null : b.S; src[i] = b.W; }   // 外れた艇は null＝ほかの艇からは見えない・当たらない。外れる前に立てた引き波だけは残って消えていく
  }
  // 94回目：待機行動中の手動の舵。セミアシスト（レース中のターン用）は通さない（ピットの前で左へ切っても、「出口の切り戻し」がまっすぐへ戻し続けて曲がれなかった）
  function pitDelta(S, th) { _AS.reset(); _AS.st.mode = 0; _AS.st.act = 0; return _SL.delta(_PH, S, th); }
  // 1艇：操作を決める → 引き波 → 物理 → 帯（マークの中心まで）・スタンド。戻り値＝マークの根元に触れた撃力
  function stepBoat(w, b, h) {
    if (b.rt) { _RT.drive(b, h); return 0; }   // 72回目：外れた艇は通り道の上を動かすだけ
    if (b.S.cap) { b.inT = b.inD = 0; b.tp = null; _PH.step(b.S, { thr: 0, delta: 0 }, h); _C.hitWall(b.S, b.wall, h); _C.hitStand(b.S, h); return 0; }   // 転覆した艇：操作はなく、水面に残る
    var S = b.S, q = w.opt.wake ? waveQ(w, b.W) : null, thr, delta;
    if (_PT.on(b)) { _PT.drive(w, b, h, czO, b.i < 0 ? w.inp : null, b.auto ? 0 : pitDelta(S, w.inp.th)); thr = czO.thr; delta = czO.delta; b.out.th = _AP.deltaToStick(_PH, delta); b.out.r = thr; }
    else if (driven(b)) { b.A.er = _SK.late(b, b.A); b.A.em = _SK.mean(b); _AP.sense(b.A, S, w._all, h, q); b.out = _AP.step(_PH, b.A, S, h); thr = b.out.r; delta = _PH.holdCut(S, _PH.stickToDelta(b.out.th), WLD_K.CUT_A); if (b.cr != null) { _CZ.shape(b, w.t - b.cr, thr, delta, h, czO, w._all); thr = czO.thr; delta = czO.delta; } else if ((b.auto || b.tp) && b.wd == null) { var rs = _RS.decide(w, b, thr, delta); if (rs) { thr = rs.thr; delta = rs.delta; } }  if ((b.auto || b.wd != null) && b.cr == null && _SG.locked(w, b)) delta = _SG.keep(b); }   // 38回目：自動の艇も、ラインまでは手動と同じ当て舵（最大5°）で自分のコースを保つ（前は1Mへの進路の舵のままで、隣の波で2.5°振れて0.7m流され、STが0.02秒遅れた） // 36回目：当てられて、抵抗すると得なら抵抗する（resist.js） // ゴール後の流し方は cruise.js
    else { thr = w.inp.thr; S.pre = _SG.locked(w, b); if (S.pre) { _AS.st.mode = 0; delta = _SG.keep(b); } else if (_TC.held(b, w.t, w.inp.on)) { _AS.st.mode = 0; _TC.hold(b, w._all, czO); thr = czO.thr; delta = czO.delta; } else { delta = _AS.delta(_PH, S, w.inp.th) * _SG.ease(w, b); if (_AS.C.ON) delta = _PH.holdCut(S, delta, WLD_K.CUT_A + Math.min(0, _PH.vaOf(S))); } var mx = _TC.mix(b, w.t); if (mx < 1) { delta = b.tpD + (delta - b.tpD) * mx; thr = b.tpR + (thr - b.tpR) * mx; } } // セミがOFFならスティックどおり
    if (b.tp && b.tpI && w.t - b.tpI.t < IN_T) { var im = Math.max(0, (w.t - b.tpI.t) / IN_T); im = im * im * (3 - 2 * im); delta = b.tpI.d + (delta - b.tpI.d) * im; thr = b.tpI.r + (thr - b.tpI.r) * im; }   // 59回目：手動から自動へもなめらかにつなぐ
    if (w.sg && !_PT.on(b)) thr = _SG.lever(w, b, thr); // ラインを越えるまで：待機の微速・起こし
    b.A.slw = !!b.slow; if (b.slow) thr = Math.min(thr, _WR.gov(S, _WR.pace(S, w._all, b.slow), h)); else S.gvI = 0;   // 事故のとき：全艇を約30km/hに抑える（wreck.js）
    b.inT = thr; b.inD = delta; // この1コマの操作（不良航法の判定が使う）
    _PH.step(S, { thr: thr, delta: delta, wv: q ? _PH.wave(S, q) : null }, h);
    if (b.sk && b.cr == null && b.wd == null && !(b.sg && !b.sg.over)) { _SK.tick(b, h); if (b.i < 0) _TC.count(b); if (b.auto) { _TC.tick(b, w._all); } else { if (_TC.hand(b, w.t)) techStart(w, b); _TC.pilot(b, w.t); } }   // 体力はラインを越えてからゴールまで
    var on = _C.hitWall(S, b.wall, h), jm = 0; _C.hitStand(S, h);
    if (on) { if (_C.nearMark(S)) { jm = S.barJ; if (w.onMark) w.onMark(b, jm); } else if (w.onWall) w.onWall(b); } // マークの根元に触れたらマーク、ほかは帯として数える
    return jm;
  }
  function collideAll(w, pit) {
    var all = w._all, ev = w.ev;
    for (var i = 0; i < all.length; i++) for (var j = i + 1; j < all.length; j++) {
      if (!all[i] || !all[j]) continue; var J = _PH.collide(all[i], all[j]); if (!(J > 0.01)) continue;
      if (!pit) { _FL.hit(w, i, j, J); if (w.onHit) w.onHit(i, j, J); } // 待機行動中の接触は、レースの記録・不良航法に数えない
      var a = all[i], b = all[j], fb = w.rivals[j - 1].fr;
      SPIN_.touch(a, J); SPIN_.touch(b, J); if (!pit) { _SK.hit(i ? w.rivals[i - 1] : w.me, J); _SK.hit(w.rivals[j - 1], J); }
      if (!pit && J > 5) { var bs = [w.me].concat(w.rivals); a.ctB = bs[j]; a.ctT = w.t; b.ctB = bs[i]; b.ctT = w.t; } // 36回目：最後に当たった相手（resist.js） // 33回目m：はじかれて回りすぎたときの当て舵（spin.js）
      b.jRow = (b.jRow || 0) + J; b.jWho = i ? w.rivals[i - 1].fr : w.me.fr;
      if (i) { a.jRow = (a.jRow || 0) + J; a.jWho = fb; }
      else { if (ev.hitT <= 0) { ev.hitN++; ev.hitJ = 0; } ev.hitJ = Math.max(ev.hitJ, J); ev.hitT = 0.8; ev.jRow += J; ev.who = fb; }
    }
  }
  // 川の流れ：引き波も水ごと運ばれる
  function drift(w, dx) { [w.me].concat(w.rivals).forEach(function (b) { for (var P = b.W.pts, i = 0; i < P.length; i++) P[i].x += dx; }); }
  function step(w, h) {
    h = h || H; var o = w.opt, ev = w.ev, i;
    ev.hitT -= h; ev.mkT -= h; gather(w); if (o.flow && w.go) drift(w, o.flow * h);
    if (o.wake && (w.t - w.wmap.t >= _WM.C.RATE || w.t < w.wmap.t)) _WM.build(w.wmap, w._src, w.t, _PL.K.ON ? w._all : null, NEAR); // 引き波マップは0.1秒ごとに作り直す
    if (!w.go && !w.sg && (w.me.auto || w.inp.thr > 0.01)) start(w); // 自分がスタートしたら相手も走り始める
    if (w.sg && !w.go) { w.t += h; return; } // 待機位置で、大時計が動くのを待っている
    if (w.go && !(w.sg && _PT.any(w))) { var ue = _EN.tick(w); ue += _S1.tick(w, ue); _TH.tick(w, ue + _TL.tick(w, ue)); }   // 42回目：先読み（think.js）・56回目：1周1Mの差しの入り方（sashi1m.js）
    if (w.lu && !w.lu.tac && w.go && !_PT.any(w)) { w.lu.tac = true; [w.me].concat(w.rivals).forEach(function (b) { if (b.co !== b.fr) tactic(b.A, _LU.tacOf(b.lu.fav, b.co)); }); }   // コースが変わった艇は、そのコースの戦法で走る
    var jm = stepBoat(w, w.me, h);
    if (jm > 0.01) { if (ev.mkT <= 0) ev.mkN++; ev.mkT = 0.8; ev.mkRow += jm; }
    if (w.go) for (i = 0; i < w.rivals.length; i++) stepBoat(w, w.rivals[i], h);
    var pit = !!w.sg && _PT.any(w); if (!pit) _FL.before(w, h); if (o.hit) collideAll(w, pit); if (!pit) _FL.after(w, h);
    if (!w.me.rt && !w.me.S.cap) _WK.emit(w.me.W, w.me.S, w.t, h, _PH.P); for (i = 0; i < w.rivals.length; i++) if (!w.rivals[i].rt && !w.rivals[i].S.cap) _WK.emit(w.rivals[i].W, w.rivals[i].S, w.t, h, _PH.P);
    w.t += h;
  }
  // 記録の1行ぶんの撃力を読み終えたら0に戻す
  function clearRow(w) { w.ev.jRow = w.ev.mkRow = 0; w.rivals.forEach(function (b) { b.S.jRow = 0; b.rsRow = 0; }); }
  return { H: H, K: WLD_K, RV_MAX: RV_MAX, STRAT: STRAT, make: make, setCap: setCap, setFrame: setFrame, setN: setN, setStrat: setStrat, setPers: setPers, setAuto: setAuto, driven: driven, cruise: cruise, mindA: mindA, withdraw: withdraw, start: start, begin: begin, skipPit: skipPit, reset: reset, step: step, clearRow: clearRow };
})();
if (typeof module !== 'undefined') module.exports = WLD;
