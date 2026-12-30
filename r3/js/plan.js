// ===== 進路の判断と譲り合い（2026-12-10 14回目・統合方針「進路と戦法」「コーナーの優先と譲り方」） =====
// 自動運転（autopilot.js）から呼ぶ。描画には依存しない単独のモジュール（node でも読める。統合のときに2D・3D共通で使う）
//  ・波の損：前の艇の引き波を「禁止」ではなく「損（失う距離 m）」で数える。筋に乗る損は autopilot の entryPlan（EP_WK）、横切る損はここ
//  ・判断し続ける：出口から RE_DT 秒ごとに進路を評価し直し、今の計画より MARGIN 以上よいときだけ乗り換える（ふらつき防止）
//  ・優先（33回目r・ユーザー決定）：前の艇（半艇身 FR_L 以上前）だけ。並んでいる間は、内も外も譲らない
//  ・譲る：約 YLD_T 秒先を予測し、優先の相手との最接近が間隔を切りそうなら、損の小さい順に「切りを戻す → レバーを落とす → 両方」
//  ・性格 pers（0＝慎重〜1＝強気）：波の損の重み・乗り換えの余裕・譲る間隔・外へ持ち出す決断に掛かる
var PL = (function () {
  var K = {
    ON: 1,             // 14回目の判断（判断し続ける・横切る損・譲り合い）の入・切（0で13回目と同じ）
    RE_DT: 0.25,       // 進路を評価し直す間隔 [s]
    HOLD: 3.0,         // 乗り換えたら、この時間は乗り換えない [s]
    HOLD_T: 1.0,       // 候補「今の横の動きのまま止まる位置」＝今の位置＋横の速さ×この時間 [s]
    REV: 99,           // 今動いている向きと逆へ戻す乗り換えは、余裕をこの倍に（実質、横に並ぶ艇の前を横切る・同じ位置になる（罰点1000）ときだけ）
    MARGIN: 4.0,       // 乗り換えに要る得（罰点の差）。性格で ×(1.3−0.6·pers)
    // 横切る損（84回目に測り直した（検証/calib.js）。前の艇の後ろを −6→＋6m へ横切ると、間10m 0.96m・20m 0.69m・35m 0.39m 遅れる。前の値は14回目の強い引き波のときの 3.6・0.04・0.5 で、後ろの艇がよけすぎて大回りしていた）
    XC0: 1.15, XC1: 0.022, XCMIN: 0.3,  // 波の対（左右の波頭）を横切る損 [m]＝max(XCMIN, XC0−XC1·間)×(20/前の艇の速さ)。波頭1本はその半分
    XLOOK: 60,         // これより前の艇の波は数えない [m]
    Y0: 0.95, CY: 1.1, // 波頭の横の位置＝Y0＋CY·(間/速さ)（wake.js の広がり：全速で約1.1m/s）
    SHORT: 30,         // 進路の形：決めた位置へ早めに（この距離で）移る案も比べる [m]（越えるなら早め・一気に）
    SHORT_R: 6,        // 66回目：早めに移る形でも、横へ動く量のこの倍の距離は使う [倍]（6倍で最も急な所が約14°）。前は20m寄せるのも30mの間で、ターンを出た直後に約40°切り込み、加速できずに1〜2秒損していた。0＝前の動き
    CROSS_OK: 1.5, CROSS_OKP: 2.5, // 見直し（adjust：締め・ずらす・外へ振る）で外へ移るときに許す横切る損 [m]＝CROSS_OK＋CROSS_OKP·pers（13回目までの outStop＝0.04m以上の波は越えない、の置き換え）
    // 譲り合い
    YLD_T: 1.9, YLD_DT: 0.1, // 予測する時間・刻み [s]【171回目：1.4→1.9。レバーを緩めたときの減り方が弱くなり（170回目）、同じだけ速さを合わせるのに時間がかかるので、早めに見る】
    YLD_EV: 0.1,       // 判断する間隔 [s]
    YLD_GAP0: 0.8, YLD_GAP1: 0.6, // 譲る間隔（艇の中心どうし HIT_D＋この値）＝GAP0−GAP1·pers（慎重0.8m〜強気0.2m）
    HIT_D: 2.3,        // 艇の中心どうしがこれより近ければ当たる [m]（autopilot と同じ）
    FR_L: 1.5,         // これ以上前に出ていれば「前の艇」＝優先 [m]（約半艇身）。これ未満は並び＝どちらも譲らない
    DEC: 4.8,          // レバーを落とした（0）ときの減速 [m/s²]【171回目：4.5→。170回目の物理で測った値：45〜75km/hのまっすぐで4.8、切り20°で5.0〜5.6】
    OPEN_K: 0.8,       // 切りを戻すとき、回頭の速さ・スティックをこの倍に
    YLD_GAPT: 0.5,       // 30回目：ターン中は譲る間隔をこれだけ広げる [m]（回っている艇どうしは近づく速さが大きい）
    OPEN_K2: 0.6, // 30回目：それで足りないときに、もっと大きく戻す（握って外を回る艇が、出口で内の差しの艇へ巻き込まないように）
    LV1: 0.6, LV2: 0.3, // 譲るときに落とすレバー（ターン中は LV1 まで：落とすほど艇首が沈んで小さく回り、マークの内へ巻き込むため）
    DIG_R: 0.15,       // 【171回目：0.6→。測った値：レバー0.6で1.03〜1.08倍、0で1.04〜1.16倍】 ターン中にレバーを落としたときの回頭の増え（予測）：r×(1＋DIG_R·(1−レバー))
    MK_CLR: 2.3,       // ターン中の候補は、予測の線がマークの中心にこれより近づくなら使わない [m]（マーク半径0.55＋艇の半幅0.68＋余裕。23回目：3.0→2.3）
    // 23回目：譲り方の直し
    LAG: 0.25,         // 自分の操作が効き始めるまでの時間 [s]（切りを戻す・レバーを落とす動きをこの分遅らせて予測する）
    MK_REL: 0.3,       // ターン中の候補を外すのは、そのままの線よりこれ以上マークへ寄り、しかも MK_CLR を切るときだけ [m]
    PUSH_LEV: 0.4, PUSH_T: 0.15, // 前の艇に追突した直後：押し続けないようレバーをここまで落とす・そう見なすまでの時間 [s]
    IN_F: 3.5, // 24回目：内に並ぶ（前後 IN_F m 以内）相手には、ターン中はレバーを落とさず切りを戻して譲る
    MK_T: 2.0          // マークとの間は、この時間先まで予測して見る [s]（レバーを落とすと小さく回り、1秒より先でマークに寄るため）
    ,
    // 33回目k：直線で横から寄せられたら、レバーを落とさず、空いている側へ進路を変えてよける
    // 33回目z：直線で並んで押し合ったら、前にいる艇が押し込める（重心が艇尾寄りなので、艇首を押される側が負ける）。艇首側で触れている自動の艇は押されるほうへ逃げる
    // 34回目：マークへの進入で横に並んだら、相手へ寄せる（内の艇は外の艇の舞い幅を消して切り始めを遅らせ、外の艇は内の艇を絞る）。性格が強気なほどよくやる
    YS_S0: 50, YS_S1: 135, YS_OS1: 100, YS_OMAX: 2.5,   // 38回目：外の艇へ寄せる（内の艇が張る）のはマークの50m手前まで・寄せ始めの線から2.5mまで（切る前に内の線へ戻れるように）
    YS_OVL: 3.5, YS_R: 9, YS_SEP: 1.9, YS_P: 1.2, YS_RATE: 1.2,   // 区間（マークの100m手前〜15m手前）・横に並ぶ前後の幅・相手がこれより遠ければ寄せない・これより近ければもう寄せない [m]（寄せた先の中心どうしは、譲るときと同じ HIT_D＋YLD_GAP0−YLD_GAP1×性格）、やる確率＝性格×YS_P、寄せる速さ [m/s]
    PR_F: 0.2, PR_L: 1.9, PR_X: 3.4, PR_STEP: 1.5, PR_KEEP: 0.8,   // 相手がこれだけ前・横の中心がこれ以内・前後がこれ以内なら触れている [m]、逃げる幅 [m]、逃げ終わってもその線を保つ [s]
    DG_T: 2.5,         // 何秒先までの予測で、寄せられていると見るか [s]（横へ動くのはレバーより時間がかかるので YLD_T より早め）
    DG_V: 0.5,         // 相手がこれ以上の速さで自分の側へ横に動いているとき [m/s]
    DG_L: 1.5,         // 相手がこれ以上横にいるとき（真正面の遅い艇は、今までの進路の決め方とレバーにまかせる）[m]
    DG_AIM: 1.5,       // 相手が何秒先にいる横位置をもとに、よける先を決めるか [s]
    DG_ADD: 0.4,       // よけた先で、譲る間隔に足す余裕 [m]
    DG_VM: 3.2, DG_AC: 2.6, // よける動きの予測：横の速さの上限 [m/s]・その増え方 [m/s²]
    DG_LOOK: 22,       // よけるときに前を見る距離 [m]（ふだんは40）
    DG_S0: -140, DG_S1: 100, DG_HI: 40, // 使う区間（マークの50m手前まで）・よけてよい外の限り [m]
    DG_KEEP: 1.5, DG_OK: 2.45, // よけ終わってもその線を保つ時間 [s]（元の線へすぐ戻ると、また寄せられてレバーを落とす）・よける予測の最接近がこれ以上ならレバーは落とさない [m]
    DG_SIDE: 3.0, DG_BK: 6.5 // よけた先の艇との横の間隔・前後この範囲の艇を見る [m]
  };
  var clamp = (typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./util.js') : UTL).clamp;
  // 性格：0（慎重）〜1（強気）。なければ 0.5
  function pers(A) { return A && A.pers != null ? A.pers : 0.5; }
  function setPers(A, p) { A.pers = clamp(p, 0, 1); }
  function wWave(A) { return 1.4 - 0.8 * pers(A); }            // 波の損の重み：慎重1.4〜強気0.6
  function margin(A) { return K.MARGIN * (1.3 - 0.6 * pers(A)); }
  function crossOK(A) { return K.CROSS_OK + K.CROSS_OKP * pers(A); }
  // ---- 横切る損 ----
  // path(s) → 自分の線 d（自分の直線の座標）。fronts：{ rl 前への距離, U 速さ, lane(s) その艇の線 }
  //  前の艇の波頭は、その艇の線 ± Y（間が大きいほど外へ広がっている）。自分の線がそこを横切るたびに損を足す
  function crossCost(s0, s1, path, fronts) {
    var cost = 0, n = 0;
    if (!fronts.length || s1 <= s0) return { cost: 0, n: 0 };
    var N = Math.max(8, Math.ceil((s1 - s0) / 1.5));
    for (var k = 0; k < fronts.length; k++) {
      var q = fronts[k]; if (q.rl <= 1.5 || q.rl > K.XLOOK) continue;
      var U = Math.max(q.U, 10), Y = K.Y0 + K.CY * q.rl / U;
      var half = 0.5 * Math.max(K.XCMIN, K.XC0 - K.XC1 * q.rl) * (20 / U);
      var pL = null, pR = null;
      for (var j = 0; j <= N; j++) {
        var s = s0 + (s1 - s0) * j / N;
        if (s > s0 + q.rl + 150) break;                   // その艇がまだ通っていない所は数えない（通るまでに自分も進むので、前の艇の線は先まである）
        var od = q.lane(s), my = path(s), eL = my - (od - Y), eR = my - (od + Y);
        if (pL != null && (eL > 0) !== (pL > 0)) { cost += half; n++; }
        if (pR != null && (eR > 0) !== (pR > 0)) { cost += half; n++; }
        pL = eL; pR = eR;
      }
    }
    return { cost: cost, n: n };
  }
  // ---- 優先 ----
  // S から見て O が優先か：1＝O が優先（S が譲る）、−1＝S が優先、0＝並び（どちらも譲らない）
  //  33回目r：前の艇だけが優先。前後の差 f（S の向きで）が FR_L 未満なら並び。内・外は見ない
  function prio(S, O) {
    var f = (O.x - S.x) * Math.cos(S.psi) - (O.z - S.z) * Math.sin(S.psi);
    return Math.abs(f) < K.FR_L ? 0 : f > 0 ? 1 : -1;
  }
  // ---- 予測（運動学：今の前速・横速・回頭を保つ。自分は候補ごとに減速・回頭を変える） ----
  function path(S, du, kr, T, dt, out, mk, lag) {
    var x = S.x, z = S.z, psi = S.psi, u = S.u, v = S.v, r = S.r * kr, n = 0;
    if (mk) mk.g = 1e9;
    lag = lag || 0; var r0 = S.r;
    for (var t = dt; t <= T + 1e-6; t += dt) {
      var ac = t > lag; r = ac ? r0 * kr : r0;
      u = Math.max(3, u - (ac ? du : 0) * dt); psi += r * dt;
      var cr = psi + Math.atan2(v, Math.max(1, u)), sp = Math.hypot(u, v);
      x += Math.cos(cr) * sp * dt; z -= Math.sin(cr) * sp * dt;
      out[n++] = x; out[n++] = z;
      if (mk) mk.g = Math.min(mk.g, Math.hypot(x - mk.x, z - mk.z));
    }
    return n;
  }
  var bufS = [], bufO = [];
  function minGap(nS, nO) { var g = 1e9; for (var i = 0; i < Math.min(nS, nO); i += 2) g = Math.min(g, Math.hypot(bufS[i] - bufO[i], bufS[i + 1] - bufO[i + 1])); return g; }
  // 24回目：候補の線（bufS）と、譲る相手以外の艇とのすき間の最小。そのまま走っても近い分は数えない（戻したせいで寄るときだけ）
  var bufT = [];
  function otherGap(S, OS, W, nS, gap) {
    var m = 1e9;
    for (var i = 0; i < OS.length; i++) {
      var O = OS[i]; if (!O || O === S || O === W || Math.hypot(O.x - S.x, O.z - S.z) > 12) continue;
      var nO = path(O, clamp(-(O.du || 0), 0, 8), 1, K.YLD_T, K.YLD_DT, bufO), g = minGap(nS, nO); if (g >= gap) continue;
      var n0 = path(S, 0, 1, K.YLD_T, K.YLD_DT, bufT), g0 = 1e9; for (var j = 0; j < Math.min(n0, nO); j += 2) g0 = Math.min(g0, Math.hypot(bufT[j] - bufO[j], bufT[j + 1] - bufO[j + 1]));
      if (g < g0 - 0.1) m = Math.min(m, g);
    }
    path(W, clamp(-(W.du || 0), 0, 8), 1, K.YLD_T, K.YLD_DT, bufO);   // 譲る相手の予測に戻す
    return m;
  }
  // 譲る：今のレバー lev・切り cut（スティック角）を受け取り、譲るなら変えて返す。turn＝ターン中か
  //  候補（損の小さい順）：そのまま → 切りを戻す（ターン中だけ） → レバー LV1 → 両方 → レバー LV2。間隔を保てる最初のもの。どれもだめなら一番離れるもの
  var CANDS = [[1, 1, 0], [1, K.OPEN_K, 1], [1, K.OPEN_K2, 1], [K.LV1, 1, 0], [K.LV1, K.OPEN_K, 1], [K.LV2, 1, 0]];
  function yieldIn(A, S, OS, lev, cut, turn, mx, mz) {
    if (!K.ON || !OS) return null;
    // 判断は YLD_EV 秒ごと。その間は前の答えを保つ
    if (A._yt != null && A.tt - A._yt < K.YLD_EV) return A._ya;
    A._yt = A.tt; A._ya = null;
    var gap = K.HIT_D + K.YLD_GAP0 - K.YLD_GAP1 * pers(A) + (turn ? K.YLD_GAPT : 0), worst = null;
    for (var i = 0; i < OS.length; i++) {
      var O = OS[i]; if (!O || O === S) continue;
      var dd = Math.hypot(O.x - S.x, O.z - S.z); if (dd > 25) continue;
      if (prio(S, O) !== 1) continue;            // 相手が優先のときだけ譲る（自分が優先なら相手が譲る）
      var nO = path(O, clamp(-(O.du || 0), 0, 8), 1, K.YLD_T, K.YLD_DT, bufO);
      var nS = path(S, 0, 1, K.YLD_T, K.YLD_DT, bufS);
      var g0 = minGap(nS, nO); if (g0 >= gap) continue;
      if (!worst || g0 < worst.g) worst = { O: O, g: g0 };
    }
    if (!worst) return null;
    var nO2 = path(worst.O, clamp(-(worst.O.du || 0), 0, 8), 1, K.YLD_T, K.YLD_DT, bufO);
    var best = null, bg = -1, mk = { x: mx, z: mz, g: 1e9 }, g00 = 1e9;
    if (turn) { path(S, 0, 1, K.MK_T, K.YLD_DT, bufS, mk); g00 = mk.g; }
    var wx = worst.O.x - S.x, wz = worst.O.z - S.z, cS = Math.cos(S.psi), sS = Math.sin(S.psi), inner = -wx * sS - wz * cS > 0.8 && Math.abs(wx * cS - wz * sS) < K.IN_F; var outer = -wx * sS - wz * cS < -0.8;
    for (var c = 1; c < CANDS.length; c++) {
      var cd = CANDS[c]; if (cd[2] && !turn) continue;
      var lv = Math.min(lev, cd[0]); if (turn && lv < K.LV1) continue;
      if (turn && cd[0] < 1 && inner) continue;   // 24回目：譲る相手が内に並んでいるとき、レバーを落とすと艇首が沈んで小さく回り、相手の前へ切り込む。切りを戻すだけにする
      if (turn && cd[1] < 1 && outer) continue;   // 37回目B：譲る相手が外（右）にいる＝自分が内（差し）。切りを戻すと外へふくらんで相手へ寄る（マークの面を真下へ流れていた）→ レバーだけで譲る
      var du = (1 - lv) * K.DEC, kr = cd[1] * (turn ? 1 + K.DIG_R * (1 - lv) : 1);
      if (turn) { path(S, du, kr, K.MK_T, K.YLD_DT, bufS, mk, K.LAG); if (mk.g < K.MK_CLR && mk.g < g00 - K.MK_REL) continue; }   // マークに巻き込む候補は使わない
      var nS2 = path(S, du, kr, K.YLD_T, K.YLD_DT, bufS, null, K.LAG), g = minGap(nS2, nO2);
      if (cd[2]) g = Math.min(g, otherGap(S, OS, worst.O, nS2, gap));
      if (g >= gap) { best = { lev: lv, cut: cut * cd[1], c: c }; break; }
      if (g > bg) { bg = g; best = { lev: lv, cut: cut * cd[1], c: c }; }
    }
    A._ya = best; A.yN = (A.yN || 0) + 1;
    return best;
  }
  // 33回目k：直線で、優先の艇が横から寄ってきたときのよける先。返り値 { d：ねらう線, ok：よけるだけで間隔を保てるか }。よけなくてよい・よける場所がないなら null
  //  dir＝次のマークの向き（x の符号）。線 d は中央線から外への距離
  function dodge(A, S, OS, dir) {
    if (!K.ON || !OS || S.x * dir < K.DG_S0 || S.x * dir > K.DG_S1) return A._dk = null;
    var r = dodge1(A, S, OS, dir);
    if (r) { A._dk = { d: r.d, t: A.tt }; return r; }
    return A._dk && A.tt - A._dk.t < K.DG_KEEP ? { d: A._dk.d, ok: false, keep: true } : null;   // よけ終わり：しばらくその線のまま
  }
  function dodge1(A, S, OS, dir) {
    if (A._dt != null && A.tt - A._dt < K.YLD_EV) return A._da;
    A._dt = A.tt; A._da = null;
    var gap = K.HIT_D + K.YLD_GAP0 - K.YLD_GAP1 * pers(A), d = S.z * dir, vd = latV(S, dir), vs = fwdV(S, dir), best = null, i, O;
    for (i = 0; i < OS.length; i++) {
      O = OS[i]; if (!O || O === S || Math.cos(O.psi) * dir < 0.5 || O.z * dir < -2) continue;
      var dx = (O.x - S.x) * dir, dy = O.z * dir - d, side = dy > 0 ? -1 : 1, vo = latV(O, dir), fo = fwdV(O, dir);
      if (Math.abs(dx) > 14 || Math.abs(dy) < K.DG_L || vo * side < K.DG_V || prio(S, O) !== 1) continue;
      var g0 = 1e9, g1 = 1e9, t, y = d, v = vd, v0 = side * Math.min(0, side * vd);  // g0：よけずに今の線を行く（相手へ寄っていればその分も）、g1：よけたときの最接近
      for (t = K.YLD_DT; t <= K.DG_T + 1e-6; t += K.YLD_DT) {
        var ox = dx + (fo - vs) * t, oy = d + dy + vo * t;
        if (t > K.LAG) v = side * Math.min(K.DG_VM, side * v + K.DG_AC * K.YLD_DT);
        y += v * K.YLD_DT;
        g0 = Math.min(g0, Math.hypot(ox, oy - d - v0 * t)); g1 = Math.min(g1, Math.hypot(ox, oy - y));
      }
      if (g0 < gap + K.DG_ADD && (!best || g0 < best.g0)) best = { O: O, g0: g0, g1: g1, side: side, d: d + dy + vo * K.DG_AIM + side * (gap + K.DG_ADD) };
    }
    if (!best) return null;
    var sd = best.side, to = sd > 0 ? Math.min(K.DG_HI, Math.max(d, best.d)) : Math.max(4, Math.min(d, best.d));
    for (i = 0; i < OS.length; i++) {                                  // よける先に並ぶ艇がいれば、その手前まで
      O = OS[i]; if (!O || O === S || O === best.O || O.z * dir < -2 || Math.abs(O.x - S.x) > K.DG_BK) continue;
      var od = O.z * dir; if ((od - d) * sd > 0) to = sd > 0 ? Math.min(to, od - K.DG_SIDE) : Math.max(to, od + K.DG_SIDE);
    }
    if ((to - d) * sd < 0.3) return null;                              // よける場所がない → 今までどおりレバーで譲る
    return A._da = { d: to, ok: best.g1 >= K.DG_OK && Math.abs(to - best.d) < 1.5 };
  }
  // 33回目z：並んで触れていて、相手が少しでも前（自分の艇首側を押されている）なら、押されるほうへ逃げる線を返す。なければ null
  function pressed(A, S, OS, dir) {
    if (!K.ON || !OS) return null;
    var d = S.z * dir, best = null;
    for (var i = 0; i < OS.length; i++) {
      var O = OS[i]; if (!O || O === S || Math.cos(O.psi - S.psi) < 0.9) continue;
      var dx = (O.x - S.x) * dir, dy = O.z * dir - d;
      if (dx < K.PR_F || dx > K.PR_X || Math.abs(dy) > K.PR_L) continue;
      if (!best || dx > best.dx) best = { dx: dx, side: dy > 0 ? -1 : 1 };
    }
    if (best) { A._pr = { d: d + best.side * K.PR_STEP, t: A.tt }; return A._pr.d; }
    return A._pr && A.tt - A._pr.t < K.PR_KEEP ? A._pr.d : null;
  }
  // 34回目：寄せる線を返す（なければ null）。s＝次のマークに向かう直線の位置（マーク＝150）
  function yose(A, S, OS, dir, s, dt) {
    if (!K.ON || !OS || s < K.YS_S0 || s > K.YS_S1) return null;
    if (A._ysK !== A.k) { A._ysK = A.k; var u = Math.sin((A.seed || 1) * 12.9898 + A.k * 78.233) * 43758.5453; A._ysOn = u - Math.floor(u) < pers(A) * K.YS_P; A._ysD = null; }
    if (!A._ysOn) return null;
    var d = S.z * dir, best = null;
    for (var i = 0; i < OS.length; i++) {
      var O = OS[i]; if (!O || O === S || Math.cos(O.psi - S.psi) < 0.9 || O.z * dir < 0) continue;
      var dx = (O.x - S.x) * dir, dy = O.z * dir - d;
      if (Math.abs(dx) > K.YS_OVL || Math.abs(dy) > K.YS_R || Math.abs(dy) < K.YS_SEP) continue;
      if (!best || Math.abs(dy) < Math.abs(best)) best = dy;
    }
    if (best != null && best > 0 && K.YS_OS1 && s > K.YS_OS1) best = null;
    if (best == null) { A._ysD = null; return null; }
    if (A._ys0 == null || A._ys0K !== A.k) { A._ys0 = d; A._ys0K = A.k; }
    var sp = K.HIT_D + K.YLD_GAP0 - K.YLD_GAP1 * pers(A), to = d + best - (best > 0 ? sp : -sp), cur = A._ysD == null ? d : A._ysD, st = K.YS_RATE * (dt || 1 / 120);   // 線は YS_RATE m/s で少しずつ寄せる
    if (best > 0 && K.YS_OMAX) to = Math.min(to, A._ys0 + K.YS_OMAX);
    A._ysD = cur + Math.max(-st, Math.min(st, to - cur)); return A._ysD;
  }
  function latV(S, dir) { return dir * (-S.u * Math.sin(S.psi) - S.v * Math.cos(S.psi)); } // 外へ動く速さ
  function fwdV(S, dir) { return dir * (S.u * Math.cos(S.psi) - S.v * Math.sin(S.psi)); }
  // 23回目：前の艇（前0.8〜3.6m・横1.2m以内・自分より速くない）に押し付いているとき、落とすレバー。なければ null
  function pushing(A, S, OS, dt) {
    if (!K.ON || !K.PUSH_LEV || !OS) return null; var hit = false, c = Math.cos(S.psi), sn = Math.sin(S.psi);
    for (var i = 0; i < OS.length && !hit; i++) { var O = OS[i]; if (!O || O === S) continue; var dx = O.x - S.x, dz = O.z - S.z, f = dx * c - dz * sn, l = -dx * sn - dz * c; hit = f > 0.8 && f < 3.6 && Math.abs(l) < 1.2 && O.u < S.u + 0.5 && Math.hypot(dx, dz) < 3.3; }
    A._ps = hit ? (A._ps || 0) + dt : 0; return A._ps > K.PUSH_T ? K.PUSH_LEV : null;
  }
  return { K: K, pushing: pushing, pers: pers, setPers: setPers, wWave: wWave, margin: margin, crossOK: crossOK, crossCost: crossCost, yieldIn: yieldIn, dodge: dodge, pressed: pressed, yose: yose };
})();
if (typeof module !== 'undefined') module.exports = PL;
