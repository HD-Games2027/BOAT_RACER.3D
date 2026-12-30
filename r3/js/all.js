// 自動で作ったファイル（直すのは元のファイル）：r3/js の画面用の js を、読む順に1つにまとめたもの
window.R3A = 1;
// ==== js/career/lite.js
// 3D画面で起きたエラーを控える（開けなかったとき、親の画面が理由として出す）
window.R3E = []; addEventListener('error', function (e) { if (e.message) R3E.push(e.message); });
// 俯瞰リプレイだけを開くとき（住所の末尾が #rp）は、一人称の3Dの絵を使わないので、GPU の画面を作らない。レースの直後に2つ目を作って、スマホの描く力や記憶が足りなくなるのを防ぐ
// three.js のすぐあと、3D版の部品より先に読む。3D版が使う分の名前だけを持つ、描かない入れ物に差し替える
if (window.parent !== window && location.hash === '#rp') THREE.WebGLRenderer = function (o) {
  var no = function () {}, r = 1;
  return { domElement: o.canvas, shadowMap: {}, info: { render: {}, memory: {} }, capabilities: { getMaxAnisotropy: function () { return 1; } }, setPixelRatio: function (x) { r = x; }, getPixelRatio: function () { return r; }, setSize: no, setClearColor: no, render: no, dispose: no };
};

;
// ==== js/util.js
// ===== いくつものモジュールで使う小さな計算（UTL） 73回目 =====
// 同じ中身の関数が各ファイルにあったのを1つにした。画面に依存しない（node・Worker でも動く）。ほかのどのファイルよりも先に読む
var UTL = (function () {
  // 角度を −π〜π に直す。書き方が違うと最後の桁が変わり、レースの結果も変わるので、3通りとも残してある
  function wrapStep(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }   // assist・autopilot
  function wrapRound(a) { return a - 2 * Math.PI * Math.round(a / (2 * Math.PI)); }                                 // entry・tech
  function wrapTan(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }                                             // retire・turn_calc
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }                                                   // x を a〜b に収める
  function sgn(A) { return A.next === 0 ? 1 : -1; }                                                                 // 自動運転 A が次に向かうマークの向き（1M＝＋1・2M＝−1）
  function smooth(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }                               // 0〜1 をなめらかに
  // 種から決まる乱数：rng は列、rnd は1つだけ
  function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function rnd(a) { var h = Math.sin(a * 12.9898) * 43758.5453; return h - Math.floor(h); }
  // 艇の状態：世界の向きの速さ・数字だけの写し・壁の状態の写し
  function velX(S) { return S.u * Math.cos(S.psi) - S.v * Math.sin(S.psi); }
  function velZ(S) { return -S.u * Math.sin(S.psi) - S.v * Math.cos(S.psi); }
  function copyNum(S) { var o = { ...S }; for (var k in o) if (typeof o[k] !== 'number') o[k] = undefined; return o; }
  function copyWall(W) { return { side: W.side, s: (W.s || [0, 0, 0]).slice() }; }
  // 設定の保存（使えない環境では何もしない）
  function save(key, o) { try { localStorage.setItem(key, JSON.stringify(o)); } catch (e) {} }
  return { wrapStep: wrapStep, wrapRound: wrapRound, wrapTan: wrapTan, clamp: clamp, sgn: sgn, smooth: smooth, rng: rng, rnd: rnd, velX: velX, velZ: velZ, copyNum: copyNum, copyWall: copyWall, save: save };
})();
if (typeof module !== 'undefined') module.exports = UTL;

;
// ==== js/hull.js
// ===== 艇底の形（HULL） 39回目 =====
// 形の値はここだけ。3Dの模型（boat_model.js）と物理（phys.js）が同じ形を読む。画面に依存しない（node・Worker でも動く）
//  座標：x＝艇体中央から前（−1.5艇尾〜＋1.5艇首）、t＝|横|/半幅（0竜骨〜1舷側）
var HULL = (function () {
  var S = {
    KEEL: 0.12,        // 竜骨が舷側の角（チャイン）より低い量 [m]（写真：半幅の0.2〜0.25倍）
    RP: 0.6,           // 丸みの形 y＝KEEL·(1−(1−t)^RP)：竜骨でとがり、舷側へ丸く立ち上がる
    CH: 0.125,         // チャインの高さの上限（舷側の帯の下端）[m]
    FIN_X: -0.78, FIN_L: 0.26, FIN_D: 0.073, STEP_X: -0.02, STEP_H: 0.037   // 78回目：フィン（アルミの板）を実物の寸法に。長さ26cm・深さ7.3cm・艇尾から72cm（前は半径8.5cmの半円を艇尾から130cmに置いていた）。段差は艇尾から148cm・高さ3.4〜4.0cm
  };
  // 半幅 [x, 半幅]（もとの図面）
  var HW = [[-1.5, 0.6], [-1.45, 0.68], [-0.15, 0.68], [-0.04, 0.664], [0.07, 0.655], [0.18, 0.645], [0.29, 0.636], [0.40, 0.618], [0.51, 0.595], [0.62, 0.568], [0.73, 0.532], [0.95, 0.441], [1.05, 0.386], [1.27, 0.236], [1.38, 0.127], [1.5, 0]];
  function halfW(x) { for (var i = 1; i < HW.length; i++) if (x <= HW[i][0]) { var a = HW[i - 1], c = HW[i]; return a[1] + (c[1] - a[1]) * (x - a[0]) / (c[0] - a[0]); } return 0; }
  function keelY(x) { return x < 0.02 ? 0.03 : x < 0.5 ? 0 : Math.pow(x - 0.5, 1.6) * 0.12; }   // 竜骨の高さ（段差3cm・艇首の反り）
  function chineH(x) { return Math.max(0, Math.min(S.KEEL, S.CH - keelY(x))); }                 // その断面での竜骨からチャインまでの高さ
  function prof(t) { return 1 - Math.pow(Math.max(0, 1 - t), S.RP); }
  // ---- 物理に渡す量 ----
  var RHO = 1000, G = 9.81, TAU = 0.07;   // TAU：滑走中の艇首の上がり（約4°。phys.js の hitTrim と同じ）
  // 滑走中に濡れている艇底の半幅 c [m]（細長い滑走面の理論：揚力＝ρ·(π/2)c²·V²·TAU ＝ 重さ）。75km/hで約0.19m＝竜骨のまわりだけで浮いている
  function wetC(m, u) { return Math.min(0.68, Math.sqrt(m * G / (RHO * Math.PI / 2 * TAU)) / Math.max(4, u)); }
  // 内へ φ 傾いたとき、濡れている所の艇底の傾き [rad]。丸い艇底は、傾くと水に触れる所が内の舷側へ転がっていく（触れる所の面は水平に近いまま）
  //  → 揚力が内を向く角度は φ そのものではなく、φ−この値。平らな艇底（KEEL 0）なら 0
  function wetSlope(phi, m, u) {
    if (!(S.KEEL > 0)) return 0;
    var K = chineH(-1), hw = 0.68, a = Math.abs(phi), T = Math.tan(a), k0 = S.RP * K / hw, c = Math.min(0.5, wetC(m, u) / hw);
    var t0 = T <= k0 ? 0 : 1 - Math.pow(k0 / T, 1 / (1 - S.RP));          // 水面と平行になる所（いちばん低い所）
    t0 = Math.min(t0, 1 - c); var t1 = t0 - c, t2 = t0 + c;                // 濡れる幅 2c。チャインより外へは出ない
    function y(t) { return K * prof(Math.abs(t)); }
    return Math.sign(phi) * Math.min(a, Math.atan((y(t2) - y(t1)) / (2 * c * hw)));
  }
  // 横滑りしたとき、V字の面が水を押す横の力の係数 [N/rad]（左右の面の迎え角が ±横滑り角·傾き だけ変わる。力＝係数·v/u）
  function veeSide(m, u) { var c = Math.min(1, wetC(m, u) / 0.68), s = chineH(-1) * prof(c) / (c * 0.68); return m * G / TAU * s * s; }
  // フィン：滑走中は段差の角と艇尾の角の2点で水に触れ、その間の艇底は水から浮く（公式の用語「2Pボート」）。フィンの所のすき間のぶん、水に入る深さ d は浅くなり、艇底が鏡になる効果もない
  //  面積 [m²]・揚力の傾き [1/rad]（縦横比 d/長さ）・½ρA·傾き [N·s²/m²]
  var gap = S.STEP_H * (S.FIN_X + 1.5) / (S.STEP_X + 1.5), dF = S.FIN_D - gap, A = S.FIN_L * dF, AR = dF / S.FIN_L, CLA = 2 * Math.PI * AR / (2 + Math.sqrt(4 + AR * AR));
  var fin = { A: A, k: 0.5 * RHO * A * CLA, x: S.FIN_X };
  // 波頭に当たる強さの倍率：くさびの衝撃は面の角度が立つほど弱い（ワグナー）。平らな艇底でも波の面と約8°の角度はある
  var slam = (function () { var x = 0.6, th = Math.tan(8 * Math.PI / 180); return th / (th + chineH(x) / halfW(x)); })();
  return { S: S, HW: HW, halfW: halfW, keelY: keelY, chineH: chineH, prof: prof, wetSlope: wetSlope, veeSide: veeSide, fin: fin, slam: slam };
})();
if (typeof module !== 'undefined') module.exports = HULL;

;
// ==== js/body.js
// ===== 選手の前後の体重移動（BODY） 53回目 =====
// 選手の位置 xr [m]（前が＋。0＝直線で伏せた位置）から、濡れる長さ・艇首の上がり・抵抗の差を出す。phys.js が毎コマ使う。画面に依存しない（node・Worker でも動く）
//  滑走中は、水の揚力の中心が全体の重心の真下に来るところで釣り合う。揚力の中心は、艇尾から濡れる長さ Lw の約0.75倍（滑走面の実験式 Savitsky の速いときの値）
//   → 選手が後ろへ乗ると重心が下がり（動いた量×体重/全体）、Lw が縮む。回頭の減衰は、横に水を切る長さの2乗に比例するので軽くなる
//  濡れる長さが縮むと摩擦は減るが、艇首が上がるぶんの抵抗と、体を起こすぶんの空気抵抗が増える（差し引きはほぼ0）
var BODY = (function () {
  var K = {
    CG: 0.71, LP: 0.75,   // 重心の艇尾からの距離 [m]（選手が伏せているとき）・揚力の中心の位置（Lw の何倍か）
    XR: 0.178,            // 旋回の値（phys.js の kr・xh など）を合わせたときの、ターン中に後ろへ乗る量 [m]（ターン能力80）
    NK: 2,                // 回頭の減衰が Lw の何乗に比例するか
    FR: 0.5,              // 滑走の抵抗のうち摩擦の割合（仮定）
    TAU: 0.07, TE: 0.45,  // 伏せているときの艇首の上がり [rad]（hull.js と同じ）・Lw が縮んだときの上がり方の指数（同じ揚力を出すのに要る角度）
    CDA: 0.15,            // 後ろへいっぱい乗って体を起こしたときに増える空気抵抗の面積×係数 [m²]（XR のとき。仮定）
    CAP: 1.22,            // 後ろへ乗ったときの空気抵抗の増えの上限（XR のときの何倍か。55回目）
    // 55回目：覚える技（tech.js）。WS：ウイリーは向きがこれだけ変わってから [°]、WH：出口のあと続ける時間 [s]、VE：Vはここまで [°]
    WS: 40, WH: 0.8, VE: 100, LG: 0.6, LT: 0.03, LW: 0.15, // LG：レバーがこれより小さいと「抜いた」、LT：Vが出る抜いた時間 [s]、LW：ウイリーが出なくなる抜いた時間 [s]
    XM: 100, TD: 0.26,    // マークの近く（|x| がこれより外）だけ [m]・モーターがこれより切れているときだけ [rad]
    D0: 4, D1: 16, G1: 9, // 構え始めるモーターの角度・いっぱいの角度 [°]、横の加速度 [m/s²] でいっぱい
    // 62回目：チルト（tune.js）。TA：跳ねた1°あたり、水中のギヤケースと水切り板が艇尾を押し下げる力 [N/(m/s)²]（仮定。1°跳ねて最高速が約0.3km/h、+3.0°で約1.1km/h＝150mで約0.1秒速くなる大きさ）、TL：その力の重心からの距離 [m]、
    //  TG：濡れる長さが縮んだとき横の踏ん張りが減る指数、TH：滑走に乗る前の抵抗の山が増える割合（1°あたり。仮定。2D版の出足の落ち方に合わせた）、
    //  TV：ターン中にペラが空気を噛み始める角が早まる量（1°あたり [°]。船外機はチルトを上げるほど旋回中に空気を噛みやすい。量は仮定。99回目：3→1.5・ユーザー決定）
    TA: 0.06, TL: 0.95, TG: 1.5, TH: 0.08, TV: 1.5,
    U0: 5, U1: 10         // この前速 [m/s] から効き始め、いっぱい（滑走していないと艇尾が沈むだけ）
  };
  var o = { g: 1, k: 1, dx: 0, fx: 0, tau: K.TAU };
  // ターンの構え 0〜1：ハンドルを切り始めたら（またはもう回っていたら）後ろへ乗る
  function want(delta, r, u) { var a = (Math.abs(delta) * 180 / Math.PI - K.D0) / (K.D1 - K.D0); return Math.max(0, Math.min(1, Math.max(a, Math.abs(r) * u / K.G1))) * Math.max(0, Math.min(1, (u - K.U0) / (K.U1 - K.U0))); }
  // mr・m：選手・全体の重さ、u：前速、drag：滑走の抵抗 [N]。k＝回頭の減衰の倍率、dx＝横の抵抗の中心のずれ [m]、fx＝前向きの力の差 [N]、tau＝艇首の上がり [rad]
  //  tl：チルトを基準から跳ねた角度 [°]（なければ平ら）。艇尾を押し下げる分だけ揚力の中心が後ろへ動く。g＝横の踏ん張りの倍率
  function calc(xr, mr, m, u, drag, tl) {
    var f = mr / m, c = K.CG + f * xr, dT = tl ? K.TA * tl * u * u * K.TL / (m * 9.81) : 0, L = (c - dT) / K.LP, L0 = K.CG / K.LP, LR = (K.CG - f * K.XR) / K.LP, q = L / L0;
    o.g = dT ? Math.pow(1 - dT / c, K.TG) : 1;
    o.k = Math.pow(c / K.LP / LR, K.NK);   // 62回目：チルトでは軽くしない（艇尾は押し下げられて深く沈むので、回頭を止める側の水の当たりは減らない）
    o.dx = (L - LR) / 2; o.tau = K.TAU * Math.pow(q, -K.TE);
    var pl = Math.max(0, Math.min(1, (u - K.U0) / (K.U1 - K.U0)));
    o.fx = pl * (K.FR * drag * (1 - q) - m * 9.81 * (o.tau - K.TAU) - 0.6 * K.CDA * Math.min(K.CAP, Math.max(0, -xr / K.XR)) * u * u);
    // sl：後ろへ乗ると艇首が上がり、引き波の波頭に当たりにくくなる（艇首側のすき間の比。55回目）
    var c0 = (2.5 - LR) * K.TAU * Math.pow(LR / L0, -K.TE), c1 = (2.5 - L) * o.tau; o.sl = L < LR ? c0 / c1 : 1;
    return o;
  }
  // 55回目：覚える技。いま後ろへ乗る量 [m]（なければ null）。s.tOn 技を使うターンか、s.tk 1 ウイリー・2 V、s.tA 量、s.inL 握っているレバー。出たら s.tF を 1 にする（体力を引くのは tech.js）
  //  ウイリー：握って入り、向きが WS° 変わってから出口の WH 秒後まで。V：レバーを抜いて入り、切り始めから VE° まで
  function tech(s, d, r, u, dt) {
    if (!s.tOn || Math.abs(s.x) < K.XM) return null;
    if (Math.abs(d) > 0.07 || Math.abs(r) > 0.35) { s.tG = (s.tG || 0) + Math.abs(r) * dt * 57.3; s.tQ = 0; if (s.tG < 60 && u > 10 && s.inL < K.LG) s.tC = (s.tC || 0) + dt; }
    else { s.tQ = (s.tQ || 0) + dt; if (s.tQ > K.WH) { s.tG = s.tC = 0; return null; } }
    if (!s.tF && Math.abs(d) > K.TD) {
      if (s.tk === 2 ? s.tFM || s.tC >= K.LT : s.tG >= K.WS && (s.tFM || !(s.tC >= K.LW))) s.tF = 1;   // tFM：1周1Mは握り・抜きの条件なし
    }
    if (!s.tF || s.tk === 2 && s.tG >= K.VE) return null;
    return s.tA * Math.max(0, Math.min(1, (u - K.U0) / (K.U1 - K.U0)));
  }
  return { K: K, want: want, calc: calc, tech: tech };
})();
if (typeof module !== 'undefined') module.exports = BODY;

;
// ==== js/env.js
// ===== 風と波（ENV） 60回目 =====
// 画面に依存しない単独のモジュール（node・Worker でも動く）。条件の決め方（風速・風向き・波高・安定板）は2D版（02 の makeCond・STB）と同じ。効き方は倍率ではなく力で計算する
//  条件 c = { ws 風速 [m/s], dir calm・tail・head・left・right（ホームを1マークへ走る艇から見て）, wave 波高 [cm], stab 安定板, ph 風の息のずれ [s]（レースごと） }
//  艇の状態 S に数字だけを付ける（先読み・反則の判定の写しにもそのまま入る）：eX・eZ 風が吹いていく速さ [m/s]（世界の座標）、eH 波高 [m]、eB 安定板、eT 風の時計 [s]、eN 1＝風の息なし。無風・波なしなら何も付けない＝前と同じ走り
//  ・風：艇と選手に当たる空気の力 ½ρCA・|V|V を、風があるときと無いときの差で足す（無風の空気抵抗は phys.js の抵抗に入っている）。追い風のホームは速く、同じ風がバックでは向かい風になる
//  ・波：吹送距離の短い水面なので波長は約1m。艇（2.9m）は波頭を渡るので、①波頭を叩く抵抗（波に向かうほど強い）②艇底が水から浮く分だけ横の踏ん張りが減る ③左右に揺さぶられる
//  ・安定板：波の影響が半分・横風の影響が6割になる代わりに、板の抵抗で最高速が落ちる（2D版の STB の値）
var ENV = (function () {
  var K = {
    RHO: 1.2, CX: 0.5, CY: 1.5,          // 空気の密度 [kg/m³]・抵抗係数×面積：前後・横 [m²]（前 1.3×0.4m＋伏せた選手、横 2.9×0.4m＋選手。仮定）
    CT: 0.7,                             // ターン中、選手が体を起こして立つ分の面積×係数（前後にも横にも足す）[m²]
    CU: 0.008,                           // 風が、艇底とフィンの深さ（0〜10cm）の水を流す速さ（風速の0.8%）。3%は水面の薄い膜の値で、波が運ぶ分も含む（Wu 1975）。対数の分布で深さ方向にならした値
    XA: 0.2, HA: 0.35,                   // 横風の力の中心：重心より前・上 [m]（仮定）
    G1: 0.12, G2: 0.08, T1: 7.3, T2: 3.1,// 風の息：強弱の幅（割合）・周期 [s]
    WR: 1.25, WD: 0.35,                  // 波の抵抗＝WR×波高×u²×(1＋WD×波に向かう向き) [N]。波高5cmで最高速が約1.3km/h落ちる（2D版と同じ大きさ）
    WG: 1.2,                             // 横の踏ん張りの減り：波高1mあたりの割合（5cmで6%）
    SF: 584, SX0: 1.79, SX1: -0.46, SR: -1.25,   // うねりの坂：押される力 m·g·0.7 の半分 [N]（傾き1あたり、1点分）・艇首寄りと艇尾寄りの点 [m]・傾ける腕 [m]。どれも引き波（phys.js の wave）と同じ値
    HW0: 2.3, HW1: 0.54, HZ: 0.4,        // うねりでの上下：滑走する艇の上下の固有の速さ ＝HW0＋HW1×艇速 [rad/s]（Fridsma 1969 の模型試験で揺れが最大になる波長、艇長の約4倍から。速いほうは延長）・減衰比（仮定。attitude.js のばねと同じ）
    FD: 0.073, PD: 0.19,                 // フィンの深さ（hull.js の実寸）・ペラの直径 [m]（艇底がこれだけ水から離れると、完全に空中）
    WM: 900,                             // 揺さぶり：波高1mあたりのロールのモーメント [N·m]
    SW: 0.5, SC: 0.6, SD: 0.095,         // 安定板：波・横風の影響の倍率、板の抵抗 [N/(m/s)²]（最高速が約2km/h落ちる）
    SWS: 7, SWH: 8                       // 安定板を付ける風速 [m/s]・波高 [cm]（どちらか以上）
  };
  // 雨（122回目、ユーザーの希望）：強さの段階と1時間の雨量 mm。「強い雨」20〜30mm・「激しい雨」30〜50mm は気象庁の区分、その真ん中あたりの値。見え方だけに使う（rain_draw.js）。艇の走りには効かない
  var RAIN = [{ n: 'なし', mm: 0 }, { n: '小雨', mm: 2 }, { n: '雨', mm: 8 }, { n: '強い雨', mm: 25 }, { n: '激しい雨', mm: 45 }];
  // 冬の雪（145回目、ユーザーの希望）：開催の月が12・1・2月なら、雨の段階をそのまま雪として見せる。mm は1時間に降る量（水に直した値）で、降雪量 cm/h とほぼ同じ数になる（新雪の密度を約100kg/m³とみて）
  // 「弱い雪」1cm/h 未満・「強い雪」3cm/h 以上は気象庁の用語。いちばん上の段の名前と、量の値は仮。月が渡されなければ雨のまま
  var SNOW = [{ n: 'なし', mm: 0 }, { n: '弱い雪', mm: 0.5 }, { n: '雪', mm: 2 }, { n: '強い雪', mm: 4 }, { n: 'とても強い雪', mm: 6 }];
  function winter(m) { return m === 12 || m === 1 || m === 2; }
  function falls(m) { return winter(m) ? SNOW : RAIN; }
  // 雨の抽選：雨の日の割合は2D版の天候と同じ（風5m以上は1/3、ほかは1/4）。雨の日の強さは 小雨50・雨30・強い雨15・激しい雨5%（仮）
  function drawRain(rnd, ws) { if (rnd() >= (ws >= 5 ? 1 / 3 : 1 / 4)) return 0; var r = rnd(); return r < 0.5 ? 1 : r < 0.8 ? 2 : r < 0.95 ? 3 : 4; }
  // 曇り（126回目）：2D版の天候と同じく、雨でない日は、風5m以上なら曇り、ほかは1/3が曇り。見え方だけに使う（sun_draw.js・rain_draw.js）
  function drawCloud(rnd, ws) { var r = rnd(); return ws >= 5 || r < 1 / 3 ? 1 : 0; }
  var DIR = { calm: '無風', tail: '追い風', head: '向かい風', left: '左横風', right: '右横風' };
  function cond(ws, dir, wave, rain) { ws = Math.max(0, ws); if (!ws) dir = 'calm'; wave = Math.max(0, wave); return { ws: dir === 'calm' ? 0 : ws, dir: dir, wave: wave, rain: rain || 0, cloud: 0, ph: 0, stab: ws >= K.SWS || wave >= K.SWH }; }
  // 風速から見込む波高 [cm]（乱数 r 0〜1 で −1〜+2cm）
  function waveOf(ws, r) { return Math.max(0, Math.round(ws * 1.1 + r * 3 - 1)); }
  // 抽選：0〜5mが90%（等確率）、6m 5%・7m 3%・8m 2%。向きは 追い風・向かい風 各1/3、左・右の横風 各1/6
  function draw(rnd) {
    var r = rnd(), ws = r < 0.9 ? Math.floor(r / 0.9 * 6) : r < 0.95 ? 6 : r < 0.98 ? 7 : 8, d = ['tail', 'head', 'head', 'tail', 'left', 'right'][Math.min(5, Math.floor(rnd() * 6))];
    var c = cond(ws, d, waveOf(ws, rnd())); c.ph = rnd() * 100; c.rain = drawRain(rnd, ws); c.cloud = c.rain ? 0 : drawCloud(rnd, ws); return c;
  }
  function apply(S, c, t) {
    if (!c || !c.ws && !c.wave && !(c.sw && c.sw.h)) return S; var sc = c.stab ? K.SC : 1;
    S.eX = c.dir === 'tail' ? c.ws : c.dir === 'head' ? -c.ws : 0; S.eZ = c.dir === 'left' ? c.ws * sc : c.dir === 'right' ? -c.ws * sc : 0;   // ホームで1マーク（+x）へ走る艇の左は −z
    // うねり c.sw＝{ h 有義波高 [cm], T 周期 [s], a 角度 [°] }。周期の少し違う2つの波の和（大きい波が群れで来る）。1つの振幅＝波高/4
    if (c.sw && c.sw.h) { var b = c.sw.a * Math.PI / 180; S.wA = c.sw.h / 400; S.wW = 2 * Math.PI / c.sw.T; S.wP = Math.cos(b); S.wQ = Math.sin(b); S.hz = 0; S.hv = 0; }
    S.eH = c.wave / 100 * (c.stab ? K.SW : 1); S.eB = c.stab ? 1 : 0; S.eT = (t || 0) + (c.ph || 0); S.eN = 0; return S;
  }
  function grip(s) { return Math.max(0.6, 1 - K.WG * s.eH * (s.mW || 1) * (s.tl > 0.5 ? 1 + 0.25 * (s.tl - 0.5) : 1)); }   // 62回目：チルトを0°より跳ねるほど波に弱い（2D版と同じ割合）
  var o = { fx: 0, fy: 0, mz: 0, mx: 0 };
  // 艇に足す力（艇の座標。fy は左＋、mx は右舷が沈む向き＋）
  function force(s) {
    var c = Math.cos(s.psi), n = Math.sin(s.psi), t = s.eT, g = s.eN ? 1 : 1 + K.G1 * Math.sin(6.283 * t / K.T1 + 1) + K.G2 * Math.sin(6.283 * t / K.T2 + 2);
    var wf = (s.eX * c - s.eZ * n) * g, wl = (-s.eX * n - s.eZ * c) * g, u = s.u, v = s.v, au = u - wf, av = v - wl, q = 0.5 * K.RHO;   // 風の前・左の成分、艇から見た空気に対する速さ
    var V = Math.hypot(au, av), V0 = Math.hypot(u, v), up = K.CT * Math.min(1, Math.abs(s.r) / 0.6); o.fx = -q * (K.CX + up) * (V * au - V0 * u); o.fy = -q * (K.CY + up) * (V * av - V0 * v);
    o.mz = K.XA * o.fy; o.mx = -K.HA * o.fy;
    var W = Math.hypot(s.eX, s.eZ), to = W > 0 ? -(s.eX * c - s.eZ * n) / W : 0, mW = s.mW || 1, pl = Math.min(1, Math.max(0, u) / 12);
    o.fx -= K.WR * s.eH * mW * (1 + K.WD * to) * u * Math.abs(u) + (s.eB ? K.SD * u * Math.abs(u) : 0);
    // うねりの坂を下る向きに押される
    if (s.wA) for (var i = 0; i < 2; i++) { var xb = i ? K.SX1 : K.SX0, hx = s.wP * c - s.wQ * n, hy = -s.wP * n - s.wQ * c, F = -K.SF * swell(s, s.x + xb * c, s.z - xb * n, t).d; o.fx += F * hx; o.fy += F * hy; o.mz += xb * F * hy; o.mx += K.SR * F * hy; }
    // 揺さぶり：出会う波の群れ（艇ごとに位置が違うので、別々に揺れる）
    var a = 1.9 * s.x + 1.3 * s.z, b = 0.83 * s.x - 1.7 * s.z; o.mx += K.WM * s.eH * pl * (0.6 * Math.sin(a * 0.5 + 2.1 * t) + 0.4 * Math.sin(b * 0.7 + 3.3 * t));
    return o;
  }
  // 場のうねり：o＝{ a 角度, T 周期, p [[波高cm, 割合]…] }。r は 0〜1 の乱数
  function sea(c, o, r) { if (!o) return c; var h = 0, i; for (i = 0; i < o.p.length; i++) { h = o.p[i][0]; if ((r -= o.p[i][1]) < 0) break; } if (!h) return c; c = c || cond(0, 'calm', 0); c.sw = { h: h, T: o.T, a: o.a }; return c; }
  // うねりの水面：高さ h [m]・進む向きの傾き d・その場所の水面の上下の速さ v [m/s]。s は艇の状態（wA・wW・wP・wQ）
  var sq = { h: 0, d: 0, v: 0 };
  function swell(s, x, z, t) {
    var r = s.wP * x + s.wQ * z, w = s.wW, k = w * w / 9.81, a = k * r - w * t, w2 = w * 1.13, k2 = w2 * w2 / 9.81, b = k2 * r - w2 * t + 1, A = s.wA;
    sq.h = A * (Math.cos(a) + Math.cos(b)); sq.d = -A * (k * Math.sin(a) + k2 * Math.sin(b)); sq.v = A * (w * Math.sin(a) + w2 * Math.sin(b)); return sq;
  }
  // うねりの上を走る艇の上下（ばね＝艇底の揚力、ダンパー＝水を押しのける力）。水面に付いていけないと艇底が浮き、踏ん張り・推力が抜ける。波を越えるたびに失うエネルギーが抵抗になる
  //  返り値：g 艇底の沈み（ふだん＝1、0＝離れた）・f フィンの水に入っている割合・p ペラの水に入っている割合・r 抵抗 [N／kg]
  var hv = { g: 1, f: 1, p: 1, r: 0 };
  function heave(s, dt) {
    var c = Math.cos(s.psi), n = Math.sin(s.psi), V = Math.max(0, s.u), q = swell(s, s.x, s.z, s.eT), sv = q.v + q.d * (s.wP * (s.u * c - s.v * n) + s.wQ * (-s.u * n - s.v * c));
    var w = K.HW0 + K.HW1 * V, h0 = 9.81 / (w * w), im = h0 + q.h - s.hz, rv = sv - s.hv, dm = im > 0 ? 2 * K.HZ * w * rv : 0, N = Math.max(0, im > 0 ? im / h0 * 9.81 + dm : 0);
    s.hv += (N - 9.81) * dt; s.hz += s.hv * dt; hv.g = Math.max(0, Math.min(1.6, im / h0)); hv.f = Math.max(0, Math.min(1, 1 + im / K.FD)); hv.p = Math.max(0, Math.min(1, 1 + im / K.PD));
    hv.r = im > 0 ? dm * rv / Math.max(5, V) : 0; s.hN = N / 9.81; s.hi = im; return hv;
  }
  function text(c, m) {   // m 開催の月（なくてもよい）
    return !c ? '無風・波なし' : (c.ws ? DIR[c.dir] + ' ' + c.ws + 'm' : '無風') + (c.ws || c.wave ? '・波 ' + c.wave + 'cm' : '・波なし') + (c.sw ? '・うねり ' + c.sw.h + 'cm' : '') + (c.rain ? '・' + falls(m)[c.rain].n : c.cloud ? '・曇り' : '') + (c.stab ? '・安定板' : ''); }
  return { K: K, DIR: DIR, RAIN: RAIN, winter: winter, falls: falls, drawRain: drawRain, drawCloud: drawCloud, cond: cond, waveOf: waveOf, draw: draw, apply: apply, grip: grip, force: force, sea: sea, swell: swell, heave: heave, text: text };
})();
if (typeof module !== 'undefined') module.exports = ENV;

;
// ==== js/phys.js
var PH = (function () {
  var _H = typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./hull.js') : HULL, _B = typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./body.js') : BODY, _E = typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./env.js') : ENV;   // 39回目：艇底の形（V字の丸い艇底・フィン）から出る量
  // 63回目：レースタイムを実際に合わせた。前は1着の平均104秒で、出力低減モーター（2014年12月〜）の最高記録1分45秒0より速かった（それまでの目安「約102秒」は旧モーターの記録）
  //  ・直線は遅すぎた（150m 7.16秒。実際は平均6.82秒）→ vTop。加速は、公式の目安「100m手前を残り6秒」に近づけた → etaP（100m 7.01→6.65秒）
  //  ・ターンは小さく速く回りすぎていた（横G 約2.0→1.3）→ kf・kr・sideK・khU・dig*・kfd・kV・digLat を、1艇の周回（1周 約36.6秒）・出口の速さの目安・戦法の差に合うよう合わせ直した
  // 78回目：もう一度レースタイムを実際に合わせた。前は1着の平均106.4秒で、2025年の公式成績（6人ともA1級・静水面の432レース）の109.13秒より約2.8秒速かった
  //  ・直線は展示タイムとほぼ同じ（公式の計測区間で 150m 6.87秒と6.79秒）。速すぎたのはターンだけ（1回あたり約0.4秒）
  //  ・原因：フィンが実物より前にあり（艇尾から130cm。実物は72cm＝重心のほぼ真下）、艇首を内へ引き込む力が出ていた → hull.js を実物の寸法に直した
  //  ・フィンの値と合わせてあった、資料のない係数（kr・kf・stallDeg・kfd・khU・xh・xs・sideK・dig*）は、①小さな舵（4・8・15°）の回頭は前と同じ ②舵いっぱいで緩めても止まらない ③1周の時間・出口の速さが実際に近い、の3つで決め直した（検証/fit.js）
  var P = {
    MOTOR_MAX_DEG: 35,   // モーターの最大振れ角（変えるのはここだけ）
    LIN_DEG: 30,
    MOTOR_RATE: 60,      // モーターが首を振る最大の速さ [°/s]（ワイヤーとモーターの重さ）
    motorTau: 0.08,      // ワイヤーのたわみの遅れ [s]         // スティックがハンドルと1:1で動く範囲（これより外で大きく切れる）
    m: 170,              // 艇＋モーター＋選手 [kg]
    I: 114,              // 慣性モーメント [kg·m²]（7回目：部品から計算。艇体70kg・モーター47kg・選手53kg）
    myK: 1.8,            // 横向きの付加質量（横に動かすと周りの水も動く）
    iK: 4.43,            // 【22・23回目で変更】 回頭の付加慣性
    // 22回目：切ってから進む向きが変わるまでの遅れ（艇首が先に向き、艇は横へ滑りながら遅れて曲がる）。目標＝艇首10°まで約0.5秒・進む向き10°まで約0.7秒・横滑り10〜15°・切った瞬間の横G 1.6以下
    //  下の kf・khU・xs・kr・iK・dig* なども一緒に合わせ直した（18回目の旋回半径と出口速度は保つ）
    myP: 1.1,            // 滑走中の横の付加質量（浮いて走ると動かす水が少ない。遅いときは myK、前速12m/sで myP）
    latL: 1.57,           // 艇底と縁の横の力が育つまでに進む距離 [m]（艇の長さの半分。21m/sで0.07秒、遅いほど長い）
    legL: 0.241,           // モーターの脚の横の力が育つまでに進む距離 [m]（脚の幅くらい）
    hullC: 0.79,         // 重心から艇体中央までの距離（前が+）[m]。重心は艇尾から0.71m（7回目：見た目の位置合わせ用）
    lm: 0.95,            // 重心〜モーターの脚（推力・脚の作用点）[m]（7回目：重心が艇尾から0.71m、脚は艇尾の0.24m後ろ）
    // 23回目：推力をモーターの出力から計算する（公式：31PS＝23.5kW）。前は速さでほとんど落ちない1370Nで、76km/hで36馬力ぶんになっていた
    pkW: 23.5,           // モーターの最高出力 [kW]
    etaP: 0.85,          // 【63回目：0.75→】 ペラの損（翼の抵抗・空気の噛み）を引いた割合（仮定）
    propD: 0.19,         // ペラの直径 [m]（仮定）
    pLow: 0.6, pU: 21.1, // 止まっているときに出せる出力の割合と、いっぱいになる速さ [m/s]（ペラのピッチが固定なので、遅いと回転が上がりきらない。仮定）。36回目f：18→21.1（最高速まで回転が上がり続ける＝伸び）
    vTop: 22.2,          // 【63回目：21.1→】 平水の最高速 [m/s]（80km/h。展示タイムの全国平均 150m 6.82秒＝79km/h に合わせた）。抵抗 cq はここでつり合うように決める
    capU: 10,            // 33回目m：引き波で推力が落ちる割合は、この前速 [m/s] 以下では速さに比例して小さくする（波に当たる抵抗も、ペラが空気を噛むのも、速いほど強い。前は止まりかけでも満額で、滑走に乗れなかった）。0 で前の動き
    capN: 2.7,           // 引き波の強度で推力を落とす指数（推力が速さで落ちるので、cap の2乗では足りない。行き着く速さがちょうど cap 倍になる値）
    cl: 5, cq: 1.58,     // 前後の抵抗 cl·u + cq·u²（cq は読み込み時に vTop でつり合う値を計算して入れる。23回目：2.6→約1.58）
    hump: 520, humpU: 6, humpW: 3.2, // 滑走に入る前の抵抗の山
    // 36回目f：滑走中の抵抗の形。速いほど艇が浮いて濡れる面積が減るので、抵抗は速さの2乗ほどは増えない（1乗の分を足し、cq を下げる）。滑走に入る前（排水量航走）には効かせない
    clP: 25, clPU: 10, clPW: 2, // 足す1乗の係数 [N·s/m]・効き始めの中心の速さ [m/s]・なだらかさ [m/s]
    wkCq: 1.583,         // 引き波の強さを決める抵抗の2乗の係数（36回目e3までの cq のまま。波を作る抵抗の形は変えない）
    // 39回目：艇底の形（hull.js）を入れたので、旋回（レバー4通り×速さ2通り）が38回目と重なるように khU・sideK・xh・xs・dig*・kf・kr・kfd・kV を合わせ直した
    kf: 3.231,             // 【163回目：3.552→】 【78回目：3.6→】 【63回目：3.482→】 【54回目：4.257→】 【22・23回目で変更】 脚の揚力係数（7回目：3.5→8.5 重心〜脚が1.55→0.95mに縮んだので脚の効きで回す）
    stallDeg: 11.99,        // 【163回目：11.85→】 【78回目：14→】 脚の失速角
    kh1: 18, kh2: 18,    // 艇体の横の抵抗（遅いときは艇が沈んで強くなる：7回目）
    xh: 0.4743,            // 【163回目：0.4901→】 【78回目：0.604→】 【54回目：0.4793→】 【22・23回目で変更】 横の抵抗の中心（重心より前が+）[m]（7回目：艇体の同じ場所＝艇体中央の0.3m後ろ）
    xs: 0.03058,             // 【163回目：0.01965→】 【78回目：0.01572→】 【54回目：0.1078→】 【22・23回目で変更】 サイドの力の中心（重心より前が+）[m]（7回目：外側の縁、重心の0.12m後ろ）
    xhLow: 0.0,          // 遅いとき（排水量航走）に艇首の反りが水に入って中心が前へ出る量 [m]
    khU: 4.077,              // 【163回目：4.021→】 【78回目：2.616→】 【63回目：5.934→】 【54回目：3.688→】 【22・23回目で変更】 速いほど強くなる横の抵抗（16回目：13→16）
    vSat: 100,           // 横の抵抗が頭打ちになる横速 [m/s]（100＝頭打ちなし）
    xhMax: 1.9,          // 18回目：横の抵抗の中心が前へ出る上限 [m]（艇首の少し手前。重心から艇首まで2.29m）
    kr: 742.7,             // 【163回目：825.1→】 【78回目：955.84→】 【63回目：522.8→】 【54回目：614.6→】 【53回目で変更：630.4→614.6】ターン能力80の選手が後ろへ乗ったときの値。前後の体重移動の遅れの分を合わせ直した。 回頭の減衰（7回目：300→800、17回目：800→200、18回目：200→230＝上手い選手の全速ターンR20m）
    krL: 1000,              // 遅いときの回頭の減衰 [N·m·s]（17回目）
    thrTau: 0.22,        // レバー→推力の遅れ [s]
    sideK: 5.284,          // 【163回目：4.483→】 【78回目：3.247→】 【63回目：6.911→】 【54回目：6.661→】 【22・23回目で変更】 サイドの強さ（16回目：8→7。量は傾きで決まる。中心は xs）
    // レバーを落とすと艇首が沈んで水をつかむ（dig 0〜1）
    digS: 0.3,            // 【66回目・新設】 レバーをこれ以上抜いたとき、艇首の沈み dig が前と同じになる。それより浅いとなめらかに0へ（滑走中の艇の浮き方は速さで決まり、推力が数%減っても沈まない。前は1割緩めると80→58km/hまで落ちた）。0＝前の動き
    digTau: 0.286,        // 【22・23回目で変更】 沈むまでの遅れ [s]（18回目：0.25→0.15）
    digLat: 3.277,              // 【163回目：4.694→】 【78回目：5.206→】 【63回目：4.412→】 【54回目：7→】 44回目：63.74→7。滑走中に水に触れる側面は約0.035m²、艇首まで沈むと約0.35m²＝横の抵抗が増えるのは10倍くらいまで。前は64倍で、レバーを2割抜くだけで半径8.6m・2.7Gで回れ、1着の平均が日本記録並みだった（実際のレースは1分46〜50秒）。前の経緯： 沈んだときの横の抵抗の増え方（倍率に足す。18回目：4.5→22＝艇首が沈むと前の艇底が大きく水に入る）
    digXh: 1.402,          // 【163回目：1.289→】 【78回目：1.328→】 【63回目：2.023→】 【54回目：2.712→】 【22・23回目で変更】 沈んだときに艇底の横の抵抗の中心が前へ出る量 [m]（18回目：1.2→2.4。上限 xhMax）
    digC0: 1.0,             // 【170回目（の決定 2026-12-29「レバーを緩めたときは曲がりながらも緩める」）：8.204→】 【163回目：8.339→】 155回目（比べるための試作）：まっすぐ走りながら緩めたときの、艇首が沈む抵抗。digCq と同じ＝今まで、1.0＝ゆるめる（設定「操作」の「レバーを緩めたとき」が書き換える。全艇に同じ）
    digB: 6,                // digCq がいっぱい効く、艇首の横すべり角 [°]（digC0 が小さいときだけ意味がある）
    digCq: 3.0,              // 【170回目：8.204→。「曲がりながらもゆるめる」を標準に】 【163回目：8.339→】 【78回目：13.653→】 【63回目：5.074→】 【54回目：5.067→】 【22・23回目で変更】 沈んだときの前後の抵抗の増え方（cq に足す。18回目：3→6）
    digKf: 0.0007,          // 【22・23回目で変更】 沈んだときの脚の効きの増え方
    // 32回目：横向きに滑っているとき（接触・スピンのあと）。横滑り角が slA°を超えると効き始め、slB°でいっぱい。普通のターンの横滑りは最大約17°なので変わらない
    slA: 22, slB: 38,
    slK: 0.9,            // 艇首が沈んだときの横の抵抗の増え方（digLat）をこの割合だけ減らす。真横では艇首で水をつかめず、側面で水を押すだけ（上限の目安 ½ρCAv²＝喫水0.12m×長さ2.9mで約5kN@20km/h。前は約17kN）
    // 47回目：機力（motor.js が艇の状態に付ける mB 低速・mN 高速の推力の倍率、mW 波の損の倍率）。速さで mB から mN へ移す（2D版の accLaw と同じ考え）
    motV0: 12.5, motV1: 20.7,   // mB だけの速さ・mN だけの速さ [m/s]（45・75km/h）
    motL0: 0.1, motL1: 0.4,     // レバーがこれ以下なら機力の差なし／これ以上で全部（微速は選手がレバーで速さを合わせる）
    // 引き波（並走：2026-12-09）
    wvK: 0.7,            // 水面の傾きで押される力の効き（m·g·傾き に掛ける。波長が艇と同じくらいなので1より小さい）
    wvBow: 1.0,          // 波を拾う点：艇体中央からの前（艇首寄り）[m]
    wvStern: -1.25,      // 同じく後ろ（ペラの近く）[m]
    wvVentT: 0.25,       // 【63回目：0.35→】 艇尾が波に乗る・泡の中でペラが空気を噛む → 推力が減る割合（14回目：0.55→0.35）
    wvVentU: 12,         // 14回目：空気を噛む量は前速に比例（この速さ[m/s]以上でいっぱい）。遅いと艇尾が水から出ないので噛まない
    wvVentF: 0.3,        // 【63回目：0.5→】 同じく脚の効きが減る割合
    // 15回目：空気を噛む量のならし。噛むのは一瞬（ペラが水面を割った瞬間）、抜けるのは遅い（ペラの周りの泡が流れ去り、水が戻るまで）
    wvVentAtk: 0.03,     // 噛み始めの遅れ [s]
    wvVentRel: 0.3,      // 抜けるまでの遅れ [s]（ペラ約100回転/s・泡が後ろへ流れ去るまで数十回転）
    // 33回目o：切りすぎ（脚に当たる水の角度＝迎え角が大きすぎる）で、脚の裏の空洞に水面から空気が入り、ペラも空気を噛む。推力は wvVentT、脚の効きは svF の割合で抜ける
    //  失速角を少し超えても、空気が通り始めるまでは持ちこたえる（svA）。いったん入ると、角度を失速角より小さく（svR）戻すまで抜けきらない。遅いと水面がへこまず空気が届かない
    svA: 20, svB: 28,    // 噛み始める迎え角と、いっぱいになる迎え角 [°]（仮定）
    svR: 14,             // ここまで戻すと空気が抜け始める迎え角 [°]（脚の失速角）
    //  52回目：艇の状態の vA [°] を svA・svB に足す（ターン能力。skill.js）。回頭の減衰 kr は、前後の体重移動で変わる（53回目：body.js）
    svU0: 5, svU1: 12,   // 噛まない速さ／いっぱいに噛む速さ [m/s]（脚の水深約0.2mのフルード数 約3.5 から）
    svF: 0.1,            // いっぱいに噛んだときに脚の効きが減る割合（失速の分は揚力曲線に入っているので、引き波の wvVentF より小さく）
    svAtk: 0.25,         // 空気が回るまでの遅れ [s]
    // 39回目：艇底の形（hull.js）の効き。どれも 0 で平らな艇底・フィンなし（38回目まで）
    finSt: 22,           // フィンの失速角 [°]（縦横比1.3の低い板なので、脚の14°より粘る。仮定）
    finH: 0.34,          // 重心〜フィンの横の力の高さ [m]
    wvLift: 0.25,         // 【63回目：0.4→】 艇が波に持ち上げられて艇底の横の抵抗が減る割合
    wvLiftH: 0.2,        // それがいっぱいになる波の高さ（山・谷）[m]
    wvVentH0: 0.02, wvVentH1: 0.08,   // 38回目：空気を噛む波の高さ。H0 m 以下では噛まず、H1 m でいっぱい（ペラの沈みに比べて艇尾の水面の上下が大きいときだけ）
    wvVentH: 0.6,        // 空気を噛む量がいっぱいになる、艇尾の水面の上下の速さ [m/s]
    wvSlamH: 0.8,        // 艇首が波頭に当たる抵抗がいっぱいになる、艇首の水面の上がる速さ [m/s]
    wvSlam: 1.2,         // 艇首が波頭に当たったときの抵抗（·u²）
    // 12回目：引き波の強度マップ（wakemap.js）。強度 I（0〜1）のエリアでは最高速度を (1−wvCap·I) 倍にする
    //  抵抗はおよそ u² なので、推力を p² 倍にすると行き着く速さがちょうど p 倍になる（ターン中・出口の加速も同じ割合で鈍る。速さを切り捨てないので急に減速しない）
    wvCap: 0.10,         // 【63回目：0.15→】 強度1（真後ろの泡・できたての高い波頭）で最高速度 90%（設定の「引き波の中の最高速度」で変わる）
    // 艇どうしの接触（艇体を前後3つの円で近似。艇体中央からの x・半径）
    hitC: [[-0.95, 0.66], [0.05, 0.66], [0.85, 0.48]],
    hitE: 0.35,          // 跳ね返り係数（木とFRPの艇体＋縁のゴム）
    hitMu: 0.25,         // こすれの摩擦
    hitZ: 0.08,          // 35回目：艇の縁（ゴム）の高さ・重心から上 [m]（艇底から縁 約0.38m、重心は艇底から約0.3m）。null で前のとおり艇底の高さで傾ける
    hcM: 0.065,          // 立ち乗りで上がる重心の高さ [m]：艇とモーター117kg（艇底から約0.2m）＋立った選手53kg（約0.8m）＝約0.39m。伏せているときは0.30m
    wvRoll: 1,           // 引き波の斜面で艇が傾く：戻す力は水平ではなく、水面の傾きに対して働く（1＝全部、0＝前のとおり）
    hitG: 0.3, rideH: 0.06, rideA: 0.15,   // 当たる所の高さ：艇底から重心 [m]・縁と艇底の重なりがこれより少ないと乗り上げ始める [m]・丸い艇底の傾き [rad]（チャイン0.1m／半幅0.68m）
    hitTrim: 0.07,       // 35回目：滑走中の艇首の上がり（約4°＝0.07rad。前後の位置1mで7cm高い）
    rcK: 0.05,           // 35回目c：ぶつかった瞬間に選手の体が艇の上で残る量 [m/(m/s)]（足腰が追いつくまで約0.1秒、その間の平均の遅れ＝dv×0.1/2）
    // rcT：ぶつかった瞬間から、選手が動き直すまでの反応の時間 [s]
    rcT: 0.2,
    rcMax: 0.65,         // そのずれの上限 [m]（艇の半幅。これ以上は落水の話）
    // ターンマーク（11回目）：水面での半径。つなぎ留めた空気入りの浮き（重さは艇よりずっと大きいとみなす＝動かない）
    mkR: 0.3,            // 29回目：自動運転が避ける半径 [m]＝帯の先端の丸み（barrier.js の HW）。見た目のマークは半径0.55m（scene.js）
    // 17回目：傾き（ロール）。滑走艇は旋回で内へ傾く（ヤマハ技報 TR30：旋回中の横力は滑走揚力の横の分が遠心力とつり合う）
    //  内へ傾くと艇を浮かせている揚力（≈重さ）が内を向き、その横の分 m·g·tanφ が曲がる力になる。選手は体を内へ入れて傾きを作る（モンキーターン）
    //  重さ・高さ・係数は仮定（公式の数字なし）。φ＋＝右舷が沈む
    Ix: 25,              // ロールの慣性モーメント [kg·m²]（艇体70kg×0.4²＋モーター47kg×0.15²＋選手53kg×0.5²）
    ixK: 1.3,            // ロールの付加慣性（周りの水）
    hH: 0.25,            // 重心〜艇底の横の力の作用点の高さ [m]（重心は艇底から約0.3m）。横の力は艇を外へ倒す向き
    hL: 0.30,            // 重心〜脚（ペラ）の横の力の作用点の高さ [m]。切り込みでは艇を内へ倒す
    hS: 0.25,            // 内の縁（サイド）の横の力の高さ [m]
    kV: 25.334,              // 【63回目：26→】 【54回目：69.90→】 【22・23回目で変更】 横滑りで内へ倒れるモーメント [N·m/(m/s)²]：外へ滑ると外側（流れが当たる側）の艇底の圧力が上がり、内へ倒す（kV·u·v）
    gm0: 3.5,            // 止まっているときの傾きの戻りやすさ GM [m]（平らで広い艇底・浮力が外へ動く）
    gmP: 1.5,            // 滑走中の GM [m]（接水するのは艇底の後ろの一部とサイドだけ）
    rollZ: 0.3,          // ロールの減衰比（艇底と縁が水を叩く）
    bkMax: 35,           // 揚力の横の分を数える傾きの上限 [°]
    bkD: 0.06062,           // 【163回目：0.0502→】 傾いて揚力が増えた分（W/cosφ − W）にかかる抵抗の割合（滑走の揚抗比 約6）
    phO: 20, sMin: 0.3,  // 54回目：外の腹が水から浮ききる内傾 [°]・そのとき残るサイド（内の角と艇底の分。仮定）
    armX: 0.6,           // 54回目：横滑りで揚力の中心が横へずれる上限 [m]（艇の半幅0.68mの少し内側）
    phS: 28,             // これより傾くと舷が水に入り急に戻る [°]
    // 108回目：転覆。phC＝舷の縁が水に沈みきる傾き [°]（縁の高さ0.38m／半幅0.68m）・phN＝そこから先の戻す力の減り方（仮定）・cpA＝転覆した艇の水の抵抗 CdA [m²]（仮定）
    phC: 29.2, phN: 3, cpA: 0.07,
    //  低い側へ滑ったとき縁が刺さる力：dg0 刺さり始める傾き [°]・dgC 板の抵抗係数・dgL 縁の長さ [m]・dgA 力の腕 [m]
    dg0: 20, dgC: 1.2, dgL: 2.5, dgA: 0.35,
    csK: 8,              // 舷が水に入ってからの戻りの強さ（GM の何倍か）
    ovK: 0.9,            // 傾きすぎ（phS を超えた分）の舷が水を押す抵抗（·u²·rad）
    sideU: 16,           // この前速 [m/s] 以下ではサイドの効きを速さに比例して薄くする（滑走に乗りきるまで）
    phB: 1,             // 【54回目：22.4→】 【22・23回目で変更】 選手が狙う内傾 [°]（横Gが約0.9G以上のとき。それ以下は横Gに比例）
    mr: 53,              // 選手の体重 [kg]
    yMax: 0.55,          // 選手の見かけの重さがかかる位置を横へ出せる量 [m]（立って体を内へ入れる・外の足で艇を蹴る。艇の半幅0.65m）
    yTau: 0.221,          // 【22・23回目で変更】 体重移動の遅れ [s]
    rdF: 2.5,            // 選手が傾きを合わせる速さ（閉ループの固有振動数 [Hz]）。腕の差はあとでここと yTau・yMax に入れる
    rdZ: 0.7,            // 同じく減衰比
  };
  var D = Math.PI / 180;
  function cl(a) { // 脚の揚力曲線（失速あり）
    var s = P.stallDeg * D, aa = Math.abs(a), sg = a < 0 ? -1 : 1;
    if (aa <= s) return a / s;
    var k = Math.min(1, (aa - s) / (20 * D));
    return sg * (1 - 0.45 * k);
  }
  function make() { return { sv: 0, fhL: 0, fsL: 0, Lg: 0, x: 0, z: 0, psi: 0, u: 0, v: 0, r: 0, thr: 0, du: 0, ay: 0, delta: 0, side: 0, dig: 0, vnt: 0, phi: 0, p: 0, yr: 0, xr: 0 }; }
  // 全開の推力 [N]（速さ u m/s）。運動量理論：出力×効率 ＝ T·(u＋√(u²＋2T/ρA))/2 を解く。0.25m/s ごとの表にしておき、間は直線で補う
  var tb = null, tbK = '';
  function solveT(u) {
    var W = P.pkW * 1000 * P.etaP * (P.pLow + (1 - P.pLow) * Math.min(1, u / P.pU)), rA = 1000 * Math.PI / 4 * P.propD * P.propD, lo = 0, hi = 6000;
    for (var i = 0; i < 40; i++) { var T = (lo + hi) / 2; if (T * (u + Math.sqrt(u * u + 2 * T / rA)) / 2 > W) hi = T; else lo = T; }
    return lo;
  }
  function thrust(u) {
    var k = P.pkW * 1e6 + P.etaP * 1e4 + P.propD * 100 + P.pLow + P.pU * 1e-3; if (k !== tbK) { tbK = k; tb = []; for (var i = 0; i <= 130; i++) tb.push(solveT(i * 0.25)); }
    var x = Math.max(0, Math.min(32, u)) * 4, j = Math.floor(x); return tb[j] + (tb[j + 1] - tb[j]) * (x - j);
  }
  // 平水の最高速 vTop でつり合う cq
  function clPlane(u) { return P.clP / (1 + Math.exp(-(Math.abs(u) - P.clPU) / P.clPW)); } // 滑走中に足す1乗の係数
  function needAt(v) { return ((P.cl + clPlane(v)) * v + P.cq * v * v + P.hump * Math.exp(-Math.pow((v - P.humpU) / P.humpW, 2))) / thrust(v); } // 速さ v を保つのに要る推力の倍率（1＝平均のモーターの全開）
  // 47回目：機力による推力の倍率（付いていない艇は1）
  function motF(s, u) {
    if (!s.mB) return 1; var w = Math.max(0, Math.min(1, (u - P.motV0) / (P.motV1 - P.motV0))), l = Math.max(0, Math.min(1, (s.thr - P.motL0) / (P.motL1 - P.motL0)));
    return 1 + (s.mB + (s.mN - s.mB) * w - 1) * l;
  }
  function cqFor(v) { return (thrust(v) - (P.cl + clPlane(v)) * v - P.hump * Math.exp(-Math.pow((v - P.humpU) / P.humpW, 2))) / (v * v); }
  P.cq = cqFor(P.vTop);
  // 32回目：横の付加質量の倍率。前は前向きの速さだけで決めていて、横を向いて速く滑る艇と、艇どうしの接触では「遅い艇」の1.8倍になっていた
  function myF(v) { return P.myK + (P.myP - P.myK) * Math.min(1, v / 12); }
  function myOf(s) { return P.slK > 0 ? myF(Math.hypot(s.u, s.v)) : P.myK; }   // 接触の計算用
  function vaOf(s) { return (s.vA || 0) - (s.tl ? _B.K.TV * s.tl : 0); }   // 空気を噛み始める角の差 [°]：ターン能力と、62回目：チルト
  // 33回目o：切りすぎでペラが空気を噛む量 0〜1
  function selfVent(s, u, vs, d, dt) {
    if (!(P.svB > P.svA)) return 0;
    var a = Math.abs(Math.atan2(vs, Math.max(Math.abs(u), 0.01)) + d) / D, sv = s.sv || 0, vA = vaOf(s), x = Math.max(0, Math.min(1, (a - P.svA - vA) / (P.svB - P.svA)));
    var fu = Math.max(0, Math.min(1, (u - P.svU0) / (P.svU1 - P.svU0))), want = x * x * (3 - 2 * x) * fu;
    if (want > sv) return sv + (want - sv) * Math.min(1, dt / P.svAtk);
    var rel = Math.max(1 - fu, Math.max(0, Math.min(1, (P.svA + vA - a) / (P.svA - P.svR)))); // 角度を戻すほど早く抜ける（svR でいっぱいの速さ）
    return Math.max(want, sv - sv * rel * Math.min(1, dt / P.wvVentRel));
  }
  // 選手の舵の止め方：脚の迎え角が aMax°を超えないところまで舵を戻す（切る向きは変えない）
  function holdCut(s, delta, aMax) {
    if (s.u < P.svU0 || !aMax) return delta;
    var f = Math.atan2(s.v - s.r * P.lm, Math.max(Math.abs(s.u), 0.01)), g = Math.sign(delta), lim = Math.max(0, aMax * D - g * f);
    return g * Math.min(Math.abs(delta), lim);
  }
  // inp: { thr: 0..1, delta: rad }
  // 転覆した艇：推力も舵もなく、裏返ったまま水の抵抗で止まる（½ρ·CdA·速さ²。CdA は仮定）
  function capStep(s, dt) {
    var q = Math.hypot(s.u, s.v), k = Math.max(0, 1 - (500 * P.cpA * q / P.m + 0.15) * dt), a = Math.PI * s.cap;
    s.u *= k; s.v *= k; s.r *= Math.max(0, 1 - 1.5 * dt); s.psi += s.r * dt;
    s.p = 3 * (a - s.phi); s.phi += s.p * dt; s.thr = s.delta = s.du = s.ay = s.dv = s.side = s.sv = s.wvVent = s.wvLift = s.dig = 0; s.wvCapNow = 1;   // 残りの半回転は、見た目のためになめらかに
    var c = Math.cos(s.psi), sn = Math.sin(s.psi); s.x += (s.u * c - s.v * sn) * dt; s.z += (-s.u * sn - s.v * c) * dt; if (s.cX) s.x += s.cX * dt; return s;   // 川の流れには、転覆した艇も運ばれる
  }
  function step(s, inp, dt) {
    if (s.cap) return capStep(s, dt);
    s.thr += (inp.thr - s.thr) * Math.min(1, dt / P.thrTau);
    // モーターは指どおりにはすぐ向かない：ワイヤーのたわみ＋首振りの速さの上限
    var want = s.delta + (inp.delta - s.delta) * Math.min(1, dt / P.motorTau);
    var mx = P.MOTOR_RATE * D * dt;
    s.delta += Math.max(-mx, Math.min(mx, want - s.delta));
    var u = s.u, v = s.v, r = s.r, d = s.delta;
    var uu = Math.max(Math.abs(u), 0.01);
    // 32回目：横滑りの大きさ sl（0〜1）と、滑走しているかを判定する速さ uP（横向きなら前向きの速さではなく全体の速さで見る）
    var Vt = Math.hypot(u, v), sl = Math.max(0, Math.min(1, (Math.atan2(Math.abs(v), uu) / D - P.slA) / (P.slB - P.slA))); sl = P.slK > 0 ? sl * sl * (3 - 2 * sl) : 0;
    var uP = uu + (Vt - uu) * sl;
    // 推力（速度で少し落ちる）
    var dX = Math.max(0, 1 - s.thr), dQ = P.digS > 0 ? Math.min(1, dX / P.digS) : 1, digT = dX * dQ * dQ * (3 - 2 * dQ) * Math.min(1, uu / 8);   // 66回目：全開から少し緩めただけでは艇首は沈まない（digS）
    s.dig += (digT - s.dig) * Math.min(1, dt / P.digTau);
    var dg = s.dig;
    var wv = inp.wv; // 引き波（PH.wave の結果）。なければ平水
    // 15回目：空気を噛む量をならす（そのコマの値 → s.vnt）。上がるときは速く、下がるときはゆっくり
    var vRaw = wv ? wv.vent : 0; if (!(s.vnt >= 0)) s.vnt = 0;
    s.vnt += (vRaw - s.vnt) * Math.min(1, dt / (vRaw > s.vnt ? P.wvVentAtk : P.wvVentRel));
    s.sv = selfVent(s, u, v - r * P.lm, d, dt);
    var mW = s.mW || 1, vnA = 1 - (1 - Math.min(1, s.vnt * mW)) * (1 - s.sv); // 引き波で噛む分と切りすぎで噛む分を合わせる
    var hw = s.wA ? _E.heave(s, dt) : null;   // うねりでの上下
    var T = (hw ? hw.p : 1) * thrust(u) * motF(s, u) * s.thr * (1 - P.wvVentT * vnA) * (wv && wv.cap < 1 ? 1 - mW * (1 - Math.pow(wv.cap, P.capN)) * (P.capU > 0 ? Math.min(1, uu / P.capU) : 1) : 1);
    var Fx = T * Math.cos(d), Fy = -T * Math.sin(d), Mz = 0;
    Mz += -P.lm * Fy;
    var hc = s.hc = P.hcM * Math.min(1, Math.abs(r) * uu / 9);   // 立ち乗り：ターン中は選手が立つので、艇と選手を合わせた重心が高くなる
    var Mx = (P.hL + hc) * Fy; // 16回目：ロールのモーメント（横の力×重心より下の高さ。＋＝右舷が沈む）
    // 53回目：前後の体重移動（body.js）。切り始めたら後ろへ乗り、立ち上がったら前へ戻る。量は腕（s.mX [m]）、遅れは左右と同じ
    var xT = -(s.mX == null ? _B.K.XR : s.mX) * _B.want(d, r, u); if (s.tOn) { /* 55回目：覚える技 */ s.inL = inp.thr; var tX = _B.tech(s, d, r, u, dt); if (tX != null) xT = Math.min(xT, -tX); } s.xr = (s.xr || 0) + (xT - (s.xr || 0)) * Math.min(1, dt / (P.yTau * (s.mT || 1)));
    var bd = _B.calc(s.xr, P.mr, P.m, uu, clPlane(u) * uu + P.cq * uu * uu, s.tl); Fx += bd.fx * Math.sign(u); var slW = bd.sl;
    // 82回目：泡で水が軽くなると、ペラの推力と同じ割合で艇底の摩擦も減る（前は推力だけ減らしていて、泡の中の損が約2倍だった）
    if (wv && wv.cap < 1) Fx += _B.K.FR * (1 - Math.pow(wv.cap, P.capN)) * (clPlane(u) * uu + P.cq * uu * uu) * Math.sign(u) * (P.capU > 0 ? Math.min(1, uu / P.capU) : 1);
    // 前後の抵抗
    // 155回目：沈んだ艇首が斜めに水を受ける抵抗は、横すべり角の2乗で増える（操縦性の式の X_vv と同じ形）。digC0＝digCq なら今までと同じ
    var bb = dg > 0 ? Math.atan2(Math.abs(v + r * (P.hullC + 1)), uu) / (P.digB * D) : 0; bb = Math.min(1, bb * bb);
    Fx -= ((P.cl + clPlane(u)) * u + (P.cq + (P.digC0 + (P.digCq - P.digC0) * bb) * dg) * u * Math.abs(u) + P.hump * (s.tl ? 1 + _B.K.TH * s.tl * Math.max(0, Math.min(1, (uu - 3) / 2)) : 1) * Math.exp(-Math.pow((u - P.humpU) / P.humpW, 2)) * Math.sign(u));   // 62回目：チルトを跳ねると滑走に乗りにくい（微速では変わらない）
    // モーターの脚（艇尾の流れ）
    var vs = v - r * P.lm;
    var U2 = u * u + vs * vs;
    var a = Math.atan2(vs, uu) + d; 
    var L = (hw ? hw.p : 1) * P.kf * (1 + P.digKf * dg) * U2 * cl(a) * (1 - P.wvVentF * s.vnt) * (1 - P.svF * s.sv);
    if (P.legL > 0) { s.Lg = s.Lg + (L - s.Lg) * Math.min(1, dt * Math.max(uu, 4) / P.legL); L = s.Lg; }
    var ffy = -L * Math.cos(d), ffx = -L * Math.sin(d);   // 163回目：脚の横の力 L は板に直角なので、モーターを d 切ると後ろ向きの分 L·sin(d) が出る（操縦性の標準の式 MMG の X_R＝−F_N·sinδ と同じ形）。前は、資料のない係数 kfd·sin²(迎え角) で代えていて、大きく切ったときの抵抗が小さすぎた
    Fx += ffx; Fy += ffy; Mz += -P.lm * ffy; Mx += (P.hL + hc) * ffy;
    var gW = (s.eT == null ? 1 : _E.grip(s)) * bd.g * (hw ? hw.g : 1);   // 60回目：風波で艇底が水から浮く分、艇底・サイド・フィンの横の力が減る
    // 艇体の横の抵抗
    // サイド：回っていると外側の縁が水をつかむ（遅れあり）
    var eng = s.phi * Math.tanh(v / 0.3), phS = P.phS * D;
    //  低い側へ滑るとき（内へ押された・外へ傾いた）は、水に入った縁が前に来るので強く抵抗する（36回目b と同じ向き）
    //  54回目：サイド＝外の腹（滑っていく側の舷）の沈み。公式の用語「右腹を水に沈めて旋回」に合わせた。水平か外傾でいっぱい、内へ傾くほど外の腹が浮いて sMin まで減る（前は内の縁の刺さりで、内へ傾くほど効いた）
    s.side = Math.max(P.sMin, Math.min(1, 1 - (1 - P.sMin) * eng / (P.phO * D)));
    // 17回目：横の抵抗は、その力がかかる場所の横の速さ（v＋r·x）で決まる。回っていると艇首側と艇尾側で水の当たり方が違う＝回頭の減衰が物理から出る
    function fLat(vl) { return -(P.kh1 * vl + P.kh2 * vl * Math.abs(vl) + P.khU * uu * P.vSat * Math.tanh(vl / P.vSat)) * (1 + 2.5 * (1 - Math.min(1, uP / 8))) * (wv ? 1 - P.wvLift * wv.lift : 1) * gW; }
    var xhNow = Math.min(P.xhMax, P.xh + P.xhLow * (1 - Math.min(1, uP / 8)) + P.digXh * dg + bd.dx); // 18回目：艇首（重心の2.29m前）より前には出ない
    var fh0 = fLat(v + r * xhNow), fs0 = fLat(v + r * P.xs);
    // 艇底（段差の前の滑走面）の横の抵抗：中心は重心より前。レバーを落とすと艇首が沈んでさらに前へ
    var fh = fh0 * (1 + P.digLat * dg * (1 - P.slK * sl));
    var kL = P.latL > 0 ? Math.min(1, dt * Math.max(uu, 4) / P.latL) : 1; s.fhL = s.fhL + (fh - s.fhL) * kL; fh = s.fhL;
    Fy += fh; Mx += (P.hH + hc) * fh; Mz += xhNow * fh;
    // サイド：傾いた艇の外側の縁が水をつかむ力。中心は重心の近く（xs）
    var fs = fs0 * P.sideK * s.side * (P.sideU > 0 ? Math.min(1, uu / P.sideU) : 1); // 16回目：縁で水をつかむのは滑走中の話（流れが縁ではがれる）。沈んで走る遅いときは効きが薄い
    s.fsL = s.fsL + (fs - s.fsL) * kL; fs = s.fsL;
    Fy += fs; Mz += P.xs * fs; Mx += (P.hS + hc) * fs;
    // 転覆：低い側へ滑ると、沈んだ舷の縁が水に刺さり、板のように水を受けて倒れる（½ρ·Cd·面積·速さ²。面積＝縁の長さ dgL ×沈んだ深さ）
    var dgv = -v * Math.sign(s.phi), dgh = 0.68 * (Math.sin(Math.min(1.2, Math.abs(s.phi))) - Math.sin(P.dg0 * D));
    if (dgv > 0 && dgh > 0) { var fd = 500 * P.dgC * P.dgL * dgh * dgv * dgv * Math.sign(s.phi); Fy += fd; Mx += P.dgA * fd; }
    // 17回目：内へ傾いた揚力の横の分（曲がる力）と、揚力が増えた分の抵抗。傾きすぎは舷が水を押す
    var bk = Math.max(-P.bkMax * D, Math.min(P.bkMax * D, s.phi)), Wg = P.m * 9.81;
    // 39回目：丸い艇底は、傾くと水に触れる所が内の舷側へ転がるので、揚力が内を向く角度は傾きより小さい（滑走中だけ）
    var pl9 = Math.min(1, uP / 8), bkE = bk - pl9 * _H.wetSlope(bk, P.m, uP);
    var fv = -pl9 * _H.veeSide(P.m, uP) * Math.atan2(v - r * 0.6, uu) * (1 - sl); Fy += fv; Mz += -0.6 * fv; Mx += (P.hH + hc) * fv;   // V字の面が横滑りで水を押す（濡れているのは艇尾の近く）
    // フィン
    var xf = P.hullC + _H.fin.x, vf = v + r * xf, af = Math.atan2(vf, uu), sf = P.finSt * D, aa = Math.abs(af);
    var ff = -_H.fin.k * (u * u + vf * vf) * Math.sign(af) * (aa <= sf ? aa : sf * (1 - 0.4 * Math.min(1, (aa - sf) / (20 * D)))) * (wv ? 1 - P.wvLift * wv.lift : 1) * (hw ? gW / Math.max(1e-6, hw.g) * hw.f : gW);
    Fy += ff; Mz += xf * ff; Mx += (P.finH + hc) * ff; s.fin = ff;
    Fy += -Wg * Math.tan(bkE); // φ＜0（左舷が沈む）で左（＋）へ
    Fx -= P.bkD * Wg * (1 / Math.cos(bk) - 1) * Math.sign(u);
    var ov = Math.max(0, Math.abs(s.phi) - phS); Fx -= P.ovK * ov * u * Math.abs(u);
    // 回頭の減衰
    Mz += -P.kr * bd.k * r * (1 + 0.15 * uu);
    Mz += -P.krL * r * (1 - Math.min(1, uP / 8)); // 17回目：遅いとき（沈んで走る）は艇の長さ全体（約3m）が横に水を受けるので回頭の減衰が大きい（長さの3乗に比例）
    // 引き波：水面の傾きで横へ押される・艇首が波に当たる抵抗
    if (wv) { Fx += wv.fx - slW * mW * P.wvSlam * (1 + (_H.slam - 1)) * wv.slam * u * Math.abs(u); Fy += wv.fy; Mz += wv.mz; Mx += ((P.hH + hc) - P.wvRoll * (P.gmP + (P.gm0 - P.gmP) * (1 - Math.min(1, uP / 8)))) * wv.fy; s.wvVent = s.vnt; s.wvLift = wv.lift; s.wvHb = wv.hb; s.wvHs = wv.hs; s.wvI = wv.I; s.wvCapNow = wv.cap; } else { s.wvVent = s.vnt; s.wvLift = 0; s.wvHb = 0; s.wvHs = 0; s.wvI = 0; s.wvCapNow = 1; }
    if (hw) Fx -= P.m * hw.r;
    if (s.eT != null) { s.eT += dt; var fE = _E.force(s); Fx += fE.fx; Fy += fE.fy; Mz += fE.mz; Mx += fE.mx; }   // 60回目：風と波（env.js）
    // 運動方程式（艇体座標）
    var my = P.m * myF(uP);
    Mz += (P.m - my) * u * v * sl; // 付加質量の違いで生じる回頭のモーメント（ムンク）。これがないと、回りながら横へ滑るだけで (my−m)·u·v·r のエネルギーが消える。普通のターンは値を合わせてあるので入れない
    var du = (Fx + my * v * r) / P.m, dv = (Fy - P.m * u * r) / my, dr = Mz / (P.I * P.iK);
    s.u += du * dt; s.v += dv * dt; s.r += dr * dt;
    if (s.u < 0 && s.thr < 0.02) s.u *= 0.98;
    s.du = du; s.ay = (dv + u * r); s.dv = dv; // 横加速度（世界）
    // 17回目：ロール。横滑りで内へ倒れる（kV·u·v、外へ滑る v で内へ）。戻り＝m·g·GM（滑走で小さく）、舷が入ると急に戻る
    //  54回目：揚力の中心が横へずれる量は、濡れている艇底の幅より外へは出ない（armX で頭打ち）。前は上限がなく1.8〜2.3m（半幅0.68m）ずれる計算で、30°も内へ傾いていた
    var Wn = P.m * 9.81 * P.armX, mV = P.kV * uu * v * (P.sideU > 0 ? Math.min(1, uu / P.sideU) : 1); Mx += Wn * Math.tanh(mV / Wn);
    var pl = Math.min(1, uP / 8), C = P.m * 9.81 * (P.gmP + (P.gm0 - P.gmP) * (1 - pl) - hc), Ie = P.Ix * P.ixK;
    // 転覆：舷の縁（ふち）が水に沈みきる角 phC で戻す力がいちばん大きくなり、そこから先は減って、重心が角の真上に来る phV で0になる（その先は倒す向き）
    var phC = P.phC * D, phV = Math.atan(0.68 / (P.hitG + hc));
    function rest(ph) { var a = Math.abs(ph), b = Math.min(a, phC), m = C * Math.sin(b) + P.csK * C * Math.max(0, b - phS); return (a > phC ? m * Math.pow(Math.max(0, (phV - a) / (phV - phC)), P.phN) - (a > phV ? P.m * 9.81 * Math.hypot(0.68, P.hitG + hc) * Math.sin(a - phV) : 0) : m) * Math.sign(ph); }
    var cEff = C * (1 + (Math.abs(s.phi) > phS ? P.csK : 0)), bR = 2 * P.rollZ * Math.sqrt(cEff * Ie);
    // 選手（ちょうどいい量）：54回目：狙いはほぼ水平（phB）。回り始めの内傾を、右足（外）を踏んで起こす。狙いの内傾へ rdF Hz・減衰 rdZ で寄せるのに要る体重のかけ方。48回目：腕は、動かせる量 s.mY・遅れ s.mT（skill.js）
    var phT = -P.phB * D * Math.min(1, Math.abs(r) * uu / 9) * Math.tanh(r / 0.05); // 左へ回る（r＞0）なら左舷を沈める（φ＜0）
    var gE = Math.hypot(9.81, s.ay || 0), wc = 2 * Math.PI * P.rdF;
    var Mrd = rest(s.phi) - Mx + Ie * (wc * wc * (phT - s.phi) - 2 * P.rdZ * wc * s.p) + bR * s.p;
    var yM = P.yMax * (s.mY == null ? 1 : s.mY), yT = Math.max(-yM, Math.min(yM, -Mrd / (P.mr * gE)));
    if (s.rt > 0) s.rt -= dt; else s.yr += (yT - s.yr) * Math.min(1, dt / (P.yTau * (s.mT || 1)));   // 当てられた直後は、反応するまで体を動かせない
    var Mr = -P.mr * gE * s.yr * Math.cos(s.phi); // 見かけの重さが左（＋）にかかると左舷が沈む
    var dp = (Mx + Mr - rest(s.phi) - bR * s.p) / Ie;
    s.p += dp * dt; s.phi += s.p * dt; if (Math.abs(s.phi) > phV) s.cap = Math.sign(s.phi);   // 重心が舷の角を越えた：転覆
    s.psi += s.r * dt;
    var c = Math.cos(s.psi), sn = Math.sin(s.psi);
    // 前 = (c,0,-sn)、左 = (-sn,0,-c)
    s.x += (s.u * c - s.v * sn) * dt;
    s.z += (-s.u * sn - s.v * c) * dt;
    if (s.cX) s.x += s.cX * dt;   // 川の流れ：艇は水ごと運ばれる（s.u・s.v は水に対する速さ）
    if (s.eT != null) { s.x += _E.K.CU * s.eX * dt; s.z += _E.K.CU * s.eZ * dt; }   // 60回目：風が水面の水を流す（艇は水ごと運ばれる）
    return s;
  }
  // スティック角 θ[deg]（右+）→ モーター角 δ[rad]（左+）
  function stickToDelta(th) {
    var a = Math.min(90, Math.abs(th)), L = P.LIN_DEG;
    var g = a <= L ? a : a + (540 - 90) * Math.pow((a - L) / (90 - L), 2);
    return -Math.sign(th) * P.MOTOR_MAX_DEG * g / 540 * D;
  }
  // 引き波の力：Q(x,z) → { h 波の高さ[m], gx, gz 傾き（世界）, aer 泡 0〜1, I 強度 0〜1（なければ h と aer から出す） }
  function wave(s, Q) {
    var c = Math.cos(s.psi), sn = Math.sin(s.psi), fx = c, fz = -sn, lx = -sn, lz = -c;
    var xb = P.hullC + P.wvBow, xs_ = P.hullC + P.wvStern;
    var qb = Q(s.x + fx * xb, s.z + fz * xb), qs = Q(s.x + fx * xs_, s.z + fz * xs_);
    var w = 0.5 * P.m * 9.81 * P.wvK, o = { fx: 0, fy: 0, mz: 0, vent: 0, lift: 0, slam: 0, hb: qb.h, hs: qs.h, aer: Math.max(qb.aer, qs.aer), I: 0, cap: 1 };
    [[qb, xb], [qs, xs_]].forEach(function (q) {
      var Fx = -w * q[0].gx, Fz = -w * q[0].gz; // 坂を下る向き
      var bx = Fx * fx + Fz * fz, by = Fx * lx + Fz * lz;
      o.fx += bx; o.fy += by; o.mz += q[1] * by;
    });
    // 12回目：そのエリアの最高速度（艇首と艇尾の強度の平均）。泡の中・波の上でずっと遅いのはこちらで表す
    function inten(q) { return q.I != null ? q.I : Math.min(1, Math.max(Math.max(0, (Math.abs(q.h) - 0.06) / 0.14), q.aer)); }
    o.I = 0.5 * (inten(qb) + inten(qs)); o.cap = 1 - P.wvCap * 0.5 * (qb.aer + qs.aer);   // 82回目：泡だけで決める（波の高さの分は、噛む・当たる・坂の力で別に数えているので二重だった）
    // 波を横切る速さ：その点の高さが変わる速さ dh/dt ＝ 傾き·その点の速度（12回目：前のコマとの差でなく傾きから出す。マップを作り直した瞬間に跳ねない）
    function dhdt(q, xp) { var vp = s.v + s.r * xp, vx = s.u * fx + vp * lx, vz = s.u * fz + vp * lz; return q.gx * vx + q.gz * vz; }
    // 横切ったときの一撃：艇尾が波頭を越えて上下するとペラが空気を噛む（0.6m/s で最大）。泡の中の分（前は＋0.35·泡）は最高速度（cap）へ移した
    // 38回目：噛むのは波の高さ（艇首・艇尾の大きいほう）が wvVentH0 を超えたときだけ、wvVentH1 でいっぱい（前は高さを見ず、1〜2cmの波でも横切る速さだけで噛んでいた）
    o.vent = Math.min(1, 0.6 * Math.min(1, Math.abs(dhdt(qs, xs_)) / P.wvVentH)) * Math.min(1, Math.max(0, s.u) / P.wvVentU) * (P.wvVentH1 > P.wvVentH0 ? Math.min(1, Math.max(0, (Math.max(Math.abs(qs.h), Math.abs(qb.h)) - P.wvVentH0) / (P.wvVentH1 - P.wvVentH0))) : 1);
    o.lift = Math.min(1, Math.max(Math.abs(qb.h), Math.abs(qs.h)) / P.wvLiftH);
    // 艇首が波頭にぶつかる抵抗も、波頭を越えるとき（艇首の高さの変わる速さ 0.8m/s で最大）
    o.slam = Math.min(1, Math.max(0, dhdt(qb, xb)) / P.wvSlamH);
    return o;
  }
  // 艇どうしの接触：重なっていれば押し離し、撃力（付加質量込み）で速さと回頭を変える。戻り値：法線の撃力 [N·s]（0＝接触なし）
  function collide(a, b) {
    if (Math.abs(a.x - b.x) > 6 || Math.abs(a.z - b.z) > 6) return 0;
    var best = null;
    function circ(s) {
      var c = Math.cos(s.psi), sn = Math.sin(s.psi);
      return P.hitC.map(function (h) { var x = P.hullC + h[0]; return { x: s.x + c * x, z: s.z - sn * x, r: h[1] }; });
    }
    var ca = circ(a), cb = circ(b);
    ca.forEach(function (p) { cb.forEach(function (q) {
      var dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz), pen = p.r + q.r - d;
      if (pen > 0 && (!best || pen > best.pen)) { d = Math.max(d, 1e-6); best = { pen: pen, nx: dx / d, nz: dz / d, cx: p.x + dx / d * p.r - dx / d * pen / 2, cz: p.z + dz / d * p.r - dz / d * pen / 2 }; }
    }); });
    if (!best) return 0;
    var nx = best.nx, nz = best.nz;
    function body(s) {
      var c = Math.cos(s.psi), sn = Math.sin(s.psi), fx = c, fz = -sn, lx = -sn, lz = -c;
      var rx = (best.cx - s.x) * fx + (best.cz - s.z) * fz, ry = (best.cx - s.x) * lx + (best.cz - s.z) * lz;
      var pu = s.u - s.r * ry, pv = s.v + s.r * rx; // 接触点の速さ（艇体座標）
      return { my: P.m * myOf(s), fx: fx, fz: fz, lx: lx, lz: lz, rx: rx, ry: ry, vx: pu * fx + pv * lx, vz: pu * fz + pv * lz };
    }
    function invM(B, tx, tz) { var bx = tx * B.fx + tz * B.fz, by = tx * B.lx + tz * B.lz, k = B.rx * by - B.ry * bx; return bx * bx / P.m + by * by / B.my + k * k / (P.I * P.iK); }
    function shift(s, B, jx, jz) { var bx = jx * B.fx + jz * B.fz, by = jx * B.lx + jz * B.lz, du = bx / P.m, dv = by / B.my; s.x += du * B.fx + dv * B.lx; s.z += du * B.fz + dv * B.lz; s.psi += (B.rx * by - B.ry * bx) / (P.I * P.iK); }
    // 35回目：横の撃力が傾きを変える腕＝当たった高さ。前は艇底の高さ（重心の hH 下）としていたので、当てた艇の内傾が起きてサイドが抜け、当てられた艇はかえって内へ傾いて踏んばっていた
    //  当たる所の高さ（重心から上＋）＝縁の高さ hitZ ＋ 横の位置×sinφ（内へ傾くと内の縁が下がる）＋ 前後の位置×艇首の上がり hitTrim（滑走中は艇首が高い）。2艇の縁の高さの平均で押し合う
    function zOf(s, B) { return P.hitZ - (s.hc || 0) + B.ry * Math.sin(s.phi) + B.rx * P.hitTrim * Math.min(1, Math.max(0, s.u) / 12); }
    // 35回目c：選手は艇に足で立っているだけで、ぶつかった瞬間は体が元の速さのまま残る（慣性）。艇が横へ dv 動くと、選手の体は艇の上で反対へ rcK·dv ずれる
    //  ずれた体重は、ふだんの体重移動（yr、yTau で戻す）と同じように艇を傾ける。外へ押された艇は体が内に残る、内へ押された艇は体が外に振られる
    // 当たる所の、艇体の側面の下（チャイン）と上（縁）の高さ [m]（重心から）。傾いた側の縁は水面近くまで下がり、反対側のチャインは持ち上がる
    function band(s, B) { var h = zOf(s, B), x = B.rx - P.hullC; B.hi = h; B.lo = h - P.hitZ - P.hitG + _H.keelY(x) + _H.chineH(x); B.zv = B.ry * Math.cos(s.phi) * (s.p || 0); }
    function apply(s, B, jx, jz, zc) {
      var bx = jx * B.fx + jz * B.fz, by = jx * B.lx + jz * B.lz, dv = by / B.my; s.u += bx / P.m; s.v += dv; s.r += (B.rx * by - B.ry * bx) / (P.I * P.iK); s.p += (zc == null ? P.hH : -zc) * by / (P.Ix * P.ixK);
      if (P.rcK > 0) s.yr = Math.max(-P.rcMax, Math.min(P.rcMax, (s.yr || 0) - P.rcK * dv * (s.mH || 1))); if (Math.abs(dv) > 0.3) s.rt = P.rcT;
    }
    var A_ = body(a), B_ = body(b);
    band(a, A_); band(b, B_);
    // 乗り上げ：片方の縁が、もう片方の艇底より低ければ、側面どうしでは止まらず、上の艇の艇底が下の艇の縁に乗る（ride 0〜1）。面は寝ているので、押す力の多くは上下に向く
    var top = A_.lo > B_.lo ? a : b, T = top === a ? A_ : B_, L = top === a ? B_ : A_, hv = Math.min(A_.hi, B_.hi) - Math.max(A_.lo, B_.lo), ride = Math.max(0, Math.min(1, 1 - hv / P.rideH));
    var al = Math.max(0.1, Math.min(1.2, P.rideA + Math.sign(T.ry) * top.phi)), ang = al + (Math.PI / 2 - al) * (1 - ride), nH = Math.sin(ang), nV = Math.cos(ang), Ir = P.Ix * P.ixK;
    var zc = ride > 0.5 ? L.hi : 0.5 * (Math.min(A_.hi, B_.hi) + Math.max(A_.lo, B_.lo));   // 押し合う高さ＝側面が重なっている帯のまん中。乗り上げたら下の艇の縁
    // 押し離す。33回目z：重心が艇尾寄りなので、艇首で触れた艇は回って逃げやすく、重心の近く（艇の後ろ寄り）で触れた艇は動きにくい
    //  → 並んで押し合うと、前にいる艇（相手の艇首を押している側）が押し込める。撃力と同じ式（invM）で、動く量と向きの変わる量を分ける
    var wA = invM(A_, nx, nz), wB = invM(B_, nx, nz), lam = best.pen / (wA + wB) * nH * nH;   // 乗り上げたら、上から見て重なったままになる
    shift(a, A_, -nx * lam, -nz * lam); shift(b, B_, nx * lam, nz * lam);
    var vn = ((B_.vx - A_.vx) * nx + (B_.vz - A_.vz) * nz) * nH + (T.zv - L.zv) * nV;
    if (vn >= 0) return 1e-3; // 離れていく向き（押し離しだけ）
    function up(B) { return nV > 0 ? nV * nV * (1 / P.m + B.rx * B.rx / P.I + B.ry * B.ry / Ir) : 0; }   // 上下の動きやすさ（縦揺れ・横揺れ）
    var j = -(1 + P.hitE) * vn / ((invM(A_, nx, nz) + invM(B_, nx, nz)) * nH * nH + up(A_) + up(B_)), jh = j * nH;
    var tx = -nz, tz = nx, vt = (B_.vx - A_.vx) * tx + (B_.vz - A_.vz) * tz;
    var jt = -vt / (invM(A_, tx, tz) + invM(B_, tx, tz)); jt = Math.max(-P.hitMu * j, Math.min(P.hitMu * j, jt));
    var Jx = jh * nx + jt * tx, Jz = jh * nz + jt * tz;
    apply(a, A_, -Jx, -Jz, zc); apply(b, B_, Jx, Jz, zc);
    if (nV > 0) { top.p += j * nV * T.ry / Ir; var low = top === a ? b : a; low.p -= j * nV * L.ry / Ir; }   // 上の艇は持ち上がり、下の艇の縁は沈む
    return j;
  }
  // マークと艇体のすき間 [m]（艇体の3つの円のうち一番近いもの。負＝めり込み）
  function markGap(s, mx, mz) {
    var c = Math.cos(s.psi), sn = Math.sin(s.psi), g = 1e9;
    for (var i = 0; i < P.hitC.length; i++) { var h = P.hitC[i], x = P.hullC + h[0]; g = Math.min(g, Math.hypot(s.x + c * x - mx, s.z - sn * x - mz) - h[1] - P.mkR); }
    return g;
  }
  return { P: P, thrust: thrust, needAt: needAt, make: make, step: step, stickToDelta: stickToDelta, holdCut: holdCut, vaOf: vaOf, wave: wave, collide: collide, myOf: myOf, markGap: markGap, D: D };
})();
if (typeof module !== 'undefined') module.exports = PH;

;
// ==== js/motor.js
// ===== 機力（MOT）：モーター3項目（出足・伸び・パワー）を、物理の値に直す（47回目） =====
// 画面に依存しない単独のモジュール（node・Worker でも動く）。値の作り方と意味は2D版（05_derived.js・08a_career_core.js）と同じ：0〜100、平均50・ばらつき18
//  ・出足 burst：低〜中速の推力の倍率（時速45km以下で全部、75km以上で0、間は直線）。レバーを絞っている待機中は差が出ない
//  ・伸び start：最高速。平均の艇が phys.js の vTop（80km/h）、1点で0.03km/h（ばらつき1つ分で±0.54km/h。58回目）。その速さで抵抗とつり合う推力の倍率に直す
//  ・パワー power：引き波で推力が落ちる・ペラが空気を噛む・波頭に当たる損の倍率（強いほど小さい）
// 物理へは艇の状態 S の数字3つ（mB・mN・mW）で渡す。先読み・不良航法の判定などは S の写しを走らせるので、そのまま機力ごと写る
var MOT = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, _PH = rq ? rq('./phys.js') : PH;
  var KEYS = ['burst', 'start', 'power'], NAME = { burst: '出足', start: '伸び', power: 'パワー' };
  var K = {
    AVG: 50, SD: 18, MIN: 5, MAX: 95,   // 値の作り方（2D版の genMotor）
    B_SD: 0.05,                         // 出足：ばらつき1つ分で変わる低速の推力の割合。2D版の加速の差をそのまま移すと0.15だが、上位12%の機の2連対率が66%・下位12%が7%になり、
                                        //  1着が98秒台（出力低減モーターの最高記録は105.0秒）まで出た。実際のモーターの2連対率（おおむね20〜50%台）に合わせて下げた
    B_LO: 26,                           // 出足がこれより低くても、ここで下げ止まり（2D版と同じ）
    N_KMH: 0.03,                        // 伸び1点あたりの最高速 [km/h]。58回目：0.06→0.03。SG5大会（2024〜2026年・延べ260人）の前検タイムから出した速さのばらつきは±0.58km/h（同じ選手の中だけなら±0.51）で、
                                        //  体重差・測定の誤差も入っているので、モーターの差はこれより小さい。前の±1.1（2D版：74.5〜80.5 の幅）は実際の約2倍だった
    W_K: 0.0105, W0: 0.6, W1: 1.3       // パワー1点あたりの波の損の変わり方と、その下限・上限（2D版の wakeRes）
  };
  var clamp = (rq ? rq('./util.js') : UTL).clamp;
  var rng = (rq ? rq('./util.js') : UTL).rng;
  // モーター1機を作る。r＝乱数（0〜1を返す関数）
  function gen(r) {
    function g() { var z = Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r()); return clamp(Math.round(K.AVG + z * K.SD), K.MIN, K.MAX); }
    return { burst: g(), start: g(), power: g() };
  }
  // 号機 no のモーター。seed（場・年にあたる番号）が同じなら、いつも同じ性能
  function byNo(seed, no) { var m = gen(rng(seed * 7907 + no * 104729)); m.no = no; return m; }
  function vTop(m) { return _PH.P.vTop + (m.start - K.AVG) * K.N_KMH / 3.6; }   // 平水の最高速 [m/s]
  // 艇の状態 S に機力を付ける（m が null なら平均の艇＝機力なしと同じ）
  function fit(S, m) {
    if (!m) { S.mB = S.mN = S.mW = 1; return S; }
    S.mB = 1 + K.B_SD * (Math.max(m.burst, K.B_LO) - K.AVG) / K.SD;
    S.mN = _PH.needAt(vTop(m)) / _PH.needAt(_PH.P.vTop);
    S.mW = clamp(1 - K.W_K * (m.power - K.AVG), K.W0, K.W1);
    return S;
  }
  return { K: K, KEYS: KEYS, NAME: NAME, rng: rng, gen: gen, byNo: byNo, vTop: vTop, fit: fit };
})();
if (typeof module !== 'undefined') module.exports = MOT;

;
// ==== js/skill.js
// ===== 選手の能力（SKL）：スタート・スタミナ・ターン・ペラ調整・モーター整備を、操作と物理の値に直す（48回目） =====
// 画面に依存しない単独のモジュール（node・Worker でも動く）。能力は各1〜100・級ごとの合計・効き方の考え方は2D版（02_course_gen・03_tune_stb・08a_career_core）と同じ。性格と得意戦法は能力とは別
//  ・スタート start：自動の艇の狙いのST（平均は能力、ばらつきは性格）。手動の艇では「起こす目安」のST
//  ・ターン turn（とペラの回り足）：切り始めの時刻の読みのずれ。早すぎるとマークに寄って大きく損をするので、ずれの大きい選手ほど余裕を取って遅く切る（1m遅れで約0.11秒の損）。体重移動の速さ・量にも効く。52回目：回頭の軽さ（53回目：後ろへ乗る量 X0・X1）とペラの噛みにくさ（VA）にも効く＝手動の艇にも差が出る
//  ・スタミナ stam：残り体力。30ならふつうに3周してちょうど0。0に近づくと、ずれが増え・体重移動が弱り・体を伏せていられず最高速が3%落ちる。当てられたときの体のずれにも効く
//  ・ペラ調整 prop：腕の15%分（回り足）と、60からのペラ職人（得意戦法の足に最大+4）。モーター整備 maint：60からのモーター職人（いちばん弱い項目に最大+4）
// 判断力は能力にしない（先読みは全員同じ）
var SKL = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, _PH = rq ? rq('./phys.js') : PH, _MO = rq ? rq('./motor.js') : MOT;
  var KEYS = ['start', 'stam', 'turn', 'prop', 'maint'], NAME = { start: 'スタート', stam: 'スタミナ', turn: 'ターン', prop: 'ペラ', maint: '整備' };
  var TOTAL = { A1: 400, A2: 300, B1: 250, B2: 200 }, QUOTA = [['A1', 96], ['A2', 96], ['B1', 192], ['B2', 48]];   // 級ごとの能力の合計・人数（2D版）
  var K = {
    SPREAD: 0.2, MIN: 5,   // 63回目：旋回が大きくなって腕の差が1艇3周で約2倍（80→40で2.6秒）に広がったので、TS1・TS0（0.042・0.152→）と X0・X1（0.02・0.2175→）を縮めて約1.5秒に戻した。腕80の値は同じ
    ST: [[0, 0.300], [50, 0.200], [80, 0.150], [100, 0.100]],   // 平均ST（2D版の指定。間は直線）
    ST_P0: 0.2, ST_P1: 0.6,           // STのばらつき：平均の ±(P0＋P1×性格)
    F0: 0.002, F1: 0.006, FP: 0.6,    // フライングの確率：F0＋F1×(1−スタート)、強気はさらに最大 FP 倍増し
    TS1: 0.05125, TS0: 0.115,            // 切り始めの読みのずれ（標準偏差）[s]：腕100・腕0。間は直線。52回目：0.02・0.24→0.048・0.128（腕80はほぼ同じ0.064。差の一部を回頭の軽さに移し、1艇の自動3周で能力80→40の差は1.52→1.51秒と同じ）。1艇・3周の実測で、腕40点の差が約1.7秒（伸び18点＝1.25秒）。級を混ぜた100レースで、着順への効きは機力69%・選手31%（2D版の配分は約7：3）
    TM: 1.5, TZ: 2.5,                 // 遅らせる余裕（ずれの何倍か）・ずれの上限（標準偏差の何倍まで）
    A0: 0.8,                          // 52回目：この腕（A1級の平均）で、下の2つの差は0
    X0: 0.1, X1: 0.1975,               // 54回目：0.05・0.21→0.02・0.2175（TS1・TS0 も 0.048・0.128 から広げた。傾きの直しで腕の差が1艇3周で1.30→0.89秒に縮んだ分を戻す。腕80の値は同じ）。53回目：ターンで後ろへ乗れる量 [m]：腕0・腕100（腕80で0.178＝BODY.K.XR）。艇首が軽くなって向きが変わりやすい（body.js）
    VA: 2,                            // ペラが空気を噛み始める角の差 [°]：VA×(腕−A0)。上手いほど、握ったまま深く切っても噛みにくい
    TQ: 0.82,                         // 腕＝ターン×TQ＋ペラ×(1−TQ)（2D版の 70：15）
    Y1: 1, Y0: 0.5, T0: 2,            // 体重移動の量（腕0で半分）・遅れ（腕0で2倍）
    H0: 1.2, H1: 0.6,                 // 当てられたときの体のずれ：H0−H1×スタミナ（2D版のダンプの耐性）
    RUN: 20, TURN: 10, HIT: 1.5, LEN: 2026, HJ: 300,   // 体力の減り：3周の直線で RUN・ターン6回で TURN・接触1回で HIT（撃力 HJ N·s 以上）
    TI: 3, TI_S: 1.45, TI_Y: 0.6, TI_V: 0.03,          // 疲れ：残り TI から効き始める・ずれの倍率・体重移動の倍率・最高速の低下
    CR: 60, PC: 4, MC: 4              // 職人が効き始める能力・上乗せの最大（モーター値の点）
  };
  var SPLIT = { sen: { burst: 1 }, makuri: { start: 1 }, sashi: { burst: 0.5, turn: 0.5 } };   // ペラ職人の配分（逃げ＝出足、まくり＝伸び、差し＝出足と回り足）
  var clamp = (rq ? rq('./util.js') : UTL).clamp;
  function sum(ab) { return KEYS.reduce(function (s, k) { return s + ab[k]; }, 0); }
  // 合計 total を5つに配る（平均の±spread でばらつかせ、合計をぴったり合わせる）
  function gen(r, total, spread) {
    var m = total / 5, sp = spread == null ? K.SPREAD : spread, v = KEYS.map(function () { return m * (1 + (r() * 2 - 1) * sp); }), s = v.reduce(function (a, b) { return a + b; }, 0), g = 0;
    var a = v.map(function (x) { return clamp(Math.round(x * total / s), K.MIN, 100); }), d = total - a.reduce(function (p, q) { return p + q; }, 0);
    while (d && g++ < 5000) { var i = Math.floor(r() * 5); if (d > 0 && a[i] < 100) { a[i]++; d--; } else if (d < 0 && a[i] > K.MIN) { a[i]--; d++; } }
    var o = {}; KEYS.forEach(function (k, j) { o[k] = a[j]; }); return o;
  }
  // 級の選手を1人。cls='mix' なら人数の割合で級を引く
  function byClass(r, cls) {
    if (!TOTAL[cls]) { var x = r() * 432, i = 0; while (i < 3 && x >= QUOTA[i][1]) x -= QUOTA[i++][1]; cls = QUOTA[i][0]; }
    var a = gen(r, TOTAL[cls]); a.cls = cls; return a;
  }
  function craft(v) { return clamp((v - K.CR) / (100 - K.CR), 0, 1); }
  // 整備とペラ職人を足したモーター（3項目のコピー）
  function tune(m, ab, tac) {
    if (!m || !ab) return m; var o = {}, k, w = _MO.KEYS[0], sp = SPLIT[tac] || SPLIT.sen; for (k in m) o[k] = m[k];
    _MO.KEYS.forEach(function (q) { if (m[q] < m[w]) w = q; });
    o[w] += K.MC * craft(ab.maint); for (k in sp) if (k !== 'turn') o[k] += K.PC * craft(ab.prop) * sp[k];
    return o;
  }
  // 腕 0〜1。69回目：年間キャリア用の値（なければ前と同じ）。ab.mw＝回り足（ターン能力の点に足す）、ab.st0＝走る前の体力（1日2走の2走目）
  function arm(ab, tac) { var sp = SPLIT[tac] || SPLIT.sen; return clamp((K.TQ * (ab.turn + (ab.mw || 0) + (sp.turn ? K.PC * craft(ab.prop) * sp.turn : 0)) + (1 - K.TQ) * ab.prop) / 100, 0, 1); }
  function stMean(a) { a = clamp(a, 0, 100); for (var i = 1; i < K.ST.length; i++) { var p = K.ST[i - 1], q = K.ST[i]; if (a <= q[0]) return p[1] + (q[1] - p[1]) * (a - p[0]) / (q[0] - p[0]); } return K.ST[K.ST.length - 1][1]; }
  // 自動の艇の狙いのST。u1〜u3＝0〜1の乱数、pers＝性格 0〜1
  function aim(ab, pers, u1, u2, u3) {
    if (u1 < (K.F0 + K.F1 * (1 - ab.start / 100)) * (1 + K.FP * Math.max(0, pers - 0.5) * 2)) return -(0.01 + 0.04 * u2);
    return Math.max(0, stMean(ab.start) * (1 + (u3 * 2 - 1) * (K.ST_P0 + K.ST_P1 * pers)));
  }
  // 艇 b に能力を付ける（b.S・b.ab ができたあと）。ab が null なら全艇同じ腕（47回目と同じ動き）
  function fit(b, tac) {
    var S = b.S, ab = b.ab; if (!ab) { b.sk = null; S.mY = S.mT = S.mH = 1; S.mX = null; S.vA = 0; return; }
    var a = arm(ab, tac); b.sk = { arm: a, stam: ab.st0 == null ? ab.stam : ab.st0, f: 0, mN: S.mN, sg: K.TS0 + (K.TS1 - K.TS0) * a, y: K.Y0 + (K.Y1 - K.Y0) * a, x: K.X0 + (K.X1 - K.X0) * a };
    S.mY = b.sk.y; S.mT = K.T0 + (1 - K.T0) * a; S.mH = K.H0 - K.H1 * ab.stam / 100; S.mX = b.sk.x; S.vA = K.VA * (a - K.A0);
  }
  var tv = null;
  // 1コマごとの体力の減り。S.r＝回頭・速さから数えるので、手動でも自動でも同じ
  function tick(b, h) {
    var q = b.sk; if (!q) return; var S = b.S;
    q.stam = Math.max(0, q.stam - (K.RUN * Math.abs(S.u) / K.LEN + K.TURN * Math.abs(S.r) / (6 * Math.PI)) * h);
    var f = clamp(1 - q.stam / K.TI, 0, 1); if (f === q.f) return; q.f = f;
    if (tv == null) { var v = _PH.P.vTop; tv = 1 - _PH.needAt(v * (1 - K.TI_V)) / _PH.needAt(v); }
    S.mY = q.y * (1 + (K.TI_Y - 1) * f); S.mX = q.x * (1 + (K.TI_Y - 1) * f); S.mN = q.mN * (1 - tv * f);
  }
  function hit(b, J) { if (b.sk) b.sk.stam = Math.max(0, b.sk.stam - K.HIT * Math.min(1, J / K.HJ)); }
  var rnd = (rq ? rq('./util.js') : UTL).rnd;
  // k個目のターンで切り遅れる時間 [s]（0以上）。同じ艇・同じターンなら同じ値
  function mean(b) { var q = b.sk; return q ? q.sg * (1 + (K.TI_S - 1) * q.f) * K.TM : 0; }   // 65回目：切り遅れの平均（ずれを見込んで、いつも取る余裕）[s]
  function late(b, A) {
    var q = b.sk; if (!q) return 0;
    if (A.erK !== A.k) { var s = (A.seed || 1) * 0.731 + b.fr * 17.3 + A.k * 5.77; A.erK = A.k; A.erZ = clamp(Math.sqrt(-2 * Math.log(Math.max(1e-9, rnd(s)))) * Math.cos(2 * Math.PI * rnd(s + 0.37)), -K.TZ, K.TZ); }
    return Math.max(0, q.sg * (1 + (K.TI_S - 1) * q.f) * (K.TM + A.erZ));
  }
  return { K: K, KEYS: KEYS, NAME: NAME, sum: sum, gen: gen, byClass: byClass, tune: tune, arm: arm, stMean: stMean, aim: aim, fit: fit, tick: tick, hit: hit, late: late, mean: mean };
})();
if (typeof module !== 'undefined') module.exports = SKL;

;
// ==== js/tune.js
// ===== チルトとペラ（TUN）：レース前の調整を、物理の値に直す（62回目） =====
// 画面に依存しない単独のモジュール（node・Worker でも動く）。選び方（枠ごとの割合）とペラの型の増減は2D版（03_tune_stb の cpuTilt・propShift・cpuProp）と同じ
//  ・チルト：モーターの取り付け角度 [°]。−0.5 が基準（3D版の物理はこの状態で合わせてあるので、−0.5・バランスなら60回目と同じ走り）
//    跳ねる（上げる）と、水中のギヤケースと水切り板が艇尾を押し下げ、艇首が浮く → 濡れる長さが縮む → 摩擦が減って伸びる。代わりに、水をつかむ長さも縮んで横の踏ん張りが減り、滑走に乗るまで艇首が上がりすぎて出足が落ちる
//    押し下げる力は速さの2乗に比例するので、遅いうちは伸びの得が出ない。計算は body.js（濡れる長さ）と phys.js
//  ・ペラの型：出足型＝低い速さの推力が増えて高い速さで減る、伸び型＝その逆（羽根の角度＝ピッチの違い）。モーター値の点に足して motor.js で推力にする
var TUN = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, _MO = rq ? rq('./motor.js') : MOT;
  var K = {
    BASE: -0.5, STAB: 0,              // 基準のチルト・安定板のときの上限 [°]（2D版と同じ）
    A0: 2, A1: 6, LOSS: 0.4           // ペラの型の増減 A＝A0＋A1×ペラ能力/100（モーター値の点）。反対側は −LOSS×A
  };
  var TILTS = [-0.5, 0, 0.5, 1, 1.5, 2, 3], PROPS = ['burst', 'bal', 'start'], PNAME = { burst: '出足型', bal: 'バランス', start: '伸び型' };
  function limit(tilt, env) { return env && env.stab ? Math.min(K.STAB, tilt) : tilt; }
  // 自動の艇の選び方：r＝乱数の関数、fr＝枠（進入は枠なり）、env＝風と波
  function pick(r, fr, env) {
    var p = r(), a = r(), b = r(), t, prop = fr <= 3 ? (p < 0.6 ? 'burst' : p < 0.9 ? 'bal' : 'start') : (p < 0.5 ? 'start' : p < 0.8 ? 'bal' : 'burst');
    if (env && env.stab) return { tilt: a < 0.6 ? -0.5 : 0, prop: prop };
    t = fr <= 2 ? -0.5 : fr === 3 ? (a < 0.6 ? -0.5 : 0) : fr === 4 ? (a < 0.6 ? 0 : -0.5) : fr === 5 ? (a < 0.5 ? 0.5 : 0) : a < 0.25 ? 1.5 : b < 0.6 ? 0.5 : 0;
    if (env && env.wave >= 6 && t > 0) t -= 0.5;
    return { tilt: t, prop: prop };
  }
  // ペラの型をモーター値に足す（m は変えずに写しを返す）
  function prop(m, ab, dir) {
    if (!m || !dir || dir === 'bal') return m; var A = K.A0 + K.A1 * (ab ? ab.prop : 80) / 100, o = {}, k, x = dir === 'burst' ? 'start' : 'burst'; for (k in m) o[k] = m[k];
    o[dir] += A; o[x] -= K.LOSS * A; return o;
  }
  // 艇の状態 S に付ける数字 tl＝基準から跳ねた角度 [°]（0なら付けない）
  function fit(S, tilt) { var t = tilt - K.BASE; if (t > 0) S.tl = t; return S; }
  function deg(t) { return (t < 0 ? '−' : t > 0 ? '+' : '') + Math.abs(t).toFixed(1); }
  return { K: K, TILTS: TILTS, PROPS: PROPS, PNAME: PNAME, limit: limit, pick: pick, prop: prop, fit: fit, deg: deg, rng: _MO.rng };
})();
if (typeof module !== 'undefined') module.exports = TUN;

;
// ==== js/tech.js
// ===== 覚える技（TEC）：ウイリーモンキー・Vモンキーを、いつ出すか・体力・プレイヤーの選び方と自動の技ターン（55回目） =====
// 画面に依存しない単独のモジュール（node・Worker でも動く）。体の動かし方（後ろへ乗る量・時期）は body.js の tech、Vの切り方は autopilot.js の K.V
//  ・覚える条件：ターン能力 LV 以上。得意戦法が逃げ・まくり＝ウイリーモンキー、差し＝Vモンキー（1人1つ）
//  ・1周1M：握り・抜きの条件なしで必ず発動する（ユーザー決定 12/24）。プレイヤーは、起こしてからラインを越えるまでに、2マーク以降と同じメニューで選んだときだけ（55回目e）
//  ・2マーク以降：自動の艇は直線の中央で決める。プレイヤーは直線の中央（|x|＜MX）のメニューで選んだときだけ。ウイリーは握って・Vはレバーを抜いて入ったときに出る
//  ・プレイヤーの技ターンは、マークの手前 F1〜F0 m から出口まで自動運転。途中で指を離しても触れ直しても続ける（取り消しは55回目hでなくした）
//  ・体力 COST は、技が出た瞬間に引く。出なければ減らない
// 艇 b：tc1 1周1Mでやるか、tcH いま何個目のターンへ向かっているか（0＝1周1M）、tcS 次のマークで使うか、tcW メニューを出してよいか、tp 自動の技ターン中（null＝していない）、tcM・tcMT 画面に出すひとことと時刻
var TEC = (function () {
  var K = {
    ON: 1, FM: 1,                      // FM：1周1Mの条件を外す（0＝2マーク以降と同じ条件。比較用）
    LV: 80, A0: 0.25, A1: 0.36, A1V: 0.29,        // 覚えるターン能力・後ろへ乗る量 [m]（LV のとき・100のとき。63回目：0.38→0.36、A1V はVモンキーの100のとき。旋回が大きくなって技の効きが強まった分を戻した）
    COST: 10, USE: 30, TURNS: 6,       // 1回の体力・ふつうに3周する体力・3周のターンの数
    MX: 40, NEAR: 12,                  // 直線の中央の範囲 [m]・自動の艇が「近くに艇がいる」とみる距離 [m]
    F0: 60, F1: 40,                    // プレイヤーの技ターンを始める区間：マークの手前 [m]
    HD: 0.5, UMIN: 8,                  // 始めてよい向きのずれ [rad]・前速 [m/s]
    OR: 0.35, OH: 0.25, OT: 0.9,       // 手動に戻す条件：回頭 [rad/s]・向きのずれ [rad]・ターンを終えてからの上限 [s]
    W0: 0.5, W1: 1.0,                  // 予告（円の AUTO の早い点滅）：自動に入る W0 秒前・手動に戻る約 W1 秒前（ユーザー決定。55回目iで 0.3・0.5 から）
    P0: 0.76, P1: 0.654, P2: 0.293,    // 手動に戻るまでの残り秒の見積もり＝P0＋P1×出口の向きまでの角 [rad]−P2×回頭 [rad/s]（282ターンの記録から合わせた）
    HT: 5, HL: 5,                      // 指を離していても直進を保つ時間の上限（自動が終わったあと）[s]・保つ線の内側の限り [m]
    MIX: 0.5, TMAX: 14                 // 戻すときに自動から手動へなめらかにつなぐ時間 [s]・技ターンの時間の上限 [s]
  };
  var NAME = ['', 'ウイリーモンキー', 'Vモンキー'], D = Math.PI / 180;
  var wrap = (typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./util.js') : UTL).wrapRound;
  function kindOf(tac) { return tac === 'sashi' ? 2 : 1; }
  // ab.sk＝覚えた技の配列（'w' ウイリー・'v' V・'pit' スーパーピット離れ）。渡されたら、いまの能力ではなくこれで決める（覚えた技は、能力が下がっても消えない）。なければターン能力 LV 以上で覚えている
  function known(ab, tac) {
    if (!K.ON || !ab) return 0; var k = kindOf(tac), o = 3 - k, n = ['', 'w', 'v'];
    return !ab.sk ? (ab.turn >= K.LV ? k : 0) : ab.sk.indexOf(n[k]) >= 0 ? k : ab.sk.indexOf(n[o]) >= 0 ? o : 0;
  }
  // 艇の状態を作り直したとき（world.js の newS）
  function fit(b, tac) {
    var S = b.S, k = known(b.ab, tac); S.tk = k; S.tA = k ? K.A0 + ((k === 2 ? K.A1V : K.A1) - K.A0) * Math.max(0, b.ab.turn - K.LV) / (100 - K.LV) : 0;   // LV を下回ったら、LV のときの量（仮）
    S.tOn = S.tF = S.tFM = 0; b.tcK = -1; b.tcN = 0; if (b.tc1 == null) b.tc1 = 0;
    b.hf = 0; b.hz = null; b.tcH = 0; b.tcD = 0; b.tcS = 0; b.tcW = false; b.tp = null; b.tpE = null; b.tcM = ''; b.tcMT = -99;
  }
  function say(b, t, m) { b.tcM = m; b.tcMT = t; }
  // 技が出た瞬間：体力を引く。body.js が S.tF を 1 にする
  function fired(b) { if (b.S.tF !== 1) return false; b.S.tF = 2; b.tcN++; if (b.sk) b.sk.stam = Math.max(0, b.sk.stam - K.COST); return true; }
  function arm(S, on, first) { S.tF = 0; S.tG = S.tC = S.tQ = 0; S.tFM = first ? K.FM : 0; S.tOn = on ? 1 : 0; }
  // ---------- 自動の艇 ----------
  // 残りの体力で、あと何回使えるか（ふつうに走り切る分は残す）
  function left(b, k) { return b.sk ? Math.floor((b.sk.stam - K.USE * (K.TURNS - k) / K.TURNS + 0.5) / K.COST) : 0; }
  function want(b, all) {
    var k = b.A.k, n = left(b, k), S = b.S; if (n < 1) return false; if (k === 0 || n >= K.TURNS - k) return true;
    for (var i = 0; i < all.length; i++) { var o = all[i]; if (o && o !== S && Math.hypot(o.x - S.x, o.z - S.z) < K.NEAR && Math.cos(o.psi - S.psi) > 0.7) return true; }
    return false;
  }
  function tick(b, all) {
    var S = b.S, A = b.A; if (!S.tk) return;
    if (b.tcK !== A.k && A.mode === 'straight' && Math.abs(S.x) < K.MX && Math.abs(S.r) < 0.35) { b.tcK = A.k; arm(S, want(b, all), A.k === 0); }
    fired(b);
  }
  // ---------- プレイヤーの艇 ----------
  // 何個目のターンへ向かっているかを数える（自動・手動の両方。ラインを越えてから呼ぶ）。直線の中央を逆向きに通るたびに1つ進む
  function count(b) {
    var S = b.S, c = Math.cos(S.psi), d = c > 0.7 ? 1 : c < -0.7 ? -1 : 0; if (!d || Math.abs(S.x) > K.MX || d === b.tcD) return;
    if (b.tcD) b.tcH++; b.tcD = d; if (!b.auto) { b.tcS = b.tcH === 0 && b.tc1 && can(b) ? 1 : 0; if (!b.tp) arm(S, false, false); }
  }
  function can(b) { return !!(b.S.tk && b.sk && b.sk.stam >= K.COST); }
  // 技ターンに入れる向き・側・速さか
  function ready(b) { var S = b.S; return S.z * b.tcD > 0.5 && Math.abs(wrap(S.psi - (b.tcD > 0 ? 0 : Math.PI))) < K.HD && S.u > K.UMIN; }
  // 切り替わりの予告：1＝まもなく自動に入る、2＝まもなく手動に戻る、0＝どちらでもない（表示用。走りには使わない）
  function soon(b, t) {
    var S = b.S, p = b.tp, d, e;
    if (p) { e = wrap(S.psi - (b.tcD > 0 ? Math.PI : 0)); return e > -2 && e < 0.5 && K.P0 - K.P1 * e - K.P2 * S.r < K.W1 || p.tE != null && t - p.tE > K.OT - K.W1 ? 2 : 0; }
    if (!b.tcS || !b.tcD || S.x * b.tcD < 0 || !ready(b)) return 0;
    d = 150 - Math.abs(S.x) - K.F0; return d < K.W0 * S.u * Math.abs(Math.cos(S.psi)) ? 1 : 0;
  }
  // 手動の艇の1コマ。戻り値 true＝いま技ターンを始める（world.js が自動運転を用意して start を呼ぶ）
  function hand(b, t) {
    var S = b.S, f = 150 - Math.abs(S.x); b.tcW = !b.tp && b.tcH > 0 && b.tcH < K.TURNS && b.tcD !== 0 && Math.abs(S.x) < K.MX && Math.cos(S.psi) * b.tcD > 0.7 && can(b);
    if (fired(b)) say(b, t, NAME[S.tk] + '！');
    if (b.tp || !b.tcS || !b.tcD || S.x * b.tcD < 0) return false;
    if (f > K.F0) return false;
    var ok = ready(b);
    if (ok && f > K.F1) return true;
    if (f <= K.F1) { b.tcS = 0; say(b, t, '技に入れなかった（向き・速さが足りない）'); }
    return false;
  }
  function start(b, t) { b.tp = { t: t, k: b.A.k, tE: null }; arm(b.S, true, b.tcH === 0); b.tcS = 0; }
  // 技ターン中の1コマ。出口まで来たら手動へ戻す
  function pilot(b, t) {
    var p = b.tp, S = b.S, A = b.A; if (!p) return;
    if (A.k > p.k && p.tE == null) p.tE = t;
    var er = Math.abs(wrap(S.psi - (b.tcD > 0 ? Math.PI : 0)));   // 出口の向き（次の直線）とのずれ
    if (p.tE != null && (Math.abs(S.r) < K.OR && er < K.OH || t - p.tE > K.OT) || t - p.t > K.TMAX) end(b, t, S.tF ? '手動に戻った' : '技は出なかった（体力は減らない）');
  }
  // 61回目（ユーザー了承 12/24）：指を離しても全開のまままっすぐ走る時間。技を選んでから自動に入るまでと、自動が終わってから次に触れるまで（最大 HT 秒）
  //  on＝いまスティックに触れているか（キーも）。戻り値 true＝保つ。b.hz は保つ線（向こう側では −）、b.hf は「終わってからまだ触れていない」印
  function held(b, t, on) {
    if (on || b.tp || t - b.tpE > K.HT) b.hf = 0;
    var h = !on && !b.tp && b.tcD !== 0 && !!(b.tcS || b.hf); if (!h) b.hz = null; return h;
  }
  // 保つときの操作。線は帯から HL m 以上はなす。前の艇に追いつくときはレバーをゆるめる
  function hold(b, all, o) {
    var S = b.S, d = Math.cos(S.psi) >= 0 ? 1 : -1, i, c = Math.cos(S.psi), n = Math.sin(S.psi); if (b.hz == null) b.hz = d * Math.max(K.HL, Math.min(34, (S.z - S.u * 0.6 * Math.sin(S.psi)) * d));
    var e = wrap(Math.atan2(S.z - b.hz, 40 * d) - S.psi) - Math.atan2(S.v, Math.max(1, S.u)), L = 10 * D;
    o.delta = Math.max(-L, Math.min(L, 1.5 * e - 0.35 * S.r)); o.thr = 1;
    for (i = 0; i < all.length; i++) { var O = all[i]; if (!O || O === S) continue; var x = O.x - S.x, z = O.z - S.z, f = x * c - z * n, l = -x * n - z * c; if (f > 2 && f < 9 && Math.abs(l) < 1.7 && S.u > O.u) o.thr = Math.min(o.thr, 0.3 + 0.7 * (f - 2) / 7); }
  }
  function end(b, t, m) { b.hf = 1; b.hz = null; b.tp = null; b.tpE = t; b.thJ = null; b.A.tk = null; b.tpD = b.S.delta; b.tpR = b.S.thr; say(b, t, m); }
  // 手動に戻った直後の、手動の効き 0〜1
  function mix(b, t) { if (b.tpE == null) return 1; var x = (t - b.tpE) / K.MIX; return x >= 1 ? 1 : x < 0 ? 0 : x * x * (3 - 2 * x); }
  return { K: K, NAME: NAME, known: known, fit: fit, left: left, tick: tick, count: count, can: can, hand: hand, start: start, pilot: pilot, held: held, hold: hold, soon: soon, mix: mix };
})();
if (typeof module !== 'undefined') module.exports = TEC;

;
// ==== js/spin.js
// ===== 接触のあとの立て直し（SPIN）：はじかれて回りすぎたら、切るのをやめて逆へ当てる =====
// 33回目m：前は、接触で毎秒130°回っていても自動の艇が左いっぱい・レバー全開のままで、真横を向いて止まっていた
// 画面に依存しない単独のモジュール（node でも require できる）。autopilot.js のターン中だけ呼ばれる。接触していない艇・手動の艇には何もしない
var SPIN = (function () {
  var D = Math.PI / 180;
  var K = {
    ON: 1,       // 0 で前の動き
    J: 30,       // これより弱い接触は数えない [N·s]（1コマの撃力）
    KEEP: 2,     // 接触してから、この間だけ働く [s]
    LAG: 0.15,   // 接触してから操作が変わるまでの遅れ（人の反応）[s]
    R0: 75, R1: 100, // 回頭がこの速さを超えたら切りを戻し始め、R1 で完全に「当て舵」になる [°/s]（普通のターンは最大 約75°/s）
    SL: 25, TS: 1,   // 横滑りがこれ [°] を超えたら、残りの角度 ÷ TS [s] より速い回頭も抑える
    G: 1, LIM: 25    // 当て舵：超えた分1°/sあたりのモーター角 [°]・上限 [°]
  };
  var clamp = (typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./util.js') : UTL).clamp;
  // 当たったときに world.js が呼ぶ：いまの接触の始まりと最後からの時間を持たせる（J 撃力 [N·s]）
  function touch(S, J) { if (J < K.J) return; if (!S.spn || S.spn.last > 0.5) S.spn = { first: 0, last: 0 }; S.spn.last = 0; }
  // S 艇、dl ふだんのモーター角 [rad]（左＋）、dt 1コマの秒。rem 次の直線の向きまでの残り [rad]。戻り値＝直したモーター角。何もしないときは null
  function delta(A, S, dl, dt, rem) {
    var q = S.spn; if (!K.ON || !q) return null;
    q.first += dt; q.last += dt; if (q.last > K.KEEP) { S.spn = null; return null; }
    if (q.first < K.LAG) return null;
    // 横向きに大きく滑っている間は、次の直線の向き（残り rem）で回転が止まる速さまで抑える。滑っていなければ R0
    var sl = Math.atan2(Math.abs(S.v), Math.max(S.u, 0.01)) / D, r = Math.abs(S.r) / D, m0 = K.R0;
    if (sl > K.SL && rem != null) m0 = Math.min(m0, Math.max(0, rem / D) / K.TS);
    if (r <= m0) return null;
    var w = clamp((r - m0) / (K.R1 - K.R0), 0, 1), ct = -Math.sign(S.r) * Math.min(K.LIM, (r - m0) * K.G) * D;
    A.spT = (A.spT || 0) + 1;
    return dl + (ct - dl) * w;
  }
  return { K: K, touch: touch, delta: delta };
})();
if (typeof module !== 'undefined') module.exports = SPIN;

;
// ==== js/band.js
// ===== 事故のときに通る線（BAND） 182回目 → 211回目で「この線より外ならどこでもよい」に =====
// 画面に依存しない単独のモジュール（node・Worker でも動く）。転覆艇から余裕をとった内側の線を1本決める。CPU（wreck.js）・反則（race.js）・絵（band_draw.js）が同じ線を使う
//  ・線は、マークから同じ距離のまま（直線ではまっすぐ、ターンでは円）。途中で外へ振ったり内へ戻したりしない（ユーザーの指摘 2026-12-30）
//  ・座標：s＝コース上の進み [m]（race.js の sAt と同じ）、d＝直線では中央の線から、ターンではマークからの距離 [m]
//  ・現実の決まり：事故艇・救助艇の外側を、安全な間隔をとって通る。「内」の指示灯がついたときだけ内側（外に安全な幅がないとき）
var BAND = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, _C = null;
  function crs() { return _C || (_C = rq ? rq('./course.js') : CRS); }
  var K = {
    GAP: 8, GIN: 5, W: 14,    // 外を通すときの、転覆艇と線の間（艇3つ分。ユーザー決定「ギリギリではなく、余裕を持って」）・内を通すときの間・線の外に要る水面の幅 [m]
    C0: 60, TE: 25, C1: 12, PRE: 50, PRF: 60,   // 線の始まり：転覆艇の手前 C0 m。転覆艇がターンの中か、出口のすぐ先（EX）なら、そのマークの TE m 手前。終わり：転覆艇の先 C1 m。PRE＝線の始まりのこの手前から、終わりまで、全艇を約30km/hに抑える（80km/hからレバーを抜いて30km/hに落ちるまでが約50m）。そのまた手前 PRF m では、減速する前の艇へ追突しないように間をあける
    D0: 4, LIM: 75, EDGE: 8,  // 線のいちばん内・これより外には置かない・スタンドや向こう岸からあける間 [m]
    EX: 95, CS: 40, EXR: 70,                   // ターンの出口からこの距離までの転覆艇は「出口のすぐ先」 [m]。それより先でも、出口から EXR m は外へ寄る余地を残して線を短くする（いちばん短くて CS m。30km/hではターンの出口からすぐに外へ寄れない）
    R0: 12,                   // 進みの数え方のマークの半径（race.js・course.js と同じ） [m]
    CN: 6, TB: [0.2, 0.35, 0.5, 0.7],   // 岸が近いとき：外へ寄せ終える、転覆艇の手前の進み [m]・外へ開く向き（マークのまわりの円に対する傾き。0.7＝35°）。間に合ういちばんゆるい向きを使う
    IN0: 5,                   // 内を通すときの線の内のふち [m]
    TOL: 3, T: .8, PUSH: 1.5   // はみ出しとみなす量 [m]・続いた時間 [s]・当てられてからこの間は取らない [s]
  };
  function dOf(x, z) { var c = crs(), m = x > c.M1.x ? c.M1 : x < c.M2.x ? c.M2 : null; return m ? Math.hypot(x - m.x, z - m.z) : Math.abs(z); }
  // 横 d の向きに測った、スタンド・向こう岸まで [m]。ターンの中の d はマークからの向きなので、斜めの岸（変形コース）ではその向きで岸に届く所まで。今までのコースは前のまま
  function room(c, x, z, d) {
    var m = x > c.M1.x ? c.M1 : x < c.M2.x ? c.M2 : null; if (!m || !c.V.tilt || d < 0.1) return z > 0 ? c.standZ(x) : -c.bankZ(x);
    var q = Math.abs(z) / d + (m === c.M1 === z > 0 ? 1 : -1) * c.V.tilt * Math.abs(x - m.x) / d; return q > 0.05 ? (z > 0 ? c.standZ(m.x) : -c.bankZ(m.x)) / q : 999;
  }
  // 転覆艇（世界の座標 x・z）の線の決め方 { d 横の位置, side 1＝外・−1＝内 }。スタンドや向こう岸が近くて、外に幅 W がとれなければ内
  function of0(x, z) {
    var c = crs(), d = dOf(x, z), lm = Math.min(K.LIM, room(c, x, z, d) - K.EDGE), m = x > c.M1.x || x <= c.M1.x && x >= c.M2.x && z < 0 ? 1 : -1, e = m > 0 ? c.M1.x - x : x - c.M2.x, h = Math.PI * K.R0;   // m＝いちばん近い手前のマーク、e＝その出口から先へ [m]（負＝ターンの中）
    var q = e < 0 ? K.R0 * Math.atan2(-e, z * m) : e < K.EX ? h + e : null; return { d: d, s: sOf(x, z), side: d + K.GAP + K.W <= lm ? 1 : -1, C: q == null ? Math.max(K.CS, Math.min(K.C0, e - K.EXR)) : q + K.TE };   // C：線の始まり（転覆艇の手前）
  }
  // 岸が近くて、同じ距離のままでは水面に入らない所があるとき：そこだけ内へ寄せ、なめらかに開いていく線 b.L（転覆艇の手前 C m から1mごと）を作る。転覆艇の横の決まり（外側・間隔 GAP）は変えない
  function curve(b) {
    var N = Math.ceil(b.C + K.C1) + 1, R = b.d + K.GAP, raw = [], i, t, L, tight = false; for (i = 0; i < N; i++) { raw[i] = Math.min(R, lim(b.s - b.C + i, K.EDGE + K.W)); if (raw[i] < R && i < b.C - K.CN) tight = true; } if (!tight) return null;
    function grow(v, i, g) { var q = pt(b.s - b.C + i, 1, curve.o || (curve.o = {})), c = crs(); return v + g * (q.x > c.M1.x || q.x < c.M2.x ? v / K.R0 : 1); }   // 1m進む間に、g の向きで開ける量
    for (t = 0; t < K.TB.length; t++) {
      L = raw.slice(); for (i = 1; i < N && i < b.C - K.CN; i++) L[i] = Math.min(L[i], grow(L[i - 1], i, K.TB[t])); for (i = Math.floor(b.C - K.CN) - 1; i >= 0; i--) L[i] = Math.min(L[i], grow(L[i + 1], i, K.TB[t]));
      if (L[Math.max(0, Math.floor(b.C - K.CN) - 1)] > R - 1.5) break;
    }
    return L;
  }
  function of(x, z) {
    var V = crs().V, m = of.m; if (m && m.x === x && m.z === z && m.V === V.stand + V.tilt) return m.b;
    var b = of0(x, z); b.L = b.side > 0 ? curve(b) : null;
    of.m = { x: x, z: z, V: V.stand + V.tilt, b: b }; return b;
  }
  // 進み（pt の逆。直線の傾きの分は小さいので見ない）と、その進みで線を置ける限り [m]。寄せる途中で、スタンドや向こう岸へ出さないため
  function sOf(x, z) { var c = crs(), X1 = c.M1.x, X2 = c.M2.x, a = X1 - c.LINE_X, h = Math.PI * K.R0; return x > X1 ? a + K.R0 * Math.atan2(x - X1, z) : x < X2 ? a + h + X1 - X2 + K.R0 * Math.atan2(X2 - x, -z) : z >= 0 ? x - c.LINE_X : a + h + X1 - x; }
  function lim(s, g) { var c = crs(), o = pt(s, 1, lim.o || (lim.o = {})), r = room(c, o.x, o.z, 1), e = o.z > 0 ? c.standZ(Math.min(o.x, c.M1.x)) : -c.bankZ(Math.min(o.x, c.M1.x)); return Math.max(K.D0, Math.min(K.LIM, r * (1 - g / e))); }   // 岸から g [m] の、岸と平行な線まで
  // 転覆艇から先へ ds [m] の所の線 [内のふち, 外のふち]。外を通すときは内のふちだけ、内を通すときは外のふちだけに意味がある（反対のふちは絵と目安のため）。線のない区間では null
  function at(b, ds) {
    if (ds < -b.C || ds > K.C1) return null; if (b.side < 0) return [K.IN0, b.d - K.GIN];
    var lo = b.d + K.GAP, u, i; if (b.L) { u = ds + b.C; i = Math.min(b.L.length - 2, Math.floor(u)); lo = b.L[i] + (b.L[i + 1] - b.L[i]) * (u - i); } return [lo, lo + K.W];
  }
  // 進み s・横 d の点（race.js の sAt の逆）
  function pt(s, d, o) {
    var c = crs(), X1 = c.M1.x, X2 = c.M2.x, R = K.R0, a = X1 - c.LINE_X, h = Math.PI * R, L = 2 * (X1 - X2) + 2 * h; s = ((s % L) + L) % L; if (s > a + 2 * h + X1 - X2) s -= L; o = o || {};
    if (s <= a) { o.x = s + c.LINE_X; o.z = d; if (c.V.tilt) o.x += c.V.tilt * d * Math.max(0, Math.min(1, (X1 - o.x) / a, (o.x - X2) / 80)); return o; }
    s -= a; if (s <= h) { o.x = X1 + d * Math.sin(s / R); o.z = d * Math.cos(s / R); return o; }
    s -= h; if (s <= X1 - X2) { o.x = X1 - s; o.z = -d; return o; } s -= X1 - X2; o.x = X2 - d * Math.sin(s / R); o.z = -d * Math.cos(s / R); return o;
  }
  function slow(b, ds) { return ds >= K.C1 || ds < -b.C - K.PRE - K.PRF ? 0 : ds > -b.C - K.PRE ? 2 : 1; }   // 2＝抑える区間、1＝その手前 PRF m（前の艇との間だけあける）
  function core(b, ds) { return ds > -b.C && ds < K.C1; }
  // 線を越えた量 [m]（通ってよい側なら 0）
  function out(w, ds, d) { var b = at(w, ds); if (!b) return 0; return Math.max(0, w.side > 0 ? b[0] - d : d - b[1]); }
  return { K: K, dOf: dOf, pt: pt, of: of, room: room, at: at, slow: slow, core: core, out: out, sOf: sOf, lim: lim, wrap: function (s) { return crs().lapWrap(s); } };
})();
if (typeof module !== 'undefined') module.exports = BAND;

;
// ==== js/wreck.js
// ===== 転覆した艇のまわりの走り方（WRK） =====
// 画面に依存しない単独のモジュール（node・Worker でも動く）。転覆した艇（S.cap ≠ 0）は水面に残り、ほかの自動の艇がその外を回る
//  ・lane：直線で、前に転覆艇があれば、ねらう線をその外へ（間に合わない・外に水面がないときだけ内）
//  ・orbit：ターンの所に転覆艇があれば、マークを中心に、線の外の円に沿って回る（線が効いてから）
//  ・guard：目の前（NEAR m 以内）では、本番と同じ物理で PRE 秒先まで試し、当たらない操作のうち、いまの操作にいちばん近いものを選ぶ
//  ・follow：転覆艇の手前 COL m から、その時の順位のままほぼ1列になり、前の艇を追い越さない
//  182回目：follow と赤い線（band.js）は、転覆した次のターンから（race.js が A.wkz を立てる）。それまでは避けるだけ
var WRK = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, _C = null;
  function bnd() { return rq ? rq('./band.js') : BAND; }
  function crs() { return _C || (_C = rq ? rq('./course.js') : CRS); }   // index.html では course.js のほうがあとに読まれる
  var K = {
    LOOK: 150, BACK: 6,       // 前後のこの範囲にある転覆艇を見る [m]
    GAP: 6, OUT: 44,          // 通り過ぎる横の間隔・これより外の線は使わない [m]
    TX: 25,                   // マークの手前この距離から先は「ターンの所」とみなす [m]
    SLOPE: 0.35,              // 横へ動ける割合（前へ1m進む間に）
    RM: 55, IN: 4, KR: 14, LD: 0.7, LV: 0.5, OF: 1.5, UL: 14, KE: 1.6, KI: 1.2, KD: 0.35, DL: 35,   // マークからこの距離までの転覆艇を見る・これより内にいる艇は内のまま・円へ寄せる距離・先を見る時間 [s]・ふくらんだときのレバー・舵の強さ・上限 [°]
    NEAR: 45, PRE: 2.6, H: 1 / 45, EV: 0.1,   // 目の前とみなす距離・試す時間・刻み・選び直す間隔
    CLR: 3.6, HIT: 2,                 // 艇の中心どうしで空ける間隔 [m]（艇長 約2.9m）
    Z0: 40, Z1: 12, COL: 95, TAIL: 26, GAPF: 7, BI: 4.5, RIN: 17, LDI: 1.9, ULI: 9, LB: 90, FU: 5, FS: 12, VS: 8.33, VM: 5.5, TG: 0.5  // TG＝速いときにあける間 [秒]。VS・VM＝事故のときに抑える速さ（30km/h）と、その間の遅いほうの限り [m/s]。 FS＝これより遅くなったら、ターンの順番（角度）では譲らない（譲り続けると、滑走に戻れず動けなくなる） [m/s]。追い越さない範囲：転覆艇の手前・先 [m]、前の艇との間隔 [m]・これより遅い艇は数えない [m/s]。COL＝1列になり始める手前 [m]・GAPF＝列の艇の間 [m]（艇の中心どうし）・BI＝帯の内のふちから入る分・帯へ寄せ始めを早める分 [m]・RIN＝内を通すときの線（マークからの距離）・そのときの LD と UL
  };
  function any(OS) { for (var i = 0; OS && i < OS.length; i++) if (OS[i] && OS[i].cap) return true; return false; }
  function lane(S, OS, dir, d, tgt, act) {
    var t = tgt;
    for (var i = 0; OS && i < OS.length; i++) {
      var O = OS[i]; if (!O || !O.cap || O === S) continue;
      var rl = (O.x - S.x) * dir, od = O.z * dir;
      if (act) {   // 通る所：外なら赤い線の少し外、内なら赤い線の内側
        var B = bnd(), dw = B.of(O.x, O.z), ds = B.wrap(B.sOf(S.x, S.z) - dw.s), b = ds > -(dw.C + K.LB) ? B.at(dw, Math.max(ds, 0.1 - dw.C)) : null; if (b) { if (dw.side > 0) t = Math.max(t, b[0] + K.BI); else t = Math.min(t, K.RIN); continue; }
        if (ds > -K.LOOK && ds < 0) continue;   // まだ遠い：線の LB m 手前から寄せる
      }
      if (rl < -K.BACK || rl > K.LOOK) continue; var ox = O.x * dir - crs().M1.x; if (ox > -K.TX ? Math.hypot(ox, od) > K.RM : od < -4) continue;
      var R = ox > -K.TX ? Math.max(od, Math.hypot(ox, od)) : od, out = R + K.GAP, inn = od - K.GAP;   // ターンの所にあるときは、マークからの距離の分だけ大きく回る
      if (ox > -K.TX) inn = 0;
      if (out < K.OUT && (d > od - 1 || rl * K.SLOPE > out - d)) t = Math.max(t, Math.min(out, (dir > 0 ? Math.min(crs().standZ(S.x), crs().standZ(crs().M1.x)) : -Math.max(crs().bankZ(S.x), crs().bankZ(crs().M2.x))) - bnd().K.EDGE));   // スタンドや向こう岸の外はねらわない
      else if (inn > 3) t = Math.min(t, inn);
    }
    return t;
  }
  function orbit(PH, A, S, OS, dir, out, dt) {
    var m = dir > 0 ? crs().M1 : crs().M2, B = bnd(), R = 0, In = 0, sl = 0, rx = S.x - m.x, rz = S.z - m.z, r = Math.hypot(rx, rz), c = Math.cos(S.psi), sn = Math.sin(S.psi);
    var ps = B.sOf(S.x + (S.u * c - S.v * sn) * K.LD, S.z - (S.u * sn + S.v * c) * K.LD), s0 = B.sOf(S.x, S.z);   // LD 秒先の位置で、線に沿う
    for (var i = 0; OS && i < OS.length; i++) {
      var O = OS[i]; if (!O || !O.cap || O === S) continue; var w0 = B.of(O.x, O.z), d2 = Math.max(B.wrap(ps - w0.s), B.wrap(s0 - w0.s)), b2 = B.at(w0, d2), b3; if (!b2) continue;
      if (w0.side < 0) { In = K.RIN; continue; }   // 内を通すとき：線の中の円に沿う
      if (b2[0] + K.BI > R) { R = b2[0] + K.BI; b3 = B.at(w0, d2 + 1); sl = b3 ? Math.atan((b3[0] - b2[0]) * B.K.R0 / R) : 0; }   // sl＝線が外へ開いていく向き [rad]（岸が近いときだけ）
    }
    if (In && !R) { if (r < In - 6) { A.wkI = null; return out; } R = In; } else if (!R) { A.wkI = null; return out; }
    var iN = In && R === In, LD = iN ? K.LDI : K.LD, UT = rq ? rq('./util.js') : UTL, px = rx + (S.u * c - S.v * sn) * LD, pz = rz - (S.u * sn + S.v * c) * LD, bf = px * dir < 0 && pz * dir > 0, af = px * dir < 0 && pz * dir < 0;   // LD 秒先の位置で決める（舵が効くまでの遅れ）
    var off = (bf || af ? Math.abs(pz) : Math.hypot(px, pz)) - R, w = (bf || af ? (dir > 0) === bf ? 0 : Math.PI : Math.atan2(px, pz)) + Math.max(-0.7, Math.min(0.7, off / K.KR)) - (bf || af ? 0 : sl), e = UT.wrapStep(w - S.psi), D = Math.PI / 180;
    var pd = K.KE * e - K.KD * (S.r - (bf || af ? 0 : S.u / R)), I0 = A.wkI || 0; if (Math.abs(pd + K.KI * I0) < K.DL * D || (pd + K.KI * I0) * e < 0) I0 = Math.max(-0.5, Math.min(0.5, I0 + e * dt));   // 舵がいっぱいの間は、ずれを足しためない（足すと、円に着いてから内へ切りすぎる）
    A.wkI = I0; var dl = pd + K.KI * I0; dl = Math.max(-K.DL * D, Math.min(K.DL * D, dl));
    var AP_ = rq ? rq('./autopilot.js') : AP; out.th = AP_.deltaToStick(PH, dl); if (!bf && off > K.OF && S.u > (iN ? K.ULI : K.UL)) out.r = Math.min(out.r, K.LV); return out;   // ふくらんだら、レバーを落として小さく回る（UL より遅くしない）
  }
  var CAND = [[0, 1], [15, 1], [30, 1], [60, 1], [100, 1], [180, 1], [30, 0.3], [180, 0.3], [0, 0.4], [-30, 1], [-60, 1], [-100, 1], [-180, 0.3]];   // 舵（+＝右・外）を足す量 [スティック°]・レバーの上限
  function copy(S) { var o = {}; for (var k in S) if (typeof S[k] !== 'object') o[k] = S[k]; return o; }
  function test(PH, S, W, th, r) {
    var a = copy(S), b = copy(W), g = 1e9, q0 = Math.hypot(S.x - W.x, S.z - W.z), q = q0, dl = PH.stickToDelta(th), m = S.x > 0 ? crs().M1 : crs().M2, mk = PH.markGap(S, m.x, m.z), io = { thr: r, delta: dl };
    for (var t = 0; t < K.PRE; t += K.H) {
      PH.step(a, io, K.H); PH.step(b, io, K.H); q = Math.hypot(a.x - b.x, a.z - b.z); g = Math.min(g, q);
      if (PH.markGap(a, m.x, m.z) < Math.min(0.05, mk - 0.05)) g = Math.min(g, 1);
      if (Math.abs(a.x) < 150 && a.z * S.z < 0 && Math.abs(S.z) > 0.8 || (a.z > 0 ? a.z > _C.standZ(a.x) - 2 : a.z < _C.bankZ(a.x) + 2)) g = Math.min(g, 1.5);
    }
    return q0 < K.CLR && g > K.HIT ? Math.min(g + 0.3 * (q - q0), K.CLR + q) : g;   // もう近くにいるときは、当たらずに離れていくほど良い
  }
  // out＝{ th, r }（いまの操作）を書き換えて返す
  function guard(PH, A, S, OS, out, dt, act) {
    var W = null, dm = K.NEAR;
    for (var i = 0; OS && i < OS.length; i++) { var O = OS[i]; if (!O || !O.cap || O === S) continue; var q = Math.hypot(O.x - S.x, O.z - S.z); if (q < dm && (O.x - S.x) * Math.cos(S.psi) - (O.z - S.z) * Math.sin(S.psi) > -8) { dm = q; W = O; } }
    if (!W) { A.wkC = null; return out; } var sg = act && bnd().of(W.x, W.z).side < 0 ? -1 : 1;   // 内を通すときは、内へよけるほうを先に試す
    if (A.wkC == null || (A.wkT = (A.wkT || 0) - dt) <= 0) {
      A.wkT = K.EV; var bg = -1, bc = 0, lim = K.CLR;
      for (var c = 0; c < CAND.length; c++) {
        var g = test(PH, S, W, Math.max(-90, Math.min(90, out.th + sg * CAND[c][0])), Math.min(out.r, CAND[c][1]));
        if (g >= lim) { bc = c; break; } if (g > bg + 0.05) { bg = g; bc = c; }
      }
      A.wkC = bc;
    }
    if (A.wkC) { var C = CAND[A.wkC]; out.th = Math.max(-90, Math.min(90, out.th + sg * C[0])); out.r = Math.min(out.r, C[1]); A.wkN = (A.wkN || 0) + dt; }
    return out;
  }
  // 1列：転覆艇の手前 COL m〜先 Z1 m で、自分より前にいる艇（横に並んだら艇首が前のほう）の後ろへ、GAPF m あけて付く。戻り値＝レバーの上限（いらなければ null）
  function follow(S, OS) {
    var c = Math.cos(S.psi), sn = Math.sin(S.psi), i, z = false, lv = null;
    for (i = 0; OS && i < OS.length; i++) { var W = OS[i]; if (!W || !W.cap || W === S) continue; var f = (W.x - S.x) * c - (W.z - S.z) * sn, h = Math.hypot(W.x - S.x, W.z - S.z); if (f > -K.Z1 && h < K.COL) z = true; else if (h < K.COL && S.u > K.FS) { var B = bnd(), ds = B.wrap(B.sOf(S.x, S.z) - B.sOf(W.x, W.z)); if (ds > -K.Z0 && ds < K.Z1 + 1) z = true; } }   // 反則の区間（race.js の zone）と同じ、コース上の進みで見る。ターンでは、転覆艇を過ぎてもまだ区間の中
    if (!z) return null;
    for (i = 0; i < OS.length; i++) {
      var O = OS[i]; if (!O || O.cap || O === S || O.u < K.FU) continue; var dx = O.x - S.x, dz = O.z - S.z, a = dx * c - dz * sn, l = Math.abs(dx * sn + dz * c);
      if (S.u > K.FS && (Math.max(S.x, O.x) > crs().M1.x || Math.min(S.x, O.x) < crs().M2.x)) {   // ターンでは、前後をマークのまわりの進みで見る（反則の数え方と同じ。内側の艇が角度だけ先へ出るのも追い越し）
        var B3 = bnd(), da = B3.wrap(B3.sOf(O.x, O.z) - B3.sOf(S.x, S.z)) * Math.min(B3.dOf(S.x, S.z), B3.dOf(O.x, O.z)) / B3.K.R0; if (da > 0.3) { a = Math.min(Math.max(a, 0.3), da); l = Math.min(l, 14); }
      }
      if (a < 0.3 || Math.hypot(dx, dz) > K.TAIL || Math.cos(O.psi - S.psi) < -0.2 || l > 14) continue;
      var cl = S.u - (O.u * Math.cos(O.psi - S.psi) - O.v * Math.sin(O.psi - S.psi)), v = 1 - 0.35 * (cl - 0.35 * (a - K.GAPF)); if (v < 1) lv = Math.min(lv == null ? 1 : lv, Math.max(0.3, v));   // 間が GAPF より広ければ、その分だけ速く寄ってよい
    }
    return lv;
  }
  // 事故のときの速さ（212回目、ユーザーの指定：全艇を自動で約30km/hに抑える）。race.js が b.slow を立てた艇だけ。位置や速さは書き換えず、レバーの上限だけを決める
  //  pace：ねらう速さ [m/s]。ふだんは VS。前の艇（ターンではマークのまわりの進みで見る）との間が GAPF より詰まっていたら、その艇より遅く。VM より遅くはしない（譲り合って止まらないように）
  function pace(S, OS, z) {
    var c = Math.cos(S.psi), sn = Math.sin(S.psi), B = bnd(), s0 = B.sOf(S.x, S.z), vt = z > 1 ? K.VS : 99, G = Math.max(K.GAPF, K.TG * S.u);
    for (var i = 0; OS && i < OS.length; i++) {
      var O = OS[i]; if (!O || O.cap || O === S) continue; var dx = O.x - S.x, dz = O.z - S.z; if (dx * dx + dz * dz > K.TAIL * K.TAIL) continue; var cp = Math.cos(O.psi - S.psi); if (cp < -0.2) continue;
      var a = dx * c - dz * sn, l = Math.abs(dx * sn + dz * c);
      if (Math.max(S.x, O.x) > crs().M1.x || Math.min(S.x, O.x) < crs().M2.x) { a = B.wrap(B.sOf(O.x, O.z) - s0) * Math.min(B.dOf(S.x, S.z), B.dOf(O.x, O.z)) / B.K.R0; l = Math.abs(B.dOf(O.x, O.z) - B.dOf(S.x, S.z)); }
      if (a < 0.3 || l > 14) continue; vt = Math.min(vt, Math.max(K.VM, O.u * cp + 0.5 * (a - G)));
    }
    return vt;
  }
  // ねらう速さ vt に合わせるレバーの上限。30km/h はちょうど滑走に乗りかける速さで、同じレバーのままでは19か45km/hに分かれるので、速さを見て調整し続ける。S.gvI＝ずれの足しため
  function gov(S, vt, h) {
    if (vt > 50) { S.gvI = 0; return 1; } var e = vt - S.u; if (e < -2) return 0; S.gvI = Math.max(-0.25, Math.min(0.3, (S.gvI || 0) + 0.1 * e * h)); return Math.max(0, Math.min(vt > K.VS + 1 ? 1 : 0.8, 0.38 + 0.2 * e + S.gvI));
  }
  return { K: K, pace: pace, gov: gov, any: any, lane: lane, orbit: orbit, guard: guard, follow: follow };
})();
if (typeof module !== 'undefined') module.exports = WRK;

;
// ==== js/autopilot.js
// ===== 自動運転（人間と同じ入力：スティック角・レバーだけを出す） =====
var AP = (function () {
  var D = Math.PI / 180, WR_ = typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./wreck.js') : WRK;
  var C0 = {
    LANE: 16,        // 直線で走る線（中央線からの距離）[m]＝戦法の基準の進入位置
    LOOK: 40,        // 直線で前を見る距離 [m]
    TRIG: 46,        // 22回目：50→45（曲がり始めが遅れる物理に合わせて早く切る）。 マークがこの角度（左前）に見えたら切り始める [°]（7回目：35→40、17回目：40→45、18回目：45→50＝先マイが頂点R10mで小さく回れるようになったのでマークに当たらないよう遅らせる）
    DROP_LEV: 0.6,   // 切るときに落とすレバー（0〜1）
    DROP_T: 0.8,     // 落としておく時間 [s]
    CUT: 90,         // ターン中のスティック角 [°]
    EXIT: 155,       // この角度向いたら直線の操作に戻す [°]
    EXIT_LIM: 25,    // 直線に戻った直後、向きのずれが大きいときに使ってよいモーター角 [°]
    RG: 14,          // 切り始めの補正に使う回る円の半径 [m]（線が±6mずれてもマークとの距離が変わりにくい値を測って決めた）
  };
  // ---- 2D版（本体 ver.1209-187）の進路のルールと同じ値（9回目 2026-12-09） ----
  var K = {
    SL: 1, SL_S1: 115, SL_LO: 14, SL_HI: 26, SL_P: 1.2, SL_I: 0.1, SL_R: 0.6, SL_LK: 55, SL_CH: 1, SL_YS: 1, SL_AD: 1, SL_BK: 25,
    EX_PRE: 0.6, EX_AT: 180, EX_MIN: 120, // 33回目w：いまの回頭のまま EX_PRE 秒後に EX_AT° 向くなら出口（ハンドルを戻してもモーターは60°/sでしか戻らず、155°で戻し始めると10〜16°回りすぎていた）
    WD_D: 38, WD_LEV: 0.6, WD_DEEP: 15, WD_T: 2.5, WD_SLOW: 0.3,            // 33回目z：競走をやめた艇（A.wd）：中央からこの線の大外を、このレバーで回る
    EX_T: 1.2, EX_TL: 0.35, EX_W: 1,     // 33回目w：出口から EX_T 秒は、進んでいる向きではなく EX_TL 秒先の艇首の向きで合わせる
    SEP: 3.0, OVL: 4.8, APPROACH: 70,  // 艇と艇の横の間隔・横に並んでいるとみなす前後の幅・回り始めの位置（マークの手前）[m]
    P_OFF: 1.5,                        // persOff：艇ごとの進入の好み ±m（走り直すたびに決まる）
    EP_MIN: 10, EP_ANG: 8, EP_FLOW: 40, // entryPlan：前のマークを出て10m以上・向きが直線と8°以内（または40m過ぎ）で決める
    EP_LOOK: 40, EP_GAP: 1.0, BD_S1: 125, BD_R: 12, BD_S: 70, BD_L: 6, BD_E: 0.03, EP_WI: 1.0, EP_WM: 0.5, EP_WK: 3, EP_WKL: 37, EP_WW: 1.8, EP_SIDE: 6,
    CP_A: 36, CP_W: 8, CP_T: 0.4, CP_L: 0.1, CP_R: 0.5, // 転覆しそうと気づく傾き [°]・いっぱいに戻すまでの幅 [°]・反応の時間 [s]・先を読む時間 [s]・残すレバー
    LO: 4, HI: 34,                     // 線の範囲（中央線から）[m]
    IF_CLR: 4, IF_TAU: 0.6, CUT_CLR: 4, // 内へ入るとき：内の艇が後ろに 4m＋近づく速さ×0.6秒 離れていなければ／前の艇は4m以上前でなければ入らない
    RELANE: 1.5,                       // 直線で当てられたら、これだけたってから決め直す [s]
    TCH_KEEP: 0.6, TCH_LEV: 0.7,       // tchHold：ターンで当たった外の艇は、相手が前なら（後ろから押している）レバーを0.7に落として後ろに付く
    HIT_D: 2.3,                        // 艇の中心どうしがこれより近ければ「当たっている」[m]
    LOWU_U: 10, LOWU_U0: 6, LOWU_K: 0.6, // 14回目：ターン中に前速が LOWU_U m/s を切ったら切りを緩める（LOWU_U0 以下で LOWU_K 倍）。失速したら回るより立ち上がりを優先
    BRK_MIN: 0.7,                      // 14回目：ターン中に前の艇を見てレバーを落とすときの下限（そのターンの落とすレバーとの小さい方）
    OPN_D: 0.5, OPN_K: 0.83            // 13回目B：ターン中、内（左）の艇との横のすき間（中心間−HIT_D）が OPN_D m を切ったら、切りを OPN_K 倍まで（すき間0で）緩めて外へ逃がす
  };
  // 回り方の型（画面の戦法と同じ値）。決めた線が戦法の線から TAC_SW m 以上離れたら、その位置に一番近い型で回る（2D版で位置から戦法を選ぶのと同じ考え方）
  var TURNS = [
    // 18回目：TRIG を戦法の設定（state.js の STRAT）と同じに直した（17回目に STRAT だけ変えて、ここが40°のままだった＝締める・型の切り替えのときにマークに当たっていた）
    { name: '差し', LANE: 9, TRIG: 31, DROP_LEV: 0.4, DROP_T: 1.1, RG: 22 },   // 18回目：RG 7→22（線4〜12mでマークとのすき間2〜4m。7のままだと線4mからマークに当たる）
    { name: '先マイ', LANE: 12, TRIG: 46, DROP_LEV: 0.66, DROP_T: 1.2, RG: 14 },   // 66回目：0.7→0.66
    { name: 'まくり', LANE: 20, TRIG: 46, DROP_LEV: 1, DROP_T: 0, RG: 22 },      // 18回目：RG 24→22（線16〜28mでマークとのすき間5〜6mでそろう）
    { name: 'まくり差し', LANE: 20, TRIG: 46, DROP_LEV: 0.6, DROP_T: 1.2, RG: 14 }       // 24回目：途中まで握り、先行艇に合わせて放して内へ（切り始めは K.MZ_DS）
  ];
  K.TAC_SW = 6;
  // ---- 11回目（2026-12-10）：2D版の outStop・leadChased・stk・soOn ----
  //  3D版の線は2D版より外寄り（物理で回る半径が大きい。先マイ16m＝2D版の先マイ10m前後）。位置で決まる値は「差しの線10m」を2D版の差し（dTurn 7m）に合わせて +3m で写す
  K.WKX = 0.04;      // outStop：外へ移るとき、途中にこの高さ[m]以上の引き波（前0〜30mのどこか）があればその1m手前で止める（2D版 T.wkX）
  K.NG_AHEAD = 15;   // 前にこれ以内の艇がいなければ「先頭」[m]（2D版 T.ngAhead）
  K.LC_BACK = 7;     // leadChased：先頭のすぐ後ろ（これ以内）に艇がいれば迫られている [m]（2D版 T.lcBack）
  K.IN_LINE = 12;    // 迫られている先頭が締める線（2D版 innerLine 9m＝差しの線＋2m を写す）。内に並ぶ艇がいればその外 SEP
  K.ST_AHEAD = 20;   // stk：前（これ以内）の艇と同じ線（SEP＋1m 以内）を狙っていれば、その外 SEP＋1.5m へずらす（2D版 T.stAhead）
  K.SO_AH = 20, K.SO_ROOM = 13, K.SO_OFF = 3, K.SO_BACK = 6; // soOn：すぐ前の艇がブイ際（差しの線＋SEP＝13m 以内）なら、その外 3m へ振る（2D版 soAh・soRoom・soOff・soBack）
  K.ADJ0 = 150 - 70 - 30, K.ADJ1 = 150 - 50; // 進入の位置を見直す区間（マークの100m手前〜50m手前）。50m手前で固定（2D版 apFix）
  // 21回目：回りながら「マークの外を通れるか」を見て、内側を通りそうなら舵を戻す（pass）。レバーが落ちる・入口が遅い・線が型と違うと円が縮み、マークの手前で回り切っていた
  K.PS_C = 2.5;   // 重心が通る点：マークの中心からの外への距離 [m]（艇の半幅0.68＋マーク0.92＋余裕0.9。3.0だと大回りして接触が増える）
  K.PS_T = 0.4;                // 何秒先の位置と向きで見るか（モーターの首振りと回頭の遅れの分）
  K.PS_KR = 0.5;               // 回頭の出しすぎに当てる量 [rad/(rad/s)]
  K.LC_K1B = 30;   // 36回目f2：1周1Mの締めを内に艇がいない先頭だけにする。数える後ろの範囲 [m]
  K.PS_SS = 0.115;             // 回頭 ≈ PS_SS·u·モーター角（定常の実測。22回目：0.165→0.115）
  K.FN_S = 8;                  // 33回目i：最後の直線で線を決める区間の終わり＝ゴールラインあたり（直線の座標 s）[m]
  K.FB_L = 20; K.FB_BK = 20; K.FB_D = 5; K.FB_V = 2; K.FB_T = 1.5;   // 100回目：最後の直線の邪魔。ゴールまでこれより近ければ動かない [m]・見る後ろの距離 [m]・寄る幅の上限 [m]・横へ動く速さの見込み [m/s]・決めた線を保つ時間 [s]
  K.FN_W = 0.4;                // 同じく、横へ1m動く損 [m]（遠回りそのものは小さいが、切ると少し遅くなる分。ふだんは 1.5）
  K.PS_LIM = 12;               // 逆へ当てるモーター角の上限 [°]
  K.PS_LEV = 0.5;              // 舵を戻している間のレバーの下限（落とすと艇首が沈んでさらに小さく回る）
  // 24回目：差しの直し
  K.SK_S = 60;                 // 構えを始める位置（マークの手前 m）
  K.SK_BK = 3;                 // 内の艇がこれ以上後ろなら構えない（自分が前なので握る・先マイ）[m]
  K.SK_LEV = 0.4;              // 構えで落とすレバー
  K.SK_U = 14;                 // 構えで落とすのはこの速さまで [m/s]（落としすぎると回ったあと失速する）
  K.SK_DM = 22;                // これより外の線からは構えない（差しの型で回れず、減速したまままくりで回って混み合う）[m]
  K.SK_GAP = 3.2;              // 内の艇が自分よりこれだけ前に出たら構えを終える [m]
  K.SK_TD = 0.4;               // 構えて差すとき、回り始めに落とすレバー（もう減速しているので、差しの型の30%までは落とさない）
  K.WS_T = 0.5;                // 壁に張り付いたとみなすまでの時間 [s]
  K.DS_SK = 21; K.DS_N = 20;   // 差しの切り始め（マークの手前 m）：構えて差すとき・ふつうの差し。0 で前の式
  // 29回目：マークの当たりを帯の先端（柔らかい丸い端）にしたのに合わせた、触れたときの動きと立て直し
  K.TN_S = 40;                 // ターンに入ってよいのは、直線のここより先 [m]（マークの手前110m以内）。前は直線を出たばかりで横を向くと、300m先のマークが「真横」に見えて回り始めていた
  K.RC_CLR = 1.8;              // 立て直し：マークの中心からこれだけ外を通れる直線が引けたら、次の直線の側へ向かう [m]
  K.LS_H = 130; K.LS_D = 3;    // 回り直しへ移る：向きの変わり [°]・中央線からの距離 [m]
  K.RC_ANG = 28;               // 立て直しのモーター角の上限 [°]
  K.SL_A = 20; K.SL_U0 = 7; K.SL_U1 = 10; // 33回目m：直線・立て直しで遅いときの切りの上限 [°]と、効く速さ [m/s]（U0 以下で A°、U1 で制限なし）。SL_A＝0 で前の動き
  K.RC_LEV = 1;                // 立て直しのレバー（前は0.5で、滑走に乗らず約13km/hのまま大回りしていた）
  // 40回目：マークの先端に当たって手前側へ戻される・回り直しの直し
  K.XC = 0.9;     // ターンの出口で、中心線の向こうへこれだけ出る円で回る [m]（帯の半幅0.3＋艇の半幅0.7 に近い値。1.3だと接触が増えた）。前はマークの外の1点だけを見ていて、出口が中心線の上になり先端へ向かっていた
  K.XC_L = 60;                 // 向きだけ回り終えたとき、先端までに右へよけ切れるか：よけられる幅 ＝ 距離²/XC_L [m]
  K.RD_LEV = 0.8; // 回り直し：同じマークを左へ小さくもう一度回る（前は全開で半径15m前後・約105mの輪）・その間のレバー
  K.RD_U0 = 2; K.RD_U1 = 5; K.RD_A0 = 15; // 回り直しで、ほぼ止まっているとき（U0 以下）の切りの上限 [°]・制限がなくなる速さ [m/s]（止まったまま35°切ると、前へ進まずその場で回り続ける）
  K.TB_S = 8; K.TB_D = 9; K.TB_U = 10; K.TB_LEV = 0.65; // 回り終えたあと当てられて、先端のそばで手前側を向いた遅い艇：レバーを落として35°まで切り、その場で向きを戻す（前は20°・全開で、向きが戻る前に手前側へ出ていた）。先端からの前後・横の範囲 [m]・使う速さ [m/s]・レバー
  K.RD_XC = 3; K.RD_LIM = 25;  // 回り直しで、出口に中心線の向こうへ出る量 [m]・逆へ当てるモーター角の上限 [°]（遅くて舵の効きが鈍いので、ふつうのターンより多め）
  // 41回目：艇首が前の艇の艇尾の横に当たったまま、2艇とも全開で外へ走り抜けるのを止める
  K.JM_T = 0.5; K.JM_LEV = 0.15; K.JM_HOLD = 0.5; // 後ろの艇が JM_T 秒続けて押していたら、離れてから JM_HOLD 秒までレバーをここまで落とす
  K.JM_F0 = 0.8; K.JM_F1 = 4; K.JM_L = 2.2;  // 押しているとみなす相手の位置：前 F0〜F1 m・横 L m 以内
  K.FAR_S = 188;               // ターン中にマークを通り過ぎてここより外へ出たら、マークの外の点へまっすぐ戻る [m]（ふつうのターンの頂点は150〜182m）
  K.PZ_LO = 3;                 // 43回目：押されて逃げる・よける先は、中心線からこれより内へ行かない [m]（帯の切れ目を通って反対側へ出ていた）
  K.WR_X = -110; K.WR_W = 15; // 43回目：帯の反対側へ出てしまったら、切れ目（中心 x・半幅）から戻る
  K.TUCK_GAP = 2;   // 差しがくぐれる内の艇：自分より前へ出ている距離 [m]（2D版 T.tuckGap）
  K.MZ_D0 = 15; K.MZ_D1 = 30; // まくり差し：使う線の範囲 [m]
  K.MZ_DS = 26;                // 切り始め（マークの手前 m）
  K.MZ_W = 6;                  // 先行艇との横の間がこれ以上 [m]
  K.MZ_B = 2;                  // これより後ろの艇は間にいても数えない（すぐ内の艇が差しで下がったとき）[m]
  // 31回目：差し構えの間合い・先マイの切り始め・締めの相手
  K.SK_G2 = 1.2; K.SK_TX = 20; K.SK_TT = 0.6; K.SK_KP2 = 0.35; // 37回目B：構えの新しい合わせ方・付く間合い [m]（40組：3.5で1号艇40%・3.8で60%・4.2で63%・5で65%）・内の艇が切る点（マークの手前）[m]・残り時間の下限 [s]・速さのずれ1m/sあたりのレバー
  K.SN_A = 0.4;                // 先マイの切り始めを早める量 [m]（マークから約9m離れて回り、1ターンで差しより0.45秒遅い）。1にすると1号艇がほぼ全勝になる
  K.SN_D0 = 19;                // それを使う線の上限 [m]
  K.IL_BK = 4.8;               // 締め：これより後ろまで食い込んでいる内の艇の外に止まる [m]（前は1.5mで、半艇身後ろの内の艇へ寄ってレバーを落としていた）
  K.IL_GAP = 1;                // 締めるとき、内の艇との間に足す余裕 [m]
  K.MZ_BK = 28;                // まくり差し：内の艇がこの距離以内の後ろから来ていれば切り込まない（マークの横へ同時に着いて当たる）[m]。0で見ない
  // 38回目：旋回の物理の直し（kf 5・digLat 50）で、全開以外は小さく回れるようになった（差しのレバー0.4で半径約6.5m）のに合わせた切り始め
  K.SA_MAX = 15;               // 差しの型で回れる横の距離の上限 [m]（全切りの円が小さく、これより外からではマークの手前で回り切る）。これより外は先マイの型
  K.SA_F = 55; K.SA_LOOK = 20; K.SA_OV = 3.3; // 差しの型で回るつもりの艇は、マークの SA_F m 手前から SA_MAX の内側へ寄せる・その間に前を見る距離 [m]・内の艇がこれより前（艇が重ならない）なら、その後ろを横切ってよい [m]
  K.DS0 = 23; K.DS_IN = -0.7; K.DS_L = 12;     // 差しの型の切り始め：マークの手前 DS0 m（1艇の実測：横4.4〜10.6mのどこからでも頂点3〜4m）。DS_IN：内にいるほど早める量 [m/m]
  K.NC_S = 0.6;                // 44回目：旋回の物理を直したら、67km/hでも75km/hでも一番よい切り始めは同じだった（1艇の実測）。前は1（遅いほど近くで切る）で、差し構えの艇が切り遅れて膨らんでいた
  K.NC_U = 20.8;               // 切り始めの距離はこの速さ [m/s]（75km/h）のときの値。遅ければそのぶん近くで切る（切ってから回り始めるまでに進む距離が速さに比例）
  K.SN_F = 26; K.SN_IN = -0.8; K.SN_L = 11; K.SN_MAX = 17; // 先マイの型の切り始め：マークの手前 SN_F m（163回目：24.5→26。舵を切ったときの脚の抵抗を入れて、早めに切って小さく回るほうが速くなった。1艇の1周1M 12.64→12.49秒。48回目：25.5→24.5。これより早いと急に大回りになる境目にいて、1m遅らせると1ターン0.25秒速い）、横が SN_L m より内なら 1m あたり SN_IN m 早く（線10〜16mで頂点4〜6m）
  K.MK_LD = 2; K.MK_EF = 30; K.MK_EF7 = 26;   // MK_EF7：絞ったまくり（先マイの型・レバー0.7）の早切り。横17〜26mから手前16〜20mで頂点約2.5m・出口6〜14m
    // 38回目：まくり（全開・半径約21m）は、同じ直線の内の艇すべてより MK_LD m 以上前に出ていれば、マークの手前 MK_EF m（×速さ）で先に切る（横20mから手前24mで頂点約6m。15mでは頂点15m）
  K.SA_LEV = 0.5; K.SA_T = 1.1; // 46回目：差しの型で回り始めに落とすレバーと時間 [s]（0で前の 0.4・1.1秒）。1号艇と2艇・引き波ありで総当たりした値（SK_G2 1.5→1.2・SK_TX 26→20・DS0 22→23 も同じ）。前は39km/hまで失速していた。1艇だけなら0.6が最速だが、引き波を長く踏む
  K.SB_F = 1;                  // 46回目：差しは、内の艇が自分よりこれだけ前なら、まだ回り始めていなくても切ってよい [m]（切ると進みが遅くなり、横が重なる前に後ろへ抜ける）。前は1号艇が切り遅れると差しも一緒に遅れ、空いた内へ入れなかった（0で前の動き）
  K.SK_GP = 0.6; K.SB_M = 0.2; // 51回目：差し構えの間合いに性格を掛ける＝SK_G2＋SK_GP×(1−2×性格)（慎重1.8m・普通1.2m・強気0.6m。0で全員同じ）。切ってよい差 SB_F も、詰めた間合いより SB_M m 小さくする（詰めた艇が切れずに待たないように）
  K.CUT = 5;                  // 63回目：旋回が大きくなった分、どの戦法も切り始めをこれだけ早める [m]（差し構えの基準点・技ターンの入り方にも同じだけ効く）
  K.MK_A = 5;                  // まくりの切り始めを早める量 [m]。63回目：0→5（0だと先マイ・差しより1周1秒以上遅く、9だとまくりが勝ちすぎて1号艇61%）
  // まくり差しの差し場：先行艇（内で自分の −2〜＋8m）のうち一番外の艇との間が MZ_W m 以上
  function mzGap(A, S, d) {
    var dir = sgn(A), L = null, i, O, rl, od;
    for (i = 0; A._os && i < A._os.length; i++) { O = A._os[i]; if (!O || O === S || O.z * dir < 0) continue; rl = (O.x - S.x) * dir; od = O.z * dir; if (od < d - 1 && rl <= -K.MZ_B && rl > -K.MZ_BK && Math.cos(O.psi) * dir > 0) return false; if (od < d - 1 && rl > -K.MZ_B && rl < 8 && (!L || od > L)) L = od; }
    return L != null && d - L >= K.MZ_W;
  }
  function turnCfg(C, d) {
    if (Math.abs(d - C.LANE) <= K.TAC_SW) return C;
    var b = 0; for (var i = 1; i < 3; i++) if (Math.abs(TURNS[i].LANE - d) < Math.abs(TURNS[b].LANE - d)) b = i;
    return turnCfgOf(C, b);
  }
  function turnCfgOf(C, b) {
    if (!C._tc) C._tc = [];
    if (!C._tc[b]) { var o = { ...C }; o._tc = undefined; for (var k2 in TURNS[b]) o[k2] = TURNS[b][k2]; C._tc[b] = o; }
    return C._tc[b];
  }
  var M = [{ x: 150, z: 0 }, { x: -150, z: 0 }];
  // 14回目：進路の判断・譲り合い（plan.js）。なければ13回目と同じ動き
  function pl() { if (typeof PL !== 'undefined') return PL.K.ON ? PL : null; if (typeof require !== 'undefined') { try { var m = require('./plan.js'); return m.K.ON ? m : null; } catch (e) {} } return null; }
  function en_(A) { var E = A.en && A.en.k === A.k && !A.rcv ? (typeof ENT !== 'undefined' ? ENT : require('./entry.js')) : null; return E; }   // 59回目：技ターンの入り方（entry.js）
  var UT_ = (typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./util.js') : UTL), wrap = UT_.wrapStep, clamp = UT_.clamp, sgn = UT_.sgn;
  // 44回目：切り始めの距離の、速さによる倍率（NC_S：0＝速さによらない・1＝速さに比例）
  function ncV(u) { return clamp(1 - K.NC_S * (1 - u / K.NC_U), 0.6, 1.1); }
  function flowS(u) { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }
  // モーター角（左+ rad）→ スティック角（右+ °）：PH.stickToDelta の逆
  function deltaToStick(PH, dl) {
    var lo = 0, hi = 90, want = Math.abs(dl);
    for (var i = 0; i < 30; i++) { var mid = (lo + hi) / 2; if (Math.abs(PH.stickToDelta(mid)) < want) lo = mid; else hi = mid; }
    return (dl > 0 ? -1 : 1) * (lo + hi) / 2;
  }
  // cfg：艇ごとの設定（戦法）。なければ共通の C
  function make(cfg) { return { mode: 'straight', next: 0, t: 0, h0: 0, log: [], cfg: cfg || null, k: 0, ep: null, hold: null, seed: Math.random() * 1000, id: 0, tch: {}, tt: 0, hitT: -99, adj: null, adjK: -1, adjT: -9 }; }
  function seed(A, s) { A.seed = s; A._pOff = null; }
  // persOff（2D版と同じ考え方）：艇ごと・走り直しごとの好み。同じ戦法の艇がみな同じ線に集まらない
  function skGap(A) { return K.SK_G2 + K.SK_GP * (1 - 2 * (A.pers != null ? A.pers : 0.5)); }   // 51回目：差し構えの間合い [m]
  function persOff(A) {
    if (A._pOff == null) { var h = Math.sin(((A.id || 0) * 12.9898 + A.seed * 0.0007 + ((A.cfg || C0).LANE) * 0.131) * 43758.5453); A._pOff = (2 * (h - Math.floor(h)) - 1) * K.P_OFF; }
    return A._pOff;
  }
  // 直線の座標：s＝次のマークへ向かう進み（マークで150）、d＝中央線から外への距離（次のマークの側）
  function sOf(A, x) { return x * sgn(A); }
  function dOf(A, z) { return z * sgn(A); }
  // 決めた進路の、進み s での線
  function laneAt(A, s) {
    var e = A.ep;
    if (!e || e.k !== A.k) return A.hold != null ? A.hold : (A.cfg || C0).LANE;
    if (s <= e.s0) return e.d0;
    var se = e.sm != null ? e.sm : e.s1;
    if (e.ln) return e.d0 + (e.eT - e.d0) * Math.min(1, (s - e.s0) / Math.max(1, se - e.s0));
    return e.d0 + (e.eT - e.d0) * flowS((s - e.s0) / Math.max(1, se - e.s0)) + (e.m0 ? lean(e.m0, s, e.s0, se) : 0);
  }
  // 振りのあるコースの、スタートから1Mまで：ダッシュの艇はスタンドに平行＝中央線に斜めに走っている。その向きを引き継ぐ
  //  slope＝進み1mあたりに外へ動く量。lean＝決めた進路（flowS は横の動き0から始まる）に足す、今の向きから始めるための分
  var CV_ = null;   // 場の形（course.js の V。読み込みの順が後なので、使うときに取る）
  function slope(A, S) { if (!CV_) CV_ = (typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./course.js') : CRS).V; if (A.k !== 0 || !CV_.tilt) return 0; var x = S.u * Math.cos(S.psi) - S.v * Math.sin(S.psi), z = -S.u * Math.sin(S.psi) - S.v * Math.cos(S.psi); return x > 3 ? clamp(z / x, -0.2, 0.2) : 0; }
  // 折れのある場の、スタートから1Mまで：自動の艇が（まだ決めていなければ）向かう位置 m1 と、そこへの傾き
  function goM1(A) { return A && A.k === 0 && A.m1 != null && CV_ && CV_.bend ? A.m1 : null; }
  function lean(m, s, s0, se) { var L = Math.max(1, se - s0), u = clamp((s - s0) / L, 0, 1); return m * L * u * (1 - u) * (1 - u); }
  // 引き波の高さ：横位置 dd（自分の直線の座標）で、前 5・15・25m の一番高いところ（2D版 wakeAhead）。A._wq は sense で渡す
  function wakeAt(A, S, dd) {
    if (!A._wq) return 0;
    var w = 0, dir = sgn(A);
    for (var f = 5; f <= 25; f += 10) w = Math.max(w, A._wq(S.x + dir * f, dir * dd).h);
    return w;
  }
  // outStop（2D版 15_guard）：今の位置から外の狙い tg へ移る途中に引き波があれば、その1m手前で止める
  function outStop(A, S, d, tg) {
    if (!A._wq || tg <= d + 0.5) return tg;
    for (var dd = d + 0.5; dd <= tg; dd += 0.5) if (wakeAt(A, S, dd) >= K.WKX) { A.oStop = (A.oStop || 0) + 1; return Math.max(d, dd - 1); }
    return tg;
  }
  // 先頭か（同じ直線で前 NG_AHEAD m 以内に艇がいない）・迫られている先頭か（2D版 08_tactic の leadChased）
  function isLead(A, S) {
    for (var i = 0; A._os && i < A._os.length; i++) { var O = A._os[i]; if (!O || O === S) continue; var q = other(A, S, O); if (q.same && q.rl > 0 && q.rl < K.NG_AHEAD) return false; }
    return true;
  }
  // レースの1着を走っているか（前の直線・次のターン・その先の直線に、だれもいない）。見える位置だけで決める（手動の艇も数える）
  function isTop(A, S) {
    var dir = sgn(A);
    for (var i = 0; A._os && i < A._os.length; i++) { var O = A._os[i]; if (!O || O === S || O.cap) continue; var x = O.x * dir; if (Math.cos(O.psi) * dir > 0.3 && O.z * dir > -2 ? x > S.x * dir : x > 0) return false; }
    return true;
  }
  function leadChased(A, S) {
    
    if (!isLead(A, S)) return false;
    if (A.k === 0) { var d0 = dOf(A, S.z); for (var j = 0; A._os && j < A._os.length; j++) { var Oj = A._os[j]; if (!Oj || Oj === S) continue; var qj = other(A, S, Oj); if (qj.same && qj.d < d0 - 1 && qj.rl > -K.LC_K1B) return false; } }   // 36回目f2：1周1Mで内の線に艇がいる先頭（前に出たダッシュ）は締めない。内へ寄せるのは絞り（shibori.js）。締めると外の線から先マイの型で切り込み、マーク・帯に当たっていた
    var bk = K.SL && A.k > 0 && isTop(A, S) ? K.SL_BK : K.LC_BACK;   // 1着の艇は、すぐ後ろの艇に内へ入られないように内を締める
    for (var i = 0; A._os && i < A._os.length; i++) { var O = A._os[i]; if (!O || O === S) continue; var q = other(A, S, O); if (q.same && q.rl < 0 && q.rl > -bk) return true; }
    return false;
  }
  // 締める線：IN_LINE。内に並ぶ艇（前後 −1.5〜OVL＋1m）がいればその外 SEP（2D版 innerLine）
  function innerLine(A, S, d) {
    var lim = K.IN_LINE;
    for (var i = 0; A._os && i < A._os.length; i++) { var O = A._os[i]; if (!O || O === S) continue; var q = other(A, S, O); if (q.same && q.d < d - 0.5 && q.rl > -K.IL_BK && q.rl < K.OVL + 1) lim = Math.max(lim, q.d + K.SEP + K.IL_GAP); }
    return lim;
  }
  // 100回目（ユーザー決定）：最後の直線はまっすぐが基本。このままだとゴールまでに抜かれそうな後ろの艇がいて、間に合い、得なときだけ、その艇の前へ寄る。寄る線を返す（なければ null）
  function finBlock(A, S, s, d) {
    var best = null, L = -s; if (L < K.FB_L) return null;   // L：ゴールラインまで [m]（直線の座標 s＝0 がライン）
    for (var i = 0; A._os && i < A._os.length; i++) {
      var O = A._os[i]; if (!O || O === S) continue; var q = other(A, S, O); if (!q.same) continue;
      if (Math.abs(q.rl) < K.OVL + 1 && Math.abs(q.d - d) < K.FB_D) return null;   // 横に並ぶ艇がいるあいだは動かない（当てない）
      if (q.rl > -K.OVL || q.rl < -K.FB_BK) continue;
      var cl = O.u - S.u, gap = -q.rl, D_ = Math.abs(q.d - d), left = gap - cl * L / Math.max(5, O.u);   // left：このまま行くと、ゴールで何m残るか
      if (cl <= 0 || left > K.OVL || D_ > K.FB_D || D_ < 0.5) continue;                // 艇1つ分より残るなら、抜かれそうではない
      var cost = D_ * D_ / (2 * L) + K.FN_W * D_;                                      // 斜めに走る遠回り＋切って遅くなる分 [m]
      if (gap - cl * D_ / K.FB_V - cost < K.OVL + 1) continue;                         // 前へ入り終えるまでに艇1つ分の間が残らない → 切り込みになるので動かない
      if (!best || gap < best.gap) best = { gap: gap, d: q.d };
    }
    return best ? best.d : null;
  }
  // 相手が回り始めにねらう位置（見直した位置 → 決めた進路 → 今の位置）
  function slotOf(A, q) {
    var oA = q.A;
    if (oA && oA.mode === 'straight' && oA.next === A.next) { if (oA.adj != null && oA.adjK === oA.k) return oA.adj; if (oA.ep && oA.ep.k === oA.k) return oA.ep.eT; }
    return q.d;
  }
  // 進入の位置の見直し（2D版 08_tactic refreshPlan の leadChased・stk・soOn。0.25秒ごと、マークの50m手前で固定）
  function adjust(A, S, s, d) {
    var C = A.cfg || C0, base = A.ep && A.ep.k === A.k ? A.ep.eT : C.LANE, dA = base, why = '';
    var lead = isLead(A, S), chased = lead && !(K.SL && A.k > 0 && !K.SL_CH) && leadChased(A, S);
    if (!chased && A.shimeK === A.k) A.shimeK = -1;
    if (chased && C.ST !== 'sashi') { dA = Math.min(dA, innerLine(A, S, d)); why = '締め'; A.shimeK = A.k; }   // 迫られている先頭は舞い幅を取らず内を締める
    else if (C.ST !== 'sashi') {   // 差しは内の艇の後ろをくぐる（くぐれなければ握る）ので外へずらさない（2D版 stkCut。3D版の差しは進入を別に決めている）
      var ahead = [];
      for (var i = 0; A._os && i < A._os.length; i++) { var O = A._os[i]; if (!O || O === S) continue; var q = other(A, S, O); if (q.same && q.rl > 0.5) ahead.push(q); }
      // soOn：すぐ前（SO_AH m）の艇が同じ線か内で、ブイ際（差す隙間がない）→ その外 SO_OFF m へ振る
      var F = null; ahead.forEach(function (q) { if (q.rl < K.SO_AH && (!F || q.rl < F.rl)) F = q; });
      if (F) {
        var fd = Math.min(F.d, slotOf(A, F));
        if (fd <= d + 1 && fd <= K.SO_ROOM) {
          var tg = fd + K.SEP + K.SO_OFF, behind = false, walled = false;
          for (var j = 0; A._os && j < A._os.length; j++) {
            var O2 = A._os[j]; if (!O2 || O2 === S || O2 === F.O) continue; var q2 = other(A, S, O2); if (!q2.same) continue;
            if (q2.rl < 0 && q2.rl > -K.SO_BACK && q2.d < d + 1) behind = true;                          // すぐ後ろの内から迫られている
            if (Math.abs(q2.rl) < K.OVL + 1.5 && q2.d > d && q2.d < tg + K.SEP) walled = true;            // 外に並ぶ艇がいて振れない
          }
          if (!behind && !walled && tg > dA) { dA = tg; why = '外へ振る'; }
        }
      }
      // stk：前（ST_AHEAD m）の艇と同じ線を狙っていれば、その外 SEP＋1.5m へずらす（1列に並んで前の艇のターンを待たない）
      for (var it = 0; it < 4; it++) {
        var blk = null; ahead.forEach(function (q) { if (!blk && q.rl < K.ST_AHEAD && Math.abs(slotOf(A, q) - dA) < K.SEP + 1) blk = q; });
        if (!blk) break;
        dA = slotOf(A, blk) + K.SEP + 1.5; why = 'ずらす';
      }
      var P_ = pl();
      if (P_) dA = crossStop(P_, A, S, s, d, clamp(dA, K.LO, K.HI));   // 14回目：外へ移る途中の引き波は、横切る損が性格で決まる許容を超えるなら越えない
      else if (!lead) dA = outStop(A, S, d, clamp(dA, K.LO, K.HI));   // 外へ移る途中の引き波は越えない
    }
    A.adj = clamp(dA, K.LO, K.HI); A.adjK = A.k; A.adjWhy = why;
  }
  // 相手の情報（自分の直線の座標で）
  function other(A, S, O) {
    var dir = sgn(A), oA = O._A;
    var same = Math.cos(O.psi) * dir > 0.3 && O.z * dir > -2;  // 同じ直線を同じ向きに走っている
    var rl = (O.x - S.x) * dir, od = dOf(A, O.z);
    var planned = !!(oA && oA.ep && oA.mode === 'straight' && oA.next === A.next && oA.ep.k === oA.k);
    var m = same ? slope(A, O) : 0, g1 = same && O !== S ? goM1(oA) : null; if (g1 != null) m = (g1 - od) / Math.max(20, 150 - K.APPROACH - sOf(A, O.x));
    return { O: O, A: oA, same: same, rl: rl, d: od, m: m, slot: planned ? oA.ep.eT : m ? Math.max(K.LO, od + m * Math.max(0, 150 - K.APPROACH - sOf(A, O.x))) : od, planned: planned, g1: g1 };   // m：斜めに走っている艇（まだ決めていない）は、そのまま行った先を見る
  }
  // entryPlan（2D版 15_guard と同じ決め方）：次のマークの回り始めの位置（APPROACH m 手前の横位置）eT を1回だけ決める
  //  候補：戦法の線＋好み／今の位置／近くの艇の決めた位置（まだなら今の位置）の内外 SEP＋EP_GAP
  //  罰点：基準からの差×EP_WI＋横へ動く量×EP_WM＋前の艇の引き波（進路6点で重なる割合×EP_WK×近さ）＋横に並ぶ艇と同じ位置・前を横切る（不可）
  function entryPlan(A, S, OS) {
    var r = evalPlan(A, S, OS);
    A.ep = { k: A.k, eT: r.c, s0: r.s0, d0: r.d0, s1: r.s1, sm: r.sm, cost: r.cost, m0: r.m0, ln: r.ln }; A.epT = A.tt;
  }
  // 前の艇（同じ直線・前 1.5〜XLOOK m）：横切る損に使う。lane(s)＝その艇の決めた線（まだなら今の位置）
  function fronts(A, S, OS) {
    var a = [];
    for (var i = 0; OS && i < OS.length; i++) {
      var O = OS[i]; if (!O || O === S) continue; var q = other(A, S, O); if (!q.same || q.rl <= 1.5) continue;
      (function (q) { a.push({ rl: q.rl, U: Math.hypot(q.O.u, q.O.v), lane: q.planned ? function (ss) { return laneAt(q.A, ss); } : q.m ? function (ss) { return q.d + q.m * Math.max(0, ss - sOf(A, q.O.x)); } : function () { return q.d; } }); })(q);
    }
    return a;
  }
  // 進路の評価：候補（位置 c × 移る形 sm）ごとの罰点。keep＝今の計画の位置（判断し続けるとき、乗り換えるかの比べる相手）
  //  14回目：前の艇の引き波は「筋に乗る損」（EP_WK）と「横切る損」（PL.crossCost）を、性格の重み（慎重1.4〜強気0.6）で足す。outStop はしない
  function evalPlan(A, S, OS, keep) {
    var C = A.cfg || C0, s = sOf(A, S.x), d = dOf(A, S.z), ln = K.SL && A.k > 0 && !A.fin, g1 = A.fin ? null : goM1(A), s1 = A.fin ? K.FN_S : ln ? K.SL_S1 : g1 != null ? K.BD_S1 : 150 - K.APPROACH, P_ = pl(); if (g1 != null) ln = true;   // 折れのある場の1Mまで：ラインを越えたら、すぐ1マークの方を向いてまっすぐ（S字に寄せると、切る角度が大きくなって遅くなる）
    if (ln && g1 == null && A.slK !== A.k) { A.slK = A.k; A.slD = clamp(d, K.SL_LO, K.SL_HI); }
    var ei = A.fin ? d : ln && g1 == null ? A.slD : clamp(C.LANE + persOff(A), K.LO, K.HI), wi = A.fin ? K.FN_W : K.EP_WI, wm = A.fin ? 0 : K.EP_WM;   // 最後の直線は、次のターンの線ではなく今の位置が基準
    var lead = isLead(A, S);
    if (!A.fin && !(ln && g1 == null && !K.SL_CH) && lead && leadChased(A, S) && C.ST !== 'sashi') { ei = Math.min(ei, innerLine(A, S, d)); A.shimeK = A.k; }   // 迫られている先頭は内の線を保つ（2D版と同じ）
    var near = [];
    for (var i = 0; OS && i < OS.length; i++) { var O = OS[i]; if (!O || O === S) continue; var q = other(A, S, O); if (q.same && Math.abs(q.rl) < K.EP_LOOK) near.push(q); }
    var m0 = A.fin ? 0 : slope(A, S), dg = m0 ? Math.max(K.LO, d + m0 * (s1 - s)) : d; if (g1 != null) { dg = g1; m0 = 0; }   // dg：舵を切らずに行った先（向きが中央線に平行なら今の位置）
    var cands = [ei, dg];
    if (P_) { var vd = sgn(A) * (-S.u * Math.sin(S.psi) - S.v * Math.cos(S.psi)); cands.push(d + vd * P_.K.HOLD_T); }   // 14回目：今の横の動きのまま止まる位置（動いている途中で止めると戻りが出るため）
    near.forEach(function (q) { cands.push(q.slot + K.SEP + K.EP_GAP, q.slot - K.SEP - K.EP_GAP); });
    var shapes = [s1];
    if (P_ && !ln && s + P_.K.SHORT < s1 - 5) shapes.push(s + P_.K.SHORT);   // 早めに一気に移る形
    var FR = P_ ? fronts(A, S, OS) : null, ww = P_ ? P_.wWave(A) : 1;
    function costOf(c, sm) {
      var cost = wi * Math.abs(c - ei) + wm * Math.abs(c - dg), wk = 0;
      var my = function (ss) { return ss >= sm ? c : d + (c - d) * (ln ? (ss - s) / Math.max(1, sm - s) : flowS((ss - s) / Math.max(1, sm - s))) + (m0 ? lean(m0, ss, s, sm) : 0); };
      for (var j = 0; j < near.length; j++) {
        var q = near[j];
        if (Math.abs(q.rl) < K.OVL + K.EP_SIDE && Math.abs(c - q.slot) < K.SEP + 0.5) cost += 1000;   // 横に並ぶ艇と同じ位置
        if (Math.abs(q.rl) < K.OVL + 1 && (q.d - d) * ((q.m && !q.planned || q.g1 != null ? q.slot : q.d) - c) < 0) cost += 1000;                  // 横に並ぶ艇の前を横切る
        if (q.rl > 1.5 && q.rl < K.EP_WKL) {                                                        // 前の艇の引き波の筋に乗る
          var hit = 0;
          for (var m = 1; m <= 6; m++) {
            var sj = s + (s1 - s) * m / 6, mm = my(sj);
            var od = q.planned && sj >= q.A.ep.s0 ? laneAt(q.A, Math.min(sj, s + q.rl)) : q.d;
            if (Math.abs(mm - (q.m && !q.planned ? od + q.m * Math.max(0, sj - sOf(A, q.O.x)) : od)) < K.EP_WW) hit++;   // 84回目：真後ろの泡の筋だけ（2m横では損は0。検証/calib.js）。EP_WK も測った値（約90m付いて走ると、間10mで2.1m・20mで1.1m）
          }
          wk += K.EP_WK * (1 - q.rl / K.EP_WKL) * hit / 6;
        }
      }
      if (FR) wk += P_.crossCost(s, s1, my, FR).cost;   // 前の艇の波を横切る
      return cost + ww * wk;
    }
    var best = null, bsm = s1, bc = Infinity;
    for (var ci = 0; ci < cands.length; ci++) {
      var c = clamp(cands[ci], K.LO, K.HI);
      for (var si = 0; si < shapes.length; si++) { var sh = si ? Math.min(s1, Math.max(shapes[si], s + P_.K.SHORT_R * Math.abs(c - d))) : shapes[si], cs = costOf(c, sh); if (cs < bc - 1e-9) { bc = cs; best = c; bsm = sh; } }   // 66回目：大きく寄せるときは、その分長い距離で
    }
    if (!P_ && !lead) best = outStop(A, S, d, best);   // 13回目まで：外へ移る途中の引き波は越えない（2D版 outStop）
    var kc = null;
    if (keep != null) { var ksm = Math.max(s + 5, Math.min(s1, A.ep.sm != null ? A.ep.sm : s1)); kc = costOf(keep, ksm); kc = { cost: kc, sm: ksm }; }
    return { c: best, sm: bsm, cost: bc, s0: s, d0: d, s1: s1, m0: m0, keep: kc, ln: ln };
  }
  // 14回目：判断し続ける（出口から RE_DT 秒ごと、見直しの区間 ADJ0 の手前まで）。今の計画より MARGIN（性格）以上よく、前の乗り換えから HOLD 秒たっていれば乗り換える
  function replan(P_, A, S, OS) {
    var r = evalPlan(A, S, OS, A.ep.eT);
    if (Math.abs(r.c - A.ep.eT) < 0.5 && Math.abs(r.sm - r.keep.sm) < 1) return;
    // 今動いている向きと逆へ戻す乗り換えは、余裕を REV 倍にする（行って戻るふらつきを防ぐ）
    var d = dOf(A, S.z), mv = sgn(A) * (-S.u * Math.sin(S.psi) - S.v * Math.cos(S.psi)), rev = mv * (r.c - d) < 0 && Math.abs(mv) > 0.3 ? P_.K.REV : 1;   // mv：今の横の速さ [m/s]
    if (r.cost < r.keep.cost - P_.margin(A) * rev && A.tt - (A.epT || -99) >= P_.K.HOLD) {
      if (A.onSw) A.onSw(d, A.ep.eT, r.c, r.keep.cost, r.cost, sOf(A, S.x));
      A.ep = { k: A.k, eT: r.c, s0: r.s0, d0: r.d0, s1: r.s1, sm: r.sm, cost: r.cost, m0: r.m0, ln: r.ln }; A.epT = A.tt; A.swN = (A.swN || 0) + 1;
    }
  }
  // 14回目：見直し（締め・ずらす・外へ振る）で外へ移るとき、前の艇の波を横切る損が許容（性格）を超えるなら、越えない所で止める（outStop の置き換え）
  function crossStop(P_, A, S, s, d, tg) {
    if (tg <= d + 0.5) return tg;
    var FR = fronts(A, S, A._os); if (!FR.length) return tg;
    var se = s + 40, ok = P_.crossOK(A), ww = P_.wWave(A);
    for (var dd = tg; dd > d + 0.5; dd -= 0.5) {
      var my = function (ss) { return ss >= se ? dd : d + (dd - d) * flowS((ss - s) / (se - s)); };
      if (ww * P_.crossCost(s, se, my, FR).cost <= ok) { if (dd < tg) A.oStop = (A.oStop || 0) + 1; return dd; }
    }
    A.oStop = (A.oStop || 0) + 1;
    return d;
  }
  // 21回目：このまま回るとマークの内側を通るとき、外側の点（マークから PS_C m）をちょうど通るモーター角 [rad] を返す。通れるなら null
  //  今の位置から、進んでいる向きに接してその点を通る円の半径 ρ＝|q|²/(2·左への距離)。要る回頭＝速さ/ρ
  // 55回目：Vモンキーのターンだけ使う差しの型の値（1艇・平水で1400通りから選んだ。艇首が軽くよく回るので、ふつうの値だとマークの内側へ入りそうになって舵を戻し、出口で膨らむ）
  K.V = { DS0: 22.4, DS_IN: -0.24, SA_LEV: 0.478, SA_T: 0.91, PS_C: 2, PS_SS: 0.197, XC: 0.746, EX_PRE: 0.521 };
  function kv(S, n) { return S.tk === 2 && S.tOn && K.V[n] != null ? K.V[n] : K[n]; }
  function passDelta(A, S) {
    var dir = sgn(A), V = Math.hypot(S.u, S.v), T = K.PS_T, d0 = dOf(A, S.z); if (d0 < 0.3 || V < 3) return null;
    if (A.rd && S.psi - A.h0 < -Math.PI / 3) return null;   // 40回目：回り直しの前半（マークに背を向けている間）は、いっぱいに切って小さく回る
    var ch = S.psi + Math.atan2(S.v, Math.max(1, S.u)) - (dir > 0 ? 0 : Math.PI), cm = ch + S.r * T / 2;
    var s = sOf(A, S.x) + V * Math.cos(cm) * T, d = d0 - V * Math.sin(cm) * T, c1 = ch + S.r * T;   // T 秒先の位置と向き
    var qs = 150 + kv(S, 'PS_C') - s, qd = -d, cs = Math.cos(c1), sn = Math.sin(c1);
    var al = qs * cs - qd * sn, nl = -qs * sn - qd * cs;                                           // その点の前・左の成分
    if (al <= 0.5 || d <= 0) return null;
    var rT = nl > 0.05 ? 2 * nl * V / (qs * qs + qd * qd) : 0;
    return rT / (kv(S, 'PS_SS') * Math.max(5, S.u)) + K.PS_KR * (rT - S.r);
  }
  // 40回目：出口で中心線の向こう XC m へ出られる円より小さく回るとき、そのモーター角 [rad]。足りていれば大きな値を返すので、呼ぶ側で小さいほうを使う
  function exitDelta(A, S) {
    var XC = A.rd ? K.RD_XC : kv(S, 'XC');
    var dir = sgn(A), V = Math.hypot(S.u, S.v), T = K.PS_T, d0 = dOf(A, S.z), s0 = sOf(A, S.x); if (V < 3 || s0 < 150 || d0 < -XC) return null;
    var ch = wrap(S.psi + Math.atan2(S.v, Math.max(1, S.u)) - (dir > 0 ? 0 : Math.PI)), cm = ch + S.r * T / 2, c1 = ch + S.r * T; if (c1 < 0) return null;
    var d = d0 - V * Math.sin(cm) * T, nd = d + XC; if (nd <= 0) return null;
    var rT = c1 >= Math.PI ? 0 : V * (1 + Math.cos(c1)) / nd;
    return rT / (kv(S, 'PS_SS') * Math.max(5, S.u)) + K.PS_KR * (rT - S.r);
  }
  // 41回目：前の艇の艇尾の横を押し続けていたら、落とすレバー。なければ null
  function jam(A, S, dt) {
    if (!A._os) return null; var c = Math.cos(S.psi), sn = Math.sin(S.psi), hit = false;
    for (var i = 0; i < A._os.length && !hit; i++) { var O = A._os[i]; if (!O || O === S) continue; var dx = O.x - S.x, dz = O.z - S.z; if (dx * dx + dz * dz > 20) continue; var f = dx * c - dz * sn, l = -dx * sn - dz * c; hit = f > K.JM_F0 && f < K.JM_F1 && Math.abs(l) < K.JM_L && Math.hypot(dx, dz) < K.HIT_D + 0.2; }
    A.jmT = hit ? (A.jmT || 0) + dt : Math.max(0, (A.jmT || 0) - dt * 2);
    if (A.jmT > K.JM_T) { A.jmE = A.tt + K.JM_HOLD; A.jmT = Math.min(A.jmT, K.JM_T + 0.1); }
    if (A.jmE != null && A.tt < A.jmE) { A.jmN = (A.jmN || 0) + dt; return K.JM_LEV; }
    return null;
  }
  // 56回目：差しの入り方で内へ寄せるときの内側の限り。前へ ov m 以上離れた艇（艇が重ならない）なら、その後ろを横切ってよい
  function xlo(A, S, d, ov) { var lo = K.LO; for (var i = 0; A._os && i < A._os.length; i++) { var O = A._os[i]; if (!O || O === S) continue; var q = other(A, S, O); if (q.same && q.d < d && q.rl > -(K.IF_CLR + Math.max(0, S.u - O.u) * K.IF_TAU) && q.rl < ov) lo = Math.max(lo, q.d + K.SEP - 0.2); } return lo; }
  // 40回目：向きは回り終えたのにマークの手前側にいて、右へよけても先端に当たる
  function noClear(A, S) { var L = Math.max(0, sOf(A, S.x) - 151 - 0.3 * Math.max(0, S.u)); return dOf(A, S.z) + K.XC > L * L / K.XC_L; }
  // 40回目：同じマークの回り直しを始める（ターンのまま、向きの数え方を1周戻す）
  function redo(A, S) {
    var rel = wrap(S.psi - (sgn(A) > 0 ? 0 : Math.PI)); if (rel > Math.PI / 2) rel -= 2 * Math.PI;
    A.mode = 'turn'; A.h0 = S.psi - rel; A.t = 99; A.rd = true; A.rdN = (A.rdN || 0) + 1; A.wsT = 0; A.rcv = 0; A.tch = {}; A.tdL = null; A._mg = null; A.ep = null;
    if (!A.tc) A.tc = turnCfgOf(A.cfg || C0, 1);
  }
  // 次のマークと走る線：0 → 1M（スタンド側 z=+d、+x方向）、1 → 2M（バック側 z=−d、−x方向）
  // 折れた帯が張り出している直線（course.js の warp）：艇の位置と向きを、帯に沿って伸ばした座標へ写してから、いつもの drive を使う
  var BP = [];
  function flat(O, i, dir) {
    if (!O || O.z * dir < 0) return O; var w = CC_.warp(O.x, dir); if (!w.z && !w.k) return O;
    var p = BP[i] = Object.assign(BP[i] || {}, O); p.z = O.z - w.z; p.psi = O.psi + Math.atan(w.k); return p;
  }
  function bent(PH, A, S, dt) {
    if (!CC_) CC_ = typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./course.js') : CRS;
    var dir = sgn(A); if (!(CC_.V.bend < 0 && dir > 0) || A.mode !== 'straight' || A.pre || A.wd) return drive(PH, A, S, dt);
    var os = A._os, wq = A._wq, P = null, i, L = null;
    if (os) { L = []; for (i = 0; i < os.length; i++) { L[i] = flat(os[i], i, dir); if (os[i] === S) P = L[i]; } }
    if (!P) P = flat(S, 9, dir);
    A._os = L; if (wq) A._wq = function (x, z) { return wq(x, z * dir > 0 ? z + CC_.warp(x, dir).z : z); };
    A._rw = A.wkz ? { S: S, os: os } : null; var o = drive(PH, A, P, dt); A._rw = null; A._os = os; A._wq = wq; return o;
  }
  var CC_ = null;
  // 1コマの操作。転覆した艇が水面にあるときだけ、避ける操作（wreck.js）を重ねる
  function step(PH, A, S, dt) {
    var o = bent(PH, A, S, dt), tl = Math.abs(S.phi) + Math.max(0, S.p * Math.sign(S.phi)) * K.CP_L;
    if (A.wk) {
      if (A.wkz && A.mode === 'turn') o = WR_.orbit(PH, A, S, A._os, sgn(A), o, dt); else A.wkI = null;   // 帯が効くまでは、いつもどおり回り、ぶつかりそうなときだけ避ける（guard）
      var lv = A.wkz && !A.slw ? WR_.follow(S, A._os) : null; if (lv != null) o.r = Math.min(o.r, lv);
      o = WR_.guard(PH, A, S, A._os, o, dt, A.wkz);
    }
    // 傾きすぎて転覆しそうなら、気づいてから CP_T 秒後にハンドルとレバーを戻す
    A.cpT = !A.pre && tl > K.CP_A * D ? (A.cpT || 0) + dt : 0;
    if (A.cpT > K.CP_T) { var ck = clamp((tl / D - K.CP_A) / K.CP_W, 0, 1); o.th *= 1 - ck; o.r *= 1 - (1 - K.CP_R) * ck; }
    return o;
  }
  function drive(PH, A, S, dt) {
    if (A.k > 0 && A.cfg2) { A.cfg = A.cfg2; A.cfg2 = null; } var C = A.cfg || C0;   // 74・87回目：2つ目のターンからは、全艇が先マイの型・LANE2 の線（world.js の tactic）
    A.tt = (A.tt || 0) + dt;
    var m = M[A.next], c = Math.cos(S.psi), sn = Math.sin(S.psi);
    var dx = m.x - S.x, dz = m.z - S.z;
    var f = dx * c - dz * sn, l = -dx * sn - dz * c; // 前・左の成分
    var TK = A.tk && A.tt < A.tk.tE ? A.tk : null;   // 42回目：先読みで選んだ手（think.js）
    if (A.mode === 'straight') {
      var dir = sgn(A), s = sOf(A, S.x), d = dOf(A, S.z);
      var course = S.psi + Math.atan2(S.v, Math.max(1, S.u)); // 実際に進んでいる方向
      // 進路を決める（直線を向いた順に。当てられたら RELANE 秒後に決め直す）
      var faced = Math.cos(course) * dir >= Math.cos(K.EP_ANG * D) && s > -150 + K.EP_MIN;
      // 最後の直線（レースのときだけ A.fin が立つ）：遠回りしないよう、直線を向いた位置のまま行くのが基本。33回目i：ただし縛らない。前の艇の引き波や遅い艇を避けたほうが得なら動く（evalPlan の fin）。迫られていて自分が引き波の中でなければ、締めもする
      if (!A.fin) A.finD = A.fb0 = null; else if (faced && A.finD == null) A.hold = A.finD = d;
      var due = A.pre ? false : !A.ep || A.ep.k !== A.k || (A.replan && A.tt - A.hitT > K.RELANE);
      if (due && (faced || !A.fin && s > -150 + K.EP_FLOW) && s < (A.fin ? K.FN_S - 30 : 150 - K.APPROACH - 10)) { entryPlan(A, S, A._os); A.replan = false; A.reT = A.tt; }
      else { var P1 = pl(); if (P1 && A.ep && A.ep.k === A.k && s < (A.fin ? K.FN_S - 30 : K.ADJ0) && A.tt - (A.reT || -99) >= P1.K.RE_DT) { A.reT = A.tt; replan(P1, A, S, A._os); } }
      // 前を見る点：決めた進路の LOOK m 先。内へ入る／外へ出るときは横に並ぶ艇を越えない（ifClr・cutClr）
      if (A.ep && A.ep.k === A.k && s >= K.ADJ0 && s < K.ADJ1 && A.tt - A.adjT >= 0.25) { A.adjT = A.tt; adjust(A, S, s, d); }
      if (A.adjK !== A.k) A.adj = null;
      var slm = K.SL && A.k > 0, LK = slm ? K.SL_LK : C.LOOK, tgt = laneAt(A, s + LK), lo = K.LO, hi = K.HI;
      if (A.adj != null && (!slm || K.SL_AD) && s + LK > A.ep.s1) tgt = A.adj; var g1 = goM1(A), bk = g1 != null && !A.pre ? Math.min(1, LK / Math.max(LK, K.BD_S1 - s)) : 0; if (bk) { var bT = A.adj != null && s + LK > 150 - K.APPROACH ? A.adj : A.ep && A.ep.k === A.k ? A.ep.eT : g1; tgt = d + (bT - d) * bk; }   // bk：1マークの手前の点へ、今いる所からまっすぐ向かう（決めた線へ戻ろうとすると、遅れた分だけ大きく切って隣に寄る）
      if (A.fin && A.finD != null) { var fb = finBlock(A, S, s, d); if (fb != null) { if (A.fb0 == null) A.fb0 = A.finD; A.fbD = clamp(fb, A.fb0 - K.FB_D, A.fb0 + K.FB_D); A.fbE = A.tt + K.FB_T; } if (A.fbE > A.tt) { tgt = A.finD = A.hold = A.fbD; A.fbT = (A.fbT || 0) + dt; } }   // 100回目：最後の直線はまっすぐ。抜かれそうな後ろの艇の前へだけ動く
      for (var i = 0; A._os && i < A._os.length; i++) {
        var O = A._os[i]; if (!O || O === S) continue; var q = other(A, S, O); if (!q.same) continue;
        var close = Math.max(0, S.u - O.u), qd = q.d + (q.m || 0) * C.LOOK / 2;   // qd：斜めに走っている艇は、約1秒先（LOOK の半分＝20m先）にいる所で見る
        if (q.d < d && q.rl > -(K.IF_CLR + close * K.IF_TAU) && q.rl < K.CUT_CLR) lo = Math.max(lo, qd + K.SEP + 0.2); // 内に並ぶ艇
        if (q.d > d && Math.abs(q.rl) < K.OVL + 1) hi = Math.min(hi, qd - K.SEP - 0.2);                                    // 外に並ぶ艇
      }
      // 差しの進入（2D版 08_tactic の sashi・tuck と同じ考え方）：マークの APPROACH m 手前から、
      //  内に TUCK_GAP m 以上前へ出た艇がいれば、その艇の線（艇尾の後ろ）へ寄せてくぐる。並んでいる内の艇の内へは入らない
      //  くぐる艇がいない：内に並ぶ艇がいれば握る（まくりの回り方）、内の艇がみな後ろ（自分が先頭）なら先マイの回り方。内に誰もいなければ差しのまま
      if (A.cfgM && !A.pre) { var SH_ = typeof SHB !== 'undefined' ? SHB : require('./shibori.js'); if (SH_.favor(A, S, A._os, dir, s, d)) { A.cfg = C = A.cfgM; A.cfgM = null; if (A.cfg2) A.cfg2 = Object.assign({}, A.cfg2, { ST1: 'makuri' }); A.xp = null; A.replan = true; A.sw = 1; } }   // 差しの艇も、まくりが有利ならまくる
      A.sashiT = null; A.sk = false; A.skO = null;
      if (C.ST === 'sashi' && s > 150 - K.APPROACH - 40) {
        var tg = null, side = false, behind = false, sq = null;
        for (var si = 0; A._os && si < A._os.length; si++) {
          var Os = A._os[si]; if (!Os || Os === S) continue; var qs = other(A, S, Os); if (!qs.same || qs.d > d - 1) continue;
          if (qs.rl >= K.TUCK_GAP && qs.rl < K.EP_LOOK) { if (!tg || qs.d > tg.d) tg = qs; }
          else if (qs.rl >= K.EP_LOOK) continue;   // 24回目：遠く前の艇を「並んでいる」と数えていた
          else if (qs.rl > -K.OVL) { side = true; if (!sq || qs.d > sq.d) sq = qs; }
          else if (qs.rl > -20) behind = true;
        }
        // 構え：並んでいる一番近い内の艇が SK_GAP m 前へ出るまで、マークの SK_S m 手前からレバーを落とす（内の艇が回り始めたあとは other() の same から外れて終わる）
        var skq = sq && (!tg || sq.d > tg.d) ? sq : tg && tg.rl < K.SK_GAP ? tg : null;
        // 36回目d：構える相手（すぐ内の艇）が自分も差し構えで下がっているなら、その後ろに付くと二重に落ちる（2コース・3コースの両方が差しのとき、3号艇は50km/hで1Mへ入っていた）→ 構えずに握る（まくりの回り方）
        //  自分が先に構えていても、内の艇が構えたらやめる。やめたら、このマークでは構え直さない
        if (skq && skq.O && skq.O._A && skq.O._A.sk) { A.skX = A.k; if (A.skK === A.k) A.skK = null; }
        if (A.skX === A.k) skq = null;
        if (skq && (A.skK === A.k || d <= K.SK_DM) && s > 150 - K.SK_S && skq.rl > -K.SK_BK) { A.skK = A.k; A.sk = true; side = false; tg = tg || skq; }
        A.skO = sq && (!tg || sq.d >= tg.d) ? sq : tg;   // 31回目：間合いを取る相手＝一番外の内の艇
        if (tg) { A.sashiT = 'sashi'; if (s > 150 - K.APPROACH) tgt = Math.max(lo, Math.min(d + 2, tg.d)); }
        else if (side) A.sashiT = 'makuri';
        else if (behind) A.sashiT = 'sen';
      }
      if (lo > hi) tgt = d; else tgt = clamp(tgt, Math.min(lo, Math.max(d, K.LO)), Math.max(hi, Math.min(d, K.HI)));
      var P5 = pl(), ys = P5 && P5.yose && !(slm && !K.SL_YS) && !(TK && TK.ns) && !A.pre && !A.rcv && !A.wd && !A.fin && A.skK !== A.k ? P5.yose(A, S, A._os, dir, s, dt) : null;   // 34回目：並んだ艇へ寄せる（舞い幅を消す・絞る）
      if (ys != null) { tgt = clamp(ys, K.LO, K.HI); A.ysT = (A.ysT || 0) + dt; }
      var SQ_ = typeof SHB !== 'undefined' ? SHB : typeof require !== 'undefined' ? (function () { try { return require('./shibori.js'); } catch (e) { return null; } })() : null;   // 36回目e：内の艇より前に出たまくりは、内へ絞って先に回る（shibori.js）
      var sqz = SQ_ && !(TK && TK.ns && A._sqK !== A.k) && C.ST === 'makuri' && !A.mz && !A.pre && !A.rcv && !A.wd && !A.fin ? SQ_.lane(A, S, A._os, dir, s, d, dt) : null;
      if (sqz != null) tgt = sqz;   // 45回目：内の艇との間は shibori.js が見る（lo で止めると、4m以上前に出ないと絞れなかった）
      // 33回目k：横から寄せられたら、握ったまま空いている側へよける（plan.js の dodge）。差し構え・ラインまで・立て直しの間は使わない
      var P4 = pl(), dg = P4 && P4.dodge && !A.pre && !A.rcv && A.skK !== A.k ? P4.dodge(A, S, A._os, dir) : null, look = sqz != null ? SQ_.K.LOOK : LK;
      if (dg) { tgt = dg.d; look = P4.K.DG_LOOK; if (A.finD != null) A.hold = A.finD = dg.d; A.dgT = (A.dgT || 0) + dt; }
      var pz = P4 && P4.pressed && !A.pre && !A.rcv ? P4.pressed(A, S, A._os, dir) : null;   // 33回目z：並んで押し合い、艇首側を押されている → 押されるほうへ逃げる
      if (pz != null) { tgt = pz; look = P4.K.DG_LOOK; if (A.finD != null) A.hold = A.finD = pz; A.prT = (A.prT || 0) + dt; }
      if (A.wd) { if (A.wdT == null) A.wdT = A.tt; var wd1 = A.tt - A.wdT < K.WD_T; tgt = wd1 ? d : Math.min(K.WD_D, Math.max(d, hi)); dg = null; pz = null; look = C.LOOK; }   // 33回目z：競走をやめた艇は、まず WD_T 秒ゆるめて艇団を先に行かせ、外に並ぶ艇がいなくなってから大外へ
      if (C.ST === 'sashi' && (A.sashiT === 'sashi' || A.saK === A.k) && !dg && !pz && !A.wd && !A.rcv && f > 0 && f < K.SA_F) { var lo2 = K.LO; for (var ai = 0; A._os && ai < A._os.length; ai++) { var Oa = A._os[ai]; if (!Oa || Oa === S) continue; var qa = other(A, S, Oa); if (qa.same && qa.d < d && qa.rl > -(K.IF_CLR + Math.max(0, S.u - Oa.u) * K.IF_TAU) && qa.rl < K.SA_OV) lo2 = Math.max(lo2, qa.d + K.SEP + 0.2); } var sat = Math.max(lo2, K.SA_MAX - 0.5); if (sat < tgt) { tgt = sat; look = Math.min(look, K.SA_LOOK); A.saK = A.k; } }   // 38回目：差しの型で回れる横まで寄せてから切る（内の艇が回り始めて差しの相手でなくなっても、切るまで寄せ続ける＝saK）
      if (!A.pre && tgt < K.PZ_LO && d > -0.3) tgt = K.PZ_LO;
      // 56回目：1周1Mの差しの入り方（sashi1m.js が先読みで選ぶ）。A.xp＝選んだ入り方。線・切り始め・回り始めのレバーだけを決め、回り方は今までの型のまま
      var XP = A.xp && A.k === (A.xp.k || 0) && !A.pre && !A.rcv && s > A.xp.s0 ? A.xp : null; if (XP) { tgt = Math.max(bk && XP.ld ? d + (XP.dT - d) * bk : XP.dT != null ? XP.dT : A.xpD != null ? A.xpD : (A.xpD = d), xlo(A, S, d, XP.ov)); look = XP.lk; if (!bk && hi < K.HI) tgt = Math.min(tgt, Math.max(d, hi));
        if (slm && XP.k) { if (A.xpO !== XP) { A.xpO = XP; A.xpA = { s: s, d: d }; } look = 40; tgt = Math.max(lo > hi ? d : lo, A.xpA.d + (XP.dT - A.xpA.d) * Math.min(1, (s + look - A.xpA.s) / Math.max(20, K.SL_S1 - A.xpA.s))); if (hi < K.HI) tgt = Math.min(tgt, Math.max(d, hi)); } }
      if (A.wk) { var RW = A.wkz ? A._rw : null, wo = RW ? CC_.warp(S.x + dir * 35, dir).z : 0, wt = RW ? WR_.lane(RW.S, RW.os, dir, RW.S.z * dir, tgt + wo, true) - wo : WR_.lane(S, A._os, dir, d, tgt, A.wkz);   // RW：帯（band.js）は元の座標で決まっている
        if (wt !== tgt) { tgt = wt; look = Math.min(look, 35); } }   // 転覆した艇の外を通る（wreck.js）
      A.tgt = tgt;
      var tx = S.x + dir * look, tz = dir * tgt;
      var wr = !A.pre && !A.rcv && d < -0.3 && s > -125 && Math.abs(S.x) < 145;
      if (wr) { A.wrT = (A.wrT || 0) + dt; if (Math.abs(S.x - K.WR_X) < K.WR_W) { tx = K.WR_X + dir * 4; tz = dir * 8; } else { tx = K.WR_X - 0; tz = -dir * 7; } }
      // 11回目：接触などでマークを回り切れず、壁の反対側（来た側）へ出てしまったとき（マークの当たり判定を入れたので、すり抜けられない）
      //  ① マークの奥（12m後ろ）へ回り込む → ② マークの外を回って正しい側（横7m）へ出る → ③ 横2m以上で普段の直線に戻る。その間はレバー50%
      if (!A.pre && !A.wd && !A.rcv && A.k > 0 && d < -0.3 && s < -150 + 25) { A.next = 1 - A.next; A.k--; redo(A, S); return drive(PH, A, S, 0); }
      var rcv = A.rcv || (d < -0.3 && s < -150 + 25 ? 1 : 0);
      if (rcv) {
        if (d >= 2) rcv = 0;
        else if (rcv === 1 && (d >= 0 ? s < -150 : -(s + (-151.5 - s) * -d / (6 - d)) >= 150 + K.RC_CLR)) rcv = 2;   // 今の位置から（-151.5, 6）への直線が、マークの外を通る
        else if (rcv === 2 && s > -149 && d < 0) rcv = 1;   // 24回目：マークの手前側（来た側）へ出てしまったら、奥へ回り直すところからやり直す
      }
      A.rcv = rcv;
      if (rcv) { var ps = rcv === 1 ? -157 : -151.5, pd = rcv === 1 ? -2 : 6; tx = ps * dir; tz = pd * dir; A.rcvN = (A.rcvN || 0) + dt; }
      var want = Math.atan2(-(tz - S.z), tx - S.x); // 進みたい方向（左回り+）
      // 23回目：遅いとき・中央の壁ぎわでは、進んでいる向きではなく艇首の向きで合わせる（壁に艇首を押し付けたまま横へずれていると、進む向きは合って見えて舵を切らなかった）
      var wS = (S.bar > 0 || (Math.abs(S.z) < 1.0 && Math.abs(S.x) < 150) ? 0 : clamp((S.u - 4) / 6, 0, 1));
      var e = wrap(want - S.psi - wS * wrap(course - S.psi));
      var exk = K.EX_T && A.exT != null ? clamp(1 - (A.tt - A.exT) / K.EX_T, 0, 1) * K.EX_W : 0;   // 33回目w
      if (exk > 0) e = e + (wrap(want - S.psi - S.r * K.EX_TL) - e) * exk;
      if (rcv === 1 && e < -0.6 && d < 0 && s > -150) e += 2 * Math.PI;   // 帯の手前側で逆を向いているときは、帯から離れる向き（左）に回る
      if (wr && Math.abs(S.x - K.WR_X) >= K.WR_W && e < -0.6 && d > -12) e += 2 * Math.PI;   // 帯から離れる向き（左）に回る
      A.ei = bk && Math.abs(e) > K.BD_E ? 0 : Math.max(-0.5, Math.min(0.5, (A.ei || 0) + e * dt)); // ずれが残るときの積分
      var lim = (wr ? 30 : rcv ? K.RC_ANG : (wS < 1 && Math.abs(e) > 0.35) ? 35 : Math.abs(e) > 0.2 ? C.EXIT_LIM : 10) * D;
      if (K.SL_A && !A.pre && S.u < K.SL_U1) { var slk = clamp((S.u - K.SL_U0) / (K.SL_U1 - K.SL_U0), 0, 1); lim = Math.min(lim, (K.SL_A + (35 - K.SL_A) * slk) * D); }   // 33回目m：遅いときに切りすぎると滑走に乗れない（35°・全開で約18km/hのまま回り続ける）ので、切りを抑えて先に速さを戻す
      if (bk && s < K.BD_S && !dg && !pz) lim = Math.min(lim, K.BD_L * D * Math.max(1, Math.abs(CV_.tilt + CV_.bend / 140) / 0.129));   // 折れのある場：ラインのあとの向き直しは、小さい舵でゆっくり（薄暮の 7°で 6°、角度に比例）（大きく切ると横すべりと傾きで速さが落ちる）
      var tb = !A.pre && !rcv && A.k > 0 && s < -150 + K.TB_S && d > -0.3 && d < K.TB_D && S.u < K.TB_U && Math.sin(S.psi) * dir > 0.35 && Math.abs(e) > 0.35;
      if (tb) { lim = 35 * D; A.tbT = (A.tbT || 0) + dt; }
      var EN = rcv || wr ? null : en_(A), dl = EN ? EN.steer(A, S, dt) : Math.max(-lim, Math.min(lim, slm && !dg && !pz && !rcv && !wr ? K.SL_P * e + K.SL_I * A.ei - K.SL_R * S.r : 1.6 * e + 0.4 * A.ei - 0.35 * S.r)); if (EN) { A.skK = null; A.sk = false; XP = A.en; }   // 59回目：いまの位置から切り始めの点へまっすぐ
      var sl_ = A.k === 0 && CV_ && CV_.bend < 0 && !A.pre ? K.BD_R * Math.sin(clamp(course, 0, 0.35)) : 0;   // 折れのある場の1周1M：内を向いて斜めにマークへ来る分、同じ円に乗るのは、円の上でその角度だけ先（半径×sin）
      if (XP && XP.sw && !dg && !pz && f - K.CUT + (A.er || 0) * S.u + sl_ <= XP.f1 && f > 0 && !A.swB) dl = Math.max(dl, XP.d1 * D);   // 早めから少しずつ切る
      var thr = Math.min(A.brk == null ? 1 : A.brk, rcv ? K.RC_LEV : tb ? K.TB_LEV : 1);
      // 24回目：差し構え。SK_HD＝1 なら、落としたあと切るまで握り直さず SK_U の速さを保って待つ
      if (A.skK === A.k) {   // 31回目：内の艇と同じ速さ＋間合いのずれ分。相手が回り始めたら（skO なし）そのまま握って自分の切り始めを待つ
        var so = A.sashiT && A.skO;
        if (so) {   // 37回目B：内の艇が切る点（マークの手前 SK_TX m）に着くまでの残り時間で、間合い SK_G2 m まで下がる速さに合わせる（前は60m手前から50km/hまで落とし、切る時点で7m後ろ・61km/h）
          var Tk = Math.max(K.SK_TT, (150 - K.SK_TX - K.CUT - (s + so.rl)) / Math.max(so.O.u, 5)), ut = so.O.u - (skGap(A) - so.rl) / Tk;
          thr = Math.min(thr, clamp(1 + K.SK_KP2 * (ut - S.u), K.SK_LEV, 1));
        }
      } else if (A.sk && S.u > K.SK_U) thr = Math.min(thr, K.SK_LEV);
      if (A.wd) thr = Math.min(thr, wd1 ? K.WD_SLOW : K.WD_LEV);
      var P2 = pl(), yl = P2 && !rcv && !A.pre && !(dg && dg.ok) ? P2.yieldIn(A, S, A._os, thr, 0, false, m.x, m.z) : null;   // 14回目：優先の艇に当たりそうならレバーを落として譲る
      // 38回目：ラインを越えるまで（A.pre）は譲らない。各艇は自分のコースをまっすぐ走るので、並びが詰まっても（中心2.75m）当たらない。前は隣が近いとレバーを落とし、STが遅れていた
      A.yld = yl ? yl.c : dg ? 6 : 0; if (yl) { thr = yl.lev; A.yT = (A.yT || 0) + dt; }
      var jl0 = !A.pre && !rcv ? jam(A, S, dt) : null; if (jl0 != null) thr = Math.min(thr, jl0);
      if (P2 && !rcv) { var ph = P2.pushing(A, S, A._os, dt); if (ph != null) thr = Math.min(thr, ph); } // 23回目：追突したら押し続けない
      // 切り始め：決めた線（LANE）でマークが左前 TRIG° に見える点と、回る円（半径 RG）の中心からマークまでが同じ距離になったら。
      // 線どおりなら「左前 TRIG°」と同じ。線より外（内）にずれていれば、そのぶん遅く（早く）切る
      var stI = A.sashiT ? (A.sashiT === 'sashi' ? 0 : A.sashiT === 'sen' ? 1 : 2) : -1; if (stI >= 0 && d > TURNS[stI].LANE + 2 * K.TAC_SW) stI = -1; if (stI === 0 && d > K.SA_MAX + 1) stI = 1; // 18回目：決めた型の線より12m以上外にいるなら、その型では回らない（線25mから差しの型で小さく回り、マークの手前で回り切っていた）
      var Ct = A.shimeK === A.k || A._sqK === A.k ? turnCfgOf(C, 1) : stI >= 0 ? turnCfgOf(C, stI) : turnCfg(C, d); if (TK && TK.ty != null) Ct = turnCfgOf(C, TK.ty); var f0 = Ct.LANE / Math.tan(Ct.TRIG * D), RG = Ct.RG || 22;
      // 36回目e2：絞ったまくり（shibori.js）は先マイの型で回る（内へ12m前後まで絞ると、線で選ぶと差しの型＝レバー30%で回り、40km/hまで失速していた）
      // 内に並ぶ艇がいるうちは切らない（内の艇の上をかぶせて回れるのは、内の艇より OVL m 以上前に出ているときだけ）。マークを過ぎたら切る
      var blocked = false;
      if (f > -5) for (var bi = 0; A._os && bi < A._os.length; bi++) {
        var Ob = A._os[bi]; if (!Ob || Ob === S || Math.cos(Ob.psi - S.psi) < Math.cos(20 * D)) continue; // 向きが20°以上違う艇は数えない
        if (Ob._A && Ob._A.mode === 'turn') continue; // 内の艇がもう回り始めた → 外を並んで回る
        var bx = Ob.x - S.x, bz = Ob.z - S.z, bf = bx * c - bz * sn, bl = -bx * sn - bz * c;
        var ovl = A._sqK === A.k && SQ_ ? SQ_.K.OV : K.OVL;   // 36回目e：絞っているまくりは、1艇身前に出ていればかぶせて回れる（shibori.js）
        if (K.SB_F && A.sashiT === 'sashi' && bf > Math.min(K.SB_F, skGap(A) - K.SB_M)) continue;   // 46回目：差しは前の艇の後ろを通るので、その艇が回り始めるのを待たない
        if (bl > 0.5 && bl < K.SEP + 3.5 && bf > -ovl && bf < K.OVL + 2) { blocked = true; break; }
      }
      A.blocked = blocked; A.swB = blocked;
      // 24回目：差しの型は、マークの手前 DS m で切る（1艇だけの実測：線8〜18mのどこからでも、すき間2.5mで回れる位置はほぼ同じ）。前の式では3〜6m遅く、内の艇と同じ大回りになって引き波の中を回っていた
      //  まくり差し：握って攻め、先行艇（内で並ぶ〜前）との間に艇がいなければ（すぐ内の艇が下がっている）、放して先行艇の内へ切り込む。いればそのまままくる
      A.mz = Ct.DROP_LEV === 1 && A.shimeK !== A.k && A._sqK !== A.k && d > K.MZ_D0 && d < K.MZ_D1 && f > -5 && f < 40 ? mzGap(A, S, d) : false;
      if (A.mz) Ct = turnCfgOf(C, 3);
      var DS = Ct.DROP_LEV < 0.5 ? (A.skK === A.k ? K.DS_SK : K.DS_N) : 0;
      if (A.mz) DS = K.MZ_DS;
      var fI = f - K.CUT + (TK ? TK.dl : 0) + (A.er || 0) * S.u;   // 48回目：A.er＝腕による切り遅れ [s]（skill.js）
      var inArc = DS ? fI <= DS - 0.4 * Math.max(0, 9 - l) : Math.hypot(Math.max(0, fI - (Ct.RG === 14 ? (l < K.SN_D0 ? K.SN_A : 0) : Ct.DROP_LEV === 1 ? K.MK_A : 0)), l - RG) <= Math.hypot(f0, Ct.LANE - RG);
      if (!A.mz && A.shimeK !== A.k && A._sqK !== A.k) { if (Ct.DROP_LEV < 0.5 && l > K.SA_MAX + 1) Ct = turnCfgOf(C, 1); if (Ct.DROP_LEV >= 0.5 && Ct.DROP_LEV < 1 && l > K.SN_MAX) Ct = turnCfgOf(C, 2); }   // 38回目：横の距離で回れる型に
      if (!A.mz) {
        if (Ct.DROP_LEV < 0.5 && l <= K.SA_MAX + 1) inArc = fI <= (kv(S, 'DS0') + kv(S, 'DS_IN') * Math.max(0, K.DS_L - l)) * ncV(S.u);
        else if (Ct.DROP_LEV < 1 && Ct.DROP_LEV >= 0.5 || Ct.DROP_LEV < 0.5) inArc = fI <= (K.SN_F + K.SN_IN * clamp(K.SN_L - l, 0, 4)) * ncV(S.u);
      }
      if ((Ct.DROP_LEV === 1 || A._sqK === A.k) && !A.mz && l > K.SA_MAX) { var mkL = true, mkN = 0; for (var mi = 0; A._os && mi < A._os.length; mi++) { var Om = A._os[mi]; if (!Om || Om === S) continue; var qm = other(A, S, Om); if (!qm.same || qm.d >= d) continue; mkN++; if (qm.rl > -K.MK_LD) mkL = false; } if (mkL && mkN && fI <= (Ct.DROP_LEV === 1 ? K.MK_EF : K.MK_EF7) * ncV(S.u)) { inArc = true; A.mkE = A.k; } }   // 38回目：前に出たまくりは先に切る
      if (XP) { inArc = fI + sl_ <= XP.f; Ct = turnCfgOf(C, XP.ty); if (!EN && !XP.k) blocked = false; A.mz = false; }   // 59回目：技ターンの艇も、内に並ぶ艇がいるうちは切らない（ほかの自動の艇と同じ）
      var late = f <= -5 && f > (A.wd ? -60 : -40) && l > 0 && s > 150 - 25 && !rcv;
      if (A.wd && f > -K.WD_DEEP) late = inArc = false;   // 33回目z：競走をやめた艇は、マークを WD_DEEP m 過ぎてから大回り（ターン中の艇のじゃまにならない）
      if ((s > K.TN_S && f > -5 && f < 80 && l > 0 && !blocked && !rcv && inArc) || late) {
        // 11回目：マークを過ぎてから切る（内に並ばれて待った）ときは、レバーを落とさず大きく回る（まくりの型）。小さく回るとマークの手前側で回り切ってしまい、マークを回らないまま逆の直線へ出ていた
        A.mode = 'turn'; A.t = 0; A.sw_ = XP && XP.sw && !EN ? XP : null; A.h0 = EN || A.sw_ ? S.psi - wrap(S.psi - (dir > 0 ? 0 : Math.PI)) : S.psi; A.tch = {}; A.tc = late && A.skK !== A.k ? turnCfgOf(C, 2) : Ct; A.tdL = K.SA_LEV && Ct.DROP_LEV < 0.5 ? kv(S, 'SA_LEV') : A.skK === A.k && Ct.DROP_LEV < K.SK_TD ? K.SK_TD : null; A.tdT = K.SA_LEV && Ct.DROP_LEV < 0.5 ? kv(S, 'SA_T') : null;
        if (XP) { A.tdL = XP.tl; A.tdT = XP.tt; }
      }
      if (TK && TK.lv != null) thr = Math.min(thr, TK.lv);
      return { th: deltaToStick(PH, dl), r: thr };
    }
    // ターン
    C = A.tc || C;
    A.t += dt;
    var turned = S.psi - A.h0;
    var lev = Math.min(A.t < (A.tdT != null ? A.tdT : C.DROP_T) ? (A.tdL != null ? A.tdL : C.DROP_LEV) : 1, A.brk == null ? 1 : Math.max(A.brk, Math.min(A.tdL != null ? A.tdL : C.DROP_LEV, K.BRK_MIN)));
    // tchHold（2D版 19_race_move と同じ考え方）：このターンで当たった相手と並んでいる間、外の艇で相手が前なら落として後ろに付く（何度もこすらない）
    for (var w in A.tch) {
      var T = A.tch[w], O2 = T.O; if (A.tt - T.last > K.TCH_KEEP && !T.keep) continue;
      var ex = O2.x - S.x, ez = O2.z - S.z, ff = ex * c - ez * sn, ll = -ex * sn - ez * c;
      if (Math.abs(ff) > K.OVL + 1.5 || Math.abs(ll) > K.SEP + 2.5) { delete A.tch[w]; continue; }
      T.keep = true;
      if (ll > 0 && ff > 0) lev = Math.min(lev, K.TCH_LEV);   // 相手が内（左）で前
    }
    if (A.rd) lev = Math.min(lev, K.RD_LEV);
    // 出口：向きが EXIT° になっても、まだマークの手前側（次の直線の側に出ていない）なら、178° まで回り続ける
    var wrong = S.z * sgn(A) > (sOf(A, S.x) > 151 ? -K.XC : 0);   // 38回目：EX_WZ 2→0（38回目の旋回の物理で小さく回れるようになり、出口が中心線から0.5〜2m。2mのままだと「まだ手前側」と見て178°まで全切りを続け、190°まで回りすぎて帯をこすっていた）
    var tpre = turned + (K.EX_PRE ? Math.max(0, S.r) * kv(S, 'EX_PRE') : 0);   // 33回目w：いまの回頭のまま EX_PRE 秒後の向き（ハンドルを戻してもモーターは60°/sでしか戻らず、出口で回りすぎていた）
    if (turned >= 178 * D && dOf(A, S.z) > 0 && noClear(A, S)) { redo(A, S); turned = S.psi - A.h0; tpre = turned; }
    var xo = CV_ && CV_.bend < 0 && sgn(A) < 0 ? Math.atan(CV_.bend / 160) : 0;   // 折れた帯が張り出している場：2マークの出口の直線は、その分だけ外を向く
    if ((K.EX_PRE ? tpre >= K.EX_AT * D + xo && turned >= K.EX_MIN * D + xo : turned >= C.EXIT * D) && (!wrong || turned >= 178 * D)) {
      A.mode = 'straight'; A.next = 1 - A.next; A.ei = 0; A.k++; A.ep = null; A.hold = dOf(A, S.z); A.tch = {}; A.tc = null; A.tdT = null; A.exT = A.tt; A.rd = false;
    }
    // 24回目：マークを回り切れず手前側の壁に張り付いたら、ターンをやめて立て直し（直線の rcv＝マークの奥へ回り直す）へ移る。前はターンのまま壁を押し続けて止まっていた
    A.wsT = A.mode === 'turn' && (S.bar > 0 || Math.abs(S.z) < 1) && Math.abs(S.x) < 150 && S.z * sgn(A) > 0 && S.u < 6 ? (A.wsT || 0) + dt : 0;
    // 29回目：マークの手前側（来た側）へ抜けて、もう逆を向いている → 回り切るのを待たずに回り直しへ
    var lost = K.LS_H && A.mode === 'turn' && sOf(A, S.x) < 149 && sOf(A, S.x) > 120 && dOf(A, S.z) > 0 && dOf(A, S.z) < K.LS_D && turned > K.LS_H * D;
    if (!A.wd && (A.wsT > K.WS_T && !A.rd || lost)) { redo(A, S); turned = S.psi - A.h0; }
    else if (A.wsT > K.WS_T * 6 || lost) { A.mode = 'straight'; A.next = 1 - A.next; A.ei = 0; A.k++; A.ep = null; A.hold = null; A.tch = {}; A.tc = null; A.wsT = 0; A.rcv = 1; }
    // 11回目：マークに当たりそうなら切りを緩める（0.25秒後のすき間を今のすき間と縮む速さで見積もり、0.05m を切りそうなら開く。人がブイを避けるのと同じ）
    var cut = A.sw_ ? deltaToStick(PH, -A.sw_.d2 * D) : C.CUT, mg = PH.markGap ? PH.markGap(S, m.x, m.z) : 9;
    // 13回目B：内（左）に並ぶ艇と当たっている・当たりそうなら、外の艇はハンドルを少し戻して押し付け合いをやめる（人が舵を開けて相手をかわすのと同じ）
    var opn = 0;
    for (var oi = 0; A._os && oi < A._os.length; oi++) {
      var Oo = A._os[oi]; if (!Oo || Oo === S) continue;
      var ox = Oo.x - S.x, oz = Oo.z - S.z, of = ox * c - oz * sn, ol = -ox * sn - oz * c;
      if (ol <= 0 || Math.abs(of) > K.OVL) continue;
      opn = Math.max(opn, clamp((K.HIT_D + K.OPN_D - ol) / K.OPN_D, 0, 1));
    }
    if (opn > 0) { cut *= 1 - (1 - K.OPN_K) * opn; A.opnT = (A.opnT || 0) + dt; }
    var lowu = clamp((K.LOWU_U - S.u) / (K.LOWU_U - K.LOWU_U0), 0, 1);
    if (A.rd) { lowu = 0; if (S.u < K.RD_U1) cut = Math.min(cut, Math.abs(deltaToStick(PH, (K.RD_A0 + (35 - K.RD_A0) * clamp((S.u - K.RD_U0) / (K.RD_U1 - K.RD_U0), 0, 1)) * D))); }
    if (lowu > 0) { cut *= 1 - (1 - K.LOWU_K) * lowu; A.lowuT = (A.lowuT || 0) + dt; }
    A.opn = opn;
    if (mg < 3 && A._mg != null) {
      var gp = mg + (mg - A._mg) / dt * 0.25;
      if (gp < 0.05) { cut = cut * clamp((gp + 0.15) / 0.2, 0, 1); A.mkAvoid = (A.mkAvoid || 0) + dt; }
    }
    A._mg = mg;
    A.ps = 0;
    var pd = A.sw_ && A.sw_.ld && !A.cch ? null : passDelta(A, S), xd = exitDelta(A, S); if (xd != null && (pd == null || xd < pd)) pd = xd; var cd = PH.stickToDelta(-cut); if (pd != null && pd < cd) { A.ps = 1; A.psT = (A.psT || 0) + dt; cut = -deltaToStick(PH, Math.max(-(A.rd ? K.RD_LIM : K.PS_LIM) * D, pd)); lev = Math.max(lev, Math.min(K.PS_LEV, A.brk == null ? 1 : A.brk)); }
    var P3 = pl(), yt = P3 ? P3.yieldIn(A, S, A._os, lev, cut, true, m.x, m.z) : null;   // 14回目：優先の艇（前の艇）に当たりそうなら、切りを戻す／レバーを落として譲る
    A.yld = yt ? yt.c : 0; if (yt) { lev = yt.lev; cut = yt.cut; A.yT = (A.yT || 0) + dt; }
    if (P3) { var pt = P3.pushing(A, S, A._os, dt); if (pt != null) lev = Math.min(lev, Math.max(pt, P3.K.LV1)); } // ターン中は LV1 まで（落としすぎると小さく回る）
    var SP_ = typeof SPIN !== 'undefined' ? SPIN : typeof require !== 'undefined' ? require('./spin.js') : null, sd = SP_ ? SP_.delta(A, S, PH.stickToDelta(-cut), dt, Math.PI - turned) : null;   // 33回目m：接触ではじかれて回りすぎたら、切りを戻して当てる（spin.js）
    if (TK && !A.rd) { if (TK.dk != null) cut *= TK.dk; if (TK.lv != null) lev = Math.min(lev, TK.lv); }
    var jl = jam(A, S, dt); if (jl != null) lev = Math.min(lev, jl);
    if (sd != null) return { th: deltaToStick(PH, sd), r: lev };
    if (K.FAR_S && sOf(A, S.x) > K.FAR_S) {   // 41回目：通り過ぎた艇は、近いほうへ回ってマークの外の点へ戻る
      var fe = wrap(Math.atan2(-(sgn(A) * -2 - S.z), sgn(A) * 157 - S.x) - S.psi); A.farT = (A.farT || 0) + dt; A.h0 = S.psi - wrap(S.psi - (sgn(A) > 0 ? 0 : Math.PI)); if (S.psi - A.h0 < -Math.PI / 2) A.h0 -= 2 * Math.PI;
      return { th: deltaToStick(PH, clamp(1.6 * fe - 0.35 * S.r, -30 * D, 30 * D)), r: lev };
    }
    return { th: -cut, r: lev };
  }
  // まわりの艇を見る：step の前に呼ぶ。OS＝全艇の状態の配列（自分 S が入っていてもよい、飛ばす）。相手の自動運転は O._A
  // 前にいて追突しそうならレバーを緩める（A.brk）。当たったら記録（直線＝決め直し、ターン＝tchHold）
  function sense(A, S, OS, dt, wq) {
    A.wk = !A.pre && !A.wd && WR_.any(Array.isArray(OS) ? OS : OS ? [OS] : null);
    var brk = 1;
    A._wq = wq || null;
    if (OS && !Array.isArray(OS)) OS = [OS];
    A._os = OS;
    var c = Math.cos(S.psi), sn = Math.sin(S.psi);
    for (var i = 0; OS && i < OS.length; i++) {
      var O = OS[i]; if (!O || O === S) continue;
      var dx = O.x - S.x, dz = O.z - S.z;
      if (dx * dx + dz * dz > 400) continue;
      var f = dx * c - dz * sn, l = -dx * sn - dz * c; // 相手の前・左
      if (dx * dx + dz * dz < K.HIT_D * K.HIT_D) {
        if (A.mode === 'turn') { var tc = A.tch[i] || (A.tch[i] = { O: O, keep: false }); tc.last = A.tt; }
        else { A.hitT = A.tt; A.replan = true; }
      }
      if (f > 2 && f < 10 && Math.abs(l) < 1.7) {
        var vo = O.u * Math.cos(O.psi - S.psi) - O.v * Math.sin(O.psi - S.psi), close = S.u - vo;
        if (close > 0) brk = Math.min(brk, 0.2 + 0.8 * Math.max(0, Math.min(1, (f - 2) / 8 - close * 0.05)));
      }
    }
    A.brk = brk;
  }
  return { C: C0, K: K, make: make, seed: seed, step: step, sense: sense, deltaToStick: deltaToStick, TURNS: TURNS };
})();
if (typeof module !== 'undefined') module.exports = AP;

;
// ==== js/shibori.js
// ===== 絞りまくり（SHB）：まくりの艇が内の艇より前に出ていたら、マークの手前で内へ絞り、内の艇の前を横切って先に回る =====
// 36回目e：画面に依存しない単独のモジュール（node でも require できる）。autopilot.js の直線から呼び、進む線（中央線からの距離 d）だけを返す
//  調べた結果（claude/調査_1号艇が逃げすぎる理由_36回目d.md）：まくりは入口で前に出ていても1号艇の外を大回りし（頂点11〜23m）、x=50で約1.0秒遅れていた。1号艇は1Mで引き波を一度も踏んでいなかった
//  ・内の艇（同じ直線・自分より内）の全部より AH m 以上前に出ているときだけ絞る。1艇でも並んでいれば絞らない（前を横切れない）
//  ・絞る先＝前に出た内の艇のうち一番外の艇の線＋SEP。先に回るかどうかは autopilot の blocked が決める（ふだんは内の艇より OVL 4.8m 前、絞っているときは OV 3.2m＝1艇身前）
//  ・絞り始めたら、内の艇に並ばれるまで（前の差が AH0 m を切るまで）続ける。線は RATE m/s で少しずつ寄せる（急に横へ切らない）
var SHB = (function () {
  //  45回目：絞っていた艇も横へほとんど動いていなかった（線22.8→22.6m）。絞る先が「すぐ内の艇のすぐ外」で止まり、autopilot の横の艇よけ（lo）にも止められていた
  //  → 内の艇を1艇ずつ見て、CL m（1艇身＋余裕）以上前に出た艇の前は横切り、まだ届かない艇のすぐ外で止まる。全部の前に出ていれば FIN の線まで絞って先に回る
  var K = { ON: 1, S0: 15, S1: 140, MK1: 90, AH: 1.6, AH0: 0.8, CL: 3.4, CL0: 3.1, OV: 3.2, BACK: 30, SEP: 3.0, FIN: 12, RATE: 3.5, LOOK: 22, CLP: 0.8, AHP: 0.5 };
  // 51回目：慎重な艇は、前に出切ってから絞る。CLP・AHP：性格0のとき CL・CL0 と AH に足す差 [m]（性格0.5以上は足さない。強気でゆるめると、まくりは増えず接触だけ増えるため）
  // S0〜S1：使う区間（直線の座標 s＝マークで150。スタートラインは10）。AH：すぐ内の艇よりこれだけ前なら絞り始める [m]（半艇身。艇の長さ約3.1m）、AH0：やめる前の差
  // CL：この差があれば前を横切ってよい [m]、CL0：横切り始めたあとに続けてよい差。OV：絞っている艇は、内の艇よりこれだけ前（1艇身）ならかぶせて先に回れる（autopilot の blocked）、BACK：これより後ろの艇は数えない [m]
  // SEP：横切れない艇との横の間 [m]。FIN：絞り切った線 [m]（先マイの型で回れる線）。RATE：寄せる速さ [m/s]。LOOK：絞る間に前を見る距離 [m]（ふだんの40では線の動きに遅れる）
  function lane(A, S, OS, dir, s, d, dt) {
    if (!K.ON || !OS || A.k > 0 || s < K.S0 || s > K.S1) { A._sqK = null; return null; }   // 36回目e3：絞るのは1周1Mだけ
    var on = A._sqK === A.k, near = null, nl = 0, to = K.FIN, w = Math.max(0, 1 - 2 * (A.pers != null ? A.pers : 0.5)), cl = (on ? K.CL0 : K.CL) + K.CLP * w;
    for (var i = 0; i < OS.length; i++) {
      var O = OS[i]; if (!O || O === S) continue;
      if (!(Math.cos(O.psi) * dir > 0.3 && O.z * dir > -2)) continue;   // 同じ直線を同じ向きに走っている艇だけ
      var od = O.z * dir, ld = (S.x - O.x) * dir + Math.min(0, S.u - O.u) * 0.5;   // ld：自分の前の差（追い上げられていれば、その分を引く）
      if (od >= d - 0.3 || ld > K.BACK) continue;                      // 外・同じ線の艇、遠く後ろの艇は数えない
      if (near == null || od > near) { near = od; nl = ld; }
      if (ld < cl) to = Math.max(to, od + K.SEP);                      // まだ前を横切れない艇 → そのすぐ外まで
    }
    if (near == null && !on || near != null && nl < (on ? K.AH0 : K.AH + K.AHP * w)) { A._sqK = null; return null; }   // すぐ内の艇が並んでいる → 絞れない
    if (!on) { A._sqK = A.k; A._sqD = d; A.sqN = (A.sqN || 0) + 1; }
    var st = K.RATE * (dt || 1 / 120);
    to = Math.min(to, Math.max(d, K.FIN));                             // 外へは動かない
    A._sqD = A._sqD + Math.max(-st, Math.min(st, to - A._sqD));
    A.sqT = (A.sqT || 0) + (dt || 1 / 120);
    return A._sqD;
  }
  // まくりが有利な状況か（ユーザー決定 2026-12-26：状況がまくりなら、得意に関係なくまくる）：すぐ内の艇の前を横切れる差（CL＝1艇身＋余裕。慎重な艇は＋CLP）以上前に出ている
  //  見るのは1周1M、スタートラインを越えてから、差しが構え始める所（マークの60m手前＝MK1）まで
  function favor(A, S, OS, dir, s, d) {
    if (!K.ON || !OS || A.k > 0 || s < K.S0 || s > K.MK1) return false;
    var near = null, nl = 0;
    for (var i = 0; i < OS.length; i++) {
      var O = OS[i]; if (!O || O === S || !(Math.cos(O.psi) * dir > 0.3 && O.z * dir > -2)) continue;
      var od = O.z * dir; if (od < d - 0.3 && (near == null || od > near)) { near = od; nl = (S.x - O.x) * dir + Math.min(0, S.u - O.u) * 0.5; }
    }
    return near != null && nl >= K.CL + K.CLP * Math.max(0, 1 - 2 * (A.pers != null ? A.pers : 0.5));
  }
  return { K: K, lane: lane, favor: favor };
})();
if (typeof module !== 'undefined') module.exports = SHB;

;
// ==== js/plan.js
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

;
// ==== js/stick_low.js
// ===== 低速のときのスティック（SLOW）：止まりかけ・立て直しのとき、スティックの中間でもモーターを大きく切る =====
// 33回目d：手動だけ（セミアシスト assist.js から呼ぶ）。画面に依存しない単独のモジュール（node でも require できる）
//  ・ふだんの対応は、中間が鈍い。速いときの微調整には良いが、止まったあと向きを変えるのに何秒もかかっていた
//  ・U1 以下でいっぱい、U0 以上ではふだんと完全に同じ。間はなめらかにつなぐ。スティック A0°まではふだんどおり（まっすぐ立ち上がるときにふらつかない）
//  ・スタートの起こし〜ライン通過までは使わない（S.pre。遅い速度から起こすので、指の少しのずれで曲がってしまうため）
// 49回目：手動のふだんの対応 hand。自動運転は PH.stickToDelta のまま（走りは変わらない）
//  ・モーター25〜30°が一番速い（35°を保つとペラが空気を噛んで1ターン0.3〜0.5秒遅い・20°では足りない）のに、前は約80〜85°の狭い所にあり、指は73°前後で止まっていた → 75°で28°・90°で35°
//  ・LIN_DEG（30°）までは前と同じ。その外は 75°までなめらかに増え、75〜90°はゆるく増える
// 154回目：手動の対応を4つから選べる（設定「操作」。。166回目から標準は「半々」＝の決定 2026-12-29）。t＝遊び5°の外の割合 (a−5)/85：lin＝t、sq＝t²、mix＝その真ん中。どれも90°で最大。自動運転・CPUは変わらない
var SLOW = (function () {
  var CV = { lin: function (t) { return t; }, sq: function (t) { return t * t; }, mix: function (t) { return (t + t * t) / 2; } };
  var K = { ON: 1, U0: 9, U1: 7, A0: 15, A1: 35, HA: 75, HD: 28, HP: 0.3, CV: 'mix', PLAY: 5 }; // 速さ [m/s]（32km/h・25km/h）、スティック [°]（A1 より外は、倒した角度に比例＝90°で最大）
  var s3 = (typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./util.js') : UTL).smooth;
  function hand(PH, th) {
    var a = Math.min(90, Math.abs(th)), P = PH.P, M = P.MOTOR_MAX_DEG, L = P.LIN_DEG, top = K.HD / 35 * M, b = M * Math.min(a, K.HA) / 540, g;
    if (CV[K.CV]) g = M * CV[K.CV](Math.max(0, a - K.PLAY) / (90 - K.PLAY));
    else if (a <= L) g = b; else if (a <= K.HA) { var x = (a - L) / (K.HA - L), q = x * x; g = b + (top - M * K.HA / 540) * q * (1 + K.HP - K.HP * q); } else g = top + (M - top) * (a - K.HA) / (90 - K.HA);
    return -Math.sign(th) * g * PH.D;
  }
  function delta(PH, S, th) {
    var d = hand(PH, th), V = Math.hypot(S.u, S.v), a = Math.min(90, Math.abs(th));
    if (!K.ON || S.pre || V >= K.U0 || a <= K.A0) return d;
    var lin = -Math.sign(th) * PH.P.MOTOR_MAX_DEG * PH.D * a / 90;
    return d + (lin - d) * s3((K.U0 - V) / (K.U0 - K.U1)) * s3((a - K.A0) / (K.A1 - K.A0));
  }
  return { K: K, CV: CV, hand: hand, delta: delta };
})();
if (typeof module !== 'undefined') module.exports = SLOW;

;
// ==== js/assist.js
// ===== セミアシスト（人間と同じ入力だけを出す：モーター角の指示を補うだけ。物理のずるはなし） =====
// ① 出口：マークのまわりで切り続けていても、次の直線の向きの手前から先回りしてモーターを戻し、向きをぴたりと合わせる
//    （モーターの首振りには速さの上限があるので、正面を向いてから戻すと回りすぎる。人間なら早めに戻す操作）
// ② 当て舵・直線：スティックが中央寄りなら、意図より余計な回頭を反対へ当てて止める（ふらつき止め）
var AS = (function () {
  var D = Math.PI / 180, _SL = typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./stick_low.js') : SLOW; // 低速のときのスティック
  var C = {
    ON: false,
    // ① 出口
    X_MARK: 100,    // |x| がこれより外（マークのまわり）で働く [m]
    TH_CUT: 55,     // スティックがこれより外＝切っている最中 [°]
    LEAD_T: 0.2,    // 先回りの見込み：向きの残りが r·(0.5·|δ|/MOTOR_RATE＋LEAD_T) 以下で戻し始める [s]
    KH: 1.6,        // 戻すときの向きのずれへの効き [rad/rad]
    KR: 0.5,        // 戻すときの回頭への効き [rad/(rad/s)]
    // ② 当て舵・直線
    K: 0.45,        // 余計な回頭 1rad/s あたりに当てるモーター角 [rad]
    TH_FULL: 30,    // スティックがこれより内側なら全部効かせる [°]
    LIM: 25,        // 補助で使うモーター角の上限 [°]
    DB: 3,          // 余計な回頭がこれ以下なら何もしない [°/s]
    KSS: 0.11,      // モーター角から見込む回頭の速さ r ≈ KSS·u·δ（定常の実測から。7回目：0.09→0.11、16回目：0.11→0.12、17回目：0.12→0.18、18回目：0.165、22回目：0.11＝実測0.094〜0.115）
  };
  var st = { mode: 0, act: 0 }; // mode 0:なし 1:出口 2:当て舵
  var wrap = (typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./util.js') : UTL).wrapStep;
  function make() { return { exit: false, tgt: 0 }; }
  var A = make();
  function reset() { A = make(); }
  function delta(PH, S, th) {
    var dp = _SL.delta(PH, S, th);
    st.mode = 0; st.act = 0;
    if (!C.ON || S.u < 4) { A.exit = false; return dp; }
    var lim = C.LIM * D;
    // ① 出口（左回り。1Mのまわりなら次は −x 方向＝180°、2Mなら +x＝0°）
    var nearMark = Math.abs(S.x) > C.X_MARK;
    var cutting = th <= -C.TH_CUT;
    if (A.exit && cutting) { // 出口に入ったら、スティックを戻すまで直線の向きを保つ
      var rem0 = wrap(A.tgt - S.psi);
      var d0 = Math.max(-lim, Math.min(PH.P.MOTOR_MAX_DEG * D, C.KH * rem0 - C.KR * S.r));
      st.mode = 1; st.act = d0 - dp; return d0;
    }
    if (nearMark && cutting && S.r > 0.2) {
      var tgt = S.x > 0 ? Math.PI : 0;
      var rem = wrap(tgt - S.psi); // 残り（左回りで +）
      var lead = S.r * (0.5 * Math.abs(S.delta) / (PH.P.MOTOR_RATE * D) + C.LEAD_T);
      if (rem > -0.3 && rem <= lead) { A.exit = true; A.tgt = tgt; return delta(PH, S, th); }
      return dp;
    }
    if (!cutting) A.exit = false;
    // ② 当て舵・直線
    st.act = damp(PH, S, th, dp); if (Math.abs(st.act) > 0.5 * D) st.mode = 2;
    return dp + st.act;
  }
  // ② の補う量 [rad]。状態は変えない（師匠の印 coach.js が、スティックの位置を逆に求めるときにも使う）
  function damp(PH, S, th, dp) {
    var lim = C.LIM * D, w = Math.max(0, Math.min(1, (C.TH_CUT - Math.abs(th)) / (C.TH_CUT - C.TH_FULL))) * Math.min(1, S.u / 8);
    if (w <= 0) return 0;
    var rss = Math.max(-0.75, Math.min(0.75, C.KSS * S.u * dp));
    var e = S.r - rss, db = C.DB * D;
    e = Math.sign(e) * Math.max(0, Math.abs(e) - db);
    return w * (Math.max(-lim, Math.min(lim, dp - C.K * e)) - dp);
  }
  return { C: C, delta: delta, damp: damp, reset: reset, st: st };
})();
if (typeof module !== 'undefined') module.exports = AS;

;
// ==== js/wake.js
// ===== 引き波の場（2026-12-09 並走・10回目に範囲を2D版に合わせた） =====
// 艇は艇尾から0.08秒ごとに「波の種」を置く。種からは左右へ1本ずつ波頭が広がる（拡散波）。
// 横への広がり c＝min(0.354·U, 2.17)×0.5（旋回の内側は ×0.35）、出る位置は横0.95m、高さは横の距離の−1/2乗で減り、帯の幅は1/3乗で太る。寿命10秒。
// 33回目n：高さは艇の抵抗から決める。波が持ち去るエネルギー（進む1mあたり ρg∫h²dy）＝抵抗のうち波を作る分。形は山と谷（水の量は足して0）。旋回中は外側が高い。
// 航跡の真後ろ（半幅1.1＋0.15·秒、強さ exp(−秒/1.3)）は泡で、ペラが空気を噛む。
var WK = (function () {
  // 2026-12-09（10回目）引き波の範囲を2D版（本体 ver.1209-187 の 12_tick_path・21_params）に合わせた
  //  横への広がり c＝min(0.354·U, 0.40·√(g·3m))×0.5（ケルビン角 19.47° → 速いと Fr に反比例して狭まる。滑走中は波を作る長さが短いので半分）
  //  旋回中の内側は浅い波で、広がりは min(c, 0.354·U·0.35·0.5)
  //  出る位置は艇の中心から横 0.95m（船首の角）。高さは横の距離 y の −DEC 乗で減る（65回目：−1/3→−1/2。−1/3 は遅い船のケルビン角の縁の値。滑走のように速い船では波の山が縁より内側にでき、−1/2 で減る）。帯の幅は y の 1/3 乗で太る
  //  寿命 10 秒（最後の1秒で消す）。真後ろの泡は半幅 1.1＋0.15·秒、強さ exp(−秒/1.3)
  // 33回目n：高さ（前は 0.156m×13.5/U×… で、ハンプとターンでは艇の全抵抗より大きいエネルギーを波が持ち去っていた）
  //  波を作る抵抗 [N] ＝ 平水の抵抗×SW（滑走で18%、遅いほど増えて最大70%）＋ 旋回の横滑りの抵抗×ST ＋ 艇首の沈みの抵抗×SD。割合は仮定
  //  山の内側に谷がつく（CK 谷の深さ・CW 谷の幅・CD 山から谷までの距離。幅 W の何倍か）。CK·CW＝1 で山と谷の水の量が同じ
  var C = { DEC: 1 / 2, DT: 0.08, LIFE: 10, Y0: 0.95, SW: 0.18, SN: 1.2, SMAX: 0.7, ST: 0.6, SD: 0.3, CK: 0.667, CW: 1.5, CD: 2.4, IN: -5.1, MIX: 0.5, OUT: 2.2, KEL: 0.354, MACH: 0.40 * Math.sqrt(9.8 * 3.0), SPK: 0.5, INC: 0.35, W0: 0.6, AMAX: 0.4, FOAM0: 1.1, FOAMA: 0.15, FOAMT: 1.3, FOAMP: 0.7, ON: true };
  function make() { return { pts: [], acc: 0 }; }
  // 波の断面（e＝山の位置からの距離÷幅。＋が外）：山＋内側の谷。prof＝高さ、dprof＝傾き（d/de）。山の高さ1に対する値
  function prof(e) { if (e < C.IN || e > C.OUT) return 0; var t = (e + C.CD) / C.CW; return Math.exp(-e * e) - C.CK * Math.exp(-t * t); }
  function dprof(e) { if (e < C.IN || e > C.OUT) return 0; var t = (e + C.CD) / C.CW; return -2 * e * Math.exp(-e * e) + C.CK * 2 * t / C.CW * Math.exp(-t * t); }
  var PE = 0; for (var i0 = -600; i0 <= 300; i0++) { var q0 = prof(i0 / 100); PE += q0 * q0 / 100; } // ∫prof²de
  // 波を作る抵抗 [N]（P＝PH.P）
  function waveR(S, P) {
    var U = Math.hypot(S.u, S.v), h = (U - P.humpU) / P.humpW, R0 = P.cl * U + (P.wkCq || P.cq) * U * U + P.hump * Math.exp(-h * h);
    var tb = Math.min(0.7, Math.abs(S.v) / Math.max(1, Math.abs(S.u)));
    return R0 * Math.min(C.SMAX, C.SW * Math.pow(P.vTop / Math.max(U, 1), C.SN)) + C.ST * P.m * Math.abs(U * S.r) * tb + C.SD * P.digCq * (S.dig || 0) * U * U;
  }
  // 左右の強さの割合 kL・kR のときの山の高さの基準 [m]
  function amp(S, P, kL, kR) { return Math.sqrt(waveR(S, P) / (9810 * C.W0 * PE * Math.max(0.1, kL * kL + kR * kR))); }
  function spread(U) { return Math.min(C.KEL * U, C.MACH) * C.SPK; }
  function emit(src, S, t, dt, P) {
    src.acc += dt; if (src.acc < C.DT) return; src.acc = 0;
    var U = Math.hypot(S.u, S.v); if (U < 1.5) return;
    var c = Math.cos(S.psi), sn = Math.sin(S.psi);
    var cr = S.psi + Math.atan2(S.v, Math.max(1, S.u)); // 実際に進んでいる方向
    var sd = S.side || 0, out = S.r > 0 ? -1 : 1; // 外側（左回りなら右）
    // 旋回中に出た波は外へ飛ぶ：通った線より内側（ブイ側）には効かない（2D版 12_tick_path の p.turn と同じ）
    // 33回目n：54回目：サイド（外の腹の沈み）は内へ傾ききると sMin なので、そこからの増え分 tn で見る。前は 0.2〜0.5 で内側を消していて、直線でも片側（右）にしか波が出ていなかった
    var tn = Math.max(0, Math.min(1, (sd - P.sMin) / (1 - P.sMin))) * Math.min(1, Math.abs(U * S.r) / 4), inK = 1 - tn, outK = 1 + 0.8 * tn;
    var kL = out > 0 ? inK : outK, kR = out > 0 ? outK : inK;
    var a = amp(S, P, kL, kR), aL = Math.min(C.AMAX, a * kL), aR = Math.min(C.AMAX, a * kR);
    var cs = spread(U), ci = tn > 0.3 ? Math.min(cs, C.KEL * U * C.INC * C.SPK) : cs; // 旋回の内側は浅い波（広がりが遅い）
    var xs = P.hullC - 1.5;
    src.pts.unshift({ x: S.x + c * xs, z: S.z - sn * xs, hx: Math.cos(cr), hz: -Math.sin(cr), U: U, aL: aL, aR: aR, cL: out > 0 ? ci : cs, cR: out > 0 ? cs : ci, t: t });
    while (src.pts.length && t - src.pts[src.pts.length - 1].t > C.LIFE) src.pts.pop();
  }
  // 一つの種の、年齢 age での波頭の横の位置（左右）・帯の幅（左右）・高さ（左右）
  function crest(p, age) {
    var yL = C.Y0 + p.cL * age, yR = C.Y0 + p.cR * age, end = Math.max(0, Math.min(1, C.LIFE - age));
    var kL = Math.pow(yL / C.Y0, -C.DEC) * end, kR = Math.pow(yR / C.Y0, -C.DEC) * end;
    return { yL: yL, yR: yR, y: (yL + yR) / 2, wL: C.W0 * Math.pow(yL / C.Y0, 1 / 3), wR: C.W0 * Math.pow(yR / C.Y0, 1 / 3), aL: p.aL * kL, aR: p.aR * kR };
  }
  // 真後ろの泡の帯：半幅と強さ。a＝水面の白さ（描く用）、ap＝ペラの深さに残っている泡（走りの計算用。83回目：1〜3mmの泡は1秒に約0.23m浮くので、深さ5〜25cmのペラの前からは約1秒で消える。前は水面の白さと同じ1.3秒で弱まるとしていた）
  function foam(p, age) { var g = Math.min(1, p.U / 10) * Math.max(0, Math.min(1, C.LIFE - age)); return { hw: C.FOAM0 + C.FOAMA * age, a: Math.exp(-age / C.FOAMT) * g, ap: Math.exp(-age / C.FOAMP) * g }; }
  // 横の位置 d（＋が左）での高さと傾き。左右の波は真ん中の幅 ±MIX m でなめらかにつなぐ（谷がつながって艇尾の後ろのくぼみになる）
  function mix(d) { var t = Math.max(0, Math.min(1, 0.5 + d / (2 * C.MIX))); return t * t * (3 - 2 * t); }
  function both(c, d) { var m = mix(d); return (m > 0 ? m * c.aL * prof((d - c.yL) / c.wL) : 0) + (m < 1 ? (1 - m) * c.aR * prof((-d - c.yR) / c.wR) : 0); }
  function bothD(c, d) {
    var m = mix(d), t = Math.max(0, Math.min(1, 0.5 + d / (2 * C.MIX))), md = 6 * t * (1 - t) / (2 * C.MIX), eL = (d - c.yL) / c.wL, eR = (-d - c.yR) / c.wR;
    return m * c.aL * dprof(eL) / c.wL - (1 - m) * c.aR * dprof(eR) / c.wR + (md ? md * (c.aL * prof(eL) - c.aR * prof(eR)) : 0);
  }
  // 点 (x,z) の波：高さ h・傾き gx,gz・泡 aer。skipSrc の新しい種（skipAge 秒以内）は数えない（自分の艇の真後ろ）
  function query(srcs, x, z, t, skipSrc, skipAge) {
    var H = 0, GX = 0, GZ = 0, AER = 0;
    if (!C.ON) return { h: 0, gx: 0, gz: 0, aer: 0 };
    for (var k = 0; k < srcs.length; k++) {
      var P_ = srcs[k].pts, bh = 0, bgx = 0, bgz = 0, baer = 0;
      for (var i = 0; i + 1 < P_.length; i++) {
        var p = P_[i], q = P_[i + 1];
        var age = t - p.t; if (srcs[k] === skipSrc && age < skipAge) continue;
        var sx = q.x - p.x, sz = q.z - p.z, L2 = sx * sx + sz * sz; if (L2 < 1e-6) continue;
        var ymax = C.Y0 + Math.max(p.cL, p.cR) * (age + 0.2), reach = ymax + 3 * C.W0 * 2.2 + Math.sqrt(L2);
        var dx = x - p.x, dz = z - p.z; if (dx * dx + dz * dz > reach * reach) continue;
        var tt = (dx * sx + dz * sz) / L2; if (tt < 0 || tt > 1) continue;
        var a2 = age + (p.t - q.t) * tt; // 古い種の方へ年齢が増える
        var c2 = crest(p, a2);
        var nx = p.hz, nz = -p.hx; // 進行方向の左（前 (hx,hz) を左へ90°）。d>0 が左
        var d = (dx - tt * sx) * nx + (dz - tt * sz) * nz, ad = Math.abs(d);
        var h = both(c2, d), g = bothD(c2, d);
        if (Math.abs(h) > Math.abs(bh)) { bh = h; bgx = g * nx; bgz = g * nz; }
        var fo = foam(p, a2);
        if (ad < fo.hw) baer = Math.max(baer, fo.ap * (1 - 0.5 * ad / fo.hw));
      }
      H += bh; GX += bgx; GZ += bgz; AER = Math.max(AER, baer);
    }
    return { h: H, gx: GX, gz: GZ, aer: AER };
  }
  return { C: C, make: make, emit: emit, query: query, crest: crest, foam: foam, amp: amp, mix: mix, prof: prof, dprof: dprof, both: both, bothD: bothD };
})();
if (typeof module !== 'undefined') module.exports = WK;

;
// ==== js/wakemap.js
// ===== 引き波の強度マップ（2026-12-10 12回目） =====
// 水面を 0.5m の格子に分け、各マスに「波の高さ h」と「泡 aer」を持たせる（0.1秒ごとに作り直す）。
// 強度 I＝min(1, max(h/0.2m, aer))。物理はこの強度で「そのエリアでの最高速度」を決める（phys.js：推力×p²、p＝1−CAP·I）。
// ・マップに入れるのは、種ができて 1 秒以上たった波だけ（自分の艇の真後ろを自分で踏まないため）。
//   1 秒以内の新しい波は、他の艇のぶんだけ問い合わせのときに直接計算して足す（数が少ないので軽い）。
// ・傾き（波に押される力・波を横切る速さ）は、マップの中心差分で出す。
// 波の種・形（広がり・高さ・帯の幅・泡）は wake.js（WK）のものをそのまま使う。単独のモジュール（node でも require できる）
var WM = (function () {
  var WKm = typeof WK !== 'undefined' ? WK : (typeof require !== 'undefined' ? require('./wake.js') : null);
  var C = {
    CELL: 0.5,           // マスの大きさ [m]（帯の幅 0.6〜1.3m を拾える細かさ）
    X0: -185, X1: 185,   // マップの範囲（1M・2M の外まで）
    Z0: -66, Z1: 70,     //  （向こう岸〜スタンド）
    RATE: 0.1,           // 作り直す間隔 [s]（波頭が外へ広がる速さは最大1.1m/s → 0.1秒で0.11m＝マスの1/4以下）
    SKIP: 1.0,           // これより新しい波はマップに入れない（問い合わせで直接計算する）[s]
    IH: 0.2,             // 強度1になる波の高さ [m]
    H0: 0.06,            // これより低い波は強度0（10時14分：寿命10秒の古い弱い波で直線の最高速度がずっと下がっていたため。滑走艇は5cm前後のさざ波ではほぼ減速しない）
    NR: 8,               // 作るときに near を渡したら、near の点からこれより遠いマスは計算しない [m]（問い合わせは艇底の点だけで、0.1秒に進む分を入れても艇の中心から5m以内。近くのマスの値は全部計算したときと同じ）
    EC: 2.2,             // 帯の端（e＝(距離−Y)/W がこの値まで書く。exp(−2.2²)＝0.008）
  };
  function make() {
    var nx = Math.round((C.X1 - C.X0) / C.CELL) + 1, nz = Math.round((C.Z1 - C.Z0) / C.CELL) + 1, n = nx * nz;
    return { nx: nx, nz: nz, H: new Float32Array(n), A: new Float32Array(n), sH: new Float32Array(n), sA: new Float32Array(n), st: new Int32Array(n), sg: new Int32Array(n), segN: 0, list: new Int32Array(n), used: new Int32Array(n), nU: 0, sq: new Int32Array(n), nB: 0, stamp: 0, t: -1e9 };
  }
  // 一つの線分（新しい種 p → 古い種 q）の、点 (x,z) での波：高さ・傾き・泡。線分の範囲外なら null
  var R0 = { h: 0, gx: 0, gz: 0, aer: 0 };
  function seg(p, q, age, x, z) {
    var sx = q.x - p.x, sz = q.z - p.z, L2 = sx * sx + sz * sz; if (L2 < 1e-6) return null;
    var dx = x - p.x, dz = z - p.z, tt = (dx * sx + dz * sz) / L2; if (tt < 0 || tt > 1) return null;
    var a2 = age + (p.t - q.t) * tt, c2 = WKm.crest(p, a2), nx = p.hz, nz = -p.hx;
    var d = (dx - tt * sx) * nx + (dz - tt * sz) * nz, ad = Math.abs(d);
    var h = WKm.both(c2, d), g = WKm.bothD(c2, d), fo = WKm.foam(p, a2);
    R0.h = h; R0.gx = g * nx; R0.gz = g * nz; R0.aer = ad < fo.hw ? fo.ap * (1 - 0.5 * ad / fo.hw) : 0;
    return R0;
  }
  // 作るとき用：線分の両端の波の形を先に出しておき、途中は直線で補う（Math.pow を点ごとに呼ばない）
  var G = { px: 0, pz: 0, sx: 0, sz: 0, L2: 1, nx: 0, nz: 0, yL0: 0, yL1: 0, yR0: 0, yR1: 0, wL0: 0, wL1: 0, wR0: 0, wR1: 0, aL0: 0, aL1: 0, aR0: 0, aR1: 0, h0: 0, h1: 0, f0: 0, f1: 0 };
  function prep(p, q, age) {
    var c0 = WKm.crest(p, age), a1 = age + (p.t - q.t), c1 = WKm.crest(p, a1), f0 = WKm.foam(p, age), f1 = WKm.foam(p, a1);
    G.px = p.x; G.pz = p.z; G.sx = q.x - p.x; G.sz = q.z - p.z; G.L2 = G.sx * G.sx + G.sz * G.sz; G.nx = p.hz; G.nz = -p.hx;
    G.yL0 = c0.yL; G.yL1 = c1.yL; G.yR0 = c0.yR; G.yR1 = c1.yR; G.wL0 = c0.wL; G.wL1 = c1.wL; G.wR0 = c0.wR; G.wR1 = c1.wR;
    G.aL0 = c0.aL; G.aL1 = c1.aL; G.aR0 = c0.aR; G.aR1 = c1.aR; G.h0 = f0.hw; G.h1 = f1.hw; G.f0 = f0.ap; G.f1 = f1.ap;
    return { c0: c0, c1: c1, hw: Math.max(f0.hw, f1.hw) };
  }
  // マスの中心で、いま prep した線分を評価して、その艇の下書き（sH・sA：艇ごとに一番大きいもの）に書く。同じ線分で同じマスは1回だけ
  // 断面の形は表にしておく（Math.exp をマスごとに呼ばない）
  var PN = 100, PT = []; for (var pi = 0; pi <= 10 * PN; pi++) PT.push(WKm.prof(pi / PN - 6));
  function PR(e) { var x = (e + 6) * PN; return x > 0 && x < 10 * PN ? PT[x | 0] : 0; }
  function put(M, ix, iz) {
    if (ix < 0 || iz < 0 || ix >= M.nx || iz >= M.nz) return;
    var ci = iz * M.nx + ix; if (M.sg[ci] === M.segN) return; M.sg[ci] = M.segN;
    var dx = C.X0 + ix * C.CELL - G.px, dz = C.Z0 + iz * C.CELL - G.pz, tt = (dx * G.sx + dz * G.sz) / G.L2; if (tt < 0 || tt > 1) return;
    var d = (dx - tt * G.sx) * G.nx + (dz - tt * G.sz) * G.nz, ad = Math.abs(d), h, aer;
    var m = WKm.mix(d); h = 0;
    if (m > 0) h += m * (G.aL0 + (G.aL1 - G.aL0) * tt) * PR((d - G.yL0 - (G.yL1 - G.yL0) * tt) / (G.wL0 + (G.wL1 - G.wL0) * tt));
    if (m < 1) h += (1 - m) * (G.aR0 + (G.aR1 - G.aR0) * tt) * PR((-d - G.yR0 - (G.yR1 - G.yR0) * tt) / (G.wR0 + (G.wR1 - G.wR0) * tt));
    var hw = G.h0 + (G.h1 - G.h0) * tt; aer = ad < hw ? (G.f0 + (G.f1 - G.f0) * tt) * (1 - 0.5 * ad / hw) : 0;
    if (M.st[ci] !== M.stamp) { M.st[ci] = M.stamp; M.sH[ci] = 0; M.sA[ci] = 0; M.list[M.nL++] = ci; }
    if (Math.abs(h) > Math.abs(M.sH[ci])) M.sH[ci] = h; // 山も谷も大きい方
    if (aer > M.sA[ci]) M.sA[ci] = aer;
  }
  // 線分に沿って、横（左右の波頭の帯・真ん中の泡）を マスの 0.7 倍おきに見て、当たるマスを評価する
  //  near：この点から NR m 以内を通る所だけを見る（null なら全部）
  function raster(M, p, q, age, near) {
    var sx = q.x - p.x, sz = q.z - p.z, L = Math.hypot(sx, sz); if (L < 1e-3) return;
    var E = prep(p, q, age), c0 = E.c0, c1 = E.c1, nx = p.hz, nz = -p.hx, bands = [];
    var yL = Math.max(c0.yL, c1.yL), wL = Math.max(c0.wL, c1.wL), yR = Math.max(c0.yR, c1.yR), wR = Math.max(c0.wR, c1.wR);
    if (Math.max(c0.aL, c1.aL) > 1e-3) bands.push([Math.max(-WKm.C.MIX, Math.min(c0.yL, c1.yL) + WKm.C.IN * wL), yL + C.EC * wL]); // 内側は谷の端まで
    if (Math.max(c0.aR, c1.aR) > 1e-3) bands.push([-(yR + C.EC * wR), Math.min(WKm.C.MIX, -(Math.min(c0.yR, c1.yR) + WKm.C.IN * wR))]);
    if (Math.max(G.f0, G.f1) > 1e-3) bands.push([-E.hw, E.hw]); // 泡（年齢とともに太る）
    for (var bi = 0; bi < bands.length; bi++) for (var bj = bands.length - 1; bj > bi; bj--) if (bands[bj][0] <= bands[bi][1] && bands[bi][0] <= bands[bj][1]) { bands[bi] = [Math.min(bands[bi][0], bands[bj][0]), Math.max(bands[bi][1], bands[bj][1])]; bands.splice(bj, 1); bj = bands.length; } // 重なる帯は1本にまとめる（同じマスを何度も見ない）
    M.segN++;
    var step = C.CELL * 0.7, nt = Math.max(1, Math.ceil(L / step)), inv = 1 / C.CELL;
    for (var b = 0; b < bands.length; b++) {
      var d0 = bands[b][0], d1 = bands[b][1], nd = Math.max(1, Math.ceil((d1 - d0) / step));
      for (var i = 0; i <= nt; i++) {
        var tt = i / nt, bx = p.x + sx * tt, bz = p.z + sz * tt, j0 = 0, j1 = nd;
        if (near) { // この列（中心の線に直角）で、どれかの点から R m 以内に入る範囲だけにする
          var R = C.NR + C.CELL, e0 = 1e9, e1 = -1e9, ds = (d1 - d0) / nd;
          for (var k = 0; k < near.length; k++) { if (!near[k]) continue; var ex = near[k].x - bx, ez = near[k].z - bz, e = ex * nx + ez * nz, f2 = R * R - (ex * ex + ez * ez - e * e); if (f2 > 0) { f2 = Math.sqrt(f2); if (e - f2 < e0) e0 = e - f2; if (e + f2 > e1) e1 = e + f2; } }
          if (e0 > d1 || e1 < d0) continue; if (e0 > d0) j0 = Math.floor((e0 - d0) / ds); if (e1 < d1) j1 = Math.min(nd, Math.ceil((e1 - d0) / ds));
        }
        for (var j = j0; j <= j1; j++) {
          var d = d0 + (d1 - d0) * j / nd;
          put(M, Math.round((bx + nx * d - C.X0) * inv), Math.round((bz + nz * d - C.Z0) * inv));
        }
      }
    }
  }
  // 線分 p→q が、near（{x,z} の配列）のどれかから r m 以内にあるか（端点と長さでゆるめに見る）
  function isNear(p, q, near, r) {
    var L = Math.abs(q.x - p.x) + Math.abs(q.z - p.z) + r, L2 = L * L;
    for (var i = 0; i < near.length; i++) { if (!near[i]) continue; var dx = near[i].x - p.x, dz = near[i].z - p.z; if (dx * dx + dz * dz < L2) return true; }
    return false;
  }
  // マップを作り直す（t：今の時刻）。srcs：WK.make() の配列（全艇）。near・r：これらの点から r m 以内の波だけ作る（問い合わせるのが艇のまわりだけなら結果は同じで、計算が軽い）。null なら全部
  function build(M, srcs, t, near, r) {
    for (var u = 0; u < M.nU; u++) M.H[M.used[u]] = M.A[M.used[u]] = 0; M.nU = 0; M.nB++; M.t = t; // 前に書いたマスだけ消す
    for (var k = 0; k < srcs.length; k++) {
      var P_ = srcs[k].pts; M.stamp++; M.nL = 0;
      for (var i = 0; i + 1 < P_.length; i++) {
        var p = P_[i], age = t - p.t; if (age < C.SKIP || near && !isNear(p, P_[i + 1], near, r)) continue;
        raster(M, p, P_[i + 1], age, near);
      }
      for (var m = 0; m < M.nL; m++) { var ci = M.list[m]; if (M.sq[ci] !== M.nB) { M.sq[ci] = M.nB; M.used[M.nU++] = ci; } M.H[ci] += M.sH[ci]; if (M.sA[ci] > M.A[ci]) M.A[ci] = M.sA[ci]; } // 艇どうしは高さを足す・泡は大きい方
    }
  }
  function bil(G, M, x, z) {
    var fx = (x - C.X0) / C.CELL, fz = (z - C.Z0) / C.CELL, ix = Math.floor(fx), iz = Math.floor(fz);
    if (ix < 0 || iz < 0 || ix + 1 >= M.nx || iz + 1 >= M.nz) return 0;
    var ax = fx - ix, az = fz - iz, i0 = iz * M.nx + ix, i1 = i0 + M.nx;
    return (G[i0] * (1 - ax) + G[i0 + 1] * ax) * (1 - az) + (G[i1] * (1 - ax) + G[i1 + 1] * ax) * az;
  }
  // 強度 0〜1：高さ H0〜IH を 0〜1 に（H0 以下は 0）、泡はそのまま。大きい方
  function intensity(h, aer) { return Math.min(1, Math.max(Math.max(0, (Math.abs(h) - C.H0) / (C.IH - C.H0)), aer)); }
  // 問い合わせ：点 (x,z) の波 { h, gx, gz, aer, I }。own：自分の艇の種（新しい波は数えない）
  function query(M, srcs, x, z, t, own) {
    var e = C.CELL;
    var h = bil(M.H, M, x, z), gx = (bil(M.H, M, x + e, z) - bil(M.H, M, x - e, z)) / (2 * e), gz = (bil(M.H, M, x, z + e) - bil(M.H, M, x, z - e)) / (2 * e);
    var aer = Math.min(1, bil(M.A, M, x, z));
    // 他の艇の新しい波（マップを作ったときに SKIP 秒より新しかった種）を直接足す
    var tLim = M.t - C.SKIP;
    for (var k = 0; k < srcs.length; k++) {
      if (srcs[k] === own) continue;
      var P_ = srcs[k].pts; if (!P_.length || P_[0].t <= tLim) continue;
      var p0 = P_[0], dd = (x - p0.x) * (x - p0.x) + (z - p0.z) * (z - p0.z); if (dd > 1600) continue; // 40m より遠い（新しい波は艇の後ろ25m以内）
      var bh = 0, bgx = 0, bgz = 0, ba = 0;
      for (var i = 0; i + 1 < P_.length && P_[i].t > tLim; i++) {
        var r = seg(P_[i], P_[i + 1], t - P_[i].t, x, z); if (!r) continue;
        if (Math.abs(r.h) > Math.abs(bh)) { bh = r.h; bgx = r.gx; bgz = r.gz; }
        if (r.aer > ba) ba = r.aer;
      }
      h += bh; gx += bgx; gz += bgz; if (ba > aer) aer = ba;
    }
    return { h: h, gx: gx, gz: gz, aer: aer, I: intensity(h, aer) };
  }
  return { C: C, make: make, build: build, query: query, seg: seg, intensity: intensity };
})();
if (typeof module !== 'undefined') module.exports = WM;

;
// ==== js/barrier.js
// ===== マークの間の帯（BAR）：1M〜2Mの間に浮く、つなぎ留めた浮き。近道を止める =====
// 25回目：固い壁（艇の中心だけを見て跳ね返す）をやめた。艇体の前・中・後の3か所（PH.P.hitC）ごとに、めり込みに応じた力をかける
//  ① 強く止める：ぶつかる速さに比例する抵抗（めり込むほど効く）。跳ね返さない
//  ② 外へ押す：めり込みに比例。全開で押しても突き抜けない。艇首に当たれば艇首が外へ向くので、前に進めば離れられる
//  ③ こすれ：前へ進む速さも落ちる
// 26回目：帯は何本かの区間に分けられる（スタートの通り道を開けるため）。開いた端は丸い先端として扱い、当たった向きへ押し返す
// 29回目：マーク側の端もマークの中心に置いた丸い先端にした（マークそのものは見た目だけ）
// 画面に依存しない。W＝{ side：艇の中心がどちら側か, s：[艇体の円ごとの側] }
var BAR = (function () {
  var _H = typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./phys.js') : PH, _P = _H.P;
  var K = {
    HW: 0.3,        // 帯の半幅 [m]
    KN: 1100,       // 外へ押す力 [N/m]（全開の推力 約1370N は、めり込み約1.2mでつり合う）
    K3: 1500,       // 深いところで急に強くなる分 [N/m³]（1m を超えた分の3乗）
    WS: 0.3, WM: 0.6, WB: 2.5,   // 押す力の配分（艇尾・中央・艇首）。艇首は浮きを前から押し分けるので強く、艇尾は後ろへ流れる浮きに触れるだけなので弱い
    CN: 2200, D0: 0.4, // ぶつかる速さへの抵抗 [N/(m/s)]、全部効くめり込み [m]
    CO: 900,        // 押し出されるときの抵抗 [N/(m/s)]（跳ね返らず、ゆっくり出る）
    MU: 0.15,       // こすれの摩擦
    CT: 120         // 浮きと乱れた水の、前へ進む抵抗 [N/(m/s)]
  };
  function segAt(segs, x) { for (var k = 0; k < segs.length; k++) if (x > segs[k].a && x < segs[k].b) return true; return false; }
  // 円の中心 x が、開いた端からどれだけ外か。0＝帯の横、正負＝端の外（近いとき）、null＝届かない（マーク側の端 openA/openB なし はマークが受ける）
  function endGap(segs, x, r) {
    for (var k = 0; k < segs.length; k++) {
      var g = segs[k]; if (x > g.a && x < g.b) return 0;
      if (g.openA && x <= g.a && g.a - x < r) return x - g.a;
      if (g.openB && x >= g.b && x - g.b < r) return x - g.b;
    }
    return null;
  }
  // S に h 秒ぶんの力をかける。segs＝帯の区間 [{ a, b 端のx, openA, openB その端が開いた端か }]（course.js）。戻り値＝いちばん深いめり込み [m]（0＝触れていない）
  function push(S, W, segs, h) {
    var inX = segAt(segs, S.x); if (!inX) W.side = S.z >= 0 ? 1 : -1;
    if (Math.abs(S.z) > 4) return 0;
    var c = Math.cos(S.psi), sn = Math.sin(S.psi), deep = 0, P = _P, MY = P.m * _H.myOf(S);   // 33回目m：横の付加質量を艇の物理・艇どうしの接触と同じ決め方に（前は速くても1.8倍のまま）
    W.s = W.s || [0, 0, 0]; S.barJ = 0;
    for (var i = 0; i < P.hitC.length; i++) {
      var H = P.hitC[i], rx = P.hullC + H[0], px = S.x + c * rx, pz = S.z - sn * rx;
      var gx = endGap(segs, px, K.HW + H[1]); if (gx === null) { W.s[i] = 0; continue; }  // 帯に届かない（マークの向こう・開けた所）
      if (inX) W.s[i] = W.side; else if (!W.s[i]) W.s[i] = pz >= 0 ? 1 : -1;
      var nx = 0, n = W.s[i], pen;                                  // 法線＝(nx,n)
      if (gx) { var ds = Math.hypot(gx, pz) || 1e-6; nx = gx / ds; n = pz / ds; pen = K.HW + H[1] - ds; W.s[i] = 0; } // 開いた端：先端から放射状
      else pen = K.HW + H[1] - pz * n;
      if (pen <= 0) continue;
      deep = Math.max(deep, pen);
      S.barJ += force(S, i, H, rx, c, sn, gx ? nx : 0, n, gx ? -n : 1, gx ? nx : 0, pen, h, MY);
    }
    // 浮きと、その上で乱れた水の抵抗：艇全体の前へ進む速さを落とす（向きは変えない）
    if (deep) { var d = Math.max(0, 1 - K.CT * Math.min(1, deep / K.D0) * h / P.m); S.u *= d; }
    return deep;
  }
  // 艇体の円 i（H＝[前後の位置, 半径]、rx＝重心からの前後の位置）が、法線 (nx,n)＝壁から艇へ、めり込み pen で触れたときの h 秒ぶんの力。(tx,tz)＝こすれの向き。戻り値＝法線の撃力 [N·s]
  // 36回目：帯とスタンドで同じ計算を使う（前は push の中に書いてあった。中身は同じ）
  function force(S, i, H, rx, c, sn, nx, n, tx, tz, pen, h, MY) {
    var P = _P;
    var ry = -H[1] * n * -c + H[1] * nx * sn, rX = rx + (-H[1] * n) * -sn - H[1] * nx * c;         // 縁の点＝円の中心から法線の逆へ半径ぶん
    var pu = S.u - S.r * ry, pv = S.v + S.r * rX, vx = pu * c - pv * sn, vz = -pu * sn - pv * c, vn = vz * n + vx * nx, vt = vx * tx + vz * tz;
    var wet = Math.min(1, pen / K.D0), over = Math.max(0, pen - 1);
    var F = K.KN * (i === 0 ? K.WS : i === 1 ? K.WM : K.WB) * pen + K.K3 * over * over * over, iN = inv(nx, n), iT = inv(tx, tz);
    var J = F * h + (vn < 0 ? Math.min(K.CN * wet * h, 0.5 / iN) : Math.min(K.CO * wet * h, 0.5 / iN)) * -vn;
    J = Math.max(0, J);
    var Jt = Math.min(K.MU * J, 0.5 * Math.abs(vt) / iT) * -Math.sign(vt);
    var Jx = Jt * tx + J * nx, Jz = J * n + Jt * tz, bx = Jx * c - Jz * sn, by = -Jx * sn - Jz * c;
    S.u += bx / P.m; S.v += by / (MY); S.r += (rX * by - ry * bx) / (P.I * P.iK);
    return J;
    function inv(ux, uz) { var bx = ux * c - uz * sn, by = -ux * sn - uz * c, k = rX * by - ry * bx; return bx * bx / P.m + by * by / (MY) + k * k / (P.I * P.iK); }
  }
  // 36回目：スタンドの壁（z＝z0 より向こうへ行けない。法線は −z）。小回り防止ブイ・帯と同じ力のかけ方（めり込みで押す・ぶつかる速さに抵抗・跳ね返さない・こすれ）
  //  前は重心が z0 を越えると1コマごとに 前速×0.5・横速×0.3 で、浅い角度でもほぼ一瞬で止まっていた。戻り値＝いちばん深いめり込み [m]。S.stJ＝このコマの撃力
  function stand(S, z0, h, tl) {   // tl＝壁の傾き（1mあたり。z0 は艇の重心の x での面）
    S.stJ = 0; S.stD = 0; if (S.z < z0 - 4) return 0;
    var c = Math.cos(S.psi), sn = Math.sin(S.psi), deep = 0, P = _P, MY = P.m * _H.myOf(S), q = tl ? 1 / Math.sqrt(1 + tl * tl) : 1, nx = tl ? -tl * q : 0;
    for (var i = 0; i < P.hitC.length; i++) {
      var H = P.hitC[i], rx = P.hullC + H[0], pz = S.z - sn * rx, pen = H[1] - (tl ? (z0 - tl * c * rx - pz) * q : z0 - pz);
      if (pen <= 0) continue;
      deep = Math.max(deep, pen);
      S.stJ += force(S, i, H, rx, c, sn, nx, -q, q, nx, pen, h, MY);
    }
    if (deep) { var d = Math.max(0, 1 - K.CT * Math.min(1, deep / K.D0) * h / P.m); S.u *= d; }
    S.stD = deep; return deep;
  }
  return { K: K, push: push, stand: stand };
})();
if (typeof module !== 'undefined') module.exports = BAR;

;
// ==== js/course.js
// ===== コース（CRS）：マークの位置・帯・スタンド・スタートの線と、艇との当たり =====
// 画面に依存しない単独のモジュール（node でも require できる）。長さは m、座標は x＝1M側が+、z＝スタンド側が+
var CRS = (function () {
  var M1 = { x: 150, z: 0 }, M2 = { x: -150, z: 0 };
  var _B = typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./barrier.js') : BAR;
  var WALL_HALF = _B.K.HW;                      // 1M〜2Mの帯の半幅
  // 帯の開けた所（26回目）：ピットを出た艇が、スタンド側から向こう側へ、小回り防止ブイを左に見て回るための通り道
  //  現実の位置：小回り防止ブイ＝2Mの20m内側、標識ポールは2Mとスタートラインの間（ラインの100・80・45・5m手前）→ ブイと100mポールの間 40m
  var BUOY_X = M2.x + 20, POLE_X = M1.x - 140 - 100;
  // 29回目：マークは見た目だけ。帯をマークの中心まで延ばし、先端（丸い端）の当たりもほかの所と同じ柔らかさにする
  var SEGS = [{ a: M2.x, b: BUOY_X, openA: true, openB: true }, { a: POLE_X, b: M1.x, openA: true, openB: true }];
  var STAND_Z = 66;                             // スタンド側の限度
  var START = { x: -70, z: 25, psi: 0 };        // 1艇だけのときのスタート位置
  var LINE_Z1 = 10, LINE_GAP = 5;               // （37回目まで）横一直線に並べるとき：1号艇の z と間隔（4号艇＝25）
  // 121回目（ユーザー決定 2026-12-27）：横の間隔は、助走の間に、先に前にいる艇の引き波（高さ1cm以上）が届かない幅の比で決める（計算は 検証/wkh.js）
  //  起こす位置の差が5〜8m（スローどうし・ダッシュどうし）なら約2.6m、25m以上（スローとダッシュの間）なら約5.2m ＝ 1：2。6艇の幅22m（38回目に福岡の映像から）に割り付けて 3.67m・7.33m
  var LANE_Z = [0, 10, 13.67, 17.33, 24.67, 28.33, 32];
  var LINE_X = M1.x - 140;                      // スタート・ゴールライン（1Mの140m手前。年間版と同じ）
  // 場の形（変形コース）：マークどうしを結ぶ線を x 軸のまま動かさず、スタンドとスタートラインの側を傾ける
  //  tilt＝スタンドの傾き（1mあたり。正＝1Mがスタンドへ寄る「1マークの振り」）、stand＝1Mの横のスタンドまで [m]、lane＝スタートの並びを外へずらす量 [m]
  //  全部0・66m なら前とまったく同じ
  //  bank＝1Mの横の向こう岸まで [m]（絵だけ。向こう岸との当たりはまだない）
  var V = { name: '', tilt: 0, stand: STAND_Z, lane: 0, bank: 92, bend: 0 };
  function setVenue(o) { V.name = o && o.name || ''; V.tilt = o && o.tilt || 0; V.stand = o && o.stand || STAND_Z; V.lane = o && o.lane || 0; V.bank = o && o.bank || 92; V.bend = o && o.bend || 0; }
  //  bend＝マークの間の帯が、スタートラインの所で向こう岸の側へ折れている量 [m]（戸田の公式の水面図：バック側 43・52.5・70.5m）。midZ＝その x での帯の z
  function midZ(x) { return V.bend && x > M2.x && x < M1.x ? -V.bend * (x < LINE_X ? (x - M2.x) / (LINE_X - M2.x) : (M1.x - x) / (M1.x - LINE_X)) : 0; }
  function midPts(g) { return V.bend && g.a < LINE_X && g.b > LINE_X ? [g.a, LINE_X, g.b] : [g.a, g.b]; }   // 帯の区間 g の折れ点（絵のため）
  function standZ(x) { return V.stand + V.tilt * (M1.x - x); }                 // その x でのスタンド側の限度
  function bankZ(x) { return V.tilt * (M1.x - x) - V.bank; }                   // 向こう岸（スタンドに平行）
  function lineX(z) { return LINE_X + V.tilt * z; }                            // スタート・ゴールライン（スタンドに直角）
  // 助走の向き（進み1mあたりに内へ寄る量。0＝マークどうしを結ぶ線に平行、tilt＝スタンドに平行）。zIn＝同じ組（スロー・ダッシュ）のいちばん内の艇の z
  //  スタンドに平行に走っても1Mの外 CLR m を通れる組はまっすぐ。通れない組は、1Mの外を通る向きへ斜めに走る（戸田の公式の解説：4コースはまっすぐ、インは斜めに走る）
  var CLR = 10;
  function headOf(zIn) { return V.tilt; }
  function zLine(x, z, hs) { return V.tilt ? (z - hs * (LINE_X - x)) / (1 + V.tilt * hs) : z; }   // 向き hs のまま進むと、ラインを越えるときの z
  function lineZ(fr) { var z = LANE_Z[fr] != null ? LANE_Z[fr] : LINE_Z1 + (fr - 1) * LINE_GAP; return V.lane ? z + V.lane : z; }
  // 1M〜2Mの間の帯（25回目：固い壁をやめ、力のかけ方は barrier.js）。戻り値＝触れたか。S.bar＝めり込み [m]（自動運転が見る）
  // 折れのある場：ラインを z0 で越えた艇が、1マークの手前でねらう横位置。ラインの所の並びのずれ（lane）を戻して、マークからの間隔を今までのコースと同じにする。スタンドが近い場は、6コースが壁から EDGE m 空くように、3・4コースの間の広いすき間だけを縮める（隣との間は、並んで走れる 3.67m のまま）
  var EDGE = 8;
  function m1Z(z0, co) { return Math.min(z0 - V.lane, V.stand - EDGE - (6 - Math.min(6, co)) * (LANE_Z[2] - LANE_Z[1])); }
  // 折れた帯が、直線の側へ張り出している場（bend<0 のホーム側）：自動運転は、帯に沿って曲げた座標で走る線を決める（autopilot.js の step）。
  //  warp＝その x で直線を外へずらす量 [m]。マークを回り終えた所では 0。1マークまでは帯と同じ傾きのまま（途中で傾きをやめると、手前で右へ切り返してから回ることになり、転覆が増える）。折れ点は前後 45m、始まりは 10m でなめらかに。slope は進み x 1m あたりの変化
  var WP = { z: 0, k: 0 };
  function warp(x, dir) {
    WP.z = WP.k = 0; if (!(V.bend < 0 && dir > 0)) return WP;   // 今の2場では、張り出すのは蒼天のホーム側だけ（薄暮のバック側は 5.2m なので、そのままで触れない）
    var a = -140, b = M1.x; if (x <= a || x >= b) return WP;
    var p = -V.bend, ka = p / (LINE_X - a - 5), kb = -p / (b - LINE_X), t = x - LINE_X, R = 45;
    if (t <= -R) { var e = x - a, q = 10; if (e < q) { WP.k = ka * e / q; WP.z = ka * e * e / (2 * q); } else { WP.k = ka; WP.z = ka * (e - q / 2); } } else if (t >= R) { WP.k = kb; WP.z = kb * (x - b); }
    else { WP.k = ka + (kb - ka) * (t + R) / (2 * R); WP.z = p + ka * t + (kb - ka) * (t + R) * (t + R) / (4 * R); }
    return WP;
  }
  function hitWall(S, W, h) { var m = V.bend ? midZ(S.x) : 0; if (m) S.z -= m; S.bar = _B.push(S, W, SEGS, h); if (m) S.z += m; return S.bar > 0; }
  // 触れている所がマークの根元（中心から艇の長さ以内）か
  function nearMark(S) { return Math.min(Math.hypot(S.x - M1.x, S.z - M1.z), Math.hypot(S.x - M2.x, S.z - M2.z)) < 3; }
  // 36回目：スタンドの壁も、小回り防止ブイ・帯と同じ力のかけ方（barrier.js の stand）。壁の面＝STAND_Z＋STAND_R（前は重心を STAND_Z で止めていたので、艇体の縁はおよそそこまで届いていた）
  var STAND_R = 0.66;
  function hitStand(S, h) { return _B.stand(S, standZ(S.x) + STAND_R, h, V.tilt); }
  // コースに沿った向き：直線は x 軸、ターンはマークを中心にした円（race.js の進みの数え方と同じ）。t＝進む向き、n＝外向き、r＝マークからの距離（直線は0）。同じ入れ物を使い回す
  var F = { tx: 1, tz: 0, nx: 0, nz: 1, r: 0 };
  function along(x, z) {
    var m = x > M1.x ? M1 : x < M2.x ? M2 : null, nx = 0, nz = z >= 0 ? 1 : -1, r = 0;
    if (m) { var dx = x - m.x, dz = z - m.z; r = Math.hypot(dx, dz) || 1; nx = dx / r; nz = dz / r; }
    F.nx = nx; F.nz = nz; F.tx = nz; F.tz = -nx; F.r = r; return F;
  }
  // 1周の長さ [m]（マークを半径 R0 で回るとして）と、コース上の進みの差を −半周〜半周 に直す計算
  var R0 = 12, LEN = 2 * (M1.x - M2.x) + 2 * Math.PI * R0;
  function lapWrap(d) { return d - LEN * Math.round(d / LEN); }
  return { M1: M1, M2: M2, WALL_HALF: WALL_HALF, SEGS: SEGS, BUOY_X: BUOY_X, POLE_X: POLE_X, START: START, LINE_X: LINE_X, STAND_Z: STAND_Z, V: V, setVenue: setVenue, standZ: standZ, bankZ: bankZ, lineX: lineX, midZ: midZ, warp: warp, m1Z: m1Z, midPts: midPts, zLine: zLine, headOf: headOf, lineZ: lineZ, hitWall: hitWall, nearMark: nearMark, hitStand: hitStand, along: along, R0: R0, LEN: LEN, lapWrap: lapWrap };
})();
if (typeof module !== 'undefined') module.exports = CRS;

;
// ==== js/lure.js
// ===== つられて出る（LURE。ユーザーの依頼 2026-12-29） =====
// 外の艇が先に起こして前へ出てきそうだと、まくられまいとして、自分のタイミングより早く起こすことがある（フライングになることもある）
// 仕組み：外の艇（すぐ外と、その外）が全開のままならラインに着く時刻を見て、それが自分の狙いより SEE 秒以上早ければ、狙いをその艇に合わせ直す。あせる分だけ、さらに早くなる
// 起きるかどうかはレースごと・艇ごとに1回だけ決める。画面に依存しない
var LURE = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null;
  var K = {
    P: function (pers) { return Math.cbrt(100 * Math.max(0, Math.min(1, pers))) / 100; },   // つられる確率：性格（0〜100）の立方根をそのまま%に（ユーザー決定 2026-12-29）。100で4.6%、50で3.7%、20で2.7%、0で0%
    OV: 0.1,         // あせって余分に早くなる幅の最大 [s]
    SEE: 0.03,       // 外の艇がこれだけ早そうなら気になる [s]
    EYE: 0.4,        // 外の艇が起こしてから、それに気づくまで [s]
    N: 2,            // 何艇外まで気にするか
    HOLD: 0.6        // プレイヤー：つられて握ってしまい、自分で戻せるまで [s]
  };
  // b.sg に、このレースのくじ（lr）と、あせる幅（lo）を置く。r1・r2＝0〜1の乱数
  function put(g, r1, r2) { g.lr = r1; g.lo = K.OV * r2; }
  function on(g, pers) { return g.lr != null && g.lr < K.P(pers); }   // 場面が来たら、つられるか
  // 艇 b の、いまの狙いのST。aim＝もともとの狙い。L＝コース順の全艇、eta(c)＝艇 c が全開のままラインに着く時刻（大時計の秒）
  function aim(b, aim0, t, L, eta) {
    var g = b.sg, i, k, c, a = aim0; i = L.indexOf(b);
    for (k = i + 1; k < L.length && k <= i + K.N; k++) { c = L[k]; if (!c.sg || c.sg.over || c.sg.oko == null || t - c.sg.oko < K.EYE) continue; var e = eta(c); if (e < aim0 - K.SEE) a = Math.min(a, e - g.lo); }
    return a;
  }
  return { K: K, put: put, on: on, aim: aim };
})();
if (typeof module !== 'undefined') module.exports = LURE;

;
// ==== js/start.js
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

;
// ==== js/dial.js
// ===== 大時計の見た目（DIAL） =====
// 139回目（ユーザーの依頼）：本物の大時計（発走信号用時計）の見た目を描き起こした。黒い文字盤・1秒ごとのオレンジの三角の目盛り・白い数字・オレンジの12秒針・白く細い60秒針
//   見た写真：公式サイトの用語辞典「大時計」・LEVEL.1 のスタートの写真（福岡）・Wikimedia Commons の桐生（2010年）
// 86・91回目（ユーザー決定）：デジタルの秒を出さず、0〜1秒（スタート有効）を黄色に、数字は10と5と0だけ。難しすぎたら SIMPLE を false に（全部の数字とデジタルの秒が出て、黄色は消える）。本物には黄色と0の数字はない
// 使うのは start_ui.js（画面の大時計）・clock_draw.js（コースに立つ大時計）・top_hud.js（2D版の画面の大時計）・top_water.js（真上の画の岸の大時計）。どれも同じ絵で、針の角度だけを毎コマ変える
var DIAL = (function () {
  var K = { SIMPLE: true, NUM: [10, 5, 0], FACE: '#0b0e11', RIM: '#262c31', MARK: '#ffa726', HAND: '#ff9a14', NUMC: '#ffffff', W0: -60, W1: -15 };   // W0〜W1：60秒針が見えている時間 [s]。本物は、残り15秒で遮蔽板の後ろに隠れる
  function digital() { return !K.SIMPLE; }                              // デジタルの秒を出すか
  function num(s) { return !K.SIMPLE || K.NUM.indexOf(s) >= 0; }        // 「s 秒前」の数字を書くか
  // 文字盤（動かない所）。中心が原点、半径 100 の大きさで描く。a＝地の濃さ
  function plate(c, a) {
    var i, w, l; c.fillStyle = K.RIM; c.globalAlpha = a; c.beginPath(); c.arc(0, 0, 100, 0, 7); c.fill(); c.fillStyle = K.FACE; c.beginPath(); c.arc(0, 0, 96, 0, 7); c.fill(); c.globalAlpha = 1;
    c.strokeStyle = 'rgba(150,165,175,.35)'; c.lineWidth = 1.2; c.beginPath(); c.arc(0, 0, 76, -1.4, 1.75); c.stroke();   // 右側の段差（左は60秒針を隠す遮蔽板と同じ高さ）
    if (K.SIMPLE) { c.fillStyle = 'rgba(255,214,10,.92)'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 75, -Math.PI / 2, -Math.PI / 3); c.fill(); }   // 0〜1秒
    for (i = 0; i < 12; i++) { w = i ? 7 : 9.5; l = i ? 15 : 21; c.save(); c.rotate(i * Math.PI / 6); c.fillStyle = K.MARK; c.beginPath(); c.moveTo(-w, -95); c.lineTo(w, -95); c.lineTo(0, -95 + l); c.fill(); c.restore(); }
    c.fillStyle = K.NUMC; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 27px "Arial Narrow","Helvetica Neue",Arial,sans-serif';
    for (i = 0; i < 12; i++) { var s = i ? 12 - i : 0; if (!num(s)) continue; c.save(); c.translate(Math.sin(i * Math.PI / 6) * 60, -Math.cos(i * Math.PI / 6) * 60); c.scale(0.86, 1); if (!i && K.SIMPLE) { c.lineWidth = 5; c.strokeStyle = K.FACE; c.strokeText(s, 0, 0); } c.fillText(s, 0, 0); c.restore(); }
  }
  function needle(c, a, w, l, col, tail) { c.save(); c.rotate(a); c.beginPath(); c.moveTo(-w, tail); c.lineTo(-w, 0); c.lineTo(-w * 0.28, -l); c.lineTo(w * 0.28, -l); c.lineTo(w, 0); c.lineTo(w, tail); c.closePath(); c.fillStyle = col; c.strokeStyle = K.FACE; c.lineWidth = 5; c.lineJoin = 'round'; c.stroke(); c.fill(); c.restore(); }
  // 針の角度 [rad]。t＝大時計の秒（0秒前は負。null は動いていない）。12秒で1周・60秒で1周、どちらも真上が0秒
  function ang(t) { return t == null ? 0 : t / 6 * Math.PI; }
  function ang60(t) { return t == null || t <= K.W0 ? 0 : t < K.W1 ? t / 30 * Math.PI : null; }   // null＝隠れている
  function hands(c, t, dim) {
    var b = ang60(t); if (b != null) needle(c, b, 2.4, 74, '#fff', 0);
    c.globalAlpha = dim ? 0.42 : 1; needle(c, ang(t), 7.5, 78, K.HAND, 9); c.globalAlpha = 1;
    c.fillStyle = K.HAND; c.beginPath(); c.arc(0, 0, 8, 0, 7); c.fill(); c.fillStyle = '#7a4a08'; c.beginPath(); c.arc(0, 0, 2.6, 0, 7); c.fill();
  }
  // 文字盤は大きさごとに1回だけ描いて使い回す
  var kept = {};
  function face(px, a) { var k = px + '_' + (a || 1) + K.SIMPLE; if (kept[k]) return kept[k]; var v = document.createElement('canvas'), c; v.width = v.height = px; c = v.getContext('2d'); c.translate(px / 2, px / 2); c.scale(px / 200, px / 200); plate(c, a || 1); return (kept[k] = v); }
  // c の原点を中心に、半径 r で大時計を描く。o＝{ px 文字盤の細かさ, a 地の濃さ, dim 針を薄く }
  function draw(c, r, t, o) { c.save(); c.scale(r / 100, r / 100); c.drawImage(face(o && o.px || 256, o && o.a), -100, -100, 200, 200); hands(c, t, o && o.dim); if (digital() && t != null) { c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 24px sans-serif'; c.fillText(Math.max(0, -t).toFixed(1), 0, 34); } c.restore(); }
  return { K: K, digital: digital, num: num, ang: ang, ang60: ang60, face: face, draw: draw };
})();
if (typeof module !== 'undefined') module.exports = DIAL;

;
// ==== js/cruise.js
// ===== ゴール後の流し方（CRZ）：ゴールした瞬間に急に切らず、今の線のまま次のマークへ向かう（33回目g） =====
// 画面に依存しない単独のモジュール（node・Worker でも動く）。world.js から begin（ゴールの瞬間）・shape（毎コマ、自動運転の出力を整える）を呼ぶ
//  前は、ゴールと同時に最後の直線の固定（A.fin）が外れて自動運転が線を選び直し、76km/h でモーターを9°切って艇が32°傾いていた
var CRZ = (function () {
  var D = Math.PI / 180;
  var K = {
    LIM: 1.5,      // ゴールした直線で使うモーター角の上限 [°]（76km/h の9°で32°傾く）
    RATE: 2,       // 上限の中で切りを変える速さ [°/s]（手動のハンドルから引き継いだ所から動かす）
    BACK: 10,      // ゴールの瞬間に切っていたハンドルを、上限まで戻す速さ [°/s]
    U: 10,         // これより遅いとき・向きが A_OK° 以上ずれているとき（スピンのあとなど）は自動運転にまかせる [m/s]
    A_OK: 20,
    AV_T: 1.5, AV_D: 3.5, AV_F: 1.5, AV_THR: 0.2, AV_SIDE: 4, AV_SLEV: 0.6, // 36回目b：流している艇どうしで当たらない。AV_T 秒先までに中心どうしが AV_D m より近づくなら、前の相手には緩め（レバー AV_THR）、横の相手からは AV_SIDE° 離れる（レバー AV_SLEV まで）
    T: 3, LEV: 0.85 // この秒数は全開のまま（後ろの艇のゴールをじゃましない）。その後、直線のレバーをここまで落とす（ターンで落とすと小さく回りすぎてマークに当たる）
  };
  var clamp = (typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./util.js') : UTL).clamp;
  // ゴールの瞬間：次のマークまで今の線に固定する（A.fin＝コースを変えない）
  function begin(b) {
    var A = b.A, S = b.S, d = S.z * (A.next === 0 ? 1 : -1);
    A.fin = true; A.finD = A.hold = d; A.ep = null; A.adj = null; A.ei = 0; b.crK = A.k; b.crD = S.delta;
  }
  // 自動運転の出力 thr・delta[rad] を整えて返す。t＝ゴールからの秒数、all＝全艇の状態（36回目b：当たらないように）
  function shape(b, t, thr, delta, h, out, all) {
    var A = b.A, S = b.S, st = A.mode !== 'turn';
    if (b.crK != null && (A.k !== b.crK || !st)) { A.fin = false; b.crK = null; } // 回り始めたら、ふだんの走り
    if (b.crK != null) {
      var dir = A.next === 0 ? 1 : -1, off = Math.cos(S.psi) * dir < Math.cos(K.A_OK * D) || S.u < K.U || A.rcv || A.wkC;
      if (off) b.crD = delta;
      else { var q = (Math.abs(b.crD) > K.LIM * D ? K.BACK : K.RATE) * D * h; b.crD += clamp(clamp(delta, -K.LIM * D, K.LIM * D) - b.crD, -q, q); delta = b.crD; }
    }
    out.thr = t > K.T && st ? Math.min(thr, K.LEV) : thr; out.delta = delta;
    if (all) avoid(S, all, out);
    return out;
  }
  // 36回目b：ゴール後に艇どうしが当たらないように。前にいる艇（相手が AV_F m より前）には緩める、横に並ぶ艇からは離れる。後ろの艇は相手がよける
  function avoid(S, all, out) {
    var c = Math.cos(S.psi), sn = Math.sin(S.psi), vx = S.u * c - S.v * sn, vz = -S.u * sn - S.v * c;
    for (var i = 0; i < all.length; i++) {
      var O = all[i]; if (!O || O === S || O.cap) continue;   // 転覆した艇は wreck.js がよける
      var dx = O.x - S.x, dz = O.z - S.z; if (dx * dx + dz * dz > 900) continue;
      var oc = Math.cos(O.psi), os = Math.sin(O.psi), wx = O.u * oc - O.v * os - vx, wz = -O.u * os - O.v * oc - vz, w2 = wx * wx + wz * wz;
      var tm = w2 > 1e-6 ? clamp(-(dx * wx + dz * wz) / w2, 0, K.AV_T) : 0, mx = dx + wx * tm, mz = dz + wz * tm;
      if (mx * mx + mz * mz > K.AV_D * K.AV_D) continue;
      var f = dx * c - dz * sn, l = -dx * sn - dz * c;
      if (f < -K.AV_F) continue;
      if (f > K.AV_F) out.thr = Math.min(out.thr, K.AV_THR);
      else { out.thr = Math.min(out.thr, Math.max(K.AV_SLEV, 0)); out.delta += (l > 0 ? -1 : 1) * K.AV_SIDE * D; }
    }
  }
  return { K: K, begin: begin, shape: shape };
})();
if (typeof module !== 'undefined') module.exports = CRZ;

;
// ==== js/near_calc.js
// ===== 近づいてくる艇の先読み（NRC） 33回目p =====
// 画面に依存しない単独のモジュール（node でも require できる）。2艇が今の速さと回り方（円弧）のまま進んだとき、何秒後にどこまで近づくかを出す
//  前はマークを「すき間6m以内」だけで出していて、旋回中に内の後ろから速い艇が来ると、出てから約1秒で当たっていた
var NRC = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, _PH = rq ? rq('./phys.js') : PH;
  var K = {
    T: 2.6, DT: 0.1,        // 先読みの長さ・刻み [s]
    FAR: 24,                // これより離れた艇は先読みしない [m]
    G_ON: 1.5, G_OFF: 2.2,  // 先読みで、すき間がこれ未満になるなら出す／出したあとはこれを超えるまで消さない [m]
    HOLD: 0.5               // 出したら少なくともこの時間は出しておく [s]（ちらつき防止。near_draw.js）
  };
  // t 秒後の位置（前速・横速・回頭を保つ）
  function arc(S, t, o) {
    var a = S.r * t, s1, c1; if (Math.abs(a) < 1e-4) { s1 = t; c1 = 0; } else { s1 = Math.sin(a) / S.r; c1 = (1 - Math.cos(a)) / S.r; }
    var f = S.u * s1 - S.v * c1, l = S.u * c1 + S.v * s1, c = Math.cos(S.psi), n = Math.sin(S.psi);
    o.x = S.x + f * c - l * n; o.z = S.z - f * n - l * c; o.psi = S.psi + a; return o;
  }
  // 艇体どうしのすき間 [m]（当たりの計算と同じ3つの円。負＝重なり）
  function gap(a, b) {
    var H = _PH.P.hitC, h0 = _PH.P.hullC, ca = Math.cos(a.psi), na = Math.sin(a.psi), cb = Math.cos(b.psi), nb = Math.sin(b.psi), g = 1e9;
    for (var i = 0; i < H.length; i++) for (var j = 0; j < H.length; j++) {
      var xa = h0 + H[i][0], xb = h0 + H[j][0];
      g = Math.min(g, Math.hypot(a.x + ca * xa - b.x - cb * xb, a.z - na * xa - b.z + nb * xb) - H[i][1] - H[j][1]);
    }
    return g;
  }
  var A = {}, B = {}, R = { t: 0, g: 0, now: 0 };
  // S から見た O：now＝今のすき間、g＝先読みの最小のすき間、t＝すき間が lim を切るまでの秒数（切らなければ Infinity）
  function look(S, O, lim) {
    R.now = R.g = gap(S, O); R.t = R.now < lim ? 0 : Infinity;
    if (Math.hypot(S.x - O.x, S.z - O.z) > K.FAR) return R;
    for (var t = K.DT; t <= K.T + 1e-6; t += K.DT) { var g = gap(arc(S, t, A), arc(O, t, B)); if (g < R.g) R.g = g; if (g < lim && R.t === Infinity) { R.t = t; break; } }
    return R;
  }
  return { K: K, arc: arc, gap: gap, look: look };
})();
if (typeof module !== 'undefined') module.exports = NRC;

;
// ==== js/turn_calc.js
// ===== 旋回の向きガイドの計算（TGD） 33回目t =====
// 画面に依存しない単独のモジュール（node でも読める）。走りには手を出さない。描くのは turn_draw.js
//  ・次の直線の向き tgt：1マークのまわり・向こう側の直線なら 2M へ（180°）、2マークのまわり・スタンド側の直線なら 1M へ（0°）
//  ・rem：艇首から次の直線の向きまでの残り（左＋）。pre：いまハンドルを戻したら、艇首からさらに回る角度（左＋）＝物理を先へ走らせて求める
var TGD = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null;
  var _PH = rq ? rq('./phys.js') : PH, D = Math.PI / 180;
  var K = {
    X: 100,                  // |x| がこれより外＝マークのまわり [m]
    R_ON: 12, A_ON: 25,      // 出す：マークのまわりで、左へこれ以上の速さで回り [°/s]、残りがこれ以上 [°]
    A_LOST: 70,              // 出す：直線なのに、向きがこれ以上ずれている（逆走・回りすぎ）[°]
    A_OFF: 10, R_OFF: 12, T_OFF: 0.6, // 消す：残りも回頭もこれ未満の状態が T_OFF 秒続いた（直線に出たあとは、残りが A_ON 未満でよい）
    A_IN: 150, R_IN: 6,      // 消す：まだ回り始めていない（マークの手前で少し切って戻しただけ）
    EV: 0.1, T: 1.2,         // 先読みの間隔・先読みする時間 [s]
    REACT: 0.2, OK: 6        // 「戻す」を出す：反応の時間 [s]・向きのゆとり [°]
  };
  var wrap = (rq ? rq('./util.js') : UTL).wrapTan;
  function target(S) { return S.x > K.X ? Math.PI : S.x < -K.X ? 0 : S.z < 0 ? Math.PI : 0; }
  // いまハンドルを中央へ戻した（レバーはそのまま）ときに、T 秒でさらに回る角度
  var io = { thr: 0, delta: 0, wv: null };
  function settle(S, thr) { var g = {}; for (var k in S) if (typeof S[k] === 'number') g[k] = S[k]; io.thr = thr; for (var n = 0; n < 120 * K.T; n++) _PH.step(g, io, 1 / 120); return g.psi - S.psi; }
  function make() { return { on: false, ev: 0, off: 0, tgt: 0, rem: 0, pre: 0, go: false, done: false }; }
  // 毎コマ。g＝make() の状態、S＝艇、thr＝レバー、cut＝ハンドルを切っているか
  function step(g, S, thr, cut, dt) {
    var r = S.r / D; g.tgt = target(S); g.rem = wrap(g.tgt - S.psi); var a = g.rem / D, b = Math.abs(a);
    if (!g.on) {
      if (Math.abs(S.x) > K.X ? r > K.R_ON && b > K.A_ON : b > K.A_LOST) { g.on = true; g.off = g.ev = 0; } else return g;
    }
    g.done = b < K.A_OFF && Math.abs(r) < K.R_OFF;
    g.off = g.done || Math.abs(S.x) <= K.X && b < K.A_ON && Math.abs(r) < K.R_OFF || Math.abs(S.x) > K.X && b > K.A_IN && Math.abs(r) < K.R_IN ? g.off + dt : 0;
    if (g.off > K.T_OFF) { g.on = g.go = false; return g; }
    g.ev -= dt; if (g.ev <= 0) { g.ev = K.EV; g.pre = settle(S, thr); }
    var left = (g.rem - g.pre) / D;                                        // 戻したあとに残る角度
    g.go = cut && r > 0 && b < 120 && left < Math.max(K.OK, r * K.REACT);  // もう戻してよい（回りすぎも含む）
    return g;
  }
  return { K: K, make: make, step: step, target: target };
})();
if (typeof module !== 'undefined') module.exports = TGD;

;
// ==== js/foul.js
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

;
// ==== js/resist.js
// ===== 当てられたときの抵抗（RES） 36回目・ユーザー決定「抵抗することで好転しそうなら抵抗する」 =====
// 画面に依存しない単独のモジュール（node・Worker でも動く）。world.js が自動運転の艇の操作を決めたあとに呼ぶ。手動の艇には何もしない
//  当てられている間（相手のほうが強く寄ってきている）、DT 秒ごとに次を T 秒先まで物理で走らせて比べ、いちばん得なものを選ぶ
//   ・そのまま（自動運転が決めた操作＝譲る・よける・当て舵を含む）
//   ・抵抗：レバー全開で、モーターを相手の側へ STK° 足して押し返す（STK の数だけ候補）
//  得の測り方：T 秒で進んだ距離（コースに沿って）＋ T 秒後の速さ×VW 秒。自分が壁に入る・相手を壁へ押しつける（③の反則になる）は大きく引く
//  90回目：ターン中の進みは、マークを回った角度で測る（大回りした分は進みにしない）。速さも、コースに沿った分だけ数える。前は大回りしても得に見え、外の艇を押し返したまま壁まで一緒に行っていた。先読みも1→2秒（刻みを倍にして計算の量は同じ）
//  先の読みでは、相手は今の操作のまま。艇どうしの接触・帯・マーク・スタンドの当たりは本番と同じ計算。引き波は入れない
var RES = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null;
  var _PH = rq ? rq('./phys.js') : PH, _C = rq ? rq('./course.js') : CRS, D = Math.PI / 180;
  var K = {
    ON: 1,
    T: 2.0, DT: 0.2, H: 1 / 30,   // 先読みの長さ・決め直す間隔 [s]・先読みの刻み [s]
    HOLD: 0.3,                    // 最後の接触からこの秒数のうちは「当てられている」とみなす [s]
    V: 0.3,                       // 相手のほうがこれだけ速く寄ってきていたら「当てられた」[m/s]
    STK: [8, 16],                 // 抵抗：相手の側へ足すモーター角 [°]
    VW: 1.0,                      // T 秒後の速さの重み [s]
    WD: 0.15, WALL: 6, FOUL: 12   // 壁に入ったとみなす深さ [m]・自分が壁に入ったときに引く量 [m]・相手を壁へ押しつけたときに引く量 [m]
  };
  var UT = rq ? rq('./util.js') : UTL, velX = UT.velX, velZ = UT.velZ, copy = UT.copyNum, wclone = UT.copyWall;
  function tang(x, z) { var f = _C.along(x, z); return [f.tx, f.tz, f.r]; }   // コースに沿って進む向きと、マークからの距離（直線は0）
  function deep(S) { return Math.max(S.bar || 0, S.stD || 0); }
  // 自分 b・相手 o を、それぞれ ib・io の操作のまま T 秒走らせる
  function run(b, o, ib, io) {
    var a = copy(b.S), c = copy(o.S), wa = wclone(b.wall), wc = wclone(o.wall), h = K.H, p = 0, R0 = tang(b.S.x, b.S.z)[2], tg, kr = 1, da = 0, dc = 0;
    for (var t = 0; t < K.T - 1e-9; t += h) {
      _PH.step(a, ib, h); _PH.step(c, io, h);
      _C.hitWall(a, wa, h); _C.hitStand(a, h); _C.hitWall(c, wc, h); _C.hitStand(c, h);
      _PH.collide(a, c);
      tg = tang(a.x, a.z); kr = tg[2] ? Math.min(1.5, (R0 || Math.max(12, tg[2])) / Math.max(4, tg[2])) : 1; p += (velX(a) * tg[0] + velZ(a) * tg[1]) * kr * h;
      da = Math.max(da, deep(a)); dc = Math.max(dc, deep(c));
    }
    return { v: p + K.VW * (velX(a) * tg[0] + velZ(a) * tg[1]) * kr, da: da, dc: dc };
  }
  // 相手が寄ってきているか（1＝相手のほうが強く寄ってきた）
  function pressedBy(S, O) {
    var dx = O.x - S.x, dz = O.z - S.z, d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d;
    return -(velX(O) * nx + velZ(O) * nz) - (velX(S) * nx + velZ(S) * nz) > K.V;
  }
  // b の操作（thr・delta）を受け取り、抵抗するなら変えて返す。しないなら null
  function decide(w, b, thr, delta) {
    var S = b.S, o = S.ctB;
    if (!K.ON || !o || !(w.t - S.ctT < K.HOLD && w.t >= S.ctT) || o.cr != null || o.rt) { b.rs = null; return null; }
    var q = b.rs;
    if (q && q.o === o && w.t - q.t < K.DT && w.t >= q.t) { if (q.k) b.rsRow = Math.max(b.rsRow || 0, q.k); return q.k ? { thr: 1, delta: lim(delta + q.add) } : null; }
    if (!(q && q.o === o && q.k) && !pressedBy(S, o.S)) { b.rs = null; return null; }   // 抵抗を始めるのは当てられたときだけ。始めたら同じ相手のうちは比べ続ける
    var io = { thr: o.inT || 0, delta: o.inD || 0, wv: null };
    var l = -(o.S.x - S.x) * Math.sin(S.psi) - (o.S.z - S.z) * Math.cos(S.psi), side = l >= 0 ? 1 : -1;   // 相手が左（＋）か右か。左へ切る＝モーター角＋
    var base = run(b, o, { thr: thr, delta: delta, wv: null }, io), best = score(base, base), k = 0, add = 0;
    for (var i = 0; i < K.STK.length; i++) {
      var ad = side * K.STK[i] * D, r = run(b, o, { thr: 1, delta: lim(delta + ad), wv: null }, io), sc = score(r, base);
      if (sc > best) { best = sc; k = i + 1; add = ad; }
    }
    if (k) { b.rsN = (b.rsN || 0) + 1; b.rsRow = Math.max(b.rsRow || 0, k); }
    b.rs = { o: o, t: w.t, k: k, add: add };
    return k ? { thr: 1, delta: lim(delta + add) } : null;
  }
  function score(r, base) {
    return r.v - (r.da > K.WD ? K.WALL : 0) - (r.dc > Math.max(K.WD, base.dc + K.WD) ? K.FOUL : 0);
  }
  function lim(d) { var m = _PH.P.MOTOR_MAX_DEG * D; return Math.max(-m, Math.min(m, d)); }
  return { K: K, decide: decide };
})();
if (typeof module !== 'undefined') module.exports = RES;

;
// ==== js/lineup.js
// ===== 進入争い（LUP）：どのコースを狙うかと、水面の上でどちらが先に着いたか =====
// 画面に依存しない単独のモジュール（node でも require できる）。決めるのは「狙うコース」と「急ぐか」だけ。取れるかどうかは pit.js・phys.js の走りで決まる
//  ・枠番 b.fr は艇の色と番号、コース b.co は内から何番目か。待機位置・通り道・スタートは b.co を見る
//  ・門＝向こう側の直線の x=GX（2マークを回り始める手前）。先に門へ来た艇から、入るコースが決まる。決まった艇の内へは割り込めない
//  ・早く着いた艇は、微速で流される時間が長く、起こす位置がラインに近くなる（深い起こし）。罰の倍率はない
// w.lu = { line 内からの並び[艇], ev 出来事[] }  艇 b.lu = { want 狙うコース, hold 内を守る気があるか, pos 並び方の選択（自分だけ）, done 決まったか, rush 急いでいるか }
var LUP = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, _U = rq ? rq('./util.js') : UTL;
  var K = {
    GX: -135,                 // 門の x [m]
    GAP: 6,                   // 前へ出たとみなす差 [m]：艇の長さの2倍（内の艇の前を、当てずに横切れる）
    SEE: 12,                  // 守る艇が気づく：外の艇が、門までの残りでこれだけ後ろまで来たら [m]
    NEAR: 2, FAR: 1, AF: 0.13,       // 近い＝内へ何コースまでか。それより遠くを狙うのは、いちばん強気な艇（性格 PF 以上）のこの割合だけ
    PF: 0.75,
    A0: 0, A1: 2.2,           // 狙う割合＝（A0＋A1×性格）×（2つ以上内なら AF）×得な分。104回目：内の艇が譲るようになった分、枠なりが実際の約80%・2つ以上内へ動くレースが7%に近いように決め直した。107回目：スーパーピット離れの分で2.6→2.2（501〜900番で80.8%・8.0%。実際80.0%・7%）
    GAIN: 1, W: [0, 56, 12.9, 12.9, 10.3, 6.2, 1.8],   // GAIN 1：動いて得な分だけ狙う＝1−（今のコースの1着率／狙うコースの1着率）。1コースは必ず守られるので2コースで見積もる。W は2025年の公式成績のコース別1着率 [%]
    SUP: 80, SQ: 0.6,         // スーパーピット離れ：スタート能力がこれ以上で覚える（2D版と同じ）。自分が持てば SQ だけ強気に、狙うコースの艇が持てば控えめに（仮）。範囲も1コース広がる
    K3: 1,                    // 3コースのまくり得意が引いてカドを取る割合＝K3×性格（仮。501〜660番で2対4が160レース中25）
    YA: 67, YB: 20, H0: 0.3, H1: 0.6, SIDE: 2, WAY: 6, END: true,          // SIDE：すぐ外の艇がこれだけ先に出たら合わせて出る [m]（150回目・仮）。 守る割合＝H0＋H1×性格。1号艇は必ず守る（ユーザー決定）。YA・YB：守る艇が譲る起こしの深さ [m]（104回目・仮。成功39%はユーザー決定）
  };
  function sup(b) { return !!b.ab && (b.ab.sk ? b.ab.sk.indexOf('pit') >= 0 : b.ab.start >= K.SUP); }   // スーパーピット離れを持っているか（ab.sk＝覚えた技。tech.js の known と同じ）
  // 新人の進入制限（2D版の placeMin と同じ）：cm[枠番-1]＝このコースより内に入れない。制限の強い艇・外の艇から、今の位置と制限の外側に近い空きへ。残りは元の並び順
  function placeMin(a, cm) {
    var n = a.length, R = [], out = new Array(n), rest;
    a.forEach(function (b, i) { b.lu.cm = Math.min(n, cm[b.fr - 1] || 1); if (b.lu.cm > 1) R.push({ b: b, i: i }); });
    R.sort(function (x, y) { return y.b.lu.cm - x.b.lu.cm || y.i - x.i; }).forEach(function (r) { var p = Math.max(r.i, r.b.lu.cm - 1), k = -1, j; for (j = p; j < n; j++) if (!out[j]) { k = j; break; } if (k < 0) for (j = p; j >= 0; j--) if (!out[j]) { k = j; break; } out[k] = r.b; });
    rest = a.filter(function (b) { return out.indexOf(b) < 0; }); for (var i = 0; i < n; i++) if (!out[i]) out[i] = rest.shift(); return out;
  }
  // 得意戦法から狙うコース：逃げ1・差し2・まくりはカド（4）
  function best(fav) { return fav === 'sen' ? 1 : fav === 'sashi' ? 2 : 4; }
  // コースが決まったあとの戦法（ユーザー決定 2026-12-26）
  function tacOf(fav, co) { return co === 1 ? 'sen' : fav === 'sashi' || co === 2 && fav !== 'makuri' ? 'sashi' : 'makuri'; }
  // 画面用：内からの並び（スロー／ダッシュ）
  function text(w) { var s = w.lu.line.map(function (b) { return b.fr; }), n = w.lu.line.filter(function (b) { return slow(b); }).length; return '進入 ' + s.slice(0, n).join('') + '／' + s.slice(n).join(''); }
  function slow(b) { return b.sl == null ? b.co <= 3 : b.sl; }
  // 98回目：自分の選択を、選べる形に直す。c＝狙うコース（枠番より内だけ）、f＝'auto'おまかせ・'slow'スロー・'dash'ダッシュ・'kado'カド
  //  スロー：4コースまで（5・6号艇は4コースを狙う）。ダッシュ：2・3コースの艇は引いて3コースのダッシュ（2対4）。カド：3コースは引く、5・6コースは4コースを狙う。1号艇は1コースのまま
  function can(fr, c, f) { var q = c && c < fr ? c : fr; return f === 'auto' || f === 'slow' ? true : fr > 1 && (q >= 3 || f === 'dash' && q === 2 && q === fr); }
  function choice(fr, e) {
    var c = e && e.c && e.c < fr ? e.c : fr, f = e && e.f || 'auto'; if (!can(fr, c, f)) f = 'auto';
    if (c > 4 && (f === 'slow' || f === 'kado')) c = 4; if (c === 2 && f === 'dash') c = 3; return { c: c, f: f };
  }
  // 自分の選択で決まる、スローの艇の数（ふだんは3対3）
  function nSlow(w) {
    var m = w.me, f = m.lu && m.lu.pos;
    if (f === 'slow' && m.cN === 4) return 4; if (f && f !== 'auto' && m.cN === 3) return f === 'slow' ? 3 : 2;   // 出走表の選択が先
    return w.lu.line.some(function (b) { return b.cN === 3 && b.lu.k3; }) && !(f === 'kado' && m.cN === 4) ? 2 : 3;   // 106回目（ユーザー決定）：CPUのまくり得意は、3コースになったら性格×K3 の割合で引いてカドを取る（2対4）
  }
  function plan(w) {
    var o = w.opt, a = [w.me].concat(w.rivals).sort(function (x, y) { return x.fr - y.fr; }); w.lu = null; if (!o.fight || !o.pit || a.length < 6) return;   // 6艇そろったときだけ
    w.lu = { line: a, ev: [] };
    a.forEach(function (b) {
      var p = b.i < 0 ? o.mePr : o.pr[b.i], r = _U.rng((o.seed == null ? Math.floor(Math.random() * 1e6) : o.seed) * 3571 + b.fr * 97), fav = o.fav && o.fav[b.fr - 1] || b.ab && b.ab.tac || (b.i < 0 ? o.meSt : o.st[b.i]) || 'sen', t = best(fav), d = b.fr - t, me = b.i < 0 && o.entry ? choice(b.fr, o.entry) : null, q = r(), f = r(), h = r();
      var su = sup(b), pq = p + (su ? K.SQ : 0) - (d > 0 && a[t - 1] !== b && sup(a[t - 1]) ? K.SQ : 0);
      var go = b.fr > 1 && d > 0 && q < Math.max(0, K.A0 + K.A1 * pq) * (d > 1 ? K.AF : 1) * (K.GAIN ? Math.max(0, 1 - K.W[b.fr] / K.W[Math.max(2, t)]) : 1) && (d <= K.NEAR + (su ? 1 : 0) || p >= K.PF && f < K.FAR);
      if (b.i < 0 && !b.auto) go = false; if (o.want && o.want[b.fr - 1]) { t = o.want[b.fr - 1]; go = t < b.fr; }
      if (me) { t = me.c; go = t < b.fr; }   // 出走表で選んだとき（98回目）
      b.lu = { p: p, mine: !!me, k3: b.i >= 0 && fav === 'makuri' && r() < K.K3 * p, fav: fav, want: go || me ? t : b.fr, pos: me ? me.f : 'auto', hold: b.fr === 1 || !!me || h < K.H0 + K.H1 * p, done: false, rush: false };
    });
    if (w.me.lu.want > w.me.fr) { a.splice(a.indexOf(w.me), 1); a.splice(w.me.lu.want - 1, 0, w.me); }   // 引いてダッシュへ：内を譲って、スローの艇の外へ
    if (o.cmin && o.cmin.some(function (c) { return c > 1; })) { w.lu.line = a = placeMin(a, o.cmin); a.forEach(function (b, i) { if (b.lu.cm > 1) { b.lu.want = i + 1; b.lu.hold = true; } }); }   // 制限のある艇は、内を狙わない
    if (o.fixed) a.forEach(function (b, i) { b.lu.want = i + 1; b.lu.done = true; });   // 進入固定：どの艇もコースを変えない
    a.forEach(function (b, i) { b.lu.i0 = i; });
    put(w);
  }
  function rem(b) { return b.pt.P.sG - b.pt.s; }
  function put(w) {
    w.lu.line.forEach(function (b, i) { b.cN = i + 1; }); var n = nSlow(w);
    w.lu.line.forEach(function (b) { var s = b.cN <= n === b.cN <= 3 ? null : b.cN <= n; if (b.pt.set || b.co === b.cN && (b.sl == null ? null : b.sl) === s) return; b.co = b.cN; b.sl = s; b.pt.re(b); });
  }
  // 試作（回り終えた順）：外の艇 b は、内の艇 d がまだ向き直っていなければ、(1) d より先に向き直れて (2) 向き直るまで d と当たらない（中心の間 YD m 以上）と見たとき、d の内へ入る。押し出された艇も、守る気があれば同じ条件で取り返せる
  function early(w, b) { var P = b.pt.P; return P.tA - (w.t - w.sg.t0) - (P.sA - b.pt.s) / Math.max(5, b.S.u); }   // 着いてほしい時刻より何秒早く向き直れそうか
  function fight(w, b) {
    var L = w.lu, g = b.lu, i = L.line.indexOf(b), d, n = nSlow(w), to = g.hold ? Math.min(g.want, g.i0 + 1) : g.want;
    while (i > 0 && i + 1 > to) {
      d = L.line[i - 1]; if (d.lu.done) break;
      if (d.pt.man || b.pt.man ? rem(d) - rem(b) < K.GAP : !b.pt.cross(w, b, d, i, i <= n, i + 1 <= n)) break;
      L.line[i] = d; L.line[i - 1] = b; i--; g.won = true; d.lu.won = false; L.ev.push([b.fr, d.fr, 1, +rem(b).toFixed(0)]); put(w);
    }
  }
  // 艇 b の1コマ：急ぐかどうかと、門に来たときの割り込み。戻り値＝急ぐか（急ぐのは、争う相手との差が足りない間だけ。差がつけば、着く時刻に合わせた速さに戻る）
  function tick(w, b) {
    var L = w.lu, g = b.lu; if (!L || !g) return false;
    var i = L.line.indexOf(b), R = rem(b), k, d, go = false;
    // ダッシュの艇：早く向き直ると、大時計が動くまでに流されて前へ出る（微速は約2m/s）。それが WAY m を超えるなら、争うために急ぐのはやめる（よけた艇から離れる分は別）
    if (K.END) { if (R <= 0 && !g.done) fight(w, b); i = L.line.indexOf(b); }   // 試作：回り終えるまで、コースは仮。向き直ったら決まり（pit.js の fix）
    else if (!g.done && R <= 0) {
      while (i > 0 && i + 1 > g.want) { d = L.line[i - 1]; if (d.lu.done || rem(d) < K.GAP) { L.ev.push([b.fr, d.fr, 0]); break; } L.line[i] = d; L.line[i - 1] = b; i--; g.won = true; L.ev.push([b.fr, d.fr, 1]); }
      g.done = true; put(w);
    }
    if (g.done) { if (g.won) { if (slow(b)) go = true;   // 162回目：ダッシュの艇は、よけた艇より WAY m 先に出たら、もう急がない（急いだままだと待機位置に早く着きすぎ、大時計が動くまでに流されて、内のダッシュの艇より20〜30m前に出ていた）
      else for (k = i + 1; k < L.line.length; k++) if (rem(L.line[k]) < R + K.WAY) go = true; } }                                            // 前を横切った艇は、回り終えるまで急ぐ（ゆるめると、よけた艇に追いつかれて当たる）
    else if (K.END && R <= 0) { go = g.won && slow(b);
      if (!go) for (k = g.want - 1; k < i; k++) { d = L.line[k]; if (!d.lu.done && (slow(b) || !slow(d) && 2 * early(w, b) < K.WAY) && Math.abs(b.pt.lead(b, d)) < K.GAP + K.SEE) go = true; }
      if (!go && g.won) for (k = i + 1; k < L.line.length; k++) if (!L.line[k].lu.done && b.pt.lead(b, L.line[k]) < K.WAY) go = true; }   // 回り始めてから：まだ向き直っていない内の艇と、着くのが近い間だけ急ぐ
    else for (k = g.want - 1; k < i; k++) if (rem(L.line[k]) < R + K.GAP + K.SEE) go = true;   // 狙う艇：内の艇の前へ出るまで
    if (!go && (g.hold || g.won) && (!g.done || slow(b)) ) { var cp = K.END && R <= 0 && !slow(b) && 2 * early(w, b) >= K.WAY; for (k = i + 1; k < L.line.length; k++) { d = L.line[k]; if (cp && (d.pt.man || d.lu.done || b.pt.lead(b, d) > 0)) continue; if (d.lu.want < d.fr && rem(d) < R + K.SEE || d.pt.man && rem(d) < R) go = true; } }   // cp：ダッシュの守る艇は、早く着きすぎる間は急がない。ただし、狙う艇に先へ出られたら速さを合わせる
      // 手で動かしている艇は、前へ出られたら急ぐ（96回目）
    // 間に挟まれない：すぐ外のスローの艇（内を狙っていない艇）が先に出ていくなら、守る気がなくても合わせて出る。後ろに残ると両隣の引き波の中を走ることになる
    if (!go && K.SIDE && i < L.line.length - 1 && slow(b)) { d = L.line[i + 1]; if (slow(d) && d.lu.want >= i + 2 && !d.pt.man && rem(d) < R + K.SIDE) go = true; }
      // 守る艇：外から来る艇より先に。スローは150m見透し線に着くまで（着くまでは割り込まれる）
    // 譲る：外から来る艇と競って急ぐと、時計の80秒より早く向きが整い、その分ラインへ流れて起こしが浅くなる。その見込みが YA−YB×性格 m を切ったら守るのをやめる（1号艇と、出走表で自分のコースを選んだ艇は譲らない）
    if (go && g.hold && b.fr > 1 && !g.mine && !g.won && !g.done && g.want === b.fr && R < 60 && (!K.END || R > 0)) { var P = b.pt.P, te = P.tA - (w.t - w.sg.t0) - b.pt.eta(b); if (te > 0 && 100 - 2 * te < K.YA - K.YB * g.p) { g.hold = false; go = false; } }
    return go;
  }
  return { K: K, sup: sup, tacOf: tacOf, text: text, can: can, choice: choice, plan: plan, tick: tick };
})();
if (typeof module !== 'undefined') module.exports = LUP;

;
// ==== js/rejoin.js
// ===== 通り道への戻り方（RJN）：待機行動で手を離したあと、いまの向きから、いちばん早くコースに着ける形で通り道へ合流する =====
// 114回目：前は、手を離した所にいちばん近い点をそのまま追っていた。通り過ぎた点が後ろにあると、大きく回り続けた（触った時間が長いほど、20秒近く曲がり続ける）
// 画面に依存しない単独のモジュール（node でも require できる）。pit.js の手動の艇だけが使う
//  ・「円弧→直線→円弧」の4通り（左左・右右・左右・右左）で、この先の点へつなぐ。長さ＋残りの道のりがいちばん短いものを選ぶ
//  ・ブイの右・2マークの左を回る順番は守る：帯のある所（z=0）を横切る線、ブイ・マーク・桟橋・スタンドに近い線は使わない
var RJN = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, _C = rq ? rq('./course.js') : CRS;
  var K = { RS: [18, 15.5], TI: 1, TR: 0.8, V: 5.8, VS: 9, DC: 0.3, PRE: [0, 25, -25, 50, -50, 75, -75], STEP: 6, CLR: 3.5, BND: 2.5, ZMAX: 60, ZMIN: -100, XMAX: 40 };   // 回る半径 [m]（5m/s・モーター30°の実測が約14m）・小さく回る線を選ぶための差 [s]・回る量を減らすための重み [s/rad]・円弧の速さ・直線の速さ [m/s]・手前で落とす割合 [1/s]・はじめに反対へ振る角度 [°]（狭い所で大きく回り込むため）・合流点の間隔 [m]・ブイやマーク・帯からの間 [m]・使う水面 [m]
  var TP = 2 * Math.PI, TYPE = [[1, 1], [-1, -1], [1, -1], [-1, 1]];
  function mod(a) { a %= TP; return a < 0 ? a + TP : a; }
  // a・b＝{ x, y（=-z）, h }。戻り値＝{ L 長さ, a 最初の回り角, d 直線, b 最後の回り角 }。s＝左+1／右−1
  function dubins(a, b, s1, s2, R) {
    var ax = a.x - s1 * R * Math.sin(a.h), ay = a.y + s1 * R * Math.cos(a.h), bx = b.x - s2 * R * Math.sin(b.h), by = b.y + s2 * R * Math.cos(b.h), dx = bx - ax, dy = by - ay, q = Math.hypot(dx, dy), t = Math.atan2(dy, dx), d = q;
    if (s1 !== s2) { if (q < 2 * R) return null; d = Math.sqrt(q * q - 4 * R * R); t += s1 * Math.atan2(2 * R, d); }
    else if (q < 1e-6) t = a.h;
    var u = mod(s1 * (t - a.h)), v = mod(s2 * (b.h - t)); if (u > TP - 0.02) u = 0; if (v > TP - 0.02) v = 0;
    return { L: R * (u + v) + d, a: u, d: d, b: v };
  }
  function points(a, q, s1, s2, R, pre) {   // 約1mおきの点 [x, z]
    var p = [], x = a.x, y = a.y, h = a.h, n, i, ds;
    function arc(w, s) { n = Math.ceil(R * w); if (!n) return; ds = w / n; var cx = x - s * R * Math.sin(h), cy = y + s * R * Math.cos(h); for (i = 1; i <= n; i++) { h += s * ds; x = cx + s * R * Math.sin(h); y = cy - s * R * Math.cos(h); p.push([x, -y]); } }
    p.push([x, -y]); if (pre) arc(Math.abs(pre), Math.sign(pre)); arc(q.a, s1); n = Math.ceil(q.d); var c = Math.cos(h), sn = Math.sin(h), x0 = x, y0 = y; for (i = 1; i <= n; i++) p.push([x0 + c * q.d * i / n, -(y0 + sn * q.d * i / n)]); if (n) { x = x0 + c * q.d; y = y0 + sn * q.d; } arc(q.b, s2); return p;
  }
  // leg：0＝ブイを回る前（スタンド側）、1＝向こう側、2＝2マークを回り終えた。横切りの数が合い、近づきすぎない線か
  function ok(p, from, to, x0, zp) {
    var X = [_C.BUOY_X, _C.M2.x, _C.POLE_X], leg = from, i, k, f, a, b, c = K.CLR * K.CLR, m = _C.M2;
    for (i = 0; i < p.length; i++) {
      b = p[i]; if (b[1] > Math.max(K.ZMAX, i < 40 ? p[0][1] + 0.5 : 0) || b[1] < K.ZMIN || b[0] > K.XMAX || b[1] > zp && b[0] < x0 + 6) return false;
      f = i < 15 ? 0.7 : 1;   // 出だしは、いまの近さから離れていけばよい
      for (k = 0; k < 3; k++) if (sq(b, X[k]) < Math.min(c, f * sq(p[0], X[k]))) return false;
      if ((b[0] > m.x && b[0] < _C.BUOY_X || b[0] > _C.POLE_X) && Math.abs(b[1]) < Math.min(K.BND, f * Math.abs(p[0][1]))) return false;
      if (i) { a = p[i - 1]; if (a[1] < 0 !== b[1] < 0) { if (leg === 0 && b[1] < 0 && b[0] > _C.BUOY_X && b[0] < _C.POLE_X) leg = 1; else if (leg === 1 && b[1] >= 0 && b[0] < m.x) leg = 2; else return false; } }
    }
    return leg === to;
  }
  function sq(b, x) { return (b[0] - x) * (b[0] - x) + b[1] * b[1]; }
  // P＝今の通り道、S＝艇、leg＝いまどこまで回ったか、s＝進んだ距離、x0・zp＝桟橋の奥の端と手前の端。戻り値＝合流した新しい通り道（なければ null）
  function plan(P, S, leg, s, x0, zp) {
    var a = { x: S.x, y: -S.z, h: S.psi }, D2 = Math.PI / 180, best = null, i, j, k, m, q, R, n = P.p.length, L1 = null, L2 = null, tr = [], pre;
    for (i = 1; i < n; i++) if (P.p[i - 1][1] < 0 !== P.p[i][1] < 0) { if (L1 == null) L1 = i; else if (L2 == null) L2 = i; }
    for (i = 0; i < n - 1; i += K.STEP) {
      if (P.S[i] < s - 30) continue; var lj = i < L1 ? 0 : i < L2 ? 1 : 2; if (lj < leg || lj > leg + 1) continue;
      var A = P.p[i], B = P.p[Math.min(n - 1, i + 1)], b = { x: A[0], y: -A[1], h: Math.atan2(-(B[1] - A[1]), B[0] - A[0]) };
      for (m = 0; m < K.RS.length; m++) for (R = K.RS[m], k = 0; k < K.PRE.length; k++) {
        var w = K.PRE[k] * D2, g = Math.sign(w), a2 = w ? { x: a.x - g * R * (Math.sin(a.h) - Math.sin(a.h + w)), y: a.y + g * R * (Math.cos(a.h) - Math.cos(a.h + w)), h: a.h + w } : a;
        for (j = 0; j < 4; j++) if (!w || TYPE[j][0] !== g) { q = dubins(a2, b, TYPE[j][0], TYPE[j][1], R); if (q) tr.push([(q.L - q.d + R * Math.abs(w)) / K.V + q.d / K.VS + P.T[i] + m * K.TI + K.TR * (q.a + q.b + Math.abs(w)), i, j, q, lj, R, w]); }
      }
    }
    tr.sort(function (x, y) { return x[0] - y[0]; });
    for (k = 0; k < tr.length; k++) { q = tr[k]; var p = points(a, q[3], TYPE[q[2]][0], TYPE[q[2]][1], R = q[5], pre = q[6]); if (ok(p, leg, q[4], x0, zp)) { best = p; j = q[1]; q = q[3]; w = Math.abs(pre); break; } }
    if (!best) return null;
    // つなぎの点の「進んだ距離」は、合流点から逆に数える（ブイ・2マーク・コースの目印の距離はそのまま使える）
    var N = {}, o = [], D = [], sj = P.S[j], c = 0; for (k in P) N[k] = P[k];
    best.pop(); D = new Array(best.length); for (i = best.length - 1; i >= 0; i--) { var e = i === best.length - 1 ? P.p[j] : best[i + 1]; c += Math.hypot(e[0] - best[i][0], e[1] - best[i][1]); D[i] = sj - c; }
    o = best.concat(P.p.slice(j)); N.p = o; N.S = D.concat(P.S.slice(j)); N.sJ = sj; N.sa = N.S[0] + R * (w + q.a); N.sb = N.sa + q.d; N.s0 = D.length ? D[0] : sj;
    N.T = P.T.slice(j); for (i = best.length - 1; i >= 0; i--) N.T.unshift(N.T[0] + (N.S[i + 1] - N.S[i]) / K.V);
    return N;
  }
  // つなぎの上の速さの上限：円弧は V、直線は VS まで（次の円弧の手前で落とす）
  function cap(P, s) { return s > P.sa && s < P.sb ? Math.min(K.VS, K.V + (P.sb - s) * K.DC) : K.V; }
  return { K: K, cap: cap, dubins: dubins, points: points, plan: plan };
})();
if (typeof module !== 'undefined') module.exports = RJN;

;
// ==== js/pit.js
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

;
// ==== js/retire.js
// ===== 競走から外れた艇がピットへ戻る動き（RTR）：フライング・出遅れ =====
// 画面に依存しない単独のモジュール（node・Worker でも動く）。world.js が、外れたときに begin、そのあと毎コマ drive を呼ぶ
//  ・72回目（ユーザー決定）：当たり判定も物理もなし。通り道の上を、決めた速さで動かすだけ。レバー・ハンドルも動かさない
//    （前は、欠場の艇もレバーとハンドルで通り道を追い、ほかの艇を避けていた。57回目）
//  ・通り道：大外で1マークを回り、向こう側の外を通り、2マークの奥から自分のピットへ。外れた所から1回だけ作る（直線と円弧）
// 艇 b.rt = { p 通り道の点, S 始めからの距離[m], sE 止まる所, s 進んだ距離[m], v 速さ[m/s], in ピットに着いたか }
var RTR = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null;
  var _PT = rq ? rq('./pit.js') : PIT, _C = rq ? rq('./course.js') : CRS;
  var K = {
    R: 44,                    // 通る線：中央からの距離＝1マークを回る半径 [m]（競走の艇はふつう中央から20m以内、膨らんで約44m。スタンドの壁は66m）
    RM: 8,                    // 狭い場（変形コース）：壁・岸からこれだけ空ける [m]。今までのコースでは R のまま
    HOLD: 10, OUT: 120,       // 外れてから、まっすぐ進む距離・外の線まで寄せるのに使う距離 [m]
    XT: -190, R1: 15, R2: 12, // 2マークの奥で曲がり始める x・スタンド側へ曲がる半径・ピットへ曲がる半径 [m]
    V: 20, VP: 9, DP: 110,    // 速さ [m/s]：ふだん・ピットの前の曲がり角、角の速さまで落とし終える所（止まる所の何m手前）
    ACC: 4, DEC: 1.2,         // 速さの変わり方の上限・止まるときの減り方 [m/s²]
    LK: 2.5, TAU: 0.4         // 向き：前後 LK m の通り道の向き・始めの向きのずれと傾きが消える速さ [s]
  };
  var smooth = (rq ? rq('./util.js') : UTL).smooth;
  function path(b) {
    var S0 = b.S, p = [], X1 = _C.M1.x, R = K.R, Rs = Math.min(R, _C.standZ(X1) - K.RM), Rb = Math.min(R, -_C.bankZ(K.XT - K.R1) - K.RM), rm = (Rs + R) / 2, zp = _PT.K.Z1 + (b.fr - 1) * _PT.K.DZ, xp = _PT.K.X, i, n, a, x, z;
    function arc(cx, cz, r, a0, a1) { n = Math.max(2, Math.round(Math.abs(a1 - a0) * r)); for (i = 0; i < n; i++) { a = a0 + (a1 - a0) * i / n; p.push([cx + r * Math.cos(a), cz - r * Math.sin(a)]); } } // 角は +x から左回り
    function run(x0, z0, x1, z1) { var d = x1 > x0 ? 1 : -1, L = Math.abs(x1 - x0), w = Math.min(K.OUT, Math.max(1, L - K.HOLD)); for (i = 0; i < L; i++) p.push([x0 + d * i, z0 + (z1 - z0) * smooth((i - Math.min(K.HOLD, L / 4)) / w)]); }
    x = S0.x; z = S0.z;
    if (Math.cos(S0.psi) > 0 && z > 0 && x < X1) { run(x, z, X1, Rs); arc(X1, (Rs - R) / 2, rm, -Math.PI / 2, Math.PI / 2); x = X1; z = -R; }  // まだ1マークの手前
    run(Math.max(x, K.XT + 1), z, K.XT, -Rb);
    var xv = K.XT - K.R1; arc(K.XT, -Rb + K.R1, K.R1, Math.PI / 2, Math.PI);          // 左へ：スタンド側へ向く
    for (z = -Rb + K.R1; z < zp - K.R2; z++) p.push([xv, z]);
    arc(xv - K.R2, zp - K.R2, K.R2, 0, -Math.PI / 2);                                 // 右へ：自分のピットへ向く
    for (x = xv - K.R2; x > xp - 12; x--) p.push([x, zp]);                             // 終わりより先まで（向きを測るため）
    var S = [0]; for (i = 1; i < p.length; i++) S.push(S[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    return { p: p, S: S, sE: S[S.length - 1] - 11, s: 0, i: 0, v: S0.u, dp: 0, in: false };
  }
  function at(g, s) {   // 距離 s の点（点の間は直線で補う）
    var i = g.i; while (i > 0 && g.S[i] > s) i--; while (i < g.p.length - 2 && g.S[i + 1] < s) i++;
    var a = g.p[i], b = g.p[i + 1], k = Math.max(0, Math.min(1, (s - g.S[i]) / (g.S[i + 1] - g.S[i]))); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, i];
  }
  var wrap = (rq ? rq('./util.js') : UTL).wrapTan;
  function head(g) { var a = at(g, Math.max(0, g.s - K.LK)), b = at(g, g.s + K.LK); return Math.atan2(-(b[1] - a[1]), b[0] - a[0]); }
  // 競走から外す：通り道を作り、物理の値（横滑り・回頭・引き波を受けた量など）を消す
  function begin(b) {
    var S = b.S, g = b.rt = path(b); g.v = Math.max(0, S.u); g.dp = wrap(S.psi - head(g));
    ['v', 'r', 'p', 'du', 'ay', 'thr', 'delta', 'side', 'dig', 'vnt', 'sv', 'bar', 'barJ', 'stD', 'wvVent', 'wvLift', 'wvHb', 'wvHs', 'wvI'].forEach(function (k) { if (typeof S[k] === 'number') S[k] = 0; }); if (S.wvCapNow != null) S.wvCapNow = 1; S.pre = false;
    b.inT = b.inD = b.out.th = b.out.r = 0;
  }
  function drive(b, h) {
    var g = b.rt, S = b.S, left = g.sE - g.s, q = Math.exp(-h / K.TAU), v, o; S.phi *= q; S.yr *= q; S.xr *= q; g.dp *= q;
    if (g.in) { S.u = 0; return; }
    v = Math.min(K.V, Math.sqrt(K.VP * K.VP + 2 * K.ACC * 0.5 * Math.max(0, left - K.DP)), Math.sqrt(2 * K.DEC * Math.max(0, left)) + 0.2);
    g.v += Math.max(-K.ACC * h, Math.min(K.ACC * h, v - g.v)); g.s += g.v * h; if (g.s >= g.sE) { g.s = g.sE; g.in = true; }
    o = at(g, g.s); g.i = o[2]; S.x = o[0]; S.z = o[1]; S.psi += wrap(head(g) + g.dp - S.psi); S.u = g.in ? 0 : g.v;
  }
  function text(b) { return b.rt && b.rt.in ? 'ピットに戻りました' : '大外を通ってピットへ戻ります'; }   // 89回目：「欠場」は失格と別の扱いなので付けない
  return { K: K, path: path, begin: begin, drive: drive, text: text };
})();
if (typeof module !== 'undefined') module.exports = RTR;

;
// ==== js/entry.js
// ===== 技ターンの入り方（ENT） 59回目 =====
// 手動から自動の技ターンに切り替わったとき、いまの位置・向きから「どこで切り始めるか」を決め、そこへまっすぐ向かう
//  ・前は、戦法ごとの決まった線（先マイ8・差し9・まくり20m）へ60mの間に寄ろうとして、艇首が大きく振れてから戻っていた
//  ・まず式 G（1艇・平水で総当たりした、いちばん速い入り方）で決め、そのあと、まわりの艇と引き波を入れて物理で裏の直線まで走らせ、よりよい入り方があれば直す
//  ・狙うのは線ではなく、切り始めるときの艇首の向き。線に乗せようとすると、寄せてから戻す動き（艇首の振れ）が必ず出る。いまの向きから狙いの向きへなめらかに変え、そのまま切り始める
// 画面に依存しない単独のモジュール（node・Worker でも動く）。入り方 A.en = { k 何個目のターンか, f 切り始め（マークの手前 m）, a 切り始めまで保つ艇首の向き [°]（直線に対して。内＝＋）, tl・tt 回り始めのレバーと時間 [s], ty 回り方の型 }
var ENT = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, D = Math.PI / 180;
  var K = {
    ON: 1, 
    SM: 0.2, KP: 1.8, KR: 0.35, LIM: 9, LIM2: 25,   // 狙う向きのなめらかさ [s]・向きのずれと回頭への効き・舵の上限 [°]（LIM2：向きが大きくずれて入ったとき）
    AMIN: -9, AMAX: 12,                   // 切り始めの向きの範囲 [°]
    BUD: 110, FEND: 6,                    // 1コマの計算の量 [艇・刻み]・切り始めの何m手前まで直してよいか
    NB: 3, NBD: 25, T: 9, XE: 80,         // 一緒に走らせる相手の数・範囲 [m]・長さの上限 [s]・ここ（次の直線）まで来たら終わり [m]
    HITP: 25, NEARP: 10,             // 当たる／際どい入り方から引く量 [m]（性格で0.4〜1.6倍）
    MARG: 2.5                             // 今の入り方より、これ以上よいときだけ変える [m]
  };
  // 線 d m・いまの向き c° から、切り始めの向き a と位置 f を出す式。いる線を CS×c ずらした q で引く（内を向いているほど、着くころには内にいる）
  //  1艇・平水で、線3〜33m・向き−16〜16° ごとに約200通りを総当たりして合わせた。内にいれば外へ、外にいれば内へ、1mあたり約1°だけ向ける
  //  ウイリーは握ったまま（レバー1）、Vは 0.56 に落として切るのがいちばん速い
  //  63回目：旋回の合わせ直しに合わせ、q0 を 17・14.5→14.5・12、f を 31→33 に。ウイリーのレバーは 1→0.7（握ったままだと、手動の技ターンだけが同じ艇の自動より3周で約5秒速くなる）（自動運転の K.CUT も足される）
  var CS = 0.25, G = { 1: { q0: 14.5, kq: 1.1, f: 33, fc: 0.15, fi: 0.6, fo: 0, tl: 0.7, tt: 1.2 }, 2: { q0: 12, kq: 1, f: 24.5, fc: 0, fi: 0.4, fo: 0.4, tl: 0.56, tt: 0.7 } };   // fc：内へ1°向いているごとに遅く切る量 [m]。fi・fo：q が8より内・21より外のとき、1mあたり遅く・早く切る量 [m]
  var wrap = (rq ? rq('./util.js') : UTL).wrapRound;
  var clamp = (rq ? rq('./util.js') : UTL).clamp;
  var sg = (rq ? rq('./util.js') : UTL).sgn;
  function mk(k, f, a, tl, tt, tk) { return { k: k, f: f, a: a, tl: tl, tt: tt, ty: tk === 2 ? 0 : tl < 1 ? 1 : 2 }; }
  function course(A, S) { return wrap(S.psi - (sg(A) > 0 ? 0 : Math.PI)) + Math.atan2(S.v, Math.max(1, S.u)); }   // 直線に対する進みの向き（内＝＋）
  // いまの線と向きから、入り方を決める
  function plan(A, S) {
    var v = S.tk === 2, g = G[v ? 2 : 1], c = course(A, S) / D, q = S.z * sg(A) - CS * c, far = !v && q > 24.5 + 0.35 * Math.max(0, c);   // far：外すぎる線のウイリーは、大きく内へ向けずに早めに切る（同じくらい速く、振れが小さい）
    var f = far ? 36 : g.f - g.fc * c - g.fi * clamp(8 - q, 0, 12) + g.fo * clamp(q - 21, 0, 15), h = far ? 1.05 * (q - 27.5) : g.kq * (q - g.q0);
    return mk(A.k, f, clamp(h, K.AMIN, K.AMAX), g.tl, g.tt, S.tk);
  }
  function set(A, S, e) { A.en = e; if (A.enC == null) A.enC = A.enB = course(A, S); }
  // 技ターンに入るとき（world.js の techStart から）
  //  1周1Mは艇が密集しているので、いまの線を保つ計画だけを渡し、回り方・切り始めは自動の艇と同じ混戦の判断（autopilot・think）に任せる
  function enter(A, S) {
    if (!K.ON) return; if (A.k > 0) { set(A, S, plan(A, S)); return; }
    var s = S.x * sg(A), d = clamp(S.z * sg(A) - Math.sin(course(A, S)) * S.u * 0.5, 4, 34); A.ep = { k: A.k, eT: d, s0: s, d0: S.z * sg(A), s1: s + 20, sm: s + 20, cost: 0 }; A.epT = A.tt; A.hold = d;
  }
  // 1コマの舵 [rad]（直線の間。autopilot.js から）。狙う向き enC を、いまの進みの向きから e.a へなめらかに移して保つ
  function steer(A, S, dt) {
    var e = A.en, c = course(A, S), q = Math.min(1, dt / K.SM); A.enB += (e.a * D - A.enB) * q; A.enC += (A.enB - A.enC) * q;
    var L = (K.LIM + (K.LIM2 - K.LIM) * clamp((Math.abs(A.enC - c) / D - 5) / 5, 0, 1)) * D; return clamp(K.KP * (A.enC - c) - K.KR * S.r, -L, L);
  }
  // ---------- 物理で走らせて直す ----------
  function cands(b) {
    var A = b.A, S = b.S, e = A.en, a = [e], v = S.tk === 2;
    function add(df, da, tl) { a.push(mk(A.k, e.f + df, clamp(e.a + da, K.AMIN, K.AMAX), tl == null ? e.tl : tl, e.tt, S.tk)); }
    add(0, 3); add(0, -3); add(3, 0); add(-3, 0); add(3, -4); add(-3, 4); add(0, 0, v ? 0.45 : 0.75);
    add(-7, 0); add(-7, -5); add(-5, 0, v ? 0.45 : 0.75); add(6, 2);   // 遅く切って内の艇を先に行かせる・落として後ろへ回る・早く切って前へ出る
    return a;
  }
  function begin(w, b, all) {
    var T = _T(), S = b.S, L = all.filter(function (o) { return o !== b && o.cr == null && !o.rt; }).map(function (o) { return { b: o, d: Math.hypot(o.S.x - S.x, o.S.z - S.z) }; }).filter(function (q) { return q.d < K.NBD; }).sort(function (p, q) { return p.d - q.d; }).slice(0, K.NB).map(function (q) { return q.b; });
    var p0 = T.sAt(S.x, S.z);
    b.enJ = { m: 0, k: b.A.k, t0: w.t, wv: w.opt.wake, c: cands(b), res: [], sim: null, src: [b].concat(L).map(function (o) { return { S: T.copyS(o.S), A: T.mind(o), W: T.copyW(o.wall), pts: o.W.pts, man: T.blind(o), thr: o.inT || 0, del: o.inD || 0, p: T.wrap(T.sAt(o.S.x, o.S.z) - p0) }; }) };
  }
  function _AP() { return rq ? rq('./autopilot.js') : AP; }
  function _T() { return rq ? rq('./think.js') : THK; }
  function _S() { return rq ? rq('./sashi1m.js') : S1M; }
  function score(J) {
    var T = _T(), H = _S().K.H, e = J.sim.map(function (q) { return q.p; }), rank = 0, i, S = J.sim[0].S; for (i = 1; i < e.length; i++) if (e[i] > e[0]) rank++;
    return e[0] + S.u - 20 * J.n * H - 7 * rank - T.risk(J.src[0].A) * (K.HITP * J.hit + (J.gap < 10.9 ? K.NEARP : 0)) - (S.tF ? 0 : 8);   // 技が出ない入り方は選ばない
  }
  // 毎コマ。戻り値＝使った計算の量（think.js は残りを使う）
  function tick(w) {
    var b = w.me, A = b.A, S = b.S; if (!K.ON || !b.tp || !A.en) { b.enJ = null; return 0; }
    var room = 150 - S.x * sg(A) - A.en.f - _AP().K.CUT; if (A.mode !== 'straight' || A.k !== A.en.k || room < K.FEND) { b.enJ = null; return 0; }
    if (!b.enJ) { if (A.enN >= 2 || room < 14) return 0; A.enN = (A.enN || 0) + 1; begin(w, b, [w.me].concat(w.rivals)); }
    var J = b.enJ, left = K.BUD, X = _S();
    while (left > 0) {
      if (!J.sim) _T().start(J, function (A) { A.en = J.c[J.m]; });
      var end = false; while (left > 0 && !end) { X.stepSim(J); left -= J.sim.length; var q = J.sim[0].S, dr = sg(A); end = J.n * X.K.H >= K.T || q.z * dr < 0 && q.x * dr < K.XE; }
      if (!end) break;
      J.res.push(score(J)); J.sim = null;
      if (++J.m >= J.c.length) { var best = 0; J.res.forEach(function (v, i) { if (v > J.res[best]) best = i; }); if (best && J.res[best] > J.res[0] + K.MARG) { A.en = J.c[best]; } b.enJ = null; break; }
    }
    return K.BUD - left;
  }
  return { K: K, plan: plan, set: set, enter: enter, steer: steer, mk: mk, tick: tick, G: G };
})();
if (typeof module !== 'undefined') module.exports = ENT;

;
// ==== js/think.js
// ===== 先読み（THK） 42回目・ユーザー決定（2026-12-23） =====
// マークの手前〜ターンの前半で、いくつかの手を物理で数秒先まで走らせて比べ、いちばんいい手を選ぶ
//  ・前の艇を抜けそう（どれかの手で、先読みの終わりに前の艇と並ぶ・前に出る）→ 抜くための最善手
//  ・抜けそうにない差 → 後ろの艇に抜かれないための最善手
//  ・自分や相手の切り遅れ（腕のずれ A.er）は前もってわからないので、予定どおりに切るとして読む
// 当てたほうが得なら当てる手も選ばれる（艇どうし・帯の当たりは本番と同じ計算）。引き波は入れない
// 画面に依存しない単独のモジュール（node・Worker でも動く）。world.js が毎コマ tick を呼び、選んだ手は A.tk に入れる（使うのは autopilot.js）
var THK = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null;
  var _PH = rq ? rq('./phys.js') : PH, _AP = rq ? rq('./autopilot.js') : AP, _C = rq ? rq('./course.js') : CRS, D = Math.PI / 180;
  var K = {
    ON: 1,
    T: 3.2, H: 1 / 30,            // 先読みの長さ・刻み [s]
    F0: 52, F1: 10, TURN: 100,  // 考える区間：マークの手前 F0〜F1 m と、ターンに入って向きが TURN° 変わるまで
    RE: 0.6,                    // 考え直す間隔 [s]
    NEAR: 18, NB: 3,            // 相手：これより近い艇だけ [m]・多くてもこの数（自分のほかに）
    MVN: 4,                     // 比べる手の数（MOVES の先頭から）
    LAT: 0.4,                     // 考える時間 [s]：まず今の動きのまま LAT 秒先まで進めた状況を作り、そこから手を比べる。選んだ手は LAT 秒たってから使う（計算を小分けにしても、答えが古くならない）
    BUD: 160,                   // 1コマ（1/120秒）に進める計算の量 [艇・刻み]
    PASS: 0.5,                  // 先読みの終わりに、前の艇よりこれ以上前なら「抜けそう」[m]
    AHEAD: 25,                  // 前の艇として見る距離 [m]
    MARG: 1.5,                  // 今のままより、これ以上よい手だけ選ぶ [m]
    HITP: 20, NEARP: 8, NEARD: 2.9, // 67回目：10・5→20・8（1周1Mの入り方 sashi1m.js・2マーク以降の線 turnline.js は25・10。ここだけ半分以下で、回り始めてから当たる手を選びやすかった）。
    // 先読みの中で当たる手・中心どうしが NEARD m より近づく手から引く量 [m]（相手は予定どおりに動くとは限らないので、際どい手を割り引く）
    PR0: 1.6, PR1: 1.2,          // 50回目：性格。際どい手・当たる手から引く量の倍率＝PR0−PR1×性格（慎重0で1.6倍・ふつう1倍・強気100で0.4倍）。当たったときの損は物理どおりで、性格では変わらない
    VW: 1.0,                    // 先読みの終わりの速さの重み [s]
    RANK: 12, OWN: 0.5, GAPM: 12 // 着順1つの重み [m]・守りのときの自分の進みの重み・後ろとの差を数える上限 [m]
  };
  // 手：lv レバーの上限、dk 切りの倍率、dl 切り始めを遅らせる量 [m]（−で早める）、ns 寄せ・絞りをやめる、ty 回り方の型（autopilot の TURNS：0 差し・2 まくり）、d 続ける時間 [s]
  var MOVES = [
    { n: 'そのまま' },
    { n: '早く切る', dl: -4, d: 2 },
    { n: '外を大きく', dk: 0.7, ns: 1, d: 1 },
    { n: '落として差す', lv: 0.4, ns: 1, d: 0.8 },
    { n: 'まくる', ty: 2, d: 3 },
    { n: '差す', ty: 0, ns: 1, d: 3 }
  ];
  var N = { job: 0, atk: 0, def: 0, step: 0, mv: MOVES.map(function () { return 0; }) };
  var R0 = _C.R0, X1 = _C.M1.x, X2 = _C.M2.x, wrap = _C.lapWrap;
  function sAt(x, z) { return x > X1 ? X1 + R0 * Math.atan2(x - X1, z) : x < X2 ? X1 + Math.PI * R0 + (X1 - X2) + R0 * Math.atan2(X2 - x, -z) : z >= 0 ? x : X1 + Math.PI * R0 + (X1 - x); }
  // 写しは { ...x } で丸ごと作ってから、要らない項目を空にする（1項目ずつ足して作ると、ブラウザの中で「表引き」の遅い形になり、先読みの計算が全部遅くなる）
  function cS(S) { var o = { ...S }; for (var k in o) if (typeof o[k] !== 'number') o[k] = undefined; if (S.spn) o.spn = { first: S.spn.first, last: S.spn.last }; return o; }
  function cA(A) { var o = { ...A }; o._os = o._wq = o.onSw = o.log = undefined; o.tch = {}; o.skO = null; o.er = A.em || 0; return o; }
  var cW = (rq ? rq('./util.js') : UTL).copyWall;
  // 手動の艇の読み：操作は見えないが、「いまの線のまま走り、次のマークを回る」とほかの艇と同じように読む。向きと位置だけから、自動運転の頭を1つ作って先読みの中で走らせる
  //  前は、手動の艇だけ「いまのハンドルとレバーのまま」進むと読んでいた。直線では1マークを回らずに通り過ぎることになり、CPUには自艇の内がいつも空いて見えていた
  function guess(b, mk, t) {
    var S = b.S, A = b.gA || (b.gA = mk()), dir = S.x > X1 || S.x < X2 ? (S.x > 0 ? 1 : -1) : S.z >= 0 ? 1 : -1, c = Math.cos(S.psi) * dir;
    if (S.x * dir < 150 && S.z * dir > 0 && c < 0.5 && S.x * dir < 0) dir = -dir;                                     // 前のターンの出口で、まだ向きが戻りきっていない艇は、そのターンの途中
    var tn = !(S.x * dir < 150 && S.z * dir > -0.3 && Math.cos(S.psi) * dir > 0.5);
    A.tt = t; A.id = b.fr; A.k = b.tcH || 0; A.next = dir > 0 ? 0 : 1; A.er = A.em = 0; A.pre = !!(b.sg && !b.sg.over); A.mode = tn ? 'turn' : 'straight'; A.ep = null; A.fin = b.A && b.A.fin;
    if (tn) { var r = wrap2(S.psi - (dir > 0 ? 0 : Math.PI)); if (r < -Math.PI / 2) r += 2 * Math.PI; A.h0 = S.psi - r; A.t = 99; A.tc = null; }
    return A;
  }
  function wrap2(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
  // 先読みに入れる写し。直線では、いまの線のまま次のマークへ向かう
  function mind(o) {
    if (o.rt || !manual(o) || !o.gA) return cA(o.A);
    var A = cA(o.gA), S = o.S, d = A.next === 0 ? 1 : -1, s = S.x * d, z = Math.max(4, Math.min(34, S.z * d));
    if (A.mode === 'straight') { A.ep = { k: A.k, eT: z, s0: s, d0: z, s1: 80, sm: 80, cost: 0, m0: 0, ln: true }; A.epT = t0(A); A.reT = 1e9; A.adjT = 1e9; A.slK = A.k; A.slD = z; }
    return A;
  }
  function t0(A) { return A.tt || 0; }
  function blind(o) { return manual(o) && (!o.gA || o.rt); }
  function risk(A) { return Math.max(0, K.PR0 - K.PR1 * (A.pers != null ? A.pers : 0.5)); }   // 性格：危ない手をどれだけ嫌うか
  function manual(b) { return !!b.rt || !(b.auto || b.cr != null || b.wd != null || b.tp); }
  function wants(w, b) {
    var A = b.A, S = b.S; if (A.en && A.en.k === A.k && A.mode !== 'turn') return false;   // 59回目：技ターンの入り方は entry.js が決める
    if (A.xp && A.k === 0 && A.mode !== 'turn') return false;   // 56回目：1周1Mの差しの入り方を選んだ艇は、それをやり切る（sashi1m.js）
    if (A.mode === 'turn' && A.sw_ && A.sw_.ld) return false;   // 185回目：いちばん内の艇がマークの近くを回る線は、出口までで得をする。ここの先読み（T 秒＝ターンの途中まで）で比べると「外を大きく」が良く見え、途中でやめて遅れていた
    if (!(b.auto || b.tp) || b.cr != null || b.wd != null || b.pt && !b.pt.set || A.pre || A.rd || A.rcv || A.wd || A.fin || b.thJ) return false;
    if (b.sg && !b.sg.over && w.sg) return false;
    if (b.thT != null && w.t - b.thT < K.RE && w.t >= b.thT) return false;
    var dir = A.next === 0 ? 1 : -1, f = 150 - S.x * dir;
    return A.mode === 'turn' ? S.psi - A.h0 < K.TURN * D : f < K.F0 && f > K.F1;
  }
  function begin(w, b, all) {
    b.thC = (b.thC || 0) + 1;
    var S = b.S, L = []; b.thT = w.t;
    for (var i = 0; i < all.length; i++) { var o = all[i]; if (o === b || o.cr != null || o.rt) continue; var d = Math.hypot(o.S.x - S.x, o.S.z - S.z); if (d < K.AHEAD) L.push({ b: o, d: d }); }
    L.sort(function (p, q) { return p.d - q.d; }); if (!L.length || L[0].d > K.NEAR) { b.A.tk = null; return; }
    L = [b].concat(L.slice(0, K.NB).map(function (q) { return q.b; }));
    var p0 = sAt(S.x, S.z);
    var mv = []; for (i = 0; i < K.MVN; i++) if (MOVES[i].lv == null || b.A.mode !== 'turn') mv.push(i);
    b.thJ = { rk: risk(b.A), mv: mv, t0: w.t, pre: K.LAT > 0, k: b.A.k, m: 0, n: 0, sim: null, res: [], src: L.map(function (o) { return { S: cS(o.S), A: mind(o), W: cW(o.wall), man: blind(o), thr: o.inT || 0, del: o.inD || 0, p: wrap(sAt(o.S.x, o.S.z) - p0) }; }) };
    N.job++;
  }
  function setup(J) {
    var mv = J.pre ? MOVES[0] : MOVES[J.mv[J.m]]; J.n = 0; J.hit = 0; J.gap = 1e9;
    J.sim = J.src.map(function (q, i) { var A = cA(q.A), S = cS(q.S); if (q.S.spn) S.spn = { first: q.S.spn.first, last: q.S.spn.last }; if (!i && !J.pre) A.tk = J.m ? tkOf(mv, A.tt) : null; S._A = q.man ? null : A; return { S: S, A: A, W: cW(q.W), man: q.man, thr: q.thr, del: q.del, p: q.p, s: sAt(S.x, S.z) }; });
    J.os = J.sim.map(function (q) { return q.S; });
  }
  function tkOf(m, t) { return { n: m.n, lv: m.lv, dk: m.dk, dl: m.dl || 0, ns: m.ns, ty: m.ty, tE: t + (m.d || 1) }; }
  function stepSim(J) {
    var h = K.H, i, j, q, M = J.sim;
    for (i = 0; i < M.length; i++) {
      q = M[i]; var thr = q.thr, del = q.del;
      if (!q.man) { _AP.sense(q.A, q.S, J.os, h, null); var o = _AP.step(_PH, q.A, q.S, h); thr = o.r; del = _PH.holdCut(q.S, _PH.stickToDelta(o.th), 19); }
      _PH.step(q.S, { thr: thr, delta: del, wv: null }, h); _C.hitWall(q.S, q.W, h); _C.hitStand(q.S, h);
    }
    for (i = 0; i < M.length; i++) for (j = i + 1; j < M.length; j++) { var jj = _PH.collide(M[i].S, M[j].S); if (!i) { if (jj > 30) J.hit = 1; var gx = M[0].S.x - M[j].S.x, gz = M[0].S.z - M[j].S.z, gg = gx * gx + gz * gz; if (gg < J.gap) J.gap = gg; } }
    for (i = 0; i < M.length; i++) { q = M[i]; var s = sAt(q.S.x, q.S.z); q.p += wrap(s - q.s); q.s = s; }
    N.step += M.length; J.n++;
  }
  // 先読みの終わりの位置（速さも足す）
  function end(J) { return J.sim.map(function (q) { var c = Math.cos(q.S.psi), sn = Math.sin(q.S.psi), vx = q.S.u * c - q.S.v * sn, vz = -q.S.u * sn - q.S.v * c, x = q.S.x, z = q.S.z, tx, tz, m = x > X1 ? X1 : x < X2 ? X2 : null; if (m == null) { tx = z >= 0 ? 1 : -1; tz = 0; } else { var r = Math.hypot(x - m, z) || 1; tx = z / r; tz = -(x - m) / r; } return q.p + K.VW * (vx * tx + vz * tz); }); }
  function pick(J) {
    var R = J.res, src = J.src, fr = -1, i, m;
    for (i = 1; i < src.length; i++) if (src[i].p > 0 && (fr < 0 || src[i].p < src[fr].p)) fr = i;     // すぐ前の艇（進みで見る）
    var can = false; if (fr > 0) for (m = 0; m < R.length; m++) if (R[m][0] - R[m][fr] > K.PASS) can = true;
    var best = 0, sc = [];
    for (m = 0; m < R.length; m++) {
      var e = R[m], rank = 0, back = K.GAPM; for (i = 1; i < e.length; i++) { if (e[i] > e[0]) rank++; if (src[i].p <= 0) back = Math.min(back, e[0] - e[i]); }
      sc[m] = can ? -K.RANK * rank + Math.min(e[0] - e[fr], K.GAPM) + K.OWN * e[0] : -K.RANK * rank + back + K.OWN * e[0];
      sc[m] -= e.pen;
      if (sc[m] > sc[best]) best = m;
    }
    if (best && sc[best] < sc[0] + K.MARG) best = 0;
    return { m: J.mv[best], atk: can };
  }
  function use(b, r) { b.A.tk = r.m ? tkOf(MOVES[r.m], b.A.tt) : null; N[r.atk ? 'atk' : 'def']++; N.mv[r.m]++; }
  function tick(w, used) {
    if (!K.ON) return; var all = [w.me].concat(w.rivals), i, b, left = K.BUD - (used || 0), any = true;
    for (i = 0; i < all.length; i++) if (wants(w, all[i])) begin(w, all[i], all);
    while (left > 0 && any) {
      any = false;
      for (i = 0; i < all.length && left > 0; i++) {
        b = all[i]; var J = b.thJ; if (!J) continue;
        if (J.k !== b.A.k || !(b.auto || b.tp) || b.cr != null || b.rt || b.A.rd) { b.thJ = null; continue; }
        if (J.ans) { if (w.t - J.t0 >= K.LAT) { b.thJ = null; use(b, J.ans); } continue; }
        any = true; if (!J.sim) setup(J);
        var need = Math.round((J.pre ? K.LAT : K.T) / K.H), c = Math.min(need - J.n, 10); while (c-- > 0) { stepSim(J); left -= J.sim.length; }
        if (J.n < need) continue;
        if (J.pre) { J.pre = false; J.src = J.sim.map(function (q) { return { S: q.S, A: q.A, W: q.W, man: q.man, thr: q.thr, del: q.del, p: q.p }; }); var p0 = J.src[0].p; J.src.forEach(function (q) { q.p -= p0; }); J.sim = null; continue; }
        var en = end(J); en.pen = J.rk * ((J.hit ? K.HITP : 0) + (J.gap < K.NEARD * K.NEARD ? K.NEARP : 0)); J.res.push(en); J.sim = null; J.m++;
        if (J.m >= J.mv.length) { J.ans = pick(J); if (w.t - J.t0 >= K.LAT) { b.thJ = null; use(b, J.ans); } }
      }
    }
  }
  // 先読みのもと：いまの各艇の写し（sashi1m.js・turnline.js が使う）。p0＝自分の進み
  function snap(L, p0) { return L.map(function (o) { return { S: cS(o.S), A: mind(o), W: cW(o.wall), pts: o.W.pts, man: blind(o), thr: o.inT || 0, del: o.inD || 0, p: wrap(sAt(o.S.x, o.S.z) - p0) }; }); }
  // 先読みの1本を始める用意（entry.js・turnline.js）：写し J.src から艇を作る。先頭（自分）だけ first(A) で試す入り方を持たせる
  function start(J, first) {
    J.n = 0; J.t = J.t0; J.w = null; J.hit = 0; J.gap = 1e9;
    J.sim = J.src.map(function (q, i) { var A = cA(q.A), S = cS(q.S); if (!i) { first(A); A.tk = null; } S._A = q.man ? null : A; return { S: S, A: A, W: cW(q.W), K: { pts: q.pts.slice(), acc: 0 }, man: q.man, thr: q.thr, del: q.del, p: q.p, s: sAt(S.x, S.z) }; });
    J.os = J.sim.map(function (q) { return q.S; });
  }
  return { K: K, N: N, start: start, tick: tick, copyS: cS, copyA: cA, guess: guess, mind: mind, blind: blind, copyW: cW, snap: snap, sAt: sAt, wrap: wrap, risk: risk };
})();
if (typeof module !== 'undefined') module.exports = THK;

;
// ==== js/sashi1m.js
// ===== 1周1Mの差しの入り方（S1M） 56回目 =====
// 得意戦法が差しの自動の艇が、スタートラインを越えたあと、いくつかの入り方を物理で裏の直線まで走らせて比べ、いちばんいいものを選ぶ
//  調べた結果（56回目）：4〜6コースの差しは、1〜3コースより約0.15秒（3m）前で1Mへ来るので、下げて内へ入る損と小さく回る得が打ち消し合い、決まった走り方1つではどれも得にならない。
//  場面ごとに選べば得になる：握ったまま早めに切って先行艇の後ろへ斜めに入る（まくり差し）・内へ寄せてから差す・今までどおり外を回る、のどれがよいかは並びで変わる
//  ・先読みの読み方は think.js と同じ（自分や相手の切り遅れは読めない、ほかの艇は今の作戦のまま）。ただし自分が踏む引き波は読む（読まないと、接触が1.5倍・着順の見込みが約1つ甘くなった）。先に決めた艇の入り方は、あとの艇の先読みに写る
// 画面に依存しない単独のモジュール（node・Worker でも動く）。world.js が毎コマ tick を呼び、選んだ入り方を A.xp に入れる（使うのは autopilot.js）
var S1M = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null;
  var _PH = rq ? rq('./phys.js') : PH, _AP = rq ? rq('./autopilot.js') : AP, _C = rq ? rq('./course.js') : CRS, _TH = rq ? rq('./think.js') : THK, _WK = rq ? rq('./wake.js') : WK, _WM = rq ? rq('./wakemap.js') : WM;
  var K = {
    ON: 1,
    X0: 18, X1: 75,             // 考え始める位置・ここまでに答えが出なければ今までどおり（直線の座標。スタートライン10・マーク150）[m]
    T: 9, XE: -50, H: 1 / 30,   // 先読みの長さの上限 [s]・ここ（裏の直線の x）まで来たら終わり・刻み [s]
    DM: 11,                     // これより内の線の艇は使わない [m]。68回目：16→11（2コースの差しも選ぶ。前は差し構えだけで、内から小さく回っても出口が1号艇と同じ幅24mまで膨らみ、100レースで1着1回だった）
    X2: 78, X3: 116, TOP: 2,   // 見直し（1マークの手前でもう一度だけ読む）：始める位置・ここまでに答えが出なければ1回目のまま [m]・1回目の次点をいくつ比べるか
    BUD: 160,                   // 1コマに進める計算の量 [艇・刻み]（think.js と同じ。区間が重ならないので、重さの最大は変わらない）
    VW: 1, RANK: 7, HITP: 25, NEARP: 10, NEARD: 3.3,   // 終わりの速さの重み [s]・着順1つの重み・当たる入り方・際どい入り方から引く量 [m]（性格で0.4〜1.6倍）
    WE: 2, WD: 14,        // 先読みで自分が踏む引き波を計算する：何刻みごとに・これより遠い波の種は見ない [m]
    MARG: 5                     // 今までの走りより、これ以上よいときだけ選ぶ [m]
  };
  // 入り方：s0 ここから始める [m]、dT 寄せる線（なし＝今の線のまま）[m]、ov 前の艇の後ろを横切ってよい差 [m]、lk 前を見る距離 [m]
  //  f 切り始め（マークの手前 m）、ty 回り方の型（0 差し・1 先マイ）、tl・tt 回り始めのレバーと時間 [s]
  //  マークの近く：横の位置ごとの、マークの約2.7mを回る切り方。[横の位置, 少し切り始める所 f1, その角 d1, 大きく切る所 f2, その角 d2, レバー, 時間, 寄せる量]（1艇・平水・スタート後の速さで、裏の直線までがいちばん速い値。間は直線でつなぐ）
  //  前の先マイの型は大きくふくらみ、差しの型はマークから4〜10m離れて回るので、内が空いていた
  var NR = [[10, 50, 3.5, 29.2, 31.6, 0.46, 1.6, 2.3], [12, 48, 4.5, 29.4, 31, 0.53, 1.77, 1.9], [14, 48.5, 4.8, 29.6, 31.9, 0.48, 1.56, 1.4], [17, 58, 5.6, 29.5, 30.9, 0.54, 1.66, 1], [20, 59, 6.1, 30.1, 30.6, 0.6, 1.7, 0.2], [23, 62, 6.3, 29.8, 30.4, 0.58, 1.7, -0.5], [26, 67, 6.5, 29.8, 29.5, 0.63, 1.74, -0.9], [30, 71, 7, 29.7, 30.6, 0.56, 1.47, -1]];
  function near(z, own) {   // own：寄せずに今の線のまま
    z = Math.max(10, Math.min(30, z)); var i = 0; while (i < NR.length - 2 && NR[i + 1][0] < z) i++;
    var a = NR[i], b = NR[i + 1], k = (z - a[0]) / (b[0] - a[0]), q = a.map(function (x, j) { return x + (b[j] - x) * k; });
    return { s0: 30, ov: 3.3, lk: 40, dT: own ? null : z + q[7], f: q[3] - 5, f1: q[1] - 5, d1: q[2], d2: q[4], sw: 1, ty: 2, tl: q[5], tt: q[6] };
  }
  var WAYS = [
    { s0: 55, dT: 16, ov: 3.3, lk: 28, f: 30, ty: 0, tl: 1, tt: 1.5 },
    { s0: 70, dT: 8, ov: 5, lk: 28, f: 30, ty: 1, tl: 0.85, tt: 1.5 },
    { s0: 40, dT: 12, ov: 3.3, lk: 18, f: 24, ty: 0, tl: 0.45, tt: 0.7 },
    near(14, true), near(14), near(17)
  ];
  // 上から：16mの線へ寄せ、30m手前で握ったまま切る／内へ深く寄せ、30m手前から先マイの型／12mの線へ寄せ、大きく落として差す／今の線のまま・約15mの線・18mの線から、マークの近くを回る（前の6つのうち、選ばれることが少なかった3つは外した）
  var N = { job: 0, way: WAYS.map(function () { return 0; }), none: 0 };
  function wants(w, b) { var A = b.A; return b.auto && b.cr == null && b.wd == null && A.k === 0 && A.mode === 'straight' && (A.cfg && A.cfg.ST) === 'sashi' && !A.pre && !(b.sg && !b.sg.over) && b.S.z > 0 && (!b.s1 ? b.S.z > K.DM && b.S.x > K.X0 && b.S.x < K.X1 : !!(b.s1.end && b.s1.top && b.S.x > K.X2 && b.S.x < K.X3 - 12)); }
  function begin(w, b, all) {
    var L = [b].concat(all.filter(function (o) { return o !== b && o.cr == null && !o.rt; })), p0 = _TH.sAt(b.S.x, b.S.z), two = !!b.s1, r1 = two ? b.s1.r : 0;
    // way：比べる入り方の番号（0＝今までどおり）。2回目は、1回目に選んだもの・今までどおり・次点
    var way = [0]; if (two) b.s1.top.forEach(function (i) { if (way.indexOf(i) < 0) way.push(i); }); else WAYS.forEach(function (q, i) { way.push(i + 1); });
    b.s1 = { m: 0, t0: w.t, wv: w.opt.wake, way: way, two: two, r1: r1, sim: null, res: [], src: _TH.snap(L, p0) };
    N.job++;
  }
  function setup(J) {
    J.n = 0; J.t = J.t0; J.w = null; J.hit = 0; J.gap = 1e9;
    J.sim = J.src.map(function (q, i) { var A = _TH.copyA(q.A), S = _TH.copyS(q.S); if (!i) { A.xp = J.way[J.m] ? WAYS[J.way[J.m] - 1] : null; if (J.way[J.m] !== J.r1) A.xpD = null; if (A.mode === 'straight') A.tk = null; } S._A = q.man ? null : A; return { S: S, A: A, W: _TH.copyW(q.W), K: { pts: q.pts.slice(), acc: 0 }, man: q.man, thr: q.thr, del: q.del, p: q.p, s: _TH.sAt(S.x, S.z) }; });
    J.os = J.sim.map(function (q) { return q.S; });
  }
  // 先読みの中の引き波：ほかの艇の波の種（wake.js）から、点 (x,z) の波を直接計算する（自分の艇のまわりだけなので、強度マップは作らない）
  function waveAt(J, x, z) {
    var h = 0, gx = 0, gz = 0, aer = 0, D2 = K.WD * K.WD;
    for (var k = 1; k < J.sim.length; k++) {
      var P = J.sim[k].K.pts, bh = 0, bx = 0, bz = 0;
      for (var i = 0; i + 1 < P.length; i++) {
        var p = P[i], dx = x - p.x, dz = z - p.z, f; if (dx * dx + dz * dz > D2) continue; f = dx * p.hx + dz * p.hz; if (f > 3 || f < -6) continue;
        var r = _WM.seg(p, P[i + 1], J.t - p.t, x, z); if (!r) continue;
        if (Math.abs(r.h) > Math.abs(bh)) { bh = r.h; bx = r.gx; bz = r.gz; } if (r.aer > aer) aer = r.aer;
      }
      h += bh; gx += bx; gz += bz;
    }
    return { h: h, gx: gx, gz: gz, aer: aer, I: _WM.intensity(h, aer) };
  }
  function stepSim(J) {
    var h = K.H, i, j, q, M = J.sim;
    if (J.wv && J.n % K.WE === 0) J.w = _PH.wave(M[0].S, function (x, z) { return waveAt(J, x, z); });
    for (i = 0; i < M.length; i++) {
      q = M[i]; var thr = q.thr, del = q.del;
      if (!q.man) { _AP.sense(q.A, q.S, J.os, h, null); var o = _AP.step(_PH, q.A, q.S, h); thr = o.r; del = _PH.holdCut(q.S, _PH.stickToDelta(o.th), 19); }
      if (!i) { q.lv = thr; q.dl = del; }   // 先頭の艇の操作（coach.js が読む）
      _PH.step(q.S, { thr: thr, delta: del, wv: i || !J.wv ? null : J.w }, h); _C.hitWall(q.S, q.W, h); _C.hitStand(q.S, h);
    }
    for (i = 0; i < M.length; i++) for (j = i + 1; j < M.length; j++) { var jj = _PH.collide(M[i].S, M[j].S); if (!i) { if (jj > 30) J.hit = Math.max(J.hit, Math.min(1, jj / 300)); var gx = M[0].S.x - M[j].S.x, gz = M[0].S.z - M[j].S.z, gg = gx * gx + gz * gz; if (gg < J.gap) J.gap = gg; } }
    for (i = 0; i < M.length; i++) { q = M[i]; var s = _TH.sAt(q.S.x, q.S.z); q.p += _TH.wrap(s - q.s); q.s = s; }
    J.t += h; if (J.wv) for (i = 1; i < M.length; i++) _WK.emit(M[i].K, M[i].S, J.t, h, _PH.P);
    J.n++;
  }
  // 終わりの位置（裏の直線を進む速さも足す）
  function score(J) {
    var e = J.sim.map(function (q) { var S = q.S, on = S.z < 0 && S.x < 150; return q.p + (on ? K.VW * Math.max(0, -(S.u * Math.cos(S.psi) - S.v * Math.sin(S.psi))) : 0); }), rank = 0;
    for (var i = 1; i < e.length; i++) if (e[i] > e[0]) rank++;
    return { e: e[0], T: J.n * K.H, rank: rank, pen: _TH.risk(J.src[0].A) * (K.HITP * J.hit + (J.gap < K.NEARD * K.NEARD ? K.NEARP : 0)) };
  }
  function val(r) { return r.e - 20 * r.T - K.RANK * r.rank - r.pen; }   // 終わりの時刻が入り方で違うので、20m/s で距離に直してそろえる
  // いちばんいい入り方。いま決めてあるもの（1回目は「今までどおり」）より MARG m 以上よくなければ変えない
  function done(b, J) {
    var sc = J.res.map(val), now = Math.max(0, J.way.indexOf(J.r1)), best = now, o = J.way.map(function (q, i) { return i; });
    o.forEach(function (i) { if (sc[i] > sc[best]) best = i; }); if (sc[best] < sc[now] + K.MARG) best = now;
    var r = J.way[best]; set(b, r, J.r1); if (r) N.way[r - 1]++; else N.none++;
    o.sort(function (x, y) { return sc[y] - sc[x]; });
    b.s1 = { end: true, r: r, top: J.two ? null : [r].concat(o.slice(0, K.TOP).map(function (i) { return J.way[i]; })), res: api.dbg ? J.res : null, bi: best };
  }
  function set(b, r, r1) { if (r === r1) return; b.A.xp = r ? WAYS[r - 1] : null; b.A.xpD = null; b.A.tk = null; }
  // いちばん内の艇：内の線からマークの近くを回り、内を空けない。隣の艇には寄せない
  function lead(w) {
    var all = [w.me].concat(w.rivals);
    all.forEach(function (b) {
      var A = b.A, S = b.S, inn = true, nx = 99, d = S.z - _C.warp(S.x, 1).z;   // d：帯からの横の位置（帯が折れて張り出している場では、その分を引く）
      if (!b.auto || !A || A.k !== 0 || A.mode !== 'straight' || A.pre || A.xp || b.cr != null || b.rt || A.ld1 || (b.sg && !b.sg.over) || !(S.x > 40 && S.x < 70 && S.z > 4 && Math.cos(S.psi) > 0.9)) return;
      A.ld1 = 1;
      all.forEach(function (o) { if (o === b || o.cr != null || o.rt || Math.abs(o.S.x - S.x) > 12 || Math.cos(o.S.psi) < 0.5) return; if (o.S.z - _C.warp(o.S.x, 1).z < d - 1) inn = false; else nx = Math.min(nx, A.m1 != null && o.A && o.A.k === 0 && o.A.m1 != null ? Math.max(o.S.z - _C.warp(o.S.x, 1).z, o.A.m1) : o.S.z - _C.warp(o.S.x, 1).z); });   // 折れのある場：隣の艇も1マークへ向けて外へ動いている途中なので、行き先で見る
      if (!inn || d > 17) return;
      var q = near(A.m1 != null && _C.V.bend < 0 ? Math.min(d, A.m1) : d); q.ld = 1; if (q.dT > nx - 2.9) q.dT = Math.max(d, nx - 2.9); A.xp = q; A.xpD = null; A.tk = null;
    });
  }
  function tick(w, used) {   // 戻り値＝このコマで使った計算の量（think.js はその残りを使う）
    if (!K.ON) return 0; lead(w); var all = [w.me].concat(w.rivals), i, b, left = K.BUD - (used || 0), on = null;
    for (i = 0; i < all.length; i++) { b = all[i]; if (b.s1 && !b.s1.end) { if (b.S.x > (b.s1.two ? K.X3 : K.X1) || b.A.k !== 0 || b.A.mode !== 'straight' || b.A.sw || !b.auto || b.rt) b.s1 = { end: true, r: b.s1.r1 }; else on = b; } }
    while (left > 0) {
      if (!on) { for (i = 0; i < all.length; i++) if (wants(w, all[i]) && (!on || all[i].S.x > on.S.x)) on = all[i]; if (!on) break; begin(w, on, all); }   // マークに近い艇から
      var J = on.s1, end = false; if (!J.sim) setup(J);
      while (left > 0 && !end) { stepSim(J); left -= J.sim.length; end = J.n * K.H >= K.T || J.sim[0].S.z < 0 && J.sim[0].S.x < K.XE; }
      if (!end) break;
      J.res.push(score(J)); J.sim = null; J.m++; if (J.m >= J.way.length) { done(on, J); on = null; }
    }
    return K.BUD - (used || 0) - left;
  }
  var api = { K: K, N: N, WAYS: WAYS, tick: tick, stepSim: stepSim }; return api;
})();
if (typeof module !== 'undefined') module.exports = S1M;

;
// ==== js/turnline.js
// ===== 2マーク以降のターンの線（TLN） 64回目 =====
// 自動の艇が、直線の中ほどで「どの線から・どこで・どう切るか」を、前の艇の引き波も入れて物理で次の直線まで走らせて比べ、いちばん早く抜けられるものを選ぶ
//  ・前は、直線で引き波の筋に乗る損は見ていたが、ターン中に踏む引き波は見ていなかった。後ろの艇は毎ターン引き波で0.2〜0.6秒遅れ、着差が実際の約2倍に開いていた
//  ・先読みのしかたは sashi1m.js と同じ（ほかの艇は今の作戦のまま・切り遅れは読めない）。先頭も選ぶ（74回目から）
// 画面に依存しない単独のモジュール（node・Worker でも動く）。world.js が毎コマ tick を呼び、選んだ入り方を A.xp に入れる（k＝何個目のターンか。使うのは autopilot.js）
var TLN = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null;
  var _TH = rq ? rq('./think.js') : THK, _S1 = rq ? rq('./sashi1m.js') : S1M;
  var K = {
    ON: 1, LB: 999,             // LB：先頭（前 AH m に艇がいない）が線を選ぶのは、後ろ LB m 以内に艇がいるとき [m]。999＝いつも選ぶ（74回目。前は25で、余裕のある先頭は遅い線のまま回り、まくりに追いつかれていた）
    X0: 10, X1: 92,             // 考え始める位置・ここまでに答えが出なければ今までどおり（直線の座標。中央0・マーク150）[m]。87回目：38→10（決めるのが遅く、寄せる動きが遅れる艇がいた）
    AH: 110, SIDE: 20, NB: 3,   // 一緒に走らせる相手：前 AH m・後ろと横 SIDE m まで、近い順に NB 艇
    T: 13, XE: 60,              // 先読みの長さの上限 [s]・次の直線のここまで来たら終わり（直線の座標で中央の手前）[m]
    BUD: 160,                   // 1コマに進める計算の量 [艇・刻み]（think.js・sashi1m.js と合わせてこの量まで）
    HITP: 25, NEARP: 10, NEARD: 3.3,   // 当たる・際どい線から引く量 [m]（性格で0.4〜1.6倍）
    NEAR: 2.5, MARG: 2                     // 今までの走りより、これ以上よいときだけ選ぶ [m]
  };
  // 線の候補。dT 寄せる線 [m]、f 切り始め（マークの手前 m。K.CUT が足される）、ty 回り方の型（0 差し・1 先マイ・2 まくり）、tl・tt 回り始めのレバーと時間 [s]
  function way(dT, f, ty, tl, tt) { return { s0: 0, ov: 3.3, lk: 34, dT: dT, f: f, ty: ty, tl: tl, tt: tt }; }
  // 87回目：候補を今の旋回（78回目の物理）に合わせ直した。前は曲がりやすかったころの値のままで、線の好みが1m違うだけで1周0.5秒遅い回り方しか選べない艇がいた
  //  どの線でも、先頭がふつうに回るときと同じレバー（0.55×1.2秒）と切り始め（マークの手前 23.5〜24.5m）＝どの線でも同じ速さ（検証/tlgrid.js。1艇・平水。もっと速い切り始めもあるが、1着のタイムが実測より1.5秒速くなるので使わない）
  var WAYS = [way(8, 23, 0, 0.5, 1.1), way(10, 24, 0, 0.5, 1.1), way(12, 23.5, 1, 0.55, 1.2), way(14, 23.5, 1, 0.55, 1.2), way(16, 23.5, 1, 0.55, 1.2), way(18, 23.5, 1, 0.55, 1.2), way(20, 23.5, 1, 0.55, 1.2), way(23, 24.5, 1, 0.55, 1.2), way(23, 30, 2, 1, 0), way(26, 23, 1, 0.55, 1.2), way(26, 30, 2, 1, 0), way(29, 23, 1, 0.55, 1.2), way(29, 30, 2, 1, 0), way(32, 30, 2, 1, 0)];
  var N = { job: 0, way: WAYS.map(function () { return 0; }), none: 0, late: 0 };
  var sg = (rq ? rq('./util.js') : UTL).sgn;
  function wants(b) {
    var A = b.A, S = b.S, s; if (!b.auto || b.cr != null || b.wd != null || b.rt || A.k < 1 || A.mode !== 'straight' || A.fin || A.rcv || A.rd || A.wd || A.pre || b.tlK === A.k) return false;
    s = S.x * sg(A); return s > K.X0 && s < K.X1 - 25 && S.z * sg(A) > 2 && Math.cos(S.psi) * sg(A) > 0.9 && S.u > 12;
  }
  function begin(w, b, all) {
    var p0 = _TH.sAt(b.S.x, b.S.z), L = [], lead = true, back = 999; b.tlK = b.A.k;
    all.forEach(function (o) { if (o === b || o.cr != null || o.rt) return; var p = _TH.wrap(_TH.sAt(o.S.x, o.S.z) - p0); if (p > 0 && p < K.AH) lead = false; if (p <= 0) back = Math.min(back, -p); if (p < K.AH && p > -K.SIDE) L.push({ b: o, d: Math.abs(p) }); });
    if (lead && back > K.LB) return;
    L.sort(function (x, y) { return x.d - y.d; }); L = [b].concat(L.slice(0, K.NB).map(function (q) { return q.b; }));
    b.tl = { m: 0, k: b.A.k, t0: w.t, eT: b.A.ep && b.A.ep.k === b.A.k ? b.A.ep.eT : null, wv: w.opt.wake && L.length > 1, res: [], sim: null, src: _TH.snap(L, p0) };
    N.job++;
  }
  function pack(m, k) { if (!m) return null; var o = {}, q = WAYS[m - 1]; for (var i in q) o[i] = q[i]; o.k = k; return o; }
  function score(J) {
    var q = J.sim[0], S = q.S, V = S.u * Math.cos(S.psi) - S.v * Math.sin(S.psi);
    return q.p + Math.abs(V) - 21 * J.n * _S1.K.H - _TH.risk(J.src[0].A) * (K.HITP * J.hit + (J.gap < K.NEARD * K.NEARD ? K.NEARP : 0));   // 終わりの速さ1m/s＝約1m。時間は21m/sで距離に直す
  }
  function tick(w, used) {   // 戻り値＝このコマで使った計算の量
    if (!K.ON) return 0; var all = [w.me].concat(w.rivals), i, b, J, left = K.BUD - (used || 0), on = null;
    for (i = 0; i < all.length; i++) { b = all[i]; J = b.tl; if (!J) continue; if (b.A.k !== J.k || b.A.mode !== 'straight' || !b.auto || b.cr != null || b.wd != null || b.S.x * sg(b.A) > K.X1) { b.tl = null; N.late++; } else on = b; }
    while (left > 0) {
      if (!on) { for (i = 0; i < all.length; i++) if (wants(all[i]) && (!on || all[i].S.x * sg(all[i].A) > on.S.x * sg(on.A))) on = all[i]; if (!on) break; begin(w, on, all); if (!on.tl) { on = null; continue; } }
      J = on.tl; if (!J.sim) _TH.start(J, function (A) { A.xp = pack(J.m, J.k); }); var end = false, q = J.sim[0].S, dr = sg(on.A);
      while (left > 0 && !end) { _S1.stepSim(J); left -= J.sim.length; end = J.n * _S1.K.H >= K.T || q.z * dr < 0 && q.x * dr < K.XE; }
      if (!end) break;
      J.res.push(score(J)); J.sim = null;
      while (K.NEAR && J.eT != null && J.m < WAYS.length && Math.abs(WAYS[J.m].dT - J.eT) > K.NEAR) { J.m++; J.res.push(-1e9); }   // 直線は、決めた線の近くだけから選ぶ
      if (++J.m > WAYS.length) { var r = J.res, best = 0; r.forEach(function (v, n) { if (v > r[best]) best = n; }); if (best && r[best] < r[0] + K.MARG) best = 0; if (best) { on.A.xp = pack(best, J.k); N.way[best - 1]++; } else N.none++; if (api.dbg) api.dbg(on, J, best); on.tl = null; on = null; }
    }
    return K.BUD - (used || 0) - left;
  }
  var api = { K: K, N: N, WAYS: WAYS, tick: tick }; return api;
})();
if (typeof module !== 'undefined') module.exports = TLN;

;
// ==== js/world.js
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

;
// ==== js/coach.js
// ===== 師匠のお手本（CCH）：師匠が今この艇に乗っていたらどう走るかを、CPUと同じ考え方で計算する =====
// 画面に依存しない単独のモジュール（node でも require できる）。世界は読むだけで、走りには手を出さない。描くのは coach_draw.js
//  ・師匠＝もう1人の自動運転。艇の状態（位置・速さ・機力）は自分の艇そのもの、頭（戦法・性格・腕）は師匠。進路・譲り合い・差しの入り方・線選び・先読みは、CPUと同じ autopilot・plan・sashi1m・turnline・think をそのまま使う
//    → CPUのターンや水の力の計算を直すと、お手本も一緒に変わる。ここには線の形も切り始めの位置も書いていない
//  ・毎コマ、今の自分の艇を見て考える（艇が線から外れれば、そこからの直し方になる）。EV 秒ごとに T 秒先まで物理で走らせ、その通り道を線に、LEAD 秒先の操作を印にする（人が見て手を動かすまでの遅れの分、先を見せる）
//  ・LEAD 秒先までは、いまの自分のスティックが印へ動いていくと見て走らせる（人のほうが早く切っていれば、その分を印が戻す。前は師匠がすぐ操作すると見ていて、印にすぐ付いていく人ほど早く切ることになり、1マークの手前の小回り防止ブイに当たった）
//  ・印は RTH・RR より速くは動かさない（考えが変わっても飛ばない）。小さな直しでは動かさず、滑り出して滑り込む（tick の終わり）
// 使い方： var c = CCH.make(w, { tac, pr, ab }); 毎コマ WLD.step のあとに CCH.tick(c, h)。c.on・c.mark { th, r }・c.path・c.cut を読む
var CCH = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null;
  var _W = rq ? rq('./world.js') : WLD, _PH = rq ? rq('./phys.js') : PH, _AP = rq ? rq('./autopilot.js') : AP, _TH = rq ? rq('./think.js') : THK, _S1 = rq ? rq('./sashi1m.js') : S1M, _TL = rq ? rq('./turnline.js') : TLN, _SK = rq ? rq('./skill.js') : SKL, _LU = rq ? rq('./lineup.js') : LUP, _SL = rq ? rq('./stick_low.js') : SLOW, _U = rq ? rq('./util.js') : UTL, _AS = rq ? rq('./assist.js') : AS, D = Math.PI / 180;
  var K = {
    EV: 0.25, T: 5, NB: 3, NEAR: 40,   // 線を作り直す間隔・先の長さ [s]、一緒に走らせる相手の数・範囲 [m]
    W: 10, S0: 8, S1: 4, Z0: 0.3,      // 印の動き：なめらかさ [1/s]・直線とターンで、これ以上変わったときだけ動かす [°]・直線でこれより小さい舵は中央 [°]
    BUD: 40, THB: 60,                  // 1コマに進める計算の量 [艇・刻み]：線・考え（think.js などの BUD のうち、師匠に使う分）
    LEAD: 0.4,                         // 印が見せる先 [s]
    AVG: 0.3,                          // 印にする操作は、この幅の前後をならす [s]
    RTH: 330, RR: 5,                   // 印の動く速さの上限 [°/s]・[1/s]
    SEMI: 45,                          // セミアシストが出口で戻し始めたら、直線に出るまで、印をこれより内に置く [°]（外のままだと、セミが直線の向きを保ち続けて次のターンを切れない）
    CUT: 12                            // モーター角がこれを越えたら「切り始め」[°]
  };
  var AB0 = { start: 85, stam: 80, turn: 85, prop: 80, maint: 70 };   // 師匠の能力を渡されないとき
  // モーター角 [rad 左＋] → スティックの角度 [° 右＋]。いまの設定の逆を探す：ハンドルの効き方（SLOW.K.CV）・低速の効き・セミアシストが補う分も含める。S＝その時の艇の速さと回頭
  function stickOf(S, dl) {
    var semi = _AS.C.ON && S.u >= 4, lo = -90, hi = 90, d, i, m; if (!semi && Math.abs(dl) < 0.15 * D) return 0;
    for (i = 0; i < 13; i++) { m = (lo + hi) / 2; d = _SL.delta(_PH, S, m); if (semi) d += _AS.damp(_PH, S, m, d); if (d > dl) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }
  // 相手の艇の写し：師匠の考えの中だけで使う。先読みの計算を始めさせない（本物の艇の考えには触らない）
  function other(w, b) { return Object.create(b, { tl: { value: null, writable: true }, tlK: { get: function () { return b.A.k; } }, thJ: { value: null, writable: true }, thT: { get: function () { return w.t; } }, s1: { value: { end: true }, writable: true } }); }
  function make(w, m) { m = m || {}; var c = { w: w, m: { tac: m.tac || 'sen', pr: m.pr == null ? 0.5 : m.pr, ab: m.ab || AB0 }, g: null, on: false, path: null, cut: null, mark: { th: 0, r: 0 }, ev: 0, J: null }; return c; }
  function off(c) { c.on = false; c.g = c.path = c.cut = c.J = null; }
  // いま手本を出してよいか：手動で、ラインを越えてからゴールまで
  function can(w) { var b = w.me, S = b.S; return w.go && !b.auto && !b.tp && b.cr == null && b.wd == null && !b.rt && !S.cap && !!(!w.sg || b.sg && b.sg.over) && !(b.pt && !b.pt.set); }
  function begin(c) {
    var w = c.w, me = w.me, m = c.m, t = _LU.tacOf(m.tac, me.co), A = _W.mindA(me, t, m.pr), q = { S: {}, ab: m.ab };
    _SK.fit(q, t); A.next = Math.cos(me.S.psi) >= 0 ? 0 : 1; A.k = me.tcH || 0; A._pOff = 0;
    c.t0 = w.t0; c.S = me.S;
    var g = { i: -1, fr: me.fr, co: me.co, S: me.S, W: me.W, wall: me.wall, A: A, sk: q.sk, ab: m.ab, auto: true, tp: null, cr: null, wd: null, rt: null, sg: me.sg, pt: me.pt, inT: 0, inD: 0 };
    c.g = { me: g, rivals: w.rivals.map(function (b) { return other(w, b); }), opt: w.opt, sg: w.sg, t: w.t };
    c.ev = 0; c.J = null; c.on = true; c.path = null; c.mark.th = 0; c.mark.r = 1; c.mark.on = false; c.mark.v = c.mark.to = 0;
  }
  // スティックの角度 → モーター角 [rad]。stickOf の逆
  function dlOf(S, th) { var d = _SL.delta(_PH, S, th); return _AS.C.ON && S.u >= 4 ? d + _AS.damp(_PH, S, th, d) : d; }
  // 切り始めたとき：出口の向きを、コースの向きから測り直す。CPU は切り始めの艇の向きから測るので、人が先に曲がり始めていると、その分だけ回りすぎるまで出口と見なさず、直線でもターンの操作のままになる（59回目の技ターンと同じ決め方）
  function base(A, S, was) { if (A.mode === 'turn' && was !== 'turn' && !A.rd) A.h0 = S.psi - _U.wrapStep(S.psi - (A.next === 0 ? 0 : Math.PI)); return A.mode; }
  // LEAD 秒先までは、人の手が動かしている：今のスティックから、いま見えている印へ動いていくと見る。師匠の操作はそのあと
  function hand(J, q) {
    var f = (J.n + 1) * _S1.K.H / Math.max(0.01, K.LEAD); q.man = f <= 1; if (!q.man) return;
    q.thr = J.r0 + (J.r1 - J.r0) * f; q.del = J.d0 + (J.d1 - J.d0) * f;
  }
  // ---- 線：今の操作の考えのまま、物理で T 秒先まで走らせる ----
  function planTick(c) {
    var w = c.w, g = c.g.me, J = c.J, left = K.BUD, i, q, o;
    if (!J) {
      if (w.t < c.ev) return; c.ev = w.t + K.EV; var S = g.S, L = [];
      c.g.rivals.forEach(function (b) { if (b.cr != null || b.rt || b.S.cap) return; var d = Math.hypot(b.S.x - S.x, b.S.z - S.z); if (d < K.NEAR) L.push({ b: b, d: d }); });
      L = [g].concat(L.sort(function (a, b) { return a.d - b.d; }).slice(0, K.NB).map(function (e) { return e.b; }));
      J = c.J = { t0: w.t, wv: w.opt.wake && L.length > 1, src: _TH.snap(L, _TH.sAt(S.x, S.z)), P: [] }; var tk = g.A.tk; _TH.start(J, function () {}); J.sim[0].A.tk = tk;
      J.d0 = w.me.inD || 0; J.r0 = w.me.inT || 0; J.d1 = c.mark.on ? dlOf(w.me.S, c.mark.th) : J.d0; J.r1 = c.mark.on ? c.mark.r : J.r0;
      J.md = g.A.mode; left -= 10;
    }
    while (left > 0 && J.n * _S1.K.H < K.T) {
      q = J.sim[0]; hand(J, q); _S1.stepSim(J); J.md = base(q.A, q.S, J.md); left -= J.sim.length; o = q.S;
      J.P.push({ t: J.t0 + J.n * _S1.K.H, x: o.x, z: o.z, psi: o.psi, u: o.u, v: o.v, r: o.r, dl: q.dl, th: q.lv, turn: q.A.mode === 'turn', k: q.A.k });
    }
    if (J.n * _S1.K.H < K.T) return;
    c.J = null; c.path = J.P; c.cut = null;
    for (i = 0; i < J.P.length; i++) if (J.P[i].turn && Math.abs(J.P[i].dl) > K.CUT * D) { if (i) c.cut = J.P[i]; break; }   // もう切っているときは出さない
  }
  // 時刻 t の操作（前後 AVG 秒の平均）
  function at(P, t) { var h = _S1.K.H, i = (t - P[0].t) / h, a = Math.max(0, Math.round(i - K.AVG / h)), b = Math.min(P.length - 1, Math.round(i + K.AVG / h)), d = 0, r = 0, n = 0; for (var j = Math.min(a, P.length - 1); j <= b; j++) { d += P[j].dl; r += P[j].th; n++; } j = P[Math.max(0, Math.min(P.length - 1, Math.round(i)))]; return n ? { dl: d / n, r: r / n, q: j } : { dl: j.dl, r: j.th, q: j }; }
  function step1(v, to, m) { return v + Math.max(-m, Math.min(m, to - v)); }
  function tick(c, h) {
    var w = c.w; if (!can(w)) { if (c.on || c.g) off(c); return; }
    if (!c.g || c.t0 !== w.t0 || c.S !== w.me.S || c.g.rivals.length !== w.rivals.length) begin(c);
    var g = c.g.me, A = g.A, S = g.S, u; c.g.t = w.t; g.inT = w.me.inT; g.inD = w.me.inD; A.cch = 1; A.fin = w.me.A.fin; A.er = A.em = _SK.mean(g);
    // 考え：CPU と同じ順番（world.js の step）。使う計算の量だけ小さくする
    var use = _TL.K.BUD - K.THB; u = use + _S1.tick(c.g, use); _TH.tick(c.g, u + _TL.tick(c.g, u));
    _AP.sense(A, S, w._all, h, w.opt.wake ? w.waveOf(w.me) : null); var md = A.mode; _AP.step(_PH, A, S, h); base(A, S, md);
    planTick(c); if (!c.path) return;
    // 印：手で追えるように、小さな直しでは動かさず（直線は S0°、ターンは S1° 以上変わったとき）、動くときは滑り出して滑り込む。その遅れ 2/W 秒の分だけ、先の操作を読む
    var M = c.mark, tl = w.t + K.LEAD + 2 / K.W, p = at(c.path, tl), st = !p.q.turn && !at(c.path, tl + 0.4).q.turn, th, a;
    th = Math.abs(p.dl) < K.Z0 * D && st ? 0 : stickOf(p.q, p.dl);
    if (_AS.C.ON && _AS.st.mode === 1) c.sx = true; else if (Math.abs(S.x) < _AS.C.X_MARK) c.sx = false; if (c.sx) th = Math.max(-K.SEMI, th);
    if (Math.abs(th - M.to) > (st ? K.S0 : K.S1) || th === 0) M.to = th;
    a = K.W * K.W * (M.to - M.th) - 2 * K.W * M.v; M.v = Math.max(-K.RTH, Math.min(K.RTH, M.v + a * h)); M.th += M.v * h;
    M.r = step1(M.r, at(c.path, w.t + K.LEAD).r, K.RR * h); M.dl = p.dl; M.on = true;
  }
  return { K: K, make: make, tick: tick, can: can, off: off, stickOf: stickOf };
})();
if (typeof module !== 'undefined') module.exports = CCH;

;
// ==== js/race.js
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

;
// ==== js/replay_rec.js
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

;
// ==== js/review.js
// ===== レースの振り返り（RVW）：リプレイの記録から、自分のレースで実際に起きたことを割り出す =====
// 画面に依存しない単独のモジュール（node でも動く）。ことばは作らない（統合版の師匠の助言が、ここの結果を口調に直す）
//  facts(D) ＝ { pl 着順（失格は 0）, n 完走した艇の数, auto 自動運転の割合 0〜1, items: [{ k 種類, good, t 場面の時刻, name 場面, ... }] }  items は大事な順
//  損は「同じ所を走るのにかかった時間」を、同じレースのほかの艇の真ん中の値と比べて出す。原因は、その間の記録に実際に残っていることだけを挙げる（なければ cause は null）
var RVW = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, _C = rq ? rq('./course.js') : CRS, _R = rq ? rq('./race.js') : RACE, _P = rq ? rq('./replay_rec.js') : RPR;
  var K = {
    IN: 60, OUT: 60,        // ターンとして見る範囲：マークの手前・過ぎたあと [m]（航跡の要点 track_brief.js と同じ）
    LOSS: 0.4,              // これより多くかかったら「損」とみる [s]
    ST_BAD: 0.20, ST_GOOD: 0.12, ST_REF: 0.13,   // 遅いスタート・良いスタート・目標にする ST [s]
    SV: 0.2, SV_T: 0.3,     // 切りすぎ：ペラが空気を噛んだ量と、続いた時間 [s]
    WK_T: 0.5, WK_S: 1.5,   // 引き波：ターン・直線で、泡の中か空気を噛んでいた時間 [s]
    WIDE: 5, LATE: 4,       // ほかの艇の真ん中の値より、出口が何m外か・切り始めが何m遅いか
    LEV_HI: 0.75, SLOW: 1.5, // 落としが足りない：いちばん放したときのレバー。落としすぎ：最低の速さが真ん中の値より何m/s遅いか
    GAS: 0.4,               // 全開に戻すのが、ほかの艇の真ん中の値より何秒遅いか
    AUTO: 0.3               // 自動運転がこの割合を超えた区間は、操作のことを言わない
  };
  var HALF = _R.LEN / 2, E1 = _C.M1.x - _C.LINE_X, T = HALF - 2 * _C.M1.x;   // 半周・ラインから1Mまで・ターン1つの進み
  function med(a) { if (!a.length) return null; a = a.slice().sort(function (x, y) { return x - y; }); var m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; }
  function name(k) { return (Math.floor(k / 2) + 1) + '周' + (k % 2 + 1) + 'マーク'; }
  // 艇 i が進み s [m] に届いた時刻。競走から外れたあとは数えない
  function cross(D, i, s) {
    var out = D.bs[i].out; for (var n = 1; n < D.n; n++) { var b = _P.get(D, i, n, 'p'); if (b < s) continue; var a = _P.get(D, i, n - 1, 'p'), t = D.t0 + (n - 1 + (b > a ? Math.max(0, Math.min(1, (s - a) / (b - a))) : 0)) * D.dt; return out != null && t > out ? null : t; } return null;
  }
  function lead(D) { var j = 0, m = -1e9; D.bs.forEach(function (b, i) { var p = _P.get(D, i, D.n - 1, 'p') + (b.dq ? -1e6 : 0); if (p > m) { m = p; j = i; } }); return j; }
  // 場面の並び：自分が各ターンに入る時刻（途中で外れたあとは先頭の艇）
  function turns(D) {
    var L = [], j = lead(D), k, t; for (k = 0; k < D.laps * 2; k++) { t = cross(D, 0, k * HALF + E1 - K.IN); if (t == null) t = cross(D, j, k * HALF + E1 - K.IN); if (t != null) L.push({ k: k, t: t, name: name(k) }); } return L;
  }
  // 艇 i の、時刻 a〜b の数字。sg＝1：1マーク・−1：2マーク・0：直線
  function stat(D, i, a, b, sg) {
    var o = { umin: 1e9, lev: 1, low: 0, sv: 0, wk: 0, bar: 0, zMax: 0, cut: null, gas: null, auto: 0, tech: 0, n: 0, tU: a, tSv: null, tWk: null }, n0 = Math.max(0, Math.ceil((a - D.t0) / D.dt)), n1 = Math.min(D.n - 1, Math.floor((b - D.t0) / D.dt)), g = function (n, k) { return _P.get(D, i, n, k); };
    for (var n = n0; n <= n1; n++) {
      var t = D.t0 + n * D.dt, u = g(n, 'u'), th = g(n, 'thr'), fl = g(n, 'fl'), x = g(n, 'x') * sg, z = g(n, 'z') * sg; o.n++;
      if (u < o.umin) { o.umin = u; o.tU = t; } if (th < o.lev) o.lev = th; if (th < 0.9) o.low += D.dt; if (fl & 4) o.auto++; if (fl & 8) o.tech++;
      if (g(n, 'sv') > K.SV) { o.sv += D.dt; if (o.tSv == null) o.tSv = t; } if (g(n, 'cap') < 0.97 || g(n, 'vent') > 0.25) { o.wk += D.dt; if (o.tWk == null) o.tWk = t; } if (g(n, 'bar') > 0.1) o.bar += D.dt;
      if (sg) { if (z < 0) o.zMax = Math.max(o.zMax, -z); if (o.cut == null && x > _C.M1.x - 45 && g(n, 'delta') > 8 * Math.PI / 180) o.cut = x - _C.M1.x; if (th < 0.9) o.gas = null; else if (o.gas == null && z < 0) o.gas = t; }
    }
    o.auto = o.n ? o.auto / o.n : 1; o.tech = o.n ? o.tech / o.n : 0; if (sg && o.gas == null) o.gas = b; return o;
  }
  // 時刻 t の並び（枠番）。外れた艇は入れない
  function order(D, t) {
    return D.bs.map(function (b, i) { return { fr: b.fr, i: i, x: b.out != null && b.out <= t, f: b.fin != null && b.fin <= t ? b.fin : 1e9, p: _P.at(D, i, t, {}).p }; }).filter(function (q) { return !q.x; }).sort(function (a, b) { return a.f - b.f || b.p - a.p; }).map(function (q) { return q.fr; });
  }
  function hitsIn(D, a, b) { var me = D.me; return D.hits.filter(function (h) { return h.t >= a && h.t <= b && (h.a === me || h.b === me); }).map(function (h) { return { t: h.t, fr: h.a === me ? h.b : h.a, J: h.J }; }); }
  // 区間ごとの損得。ターン（マークの手前 IN〜過ぎて OUT）と、その間の直線
  function parts(D) {
    var L = [], k, s1, s2; for (k = 0; k < D.laps * 2; k++) { var c = k * HALF + E1; s1 = c - K.IN; s2 = c + T + K.OUT; L.push({ k: k, turn: true, a: s1, b: s2, name: name(k) }); s1 = s2; s2 = Math.min(c + HALF - K.IN, D.laps * _R.LEN - 1); L.push({ k: k, turn: false, a: s1, b: s2, name: k === D.laps * 2 - 1 ? '最後の直線' : name(k) + 'のあとの直線' }); }
    // 1周1マークの「前」は、並び（コース）で見る。助走の差で外の艇が先に近づくので、その時点の前後では比べられない
    return L.map(function (q) {
      var a = cross(D, 0, q.a), b = cross(D, 0, q.b); if (a == null || b == null) return null; var sg = q.turn ? q.k % 2 ? -1 : 1 : 0;
      q.t0 = a; q.t1 = b; q.me = stat(D, 0, a, b, sg); q.ot = []; for (var i = 1; i < D.bs.length; i++) { var c = cross(D, i, q.a), d = cross(D, i, q.b); if (c != null && d != null) q.ot.push({ d: d - c, s: stat(D, i, c, d, sg), gas: 0, c: c }); }
      if (q.ot.length < 2) return null; q.loss = b - a - med(q.ot.map(function (o) { return o.d; })); q.best = q.ot.every(function (o) { return o.d > b - a; });
      var o0 = q.k || !q.turn ? order(D, a) : D.bs.filter(function (x) { return !x.dq || x.out > b; }).sort(function (x, y) { return x.co - y.co; }).map(function (x) { return x.fr; }), o1 = order(D, b), m0 = o0.indexOf(D.me), m1 = o1.indexOf(D.me); q.r0 = m0 + 1; q.r1 = m1 + 1;
      q.lost = o1.slice(0, m1).filter(function (f) { return o0.indexOf(f) > m0; }); q.won = o1.slice(m1 + 1).filter(function (f) { var j = o0.indexOf(f); return j >= 0 && j < m0; }); return q;
    }).filter(Boolean);
  }
  // 損の原因：記録に残っていることを、はっきりしている順に見る
  function why(D, q) {
    var m = q.me, md = function (f) { return med(q.ot.map(f).filter(function (x) { return x != null; })); }, h = hitsIn(D, q.t0, q.t1).filter(function (x) { return x.J > 60; }).sort(function (a, b) { return b.J - a.J; })[0];
    if (h) return { cause: 'hit', fr: h.fr, t: h.t };
    var mk = D.marks.filter(function (x) { return x.a === D.me && x.t >= q.t0 && x.t <= q.t1; })[0]; if (mk) return { cause: 'mark', t: mk.t };
    if (m.auto > K.AUTO) return { cause: null };
    if (!q.turn) return m.wk > K.WK_S ? { cause: 'wakeS', t: m.tWk } : m.low > 1 ? { cause: 'lever' } : { cause: null };
    if (m.tech > K.AUTO) return m.wk > K.WK_T ? { cause: 'wake', t: m.tWk } : { cause: null };
    if (m.sv >= K.SV_T) return { cause: m.lev > K.LEV_HI ? 'overFast' : 'over', t: m.tSv };
    if (m.wk > Math.max(K.WK_T, md(function (o) { return o.s.wk; }) + 0.3)) return { cause: 'wake', t: m.tWk };
    var wide = m.zMax - md(function (o) { return o.s.zMax; }), late = m.cut != null ? m.cut - md(function (o) { return o.s.cut; }) : 0, slow = md(function (o) { return o.s.umin; }) - m.umin, gas = m.gas - q.t0 - md(function (o) { return o.s.gas - o.c; });
    if (wide > K.WIDE) return { cause: m.lev > K.LEV_HI ? 'fast' : late > K.LATE ? 'late' : 'wide', m: Math.round(wide) };
    if (slow > K.SLOW) return { cause: 'slow', kmh: Math.round(slow * 3.6) };
    if (gas > K.GAS) return { cause: 'gas', s: gas };
    return { cause: null };
  }
  function start(D) {
    var b = D.bs[0], st = b.st, i, a = 0, n = 0, off = false; if (st == null) return null;
    for (i = 0; i < D.n; i++) { var t = D.t0 + i * D.dt; if (t > st) break; if (t < -2) continue; n++; if (_P.get(D, 0, i, 'fl') & 4) a++; if (b.oko != null && t > b.oko + 0.8 && _P.get(D, 0, i, 'thr') < 0.85) off = true; }
    var o = D.bs.filter(function (x) { return x.st != null && x.dq !== 'F' && x !== b; }).map(function (x) { return x.st; });
    return { st: st, auto: n ? a / n > K.AUTO : true, off: off, rank: o.filter(function (x) { return x < st; }).length + 1, med: med(o) };
  }
  function facts(D) {
    var b = D.bs[0], fin = D.bs.filter(function (x) { return x.fin != null && !x.dq; }).sort(function (p, q) { return p.fin - q.fin; }), pl = fin.indexOf(b) + 1, L = [], S = start(D), P = parts(D), i, n = 0, a = 0;
    for (i = 0; i < D.n; i++) { var t = D.t0 + i * D.dt; if (t < -2 || b.fin != null && t > b.fin || b.out != null && t > b.out) continue; n++; if (_P.get(D, 0, i, 'fl') & 4) a++; }
    var F = { pl: pl, n: fin.length, dq: b.dq, auto: n ? a / n : 1, st: S && S.st, items: L };
    // 失格・反則
    if (b.dq === 'F') L.push({ k: 'F', t: 0, name: 'スタート', st: S ? S.st : null, auto: S ? S.auto : false }); if (b.dq === 'L') L.push({ k: 'L', t: 0, name: 'スタート' }); if (b.dq === '失') L.push({ k: 'short', t: b.out, name: '近道' });
    if (b.dq === '転') { var h = hitsIn(D, b.out - _R.K.CAP_T, b.out + 0.1).pop(); L.push({ k: b.rs === '外' ? 'capHit' : 'cap', t: b.out, name: '転覆', fr: h ? h.fr : null }); }
    var fo = D.fouls.filter(function (f) { return f.a === D.me; })[0]; if (fo) L.push({ k: b.dq === '妨' ? 'foulCap' : fo.ov ? 'foulOv' : 'foul', t: fo.t, name: '反則', fr: fo.b, how: fo.k });
    // いちばん損をした所（多くて2つ）
    P.filter(function (q) { return q.loss >= K.LOSS && !(q.me.auto > K.AUTO && !hitsIn(D, q.t0, q.t1).length); }).map(function (q) { var w = why(D, q), it = { k: q.turn ? 'turn' : 'str', t: w.t != null ? w.t : q.turn ? q.t0 + 1.5 : q.t0, name: q.name, n: q.k, loss: q.loss, lost: q.lost, r0: q.r0, r1: q.r1 }; for (var j in w) if (j !== 't') it[j] = w[j]; return it; })
      .sort(function (x, y) { return (y.cause ? y.loss : y.loss * 0.5) + y.lost.length * 0.3 - (x.cause ? x.loss : x.loss * 0.5) - x.lost.length * 0.3; }).slice(0, 2).forEach(function (x) { L.push(x); });
    if (S && !S.auto && !b.dq && S.st >= K.ST_BAD && S.med != null && S.st > S.med + 0.03) L.push({ k: 'stBad', t: 0, name: 'スタート', st: S.st, off: S.off, s: S.st - K.ST_REF });
    // 体力：ゴールの前になくなった
    if (b.stam != null && !b.dq) for (i = 0; i < D.n; i++) { t = D.t0 + i * D.dt; if (b.fin != null && t > b.fin - 8) break; if (t > 0 && _P.get(D, 0, i, 'st') <= 0.05) { L.push({ k: 'stam', t: t, name: '体力切れ' }); break; } }
    // 良かった所（1つ）
    var g = null; P.forEach(function (q) { if (q.me.auto > K.AUTO) return; var v = q.won.length * 0.6 + (q.turn && q.best ? 0.4 : 0) - q.lost.length; if (q.turn && v > 0.3 && (!g || v > g.v)) g = { k: q.won.length ? 'pass' : 'best', good: true, t: q.t0 + 1.5, name: q.name, won: q.won, r0: q.r0, r1: q.r1, v: v }; });
    if (S && !S.auto && !b.dq && S.st <= K.ST_GOOD && S.rank <= 2 && (!g || g.v < 0.7)) g = { k: 'stGood', good: true, t: 0, name: 'スタート', st: S.st, rank: S.rank };
    if (g) { delete g.v; L.push(g); }
    return F;
  }
  return { K: K, turns: turns, facts: facts, parts: parts };
})();
if (typeof module !== 'undefined') module.exports = RVW;

;
// ==== js/sim.js
// ===== シミュレーションの中身（SIM）：1レースを描画なしで走らせる・まとめて集計する =====
// 画面に依存しない単独のモジュール（node・Worker でも動く）。ボタンや表示は racelog.js
var SIM = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null;
  var _W = rq ? rq('./world.js') : WLD, _R = rq ? rq('./race.js') : RACE, _P = (rq ? rq('./phys.js') : PH).P, _MO = rq ? rq('./motor.js') : MOT, _SK = rq ? rq('./skill.js') : SKL, _TN = rq ? rq('./tune.js') : TUN;
  var VER = '212回目'; // 走りに関わるファイルを変えたら上げる（結果に付く）
  var DEF = {}; for (var k0 in _P) DEF[k0] = _P[k0]; // 設定のスライダーで変わる前の物理の値。シミュレーションはいつもこの値で走る
  var rng = (rq ? rq('./util.js') : UTL).rng;
  // レース番号 no（1〜）の組み合わせ。同じ番号ならいつも同じ → 直す前と後を同じ相手どうしで比べられる
  function setup(no) {
    var r = rng(no * 7919), st = [], pr = [], PR = [0.2, 0.5, 0.8];
    for (var i = 0; i < 5; i++) { st.push(r() < 0.5 ? 'sashi' : 'makuri'); pr.push(PR[Math.floor(r() * 3)]); }
    var rm = _MO.rng(no * 6271 + 17), mo = []; for (i = 0; i < 6; i++) mo.push(_MO.gen(rm));   // 47回目：機力（戦法・性格の乱数とは別の列なので、組み合わせは前の回と同じ）
    var ra = _MO.rng(no * 5231 + 29), ab = []; for (i = 0; i < 6; i++) ab.push(_SK.byClass(ra, 'A1'));   // 48回目：選手の能力（全員A1級・合計400）
    var rt = _MO.rng(no * 4441 + 41), tn = []; for (i = 1; i <= 6; i++) tn.push(_TN.pick(rt, i, null));   // 62回目：チルトとペラ（枠ごとの選び方）
    return { mot: mo, ab: ab, tune: tn, n: 5, meFr: 1, meSt: 'sen', mePr: PR[Math.floor(r() * 3)], st: st, pr: pr, wake: true, hit: true, cap: 90, seed: no, start: true };
  }
  // 1レース。返り値は数字だけの軽いデータ
  function one(no) {
    var keep = {}, k; for (k in DEF) { keep[k] = _P[k]; _P[k] = DEF[k]; }
    try {
      var w = _W.make(setup(no)); _W.setAuto(w, true); var r = _R.make(w, { wait: 40 }); _W.begin(w);
      while (!r.over) { _W.step(w); _R.tick(r); }
      var o = _R.result(r); o.no = no; return o;
    } finally { for (k in keep) _P[k] = keep[k]; }
  }
  function avg(a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : NaN; }
  function sd(a) { var m = avg(a); return Math.sqrt(avg(a.map(function (x) { return (x - m) * (x - m); }))); }
  var ST = { sen: '先マイ', sashi: '差し', makuri: 'まくり' };
  function sum(list) {
    var s = { n: list.length, pl: {}, win: [], all: [], l1: [], l2: [], hit: 0, J: 0, big: 0, turn: {}, str: 0, mk: 0, wall: 0, stall: 0, stT: 0, dnf: 0, foul: 0, fa: [0, 0, 0, 0, 0, 0, 0], st: {}, go: {}, mo: [0, 1, 2, 3, 4, 5].map(function () { return [0, 0, 0]; }), ab: [0, 1, 2, 3, 4, 5].map(function () { return [0, 0, 0]; }) }; // mo：レースの中の機力（3項目の合計）の順位ごとの [艇数, 1着, 2着まで]
    for (var f = 1; f <= 6; f++) { s.pl[f] = [0, 0, 0, 0, 0, 0, 0]; s.go[f] = { t: [], F: 0, L: 0 }; } // go：スタート
    list.forEach(function (r) {
      r.rows.forEach(function (o) {
        s.pl[o.fr][o.pl]++; if (s.go[o.fr][o.dq] != null) s.go[o.fr][o.dq]++; if (o.sT != null) s.go[o.fr].t.push(o.sT); if (o.pl === 1) s.win.push(o.time); if (o.time == null) s.dnf++; else if (!o.dq) s.all.push(o.time);
        if (o.laps.length) s.l1.push(o.laps[0]); for (var i = 1; i < o.laps.length; i++) s.l2.push(o.laps[i]);
        if (o.stN) s.stall++; s.stT += o.stT;
        var q = s.st[o.st] || (s.st[o.st] = { n: 0, stall: 0, pl: [] }); q.n++; if (o.stN) q.stall++; if (o.pl) q.pl.push(o.pl);
      });
      var mr = r.rows.filter(function (o) { return o.mo; }).sort(function (a, b) { return b.mo[0] + b.mo[1] + b.mo[2] - a.mo[0] - a.mo[1] - a.mo[2] || a.fr - b.fr; });
      function put(q, o) { q[0]++; if (o.pl === 1) q[1]++; if (o.pl === 1 || o.pl === 2) q[2]++; }
      mr.forEach(function (o, i) { put(s.mo[i], o); });
      r.rows.filter(function (o) { return o.ab; }).sort(function (a, b) { return b.ab[2] - a.ab[2] || a.fr - b.fr; }).forEach(function (o, i) { put(s.ab[i], o); });
      r.hits.forEach(function (h) { s.hit++; s.J += h.J; if (h.J > 500) s.big++; if (h.turn > 0) s.turn[h.turn] = (s.turn[h.turn] || 0) + 1; else s.str++; });
      (r.fouls || []).forEach(function (f) { s.foul++; s.fa[f.a]++; }); s.mk += r.marks.length; s.wall += r.walls;
    });
    return s;
  }
  function COND(s) { return s.go ? '枠なり3対3・大時計のスタート・無風' : '横一線の同時スタート'; }
  function clk(t) { if (t == null || !isFinite(t)) return '—'; var m = Math.floor(t / 60), x = (t - m * 60).toFixed(1); return m + ':' + (x < 10 ? '0' : '') + x; }
  // 集計を見出しと行の並びにする（画面の表とコピー用の文字の両方に使う）
  function table(s) {
    var n = s.n || 1, p = function (x) { return (x / n).toFixed(2); }, f1 = function (x) { return isFinite(x) ? x.toFixed(1) : '—'; }, T = [];
    T.push({ h: ['枠', '1着', '2着', '3着', '4着', '5着', '6着', s.go ? '着外（失格・完走せず）' : '完走せず'], r: [1, 2, 3, 4, 5, 6].map(function (f) { var a = s.pl[f]; return [f].concat(a.slice(1).map(function (x) { return (x / n * 100).toFixed(0) + '%'; }), [a[0]]); }), t: '枠ごとの着順（参考：' + COND(s) + (s.ab && s.ab[0][0] ? '・A1級どうし' : '・全艇同じ腕') + (s.mo && s.mo[0][0] ? '・機力の差あり' : '') + '）' });
    if (s.go) T.push({ h: ['枠', '平均ST', 'ばらつき', 'いちばん早い', 'F', '出遅れ'], t: 'スタート', r: [1, 2, 3, 4, 5, 6].map(function (f) { var g = s.go[f], f2 = function (x) { return isFinite(x) ? x.toFixed(3) : '—'; }; return [f, f2(avg(g.t)), '±' + f2(sd(g.t)), f2(Math.min.apply(null, g.t)), g.F, g.L]; }) });
    if (s.mo && s.mo[0][0]) T.push({ h: ['機力の順位', '1着', '2連対'], t: '機力（出足・伸び・パワーの合計）のレース内の順位ごと', r: s.mo.map(function (q, i) { return [i + 1, (q[1] / (q[0] || 1) * 100).toFixed(0) + '%', (q[2] / (q[0] || 1) * 100).toFixed(0) + '%']; }) });
    if (s.ab && s.ab[0][0]) T.push({ h: ['ターン能力の順位', '1着', '2連対'], t: 'ターン能力のレース内の順位ごと', r: s.ab.map(function (q, i) { return [i + 1, (q[1] / (q[0] || 1) * 100).toFixed(0) + '%', (q[2] / (q[0] || 1) * 100).toFixed(0) + '%']; }) });
    T.push({ h: ['項目', '値'], t: 'タイム', r: [['1着のタイム 平均', clk(avg(s.win))], ['完走した艇のタイム 平均', clk(avg(s.all))], ['1周目の平均', f1(avg(s.l1)) + '秒（ばらつき±' + f1(sd(s.l1)) + '）'], ['2・3周目の平均', f1(avg(s.l2)) + '秒（ばらつき±' + f1(sd(s.l2)) + '）']] });
    T.push({ h: ['項目', '1レースあたり', '合計'], t: '混み合い', r: [['艇どうしの接触', p(s.hit) + '回', s.hit], ['　うち強い接触（500N·s超）', p(s.big) + '回', s.big], ['　うち直線', p(s.str) + '回', s.str]].concat([1, 2, 3, 4, 5, 6].map(function (k) { return ['　うち' + Math.ceil(k / 2) + '周' + (k % 2 ? 1 : 2) + 'M', p(s.turn[k] || 0) + '回', s.turn[k] || 0]; }), [['不良航法', p(s.foul || 0) + '回', s.foul || 0], ['　枠ごと（1〜6号艇）', '', (s.fa || []).slice(1).join('・') || '—'], ['マークに接触', p(s.mk) + '回', s.mk], ['中央の壁に接触', p(s.wall) + '回', s.wall], ['止まった・回り続けた艇', p(s.stall) + '艇', s.stall], ['　その時間', f1(s.stT / n) + '秒', f1(s.stT) + '秒'], ['完走しなかった艇', p(s.dnf) + '艇', s.dnf]]) });
    T.push({ h: ['戦法', '艇数', '平均着順', '止まった・回り続けた'], t: '戦法ごと', r: Object.keys(s.st).map(function (k) { var q = s.st[k]; return [ST[k] || k, q.n, isFinite(avg(q.pl)) ? avg(q.pl).toFixed(2) : '—', (q.stall / q.n * 100).toFixed(1) + '%']; }) });
    return T;
  }
  function text(s, head) {
    return ['# 3D版シミュレーション ' + VER + '・' + s.n + 'レース' + (head ? '・' + head : ''), '# 条件：6艇・3周・' + COND(s) + '。1号艇＝先マイ、2〜6号艇＝差し／まくり半々（差しの艇も、1周1Mで内の艇の前を横切れるほど前に出ていれば、まくりに変える）、性格は慎重／普通／強気を均等、機力は1艇ごとに抽選、チルトとペラは枠ごとの選び方で抽選（内は−0.5°・出足型、外は跳ねて伸び型が多い）、選手は全員A1級（能力の合計400）、ターン80以上は覚える技あり（1周1Mは必ず・1回の体力10）。引き波・接触あり。レース番号1〜' + s.n + '（毎回同じ組み合わせ）']
      .concat(table(s).map(function (t) { return '\n## ' + t.t + '\n' + t.h.join(',') + '\n' + t.r.map(function (r) { return r.join(','); }).join('\n'); })).join('\n');
  }
  return { VER: VER, ST: ST, setup: setup, one: one, sum: sum, table: table, text: text, clk: clk };
})();
if (typeof module !== 'undefined') module.exports = SIM;

;
// ==== js/touch_guard.js
// 一人称3D — 指の誤動作を止める（135回目）：ダブルタップ・2本指での拡大、長押しや連打での文字選択と拡大鏡・メニュー。画面だけで、走りには影響しない。単独で動く（ほかの画面でもそのまま読める）
// ※ 触れた・離したの読み取り（pointer～）は止めないので、レバー・ハンドル・ボタンの連打はそのまま効く。文字を選ぶ欄（EDIT）と、中でスクロールする欄はブラウザに任せる
(function () {
  var EDIT = 'textarea,input,select,[contenteditable=true]', CTRL = EDIT + ',button,label,a,summary';
  var TAP = 350, NEAR = 40;   // ダブルタップと見る間隔 [ms]・離れ [px]
  var t0 = -1e9, x0 = 0, y0 = 0;
  function at(e, q) { var t = e.target; if (t && t.nodeType === 3) t = t.parentNode; return !!(t && t.closest && t.closest(q)); }
  // 中でスクロールする欄か（続けてはじくスクロールを止めないため。拡大は css の touch-action で起きない）
  function scr(t) { for (; t && t.nodeType === 1 && t !== document.body; t = t.parentNode) if (t.scrollHeight > t.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(t).overflowY) || t.scrollWidth > t.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(t).overflowX)) return true; return false; }
  function stop(e) { if (e.cancelable) e.preventDefault(); }
  function on(k, f) { document.addEventListener(k, f, { passive: false }); }
  // 2回目のタップだけ止める（1回目を止めると、ボタンでない欄の「押した」が消える）。ボタンの連打は css の touch-action で拡大しない
  on('touchstart', function (e) {
    var p = e.changedTouches[0], t = e.timeStamp, two = t - t0 < TAP && Math.abs(p.clientX - x0) < NEAR && Math.abs(p.clientY - y0) < NEAR;
    t0 = t; x0 = p.clientX; y0 = p.clientY;
    if (!at(e, CTRL) && (e.target.tagName === 'CANVAS' || two && !scr(e.target))) stop(e);
  });
  ['gesturestart', 'gesturechange'].forEach(function (k) { on(k, stop); });   // iPhone の2本指の拡大
  on('dblclick', function (e) { if (!at(e, EDIT)) stop(e); });
  ['selectstart', 'contextmenu', 'dragstart'].forEach(function (k) { on(k, function (e) { if (!at(e, EDIT)) stop(e); }); });
})();

;
// ==== js/scene.js
// 一人称3D 操作確認 — 画面の土台：レンダラー・カメラ・光・画質・水面・コース（マーク・壁・ブイ・スタンド）
// ※ 画面のファイル（scene〜main）はページ全体で変数を共有し、index.html の順に実行する。phys・autopilot・assist・wake は単独のモジュール（node でも読める）
var P = PH.P, D = PH.D;
var cvs = document.getElementById('cv');
var renderer = new THREE.WebGLRenderer({ canvas: cvs, antialias: true, powerPreference: 'high-performance' });
var scene = new THREE.Scene();
var SKY = new THREE.Color(0xa9cfe6), FOG = new THREE.Color(0xc4dbe8);
scene.background = SKY;
scene.fog = new THREE.Fog(FOG, 120, 650);
// 水面の色で共通に使う値（雨のとき rain_draw.js が変える）。SEA：かすみの始まり・終わり [m]、日の照り返し 0〜1、雨粒の輪の多さ 0〜1。SEASKY：水面に映る空の色
var SEA = new THREE.Vector4(scene.fog.near, scene.fog.far, 1, 0), SEASKY = new THREE.Color(0xcfe4f0);
// スタンドの日陰（126回目。値は sun_draw.js が入れる）：水面の点から太陽の方へ線を引き、スタンドの屋根の前の縁より下を通るなら日陰。STS：太陽の向き（スタンドから見た x・高さ・奥）と、日陰があるか。STP：スタンドの位置 x・z と向きの cos・sin。SHADE_GL は sun_draw.js の shade() と同じ式
var STS = new THREE.Vector4(0, 1, 0, 0), STP = new THREE.Vector4(0, 0, 1, 0), ROOF = new THREE.Vector3(215, 19.6, 75);   // ROOF：屋根の前の縁（x 左右の端・y 高さ・z 位置 [m]。場ごとに scenery.js が変える）
var SHADE_GL = 'uniform vec4 uSts,uStp; uniform vec3 uRf; float shade(vec3 w){if(uSts.w<0.5)return 0.0;vec2 q=w.xz-uStp.xy;vec2 l=vec2(q.x*uStp.z-q.y*uStp.w,q.x*uStp.w+q.y*uStp.z);float t=(uRf.z-l.y)/uSts.z;if(t<0.0)return 1.0;float b=0.3+t*0.006,x=l.x+t*uSts.x;return (1.0-smoothstep(uRf.y-b,uRf.y+b,w.y+t*uSts.y))*(1.0-smoothstep(uRf.x-b,uRf.x+b,abs(x)));}';
// 夜と照明（127回目。値は night_draw.js が入れる）。NT：水の中の色の明るさ・照明の強さ・白い泡やしぶきの明るさ・未使用。昼は 1,0,1
//  水面への照明の映り込み：照明は決まった間隔で一列に並ぶので、反射した光の線が照明の列の面に当たる所を1回だけ計算し、間隔の余りで一番近い照明からのずれを出す（数だけ繰り返さない）
var NT = new THREE.Vector4(1, 0, 1, 0), LAMP = { gap: 42, y: 22, z: 74, y2: 13, z2: -104 };   // 照明の間隔・スタンド側の高さと位置・向こう岸のポールの高さと位置 [m]
var LAMP_GL = 'uniform vec4 uNt; float lampRow(vec2 l,vec3 r,float z,float y){float t=(z-l.y)/r.z;if(t<=0.0)return 0.0;float s=0.6+t*0.028,dx=l.x+t*r.x,dy=(t*r.y-y)/(1.2+t*0.17);if(abs(dx)>215.0)return 0.0;dx=(fract(dx/' + LAMP.gap.toFixed(1) + ')-0.5)*' + LAMP.gap.toFixed(1) + '/s;return exp(-dx*dx-dy*dy)*(0.35+10.0/(10.0+t*0.4));}'
 + 'vec3 lamps(vec3 w,vec3 r){vec2 q=w.xz-uStp.xy;vec2 l=vec2(q.x*uStp.z-q.y*uStp.w,q.x*uStp.w+q.y*uStp.z);vec3 R=vec3(r.x*uStp.z-r.z*uStp.w,r.y,r.x*uStp.w+r.z*uStp.z);return vec3(0.93,0.97,1.0)*uNt.y*(R.z>0.0?lampRow(l,R,' + LAMP.z.toFixed(1) + ',' + LAMP.y.toFixed(1) + '):0.8*lampRow(l,R,' + LAMP.z2.toFixed(1) + ',' + LAMP.y2.toFixed(1) + '));}';
var camera = new THREE.PerspectiveCamera(70, 1, 0.05, 1500);
camera.rotation.order = 'YXZ';
var skyLight = new THREE.HemisphereLight(0xdbeeff, 0x2f4a55, 0.64); scene.add(skyLight);
var sun = new THREE.DirectionalLight(0xfff0d8, 0.96);
var SUN = new THREE.Vector3(-0.45, 0.62, 0.64).normalize();   // 太陽の方向（初期値は高さ約38°。場の方位・日付・時刻を渡すと sun_draw.js が計算して入れる）。空の太陽・影・水面の照り返し・物の明るい側は、全部これを使う
sun.position.copy(SUN).multiplyScalar(100); scene.add(sun);

// ---------- 画質 ----------
var Q = { high: { dpr: 2, seg: 1.0 }, mid: { dpr: 1.5, seg: 0.6 }, low: { dpr: 1, seg: 0.35 } };
var qMode = 'auto', qNow = 'mid';
function applyQ(q) {
  qNow = q;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q[q].dpr));
  buildWater(Q[q].seg); if (typeof rebuildWake === 'function' && wakeR) rebuildWake({ high: 11, mid: 9, low: 7 }[q]); resize();
  document.getElementById('qNow').textContent = { high: '高', mid: '中', low: '低' }[q] + (qMode === 'auto' ? '（自動）' : '');
}

// ---------- 水面 ----------
var water, waterMat = new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 }, uSun: { value: SUN }, uSunC: { value: sun.color }, uFog: { value: FOG }, uSky: { value: SEASKY }, uSea: { value: SEA }, uSts: { value: STS }, uStp: { value: STP }, uRf: { value: ROOF }, uNt: { value: NT }, uDeep: { value: new THREE.Color(0x1d4d5e) }, uShal: { value: new THREE.Color(0x3b7d86) }, uWv: { value: new THREE.Vector4(1, 0, 0, 0) }, uSw: { value: new THREE.Vector4(1, 0, 1, 0) }, uSt: { value: 0 } },   // uWv：風波の進む向き x・z、波高 [m]、白波の量（60回目。env_ui.js）
  vertexShader: [
    'uniform float uT; varying vec3 vW;',
    'float h(vec2 p){return 0.05*sin(dot(p,vec2(0.21,0.13))+uT*1.3)+0.035*sin(dot(p,vec2(-0.17,0.29))+uT*1.7)+0.02*sin(dot(p,vec2(0.43,-0.37))+uT*2.3);}',
    'void main(){vec4 w=modelMatrix*vec4(position,1.0);w.y+=h(w.xz);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}'
  ].join('\n'),
  fragmentShader: [
    'uniform float uT; uniform vec3 uSun,uSunC,uFog,uSky,uDeep,uShal; uniform vec4 uWv,uSea,uSw; uniform float uSt; varying vec3 vW;', SHADE_GL, LAMP_GL,
    'float nz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);vec4 k=vec4(0.0,1.0,57.0,58.0)+dot(i,vec2(1.0,57.0));k=fract(sin(k)*43758.5453);return mix(mix(k.x,k.y,f.x),mix(k.z,k.w,f.x),f.y);}',
    'vec2 g(vec2 p,vec2 k,float a,float s){float t=dot(p,k)+uT*s;return a*k*cos(t);}',
    // 雨粒の輪：升目ごとに1つ、ずらした時刻に広がって消える（uSea.w＝輪が出る升目の割合）
    'vec2 drop(vec2 p,float o){vec2 i=floor(p);float h=fract(sin(dot(i,vec2(12.71,31.17))+o)*4375.85),t=uT*1.8+h*7.0,k=fract(sin(h*91.7+floor(t))*437.58);t=fract(t);vec2 q=fract(p)-0.5-0.3*vec2(k-0.5,h-0.5);float r=length(q)+0.001,w=(r-t*0.32)*16.0;return step(k,uSea.w)*q/r*w*exp(-w*w)*(1.0-t);}',
    'void main(){vec2 p=vW.xz;vec2 d=vec2(0.0);',
    'd+=g(p,vec2(0.21,0.13),0.05,1.3);d+=g(p,vec2(-0.17,0.29),0.035,1.7);d+=g(p,vec2(0.43,-0.37),0.02,2.3);',
    'd+=g(p,vec2(1.7,0.9),0.012,3.1);d+=g(p,vec2(-1.1,2.3),0.009,3.9);d+=g(p,vec2(3.1,-2.6),0.006,5.2);d+=g(p,vec2(-4.7,-3.3),0.004,6.1);',
    'vec3 v=normalize(cameraPosition-vW);float dist=length(cameraPosition-vW);vec2 e=uWv.xy;vec2 q=vec2(-e.y,e.x);float cap=0.0;',
    'if(uWv.z>0.001){float A=uWv.z*0.5*(1.0-smoothstep(40.0,220.0,dist))*(0.55+0.9*nz(p*0.23+e*uT*-0.3));d+=g(p,e*4.6+q*0.9,A*0.55,-6.7);d+=g(p,e*3.3-q*1.3,A*0.6,-5.9);d+=g(p,e*6.9+q*2.1,A*0.25,-8.4);',
    'vec2 c=vec2(dot(p,e)-uT*1.6,dot(p,q));cap=uWv.w*smoothstep(0.74-0.12*uWv.w,0.90,0.65*nz(c*vec2(1.5,0.5))+0.35*nz(c*vec2(4.7,1.9)))*smoothstep(0.35,0.65,nz(c*0.16+7.0))*(1.0-smoothstep(60.0,260.0,dist));}',
    // うねり：物理（env.js の swell）と同じ場所・同じ時刻の傾き。uSw＝進む向き x・z、周波数、1つの振幅
    'if(uSw.w>0.0){float r=dot(p,uSw.xy),w=uSw.z,k=w*w/9.81,w2=w*1.13,k2=w2*w2/9.81;d-=uSw.xy*uSw.w*(k*sin(k*r-w*uSt)+k2*sin(k2*r-w2*uSt+1.0));}',
    'if(uSea.w>0.001&&dist<30.0){float k=0.9*(1.0-smoothstep(8.0,30.0,dist));d+=k*(drop(p*2.6,0.0)+drop(p*4.1+3.7,1.7));}',
    'vec3 n=normalize(vec3(-d.x,1.0,-d.y));',
    'float shd=shade(vW),lit=uSea.z*(1.0-shd);float fr=pow(1.0-max(dot(n,v),0.0),4.0);fr=mix(0.04,1.0,fr);',
    'vec3 base=mix(uDeep,uShal,0.5+0.5*n.x)*(1.0-0.42*shd)*uNt.x;vec3 col=mix(base,uSky*(1.0-0.22*shd),fr*0.85);',
    // 日の照り返し：波の傾きがちょうど太陽を映す向きになる割合（gl。傾きのばらつきは風波が高いほど大きい＝光の帯が広がる）と、その中で点々と光るきらめき、太陽のまわりの明るい空の映りこみ
    'vec3 r=reflect(-v,n);float rs=max(dot(r,uSun),0.0),sp=pow(rs,120.0)*0.8;if(lit>0.001){vec3 H=normalize(v+uSun);vec2 e2=H.xz/H.y+d;float s2=0.006+0.0052*uWv.z*90.0,gl=exp(-dot(e2,e2)/(2.0*s2))*(0.35+0.65*fr);sp+=pow(rs,7.0)*0.07;if(gl>0.004){float k=exp2(floor(log2(90.0/max(dist,2.0))))*3.0;vec2 c=floor(p*k);float h1=fract(sin(dot(c,vec2(12.99,78.23)))*43758.55),tw=fract(h1*7.3+uT*(1.5+2.0*h1));vec2 fc=fract(p*k)-0.5;sp+=gl*(0.32+6.0*step(0.80,h1)*(1.0-smoothstep(0.0,0.45,length(fc)))*exp(-tw*7.0));}}col+=uSunC*min(sp,1.6)*lit;if(uNt.y>0.001)col+=lamps(vW,r)*(0.5+0.9*fr);col=mix(col,vec3(0.93,0.97,0.98)*uNt.z,cap*0.8);',
    'float f=smoothstep(uSea.x,uSea.y,dist);gl_FragColor=vec4(mix(col,uFog,f),1.0);}'
  ].join('\n')
});
function buildWater(seg) {
  if (water) { scene.remove(water); water.geometry.dispose(); }
  var g = new THREE.PlaneGeometry(1400, 900, Math.round(280 * seg), Math.round(180 * seg));
  g.rotateX(-Math.PI / 2);
  water = new THREE.Mesh(g, waterMat); scene.add(water);
}

// ---------- コース ----------
var M1 = CRS.M1, M2 = CRS.M2; // 位置は course.js
// 上へ伸びる光（マーク・転覆した艇 wreck_light.js で共通）。geo：高さ BEAM_H の筒（y＝±BEAM_H/2）。下の3割は濃いまま、上へ徐々に薄れて先端で消える。遠くからも見えるよう霧をかけない
var BEAM_H = 10;
function beam(geo, col, op, add) {
  var p = geo.attributes.position, c = new Float32Array(p.count * 4);
  for (var i = 0; i < p.count; i++) { var h = (p.getY(i) / BEAM_H + 0.5 - 0.3) / 0.7; c[4 * i] = c[4 * i + 1] = c[4 * i + 2] = 1; c[4 * i + 3] = h <= 0 ? 1 : 1 - h; }   // 頂点ごとの透け具合
  geo.setAttribute('color', new THREE.BufferAttribute(c, 4));
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, vertexColors: true, transparent: true, opacity: op, depthWrite: false, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
}
function mark(m) {
  var g = new THREE.Group();
  var or = new THREE.MeshLambertMaterial({ color: 0xd8262c }), wh = new THREE.MeshLambertMaterial({ color: 0xf4f4f0 });
  // 公式の寸法：幅110cm・高さ95cm・3段の浮き（赤と白）。水の下に0.2m沈めておく（波で底が見えないように）
  [[0.55, 0.50, -0.2, 0.34, or], [0.42, 0.36, 0.34, 0.66, wh], [0.28, 0.16, 0.66, 0.95, or]].forEach(function (k) {
    var a = new THREE.Mesh(new THREE.CylinderGeometry(k[1], k[0], k[3] - k[2], 24), k[4]); a.position.y = (k[2] + k[3]) / 2; g.add(a);
  });
  // 33回目w：マークの上に赤い光の柱。75回目：5→10m
  function pillar(r, seg, col, op, add) { var b = beam(new THREE.CylinderGeometry(r, r, BEAM_H, seg, 10, true), col, op, add); b.position.y = 0.95 + BEAM_H / 2; g.add(b); }
  pillar(0.07, 10, 0xff3030, 1, false); pillar(0.22, 14, 0xff2020, 0.35, true);
  g.position.set(m.x, 0, m.z); scene.add(g);
}
mark(M1); mark(M2);
// 1マーク〜2マークの間の帯は barrier_draw.js
// 外側の小さいブイ（速さの目安）
var NIGHTM = [];   // 夜に自分で少し光らせる物（[材質, 明るさ, 昼の下限（省けば0）]。照明が当たっている分。night_draw.js）
var bg = new THREE.SphereGeometry(0.35, 10, 8), bm = new THREE.MeshLambertMaterial({ color: 0xffb21a });
var buoys = [];
for (var x = -230; x <= 230; x += 20) buoys.push([x, -78]);
for (var z = -78; z <= 62; z += 20) { buoys.push([245, z]); if (z < 20) buoys.push([-258, z]); }   // 2M側は、ピット（z≧24）と回り込む艇の外に置く
var bInst = new THREE.InstancedMesh(bg, bm, buoys.length), mtx = new THREE.Matrix4();
buoys.forEach(function (b, i) { mtx.makeTranslation(b[0], 0.15, b[1]); bInst.setMatrixAt(i, mtx); });
scene.add(bInst);
// スタンド（SHORE_G＝スタンド側の物をまとめた親。場の形に合わせて venue_draw.js が動かす）
var SHORE_G = new THREE.Group(); scene.add(SHORE_G);
var st = new THREE.Group(), gm = new THREE.MeshLambertMaterial({ color: 0x9aa3a8 }), gm2 = new THREE.MeshLambertMaterial({ color: 0x6f7a80 });
for (var r = 0; r < 6; r++) { var s1 = new THREE.Mesh(new THREE.BoxGeometry(420, 2.2, 6), r % 2 ? gm : gm2); s1.position.set(0, 1.1 + r * 2.2, 78 + r * 5); st.add(s1); }
var roof = new THREE.Mesh(new THREE.BoxGeometry(430, 1.2, 40), new THREE.MeshLambertMaterial({ color: 0xe8ecef })); roof.position.set(0, 19, 95); st.add(roof);
var wall = new THREE.Mesh(new THREE.BoxGeometry(520, 1.0, 1.5), new THREE.MeshLambertMaterial({ color: 0x324048 })); wall.position.set(0, 0.3, 70); st.add(wall);
SHORE_G.add(st);
NIGHTM.push([bm, 0.35], [gm, 0.26], [gm2, 0.2], [roof.material, 0.16]);
// 標識ポール
[[-20, 62], [20, 62], [60, 62]].forEach(function (p) { var pl = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 8, 8), new THREE.MeshLambertMaterial({ color: 0xf2f2f2 })); pl.position.set(p[0], 4, p[1]); SHORE_G.add(pl); });
// 遠くの陸
var land = new THREE.Mesh(new THREE.BoxGeometry(1600, 14, 40), new THREE.MeshLambertMaterial({ color: 0x5f7f62 })); land.position.set(0, 5, -470); scene.add(land);

;
// ==== js/venue_draw.js
// 一人称3D — 場の形（course.js の V）に合わせて、スタンド・大時計・標識ポール・スタートラインの絵・外側のブイを動かす
// 描くだけ。main.js が毎コマ venueDraw() を呼ぶが、形が変わったときしか計算しない。振りのないコースでは全部もとの位置のまま
var LINE_G = new THREE.Group(); LINE_G.matrixAutoUpdate = false; scene.add(LINE_G);   // スタートラインの市松（goal_line.js）と 黄色いバー（start_draw.js）の親。ラインの傾きに合わせてずらす
var venueDraw = (function () {
  var key = '';
  return function () {
    var V = CRS.V, k = V.tilt + '_' + V.stand + '_' + V.bank + '_' + V.bend; if (k === key) return; key = k;
    // スタンド側：元は z＝STAND_Z の線に平行。スタートラインの所を合わせて、スタンドの向きへ回す
    var a = Math.atan(V.tilt), Z = CRS.STAND_Z, LX = CRS.LINE_X, z = (V.stand + V.tilt * (CRS.M1.x - LX)) / (1 + V.tilt * V.tilt), x = CRS.lineX(z), c = Math.cos(a), s = Math.sin(a);
    SHORE_G.rotation.y = a; SHORE_G.position.set(x - (LX * c + Z * s), 0, z - (Z * c - LX * s));
    var md = CRS.midZ(LX), q = V.tilt ? (md ? (z - md) / Z : (z + 2.5) / (Z + 2.5)) : 1, f = md ? md + 2.5 * (1 - q) : 0; LINE_G.matrix.set(1, 0, V.tilt * q, V.tilt * f, 0, 1, 0, 0, 0, 0, q, f, 0, 0, 0, 1); LINE_G.matrixWorldNeedsUpdate = true;
    buoys.forEach(function (b, i) { var z = V.tilt ? Math.max(CRS.bankZ(b[0]) + 5, Math.min(CRS.standZ(b[0]) - 4, b[1])) : b[1]; mtx.makeTranslation(b[0], 0.15, z); bInst.setMatrixAt(i, mtx); }); bInst.instanceMatrix.needsUpdate = true;
  };
})();

;
// ==== js/clock_draw.js
// 一人称3D — コースに立つ大時計（CLKV、139回目）：スタンド側の岸、スタートラインの延長の上。文字盤はスタートラインの40m手前の、コースの真ん中を向く。直径3m（どれも本物の決まり）
// ※ 見た目は dial.js（DIAL）。世界の時計（STG.clock）を読んで、針の板を回すだけ。文字盤の絵は最初の1回だけ描く
var CLKV = (function () {
  var R = 1.5, Y0 = 0.75, CY = Y0 + 0.35 + R + 0.12, H = R + 0.12, DEP = 1.5, g = new THREE.Group(), body = new THREE.MeshLambertMaterial({ color: 0x1b2024 });
  function put(m, x, y, z) { m.position.set(x, y, z); g.add(m); return m; }
  // 台つきの、上が丸い黒い箱
  var s = new THREE.Shape(); s.moveTo(-H, Y0 - CY); s.lineTo(H, Y0 - CY); s.lineTo(H, 0); s.absarc(0, 0, H, 0, Math.PI, false); s.lineTo(-H, Y0 - CY);
  put(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: DEP, bevelEnabled: false, curveSegments: 20 }), body), 0, CY, -DEP);
  put(new THREE.Mesh(new THREE.BoxGeometry(H * 2 + 1.6, 1.5, DEP + 1.2), new THREE.MeshLambertMaterial({ color: 0x3a4348 })), 0, Y0 - 0.75, -DEP / 2);
  // 上の2分前表示灯（2つ）
  put(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 0.8), body), 0, CY + H + 0.14, -0.5);
  var lamp = new THREE.MeshBasicMaterial({ color: 0x5d666b }); [-0.36, 0.36].forEach(function (x) { put(new THREE.Mesh(new THREE.CircleGeometry(0.13, 12), lamp), x, CY + H + 0.14, -0.09); });
  // 文字盤と針
  var t = new THREE.CanvasTexture(DIAL.face(512)); t.anisotropy = 4; var fm = new THREE.MeshLambertMaterial({ map: t, emissiveMap: t, transparent: true }); put(new THREE.Mesh(new THREE.CircleGeometry(R, 40), fm), 0, CY, 0.02); NIGHTM.push([fm, 0.85, 0.6], [body, 0.15]);   // 昼も、屋根の影で沈まないように少し明るくする
  function hand(w, l, tail, col, z) { var q = new THREE.Shape(), k = R / 100; q.moveTo(-w * k, -tail * k); q.lineTo(w * k, -tail * k); q.lineTo(w * k, 0); q.lineTo(w * 0.28 * k, l * k); q.lineTo(-w * 0.28 * k, l * k); q.lineTo(-w * k, 0); var m = new THREE.MeshLambertMaterial({ color: col }); NIGHTM.push([m, 0.85, 0.6]); return put(new THREE.Mesh(new THREE.ShapeGeometry(q), m), 0, CY, z); }
  var h60 = hand(2.8, 74, 0, 0xffffff, 0.05), h12 = hand(7.5, 78, 9, 0xff9a14, 0.08);
  var X = CRS.LINE_X, Z = CRS.STAND_Z + 7.2; g.position.set(X, 0, Z); g.rotation.y = Math.atan2(-40, (CRS.STAND_Z / 2) - Z); SHORE_G.add(g);   // 板の正面は +z。(−40, 真ん中) を向ける
  return { g: g, frame: function (w) { var q = STG.clock(w); if (q != null && q > 1.5) q = null; h12.rotation.z = -DIAL.ang(q); var b = DIAL.ang60(q); h60.visible = b != null; h60.rotation.z = -(b || 0); } };
})();

;
// ==== js/hull_draw.js
// 一人称3D — 艇底の模型（39回目）：hull.js の形から、丸いV字の艇底・フィン・艇尾の部品を作る。boat_model.js の buildHull から呼ぶ
var HULL_DRAW = (function () {
  // 丸い艇底（左右対称）と艇尾の面。nx・ns：前後・左右の分け方の細かさ
  function bottom(mat, nx, ns) {
    var pos = [], idx = [], i, j;
    for (i = 0; i <= nx; i++) {
      var x = -1.5 + 3 * i / nx, hw = HULL.halfW(x) * 0.999, k = HULL.keelY(x), h = HULL.chineH(x);
      for (j = 0; j <= ns; j++) { var q = 2 * j / ns - 1, t = 1 - Math.pow(1 - Math.abs(q), 2.2); pos.push(x, k + h * HULL.prof(t), Math.sign(q) * t * hw); }
    }
    for (i = 0; i < nx; i++) for (j = 0; j < ns; j++) { var a = i * (ns + 1) + j, c = a + ns + 1; idx.push(a, a + 1, c, a + 1, c + 1, c); }
    var n0 = pos.length / 3; pos.push(-1.5, HULL.S.CH, 0); for (j = 0; j < ns; j++) idx.push(n0, j + 1, j);
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    mat.side = THREE.DoubleSide; return new THREE.Mesh(g, mat);
  }
  // フィン・艇番の板・ゴム・ブラケットパネル。戻り値：艇番の板を塗る関数 (枠の色, 艇番)
  function parts(boat, whiteM) {
    var blk = new THREE.MeshLambertMaterial({ color: 0x15181b }), gry = new THREE.MeshLambertMaterial({ color: 0xb9c0c5 });
    function box(l, h, w, m, x, y, z) { var b = new THREE.Mesh(new THREE.BoxGeometry(l, h, w), m); b.position.set(x, y, z); boat.add(b); }
    // フィン：長さ26cm・深さ7.3cmのアルミの板（78回目に実物の寸法へ。前は半円）。前の下の角だけ丸い
    var FL = HULL.S.FIN_L / 2, FD = HULL.S.FIN_D, fs = new THREE.Shape(); fs.moveTo(-FL, 0); fs.lineTo(-FL, -FD); fs.lineTo(FL - 0.06, -FD); fs.quadraticCurveTo(FL - 0.01, -FD, FL, 0); fs.closePath();
    var fg = new THREE.ExtrudeGeometry(fs, { depth: 0.01, bevelEnabled: false }); fg.translate(0, 0, -0.005);
    var fin = new THREE.Mesh(fg, whiteM); fin.position.set(HULL.S.FIN_X, HULL.keelY(HULL.S.FIN_X) + 0.004, 0); boat.add(fin);
    var pc = document.createElement('canvas'); pc.width = 256; pc.height = 96; var pg = pc.getContext('2d'), tex = new THREE.CanvasTexture(pc), pm = new THREE.MeshLambertMaterial({ map: tex });
    [-1, 1].forEach(function (sd) {
      var pl = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.1), pm); pl.position.set(-1.0, 0.165, sd * 0.695); if (sd < 0) pl.rotation.y = Math.PI; boat.add(pl);
      box(0.9, 0.035, 0.03, blk, -1.0, 0.232, sd * 0.70);   // ガンネルクッションゴム
      box(0.04, 0.09, 0.12, blk, -1.5, 0.2, sd * 0.56);     // 後部クッションゴム
      box(0.05, 0.1, 0.16, blk, -1.51, 0.06, sd * 0.48);    // 飛沫防止ゴム
    });
    box(0.02, 0.2, 0.42, gry, -1.505, 0.14, 0);             // ブラケットパネル
    return function (F, fr) {
      pg.fillStyle = F.main; pg.fillRect(0, 0, 256, 96); pg.fillStyle = fr === 1 || fr === 5 ? '#111' : '#fff';
      pg.font = '900 78px Arial,sans-serif'; pg.textAlign = 'center'; pg.textBaseline = 'middle'; pg.fillText(String(fr), 128, 52); tex.needsUpdate = true;
    };
  }
  return { bottom: bottom, parts: parts };
})();

;
// ==== js/boat_model.js
// 一人称3D 操作確認 — 自分の艇の模型（艇体・塗装・ハンドル・モーター）と相手の艇の模型
// ※ 画面のファイル（scene〜main）はページ全体で変数を共有し、index.html の順に実行する。phys・autopilot・assist・wake は単独のモジュール（node でも読める）
// ---------- 艇（実寸：全長3.0m・幅1.3m。木製の艇体＋FRPカウリング） ----------
var boat = new THREE.Group(); scene.add(boat);
var BOAT_COL = 0x1f5fd0; // 4号艇＝青（初期値。塗装は枠番で塗り替え）
// 枠番の塗装：main＝地色（塗装図の紺の部分）、line＝デッキの線、num／ol＝艇番の文字と縁
var FRAMES = {
  1: { main: '#eceeef', line: '#1b1d20', num: '#111', ol: '#eceeef' },
  2: { main: '#1a1b1e', line: '#f4f5f6', num: '#111', ol: '#f4f5f6' },
  3: { main: '#c8202b', line: '#f4f5f6', num: '#111', ol: '#f4f5f6' },
  4: { main: '#1e4fb8', line: '#f4f5f6', num: '#111', ol: '#f4f5f6' },
  5: { main: '#f2c40c', line: '#f4f5f6', num: '#111', ol: '#f4f5f6' },
  6: { main: '#168a3d', line: '#f4f5f6', num: '#111', ol: '#f4f5f6' }
};
var paintBoat = function () {};
var deckMat = new THREE.MeshLambertMaterial({ color: BOAT_COL }), dark = new THREE.MeshLambertMaterial({ color: 0x24292d });
var suitMat = new THREE.MeshLambertMaterial({ color: 0x1b2f6b });
function buildHull(boat, bandMat) {
  // ===== 艇体（参考の塗装図から実測：全長3.0m・幅1.36m。上面図330px＝3.0m） =====
  var DECK = 0.25; // 艇底〜デッキ
  // 半幅 [x, 半幅]（x：艇尾−1.5〜艇首+1.5）
  var HW = HULL.HW;   // 39回目：形の値は hull.js（物理と共通）
  function hullShape(o) {
    var s = new THREE.Shape(), pts = [];
    HW.forEach(function (p) { pts.push(new THREE.Vector2(p[0], -(p[1] + o))); });
    var top = []; for (var i = HW.length - 2; i >= 0; i--) top.push(new THREE.Vector2(HW[i][0], HW[i][1] + o));
    var c = new THREE.SplineCurve(pts.concat(top));
    s.setFromPoints(c.getPoints(120)); return s;
  }
  function band(y0, y1, mat, deform) {
    var g = new THREE.ExtrudeGeometry(hullShape(0), { depth: y1 - y0, bevelEnabled: false, curveSegments: 12 });
    g.rotateX(-Math.PI / 2); g.translate(0, y0, 0);
    if (deform) { var p = g.attributes.position; for (var i = 0; i < p.count; i++) p.setY(i, deform(p.getX(i), p.getY(i))); p.needsUpdate = true; g.computeVertexNormals(); }
    var m = new THREE.Mesh(g, mat); boat.add(m); return m;
  }
  var whiteM = new THREE.MeshLambertMaterial({ color: 0xf4f5f6 }), yelM = new THREE.MeshLambertMaterial({ color: 0xd99b2b });
  // 艇底（39回目）：竜骨へ丸く絞ったV字・左右対称（hull_draw.js）。その上の細い帯はチャインから上だけ
  yelM.color.set(0xf0a01c);
  band(0.12, 0.13, yelM); boat.add(HULL_DRAW.bottom(yelM, 48, 16));
  band(0.13, 0.195, whiteM); band(0.195, 0.21, new THREE.MeshLambertMaterial({ color: 0xc8202b })); // 舷側：白に赤い線
  var plate = HULL_DRAW.parts(boat, whiteM);
  // デッキ（上面に塗装を描いたテクスチャ）
  var cv = document.createElement('canvas'); cv.width = 1200; cv.height = 560; var g2 = cv.getContext('2d');
  var X = function (x) { return (x + 1.5) / 3 * 1200; }, Z = function (z) { return (z + 0.7) / 1.4 * 560; };
  function hz(z0, z1, col, x0, x1) { g2.fillStyle = col; g2.fillRect(X(x0), Z(z0), X(x1) - X(x0), Z(z1) - Z(z0)); }
  function drawDeck(F, no) {
    g2.fillStyle = F.main; g2.fillRect(0, 0, 1200, 560);
    // 線（中央線から 0.297〜0.379m）、内側の地色（0.206〜0.297）、中央は白
    hz(-0.379, -0.297, F.line, -1.5, 1.5); hz(0.297, 0.379, F.line, -1.5, 1.5);
    hz(-0.206, 0.206, '#f4f5f6', -1.5, 1.5);
    hz(0.206, 0.297, '#f4f5f6', 0.2, 1.05); // 右舷の地色の線は艇番の所で切れる
    hz(-0.7, 0.7, '#e9eaea', 1.42, 1.5); // ソフトバウ（艶消し白）
    // 艇番（黒・右舷の前）。地色の上でも読めるよう縁取り
    g2.save(); g2.translate(X(0.98), Z(0.215)); g2.font = 'italic 900 118px Arial,sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
    g2.lineJoin = 'round'; g2.lineWidth = 10; g2.strokeStyle = F.ol; g2.strokeText(String(no), 0, 0);
    g2.fillStyle = F.num; g2.fillText(String(no), 0, 0); g2.restore();
  }
  drawDeck(FRAMES[4], 57);
  var dtex = new THREE.CanvasTexture(cv); dtex.anisotropy = 8;
  dtex.repeat.set(1 / 3, 1 / 1.4); dtex.offset.set(0.5, 0.5);
  var deckM = new THREE.MeshLambertMaterial({ map: dtex });
  band(0.21, DECK, [deckM, whiteM]); // 上面＝塗装、側面＝白
  var paint = function (fr, no) {
    var F = FRAMES[fr] || FRAMES[4];
    drawDeck(F, no); dtex.needsUpdate = true;
    plate(F, FRAMES[fr] ? fr : 4); bandMat.color.set(F.main); // 舷側の帯・カポック・モーターの帯
  };
  // ===== 操縦席の囲い（白いFRP）：後ろは開いた操縦席、前はハンドルの付いた閉じたカウル =====
  // 外形の半幅 [x, 半幅]、高さ（デッキから）[x, h]
  var PO = [[-1.29, 0.44], [-0.05, 0.44], [0.31, 0.38], [0.56, 0.27], [0.70, 0.12], [0.745, 0]];
  var PH_ = [[-1.29, 0.2], [-1.1, 0.26], [-0.05, 0.25], [0.31, 0.2], [0.56, 0.1], [0.745, 0.0]];
  function lerpT(T, x) { if (x <= T[0][0]) return T[0][1]; for (var i = 1; i < T.length; i++) if (x <= T[i][0]) { var a = T[i - 1], b = T[i], k = (x - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * k; } return T[T.length - 1][1]; }
  function podPts(o, x0, x1) {
    var lo = [], hi = [];
    for (var x = x0; x <= x1 + 1e-6; x += (x1 - x0) / 40) { var w = Math.max(0, lerpT(PO, x) - o); lo.push(new THREE.Vector2(x, -w)); hi.unshift(new THREE.Vector2(x, w)); }
    return lo.concat(hi);
  }
  function raise(g, base) { // 上の面を高さ h(x) に
    var p = g.attributes.position; for (var i = 0; i < p.count; i++) { if (p.getY(i) > base + 0.001) p.setY(i, base + Math.max(0.012, lerpT(PH_, p.getX(i)))); } p.needsUpdate = true; g.computeVertexNormals(); return g;
  }
  // 前のカウル（閉じている）
  var cs = new THREE.Shape(podPts(0, 0.0, 0.745));
  var cg = new THREE.ExtrudeGeometry(cs, { depth: 0.3, bevelEnabled: false }); cg.rotateX(-Math.PI / 2); cg.translate(0, DECK, 0); raise(cg, DECK);
  boat.add(new THREE.Mesh(cg, whiteM));
  // 後ろの囲い（壁の厚さ6cm）
  var rs = new THREE.Shape(podPts(0, -1.29, 0.0)); rs.holes.push(new THREE.Path(podPts(0.06, -1.23, -0.0)));
  var rg = new THREE.ExtrudeGeometry(rs, { depth: 0.3, bevelEnabled: false }); rg.rotateX(-Math.PI / 2); rg.translate(0, DECK, 0); raise(rg, DECK);
  boat.add(new THREE.Mesh(rg, whiteM));
  // 囲いの縁の線（側面図の窓の区切り＝パネルの線）
  var lnM = new THREE.MeshBasicMaterial({ color: 0x9aa4ab });
  [-1, 1].forEach(function (sd) { [-0.95, -0.55, -0.1].forEach(function (x) { var l = new THREE.Mesh(new THREE.BoxGeometry(0.012, lerpT(PH_, x) * 0.7, 0.004), lnM); l.position.set(x, DECK + lerpT(PH_, x) * 0.45, sd * (lerpT(PO, x) + 0.002)); boat.add(l); }); });
  // 操縦席の床（白）と膝当て
  var fl = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.01, 0.76), new THREE.MeshLambertMaterial({ color: 0xdfe3e6 })); fl.position.set(-0.64, DECK + 0.006, 0); boat.add(fl);
  var pad = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.5), new THREE.MeshLambertMaterial({ color: 0x2a3550 })); pad.position.set(-0.75, DECK + 0.04, 0.05); boat.add(pad);
  return paint;
}
paintBoat = buildHull(boat, deckMat);
// ハンドル（小さな丸ハンドル。右手で持つ：公式の用語辞典。23回目に左右を直した）
var wheel = new THREE.Group();
(function () {
  var rim = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.016, 8, 32), dark); wheel.add(rim);
  var grip = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.019, 8, 12, Math.PI * 0.5), new THREE.MeshLambertMaterial({ color: 0x6b2222 })); grip.rotation.z = -Math.PI * 0.25; wheel.add(grip);
  for (var k = 0; k < 3; k++) { var sp = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.016, 0.012), dark); sp.position.set(Math.cos(k * 2.094 - 1.571) * 0.065, Math.sin(k * 2.094 - 1.571) * 0.065, 0); sp.rotation.z = k * 2.094 - 1.571; wheel.add(sp); }
  var hub = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 12), dark); hub.rotation.x = Math.PI / 2; wheel.add(hub);
  var mk = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.03), new THREE.MeshBasicMaterial({ color: 0xffd400 })); mk.position.y = 0.13; wheel.add(mk);
})();
var wheelMount = new THREE.Group(); wheelMount.position.set(-0.07, 0.56, 0); wheelMount.rotation.y = -Math.PI / 2; wheelMount.rotation.order = 'YXZ'; wheelMount.rotation.x = -0.55;
wheelMount.add(wheel); boat.add(wheelMount);
var col = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 8), dark); col.position.set(-0.02, 0.53, 0); col.rotation.z = 1.0; boat.add(col);
var _a = new THREE.Vector3(), _b = new THREE.Vector3(); // main.js の確認用カメラ（__ext）が使う
// モーター（ヤマト型の船外機。艇尾で首を振る）
var motor = new THREE.Group(); motor.position.set(-1.55, 0, 0); boat.add(motor); // 艇尾（艇体中央から−1.5m）の取り付け金具
var prop = new THREE.Group();
function buildMotor(motor, prop, deckMat) {
  var cowlMat = new THREE.MeshLambertMaterial({ color: 0x2b2f33 }), capMat = new THREE.MeshLambertMaterial({ color: 0xbfc5ca });
  var br = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.2), dark); br.position.set(0.05, 0.3, 0); motor.add(br); // 取り付け金具
  var head = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), cowlMat); head.scale.set(0.27, 0.22, 0.2); head.position.set(-0.17, 0.66, 0); motor.add(head);
  var cap = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), capMat); cap.scale.set(0.25, 0.08, 0.18); cap.position.set(-0.17, 0.8, 0); motor.add(cap);
  var band = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.04, 18), deckMat); band.scale.set(0.275, 1, 0.205); band.position.set(-0.17, 0.6, 0); motor.add(band);
  // 脚（流線形）
  var legG = new THREE.CylinderGeometry(0.07, 0.055, 0.95, 12); var leg = new THREE.Mesh(legG, cowlMat); leg.scale.set(1.6, 1, 0.55); leg.position.set(-0.19, 0.0, 0); motor.add(leg);
  var plate = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.012, 0.16), dark); plate.position.set(-0.22, -0.16, 0); motor.add(plate); // 整流板
  var gc = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), cowlMat); gc.scale.set(0.15, 0.05, 0.05); gc.position.set(-0.2, -0.46, 0); motor.add(gc);
  var skeg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.012), dark); skeg.position.set(-0.2, -0.53, 0); motor.add(skeg);
  prop.position.set(-0.37, -0.46, 0); motor.add(prop);
  var pm = new THREE.MeshLambertMaterial({ color: 0xc9a94a });
  for (var k = 0; k < 3; k++) { var bl = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.09, 0.04), pm); bl.position.y = 0.045; var bg = new THREE.Group(); bg.rotation.x = k * 2.094; bl.rotation.y = 0.5; bg.add(bl); prop.add(bg); }
}
buildMotor(motor, prop, deckMat);
// ---------- 相手の艇（自動・0〜5艇）：3Dの模型は必要になったら作る ----------
var R3 = [];
var helmMat = new THREE.MeshLambertMaterial({ color: 0xf2f2f2 });
function rvModel(i) {
  if (R3[i]) return R3[i];
  var g = new THREE.Group(); scene.add(g);
  var mat = new THREE.MeshLambertMaterial({ color: 0xeceeef });
  var paint = buildHull(g, mat);
  var mot = new THREE.Group(); mot.position.set(-1.55, 0, 0); g.add(mot);
  var pr = new THREE.Group(); buildMotor(mot, pr, mat);
  // 選手（形だけ：紺のスーツ・カポック＝枠の色・白いヘルメット）
  var body = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), suitMat); body.scale.set(0.2, 0.28, 0.23); body.position.set(-0.7, 0.56, 0); body.rotation.z = -0.5; g.add(body);
  var vest = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), mat); vest.scale.set(0.21, 0.17, 0.24); vest.position.set(-0.7, 0.62, 0); vest.rotation.z = -0.5; g.add(vest);
  var hm = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), helmMat); hm.position.set(-0.52, 0.92, 0); g.add(hm);
  g.visible = false;
  // 72回目：F・Lで競走から外れた艇は半透明（当たらない印）。戻すときは元の材質に
  var gh = false; function ghost(on) {
    if (on === gh) return; gh = on; var M = new Map();
    function thin(m) { var c = M.get(m); if (!c) { c = m.clone(); c.transparent = true; c.opacity = 0.4; M.set(m, c); } return c; }
    g.traverse(function (o) { if (!o.material) return; if (!on) { if (o.userData.m0) { [].concat(o.material).forEach(function (m) { m.dispose(); }); o.material = o.userData.m0; o.userData.m0 = null; } return; } var m = o.userData.m0 = o.material; o.material = Array.isArray(m) ? m.map(thin) : thin(m); });
  }
  return (R3[i] = { g: g, paint: paint, mot: mot, prop: pr, ghost: ghost, man: function (on) { body.visible = vest.visible = hm.visible = on; } });
}

;
// ==== js/spray.js
// 一人称3D 操作確認 — しぶき（ルースターテール・旋回のしぶき）
// ※ 画面のファイル（scene〜main）はページ全体で変数を共有し、index.html の順に実行する。phys・autopilot・assist・wake は単独のモジュール（node でも読める）
// しぶき（ペラの後ろの噴き上げ＝ルースターテール、旋回中の外側のしぶき）
var SPN = 1600, spP = new Float32Array(SPN * 3), spV = new Float32Array(SPN * 3), spL = new Float32Array(SPN), spA = new Float32Array(SPN), spI = 0;
var spGeo = new THREE.BufferGeometry(); spGeo.setAttribute('position', new THREE.BufferAttribute(spP, 3)); spGeo.setAttribute('a', new THREE.BufferAttribute(spA, 1));
var spMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { uNt: { value: NT } },
  vertexShader: 'attribute float a; varying float va; void main(){va=a;vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=clamp(120.0/-mv.z,1.5,34.0);gl_Position=projectionMatrix*mv;}',
  fragmentShader: 'uniform vec4 uNt; varying float va; void main(){vec2 d=gl_PointCoord-0.5;float r=dot(d,d);if(r>0.25)discard;gl_FragColor=vec4(vec3(0.96,0.98,1.0)*uNt.z,va*(1.0-r*4.0));}'
});
var spray = new THREE.Points(spGeo, spMat); spray.frustumCulled = false; scene.add(spray);
for (var i0 = 0; i0 < SPN; i0++) spP[i0 * 3 + 1] = -10;
var _p = new THREE.Vector3();
function emit(x, y, z, vx, vy, vz, life) { var k = spI++ % SPN; spP[k * 3] = x; spP[k * 3 + 1] = y; spP[k * 3 + 2] = z; spV[k * 3] = vx; spV[k * 3 + 1] = vy; spV[k * 3 + 2] = vz; spL[k] = life; }
function emitSpray(S, prop, E, dt) {
  var c = Math.cos(S.psi), sn = Math.sin(S.psi), spd = Math.hypot(S.u, S.v);
  var fx = c, fz = -sn, lx = -sn, lz = -c; // 前・左（世界）
  // 噴き上げ：推力と速さに応じて
  var rate = S.thr * Math.min(1, spd / 6) * 420 * (1 - 0.5 * Math.max(S.wvVent || 0, S.sv || 0)); // 空気を噛むと噴き上げが弱い
  E.acc += rate * dt;
  prop.getWorldPosition(_p);
  while (E.acc >= 1) {
    E.acc -= 1; var j = (Math.random() - 0.5), back = 1 + Math.random() * 2.5, up = 1.8 + Math.random() * 3.2 * S.thr;
    var jt = Math.random() * dt; // フレームの間にばらまく（fpsが低くても塊にならない）
    emit(_p.x - fx * 0.2 - (fx * S.u) * jt, 0.1, _p.z - fz * 0.2 - (fz * S.u) * jt, (S.u * 0.55 - back) * fx + j * 1.2 * lx, up, (S.u * 0.55 - back) * fz + j * 1.2 * lz, 0.7 + Math.random() * 0.4);
  }
  // 旋回中の外側のしぶき（横Gと横滑りに応じて）
  var side = S.r > 0 ? -1 : 1, sk = Math.min(1, Math.abs(S.ay) / 9) * Math.min(1, spd / 10);
  var n2 = Math.random() < sk * 0.9 ? 2 : 0;
  for (var m = 0; m < n2; m++) {
    var fo = P.hullC + 0.3 + Math.random() * 0.8, bx = S.x + fx * fo + lx * side * 0.7, bz = S.z + fz * fo + lz * side * 0.7;
    emit(bx, 0.15, bz, fx * S.u * 0.3 + lx * side * (2 + Math.random() * 2), 1.2 + Math.random() * 1.5, fz * S.u * 0.3 + lz * side * (2 + Math.random() * 2), 0.5 + Math.random() * 0.3);
  }
  // 引き波を越えた・波頭に当たった：艇首のしぶき
  if ((S.wvLift || 0) > 0.25 && spd > 8 && Math.random() < S.wvLift) {
    for (var m2 = 0; m2 < 3; m2++) { var fo2 = P.hullC + 1.2, sg = Math.random() < 0.5 ? -1 : 1; emit(S.x + fx * fo2 + lx * sg * 0.5, 0.2, S.z + fz * fo2 + lz * sg * 0.5, fx * S.u * 0.5 + lx * sg * 2.5, 1.5 + Math.random() * 2, fz * S.u * 0.5 + lz * sg * 2.5, 0.5); }
  }
}
var spE1 = { acc: 0 };
function updSpray(dt) {
  emitSpray(world.me.S, prop, spE1, dt);
  for (var ri = 0; ri < world.rivals.length; ri++) { var v = rvView(ri); emitSpray(v.b.S, v.m.prop, v.sp, dt); }
  for (var k = 0; k < SPN; k++) {
    if (spL[k] <= 0) { spA[k] = 0; continue; }
    spL[k] -= dt; spV[k * 3 + 1] -= 9.8 * dt;
    var dr = Math.exp(-1.6 * dt); spV[k * 3] *= dr; spV[k * 3 + 2] *= dr;
    spP[k * 3] += spV[k * 3] * dt; spP[k * 3 + 1] += spV[k * 3 + 1] * dt; spP[k * 3 + 2] += spV[k * 3 + 2] * dt;
    if (spP[k * 3 + 1] < 0) spL[k] = 0;
    spA[k] = Math.max(0, Math.min(1, spL[k] * 2.0)) * 0.42;
  }
  spGeo.attributes.position.needsUpdate = true; spGeo.attributes.a.needsUpdate = true;
}
var SHL = new THREE.Vector3(-0.68, 0.66, -0.26), SHR = new THREE.Vector3(-0.68, 0.66, 0.26);

;
// ==== js/wake_draw.js
// 一人称3D 操作確認 — 引き波の描画（波頭の盛り上げ・白波・泡の帯）
// ※ 画面のファイル（scene〜main）はページ全体で変数を共有し、index.html の順に実行する。phys・autopilot・assist・wake は単独のモジュール（node でも読める）
// ---------- 引き波（10回目：WK の波頭を本当の高さで盛り上げた水面として描く） ----------
// 波頭：種ごとに横 NC 点の断面（物理と同じ形 WK.prof：山と内側の谷。33回目n）で水面を持ち上げ、法線を傾けて水と同じ光り方（空の映り込み・太陽の照り返し）で描く。
//  急な波頭（高さ÷幅が大きい・新しい）は白く砕ける。帯の端は透明にして水面へなじませる。細かいさざ波（ケルビン波の短い山）を法線に足す
//  谷は水面より下げると海の面に隠れるので、高さはそのまま・法線だけ傾けて陰影で見せる
// 真ん中：泡の帯（2D版と同じ範囲：半幅 1.1＋0.15·秒、強さ exp(−秒/1.3)）。手続きノイズのまだらな白
// 重さ：種 WN 列×断面 NC 点を毎コマ CPU で書き換える（高 11・中 9・低 7 点）。6艇で約1.5万頂点、携帯でも軽い
// 33回目n：奥行きだけカメラへ 0.25m 寄せる（画面上の位置は同じ）。海の面の網目が粗く、泡や波が所々その下に隠れて四角く切れていた
var WAKE_SH_H = 'uniform float uT; float h(vec2 p){return 0.05*sin(dot(p,vec2(0.21,0.13))+uT*1.3)+0.035*sin(dot(p,vec2(-0.17,0.29))+uT*1.7)+0.02*sin(dot(p,vec2(0.43,-0.37))+uT*2.3);}';
var WAKE_SH_N = [
  'vec2 g(vec2 p,vec2 k,float a,float s){float t=dot(p,k)+uT*s;return a*k*cos(t);}',
  'vec2 amb(vec2 p){vec2 d=vec2(0.0);d+=g(p,vec2(0.21,0.13),0.05,1.3);d+=g(p,vec2(-0.17,0.29),0.035,1.7);d+=g(p,vec2(0.43,-0.37),0.02,2.3);',
  'd+=g(p,vec2(1.7,0.9),0.012,3.1);d+=g(p,vec2(-1.1,2.3),0.009,3.9);d+=g(p,vec2(3.1,-2.6),0.006,5.2);d+=g(p,vec2(-4.7,-3.3),0.004,6.1);return d;}',
  'float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
  'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}'
].join('\n');
// 95回目：色は引き波の強さで決める。強さ1＝真っ白、0＝引き波のない水面の色、間は強さに比例してなめらかに変わる（まだらの模様はなし）
//  波頭の強さ＝その場所の盛り上がり [m]÷ WAKE_H1（谷は0）。泡の帯の強さ＝WK.foam の a（0〜1）に、帯の端へ向かう弱まりを掛けたもの
//  WAKE_GRAD を false にすると、94回目までの見た目（急な波頭だけまだらに白い）に戻る
var WAKE_GRAD = true, WAKE_H1 = 0.2;   // 0.2m＝実際のレースで、できたての波頭の高いほうから約3%
var crestMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  uniforms: { uT: { value: 0 }, uSea: { value: SEA }, uNt: { value: NT }, uSun: { value: SUN }, uFog: { value: FOG }, uSky: { value: SEASKY }, uDeep: { value: new THREE.Color(0x1d4d5e) }, uShal: { value: new THREE.Color(0x3b7d86) }, uG: { value: WAKE_GRAD ? 1 : 0 } },
  vertexShader: [WAKE_SH_H,
    'attribute vec3 nrm; attribute float a; attribute float fo; attribute float s; attribute float e;',
    'varying vec3 vW; varying vec3 vN; varying float va; varying float vfo; varying float vs; varying float ve;',
    'void main(){vec4 w=modelMatrix*vec4(position,1.0);w.y+=h(w.xz);vW=w.xyz;vN=nrm;va=a;vfo=fo;vs=s;ve=e;vec4 q=viewMatrix*w;q.xyz*=1.0-min(0.3,0.25/length(q.xyz));gl_Position=projectionMatrix*q;}'].join('\n'),
  fragmentShader: ['uniform float uT; uniform float uG; uniform vec4 uSea,uNt; uniform vec3 uSun,uFog,uSky,uDeep,uShal;', WAKE_SH_N,
    'varying vec3 vW; varying vec3 vN; varying float va; varying float vfo; varying float vs; varying float ve;',
    'void main(){vec2 p=vW.xz;vec2 d=amb(p);',
    // ケルビン波の短い山：波頭に沿って斜めに並ぶさざ波（波頭の中ほどで強い）
    'float rip=sin(vs*2.6-ve*1.8-uT*3.0)*0.10*exp(-ve*ve);',
    'vec3 n=normalize(vec3(vN.x-d.x+rip*0.3,vN.y,vN.z-d.y+rip*0.3));vec3 v=normalize(cameraPosition-vW);float dist=length(cameraPosition-vW);',
    'float fr=pow(1.0-max(dot(n,v),0.0),4.0);fr=mix(0.04,1.0,fr);',
    'vec3 base=mix(uDeep,uShal,0.5+0.5*n.x)*uNt.x;vec3 col=mix(base,uSky,fr*0.85);',
    'vec3 r=reflect(-v,n);float sp=pow(max(dot(r,uSun),0.0),120.0)*1.4*uSea.z;col+=vec3(1.0,0.97,0.9)*sp;',
    // 砕ける白：波頭の上ほど・まだらに
    'float nz=vn(vec2(vs*0.9,ve*2.2+uT*0.4))*0.6+vn(vec2(vs*2.7+ve*1.3,ve*5.0))*0.4;float fz=vfo*smoothstep(0.45,0.8,nz+0.3*vfo);col=mix(mix(col,vec3(0.94,0.97,1.0)*uNt.z,clamp(fz,0.0,0.85)),mix(col,vec3(uNt.z),clamp(vfo,0.0,1.0)),uG);',
    'float f=smoothstep(uSea.x,uSea.y,dist);gl_FragColor=vec4(mix(col,uFog,f),va);}'].join('\n')
});
var foamMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  uniforms: { uT: { value: 0 }, uSea: { value: SEA }, uNt: { value: NT }, uFog: { value: FOG }, uG: { value: WAKE_GRAD ? 1 : 0 } },
  vertexShader: [WAKE_SH_H, 'attribute float a; attribute float u;', 'varying vec3 vW; varying float va; varying float vu;',
    'void main(){vec4 w=modelMatrix*vec4(position,1.0);w.y+=h(w.xz);vW=w.xyz;va=a;vu=u;vec4 q=viewMatrix*w;q.xyz*=1.0-min(0.3,0.25/length(q.xyz));gl_Position=projectionMatrix*q;}'].join('\n'),
  fragmentShader: ['uniform float uT; uniform float uG; uniform vec4 uSea,uNt; uniform vec3 uFog;', WAKE_SH_N, 'varying vec3 vW; varying float va; varying float vu;',
    'void main(){vec2 p=vW.xz;float m=vn(p*1.3+vec2(uT*0.2,0.0))*0.6+vn(p*3.7-vec2(0.0,uT*0.5))*0.4;',
    'float al=va*smoothstep(0.25,0.75,m+va*0.45)*(1.0-smoothstep(0.6,1.0,abs(vu)))*0.9;',
    'vec3 col=mix(mix(vec3(0.55,0.72,0.75),vec3(0.95,0.98,1.0),smoothstep(0.3,0.8,m)),vec3(1.0),uG)*uNt.z;al=mix(al,clamp(va*(1.0-smoothstep(0.3,1.0,abs(vu))),0.0,1.0),uG);',
    'float f=smoothstep(uSea.x,uSea.y,length(cameraPosition-vW));gl_FragColor=vec4(mix(col,uFog,f),al);}'].join('\n')
});
var WN = 126, wakeNC = 9, wakeR = null;
function makeGrid(nc, mat, attrs) {
  var g = new THREE.BufferGeometry(), nv = WN * nc, idx = [];
  for (var i = 0; i < WN - 1; i++) for (var j = 0; j < nc - 1; j++) { var a0 = i * nc + j, b0 = a0 + nc; idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); }
  g.setIndex(idx); var o = { g: g, nc: nc, pos: new Float32Array(nv * 3) };
  g.setAttribute('position', new THREE.BufferAttribute(o.pos, 3));
  attrs.forEach(function (k) { var n = k[1]; o[k[0]] = new Float32Array(nv * n); g.setAttribute(k[0], new THREE.BufferAttribute(o[k[0]], n)); });
  var m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 1; scene.add(m); o.m = m;
  return o;
}
function makeWake(nc) {
  return { L: makeGrid(nc, crestMat, [['nrm', 3], ['a', 1], ['fo', 1], ['s', 1], ['e', 1]]), R: makeGrid(nc, crestMat, [['nrm', 3], ['a', 1], ['fo', 1], ['s', 1], ['e', 1]]), F: makeGrid(5, foamMat, [['a', 1], ['u', 1]]) };
}
function rebuildWake(nc) {
  if (wakeR && nc === wakeNC) return;
  if (wakeR) wakeR.forEach(function (w) { [w.L, w.R, w.F].forEach(function (o) { scene.remove(o.m); o.g.dispose(); }); });
  wakeNC = nc; wakeR = []; for (var wi = 0; wi < 6; wi++) wakeR.push(makeWake(nc));
}
rebuildWake(9);
function drawSide(o, pts, n, now, sg) {
  var nc = o.nc;
  for (var i = 0; i < WN; i++) {
    var p = pts[Math.min(i, n - 1)], age = now - p.t, nx = p.hz, nz = -p.hx, cr = WK.crest(p, age);
    var Y = sg > 0 ? cr.yL : cr.yR, W = sg > 0 ? cr.wL : cr.wR, A = i < n ? (sg > 0 ? cr.aL : cr.aR) : 0;
    var slope = 0.86 * A / W, e0 = Math.max(WK.C.IN, -Y / W), fo0 = Math.max(0, Math.min(1, (slope - 0.11) / 0.15)) * Math.exp(-age / 1.8); // 砕ける白：急な・新しい波頭だけ
    var on = Math.min(1, age / 0.35) * (A > 0.004 ? 1 : A / 0.004), sAl = p.U * age;
    for (var j = 0; j < nc; j++) {
      var q = j / (nc - 1), e = e0 + (2.2 - e0) * (1 - Math.pow(1 - q, 1.3)), dd = sg * (Y + e * W), hh = A * WK.prof(e), k = i * nc + j; // 外の山の側ほど点を細かく
      o.pos[k * 3] = p.x + nx * dd; o.pos[k * 3 + 1] = Math.max(0, hh) + 0.004; o.pos[k * 3 + 2] = p.z + nz * dd;
      var gs = sg * A * WK.dprof(e) / W; o.nrm[k * 3] = -gs * nx; o.nrm[k * 3 + 1] = 1; o.nrm[k * 3 + 2] = -gs * nz;
      o.a[k] = on * (1 - Math.max(0, Math.min(1, (e > 0 ? e - 1.5 : e0 - e + 0.7) / 0.7)));
      o.fo[k] = WAKE_GRAD ? Math.max(0, hh) / WAKE_H1 : fo0 * Math.exp(-2 * e * e); o.s[k] = sAl; o.e[k] = e;
    }
  }
  ['position', 'nrm', 'a', 'fo', 's', 'e'].forEach(function (k) { o.g.attributes[k].needsUpdate = true; });
}
function drawFoam(o, pts, n, now) {
  for (var i = 0; i < WN; i++) {
    var p = pts[Math.min(i, n - 1)], age = now - p.t, nx = p.hz, nz = -p.hx, f = WK.foam(p, age), al = i < n ? f.a * Math.min(1, age / 0.1) : 0;
    for (var j = 0; j < 5; j++) {
      var u = -1 + j * 0.5, k = i * 5 + j;
      o.pos[k * 3] = p.x + nx * u * f.hw; o.pos[k * 3 + 1] = 0.012; o.pos[k * 3 + 2] = p.z + nz * u * f.hw;
      o.a[k] = al * (1 - 0.5 * Math.abs(u)); o.u[k] = u;
    }
  }
  o.g.attributes.position.needsUpdate = true; o.g.attributes.a.needsUpdate = true; o.g.attributes.u.needsUpdate = true;
}
function drawWake(src, R, now, show) {
  var n = src.pts.length, vis = !!show && n > 1;
  R.L.m.visible = R.R.m.visible = R.F.m.visible = vis;
  if (!vis) return;
  n = Math.min(WN, n);
  drawSide(R.L, src.pts, n, now, 1); drawSide(R.R, src.pts, n, now, -1); drawFoam(R.F, src.pts, n, now);
}

function waveH(x, z, t) {
  return 0.05 * Math.sin(x * 0.21 + z * 0.13 + t * 1.3) + 0.035 * Math.sin(-x * 0.17 + z * 0.29 + t * 1.7) + 0.02 * Math.sin(x * 0.43 - z * 0.37 + t * 2.3);
}

;
// ==== js/barrier_draw.js
// 一人称3D 操作確認 — マークの間の帯（小回り防止）の見た目。水に浮いたオレンジの筒をつないだもの（力のかけ方は barrier.js、区間は course.js の CRS.SEGS）
// 艇が触れた所は沈み、離れるとゆっくり戻る。開けた所（スタートの通り道）の両端に、小回り防止ブイと100mの標識ポールを立てる
var barrierDraw = (function () {
  var L = 1.5, HW = CRS.WALL_HALF, xs = [], act = [], ropes = [], posts = [], bd = 0;
  var ropeM = new THREE.MeshLambertMaterial({ color: 0x2b3238 }), orange = new THREE.MeshLambertMaterial({ color: 0xff7a1a });
  NIGHTM.push([orange, 0.5]);   // 143回目：ナイターでは自分で光る（night_draw.js。昼は光らない）
  CRS.SEGS.forEach(function (g) { // 筒の位置。マーク側の端は1m空ける、開いた端はぴったり端まで
    var a = g.a + (g.openA ? 0 : 1), b = g.b - (g.openB ? 0 : 1), n = Math.floor((b - a) / L), x0 = g.openA ? a + L / 2 : b - (n - 0.5) * L;
    for (var i = 0; i < n; i++) xs.push(x0 + i * L);
    var line = new THREE.Mesh(new THREE.BoxGeometry(n * L, 0.05, 0.05), ropeM); line.position.set(x0 + (n - 1) * L / 2, 0.1, 0); scene.add(line); ropes.push(line); // つなぐ綱
  });
  var N = xs.length, sink = new Float32Array(N), m = new THREE.Matrix4();
  var geo = new THREE.CylinderGeometry(HW, HW, L * 0.86, 12); geo.rotateZ(Math.PI / 2);
  var inst = new THREE.InstancedMesh(geo, orange, N);
  function set(i) { m.makeRotationY(-(CRS.midZ(xs[i] + 0.7) - CRS.midZ(xs[i] - 0.7)) / 1.4); m.setPosition(xs[i], 0.1 - sink[i], CRS.midZ(xs[i])); inst.setMatrixAt(i, m); }
  for (var i = 0; i < N; i++) set(i);
  inst.frustumCulled = false; scene.add(inst);
  // 端の目印（当たりは帯の先端が受ける。見た目だけ）
  function post(x, r1, r2, h, mat) { var o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 14), mat); o.position.set(x, h / 2 - 0.1, 0); scene.add(o); posts.push(o); }
  post(CRS.BUOY_X, 0.12, 0.45, 1.1, orange);                                             // 小回り防止ブイ（2Mの20m内側）
  post(CRS.POLE_X, 0.06, 0.06, 2.2, new THREE.MeshLambertMaterial({ color: 0xffffff }));  // 100m標識ポール
  post(CRS.POLE_X, 0.3, 0.3, 0.4, orange);
  // 143回目：夜だけ、筒のまわりにぼんやりした光をまとわせる（点の描画1回。昼は描かない）。遠くで点が重なって白く飛ばないよう、小さく映るほど薄くする
  var hp = []; xs.concat([CRS.BUOY_X, CRS.POLE_X]).forEach(function (x) { hp.push(x, 0.28, 0); });
  var hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3));
  var halo = new THREE.Points(hg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uN: { value: 0 }, uH: { value: 1 } },
    vertexShader: 'uniform float uH; varying float k; void main(){vec4 q=modelViewMatrix*vec4(position,1.0);float s=uH*2.2/max(-q.z,0.1);k=clamp(s/9.0,0.12,1.0);gl_PointSize=clamp(s,4.0,160.0);gl_Position=projectionMatrix*q;}',
    fragmentShader: 'uniform float uN; varying float k; void main(){float a=1.0-length(gl_PointCoord-0.5)*2.0;if(a<=0.0)discard;gl_FragColor=vec4(vec3(1.0,0.34,0.05)*uN*0.42*k*a*a,1.0);}'
  })); halo.frustumCulled = false; halo.visible = false; halo.renderOrder = 3; scene.add(halo);
  function boatOn(S) { // 触れている艇の下の筒を沈める
    if (!(S.bar > 0)) return;
    var c = Math.cos(S.psi), a = S.x + c * (P.hullC - 1.5), b = S.x + c * (P.hullC + 1.5), lo = Math.min(a, b) - L / 2, hi = Math.max(a, b) + L / 2;
    for (var k = 0; k < N; k++) if (xs[k] >= lo && xs[k] <= hi) { if (!sink[k]) act.push(k); sink[k] = Math.max(sink[k], Math.min(0.35, S.bar * 0.4)); }
  }
  // 変形コース：帯の折れに合わせて置き直す（形が変わったときだけ）
  function bend() {
    bd = CRS.V.bend; for (var i = 0; i < N; i++) set(i); inst.instanceMatrix.needsUpdate = true; ropes.forEach(function (o) { o.visible = !bd; }); posts.forEach(function (o) { o.position.z = CRS.midZ(o.position.x); });
    var p = hg.attributes.position; for (i = 0; i < p.count; i++) p.setZ(i, CRS.midZ(p.getX(i))); p.needsUpdate = true;
  }
  return function (dt) {
    if (bd !== CRS.V.bend) bend();
    var u = halo.material.uniforms; u.uN.value = SKYV.N.z; if ((halo.visible = u.uN.value > 0.01)) u.uH.value = renderer.domElement.height / (2 * Math.tan(camera.fov * D / 2));
    boatOn(world.me.S); world.rivals.forEach(function (o) { boatOn(o.S); });
    if (!act.length) return;
    act = act.filter(function (k) { sink[k] *= Math.exp(-dt * 2.5); if (sink[k] < 0.01) sink[k] = 0; set(k); return sink[k] > 0; });
    inst.instanceMatrix.needsUpdate = true;
  };
})();

;
// ==== js/goal_line.js
// 一人称3D 操作確認 — スタート・ゴールラインの見た目（水に沈んだ市松模様。2D版と同じ：1M側へ幅10m、2.5m角）
// 33回目y：レースでは、自分がスタートラインを越えるまでと、最終周（次がゴール）のときだけ出す。練習ではいつも出す。main.js が毎コマ goalLine() を呼ぶ
// 35回目：最終周は、1マークを回り終えてから出す（2マークへ向かう直線から）
var goalLine = (function () {
  var W = 10, Z0 = 2.5, Z1 = CRS.STAND_Z + 2.5, g = new THREE.PlaneGeometry(W, Z1 - Z0, 10, 40); g.rotateX(-Math.PI / 2);
  var m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uT: waterMat.uniforms.uT, uK: { value: 0 } }, // 時刻は水面と共有
    vertexShader: WAKE_SH_H + 'varying vec2 q; void main(){vec4 w=modelMatrix*vec4(position,1.0);q=w.xz;w.y+=h(w.xz)+0.04;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'uniform float uT,uK; varying vec2 q; void main(){vec2 p=q-vec2(uK*q.y,0.0)-vec2(' + CRS.LINE_X.toFixed(1) + ',' + Z0.toFixed(1) + ');p.x+=0.12*sin(q.y*1.7+uT*1.9);float c=mod(floor(p.x/2.5)+floor(p.y/2.5),2.0);gl_FragColor=vec4(mix(vec3(0.07,0.13,0.28),vec3(0.95),c),0.34);}'
  });
  var M1END = (CRS.M1.x - CRS.LINE_X) + Math.PI * RACE.K.R0; // 35回目：1周の中で1Mを回り終えた進み [m]（RACE の進みの数え方）
  var o = new THREE.Mesh(g, m); o.position.set(CRS.LINE_X + W / 2, 0, (Z0 + Z1) / 2); o.renderOrder = 1; LINE_G.add(o); // LINE_G：venue_draw.js
  return function () {
    m.uniforms.uK.value = CRS.V.tilt;
    var e = race && race.es[0];   // es[0]＝自分。at＝越えたラインの時刻（0本目＝スタート、laps 本目＝ゴール）
    o.visible = !e || e.fin == null && (e.at.length === 0 || e.at.length >= race.laps && e.q >= (race.laps - 1) * RACE.LEN + M1END);
  };
})();

;
// ==== js/start_draw.js
// 一人称3D — 起こした後の黄色いバー（水面の光る帯と低い光の幕）。切っ先がバーに重なったまま全開で走ると、起こしの目安のSTになる（0秒ではない）
// ※ 位置の計算は start.js（STG.barX）。ここは描くだけ
var startBar = (function () {
  var Z0 = 3, Z1 = CRS.STAND_Z + 2, L = Z1 - Z0, g = new THREE.Group(), U = { uT: waterMat.uniforms.uT, uC: { value: new THREE.Color(0xffd21a) } };
  function add(geo, frag) {
    var m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: U,
      vertexShader: WAKE_SH_H + 'varying vec2 q; void main(){q=uv;vec4 w=modelMatrix*vec4(position,1.0);w.y+=h(w.xz)+0.06;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: 'uniform vec3 uC; varying vec2 q; void main(){' + frag + '}' })); m.renderOrder = 3; m.frustumCulled = false; g.add(m);
  }
  var a = new THREE.PlaneGeometry(6, L, 6, 32); a.rotateX(-Math.PI / 2); a.translate(-3, 0, 0);       // 水面：バーの手前6mへ薄れる
  add(a, 'gl_FragColor=vec4(uC,q.x>0.94?0.95:0.42*q.x*q.x);');
  var b = new THREE.PlaneGeometry(L, 0.45, 32, 1); b.rotateY(Math.PI / 2); b.translate(0, 0.225, 0);  // 低い光の幕（目の高さ約1mから遠くても見えるように）
  add(b, 'float k=1.0-q.y;gl_FragColor=vec4(uC,0.12+0.6*k*k);');
  g.position.set(0, 0, (Z0 + Z1) / 2); g.visible = false; LINE_G.add(g); // LINE_G：venue_draw.js
  return function (x) { g.visible = x != null; if (x == null) return; g.position.x = x - CRS.V.tilt * world.me.S.z; };
})();

;
// ==== js/flow_draw.js
// 一人称3D — 川の流れの見え方（FLOWV）：水に浮いた泡と、ブイの下流の筋を、流れの速さで動かす
// 描くだけ。世界（world.opt.flow＝1マークの向きへの流れ [m/s]）を読むだけで、走りには影響しない。流れのない場では何も描かない
var FLOWV = (function () {
  var K = { N: 700, R: 50, L: 0.8, W: 0.2, A: 0.6, BL: 5 };   // 泡の数・艇のまわりの範囲 [m]・泡の長さと幅 [m]・濃さ、ブイの筋の長さ [m]（秒速0.3m のとき）
  var x = 0, v = -1, MOD = 20000, G = new THREE.Group(); G.visible = false; scene.add(G);
  // 波は水の上を秒速5mほどで進むので、秒速0.3m の流れは波では見えない。水に浮いた物で見せる。高さは水面・引き波と同じ h（wake_draw.js）
  var U = waterMat.uniforms, u = { uT: U.uT, uFl: { value: 0 }, uNt: U.uNt, uC: { value: new THREE.Vector2() }, uA: { value: K.A } };
  function mat(vs, fs) { return new THREE.ShaderMaterial({ uniforms: u, vertexShader: WAKE_SH_H + 'uniform float uFl;' + vs, fragmentShader: 'uniform vec3 uNt; uniform float uA,uT;' + fs, transparent: true, depthWrite: false, side: THREE.DoubleSide }); }
  // 泡：四角を1枚の形にまとめ、艇のまわり ±R m に繰り返して並べる（描画1回・CPUの計算なし）。向きは流れにほぼ沿う
  (function () {
    var p = [], q = [], id = [], i, s = 7; function rnd() { return (s = (s * 16807) % 2147483647) / 2147483647; }
    for (i = 0; i < K.N; i++) { var a = rnd() * 2 * K.R, b = rnd() * 2 * K.R, k = 0.5 + rnd(), t = rnd(); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (e) { p.push(a, 0, b); q.push(e[0], e[1], k, t); }); id.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2); }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('q', new THREE.Float32BufferAttribute(q, 4)); g.setIndex(id);
    var m = new THREE.Mesh(g, mat('attribute vec4 q; uniform vec2 uC; varying vec2 vQ; varying float vF,vS; void main(){vS=q.w*40.0;vec2 p=position.xz+vec2(uFl,0.0);p=uC+mod(p-uC+' + K.R + '.0,' + 2 * K.R + '.0)-' + K.R + '.0;float r=q.w-0.5,c=cos(r),s=sin(r);vec2 o=q.xy*vec2(' + K.L.toFixed(2) + ',' + K.W.toFixed(2) + ')*q.z;p+=vec2(o.x*c-o.y*s,o.x*s+o.y*c);vQ=q.xy;vF=1.0-smoothstep(' + (K.R * 0.45).toFixed(1) + ',' + (K.R * 0.95).toFixed(1) + ',distance(p,uC));gl_Position=projectionMatrix*viewMatrix*vec4(p.x,h(p)+0.03,p.y,1.0);}',
      'varying vec2 vQ; varying float vF,vS; void main(){float n=0.7*sin(vQ.x*5.0+vS+1.8*sin(vQ.y*2.3+vS*1.7))+0.5*sin(vQ.x*3.1-vQ.y*3.7+vS*2.3);float a=(1.0-smoothstep(0.2,1.0,length(vQ)))*smoothstep(-0.8,0.8,n)*vF*uA;if(a<0.01)discard;gl_FragColor=vec4(vec3(0.90,0.96,0.97)*uNt.z,a);}'));
    m.frustumCulled = false; m.renderOrder = 1; G.add(m);
  })();
  // ブイの下流の筋：左右2本が下流へ薄れていく（渦が流れていくように濃さを揺らす）
  var tails = null;
  function build() {
    if (tails) { G.remove(tails); tails.geometry.dispose(); } var p = [], q = [], id = [], n = 0, V = CRS.V, d = Math.sign(v), L = K.BL * Math.min(2.5, Math.sqrt(Math.abs(v) / 0.3));
    function one(bx, bz, r) { [-1, 1].forEach(function (sd) { for (var i = 0; i <= 8; i++) { var k = i / 8, X = bx + d * (k * L * (0.5 + r)), Z = bz + sd * (r * 0.95 + k * r * 0.7), w = 0.05 + 0.10 * k; p.push(X, 0, Z - w, X, 0, Z + w); q.push(k, -1, k, 1); if (i) { id.push(n - 2, n - 1, n, n, n - 1, n + 1, n - 2, n, n - 1, n, n + 1, n - 1); } n += 2; } }); }
    [CRS.M1, CRS.M2].forEach(function (m) { one(m.x, m.z, 0.55); }); one(CRS.BUOY_X, 0, 0.45);
    buoys.forEach(function (b) { one(b[0], V.tilt ? Math.max(CRS.bankZ(b[0]) + 5, Math.min(CRS.standZ(b[0]) - 4, b[1])) : b[1], 0.35); });
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('q', new THREE.Float32BufferAttribute(q, 2)); g.setIndex(id);
    tails = new THREE.Mesh(g, mat('attribute vec2 q; varying vec2 vQ; varying float vX; void main(){vQ=q;vX=position.x-uFl;gl_Position=projectionMatrix*viewMatrix*vec4(position.x,h(position.xz)+0.035,position.z,1.0);}',
      'varying vec2 vQ; varying float vX; void main(){float a=(1.0-vQ.x)*(1.0-vQ.y*vQ.y)*(0.55+0.45*sin(vX*5.0))*0.75;gl_FragColor=vec4(vec3(0.90,0.96,0.97)*uNt.z,a);}'));
    tails.frustumCulled = false; tails.renderOrder = 1; G.add(tails);
  }
  // 毎コマ（main.js）。dt＝絵の経過時間 [s]
  function frame(dt) {
    var f = world.opt.flow || 0; if (f !== v) { v = f; G.visible = !!f; document.body.classList.toggle('flow', !!f); if (f) build(); else x = 0; }
    if (!f) return; x += f * dt; if (Math.abs(x) > MOD) x -= Math.sign(x) * MOD; u.uFl.value = x; u.uC.value.set(camera.position.x, camera.position.z);
  }
  // 出走前の画面などに出す言葉
  function text(f) { return !f ? '' : '・流れ ' + (f > 0 ? '1マークへ' : '2マークへ') + Math.abs(f) + 'm'; }
  // 真上の画（top_view.js）：水に浮いた泡とブイの下流の筋。c は「1＝1m」の座標、V 見えている範囲、T 絵の時計 [s]
  function top(c, V, T, f) {
    if (!f || V.sc < 1.6) return; var S = 14, o = f * T, x0 = Math.floor((V.x0 - o) / S), x1 = Math.ceil((V.x0 + V.w - o) / S), y0 = Math.floor(V.y0 / S), y1 = Math.ceil((V.y0 + V.h) / S), i, j, d = Math.sign(f);
    function hs(a, b) { var q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return q - Math.floor(q); }
    c.strokeStyle = 'rgba(225,244,250,.32)'; c.lineCap = 'round'; c.lineWidth = Math.max(0.16, 1.4 / V.sc); c.beginPath();
    for (i = x0; i < x1; i++) for (j = y0; j < y1; j++) { var y = (j + hs(j, i)) * S; if (y < TOPW.T || y > TOPW.B) continue; var X = (i + hs(i, j)) * S + o, a = hs(i * 3, j * 5) - 0.5, l = 0.35 + 0.5 * hs(i, j * 7); c.moveTo(X - Math.cos(a) * l, y - Math.sin(a) * l); c.lineTo(X + Math.cos(a) * l, y + Math.sin(a) * l); } c.stroke();
    [[CRS.M1, 1], [CRS.M2, 1], [{ x: CRS.BUOY_X, z: 0 }, 0.7]].forEach(function (q) { var m = q[0], r = q[1] * Math.max(1, 2.8 / V.sc); if (!TOPW.hit(V, m.x, m.z, 12)) return; [-1, 1].forEach(function (s) { var g = c.createLinearGradient(m.x, 0, m.x + d * 7 * r, 0); g.addColorStop(0, 'rgba(225,244,250,.7)'); g.addColorStop(1, 'rgba(225,244,250,0)'); c.strokeStyle = g; c.beginPath(); for (var k = 0; k <= 7; k += 0.5) c[k ? 'lineTo' : 'moveTo'](m.x + d * k * r, m.z + s * r * (0.95 + 0.09 * k + 0.08 * Math.sin((k * r - Math.abs(o)) * 1.8))); c.stroke(); }); }); c.lineCap = 'butt';
  }
  return { K: K, frame: frame, text: text, top: top };
})();

;
// ==== js/pit_draw.js
// 一人称3D — ピットの桟橋と、待機行動の通り道（水面の点線）の見た目
// ※ 位置と通り道の計算は pit.js（PIT）。ここは描くだけ。画面のファイルはページ全体で変数を共有する（wake_draw.js・boat_model.js の後に読む）
(function () { // 桟橋：2マークの奥、スタンド側。艇と艇の間に細い桟橋、うしろに枠番の板と屋根
  var g = new THREE.Group(), K = PIT.K, wood = new THREE.MeshLambertMaterial({ color: 0xb9b4a6 }), dark = new THREE.MeshLambertMaterial({ color: 0x5c666c }), roof = new THREE.MeshLambertMaterial({ color: 0xe8ecef });
  function box(w, h, d, x, y, z, m) { var b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); }
  var zA = K.Z1 - K.DZ / 2, zB = K.Z1 + 5.5 * K.DZ, zc = (zA + zB) / 2, L = zB - zA, x0 = K.X - 2.6;
  box(9, 0.5, L + 1, x0 - 4.5, 0.2, zc, wood); box(11, 0.25, L + 3, x0 - 5, 4.6, zc, roof);
  for (var i = 0; i <= 6; i++) { var z = zA + i * K.DZ; box(4.2, 0.35, 0.7, x0 + 2.1, 0.12, z, wood); box(0.2, 4.4, 0.2, x0 - 0.5, 2.4, z, dark); box(0.2, 4.4, 0.2, x0 - 9.5, 2.4, z, dark); }
  for (i = 1; i <= 6; i++) { // 枠番の板（水面側を向く）
    var c = document.createElement('canvas'); c.width = c.height = 64; var q = c.getContext('2d'); q.fillStyle = FRAMES[i].main; q.fillRect(0, 0, 64, 64); q.fillStyle = i === 1 || i === 5 ? '#111' : '#fff'; q.font = '800 50px sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(i, 32, 35);
    var p = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) })); p.rotation.y = Math.PI / 2; p.position.set(x0 - 0.3, 3.4, K.Z1 + (i - 1) * K.DZ); g.add(p);
  }
  scene.add(g);
})();
// 通り道の点線：自分で動かせる間だけ、今いる所より先を出す。流れる向き＝進む向き
var pitRoute = (function () {
  var mesh = null, fr = 0, W = 0.45, U = { uT: waterMat.uniforms.uT, uS: { value: 0 }, uE: { value: 0 } };
  var mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: U,
    vertexShader: WAKE_SH_H + 'attribute float s; varying float k; void main(){k=s;vec4 w=modelMatrix*vec4(position,1.0);w.y+=h(w.xz)+0.06;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'uniform float uT,uS,uE; varying float k; void main(){float d=k-uS;if(d<3.0||k>uE||fract((k-uT*3.0)/4.0)>0.55)discard;gl_FragColor=vec4(1.0,0.86,0.25,0.8*smoothstep(3.0,8.0,d)*(1.0-0.75*smoothstep(25.0,90.0,d)));}' });
  function build(P) {
    if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); }
    var n = P.p.length, v = [], s = [], ix = [], i; fr = P;
    for (i = 0; i < n; i++) { var a = P.p[Math.max(0, i - 1)], b = P.p[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * W, nz = (b[0] - a[0]) / l * W; v.push(P.p[i][0] + nx, 0, P.p[i][1] + nz, P.p[i][0] - nx, 0, P.p[i][1] - nz); s.push(P.S[i], P.S[i]); if (i) ix.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i); }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('s', new THREE.Float32BufferAttribute(s, 1)); g.setIndex(ix);
    mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 3; scene.add(mesh);
  }
  return function (b) { // b＝自分の艇（null なら消す）
    var on = !!b && PIT.on(b); if (mesh) mesh.visible = on; if (!on) return;
    if (!mesh || fr !== b.pt.P) build(b.pt.P); U.uS.value = b.pt.s; U.uE.value = b.pt.P.sA + 8;
  };
})();

;
// ==== js/attitude.js
// 一人称3D 操作確認 — 艇の揺れ（上下・前後・左右のばね、見た目用）
// ※ 画面のファイル（scene〜main）はページ全体で変数を共有し、index.html の順に実行する。phys・autopilot・assist・wake は単独のモジュール（node でも読める）
// 艇の上下・前後・左右の揺れ（ばね＋ダンパー、見た目用）。水面の高さ＝画面の波＋引き波
function newAT() { return { h: 0, hv: 0, p: 0, pv: 0, q: 0, qv: 0, qw: 0, hd: 0, hdv: 0, hp: 0, hpv: 0, hr: 0, hrv: 0, chopT: 0 }; }
var AT = newAT();
function spring(x, v, target, f, z, dt) { var w = 2 * Math.PI * f, n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (var i = 0; i < n; i++) { var a = w * w * (target - x) - 2 * z * w * v; v += a * h; x += v * h; } return [x, v]; } // 10回目：コマが遅い端末（10fps）でも発散しないよう 1/120秒刻み
function attitude(S, AT, dt, t) {
  var c = Math.cos(S.psi), sn = Math.sin(S.psi), spd = Math.hypot(S.u, S.v);
  var wb = S.wvHb || 0, ws = S.wvHs || 0; // 引き波の高さ（物理の PH.wave で艇首・艇尾で拾った値）
  function at(f, l) { var w = f > 0.5 ? wb : f < -0.5 ? ws : (wb + ws) / 2; f += P.hullC; var x = S.x + c * f - sn * l, z = S.z - sn * f - c * l; return waveH(x, z, t) + w; } // 前 f・左 l の点
  var hb = at(1.2, 0), hs = at(-1.3, 0), hl = at(0, 0.65), hr = at(0, -0.65);
  // 出会う波：速いほど細かく強く当たる
  AT.chopT += dt * (1.5 + spd * 0.55);
  var chop = (Math.sin(AT.chopT * 2.1) * 0.6 + Math.sin(AT.chopT * 3.7 + 1.3) * 0.4) * Math.min(1, spd / 18) * (1 + (VIEW.shake ? 16 * (S.eH || 0) : 0));   // 60回目：風波が高いほど細かく揺れる
  var plane = Math.min(1, spd / 13);
  var sw = S.wA ? ENV.swell(S, S.x, S.z, S.eT).d * (S.wP * c - S.wQ * sn) : 0;   // うねりの坂（艇の前の向き）
  var hTarget = (hb + hs + hl + hr) / 4 + 0.03 + 0.07 * plane + chop * 0.012;
  var hump = Math.exp(-Math.pow((spd - 6) / 3, 2));
  var pTarget = sw + (hb - hs) / 2.5 + (2.2 * plane + 4.5 * hump) * D + Math.max(-4, Math.min(5, S.du * 0.9)) * D + chop * 0.7 * D - S.dig * 3.5 * D; // 落とすと艇首が沈む
  // 16回目：左右の傾きは物理のロール（PH の phi：遠心力・選手の体重移動・縁の戻り）＋水面の傾きと細かい波（見た目）
  var qTarget = (hr - hl) / 1.3 + chop * 0.4 * D;
  var r1 = spring(AT.h0 || 0, AT.hv, hTarget, 2.0, 0.4, dt); AT.h0 = r1[0]; AT.hv = r1[1]; AT.h = AT.h0 + (S.wA ? S.hz : 0);
  var r2 = spring(AT.p, AT.pv, pTarget, 1.6, 0.32, dt); AT.p = r2[0]; AT.pv = r2[1];
  var r3 = spring(AT.qw, AT.qv, qTarget, 1.2, 0.3, dt); AT.qw = r3[0]; AT.qv = r3[1];
  AT.q = AT.qw + (S.phi || 0);
  // 頭：艇の動きに遅れてついていく
  var r4 = spring(AT.hd, AT.hdv, AT.h, 2.6, 0.45, dt); AT.hd = r4[0]; AT.hdv = r4[1];
  var r5 = spring(AT.hp, AT.hpv, AT.p * 0.6, 2.2, 0.55, dt); AT.hp = r5[0]; AT.hpv = r5[1];
  var lean = Math.max(-0.16, Math.min(0.16, S.ay * 0.013)); // 体を内側へ
  var r6 = spring(AT.hr, AT.hrv, lean - AT.q * 0.7, 1.6, 0.5, dt); AT.hr = r6[0]; AT.hrv = r6[1];
}

;
// ==== js/state.js
// 一人称3D 操作確認 — 画面側の状態：世界（world）を1つ持ち、設定の保存・相手の見た目・ボタンをつなぐ
// ※ 画面のファイル（scene〜main）はページ全体で変数を共有し、index.html の順に実行する。計算は world.js（WLD）ほか単独のモジュールにあり、画面側は world を読むだけ
// ---------- 並走の設定（保存と読み込み） ----------
var STRAT = WLD.STRAT, RV_MAX = WLD.RV_MAX, RV_NO = [23, 41, 12, 68, 35]; // RV_NO：相手のモーター番号（レースごとに motor_ui.js が引く）
var PERS = [{ name: '慎重', v: 0.2 }, { name: '普通', v: 0.5 }, { name: '強気', v: 0.8 }];
function persName(v) { return PERS.reduce(function (p, q) { return Math.abs(q.v - v) < Math.abs(p.v - v) ? q : p; }).name; }   // 0〜1 → いちばん近い呼び名
function rvLoad() {
  var o = { st: ['sen', 'sashi', 'makuri', 'sen', 'makuri'], pr: [0.5, 0.5, 0.5, 0.5, 0.5] };
  try {
    var j = JSON.parse(localStorage.getItem('fpvRival') || 'null'); if (!j) return o;
    if (Array.isArray(j.st)) j.st.forEach(function (k, i) { if (STRAT[k] && i < RV_MAX) o.st[i] = k; }); else if (STRAT[j.st]) o.st[0] = j.st;
    if (Array.isArray(j.pr)) j.pr.forEach(function (v, i) { if (typeof v === 'number' && i < RV_MAX) o.pr[i] = Math.max(0, Math.min(1, v)); });
    if (typeof j.wake === 'boolean') o.wake = j.wake; if (typeof j.hit === 'boolean') o.hit = j.hit; if (typeof j.cap === 'number' && !(j.cap === 85 && !j.v)) o.cap = Math.max(60, Math.min(100, j.cap)); // 63回目：初期値を85→90%に変えたので、前の初期値のまま保存されていたら新しい初期値にする
  } catch (e) {}
  return o;
}
var world = WLD.make(rvLoad()), RV = world.opt;
function rvSave() { try { localStorage.setItem('fpvRival', JSON.stringify({ st: RV.st, pr: RV.pr, wake: RV.wake, hit: RV.hit, cap: RV.cap, v: 63 })); } catch (e) {} }
// ---------- 相手の見た目（揺れ AT・しぶき sp・模型 m）：世界の艇とは別に持つ ----------
var RVV = [];
function rvView(i) { var b = world.rivals[i], v = RVV[i]; if (!v || v.b !== b) v = RVV[i] = { b: b, AT: newAT(), sp: { acc: 0 }, m: rvModel(i) }; return v; }
function rvPaint() { world.rivals.forEach(function (b, i) { rvView(i).m.paint(b.fr, RV_NO[i]); }); R3.forEach(function (m, i) { m.g.visible = i < world.rivals.length; }); }
function rvSetN(n) { WLD.setN(world, n); rvPaint(); }
// ---------- 記録・リセット ----------
var trail = []; // ミニマップの自分の航跡
function recClear() { REC.length = 0; recT = 0; }
world.onStart = recClear;
function reset() { recKeep(); recClear(); if (!IN.active) IN.th = IN.r = 0; trail.length = 0; MOTUI.draw(); SKLUI.draw(); ENVUI.draw(); TUNUI.draw(); WLD.reset(world); rvPaint(); MODE.arm(); }
// ---------- 自動運転 ----------
var apBtn = document.getElementById('apBtn'), apTag = document.getElementById('apTag');
function setAuto(on) {
  WLD.setAuto(world, on); apBtn.classList.toggle('on', on); apBtn.textContent = on ? '自動運転を止める' : '自動運転';
  apTag.hidden = !on;
  if (on) { STK.wait = 0; IN.active = false; IN.r = 0; IN.th = 0; }
}
apBtn.addEventListener('click', function () { setAuto(!world.me.auto); });
// ---------- セミアシスト ----------
var asBtn = document.getElementById('asBtn'), sSemi = document.getElementById('sSemi');
function setSemi(on) { AS.C.ON = on; AS.reset(); asBtn.classList.toggle('on', on); asBtn.textContent = on ? 'セミON' : 'セミ'; sSemi.checked = on; }
asBtn.addEventListener('click', function () { setSemi(!AS.C.ON); });
sSemi.addEventListener('change', function (e) { setSemi(e.target.checked); });

;
// ==== js/motor_ui.js
// 一人称3D — 機力の画面：モーターの割り当て（自分＝号機の番号、相手＝レースごとに抽選）・出走前の一覧・「艇」タブ（47回目）
// ※ 性能の作り方と物理への直し方は motor.js（MOT）。ここは割り当てと表示だけ。state.js のあと、settings.js の前に読む
var MOTUI = (function () {
  var el = function (id) { return document.getElementById(id); }, KEY = 'fpvMotor', N0 = 11, N1 = 70; // 号機は11〜70（2D版と同じ60機）
  var st = { on: true, seed: 1 + Math.floor(Math.random() * 1e6) }, no = 57, rv = [];
  try { var j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j) { if (typeof j.on === 'boolean') st.on = j.on; if (j.seed > 0) st.seed = j.seed | 0; } } catch (e) {}
  function save() { UTL.save(KEY, st); }
  save();
  function rnd() { return N0 + Math.floor(Math.random() * (N1 - N0 + 1)); }
  function of(n) { return MOT.byNo(st.seed, n); }
  world.motOf = function (b) { return st.on ? (b.i < 0 ? of(no) : rv[b.i] || null) : null; };
  // 相手のモーターを引き直す（レースをやり直すたび）
  function draw() {
    var used = {}; used[no] = 1; rv = [];
    for (var i = 0; i < RV_MAX; i++) { var n; do n = rnd(); while (used[n]); used[n] = 1; rv.push(of(n)); RV_NO[i] = n; }
  }
  function setNo(n) { no = n; for (var i = 0; i < rv.length; i++) if (rv[i].no === n) { draw(); break; } mine(); }
  function cls(v) { return v >= 68 ? 'hi' : v <= 32 ? 'lo' : ''; } // 平均からばらつき1つ分以上
  function cells(m) { return MOT.KEYS.map(function (k) { return '<td class="' + cls(m[k]) + '">' + m[k] + '</td>'; }).join(''); }
  function head() { return MOT.KEYS.map(function (k) { return '<th>' + MOT.NAME[k] + '</th>'; }).join(''); }
  function chip(b) { return '<i style="background:' + FRAMES[b.fr].main + ';color:' + (b.fr === 1 || b.fr === 5 ? '#111' : '#fff') + '">' + b.fr + '</i>'; }
  el('motTb').addEventListener('click', function (e) { var k = e.target.dataset && e.target.dataset.k; if (k) { SKLUI.tab(k); table(); } });
  // 出走前の一覧（枠番の順）
  function table() {
    if (typeof ENTUI !== 'undefined') ENTUI.show();   // 98回目：進入の選択
    if (typeof TUNUI !== 'undefined') TUNUI.show();   // 62回目：チルトとペラの選択
    var box = el('motTb'), sk = typeof SKLUI !== 'undefined' && SKLUI.on(); if (!st.on && !sk || !world.sg) { box.innerHTML = ''; return; }
    var t = st.on && sk ? SKLUI.tab() : sk ? 'sk' : 'mo', bar = st.on && sk ? '<div class="sw"><button data-k="mo"' + (t === 'mo' ? ' class="on"' : '') + '>機力</button><button data-k="sk"' + (t === 'sk' ? ' class="on"' : '') + '>選手</button></div>' : '';   // 48回目：機力と選手を切り替える
    if (t === 'sk') { box.innerHTML = bar + SKLUI.html(chip); return; }
    box.innerHTML = bar + '<table><tr><th>枠</th><th>号機</th>' + head() + '<th>チルト</th><th>ペラ</th></tr>' + [world.me].concat(world.rivals).sort(function (a, b) { return a.fr - b.fr; }).map(function (b) {
      var m = b.mo; return m ? '<tr' + (b.i < 0 ? ' class="me"' : '') + '><td>' + chip(b) + '</td><td>' + m.no + '</td>' + cells(m) + '<td>' + TUN.deg(b.tn.tilt) + '</td><td>' + { burst: '出足', bal: '—', start: '伸び' }[b.tn.prop] + '</td></tr>' : ''; }).join('') + '</table>';
  }
  function mine() { var m = of(no); el('moMine').innerHTML = st.on ? '<table><tr><th>号機</th>' + head() + '<th>最高速</th></tr><tr><td>' + no + '</td>' + cells(m) + '<td>' + (MOT.vTop(m) * 3.6).toFixed(1) + '<small>km/h</small></td></tr></table>' : ''; el('moOn').checked = st.on; if (typeof SKLUI !== 'undefined') SKLUI.mine(); }
  el('moOn').addEventListener('change', function (e) { st.on = e.target.checked; save(); mine(); WLD.setFrame(world, world.me.fr); table(); }); // 走っている間は次のレースから
  el('moDraw').addEventListener('click', function () { var i = el('bNo'), n; do n = rnd(); while (n === no); i.value = n; i.dispatchEvent(new Event('change')); });
  return { draw: draw, setNo: setNo, table: table, info: function (b) { return (typeof TUNUI !== 'undefined' ? TUNUI.text(b) + '・' : '') + (b.mo ? b.mo.no + '号機 出足' + b.mo.burst + '・伸び' + b.mo.start + '・パワー' + b.mo.power : '機力なし'); } };
})();

;
// ==== js/skill_ui.js
// 一人称3D — 選手の画面：自分の能力・相手の級・出走前の一覧の切り替え（48回目）
// ※ 能力の作り方と効き方は skill.js（SKL）。ここは割り当てと表示だけ。motor_ui.js のあと、settings.js の前に読む
var SKLUI = (function () {
  var el = function (id) { return document.getElementById(id); }, KEY = 'fpvSkill', CLS = { A1: 'A1級', A2: 'A2級', B1: 'B1級', B2: 'B2級', mix: '混合' }, TAC = { sen: '逃げ', sashi: '差し', makuri: 'まくり' };
  var st = { on: true, cls: 'A1', tac: 'sen', per: 50, prR: true, ab: { start: 80, stam: 80, turn: 80, prop: 80, maint: 80 } }, rv = [], tab = 'mo';   // 自分の初めの値＝A1級の平均
  try {
    var j = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (j) { if (typeof j.on === 'boolean') st.on = j.on; if (CLS[j.cls]) st.cls = j.cls; if (TAC[j.tac]) st.tac = j.tac; if (j.per >= 0 && j.per <= 100) st.per = Math.round(j.per); if (typeof j.prR === 'boolean') st.prR = j.prR; SKL.KEYS.forEach(function (k) { var v = j.ab && +j.ab[k]; if (v >= 1 && v <= 100) st.ab[k] = Math.round(v); }); }
  } catch (e) {}
  function save() { UTL.save(KEY, st); }
  function draw() { rv = []; for (var i = 0; i < RV_MAX; i++) rv.push(SKL.byClass(Math.random, st.cls)); if (st.prR) drawPers(); }   // 相手の選手を引き直す（レースをやり直すたび）
  // 50回目：性格（0＝慎重〜100＝強気。2D版と同じく均等）。「相手・天気」タブで1人ずつ決めたら、抽選はやめてその性格のままにする
  function drawPers() { for (var i = 0; i < RV_MAX; i++) RV.pr[i] = Math.round(Math.random() * 100) / 100; }
  function fixPers(i, v) { st.prR = false; WLD.setPers(world, i, v); again(); }
  function persOf(b) { return b.i < 0 ? world.opt.mePr : RV.pr[b.i]; }
  world.abOf = function (b) { if (!st.on) return null; if (b.i < 0) { var a = {}; SKL.KEYS.forEach(function (k) { a[k] = st.ab[k]; }); a.tac = st.tac; return a; } return rv[b.i] || null; };
  // 並んでいる間なら、すぐ次のレースに入れる（走っている間は次のレースから）
  function again() { save(); if (!world.go) WLD.setFrame(world, world.me.fr); mine(); MOTUI.table(); }
  function f3(v) { return '.' + ('0' + Math.round(v * 100)).slice(-2); }
  function mine() {
    var a = st.ab, m = world.motOf(world.me), t = m && SKL.tune(m, a, st.tac);
    el('skSum').textContent = SKL.sum(a); el('skOn').checked = st.on; el('skBody').hidden = !st.on; el('skCls').value = st.cls; el('skTac').value = st.tac;
    el('skPer').value = st.per; el('skPerV').textContent = st.per + '（' + persName(st.per / 100) + '）'; el('skPrR').checked = st.prR;
    SKL.KEYS.forEach(function (k) { el('sk_' + k).value = a[k]; el('sk_' + k + 'V').textContent = a[k]; });
    var q = SKL.arm(a, st.tac) - SKL.K.A0, sg = function (x, n) { return (x < 0 ? '−' : '+') + Math.abs(x).toFixed(n); };   // 52回目：ターン能力（とペラ）の効き。手動でも効く
    var tk = TEC.known(a, st.tac); el('skEff').innerHTML = '覚えている技：' + (tk ? '<b>' + TEC.NAME[tk] + '</b>' : 'なし（ターン' + TEC.K.LV + 'で覚えます）') + '<br>起こす目安：ST ' + f3(SKL.stMean(a.start)) + '<br>ターンの効き：右足で外を踏める量 ' + Math.round(PH.P.yMax * (SKL.K.Y0 + (SKL.K.Y1 - SKL.K.Y0) * (q + SKL.K.A0)) * 100) + 'cm（A1級の平均は50cm）・後ろへ乗れる量 ' + Math.round((SKL.K.X0 + (SKL.K.X1 - SKL.K.X0) * (q + SKL.K.A0)) * 100) + 'cm（A1級の平均は18cm）・ペラが空気を噛み始める角 ' + sg(SKL.K.VA * q, 1) + '°（同じく平均との差）' + (t ? '<br>整備・ペラ込みの機力：' + MOT.KEYS.map(function (k) { var d = t[k] - m[k]; return MOT.NAME[k] + ' ' + Math.round(t[k]) + (d > 0.05 ? '（+' + d.toFixed(1) + '）' : ''); }).join('・') : '');
  }
  function cls(v) { return v >= 90 ? 'hi' : v < 50 ? 'lo' : ''; }
  // 出走前の一覧（選手）
  function html(chip) {
    return '<table class="sk"><tr><th>枠</th><th>級</th><th>スタ</th><th>体力</th><th>ターン</th><th>ペラ</th><th>整備</th><th>性格</th></tr>' + [world.me].concat(world.rivals).sort(function (a, b) { return a.fr - b.fr; }).map(function (b) {
      var a = b.ab; return a ? '<tr' + (b.i < 0 ? ' class="me"' : '') + '><td>' + chip(b) + '</td><td>' + (a.cls || '—') + '</td>' + SKL.KEYS.map(function (k) { return '<td class="' + cls(a[k]) + '">' + a[k] + '</td>'; }).join('') + '<td class="per">' + persName(persOf(b)) + '<small>' + Math.round(persOf(b) * 100) + '</small></td></tr>' : ''; }).join('') + '</table>';
  }
  var box = el('skRows');
  SKL.KEYS.forEach(function (k) {
    var l = document.createElement('label'), r = document.createElement('input'); l.innerHTML = SKL.NAME[k] + ' <span class="v" id="sk_' + k + 'V"></span>'; r.type = 'range'; r.id = 'sk_' + k; r.min = 1; r.max = 100; r.step = 1;
    r.addEventListener('input', function () { st.ab[k] = +r.value; mine(); }); r.addEventListener('change', again); box.appendChild(l); box.appendChild(r);
  });
  el('skOn').addEventListener('change', function (e) { st.on = e.target.checked; again(); });
  el('skCls').addEventListener('change', function (e) { st.cls = e.target.value; if (!world.go) draw(); again(); });
  el('skTac').addEventListener('change', function (e) { st.tac = e.target.value; again(); });
  el('skPer').addEventListener('input', function (e) { st.per = +e.target.value; mine(); });
  el('skPer').addEventListener('change', function () { setMe(); again(); });
  el('skPrR').addEventListener('change', function (e) { st.prR = e.target.checked; if (st.prR && !world.go) drawPers(); again(); rvUI.apply(); });
  function setMe() { world.opt.mePr = st.per / 100; if (world.me.A) PL.setPers(world.me.A, world.opt.mePr); }
  setMe();
  // 体力のバー（レース中）
  var hs = el('hStam'), hv = -1;
  function hud() { var q = world.me.sk, v = q ? Math.round(q.stam) : -2; if (v === hv) return; hv = v; el('hStamRow').hidden = !q; hs.textContent = q ? '・' + v : ''; hs.style.color = q && q.f > 0 ? '#ff8a7a' : ''; }
  return { draw: draw, html: html, mine: mine, hud: hud, on: function () { return st.on; }, tab: function (t) { if (t) tab = t; return tab; },
    info: function (b) { var a = b.ab; return a ? (a.cls ? a.cls + ' ' : '') + SKL.KEYS.map(function (k) { return SKL.NAME[k] + a[k]; }).join('・') + '・性格' + Math.round(persOf(b) * 100) : '能力なし・性格' + Math.round(persOf(b) * 100); }, fixPers: fixPers };
})();

;
// ==== js/tune_ui.js
// 一人称3D — チルトとペラの画面：出走前に自分の分を選ぶ・相手の分をレースごとに決める・効きの見込みを出す（62回目）
// ※ 選び方と物理への直し方は tune.js（TUN）。ここは割り当てと表示だけ。motor_ui.js・skill_ui.js のあとに読む
var TUNUI = (function () {
  var el = function (id) { return document.getElementById(id); }, KEY = 'fpvTune', st = { tilt: -0.5, prop: 'bal' }, sd = [], box = el('tnBox');
  try { var j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j) { if (TUN.TILTS.indexOf(j.tilt) >= 0) st.tilt = j.tilt; if (TUN.PNAME[j.prop]) st.prop = j.prop; } } catch (e) {}
  function save() { UTL.save(KEY, st); }
  function draw() { sd = []; for (var i = 0; i < RV_MAX; i++) sd.push(1 + Math.floor(Math.random() * 1e9)); }   // 相手の好みを引き直す（レースをやり直すたび）
  draw();
  world.tuneOf = function (b) { return b.i < 0 ? st : TUN.pick(TUN.rng(sd[b.i]), b.fr, world.opt.env); };   // 枠と風波が決まってから選ぶ
  // 見込み：ホームの最高速 [km/h] と、起こしてからスタートラインまでの時間 [s]
  function calc(tilt, prop) {
    var b = world.me, S = TUN.fit(MOT.fit(PH.make(), TUN.prop(SKL.tune(b.mo, b.ab, b.ab && b.ab.tac), b.ab, prop)), TUN.limit(tilt, world.opt.env)); ENV.apply(S, world.opt.env, 0);
    var T = STG.table(S); return { v: T.U[T.U.length - 1] * 3.6, t: STG.need(T.idle, STG.runOf(b.co, b.sl), S) };
  }
  function sg(x, n) { var t = Math.abs(x).toFixed(n); return +t ? (x < 0 ? '−' : '+') + t : '±0'; }
  function row(name, k, list, now, txt, off) { return '<div class="tn"><span>' + name + '</span>' + list.map(function (v) { return '<button data-' + k + '="' + v + '"' + (v === now ? ' class="on"' : '') + (off && off(v) ? ' disabled' : '') + '>' + txt(v) + '</button>'; }).join('') + '</div>'; }
  function show() {
    if (!world.sg) { box.innerHTML = ''; return; } var env = world.opt.env, t = TUN.limit(st.tilt, env), a = calc(t, st.prop), o = calc(TUN.K.BASE, 'bal'), mot = !!world.me.mo;
    box.innerHTML = row('チルト', 't', TUN.TILTS, t, TUN.deg, function (v) { return TUN.limit(v, env) !== v; }) + (mot ? row('ペラ', 'p', TUN.PROPS, st.prop, function (v) { return TUN.PNAME[v]; }) : '') +
      '<p>ホームの最高速 <b>' + a.v.toFixed(1) + '</b>km/h（' + sg(a.v - o.v, 1) + '）・助走 <b>' + a.t.toFixed(2) + '</b>秒（' + sg(a.t - o.t, 2) + '）<small>かっこ内は −0.5・バランスとの差' + (env && env.stab ? '。安定板のためチルトは0.0まで' : '') + '</small></p>';
  }
  box.addEventListener('click', function (e) {
    var d = e.target.dataset; if (!d || d.t == null && d.p == null || world.go) return; if (d.t != null) st.tilt = +d.t; else st.prop = d.p;
    save(); WLD.setFrame(world, world.me.fr); MOTUI.table();
  });
  return { draw: draw, show: show, text: function (b) { return b.tn ? 'チルト' + TUN.deg(b.tn.tilt) + (b.mo ? '・ペラ' + TUN.PNAME[b.tn.prop] : '') : ''; } };
})();

;
// ==== js/entry_ui.js
// 一人称3D — 進入の画面：出走前に、狙うコースと並び方（スロー・ダッシュ・カド）を選ぶ（98回目）
// ※ 選べるかどうか・どう動くかは lineup.js（LUP.can・choice）。ここはボタンだけ。選んだ形は world.opt.entry。6艇のレースだけに出す
var ENTUI = (function () {
  var box = document.getElementById('enBox'), KEY = 'fpvEntry', st = { c: null, f: 'auto' }, FN = { auto: 'おまかせ', slow: 'スロー', dash: 'ダッシュ', kado: 'カド' };
  try { var j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j) { if (j.c >= 1 && j.c <= 5) st.c = j.c; if (FN[j.f]) st.f = j.f; } } catch (e) {}
  world.opt.entry = st;
  function row(name, list) { return '<div class="tn"><span>' + name + '</span>' + list.map(function (q) { return '<button data-' + q[0] + '="' + q[1] + '"' + (q[3] ? ' class="on"' : '') + (q[4] ? ' disabled' : '') + '>' + q[2] + '</button>'; }).join('') + '</div>'; }
  // いまの選択の説明
  function note(fr, q) {
    if (fr === 1) return '1号艇は1コースを守ります。';
    if (q.f === 'slow' && q.c === 4) return (fr > 4 ? '4コースを狙い、取れたら' : '') + 'スローの4艇目に入ります（4対2）。';
    if ((q.f === 'dash' || q.f === 'kado') && q.c === 3) return (fr > 3 ? '3コースを狙い、取れたら引いて' : fr === 2 ? '内を1艇に譲り、引いて' : '引いて') + '、3コースのカドから行きます（2対4）。';
    if (q.c < fr) return q.c + 'コースを狙います。内の艇より先に着けなければ入れません。早く着くほど、助走は短くなります。';
    return '枠番のコースに入ります（' + (fr <= 3 ? 'スロー' : fr === 4 ? 'ダッシュ・カド' : 'ダッシュ') + '）。';
  }
  function show() {
    if (!world.lu) { box.innerHTML = ''; return; } var fr = world.me.fr, c = st.c && st.c < fr ? st.c : fr, f = LUP.can(fr, c, st.f) ? st.f : 'auto', L = [];
    for (var k = 1; k <= fr; k++) L.push(['c', k, k === fr ? '枠なり' : k, k === c]);
    box.innerHTML = (fr > 1 ? row('コース', L) : '') + (fr > 1 ? row('並び', Object.keys(FN).map(function (k) { return ['f', k, FN[k], k === f, !LUP.can(fr, c, k)]; })) : '') + '<p>' + note(fr, LUP.choice(fr, st)) + '</p>';
  }
  box.addEventListener('click', function (e) {
    var d = e.target.dataset; if (!d || d.c == null && d.f == null || world.go) return; if (d.c != null) st.c = +d.c < world.me.fr ? +d.c : null; else st.f = d.f;
    UTL.save(KEY, st); WLD.setFrame(world, world.me.fr); MOTUI.table();
  });
  return { show: show };
})();

;
// ==== js/track_brief.js
// ===== 航跡の要点（TRB）：航跡の全文（record.js の recText）から、貼り付けられる短い文字を作る =====
// 画面に依存しない単独のモジュール（node でも動く）。全文だけから作るので、前のレース・開き直したあとの記録でも同じように使える
// 中身：着順・条件／ターンごとの先頭との差／自分のターンの数字／自分の接触／自分の航跡（STEP 秒ごと）
var TRB = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null;
  var _C = rq ? rq('./course.js') : CRS, _R = rq ? rq('./race.js') : RACE;
  var K = {
    KEEP: ['進入', 'レース', '練習', '選手', '水面', '機力'], // 全文の頭の行のうち、残すもの
    IN: 60, OUT: 60,          // ターンとして見る範囲：マークの手前・過ぎたあと [m]
    CUT: 8,                   // 切り始め：モーター角がこれを超えた所 [°]
    STEP: 1, ROWS: 125,       // 自分の航跡の間隔 [s] と、行の上限（超える長さの記録は間隔を広げる）
    GAP: 0.8                  // これより離れた接触は別の1回 [s]
  };
  var X = _C.M1.x;
  function parse(txt) {
    var L = txt.split('\n'), h = L.filter(function (l) { return l[0] === '#'; }), d = L.filter(function (l) { return l && l[0] !== '#'; }), nm = (d.shift() || '').split(','), ix = {};
    nm.forEach(function (n, i) { ix[n] = i; });
    return { head: h, ix: ix, rows: d.map(function (l) { return l.split(','); }), others: nm.filter(function (n) { return /^x\d$/.test(n); }).map(function (n) { return +n[1]; }) };
  }
  function n1(v) { return (Math.round(v * 10) / 10).toString(); }
  function kmh(u) { return Math.round(u * 3.6); }
  // 1艇分の、時刻と進み（スタートからの距離 [m]。race.js と同じ数え方）
  function prog(D, fr, me, i0) {
    var a = D.ix['x' + (fr === me ? '' : fr)], b = D.ix['z' + (fr === me ? '' : fr)], s0 = null, p = 0, o = [];
    for (var i = i0; i < D.rows.length; i++) { var s = _R.sAt(+D.rows[i][a], +D.rows[i][b]); if (s0 == null) p = s - _R.LEN * Math.round(s / _R.LEN); else p += s - s0 - _R.LEN * Math.round((s - s0) / _R.LEN); s0 = s; o.push(p); }
    return o;
  }
  function when(D, o, i0, s) { for (var i = 1; i < o.length; i++) if (o[i] >= s) { var a = +D.rows[i0 + i - 1][0], b = +D.rows[i0 + i][0]; return a + (b - a) * Math.min(1, Math.max(0, (s - o[i - 1]) / Math.max(1e-6, o[i] - o[i - 1]))); } return null; }
  // 自分のターンの数字
  function turn(D, r, no, sg) {
    var g = function (q, n) { return +q[D.ix[n]]; }, cut = null, u = 1e9, m = 0, lv = 100, zMax = 0, near = 1e9, sd = 1, sv = 0, cap = 100, au = 0;
    var ia = 0; while (ia < r.length - 1 && g(r[ia], 'z') * sg > 0) ia++;   // マークの真横を過ぎる所。そこから、切り続けている間だけさかのぼる
    while (ia > 0 && g(r[ia - 1], 'mot') > K.CUT) ia--; if (g(r[ia], 'mot') > K.CUT) cut = [X - g(r[ia], 'x') * sg, g(r[ia], 'z') * sg];
    r.forEach(function (q) {
      var x = g(q, 'x') * sg, z = g(q, 'z') * sg, w = g(q, 'mot');   // 向きをそろえる：どちらのマークも、手前が z＋・奥が z−
      var ds = Math.hypot(x - X, z); if (ds < near) near = ds;
      if (z < 0) zMax = Math.max(zMax, -z);
      u = Math.min(u, g(q, 'u')); m = Math.max(m, w); lv = Math.min(lv, g(q, 'lev')); sd = Math.min(sd, g(q, 'side')); sv = Math.max(sv, g(q, 'sv')); cap = Math.min(cap, g(q, 'cap')); if (q[D.ix.ap] !== '0') au++;
    });
    return no + '：' + n1(g(r[r.length - 1], 't') - g(r[0], 't')) + '秒 切り始め ' + (cut ? (cut[0] < 0 ? '過ぎて' : '手前') + n1(Math.abs(cut[0])) + 'm・横' + n1(cut[1]) + 'm' : '—') + ' 最低' + kmh(u) + 'km/h 角' + Math.round(m) + '° レバー' + lv + '% マークまで' + n1(near) + 'm 出口の横' + n1(zMax) + 'm サイド' + sd.toFixed(2) +
      (sv > 0.05 ? ' 切りすぎ' + sv.toFixed(2) : '') + (cap < 98 ? ' 引き波の泡' : '') + (au > r.length * 0.9 ? ' 自動' : au ? ' 一部自動' : ' 手動');
  }
  function brief(txt) {
    var D = parse(txt), H = D.head, out = [], ix = D.ix, k;
    var top = (H[0] || '').replace(/^#\s*/, ''), rl = H.filter(function (l) { return /^# (レース（|練習)/.test(l); })[0] || '', race = /^# レース/.test(rl);
    var me = race ? +(/自分は(\d)号艇/.exec(rl) || [])[1] : 0, t0 = race ? parseFloat((/t=([\d.]+)/.exec(rl) || [])[1]) : NaN, ver = (/走りの版=(\S+)/.exec(H.join('\n')) || [])[1];
    out.push('# ' + top + '（要点）' + (ver ? '　走り ' + ver : ''));
    H.slice(1).forEach(function (l) { if (K.KEEP.some(function (w) { return l.indexOf('# ' + w) === 0; })) out.push(l); });
    if (!D.rows.length) return out.join('\n');
    var i0 = 0; if (t0 === t0) while (i0 < D.rows.length - 1 && +D.rows[i0][0] < t0) i0++;
    var lost = race && t0 === t0 && +D.rows[0][0] > t0 + 1; if (lost) { race = false; out.push('# 記録の始めが欠けているので、並びと周の番号は出していません'); }
    var base = t0 === t0 ? t0 : +D.rows[0][0], fin = race ? parseFloat((new RegExp(me + '号艇=([\\d.]+)s').exec(rl) || [])[1]) : NaN, Q = D.rows.slice(i0).filter(function (q) { return !(+q[0] > base + fin + 1); }), pm = prog(D, me, me, i0), half = _R.LEN / 2, e1 = X - _C.LINE_X, T = _R.LEN / 2 - 2 * X;   // e1：ラインから1Mまで、T：ターン1つの進み
    var name = function (n) { return race ? (Math.floor(n / 2) + 1) + '周' + (n % 2 + 1) + 'M' : (n % 2 + 1) + 'M（' + (Math.floor(n / 2) + 1) + '回目）'; };
    // ターンの出口（マークを過ぎて OUT m）での、先頭との差
    if (race) {
      var all = [me].concat(D.others), P = {}; all.forEach(function (f) { P[f] = f === me ? pm : prog(D, f, me, i0); });
      out.push('# ターンを出た所（' + K.OUT + 'm先）の並び：枠番＋先頭との差（秒）');
      for (k = 0; k < 6; k++) {
        var a = all.map(function (f) { return [f, when(D, P[f], i0, k * half + e1 + T + K.OUT)]; }).filter(function (v) { return v[1] != null; }).sort(function (p, q) { return p[1] - q[1]; });
        if (a.length) out.push(name(k) + '：' + a.map(function (v, j) { return v[0] + (j ? '+' + (v[1] - a[0][1]).toFixed(1) : ''); }).join(' '));
      }
    }
    // 自分のターン
    var tl = []; for (k = 0; k < 40; k++) {
      var c = k * half + e1, r = Q.filter(function (q, j) { return pm[j] >= c - K.IN && pm[j] <= c + T + K.OUT; });
      if (r.length > 5 && pm[0] < c && pm[pm.length - 1] > c + T) tl.push(turn(D, r, name(k), k % 2 ? -1 : 1));
    }
    if (tl.length) out.push('# 自分のターン（マークの手前' + K.IN + 'm〜過ぎて' + K.OUT + 'm）' + (tl.length > 12 ? '：最後の12回' : ''), tl.slice(-12).join('\n'));
    // 自分の接触
    var hits = [], lt = -99; Q.forEach(function (q) {
      var J = +q[ix.J], M = +q[ix.mk], t = +q[0]; if (!(J > 0 || M > 0)) return;
      var w = D.others.filter(function (f) { return +q[ix['jw' + f]] === me && me; }).map(function (f) { return f + '号艇'; })[0] || (M > 0 ? 'マーク' : '相手艇');
      if (t - lt > K.GAP || hits[hits.length - 1].w !== w) hits.push({ t: t, w: w, J: Math.max(J, M) }); else hits[hits.length - 1].J = Math.max(hits[hits.length - 1].J, J, M); lt = t;
    });
    out.push('# 自分の接触：' + (hits.length ? hits.slice(0, 15).map(function (h) { return n1(h.t - base) + '秒 ' + h.w + '（' + Math.round(h.J) + 'N·s）'; }).join('・') + (hits.length > 15 ? '・ほか' + (hits.length - 15) + '回' : '') : 'なし'));
    // 自分の航跡
    var step = Math.max(K.STEP, Math.ceil((+Q[Q.length - 1][0] - +Q[0][0]) / K.ROWS)), nx = -1e9, tr = [];
    Q.forEach(function (q) { var t = +q[0]; if (t < nx - 1e-6) return; nx = (nx < -1e8 ? t : nx) + step; tr.push([Math.round(t - base), Math.round(+q[ix.x]), Math.round(+q[ix.z]), kmh(+q[ix.u]), Math.round(+q[ix.mot]), q[ix.lev]].join(',')); });
    out.push('# 自分の航跡（' + step + '秒ごと。1M=(150,0) 2M=(-150,0)）', '秒,x,z,km/h,モーター°,レバー%', tr.join('\n'));
    return out.join('\n');
  }
  return { K: K, parse: parse, brief: brief };
})();
if (typeof module !== 'undefined') module.exports = TRB;

;
// ==== js/record.js
// 一人称3D 操作確認 — 航跡の記録・コピー用の文字列
// ※ 画面のファイル（scene〜main）はページ全体で変数を共有し、index.html の順に実行する。phys・autopilot・assist・wake は単独のモジュール（node でも読める）
// 航跡の記録（0.1秒ごと、最大120秒）
var REC = [], recT = 0, REC_DT = 0.1, REC_MAX = 1200, REC_RACE = 2400, lastStick = 0;
function recRow(t) {
  if (race && race.over) return;   // 全艇がゴールしたあとの巡航は記録しない（続けると、量の上限でスタートの分から消えていく）
  var S = world.me.S, R = world.rivals, EV = world.ev, autoOn = world.me.auto;
  var f = function (v, d) { return (+v).toFixed(d).replace(/\.0+$/, ''); };
  REC.push([f(t, 1), f(S.x, 1), f(S.z, 1), f(S.psi / D, 0), f(S.u, 1), f(S.v, 1), f(S.r / D, 0), f(S.delta / D, 1), f(lastStick, 0), Math.round(S.thr * 100), f(S.side, 2), autoOn ? 1 : world.me.tp ? 2 : 0, AS.C.ON && !autoOn ? 1 + AS.st.mode : 0,
    f(S.wvVent || 0, 2), f(S.wvLift || 0, 2), f(S.wvI || 0, 2), Math.round((S.wvCapNow == null ? 1 : S.wvCapNow) * 100), f(EV.jRow, 0), f(EV.mkRow, 0), f((S.phi || 0) / D, 1), f(S.bar || 0, 2), f(S.sv || 0, 2)].concat(R.map(function (o) { return [f(o.S.x, 1), f(o.S.z, 1), f(o.S.psi / D, 0), f(o.S.u, 1), f(o.S.wvVent || 0, 2), Math.round(o.S.thr * 100), Math.round((o.S.wvCapNow == null ? 1 : o.S.wvCapNow) * 100), f(o.S.side, 2), o.A.mode === 'turn' ? f(o.A.opn || 0, 2) : 0, f(o.S.jRow || 0, 0), o.S.jRow ? o.S.jWho : 0, o.A.yld || 0, o.A.ep && o.A.ep.k === o.A.k ? f(o.A.ep.eT, 1) : '', o.rsRow || 0].join(','); })).join(','));
  WLD.clearRow(world);
  if (REC.length > (race ? REC_RACE : REC_MAX)) REC.shift();
  if (race && !race.snapF && race.es.some(function (e) { return e.b === world.me && e.fin != null; })) { race.snapF = true; recSnap(); }   // 156回目：自分がゴールしたら、いったん残す
}
function recText() {
  var R = world.rivals;
  var head = race ? 'レース（' + race.laps + '周）　順位 ' + race.order.map(function (e) { return e.b.fr + '号艇' + (e.fin != null ? '=' + (e.fin - race.t0).toFixed(2) + 's' : '=走行中'); }).join(' ') + '　自分は' + world.me.fr + '号艇　時計の0は t=' + (race.t0 == null ? '-' : (race.t0 - world.t0).toFixed(2)) + (world.sg ? '（大時計の0秒）' + (world.me.pt ? '　ピット離れから（t=0がピット離れ）' + (world.me.pt.late ? '・待機位置に間に合わず移した' : '') : '') + (race.fouls.length ? '　不良航法 ' + race.fouls.map(function (f) { return (f.t - world.t0).toFixed(1) + '秒 ' + f.a + '→' + f.b + '号艇 ' + f.k + '（相手の減速' + f.dv.toFixed(0) + 'km/h・横' + f.push.toFixed(1) + 'm・向き' + f.turn.toFixed(0) + '°）'; }).join(' ') : '　不良航法なし') + '　スタート ' + race.es.map(function (e) { var g = e.b.sg; return e.b.fr + '号艇=ST' + STG.stText(RACE.stOf(race, e), e.dq) + '/起こし' + (g.oko == null ? '-' : g.oko.toFixed(2)); }).join(' ') : '') : '練習';
  return ['# 一人称3D 航跡 ' + new Date().toLocaleString('ja-JP'), '# ' + head,
    '# MOTOR_MAX_DEG=' + P.MOTOR_MAX_DEG + ' LIN_DEG=' + P.LIN_DEG + ' MOTOR_RATE=' + P.MOTOR_RATE + ' 不感帯=' + Math.round(IN.dz * 100) + '% ハンドルの効き方=' + (SLOW.K.CV || '今まで') + ' 緩めたとき=' + (P.digC0 === P.digCq ? '前の減り方' : P.digC0 + '/' + P.digCq) + ' 距離30%のレバー=' + (IN.knee ? IN.knee * 100 + '%' : '直線') + ' 全開の帯=' + Math.round(IN.full * 100) + '%から 保持=' + (IN.hold ? 1 : 0) + ' 離した後のハンドル=' + IN.relT + 's 手動の対応=' + [45, 60, 75, 90].map(function (a) { return a + '°→' + Math.abs(SLOW.hand(PH, a) / D).toFixed(0) + '°'; }).join('・') + ' 走りの版=' + SIM.VER, stkText(),
    '# 1M=(150,0) 2M=(-150,0) マークの間の帯z=0(±' + CRS.WALL_HALF + '、x=' + CRS.BUOY_X + '〜' + CRS.POLE_X + 'は開いている) スタンド側=+z 座標[m] 向き[°]0=+x方向・左回りが+',
    '# t秒,x,z,向き,前速m/s,横速m/s(+左),回頭°/s(+左),モーター°(+左),スティック°(+右),レバー%,サイド0-1,自動運転0/1（2＝技ターンの自動）,セミ(0=OFF 1=ON 2=出口の補助中 3=当て舵の補助中)',
    '# 自動運転の設定：2D版の進路ルール＋14回目（進路は出口から考え続ける・好み±' + AP.K.P_OFF + 'm・並ぶ艇を越えない・内に並ばれたら待つ・引き波は損で比べる・迫られた先頭は締める・前と同じ線ならずらす・ブイ際の艇の後ろなら外へ振る）ターンマークの当たり判定あり基準の線' + AP.C.LANE + 'm 切り始め' + AP.C.TRIG + '° 落とすレバー' + Math.round(AP.C.DROP_LEV * 100) + '% 落とす時間' + AP.C.DROP_T + 's（ap列=1が自動運転中）',
    '# 並走：相手' + R.length + '艇 ' + R.map(function (o, i) { var c = STRAT[RV.st[i]]; return o.fr + '号艇=' + c.name + '(線' + c.LANE + 'm ' + c.TRIG + '° ' + Math.round(c.DROP_LEV * 100) + '% ' + c.DROP_T + 's)'; }).join(' ') + ' 引き波' + (RV.wake ? 'あり（強度マップ・最強で最高速度' + RV.cap + '%）' : 'なし') + ' 接触' + (RV.hit ? 'あり（当たると横の撃力で艇が揺れてサイドが抜ける・ターン中に内の艇と' + AP.K.OPN_D + 'm以内ならハンドルを最大' + Math.round((1 - AP.K.OPN_K) * 100) + '%戻す）' : 'なし') + ' 空気を噛む量は' + P.wvVentU + 'm/s以上でいっぱい・推力' + Math.round(P.wvVentT * 100) + '%減 ターン中' + AP.K.LOWU_U + 'm/s未満で切りを最大' + Math.round((1 - AP.K.LOWU_K) * 100) + '%緩める・前の艇でレバーを落とす下限' + Math.round(AP.K.BRK_MIN * 100) + '%',
    '# ' + (world.lu ? LUP.text(world) + '（内からの艇番。／の外がダッシュ）' : '進入 枠なり'),
    '# 選手：' + [world.me].concat(R).map(function (o) { return o.fr + '号艇=' + SKLUI.info(o); }).join(' ') + '　自分の残り体力 ' + (world.me.sk ? world.me.sk.stam.toFixed(0) : '-'),
    '# 水面：' + ENVUI.text() + (world.opt.env ? '（追い風＝ホームで1マークへ吹く）' : ''),
    '# 機力：' + [world.me].concat(R).map(function (o) { return o.fr + '号艇=' + MOTUI.info(o); }).join(' '),
    '# 14回目の進路：出口から' + PL.K.RE_DT + '秒ごとに考え直す（乗り換えは罰点で' + PL.K.MARGIN + '×性格以上よいとき・' + PL.K.HOLD + '秒は乗り換えない・動いている向きと逆へ戻すのは横に並ぶ艇とぶつかるときだけ）・前の艇の波を横切る損 最大' + PL.K.XC0 + 'm（間で減る）・優先＝前の艇（' + PL.K.FR_L + 'm以上前）だけ・並んだら譲らない・譲る＝' + PL.K.YLD_T + '秒先に間隔（2.3m＋' + PL.K.YLD_GAP0 + '−' + PL.K.YLD_GAP1 + '×性格）を切るなら切りを戻す／レバー' + Math.round(PL.K.LV1 * 100) + '%・' + Math.round(PL.K.LV2 * 100) + '%（ターン中は' + Math.round(PL.K.LV1 * 100) + '%まで）。相手の性格 ' + R.map(function (o, i) { return o.fr + '号艇=' + RV.pr[i]; }).join(' '),
    '# wk=自分のペラが空気を噛む量0-1 lift=波に持ち上げられた量0-1 wi=引き波の強度0-1（マップ） cap=そのエリアの最高速度% J=その0.1秒の自分の接触の撃力N·s mk=同じくターンマークとの接触の撃力N·s bar=マークの間の帯へのめり込みm phi=自分の艇の左右の傾き°（+＝右舷が沈む。物理のロール） sv=切りすぎで自分のペラが空気を噛む量0-1（脚の迎え角' + P.svA + '〜' + P.svB + '°）/ 相手ごとに x,z,向き,前速,空気を噛む量,レバー%,最高速度%,サイド0-1,opn=内の艇をかわしてハンドルを戻している量0-1,J=その0.1秒の接触の撃力N·s,jw=当たった相手の枠番,y=譲っている（0なし 1切りを戻す 2大きく戻す 3レバー60% 4切りを戻す＋レバー60% 5レバー30% 6直線で進路を変えてよける）,ep=決めた進入位置m,rs=当てられて抵抗している（0なし 1押し返す小 2押し返す大。resist.js）（列名の数字＝枠番。途中で艇数を変えると列の数が変わる）',
    ['t,x,z,hdg,u,v,r,mot,stk,lev,side,ap,semi,wk,lift,wi,cap,J,mk,phi,bar,sv'].concat(R.map(function (o) { var k = o.fr; return ['x', 'z', 'hdg', 'u', 'wk', 'lev', 'cap', 'side', 'opn', 'J', 'jw', 'y', 'ep', 'rs'].map(function (c) { return c + k; }).join(','); })).join(',')].concat(REC).join('\n');
}
// ---------- 直前のレースの航跡：やり直し・練習へ戻る・ページの開き直しのあとも残す（1レース分だけ） ----------
var LAST_KEY = 'fpvLastTrack', lastTrack = null;
try { lastTrack = localStorage.getItem(LAST_KEY); } catch (e) {}
// 艇やモードを変える前・記録を消す前に呼ぶ。走り始めたレースだけ、1レースにつき1回残す
function recKeep() {
  if (recSnap()) race.kept = true;
}
// 156回目：今のレースを、ここまでの分で残す（このあとも走り続ければ、次に残すときに全部入りで上書きする）。自分のゴール・画面が隠れたとき・recKeep から呼ぶ
//  前は、全艇のゴールかやり直しまで残さなかったので、その前にアプリを閉じると、開き直したあとに前のレースが出ていた
function recSnap() {
  if (!race || race.kept || !world.go || REC.length < 20) return false;
  lastTrack = recText();
  try { localStorage.setItem(LAST_KEY, lastTrack); } catch (e) { try { localStorage.removeItem(LAST_KEY); localStorage.setItem(LAST_KEY, lastTrack); } catch (x) {} }   // 入りきらないときは、古い記録を消してから
  return true;
}
document.addEventListener('visibilitychange', function () { if (document.hidden) recSnap(); });
addEventListener('pagehide', recSnap);
// レース中・ゴール後なら今のレース、それ以外は直前のレース。なければ null
function raceTrack() { return race && world.go && !race.kept && REC.length ? recText() : lastTrack; }
// 文字をコピーする。msg：結果を書く要素、box：コピーできないときに出す枠、ok：できたときの文
function copyText(txt, msg, box, ok) {
  function bad() { msg.textContent = 'コピーできなかったので、下の枠から選んでコピーしてください'; box.value = txt; box.hidden = false; box.select(); }
  try { navigator.clipboard.writeText(txt).then(function () { msg.textContent = ok; box.hidden = true; }, bad); } catch (e) { bad(); }
}
// 要点だけのコピー（track_brief.js）。t＝航跡の全文
function copyBrief(t, msg, box) { var b = TRB.brief(t); copyText(b, msg, box, '要点をコピーしました（約' + b.length.toLocaleString() + '文字）'); }
// 全部入りの記録をファイルで保存する。claude.ai の画面では、保存は downloads の機能を通す（iPhone のアプリでは共有シートが出る）。
// 使えない画面では、全文を枠に出してコピーしてもらう
var saver = null; try { if (window.claude && window.claude.use) window.claude.use('downloads').then(function (d) { saver = d; }, function () {}); } catch (e) {}
function saveTrack(t, msg, box) {
  var d = new Date(), z = function (v) { return ('0' + v).slice(-2); }, n = 'koseki_' + d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + '_' + z(d.getHours()) + z(d.getMinutes()) + '.txt';
  function alt(why) { msg.textContent = why + '代わりに、全部の記録を下の枠に出しました。選んでコピーし、メモなどに貼って使ってください'; box.value = t; box.hidden = false; box.select(); }
  if (!saver) { alt('この画面ではファイルを保存できません。'); return; }
  msg.textContent = '保存の確認を待っています…';
  saver.save({ filename: n, data: t }).then(function () { box.hidden = true; msg.textContent = '保存先に渡しました：' + n + '（約' + Math.round(new Blob([t]).size / 1024) + 'KB）'; }, function (e) {
    var c = e && e.code; if (c === 'declined') msg.textContent = '保存をやめました'; else if (c === 'rate_limited') msg.textContent = '保存の確認がもう出ています。少し待ってから、もう一度押してください'; else alt('ファイルを保存できませんでした。');
  });
}
// 直前のレースの航跡を、f（copyBrief か saveTrack）に渡す
function lastRace(f, msg, box) { var t = raceTrack(); if (t) f(t, msg, box); else msg.textContent = 'まだレースの航跡がありません'; }

;
// ==== js/input.js
// 一人称3D 操作確認 — 入力：半円スティック・後ろを見るボタン・キーボード
// ※ 画面のファイル（scene〜main）はページ全体で変数を共有し、index.html の順に実行する。phys・autopilot・assist・wake は単独のモジュール（node でも読める）
// ---------- 入力：半円スティック ----------
var stick = document.getElementById('stick'), knob = document.getElementById('knob');
var IN = { th: 0, r: 0, active: false, hold: false, dz: 0.1, full: 0.85, relT: 0.5, rel: 0, kb: { up: 0, l: 0, r: 0 } };
// 中心からの距離（0〜1）→ レバー（0〜1）。dz まで＝0、full から外＝全開（27回目：左右に切るとき指が少し内へ入ってもレバーが落ちない）
// 77回目：knee＝距離 KR（30%）の所のレバー。0＝今までの直線、0.5・0.7＝そこまで早く握り、そこから外はゆるやかに全開へ（折れ線。設定「操作」で選ぶ）
var KR = 0.3; IN.knee = 0.5;   // 167回目：標準を「早め」に（の決定 2026-12-29）
try { var kn1 = localStorage.getItem('fpvKnee'), kn0 = +kn1; if (kn1 != null && kn0 === 0 || kn0 === 0.5 || kn0 === 0.7) IN.knee = kn0; } catch (e) {}
function stickLev(r) {
  if (IN.knee && r < IN.full) return r <= KR ? Math.max(0, IN.knee * (r - IN.dz) / (KR - IN.dz)) : IN.knee + (1 - IN.knee) * (r - KR) / (IN.full - KR);
  return Math.max(0, Math.min(1, (r - IN.dz) / (IN.full - IN.dz)));
}
function levToR(v) { // 逆向き（自動運転のつまみの表示用）
  if (IN.knee) return v <= IN.knee ? IN.dz + (KR - IN.dz) * v / IN.knee : KR + (IN.full - KR) * (v - IN.knee) / (1 - IN.knee);
  return IN.dz + (IN.full - IN.dz) * v;
}
function stickGeom() { var b = stick.getBoundingClientRect(); return { cx: b.left + b.width / 2, cy: b.bottom - 14, R: b.width / 2 - 14 }; }
function stickSet(e) {
  var g = stickGeom(), dx = e.clientX - g.cx, dy = g.cy - e.clientY;
  var dist = Math.hypot(dx, dy), rr = Math.min(1, dist / g.R);
  var th = Math.atan2(dx, Math.max(dy, 0)) / D; if (dy < 0) th = dx >= 0 ? 90 : -90;
  IN.r = rr; IN.th = rr < IN.dz ? 0 : Math.max(-90, Math.min(90, th)); IN.active = true; IN.rH = rr;
}
// 触れている指の管理（触れた・離した・取り消し・2本目）は stick_touch.js
// 指を離した直後：レバーはすぐ落ち、ハンドルは relT 秒だけそのまま残ってから戻る（ターン中に一瞬離してレバーだけ落とせるように。21回目）
function stickRelax(dt) { stkTick(dt); if (IN.active || IN.hold && !PIT.on(world.me) || !IN.th) return; IN.rel += dt; if (IN.rel >= IN.relT) IN.th = 0; }
// 振り返り
var look = 0, lookT = 0;
function holdBtn(id, v) {
  var b = document.getElementById(id);
  b.addEventListener('pointerdown', function (e) { lookT = v; b.classList.add('on'); e.preventDefault(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { b.addEventListener(ev, function () { if (lookT === v) lookT = 0; b.classList.remove('on'); }); });
}
holdBtn('lookL', 1); holdBtn('lookR', -1);
// キーボード（PC）
var keys = {};
addEventListener('keydown', function (e) { if (e.target && e.target.tagName === 'INPUT' && e.target.type === 'number') return; var k0 = e.key.toLowerCase(); if (k0 === 'm') { setAuto(!world.me.auto); return; } if (k0 === 's') { setSemi(!AS.C.ON); return; } if (world.me.auto && /^(arrow(up|left|right)|[wad])$/.test(k0)) setAuto(false); keys[k0] = 1; if (e.key === 'q' || e.key === 'Q') lookT = 1; if (e.key === 'e' || e.key === 'E') lookT = -1; });
addEventListener('keyup', function (e) { keys[e.key.toLowerCase()] = 0; if (/^[qe]$/i.test(e.key)) lookT = 0; });
var kbTh = 0, kbR = 0;
function keyInput(dt) {
  var up = keys['arrowup'] || keys['w'], l = keys['arrowleft'] || keys['a'], r = keys['arrowright'] || keys['d'];
  if (!(up || l || r) && !kbTh && !kbR) return false;
  kbR += ((up ? 1 : 0) - kbR) * Math.min(1, dt * 6);
  if (l || r) kbTh = Math.max(-90, Math.min(90, kbTh + (r ? 1 : -1) * 140 * dt));
  else kbTh += (0 - kbTh) * Math.min(1, dt * 5);
  if (Math.abs(kbTh) < 0.5 && kbR < 0.01 && !up) { kbTh = 0; kbR = 0; return false; }
  return true;
}

;
// ==== js/stick_touch.js
// 一人称3D 操作確認 — スティックに触れている指の管理（33回目）
// ※ 画面のファイルはページ全体で変数を共有する（input.js の後に読む）。指の位置→レバー・ハンドルは input.js の stickSet
//  ・2本目（親指の付け根・手のひら）が触れても、先に触れた指を使い続ける。先の指が離れたとき、まだ触れている指があればそれに引き継ぐ
//  ・「離した」（pointerup）と「スマホ側がタッチを取り消した」（pointercancel：画面の端のスワイプ・通知など）を分ける。取り消しなら CANCEL_T 秒は今の操作を保ち、その間に触れ直せば途切れない
//  ・33回目c：指がスティックの外まで出て離れ、外で触れ直すと反応しなかった。離れてから RE_T 秒以内に、離れた所から RE_D px 以内へ触れ直したら、そこがスティックの外（振り返りボタンの上も含む）でも続きとして受ける。ふだんも外側 PAD px までは受ける
//  ・起きたことを STK.ev に残し、航跡の先頭に書く（走りが途切れた原因を後から見るため）
var STK = { CANCEL_T: 0.8, RE_T: 1.2, RE_D: 130, PAD: 45, up: null, pts: {}, id: null, wait: 0, ev: [] };
function stkLog(k, e) { STK.ev.push({ t: world.t, k: k, th: Math.round(IN.th), r: IN.r.toFixed(2), x: e ? Math.round(e.clientX) : '', y: e ? Math.round(e.clientY) : '' }); if (STK.ev.length > 300) STK.ev.shift(); }
// 159回目：「離しても保持」なら、レバーも離した所のまま。中心から HOLD_R より内側で離したら、ハンドルもレバーも放す。レースの外・待機行動の間は、レバーは保持しない（あとで勝手な起こしにならないように）
STK.HOLD_R = 0.25;
function stkHeld() { return !IN.active && IN.hold && !world.me.auto && (IN.r > 0 || !!IN.th); }
function stkFree(e, drop) { if (e) STK.up = { x: e.clientX, y: e.clientY, t: performance.now() }; STK.id = null; STK.wait = 0; IN.active = false; IN.rel = 0;
  var c = IN.hold && IN.r < STK.HOLD_R; if (!IN.hold || c || drop || !world.go || PIT.on(world.me)) IN.r = 0; if (c || !IN.hold && IN.relT <= 0) IN.th = 0; }
function stkNext() { for (var k in STK.pts) return STK.pts[k]; return null; } // まだ触れている別の指
function stkTake(e) { STK.id = e.pointerId; STK.wait = 0; stickSet(e); }
function stkDown(e, out) {
  if (world.me.auto) setAuto(false);
  STK.pts[e.pointerId] = e; STK.last = String(e.pointerId); try { stick.setPointerCapture(e.pointerId); } catch (x) {}
  if (STK.id == null) { stkTake(e); stkLog(out ? '外で触れた' : '触れた', e); } else stkLog('2本目', e);
  e.preventDefault();
}
stick.addEventListener('pointerdown', function (e) { stkDown(e, false); });
// スティックの外で触れたとき（ページ全体で先に受ける）：続き、またはすぐ外側ならスティックの操作にする。それ以外は場所だけ記録する
document.addEventListener('pointerdown', function (e) {
  if (stick.contains(e.target) || PAUSE.on()) return;   // 一時停止中は、レバーの操作にしない
  var b = stick.getBoundingClientRect(), u = STK.up, again = u && performance.now() - u.t < STK.RE_T * 1000 && Math.hypot(e.clientX - u.x, e.clientY - u.y) < STK.RE_D;
  var btn = e.target.closest && e.target.closest('button,input,select,textarea,a,label,.pan,#rlog'), near = e.clientX > b.left - STK.PAD && e.clientY > b.top - STK.PAD;
  if (world.go && STK.id == null && (again && !(btn && !btn.classList.contains('lb')) || near && !btn)) { stkDown(e, true); e.stopPropagation(); }
  else if (world.go) stkLog('別の所（' + (btn ? btn.id || btn.tagName : '何もない所') + '）', e);
}, true);
stick.addEventListener('pointermove', function (e) { if (!STK.pts[e.pointerId]) return; STK.pts[e.pointerId] = e; if (e.pointerId === STK.id) { stickSet(e); TECUI.move(e); } });
function stkEnd(e, cancel) {
  if (!STK.pts[e.pointerId]) return; delete STK.pts[e.pointerId];
  if (e.pointerId !== STK.id) return;
  stkLog(cancel ? '取り消し' : '離した', e);
  var n = stkNext(); if (n) { stkTake(n); stkLog('引き継ぎ', n); return; }
  if (cancel) { STK.id = null; STK.wait = STK.CANCEL_T; } else stkFree(e); // 取り消しのときは IN をそのまま残す
}
stick.addEventListener('pointerup', function (e) { stkEnd(e, false); });
stick.addEventListener('pointercancel', function (e) { stkEnd(e, true); });
// iPhone・iPad：スティックの上で始まった指の動きを、ページやアプリの動き（スクロール・戻る）に使わせない
['touchstart', 'touchmove'].forEach(function (k) { stick.addEventListener(k, function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false }); });
// 115回目：「離した」（pointerup・pointercancel）が届かないことがあると、触れたままの扱いで曲がり続け、次の指も2本目になって効かない。
//  画面に実際に触れている指の数（touches）で確かめ、もういない指は離したことにする
var stkN = 0;
function stkLost(n) { var k = Object.keys(STK.pts); if (k.length <= n) return; if (n === 0) { STK.pts = {}; if (STK.id != null) { stkLog('離した（届かず）'); stkFree(); } return; }
  k = k.filter(function (q) { return q !== STK.last; }); k.slice(0, k.length + 1 - n).forEach(function (q) { delete STK.pts[q]; }); if (STK.id != null && !STK.pts[STK.id]) { stkLog('離した（届かず）'); stkTake(STK.pts[STK.last]); } }
['touchend', 'touchcancel', 'touchstart'].forEach(function (k) { document.addEventListener(k, function (e) { stkN = e.touches.length; setTimeout(function () { stkLost(stkN); }, 50); }, { capture: true, passive: true }); });
// 画面が隠れたら全部離したことにする
function stkReset() { STK.pts = {}; if (STK.id != null || STK.wait > 0 || stkHeld()) { stkLog('画面が隠れた'); stkFree(null, true); } }
document.addEventListener('visibilitychange', function () { if (document.hidden) stkReset(); });
// 毎コマ：取り消しのあと保つ時間を数える
function stkTick(dt) { if (STK.wait > 0 && STK.id == null) { STK.wait -= dt; if (STK.wait <= 0) { stkLog('時間切れ'); stkFree(); } } }
// 航跡の先頭に書く文字。t はその航跡と同じ時計
function stkText() { var a = STK.ev.filter(function (v) { return v.t >= world.t0; }); return '# 指の記録（t秒 できごと スティック° 中心からの距離 画面x,y／画面 ' + innerWidth + '×' + innerHeight + '）：' + (a.length ? a.map(function (v) { return (v.t - world.t0).toFixed(1) + ' ' + v.k + ' ' + v.th + '° ' + v.r + ' ' + v.x + ',' + v.y; }).join(' ／ ') : 'なし'); }

;
// ==== js/tech_ui.js
// 一人称3D — 覚える技の画面：技を選ぶメニュー・技のひとこと（55回目、選び方は55回目eで統一）
// ※ 計算は tech.js（TEC）と world.js。ここは表示と指だけ。main.js から draw（毎コマ）、stick_touch.js から move（指が動いたとき）を呼ぶ
//  ・選べる時間：1周1Mは起こしてからスタートラインを越えるまで（b.tc1 に入れる）、2マーク以降は直線の中央（b.tcS に入れる）。何もしなければ技なし
//  ・メニューは指の UP px 上（1周1Mはこれから全開へ握るので、スティックの弧の UP1 px 上）。指を上へ滑らせて入れるか、別の指でタップすると選ぶ
//  ・選ぶと BL ms 点滅して消える。取り消しはない（55回目iでなくした）
var TECUI = (function () {
  var el = function (id) { return document.getElementById(id); }, UP = 50, UP1 = 40, SIDE = 24, MSG = 1.6, BL = 600;
  var live = false, fid = null, box = null, W = 0, H = 0, selT = -1e9, x0 = 0, key = '';
  function show(id, on) { if (el(id).hidden === on) el(id).hidden = !on; }
  function name(b) { return TEC.NAME[b.S.tk]; }
  function mark(b) { return b.tcH % 2 ? '2M' : '1M'; }
  function first(b) { return !!(world.sg && world.go && b.sg && !b.sg.over && b.tcH === 0); }     // 1周1Mのぶんを選ぶ時期か（ラインを越えるまで）
  function sel(b) { return !!(first(b) ? b.tc1 : b.tcS); }
  function can(b) { return !b.auto && b.cr == null && b.wd == null && !b.tp && (first(b) ? b.sg.oko != null && !PIT.on(b) && TEC.can(b) : !!b.tcW); }   // いま選べるか
  function left(b) { return first(b) ? (CRS.LINE_X - b.S.x) / Math.max(1, CRS.LINE_X - x0) : (TEC.K.MX - b.S.x * b.tcD) / (2 * TEC.K.MX); }              // 残り時間のめやす 0〜1
  function pick(b) { if (first(b)) b.tc1 = 1; else b.tcS = 1; selT = performance.now(); stkLog('技を選んだ'); }
  // メニューの場所。指（なければスティックの真ん中の上）が基準
  function place(b) {
    var p = STK.id != null && STK.pts[STK.id], g = stickGeom(), m = el('tcMenu'), f = first(b), x = p && !f ? p.clientX : g.cx, y = f ? g.cy - g.R + UP - UP1 : p ? p.clientY : g.cy - g.R * 0.85;
    fid = STK.id; if (!m.hidden) { W = m.offsetWidth; H = m.offsetHeight; }
    var l = Math.max(8, Math.min(innerWidth - W - 8, x - W / 2)), t = Math.max(8, y - UP - H); m.style.left = l + 'px'; m.style.top = t + 'px'; box = { l: l - SIDE, r: l + W + SIDE, b: t + H };
  }
  // 指が動いたとき：枠に入ったら選ぶ
  function move(e) { var b = world.me; if (live && box && !sel(b) && e.clientY < box.b && e.clientX > box.l && e.clientX < box.r) pick(b); }
  // 技を予約しているか（選んでから自動に入るまで）。進行方向の円の色に使う（vel_dir.js）
  function reserved() { var b = world.me; return !b.auto && !b.tp && b.cr == null && b.wd == null && sel(b); }
  function draw() {
    var b = world.me, w = can(b), s = sel(b), vis = w && !(s && performance.now() - selT > BL), k;
    if (w && !live) { x0 = b.S.x; stkLog('技メニュー'); } else if (!w && live && !(b.tcH === 0 ? b.tc1 : b.tcS)) stkLog('選ばず終了');   // 66回目：航跡の「指の記録」に残す
    show('tcMenu', vis); document.body.classList.toggle('tcf', w && first(b)); document.body.classList.toggle('tcp', !!b.tp);
    if (vis) {
      k = [s, b.tcH, b.S.tk].join(); if (k !== key) { key = k; el('tcMenu').classList.toggle('on', s); el('tcMenuN').textContent = (s ? '✓ ' : '') + name(b); el('tcMenuS').textContent = s ? mark(b) + 'で使う' : '↑ 指を上へ・体力' + TEC.K.COST; }
      el('tcLeft').style.width = Math.max(0, Math.min(100, left(b) * 100)).toFixed(0) + '%';
    }
    if (w && (!live || fid !== STK.id && STK.id != null)) place(b);   // 字を入れてから置く（高さが決まる）
    live = w;
  }
  // 自動運転の札に出す文字（なければ ''）
  function text() {
    var b = world.me, d = world.t - b.tcMT; if (b.auto || b.wd != null) return ''; if (b.tcM && d < MSG && d >= 0) return b.tcM;
    if (b.hz != null && b.cr == null) return '全開で直進中／触れると手動';   // 61回目：指を離している間
    return '';
  }
  el('tcMenu').addEventListener('pointerdown', function (e) { if (live && !sel(world.me)) pick(world.me); e.preventDefault(); });
  // PC：T キーで選ぶ（メニューの時間のあいだ）
  addEventListener('keydown', function (e) { if (e.repeat || e.key.toLowerCase() !== 't' || e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; if (live && !sel(world.me)) pick(world.me); });
  return { draw: draw, move: move, text: text, reserved: reserved };
})();

;
// ==== js/settings.js
// 一人称3D 操作確認 — 設定のタブ（操作・自動運転・並走・艇・記録）
// ※ 画面のファイル（scene〜main）はページ全体で変数を共有し、index.html の順に実行する。phys・autopilot・assist・wake は単独のモジュール（node でも読める）
// ---------- 設定 ----------
function bindRange(id, fmt, set) {
  var el = document.getElementById(id), out = document.getElementById(id + 'V');
  function f() { set(+el.value); out.textContent = fmt(+el.value); }
  el.addEventListener('input', f); f();
}
bindRange('sMax', function (v) { return v + '°'; }, function (v) { P.MOTOR_MAX_DEG = v; drawStick(); });
bindRange('sLin', function (v) { return v + '°'; }, function (v) { P.LIN_DEG = v; drawStick(); });
bindRange('sRate', function (v) { return v + '°/s'; }, function (v) { P.MOTOR_RATE = v; });
bindRange('aLane', function (v) { return v + 'm'; }, function (v) { AP.C.LANE = v; });
bindRange('aTrig', function (v) { return v + '°'; }, function (v) { AP.C.TRIG = v; });
bindRange('aLev', function (v) { return v + '%'; }, function (v) { AP.C.DROP_LEV = v / 100; });
bindRange('aT', function (v) { return v.toFixed(1) + 's'; }, function (v) { AP.C.DROP_T = v; });
bindRange('sDz', function (v) { return v + '%'; }, function (v) { IN.dz = v / 100; });
bindRange('sRel', function (v) { return v.toFixed(1) + '秒'; }, function (v) { IN.relT = v; });
var showVel = true;
document.getElementById('sVel').addEventListener('change', function (e) { showVel = e.target.checked; });
try { var cv0 = JSON.parse(localStorage.getItem('fpvCurve') || 'null'); if (cv0 === '' || SLOW.CV[cv0]) SLOW.K.CV = cv0; } catch (e) {}   // 154回目：スティックの角度→モーター角の形
document.getElementById('sCurve').value = SLOW.K.CV;
document.getElementById('sCurve').addEventListener('change', function (e) { SLOW.K.CV = e.target.value; UTL.save('fpvCurve', SLOW.K.CV); drawStick(); });
// 155回目：レバーを緩めたときの減り方（全艇に同じ。比べるための試作）
//  [まっすぐのとき digC0, 横に滑っているとき digCq]。soft2（157回目）＝曲がりながら緩めたときの抵抗も弱める
var CST = { '': [8.204, 8.204], soft: [1.0, 8.204], soft2: [P.digC0, P.digCq] };   // 170回目から soft2 が標準（phys.js の値そのもの）。端末で選んである人は、その選択のまま
function coastSet(k) { var c = CST[k] || CST['']; P.digC0 = c[0]; P.digCq = c[1]; }
(function () { var el = document.getElementById('sCoast'), k = 'soft2'; try { k = JSON.parse(localStorage.getItem('fpvCoast') || '"soft2"'); } catch (e) {} el.value = CST[k] ? k : 'soft2'; coastSet(el.value); el.addEventListener('change', function () { coastSet(el.value); UTL.save('fpvCoast', el.value); }); })();
document.getElementById('sKnee').value = String(IN.knee);
document.getElementById('sKnee').addEventListener('change', function (e) { IN.knee = +e.target.value; UTL.save('fpvKnee', IN.knee); drawStick(); });   // 77回目：スティックの距離→レバーの形
// 158回目：保持のチェックも端末に残す
// 176回目（の決定 2026-12-29「3Dの方、スティック保持を基本にして」）：3D版だけで開いたときは、保持を標準にする。新しい名前 fpvHold2 で覚えるので、前に外してあった端末でも最初は入る。統合版（R3L）では入れない（link.js が「操作の設定」の値を入れる）
addEventListener('DOMContentLoaded', function () { if (typeof R3L !== 'undefined') return; var v = null; try { v = localStorage.getItem('fpvHold2'); } catch (e) {} document.getElementById('sHold').checked = IN.hold = v !== 'false'; });
document.getElementById('sHold').addEventListener('change', function (e) { IN.hold = e.target.checked; if (!IN.hold && !IN.active) IN.th = IN.r = 0; UTL.save('fpvHold2', IN.hold); });
document.getElementById('sQ').addEventListener('change', function (e) { qMode = e.target.value; if (qMode !== 'auto') applyQ(qMode); else { qAuto.done = false; qAuto.t = 0; qAuto.n = 0; applyQ('mid'); } });
document.getElementById('gear').onclick = function () { document.getElementById('panel').hidden = !document.getElementById('panel').hidden; };
// ---- 艇：枠番・モーター番号 ----
(function () {
  var st = { fr: 4, no: 57 };
  try { var j = JSON.parse(localStorage.getItem('fpvBoat') || 'null'); if (j && FRAMES[j.fr]) st.fr = j.fr; if (j && j.no >= 1 && j.no <= 99) st.no = j.no | 0; } catch (e) {}
  var box = document.getElementById('frBtns'), noIn = document.getElementById('bNo'), btns = [];
  function apply() {
    paintBoat(st.fr, st.no); noIn.value = st.no; MOTUI.setNo(st.no); WLD.setFrame(world, st.fr); rvPaint(); MOTUI.table(); if (rvUI) rvUI.apply();
    btns.forEach(function (b, i) { b.style.outline = (i + 1 === st.fr) ? '3px solid #ffd84a' : 'none'; });
    try { localStorage.setItem('fpvBoat', JSON.stringify(st)); } catch (e) {}
  }
  [1, 2, 3, 4, 5, 6].forEach(function (k) {
    var b = document.createElement('button'); b.textContent = k; var F = FRAMES[k];
    b.style.cssText = 'flex:1;margin:0;padding:7px 0;font-size:15px;font-weight:800;border-radius:6px;border:1px solid #888;outline-offset:1px;background:' + F.main + ';color:' + (k === 1 || k === 5 ? '#111' : '#fff');
    b.addEventListener('click', function () { st.fr = k; apply(); }); box.appendChild(b); btns.push(b);
  });
  noIn.addEventListener('change', function () { var v = Math.round(+noIn.value); if (v >= 1 && v <= 99) st.no = v; apply(); });
  apply();
})();
// ---- 並走：相手の艇（0〜5艇） ----
var rvUI = (function () {
  var nBox = document.getElementById('rvN'), list = document.getElementById('rvList'), nB = [];
  function rows() {
    list.innerHTML = '';
    world.rivals.forEach(function (o, i) {
      var row = document.createElement('div'); row.style.cssText = 'display:flex;gap:5px;align-items:center;margin:4px 0';
      var chip = document.createElement('span'); var F = FRAMES[o.fr]; chip.textContent = o.fr;
      chip.style.cssText = 'flex:0 0 30px;text-align:center;padding:6px 0;font-weight:800;border-radius:6px;border:1px solid #888;background:' + F.main + ';color:' + (o.fr === 1 || o.fr === 5 ? '#111' : '#fff');
      row.appendChild(chip);
      Object.keys(STRAT).forEach(function (k) {
        var b = document.createElement('button'); b.textContent = STRAT[k].name;
        b.style.cssText = 'flex:1;margin:0;padding:7px 0;font-size:13px;font-weight:700;border-radius:6px;border:1px solid #888;outline-offset:1px;background:rgba(255,255,255,.14);color:#fff;outline:' + (RV.st[i] === k ? '3px solid #ffd84a' : 'none');
        b.addEventListener('click', function () { WLD.setStrat(world, i, k); apply(); });
        row.appendChild(b);
      });
      list.appendChild(row);
      // 14回目：性格（慎重・普通・強気）
      var row2 = document.createElement('div'); row2.style.cssText = 'display:flex;gap:5px;align-items:center;margin:0 0 8px 35px';
      PERS.forEach(function (p) {
        var b = document.createElement('button'); b.textContent = p.name;
        b.style.cssText = 'flex:1;margin:0;padding:5px 0;font-size:12px;font-weight:700;border-radius:6px;border:1px solid #666;outline-offset:1px;background:rgba(255,255,255,.08);color:#ddd;outline:' + (persName(RV.pr[i]) === p.name ? '2px solid #9fd6ff' : 'none');
        b.addEventListener('click', function () { SKLUI.fixPers(i, p.v); apply(); });
        row2.appendChild(b);
      });
      list.appendChild(row2);
    });
  }
  function apply() {
    nB.forEach(function (b, k) { b.style.outline = k === RV.n ? '3px solid #ffd84a' : 'none'; });
    document.getElementById('rvWake').checked = RV.wake; document.getElementById('rvHit').checked = RV.hit;
    document.getElementById('rvCap').value = RV.cap; document.getElementById('rvCapV').textContent = RV.cap + '%';
    rows(); rvSave();
  }
  for (var k = 0; k <= RV_MAX; k++) (function (k) {
    var b = document.createElement('button'); b.textContent = k;
    b.style.cssText = 'flex:1;margin:0;padding:7px 0;font-size:15px;font-weight:800;border-radius:6px;border:1px solid #888;outline-offset:1px;background:rgba(255,255,255,.14);color:#fff';
    b.addEventListener('click', function () { MODE.setN(k); apply(); });
    nBox.appendChild(b); nB.push(b);
  })(k);
  document.getElementById('rvWake').addEventListener('change', function (e) { RV.wake = e.target.checked; apply(); });
  document.getElementById('rvCap').addEventListener('input', function (e) { WLD.setCap(world, +e.target.value); apply(); });
  document.getElementById('rvHit').addEventListener('change', function (e) { RV.hit = e.target.checked; apply(); });
  return { apply: apply };
})();
Array.prototype.forEach.call(document.querySelectorAll('#tabs button'), function (b) {
  b.onclick = function () {
    Array.prototype.forEach.call(document.querySelectorAll('#tabs button'), function (x) { x.classList.toggle('on', x === b); document.getElementById(x.dataset.t).hidden = x !== b; });
    document.getElementById('panel').scrollTop = 0; if (b.dataset.t === 'tRv' || b.dataset.t === 'tDev') rvUI.apply();   // 性格はレースごとに引き直すので、開くたびに描き直す
  };
});
document.getElementById('resetBtn').onclick = reset;
var recInfo = document.getElementById('recInfo'), recBox = document.getElementById('recBox');
document.getElementById('copyBtn').onclick = function () { copyBrief(recText(), recInfo, recBox); };
document.getElementById('saveBtn').onclick = function () { saveTrack(recText(), recInfo, recBox); };
document.getElementById('copyRace').onclick = function () { lastRace(copyBrief, recInfo, recBox); };
document.getElementById('saveRace').onclick = function () { lastRace(saveTrack, recInfo, recBox); };

// スティックの目盛り（10°・モーター角）
function drawStick() {
  var svg = document.getElementById('stickSvg'), cx = 120, cy = 120, R = 106;
  var h = '<path d="M' + (cx - R) + ',' + cy + ' A' + R + ',' + R + ' 0 0 1 ' + (cx + R) + ',' + cy + ' Z" fill="rgba(10,25,35,.55)" stroke="rgba(255,255,255,.5)" stroke-width="1.5"/>';
  var rf = R * (1 + IN.full) / 2; // 全開の帯（ここに指があればレバー100%）
  h += '<path d="M' + (cx - rf) + ',' + cy + ' A' + rf + ',' + rf + ' 0 0 1 ' + (cx + rf) + ',' + cy + '" fill="none" stroke="rgba(255,225,74,.2)" stroke-width="' + R * (1 - IN.full) + '"/>';
  [[1, .25], [.66, .18], [.33, .12]].forEach(function (q) { h += '<path d="M' + (cx - R * q[0]) + ',' + cy + ' A' + R * q[0] + ',' + R * q[0] + ' 0 0 1 ' + (cx + R * q[0]) + ',' + cy + '" fill="none" stroke="rgba(255,255,255,' + q[1] + ')"/>'; });
  var cv = !!SLOW.K.CV, L = cv ? SLOW.K.PLAY : P.LIN_DEG, angs = [-90, -75, -60, -45, -30, -L, 0, L, 30, 45, 60, 75, 90].filter(function (a, i, arr) { return arr.indexOf(a) === i; });
  angs.forEach(function (a) {
    var t = a * D, x2 = cx + Math.sin(t) * R, y2 = cy - Math.cos(t) * R, lab = Math.abs(SLOW.hand(PH, a) / D), lin = Math.abs(a) === L;
    h += '<line x1="' + cx + '" y1="' + cy + '" x2="' + x2 + '" y2="' + y2 + '" stroke="rgba(255,255,255,' + (lin ? .6 : .15) + ')" stroke-dasharray="' + (lin ? '4 3' : '') + '"/>';
    if (a && Math.abs(a) !== 90 && !(cv && lin)) h += '<text x="' + (cx + Math.sin(t) * (R - 13)) + '" y="' + (cy - Math.cos(t) * (R - 13) + 3) + '" fill="#ffe680" font-size="10" font-weight="700" text-anchor="middle">' + lab.toFixed(lab < 10 ? 1 : 0) + '</text>';
  });
  h += '<circle cx="' + cx + '" cy="' + cy + '" r="' + (R * IN.dz) + '" fill="rgba(255,255,255,.12)"/>';
  if (IN.knee) h += '<path d="M' + (cx - R * KR) + ',' + cy + ' A' + R * KR + ',' + R * KR + ' 0 0 1 ' + (cx + R * KR) + ',' + cy + '" fill="none" stroke="rgba(255,225,74,.55)"/>';   // 握りの折れ目（距離30%）
  svg.innerHTML = h;
}

;
// ==== js/hud.js
// 一人称3D 操作確認 — 画面サイズ・ミニマップ・HUD の要素・画質の自動
// ※ 画面のファイル（scene〜main）はページ全体で変数を共有し、index.html の順に実行する。phys・autopilot・assist・wake は単独のモジュール（node でも読める）
// ---------- 画面サイズ ----------
function resize() {
  var w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  var hf = 95 * D; // 横の視野を約95°に
  var vf = 2 * Math.atan(Math.tan(hf / 2) / camera.aspect) / D;
  camera.fov = Math.max(50, Math.min(100, vf)); camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// ---------- ミニマップ ----------
var mini = document.getElementById('mini'), mc = mini.getContext('2d');
function drawMini() {
  var S = world.me.S;
  var w = mini.width, h = mini.height, sc = w / 520;
  mc.clearRect(0, 0, w, h);
  mc.fillStyle = 'rgba(16,50,64,.72)'; mc.fillRect(0, 0, w, h);
  function X(x) { return w / 2 + x * sc; } function Y(z) { return h / 2 + (z - (-8)) * sc; }
  mc.save(); if (CRS.V.tilt) { mc.translate(X(0), Y(0)); mc.rotate(Math.atan(CRS.V.tilt)); mc.translate(-X(0), -Y(0)); }   // 変形コース：スタンドを真横に置く
  mc.fillStyle = '#556'; mc.save(); mc.translate(X(0), Y(CRS.standZ(0) + 4)); mc.rotate(-Math.atan(CRS.V.tilt)); mc.fillRect(-260 * sc, 0, 520 * sc, 4); mc.restore();
  mc.strokeStyle = 'rgba(255,255,255,.35)'; mc.setLineDash([3, 3]); mc.beginPath(); CRS.SEGS.forEach(function (g) { CRS.midPts(g).forEach(function (x, i) { mc[i ? 'lineTo' : 'moveTo'](X(x), Y(CRS.midZ(x))); }); }); mc.stroke(); mc.setLineDash([]); // 小回り防止の帯（切れ目＝スタートの通り道）
  mc.fillStyle = '#ff7a2a'; mc.fillRect(X(CRS.BUOY_X) - 1.5, Y(0) - 1.5, 3, 3); // 小回り防止ブイ
  mc.fillStyle = 'rgba(255,255,255,.6)'; mc.save(); mc.transform(1, 0, CRS.V.tilt, 1, X(CRS.LINE_X) - CRS.V.tilt * Y(0), 0); mc.fillRect(-1, Y(CRS.midZ(CRS.LINE_X)), 2, (CRS.standZ(CRS.LINE_X) - CRS.midZ(CRS.LINE_X)) * sc); mc.restore(); // スタート・ゴールライン
  mc.strokeStyle = 'rgba(255,255,255,.7)'; mc.lineWidth = 1; mc.beginPath();
  trail.forEach(function (p, i) { if (i) mc.lineTo(X(p[0]), Y(p[1])); else mc.moveTo(X(p[0]), Y(p[1])); }); mc.stroke();
  [M1, M2].forEach(function (m) { mc.fillStyle = '#ff7a2a'; mc.beginPath(); mc.arc(X(m.x), Y(m.z), 3.2, 0, 7); mc.fill(); });
  mc.fillStyle = '#fff'; mc.font = '9px sans-serif'; mc.fillText('1M', X(M1.x) - 6, Y(M1.z) - 6); mc.fillText('2M', X(M2.x) - 6, Y(M2.z) - 6);
  PITUI.mini(mc, X, Y);
  world.rivals.forEach(function (o) {
    mc.save(); mc.translate(X(o.S.x), Y(o.S.z)); mc.rotate(-o.S.psi);
    mc.fillStyle = FRAMES[o.fr].main; mc.strokeStyle = o.fr === 2 ? '#fff' : '#111'; mc.lineWidth = 1;
    mc.beginPath(); mc.moveTo(7, 0); mc.lineTo(-5, -4); mc.lineTo(-5, 4); mc.closePath(); mc.fill(); mc.stroke(); mc.restore();
  });
  mc.save(); mc.translate(X(S.x), Y(S.z)); mc.rotate(-S.psi);
  mc.fillStyle = '#ffe14a'; mc.beginPath(); mc.moveTo(7, 0); mc.lineTo(-5, -4); mc.lineTo(-5, 4); mc.closePath(); mc.fill();
  // 視線
  if (Math.abs(look) > 0.05) { mc.rotate(look * 135 * D); mc.strokeStyle = 'rgba(255,225,74,.8)'; mc.beginPath(); mc.moveTo(0, 0); mc.lineTo(16, 0); mc.stroke(); }
  mc.restore(); mc.restore();
}

// ---------- 表示 ----------
// 53回目：選手の体の位置（前後 xr・左右 yr、cm）
function bodyText(S) { var f = Math.round((S.xr || 0) * 100), l = Math.round((S.yr || 0) * 100), t = []; if (Math.abs(f) > 1) t.push((f < 0 ? '後' : '前') + Math.abs(f)); if (Math.abs(l) > 1) t.push((l > 0 ? '左' : '右') + Math.abs(l)); return t.length ? t.join('・') + 'cm' : '中央'; }
var hud = { sp: document.getElementById('hSp'), mo: document.getElementById('hMo'), lv: document.getElementById('hLv'), R: document.getElementById('hR'), b: document.getElementById('hB'), g: document.getElementById('hG'), bd: document.getElementById('hBody'), hd: document.getElementById('hHd'), lap: document.getElementById('hLap'), rv: document.getElementById('hRv') };
var evTag = document.getElementById('evTag');
var thBar = document.getElementById('thBar');

// ---------- 画質の自動 ----------
var qAuto = { done: false, t: 0, n: 0, skip: 1.0 };
function autoQ(dt) {
  if (qMode !== 'auto' || qAuto.done) return;
  qAuto.t += dt; if (qAuto.t < qAuto.skip) return;
  qAuto.n++;
  if (qAuto.t > qAuto.skip + 3) {
    var fps = qAuto.n / 3; qAuto.done = true;
    if (fps > 56 && qNow === 'mid') applyQ('high');
    else if (fps < 40 && qNow === 'mid') applyQ('low');
    else applyQ(qNow);
  }
}

// ---------- 引き波の影響で画面の縁を光らせる（12回目） ----------
// 影響の強さ e＝max(そのエリアの強度 I, 波を横切った一撃 vent)。無色 → 黄 → オレンジ → 赤 を無段階で（色相 60°→0°）
var wkGlowEl = document.getElementById('wkGlow'), wkGlowE = 0, wkGlowKey = '';
function wakeGlow(S, dt) {
  var e = RV.wake ? Math.max(S.wvI || 0, S.wvVent || 0) : 0;
  wkGlowE += (e - wkGlowE) * Math.min(1, dt / (e > wkGlowE ? 0.05 : 0.25)); // 光るのは速く、消えるのはゆっくり（ちらつき防止）
  var x = Math.max(0, Math.min(1, wkGlowE));
  var a = x < 0.02 ? 0 : Math.min(1, (x - 0.02) / 0.28);      // 0.02 で光り始め、0.3 でいっぱい
  a = a * a * (3 - 2 * a) * 0.7;
  var hue = 60 * Math.pow(1 - x, 0.8);                          // 弱い＝黄 60°、中＝オレンジ 30°前後、強い＝赤 0°
  var key = a < 0.01 ? 'none' : 'inset 0 0 ' + Math.round(10 + 10 * x) + 'px ' + Math.round(1 + 3 * x) + 'px hsla(' /* 33回目b：細く薄く（揺れと合わせて伝える。近くの艇はマークで出す） */ + hue.toFixed(0) + ',100%,50%,' + a.toFixed(2) + ')';
  if (key !== wkGlowKey) { wkGlowKey = key; wkGlowEl.style.boxShadow = key; }
}

;
// ==== js/view_opt.js
// 一人称3D 操作確認 — 見た目の設定（近くの艇マーク・旋回の向きガイド・引き波の揺れ・左上の開発用の数字）。端末に覚えておく
// nbr（165回目、の決定 2026-12-29）：近くの艇を、進行方向の円の中に出す。前のお試しの値（ring）は読まない
var VIEW = { near: true, nbr: true, turn: true, dev: false, shake: !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) };
// 76回目：左上の枠に何を出すか。ふだんは順位と周回だけ。VIEWHUD.speed(true) の間は速度も出す（旋回の練習など。端末には覚えない）
var VIEWHUD = (function () {
  var box = document.getElementById('hud'), spd = false;
  function apply() { box.classList.toggle('dev', VIEW.dev); box.classList.toggle('spd', spd); }
  return { apply: apply, speed: function (on) { spd = !!on; apply(); }, on: function () { return spd; } };
})();
(function () {
  try { var j = JSON.parse(localStorage.getItem('fpvView') || 'null'); if (j) for (var k in VIEW) if (typeof j[k] === 'boolean') VIEW[k] = j[k]; } catch (e) {}
  [['vNear', 'near'], ['vRing', 'nbr'], ['vTurn', 'turn'], ['vShake', 'shake'], ['vDev', 'dev']].forEach(function (a) {
    var el = document.getElementById(a[0]); el.checked = VIEW[a[1]];
    el.addEventListener('change', function () { VIEW[a[1]] = el.checked; try { localStorage.setItem('fpvView', JSON.stringify(VIEW)); } catch (e) {} VIEWHUD.apply(); });
  });
  VIEWHUD.apply();
})();

;
// ==== js/near_draw.js
// 一人称3D 操作確認 — 近くの艇マーク（33回目b）：画面に映っていない横・後ろの艇を、左右の端に枠番入りの艇の形で出す
// ※ 画面のファイルはページ全体で変数を共有する（hud.js の後に読む）。world を読むだけで、走りには手を出さない
//  ・33回目p：遠くても、今の進み方のまま 2.6 秒以内にくっつきそうな艇は先に出す（near_calc.js の NRC）。濃さは「近さ」と「当たるまでの短さ」の濃いほう
//  ・左右＝どちら側か、高さ＝前後（上＝斜め前、中ほど＝真横、下＝後ろ）、濃さ＝近さ（33回目e。大きさと端からの位置は一定）。距離の数字は出さない
//  ・このまま進むと WARN_T 秒以内に当たりそうなら、いちばん濃くしてフチを光らせる。33回目j：自分の不良航法（後ろから突っ込む・後ろの艇の頭に当てる）になりそうなら赤の点滅（1秒に約2.5回）、そうでなければ緑（判定は foul.js の FOUL.risk）
var NEAR = {
  R: 6,              // 艇と艇のすき間がこれより狭いと出す [m]
  OUT: 1,            // 一度出したら、すき間が R＋これ になるまで消さない [m]（ちらつき防止）
  MINU: 5,           // 自分がこれより遅いとき（待機中・停止中）は出さない [m/s]
  W: 1.36, L: 2.9,   // 艇の幅・長さ [m]
  SZ: 46, INS: 12,   // マークの大きさ・画面の端からの距離 [px]
  A0: 0.2, FULL: 1,  // 濃さ：R で A0、すき間が FULL [m] 以下で 1（いちばん濃い）
  WARN_T: 0.8, WARN_G: 0.25 // 当たりそう：この秒数以内に、すき間がこれ[m]より狭くなる
};
var nearEls = [], nearP = new THREE.Vector3(), nearBand = null;
(function () {
  var box = document.createElement('div'); box.id = 'near'; document.body.appendChild(box);
  for (var i = 0; i < 5; i++) {
    var d = document.createElement('div'); d.className = 'nb'; d.hidden = true;
    d.innerHTML = '<svg viewBox="-20 -20 40 40"><path class="ol" d="M0 -18 C6 -12 8 -5 8 2 L8 16 L-8 16 L-8 2 C-8 -5 -6 -12 0 -18Z"/><path class="bt" d="M0 -18 C6 -12 8 -5 8 2 L8 16 L-8 16 L-8 2 C-8 -5 -6 -12 0 -18Z"/></svg><b></b>';
    box.appendChild(d); nearEls.push({ el: d, svg: d.firstChild, path: d.querySelector('.bt'), no: d.lastChild, on: false, hold: 0, s: 0, fr: 0, warn: '', rt: 0, bad: false });
  }
})();
// マークを並べる高さの範囲（左は振り返りボタンの上まで、右はスティックの上まで）。画面の大きさが変わったら測り直す
function nearMeasure() {
  var H = innerHeight, low = H <= 480, sb = document.getElementById('stickWrap').getBoundingClientRect(), lb = document.getElementById('looks').getBoundingClientRect();
  var hudB = document.getElementById('hud').getBoundingClientRect().bottom, mpB = document.getElementById('mapWrap').getBoundingClientRect().bottom;
  nearBand = { l0: Math.max(hudB + 30, H * 0.36), l1: lb.top - 32, r0: Math.max(mpB + 30, H * 0.36), r1: sb.top - 32, rx: 0 };
  if (low && nearBand.r1 - nearBand.r0 < 60) { nearBand.rx = innerWidth - sb.left; nearBand.r0 = H * 0.36; nearBand.r1 = H - 40; } // 横画面：スティックの左わきに並べる
  if (nearBand.l1 - nearBand.l0 < 60) nearBand.l0 = nearBand.l1 - 60;
}
addEventListener('resize', function () { nearBand = null; });
function nearGap(f, l) { return Math.hypot(Math.max(0, Math.abs(f) - NEAR.L), Math.max(0, Math.abs(l) - NEAR.W)); } // 向きがほぼ同じときの、艇と艇のすき間 [m]
// 今の速度のまま WARN_T 秒進めて、当たりそうか（円の中の印 near_ring.js と共通）。f・l＝相手の前後・左右 [m]、g＝今のすき間
function nearWarn(S, O, f, l, g) {
  var c = Math.cos(S.psi), sn = Math.sin(S.psi), co = Math.cos(O.psi), so = Math.sin(O.psi);
  var vx = (O.u * co - O.v * so) - (S.u * c - S.v * sn), vz = (-O.u * so - O.v * co) - (-S.u * sn - S.v * c), vf = vx * c - vz * sn, vl = -vx * sn - vz * c, warn = g < NEAR.WARN_G;
  for (var t = 0.2; t <= NEAR.WARN_T + 1e-6 && !warn; t += 0.2) warn = nearGap(f + vf * t, l + vl * t) < NEAR.WARN_G;
  return warn;
}
function nearDraw(dt) {
  var S = world.me.S, R = world.rivals, c = Math.cos(S.psi), sn = Math.sin(S.psi), on = VIEW.near && world.go && !world.me.rt && !PIT.any(world) && Math.hypot(S.u, S.v) > NEAR.MINU;
  if (NRR.draw(dt, on)) on = false;   // 160回目：円の中に出しているときは、端の印は出さない
  if (on && !nearBand) nearMeasure();
  var put = [];
  for (var i = 0; i < 5; i++) {
    var N = nearEls[i], o = on && R[i] && !R[i].rt ? R[i] : null, show = false;
    if (o) {
      var O = o.S, dx = O.x - S.x, dz = O.z - S.z, f = dx * c - dz * sn, l = -dx * sn - dz * c, g = nearGap(f, l), soon = NRC.look(S, O, N.on ? NRC.K.G_OFF : NRC.K.G_ON).t;
      N.hold -= dt; if (g < NEAR.R + (N.on ? NEAR.OUT : 0) || soon < Infinity || N.on && N.hold > 0) {
        nearP.set(O.x + Math.cos(O.psi) * P.hullC, 0.4, O.z - Math.sin(O.psi) * P.hullC).project(camera);
        show = !(nearP.z < 1 && Math.abs(nearP.x) < (N.on ? 0.88 : 0.96) && Math.abs(nearP.y) < 1); // 画面に見えている艇には出さない
      }
    }
    if (!show) { if (N.on) { N.on = false; N.s = 0; N.el.hidden = true; } continue; }
    // 近さ 0〜1、当たりそうか（今の速度のまま進めた先のすき間）
    var x = Math.max(0, Math.min(1, (NEAR.R - g) / (NEAR.R - NEAR.FULL)), soon < Infinity ? 1 - 0.6 * soon / NRC.K.T : 0), warn = nearWarn(S, O, f, l, g);
    if (!N.on) { N.on = true; N.hold = NRC.K.HOLD; N.el.hidden = false; N.s = x; }
    N.s += (x - N.s) * Math.min(1, dt * 12);
    if (N.fr !== o.fr) { N.fr = o.fr; var F = FRAMES[o.fr]; N.path.setAttribute('fill', F.main); N.no.textContent = o.fr; N.no.style.color = o.fr === 1 || o.fr === 5 ? '#111' : '#fff'; }
    if (warn) { N.rt -= dt; if (N.rt <= 0) { N.rt = 0.12; N.bad = FOUL.risk(world, 0, i + 1); } } else { N.rt = 0; N.bad = false; } // 0.12秒ごとに見直す
    var wk = warn ? (N.bad ? 'bad' : 'ok') : ''; if (N.warn !== wk) { N.warn = wk; N.el.classList.toggle('bad', wk === 'bad'); N.el.classList.toggle('ok', wk === 'ok'); }
    var left = l >= 0, be = Math.atan2(Math.abs(l), f) / Math.PI, q = Math.max(0, Math.min(1, (be - 0.2) / 0.75)); // q：0＝斜め前、0.4＝真横、1＝真後ろ
    var y0 = left ? nearBand.l0 : nearBand.r0, y1 = left ? nearBand.l1 : nearBand.r1, sz = NEAR.SZ, ins = NEAR.INS + (left ? 0 : nearBand.rx);
    N.el.style.width = N.el.style.height = sz + 'px';
    N.el.style.opacity = warn ? 1 : (NEAR.A0 + (1 - NEAR.A0) * N.s).toFixed(2);
    put.push({ el: N.el, left: left, x: left ? ins : innerWidth - ins - sz, y: y0 + (y1 - y0) * q, sz: sz });
    N.svg.style.transform = 'rotate(' + (-(O.psi - S.psi) / D).toFixed(0) + 'deg)'; N.no.style.fontSize = (sz * 0.4).toFixed(0) + 'px';
  }
  // 同じ側で重なるときは、後ろの艇を下へずらす
  put.sort(function (a, b) { return a.y - b.y; });
  for (var j = 0; j < put.length; j++) {
    var p = put[j]; for (var k = 0; k < j; k++) if (put[k].left === p.left) p.y = Math.max(p.y, put[k].y + (put[k].sz + p.sz) * 0.45);
    p.el.style.transform = 'translate(' + p.x.toFixed(0) + 'px,' + (p.y - p.sz / 2).toFixed(0) + 'px)';
  }
}

;
// ==== js/turn_draw.js
// 一人称3D — 旋回の向きガイド（33回目t）：艇を真上から見た小さな円。旋回を始めると出て、次の直線を向くと消える
// ※ 画面のファイルはページ全体で変数を共有する（hud.js の後に読む）。計算は turn_calc.js（TGD）。走りには手を出さない
//  ・円の上＝艇首。黄の三角と「2M」＝次の直線の向き。白い扇と針＝いまハンドルを戻したら向く方向。針が三角に届くと緑＋「戻す」
//  ・次のマークが画面に入ったら、その上にも「2M」の札を出す。手動のときだけ
var turnGuide = (function () {
  var TOP = false; // 33回目v：上の丸は出さず、進行方向の円の中に描く（vel_dir.js が fn.st を読む）。true で33回目tの上の丸に戻る
  var g = TGD.make(), R = 37, box = document.createElement('div'), tag = document.createElement('div'), v = new THREE.Vector3(), cls = '', nm = '';
  box.id = 'tgd'; tag.id = 'tgdTag'; box.hidden = tag.hidden = true;
  box.innerHTML = '<svg viewBox="-50 -50 100 100"><circle class="bg" r="46"/><circle class="rim" r="' + R + '"/><path class="fan"/><g class="ndl"><path d="M0 -6L0 -' + R + '"/></g><path class="bt" d="M0 -15C5 -9 6 -4 6 2L6 13L-6 13L-6 2C-6 -4 -5 -9 0 -15Z"/><g class="tg"><path d="M0 -' + (R - 7) + 'L8 -' + (R + 8) + 'L-8 -' + (R + 8) + 'Z"/></g><text class="nm" text-anchor="middle" dominant-baseline="central"></text></svg><b>戻す</b>';
  document.body.appendChild(box); document.body.appendChild(tag);
  var q = function (s) { return box.querySelector(s); }, fan = q('.fan'), ndl = q('.ndl'), tg = q('.tg'), tx = q('.nm');
  function place() { var h = document.getElementById('hud').getBoundingClientRect(); box.style.left = Math.max(innerWidth / 2, box.offsetTop < h.bottom - 24 ? h.right + 47 : 0).toFixed(0) + 'px'; } // レース中は左上の表示が広いので、重ならない所まで右へ
  function hide() { if (!box.hidden || !tag.hidden) { box.hidden = tag.hidden = true; document.body.classList.remove('tgd'); } } // 35回目：33回目vから上の丸（box）はいつも隠れているので、box だけを見ていると札（tag）が消えずに残っていた
  addEventListener('resize', function () { if (!box.hidden) place(); });
  function fn(dt) {
    var b = world.me, S = b.S;
    fn.st = null;
    if (!VIEW.turn || !world.go || b.auto || b.tp || b.cr != null || S.pre || PIT.any(world)) { if (g.on) g = TGD.make(); hide(); return; }
    TGD.step(g, S, Math.max(inThr, 0), lastStick < -12, dt);
    if (COACHV.on()) g.go = false;   // 師匠の印が出ている間は、そちらが戻す時機を示す（「戻す」と二重に出さない）
    fn.st = g.on ? g : null;
    if (!g.on) { hide(); return; }
    if (TOP && box.hidden) { box.hidden = false; document.body.classList.add('tgd'); place(); }
    // 画面の角度：左＋ → 反時計回り
    var a = -g.rem / D, p = -Math.max(-179, Math.min(179, g.pre / D)), pr = p * D, rf = R - 4;
    tg.setAttribute('transform', 'rotate(' + a.toFixed(1) + ')'); ndl.setAttribute('transform', 'rotate(' + p.toFixed(1) + ')');
    fan.setAttribute('d', 'M0 0L0 -' + rf + 'A' + rf + ' ' + rf + ' 0 0 ' + (p > 0 ? 1 : 0) + ' ' + (Math.sin(pr) * rf).toFixed(1) + ' ' + (-Math.cos(pr) * rf).toFixed(1) + 'Z');
    var n = Math.abs(g.tgt) > 1 ? '2M' : '1M'; if (n !== nm) { nm = n; tx.textContent = n; tag.textContent = n; }
    tx.setAttribute('x', (Math.sin(a * D) * 21).toFixed(1)); tx.setAttribute('y', (-Math.cos(a * D) * 21).toFixed(1)); // 三角の内側
    tx.style.opacity = Math.abs(a) < 55 ? 0 : 1; // 針と重なる前寄りでは字を消す
    var c = g.go ? 'go' : g.done ? 'ok' : ''; if (c !== cls) { cls = c; box.className = c; }
    // 次のマークの札
    var m = n === '2M' ? M2 : M1; v.set(m.x, 1.6, m.z).project(camera);
    var vr = document.getElementById('velMark').getBoundingClientRect(), sx = (v.x + 1) / 2 * innerWidth, sy = (1 - v.y) / 2 * innerHeight;
    var on = !(vr.width && Math.abs(sx - vr.left - vr.width / 2) < 50 && sy > vr.top - 10 && sy < vr.bottom + 34) && v.z < 1 && Math.abs(v.x) < 0.94 && Math.abs(v.y) < 0.9 && Math.abs(look) < 0.3; tag.hidden = !on;
    if (on) tag.style.transform = 'translate(' + ((v.x + 1) / 2 * innerWidth).toFixed(0) + 'px,' + ((1 - v.y) / 2 * innerHeight).toFixed(0) + 'px) translate(-50%,-100%)';
  }
  return fn;
})();

;
// ==== js/vel_dir.js
// 一人称3D — 進行方向の印の中（33回目u〜x、37回目で向きを変更）
// ※ 画面のファイルはページ全体で変数を共有する（main.js が毎コマ velDir(S) を呼ぶ）。走りには手を出さない
//  ・37回目：白い艇はいつも上向き（艇首＝画面の上）。円の外の「1M」「2M」の札と目盛りが、艇の向きに合わせて回る
//    札の位置＝コースの1M側（+x）・2M側（−x）が艇から見てどちらか。次に向かうマークの札を黄色
//  ・円の位置そのものが、いま実際に進んでいる方向
//  ・旋回中（turnGuide.st がある間）：もう戻してよいと緑の輪＋「戻す」
var velDir = (function () {
  var RT = 50, RS = 35, RK0 = 29, RK1 = 37; // 札の半径・目盛りの内外・体力の弧の半径（viewBox の単位＝px、円の半径30）
  var vm = document.getElementById('velMark');
  vm.insertAdjacentHTML('afterbegin', '<svg viewBox="-30 -30 60 60"><g class="st" transform="rotate(-90)">' + ['s0', 's1', 's2'].map(function (k) { return '<circle class="' + k + '" r="' + RS + '" pathLength="100"/>'; }).join('') + '</g><path class="tk m2"/><path class="tk m1"/>' +
    '<text class="lb m2" text-anchor="middle" dominant-baseline="central">2M</text><text class="lb m1" text-anchor="middle" dominant-baseline="central">1M</text>' +
    '<g class="bt" transform="rotate(-90)"><path d="M15 0C9 -5.2 3 -6.6 -3 -6.6L-12 -6.6L-12 6.6L-3 6.6C3 6.6 9 5.2 15 0Z"/></g><text class="au" text-anchor="middle" dominant-baseline="central">AUTO</text></svg><b>戻す</b>');
  var q = function (s) { return vm.querySelector(s); }, t1 = q('path.m1'), t2 = q('path.m2'), l1 = q('text.m1'), l2 = q('text.m2'), nx = -1, cl = '', s0 = q('.s0'), s1 = q('.s1'), s2 = q('.s2'), sg = q('.st'), sv = '';
  // 55回目i：体力。円の外側の弧（1周＝100。真上から時計回り）。10ごとに切れ目＝技1回分。暗い所は使った分。技1回分を切ったら赤
  function stam(b) {
    var k = b.sk ? b.sk.stam.toFixed(1) + '/' + b.ab.stam : ''; if (k === sv) return; sv = k; sg.style.display = k ? '' : 'none'; if (!k) return;
    var a = Math.max(0, b.sk.stam), m = b.ab.stam; s0.setAttribute('stroke-dasharray', m + ' 200'); s1.setAttribute('stroke-dasharray', a.toFixed(1) + ' 200'); s1.style.display = a > 0 ? '' : 'none'; for (var d = '', i = 0; i < m; i += 10) d += '1.2 ' + (i + 10 < m ? '8.8 ' : '200'); s2.setAttribute('stroke-dasharray', d);
    sg.classList.toggle('low', a < TEC.K.COST);
  }
  function put(tk, lb, a) { // a：画面の角度（ラジアン、0＝右、時計回りが正）
    var c = Math.cos(a), s = Math.sin(a);
    tk.setAttribute('d', 'M' + (c * RK0).toFixed(1) + ' ' + (s * RK0).toFixed(1) + 'L' + (c * RK1).toFixed(1) + ' ' + (s * RK1).toFixed(1));
    lb.setAttribute('x', (c * RT).toFixed(1)); lb.setAttribute('y', (s * RT).toFixed(1));
  }
  return function (S) {
    stam(world.me);
    // コースの +x（1M側）は、艇首（画面の上＝−90°）から psi だけ時計回りの位置。左回り（psi が増える）で札は時計回りに回る
    var a1 = S.psi - Math.PI / 2;
    put(t1, l1, a1); put(t2, l2, a1 + Math.PI);
    var g = turnGuide.st;
    var c = WLD.driven(world.me) ? 'auto' : g ? (g.go ? 'tg go' : g.done ? 'tg ok' : 'tg') : ''; if (c !== 'auto' && TECUI.reserved()) c += ' rsv';
    if (!world.me.auto && world.me.cr == null && world.me.wd == null && TEC.soon(world.me, world.t)) c += ' fast';   // 55回目g：入る直前・戻る直前は早い点滅
      // 55回目e：自動が動かしている間は、円の中で AUTO を点滅。55回目f：技の予約中（rsv）は円を黄色に
    if (c !== cl) { cl = c; vm.className = c; }
    var n = Math.abs(TGD.target(S)) > 1 ? 2 : 1;
    if (n !== nx) { nx = n; [t2, l2].forEach(function (e) { e.classList.toggle('on', n === 2); }); [t1, l1].forEach(function (e) { e.classList.toggle('on', n === 1); }); }
  };
})();

;
// ==== js/near_ring.js
// 一人称3D — 近くの艇を「進行方向」の円の中に出す（NRR、160回目。165回目から標準。設定で切れる）
// ※ 画面のファイルはページ全体で変数を共有する（vel_dir.js・near_draw.js の後に読む）。走りには手を出さない
//  ・真ん中の自分の艇（上が艇首）のまわりに、近くの艇を実際の位置・向き・大きさの比で、艇の形と色だけの半透明で出す。番号は出さない
//  ・近いほど濃い。当たりそうなときは、画面の端の印と同じ決まり（near_draw.js の nearWarn）でフチを赤（自分の不良航法になりそう）か緑に
var NRR = (function () {
  var K = { PX: 7, R: 7, OUT: 1, EDGE: 58, A0: 0.4, A1: 0.85 };   // 1mを何pxで描くか、出すすき間 [m]・消すまでの余裕 [m]、円の中心からの限り [px]（遠くても当たりそうな艇はここに出す）、濃さ
  var H = 'M15 0C9 -5.2 3 -6.6 -3 -6.6L-12 -6.6L-12 6.6L-3 6.6C3 6.6 9 5.2 15 0Z', sc = K.PX * 2.9 / 27;   // 自分の艇と同じ形（長さ27）
  var vm = document.getElementById('velMark'), me = vm.querySelector('.bt'), NS = 'http://www.w3.org/2000/svg', E = [], was = false;
  for (var i = 0; i < 5; i++) { var g = document.createElementNS(NS, 'g'), p = document.createElementNS(NS, 'path'); g.setAttribute('class', 'nr'); p.setAttribute('d', H); g.appendChild(p); me.parentNode.insertBefore(g, me); g.style.display = 'none'; E.push({ g: g, p: p, on: false, fr: 0, rt: 0, bad: false, cl: '', a: 0 }); }
  function mode(on) { if (on === was) return; was = on; me.setAttribute('transform', 'rotate(-90)' + (on ? ' scale(' + sc.toFixed(3) + ')' : '')); if (!on) E.forEach(hide); }
  function hide(e) { if (e.on) { e.on = false; e.g.style.display = 'none'; } }
  // 円が画面に出ていて、設定が入っているときだけ。使えないときは false（near_draw.js が端の印を出す）
  function draw(dt, go) {
    var ok = VIEW.nbr && vm.style.display !== 'none'; mode(ok); if (!ok) return false;
    var S = world.me.S, R = world.rivals, c = Math.cos(S.psi), n = Math.sin(S.psi);
    E.forEach(function (e, i) {
      var o = go && R[i] && !R[i].rt ? R[i] : null; if (!o) return hide(e);
      var O = o.S, h = PH.P.hullC, dx = O.x - S.x + h * (Math.cos(O.psi) - c), dz = O.z - S.z - h * (Math.sin(O.psi) - n), f = dx * c - dz * n, l = -dx * n - dz * c, q = NRC.look(S, O, e.on ? NRC.K.G_OFF : NRC.K.G_ON);
      if (!(q.now < K.R + (e.on ? K.OUT : 0) || q.t < Infinity)) return hide(e);
      var x = -l * K.PX, y = -f * K.PX, d = Math.hypot(x, y), m = d > K.EDGE ? K.EDGE / d : 1, a = K.A0 + (K.A1 - K.A0) * Math.max(0, Math.min(1, (K.R - q.now) / (K.R - 1)));
      if (!e.on) { e.on = true; e.g.style.display = ''; e.a = 0; e.rt = 0; }
      if (e.fr !== o.fr) { e.fr = o.fr; e.p.setAttribute('fill', FRAMES[o.fr].main); }
      var w = nearWarn(S, O, f, l, nearGap(f, l)); if (w) { e.rt -= dt; if (e.rt <= 0) { e.rt = 0.12; e.bad = FOUL.risk(world, 0, i + 1); } } else e.rt = 0;
      var cl = 'nr' + (w ? e.bad ? ' bad' : ' ok' : ''); if (cl !== e.cl) { e.cl = cl; e.g.setAttribute('class', cl); }
      e.a += ((w ? 0.9 : a) - e.a) * Math.min(1, dt * 10); e.g.style.opacity = e.a.toFixed(2);
      e.g.setAttribute('transform', 'translate(' + (x * m).toFixed(1) + ' ' + (y * m).toFixed(1) + ') rotate(' + (-90 - (O.psi - S.psi) / D).toFixed(0) + ') scale(' + sc.toFixed(3) + ')');
    });
    return true;
  }
  return { K: K, draw: draw };
})();

;
// ==== js/wake_feel.js
// 一人称3D 操作確認 — 引き波を艇の揺れで感じさせる（33回目b。見た目だけ。物理には影響しない）
// ※ 画面のファイルはページ全体で変数を共有する（hud.js の後に読む）。強さは縁の光と同じ wkGlowE（0〜1）
var WFEEL = { Y: 0.045, P: 1.1, F1: 5.3, F2: 8.1 }; // 縦揺れの幅 [m]・前後の傾きの幅 [°]（強さ1のとき）・揺れの速さ [Hz]（2つ重ねて単調にしない）
var wfT = 0, wfOut = { y: 0, p: 0 };
function wakeFeel(S, dt) {
  var x = VIEW.shake ? Math.min(1, wkGlowE) * Math.min(1, Math.hypot(S.u, S.v) / 12) : 0; wfT += dt; // 遅いときは揺らさない
  var a = Math.sin(wfT * 6.283 * WFEEL.F1), b = Math.sin(wfT * 6.283 * WFEEL.F2 + 1.1);
  wfOut.y = x * WFEEL.Y * (0.6 * a + 0.4 * b); wfOut.p = x * WFEEL.P * D * (0.4 * a - 0.6 * b);
  return wfOut;
}

;
// ==== js/fullscreen.js
// 一人称3D 操作確認 — 全画面ボタン（12回目）
// ブラウザは本人の操作（タップ）がないと全画面にできないので、ボタンで切り替える。
// 全画面にできないアプリ・端末（iPhone の Safari、全画面を許していない枠の中など）ではボタンを出さない。
// 全画面にすると Claude の枠（上のメニューなど）も隠れる。Android では横向きに固定もする（できる端末だけ）
(function () {
  var btn = document.getElementById('fsBtn'), d = document, el = d.documentElement;
  var can = !!(d.fullscreenEnabled || d.webkitFullscreenEnabled) && !!(el.requestFullscreen || el.webkitRequestFullscreen);
  if (!can) { btn.hidden = true; return; }
  btn.hidden = false;
  function isFs() { return !!(d.fullscreenElement || d.webkitFullscreenElement); }
  function label() { btn.textContent = isFs() ? '⛶ 解除' : '⛶'; btn.classList.toggle('on', isFs()); }
  btn.addEventListener('click', function () {
    if (isFs()) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
    var p = (el.requestFullscreen || el.webkitRequestFullscreen).call(el, { navigationUI: 'hide' });
    var lock = function () { try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function () {}); } catch (e) {} };
    if (p && p.then) p.then(lock).catch(function () { btn.hidden = true; }); else lock(); // 枠が許していなかったらボタンを消す
  });
  d.addEventListener('fullscreenchange', label); d.addEventListener('webkitfullscreenchange', label);
  label();
})();

;
// ==== js/mode.js
// 一人称3D 操作確認 — レース（6艇・3周）の進行、順位の表示、結果の画面
// ※ 計算は race.js（RACE）。ここは表示とボタンだけ
// 41回目：起動したら必ずレース。横一列の練習は使わない（73回目に画面と入口を消した。同時スタートそのものは world.js の opt.start＝false に残してあり、node での測定に使う）
var race = null; // レースの数え方（RACE.make の入れもの）。リセットのたびに作り直す
var MODE = (function () {
  var el = function (id) { return document.getElementById(id); }, st = { raceN: 5 }, shownAt = null, rec = null;   // rec：リプレイの記録（replay_rec.js）
  try { var j = JSON.parse(localStorage.getItem('fpvMode') || 'null'); if (j) { if (j.raceN >= 0 && j.raceN <= RV_MAX) st.raceN = j.raceN | 0; } } catch (e) {}
  function save() { UTL.save('fpvMode', st); }
  // レースログに1回だけ残す（全艇が終わったとき。自分がゴールした後にやり直したときは、その時点の順位で）
  function log() { if (race && !race.logged && (race.over || race.es[0].fin != null)) { race.logged = true; RLOGV.add(RACE.result(race)); } }
  // リセットのたびに呼ぶ：レースの数え方を作り直す
  function arm() {
    log(); el('res').hidden = el('resOpen').hidden = true; el('resMsg').textContent = ''; el('resBox').hidden = true; shownAt = null; world.onHit = world.onMark = world.onWall = world.onFoul = null;
    race = RACE.make(world); STUI.arm();
    rec = RPR.watch(race); race.onTick = rec.tick; el('resRep').hidden = true;
    race.onOver = function () { recKeep(); log(); el('resRep').hidden = !rec.data(); };
    el('hPos').hidden = false;
  }
  // 「相手・天気」タブで艇数を変えたとき
  function setN(n) { recKeep(); st.raceN = n; save(); rvSetN(n); reset(); }
  // 毎コマの表示
  function lapT(e) { return e.fin != null ? '　ゴール' : '　' + RACE.lapOf(race, e) + '<small>/' + race.laps + '周</small>'; }   // 周回（79回目：順位の横にいつも出す）
  function draw() {
    if (!race) return;
    var me = world.me, e = race.es[0], n = race.es.length;
    STUI.draw();
    if (world.sg && (race.t0 == null || world.t < race.t0)) el('hPos').textContent = PIT.on(me) && world.go ? '待機行動' : 'スタート前'; else if (e.dq) el('hPos').innerHTML = (e.dq === '失' ? '<b>失格</b>' : '<b>' + RACE.dqName(e.dq) + '</b> 失格') + lapT(e);
    else el('hPos').innerHTML = '<b>' + RACE.place(race, me) + '</b>位<small>/' + n + '</small>' + lapT(e);
    if (e.fin != null || race.over) { if (shownAt == null) { shownAt = world.t; var r0 = race; setTimeout(function () { if (race === r0) showRes(el('panel').hidden); }, 1200); } rows(); }
  }
  // 結果の画面を出す／しまう。しまっている間は「結果を見る」を出す（どちらも記録は消えない）
  function showRes(on) { el('res').hidden = !on; el('resOpen').hidden = on; }
  function name(b) { return b === world.me ? 'あなた' : STRAT[b.A.cfg.ST1 || b.A.cfg.ST].name + '・' + persName(RV.pr[b.i]); }
  var key = '';
  function rows() {
    var k = race.done.length + '-' + race.over + race.es.map(function (e) { return e.dq; }).join() + race.fouls.length; if (k === key && el('resRows').dataset.r === String(race.t0)) return; key = k; el('resRows').dataset.r = String(race.t0);
    var lead = RACE.first(race) ? RACE.first(race).fin : 0, box = el('resRows'); box.innerHTML = '';
    race.order.forEach(function (e, i) {
      var d = document.createElement('div'), F = FRAMES[e.b.fr], fin = e.fin != null; d.className = 'rr' + (e.b === world.me ? ' me' : '');
      d.innerHTML = '<span class="pl">' + (e.dq ? e.dq : fin ? i + 1 : '—') + '</span><span class="fr" style="background:' + F.main + ';color:' + (e.b.fr === 1 || e.b.fr === 5 ? '#111' : '#fff') + '">' + e.b.fr + '</span><span class="nm">' + name(e.b) + (world.sg ? '<small class="st">ST ' + STG.stText(RACE.stOf(race, e), e.dq) + (world.lu && world.lu.tac ? '・' + e.b.co + 'コース' : '') + '</small>' : '') + (race.fouls.some(function (f) { return f.a === e.b.fr; }) ? '<small class="flb">不良航法</small>' : '') + '</span><span class="tm">' + (fin ? SIM.clk(e.fin - race.t0) + (e.dq ? '<small>失格</small>' : i ? '<small>+' + (e.fin - lead).toFixed(1) + '</small>' : '') : race.over ? '完走せず' : '走行中') + '</span>';
      box.appendChild(d);
    });
    var a = race.es[0].at, l = []; for (var q = 1; q < a.length; q++) l.push(q + '周 ' + (a[q] - a[q - 1]).toFixed(1) + '秒');
    el('resLaps').textContent = l.length ? 'あなたの周回：' + l.join('　') : '';
  }
  el('resClose').addEventListener('click', function () { showRes(false); });
  el('resOpen').addEventListener('click', function () { el('panel').hidden = true; showRes(true); });
  el('gear').addEventListener('click', function () { if (!el('res').hidden) showRes(false); }); // 設定を開いたら結果はしまう
  el('resCopy').addEventListener('click', function () { lastRace(copyBrief, el('resMsg'), el('resBox')); });
  el('resSave').addEventListener('click', function () { lastRace(saveTrack, el('resMsg'), el('resBox')); });
  el('resAgain').addEventListener('click', function () { reset(); });
  el('resRep').addEventListener('click', function () { var D = rec && rec.data(); if (D) RPV.open(D); });
  el('resLog').addEventListener('click', function () { RLOGV.open(); });
  return { arm: arm, replay: function () { return rec && rec.data(); }, setN: setN, draw: draw, boot: function () { world.opt.start = world.opt.pit = world.opt.fight = true; WLD.setN(world, st.raceN); } };
})();

;
// ==== js/racelog.js
// 一人称3D 操作確認 — レースログの画面：自分のレースの記録と、シミュレーション（ボタンを押したときだけ回す）
// ※ 1レースの計算と集計は sim.js（SIM）。ここはボタン・進み具合・表示・保存だけ
var RLOGV = (function () {
  var el = function (id) { return document.getElementById(id); }, KEY = 'fpvRaces', KS = 'fpvSim', MAX = 30, open_ = false;
  function load(k, d) { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  // ---------- 自分のレースの記録（直近30レース、この端末） ----------
  function add(r) {
    var a = load(KEY, []), me = r.rows.filter(function (x) { return x.me; })[0], my = function (h) { return h.a === me.fr || h.b === me.fr; };
    a.unshift({ d: Date.now(), o: r.rows.map(function (x) { return x.fr; }), fr: me.fr, pl: me.pl, dq: me.dq || '', s: me.sT, t: me.time, l: me.laps, w: r.rows[0].time, h: r.hits.filter(my).length, m: r.marks.filter(my).length, f: r.fouls.filter(function (f) { return f.a === me.fr; }).length });
    store(KEY, a.slice(0, MAX)); if (open_) list();
  }
  function list() {
    var a = load(KEY, []), b = el('rlList'); b.innerHTML = a.length ? '' : '<p>まだ記録がありません。「レース」で完走すると、ここに残ります。</p>';
    a.forEach(function (x) {
      var d = document.createElement('div'), t = new Date(x.d); d.className = 'lg';
      d.innerHTML = '<b>' + (x.dq ? (x.dq === '失' ? '失格' : RACE.dqName(x.dq) + '（失格）') : x.pl ? x.pl + '着' : '完走せず') + '</b> ' + x.fr + '号艇　' + SIM.clk(x.t) + '<small>' + (t.getMonth() + 1) + '/' + t.getDate() + ' ' + t.getHours() + ':' + ('0' + t.getMinutes()).slice(-2) + '　着順 ' + x.o.join('-') + '　1着 ' + SIM.clk(x.w) + '<br>周回 ' + (x.l.map(function (v) { return v.toFixed(1); }).join(' / ') || '—') + (x.s != null ? '　ST ' + STG.stText(x.s, x.dq) : '') + '　接触 ' + x.h + '・マーク ' + x.m + (x.f ? '・<b class="flb">不良航法 ' + x.f + '</b>' : '') + '</small>';
      b.appendChild(d);
    });
    el('rlClear').hidden = !a.length;
  }
  // ---------- シミュレーション ----------
  var run = null; // 回している間の入れもの { n, res, next, ws, t }
  function busy(on) { ['sim10', 'sim50', 'sim200'].forEach(function (k) { el(k).disabled = on; }); el('simStop').hidden = !on; el('simBarW').hidden = !on; }
  function prog() {
    var r = run, k = r.res.length, s = (performance.now() - r.t) / 1000, left = k ? s / k * (r.n - k) : 0;
    el('simBar').style.width = (k / r.n * 100) + '%';
    el('simMsg').textContent = k + '／' + r.n + 'レース' + (k >= 2 ? '　残り約' + (left >= 90 ? Math.round(left / 60) + '分' : Math.ceil(left) + '秒') : '　計算中…');
  }
  function got(r, o) { if (run !== r) return; r.res.push(o); prog(); if (r.res.length >= r.n) finish(false); }
  function start(n) {
    if (run) return; var r = run = { n: n, res: [], next: 1, ws: [], t: performance.now(), lock: null }; busy(true); el('simOut').innerHTML = ''; el('simCopy').hidden = true; prog();
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { if (run === r) r.lock = l; else l.release(); }, function () {}); } catch (e) {} // 途中で画面が消えないように
    var c = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1, n)), ok = false;
    function give(w) { if (run === r && r.next <= n) { w.cur = r.next++; w.postMessage(w.cur); } }
    function fall() { if (ok || run !== r || r.main) return; r.main = true; r.ws.forEach(function (w) { w.terminate(); }); r.ws = []; r.next = 1; r.res = []; slow(r); } // 裏で回せない環境：画面の側で1レースずつ
    try {
      for (var i = 0; i < c; i++) { var w = new Worker('js/simworker.js'); w.onmessage = function (e) { ok = true; var me = this; got(r, e.data); give(me); }; w.onerror = function (e) { if (e.preventDefault) e.preventDefault(); if (!ok) fall(); else if (run === r) finish(true, '計算中にエラーが出たので止めました'); }; r.ws.push(w); give(w); }
    } catch (e) { fall(); }
  }
  function slow(r) { if (run !== r) return; if (r.next > r.n) return; var no = r.next++; setTimeout(function () { if (run !== r) return; var o = SIM.one(no); got(r, o); slow(r); }, 30); }
  function finish(stopped, why) {
    var r = run; if (!r) return; run = null; r.ws.forEach(function (w) { w.terminate(); }); if (r.lock) try { r.lock.release(); } catch (e) {}
    busy(false); if (!r.res.length) { el('simMsg').textContent = why || '止めました'; return; }
    // 途中で止めたときは、抜けのない番号までで集計する（前後の比較で組み合わせがずれないように）
    r.res.sort(function (a, b) { return a.no - b.no; }); var k = 0; while (k < r.res.length && r.res[k].no === k + 1) k++;
    if (!k) { el('simMsg').textContent = '止めました'; return; }
    var s = SIM.sum(r.res.slice(0, k)), o = { s: s, v: SIM.VER, d: Date.now(), stop: stopped };
    store(KS, o); show(o); if (why) el('simMsg').textContent = why;
  }
  function when(o) { var t = new Date(o.d); return (t.getMonth() + 1) + '/' + t.getDate() + ' ' + t.getHours() + ':' + ('0' + t.getMinutes()).slice(-2); }
  function show(o) {
    if (!o) return; el('simMsg').textContent = when(o) + '　' + o.v + '　' + o.s.n + 'レース' + (o.stop ? '（途中で止めた分まで）' : '');
    el('simOut').innerHTML = SIM.table(o.s).map(function (t) { return '<h4>' + t.t + '</h4><div class="tw"><table><tr>' + t.h.map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr>' + t.r.map(function (r) { return '<tr>' + r.map(function (x) { return '<td>' + x + '</td>'; }).join('') + '</tr>'; }).join('') + '</table></div>'; }).join('');
    el('simCopy').hidden = false; el('simCopy').onclick = function () { copy(SIM.text(o.s, when(o))); };
  }
  function copy(txt) {
    var bad = function () { var b = el('simBox'); b.value = txt; b.hidden = false; b.select(); el('simMsg').textContent = 'コピーできなかったので、下の枠から選んでコピーしてください'; };
    try { navigator.clipboard.writeText(txt).then(function () { el('simMsg').textContent = 'コピーしました'; }, bad); } catch (e) { bad(); }
  }
  function open() { open_ = true; el('rlog').hidden = false; el('panel').hidden = true; list(); if (!run) show(load(KS, null)); }
  function close() { open_ = false; el('rlog').hidden = true; }
  el('rlClose').onclick = close; el('rlOpen').onclick = open; el('simStop').onclick = function () { finish(true); };
  el('rlClear').onclick = function () { store(KEY, []); list(); };
  el('rlCopy').onclick = function () { lastRace(copyBrief, el('rlMsg'), el('rlBox')); };
  el('rlSave').onclick = function () { lastRace(saveTrack, el('rlMsg'), el('rlBox')); };
  [10, 50, 200].forEach(function (n) { el('sim' + n).onclick = function () { start(n); }; });
  return { add: add, open: open, isOpen: function () { return open_; } };
})();

;
// ==== js/pit_ui.js
// 一人称3D — ピット離れ〜待機位置の画面：いまやること・残り時間・飛ばすボタン・ミニマップの通り道
// ※ 計算は pit.js（PIT）と world.js（WLD.skipPit）。ここは表示とボタンだけ。start_ui.js から arm・draw を呼ぶ
var PITUI = (function () {
  var el = function (id) { return document.getElementById(id); }, TX = { out: 'ピット離れ', buoy: '小回り防止ブイを左に回る', mark: '2マークを左に回る', in: 'コースに入る' }, key = '', fan = 0, tryN = 0;
  function arm() { key = ''; fan = tryN = 0; VSND.introStop(); el('pitBar').hidden = true; pitRoute(null); }
  function draw() {
    if (race && world.go) fanfare(); var me = world.me, on = !!race && world.go && PIT.on(me); pitRoute(race && PIT.on(me) && !me.auto ? me : null);
    if (el('pitBar').hidden === on) el('pitBar').hidden = !on; if (!on) return;
    var t = Math.ceil(-STG.clock(world)), k = PIT.stage(me) + t + me.pt.man + me.auto + me.pt.full; if (k === key) return; key = k;
    el('pitMsg').textContent = me.pt.full && !me.auto ? 'ここは埋まっている。空いた所へ' : TX[PIT.stage(me)]; el('pitSub').textContent = 'スタートまで ' + t + '秒・' + (me.pt.man ? '手動' : '自動で移動中');
  }
  // 優勝戦の入場のファンファーレ（victory_snd.js）：world.opt.fanf＝'G3'・'G2'・'G1'・'SG' のとき、ピット離れと同時に1回。渡さなければ鳴らない
  //  148回目（ユーザーの希望 2026-12-27）：待機位置から始めたときも鳴らし、途中で飛ばしても鳴りやまない。飛ばしたあと、最初の艇の起こしまで15秒あるので（start.js の SKIP）、いちばん長いSG（約10秒）もその前に終わる
  //  押した直後は端末の音の準備が終わっていないことがあるので、120コマ（約2秒）までは待つ。準備できなければ（音量0も）鳴らさない
  function fanfare() { if (fan || !world.opt.fanf) return; if (++tryN < 60 && ENTS.wait(world.opt.fanf)) return; if (tryN > 120 || VSND.intro(world.opt.fanf)) fan = 1; }
  setInterval(function () { if (world.opt.fanf && !world.go) ENTS.prep(world.opt.fanf); }, 500);   // 出走前に曲を計算しておく（149回目）
  // ミニマップ：自分の通り道（残り）
  function mini(mc, X, Y) {
    var b = world.me; if (!race || !PIT.on(b)) return; var P = b.pt.P, first = true; mc.strokeStyle = 'rgba(255,220,70,.9)'; mc.setLineDash([2, 2]); mc.beginPath();
    for (var i = 0; i < P.p.length && P.S[i] < P.sA; i += 4) { if (P.S[i] < b.pt.s) continue; if (first) mc.moveTo(X(P.p[i][0]), Y(P.p[i][1])); else mc.lineTo(X(P.p[i][0]), Y(P.p[i][1])); first = false; }
    mc.stroke(); mc.setLineDash([]);
  }
  el('pitSkip').addEventListener('click', function () { WLD.skipPit(world); trail.length = 0; });
  return { arm: arm, draw: draw, mini: mini };
})();

;
// ==== js/rain_draw.js
// 一人称3D — 雨の見た目（RAINV、122回目）：落ちてくる雨・遠くのかすみ・空と水面の色・ヘルメットのシールドに当たって流れる雨粒。世界は読むだけで、走りには影響しない
// ※ 雨の強さの段階と雨量は env.js（ENV.RAIN）。見え方は雨量 R [mm/h] から計算する
//  ・遠くの見え方：雨が光をさえぎる割合 σ＝0.16·R^0.74 [1/km]（Shipley ら 1974 の実測の式）。強い雨は 1km 先で約2割、激しい雨は約7%しか景色が残らない。ふだんのかすみに掛け合わせる
//    168回目：それに、もや・しぶきの分 MIST を足す。景色が2割だけ残る距離は、小雨 約390m・雨 約285m・強い雨 約180m・激しい雨 約110m（晴れは約500m）。CPUの走りと真上の画は変わらない
//  ・雨粒の大きさと数：マーシャル・パルマーの分布 N＝8000·exp(−Λd) [個/m³/mm]、Λ＝4.1·R^−0.21。真ん中の大きさ 3.67/Λ mm。落ちる速さ 9.65−10.3·exp(−0.6d) [m/s]（アトラスら 1973）
//  ・シールドの雨粒：向かってくる空気と落ちる速さで当たる数が決まり、重さ・空気に押される力・表面張力で留まる力の差で流れる。止まっていれば下へ、走れば上へ流れる
//  ・冬の開催（world.opt.month が12・1・2）は雪（145回目）：雪片は遅く落ち、風に流される。遠くは雨よりずっと見えにくい。シールドに当たった雪はすぐ溶けて水の粒になり、あとは雨粒と同じに流れる。水面では溶けて消えるので輪は出ない
//    雪片の分布 N＝3800·R^−0.87·exp(−2.55·R^−0.48·D)（ガン・マーシャル 1958。D は溶かしたときの直径 [mm]）
var RAINV = (function () {
  var K = {
    BOX: [9, 6, 9], SHOW: 0.012, MAX: 4200,   // 落ちてくる雨を描く箱（目のまわり）[m]・箱の中の雨粒のうち描く割合（重さのため）・上限の数
    EXP: 1 / 50,                             // 雨粒が線に見える長さ：目に残る時間 [s]
    VW: 0.11, LEAN: 0.26,                    // シールドの、画面の横いっぱいに見えている幅 [m]・上向きの傾き [rad]（どちらも仮）
    TAIL: 0.045,                             // 流れる粒の尾の長さの上限 [m]（仮。小さい粒は短い）
    STAG: 0.12,                              // 向かってくる空気がシールドの上で止まる点が、画面の中央からどれだけ下か [m]（仮）。前かがみで乗り、カウルが風を上へ流すので、あごの辺り＝見えている所はどこも上へ流れる（124回目、ユーザーの希望）
    SHK: 0.6,                                // 走っているとき（10m/s 以上）、水面をたたく振動で、留まる力が減る割合（仮）
    DV: 1.5, NV: 260,                        // シールドに描く雨粒：これより大きい粒だけ [mm]・同時に置く数の上限
    SP: 1.5, CA: 0.35, CD: 0.5, CF: 900, VM: 0.7, // 当たって広がる倍率・表面張力で留まる力の係数（前後の接触角の差）・空気に押される係数・流れにくさ・流れる速さの上限 [m/s]
    PUP: 0.0012,                             // ひとみの半径 [m]（昼の明るさ）。シールドは目に近くピントが合わないので、粒はこの分だけ大きく、ふちがぼけて見える
    SNOW: {
      FALL: 1.1, DM: 2.5,                    // 雪片の落ちる速さ [m/s]（ふつう 1m/s 前後）・雪片の大きさ÷溶かしたときの直径（密度 約64kg/m³）（どちらも仮）
      D1: 0.8, SHOW: 0.02,                   // 描く雪片：溶かした直径がこれより大きいもの [mm]・そのうち描く割合
      EA: 2.4, EB: 0.66,                     // 光をさえぎる割合 σ＝EA·R^EB [1/km]。強い雪（4cm/h）で見通し（コントラスト5%）約500m（仮。実際は同じ量でも雪の質で何倍も違う）
      EXP: 1 / 220, PX: 2.8,                 // 雪は1片ずつの形が見えるように、線にする時間を短く [s]・見える大きさの下限を大きく [画素]（どちらも見やすさのための仮）
      HIT: 0.3, MELT: 1.2                    // 軽いので空気と一緒によけていき、シールドに当たるのは一部（仮）・当たってから溶けるまで [s]（仮）
    },
    MIST: [0, 2, 4, 7, 12],                  // 168回目（の決定 2026-12-29「雨天時の視界を悪くする」）：雨と一緒に出る、もや・水しぶきの細かい粒が光をさえぎる割合 [1/km]（仮。雨粒だけの式では、300m先のマークもほとんどかすまない）
    FILM: 0.2, FILMP: 0.6                    // 激しい雨の中を全速で走るとき、シールドの水の膜で景色が白くなる割合・弱い雨での減り方（仮。168回目：0.14・1→）
  };
  var SKY0 = SKY.clone(), FOG0 = FOG.clone(), SEA0 = SEASKY.clone(), SK1 = new THREE.Color(0x98a5ac), FG1 = new THREE.Color(0xa3afb5), NEAR = SEA.x, FAR = SEA.y, SUN0 = sun.intensity, AMB0 = skyLight.intensity;
  var SKS = new THREE.Color(0xaeb8be), FGS = new THREE.Color(0xc2cbd0);   // 雪の日の空・かすみ（雨より白い）
  var snow = false, lam = 1, dMin = K.DV, lv = 0, R = 0, nDrop = 0, nVis = 0, nFall = 0, D50 = 0, fall = 0, wind = { x: 0, z: 0 };
  var wasSnow = false;
  function smooth(d) { return UTL.smooth((d - NEAR) / (FAR - NEAR)); }
  // c＝世界の条件（ENV.cond）。雨なしなら、前とまったく同じ見た目
  function set(c) {
    lv = c && c.rain || 0; var cl = !lv && !!(c && c.cloud); var F = ENV.falls(world.opt.month), top = F[4].mm, Q = K.SNOW; snow = !!lv && ENV.winter(world.opt.month); R = F[lv].mm; var L = lam = snow ? 2.55 * Math.pow(R, -0.48) : 4.1 * Math.pow(R || 1, -0.21), sig = !R ? 0 : (snow ? Q.EA * Math.pow(R, Q.EB) : 0.16 * Math.pow(R, 0.74)) / 1000, k = lv ? 0.35 + 0.65 * Math.pow(R / top, 0.5) : cl ? 0.28 : 0;   // 曇りは小雨より少し明るい灰色
    if (lv) sig = Math.max(snow ? sig : 0, (0.16 * Math.pow(R, 0.74) + K.MIST[lv]) / 1000);   // 雪は、もとの式のほうが見えにくければそのまま
    D50 = 3.67 / L; fall = 9.65 - 10.3 * Math.exp(-0.6 * D50); nDrop = R ? 8000 / L * Math.exp(-L) : 0; nVis = R ? 8000 / L * Math.exp(-L * K.DV) : 0; dMin = K.DV;
    if (snow) { fall = Q.FALL; dMin = Q.D1; nDrop = 3800 * Math.pow(R, -0.87) / L * Math.exp(-L * Q.D1); nVis = nDrop * Q.HIT; }
    wind.x = !c ? 0 : c.dir === 'tail' ? c.ws : c.dir === 'head' ? -c.ws : 0; wind.z = !c ? 0 : c.dir === 'left' ? c.ws : c.dir === 'right' ? -c.ws : 0;
    // かすみ：ふだんの見え方 × exp(−σ·距離) を、始まり・終わりの2つの距離で表す（残りが8割・2割になる所で合わせる）
    var a = 0, b = 0, d; for (d = 5; d < 1200 && !b; d += 1) { var T = (1 - smooth(d)) * Math.exp(-sig * d); if (!a && T < 0.8) a = d; if (T < 0.2) b = d; }
    var w = (b - a) / 0.426, n = a - 0.287 * w; SEA.x = scene.fog.near = lv ? n : NEAR; SEA.y = scene.fog.far = lv ? n + w : FAR;   // smoothstep が 0.2・0.8 になるのは 0.287・0.713
    SEA.z = lv || cl ? 0 : 1; SEA.w = lv && !snow ? Math.min(1, 0.12 + 0.88 * R / 45) : 0;
    SKY.copy(SKY0).lerp(snow ? SKS : SK1, k); FOG.copy(FOG0).lerp(snow ? FGS : FG1, k); scene.fog.color.copy(FOG); SEASKY.copy(SEA0).lerp(snow ? FGS : FG1, k); sun.intensity = lv || cl ? 0.315 * (1 - 0.6 * k) : SUN0; skyLight.intensity = lv || cl ? 0.85 * (1 - 0.12 * k) : AMB0;
    if (lv && !fallM) makeFall(); if (fallM) { fallM.visible = !!lv; nFall = Math.min(K.MAX, nDrop * K.BOX[0] * K.BOX[1] * K.BOX[2] * (snow ? Q.SHOW : K.SHOW)); fu.uS.value = snow ? 1 : 0; }
    cv.hidden = !lv; if (!lv || wasSnow !== snow) { V.length = 0; wasSnow = snow; }
  }

  // ---------- 落ちてくる雨 ----------
  // 箱の中の点を、目の動きと雨の動きに合わせてずらし、はみ出したら反対側へ回す（計算は GPU。毎コマ送るのはずれだけ）。線の向きは、艇から見た雨の速さ
  var fallM = null, fu = { uO: { value: new THREE.Vector3() }, uV: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3(K.BOX[0], K.BOX[1], K.BOX[2]) }, uW: { value: 0 }, uPx: { value: 1 }, uD: { value: 1 }, uC: { value: new THREE.Color(0xe4ecf0) }, uS: { value: 0 }, uM: { value: 1.6 }, uT: { value: 0 } };
  function makeFall() {
    var n = K.MAX, p = new Float32Array(n * 12), q = new Float32Array(n * 8), ix = new Uint16Array(n * 6), g = new THREE.BufferGeometry(), i, j;
    for (i = 0; i < n; i++) { var x = Math.random(), y = Math.random(), z = Math.random(); for (j = 0; j < 4; j++) { p.set([x, y, z], (i * 4 + j) * 3); q.set([j & 1 ? 1 : -1, j >> 1], (i * 4 + j) * 2); } ix.set([0, 1, 2, 2, 1, 3].map(function (k) { return i * 4 + k; }), i * 6); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('c', new THREE.BufferAttribute(q, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    fallM = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: fu, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: ['uniform vec3 uO,uV,uB; uniform float uW,uPx,uD,uS,uT,uM; attribute vec2 c; varying float va,vl; varying vec2 vc;',
        'void main(){vec3 o=mod(position*uB+uO,uB)-0.5*uB;if(uS>0.5)o+=0.06*sin(uT*vec3(2.1,1.3,1.7)+position.zxy*50.0);vec4 a=viewMatrix*vec4(cameraPosition+o,1.0),b=viewMatrix*vec4(cameraPosition+o-uV,1.0);float y=cameraPosition.y+o.y;',
        'float z=max(0.01,-a.z);vec2 s=a.xy/z-b.xy/max(0.01,-b.z);float ln=length(s);s=normalize(s+vec2(1e-5,0.0));float wd=uW*(uS>0.5?0.5+position.x:1.0),w=max(wd,uM*uD*z/uPx);vl=ln*z/w;',   // 細すぎて消えないよう、幅は画面の1.6画素まで。その分うすくする
        'vec4 e=mix(a,b,c.y);e.xy+=vec2(-s.y,s.x)*c.x*w*0.5;if(uS>0.5)e.xy+=s*(1.0-2.0*c.y)*w*0.5;vc=c;va=min(1.0,wd*uPx/z/(uM*uD));',   // 雪は丸いので、両端を半径の分だけ伸ばす
        'va=(uS>0.5?(0.5+0.45*va)/(1.0+0.09*vl):0.42+0.4*va)*smoothstep(0.35,0.9,z)*(1.0-smoothstep(0.35*uB.x,0.5*uB.x,length(o.xz)))*step(0.0,y)*step(0.2,-b.z);gl_Position=projectionMatrix*e;}'].join('\n'),
      fragmentShader: 'uniform vec3 uC; uniform float uS; varying float va,vl; varying vec2 vc; void main(){if(uS>0.5){float y=vc.y*(vl+1.0);y-=clamp(y,0.5,vl+0.5);gl_FragColor=vec4(uC,va*smoothstep(0.5,0.12,length(vec2(vc.x*0.5,y))));}else gl_FragColor=vec4(uC,va*(1.0-abs(vc.x)*0.6)*(1.0-0.7*vc.y));}'
    })); fallM.frustumCulled = false; fallM.renderOrder = 5; scene.add(fallM);
  }
  var off = new THREE.Vector3();
  function wrap(v, b) { return v - Math.floor(v / b) * b; }
  function falling(dt, vx, vz) {
    fallM.geometry.setDrawRange(0, 6 * Math.round(nFall * (qNow === 'low' ? 0.5 : 1)));   // 画質が「低」のときは半分
    off.x = wrap(off.x + wind.x * dt, K.BOX[0]); off.y = wrap(off.y - fall * dt, K.BOX[1]); off.z = wrap(off.z + wind.z * dt, K.BOX[2]); var c = camera.position;
    fu.uO.value.set(wrap(off.x - c.x, K.BOX[0]), wrap(off.y - c.y, K.BOX[1]), wrap(off.z - c.z, K.BOX[2]));
    fu.uV.value.set(wind.x - vx, -fall, wind.z - vz).multiplyScalar(snow ? K.SNOW.EXP : K.EXP); fu.uM.value = snow ? K.SNOW.PX : 1.6; fu.uW.value = snow ? 3.67 / lam * K.SNOW.DM / 1000 : D50 / 1000; fu.uT.value = (fu.uT.value + dt) % 600; fu.uC.value.set(snow ? 0xfafcfd : 0xe4ecf0).multiplyScalar(0.35 + 0.65 * NT.z); fu.uD.value = renderer.getPixelRatio(); fu.uPx.value = renderer.domElement.height / (2 * Math.tan(camera.fov * D / 2));
  }

  // ---------- ヘルメットのシールドの雨粒 ----------
  var cv = document.createElement('canvas'), c2 = cv.getContext('2d'), V = [], acc = 0, spr = null, flk = null, tail = null, W = 0, H = 0, film = 0; cv.id = 'rainCv'; cv.hidden = true;
  (document.getElementById('topCv') || cvs).insertAdjacentElement('afterend', cv);
  // 1粒の絵：水の玉はレンズになり、景色が上下さかさまに見える（上が水面の暗い色、下が空の明るい色）。目に近いのでふちはぼける
  function sprite() {
    var s = document.createElement('canvas'), g = s.getContext('2d'), n = 64, r = 27; s.width = s.height = n; g.translate(n / 2, n / 2);
    var a = g.createLinearGradient(0, -r, 0, r); a.addColorStop(0, 'rgba(24,46,56,.62)'); a.addColorStop(0.42, 'rgba(70,98,108,.30)'); a.addColorStop(0.62, 'rgba(190,206,212,.30)'); a.addColorStop(1, 'rgba(244,249,251,.80)');
    g.fillStyle = a; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
    var m = g.createRadialGradient(0, 0, r * 0.62, 0, 0, r); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(0.45, 'rgba(0,0,0,.25)'); m.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = m; g.fillRect(-n / 2, -n / 2, n, n);
    g.globalCompositeOperation = 'source-over'; m = g.createRadialGradient(-r * 0.26, -r * 0.36, 0, -r * 0.26, -r * 0.36, r * 0.3); m.addColorStop(0, 'rgba(255,255,255,.45)'); m.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = m; g.fillRect(-n / 2, -n / 2, n, n); return s;
  }
  // シールドに付いた雪：ふちのぼけた、でこぼこの白い固まり
  function flake() {
    var s = document.createElement('canvas'), g = s.getContext('2d'), i; s.width = s.height = 64;
    for (i = 0; i < 9; i++) { var a = i * 2.4, d = i ? 7 + 4 * (i % 3) : 0, x = 32 + d * Math.cos(a), y = 32 + d * Math.sin(a), r = i ? 9 + 2 * (i % 2) : 18, m = g.createRadialGradient(x, y, 0, x, y, r); m.addColorStop(0, 'rgba(252,254,255,.7)'); m.addColorStop(1, 'rgba(240,246,250,0)'); g.fillStyle = m; g.fillRect(0, 0, 64, 64); }
    return s;
  }
  // 尾の絵（右端が頭）。1枚だけ作って、伸ばして使い回す
  function tailSprite() {
    var s = document.createElement('canvas'), g = s.getContext('2d'), w = 128, h = 32, x; s.width = w; s.height = h;
    for (x = 0; x < w; x++) { // 1列ずつ：頭へ近いほど太く、こく。ふちは暗く、しんは明るい（空の前でも水面の前でも見える）
      var t = (x + 1) / w, b = h / 2 * (0.12 + 0.88 * Math.pow(t, 0.8)), a = Math.pow(t, 1.5), q = g.createLinearGradient(0, h / 2 - b, 0, h / 2 + b);
      q.addColorStop(0, 'rgba(60,88,98,0)'); q.addColorStop(0.2, 'rgba(60,88,98,' + (0.34 * a).toFixed(3) + ')'); q.addColorStop(0.5, 'rgba(246,251,253,' + (0.85 * a).toFixed(3) + ')'); q.addColorStop(0.8, 'rgba(60,88,98,' + (0.34 * a).toFixed(3) + ')'); q.addColorStop(1, 'rgba(60,88,98,0)'); g.fillStyle = q; g.fillRect(x, 0, 1, h);
    }
    return s;
  }
  function size() { W = innerWidth; H = innerHeight; var k = Math.min(1.5, window.devicePixelRatio || 1); cv.width = Math.round(W * k); cv.height = Math.round(H * k); c2.setTransform(k, 0, 0, k, 0, 0); }
  // 当たった粒。近くに粒があれば1つにまとまる。r は貼りついた粒の半径 [m]（かさは r³ に比例）
  function land(x, y, r, u) {
    // 速く当たるほど広くはじけ、まわりの粒をまとめる（はじける広さは止まった粒の 1＋u/20 倍・仮）。大きくなった粒は空気に押されて流れ出す
    for (var i = V.length - 1, w = r * (1 + u / 20); i >= 0; i--) { var o = V[i], q = o.r * 0.8 + w; if ((o.x - x) * (o.x - x) + (o.y - y) * (o.y - y) < q * q) { r = Math.cbrt(r * r * r + o.r * o.r * o.r); V.splice(i, 1); } }
    r = Math.min(0.0045, r);
    if (V.length >= K.NV) V.shift(); V.push({ x: x, y: y, r: r, vx: 0, vy: 0, hit: snow ? 0 : 0.1, ice: snow ? 1 : 0, tr: 0, run: 0, a: x * 9000 });
  }
  // f 前から当たる空気・l 左から当たる空気の速さ [m/s]（頭の向きから見て）
  function visor(dt, f, l, roll) {
    if (W !== innerWidth || H !== innerHeight) size(); var px = W / K.VW, hw = K.VW / 2, hh = H / px / 2, flux = Math.max(0, f * Math.cos(K.LEAN) + fall * Math.sin(K.LEAN)), L = lam, i, j, o;
    acc = Math.min(20, acc + nVis * flux * 4 * hw * hh * dt); while (acc >= 1) { acc--; land((Math.random() * 2 - 1) * hw, (Math.random() * 2 - 1) * hh, Math.min(5, dMin - Math.log(1 - Math.random()) / L) / 2000 * K.SP, flux); }
    var shake = 1 - K.SHK * Math.min(1, Math.max(0, f) / 10);   // 走ると艇の振動で粒が離れやすい
    var gx = Math.sin(roll), gy = Math.cos(roll);
    for (i = V.length - 1; i >= 0; i--) {
      o = V[i]; o.hit -= dt; if (o.ice > 0) o.ice -= dt / K.SNOW.MELT; var m = 2094 * o.r * o.r * o.r, u = Math.max(0, f), ry = o.y - K.STAG, rr = Math.hypot(o.x, ry) + 1e-6, w = 1.5 * u * Math.sin(Math.min(Math.PI / 2, rr / 0.09)) / rr, ex = o.x * w - l * 0.6, ey = ry * w, e = Math.hypot(ex, ey), q = 0.6 * K.CD * 1.57 * o.r * o.r * e;   // 前からの空気は、止まる点（STAG）から外へ、球のまわりの流れと同じ 1.5·u·sin(角) の速さで流れる
      var Fx = m * 9.81 * gx + q * ex, Fy = m * 9.81 * gy + q * ey, F = Math.hypot(Fx, Fy), hold = 0.072 * 2 * o.r * K.CA * shake * (Math.hypot(o.vx, o.vy) > 0.01 ? 0.5 : 1), v = F > hold ? Math.min(K.VM, (F - hold) / (K.CF * 0.001 * o.r)) : 0, a = Math.min(1, dt * 14);
      o.vx += ((F ? Fx / F : 0) * v - o.vx) * a; o.vy += ((F ? Fy / F : 0) * v - o.vy) * a; o.x += o.vx * dt; o.y += o.vy * dt; var s = Math.hypot(o.vx, o.vy) * dt;
      o.run = Math.min(K.TAIL * Math.min(1, 0.35 + o.r / 0.002), o.run + s); if (Math.hypot(o.vx, o.vy) < 0.02) o.run *= Math.max(0, 1 - dt * 3);
      if (s > 0 && Math.abs(o.x) < hw + o.r && Math.abs(o.y) < hh + o.r) { // 流れる粒は、通り道の粒を飲みこみ、うしろに小さな粒を残す
        for (j = V.length - 1; j >= 0; j--) { var z = V[j]; if (z === o || z.r > o.r) continue; var d = o.r + z.r * 0.6; if (Math.abs(z.x - o.x) < d && Math.abs(z.y - o.y) < d) { o.r = Math.min(0.0045, Math.cbrt(o.r * o.r * o.r + z.r * z.r * z.r)); V.splice(j, 1); if (j < i) i--; } }
        o.tr += s; if (o.tr > 0.011 && o.r > 0.0011 && V.length < K.NV) { o.tr = 0; var b = o.r * (0.22 + 0.2 * Math.random()); o.r = Math.cbrt(o.r * o.r * o.r - b * b * b); V.unshift({ x: o.x - o.vx * 0.02, y: o.y - o.vy * 0.02, r: b, vx: 0, vy: 0, hit: 0, ice: 0, tr: 0, run: 0, a: 0 }); i++; }
      }
      if (Math.abs(o.x) > hw + 0.006 + o.run || Math.abs(o.y) > hh + 0.006 + o.run) V.splice(i, 1);
    }
    // 描く
    if (!spr) { spr = sprite(); flk = flake(); tail = tailSprite(); } c2.clearRect(0, 0, W, H);
    film += (K.FILM * Math.pow(Math.min(1, R * flux / (45 * 22)), K.FILMP) - film) * Math.min(1, dt * 2); if (film > 0.004) { c2.fillStyle = 'rgba(205,216,221,' + film.toFixed(3) + ')'; c2.fillRect(0, 0, W, H); }
    for (i = 0; i < V.length; i++) {
      o = V[i]; var X = W / 2 + o.x * px, Y = H / 2 + o.y * px, gone = Math.abs(o.x) > hw + 0.006 || Math.abs(o.y) > hh + 0.006, r = (o.r + K.PUP) * px * 1.18, sp = Math.hypot(o.vx, o.vy), st = 1 + Math.min(1.6, sp * 5);
      if (o.hit > 0) { // 叩きつけられた瞬間：しぶきの細かい粒が輪になって飛び散る
        var h = 1 - o.hit / 0.1, q = r * (0.9 + 1.5 * h); c2.globalAlpha = 0.75 * (1 - h); c2.fillStyle = '#f0f7fa'; c2.beginPath();
        for (j = 0; j < 9; j++) { var A = o.a + j * 0.7 + (j % 3) * 0.16, B = q * (1 + (j % 4) * 0.16), C = r * (0.07 + 0.05 * (j % 3)); c2.moveTo(X + Math.cos(A) * B + C, Y + Math.sin(A) * B); c2.arc(X + Math.cos(A) * B, Y + Math.sin(A) * B, C, 0, 7); } c2.fill();
      }
      if (o.run > 0.003 && sp > 0.01 && !(o.ice > 0.4)) { // 流れる粒のうしろの尾（125回目、ユーザーの希望：流星のように）。頭が太く明るく、うしろへ細く消える
        c2.globalAlpha = Math.min(1, 1.9 * o.r / (o.r + K.PUP)); c2.save(); c2.translate(X, Y); c2.rotate(Math.atan2(o.vy, o.vx)); c2.drawImage(tail, -o.run * px, -r * 0.72, o.run * px, r * 1.44); c2.restore();
      }
      if (gone) continue;   // 粒は画面の外で、尾だけ残っている
      if (o.ice > 0) { var I = r * (1 + 0.5 * o.ice); c2.globalAlpha = Math.min(1, 1.6 * o.ice); c2.drawImage(flk, X - I, Y - I, 2 * I, 2 * I); }   // 溶けるにつれて小さく、透明に
      c2.globalAlpha = Math.min(1, 2 * o.r / (o.r + K.PUP)) * (o.ice > 0 ? 1 - o.ice : 1);   // 小さい粒ほど、ぼけてうすい
      if (sp < 0.02) { c2.drawImage(spr, X - r, Y - r, 2 * r, 2 * r); continue; }
      c2.save(); c2.translate(X, Y); c2.rotate(Math.atan2(o.vy, o.vx)); c2.scale(st, 1 / Math.sqrt(st)); c2.rotate(-Math.atan2(o.vy, o.vx)); c2.drawImage(spr, -r, -r, 2 * r, 2 * r); c2.restore();
    }
    c2.globalAlpha = 1; dim();
  }
  // 夜：描いた粒と膜だけを暗くする（すき間はそのまま）
  function dim() { if (NT.z > 0.98) return; c2.globalCompositeOperation = 'source-atop'; c2.fillStyle = 'rgba(8,14,24,' + ((1 - NT.z) * 0.9).toFixed(2) + ')'; c2.fillRect(0, 0, W, H); c2.globalCompositeOperation = 'source-over'; }
  // 真上から見た画の雪：白い点がゆっくり流れ、水面に着くと消える
  var A = [];
  function aboveSnow(dt) {
    var n = Math.round(Math.min(170, nDrop * 0.45 * W * H / 330000)), i, o, w = 2.2 + 0.7 * Math.sqrt(R); while (A.length < n) A.push({ x: Math.random(), y: Math.random(), t: Math.random() }); A.length = n; c2.fillStyle = '#fff';
    for (i = 0; i < n; i++) { o = A[i]; o.t += dt / 2.4; if (o.t >= 1) { o.t -= 1; o.x = Math.random(); o.y = Math.random(); } var u = 1 - o.t, s = 1 + 0.12 * u; c2.globalAlpha = 0.8 * Math.min(1, 5 * o.t, 5 * u); c2.beginPath(); c2.arc(W * (0.5 + (o.x - 0.5) * s) + 5 * Math.sin(o.t * 6 + i), H * (0.5 + (o.y - 0.5) * s), w * (0.5 + 0.35 * (i % 3)) * (0.6 + 0.5 * u), 0, 7); c2.fill(); }
    c2.globalAlpha = 1; dim();
  }
  // 真上から見た画：上から落ちていく雨（まん中へ縮む短い線）と、水面の輪
  function above(dt) {
    if (W !== innerWidth || H !== innerHeight) size(); c2.clearRect(0, 0, W, H); if (snow) { aboveSnow(dt); return; } var n = Math.round(Math.min(160, nDrop * 0.3 * W * H / 330000)), i, a = Math.hypot(W, H) / 2; c2.lineWidth = 1;
    c2.strokeStyle = 'rgba(225,238,244,.34)'; c2.beginPath(); for (i = 0; i < n; i++) { var x = Math.random() * W, y = Math.random() * H, k = 0.05 + 0.05 * Math.random(); c2.moveTo(x, y); c2.lineTo(x + (W / 2 - x) * k, y + (H / 2 - y) * k); } c2.stroke();
    c2.strokeStyle = 'rgba(225,238,244,.26)'; c2.beginPath(); for (i = 0; i < n; i++) { x = Math.random() * W; y = Math.random() * H; k = 1 + 3 * Math.random(); c2.moveTo(x + k, y); c2.arc(x, y, k, 0, 7); } c2.stroke();
  }
  // 毎コマ main.js から呼ぶ。S 自分の艇・look 頭の横向き [rad]・top 真上の画か
  function frame(dt, S, look, top) {
    if (!lv) return; if (top) { V.length = 0; above(dt); return; } var vx = UTL.velX(S), vz = UTL.velZ(S), y = S.psi + look, c = Math.cos(y), s = Math.sin(y), ax = vx - wind.x, az = vz - wind.z;
    falling(dt, vx, vz); visor(dt, ax * c - az * s, -ax * s - az * c, -camera.rotation.z);
  }
  return { K: K, set: set, frame: frame, level: function () { return lv; }, snow: function () { return snow; }, count: function () { return V.length; }, drops: function () { return V; } };
})();

;
// ==== js/sky_draw.js
// 一人称3D — 空と雲（SKYV、126回目）：晴れ＝青空に浮かぶ雲、曇り・雨＝空をおおう雲。雲は風が吹いていく向きへ流れる
// ※ 雲の絵は最初に1枚だけ計算し、空の丸い面へ貼って動かす（毎コマの計算は、ずらす量だけ）。空・かすみの色は scene.js の SKY・FOG（天気で rain_draw.js が変える）
var SKYV = (function () {
  var N = 256, K = { TILE: 5200, H: 1000, COVER: 0.36 };   // 雲の絵1枚の幅・雲の底の高さ [m]、晴れの日の雲の量（空の割合）
  // 雲の絵：大きさの違うなめらかなむらを5段重ねる。端がつながるように作る。R＝こさ（割合に直す。0.7＝こい方から3割の境目）
  var D8 = (function () {
    var f = new Float32Array(N * N), o, x, y, A = 1, rnd = UTL.rng(20261227);
    for (o = 0; o < 5; o++, A *= 0.55) {
      var c = 4 << o, g = new Float32Array(c * c), i; for (i = 0; i < c * c; i++) g[i] = rnd();
      for (y = 0; y < N; y++) for (x = 0; x < N; x++) { var u = x * c / N, v = y * c / N, a = u | 0, b = v | 0, s = u - a, t = v - b, a1 = (a + 1) % c, b1 = (b + 1) % c; s = s * s * (3 - 2 * s); t = t * t * (3 - 2 * t); f[y * N + x] += A * ((g[b * c + a] * (1 - s) + g[b * c + a1] * s) * (1 - t) + (g[b1 * c + a] * (1 - s) + g[b1 * c + a1] * s) * t); }
    }
    var srt = Float32Array.from(f).sort(), d = new Uint8Array(N * N * 4), lo, hi, m; for (i = 0; i < N * N; i++) { lo = 0; hi = N * N - 1; while (lo < hi) { m = lo + hi >> 1; if (srt[m] < f[i]) lo = m + 1; else hi = m; } d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = 255 * lo / (N * N); d[4 * i + 3] = 255; } return d;
  })();
  var tx = new THREE.DataTexture(D8, N, N, THREE.RGBAFormat); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.magFilter = THREE.LinearFilter; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.generateMipmaps = true; tx.needsUpdate = true;
  var U = { uTex: { value: tx }, uSun: { value: SUN }, uFog: { value: FOG }, uSky: { value: SKY }, uOff: { value: new THREE.Vector2() }, uC: { value: new THREE.Vector4(K.COVER, 0, 0, 0) }, uN: { value: new THREE.Vector4(0, 0, 0, 0) } };   // uN：暗さ 0〜1、夕焼けの強さ、照明が雲や空気を照らす明るさ
    // uC：雲の量、くもり空か（0/1）、暗さ、1＝画質が低いので雲の陰影を省く
  var dome = new THREE.Mesh(new THREE.SphereGeometry(1100, 24, 16), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 d; void main(){d=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.0);}',
    fragmentShader: ['uniform sampler2D uTex; uniform vec3 uSun,uFog,uSky; uniform vec2 uOff; uniform vec4 uC,uN; varying vec3 d;',
      'void main(){vec3 v=normalize(d);float y=max(v.y,0.0);vec3 c=mix(uFog,uSky,smoothstep(0.0,0.30,y));c=mix(c,uSky*vec3(0.62,0.80,0.96),(1.0-uC.y)*smoothstep(0.12,0.95,y)*0.85);',
      'if(y>0.004){vec2 q=v.xz/(y+0.06)*' + (K.H / K.TILE).toFixed(4) + '+uOff;float a=texture2D(uTex,q).r*0.72+texture2D(uTex,q*2.7+0.37).r*0.28;',   // y+0.06：地球の丸みの分、水平線の近くでも細かくなりすぎない
      'vec2 L=normalize(uSun.xz+1e-4)*0.012;float b=uC.w>0.5?a:texture2D(uTex,q+L).r*0.72+texture2D(uTex,(q+L)*2.7+0.37).r*0.28,far=smoothstep(0.01,0.16,y);',
      'float e=1.0-uC.x,m=smoothstep(e-0.02,e+0.20,a),sh=clamp(0.80+(a-b)*2.6-(a-e)*0.55,0.0,1.0);',    // 太陽の側が明るく、厚い所の底は暗い
      'vec3 cl=mix(vec3(0.66,0.72,0.78),vec3(1.0,0.99,0.97),sh);float gl=pow(max(dot(v,uSun),0.0),6.0);cl+=vec3(0.10,0.08,0.04)*gl;cl=mix(cl,cl*vec3(1.0,0.66,0.52),uN.y*0.8)*(1.0-0.93*uN.x);',
      'vec3 fine=mix(c,cl,m*far*0.93);vec3 dull=c*(1.0+(0.5-a)*0.34*far+(a-b)*0.7*far)*(1.0-uC.z*smoothstep(0.1,0.8,y));c=mix(fine,dull,uC.y);}',
      // 夕焼け：日の沈む方の水平線に近いほど赤く、上へ薄れる。照明：水平線の近くの空気がうっすら明るい
      'float az=max(dot(normalize(v.xz+1e-4),normalize(uSun.xz+1e-4)),0.0);c+=vec3(0.95,0.36,0.10)*uN.y*(0.25+0.75*az*az)*exp(-y*7.0)*(1.0-0.75*uC.y)*(1.0-0.35*uN.x)*0.62;c+=vec3(0.05,0.065,0.085)*uN.z*exp(-y*5.0);',
      'gl_FragColor=vec4(c,1.0);}'].join('\n')
  })); dome.frustumCulled = false; dome.renderOrder = 100; scene.add(dome);   // renderOrder：不透明な物の最後に描き、水面や艇で隠れる所は計算しない
  var vx = 0, vz = 0, clr = 1;
  function set(c) {
    var dull = !!(c && (c.rain || c.cloud)), w = c ? c.ws : 0; U.uC.value.set(K.COVER, dull ? 1 : 0, c && c.rain ? 0.05 + 0.03 * c.rain : 0, 0);
    // 上空の風は水面の約1.5倍（仮。地面のこすれが少ない分）。無風の日もゆっくり流れる
    var s = Math.max(2, w * 1.5), a = !w ? 0.6 : c.dir === 'tail' ? 0 : c.dir === 'head' ? Math.PI : c.dir === 'left' ? Math.PI / 2 : -Math.PI / 2; vx = s * Math.cos(a); vz = s * Math.sin(a);
    U.uOff.value.set(Math.random(), Math.random()); if (!dull) for (var i = 0; i < 40 && look() > K.COVER * 0.5; i++) U.uOff.value.set(Math.random(), Math.random()); clr = dull ? 0 : 1 - look();   // 晴れは、太陽が出ている所から始める
  }
  function at(u, v) { u -= Math.floor(u); v -= Math.floor(v); return D8[4 * ((v * N | 0) * N + (u * N | 0))] / 255; }
  // 太陽の所の雲のこさ 0〜1（絵と同じ式）
  function look() { var k = K.H / K.TILE / (SUN.y + 0.06), o = U.uOff.value, x = SUN.x * k + o.x, z = SUN.z * k + o.y, e = 1 - K.COVER; return UTL.smooth((at(x, z) * 0.72 + at(x * 2.7 + 0.37, z * 2.7 + 0.37) * 0.28 - e + 0.02) / 0.22); }
  function frame(dt) { var o = U.uOff.value; U.uC.value.w = qNow === 'low' ? 1 : 0; o.x = (o.x - vx * dt / K.TILE + 1) % 1; o.y = (o.y - vz * dt / K.TILE + 1) % 1; if (!U.uC.value.y) clr += (1 - look() - clr) * Math.min(1, dt * 1.5); }
  return { K: K, N: U.uN.value, set: set, frame: frame, clear: function () { return clr; } };
})();

;
// ==== js/night_draw.js
// 一人称3D — 夕焼け・夜の空・ナイターの照明（NIGHTV、127回目）：太陽の高さだけから決める。sun_draw.js の set が、天気の色を決めたあとに呼ぶ
// ※ 世界は読むだけで、走りには影響しない。値の入れ物 NT・照明の位置 LAMP・水面の式 LAMP_GL は scene.js
var NIGHTV = (function () {
  var NAVY = new THREE.Color(0x0b1526), HAZE = new THREE.Color(0x182334), SEAN = new THREE.Color(0x1b2a3f), WHITE = new THREE.Color(0xeaf2ff);
  // 照明：スタンドの屋根の前の縁と、向こう岸のポールの上。光って見える点だけ（1回でまとめて描く）
  var n = Math.floor(430 / LAMP.gap), p = [], i; function X(i) { return (i - (n - 1) / 2) * LAMP.gap; }   // 水面の式（LAMP_GL）は、間隔の余り0.5の所に照明がある
  var off = ((X(0) / LAMP.gap - 0.5) % 1 + 1) % 1 * LAMP.gap; for (i = 0; i < n; i++) p.push(X(i) - off, LAMP.y, LAMP.z, X(i) - off, LAMP.y2, LAMP.z2);
  var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3));
  var glow = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNt: { value: NT }, uH: { value: 1 } },
    vertexShader: 'uniform float uH; varying float k; void main(){vec4 q=modelViewMatrix*vec4(position,1.0);float s=uH*14.0/-q.z;k=clamp(s/14.0,0.35,1.0);gl_PointSize=clamp(s,20.0,190.0);gl_Position=projectionMatrix*q;}',
    fragmentShader: 'uniform vec4 uNt; varying float k; void main(){float r=length(gl_PointCoord-0.5)*2.0;if(r>1.0)discard;float a=1.0-r;gl_FragColor=vec4(vec3(0.95,0.98,1.0)*uNt.y*(0.45*a*a*a+smoothstep(0.18,0.09,r)),1.0);}'
  })); glow.frustumCulled = false; glow.visible = false; glow.renderOrder = 3; SHORE_G.add(glow);
  // 向こう岸のポール（昼も立っている）
  var pm = new THREE.MeshLambertMaterial({ color: 0xaab2b8 }), pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.26, LAMP.y2, 6), pm, n), mx = new THREE.Matrix4(); for (i = 0; i < n; i++) { mx.makeTranslation(X(i) - off, LAMP.y2 / 2, LAMP.z2); pole.setMatrixAt(i, mx); } pole.frustumCulled = false; SHORE_G.add(pole); NIGHTM.push([pm, 0.2]);
  function set(el) {
    var dark = UTL.smooth((2 - el) / 12), lamp = UTL.smooth((4 - el) / 7), red = UTL.smooth((13 - el) / 11) * UTL.smooth((el + 10) / 9);   // 高さ2°から暗くなり始め、−10°で夜。照明は4°から点き始め、−3°で全部。夕焼けは0°前後がいちばん濃い
    SKY.lerp(NAVY, dark); FOG.lerp(HAZE, dark); scene.fog.color.copy(FOG); SEASKY.lerp(SEAN, dark); SKYV.N.set(dark, red, lamp * dark, 0);
    NT.set(1 - 0.56 * dark, lamp, 1 - 0.32 * dark, 0); glow.visible = lamp > 0.01;
    skyLight.intensity *= 1 - 0.68 * dark;
    if (SUN.y < 0.04 && lamp > 0) { sun.position.set(-30, 60, 55); sun.color.copy(WHITE); sun.intensity = sun.intensity * (1 - lamp) + 0.85 * lamp * (0.35 + 0.65 * dark); }   // 日が沈んだら、艇を照らす光はスタンドの照明
    NIGHTM.forEach(function (q) { q[0].emissive.copy(q[0].color).multiplyScalar(Math.max(q[2] || 0, q[1] * lamp * dark)); });
  }
  function frame() { if (glow.visible) glow.material.uniforms.uH.value = renderer.domElement.height / (2 * Math.tan(camera.fov * D / 2)); }
  return { set: set, frame: frame };
})();

;
// ==== js/sun_draw.js
// 一人称3D — 太陽と日の光（SUNV、126回目）：太陽の向き（方位・日付・時刻から）・空の太陽とまわりの光・目に入ったときのまぶしさ・水面に落ちる艇の影。晴れの日だけ（SEA.z＝1。曇りと雨は rain_draw.js が0にする）
// ※ 太陽の方向は scene.js の SUN ひとつ。雲は sky_draw.js。水面のきらめきは scene.js の水面の色、艇の明るい側は sun・skyLight。世界は読むだけで、走りには影響しない
var SUNV = (function () {
  var K = {
    HALO: 62, VEIL: 150,        // 空の太陽のまわりの光・まぶしさの広がり（直径 [°]）
    GLARE: 0.6,                 // 太陽を真正面に見たときのまぶしさの強さ（仮）
    SHADE: 0.34                 // 水面の影のこさ（空からの光は残るので真っ黒にはならない）
  };
  function tex(f, n) { var s = document.createElement('canvas'); s.width = s.height = n; f(s.getContext('2d'), n / 2); return new THREE.CanvasTexture(s); }
  function rad(g, r, st) { var a = g.createRadialGradient(r, r, 0, r, r, r); st.forEach(function (q) { a.addColorStop(q[0], q[1]); }); g.fillStyle = a; g.fillRect(0, 0, 2 * r, 2 * r); }
  function spr(t, z) { var m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: z, fog: false })); m.renderOrder = z ? -1 : 9; m.frustumCulled = false; m.visible = false; scene.add(m); return m; }
  // 太陽：本物の見かけの大きさは0.5°。まぶしくて縁がにじむので、白い円は約2°に見せる
  var disc = spr(tex(function (g, r) { rad(g, r, [[0, 'rgba(255,255,250,1)'], [0.030, 'rgba(255,255,246,1)'], [0.045, 'rgba(255,248,222,.62)'], [0.10, 'rgba(255,241,204,.28)'], [0.25, 'rgba(255,238,200,.10)'], [0.55, 'rgba(255,238,205,.03)'], [1, 'rgba(255,238,205,0)']]); }, 512), true);
  // まぶしさ：目の中とシールドで散った光が景色にかぶる。太陽からの角度の2乗に反比例して弱まる（スタイルズ・ホラデーの式の形）。細い筋はシールドの細かい傷
  var veil = spr(tex(function (g, r) {
    var st = [], i; for (i = 0; i <= 16; i++) { var x = i / 16, a = (1 / (1 + 110 * x * x) - 1 / 111) * 0.6; st.push([x, 'rgba(255,246,224,' + Math.max(0, a).toFixed(3) + ')']); } rad(g, r, st);
    g.globalCompositeOperation = 'lighter'; g.translate(r, r); for (i = 0; i < 14; i++) { var L = r * (0.10 + 0.14 * (i * 0.618 % 1)), w = r * 0.006, q = g.createLinearGradient(0, 0, L, 0); q.addColorStop(0, 'rgba(255,250,235,.22)'); q.addColorStop(1, 'rgba(255,250,235,0)'); g.rotate(2.399); g.fillStyle = q; g.beginPath(); g.moveTo(0, -w); g.lineTo(L, 0); g.lineTo(0, w); g.fill(); }
  }, 512), false);
  function put(s, deg, d) { s.position.copy(SUN).multiplyScalar(d).add(camera.position); s.scale.setScalar(2 * d * Math.tan(deg / 2 * D)); }

  // ---------- 艇の影 ----------
  // 艇体・操縦席の囲い・モーターを、下の高さから上の高さまでの柱とみて、太陽と反対の水面へ写す（147回目）。高さ0は動かないので、影は艇が水に触れている所から始まり、太陽が低いほど伸びる（伸びる長さ＝高さ÷tan(太陽の高さ)）
  //  ht は点ごとの高さ [m]。選手の影は出さない（133回目）。寸法は boat_model.js の模型に合わせた
  var geo = (function () {
    var p = [], h = [], N = 4;   // N：柱の側面を高さで分ける数（長い影が波の面に沿うように）
    function tri(a, b, c) { [a, b, c].forEach(function (q) { p.push(q[0], 0, q[1]); h.push(q[2]); }); }
    // o＝上から見た輪郭 [x, z]、lo・hi＝下と上の高さ（hi は x の関数でもよい）
    function pillar(o, lo, hi) {
      var n = o.length, i, k; function at(q, t) { var u = typeof hi === 'function' ? hi(q[0]) : hi; return [q[0], q[1], lo + (u - lo) * t]; }
      for (i = 1; i < n - 1; i++) [0, 1].forEach(function (t) { tri(at(o[0], t), at(o[i], t), at(o[i + 1], t)); });
      for (i = 0; i < n; i++) for (k = 0; k < N; k++) { var a = o[i], b = o[(i + 1) % n], t0 = k / N, t1 = (k + 1) / N; tri(at(a, t0), at(b, t0), at(a, t1)); tri(at(b, t0), at(b, t1), at(a, t1)); }
    }
    function both(T, d) { return T.map(function (q) { return [q[0], -q[1] - d]; }).concat(T.slice().reverse().map(function (q) { return [q[0], q[1] + d]; })); }
    function ring(cx, rx, rz) { var o = [], i; for (i = 0; i < 12; i++) o.push([cx + rx * Math.cos(i * Math.PI / 6), rz * Math.sin(i * Math.PI / 6)]); return o; }
    pillar(both(HULL.HW, 0.03), 0, 0.25);                                                                    // 艇体（水面〜デッキ）
    pillar(both([[-1.29, 0.44], [-0.05, 0.44], [0.31, 0.38], [0.56, 0.27], [0.745, 0.02]], 0), 0.25, function (x) { return 0.25 + (x < 0 ? 0.25 : 0.25 * (1 - x / 0.745)); });   // 操縦席の囲いとカウル
    pillar(ring(-1.74, 0.11, 0.04), 0, 0.5); pillar(ring(-1.72, 0.26, 0.19), 0.48, 0.86);                       // モーターの脚と頭
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('ht', new THREE.BufferAttribute(new Float32Array(h), 1)); return g;
  })();
  // 重なった所が二重にこくならないよう、型抜き（ステンシル）で1度だけ塗る
  var sm = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: waterMat.uniforms.uT, uSun: { value: SUN }, uSea: { value: SEA }, uA: { value: K.SHADE } },
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp,
    vertexShader: WAKE_SH_H + 'uniform vec3 uSun; attribute float ht; varying float vd; void main(){vec4 w=modelMatrix*vec4(position,1.0);w.xz-=uSun.xz/uSun.y*ht;w.y=h(w.xz)+0.05;vd=length(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'uniform vec4 uSea; uniform float uA; varying float vd; void main(){gl_FragColor=vec4(0.02,0.09,0.13,uA*(1.0-smoothstep(uSea.x,uSea.y*0.6,vd)));}'
  }), shade = [];
  for (var i = 0; i < 6; i++) { var m = new THREE.Mesh(geo, sm); m.frustumCulled = false; m.visible = false; m.renderOrder = 2; scene.add(m); shade.push(m); }

  var dir = new THREE.Vector3(), key = '';
  // スタンドの日陰の値を入れる（場の形でスタンドが動いたときも）
  function stand() { var a = SHORE_G.rotation.y, c = Math.cos(a), s = Math.sin(a), z = SUN.x * s + SUN.z * c; STP.set(SHORE_G.position.x, SHORE_G.position.z, c, s); STS.set(SUN.x * c - SUN.z * s, SUN.y, z, lit && z > 0.02 ? 1 : 0); }
  // その点がスタンドの日陰に入っている割合 0〜1（scene.js の SHADE_GL と同じ式）
  function shade1(x, y, z) {
    if (!STS.w) return 0; var X = x - STP.x, Z = z - STP.y, lx = X * STP.z - Z * STP.w, lz = X * STP.w + Z * STP.z, t = (ROOF.z - lz) / STS.z; if (t < 0) return 1; var b = 0.3 + t * 0.006;
    function sm1(e, v) { return 1 - UTL.smooth((v - e + b) / (2 * b)); } return sm1(ROOF.y, y + t * STS.y) * sm1(ROOF.x, Math.abs(lx + t * STS.x));
  }
  // 太陽の向き。q＝{ head ホームを1マークへ走る向きの方位 [°、北0・東90], lat・lon 緯度・経度, day 1月1日から数えた日, hour 時刻 }、または { el 高さ [°], rel ホームを1マークへ走る向きから右回りの角 [°、0＝正面・90＝スタンドの真上・180＝真後ろ] }。渡さなければ scene.js の初期値のまま
  var SUN0 = SUN.clone(), C0 = sun.color.clone(), C1 = new THREE.Color(0xff9a4a), base = sun.intensity, lit = false, up = 1, glow = K.GLARE;
  function where(q) {
    var la = (q.lat == null ? 35 : q.lat) * D, B = 2 * Math.PI * ((q.day || 80) - 81) / 365, dc = 23.44 * D * Math.sin(B), eq = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);   // 太陽の赤緯・均時差 [分]
    var h = (15 * ((q.hour == null ? 12 : q.hour) + eq / 60 - 12) + ((q.lon == null ? 135 : q.lon) - 135)) * D, el = Math.asin(Math.sin(la) * Math.sin(dc) + Math.cos(la) * Math.cos(dc) * Math.cos(h));
    var az = Math.atan2(-Math.cos(dc) * Math.sin(h), Math.sin(dc) * Math.cos(la) - Math.cos(dc) * Math.sin(la) * Math.cos(h));   // 北から時計回り
    return { el: el, az: az };
  }
  function set(c, q) {
    var e = 1, el; SUN.copy(SUN0); if (q) { var w = q.el != null ? { el: q.el * D, az: (q.rel || 0) * D } : where(q), b = w.az - (q.el != null ? 0 : (q.head || 0) * D); SUN.set(Math.cos(w.el) * Math.cos(b), Math.sin(w.el), Math.cos(w.el) * Math.sin(b)); }   // 右（スタンド側）＝+z
    el = Math.asin(SUN.y) / D;
    // 低いほど空気を長く通るので、弱く赤くなる（空気の厚み＝1/sin(高さ)、快晴の透け具合 0.7^(厚み^0.678)）。初期値の高さで1
    function thru(y) { return Math.pow(0.7, Math.pow(1 / Math.max(0.05, y), 0.678)); } if (SUN.y !== SUN0.y) e = Math.min(1.15, thru(SUN.y) / thru(SUN0.y));
    up = Math.max(0, Math.min(1, (SUN.y - 0.02) / 0.06)); if (SUN.y < 0.03) { SUN.y = 0.03; SUN.normalize(); }   // 日の出前・日没後は太陽を出さない（空と明るさは night_draw.js）
    lit = SEA.z > 0 && up > 0; if (SEA.z > 0) SEA.z = up; base = sun.intensity * e * (lit ? 1 : SEA.z > 0 ? 0.4 : 1); sun.intensity = base; var low = lit ? Math.min(1, Math.max(0, 1.5 - SUN.y / 0.23)) : 0;   // 夕日らしさ：高さ約20°から始まり、7°以下で1
     sun.color.copy(C0).lerp(C1, low); FOG.lerp(C1, 0.42 * low); scene.fog.color.copy(FOG); SEASKY.lerp(C1, 0.25 * low); sun.position.copy(SUN).multiplyScalar(100);
    glow = K.GLARE * (1 + 0.7 * low); disc.material.color.copy(sun.color); veil.material.color.set(0xffffff).lerp(C1, 0.75 * low); SKYV.set(c); stand(); NIGHTV.set(el);
  }
  function frame(dt, R) {
    SKYV.frame(dt); var on = lit, k = on ? SKYV.clear() : 0; if (on) { SEA.z = Math.max(0.001, up * k); sun.intensity = base * (0.45 + 0.55 * k); disc.material.opacity = 0.25 + 0.75 * k; }   // 雲が太陽にかかると、日が陰る
    sm.uniforms.uA.value = K.SHADE * k;
    disc.visible = veil.visible = on; for (var i = 0; i < 6; i++) { var b = i ? R[i - 1] : world.me, o = shade[i]; o.visible = on && !!b; if (!o.visible) continue; var S = b.S; if (shade1(S.x, 0.5, S.z) > 0.5) { o.visible = false; continue; } o.position.set(S.x + Math.cos(S.psi) * P.hullC, 0, S.z - Math.sin(S.psi) * P.hullC); o.rotation.y = S.psi; }
    NIGHTV.frame(); if (!on) return;
    put(disc, K.HALO, 900); put(veil, K.VEIL, 2);
    // スタンドの日陰に入ったら、まぶしさも日の光も消える（光の強さは画面で1つなので、自分のいる所に合わせる）
    var q = SHORE_G.position, k2 = q.x + '_' + q.z + '_' + SHORE_G.rotation.y; if (k2 !== key) { key = k2; stand(); }
    var vis = 1 - shade1(camera.position.x, camera.position.y, camera.position.z); sun.intensity *= 0.12 + 0.88 * vis; disc.material.opacity *= vis;
    camera.getWorldDirection(dir); var c = Math.max(0, dir.dot(SUN)); veil.material.opacity = Math.min(1, glow * vis * k * up * c * c); veil.visible = veil.material.opacity > 0.02;
  }
  return { K: K, set: set, frame: frame, where: where };
})();

;
// ==== js/crowd_draw.js
// 一人称3D — スタンドの観客（CROWDV、130回目）：段ごとに横長の板を1枚ずつ置き、板の上に人の形を模様として描く（全部で36枚の三角形・1回の描画）
// ※ 描くだけ。混み具合は world.opt.crowd で受け取る：0〜1 の数、または { g 格（'一般' 'G3' 'G2' 'G1' 'SG'）, r レース番号 1〜12 }。渡さなければ K.DEF
var CROWDV = (function () {
  var K = { DEF: 0.5, G: { '一般': 0.3, G3: 0.42, G2: 0.58, G1: 0.75, SG: 0.92 }, R1: 0.35 };   // その日の12Rの混み具合（格ごと）と、1Rの割合。12Rへ向けて同じ幅で増える。値は仮
  // 混み具合：メイン（12R）に近いほど、格が高いほど多い
  function rate(q) {
    if (q == null) return K.DEF; if (typeof q === 'number') return UTL.clamp(q, 0, 1);
    var g = K.G[q.g] != null ? K.G[q.g] : K.G['一般'], r = UTL.clamp(q.r || 12, 1, 12); return g * (K.R1 + (1 - K.R1) * (r - 1) / 11);
  }
  // 板：段（6段）に3列ずつ。奥から順に並べて、手前が上に重なる。a＝列の番号
  var pos = [], row = [], idx = [], n = 0, r, j, X = 209, H = 1.8;
  for (r = 5; r >= 0; r--) for (j = 2; j >= 0; j--) {
    var y = 2.2 * (r + 1), z = 75.9 + r * 5 + j * 1.5; pos.push(-X, y, z, X, y, z, X, y + H, z, -X, y + H, z); for (var k = 0; k < 4; k++) row.push(r * 3 + j); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
  }
  var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('a', new THREE.BufferAttribute(new Float32Array(row), 1)); g.setIndex(idx);
  var U = { uT: { value: 0 }, uDen: { value: 0 }, uUp: { value: 0 }, uL: { value: new THREE.Color(1, 1, 1) }, uFog: { value: FOG }, uSea: { value: SEA }, uFl: { value: 0 }, uW: { value: 999 }, uX: { value: CRS.LINE_X } };
  var mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, extensions: { derivatives: true }, uniforms: U,
    vertexShader: 'attribute float a; varying vec3 v; varying float d; void main(){v=vec3(position.x,uv0(position.y),a);vec4 q=modelViewMatrix*vec4(position,1.0);d=-q.z;gl_Position=projectionMatrix*q;}'.replace('uv0(position.y)', 'mod(position.y+0.01,2.2)-0.01'),
    fragmentShader: [
      'varying vec3 v; varying float d; uniform float uT,uDen,uUp,uFl,uX,uW; uniform vec3 uL,uFog; uniform vec4 uSea;',
      'float h(vec2 p){p=fract(p*vec2(0.1031,0.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*43.7);}',
      // 服の色：白・灰・紺・黒・ベージュが多く、赤・青・黄が少し
      'vec3 cloth(float k){return k<0.2?vec3(0.86,0.87,0.88):k<0.36?vec3(0.50,0.52,0.55):k<0.54?vec3(0.13,0.17,0.27):k<0.68?vec3(0.10,0.10,0.11):k<0.8?vec3(0.70,0.62,0.50):k<0.87?vec3(0.70,0.16,0.15):k<0.94?vec3(0.18,0.38,0.68):vec3(0.86,0.70,0.22);}',
      'void main(){if(abs(v.x)>uW)discard;',
      ' float rw=floor(v.z+0.5),W=0.62,x=v.x/W+fract(rw*0.37),id=floor(x),p=(fract(x)-0.5)*W,px=fwidth(x);',
      ' float g1=h(vec2(floor(x/7.0),rw)),den=clamp(uDen*(1.2-0.5*abs(v.x-uX)/215.0-0.012*rw)+(g1-0.5)*1.2*uDen*(1.0-uDen),0.0,0.96);',   // ゴールの線に近い所と下の段から埋まる。組ごとにむら
      ' float k=h(vec2(id,rw*1.7+3.0)),on=step(k,den);if(on<0.5&&px<0.45)discard;',   // 空いた席は早く抜ける
      ' float c=h(vec2(id*1.3+7.0,rw)),s=h(vec2(id+0.5,rw*2.3)),stand=step(s,uUp*0.9);',
      ' float hop=stand*uUp*0.16*abs(sin(uT*(5.0+2.0*c)+c*40.0)),top=mix(1.02,1.5,stand)+0.14*(s-0.5)+hop,sway=0.02*sin(uT*1.3+c*30.0),q=p-sway*step(0.4,v.y);',
      ' float hd=length(vec2(q,(v.y-top)*0.86)),e=max(fwidth(v.y),0.004),m=1.0-smoothstep(0.13-e,0.13+e,hd);',
      ' float bw=0.24*(1.0-smoothstep(top-0.27,top-0.14,v.y))*step(0.0,v.y),b=(1.0-smoothstep(bw-px*W,bw+px*W+0.001,abs(q)))*step(0.001,bw);',
      ' float arm=stand*uUp*step(0.45,c)*(1.0-smoothstep(0.04,0.06+e,abs(abs(q)-0.2-0.05*sin(uT*7.0+c*50.0)*(v.y-top+0.2))))*step(top-0.25,v.y)*(1.0-smoothstep(top+0.25,top+0.3,v.y));',   // 手を振る
      ' vec3 skin=vec3(0.80,0.62,0.49),hair=c<0.75?vec3(0.09,0.08,0.08):cloth(s),cl=cloth(fract(c*7.31+s));',
      ' vec3 col=mix(cl,v.y>top+0.03?hair:skin,m);col=mix(col,skin,arm*(1.0-max(m,b)));float al=max(max(m,b),arm)*on;',
      // 遠くて1人が画面の点より細いとき：何人かをまとめた色と、埋まり具合の濃さにする（ちらつき止め）
      ' float far=smoothstep(0.45,1.3,px),lod=max(1.0,floor(px*2.0+0.5)),gi=floor(x/(lod*2.0));',
      ' vec3 fc=mix(vec3(0.40,0.38,0.38),cloth(h(vec2(gi,rw+0.3))),0.3);float fa=den*0.86*(1.0-smoothstep(0.95+0.3*uUp,1.25+0.35*uUp,v.y));',
      ' col=mix(col,fc,far);al=mix(al,fa,far);if(al<0.02)discard;',
      ' col*=uL*(0.62+0.38*smoothstep(0.0,0.9,v.y));',   // 前の人の陰になる足もとは暗い
      ' if(uFl>0.0){float ft=floor(uT*9.0),f=h(vec2(floor(x/2.0)+ft*17.0,rw*3.1+ft));if(f<uFl*0.012)col+=vec3(1.6)*exp(-6.0*length(vec2((fract(x/2.0)-0.5)*1.2,v.y-1.25)))*on;}',   // カメラの光
      ' float fg=smoothstep(uSea.x,uSea.y,d);gl_FragColor=vec4(mix(col,uFog,fg),al);}'
    ].join('\n')
  });
  var mesh = new THREE.Mesh(g, mat), up = 0; mesh.frustumCulled = false; mesh.renderOrder = 1; SHORE_G.add(mesh);
  var A = new THREE.Color(), B = new THREE.Color(), o = { up: 0, flash: 0 };   // o＝ウイニングランなどが入れる：立ち上がって手を振る割合・カメラの光
  function frame(dt, t) {
    var q = rate(world.opt.crowd); U.uDen.value = q; mesh.visible = q > 0.005; if (deck) deck.visible = mesh.visible; if (!mesh.visible) return;
    up += (o.up - up) * Math.min(1, dt * 2); U.uUp.value = up; U.uFl.value = o.flash; U.uT.value = t % 1000;
    // 明るさ：屋根の下なので空の明るさが主。低い日が水面側から差すときは日の色が乗る。夜はスタンドの照明
    A.copy(skyLight.color).add(B.copy(skyLight.groundColor)).multiplyScalar(0.62 * skyLight.intensity);
    if (SUN.y > 0) A.add(B.copy(sun.color).multiplyScalar(sun.intensity * 0.7 * Math.max(0, -(SUN.x * STP.w + SUN.z * STP.z)))); U.uL.value.copy(A).addScalar(0.34 * NT.y * (1 - NT.x) / 0.56);
  }
  // 席の数を場の形に合わせる（scenery.js）。q＝{ n 下からの段の数, w 左右の端 [m], up 2階席の [高さ, 奥行] のずれ }。null なら6段・左右209m
  var deck = null;
  function seat(q) {
    var n = q ? q.n : 6; g.setDrawRange((6 - n) * 18, n * 18); U.uW.value = q ? q.w : 999; if (deck) { SHORE_G.remove(deck); deck = null; }
    if (q && q.up) { deck = new THREE.Mesh(g, mat); deck.position.set(0, q.up[0], q.up[1]); deck.frustumCulled = false; deck.renderOrder = 1; SHORE_G.add(deck); }
  }
  return { K: K, rate: rate, frame: frame, seat: seat, o: o };
})();

;
// ==== js/scenery_season.js
// 一人称3D — 景色の四季（SEAS）：開催の月（world.opt.month、1〜12）から、木・草・山・田畑の色と、積もった雪の量を決める。渡さなければ季節なし（場ごとの元の絵のまま）
// ※ 描くだけで、走りには影響しない。形にするのは scenery.js（SCNV）、どの木をどこに置くかは scenery_set.js（SCNS）。降る雪は雨の側（冬の雨）
// 暦は関東の平地をめやすに：桜は3月に咲き始め4月に満開、5〜6月は若葉、10月に色づき始め11月に紅葉、12〜2月は裸木。スギ・マツ・ヤシは一年中緑
var SEAS = (function () {
  function rgb(h) { return [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255]; }
  function mix(a, b, t) { return a.map(function (q, i) { return q + (b[i] - q) * t; }); }
  function H(a, b) { var x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); }
  var RED = [0xc4502c, 0xd8902e, 0xdcb23c, 0xa8462c, 0xb87a3a].map(rgb), TWIG = rgb(0x6c5c50), BUD = rgb(0x93906a), FRESH = rgb(0x98b85e), DEEP = rgb(0x4a7636), DRY = rgb(0xb3a071), PINK = rgb(0xf0bfcd);
  //          1     2     3     4     5     6     7     8     9     10    11    12月
  var GREEN = [null, null, null, [FRESH, 0.7], [FRESH, 0.5], [FRESH, 0.2], [DEEP, 0.35], [DEEP, 0.45], [DEEP, 0.1], null, null, null],   // 葉の緑：若葉→濃い緑
    AUT = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0.45, 0.95, 0],                        // 紅葉の進み
    GRASS = [[DRY, 0.85], [DRY, 0.85], [DRY, 0.45], [FRESH, 0.3], [FRESH, 0.3], [DEEP, 0.15], [DEEP, 0.45], [DEEP, 0.5], [DEEP, 0.2], [DRY, 0.25], [DRY, 0.55], [DRY, 0.75]],
    SNOW = { 4: [1, 1, 0.5, 0, 0, 0, 0, 0, 0, 0, 0, 0.8], 7: [0.75, 0.8, 0.3, 0, 0, 0, 0, 0, 0, 0, 0, 0.5] };   // 雪の積もる場（4疾風・7水鏡）の、地面と屋根の雪の割合
  function at(m) {
    if (!(m >= 1 && m <= 12)) return null; var i = m - 1, bare = m === 12 || m <= 2;
    return {
      m: m, bare: bare, aut: AUT[i],
      snow: function (look) { return SNOW[look] ? SNOW[look][i] : 0; },
      by: function (list) { return list[i]; },
      // 1本の木。kind：'saku' 桜、'icho' いちょう、ほかは広葉樹。返り値＝[色, 葉のつき方（1 葉がしげる、0 枝だけ）]
      leaf: function (c, sd, kind) {
        if (kind === 'saku') { if (m === 3) return [PINK, 0]; if (m === 4) return [PINK, 1]; c = rgb(0x5f8f48); }
        if (bare) return [TWIG, 0]; if (m === 3) return [BUD, 0];
        if (AUT[i]) return [mix(c, kind === 'icho' ? rgb(0xe2b92f) : kind === 'saku' ? RED[H(sd, 3) > 0.5 ? 0 : 1] : RED[Math.floor(H(sd, 7) * 5)], AUT[i] * (0.7 + 0.3 * H(sd, 9))), 1];
        return [mix(c, GREEN[i][0], GREEN[i][1]), 1];
      },
      // 木立の板（色と高さの割合の組）。紅葉の間は、色の違う板を重ねて混ぜる
      belt: function (c) {
        if (bare) return [[mix(c, TWIG, 0.8), 0.92]]; if (m === 3) return [[mix(c, BUD, 0.6), 0.95]];
        if (AUT[i]) return [[mix(c, RED[1], AUT[i]), 1], [mix(c, RED[3], AUT[i]), 0.93], [mix(c, RED[2], AUT[i] * 0.8), 0.84]];
        return [[mix(c, GREEN[i][0], GREEN[i][1]), 1]];
      },
      // 草地：緑の所だけ変える（土・舗装はそのまま）
      grass: function (c) { return c[1] < c[0] * 1.01 || c[1] < c[2] * 1.2 ? c : mix(c, GRASS[i][0], GRASS[i][1]); },
      // 山の木々：a・b＝でこぼこの番号、o.ev＝常緑の割合、o.hz＝かすみ（遠いほど色の違いが薄い）、o.grass＝木のない草の丘
      hill: function (c, a, b, o) {
        if (o.grass) return this.grass(c);
        var k = (1 - (o.ev == null ? 0.3 : o.ev)) * (1 - 0.6 * o.hz), n = H(a, b + o.sd); if (n < (o.ev == null ? 0.3 : o.ev)) k *= 0.3;
        if (bare) return mix(c, rgb(0x857668), k * 0.85); if (m === 3) return mix(c, BUD, k * 0.6); if (AUT[i]) return mix(c, RED[Math.floor(H(a, b + 5) * 5)], Math.min(1, k * AUT[i] * 1.25));
        return m === 4 && n > 0.86 ? mix(c, PINK, k * 0.8) : mix(c, GREEN[i][0], GREEN[i][1] * Math.min(1, k * 1.3));
      }
    };
  }
  return { at: at, rgb: rgb };
})();

;
// ==== js/scenery_set.js
// 一人称3D — 9つのレース場の景色の中身（SCNS）：場ごとに、遠くの景色 far・岸 near・スタンド stand・水の色 sea・屋根の前の縁 roof・席 seat。部品と描き方は scenery.js（SCNV）
// 座標：x＝1Mの方が+、z＝スタンドの方が+ [m]。向こう岸は z＝−100 から奥、スタンドは z＝75 から奥。方角は [°]（0＝1Mの先、−90＝向こう岸の奥、90＝スタンドの奥、180＝2Mの先）
var SCNS = (function () {
  function hs(a, b) { return SCNV.hs(a, b); }
  function V3(x, y, z) { return new THREE.Vector3(x, y, z); }
  // ---------- 岸 ----------
  // 四角い池の岸：コンクリートの縁と、そのまわりの地面。side＝左右も岸で囲むか
  function bank(M, wall, land, side, h) {
    h = h || 1.6; var B = -100, R = 285, L = -300; M.box(-7, -1, B - 0.6, 586, h + 1, 1.2, wall); M.ground(-700, -450, 700, B - 1, h - 0.1, land);
    if (side) { M.box(R + 0.6, -1, -15, 1.2, h + 1, 172, wall); M.ground(R + 1, B - 1, 700, 450, h - 0.1, land); M.box(L - 0.6, -1, -15, 1.2, h + 1, 172, wall); M.ground(-700, B - 1, L - 1, 450, h - 0.1, land); }
  }
  // スタンド側の岸と地面
  function quay(M, col, x) { x = x || 285; M.box(0, -1, 70, x * 2, 1.8, 1.5, 0x324048); M.ground(-x, 70.7, x, 450, 0.75, col, 0); }
  // 芝の土手（川）：前の斜面と天端
  function levee(M, z, d, h, x0, x1, col, top) { var g = SCNV.rgb(col); M.quad([x0, -0.5, z], [x1, -0.5, z], [x1, h, z - d], [x0, h, z - d], g, 4); M.ground(x0, z - d - 9, x1, z - d, h, top, 0); }
  // ---------- 建物 ----------
  var WALLS = [0xd9d4c8, 0xc7ccd0, 0xb9a893, 0xe3e1da, 0xa9b2b8, 0xcbb9a6, 0x9c8f86, 0xd2c3b2];
  // 街：奥行 z0〜z1 の帯に、間隔 gap・高さ h0〜h1 の建物を並べる
  function town(M, x0, x1, z0, z1, gap, h0, h1, sd, wall) {
    for (var x = x0, i = 0; x < x1; i++) { var w = gap * (0.55 + 0.5 * hs(i, sd)), t = hs(i, sd + 3), z = z0 + (z1 - z0) * hs(i, sd + 7), h = h0 + (h1 - h0) * t * t, d = 10 + 8 * hs(i, sd + 5), C = SCNV.rgb((wall || WALLS)[Math.floor(hs(i, sd + 11) * 7.99) % (wall || WALLS).length], 0.88 + 0.14 * hs(i, sd + 2)); M.box(x + w / 2, 1, z, w, h, d, C, 2, 0, 0x8c9296); if (h > 26 && t > 0.6) M.box(x + w / 2, 1 + h, z, w * 0.4, 3.5, 4, 0xa7adb0); x += w + gap * 0.22 * (0.4 + hs(i, sd + 9)); }
  }
  var TILE = [0x59636c, 0x6d5248, 0x47525c, 0x7a5a46, 0x4c5a52];
  // 家並み：切妻の屋根の低い家
  function houses(M, x0, x1, z0, z1, gap, sd, roofs) { for (var x = x0, i = 0; x < x1; x += gap * (0.75 + 0.5 * hs(i, sd + 1)), i++) { var w = 8 + 4 * hs(i, sd), h = 4.5 + 2.5 * hs(i, sd + 2), z = z0 + (z1 - z0) * hs(i, sd + 4), a = (hs(i, sd + 6) - 0.5) * 0.3 + (hs(i, sd + 8) > 0.6 ? Math.PI / 2 : 0); M.box(x, 1, z, w, h, 7.5, WALLS[Math.floor(hs(i, sd + 3) * 8)], 2, a); M.gable(x, 1 + h, z, w + 1.4, 2.6, 9, (roofs || TILE)[Math.floor(hs(i, sd + 5) * (roofs || TILE).length)], a, 0, 0xcfc9bd); } }
  // 広葉樹・針葉樹。kind＝木の種類（'saku' 桜、'icho' いちょう）。季節があれば葉の色が変わり、冬は枝だけになる
  function tree(M, x, z, y, h, col, sd, kind) {
    if (M.q) { var L = M.q.leaf(SCNV.rgb(col), sd, kind); if (!L[1]) return bare(M, x, z, y, h, L[0], sd); col = L[0]; }
    var c = (typeof col === 'number' ? SCNV.rgb(col) : col).map(function (q) { return q * (0.88 + 0.24 * hs(sd, 4)); }), k = c.map(function (q) { return q * 1.1; }); M.cyl(x, y, z, 0.22, 0.16, h * 0.4, 5, 0x5a4636); M.blob(x, y + h * 0.60, z, h * 0.40, 0.92, c, sd); M.blob(x + h * 0.20, y + h * 0.48, z + h * 0.1, h * 0.27, 0.85, k, sd + 2); M.blob(x - h * 0.22, y + h * 0.50, z - h * 0.05, h * 0.27, 0.85, k, sd + 5);
  }
  // 桜のライトアップの明るさ：花の3・4月（と季節なし）はいっぱい、紅葉の10・11月は中くらい、葉だけ・枝だけの月はうっすら
  // 残照の庭の木：紅葉の10・11月（と季節なし）がいちばん明るく、桜の混じる3・4月、葉、枝の順
  function parkLit(M) { return M.q ? M.q.by([0.3, 0.3, 0.7, 0.8, 0.5, 0.5, 0.5, 0.5, 0.5, 0.8, 0.9, 0.3]) : 0.9; }
  function sakuLit(M) { return M.q ? M.q.by([0.2, 0.2, 1, 1, 0.25, 0.25, 0.25, 0.25, 0.25, 0.5, 0.8, 0.2]) : 1; }
  // 葉の落ちた木（咲き始めの桜も）：幹と太い枝に、細かい枝のかたまり
  function bare(M, x, z, y, h, c, sd) {
    var B = 0x5e4d40; M.cyl(x, y, z, 0.24, 0.13, h * 0.5, 5, B); for (var i = 0; i < 5; i++) { var a = i * 1.257 + hs(sd, 6) * 6, r = h * (0.22 + 0.1 * hs(i, sd)); M.bar([x, y + h * (0.28 + 0.05 * i), z], [x + r * Math.cos(a), y + h * (0.62 + 0.06 * i), z + r * Math.sin(a)], 0.13, B); }
    M.blob(x, y + h * 0.64, z, h * 0.36, 0.9, c, sd, 9); M.blob(x, y + h * 0.60, z, h * 0.26, 0.95, c, sd + 3, 9);
  }
  function cedar(M, x, z, y, h, col, sd) { var c = SCNV.rgb(col, 0.8 + 0.4 * hs(sd, 4)); M.cyl(x, y, z, 0.3, 0.3, h * 0.2, 5, 0x4a3a2c); for (var i = 0; i < 3; i++) M.cyl(x, y + h * (0.14 + 0.25 * i), z, h * (0.19 - 0.045 * i), h * 0.02, h * (0.42 - 0.04 * i), 7, c, 4); }
  function palm(M, x, z, y, h, sd) { M.cyl(x, y, z, 0.28, 0.18, h, 6, 0x8a7558); for (var i = 0; i < 9; i++) { var a = i * 0.698 + hs(sd, 1) * 3, C = Math.cos(a), S = Math.sin(a), k = SCNV.rgb(0x4f8a3c, 0.85 + 0.3 * hs(i, sd)); M.quad([x - S * 0.1, y + h, z + C * 0.1], [x + C * 1.7 - S * 0.5, y + h + 0.8, z + S * 1.7 + C * 0.5], [x + C * 3.4, y + h - 0.7, z + S * 3.4], [x + C * 1.7 + S * 0.5, y + h + 0.8, z + S * 1.7 - C * 0.5], k, 0); } }

  // 石の灯籠（湖岸に立つ常夜灯。高さ約5m）：台・竿・火袋・笠・宝珠。火袋の窓は、昼は暗い穴、夜だけ火の色。R＝水面に映す火の形を集める入れ物（night_refl.js）
  function toro(M, x, y, z, a, sd, R) {
    var G = SCNV.rgb(0x9a9a90, 0.92 + 0.16 * hs(sd, 1)), n0 = M.cnt(); M.box(x, y - 1.2, z, 2.8, 1.7, 2.8, G, 0, a); M.cyl(x, y + 0.5, z, 0.55, 0.45, 1.7, 8, G); M.box(x, y + 2.2, z, 1.9, 0.35, 1.9, G, 0, a); M.box(x, y + 2.55, z, 1.35, 1.25, 1.35, G, 0, a); M.lit(n0, 0.45, true); M.cyl(x, y + 3.8, z, 1.75, 0.35, 0.85, 6, G); M.cyl(x, y + 4.65, z, 0.3, 0.06, 0.55, 6, G);
    M.box(x, y + 2.72, z, 1.0, 0.92, 1.4, 0x24221e, 0, a); M.box(x, y + 2.72, z, 1.4, 0.92, 1.0, 0x24221e, 0, a); n0 = M.cnt(); M.box(x, y + 2.70, z, 1.04, 0.96, 1.46, 0xffa038, 0, a); M.box(x, y + 2.70, z, 1.46, 0.96, 1.04, 0xffa038, 0, a); glow(M, n0, 3, function () { return sd * 3.7; });
    // 映り込み：ふちへ消えていく縦長の光の筋（a＝灯籠の向き。面は水面の方を向ける）
    var C = Math.cos(a), S = Math.sin(a), b = R.cnt(); [[0.2, 0], [2.2, 0.75], [3.2, 1], [5.2, 0.4], [9, 0]].forEach(function (h, j) { [-1.5, 0, 1.5].forEach(function (u, i) { var k = i === 1 ? h[1] : 0; R.v([x + u * C, y + h[0], z - u * S], [0, 0, 1], [k, 0.60 * k, 0.24 * k], 0); if (i && j) { var q = b + j * 3 + i; R.i.push(q - 4, q - 3, q, q - 4, q, q - 1); } }); }); R.lamp.push([x, y + 3.2, z]);
  }

  // ---------- スタンド ----------
  // 段：n 段・左右 w [m]・段の色を交互に。段の位置と高さは観客（crowd_draw.js）に合わせて全場同じ
  function tiers(M, n, w, c1, c2, back, sn) { M.sn = 0; for (var r = 0; r < n; r++) M.box(0, r * 2.2, 78 + r * 5, w * 2, 2.2, 6, r % 2 ? c1 : c2, 0, 0); for (var x = -w + 25; x < w; x += 25) for (r = 0; r < n; r++) M.box(x, r * 2.2, 75 + r * 5 + 0.05, 1.2, 2.24, 0.2, back || 0xdfe3e6); M.sn = sn || 0; }   // 通路の筋。客席には雪を積もらせない
  // ---------- スタンドの夜の明かり（質感 20＝夜だけ描く。昼の絵は変わらない） ----------
  // mv＝動き方：0 波、1 粒が走る、2 ほぼ一定、3 またたく
  function glow(M, n0, mv, f) { M.tag(n0, 20, function (x, y, z) { return [f(x, y, z), mv]; }); }
  // 客席の段のふち：左右 w、下の段からの色 cs、段ごとの位相のずれ dr、横の細かさ kx。y0・z0＝いちばん下の段の床の高さと前の面
  function rims(M, w, cs, mv, kx, dr, y0, z0) { cs.forEach(function (c, i) { var y = (y0 || 0) + 2.2 * i + 1.8, z = (z0 || 75) - 0.2 + 5 * i, n0 = M.cnt(); M.quad([-w, y, z], [w, y, z], [w, y + 0.42, z], [-w, y + 0.42, z], SCNV.rgb(c), 0); glow(M, n0, mv, function (x) { return x * kx + i * dr; }); }); }
  // 折れ線の明かり：点を順に結ぶ。len＝始めからの長さ [m] で位相を進める
  function line(M, P, t, c, mv, k, s0) { for (var i = 1, L = s0 || 0; i < P.length; i++) { var a = P[i - 1], b = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n0 = M.cnt(); M.bar(a, b, t, c); (function (L) { glow(M, n0, mv, function (x, y, z) { return k * (L + ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1]) + (z - a[2]) * (b[2] - a[2])) / l); }); })(L); L += l; } }
  // 柱の明かり：x の並び・高さ y0〜y1
  function posts(M, xs, z, y0, y1, t, c, mv) { xs.forEach(function (x, i) { line(M, [[x, y0, z], [x, y1, z]], t, Array.isArray(c) ? c[i % c.length] : c, mv, 0.35, i * 7); }); }
  function row(x0, x1, d) { for (var a = []; x0 <= x1 + 0.1; x0 += d) a.push(x0); return a; }
  function cols(M, w, gap, z, h, t, col) { for (var x = -w; x <= w + 0.1; x += gap) M.bar([x, 0.5, z], [x, h, z], t, col); }
  function poles(M, w) { for (var i = -5; i <= 5; i++) { if (Math.abs(i * 42) > w + 60) continue; M.cyl(i * 42, 0, 74.6, 0.32, 0.2, 22, 6, 0xaab2b8); M.box(i * 42, 21.4, 74.4, 5, 1.2, 0.5, 0x59636a); } }   // 照明の柱（屋根が低い場）
  function flags(M, w, n, y, z, cs) { for (var i = 0; i < n; i++) { var x = -w + 2 * w * (i + 0.5) / n; M.bar([x, y, z], [x, y + 7, z], 0.16, 0xe8ecef); M.quad([x, y + 5, z], [x + 3, y + 4.7, z + 0.5], [x + 3, y + 6.6, z + 0.5], [x, y + 6.9, z], SCNV.rgb(cs[i % cs.length]), 0); } }

  return [
    // 0 薄暮：街なかの狭いプール。住宅とビルが岸のすぐ奥まで迫る。スタンドはガラス張りの四角い建物で、西日を背中に隠す
    { sea: [0x204c56, 0x3f7a7c], roof: V3(160, 25, 74), seat: { n: 6, w: 148 },
      far: function (M) { M.hz = 0.62; for (var i = 0; i < 46; i++) { var a = (-178 + 178 * i / 46) * Math.PI / 180, r = 640 + 90 * hs(i, 1), h = 26 + 62 * Math.pow(hs(i, 2), 2.2); M.box(r * Math.cos(a), -1, r * Math.sin(a), 26 + 22 * hs(i, 3), h, 20, WALLS[i % 8], 2, -a + Math.PI / 2); } M.hz = 0.45; var n0 = M.cnt(); M.cyl(560, 0, -210, 8, 1.2, 150, 4, 0xd85a3a); M.cyl(560, 62, -210, 11, 11, 6, 12, 0xeef0f1); M.cyl(560, 100, -210, 6, 6, 4, 10, 0xeef0f1); M.tag(n0, 18, function (x, y) { return [y * 0.05, 2]; }); },   // 電波塔。夜は、光の濃淡が根元から上へ上っていく
      near: function (M) {
        bank(M, 0x8f979b, 0x7d827f, true, 2.4); quay(M, 0x8b9093, 700);
        M.box(-7, 1.4, -101.2, 586, 1.1, 0.4, 0x5f7f98); if (M.q) for (var t = -290; t < 285; t += 13) tree(M, t + 3 * hs(t, 1), -106, 2, 6.5 + hs(t, 2), 0x4e7343, t + 300, 'icho'); else M.trees(-300, -106, 285, -106, 2, 6.5, 0x4e7343, 1);
        houses(M, -330, 330, -122, -114, 15, 3); town(M, -360, 380, -168, -140, 26, 10, 34, 5); town(M, -420, 440, -235, -205, 34, 18, 62, 8);
        for (var i = 0; i < 6; i++) { M.box(305 + 8 * hs(i, 2), 2, -80 + i * 28, 15, 9 + 16 * hs(i, 4), 20, WALLS[(i * 3) % 8], 2); M.box(345, 2, -70 + i * 34, 18, 20 + 28 * hs(i, 6), 22, WALLS[(i * 5 + 1) % 8], 2); M.box(-322, 2, -85 + i * 30, 15, 8 + 12 * hs(i, 8), 20, WALLS[(i * 7 + 2) % 8], 2); }
        for (i = 0; i <= 23; i++) M.box(-345 + i * 30, 2, -186, 2.2, 8.5, 3, 0xa3a9ab); M.box(0, 10.5, -186, 720, 1.8, 9, 0xb8bdbf); M.box(0, 12.3, -181.8, 720, 1, 0.3, 0xcfd3d4);   // 高架
        for (i = 0; i < 6; i++) { M.box(-60 + i * 20.6, 12.4, -186, 20, 3.4, 3, 0xe4e7e8); M.box(-60 + i * 20.6, 13.2, -184.4, 19, 0.7, 0.1, 0xe07b2c); M.box(-60 + i * 20.6, 14.2, -184.4, 18, 0.9, 0.1, 0x2b3a44); }   // 電車
      },
      stand: function (M) {
        tiers(M, 6, 150, 0x8fa0ab, 0x6b7c88, 0xf0c24a); M.box(0, 0, 118, 312, 28, 22, 0xb5c2ca, 2, 0, 0x7f8a90); M.box(0, 25, 96, 316, 1.6, 44, 0xe9edf0); M.box(0, 24.2, 74.2, 316, 2.6, 0.5, 0x2f6f9f);
        [-157, 157].forEach(function (x) { M.box(x, 0, 101, 7, 25, 50, 0x9fb2bd, 2); }); cols(M, 150, 50, 107, 25, 0.8, 0xe4e8ea); M.box(-40, 28, 118, 34, 9, 14, 0xdde3e6, 2, 0, 0x7f8a90); M.box(185, 0, 104, 44, 14, 36, 0xcfc7ba, 2, 0, 0x8a8f92);
        // 夜：段は夕暮れの空の色（藍→紫→紅→橙）、屋根のふちに白い光の粒が走る
        rims(M, 150, [0x3a4cff, 0x6a48f0, 0xa848e0, 0xe8509c, 0xff6a5a, 0xff9a3c], 2, 0.03, 0.9); line(M, [[-160.7, 0.5, 74], [-160.7, 27.2, 73.7], [160.7, 27.2, 73.7], [160.7, 0.5, 74]], 0.5, 0xfff0d8, 1, 0.42); line(M, [[-158, 24, 73.7], [158, 24, 73.7]], 0.4, 0xff9a4a, 2, 0.05);
      } },

    // 1 早瀬：川の土手。1マークの先に赤い鉄橋、向こうは芝の土手と桜並木と瓦屋根の町。スタンドは屋根のない低い段だけ
    { sea: [0x2c4f49, 0x55795f], roof: V3(170, 9.6, 95), seat: { n: 4, w: 168 },
      far: function (M) { M.hz = 0.66; M.range({ a0: -200, a1: 20, r0: 640, r1: 800, H: 26, rg: 0.5, lo: 0x5f8257, hi: 0x4d7050, sd: 3, hz: 0.66, pk: [[-140, 46, 16], [-40, 40, 14]] }); },
      near: function (M) {
        levee(M, -99, 15, 6.5, -700, 700, 0x6d9448, 0xb7ac93); M.ground(-700, -450, 700, -123, 1.5, 0x7a9858); quay(M, 0x7a9558, 700); M.trees(-700, -300, 700, -300, 1, 13, 0x55784a, 4);
        var n0 = M.cnt(); for (var x = -330, i = 0; x < 340; x += 15 + 4 * hs(i, 1), i++) tree(M, x, -121 - 3 * hs(i, 3), 6, 9 + 2.5 * hs(i, 2), 0xeab4c4, i, 'saku'); M.lit(n0, sakuLit(M));   // 桜。夜はライトアップ
        houses(M, -420, 440, -165, -138, 14, 21); houses(M, -420, 440, -200, -176, 15, 33); M.cyl(-190, 1, -190, 1.4, 1.1, 30, 8, 0xb9b0a4);
        // 鉄橋：川を横切る。x＝345、橋脚と三角の骨組み
        for (i = 0; i < 5; i++) { var z0 = -178 + i * 64, z1 = z0 + 64, X = 345, R = 0xc2412c; M.box(X, -1, z0, 5, 10, 5, 0xa9a79f); [-5, 5].forEach(function (s) { M.bar([X + s, 9.5, z0], [X + s, 9.5, z1], 1.3, R); M.bar([X + s, 23, z0 + 9], [X + s, 23, z1 - 9], 1.1, R); M.bar([X + s, 9.5, z0], [X + s, 23, z0 + 9], 1, R); M.bar([X + s, 23, z1 - 9], [X + s, 9.5, z1], 1, R); for (var j = 0; j < 4; j++) { var a = z0 + 9 + j * 11.5; M.bar([X + s, 23, a], [X + s, 9.5, a + 5.75], 0.55, R); M.bar([X + s, 9.5, a + 5.75], [X + s, 23, a + 11.5], 0.55, R); } }); M.box(X, 9.2, (z0 + z1) / 2, 9, 0.8, 64, 0x6b6f70); }
        M.trees(-420, -98, -420, 80, 0, 7, 0x8aa05a, 9); M.box(-430, -1, -10, 16, 2.2, 190, 0x9aa37a);   // 上流の中州とアシ
      },
      stand: function (M) {
        tiers(M, 4, 170, 0xb8b2a4, 0x9b9587, 0x6f9c4e); M.box(0, 0, 100, 360, 8.8, 14, 0x8fae62, 4, 0, 0xb7ac93);
        for (var i = -5; i <= 5; i++) { var x = i * 30; if (!i) continue; M.cyl(x, 12.4, 102, 6, 0.1, 3.2, 4, i % 2 ? 0xf2f4f4 : 0x4f8fc0); [[-4, -4], [4, -4], [4, 4], [-4, 4]].forEach(function (q) { M.bar([x + q[0], 8.8, 102 + q[1]], [x + q[0], 12.5, 102 + q[1]], 0.2, 0xd6dadc); }); }   // 売店のテント
        M.box(12, 8.8, 104, 22, 10, 9, 0xe6e2d6, 2, 0, 0x7d868a); M.box(12, 18.8, 103, 12, 3.4, 7, 0x4a6a7c, 2, 0, 0xd8dcde); var n0 = M.cnt(); poles(M, 170); for (x = -160, i = 50; x < 170; x += 27, i++) if (Math.abs(x - 12) > 18) tree(M, x, 118 + 6 * hs(i, 2), 0.7, 10, 0xeab4c4, i, 'saku'); M.lit(n0, sakuLit(M));
        // 夜：段は若草から桜色、柱と柱の間に提灯の列
        rims(M, 170, [0x58c86a, 0x9ad07a, 0xf0a8c0, 0xff86b0], 0, 0.05, 1.1); n0 = M.cnt(); for (i = -5; i < 5; i++) for (var j = 0; j < 7; j++) { var u = (j + 0.5) / 7; M.cyl((i + u) * 42, 15.2 - 9.6 * u * (1 - u), 74.2, 0.62, 0.62, 1.7, 6, j % 2 ? 0xffb4c4 : 0xff5a3c); } glow(M, n0, 3, function (x) { return Math.round(x / 6) * 1.7; });
      } },

    // 2 落陽：西に開けた海。防波堤の赤い灯台と沖の島、貨物船。夕日は向こう正面の海へ沈む。スタンドは白い帆のテント屋根とヤシ並木
    { beams: [[80, 14.2, -112, 1, 0], [80, 14.2, -112, 1, Math.PI], [330, 22.4, -28, 1, 1.9], [330, 22.4, -28, 1, 1.9 + Math.PI], [-180, 20, -640, 2], [-120, 28, -640, 2], [590, 26, -205, 2], [590, 26, -160, 2]],   // 灯台の回る光（2方向）と、沖の2隻の船のサーチライト（search_light.js）
      sea: [0x0f4a72, 0x2c86a0], roof: V3(200, 18.5, 74), seat: { n: 6, w: 193 },
      far: function (M) {
        M.range({ a0: -152, a1: -112, r0: 700, r1: 800, rg: 0.35, lo: 0x4f7a55, hi: 0x5d8a5f, sd: 5, hz: 0.52, ev: 0.6, pk: [[-138, 46, 7], [-125, 28, 8]] }); M.range({ a0: -66, a1: -44, r0: 720, r1: 800, rg: 0.35, lo: 0x4f7a55, hi: 0x5d8a5f, sd: 8, hz: 0.62, ev: 0.6, pk: [[-55, 34, 6]] }); M.range({ a0: 2, a1: 62, r0: 700, r1: 820, rg: 0.5, lo: 0x5d8259, hi: 0x55775a, sd: 12, hz: 0.50, ev: 0.6, pk: [[34, 66, 16]] });
        M.hz = 0.36; M.box(-150, -1, -640, 92, 9, 14, 0x9a2f2a); M.box(-150, 8, -640, 88, 1, 13, 0x6c7376); for (var i = 0; i < 7; i++) M.box(-176 + i * 11, 9, -640, 10, 5 + 4 * hs(i, 3), 12, [0x3b6ea5, 0xc9772f, 0x5d8f5b, 0xb8bdc0][i % 4]); M.box(-112, 9, -640, 11, 17, 12, 0xf1f1ec, 2); M.cyl(-111, 26, -640, 2.6, 2.2, 6, 8, 0xd06a2a); var n0 = M.cnt(); M.bar([-196, 10, -632], [-150, 27, -632], 0.9, 0xb8bdc0); M.bar([-150, 27, -632], [-111, 32, -632], 0.9, 0xb8bdc0); M.bar([-111, 32, -632], [-104, 10, -632], 0.9, 0xb8bdc0); M.tag(n0, 18, function () { return [0, 1]; });   // 貨物船（夜は船首から船尾へ渡した飾りの明かり）
        M.hz = 0.3; M.box(590, -1, -190, 14, 11, 96, 0x2f4f77); M.box(590, 10, -190, 13, 1, 92, 0x7a4038); M.box(590, 11, -160, 12, 15, 10, 0xf1f1ec, 2); for (i = 0; i < 4; i++) M.bar([590, 11, -232 + i * 17], [590, 25, -232 + i * 17], 1.4, 0xe0c04a);   // もう1隻、1Mの先
      },
      near: function (M) {
        quay(M, 0xd8c9a0, 700); var i, x;
        for (i = 0; i < 2; i++) { x = i ? 175 : -205; var W = i ? 200 : 190; M.box(x, -1.5, -112, W, 3.7, 9, 0xaaa89f, 0, 0, 0xc4c1b6); for (var j = 0; j < W / 4.2; j++) M.cyl(x - W / 2 + 2 + j * 4.2, -1.5, -118 - 2 * hs(j, i), 2.1, 0.7, 2.9 + 1.2 * hs(j, i + 5), 4, 0x9a9a92); }   // 防波堤と消波ブロック
        [[80, -112, 1, 0xd5322b], [330, -28, 1.7, 0xd5322b]].forEach(function (q) { var x = q[0], z = q[1], k = q[2], R = q[3], n0 = M.cnt(); M.cyl(x, 2.2, z, 3 * k, 2.7 * k, 1.4 * k, 14, 0xd4d1c6); M.cyl(x, 2.2 + 1.2 * k, z, 1.8 * k, 1.55 * k, 4 * k, 14, R); M.cyl(x, 2.2 + 5.2 * k, z, 1.55 * k, 1.45 * k, 2 * k, 14, 0xf0f0ea); M.cyl(x, 2.2 + 7.2 * k, z, 1.45 * k, 1.3 * k, 3.5 * k, 14, R); M.cyl(x, 2.2 + 10.7 * k, z, 2 * k, 2 * k, 0.4 * k, 14, 0xf0f0ea); M.cyl(x, 2.2 + 11.1 * k, z, k, k, 1.7 * k, 10, 0xfff0b0, 5); M.cyl(x, 2.2 + 12.8 * k, z, 1.3 * k, 0.2, 1.1 * k, 10, R); M.lit(n0, 0.8, true); });
        M.cyl(-113, 2.2, -112, 1.6, 1.2, 8, 14, 0xf2f2ec); M.cyl(-113, 10.2, -112, 0.9, 0.9, 1.4, 10, 0xc8ffd0, 5);
        M.box(330, -1.5, 22, 10, 3.7, 118, 0xaaa89f, 0, 0, 0xc4c1b6); for (j = 0; j < 27; j++) M.cyl(323.5 - 1.5 * hs(j, 8), -1.5, -34 + j * 4.2, 2.1, 0.7, 2.9 + 1.2 * hs(j, 9), 4, 0x9a9a92);
        // ヨットの数は季節で変わる（夏は多く、冬は1艘）
        [[-40, -210, 0.3], [30, -260, -0.4], [190, -170, 0.8], [-280, -240, 0.1], [120, -230, 0.5], [-130, -180, -0.2], [250, -250, 0.2], [-90, -290, 0.6]].slice(0, M.q ? M.q.by([1, 1, 2, 4, 5, 6, 8, 8, 5, 4, 2, 1]) : 4).forEach(function (b) { var X = b[0], Z = b[1], c = Math.cos(b[2]), s = Math.sin(b[2]); M.box(X, -0.3, Z, 7, 1.3, 2, 0xf4f4f2, 0, b[2]); M.bar([X, 1, Z], [X, 11, Z], 0.16, 0xdddddd); M.quad([X, 1.8, Z], [X + 4 * c, 1.8, Z - 4 * s], [X, 10.6, Z], [X, 10.6, Z], SCNV.rgb(0xffffff), 0); M.quad([X, 2, Z], [X - 3 * c, 2, Z + 3 * s], [X, 9, Z], [X, 9, Z], SCNV.rgb(0xf0a040), 0); });   // ヨット
        for (x = -330; x <= 340; x += 23) palm(M, x + 4 * hs(x, 1), Math.abs(x) < 212 ? 133 : 80 + 8 * hs(x, 2), 0.7, Math.abs(x) < 212 ? 23 : 10 + 3 * hs(x, 3), x + 400);
      },
      stand: function (M) {
        tiers(M, 6, 195, 0x4aa3b8, 0xe4eef0, 0xffffff); M.box(0, 0, 112, 392, 14, 8, 0xf0ede4, 2, 0, 0xd9d6cc);
        for (var i = 0; i < 8; i++) { var x = -171.5 + i * 49, w = SCNV.rgb(0xf7f8f6), g = SCNV.rgb(0xe3e8ea), T = [x, 32, 97]; M.bar([x, 13, 97], [x, 34, 97], 0.7, 0xdfe5e8);
          var P = [[x - 24.5, 21, 74], [x, 17.5, 72], [x + 24.5, 21, 74], [x + 24.5, 19, 118], [x, 16.5, 120], [x - 24.5, 19, 118]]; for (var j = 0; j < 6; j++) { var a = P[j], b = P[(j + 1) % 6], m = [(a[0] + b[0]) / 2 * 0.5 + T[0] * 0.5, (a[1] + b[1]) / 4 + T[1] / 2 - 3.2, (a[2] + b[2]) / 4 + T[2] / 2], a2 = a.map(function (q, k) { return (q + T[k]) / 2 - (k === 1 ? 3 : 0); }), b2 = b.map(function (q, k) { return (q + T[k]) / 2 - (k === 1 ? 3 : 0); }); M.quad(a, b, b2, a2, j % 2 ? w : g, 7); M.quad(a2, b2, T, T, j % 2 ? w : g, 7);
            var n0 = M.cnt(), U = function (p) { return [p[0], p[1] + 0.35, p[2] - 0.25]; }, WH = 0xf4f6f4; if (j < 2) M.bar(U(a), U(b), 0.6, WH); if (j < 3) { M.bar(U(a), U(a2), 0.45, WH); M.bar(U(a2), U(T), 0.45, WH); } M.tag(n0, 13.25, function (x, y) { return [x / 130 + y * 0.03, x * 0.9 + y * 2]; }); }   // 帆のふちと稜線。夜だけ七色の光が流れる（13.25＝昼は描かない。帆の上に暗い線が出るため）
         
          M.bar([x - 24.5, 0.5, 74], [x - 24.5, 21, 74], 0.45, 0xdfe5e8); M.bar([x - 24.5, 13, 118], [x - 24.5, 19, 118], 0.45, 0xdfe5e8); } M.bar([196, 0.5, 74], [196, 21, 74], 0.45, 0xdfe5e8);
        // 夜だけの明かり：客席の段のふちに海の色の波、柱に金色の光がのぼる
        for (i = 0; i < 6; i++) { n0 = M.cnt(); var y = 2.2 * i + 1.8, z = 74.8 + 5 * i; M.quad([-195, y, z], [195, y, z], [195, y + 0.42, z], [-195, y + 0.42, z], SCNV.rgb([0x1f7dff, 0x1f9dff, 0x22bdf5, 0x2ad6e0, 0x4be6d0, 0x8af0dc][i]), 0); M.tag(n0, 20, function (x) { return [x * 0.075 + i * 0.8, 0]; }); }
        n0 = M.cnt(); for (i = 0; i < 9; i++) { x = -196 + i * 49; M.bar([x, 0.5, 73.7], [x, 20.6, 73.7], 0.42, 0xffc860); if (i < 8) M.bar([x + 24.5, 13.2, 96.5], [x + 24.5, 33.6, 96.5], 0.5, 0xffc860); } M.tag(n0, 20, function (x, y) { return [y * 0.35 + x * 0.05, 0]; });
      } },

    // 3 潮騒：川と海が出合う港（造船所）。赤白のクレーン、タンクと煙突、奥に白い斜張橋。スタンドは工場のようなのこぎり屋根
    { beams: [[-142, 4, -126], [-18, 4, -126], [112, 4, -126], [190, 4, -126]],   // 夜のサーチライトの置き場所（search_light.js）
      sea: [0x1f4650, 0x4b7a78], roof: V3(196, 19.5, 74), seat: { n: 6, w: 190 },
      far: function (M) {
        M.range({ a0: -190, a1: -130, r0: 660, r1: 800, H: 20, rg: 0.5, lo: 0x5f7f62, hi: 0x5a7560, sd: 6, hz: 0.68, pk: [[-160, 48, 14]] }); M.hz = 0.48; var W = 0xeef1f2, y = 24;   // 斜張橋
        M.hz = 0.30; var n0 = M.cnt(); M.box(600, y, -120, 10, 3.2, 1000, 0xd5dadd); [-250, 20].forEach(function (z) { M.bar([594, -1, z - 1], [600, 122, z], 6, W); M.bar([606, -1, z + 1], [600, 122, z], 6, W); for (var i = 1; i <= 8; i++) { M.bar([600, 118 - i * 4, z], [600, y + 2, z + i * 16], 0.9, W); M.bar([600, 118 - i * 4, z], [600, y + 2, z - i * 16], 0.9, W); } }); M.tag(n0, 13, function (x, y, z) { return [z / 270, y]; });   // 夜は七色のイルミネーション（色は橋の向きに流れ、明るさは上へ流れる）
        for (var i = 0; i < 6; i++) M.box(-300 - i * 45, -1, -600 + i * 30, 5, 26, 6, 0xc9ced1);
      },
      near: function (M) {
        var i, x, R = 0xd4472f, W = 0xeef0ee; bank(M, 0x7e878a, 0x8b8d87, false, 2.6); quay(M, 0x83888a, 700); M.box(-330, -1, -120, 60, 3.6, 40, 0x7e878a);
        [-190, -95, 60, 165, 215].forEach(function (x, n) { var z = -112, Y = 34; [[-9, -8], [9, -8], [-9, 8], [9, 8]].forEach(function (q) { for (var j = 0; j < 4; j++) M.bar([x + q[0], 2.5 + j * Y / 4, z + q[1]], [x + q[0], 2.5 + (j + 1) * Y / 4, z + q[1]], 1.5, j % 2 ? W : R); }); [-9, 9].forEach(function (s) { M.bar([x + s, 14, z - 8], [x + s, 14, z + 8], 1.2, R); M.bar([x + s, 14, z - 8], [x + s, 34, z + 8], 0.6, W); }); M.box(x, 33, z - 6, 6, 2.6, 58, n % 2 ? W : R); M.box(x, 33, z, 20, 2, 3, R); M.bar([x, 35, z + 4], [x, 52, z], 1.4, R); M.bar([x, 52, z], [x, 35, z + 15], 0.5, W); M.bar([x, 52, z], [x, 35, z - 30], 0.5, W); M.box(x, 35.4, z - 20, 10, 5, 9, W); });   // 岸壁のクレーン
        for (i = 0; i < 64; i++) { var c = [0x3b6ea5, 0xc05a34, 0x4f8d62, 0xb9bec1, 0xd1a33a, 0x7a4a6c][Math.floor(hs(i, 7) * 6)]; x = -250 + (i % 32) * 13; if (hs(i, 9) < 0.8) M.box(x, 2.5 + Math.floor(i / 32) * 2.7, -138 - 3 * (i % 2), 12.2, 2.6, 6, c, 6); }   // コンテナ
        [[178, 13, 15], [210, 13, 15], [242, 13, 15], [274, 10, 20]].forEach(function (t, i) { M.cyl(t[0], 2.5, -152, t[1], t[1], t[2], 20, i % 2 ? 0xe6e6e0 : 0xcfd6d2); M.cyl(t[0], 2.5 + t[2], -152, t[1], 1, 2.2, 20, 0xdcdeda); });
        [[132, 74], [146, 60]].forEach(function (t) { for (i = 0; i < 6; i++) M.cyl(t[0], 2 + i * t[1] / 6, -205, 3.4 - i * 0.28, 3.4 - (i + 1) * 0.28, t[1] / 6, 12, i > 2 && i % 2 ? R : W); }); town(M, -60, 330, -230, -200, 42, 12, 26, 41, [0x9aa5a8, 0xb5b3a8, 0x84939a, 0xa7a08f]); town(M, -360, -70, -215, -190, 48, 9, 17, 44, [0x9aa5a8, 0xb5b3a8, 0x84939a]); if (M.q) for (x = -285, i = 0; x < -205; x += 11, i++) tree(M, x, -108 - 4 * hs(i, 2), 2.5, 9 + 2 * hs(i, 3), 0x4f7a49, i + 20); if (M.q) for (x = 80, i = 40; x < 160; x += 11, i++) tree(M, x, -108 - 3 * hs(i, 2), 2.5, 8 + 2 * hs(i, 3), 0x4f7a49, i);   // 港の緑地（季節があるときだけ）
        M.box(330, -1, -60, 26, 7, 92, 0x33586f); M.box(330, 6, -92, 16, 12, 14, 0xeeeeea, 2); M.box(330, 6, -50, 20, 3.4, 60, 0xb1512f, 6); M.box(420, -1, 20, 12, 3.6, 260, 0x8d918f);   // 泊まっている船
      },
      stand: function (M) {
        tiers(M, 6, 192, 0x7f8c90, 0x5d696e, 0xe0a030); M.box(0, 0, 114, 394, 19, 12, 0x5b7f86, 6, 0, 0x6c7376); for (var i = 0; i < 9; i++) { var x = -196 + i * 43.5, g = SCNV.rgb(0x6f8f95), h = SCNV.rgb(0xb7c9d0), r = SCNV.rgb(0x4f6f76), a = 72.5, b = 121; M.quad([x, 20, b], [x + 43.5, 27, b], [x + 43.5, 27, a], [x, 20, a], g, 6); M.quad([x + 43.5, 20, a], [x + 43.5, 27, a], [x + 43.5, 27, b], [x + 43.5, 20, b], h, 2); M.quad([x, 19, a], [x + 43.5, 19, a], [x + 43.5, 27, a], [x, 20, a], r, 6); M.bar([x, 0.5, 74], [x, 20, 74], 0.7, 0xe0a030); M.bar([x, 13, 104], [x, 20, 104], 0.7, 0xe0a030); M.bar([x, 14, 74], [x + 7, 19.4, 74], 0.4, 0xe0a030); M.bar([x + 43.5, 14, 74], [x + 36.5, 19.4, 74], 0.4, 0xe0a030); } M.bar([196, 0.5, 74], [196, 20, 74], 0.7, 0xe0a030); M.bar([-196, 19.6, 73], [196, 19.6, 73], 0.8, 0xe0a030);
        [-120, 40, 150].forEach(function (x) { M.cyl(x, 19, 117, 1.6, 1.6, 14, 10, 0xb9c2c5); });
        // 夜：のこぎり屋根の線に橙の作業灯の粒が走り、段は港の青緑、柱は赤
        var P = [[-196, 20, 72.1]]; for (i = 0; i < 9; i++) { x = -196 + i * 43.5; P.push([x + 43.5, 27, 72.1], [x + 43.5, 20, 72.1]); } line(M, P, 0.6, 0xffa030, 1, 0.38); rims(M, 192, [0x14b8a0, 0x14b8a0, 0x1cc8b0, 0x1cc8b0, 0x40dcc0, 0x40dcc0], 0, 0.04, 0.5); posts(M, row(-196, 196, 43.5), 73.4, 0.5, 18.8, 0.5, 0xff4a30, 2);
      } },

    // 4 疾風：雪をかぶった山のふもと。大きな山が向こう正面にそびえ、枯れ色の畑と防風林。スタンドは雪国風の大きな三角屋根（夜は屋根と木組みを照らし、軒の線に金色の光が流れる。雪の月は山にゲレンデの明かり）
    { sea: [0x21505c, 0x44808a], roof: V3(190, 15, 74), seat: { n: 6, w: 184 },
      far: function (M) { M.range({ a0: -215, a1: 50, r0: 640, r1: 830, H: 62, rg: 0.62, lo: 0x5b6b52, hi: 0x7a7f86, sd: 2, hz: 0.30, top: 150, snow: 78, snowM: [14, 14, 40, 72, 105, 150, 0, 0, 0, 160, 105, 30], ski: [[-103, 1.3, 2], [-93, -1.2, 1.8], [-63, 1.3, 2]], ev: 0.4, pk: [[-128, 168, 19], [-98, 205, 17], [-66, 176, 18], [-30, 190, 17], [4, 158, 18], [-165, 150, 18], [-196, 120, 14]] }); M.range({ a0: -200, a1: 40, r0: 560, r1: 640, H: 30, rg: 0.6, lo: 0x6b7550, hi: 0x5d6a4c, sd: 9, hz: 0.24, top: 60, pk: [[-150, 46, 14], [-50, 42, 16]] }); },
      near: function (M) {
        // 田畑と草地の色は季節で変わる：春は土と若草、夏は青田、秋は稲穂から刈り跡
        var q = M.q, F = q && q.by([0, 0, [0x86724e, 0x9a8a56, 0x7c6a48], [0x86724e, 0x95a857, 0x7c6a48], [0x8fae5e, 0x9dbb5c, 0x7c8a50], [0x7fae4c, 0x8ab552, 0x6d9a48], [0x6a9f42, 0x79a84a, 0x5f8f42], [0x79a545, 0x8fae4c, 0x5f8f42], [0xd2b04a, 0xdcbc58, 0x8f9a4c], [0xc9ab5c, 0xb59a62, 0x8a7650], 0, 0]), LD = q ? q.by([0xa89262, 0xa89262, 0xa2985f, 0x96a45c, 0x8aa656, 0x83a352, 0x7a9a4c, 0x7a9a4c, 0x8a9c54, 0x9c9858, 0xab9560, 0xa89262]) : 0xa89262; F = F || [0x8f8a4a, 0xc2ab72, 0x7c6a48];
        bank(M, 0x8d8f86, LD, true, 1.6); quay(M, q ? LD : 0xa79a72, 700); var i, x, z;
        for (i = 0; i < 9; i++) M.ground(-520 + i * 120, -190 - 40 * (i % 3), -420 + i * 120, -150 - 30 * (i % 2), 1.55 + i * 0.012, F[i % 3]);
        for (x = -340, i = 0; x < 360; x += 9.5, i++) cedar(M, x + 3 * hs(i, 1), -116 - 4 * hs(i, 2), 1.4, 13 + 5 * hs(i, 3), 0x3f5a3c, i);   // 防風林
        for (z = -90, i = 90; z < 80; z += 10, i++) { cedar(M, 300 + 4 * hs(i, 2), z, 1.4, 13 + 5 * hs(i, 3), 0x3f5a3c, i); cedar(M, -322 - 4 * hs(i, 4), z, 1.4, 13 + 5 * hs(i, 5), 0x3f5a3c, i); }
        houses(M, -300, 380, -215, -170, 46, 61, [0x7a3f34, 0x4b5560, 0x5a4a40]); M.trees(-700, -330, 700, -330, 1, 17, 0x5d6b48, 6); for (i = 0; i < 6; i++) { x = -260 + i * 110; M.bar([x, 1, -250], [x, 25, -250], 0.8, 0x8f979b); M.bar([x - 5, 20, -250], [x + 5, 20, -250], 0.5, 0x8f979b); M.bar([x - 4, 23, -250], [x + 4, 23, -250], 0.5, 0x8f979b); if (i) M.bar([x - 110, 19.8, -250], [x, 19.8, -250], 0.14, 0x4b5357); }
      },
      stand: function (M) {
        tiers(M, 6, 186, 0x9c7a55, 0x7a5c40, 0xe8dcc4, M.sn); M.box(0, 0, 113, 376, 16, 10, 0xd8ccb4, 2, 0, 0x6b4a3a);
        var n0 = M.cnt(); for (var i = 0; i < 5; i++) { var x = -152 + i * 76, w = 38, a = 71, b = 121, R = SCNV.rgb(0x8d3b2e), D = SCNV.rgb(0x7a3227), T = 35, L = 15.5; M.quad([x - w, L, b], [x, T, b], [x, T, a], [x - w, L, a], R, 6); M.quad([x, T, b], [x + w, L, b], [x + w, L, a], [x, T, a], D, 6); M.quad([x - w, L, a + 2.5], [x + w, L, a + 2.5], [x, T, a + 2.5], [x, T, a + 2.5], SCNV.rgb(0xe2d5bb), 0); M.bar([x, L, a + 2.2], [x, T, a + 2.2], 0.9, 0x5b4030); M.bar([x - w, L, a + 2.2], [x + w, L, a + 2.2], 1.1, 0x5b4030); M.bar([x - w / 2, L, a + 2.2], [x, T - 9, a + 2.2], 0.7, 0x5b4030); M.bar([x + w / 2, L, a + 2.2], [x, T - 9, a + 2.2], 0.7, 0x5b4030); [-1, 1].forEach(function (s) { var n1 = M.cnt(); M.bar([x + s * w, L + 0.3, a - 0.2], [x, T + 0.3, a - 0.2], 0.9, 0x5b4030); M.tag(n1, 19, function (X, y) { return [y - L + i * 5, 0]; }); }); M.bar([x - w, 0.5, 74], [x - w, L, 74], 1, 0x5b4030); M.bar([x, 0.5, 74], [x, L, 74], 0.8, 0x5b4030); } M.bar([190, 0.5, 74], [190, 15.5, 74], 1, 0x5b4030); M.lit(n0, 1, true); for (i = 0; i < 6; i++) M.cyl(-190 + i * 76, 15, 73.8, 0.2, 0.2, 7, 6, 0xaab2b8);
        // 夜：段は雪あかりの白と淡い青がまたたく
        rims(M, 186, [0x9cc8ff, 0xc0dcff, 0x9cc8ff, 0xc0dcff, 0x9cc8ff, 0xe4f0ff], 3, 0.22, 5.3);
      } },

    // 5 夕凪：港町の夜景。光る観覧車と高層ビル。スタンドは弓なりの屋根に光の帯
    { sea: [0x173f5c, 0x3a7492], roof: V3(205, 21, 74), seat: { n: 6, w: 199 },
      far: function (M) { M.hz = 0.42; for (var i = 0; i < 58; i++) { var a = (-172 + 186 * i / 58) * Math.PI / 180, k = Math.exp(-Math.pow((i / 58 - 0.36) / 0.13, 2)) + 0.7 * Math.exp(-Math.pow((i / 58 - 0.8) / 0.08, 2)), r = 600 + 130 * hs(i, 1), h = 22 + 34 * hs(i, 2) + 118 * k * (0.35 + 0.65 * hs(i, 4)), w = 18 + 16 * hs(i, 3); M.box(r * Math.cos(a), -1, r * Math.sin(a), w, h, 18, [0x9fb0bd, 0xc6ced3, 0x7f93a3, 0xb4b9bd, 0x8a9aa6][i % 5], 2, -a + Math.PI / 2); if (h > 95) M.box(r * Math.cos(a), h - 1, r * Math.sin(a), 1.2, 12, 1.2, 0xff5a4a, 5); } },
      near: function (M) {
        bank(M, 0x8b9599, 0x6d7a72, true, 2); quay(M, 0x7c878c, 700); var i, x, X = 262, Z = -138, R = 34, Y = 41;   // 観覧車
        for (i = 0; i < 28; i++) { var a = i / 28 * 2 * Math.PI, b = (i + 1) / 28 * 2 * Math.PI, n = M.cnt(); [-2.4, 2.4].forEach(function (s) { M.bar([X + R * Math.cos(a), Y + R * Math.sin(a), Z + s], [X + R * Math.cos(b), Y + R * Math.sin(b), Z + s], 0.7, i % 2 ? 0x7fe0ff : 0xff8fd0, 5); });
          M.tag(n, 11, function (x, y) { var t = Math.atan2(y - Y, x - X); return [t + 2 * Math.PI * Math.round((a - t) / 2 / Math.PI), Math.hypot(x - X, y - Y)]; }); if (i % 2) { n = M.cnt(); M.bar([X, Y, Z], [X + R * Math.cos(a), Y + R * Math.sin(a), Z], 0.32, 0xe8eef2, 5); M.tag(n, 11, function (x, y) { return [a, Math.hypot(x - X, y - Y)]; }); n = M.cnt(); M.box(X + (R + 2.4) * Math.cos(a), Y + (R + 2.4) * Math.sin(a) - 1.8, Z, 2.8, 3, 2.8, [0xf06a5a, 0xf5c04a, 0x62c27a, 0x5aa0e8][(i >> 1) % 4]); M.tag(n, 10, function () { return [a, R + 2.4]; }); } }   // 輪と軸は回り、かごは立ったまま運ばれる
        [[-13, -5], [13, -5], [-13, 5], [13, 5]].forEach(function (q) { M.bar([X + q[0], 2, Z + q[1]], [X, Y, Z + q[1] * 0.6], 1.3, 0xe6ebee); }); M.cyl(X, Y - 3, Z, 3, 3, 6, 12, 0xffe08a, 5);
        town(M, -350, 205, -150, -124, 30, 14, 46, 71, [0xb8c0c4, 0xc9b9a8, 0x9fb0ba, 0xd6d2c8]); town(M, 318, 420, -150, -124, 30, 12, 40, 75, [0xb8c0c4, 0xc9b9a8, 0x9fb0ba]); town(M, -400, 420, -240, -200, 36, 30, 82, 78, [0x93a3ae, 0xb4bcc0, 0x7d909e]);
        for (x = -285, i = 0; x < 285; x += 19, i++) { tree(M, x, -107, 1.9, 7, 0x4f7a49, i, 'icho'); M.bar([x + 9, 1.9, -103], [x + 9, 7, -103], 0.2, 0x59636a); M.box(x + 9, 7, -103, 0.9, 0.7, 0.9, 0xffe2a0, 5); }
        for (i = 0; i < 6; i++) { M.box(312, 2, -80 + i * 28, 18, 14 + 26 * hs(i, 4), 22, [0xb8c0c4, 0xc9b9a8][i % 2], 2); M.box(-326, 2, -80 + i * 28, 18, 10 + 18 * hs(i, 8), 22, [0xb8c0c4, 0x9fb0ba][i % 2], 2); }
      },
      stand: function (M) {
        tiers(M, 6, 201, 0x46586a, 0x35434f, 0x3fc4e8); M.box(0, 0, 116, 412, 20, 14, 0x4d6274, 2, 0, 0x5d6a74); var n = 24, i; function Y(x) { return 21 + 13 * Math.cos(x / 205 * Math.PI / 2); }
        for (i = 0; i < n; i++) { var a = -206 + 412 * i / n, b = -206 + 412 * (i + 1) / n, w = SCNV.rgb(0xe3eaee), f = SCNV.rgb(0x3b4c5a); M.quad([a, Y(a) + 3, 124], [b, Y(b) + 3, 124], [b, Y(b), 70], [a, Y(a), 70], w, 0); M.quad([a, Y(a) + 1.6, 124], [b, Y(b) + 1.6, 124], [b, Y(b) - 1.4, 70], [a, Y(a) - 1.4, 70], f, 0); M.quad([a, Y(a) - 1.4, 69.9], [b, Y(b) - 1.4, 69.9], [b, Y(b), 69.9], [a, Y(a), 69.9], SCNV.rgb(0x46d0ff), 12, [Math.abs(a), 0, Math.abs(b), 0]); if (i % 4 === 0) { M.bar([a + 4, 13, 104], [a + 4, Y(a + 4) + 0.5, 100], 0.9, 0xdfe6ea); M.bar([a + 4, 15, 103], [a + 4, Y(a + 4) - 1, 80], 0.6, 0xdfe6ea); } }
        M.box(0, 14.6, 107.4, 380, 0.7, 0.3, 0xffb04a, 5); [-212, 212].forEach(function (x) { M.box(x, 0, 100, 12, 30, 20, 0x5a7084, 2); var n = M.cnt(); M.box(x, 30, 100, 12.4, 1, 20.4, 0x46d0ff, 12); M.tag(n, 12, function (x) { return [Math.abs(x), 0]; }); });
        // 夜：段は紫から青のネオン。真ん中から左右へ流れる（屋根の青い線と同じ向き）
        [0xff3cc8, 0xd848f0, 0xa050ff, 0x7060ff, 0x4880ff, 0x38b0ff].forEach(function (c, i) { [-1, 1].forEach(function (s) { line(M, [[0, 2.2 * i + 2, 74.75 + 5 * i], [s * 201, 2.2 * i + 2, 74.75 + 5 * i]], 0.42, c, 0, 0.07, i * 6); }); });
      } },

    // 6 蒼天：見渡すかぎりの原っぱ。ゆるい丘と白い風車、気球。スタンドは前へ跳ね上がる青と白の翼の屋根
    { sea: [0x1c5566, 0x3f93a0], roof: V3(190, 25.5, 71), seat: { n: 6, w: 183 },
      far: function (M) {
        M.range({ a0: -205, a1: 60, r0: 560, r1: 720, H: 20, rg: 0.25, lo: 0x84a858, hi: 0x739a52, sd: 4, hz: 0.24, top: 45, grass: 1, pk: [[-150, 34, 20], [-85, 27, 22], [-30, 38, 18], [15, 30, 18]] }); M.range({ a0: -205, a1: 60, r0: 740, r1: 830, H: 34, rg: 0.5, lo: 0x7c9f78, hi: 0x708f78, sd: 14, hz: 0.66, top: 60, pk: [[-120, 50, 16], [-55, 56, 20]] });
        M.hz = 0.26; var n0 = M.cnt(); [[-158, 0.4], [-141, 1.1], [-121, 0.1], [-100, 0.8], [-77, 1.6], [-58, 0.3], [-37, 1.2], [-14, 0.7]].forEach(function (q, i) { var a = q[0] * Math.PI / 180, r = 590 + 40 * (i % 3), x = r * Math.cos(a), z = r * Math.sin(a), H = 74, y = 12, C = Math.cos(-a - Math.PI / 2), S = -Math.sin(-a - Math.PI / 2); M.cyl(x, 0, z, 2.2, 1.2, H + y, 8, 0xf6f8f9); M.cyl(x, H + y - 1.5, z, 2, 2, 3, 8, 0xeef1f3); for (var j = 0; j < 3; j++) { var b = q[1] + j * 2.094, L = 34; M.bar([x - 3 * Math.cos(a), H + y, z - 3 * Math.sin(a)], [x - 3 * Math.cos(a) + L * Math.cos(b) * C, H + y + L * Math.sin(b), z - 3 * Math.sin(a) + L * Math.cos(b) * S], 1.5, 0xf6f8f9); } }); M.lit(n0, 0.85, true);   // 風車。夜は下から照らす
      },
      near: function (M) {
        // 花畑：春は菜の花、夏はラベンダーとひまわり、秋はコスモス、冬は土
        bank(M, 0xa3aaa4, 0x7fa650, true, 1.2); quay(M, 0x86a85a, 700); var i, x, W = [0x8a7350, 0x9c8a5e, 0x7d6b4c], FL = M.q && M.q.by([W, W, [0xc9bd50, 0x9c8a5e, 0x8a7350], [0xe8d23c, 0x9dbb5c, 0xe8d23c], [0xd9c94a, 0x9dbb5c, 0x7f9fd8], [0x9dbb5c, 0x8fae4c, 0xa38ad0], [0xe6bc34, 0x79a84a, 0x9a80cc], [0xe6bc34, 0x79a84a, 0x6f9a48], [0xb5b45a, 0x8fae4c, 0xdc9ab8], [0xe08fb4, 0xb5a060, 0xecc4d6], [0xc9a0a8, 0xb5a060, 0x9c8a5e], W]) || [0xd9c94a, 0x9dbb5c, 0xc79bc4];
        for (i = 0; i < 7; i++) M.ground(-600 + i * 180, -330 + 25 * (i % 3), -470 + i * 180, -250 + 25 * (i % 3), 1.14 + i * 0.012, FL[i % 3]);   // 花畑
        [[-250, -150], [-120, -175], [30, -140], [190, -165], [300, -190], [-330, -190]].forEach(function (p, i) { tree(M, p[0], p[1], 1, 15, 0x5b9a45, i + 3); tree(M, p[0] + 9, p[1] - 5, 1, 11, 0x66a34c, i + 30); }); for (x = -420; x < 440; x += 6) M.bar([x, 1, -112], [x, 2.5, -112], 0.22, 0xf2efe6); M.bar([-420, 2.3, -112], [440, 2.3, -112], 0.16, 0xf2efe6); M.bar([-420, 1.7, -112], [440, 1.7, -112], 0.16, 0xf2efe6);   // 牧場の柵
        M.box(-60, 1, -205, 26, 9, 13, 0xb5442f, 6); M.gable(-60, 10, -205, 28, 7, 15, 0xe6e6e0, 0, 0, 0xb5442f); M.cyl(-38, 1, -208, 4, 4, 15, 12, 0xdfe2e2); M.cyl(-38, 16, -208, 4, 0.6, 3, 12, 0xb8bcbe);   // 牛舎とサイロ
        [[-130, 62, -190, 0xe8503a, 0xf6d04a], [55, 84, -205, 0x3f8fd8, 0xf4f6f7], [300, 58, -90, 0xf08a2c, 0xfff1d0], [-330, 70, -60, 0x5fae5a, 0xf6f2d8]].forEach(function (b, bi) { var r = 11, i, n0 = M.cnt(), P = [[0.18, -1.25], [0.62, -0.75], [0.95, -0.15], [0.98, 0.3], [0.7, 0.78], [0.02, 1.02]]; for (i = 0; i < 5; i++) M.cyl(b[0], b[1] + r * P[i][1], b[2], r * P[i][0], r * P[i + 1][0], r * (P[i + 1][1] - P[i][1]), 14, i % 2 ? b[4] : b[3]); M.tag(n0, 18, function (x, y) { return [bi * 1.7 + (y - b[1]) * 0.06, 0]; }); M.box(b[0], b[1] - r * 1.75, b[2], 2.4, 2, 2.4, 0x8a6a44); [-1, 1].forEach(function (s) { M.bar([b[0] + s, b[1] - r * 1.6, b[2]], [b[0] + s * 1.8, b[1] - r * 1.2, b[2]], 0.15, 0x555555); }); });   // 気球。夜はバーナーの火で、中からゆっくり光る
        for (i = 0; i < 9; i++) { tree(M, 312 + 30 * hs(i, 3), -90 + i * 20, 1, 9 + 4 * hs(i, 1), 0x5b9a45, i + 60); tree(M, -330 - 30 * hs(i, 5), -90 + i * 20, 1, 9 + 4 * hs(i, 7), 0x5b9a45, i + 80); }
      },
      stand: function (M) {
        tiers(M, 6, 185, 0x3f8fd0, 0xf0f3f5, 0xffffff); M.box(0, 0, 112, 372, 13.4, 7, 0xf3f5f5, 2, 0, 0xdfe5e8);
        for (var i = 0; i < 6; i++) { var a = -188 + i * 62.7 + 1.2, b = a + 60.3, w = SCNV.rgb(0xf7f9fa), u = SCNV.rgb(0x2f7fc4), m = (a + b) / 2; M.quad([a, 16.5, 122], [b, 16.5, 122], [b, 27, 69], [a, 27, 69], w, 0); M.quad([a, 15.4, 122], [b, 15.4, 122], [b, 25.6, 69], [a, 25.6, 69], u, 0); M.quad([a, 25.6, 68.9], [b, 25.6, 68.9], [b, 27, 68.9], [a, 27, 68.9], u, 0); [a + 9, b - 9].forEach(function (x) { M.bar([x, 0, 116], [x, 38, 108], 1.1, 0xf4f6f7); M.bar([x, 37.6, 108], [x, 26.4, 72], 0.3, 0xdde3e6); M.bar([x, 37.6, 108], [x, 21.5, 97], 0.3, 0xdde3e6); }); }
        // 夜：翼の前のふちは空色から白の波、つり柱は緑、段は花畑の色
        for (i = 0; i < 6; i++) { a = -188 + i * 62.7 + 1.2; line(M, [[a, 27, 68.6], [a + 60.3, 27, 68.6]], 0.5, 0xd8f0ff, 0, 0.05, i * 62.7); line(M, [[a, 25.6, 68.6], [a + 60.3, 25.6, 68.6]], 0.5, 0x2f9cff, 0, 0.05, i * 62.7 + 30); [a + 9, a + 51.3].forEach(function (x) { line(M, [[x, 29.5, 109.5], [x, 38, 107.3]], 1.2, 0x5af08c, 2, 0.2); line(M, [[x, 37.6, 107.8], [x, 27.2, 72]], 0.35, 0x5af08c, 0, 0.12, i * 9); }); }
        rims(M, 185, [0x4ad06a, 0x8ad84a, 0xf0dc40, 0xffa8d0, 0xb890ff, 0x70b8ff], 2, 0.04, 1.3);
      } },

    // 7 水鏡：山に囲まれた湖。向こうに富士のような独立峰、岸は深い森、水の中に朱の鳥居。スタンドは木の柱と大きな寄棟の屋根
    { sea: [0x12504f, 0x2f8a86], roof: V3(160, 14, 72), seat: { n: 4, w: 150 },
      far: function (M) { M.range({ a0: -115, a1: 60, r0: 700, r1: 850, H: 0, rg: 0.10, lo: 0x5f7f78, hi: 0x7f8fa3, rock: 0x6e6260, sd: 3, hz: 0.50, top: 190, snow: 142, snowM: [58, 54, 74, 108, 134, 178, 0, 0, 0, 200, 150, 100], ev: 0.75, pk: [[-27, 262, 27, 1]] }); M.range({ a0: -215, a1: 55, r0: 600, r1: 700, H: 40, rg: 0.62, lo: 0x3f6b48, hi: 0x4c7a55, sd: 11, hz: 0.34, ev: 0.35, top: 90, pk: [[-160, 92, 17], [-128, 60, 12], [-95, 78, 14], [-60, 58, 12], [28, 76, 16]] }); M.range({ a0: -215, a1: 55, r0: 500, r1: 580, H: 13, rg: 0.6, lo: 0x35603c, hi: 0x3f6f45, sd: 17, hz: 0.16, ev: 0.35, top: 40, pk: [[-150, 32, 12], [-30, 28, 12]] }); },
      near: function (M) {
        quay(M, 0x7a8a62, 330); var i, x, z, V = 0xd8442a;
        M.box(-260, -1, -150, 230, 2.2, 60, 0x6d6a55, 0, 0.12, 0x57763f); M.box(300, -1, -165, 210, 2.2, 60, 0x6d6a55, 0, -0.15, 0x57763f);   // 岬
        for (i = 0; i < 46; i++) { x = i < 24 ? -365 + i * 9.4 : 205 + (i - 24) * 9.4; z = -148 - 24 * hs(i, 2); cedar(M, x, z, 1, 14 + 9 * hs(i, 3), [0x2f5a37, 0x3a6a3d, 0x285034][i % 3], i); if (M.q && i % 2) tree(M, x + 4.5, z + 9, 1, 10 + 3 * hs(i, 6), 0x4f7f45, i + 300); }   // 季節があるときは、手前に広葉樹を混ぜる
        for (i = 0; i < 18; i++) cedar(M, 350 + 14 * hs(i, 5), -110 + i * 13, 0, 14 + 8 * hs(i, 7), 0x2f5a37, i + 90); M.box(358, -1, 0, 30, 2, 260, 0x6d6a55, 0, 0, 0x57763f);
        var TX = 105, n0 = M.cnt(); [[-7.5], [7.5]].forEach(function (s) { M.cyl(TX + s[0], -1, -128, 0.95, 0.75, 13.5, 12, V); M.cyl(TX + s[0], -1, -124, 0.45, 0.4, 6.5, 8, V); M.cyl(TX + s[0], -1, -132, 0.45, 0.4, 6.5, 8, V); M.bar([TX + s[0], 4.6, -132], [TX + s[0], 4.6, -124], 0.5, V); }); M.box(TX, 9, -128, 18.5, 0.9, 0.7, V); M.box(TX, 10, -128, 1.3, 2.2, 0.4, 0x2a2a2a); M.bar([TX - 12, 13.6, -128], [TX, 12.8, -128], 1.3, V); M.bar([TX, 12.8, -128], [TX + 12, 13.6, -128], 1.3, V); M.bar([TX - 12.6, 14.5, -128], [TX, 13.7, -128], 0.8, 0x33302e); M.bar([TX, 13.7, -128], [TX + 12.6, 14.5, -128], 0.8, 0x33302e); M.lit(n0, 1, true); M.refl = [n0, M.cnt()];   // 鳥居。夜は照らして、水面にも映す（night_refl.js）
        // 灯籠：左右の岬の水ぎわ、鳥居の両わきの水の中、1マークの奥の岸に並べる
        var R = M.refl2 = M.sub(); R.lamp = [];
        [[-260, -150, 115, 0.12, 30, 1, 1.2], [300, -165, 105, -0.15, 30, 1, 1.2]].forEach(function (b, s) { var C = Math.cos(b[3]), S = Math.sin(b[3]); for (var i = 0; i < 9; i++) { var X = (s ? -1 : 1) * (b[2] - 5 - i * 21), Z = b[4] - 3; toro(M, b[0] + X * C + Z * S, b[6], b[1] - X * S + Z * C, b[3], i + s * 20, R); } });
        for (i = 0; i < 8; i++) toro(M, 346, 1, -112 + i * 24, Math.PI / 2, i + 50, R);
        for (x = -125; x < 185; x += 25) if (Math.abs(x - TX) > 14) toro(M, x, 0.7, -121 - 4 * hs(x, 1), 0, x + 200, R);   // 鳥居の並びは、水の中の石の台の上に
        [[70, -210], [-90, -240], [110, -190]].forEach(function (b, i) { M.box(b[0], -0.3, b[1], 9, 1.1, 2.2, 0x7a5a3c, 0, i * 0.7); M.box(b[0], 0.8, b[1], 4, 2, 1.8, 0xd9cfb8, 0, i * 0.7, 0x7a5a3c); });
      },
      stand: function (M) {
        tiers(M, 4, 152, 0xa9845a, 0x8a6843, 0xd8c49a, M.sn); M.box(0, 0, 100, 310, 13, 10, 0xe8dcc2, 2, 0, 0x5a4634); var K = 0x4a5257;
        [-104, 0, 104].forEach(function (x, i) { var w = i === 1 ? 118 : 98; M.gable(x, 14, 91, w, i === 1 ? 14 : 9.5, 44, K, 0, i === 1 ? 24 : 20); M.box(x, 13, 91, w - 3, 1.1, 41, 0x6b4a30); if (i === 1) { M.box(0, 26, 91, 46, 3.4, 12, 0xe8dcc2, 2); M.gable(0, 29, 91, 62, 7, 22, K, 0, 13); M.box(0, 36, 91, 34, 0.9, 1.2, 0x33393d); M.box(-17, 36, 91, 1.4, 2.4, 1.4, 0xc9a640); M.box(17, 36, 91, 1.4, 2.4, 1.4, 0xc9a640); } else M.box(x, 23.3, 91, w - 41, 0.8, 1.2, 0x33393d); });
        cols(M, 150, 16.67, 74, 13.4, 0.85, 0x7a4f30); M.bar([-152, 11.6, 74], [152, 11.6, 74], 0.7, 0x7a4f30); poles(M, 150);
        for (var i = 0; i < 26; i++) cedar(M, -200 + i * 16, 128 + 12 * hs(i, 3), 0.7, 16 + 8 * hs(i, 2), 0x2f5a37, i + 200);
        // 夜：静かな湖の宿。軒に丸い灯りをつるし、段のふちは行灯の色でほとんど動かない
        rims(M, 152, [0xffb060, 0xffa850, 0xffa040, 0xff9838], 2, 0.03, 0.7); var n0 = M.cnt(); for (i = 0; i < 36; i++) M.cyl(-145.8 + i * 8.335, 9.3, 73.6, 0.7, 0.7, 1.5, 6, 0xffd08a); glow(M, n0, 3, function (x) { return Math.round(x / 8.335) * 2.1; });
      } },

    // 8 残照：城のある古い町と、夕焼けに重なる山なみ。グランプリの大舞台で、スタンドは2階建ての大きなスタジアム
    { sea: [0x1a4658, 0x3d7a86], roof: V3(222, 37, 82), seat: { n: 6, w: 209, up: [19.8, 19] },
      far: function (M) { M.range({ a0: -205, a1: 45, r0: 720, r1: 840, H: 58, rg: 0.55, lo: 0x5e7688, hi: 0x6a8094, sd: 21, hz: 0.62, top: 120, snowM: [58, 54, 76, 0, 0, 0, 0, 0, 0, 0, 0, 80], pk: [[-150, 96, 20], [-105, 84, 18], [-60, 112, 20], [-15, 90, 18]] }); M.range({ a0: -205, a1: 45, r0: 600, r1: 700, H: 30, rg: 0.55, lo: 0x4a6b50, hi: 0x557758, sd: 26, hz: 0.36, top: 70, ev: 0.2, pk: [[-170, 58, 16], [-128, 44, 14], [-32, 54, 15], [10, 60, 16]] }); },
      near: function (M) {
        bank(M, 0x9a948a, 0x7d8f62, true, 2); quay(M, 0x8f8f8a, 700); var i, x, W = 0xf3f1ea, G = 0x5a6a70, X = 372, Z = -72, n0 = M.cnt();
        M.quad([X - 62, 0, Z + 42], [X + 62, 0, Z + 42], [X + 44, 18, Z + 24], [X - 44, 18, Z + 24], SCNV.rgb(0x8f8b80), 2.0 * 0 + 6); M.quad([X + 62, 0, Z + 42], [X + 62, 0, Z - 42], [X + 44, 18, Z - 24], [X + 44, 18, Z + 24], SCNV.rgb(0x7f7b71), 6); M.quad([X - 62, 0, Z - 42], [X - 62, 0, Z + 42], [X - 44, 18, Z + 24], [X - 44, 18, Z - 24], SCNV.rgb(0x7f7b71), 6); M.ground(X - 44, Z - 24, X + 44, Z + 24, 18, 0x8c9470, 4);   // 石垣
        for (i = 0; i < 5; i++) { var w = 38 - i * 6.4, d = 27 - i * 4.4, y = 18 + i * 8; M.box(X, y, Z, w, 5.6, d, W, 0); M.box(X, y + 1.8, Z + d / 2 + 0.05, w - 5, 1.4, 0.1, 0x2b3034); M.gable(X, y + 5.4, Z, w + 6, i === 4 ? 6.5 : 3.6, d + 6, G, 0, i === 4 ? 2 : w * 0.24); if (i % 2 === 1) M.gable(X, y + 5.6, Z + d / 2, 10, 4.4, 5, G, Math.PI / 2, 0, W); } [-1, 1].forEach(function (s) { M.bar([X + s * 7, 62, Z], [X + s * 8, 65.4, Z], 0.9, 0xd8b03a); }); [-52, 48].forEach(function (s) { M.box(X + s * 0.72, 18, Z + 16, 12, 7, 9, W); M.gable(X + s * 0.72, 25, Z + 16, 16, 4, 13, G, 0, 3); }); M.lit(n0, 1, true);   // 天守と櫓。夜は石垣ごと下から照らす
        n0 = M.cnt(); for (i = 0; i < 26; i++) tree(M, X - 78 + 156 * hs(i, 1), Z + 48 + 7 * hs(i, 2), 1.8, 10 + 4 * hs(i, 3), (M.q ? [0x4f7443, 0x5d7f48, 0x56794a, 0x5d7f48] : [0x4f7443, 0xc8643a, 0xd09a3c, 0x5d7f48])[i % 4], i, i % 3 ? '' : 'saku'); M.lit(n0, parkLit(M));   // 色づいた木。夜は照らす
        M.box(0, 1.8, -108, 560, 2.6, 0.8, W); M.gable(0, 4.4, -108, 562, 1.2, 2.4, G); houses(M, -330, 345, -140, -120, 13, 81, [0x4b5358, 0x59636a, 0x454c52]); houses(M, -380, -110, -180, -155, 14, 84, [0x4b5358, 0x59636a]); houses(M, 60, 390, -185, -155, 14, 87, [0x4b5358, 0x59636a]);
        for (i = 0; i < 5; i++) { w = 13 - i * 1.7; y = 2 + i * 7; M.box(-40, y, -170, w * 0.62, 6, w * 0.62, 0xa3452f); M.gable(-40, y + 5.4, -170, w + 2, 2.4, w + 2, G, 0, w * 0.45); } M.cyl(-40, 38, -170, 0.4, 0.1, 9, 6, 0xc9a640);   // 五重塔
        n0 = M.cnt(); for (i = 0; i < 9; i++) { tree(M, 296 + 10 * hs(i, 3), -88 + i * 20, 1.8, 11 + 3 * hs(i, 1), (M.q ? [0x4f7443, 0x5d7f48, 0x56794a] : [0x4f7443, 0xc8643a, 0xd09a3c])[i % 3], i + 60, i % 3 === 1 ? 'saku' : ''); tree(M, -322 - 10 * hs(i, 5), -88 + i * 20, 1.8, 11 + 3 * hs(i, 7), (M.q ? [0x4f7443, 0x5d7f48, 0x56794a] : [0x4f7443, 0xd09a3c, 0xc8643a])[i % 3], i + 80, i % 3 === 1 ? 'saku' : ''); } M.lit(n0, parkLit(M));
      },
      stand: function (M) {
        var i, x; tiers(M, 6, 211, 0x9a2f38, 0x77232c, 0xd8b45a); M.box(0, 0, 117, 430, 22, 18, 0x6d5a50, 2); M.box(0, 18.6, 91, 430, 1.6, 34, 0xe9e2d2); M.box(0, 17.6, 73.8, 430, 3.8, 0.6, 0x7d1f2a); M.box(0, 21.2, 73.7, 430, 0.5, 0.8, 0xd8b45a);   // 1階の屋根＝2階席の床
        for (i = 0; i < 6; i++) M.box(0, 19.8 + i * 2.2, 97 + i * 5, 422, 2.2, 6, i % 2 ? 0x9a2f38 : 0x77232c); M.box(0, 19.8, 138, 430, 19, 22, 0x6d5a50, 2);
        M.box(0, 38, 112, 446, 2.2, 62, 0xf0ebdf); M.box(0, 37, 80.8, 446, 3.4, 0.7, 0x7d1f2a); M.box(0, 40.4, 80.7, 446, 0.6, 0.9, 0xd8b45a);
        for (x = -210; x <= 210; x += 42) { M.bar([x, 21, 92], [x, 38, 92], 1, 0xf0ebdf); M.bar([x, 0.5, 76], [x, 18.6, 76], 0.9, 0xf0ebdf); }
        [-232, 232].forEach(function (x) { M.box(x, 0, 96, 24, 52, 26, 0xe6dccb, 2, 0, 0x7d1f2a); M.box(x, 52, 96, 27, 2, 29, 0xd8b45a); M.gable(x, 54, 96, 27, 9, 29, 0x7d1f2a, 0, 12); }); flags(M, 200, 12, 40.2, 84, [0xd8b45a, 0x9a2f38, 0xf4f4f0]);
        // 夜：グランプリの大舞台。1階と2階のふちに金の粒が走り、段は紅から橙、塔のふちも金
        var AU = 0xffcc58; line(M, [[-222, 41, 80.1], [222, 41, 80.1]], 0.6, AU, 1, 0.34); line(M, [[222, 21.6, 73.2], [-222, 21.6, 73.2]], 0.6, AU, 1, 0.34); rims(M, 211, [0xff2c40, 0xff3c3c, 0xff5038, 0xff6834, 0xff8034, 0xff9838], 0, 0.045, 0.7); rims(M, 211, [0xff2c40, 0xff3c3c, 0xff5038, 0xff6834], 0, 0.045, 0.7, 19.8, 94); posts(M, row(-210, 210, 42), 75.4, 0.5, 17.4, 0.6, AU, 0);
        [-232, 232].forEach(function (x) { [-12.2, 12.2].forEach(function (s) { line(M, [[x + s, 0.5, 82.7], [x + s, 52, 82.7]], 0.7, AU, 0, 0.12); }); line(M, [[x - 13.6, 53, 81.2], [x + 13.6, 53, 81.2]], 0.7, AU, 2, 0.1); });
      } }
  ];
})();

;
// ==== js/search_light.js
// 一人称3D — 夜のサーチライト（SLIT）：岸から空へ伸びて、ゆっくり首を振る光の筋。場の景色（scenery_set.js の beams）に置き場所があるときだけ、夜だけ描く
// ※ 描くだけで、走りには影響しない。1本＝カメラの方を向く細長い板。全部で1回の描画。動きはシェーダーの中
// 置き場所の4つ目が1なら灯台：水平より少し上を、12秒で1回り（5つ目＝向きのずれ [rad]。本物と同じく、反対向きの1本と組にする）。カメラの方を向くときは弱める（目つぶしにしない）
// 2なら沖の船：遠くの景色と一緒に動く（scenery.js の far と同じ 0.85）。遠いので太く
// 水面やブイを照らさず、操縦席へも向けない：サーチライトの向きは空だけで、いつもコースと反対側（奥）へ倒す
var SLIT = (function () {
  var L = 230, N = 6, mesh = null, U = { uT: waterMat.uniforms.uT, uN: { value: SKYV.N } };   // L＝筋の長さ [m]
  var mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    // k：x 左右 −1・1、y 根元からの割合 0〜1、z 首振りのずれ、w 1＝灯台・2＝沖の船
    vertexShader: 'uniform float uT; attribute vec4 k; varying vec2 q; varying float w; void main(){q=k.xy;float a=k.z;vec3 d=normalize(vec3(0.62*sin(uT*0.23+a),1.0,-0.30+0.26*sin(uT*0.17+a*1.7)));w=1.0;vec3 o=position;float z=1.0;if(k.w>1.5){o.xz+=0.85*cameraPosition.xz;z=2.0;d=normalize(vec3(0.85*sin(uT*0.26+a),1.0,-0.2));}else if(k.w>0.5){float r=mod(uT,12.0)*0.5235988+a;d=normalize(vec3(cos(r),0.07,sin(r)));w=1.0-0.88*smoothstep(-0.2,0.55,dot(d,normalize(cameraPosition-position)));}vec3 p=o+d*k.y*' + L.toFixed(1) + ';vec3 s=normalize(cross(d,cameraPosition-p));p+=s*k.x*(1.4+k.y*13.0)*z;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);}',
    fragmentShader: 'uniform vec4 uN; varying vec2 q; varying float w; void main(){float e=1.0-abs(q.x);float f=1.0-q.y;gl_FragColor=vec4(vec3(0.80,0.90,1.0)*e*e*(0.16+0.40*f*f)*f*w*uN.x,1.0);}'
  });
  function set(B) {
    if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); mesh = null; } if (!B) return;
    var p = [], k = [], ix = [], g = new THREE.BufferGeometry(); B.forEach(function (b, n) { for (var i = 0; i <= N; i++) { [-1, 1].forEach(function (s) { p.push(b[0], b[1], b[2]); k.push(s, i / N, b[4] == null ? n * 1.9 : b[4], b[3] || 0); }); if (i) { var j = p.length / 3 - 4; ix.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); } } });
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(k, 4)); g.setIndex(ix); mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 60; scene.add(mesh);
  }
  return { set: set, frame: function () { if (mesh) mesh.visible = SKYV.N.x > 0.02; } };
})();

;
// ==== js/night_refl.js
// 一人称3D — 夜に照らした物の、水面への映り込み（NREF）：形を上下さかさにして、目から見て水面に重なる位置に描く。いまは水鏡の鳥居と灯籠の火
// ※ 描くだけで、走りには影響しない。景色（scenery.js）が、映す所の三角形だけを渡す。夜だけ、1回の描画
var NREF = (function () {
  var mesh = null, mat = new THREE.ShaderMaterial({
    uniforms: { uT: waterMat.uniforms.uT, uN: { value: SKYV.N } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    // さかさの点と目を結ぶ線が、水面（y＝0）と交わる所に置く。波に隠れないよう、奥行きだけ少し手前へ
    vertexShader: 'attribute vec3 col; varying vec3 vC,vW; void main(){vC=col;vec4 w=modelMatrix*vec4(position,1.0);float y=max(w.y,0.0),t=cameraPosition.y/max(cameraPosition.y+y,0.01);vW=cameraPosition+(vec3(w.x,-y,w.z)-cameraPosition)*t;vec4 v=viewMatrix*vec4(vW,1.0);v.xyz*=0.85;gl_Position=projectionMatrix*v;}',
    // さざ波で横に切れる：手前ほど切れ目がはっきり
    fragmentShader: 'uniform float uT; uniform vec4 uN; varying vec3 vC,vW; void main(){float d=length(cameraPosition-vW),s=sin(vW.z*1.9+uT*2.1+sin(vW.x*0.7+uT*1.3))+0.6*sin(vW.z*4.3-uT*2.9+vW.x*0.9),k=smoothstep(-0.9,0.9,s),m=mix(k,0.55,smoothstep(30.0,90.0,d));gl_FragColor=vec4(vC*vec3(1.0,0.85,0.7)*0.42*m*uN.x,1.0);}'
  });
  // 灯籠の火のまわりの、にじんだ光（光って見える点。全部で1回の描画）
  var halo = null, hm = new THREE.ShaderMaterial({
    uniforms: { uT: mat.uniforms.uT, uN: mat.uniforms.uN, uH: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'uniform float uH,uT; varying float k; void main(){vec4 q=modelViewMatrix*vec4(position,1.0);k=0.85+0.15*sin(uT*2.3+position.x*1.7+position.z)*sin(uT*3.7+position.x);gl_PointSize=clamp(uH*11.0/-q.z,16.0,150.0);gl_Position=projectionMatrix*q;}',
    fragmentShader: 'uniform vec4 uN; varying float k; void main(){float r=length(gl_PointCoord-0.5)*2.0;if(r>1.0)discard;float a=1.0-r;gl_FragColor=vec4(vec3(1.0,0.55,0.20)*k*uN.x*0.75*a*a,1.0);}'
  });
  function set(M) {
    if (halo) { halo.parent.remove(halo); halo.geometry.dispose(); halo = null; }
    if (M && M.refl2) { var hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute([].concat.apply([], M.refl2.lamp), 3)); halo = new THREE.Points(hg, hm); halo.frustumCulled = false; halo.renderOrder = 3; SHORE_G.add(halo); }
    if (mesh) { mesh.parent.remove(mesh); mesh.geometry.dispose(); mesh = null; } var R = M && M.refl, F = M && M.refl2; if (!R) return;
    var g = new THREE.BufferGeometry(), a = R[0], b = R[1], P = M.p.slice(a * 3, b * 3), C = M.c.slice(a * 3, b * 3), I = M.i.filter(function (i) { return i >= a && i < b; }).map(function (i) { return i - a; });
    if (F) { P = P.concat(F.p); C = C.concat(F.c.map(function (q) { return q * 1.9; })); I = I.concat(F.i.map(function (i) { return i + b - a; })); }   // 火の形（灯籠）。照らされた物より明るい
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('col', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 2; SHORE_G.add(mesh);
  }
  return { set: set, frame: function () {
    if (mesh) mesh.visible = SKYV.N.x > 0.02 && camera.position.y < 6;
    if (halo && (halo.visible = SKYV.N.x > 0.02)) hm.uniforms.uH.value = renderer.domElement.height / (2 * Math.tan(camera.fov * D / 2));
  } };
})();

;
// ==== js/scenery.js
// 一人称3D — レース場ごとの遠景とスタンド（SCNV）：山・街・川の土手・港・野原・湖・城と、9通りのスタンド。world.opt.look（0〜8）で選ぶ。渡さなければ今までの絵のまま
// ※ 描くだけで、走りには影響しない。形は場が変わったときに1回だけ組み立て、「遠くの景色」と「岸とスタンド」の2つにまとめて描く（どちらも1回の描画）
// 並びと名前は統合版の 02_venue.js（VN.LIST）と同じ：0薄暮 1早瀬 2落陽 3潮騒 4疾風 5夕凪 6蒼天 7水鏡 8残照。場の中身は scenery_set.js
var SCNV = (function () {
  // ---------- 形を集める入れ物。頂点ごとに、位置・面の向き・色・k（質感, かすみ, 模様の横, 模様の縦 [m]） ----------
  // 質感：0 無地、1 山、2 窓のある建物、3 木立（上の縁をでこぼこに切り抜く。縦は0〜1）、4 草地、5 夜に光る物、6 縦の筋（板・波板）、7 光の透ける帆、8 葉のかたまり、9 葉の落ちた枝、10 観覧車のかご、11 観覧車の光、12 流れる光の線（横＝流れる向きの位置 [m]）、13 夜だけ七色に光る物（横＝色の位置。1で一巡り）、14〜17 夜に下から照らす 8・9・0・6（小数の部分×2.5＝明るさ。雪は積もらせない）、20 夜だけ描く明かり（昼は何も描かない。横＝波の位相 [rad]、縦＝動き方 0〜3）、18 夜に自分の色で光る物（横＝明るさの波の位相 [rad]、縦＝1 なら波なし・2 なら遠い物なので強め）、19 夜だけ金色の光が流れる線（横＝流れる向きの位置 [m]）。小数の部分×2.5＝積もった雪の割合（上を向いた面だけ白くなる）
  // 10・11 は回る（横＝回る中心から見た角度 [rad]、縦＝中心からの距離 [m]）。動きは全部シェーダーの中なので、描く回数も形の数も増えない
  // かすみ：0以上＝晴れた日のかすみ具合（遠くの景色）。−1＝距離で決める（水面より少し遠くまで見える。水面は寝かせて見る分、かすみやすい）
  function Mesh() { this.p = []; this.n = []; this.c = []; this.k = []; this.i = []; this.hz = -1; this.q = null; this.sn = 0; }   // q＝季節（SEAS.at。なければ元の色のまま）、sn＝これから足す物に積もる雪 0〜1
  function rgb(h, m) { m = m == null ? 1 : m; return [(h >> 16 & 255) / 255 * m, (h >> 8 & 255) / 255 * m, (h & 255) / 255 * m]; }
  Mesh.prototype = {
    v: function (p, n, c, kd, u, w) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2]); this.k.push(kd + 0.4 * this.sn, this.hz, u || 0, w || 0); return this.p.length / 3 - 1; },
    // 四角（a→b→c→d の順。a→b が横、a→d が縦）
    quad: function (a, b, c, d, col, kd, uv) {
      var x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(n[0], n[1], n[2]) || 1, w = Math.hypot(x[0], x[1], x[2]), h = Math.hypot(y[0], y[1], y[2]), q = uv || [0, 0, w, h]; if (kd === 4 && this.q) col = this.q.grass(col);
      n = [n[0] / l, n[1] / l, n[2] / l]; var i = this.v(a, n, col, kd, q[0], q[1]); this.v(b, n, col, kd, q[2], q[1]); this.v(c, n, col, kd, q[2], q[3]); this.v(d, n, col, kd, q[0], q[3]); this.i.push(i, i + 1, i + 2, i, i + 2, i + 3);
    },
    // 箱：底の中心 x・y・z、幅 w（x方向）・高さ h・奥行 d。a＝縦の軸まわりの回転 [rad]、top＝上の面の色
    box: function (x, y, z, w, h, d, col, kd, a, top) {
      var C = Math.cos(a || 0), S = Math.sin(a || 0), P = function (i, j, k) { var X = i * w / 2, Z = k * d / 2; return [x + X * C + Z * S, y + j * h, z - X * S + Z * C]; }; kd = kd || 0; col = typeof col === 'number' ? rgb(col) : col;
      this.quad(P(-1, 0, 1), P(1, 0, 1), P(1, 1, 1), P(-1, 1, 1), col, kd); this.quad(P(1, 0, -1), P(-1, 0, -1), P(-1, 1, -1), P(1, 1, -1), col, kd); this.quad(P(1, 0, 1), P(1, 0, -1), P(1, 1, -1), P(1, 1, 1), col, kd); this.quad(P(-1, 0, -1), P(-1, 0, 1), P(-1, 1, 1), P(-1, 1, -1), col, kd);
      top = top == null ? col : typeof top === 'number' ? rgb(top) : top; if (this.q) top = this.q.grass(top); this.quad(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), top, 0); if (y > 2) this.quad(P(-1, 0, -1), P(1, 0, -1), P(1, 0, 1), P(-1, 0, 1), col, 0);
    },
    // 切妻の屋根（棟は x 方向。ov＝軒の出）。hip＝棟の両端を縮める長さ
    gable: function (x, y, z, w, h, d, col, a, hip, wall) {
      var C = Math.cos(a || 0), S = Math.sin(a || 0), P = function (X, Y, Z) { return [x + X * C + Z * S, y + Y, z - X * S + Z * C]; }, W = w / 2, E = d / 2, R = W - (hip || 0), q = typeof col === 'number' ? rgb(col) : col, ww = wall == null ? q : rgb(wall);
      this.quad(P(-W, 0, E), P(W, 0, E), P(R, h, 0), P(-R, h, 0), q, 6); this.quad(P(W, 0, -E), P(-W, 0, -E), P(-R, h, 0), P(R, h, 0), q, 6); this.quad(P(W, 0, E), P(W, 0, -E), P(R, h, 0), P(R, h, 0), hip ? q : ww, 0); this.quad(P(-W, 0, -E), P(-W, 0, E), P(-R, h, 0), P(-R, h, 0), hip ? q : ww, 0);
      this.quad(P(-W, 0, -E), P(W, 0, -E), P(W, 0, E), P(-W, 0, E), [q[0] * 0.7, q[1] * 0.7, q[2] * 0.7], 0);
    },
    // 丸い筒（r0 下・r1 上）
    cyl: function (x, y, z, r0, r1, h, m, col, kd) {
      col = typeof col === 'number' ? rgb(col) : col; var b = this.p.length / 3, i, a, s = (r0 - r1) / h; for (i = 0; i <= m; i++) { a = i / m * 2 * Math.PI; var C = Math.cos(a), S = Math.sin(a); this.v([x + r0 * C, y, z + r0 * S], [C, s, S], col, kd || 0, a * r0, 0); this.v([x + r1 * C, y + h, z + r1 * S], [C, s, S], col, kd || 0, a * r0, h); }
      for (i = 0; i < m; i++) this.i.push(b + 2 * i, b + 2 * i + 1, b + 2 * i + 2, b + 2 * i + 1, b + 2 * i + 3, b + 2 * i + 2); if (r1 > 0.05) { var t = this.v([x, y + h, z], [0, 1, 0], col, 0); for (i = 0; i <= m; i++) { a = i / m * 2 * Math.PI; this.v([x + r1 * Math.cos(a), y + h, z + r1 * Math.sin(a)], [0, 1, 0], col, 0); if (i) this.i.push(t, t + i + 1, t + i); } }
    },
    // 葉のかたまり：つぶれた球（半径 r・高さの割合 f）
    blob: function (x, y, z, r, f, col, sd, kd) { var b = this.p.length / 3, m = 8, n = 5, i, j; for (j = 0; j <= n; j++) for (i = 0; i <= m; i++) { var a = i / m * 6.2832 + sd, e = (j / n - 0.5) * Math.PI, w = r * (0.88 + 0.24 * fr(Math.sin((i % m) * 12.9 + j * 78.2 + sd) * 4375.8)), C = Math.cos(e); this.v([x + w * C * Math.cos(a), y + w * f * Math.sin(e), z + w * C * Math.sin(a)], [C * Math.cos(a), Math.sin(e), C * Math.sin(a)], col, kd || 8, i / m * 6 + sd, j / n * 3); if (i && j) { var q = b + j * (m + 1) + i; this.i.push(q - m - 2, q - 1, q, q - m - 2, q, q - m - 1); } } },
    // 2点を結ぶ棒（太さ t）
    bar: function (a, b, t, col, kd) {
      var d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]) || 1, u = Math.abs(d[1]) / l > 0.9 ? [1, 0, 0] : [0, 1, 0], s = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], m = Math.hypot(s[0], s[1], s[2]); s = s.map(function (q) { return q / m * t / 2; });
      var w = [(s[1] * d[2] - s[2] * d[1]) / l, (s[2] * d[0] - s[0] * d[2]) / l, (s[0] * d[1] - s[1] * d[0]) / l], c = typeof col === 'number' ? rgb(col) : col, me = this; function A(p, i, j) { return [p[0] + i * s[0] + j * w[0], p[1] + i * s[1] + j * w[1], p[2] + i * s[2] + j * w[2]]; }
      [[1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1], [-1, 1, 1, 1]].forEach(function (q) { me.quad(A(a, q[0], q[1]), A(b, q[0], q[1]), A(b, q[2], q[3]), A(a, q[2], q[3]), c, kd || 0); });
    },
    // 木立：線に沿って立てた板。上の縁は絵のほうで、こんもりした形に切り抜く
    trees: function (x0, z0, x1, z1, y, h, col, sd) {
      var me = this, q = me.q, c = typeof col === 'number' ? rgb(col) : col; if (!q) return me.belt(x0, z0, x1, z1, y, h, c, sd);
      q.belt(c).forEach(function (b, i) { var d = i * 1.2, l = Math.hypot(x1 - x0, z1 - z0), X = -(z1 - z0) / l * d, Z = (x1 - x0) / l * d; me.belt(x0 + X, z0 + Z, x1 + X, z1 + Z, y, h * b[1], b[0], sd + i * 3.7); });
    },
    belt: function (x0, z0, x1, z1, y, h, c, sd) { var l = Math.hypot(x1 - x0, z1 - z0); this.quad([x0, y, z0], [x1, y, z1], [x1, y + h, z1], [x0, y + h, z0], c, 3, [sd * 97.3, 0, sd * 97.3 + l / h, 1]); var n = this.n, i = n.length - 12; for (; i < n.length; i += 3) { n[i] = 0; n[i + 1] = 0.75; n[i + 2] = 0.66; } },
    // i 番目からの頂点の質感を kd に変え、横・縦の値を f(x, y, z) で入れる
    tag: function (i, kd, f) { for (; i < this.p.length / 3; i++) { var u = f(this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]); this.k[i * 4] += kd - Math.floor(this.k[i * 4] + 0.05); this.k[i * 4 + 2] = u[0]; this.k[i * 4 + 3] = u[1]; } },
    lit: function (i, s, wall) { var to = wall ? { 0: 16, 6: 17 } : { 8: 14, 9: 15 }; for (; i < this.p.length / 3; i++) { var t = to[Math.floor(this.k[i * 4] + 0.05)]; if (t) this.k[i * 4] = t + 0.38 * s; } },   // i 番目からの木（wall なら建物の壁と屋根）を、夜に明るさ s（0〜1）で照らす
    cnt: function () { return this.p.length / 3; },
    sub: function () { return new Mesh(); },   // 別の入れ物（水面に映す火の形など）
    // 平らな地面
    ground: function (x0, z0, x1, z1, y, col, kd) { var c = rgb(col); if (kd == null) kd = 4; if (this.q && kd !== 4) c = this.q.grass(c); this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], c, kd); }
  };
  var fr = function (x) { return x - Math.floor(x); }, hs = function (a, b) { return fr(Math.sin(a * 127.1 + b * 311.7) * 43758.5453); };
  function vn(x, y) { var a = Math.floor(x), b = Math.floor(y), s = x - a, t = y - b; s = s * s * (3 - 2 * s); t = t * t * (3 - 2 * t); return (hs(a, b) * (1 - s) + hs(a + 1, b) * s) * (1 - t) + (hs(a, b + 1) * (1 - s) + hs(a + 1, b + 1) * s) * t; }
  // 山なみ：方角 a0〜a1 [°]（0＝1Mの先、−90＝向こう岸の奥、90＝スタンドの奥）、手前 r0〜奥 r1 の地面を持ち上げる。pk＝[方角, 高さ, 幅°] の山、rg＝でこぼこの割合、snow＝雪の下の縁の高さ（snowM＝月ごと。0 は雪なし）、ev＝常緑の木の割合、rock＝雪の解けた山の上の色（季節があるとき）
  Mesh.prototype.range = function (o) {
    var nA = Math.max(12, Math.round((o.a1 - o.a0) * 1.1)), nR = 9, H = [], i, j, me = this, base = this.p.length / 3, lo = rgb(o.lo), hi = rgb(this.q && o.rock ? o.rock : o.hi), hz0 = this.hz, Q = this.q, SL = Q && o.snowM ? Q.by(o.snowM) : o.snow; this.hz = o.hz;
    function ht(i, j) {
      var a = o.a0 + (o.a1 - o.a0) * i / nA, t = j / (nR - 1), e = Math.min(1, i / 6, (nA - i) / 6), h = o.H || 0, f = 0, s = 1, n; (o.pk || []).forEach(function (p) { var d = Math.abs(a - p[0]) / p[2]; h = Math.max(h, p[1] * (p[3] ? Math.max(0, 1 - Math.pow(d * 0.62, 0.72)) : Math.exp(-d * d))); });   // p[3]：富士山のような裾の広い1つの山
      for (n = 0; n < 4; n++, s *= 0.5) f += s * (1 - Math.abs(2 * vn((a * 0.16 + o.sd * 9) * (1 << n), (t * 2.4 + o.sd) * (1 << n)) - 1)); f /= 1.875; var up = Math.pow(Math.min(1, t / 0.85), 1.25) * (t > 0.86 ? 1 - (t - 0.86) * 1.5 : 1); return h * e * up * (1 - o.rg + o.rg * 1.45 * f);
    }
    for (i = 0; i <= nA; i++) { H[i] = []; for (j = 0; j < nR; j++) H[i][j] = ht(i, j); }
    for (i = 0; i <= nA; i++) for (j = 0; j < nR; j++) {
      var a = (o.a0 + (o.a1 - o.a0) * i / nA) * Math.PI / 180, r = o.r0 + (o.r1 - o.r0) * j / (nR - 1), ds = r * (o.a1 - o.a0) / nA * Math.PI / 180, dr = (o.r1 - o.r0) / (nR - 1), I0 = Math.max(0, i - 1), I1 = Math.min(nA, i + 1), J0 = Math.max(0, j - 1), J1 = Math.min(nR - 1, j + 1);
      var gs = (H[I1][j] - H[I0][j]) / (ds * (I1 - I0)), gr = (H[i][J1] - H[i][J0]) / (dr * (J1 - J0)), C = Math.cos(a), S = Math.sin(a), n = [-(gr * C - gs * S), 1, -(gr * S + gs * C)], l = Math.hypot(n[0], 1, n[2]), h = H[i][j], k = Math.min(1, h / (o.top || 90)), c = lo.map(function (q, m) { return q + (hi[m] - q) * k; });
      if (Q) c = Q.hill(c, i, j, o);
      if (SL) { var w = Math.max(0, Math.min(1, (h - SL - 26 * (vn(i * 0.7, j * 1.3) - 0.5)) / 9)); c = c.map(function (q, m) { return q + ([0.95, 0.97, 1][m] - q) * w; }); }
      me.v([r * C, h - 2, r * S], [n[0] / l, 1 / l, n[2] / l], c, 1, (o.a0 + (o.a1 - o.a0) * i / nA) * 9, h); if (i && j) { var q = base + i * nR + j; me.i.push(q - nR - 1, q - 1, q, q - nR - 1, q, q - nR); }
    }
    // ゲレンデ（ski＝[方角, 右へのずれ °, 幅 °]）：雪の積もっている所だけ、山肌の少し手前に白い帯と、両わきの明かりを置く。夜だけ光る
    if (SL && o.ski) o.ski.forEach(function (s) {
      function P(u, j) { var x = (u - o.a0) / (o.a1 - o.a0) * nA, a = Math.floor(x), f = x - a, b = Math.min(nR - 2, Math.floor(j)), g = j - b, V = function (i) { return H[i][b] * (1 - g) + H[i][b + 1] * g; }, h = V(a) * (1 - f) + V(a + 1) * f, r = o.r0 + (o.r1 - o.r0) * j / (nR - 1) - 5, A = u * Math.PI / 180; return [r * Math.cos(A), h + 1, r * Math.sin(A)]; }
      var W = [0.86, 0.92, 1], pv = null, n0 = me.cnt(), Q = []; for (var j = nR - 3; j >= 0.6; j -= 0.4) { var u = s[0] + s[1] * Math.sin(j * 1.1), a = P(u - s[2] / 2, j), b = P(u + s[2] / 2, j); if (Math.min(a[1], b[1]) < SL + 6) break; if (pv) me.quad(a, b, pv[1], pv[0], W, 0); pv = [a, b]; Q.push(a, b); }
      me.tag(n0, 18, function () { return [0, 1]; }); Q.forEach(function (p, i) { if (i % 6 < 2) me.box(p[0], p[1] + 1, p[2], 2.6, 2.6, 2.6, 0xfff2cc, 5); });
    });
    this.hz = hz0;
  };
  Mesh.prototype.geo = function () { var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('col', new THREE.Uint8BufferAttribute(this.c.map(function (q) { return Math.round(255 * Math.max(0, Math.min(1, q))); }), 3, true)); g.setAttribute('k', new THREE.Float32BufferAttribute(this.k, 4)); g.setIndex(this.i); return g; };

  // ---------- 色 ----------
  var WHEEL_T = 180;   // 観覧車が1周する時間 [s]（本物の同じ大きさのものは6分前後。レース中に動きが見えるように速めた）
  var U = { uFog: { value: FOG }, uSea: { value: SEA }, uNt: { value: NT }, uN: { value: SKYV.N }, uSun: { value: SUN }, uSunC: { value: new THREE.Color() }, uUp: { value: new THREE.Color() }, uDn: { value: new THREE.Color() }, uSky: { value: SEASKY }, uT: waterMat.uniforms.uT };
  var mat = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide, extensions: { derivatives: true },
    vertexShader: 'uniform float uT; attribute vec3 col; attribute vec4 k; varying vec3 vC,vN,vP; varying vec4 vK; varying float vD; void main(){vC=col;vK=k;vN=mat3(modelMatrix)*normal;vec3 p=position;if(k.x>9.5&&k.x<11.9){float a=k.z+mod(uT,' + WHEEL_T.toFixed(1) + ')*6.2831853/' + WHEEL_T.toFixed(1) + ';p.xy+=k.w*vec2(cos(a)-cos(k.z),sin(a)-sin(k.z));}vec4 w=modelMatrix*vec4(p,1.0);vP=w.xyz;vec4 q=viewMatrix*w;vD=-q.z;gl_Position=projectionMatrix*q;}',
    fragmentShader: [
      'uniform vec3 uFog,uSun,uSunC,uUp,uDn,uSky; uniform vec4 uSea,uNt,uN; uniform float uT; varying vec3 vC,vN,vP; varying vec4 vK; varying float vD;',
      'vec3 rb(float h){return 0.5+0.5*cos(6.2832*(h+vec3(0.0,0.67,0.33)));}',   // 七色
      'float h2(vec2 p){p=fract(p*vec2(0.1031,0.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*43.7);}',
      'float nz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}',
      'void main(){float t=floor(vK.x+0.05),sn=(vK.x-t)*2.5;vec2 q=vK.zw;vec3 c=vC,n=normalize(vN),em=vec3(0.0);',
      'if(t>19.5){if(uN.x<0.02)discard;float p=0.5+0.5*sin(q.x-uT*1.5);p=q.y<0.5?0.30+0.85*p*p:q.y<1.5?0.22+1.0*smoothstep(0.55,0.95,p):q.y<2.5?0.72+0.14*p:0.45+0.75*nz(vec2(q.x*2.3+3.0,uT*0.9+q.x*0.37));em=c*p*uN.x;c*=0.3;sn=0.0;}else '+   // 20＝夜だけ描く明かり（昼は何も描かない）。動き方（縦の値）：0 波、1 粒が走る、2 ほぼ一定、3 またたく
      'if(t>12.5&&t<13.5&&sn>0.3){if(uN.x<0.02)discard;sn=0.0;}if(t>19.5){}else if(t>18.5){float p=0.5+0.5*sin(q.x*0.32-uT*2.4);em=vec3(1.0,0.70,0.32)*(0.45+0.65*p*p)*uN.x;c*=1.0-0.7*uN.x;}else if(t>17.5){float p=0.5+0.5*sin(q.x-uT*1.3);if(q.y>0.5)p=q.y>1.5?p*1.6+0.6:0.75;em=c*(0.42+0.55*p)*uN.x;c*=1.0-0.6*uN.x;}else if(t>15.5){if(t>16.5)c*=1.0-0.22*smoothstep(0.75,0.95,abs(fract(q.x/1.4)-0.5)*2.0);em=c*vec3(0.80,0.67,0.47)*(0.95-0.45*smoothstep(0.0,18.0,q.y))*(1.0-0.6*abs(n.y))*sn*uN.x;sn=0.0;}else if(t>13.5){if(t>14.5){float a=0.05+0.5*fwidth(q.x);if(abs(nz(q*3.1)-0.5)>a&&abs(nz(q*5.7+7.0)-0.5)>a)discard;c*=0.75+0.4*nz(q*6.0);}else c*=0.62+0.42*nz(q*3.0)+0.34*nz(q*8.0);em=min(c*c,1.0)*vec3(0.98,0.80,0.84)*(0.36+0.6*clamp(0.5-0.6*n.y,0.0,1.0))*sn*uN.x;sn=0.0;}else if(t>9.5){if(t>12.5){float p=0.5+0.5*sin(q.y*0.12-uT*1.6);em=rb(q.x-uT*0.07)*(0.55+0.65*p)*uN.x;c*=1.0-0.7*uN.x;}else if(t>11.5){float p=0.5+0.5*sin(q.x*0.2094-uT*2.4);p*=p;em=mix(c*0.3,c*c*(0.22+1.25*p)+vec3(0.35)*p*p,uN.x);}else if(t>10.5){float p=0.5+0.5*sin(q.x*4.0+q.y*0.2-uT*2.0);vec3 g=mix(c,rb(q.x*0.159+uT*0.05),0.45);em=mix(c*0.3,g*(0.28+1.05*p*p),uN.x);}}else if(t>4.5&&t<5.5){em=mix(c*0.3,c*c*1.25,uN.x);}',
      // 葉の落ちた枝：模様の等高線の所だけ残して、細い枝に見せる
      'else if(t>8.5){float a=0.05+0.5*fwidth(q.x);if(abs(nz(q*3.1)-0.5)>a&&abs(nz(q*5.7+7.0)-0.5)>a)discard;c*=0.75+0.4*nz(q*6.0);}else if(t>7.5){c*=0.62+0.42*nz(q*3.0)+0.34*nz(q*8.0);}else if(t>6.5){em=c*vec3(0.62,0.52,0.38)*(0.8+0.2*n.y)*uN.x;}else if(t>5.5&&t<6.5){float a=fwidth(q.x)*1.2,s=abs(fract(q.x/1.4)-0.5)*2.0;c*=mix(1.0-0.22*smoothstep(0.75,0.95,s),0.96,clamp(a,0.0,1.0));}',
      'else if(t>3.5){float f=clamp(fwidth(vP.x)+fwidth(vP.z),0.0,8.0);c*=0.86+0.30*nz(vP.xz*0.06)+0.16*(nz(vP.xz*0.9)-0.5)*(1.0-smoothstep(0.3,1.5,f));}',
      // 木立：大きいこぶと小さいこぶを重ねた形で上を切り抜く。下ほど暗い
      'else if(t>2.5){float r=0.42+0.42*nz(vec2(q.x*0.9,3.1))+0.16*nz(vec2(q.x*3.3,9.7))+0.07*nz(vec2(q.x*9.0,1.7));if(q.y>r)discard;float b=nz(q*vec2(5.0,5.5))*0.6+nz(q*vec2(13.0,12.0))*0.4;c*=(0.50+0.55*q.y/r)*(0.70+0.60*b);}',
      // 建物の窓：近くでは1枚ずつ、遠くでは平均の色。夜は半分くらいの部屋に灯がともる
      'else if(t>1.5){vec2 g=q/vec2(3.2,3.3),f=fract(g),i=floor(g);float a=max(fwidth(g.x),fwidth(g.y)),w=step(0.17,f.x)*step(f.x,0.83)*step(0.28,f.y)*step(f.y,0.80)*step(abs(n.y),0.5);w=mix(w,0.34,smoothstep(0.35,0.9,a));vec3 gl=mix(vec3(0.16,0.21,0.26),uSky*0.55,0.45);float on=step(h2(i+floor(vC.xy*91.0)),0.46);c=mix(c,gl,w);em=vec3(1.0,0.82,0.52)*mix(w*on,0.17,smoothstep(0.35,0.9,a))*uN.x*0.85;}',
      'else if(t>0.5){float s=nz(q*vec2(0.10,0.07))*0.45+nz(q*vec2(0.31,0.21))*0.33+nz(q*vec2(0.95,0.62))*0.22;c*=0.62+0.76*s;}',
      'if((t<0.5||t>1.5)&&dot(n,cameraPosition-vP)<0.0)n=-n;if(sn>0.02)c=mix(c,vec3(0.93,0.95,0.98),smoothstep(0.2,0.6,n.y)*smoothstep(0.72-sn,1.0-sn,nz(vP.xz*0.07)*0.6+nz(vP.xz*0.7)*0.4)*min(1.0,0.6+sn*0.4));float sd=dot(n,uSun);if(t>7.5&&t<9.5||t>13.5&&t<15.5)n=normalize(n+vec3(0.0,0.55,0.0));vec3 li=mix(uDn*1.35+uUp*0.34,uUp*1.12,0.5+0.5*n.y)+uSunC*(t>6.5&&t<7.5?0.30+0.45*abs(sd):max(sd,0.0));',   // 板は、見えている側を表とする。帆は光が透ける
      'float z=vK.y<0.0?smoothstep(uSea.x,uSea.y*1.7,vD):1.0-pow(1.0-vK.y,650.0/uSea.y);if(vK.y<0.0)li+=vec3(0.30,0.32,0.34)*uNt.y*uN.x;',   // 雨の日は、見える距離が縮んだ分だけ遠くの景色もかすむ
      'gl_FragColor=vec4(mix(c*li+em,uFog,z*(em.x>0.2||t>12.5&&uN.x>0.1?0.75:1.0)),1.0);}'].join('\n')
  });
  var A = new THREE.Group(), far = null, near = null, cur = null, W0 = [waterMat.uniforms.uDeep.value.clone(), waterMat.uniforms.uShal.value.clone()], RF0 = ROOF.clone(), tm = 0; scene.add(A);
  function drop(m) { if (m) { m.parent.remove(m); m.geometry.dispose(); } return null; }
  // 狭い場（変形コース）：向こう岸の物（スタンドから見て z<-50）を、岸までの距離が縮んだ分だけ手前へ寄せる。今までのコースでは 0
  function shift(g) {
    var V = CRS.V, d = 158 - (V.stand + V.bank) / Math.sqrt(1 + V.tilt * V.tilt), p = g.attributes.position, i; if (!V.tilt) return g;
    for (i = 0; i < p.count; i++) if (p.getZ(i) < -50) p.setZ(i, p.getZ(i) + d); return g;
  }
  function build(i, m) {
    var s = SCNS[i], q = SEAS.at(m), t0 = performance.now(), F = new Mesh(), N = new Mesh(); far = drop(far); near = drop(near); st.visible = land.visible = !s;
    [waterMat, crestMat].forEach(function (m) { m.uniforms.uDeep.value.copy(W0[0]); m.uniforms.uShal.value.copy(W0[1]); if (s && s.sea) { m.uniforms.uDeep.value.setHex(s.sea[0]); m.uniforms.uShal.value.setHex(s.sea[1]); } });
    ROOF.copy(s ? s.roof : RF0); CROWDV.seat(s ? s.seat : null); SLIT.set(s && s.beams); NREF.set(null); if (!s) return;
    F.q = N.q = q; s.far(F); N.sn = q ? q.snow(i) : 0; s.near(N); s.stand(N); NREF.set(N); far = new THREE.Mesh(F.geo(), mat); near = new THREE.Mesh(shift(N.geo()), mat); far.frustumCulled = near.frustumCulled = false; far.renderOrder = 50; near.renderOrder = 1; A.add(far); SHORE_G.add(near); tm = performance.now() - t0;
  }
  // 毎コマ（main.js）。遠くの景色は、カメラと一緒に8割5分だけ動かす（本物は何kmも先なので、300m走っても向きがほとんど変わらない）
  function frame() {
    var k = world.opt.look, m = world.opt.month || 0, id; if (k == null || !SCNS[k]) k = null; id = k === null ? null : k * 13 + m + '_' + CRS.V.tilt + '_' + CRS.V.stand + '_' + CRS.V.bank; if (id !== cur) { cur = id; build(k, m); } if (!far) return; SLIT.frame(); NREF.frame();
    far.position.set(camera.position.x * 0.85, 0, camera.position.z * 0.85); U.uUp.value.copy(skyLight.color).multiplyScalar(skyLight.intensity); U.uDn.value.copy(skyLight.groundColor).multiplyScalar(skyLight.intensity); U.uSunC.value.copy(sun.color).multiplyScalar(SUN.y < 0.04 ? 0 : sun.intensity);
  }
  return { frame: frame, rgb: rgb, hs: hs, info: function () { return { ms: +tm.toFixed(1), far: far && far.geometry.index.count / 3, near: near && near.geometry.index.count / 3 }; } };
})();

;
// ==== js/env_ui.js
// 一人称3D — 風と波の画面：レースごとの抽選・出走前の表示・水面の見た目・「水面」の設定（60回目）。レース中の風と波は wind_icon.js
// ※ 条件の決め方と物理は env.js（ENV）。ここは割り当てと表示だけ。state.js のあとに読む
var ENVUI = (function () {
  var el = function (id) { return document.getElementById(id); }, KEY = 'fpvEnv', st = { m: 'draw', ws: 3, dir: 'tail', rn: -1, sn: 0, mo: 0 }, SN = [['昼', null], ['西日（1マークの正面）', { el: 7.7, rel: 5 }], ['西日（スタンドが隠す）', { el: 11.3, rel: 80 }], ['夕焼け（日の入り）', { el: 0, rel: 20 }], ['日没のあと', { el: -5, rel: 20 }], ['ナイター', { el: -14, rel: 20 }]], U = waterMat.uniforms, CL = ENV.RAIN.length;
  try { var j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j) { if (/^(draw|calm|set)$/.test(j.m)) st.m = j.m; if (j.ws >= 0 && j.ws <= 8) st.ws = j.ws | 0; if (ENV.DIR[j.dir] && j.dir !== 'calm') st.dir = j.dir; if (j.rn >= -1 && j.rn <= ENV.RAIN.length) st.rn = j.rn | 0; if (SN[j.sn]) st.sn = j.sn | 0; if (j.mo >= 0 && j.mo <= 12) st.mo = j.mo | 0; } } catch (e) {}
  function save() { UTL.save(KEY, st); }
  // このレースの条件を決める（やり直すたび。state.js の reset から）
  function draw() {
    var c = null; if (st.m === 'draw') c = ENV.draw(Math.random); else if (st.m === 'set') { c = ENV.cond(st.ws, st.dir, ENV.waveOf(st.ws, 0.5)); c.ph = Math.random() * 100; }
    // 天気は風と別に選べる。st.rn：−1＝抽選、0＝晴れ、1〜4＝雨の強さ（ENV.RAIN）、5＝曇り
    var ws = c ? c.ws : 0, hit = c && st.m === 'draw', rn = st.rn === CL ? 0 : st.rn >= 0 ? st.rn : hit ? c.rain : ENV.drawRain(Math.random, ws), cl = st.rn >= 0 ? +(st.rn === CL) : rn ? 0 : hit ? c.cloud : ENV.drawCloud(Math.random, ws);
    if ((rn || cl) && !c) c = ENV.cond(0, 'calm', 0); if (c) { c.rain = rn; c.cloud = cl; }
    if (world.opt.sea) c = ENV.sea(c, world.opt.sea, Math.random()); world.opt.env = c; month(); sun();   // opt.sun：太陽の向き（sun_draw.js の set）。場の方位・日付・時刻を渡すときは、このあとで入れ直して look() を呼ぶ
  }
  function sun() { world.opt.sun = SN[st.sn][1] || world.opt.day || null; look(); }   // opt.day：選んだ場の「昼」の太陽（venue_pick.js。3D版だけで開いたとき）
  // 季節（月）：3D版だけで開いたときに選ぶ。0＝季節なし。統合版（R3L がある）では、開催の月が world.opt.month に入ってくるので触らない
  function month() { if (typeof R3L === 'undefined') { world.opt.month = st.mo || null; if (typeof VPICK !== 'undefined') VPICK.day(); } }
  function setSun(i) { st.sn = i; save(); apply(); pick(); sun(); }
  // 水面の見た目：さざ波の向きと高さ・白波
  function look() {
    var c = world.opt.env, a = !c || !c.ws ? 0.6 : c.dir === 'tail' ? 0 : c.dir === 'head' ? Math.PI : c.dir === 'left' ? Math.PI / 2 : -Math.PI / 2;
    U.uWv.value.set(Math.cos(a), Math.sin(a), c ? c.wave / 100 : 0, c ? Math.max(0, Math.min(1, (c.ws - 4) / 4)) : 0); RAINV.set(c); SUNV.set(c, world.opt.sun);
    var s = c && c.sw; document.body.classList.toggle('swl', !!s); var b = s ? s.a * Math.PI / 180 : 0; U.uSw.value.set(Math.cos(b), Math.sin(b), s ? 6.2832 / s.T : 1, s ? s.h / 400 : 0);
  }
  function text() { return ENV.text(world.opt.env, world.opt.month) + FLOWV.text(world.opt.flow); }
  function show() { el('envTx').textContent = text(); pick(); }
  // 出走前の画面：風と波の欄をタップすると開き、その場で選べる。開いている間は、下の機力・選手の表をしまう
  var open = false;
  function pick() {
    names();
    var on = st.m === 'set' ? st.dir : st.m; el('envPick').hidden = !open; el('motTb').hidden = open; el('envLine').setAttribute('aria-expanded', open); el('envOp').textContent = open ? '閉じる ▲' : '変える ▼';
    el('envDirs').querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.dataset.d === on); });
    el('envWs').classList.toggle('off', st.m !== 'set'); el('envWsV').textContent = '風速 ' + st.ws + 'm'; el('envRain').value = st.rn; el('envSun').value = st.sn; el('envMon').value = st.mo;
  }
  el('envLine').addEventListener('click', function () { open = !open; pick(); });
  el('envDirs').addEventListener('click', function (e) { var d = e.target.dataset.d; if (!d) return; if (d === 'draw' || d === 'calm') st.m = d; else { st.m = 'set'; st.dir = d; if (!st.ws) st.ws = 1; } change(); });
  el('envWs').addEventListener('click', function (e) { var q = +e.target.dataset.s; if (!q) return; st.ws = Math.max(1, Math.min(8, st.ws + q)); st.m = 'set'; change(); });
  // 天気の選択肢。冬の開催（world.opt.month）では、雨の名前を雪に替える
  var wn = null;
  function names() {
    var w = ENV.winter(world.opt.month); if (w === wn) return; wn = w; var F = ENV.falls(world.opt.month);
    ['envRain', 'evRain'].forEach(function (id) { el(id).innerHTML = '<option value="-1">レースごとに抽選</option>' + [0, CL, 1, 2, 3, 4].map(function (i) { return '<option value="' + i + '">' + (i === CL ? '曇り' : i ? F[i].n : '晴れ') + '</option>'; }).join(''); el(id).value = st.rn; });
  }
  names(); ['envRain', 'evRain'].forEach(function (id) { el(id).addEventListener('change', function (e) { st.rn = +e.target.value; change(); }); });
  ['envSun', 'evSun'].forEach(function (id) { el(id).innerHTML = SN.map(function (q, i) { return '<option value="' + i + '">' + q[0] + '</option>'; }).join(''); el(id).addEventListener('change', function (e) { st.sn = +e.target.value; change(); }); });
  ['envMon', 'evMon'].forEach(function (id) { el(id).innerHTML = '<option value="0">季節なし</option>' + ['雪', '雪', '桜の咲き始め', '桜の満開', '若葉', '初夏', '夏', '夏', '初秋', '色づき始め', '紅葉', '雪'].map(function (q, i) { return '<option value="' + (i + 1) + '">' + (i + 1) + '月（' + q + '）</option>'; }).join(''); el(id).addEventListener('change', function (e) { st.mo = +e.target.value; save(); apply(); month(); sun(); show(); }); });   // 見た目だけなので、走っている間もすぐ変わる
  function apply() { el('evBody').hidden = st.m !== 'set'; el('evM').value = st.m; el('evWs').value = st.ws; el('evWsV').textContent = st.ws + 'm'; el('evDir').value = st.dir; el('evRain').value = st.rn; el('evSun').value = st.sn; el('evMon').value = st.mo; }
  function change() { save(); apply(); if (!world.go) { draw(); WLD.setFrame(world, world.me.fr); show(); MOTUI.table(); } }   // 走っている間は次のレースから
  el('evM').addEventListener('change', function (e) { st.m = e.target.value; change(); });
  el('evWs').addEventListener('input', function (e) { st.ws = +e.target.value; change(); });
  el('evDir').addEventListener('change', function (e) { st.dir = e.target.value; change(); });
  apply();
  return { draw: draw, look: look, show: show, text: text, sun: sun, setSun: setSun };
})();

;
// ==== js/wind_icon.js
// 一人称3D — 風と波のアイコン（WINDI、137回目）：左上の順位の下に出す。画面の上＝自分の艇の前。艇が向きを変えると、風と波の矢印も回る。世界を読むだけで、走りには影響しない
// ※ 向きと強さは、走りの計算（env.js の force）と同じ条件 world.opt.env から出す。波は風が起こすので、向きは風と同じ（force の波の抵抗も同じ向き）
var WINDI = (function () {
  var K = { R: 19, HZ: 15 };                                             // 円の半径 [px]・1秒に書き換える回数
  var DIR = { tail: [1, 0], head: [-1, 0], left: [0, 1], right: [0, -1] };  // 風が吹いていく向き（世界の x・z）
  var box = document.createElement('div'), cv = document.createElement('canvas'), tx = document.createElement('div'), x = cv.getContext('2d'), acc = 9, key = '';
  box.id = 'envIc'; box.setAttribute('role', 'img'); tx.className = 'rn'; box.append(cv, tx); document.getElementById('hud').appendChild(box);
  // 艇から見て、風が吹いていく向き [rad]（0＝前へ＝追い風、右回り。π＝向かい風、π/2＝左から右へ）
  function angle(c, psi) { var d = c.a != null ? [Math.cos(c.a * D), Math.sin(c.a * D)] : DIR[c.dir], cs = Math.cos(psi), sn = Math.sin(psi); return Math.atan2(d[0] * sn + d[1] * cs, d[0] * cs - d[1] * sn); }
  // 強さの段階：本数 1〜3 と色。いちばん上の段は、安定板を付ける強さ（env.js の SWS・SWH）
  function level(v, a, b, top) { return { n: !v ? 0 : v < a ? 1 : v < b ? 2 : 3, col: v >= top ? '#ff9a3c' : v >= b ? '#ffd84a' : '#8fdcff', hi: v >= top }; }
  function disc() { x.fillStyle = 'rgba(8,24,34,.6)'; x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = 1; x.beginPath(); x.arc(0, 0, K.R - 0.5, 0, 7); x.fill(); x.stroke(); }
  function hull() { x.beginPath(); x.moveTo(0, -7); x.quadraticCurveTo(4, -3, 3.1, 5.5); x.lineTo(-3.1, 5.5); x.quadraticCurveTo(-4, -3, 0, -7); x.strokeStyle = 'rgba(8,24,34,.95)'; x.lineWidth = 2.5; x.stroke(); x.fillStyle = '#fff'; x.fill(); }
  function clip() { x.beginPath(); x.arc(0, 0, K.R - 1, 0, 7); x.clip(); }
  // 風：風上の側から艇へ向かう矢印
  function wind(c, a) {
    disc(); var l = level(c.ws, 3, 5, ENV.K.SWS), w = l.hi ? 5 : 4.2, i, p;
    if (l.n) { x.save(); clip(); x.rotate(a); x.fillStyle = l.col; for (i = 0; i < l.n; i++) { p = (i - (l.n - 1) / 2) * 9; var y = l.n === 2 ? 4 : i === 1 || l.n === 1 ? 8 : 3; x.beginPath(); x.moveTo(p, y); x.lineTo(p + w, y + 6); x.lineTo(p + w * 0.38, y + 6); x.lineTo(p + w * 0.38, K.R); x.lineTo(p - w * 0.38, K.R); x.lineTo(p - w * 0.38, y + 6); x.lineTo(p - w, y + 6); x.fill(); } x.restore(); }
    hull();
  }
  // 波：波の筋（進む向きに直角）と、進む向きの三角
  function wave(c, a) {
    disc(); var l = level(c.wave, 3, 6, ENV.K.SWH), am = 1 + Math.min(1.8, c.wave * 0.2), i, u;
    x.save(); clip(); x.rotate(c.ws ? a : 0); x.strokeStyle = l.col; x.lineWidth = 1.9;
    for (i = 0; i < l.n; i++) { var y = (i - (l.n - 1) / 2) * 9 + (l.n === 1 ? 5 : 3); x.beginPath(); for (u = -20; u <= 20; u++) x[u === -20 ? 'moveTo' : 'lineTo'](u, y + am * Math.sin(u * 0.62)); x.stroke(); }
    if (c.ws && l.n) { x.fillStyle = l.col; x.beginPath(); x.moveTo(0, -18); x.lineTo(5, -11); x.lineTo(-5, -11); x.fill(); } x.restore(); hull();
  }
  // 川の流れ：水の筋と、流れていく向きの矢印（向きは水が動いていく向き＝風と同じ数え方）
  function flow(f, a) {
    disc(); x.save(); clip(); x.rotate(a); x.strokeStyle = 'rgba(143,220,255,.55)'; x.lineWidth = 1.6; [-9, 9].forEach(function (p) { x.beginPath(); for (var u = -18; u <= 18; u++) x[u === -18 ? 'moveTo' : 'lineTo'](p + 1.4 * Math.sin(u * 0.45), u); x.stroke(); });
    x.fillStyle = Math.abs(f) >= 0.6 ? '#ffd84a' : '#8fdcff'; x.beginPath(); x.moveTo(0, -18); x.lineTo(6.5, -9.5); x.lineTo(2.2, -9.5); x.lineTo(2.2, 16); x.lineTo(-2.2, 16); x.lineTo(-2.2, -9.5); x.lineTo(-6.5, -9.5); x.fill(); x.restore(); hull();
  }
  // うねり：長い波の太い筋2本と、進む向きの三角
  function swell(h, a) {
    disc(); var col = h >= 15 ? '#ff9a3c' : h >= 10 ? '#ffd84a' : '#8fdcff'; x.save(); clip(); x.rotate(a); x.strokeStyle = col; x.lineWidth = 1.6 + h * 0.16; x.lineCap = 'round';
    [9, -4].forEach(function (y) { x.beginPath(); x.moveTo(-15, y + 3); x.quadraticCurveTo(0, y - 6, 15, y + 3); x.stroke(); }); x.fillStyle = col; x.beginPath(); x.moveTo(0, -18); x.lineTo(5, -11); x.lineTo(-5, -11); x.fill(); x.restore(); hull();
  }
  function word(c, a) { if (!c.ws) return '無風'; var q = Math.cos(a); return q > 0.707 ? '追い風' : q < -0.707 ? '向かい風' : Math.sin(a) > 0 ? '左横風' : '右横風'; }
  function draw(dt) {
    acc += dt; if (acc < 1 / K.HZ) return; acc = 0;
    var c = world.opt.env || ENV.cond(0, 'calm', 0), a = c.ws ? angle(c, world.me.S.psi) : 0, d = Math.min(3, window.devicePixelRatio || 1), f = world.opt.flow || 0, af = f ? angle({ dir: f > 0 ? 'tail' : 'head' }, world.me.S.psi) : 0, sw = c.sw, as = sw ? angle(sw, world.me.S.psi) : 0, X = K.R * 5 + 8, W = K.R * 4 + 4 + (f ? K.R * 2 + 4 : 0) + (sw ? K.R * 2 + 6 : 0), H = K.R * 2 + 14;
    var k = [c.ws, c.wave, c.rain, world.opt.month, Math.round(a * 60), d, f, Math.round(af * 60), sw ? sw.h : 0, Math.round(as * 60)].join(); if (k === key) return; key = k;
    if (cv.width !== Math.round(W * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
    x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, W, H); x.textAlign = 'center'; x.font = '700 12px sans-serif';
    [[K.R, wind, c.ws ? '風' + c.ws + 'm' : '無風'], [K.R * 3 + 4, wave, '波' + c.wave + 'cm']].forEach(function (q) { x.save(); x.translate(q[0], K.R); q[1](c, a); x.restore(); x.fillStyle = '#fff'; x.fillText(q[2], q[0], K.R * 2 + 12); });
    if (f) { x.save(); x.translate(K.R * 5 + 8, K.R); flow(f, af); x.restore(); x.fillStyle = '#fff'; x.fillText('流' + Math.abs(f) + 'm', K.R * 5 + 8, K.R * 2 + 12); }
    if (sw) { if (f) X += K.R * 2 + 4; x.save(); x.translate(X, K.R); swell(sw.h, as); x.restore(); x.fillStyle = '#fff'; x.font = '700 11px sans-serif'; x.fillText('うねり' + sw.h, X - 2, K.R * 2 + 12, 33); }
    var r = c.rain ? ENV.falls(world.opt.month)[c.rain].n : ''; if (tx.textContent !== r) tx.textContent = r;
    box.setAttribute('aria-label', word(c, a) + (c.ws ? ' ' + c.ws + 'm' : '') + '、波 ' + c.wave + 'cm' + (sw ? '、うねり ' + sw.h + 'cm ' + (Math.cos(as) > 0.5 ? '後ろから' : Math.cos(as) < -0.5 ? '前から' : Math.sin(as) > 0 ? '左から' : '右から') : '') + (f ? '、川の流れ ' + (Math.cos(af) > 0.5 ? '前へ' : Math.cos(af) < -0.5 ? '後ろへ' : Math.sin(af) > 0 ? '右へ' : '左へ') + ' 秒速' + Math.abs(f) + 'm' : '') + (r ? '、' + r : ''));
  }
  return { draw: draw, angle: angle, word: word };
})();

;
// ==== js/start_say.js
// ===== 早く起こしたときのひとこと（152回目、ユーザーの依頼 2026-12-29） =====
// 起こしの目安より早く起こしたら、早さと選手の性格に応じて、心の声を1つだけ返す。画面に依存しない
// ※ レバーを握りきった時（遅くとも起こしの1秒後）に1回だけ決めて、あとは変えない。緩めながら変わると、ことばを見て本当の0秒へ寄せられる
var STSAY = (function () {
  // 性格ごとの、目安より何秒早いとそう感じるか [s]（仮）。慎重な選手ほど早く気にする。目安の表示は0.1秒きざみなので、それより小さいずれでは言わない
  var K = { WAIT: 1, SHOW: 2.5, CARE: 0.35, BOLD: 0.65 };
  var LV = {
    care: [[0.28, 'だめだ、フライングする！'], [0.18, 'もっと落とした方が良さそうだ…'], [0.1, 'はやい？ 少し落とそうか…']],
    mid: [[0.36, 'フライングする！'], [0.22, 'もう少し落とした方が良さそうだ…'], [0.12, 'はやい？']],
    bold: [[0.5, 'まずい、フライングする！'], [0.32, '少しだけ落とすか…'], [0.16, 'はやいか？ いや、いける！']]
  };
  // early：目安より何秒早くラインに着きそうか、pers：性格 0（慎重）〜1（強気）。言うことがなければ ''
  function text(early, pers) {
    var a = LV[pers < K.CARE ? 'care' : pers > K.BOLD ? 'bold' : 'mid'];
    for (var i = 0; i < a.length; i++) if (early >= a[i][0]) return a[i][1];
    return '';
  }
  return { K: K, LV: LV, text: text };
})();
if (typeof module !== 'undefined') module.exports = STSAY;

;
// ==== js/start_ui.js
// 一人称3D — スタートの画面：「レース開始」・大時計・目安のひとこと・STの並び
// ※ 計算は start.js（STG）と race.js。ここは表示とボタンだけ。mode.js から arm（やり直すたび）・draw（毎コマ）を呼ぶ
var STUI = (function () {
  var el = function (id) { return document.getElementById(id); }, cv = el('stClock'), c = cv.getContext('2d'), N = cv.width, hint = null, fix = false, said = null, key = '', tEnd = 0, lk = 0, cap0 = el('stickCap').textContent;
  var K = { AHEAD: 10 };   // 起こしの目安は、起こす時刻のこの秒数前から出す [s]。針は1周12秒なので、12より短ければ、出たときには1周前の同じ目盛りを過ぎている
  var SHOW = 2.5; // STの並び・失格の札を出しておく時間（大時計の0秒から [s]。1Mの入口は約5秒）
  function show(id, on) { if (el(id).hidden === on) el(id).hidden = !on; }
  // k：0 ふだん、1 ラインまで直進、2 ピット離れ〜コースに入るまで（33回目l）
  function lockUI(k) { if (k === lk) return; lk = k; document.body.classList.toggle('stlock', k > 0); el('stickCap').textContent = k === 1 ? 'ラインまで直進／レバーだけ' : k === 2 ? '触れている間は手動／放すと自動' : cap0; }
  function lkOf(me) { return me.auto || !world.sg ? 0 : PIT.on(me) ? 2 : STG.locked(world, me) ? 1 : 0; }
  function arm() {
    hint = said = null; fix = false; key = ''; tEnd = 0; startBar(null); var on = !!world.sg;
    show('stGo', on); ENVUI.show(); MOTUI.table(); ['stClock', 'stHint', 'stRow', 'stTag'].forEach(function (k) { show(k, false); }); document.body.classList.toggle('stg', on); lockUI(lkOf(world.me)); PITUI.arm();
  }
  function face(t) { // 文字盤：1周12秒。0が真上、針が真上に来たら0秒。見た目は dial.js（コースに立つ大時計と同じ）。12秒前より前は針を薄く
    c.clearRect(0, 0, N, N); c.save(); c.translate(N / 2, N / 2); DIAL.draw(c, N / 2 - 2, t, { px: N, a: 0.94, dim: t < -12 }); c.restore();
  }
  function strip() { // 全艇のST（コースの順）
    var es = race.es.slice().sort(function (a, b) { return a.b.co - b.b.co; }), k = es.map(function (e) { return e.at.length + e.dq; }).join(); if (k === key) return; key = k;
    el('stRow').innerHTML = es.map(function (e) { var F = FRAMES[e.b.fr], me = e.b === world.me; return '<span class="' + (me ? 'me' : '') + (e.dq ? ' ng' : '') + '"><i style="background:' + F.main + ';color:' + (e.b.fr === 1 || e.b.fr === 5 ? '#111' : '#fff') + '">' + e.b.fr + '</i>' + STG.stText(RACE.stOf(race, e), e.dq) + '</span>'; }).join('');
  }
  function draw() {
    if (!race || !world.sg) return; var t = STG.clock(world), me = world.me, g = me.sg, S = me.S; lockUI(lkOf(me)); PITUI.draw(); if (t == null || PIT.on(me)) return;
    var due = hint != null && !fix && t >= hint - K.AHEAD;   // 178回目：早くから計算しておいた目安は、出す時にいまの位置と水面で1回だけ計算し直す（出したあとは変えない）
    if (hint == null && (S.u < 2.2 || t > -STG.K.LEAD) || due) { hint = STG.tapAt(t, STG.togo(S), STG.hintST(me), S); if (due) fix = true; el('stHint').innerHTML = 'この位置なら <b>' + (-hint).toFixed(1) + '<small>秒前</small></b> に起こす感じだな…'; }
    var wait = g.oko == null && t < STG.K.LATE && !g.over; show('stClock', wait); if (!wait && !me.auto && said == null && g.oko != null && !g.over && (me.inT >= 0.95 || t - g.oko >= STSAY.K.WAIT)) { said = { t: t, s: g.lure ? '隣の艇に釣られて起こした！' : STSAY.text(STG.early(world, me), world.opt.mePr) }; if (said.s) el('stHint').textContent = said.s; }
    show('stHint', wait ? fix && t >= hint - K.AHEAD : !!(said && said.s) && t - said.t < STSAY.K.SHOW); if (wait) face(t);
    var x = STG.barX(world, me), e = race.es[0], tag = '';
    startBar(x);
    if (me.pt && me.pt.late && t < me.pt.P.late + 2.5) tag = '間に合わないので、待機位置へ移しました';
    else if (wait && !me.auto && !g.free && (me.pt || t > -STG.K.LEAD + 0.3)) tag = '一度スティックから指を放す';
    else if (e.dq === '失' && world.t - e.wd < 5) tag = 'マークを回らずに近道：失格（自動でピットへ）';
    else if (e.dq === '妨' && world.t - e.wd < 5) tag = '不良航法で相手が転覆：妨害失格（自動でピットへ）';
    else if ((e.dq === 'F' || e.dq === 'L') && t < SHOW) tag = e.dq === 'F' ? 'フライング：失格（1マークのあと自動でピットへ）' : '出遅れ：失格（自動でピットへ）';
    else if (wait && world.lu && world.lu.tac && t < -5) tag = LUP.text(world);   // 並びが決まったら
    if (el('stTag').textContent !== tag) { el('stTag').textContent = tag; el('stTag').classList.toggle('info', tag.indexOf('進入') === 0); show('stTag', !!tag); }
    var row = t > 0 && (e.at.length > 0 || t > 1) && t < SHOW; show('stRow', row); if (row) strip();
    document.body.classList.toggle('stg', wait); if (t > 6 && !tEnd) { tEnd = 1; startBar(null); }
  }
  el('stGo').querySelector('button').addEventListener('click', function () { show('stGo', false); WLD.begin(world); });
  el('stSkip').addEventListener('click', function () { show('stGo', false); WLD.skipPit(world); }); // 待機位置から
  addEventListener('keydown', function (e) { if (e.key === 'Enter' && !el('stGo').hidden && !RLOGV.isOpen()) { show('stGo', false); WLD.begin(world); } });
  return { K: K, arm: arm, draw: draw };
})();

;
// ==== js/top_water.js
// ===== 真上から見た画：水面と、動かないもの（TOPW） =====
// 描くだけ。コース・ピットの位置は CRS・PIT（3D版と共通）、見た目は2D版（03a_draw・03c_water）から。座標は m、画面の右＝+x（1マーク側）、下＝+z（スタンド側）
// どの関数も、ctx はすでに「1＝1m」の座標になっている。V＝見えている範囲 { x0, y0, w, h, sc }、T＝絵の時計 [s]
//  V.rot＝画面の回転。読む物（ピットの番号・岸の大時計）と影の向きは、画面に対してまっすぐに戻して描く
var TOPW = (function () {
  var L = -265, R = 265, T0 = -92, B = CRS.STAND_Z + 1.2, LX = CRS.LINE_X, Z0 = 2.5;   // 水面の左右・向こう岸・スタンド側の岸、スタートラインの内側の端
  function round(c, x, y, w, h, r) { c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function hit(V, x, y, m) { return x > V.x0 - m && x < V.x0 + V.w + m && y > V.y0 - m && y < V.y0 + V.h + m; }
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  // ---------- 水面 ----------
  // 風が吹いていく向き（追い風＝右、向かい風＝左、左横風＝下、右横風＝上。env.js の eX・eZ と同じ）
  function wind(e) { return { tail: [1, 0], head: [-1, 0], left: [0, 1], right: [0, -1] }[e && e.dir] || [0.6, 0.8]; }
  // 風波の模様（1枚 256px・細かいほうは96px。画面での大きさに近くして、縮めたときのちらつきを防ぐ。上下左右につながる）
  function tile(wave, fine, seed) {
    var N = fine ? 96 : 256, cv = canvas(N, N), g = cv.getContext('2d'), h = Math.min(1, wave / 10), n = fine ? 5 : Math.max(5, Math.round(9 - wave * 0.4)), r = seed, TAU = 6.2832;
    function rnd() { return (r = (r * 16807) % 2147483647) / 2147483647; }
    for (var i = 0; i < n; i++) {
      var xc = (i + rnd() * 0.35) * N / n, amp = fine ? 1 : 1.5 + h * 2.5, k1 = 1 + Math.floor(rnd() * 3), k3 = 2 + Math.floor(rnd() * 3), k4 = 1 + Math.floor(rnd() * 3), p1 = rnd() * 7, p3 = rnd() * 7, p4 = rnd() * 7;
      for (var y = 0; y < N; y += 4) {
        var s = Math.max(0, (0.3 + 0.7 * Math.sin(y / N * TAU * k3 + p3)) * (0.2 + 0.8 * Math.max(0, Math.sin(y / N * TAU * k4 + p4)))); if (s < 0.05) continue;
        var xa = xc + amp * Math.sin(y / N * TAU * k1 + p1), xb = xc + amp * Math.sin((y + 4) / N * TAU * k1 + p1), d = fine ? 1.5 : 3 + 3 * h;
        for (var o = -N; o <= N; o += N) {
          line(xa + o - d, xb + o - d, 'rgba(2,16,26,' + (fine ? 0.13 : 0.12 + 0.3 * h) * s + ')', fine ? 1.6 : 4 + 5 * h);
          line(xa + o, xb + o, 'rgba(150,205,228,' + (fine ? 0.1 : 0.1 + 0.28 * h) * s + ')', fine ? 0.9 : 1.1 + 1.5 * h);
          if (!fine && wave >= 4 && s > 0.5 && rnd() < (wave - 3) * 0.04) { g.fillStyle = 'rgba(235,248,252,' + (0.45 + 0.4 * rnd()) + ')'; g.beginPath(); g.ellipse(xa + o + 1, y, 0.8 + 0.8 * h, 3 + 6 * h * rnd(), 0, 0, 7); g.fill(); }   // 白波（波高4cmくらいから）
        }
      }
    }
    function line(a, b, st, w) { if (Math.max(a, b) < -9 || Math.min(a, b) > N + 9) return; g.strokeStyle = st; g.lineWidth = w; g.beginPath(); g.moveTo(a, y); g.lineTo(b, y + 4); g.stroke(); }
    return cv;
  }
  var pat = null, patKey = '';
  // q：画質（2 高・1 中・0 低）
  function water(c, V, T, e, q, fl) {
    var wave = e ? e.wave : 0, ws = e ? e.ws : 0, g = c.createLinearGradient(0, T0, 0, B), h = Math.min(1, wave / 10);
    g.addColorStop(0, '#05344a'); g.addColorStop(0.5, '#0a4862'); g.addColorStop(1, '#0f5670'); c.fillStyle = g; c.fillRect(V.x0 - 2, V.y0 - 2, V.w + 4, V.h + 4);
    if (patKey !== 'w' + wave) { patKey = 'w' + wave; pat = [tile(wave, true, 4711), tile(wave, false, 1234)].map(function (t) { var p = c.createPattern(t, 'repeat'); p.n = t.width; return p; }); }
    var d = wind(e), a0 = Math.atan2(d[1], d[0]), cx = V.x0 + V.w / 2 - (fl || 0) * T, cy = V.y0 + V.h / 2, r = Math.hypot(V.w, V.h) / 2 + 4, v1 = ws ? 0.9 + 0.18 * wave : 0.25;
    if (V.sc > 1.6) for (var i = q > 0 ? 0 : 1; i < 2; i++) {   // 細かいさざ波・風波。全体を見るときは細かすぎて見えないので描かない
      var S = i ? 26 + wave * 2.4 : 9, a = a0 + (i ? 0 : 0.35), ca = Math.cos(a), sa = Math.sin(a), sh = (T * v1 * (i ? 1 : 0.7)) % S;
      c.save(); c.translate(V.x0 + V.w / 2, cy); c.rotate(a); pat[i].setTransform(new DOMMatrix([S / pat[i].n, 0, 0, S / pat[i].n, sh - (cx * ca + cy * sa) % S, (cx * sa - cy * ca) % S]));
      c.globalAlpha = (i ? 1 : 0.8) * (ws || wave ? 1 : 0.5); c.fillStyle = pat[i]; c.fillRect(-r, -r, r * 2, r * 2); c.restore();
    }
    if (q > 1 && V.sc > 2.2) glint(c, V, T, h, a0);
  }
  // 日の照り返し：明るさ4段にまとめて描く
  function hs(a, b) { var v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); }
  function glint(c, V, T, h, ang) {
    var G = 10, pr = 0.35 + h * 0.5, l = 0.45 + h * 0.6, dx = -Math.sin(ang) * l, dy = Math.cos(ang) * l, P = [null, null, null, null], i;
    for (var x = Math.floor(V.x0 / G); x * G < V.x0 + V.w; x++) for (var y = Math.floor(V.y0 / G); y * G < V.y0 + V.h; y++) {
      if (y * G < T0 || y * G > B - G) continue; var ph = hs(x, y), t = T * 1.4 + ph * 5, ep = Math.floor(t); if (hs(x * 3 + ep, y * 7) > pr * 1.6) continue;
      i = Math.min(3, Math.floor(Math.sin((t - ep) * Math.PI) * 4)); var p = P[i] || (P[i] = new Path2D()), gx = (x + hs(x, y * 5 + ep)) * G, gy = (y + hs(x * 9 + ep, y)) * G; p.moveTo(gx - dx, gy - dy); p.lineTo(gx + dx, gy + dy);
    }
    c.lineWidth = 0.22; for (i = 0; i < 4; i++) if (P[i]) { c.strokeStyle = 'rgba(220,240,250,' + (0.12 + 0.1 * h) * (i + 0.5) / 4 * 2 + ')'; c.stroke(P[i]); }
  }

  // ---------- 岸・ピット（水面の上にかぶせる） ----------
  // 場の形（CRS.V）。lineB＝スタートラインの所の岸。skew＝ラインの絵を、傾いたラインと岸に合わせてずらす（z0 の高さの x は動かさない）
  function lineB() { return CRS.V.tilt ? CRS.standZ(CRS.lineX(50)) + 1.2 : B; }
  function skew(c, z0) { var t = CRS.V.tilt, q; if (!t) return; var m = CRS.midZ(LX); q = (lineB() - Z0 - m) / (B - Z0); c.transform(1, 0, t * q, q, t * (Z0 * (1 - q) + m - (z0 || 0)), Z0 * (1 - q) + m); }
  function basin(c) { if (!CRS.V.tilt) return round(c, L, T0, R - L, B - T0, 14); c.moveTo(L, CRS.bankZ(L)); c.lineTo(R, CRS.bankZ(R)); c.lineTo(R, CRS.standZ(R) + 1.2); c.lineTo(L, CRS.standZ(L) + 1.2); c.closePath(); }
  function shore(c, V) {
    c.fillStyle = '#1a2c33'; c.beginPath(); c.rect(V.x0 - 5, V.y0 - 5, V.w + 10, V.h + 10); basin(c); c.fill('evenodd');
    c.beginPath(); basin(c); c.strokeStyle = 'rgba(190,235,250,.22)'; c.lineWidth = 0.8; c.stroke();
    if (CRS.V.tilt) { var za = CRS.standZ(L) + 1.2, zb = CRS.standZ(R) + 1.2; c.fillStyle = '#2a3f47'; c.beginPath(); c.moveTo(L, za); c.lineTo(R, zb); c.lineTo(R, za + 90); c.lineTo(L, za + 90); c.fill(); }
    else if (V.y0 + V.h > B) { c.fillStyle = '#2a3f47'; c.fillRect(L - 60, B, R - L + 120, V.y0 + V.h - B + 5); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(L, B, R - L, 0.5); }
    if (V.x0 < -215) pit(c, V);
  }
  function pit(c, V) {
    var K = PIT.K, x = K.X - 2.6, a = K.Z1 - K.DZ / 2, i;
    c.fillStyle = '#2a3f47'; c.fillRect(x - 10, a - 1, 10, B - a + 2); c.fillStyle = 'rgba(255,255,255,.35)'; for (i = 0; i <= 6; i++) c.fillRect(x, a + i * K.DZ - 0.35, 4.2, 0.7);
    c.fillStyle = 'rgba(255,255,255,.7)'; c.font = 'bold 3px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (i = 0; i < 6; i++) { c.save(); c.translate(x - 2.6, K.Z1 + i * K.DZ); c.rotate(-V.rot || 0); c.fillText(i + 1, 0, 0.2); c.restore(); }
  }

  // ---------- 浮き・帯・ターンマーク ----------
  var floats = []; (function () { for (var x = -230; x <= 230; x += 20) floats.push([x, -78]); for (var z = -78; z <= 62; z += 20) { floats.push([245, z]); if (z < 20) floats.push([-258, z]); } })();   // 外側のブイ（scene.js と同じ位置）
  function buoys(c, V, T) {
    var m = 1 / V.sc, r = Math.max(0.48, 1.2 * m); c.fillStyle = '#fbbf24'; c.beginPath(); floats.forEach(function (p) { var z = CRS.V.tilt ? Math.max(CRS.bankZ(p[0]) + 5, Math.min(CRS.standZ(p[0]) - 4, p[1])) : p[1]; if (hit(V, p[0], z, 2)) { c.moveTo(p[0] + r, z); c.arc(p[0], z, r, 0, 7); } }); c.fill();
    // 小回り防止の帯（物理の当たりと同じ区間・同じ半幅）と小回り防止ブイ
    c.lineWidth = Math.max(CRS.WALL_HALF * 2, 1.5 * m); c.strokeStyle = 'rgba(255,170,110,.75)'; c.setLineDash([1.6, 1.2]); c.beginPath(); CRS.SEGS.forEach(function (g) { CRS.midPts(g).forEach(function (x, i) { c[i ? 'lineTo' : 'moveTo'](x, CRS.midZ(x)); }); }); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#ff6a1f'; c.beginPath(); c.arc(CRS.BUOY_X, CRS.midZ(CRS.BUOY_X), Math.max(0.6, 2 * m), 0, 7); c.fill();
    [CRS.M1, CRS.M2].forEach(function (M) {
      if (!hit(V, M.x, M.z, 6)) return; var k = Math.max(1, 4 / V.sc / 1.4), q = (T * 0.5) % 1;
      c.save(); c.translate(M.x, M.z); c.scale(k, k); c.strokeStyle = 'rgba(220,245,255,' + 0.28 * (1 - q) + ')'; c.lineWidth = 0.18; c.beginPath(); c.arc(0, 0, 1.6 + q * 2.4, 0, 7); c.stroke();
      c.fillStyle = 'rgba(0,10,16,.38)'; var a = -V.rot || 0; c.beginPath(); c.arc(0.4 * Math.cos(a) - 0.5 * Math.sin(a), 0.4 * Math.sin(a) + 0.5 * Math.cos(a), 1, 0, 7); c.fill();
      c.fillStyle = '#ff6a1f'; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 0.28; c.beginPath(); c.arc(0, 0, 0.58, 0, 7); c.stroke(); c.restore();
    });
  }

  // ---------- スタート・ゴールライン ----------
  // 水に沈んだ絵：横の筋ごとに揺らした絵を別の画布に作り、半透明で1回だけ貼る（毎秒20回だけ作り直す）
  function sunk(src, ppm, n, amp) { var pad = Math.ceil(1.2 * ppm), w = canvas(src.width + pad * 2, src.height); return { src: src, w: w, g: w.getContext('2d'), pad: pad, ppm: ppm, n: n, amp: amp, t: -1 }; }
  function sway(o, T) {
    if (Math.abs(T - o.t) < 0.05) return o.w; o.t = T; var h = o.src.height / o.n, W = o.src.width; o.g.clearRect(0, 0, o.w.width, o.w.height);
    for (var i = 0; i < o.n; i++) { var p = i / o.n * o.amp[2]; o.g.drawImage(o.src, 0, Math.floor(i * h), W, Math.ceil(h) + 1, o.pad + (o.amp[0] * Math.sin(p + T * 2.6) + o.amp[1] * Math.sin(p * 2.4 - T * 4.1)) * o.ppm, Math.floor(i * h), W, Math.ceil(h) + 1); }
    return o.w;
  }
  var ck = null, gl = null;
  function checker(c, V, T, a) {   // 1マーク側へ幅10m・2.5m角（3D版 goal_line.js と同じ位置）
    if (a <= 0 || !(V.x0 < LX + 12 && V.x0 + V.w > LX - 2)) return; var W = 10, H = B - 1.2 - Z0 + 1.2, P = 6;
    if (!ck) { var s = canvas(W * P, Math.round(H * P)), g = s.getContext('2d'); for (var i = 0; i < 4; i++) for (var j = 0; j * 2.5 < H; j++) { g.fillStyle = (i + j) % 2 ? '#0d2733' : '#eaf7ff'; g.fillRect(i * 2.5 * P, j * 2.5 * P, 2.5 * P, 2.5 * P); } ck = sunk(s, P, 40, [0.35, 0.2, 31]); }
    var w = sway(ck, T); c.save(); skew(c); c.globalAlpha = 0.3 * a; c.drawImage(w, LX - ck.pad / P, Z0, w.width / P, H); c.restore();
  }
  function goalText(c, V, T, a) {   // 「GOAL」：文字の上端がゴールライン。右へ90度回して、艇が来る側に置く
    if (a <= 0 || !(V.x0 < LX + 2 && V.x0 + V.w > LX - 24)) return; var P = 8, F = 17;
    if (!gl) { var f = '900 ' + F * P + 'px "Zen Kaku Gothic New","Hiragino Kaku Gothic ProN","Noto Sans JP",sans-serif', s = canvas(8, 8), g = s.getContext('2d'); g.font = f; var m = g.measureText('GOAL'), as = m.actualBoundingBoxAscent; s.width = Math.ceil(m.width) + 8; s.height = Math.ceil(as) + 8; g = s.getContext('2d'); g.font = f; g.fillStyle = '#eaf7ff'; g.fillText('GOAL', 4, 4 + as); gl = sunk(s, P, 40, [0.55, 0.3, 9]); }
    var w = sway(gl, T); c.save(); skew(c); c.translate(LX, (Z0 + B) / 2); c.rotate(Math.PI / 2); c.globalAlpha = 0.5 * a; c.drawImage(w, -w.width / P / 2, -4 / P, w.width / P, w.height / P); c.restore();
  }
  function line(c, V) { c.fillStyle = 'rgba(255,255,255,.75)'; c.save(); skew(c); c.fillRect(LX - Math.max(0.12, 0.6 / V.sc), Z0, Math.max(0.24, 1.2 / V.sc), B - Z0); c.restore(); }

  // ---------- 岸の大時計・吹き流し ----------
  function clock(c, V, t) {   // 岸の大時計：上が丸い黒い箱と文字盤。見た目は dial.js（小さく映るので、実物の約2.4倍で描く）
    var Y = lineB() + 7, X = CRS.lineX(CRS.V.tilt ? Y : 0), r = 3.6; if (!hit(V, X, Y, 8)) return;
    c.save(); c.translate(X, Y); c.rotate(-V.rot || 0); c.fillStyle = '#1b2024'; c.beginPath(); c.arc(0, 0, r + 0.5, Math.PI, 0); c.lineTo(r + 0.5, r + 1.2); c.lineTo(-r - 0.5, r + 1.2); c.fill(); c.fillRect(-1.8, -r - 1.5, 3.6, 1.4);
    DIAL.draw(c, r, t == null || t > 1.5 ? null : t); c.restore();
  }
  function sock(c, T, e, x, y, k) {   // 風下へなびく。強いほどまっすぐ長い（単位：長さ約0.7〜4.3×k）
    var ws = e ? e.ws : 0, d = wind(e), len = ws ? 1.4 + Math.min(7, ws) * 0.42 : 0.7, fl = ws ? 0.5 / (1 + ws * 0.35) + 0.08 : 0.25, fq = 5 + ws * 1.3;
    c.save(); c.translate(x, y); c.scale(k, k); c.fillStyle = '#cfd8dc'; c.beginPath(); c.arc(0, 0, 0.38, 0, 7); c.fill(); c.rotate(ws ? Math.atan2(d[1], d[0]) : Math.PI / 2);
    for (var i = 0; i < 5; i++) { var a = i / 5, b = a + 0.2, xa = 0.4 + a * len, xb = 0.4 + b * len, wa = 0.375 - 0.175 * a, wb = 0.375 - 0.175 * b, ya = Math.sin(T * fq - a * 4) * fl * a * 1.6, yb = Math.sin(T * fq - b * 4) * fl * b * 1.6; c.fillStyle = i % 2 ? '#f4f4f4' : '#e8402a'; c.beginPath(); c.moveTo(xa, ya - wa); c.lineTo(xb, yb - wb); c.lineTo(xb, yb + wb); c.lineTo(xa, ya + wa); c.fill(); }
    c.restore();
  }
  function socks(c, V, T, e) { [[CRS.lineX(CRS.V.tilt ? 50 : 0) - 12, lineB() + (CRS.V.tilt ? 6 : 5)], [-207, (CRS.V.tilt ? CRS.bankZ(-207) : T0) - 3], [185, (CRS.V.tilt ? CRS.bankZ(185) : T0) - 3]].forEach(function (p) { if (hit(V, p[0], p[1], 9)) sock(c, T, e, p[0], p[1], 1.5); }); }
  return { skew: skew, L: L, R: R, T: T0, B: B, Z0: Z0, hit: hit, water: water, shore: shore, buoys: buoys, checker: checker, goalText: goalText, line: line, clock: clock, sock: sock, socks: socks, fonts: function () { gl = null; } };
})();

;
// ==== js/top_wake.js
// ===== 真上から見た画：引き波（TOPK） =====
// 物理が使っている波の種（艇 b.W.pts。wake.js）をそのまま読む。波頭の位置・幅・高さは WK.crest、泡は WK.foam＝見えている引き波と、艇が受ける引き波は同じもの
//  ・左右の筋：淡いうねり（濃さ＝波の高さ）と、新しい所の細い白波 ・中心：プロペラの泡
//  ・軽くするため、濃さと太さの近い所をまとめて1回で塗る（1艇 約125個の種を1つずつ塗らない）。古い所・引いた画では種を間引く
var TOPK = (function () {
  var K = { SW: 1.7, SWM: 0.36, WHITE: 0.6, FOAM: 0.62, LV: 14, GAP: 0.25 };   // SW うねりの濃さ／波高1m・SWM その上限、WHITE 白波、FOAM 泡、LV 濃さの段、GAP これより間があいた種はつながない [s]
  var buk = {};
  function put(kind, sd, al, wd) { var i = Math.round(al * K.LV * 2.5); if (i < 1) return null; var k = kind * 100000 + sd * 10000 + i * 100 + Math.round(wd * 8); return buk[k] || (buk[k] = { kind: kind, al: i / K.LV / 2.5, wd: Math.round(wd * 8) / 8, p: new Path2D() }); }
  function boat(b, t, V, q) {
    var P = b.W.pts, n = P.length; if (!n) return;
    var S = b.S, c = Math.cos(S.psi), s = Math.sin(S.psi), xs = PH.P.hullC - 1.5, U = Math.hypot(S.u, S.v), pv = null, lk = [null, null], lw = [null, null], i = -1, m = 4;
    while (i < n) {
      var p, age, o;
      if (i < 0) { p = P[0]; o = { x: S.x + c * xs, z: S.z - s * xs, hx: p.hx, hz: p.hz, U: U, cL: p.cL, cR: p.cR, aL: p.aL, aR: p.aR, t: t }; p = o; age = 0; if (t - P[0].t > K.GAP) { i = 0; continue; } }   // 艇尾までつなぐ
      else { p = P[i]; age = Math.max(0, t - p.t); }
      var e = WK.crest(p, age), nx = p.hz, nz = -p.hx, w = { x: p.x, z: p.z, t: p.t, age: age, L: [p.x + nx * e.yL, p.z + nz * e.yL], R: [p.x - nx * e.yR, p.z - nz * e.yR], e: e, f: null };
      if (age < 4.5) { var f = WK.foam(p, age), h = Math.min(f.hw, 0.45 + 0.8 * age); w.f = [p.x + nx * h, p.z + nz * h, p.x - nx * h, p.z - nz * h, f.a]; }
      var see = pv && pv.t - w.t < K.GAP * 3 && (TOPW.hit(V, w.x, w.z, m + 12) || TOPW.hit(V, pv.x, pv.z, m + 12));
      if (see) {
        for (var k = 0; k < 2; k++) {
          var A = k ? pv.R : pv.L, B = k ? w.R : w.L, a = (k ? pv.e.aR + e.aR : pv.e.aL + e.aL) / 2, wd = k ? e.wR : e.wL, ag = (pv.age + age) / 2;
          var g = put(0, k, Math.min(K.SWM, K.SW * a), Math.max(wd * 1.7, 1.6 / V.sc)); if (g) { if (lk[k] !== g) g.p.moveTo(A[0], A[1]); g.p.lineTo(B[0], B[1]); } lk[k] = g;
          g = ag < 4 ? put(1, k, K.WHITE * Math.exp(-ag / 1.3) * Math.min(1, a / 0.08), Math.max(0.3, 1 / V.sc)) : null; if (g) { if (lw[k] !== g) g.p.moveTo(A[0], A[1]); g.p.lineTo(B[0], B[1]); } lw[k] = g;
        }
        if (w.f && pv.f) { g = put(2, 0, K.FOAM * (w.f[4] + pv.f[4]) / 2, 0); if (g) { g.p.moveTo(pv.f[0], pv.f[1]); g.p.lineTo(w.f[0], w.f[1]); g.p.lineTo(w.f[2], w.f[3]); g.p.lineTo(pv.f[2], pv.f[3]); g.p.closePath(); } }
      } else lk[0] = lk[1] = lw[0] = lw[1] = null;
      pv = w; var st = i < 0 ? 1 : (age > 3 ? 2 : 1) * (V.sc < 1.6 ? 3 : 1) * (q < 1 && age > 1 ? 2 : 1); i = i >= 0 && i < n - 1 ? Math.min(n - 1, i + st) : i + 1;
    }
  }
  function draw(c, V, w, q) {
    buk = {}; if (!w.opt.wake) return; boat(w.me, w.t, V, q); for (var i = 0; i < w.rivals.length; i++) boat(w.rivals[i], w.t, V, q);
    c.lineCap = 'butt'; c.lineJoin = 'round'; var ks = Object.keys(buk);
    for (i = 0; i < ks.length; i++) { var g = buk[ks[i]]; if (g.kind === 2) { c.fillStyle = 'rgba(250,253,255,' + g.al + ')'; c.fill(g.p); } else { c.strokeStyle = (g.kind ? 'rgba(244,251,255,' : 'rgba(200,234,247,') + g.al + ')'; c.lineWidth = g.wd; c.stroke(g.p); } }
  }
  return { K: K, draw: draw };
})();

;
// ==== js/rescue.js
// ===== 救助艇（RSC） 111回目 =====
// 転覆した艇のところへ来て、選手を引き上げ、そばに止まる。絵だけの艇：レースの艇からは見えず、当たらず、レースの状態（w・b・S）には何も書かない。
// 待っている場所・速さ・引き上げる時間は仮（公式の資料では確かめていない）。画面に依存しない（node でも動く）
var RSC = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, _C = rq ? rq('./course.js') : CRS, _U = rq ? rq('./util.js') : UTL, _B = rq ? rq('./band.js') : typeof BAND !== 'undefined' ? BAND : null;
  var K = {
    WX: 251, WZ: 44, GO: 2,       // 待つ場所：マークの外側の端（中央線から WZ m）・転覆から動き出すまで [s]
    WM: 6,                        // 狭い場（変形コース）：壁・岸からこれだけ空けて待つ [m]
    V: 9, A: 2.5, TR: 1.6,        // 速さの上限 [m/s]・加減速 [m/s²]・向きを変える速さ [rad/s]
    IN: 4, AL: 9, MK: 5,          // 止まる所：転覆艇の内側 IN m。その手前 AL m から内側を寄っていく。マークからは MK m 以上離す
    LT: 3, LR: 10,                // レースの艇を待つ：LT 秒以内に、これから通る所の LR m 以内へ来る艇がいれば進まない
    GET: 5                        // 着いてから引き上げ終わるまで [s]
  };
  var w0 = null, t0 = 0, L = [];
  function racing(o) { return !o.S.cap && !o.rt && o.S.u > 2; }
  // これから通る所へ、レースの艇が来るか
  function busy(all, q, x, z) {
    return all.some(function (o) {
      if (!racing(o)) return false; var S = o.S, vx = _U.velX(S), vz = _U.velZ(S), rx = x - S.x, rz = z - S.z, v2 = vx * vx + vz * vz, t = _U.clamp((rx * vx + rz * vz) / v2, 0, K.LT);
      return Math.hypot(rx - vx * t, rz - vz * t) < K.LR;
    });
  }
  // 止まる所と、その手前の点（転覆艇は少し流されるので、毎回求める）
  function goal(q) {
    var S = q.b.S, f = _C.along(S.x, S.z), nx = -f.nx, nz = -f.nz, room = f.r || Math.abs(S.z), ax = q.x - S.x, az = q.z - S.z, s = ax * f.tx + az * f.tz >= 0 ? 1 : -1;
    if (_B && _B.of(S.x, S.z).side < 0) { nx = f.nx; nz = f.nz; }   // 通る所が線の内側のときは、外側に止まる（通り道をふさがない）
    else if (room < K.IN + K.MK) { nx = f.tx; nz = f.tz; s = 1; }   // 内側にすき間がなければ、先の側に止まる
    q.gx = S.x + nx * K.IN; q.gz = S.z + nz * K.IN; q.px = q.gx + f.tx * s * K.AL; q.pz = q.gz + f.tz * s * K.AL;
  }
  function move(q, all, h) {
    if (q.at != null) return; goal(q);
    var x = q.ph ? q.gx : q.px, z = q.ph ? q.gz : q.pz, dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz), a = Math.atan2(-dz, dx);
    if (!q.ph && d < 3) { q.ph = 1; return; } if (q.ph && d < 0.7) { q.v = 0; q.at = q.t; return; }
    var n = Math.min(d, 6), v = Math.min(K.V, Math.sqrt(2 * K.A * d) + 0.4); if (!q.ph && busy(all, q, q.x + dx / d * n, q.z + dz / d * n)) v = 0;
    var e = _U.wrapTan(a - q.psi); q.psi += _U.clamp(e, -K.TR * h, K.TR * h); if (Math.abs(e) > 0.6) v = Math.min(v, 2);
    q.v += _U.clamp(v - q.v, -K.A * 1.5 * h, K.A * h); q.x += Math.cos(q.psi) * q.v * h; q.z -= Math.sin(q.psi) * q.v * h;
  }
  // 画を描くたびに呼ぶ。前に呼んでからレースの時計が進んだ分だけ動かす。戻り値＝出ている救助艇
  function tick(w) {
    var all = [w.me].concat(w.rivals), T = w.t - t0; if (w !== w0 || T < 0) { w0 = w; L = []; T = 0; } t0 = w.t;
    L = L.filter(function (q) { return q.b.S.cap; });
    all.forEach(function (b) { if (b.S.cap && !L.some(function (q) { return q.b === b; })) { var S = b.S, sx = S.x >= 0 ? 1 : -1, n = L.length, m = (S.z >= 0 ? _C.standZ(sx * K.WX) : -_C.bankZ(sx * K.WX)) - K.WM; L.push({ b: b, x: sx * K.WX, z: (S.z >= 0 ? 1 : -1) * (m < K.WZ ? m - 6 * n : K.WZ + 6 * n), psi: sx > 0 ? Math.PI : 0, v: 0, t: 0, ph: 0, at: null }); } });
    for (; T > 1e-6; T -= 0.05) { var h = Math.min(T, 0.05); L.forEach(function (q) { q.t += h; if (q.t > K.GO) move(q, all, h); }); }
    return L;
  }
  // 選手を引き上げ終わったか
  function got(b) { return L.some(function (q) { return q.b === b && q.at != null && q.t - q.at > K.GET; }); }
  return { K: K, tick: tick, got: got };
})();
if (typeof module !== 'undefined') module.exports = RSC;

;
// ==== js/top_view.js
// ===== 真上から見た画（TOPV）：カメラ・艇・艇番と、描く順番 =====
// 世界 w（WLD）とレース r（RACE）を「読むだけ」で描く。走り・順位には手を出さない。3D版の画面のファイル（scene〜main）には依存しない
//  先に読むもの：hull・phys・course・start・pit・wake・race（計算のモジュール）、top_water・top_wake
// 使い方： var v = TOPV.make(canvas); v.size(幅, 高さ, devicePixelRatio); 毎コマ v.draw(w, r, { dt 秒, band 見えている帯 { top, bot, right（右側がふさがっているとき） } [px], focus 追う艇（なければ自分）})
//  sig（自分で動かすときだけ）：{ auto 自動運転中, rsv 技の予約中, fast 切り替わる直前, go もう戻してよい, ok 戻した }。艇のまわりの輪の色・塗り・文字で知らせる。渡さなければ2D版の黄色い破線の輪
//  up：true＝追う艇を画面の真ん中・艇首を真上に固定し、水面のほうを回す（71回目・ユーザー要望）。false＝いままでどおり、画面の右がいつも1マーク側
//  座標：v.V ＝ { x0, y0, w, h 見えている範囲を囲む四角 [m]（描く・描かないの判定用）, sc 倍率, rot 画面の回転, cx, cy, px, py カメラ }。世界→画面は scr()
//  v.mode：'std' 標準（2D版と同じ大きさ）・'near' 近く・'all' コース全体
var TOPV = (function () {
  var BOAT = [null, { bg: '#f4f4f1', fg: '#111' }, { bg: '#1c1c1c', fg: '#fff' }, { bg: '#d8262f', fg: '#fff' }, { bg: '#1e5bd0', fg: '#fff' }, { bg: '#f3cd1c', fg: '#111' }, { bg: '#1c9a4b', fg: '#fff' }];   // 2D版の枠の色
  var K = { MINPX: 11, NEAR: 2, RATE: 15, ZR: 5, STT: 5, SIGR: 19, AHEAD: 60, LR: 6.5, LR0: 5.2 };   // MINPX 艇の長さの最小 [px]（それより大きく映るときは実寸）、NEAR 「近く」の倍率、RATE・ZR カメラと倍率が追う速さ [1/s]、STT スタート後にSTを出す時間 [s]、SIGR 知らせの輪の最小の半径 [px]、AHEAD 艇首を上にするとき、前にこれだけは映す [m]、LR・LR0 艇番の丸の半径のふだんの下限と、艇の間（約2.8m）が狭く映るときの下限 [px]（横長の画面で倍率を下げる）
  var HP = new Path2D(); (function () { var H = HULL.HW, i; H.forEach(function (p, j) { j ? HP.lineTo(p[0], p[1]) : HP.moveTo(p[0], p[1]); }); for (i = H.length - 2; i >= 0; i--) HP.lineTo(H[i][0], -H[i][1]); HP.closePath(); })();   // 艇の輪郭＝物理・3Dの模型と同じ形
  function sprite(w, h, dpr, f) { var c = document.createElement('canvas'); c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr); var g = c.getContext('2d'); g.scale(dpr, dpr); f(g); return { c: c, w: w, h: h }; }

  function make(cv) {
    var c = cv.getContext('2d', { alpha: false }), v = { cv: cv, mode: 'std', q: 2, W: 0, H: 0, sc: 0, cam: { x: 0, y: 0 }, cy: null, cx: 0, V: null, T: 0 }, spr = {}, vg = null, ln = { r: null, off: null, goal: null }, slow = { t: 0, n: 0 }, dp = 1, box = null;
    v.size = function (W, H, dpr) { box = [W, H, dpr]; dp = Math.min(dpr || 1, [1, 1.5, 2][v.q]); v.W = W; v.H = H; cv.width = Math.round(W * dp); cv.height = Math.round(H * dp); spr = {}; vg = null; };
    v.setQ = function (q) { v.q = q; if (box) v.size(box[0], box[1], box[2]); };
    v.fonts = function () { spr = {}; TOPW.fonts(); };   // 字体が読み込まれたら艇番を作り直す
    v.cut = function () { v.cy = null; };                 // 次のコマで、カメラをなめらかに動かさず一気に合わせる

    // ---------- カメラ ----------
    function camera(S, o) {
      if (o.up && v.mode !== 'all') { camUp(S, o); return; }
      var b = o.band || { top: 0, bot: v.H }, Hv = Math.max(60, b.bot - b.top), std = Math.max(2.6, Math.min(9, v.W / 100, Hv / 70)), all = v.mode === 'all';
      var sc = all ? Math.min(v.W / 536, Hv / (176 + 500 * Math.abs(CRS.V.tilt))) : std * (v.mode === 'near' ? K.NEAR : 1), tx = all ? 0 : S.x + PH.P.hullC * Math.cos(S.psi), ty = all ? (TOPW.T + TOPW.B + 12) / 2 : S.z - PH.P.hullC * Math.sin(S.psi), cy = (b.top + b.bot) / 2, cx = all || b.right == null ? v.W / 2 : b.right / 2;
      if (v.cy == null || !all && Math.hypot(tx - v.cam.x, ty - v.cam.y) > 400) { v.sc = sc; v.cam.x = tx; v.cam.y = ty; v.cy = cy; v.cx = cx; }
      var k = 1 - Math.exp(-o.dt * K.RATE), z = 1 - Math.exp(-o.dt * K.ZR), far = Math.hypot(tx - v.cam.x, ty - v.cam.y) > 12; if (far) k = 1 - Math.exp(-o.dt * 6);
      v.sc += (sc - v.sc) * z; v.cy += (cy - v.cy) * z; v.cx += (cx - v.cx) * z; v.cam.x += (tx - v.cam.x) * k; v.cam.y += (ty - v.cam.y) * k;
      frameV(Math.atan(CRS.V.tilt));   // 変形コース：画面ではスタンドを真横に置く（斜めになるのはマークを結ぶ線）
    }
    // 艇首が真上：位置と向きは遅らせずに合わせる（艇は画面の真ん中から動かない）。倍率だけなめらかに
    function camUp(S, o) {
      var b = o.band || { top: 0, bot: v.H }, sc = Math.max(2.6, Math.min(9, v.W / 100, Math.max(60, b.bot - b.top) / 70, v.H / 2 / K.AHEAD)) * (v.mode === 'near' ? K.NEAR : 1);
      v.sc = v.cy == null ? sc : v.sc + (sc - v.sc) * (1 - Math.exp(-o.dt * K.ZR)); v.cx = v.W / 2; v.cy = v.H / 2; v.cam.x = S.x + PH.P.hullC * Math.cos(S.psi); v.cam.y = S.z - PH.P.hullC * Math.sin(S.psi);
      frameV(S.psi - Math.PI / 2);
    }
    function frameV(rot) {
      var a = Math.cos(rot), s = Math.sin(rot), l = v.cx, r = v.W - v.cx, t = v.cy, b = v.H - v.cy, X = [], Y = []; [[-l, -t], [r, -t], [-l, b], [r, b]].forEach(function (p) { X.push((p[0] * a + p[1] * s) / v.sc); Y.push((p[1] * a - p[0] * s) / v.sc); });
      var x = Math.min.apply(0, X), y = Math.min.apply(0, Y); v.V = { x0: v.cam.x + x, y0: v.cam.y + y, w: Math.max.apply(0, X) - x, h: Math.max.apply(0, Y) - y, sc: v.sc, rot: rot, ca: a, sa: s, cx: v.cx, cy: v.cy, px: v.cam.x, py: v.cam.y };
    }
    function scr(x, y) { var V = v.V, X = (x - V.px) * V.sc, Y = (y - V.py) * V.sc; return { x: V.cx + X * V.ca - Y * V.sa, y: V.cy + X * V.sa + Y * V.ca }; }
    function hull(S) { return scr(S.x + PH.P.hullC * Math.cos(S.psi), S.z - PH.P.hullC * Math.sin(S.psi)); }   // 艇体の中央の、画面での位置
    // ---------- ライン ----------
    // 市松：スタートを越えるまでと、最終周の1マークを回ったあと（3D版の決まり。goal_line.js と同じ）。「GOAL」：先頭が最終周の2マークを出たとき（2D版）
    function lines(w, r, f, dt) {
      if (ln.r !== r) ln = { r: r, a: 1, g: 0 }; if (!r) { TOPW.checker(c, v.V, v.T, 0.7); return; }
      var e = r.es.filter(function (q) { return q.b === f; })[0], X = CRS.M1.x - CRS.LINE_X, RR = Math.PI * RACE.K.R0, last = (r.laps - 1) * RACE.LEN;
      var on = !e || !e.at.length && !e.dq || e.fin == null && !e.dq && e.at.length >= r.laps && e.q >= last + X + RR, go = r.order[0] && r.order[0].q >= last + X + 2 * RR + CRS.M1.x - CRS.M2.x;
      ln.a += Math.max(-dt, Math.min(dt / 0.8, (on ? 1 : 0) - ln.a)); ln.g += Math.max(-dt, Math.min(dt / 0.8, (go ? 1 : 0) - ln.g));
      TOPW.checker(c, v.V, v.T, ln.a); TOPW.goalText(c, v.V, v.T, ln.g); TOPW.line(c, v.V);
    }
    // 事故のときに通る線（band_draw.js の点）：赤い線と、入ってはいけない側の薄い赤
    function wband(w) {
      var P = typeof BANDV !== 'undefined' && w === world ? BANDV.poly() : null, i; if (!P) return;
      c.beginPath(); P.forEach(function (p, i) { i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); for (i = P.length - 1; i >= 0; i--) c.lineTo(P[i][2], P[i][3]); c.closePath(); c.fillStyle = 'rgba(232,24,24,.3)'; c.fill();
      c.beginPath(); P.forEach(function (p, i) { i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.strokeStyle = '#ff2a20'; c.lineWidth = Math.max(1, 3 / v.sc); c.stroke();
    }
    // 自分で動かす艇だけ：ピットから待機位置への通り道、起こしたあとの黄色いバー（起こしの目安が基準。start.js の barX）
    function guides(w, f) {
      if (f !== w.me || f.auto) return; var m = 1 / v.sc;
      if (PIT.on(f)) { var P = f.pt.P, a = true; c.strokeStyle = 'rgba(255,220,70,.85)'; c.lineWidth = Math.max(0.45, 2 * m); c.setLineDash([2.2, 1.8]); c.lineDashOffset = -v.T * 3; c.beginPath(); for (var i = 0; i < P.p.length && P.S[i] < P.sA + 8; i += 2) if (P.S[i] > f.pt.s + 3) { a ? c.moveTo(P.p[i][0], P.p[i][1]) : c.lineTo(P.p[i][0], P.p[i][1]); a = false; } c.stroke(); c.setLineDash([]); return; }
      var x = STG.barX(w, f); if (x == null) return; var rgb = '255,210,63', h = TOPW.B - TOPW.Z0, g = c.createLinearGradient(x - 9, 0, x, 0); g.addColorStop(0, 'rgba(' + rgb + ',0)'); g.addColorStop(1, 'rgba(' + rgb + ',.42)'); c.fillStyle = g; c.save(); TOPW.skew(c, f.S.z); c.fillRect(x - 9, TOPW.Z0, 9, h); c.fillStyle = 'rgb(' + rgb + ')'; c.fillRect(x - m, TOPW.Z0, m * 1.5, h); c.restore();
    }
    // ---------- 追っている艇の輪 ----------
    // 2D版の輪：やわらかい光と、ゆっくり回る破線
    function glow(x, y, k, rgb) {
      var g = spr['g' + rgb] || (spr['g' + rgb] = sprite(128, 128, 1, function (q) { var r = q.createRadialGradient(64, 64, 8, 64, 64, 64); r.addColorStop(0, 'rgba(' + rgb + ',.55)'); r.addColorStop(0.6, 'rgba(' + rgb + ',.22)'); r.addColorStop(1, 'rgba(' + rgb + ',0)'); q.fillStyle = r; q.fillRect(0, 0, 128, 128); }));
      var R = (5.6 + 0.9 * Math.sin(v.T * 3.85)) * k, a = v.T * 0.5236; c.drawImage(g.c, x - R, y - R, R * 2, R * 2); c.strokeStyle = 'rgba(' + rgb + ',.6)'; c.lineWidth = Math.max(0.55 * k, 2 / v.sc); c.lineCap = 'butt';
      for (var i = 0; i < 3; i++) { c.beginPath(); c.arc(x, y, 3.9 * k, a + i * 2.0944, a + i * 2.0944 + 1.92); c.stroke(); }
    }
    // 自分で動かすときの輪：色の意味は3D版の進行方向の円と同じ。水色の破線＝ふだん、黄色で塗る＝技の予約中、黄色の太い輪＝自動、緑の太い輪＝戻してよい
    function ringR(k) { return Math.max(3.9 * k, K.SIGR / v.sc); }
    function signal(x, y, k, s) {
      if (!s.auto && !s.rsv && !s.go && !s.ok) { glow(x, y, k, '77,252,255'); return; }
      var r = ringR(k), g = !s.auto && (s.go || s.ok); c.beginPath(); c.arc(x, y, r, 0, 7);
      if (s.rsv && !g) { c.fillStyle = 'rgba(255,216,74,.42)'; c.fill(); }
      c.strokeStyle = 'rgba(6,18,26,.55)'; c.lineWidth = 6 / v.sc; c.stroke(); c.strokeStyle = g ? '#35f07a' : '#ffd84a'; c.lineWidth = (s.auto ? 3 : 4) / v.sc; c.stroke();
    }
    // 79回目：体力。輪の外側の弧（1周＝100。真上から時計回り）。見方は一人称の進行方向の円（vel_dir.js）と同じ。暗い所は使った分、技1回分を切ったら赤
    function stam(b, x, y, k) {
      if (!b.sk) return; var a = Math.max(0, b.sk.stam), r = ringR(k) + 7 / v.sc, s0 = -Math.PI / 2 - v.V.rot, t = Math.PI / 50; c.lineCap = 'butt'; c.lineWidth = 4 / v.sc;
      c.strokeStyle = 'rgba(6,18,26,.6)'; c.beginPath(); c.arc(x, y, r, s0, s0 + b.ab.stam * t); c.stroke();
      if (a > 0) { c.strokeStyle = a < TEC.K.COST ? '#ff5a4a' : '#5fe08a'; c.beginPath(); c.arc(x, y, r, s0, s0 + a * t); c.stroke(); }
    }
    // 輪の下の文字：AUTO（ふだん0.8秒・切り替わる直前0.15秒の点滅）、「戻す」。戻り値＝文字の場所（名札がよける）
    function word(S, s) { return !s ? '' : s.auto || s.fast ? 'AUTO' : s.go ? '戻す' : ''; }
    function wordAt(S) { var k = Math.max(1, K.MINPX / (3 * v.sc)), p = hull(S); return { x: p.x, y: p.y + ringR(k) * v.sc + 21 }; }
    function drawWord(S, s) {
      var t = word(S, s), per, p; if (!t) return; if (t === 'AUTO') { per = s.fast ? 0.15 : 0.8; if (v.T % per > per * (s.fast ? 0.55 : 0.65)) return; } p = wordAt(S);
      c.font = '900 18px "Zen Kaku Gothic New","Hiragino Sans",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = '#0b1418'; c.strokeText(t, p.x, p.y); c.fillStyle = t === 'AUTO' ? '#ffd84a' : '#35f07a'; c.fillText(t, p.x, p.y);
    }
    // ---------- 艇 ----------
    // 転覆した艇：裏返しの艇底（V字の筋・水の上に出たプロペラ側）と、投げ出された側の水面に浮く選手のヘルメット
    function over(S, C, px, got) {
      c.fillStyle = '#d9d2c0'; c.fill(HP); c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = px; c.stroke(HP);
      c.strokeStyle = 'rgba(70,60,45,.55)'; c.lineWidth = 0.09; c.beginPath(); c.moveTo(1.3, 0); c.lineTo(-1.4, 0); c.moveTo(1.0, 0.3); c.lineTo(-1.4, 0.42); c.moveTo(1.0, -0.3); c.lineTo(-1.4, -0.42); c.stroke();
      c.fillStyle = '#10181d'; c.fillRect(-1.95, -0.13, 0.6, 0.26);
      if (got) return; var y = -S.cap * 1.5; c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 0.1; c.beginPath(); c.arc(-0.7, y, 0.55, 0, 7); c.stroke();
      c.fillStyle = C.bg; c.beginPath(); c.arc(-0.7, y, 0.32, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = px; c.stroke();
    }
    function boat(b, me, sg) {
      var S = b.S, C = BOAT[b.fr], k = Math.max(1, K.MINPX / (3 * v.sc)), px = 1 / (v.sc * k), x = S.x + PH.P.hullC * Math.cos(S.psi), y = S.z - PH.P.hullC * Math.sin(S.psi);
      if (!TOPW.hit(v.V, x, y, 10)) return;
      if (me) { if (sg) signal(x, y, k, sg); else glow(x, y, k, '255,210,63'); stam(b, x, y, k); }
      c.save(); if (b.rt && !me) c.globalAlpha = 0.45; c.translate(x, y); c.rotate(-S.psi); c.scale(k, k);   // 競走から外れた艇（F・L）は半透明
      c.save(); var ca = Math.cos(S.psi - v.V.rot), sa = Math.sin(S.psi - v.V.rot); c.translate(0.3 * ca - 0.38 * sa, 0.3 * sa + 0.38 * ca); c.fillStyle = 'rgba(0,8,14,.34)'; c.fill(HP); c.restore();   // 影はいつも画面の右下
      if (S.cap) { over(S, C, px, RSC.got(b)); c.restore(); return; }
      c.save(); c.translate(-1.5, 0); c.rotate(-S.delta); c.fillStyle = '#10181d'; c.fillRect(-0.5, -0.17, 0.65, 0.34); c.restore();   // モーター（振れ角どおり）
      c.fillStyle = C.bg; c.fill(HP); c.strokeStyle = b.fr === 2 ? '#aab4b9' : 'rgba(0,0,0,.6)'; c.lineWidth = px; c.stroke(HP);
      c.strokeStyle = b.fr === 1 || b.fr === 5 ? 'rgba(0,0,0,.3)' : 'rgba(255,255,255,.45)'; c.lineWidth = 0.12; c.beginPath(); c.moveTo(1.25, 0); c.lineTo(0.2, 0); c.stroke();
      c.fillStyle = 'rgba(6,14,20,.75)'; c.fillRect(-1.2, -0.42, 1.1, 0.84); c.fillStyle = C.fg; c.beginPath(); c.arc(-0.6 + (S.xr || 0), -(S.yr || 0), 0.3, 0, 7); c.fill();   // ヘルメット：体重移動（xr・yr）どおりに動く
      c.restore();
    }
    // 救助艇（rescue.js）：白い艇体にオレンジの帯、乗員2人。引き上げた選手は艇の中に乗る
    function rescue(q) {
      if (!TOPW.hit(v.V, q.x, q.z, 10)) return; var k = Math.max(1, K.MINPX / (3 * v.sc)), px = 1 / (v.sc * k);
      c.save(); c.translate(q.x, q.z); c.rotate(-q.psi); c.scale(k, k);
      if (q.v > 1) { c.strokeStyle = 'rgba(235,250,255,' + 0.05 * q.v + ')'; c.lineWidth = 0.35; c.beginPath(); c.moveTo(-1.9, 0.6); c.lineTo(-7, 1.7); c.moveTo(-1.9, -0.6); c.lineTo(-7, -1.7); c.stroke(); }
      c.beginPath(); c.moveTo(2.3, 0); c.quadraticCurveTo(1.7, 0.9, 0.5, 0.95); c.lineTo(-2, 0.9); c.lineTo(-2, -0.9); c.lineTo(0.5, -0.95); c.quadraticCurveTo(1.7, -0.9, 2.3, 0); c.closePath();
      c.fillStyle = '#f6f8f8'; c.fill(); c.strokeStyle = '#ff6a1f'; c.lineWidth = Math.max(0.24, 1.5 * px); c.stroke();
      c.fillStyle = 'rgba(20,40,50,.35)'; c.fillRect(-1.6, -0.55, 2.2, 1.1); c.fillStyle = '#ff6a1f'; [[0.2, 0], [-1.1, 0.25]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 0.27, 0, 7); c.fill(); });
      if (RSC.got(q.b)) { c.fillStyle = BOAT[q.b.fr].bg; c.beginPath(); c.arc(-0.5, -0.25, 0.28, 0, 7); c.fill(); }
      // パトランプ：赤い光の筋が回る（一人称と同じ角度）
      var g = c.createRadialGradient(-0.1, 0, 0, -0.1, 0, 8), t = typeof RSCV !== 'undefined' ? -RSCV.ang(performance.now() / 1000) : 0; g.addColorStop(0, 'rgba(255,60,40,.95)'); g.addColorStop(0.25, 'rgba(255,40,30,.55)'); g.addColorStop(1, 'rgba(255,20,10,0)'); c.fillStyle = g;
      [0, Math.PI].forEach(function (o) { c.beginPath(); c.moveTo(-0.1, 0); c.arc(-0.1, 0, 8, t + o - 0.38, t + o + 0.38); c.closePath(); c.fill(); });
      c.fillStyle = '#ff2a18'; c.strokeStyle = '#fff'; c.lineWidth = Math.max(0.1, px); c.beginPath(); c.arc(-0.1, 0, 0.42, 0, 7); c.fill(); c.stroke();
      c.restore();
    }
    // ---------- 艇番 ----------
    // 艇の上に重ねて載せる（209回目、の依頼）。艇が小さく映るときは丸で艇が隠れるので、丸から艇首の向きへ先を出して向きが分かるようにする
    function labels(w, r, bs, f, up) {
      var t = STG.clock(w); c.textBaseline = 'middle';
      bs.slice().sort(function (a, b) { return (a === f) - (b === f) || b.fr - a.fr; }).forEach(function (b) {
        var p = hull(b.S), n = b.fr, C = BOAT[n], me = b === f, lr = Math.max(K.LR0, Math.min(K.LR, 1.85 * v.sc), Math.min(9, 1.3 * v.sc)) * (me && v.sc > 4 ? 1.15 : 1), m = lr + 5; if (p.x < -20 || p.y < -20 || p.x > v.W + 20 || p.y > v.H + 20) return;
        if (!b.S.cap && 1.5 * v.sc < lr + 4) { c.save(); c.translate(p.x, p.y); c.rotate(v.V.rot - b.S.psi); c.beginPath(); c.moveTo(lr * 0.45, -lr * 0.86); c.lineTo(lr + 5, 0); c.lineTo(lr * 0.45, lr * 0.86); c.closePath(); c.fillStyle = C.bg; c.fill(); c.strokeStyle = me ? '#ffd23f' : 'rgba(255,255,255,.8)'; c.lineWidth = me ? 1.8 : 1; c.lineJoin = 'round'; c.stroke(); c.restore(); }
        var id = n + '_' + me + '_' + lr.toFixed(1), s = spr[id] || (spr[id] = sprite(m * 2, m * 2, dp, function (g) {
          g.fillStyle = C.bg; g.beginPath(); g.arc(m, m, lr, 0, 7); g.fill(); g.strokeStyle = me ? '#ffd23f' : 'rgba(255,255,255,.8)'; g.lineWidth = me ? 1.8 : 1; g.stroke();
          g.fillStyle = C.fg; g.font = '800 ' + lr * 1.75 + 'px "Barlow Condensed",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, m, m + 0.6);
        }));
        c.drawImage(s.c, p.x - m, p.y - m, m * 2, m * 2);
        var e = r && r.es.filter(function (q) { return q.b === b; })[0]; if (!e) return; c.textAlign = 'left';
        if (e.dq) { c.fillStyle = '#ff8a8d'; c.font = '900 13px "Zen Kaku Gothic New",sans-serif'; c.fillText(e.dq, p.x + lr + 7, p.y); }
        else if (!up && e.at.length && t != null && t < K.STT && v.mode !== 'all') { c.fillStyle = '#e9f4f8'; c.font = '600 13px "Barlow Condensed",sans-serif'; c.fillText(STG.stText(RACE.stOf(r, e), ''), p.x + lr + 7, p.y + 1); }   // 艇首が上の画では艇が横に並んで重なるので出さない（全艇のSTの表が別に出る）
      });
    }
    // 重いときは画質を自動で下げる（1秒あたり45コマを切る状態が2秒続いたら1段）
    function watch(dt) { if (!(dt > 0) || dt > 0.2) return; slow.t += dt; slow.n++; if (slow.t > 2) { if (slow.n / slow.t < 45 && v.q > 0 && slow.warm) v.setQ(v.q - 1); slow = { t: 0, n: 0, warm: true }; } }

    v.draw = function (w, r, o) {
      o = o || {}; var dt = o.dt == null ? 1 / 60 : o.dt, f = o.focus || w.me, e = w.opt.env, bs = [w.me].concat(w.rivals), d; if (o.auto !== false) watch(dt); v.T += dt; camera(f.S, { dt: dt, band: o.band, up: o.up }); d = dp * v.sc;
      var m = v.V, A = d * m.ca, B = d * m.sa; c.setTransform(A, B, -B, A, dp * m.cx - A * m.px + B * m.py, dp * m.cy - B * m.px - A * m.py);
      TOPW.water(c, v.V, v.T, e, v.q, w.opt.flow); if (typeof FLOWV !== 'undefined') FLOWV.top(c, v.V, v.T, w.opt.flow); wband(w); lines(w, r, f, dt); TOPK.draw(c, v.V, w, v.q); TOPW.buoys(c, v.V, v.T); TOPW.shore(c, v.V); TOPW.clock(c, v.V, STG.clock(w)); TOPW.socks(c, v.V, v.T, e); guides(w, f); if (o.under) o.under(c, v.V);
      RSC.tick(w).forEach(rescue);
      bs.forEach(function (b) { if (b !== f) boat(b, false); }); boat(f, true, o.sig);
      c.setTransform(dp, 0, 0, dp, 0, 0);
      if (v.q > 0) { if (!vg) { vg = c.createRadialGradient(v.W / 2, v.H / 2, Math.min(v.W, v.H) * 0.35, v.W / 2, v.H / 2, Math.hypot(v.W, v.H) * 0.62); vg.addColorStop(0, 'rgba(2,10,16,0)'); vg.addColorStop(1, 'rgba(2,10,16,.42)'); } c.fillStyle = vg; c.fillRect(0, 0, v.W, v.H); }
      labels(w, r, bs, f, o.up); drawWord(f.S, o.sig);
    };
    return v;
  }
  return { K: K, BOAT: BOAT, make: make };
})();

;
// ==== js/top_hud.js
// ===== 真上から見た画：上に重ねる情報（TOPH） =====
// 右上に「風」「コース図」、スタート前は透ける大時計。世界を読むだけ。左上の順位と周回は、一人称と同じ枠（index.html の #hud）を使う（79回目。前は速さ・体力・順位の札）。体力は自艇の輪の外側（top_view.js）
// 使い方： var h = TOPH.make(入れもの, { clock: false }); 毎コマ h.draw(w, 追う艇, dt, 画の回転); h.band() ＝ 情報の下端 [px]
//  コース図と風は1秒に15回だけ書き換える（軽くするため）
var TOPH = (function () {
  function tag(p, n, k, h) { var e = document.createElement(n); if (k) e.className = k; if (h != null) e.innerHTML = h; p.appendChild(e); return e; }
  function fit(cv) { var d = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight, x = cv.getContext('2d'); if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); } x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, W, H); return { x: x, W: W, H: H }; }

  function make(root, o) {   // o.clock＝false：大時計を出さない（3D版の画面の大時計を使うとき）
    var hud = tag(root, 'div', 'tv-hud'), rr = tag(hud, 'div', 'tv-r'), sock = tag(rr, 'canvas', 'tv-sock'), mini = tag(rr, 'canvas', 'tv-mini'), clk = tag(root, 'canvas', 'tv-clock'); clk.hidden = true;
    var T = 0, a2 = 9, me = null; sock.setAttribute('aria-hidden', 'true'); mini.setAttribute('aria-hidden', 'true'); clk.setAttribute('aria-hidden', 'true');
    function drawSock(w, rot) { var q = fit(sock), e = w.opt.env, ws = e ? e.ws : 0, d = { tail: [1, 0], head: [-1, 0], left: [0, 1], right: [0, -1] }[ws ? e.dir : 'left'], ah = q.H - 14, sp = rot ? Math.min(q.W - 12, ah - 6) : d[0] ? q.W - 12 : ah - 6, k = sp / 4.6; q.x.save(); q.x.translate(q.W / 2, 3 + ah / 2); q.x.rotate(rot || 0); TOPW.sock(q.x, T, e, -d[0] * sp / 2, -d[1] * sp / 2, k); q.x.restore(); q.x.fillStyle = 'rgba(255,255,255,.92)'; q.x.font = 'bold 10px sans-serif'; q.x.textAlign = 'center'; q.x.fillText(ws ? ws + 'm' : '無風', q.W / 2, q.H - 4); }
    function drawMini(w, f) {
      var q = fit(mini), x = q.x, k = Math.min((q.W - 10) / 520, (q.H - 6) / 150), R = 20, a = CRS.M1.x; x.translate(q.W / 2, q.H / 2 - 4 * k); x.scale(k, k); x.rotate(Math.atan(CRS.V.tilt)); x.lineWidth = 1.2 / k; x.strokeStyle = 'rgba(160,215,235,.4)'; x.beginPath(); x.arc(a, 0, R, -Math.PI / 2, Math.PI / 2); x.arc(-a, 0, R, Math.PI / 2, Math.PI * 1.5); x.closePath(); x.stroke();
      x.strokeStyle = 'rgba(255,255,255,.6)'; x.beginPath(); x.moveTo(CRS.lineX(3 + CRS.midZ(CRS.LINE_X)), 3 + CRS.midZ(CRS.LINE_X)); var zs = Math.min(60, CRS.standZ(CRS.LINE_X) - 2); x.lineTo(CRS.lineX(zs), zs); x.stroke(); x.fillStyle = '#ff6a1f'; [a, -a].forEach(function (m) { x.beginPath(); x.arc(m, 0, 1.8 / k, 0, 7); x.fill(); });
      [w.me].concat(w.rivals).filter(function (b) { return b !== f; }).concat(f).forEach(function (b) { var s = b === f; x.fillStyle = TOPV.BOAT[b.fr].bg; x.strokeStyle = s ? '#ffd23f' : 'rgba(0,0,0,.6)'; x.lineWidth = (s ? 2 : 0.8) / k; x.beginPath(); x.arc(b.S.x, b.S.z, (s ? 3.6 : 2.6) / k, 0, 7); x.fill(); x.stroke(); });
    }
    // 大時計：待機位置に入ってから、起こすまで（2D版：起こしたら消す）。1周12秒、目盛りの数字＝スタートまでの秒数
    function bigClock(w, f) {
      var t = STG.clock(w), on = !(o && o.clock === false) && t != null && !PIT.on(f) && f.sg && f.sg.oko == null && !f.sg.over && t < STG.K.LATE; if (clk.hidden === on) clk.hidden = !on; if (!on) return;
      var q = fit(clk), x = q.x; x.translate(q.W / 2, q.H / 2); DIAL.draw(x, Math.max(8, Math.min(q.W, q.H) / 2 - 4), t, { px: 512, a: 0.8, dim: t < -12 });
    }
    return {
      el: hud, band: function () { return hud.getBoundingClientRect().bottom; },
      draw: function (w, f, dt, rot) {   // rot：真上の画の回転。吹き流しを、画の中の風向きと合わせる
        T += dt; a2 += dt; if (f !== me) { me = f; a2 = 9; } bigClock(w, f);
        if (a2 > 1 / 15) { a2 = 0; drawMini(w, f); drawSock(w, rot); }
      }
    };
  }
  return { make: make };
})();

;
// ==== js/top_ui.js
// 一人称3D — 真上から見た画への切り替え（TOPUI）。3D版の画面と、真上から見た画（top_*.js）をつなぐ
// ※ 走り・入力・技・スタートの画面は3D版のものをそのまま使い、絵だけを入れ替える。真上の間は3Dを描かない（重さは2Dの分だけ）
var TOPUI = (function () {
  var cv = document.createElement('canvas'), root = document.createElement('div'), bt = document.createElement('button'), v, h, on = false, r0 = null;
  cv.id = 'topCv'; root.id = 'topHud'; cvs.insertAdjacentElement('afterend', cv); cv.insertAdjacentElement('afterend', root); bt.id = 'topBtn'; document.getElementById('resOpen').parentNode.prepend(bt); v = TOPV.make(cv); h = TOPH.make(root, { clock: false });
  function size() { if (on) v.size(innerWidth, innerHeight, window.devicePixelRatio || 1); }
  // 自分が転覆したとき：コース全体を真上から見る画へ切り替え、レースをやり直すまで戻さない（ふだんの切り替えの記憶は変えない）
  var was = null;
  function wreck(k) { if (k === (was != null)) return; if (k) { was = on; v.mode = 'all'; on = true; size(); v.cut(); } else { on = was; was = null; v.mode = 'std'; if (on) { size(); v.cut(); } } document.body.classList.toggle('topv', on); bt.hidden = k; bt.textContent = on ? '一人称' : '真上'; }
  function set(k) { on = k; document.body.classList.toggle('topv', on); bt.textContent = on ? '一人称' : '真上'; if (on) { size(); v.cut(); } try { localStorage.setItem('fpvTop', on ? '1' : ''); } catch (e) {} }
  bt.addEventListener('click', function () { set(!on); }); addEventListener('resize', size); if (document.fonts) document.fonts.ready.then(v.fonts);
  var k = ''; try { k = localStorage.getItem('fpvTop'); } catch (e) {} set(!!k);   // 何も覚えていなければ、今までどおり一人称で始める
  // 輪で知らせること。条件は進行方向の円（vel_dir.js）と同じ
  var sg = {};
  function sig(b) { var g = turnGuide.st; sg.auto = WLD.driven(b); sg.rsv = !sg.auto && TECUI.reserved(); sg.fast = !b.auto && b.cr == null && b.wd == null && !!TEC.soon(b, world.t); sg.go = !sg.auto && !!g && g.go; sg.ok = !sg.auto && !!g && !g.go && g.done; return sg; }
  return { on: function () { return on; }, wreck: wreck, draw: function (dt) { if (race !== r0) { r0 = race; v.cut(); } var g = stickGeom(), land = innerWidth > innerHeight; v.draw(world, race, { dt: dt, up: true, under: COACHV.top, band: { top: h.band() + 6, bot: land ? innerHeight : g.cy - g.R - 30 }, sig: world.me.S.cap ? null : sig(world.me) }); h.draw(world, world.me, dt, v.V.rot); } };
})();

;
// ==== js/replay.js
// 一人称3D — 俯瞰リプレイの画面（RPV）：replay_rec.js の記録を、真上から見た画（top_view.js）で再生する
// ※ レースの世界（world・race）には触らない。記録から、描くためだけの入れ物を作って渡す。引き波は、記録した動きから本番と同じ式（WK.emit）で立て直す
//  RPV.open(D, { marks: [{ t 大時計の秒, label, text }], onClose })  marks＝場面の並びに足す目印（師匠の助言など）。その場面を通ると text を出す
var RPV = (function () {
  var K = { SHOW: 6, HZ: 10, LEAD: 3, SPD: [0.5, 1, 2, 4] };   // SHOW 助言の文を出しておく時間 [s]、HZ 文字を書き換える回数 [1/s]、LEAD 場面の何秒前へ飛ぶか、SPD 再生の速さ
  var box = document.getElementById('rpBox'), D = null, opt = null, v = null, h = null, w = null, r = null, B = [], t = 0, tw = null, run = false, spd = 1, fol = 0, all = false, sc = [], acc = 9, was = '', cur = null;
  box.innerHTML = '<canvas id="rpCv"></canvas><div id="rpHud"></div>' +
    '<div class="rp-tl"><b id="rpAt"></b><span id="rpClk"></span><div id="rpOrd" aria-label="順位"></div></div><button id="rpX">閉じる</button>' +
    '<div class="rp-bt"><p id="rpTx" hidden></p><div class="rp-sc" id="rpSc"></div><div class="rp-sk"><button id="rpGo" aria-label="再生・一時停止"></button><input id="rpBar" type="range" step="0.1" aria-label="場面の位置"><button id="rpSp" aria-label="再生の速さ"></button></div><div class="rp-fo" id="rpFo"></div></div>';
  function el(i) { return document.getElementById(i); }
  function btn(p, tx, f, c) { var b = document.createElement('button'); b.textContent = tx; if (c) b.className = c; b.onclick = f; p.appendChild(b); return b; }
  function css(fr) { var C = TOPV.BOAT[fr]; return 'background:' + C.bg + ';color:' + C.fg; }

  // ---------- 記録 → 描く用の入れ物 ----------
  function world_() {
    B = D.bs.map(function (q) { return { fr: q.fr, co: q.co, S: {}, W: WK.make(), A: {}, auto: true, rt: null, ab: { stam: q.stam }, sk: q.stam == null ? null : { stam: 0 }, q: q }; });
    w = { t: 0, go: true, sg: { t0: 0 }, opt: { env: D.env, wake: D.wake, flow: D.flow || 0 }, me: B[0], rivals: B.slice(1), ev: {} };
    r = { w: w, laps: D.laps, t0: 0, es: B.map(function (b) { return { b: b, at: [], fin: null, dq: '', q: 0 }; }), order: [] };
  }
  // 入れ物を時刻 x の姿にする
  function pose(x) {
    B.forEach(function (b, i) { RPR.at(D, i, x, b.S); var f = b.S.fl; b.S.cap = f & 1 ? f & 16 ? -1 : 1 : 0; b.rt = f & 2 ? {} : null; if (b.sk) b.sk.stam = b.S.st; });
  }
  function wake(x) {
    if (tw == null || x < tw || x - tw > WK.C.LIFE) { B.forEach(function (b) { b.W.pts.length = 0; b.W.acc = 0; }); tw = Math.max(D.t0, x - WK.C.LIFE); }
    for (; tw + WK.C.DT <= x; tw += WK.C.DT) { pose(tw); B.forEach(function (b) { if (!b.rt && !b.S.cap) WK.emit(b.W, b.S, tw, WK.C.DT + 1e-6, PH.P); }); }
  }
  // 順位の並び：race.js の order と同じ決まり
  function rank(x) {
    r.es.forEach(function (e) { var q = e.b.q, S = e.b.S; e.at = q.at.filter(function (a) { return a <= x; }); e.fin = q.fin != null && q.fin <= x ? q.fin : null; e.dq = q.dq && (q.out == null || q.out <= x) ? q.dq : ''; e.q = S.p + (PH.P.hullC + 1.5) * Math.cos(S.psi); });
    r.order = r.es.slice().sort(function (a, b) { return !a.dq !== !b.dq ? a.dq ? 1 : -1 : a.fin != null && b.fin != null ? a.fin - b.fin : a.fin != null ? -1 : b.fin != null ? 1 : b.q - a.q; });
  }
  // ---------- 場面 ----------
  function scenes() {
    var L = [{ t: -4, label: 'スタート' }].concat(RVW.turns(D).map(function (q) { return { t: q.t, label: q.name }; })), f = D.bs[0].fin != null ? D.bs[0].fin : Math.min.apply(0, D.bs.map(function (b) { return b.fin == null ? 1e9 : b.fin; }));
    if (f < 1e9) L.push({ t: f, label: 'ゴール' });
    sc = L.map(function (s) { return { t: s.t, label: s.label }; }).concat((opt.marks || []).map(function (m) { return { t: m.t, label: m.label, text: m.text, adv: true }; })).sort(function (a, b) { return a.t - b.t; });
    el('rpSc').innerHTML = ''; sc.forEach(function (s) { s.b = btn(el('rpSc'), s.label, function () { go(s.t - (s.label === 'スタート' ? 0 : K.LEAD)); play(true); }, s.adv ? 'adv' : ''); });
  }
  // ---------- 操作 ----------
  function end() { return D.t0 + (D.n - 1) * D.dt; }
  function go(x) { t = Math.max(D.t0, Math.min(end(), x)); acc = 9; was = ''; }
  function play(on) { run = on; if (on && t >= end() - 0.05) go(D.t0); el('rpGo').textContent = run ? '⏸' : '▶'; }
  function speed(s) { spd = s; el('rpSp').textContent = '×' + s; }
  function follow(i) { all = i < 0; if (!all) fol = i; v.mode = all ? 'all' : 'std'; v.cut(); [].forEach.call(el('rpFo').children, function (b, j) { b.classList.toggle('on', j === (all ? 0 : i + 1)); b.setAttribute('aria-pressed', j === (all ? 0 : i + 1)); }); }
  function size() { if (D) { v.size(innerWidth, innerHeight, window.devicePixelRatio || 1); v.cut(); } }
  function text() {
    var now = sc.filter(function (s) { return !s.adv && s.t - K.LEAD <= t; }).pop(), a = sc.filter(function (s) { return s.adv && t >= s.t - K.LEAD && t < s.t - K.LEAD + K.SHOW * Math.max(1, spd); }).pop(), k;
    el('rpAt').textContent = now ? now.label : 'スタート前'; el('rpClk').textContent = t < 0 ? 'スタートまで ' + (-t).toFixed(1) + '秒' : SIM.clk(t); el('rpBar').value = t;
    el('rpTx').hidden = !a; if (a && el('rpTx').textContent !== a.text) el('rpTx').textContent = a.text;
    k = r.order.map(function (e) { return e.b.fr + e.dq; }).join(); if (k !== was) { was = k; el('rpOrd').innerHTML = t < 0 ? '' : r.order.map(function (e) { return '<i style="' + css(e.b.fr) + '">' + e.b.fr + '</i>' + (e.dq ? '<small>' + e.dq + '</small>' : ''); }).join(''); }
    var c = a || now, S = el('rpSc'); sc.forEach(function (s) { s.b.classList.toggle('on', s === c); }); if (c && c !== cur) { cur = c; S.scrollLeft = c.b.offsetLeft - (S.clientWidth - c.b.offsetWidth) / 2; }
  }
  function open(d, o) {
    if (!d || !d.n) return; D = d; opt = o || {}; if (!v) { v = TOPV.make(el('rpCv')); h = TOPH.make(el('rpHud'), { clock: false }); if (document.fonts) document.fonts.ready.then(v.fonts); }
    CRS.setVenue(D.venue); box.hidden = false; document.body.classList.add('rep'); tw = null; world_(); size(); scenes();
    var F = el('rpFo'); F.innerHTML = ''; btn(F, '全体', function () { follow(-1); });
    D.bs.forEach(function (b, i) { var q = btn(F, b.fr, function () { follow(i); }); q.style.cssText = css(b.fr) + ';order:' + b.fr; q.setAttribute('aria-label', b.fr + '号艇を追う'); if (!i) q.classList.add('me'); });
    el('rpBar').min = D.t0; el('rpBar').max = end(); speed(1); follow(0); go(o && o.at != null ? o.at - K.LEAD : -4); play(true);
  }
  function close() { if (!D) return; var f = opt.onClose; D = w = r = opt = null; B = []; sc = []; cur = null; box.hidden = true; document.body.classList.remove('rep'); if (f) f(); }
  el('rpX').onclick = close; el('rpGo').onclick = function () { play(!run); }; el('rpSp').onclick = function () { speed(K.SPD[(K.SPD.indexOf(spd) + 1) % K.SPD.length]); };
  el('rpBar').addEventListener('input', function () { go(+this.value); }); addEventListener('resize', size);
  addEventListener('keydown', function (e) { if (!D) return; if (e.key === 'Escape') close(); else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { play(!run); e.preventDefault(); } });
  // 毎コマ main.js から呼ぶ（開いている間は、レースの計算も一人称の描画も止める）
  function frame(dt) {
    if (run) { t += dt * spd; if (t >= end()) { t = end(); play(false); } }
    wake(t); pose(t); w.t = t; rank(t);
    var bt = box.querySelector('.rp-bt').getBoundingClientRect(), f = B[fol];
    v.draw(w, r, { dt: dt, focus: f, band: { top: h.band() + 6, bot: bt.top - 6 } }); h.draw(w, f, dt, 0);
    acc += dt; if (acc > 1 / K.HZ) { acc = 0; text(); }
  }
  return { K: K, open: open, close: close, on: function () { return !!D; }, frame: frame, go: function (x) { go(x); play(false); }, state: function () { return { t: t, order: r && r.order.map(function (e) { return e.b.fr; }), w: w }; } };
})();

;
// ==== js/wreck_light.js
// 一人称3D — 転覆した艇の目印（116回目、の希望）：艇を真上から見た形のまま、黄色い光を真上へ伸ばす。見た目だけで、走りには関係しない
// 形は hull.js の半幅（模型と同じ）。光の作り方はマークと共通（scene.js の beam）
var WLIGHT = (function () {
  var COL = 0xffd400, PHI = 80 * Math.PI / 180, Y0 = 0.1, list = [];   // PHI：これより傾いたら出す（真上の画へ切り替える角度と同じ）・Y0：光の下端の高さ [m]
  // 艇の形の筒。gr：艇のふちから外へ広げる幅 [m]
  function tube(gr) {
    var ring = [], pos = [], idx = [], i, j, NY = 6;
    HULL.HW.forEach(function (h) { ring.push([h[0] + gr * h[0] / 1.5, -h[1] - gr]); });
    for (i = HULL.HW.length - 1; i >= 0; i--) ring.push([ring[i][0], -ring[i][1]]);
    var n = ring.length;
    for (j = 0; j <= NY; j++) for (i = 0; i < n; i++) pos.push(ring[i][0], (j / NY - 0.5) * BEAM_H, ring[i][1]);
    for (j = 0; j < NY; j++) for (i = 0; i < n; i++) { var a = j * n + i, b = j * n + (i + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
  }
  function make() {
    var g = new THREE.Group();
    [[0, 0.4, false], [0.12, 0.3, true]].forEach(function (k) { var b = beam(tube(k[0]), COL, k[1], k[2]); b.material.side = THREE.DoubleSide; b.position.y = Y0 + BEAM_H / 2; g.add(b); });
    scene.add(g); return g;
  }
  // R：相手の艇の並び。view(i).m.g の模型の位置と向きに合わせる（傾きは写さない）
  function draw(R, view) {
    for (var i = 0; i < Math.max(R.length, list.length); i++) {
      var S = R[i] && R[i].S, on = !!S && !!S.cap && Math.abs(S.phi) > PHI; if (!on && !list[i]) continue;
      var g = list[i] || (list[i] = make()); g.visible = on; if (on) { var p = view(i).m.g.position; g.position.set(p.x, 0, p.z); g.rotation.y = S.psi; }
    }
  }
  return { draw: draw };
})();

;
// ==== js/rescue_draw.js
// 一人称3D — 救助艇の模型とパトランプ（183回目、ユーザーの希望）。動きは rescue.js、ここは描くだけ。レースの艇には当たらない
// 赤い回転灯：灯の玉・回る光の筋2本・こちらを向いた瞬間に強く光るにじみ。真上の画（top_view.js）も同じ角度 ang() で回す
var RSCV = (function () {
  var RPS = 1.2, LY = 2.15, list = [], hull = null, fan = null, glow = null;   // 回る速さ [回転/秒]（仮）・灯の高さ [m]
  function ang(t) { return t * RPS * 2 * Math.PI; }
  // 船体：前後 x・上下 y・左右 z の箱を並べて1つの形にまとめ、色は頂点に持たせる（1回で描ける）
  function build() {
    var pos = [], col = [], c = new THREE.Color();
    function tri(a, b, d) { pos.push.apply(pos, a.concat(b, d)); for (var i = 0; i < 3; i++) col.push(c.r, c.g, c.b); }
    function quad(a, b, d, e) { tri(a, b, d); tri(a, d, e); }
    // 断面 [x, 半幅, 下 y, 上 y] をつなぐ
    function loft(L, k) {
      c.set(k); for (var i = 0; i < L.length - 1; i++) { var p = L[i], q = L[i + 1]; [1, -1].forEach(function (s) { quad([p[0], p[2], s * p[1] * 0.75], [q[0], q[2], s * q[1] * 0.75], [q[0], q[3], s * q[1]], [p[0], p[3], s * p[1]]); }); quad([p[0], p[3], p[1]], [q[0], q[3], q[1]], [q[0], q[3], -q[1]], [p[0], p[3], -p[1]]); }
      var z = L[0]; quad([z[0], z[2], z[1] * 0.75], [z[0], z[3], z[1]], [z[0], z[3], -z[1]], [z[0], z[2], -z[1] * 0.75]);
    }
    loft([[-2.1, 0.95, -0.15, 0.32], [0.6, 1, -0.15, 0.4], [1.7, 0.7, -0.05, 0.52], [2.5, 0.04, 0.25, 0.62]], 0xf6f8f8);
    loft([[-2.12, 0.98, 0.3, 0.46], [0.6, 1.03, 0.38, 0.54], [1.7, 0.73, 0.5, 0.66], [2.56, 0.06, 0.6, 0.76]], 0xff6a1f);
    loft([[-0.2, 0.42, 0.5, 1.05], [0.45, 0.42, 0.5, 1.05]], 0xdfe6e8); loft([[0.35, 0.45, 1.05, 1.4], [0.42, 0.45, 1.05, 1.4]], 0x4a6a78);
    loft([[-2.45, 0.2, 0.1, 0.95], [-2.1, 0.2, 0.1, 0.95]], 0x20262a);
    [[-0.55, 0.1], [-1.45, -0.3]].forEach(function (p) { [[0.2, 0.5, 1.2, 0xff6a1f], [0.13, 1.2, 1.46, 0xffffff]].forEach(function (b) { c.set(b[3]); var x0 = p[0] - b[0], x1 = p[0] + b[0], z0 = p[1] - b[0], z1 = p[1] + b[0]; quad([x0, b[1], z0], [x1, b[1], z0], [x1, b[2], z0], [x0, b[2], z0]); quad([x0, b[1], z1], [x1, b[1], z1], [x1, b[2], z1], [x0, b[2], z1]); quad([x0, b[1], z0], [x0, b[1], z1], [x0, b[2], z1], [x0, b[2], z0]); quad([x1, b[1], z0], [x1, b[1], z1], [x1, b[2], z1], [x1, b[2], z0]); quad([x0, b[2], z0], [x1, b[2], z0], [x1, b[2], z1], [x0, b[2], z1]); }); });
    c.set(0x8a9499); [[0.04, 0], [0, 0.04]].forEach(function (p) { quad([-0.1 - p[0], 0.5, -p[1]], [-0.1 + p[0], 0.5, p[1]], [-0.1 + p[0], LY - 0.12, p[1]], [-0.1 - p[0], LY - 0.12, -p[1]]); });
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
  }
  // 光の筋：灯から水平に14 m、先へ薄れる三角（2枚を十字に重ね、横からも見える）
  function fans() {
    var p = [], a = [], X = 14; [1, -1].forEach(function (s) { [[0, 1.5], [1, 0]].forEach(function (w) { p.push(0, 0, 0, s * X, w[0], w[1], s * X, -w[0], -w[1]); a.push(1, 0, 0); }); });
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(a, 1)); return g;
  }
  function make() {
    if (!hull) {
      hull = build(); fan = { g: fans(), m: new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'attribute float a; varying float v; void main(){v=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}', fragmentShader: 'varying float v; void main(){gl_FragColor=vec4(1.0,0.12,0.08,v*v*0.55);}' }) };
      var cv = document.createElement('canvas'), x = cv.getContext('2d'), r; cv.width = cv.height = 64; r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.18, 'rgba(255,90,70,.95)'); r.addColorStop(0.5, 'rgba(255,20,10,.35)'); r.addColorStop(1, 'rgba(255,0,0,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); glow = new THREE.CanvasTexture(cv);
    }
    var g = new THREE.Group(), o = { g: g };
    g.add(new THREE.Mesh(hull, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
    o.d = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.28, 10), new THREE.MeshBasicMaterial({ color: 0xff2010 })); o.d.position.set(-0.1, LY, 0); g.add(o.d);
    o.f = new THREE.Mesh(fan.g, fan.m); o.f.position.copy(o.d.position); g.add(o.f);
    o.s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false })); o.s.position.copy(o.d.position); g.add(o.s);
    scene.add(g); return o;
  }
  // w：レースの世界、t：画面の時計 [s]
  function draw(w, t) {
    if (TOPUI.on()) return; var L = RSC.tick(w);   // 真上の画では、そちらが動かす
    for (var i = 0; i < Math.max(L.length, list.length); i++) {
      var q = L[i]; if (!q && !list[i]) continue; var o = list[i] || (list[i] = make()); o.g.visible = !!q; if (!q) continue;
      o.g.position.set(q.x, 0.05 * Math.sin(t * 1.7 + i), q.z); o.g.rotation.set(0, q.psi, 0.02 * Math.sin(t * 1.3 + i) + 0.006 * q.v);
      var a = ang(t) + i, dx = camera.position.x - q.x, dz = camera.position.z - q.z, d = Math.hypot(dx, dz), k = Math.pow(Math.abs(Math.cos(a + q.psi - Math.atan2(-dz, dx))), 6);   // k：光の筋がこちらを向いている度合い
      o.f.rotation.y = a; o.d.material.color.setRGB(0.75 + 0.25 * k, 0.08 + 0.4 * k, 0.05 + 0.3 * k);
      var s = (0.9 + 1.9 * k) * Math.max(1, d / 32); o.s.scale.set(s, s, 1); o.s.material.opacity = 0.45 + 0.55 * k;   // 遠くでも点が消えない大きさ
    }
  }
  return { draw: draw, ang: ang };
})();

;
// ==== js/band_draw.js
// 一人称3D — 事故のときに通る線の絵（211回目、ユーザーの指定：線は赤・この線より外ならどこでもよい）。どこに引くかは band.js、いつ効くかは race.js（bandOf）。ここは描くだけ
// 太い赤い線1本と、入ってはいけない側（転覆艇の側）の、線から離れるほど薄くなる赤い斜め縞。通ってよい側には何も描かない
// 186回目（ユーザーの指摘「常にブレる」）：波で上下させず平らに置き、奥行きだけ手前へ寄せて波に隠れないようにする。真上の画（top_view.js）は poly() の点を塗る
var BANDV = (function () {
  var N = 100, IN = 7, pos = new Float32Array(N * 6), q = new Float32Array(N * 6), idx = [], i, cur = null, key = null, kx = 0, kz = 0, P = []; for (i = 0; i < N - 1; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);   // IN＝縞の幅 [m]
  var geo = new THREE.BufferGeometry(), aP = new THREE.BufferAttribute(pos, 3), aQ = new THREE.BufferAttribute(q, 3); geo.setAttribute('position', aP); geo.setAttribute('q', aQ); geo.setIndex(idx);
  // q：x 線から入ってはいけない側へ [m]・y 進み [m]・z 濃さ
  var mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, extensions: { derivatives: true },
    vertexShader: 'attribute vec3 q; varying vec3 vq; void main(){vq=q;vec4 v=viewMatrix*modelMatrix*vec4(position,1.0);v.xyz*=0.8;gl_Position=projectionMatrix*v;}',
    fragmentShader: 'varying vec3 vq; void main(){float wx=fwidth(vq.x)+0.001,l=1.0-smoothstep(1.1-wx*0.5,1.1+wx*0.5,vq.x);float g=vq.y+vq.x,wg=fwidth(g)+0.001,m=abs(mod(g,5.0)-2.5);float h=mix(smoothstep(1.25-wg*0.5,1.25+wg*0.5,m),0.5,smoothstep(1.5,4.0,wg));float f=1.0-clamp((vq.x-1.1)/5.9,0.0,1.0);gl_FragColor=vec4(mix(vec3(0.93,0.08,0.08),vec3(1.0,0.16,0.12),l),max(l*0.95,(0.12+0.42*h)*f)*vq.z);}' }));
  mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.visible = false; scene.add(mesh);
  function build(b) {
    var S = b.q.b.S, s0 = RACE.sAt(S.x, S.z), K = BAND.K, a = -b.w.C + 0.1, z = K.C1 - 0.1, o = b.w.side > 0 ? 1 : -1; P = [];
    for (var i = 0; i < N; i++) {
      var ds = a + (z - a) * i / (N - 1), r = BAND.at(b.w, ds)[o > 0 ? 0 : 1], g = Math.max(0.5, r - o * IN), A = BAND.pt(s0 + ds, r), B = BAND.pt(s0 + ds, g), al = Math.min(1, 0.25 + (ds - a) / 12, 0.25 + (z - ds) / 6); P.push([A.x, A.z, B.x, B.z]);
      pos.set([A.x, 0, A.z, B.x, 0, B.z], i * 6); q.set([0, ds, al, Math.abs(r - g), ds, al], i * 6);
    }
    aP.needsUpdate = aQ.needsUpdate = true;
  }
  function draw() {
    cur = race ? RACE.bandOf(race, race.es[0]) : null; if (!cur) { mesh.visible = false; key = null; oOn = false; return; }
    var S = cur.q.b.S, k = cur.q.b.fr + '/' + cur.w.side; if (k !== key || Math.hypot(S.x - kx, S.z - kz) > 0.1) { key = k; kx = S.x; kz = S.z; build(cur); } mesh.visible = !TOPUI.on();
  }
  // 「線の内」の札：ふちの上で文が行き来しないよう、反則と同じ量で出し、1.5m 戻るまで（少なくとも 1 秒は）そのままにする
  var oOn = false, oT = 0;
  function out(bo, t) { if (t < oT) oOn = false; if (bo > BAND.K.TOL) { oOn = true; oT = t; } else if (oOn && bo < BAND.K.TOL - 1.5 && t - oT > 1) oOn = false; return oOn; }
  return { draw: draw, out: out, now: function () { return cur; }, poly: function () { return cur ? P : null; } };
})();

;
// ==== js/motor_tone.js
// ===== モーター音の元（MTN）：回転数の計算と、音の波形づくり =====
// 画面・WebAudio に依存しない単独のモジュール（node でも動く）。世界は読むだけで、走りには影響しない。鳴らすのは motor_snd.js
//  ・モーター：公式の「LEVEL.2 モーターのスペック」＝水冷・直列2気筒・2サイクル・396.9cc・31馬力。全開の回転数 6,600rpm はヤマト302型の説明書の値（331型の値は見つかっていない）
//  ・2サイクルの2気筒は1回転に2回燃える → 音の高さ＝回転数÷60×2。6,600rpm で 220Hz
//  ・回転数は、物理（phys.js）の推力から逆に解く。ペラの推力 T ＝ A·n² − B·n·u（n 回転/秒・u 前の速さ。ピッチが固定のペラの、いちばん単純な式）
//    A・B は、止まって全開のとき（回転が pLow 倍までしか上がらない。phys.js と同じ仮定）と、最高速で全開のとき（N1）に合う値。ほかに調整の係数はない
//  ・ペラが空気を噛む・泡の中：水をつかめない分だけ負荷が抜け、同じ推力の式で回転が跳ね上がる
var MTN = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, _PH = rq ? rq('./phys.js') : PH, _U = rq ? rq('./util.js') : UTL;
  var P = _PH.P, TAU = 2 * Math.PI;
  var K = {
    N1: 110,          // 最高速で全開の回転 [回転/秒]（6,600rpm）
    IDLE: 20,         // いちばん遅い回転 [回転/秒]（1,200rpm。仮）
    MAX: 125,         // 空回りの上限 [回転/秒]（7,500rpm。仮。302型の説明書は8,000rpmを超えないこと、としている）
    FS: 32000, N: 32768, // 波形の標本の数/秒・1本の長さ（約1秒。FFT のため2の累乗）
    // 音色の目標：帯域 [Hz] の境目と、それぞれの強さ [dB]。録音の実測の平均（2サイクル2気筒の車 freesound 412819・2サイクル3.5馬力の船外機 564422。どちらも CC0。音そのものは使っていない）
    BAND: [100, 160, 250, 400, 630, 1000, 1600, 2500, 4000, 6300, 10000], LEV: [-15, -9.5, -9.5, -6, -7.5, -10.5, -10.5, -13, -15, -21],
    NOISE: 0.5,       // 雑音（ガスの乱れ・水）の割合。同じ録音の「音と雑音の比」2〜5dB は回転が動いている間の値なので、それより澄んだ側。一定の回転で、できあがりは 0.4〜4kHz で約8〜18dB
    RPM: [24, 42, 62, 84, 110],   // 自分の艇の波形を作っておく回転 [回転/秒]。間は隣どうしを混ぜる
    RPMF: [30, 66, 110]           // ほかの艇
  };
  var A = _PH.thrust(0) / Math.pow(K.N1 * P.pLow, 2), B = (A * K.N1 * K.N1 - _PH.thrust(P.vTop)) / (K.N1 * P.vTop);
  // 艇の状態 S → { n 回転/秒, load 燃やしている量 0〜1 }。転覆したらモーターは止まる
  function engine(S, o) {
    o = o || {}; if (S.cap) { o.n = o.load = 0; return o; }
    var u = Math.max(0, S.u), m = S.mW || 1, vn = 1 - (1 - Math.min(1, (S.vnt || 0) * m)) * (1 - (S.sv || 0)), c = S.wvCapNow == null ? 1 : S.wvCapNow;
    var grip = (1 - P.wvVentT * vn) * (1 - m * (1 - Math.pow(c, P.capN)) * Math.min(1, u / P.capU));   // 水をつかめている割合（phys.js の推力の減り方と同じ）
    var T = _PH.thrust(u) * S.thr / Math.max(0.3, grip);
    o.n = _U.clamp((B * u + Math.sqrt(B * B * u * u + 4 * A * T)) / (2 * A), K.IDLE, K.MAX); o.load = _U.clamp(S.thr, 0, 1); return o;
  }

  // ---- 波形 ----
  function lp(f) { var a = 1 - Math.exp(-TAU * f / K.FS), y = 0; return function (x) { return y += a * (x - y); }; }
  function hp(f) { var l = lp(f); return function (x) { return x - l(x); }; }
  function ring(f, q) { // 共鳴（金属の鳴り・吸気の箱）
    var w = TAU * f / K.FS, r = Math.exp(-w / (2 * q)), a1 = 2 * r * Math.cos(w), a2 = -r * r, g = 1 - r, y1 = 0, y2 = 0;
    return function (x) { var y = g * x + a1 * y1 + a2 * y2; y2 = y1; y1 = y; return y; };
  }
  function pipe(L, c, k, f) { // 排気管：開いた端で逆さに跳ね返る圧力の波（長さ L m・音速 c m/s・跳ね返り k・高い音ほど弱い f Hz）
    var d = Math.max(1, Math.round(2 * L / c * K.FS)), b = new Float32Array(d), i = 0, l = lp(f);
    return function (x) { var y = x - k * l(b[i]); b[i] = y; if (++i === d) i = 0; return y; };
  }
  // 複素FFT（長さ2の累乗）。inv＝逆変換（割り算なし）
  function fft(re, im, inv) {
    var n = re.length, i, j = 0, k, L, t;
    for (i = 1; i < n; i++) { k = n >> 1; for (; j & k; k >>= 1) j ^= k; j ^= k; if (i < j) { t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (L = 2; L <= n; L <<= 1) { var a = (inv ? 1 : -1) * TAU / L, h = L >> 1; for (k = 0; k < h; k++) { var c = Math.cos(a * k), s = Math.sin(a * k); for (i = k; i < n; i += L) { var m = i + h, x = re[m] * c - im[m] * s, y = re[m] * s + im[m] * c; re[m] = re[i] - x; im[m] = im[i] - y; re[i] += x; im[i] += y; } } }
  }
  // 音色合わせ：帯域ごとの強さが K.LEV になるよう、なめらかな山谷を掛ける（±20dB まで）。輪になった波形のまま掛けるので、つなぎ目はできない
  function shape(x, dull) {
    var N = x.length, re = Float64Array.from(x), im = new Float64Array(N), B = K.BAND, m = K.LEV.length, G = [], C = [], b, i, df = K.FS / N;
    fft(re, im);
    for (b = 0; b < m; b++) { var p = 1e-9; for (i = Math.ceil(B[b] / df); i < B[b + 1] / df; i++) p += re[i] * re[i] + im[i] * im[i]; C[b] = Math.log(Math.sqrt(B[b] * B[b + 1])); G[b] = K.LEV[b] - (b > 4 ? dull : 0) - 10 * Math.log10(p); }
    var avg = G.reduce(function (a, q) { return a + q; }, 0) / m; b = 0;
    for (i = 0; i <= N / 2; i++) {
      var l = Math.log(Math.max(1, i * df)); while (b < m - 2 && l > C[b + 1]) b++;
      var q = _U.clamp((l - C[b]) / (C[b + 1] - C[b]), 0, 1), g = Math.pow(10, _U.clamp(G[b] + (G[b + 1] - G[b]) * q - avg, -20, 20) / 20); if (i * df < 100) g *= i * df < 40 ? 0 : i * df / 100;
      re[i] *= g; im[i] *= g; if (i && i < N / 2) { re[N - i] *= g; im[N - i] *= g; }
    }
    fft(re, im, true); for (i = 0; i < N; i++) x[i] = re[i];
  }
  // 1本作る。n 回転/秒・load 燃やす量・far ほかの艇（外で聞く音）か。ちょうど整数回転なので、つなぎ目なしで繰り返せる
  function wave(n, load, far) {
    var N = K.N, rev = Math.round(n * N / K.FS), out = new Float32Array(N), am = new Float32Array(N), g = _U.rng(Math.round(n * 1000 + load * 100 + (far ? 7 : 0))), i, k, c;
    function nrm() { return Math.sqrt(-2 * Math.log(1 - g())) * Math.cos(TAU * g()); }
    // 1回ごとの燃え方：全開ではそろい、絞ると燃え残りで弱い回・抜ける回が混じる（2サイクルの「ばらつき」）。抜けた次は強い
    var pw = [[], []], miss = 0.45 * Math.pow(1 - load, 2), sd = 0.12 + 0.18 * (1 - load);
    for (c = 0; c < 2; c++) for (k = 0; k < rev; k++) { var pv = k ? pw[c][k - 1] : 1; pw[c][k] = g() < miss ? 0.15 : (0.35 + 0.65 * load) * Math.max(0.2, 1 + sd * nrm()) * (pv < 0.2 ? 1.35 : 1) * (c ? 0.82 : 1); }
    var nz = new Float32Array(N); for (i = 0; i < N; i++) nz[i] = g() * 2 - 1;
    var ex = [pipe(0.40, 520, 0.62, 3500), pipe(0.43, 520, 0.62, 3500)], ex2 = pipe(0.75, 480, 0.45, 1500), wet = lp(far ? 2600 : 1700), wet2 = lp(far ? 5200 : 3400);
    var box = ring(430, 3), inH = hp(180), bl = [ring(950, 9), ring(1720, 12), ring(2650, 14)], dc = hp(45), nl = lp(3800), wEx = far ? 1 : 0.8, wIn = far ? 0.35 : 0.75, wBl = far ? 0.25 : 0.6;
    var KN = [1, 0.7, 0.5];
    for (var pass = 0; pass < 2; pass++) for (i = 0; i < N; i++) { // 1周目で管の中の波を落ち着かせ、2周目を使う
      var ph = i / N * rev, e = 0, s = 0, kn = 0, nn = nl(nz[i]);
      for (c = 0; c < 2; c++) {
        var q = ph + c * 0.5, r = Math.floor(q), th = (q - r) * 360, a = pw[c][r % rev]; // th：上死点からの角度
        // 排気：95°で口が開いて一気に抜け、掃気の間も少し流れ、265°で閉じる
        if (th > 95 && th < 265) { var y = th - 95, f = a * ((1 - Math.exp(-y / 4)) * Math.exp(-y / 24) + 0.12 * Math.sin(Math.PI * y / 170)); e += ex[c](f * (1 + 0.35 * nn)); } else e += ex[c](0);
        // 吸気：上死点の前後60°、クランク室が吸う
        var z = th > 180 ? th - 360 : th; if (Math.abs(z) < 60) { var h = Math.cos(z * 1.5 * Math.PI / 180); s -= (0.4 + 0.6 * load) * h * h * (1 + 0.5 * nn) * (c ? 0.93 : 1); }
        // 燃えた瞬間の、シリンダーの鳴り
        if (th < 14) kn += a * Math.exp(-th / 5);
      }
      var m = bl[0](kn) * KN[0] + bl[1](kn) * KN[1] + bl[2](kn) * KN[2], E = ex2(e); E = 0.65 * wet(E) + 0.35 * wet2(E);   // 排気は水の中と脚を通って出るので、高い音が弱い
      var v = dc(wEx * E + wIn * (0.8 * inH(s) + 2.2 * box(inH(s))) + wBl * 6 * m);
      if (pass) { out[i] = v; am[i] = 0.35 + Math.min(2, Math.abs(e) + 0.6 * Math.abs(s)); }
    }
    // ガスが流れている間だけ強くなる雑音を足し（シューという音）、録音の音色に合わせる
    shape(out, 0); var e1 = 0, e2 = 0; for (i = 0; i < N; i++) { nz[i] *= am[i]; } shape(nz, 0); for (i = 0; i < N; i++) { e1 += out[i] * out[i]; e2 += nz[i] * nz[i]; }
    e2 = K.NOISE * Math.sqrt(e1 / e2); for (i = 0; i < N; i++) out[i] += nz[i] * e2; shape(out, (1 - load) * 5);
    var sum = 0, pk = 0; for (i = 0; i < N; i++) sum += out[i] * out[i]; sum = 0.16 / Math.sqrt(sum / N); for (i = 0; i < N; i++) { out[i] *= sum; pk = Math.max(pk, Math.abs(out[i])); }
    return { d: out, n: rev / N * K.FS, pk: pk };
  }
  // 音の大きさ 0〜1。燃やす量と回転の両方で大きくなる（音の圧力は1回の燃え方、エネルギーは1秒の回数に比例）
  function loud(n, load) { return n <= 0 ? 0 : Math.sqrt(n / K.N1) * (0.3 + 0.7 * load); }
  // 混ぜ方：回転 n が、作っておいた回転の表 R のどこにあるか。w に重み（合計1）を入れる
  function mix(R, n, w) {
    var j = 0, L = R.length; while (j < L - 2 && n > R[j + 1]) j++; var x = _U.clamp((n - R[j]) / (R[j + 1] - R[j]), 0, 1);
    for (var i = 0; i < L; i++) w[i] = i === j ? 1 - x : i === j + 1 ? x : 0; return w;
  }
  return { K: K, A: A, B: B, engine: engine, wave: wave, loud: loud, mix: mix };
})();
if (typeof module !== 'undefined') module.exports = MTN;

;
// ==== js/motor_snd.js
// 一人称3D — モーター音を鳴らす（MSND）。音の元は motor_tone.js（MTN）。世界を読むだけで、走りには影響しない
// ※ 1艇の音は、回転の違う波形を何本か同時に回し、回転に合わせて速さと混ぜ方を変えて作る。波形は最初の1回だけ計算し、あとは端末が再生するだけ（毎コマの計算は回転と大きさの数字だけ）
//  ・ほかの艇：距離に反比例して小さく、遠いほど高い音が弱く、向きで左右に分かれ、近づく・離れる速さで高さが変わる（ドップラー）
//  ・画面を隠した・レースログを開いた・コマが止まったときは、0.4秒で無音にする
var MSND = (function () {
  var K = { C: 343, OWN: 1.1, REF: 3, FAR: 0.9, TAU: 0.04, AIR: 90 };   // 音速 [m/s]・自分の艇の大きさ・ほかの艇が自分の艇と同じ大きさに聞こえる距離 [m]・ほかの艇の大きさ・なめらかにする時間 [s]・高い音が半分に落ちる距離の目安 [m]
  var opt = { vol: 70, mute: false }, ctx = null, G = null, bank = null, e = {}, w = [];
  try { var j = JSON.parse(localStorage.getItem('fpvSnd') || 'null'); if (j) { if (j.vol >= 0 && j.vol <= 100) opt.vol = +j.vol; opt.mute = !!j.mute; } } catch (x) {}
  function level() { return opt.mute ? 0 : opt.vol * opt.vol / 10000 * 1.3; }   // 耳の感じ方に合わせて2乗（2D版の音量と同じ考え方）

  // 波形は、ページを開いたあとに1本ずつ計算する（全部で13本。まとめて計算すると画面が止まるため）。raw＝数字のまま、bank＝再生用
  var raw = { hi: [], lo: [], far: [] }, todo = [];
  MTN.K.RPM.forEach(function (n, i) { todo.push(['hi', i, n, 1, false], ['lo', i, n, 0.2, false]); }); MTN.K.RPMF.forEach(function (n, i) { todo.push(['far', i, n, 0.9, true]); });
  function one() { var q = todo.shift(); raw[q[0]][q[1]] = MTN.wave(q[2], q[3], q[4]); }
  function buf(c, v) { var b = c.createBuffer(1, v.d.length, MTN.K.FS); b.getChannelData(0).set(v.d); return { b: b, n: v.n }; }
  // 1艇分の部品。L＝波形の組の並び（自分は 全開・絞り の2組、ほかの艇は1組）。どの波形も同じ角度から始め、同じ割合で速さを変えるので、混ぜても音が打ち消し合わない
  function voice(c, out, L, R, k) {
    var g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner ? c.createStereoPanner() : null, s = [], t = c.currentTime + 0.05;
    g.gain.value = 0; f.type = 'lowpass'; f.Q.value = 0.5; f.frequency.value = 12000; f.connect(g); if (p) { g.connect(p); p.connect(out); } else g.connect(out);
    L.forEach(function (B, q) { B.forEach(function (b, i) {
      var a = c.createBufferSource(), v = c.createGain(); a.buffer = b.b; a.loop = true; a.playbackRate.value = MTN.K.IDLE / b.n; v.gain.value = 0; a.connect(v); v.connect(f); a.start(t, k * 2 / b.n); s.push({ a: a.playbackRate, v: v.gain, n: b.n, q: q, i: i });
    }); });
    return { g: g.gain, f: f.frequency, p: p && p.pan, s: s, R: R, two: L.length > 1 };
  }
  function build(c) {
    bank = {}; for (var k in raw) bank[k] = raw[k].map(function (v) { return buf(c, v); });
    G = { m: c.createGain(), own: null, rv: [] }; G.m.gain.value = 0; G.m.connect(c.destination);
    G.own = voice(c, G.m, [bank.hi, bank.lo], MTN.K.RPM, 0); G.rv = [];
  }
  function to(a, v, t) { a.setTargetAtTime(v, t, K.TAU); }
  // n 回転/秒・load 燃やす量・dop ドップラーの倍率・g 大きさ・fc 高い音の限り・pan 左右
  function set(V, n, load, dop, g, fc, pan, t) {
    MTN.mix(V.R, n, w); var x = Math.sqrt(load);
    V.s.forEach(function (o) { if (n > 0) to(o.a, n * dop / o.n, t); to(o.v, w[o.i] * (V.two ? o.q ? 1 - x : x : 1), t); });
    to(V.g, g * MTN.loud(n, load), t); to(V.f, fc, t); if (V.p) to(V.p, pan, t);
  }
  // 世界 W と、頭の向き yaw（世界の向き）から、全艇の音を時刻 t に合わせる
  function apply(W, yaw, t) {
    var S = W.me.S, vx = UTL.velX(S), vz = UTL.velZ(S); MTN.engine(S, e); set(G.own, e.n, e.load, 1, K.OWN, 12000, 0, t);
    W.rivals.forEach(function (b, i) {
      var V = G.rv[i] || (G.rv[i] = voice(ctx, G.m, [bank.far], MTN.K.RPMF, i + 1)), s = b.S, dx = S.x - s.x, dz = S.z - s.z, d = Math.max(1, Math.hypot(dx, dz)); dx /= d; dz /= d;   // d：相手 → 自分
      var dop = (K.C - vx * dx - vz * dz) / (K.C - UTL.velX(s) * dx - UTL.velZ(s) * dz);
      var fr = -dx * Math.cos(yaw) + dz * Math.sin(yaw), lf = dx * Math.sin(yaw) + dz * Math.cos(yaw);   // 頭から見て 前・左
      MTN.engine(s, e); set(V, e.n, e.load, dop, K.FAR * K.REF / Math.max(K.REF, d), (fr < 0 ? 5500 : 8000) / (1 + d / K.AIR), -lf * 0.85, t);
    });
    for (var i = W.rivals.length; i < G.rv.length; i++) to(G.rv[i].g, 0, t);
  }
  // 端末の決まりで、画面に触れるまでは音を出せない。触れたときに用意する
  var seen = 0, live = false, held = false;
  function wake() {
    if (held || opt.mute || !opt.vol || document.hidden) return;
    if (!ctx) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { ctx = new C({ latencyHint: 'interactive' }); } catch (x) { ctx = null; return; } }
    if (ctx.state !== 'running') { var p = ctx.resume(); if (p && p.catch) p.catch(function () {}); }
  }
  ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach(function (k) { addEventListener(k, wake, { capture: true, passive: true }); });
  function quiet() { if (ctx && G && live) { live = false; G.m.gain.cancelScheduledValues(ctx.currentTime); to(G.m.gain, 0, ctx.currentTime); } }
  function hold(k) { held = k; if (!ctx) return; if (k) { quiet(); ctx.suspend(); } else wake(); }   // 一時停止（pause.js）：ファンファーレなども、止めた所から続く
  setInterval(function () { if (live && Date.now() - seen > 400) quiet(); }, 200);
  document.addEventListener('visibilitychange', function () { if (!ctx) return; if (document.hidden) { quiet(); ctx.suspend(); } else wake(); });
  (function next() { if (!todo.length) return; if (level()) one(); setTimeout(next, level() ? 30 : 1000); })();   // 音なしの設定なら計算しない
  // 毎コマ main.js から呼ぶ。end：レースが終わったら消す
  function frame(W, look, end) {
    if (!ctx || ctx.state !== 'running' || todo.length) return; if (!G) build(ctx); var v = end ? 0 : level(); if (!v) { quiet(); return; }
    seen = Date.now(); var t = ctx.currentTime; if (!live) live = true; to(G.m.gain, v, t); apply(W, W.me.S.psi + look, t);
  }
  function setOpt(o) { if (o.vol != null) opt.vol = Math.max(0, Math.min(100, +o.vol)); if (o.mute != null) opt.mute = !!o.mute; UTL.save('fpvSnd', opt); if (!level()) quiet(); else wake(); show(); }
  // 設定「操作」の音量
  var el = document.getElementById('sSnd'), ev = document.getElementById('sSndV');
  function show() { if (el) { el.value = opt.mute ? 0 : opt.vol; ev.textContent = level() ? opt.vol + '%' : 'なし'; } }
  if (el) el.addEventListener('input', function () { setOpt({ vol: +el.value, mute: false }); }); show();
  // 確認用：決めた時刻で並べて書き出すときに使う（検証/snd_render.js）
  function offline(c) { live = false; while (todo.length) one(); ctx = c; build(c); G.m.gain.value = level(); return apply; }
  // ほかの音（victory_snd.js）の出口：音を出せる状態なら、入れ物と音量
  function out() { return ctx && ctx.state === 'running' && level() ? { ctx: ctx, v: level() } : null; }
  return { K: K, frame: frame, hold: hold, out: out, set: setOpt, get: function () { return { vol: opt.vol, mute: opt.mute }; }, offline: offline };
})();

;
// ==== js/entry_snd.js
// 一人称3D — 優勝戦の入場のファンファーレ（ENTS、149回目。ユーザーの希望 2026-12-27「ゴージャス感を増して」）：G3・G2・G1・SG の4曲
// ※ メロディー（mel）と速さは2D版のまま。まわりに和音（ch）・低音（bass）・飾りのラッパ（orn）を足し、1つの音を何人かで吹く形にして左右へ広げた。格が上がるほど、人数と楽器が増える
//  G3：トランペット・ホルン・低音・ティンパニ／G2：＋ハモリ・小太鼓・シンバル／G1：＋弦・トロンボーン・飾りのラッパ／SG：＋合唱・鐘・ハープ・大太鼓
// 画面・世界に依存しない。play(ctx, 出口, 格) で鳴らし、曲の長さ [s] を返す。どの音も WebAudio の部品だけで作る（録音は使わない）
var ENTS = (function () {
  var NT = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
  // 音：[開始(拍), 長さ(拍), 音]。n＝トランペットの人数、pre＝前の小太鼓とティンパニ [s]
  var S = {
    G3: { bpm: 132, n: 2, vol: 0.37, mel: [[0, .5, 'G4'], [.5, .5, 'C5'], [1, .5, 'E5'], [1.5, 1.5, 'G5'], [3, .5, 'E5'], [3.5, 2.5, ['C5', 'E5', 'G5']]],
      ch: [[0, 1.5, 'C4 E4 G4'], [1.5, 1.5, 'B3 E4 G4'], [3, .5, 'B3 D4 G4'], [3.5, 2.5, 'C4 E4 G4']], bass: [[0, 1.5, 'C3'], [1.5, 1.5, 'E3'], [3, .5, 'G2'], [3.5, 2.5, 'C3']], timp: [[0, 'C3'], [1.5, 'G2'], [3, 'G2'], [3.5, 'C3']], cym: [3.5] },
    G2: { bpm: 120, n: 2, vol: 0.38, harm: 1, mel: [[0, .33, 'C5'], [.33, .33, 'C5'], [.66, .34, 'C5'], [1, 1, 'G5'], [2, .5, 'F5'], [2.5, .5, 'E5'], [3, .5, 'D5'], [3.5, 2.5, ['C5', 'E5', 'G5', 'C6']]],
      ch: [[0, 1, 'C4 E4 G4'], [1, 1, 'C4 E4 G4'], [2, .5, 'C4 F4 A4'], [2.5, .5, 'C4 E4 G4'], [3, .5, 'B3 D4 G4'], [3.5, 2.5, 'C4 E4 G4 C5']], bass: [[0, 2, 'C3'], [2, .5, 'F2'], [2.5, .5, 'E3'], [3, .5, 'G2'], [3.5, 2.5, 'C3']],
      timp: [[0, 'C3'], [1, 'C3'], [2, 'F2'], [3, 'G2'], [3.5, 'C3']], cym: [1, 3.5], snr: [[0, 1], [3, .5]] },
    G1: { bpm: 108, pre: 1.2, n: 3, vol: 0.42, harm: 1, mel: [[0, .5, 'A4'], [.5, .5, 'D5'], [1, .5, 'F#5'], [1.5, 1, 'A5'], [2.5, .5, 'F#5'], [3, .5, 'A5'], [3.5, 1, 'B5'], [4.5, .5, 'A5'], [5, 3, ['D5', 'F#5', 'A5', 'D6']]],
      ch: [[0, 1.5, 'D4 F#4 A4'], [1.5, 1, 'D4 F#4 A4'], [2.5, .5, 'D4 F#4 B4'], [3, .5, 'D4 F#4 A4'], [3.5, 1, 'D4 G4 B4'], [4.5, .5, 'C#4 E4 A4'], [5, 3, 'D4 F#4 A4 D5']], bass: [[0, 2.5, 'D3'], [2.5, .5, 'B2'], [3, .5, 'F#2'], [3.5, 1, 'G2'], [4.5, .5, 'A2'], [5, 3, 'D2']],
      timp: [[0, 'D3'], [1.5, 'D3'], [3.5, 'G2'], [4.5, 'A2'], [5, 'D3']], cym: [1.5, 5], roll: [[4, 1, 'A2']], snr: [[3, 2]], orn: [6, ['A4', 'D5', 'F#5']] },
    SG: { bpm: 92, pre: 1.8, n: 3, vol: 0.46, harm: 1, big: 1, mel: [[0, 1, ['C5', 'E5']], [1, .5, 'G4'], [1.5, .5, 'C5'], [2, 1, ['E5', 'G5']], [3, 1, ['G5', 'C6']], [4, .5, 'E5'], [4.5, .5, 'G5'], [5, 1.5, ['A5', 'C6']], [6.5, .5, 'B5'], [7, 4, ['C5', 'E5', 'G5', 'C6', 'E6']]],
      ch: [[0, 2, 'C4 E4 G4'], [2, 1, 'B3 E4 G4'], [3, 1, 'C4 E4 G4 C5'], [4, 1, 'C4 E4 A4'], [5, 1.5, 'C4 F4 A4'], [6.5, .5, 'B3 D4 G4'], [7, 4, 'C4 E4 G4 C5']], bass: [[0, 2, 'C3'], [2, 1, 'E3'], [3, 1, 'C3'], [4, 1, 'A2'], [5, 1.5, 'F2'], [6.5, .5, 'G2'], [7, 4, 'C2']],
      timp: [[0, 'C3'], [2, 'E3'], [3, 'C3'], [5, 'F2'], [6.5, 'G2'], [7, 'C3'], [9, 'C3']], cym: [0, 3, 7], roll: [[5.5, 1.5, 'G2']], snr: [[5, 2]], orn: [8, ['G4', 'C5', 'E5']], bell: [[7, 'C6'], [7.5, 'G6'], [8, 'E6'], [8.5, 'C7'], [9, 'G6'], [9.5, 'E6'], [10, 'C6']] }
  };
  var A = null, W = null, H = null;
  function fq(n) { var m = n.match(/^([A-G])(#?)(\d)$/); return 440 * Math.pow(2, (NT[m[1]] + (m[2] ? 1 : 0) + (+m[3] - 4) * 12) / 12); }
  function rnd(i) { var x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }   // 人のばらつき（毎回同じ）
  function noise(sec, dec) { var n = Math.round(A.sampleRate * sec), b = A.createBuffer(2, n, A.sampleRate); for (var c = 0; c < 2; c++) for (var d = b.getChannelData(c), i = 0, y = 0; i < n; i++) { var x = Math.random() * 2 - 1; if (dec) { var t = i / n, k = 0.75 - 0.6 * t; y += k * (x - y); d[i] = y * Math.pow(1 - t, 3) * Math.min(1, i / (A.sampleRate * 0.02)); } else d[i] = x; } return b; }   // dec：会場の響き（後ろほど高い音が先に消える）
  function filt(type, f, q, g) { var b = A.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (g) b.gain.value = g; return b; }
  function gain(v) { var g = A.createGain(); g.gain.value = v; return g; }
  function pan(x, to) { if (!A.createStereoPanner) return to; var p = A.createStereoPanner(); p.pan.value = x; p.connect(to); return p; }
  function env(g, t, a, pk, hold, rel) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk, t + a); g.gain.setValueAtTime(pk * 0.86, t + a + Math.max(0.03, hold)); g.gain.exponentialRampToValueAtTime(0.0001, t + a + Math.max(0.03, hold) + rel); }
  function osc(type, f, det, to, t, end) { var o = A.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(to); o.start(t); o.stop(end); return o; }
  // 金管の組：n 人が少しずつ違う高さ・出だし・場所で吹く。吹き始めに高い音が開き、伸ばすと少し落ち着く。br＝明るさ（基音の何倍の音まで出るか）、長い音にはビブラート
  function brass(m, f, t, d, v, n, br, spread, seed) {
    var end = t + d + 0.4, lp = filt('lowpass', f * 2, 0.8), pk = filt('peaking', 1400, 0.9, 4), g = A.createGain(), top = Math.min(11000, f * br + 1200), i; lp.frequency.setValueAtTime(f * 1.6, t); lp.frequency.linearRampToValueAtTime(top, t + 0.05); lp.frequency.setTargetAtTime(top * 0.62, t + 0.07, 0.18); if (d > 1.4) lp.frequency.linearRampToValueAtTime(top * 1.05, t + d);
    env(g, t, 0.022, v / Math.sqrt(n), d - 0.08, 0.2); if (d > 1.4) { g.gain.cancelScheduledValues(t + 0.03); g.gain.setTargetAtTime(v / Math.sqrt(n) * 0.72, t + 0.05, 0.12); g.gain.setTargetAtTime(v / Math.sqrt(n), t + d * 0.45, d * 0.2); g.gain.setTargetAtTime(0.0001, t + d - 0.04, 0.07); }
    lp.connect(pk); pk.connect(g); g.connect(m);
    var vg = gain(0); vg.gain.setValueAtTime(0, t); if (d > 0.5) { vg.gain.setValueAtTime(0, t + 0.25); vg.gain.linearRampToValueAtTime(9, t + 0.7); osc('sine', 5.3 + rnd(seed), 0, vg, t, end); }
    for (i = 0; i < n; i++) { var c = pan(Math.max(-1, Math.min(1, spread + (n > 1 ? (i / (n - 1) - 0.5) * 0.7 : 0))), lp), q = rnd(seed * 3.1 + i), o = osc('sawtooth', f, (q - 0.5) * 16 + (i % 2 ? 5 : -5), c, t + q * 0.012, end); o.detune.setValueAtTime(o.detune.value - 45, t); o.detune.linearRampToValueAtTime((q - 0.5) * 16 + (i % 2 ? 5 : -5), t + 0.035); vg.connect(o.detune); }
  }
  // 低音（チューバとコントラバス）
  function low(m, f, t, d, v) { var lp = filt('lowpass', Math.max(420, f * 7), 0.7), g = A.createGain(); env(g, t, 0.03, v, d - 0.1, 0.3); lp.connect(g); g.connect(m); osc('sawtooth', f, -5, lp, t, t + d + 0.5); osc('sawtooth', f, 6, lp, t, t + d + 0.5); var s = gain(0.9); s.connect(g); osc('sine', f, 0, s, t, t + d + 0.5); }
  function strings(m, F, t, d, v) { F.forEach(function (f, i) { var p = pan((i / Math.max(1, F.length - 1) - 0.5) * 1.3, m), lp = filt('lowpass', 3600, 0.5), g = A.createGain(); env(g, t, 0.16, v, d - 0.16, 0.6); lp.connect(g); g.connect(p); [-11, 2, 12].forEach(function (c) { osc('sawtooth', f, c, lp, t, t + d + 0.8); }); }); }
  // 合唱「アー」：声の高さの帯（のどの形で決まる 700・1150・2700Hz）
  function choir(m, F, t, d, v) { var g = A.createGain(), src = gain(1); env(g, t, 0.35, v, d - 0.35, 0.9); g.connect(m); [[700, 5, 1], [1150, 7, 0.7], [2700, 8, 0.28]].forEach(function (q) { var b = filt('bandpass', q[0], q[1]), h = gain(q[2] * 3); src.connect(b); b.connect(h); h.connect(g); }); F.forEach(function (f, i) { [-13, 9].forEach(function (c, k) { var o = osc('sawtooth', f, c, src, t, t + d + 1.1), l = gain(11); osc('sine', 4.8 + 0.3 * i + 0.2 * k, 0, l, t, t + d + 1.1); l.connect(o.detune); }); }); }
  function hit(m, type, f, q, t, v, len) { var s = A.createBufferSource(), b = filt(type, f, q), g = A.createGain(); s.buffer = W; s.loop = true; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(b); b.connect(g); g.connect(m); s.start(t, rnd(t) * 1.5); s.stop(t + len + 0.05); }
  // ティンパニ：皮の響きの比 1・1.5・1.98・2.44
  function timp(m, f, t, v, len) { [[1, 1, 1], [1.5, 0.55, 0.7], [1.98, 0.35, 0.5], [2.44, 0.2, 0.35]].forEach(function (q) { var g = A.createGain(), o = osc('sine', f * q[0], 0, g, t, t + len + 0.1); o.frequency.setValueAtTime(f * q[0] * 1.12, t); o.frequency.exponentialRampToValueAtTime(f * q[0], t + 0.05); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * q[1], t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len * q[2]); g.connect(m); }); hit(m, 'lowpass', 700, 0.7, t, v * 0.5, 0.12); }
  function roll(m, f, t, d, v) { for (var x = 0; x < d; x += 0.062) timp(m, f, t + x, v * (0.25 + 0.75 * x / d), 0.35); }
  function snare(m, t, d, v) { for (var x = 0, i = 0; x < d; x += 0.045, i++) hit(m, 'bandpass', 2600, 0.6, t + x, v * (0.35 + 0.65 * x / d) * (i % 4 ? 0.8 : 1), 0.08); }
  function crash(m, t, v, len) { hit(m, 'highpass', 4200, 0.5, t, v, len); hit(m, 'bandpass', 7800, 1.2, t, v * 0.8, len * 0.7); hit(m, 'bandpass', 420, 1, t, v * 0.5, 0.25); }
  function swell(m, t, d, v) { var s = A.createBufferSource(), b = filt('highpass', 3800, 0.5), g = A.createGain(); s.buffer = W; s.loop = true; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + d); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.05); s.connect(b); b.connect(g); g.connect(m); s.start(t); s.stop(t + d + 0.1); }
  function bell(m, f, t, v, sp) { var p = pan(sp || 0, m); [[1, 1, 2.6], [2.0, 0.5, 1.9], [2.76, 0.42, 1.4], [5.4, 0.2, 0.7]].forEach(function (q) { var g = A.createGain(), o = osc('sine', f * q[0], 0, g, t, t + q[2] + 0.1); o.detune.value = 3 * q[0]; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * q[1], t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + q[2]); g.connect(p); }); }
  function harp(m, t, up) { ['C4', 'E4', 'G4', 'C5', 'E5', 'G5', 'C6', 'E6', 'G6', 'C7'].forEach(function (n, i) { var g = A.createGain(), x = t + i * up; osc('triangle', fq(n), 0, g, x, x + 1.2); g.gain.setValueAtTime(0.0001, x); g.gain.linearRampToValueAtTime(0.10, x + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, x + 1.1); g.connect(pan(-0.6 + i * 0.12, m)); }); }

  function live(ctx, to, g) {
    var q = S[g], k = { G3: 1, G2: 2, G1: 3, SG: 4 }[g]; if (!q) return 0; if (A !== ctx) { A = ctx; W = noise(2); H = noise(3.2, true); }
    // 出口：直接の音＋会場の響き → 大きい所だけ抑える（割れないように）
    var m = gain(1), end = A.createDynamicsCompressor(), o = gain(q.vol), wet = gain(0.32 + 0.14 * k), cv = A.createConvolver(), dl = A.createDelay(0.1); end.threshold.value = -14; end.ratio.value = 3; end.attack.value = 0.008; end.release.value = 0.2; cv.buffer = H; dl.delayTime.value = 0.022; m.connect(end); m.connect(dl); dl.connect(cv); cv.connect(wet); wet.connect(end); end.connect(o); o.connect(to);
    var b = 60 / q.bpm, pre = q.pre || 0, T0 = A.currentTime + 0.08, t = function (x) { return T0 + pre + x * b; }, F = function (s) { return s.split(' ').map(fq); }, z = q.mel[q.mel.length - 1], fin = z[0], sd = 1;
    function chord(x) { for (var i = 0; i < q.ch.length; i++) if (x < q.ch[i][0] + q.ch[i][1] - 1e-6) return F(q.ch[i][2]); return F(q.ch[q.ch.length - 1][2]); }
    if (pre) { snare(m, T0, pre, 0.30); roll(m, fq(k === 4 ? 'C3' : 'A2'), T0, pre, 0.42); swell(m, T0, pre, 0.10 + 0.03 * k); if (k === 4) harp(m, t(0) - 0.42, 0.042); }
    // メロディー：トランペット。単音のときは、その時の和音の1つ下の音でハモる
    q.mel.forEach(function (n) {
      var ns = [].concat(n[2]).map(fq), d = n[1] * b, x = t(n[0]); ns.forEach(function (f, i) { brass(m, f, x, d, (ns.length === 1 ? 0.30 : 0.36 / Math.sqrt(ns.length)), ns.length > 3 ? Math.min(2, q.n) : q.n, 7, ns.length > 1 ? -0.4 + 0.8 * i / (ns.length - 1) : -0.15, sd++); });
      if (q.harm && ns.length === 1) { var best = 0; chord(n[0]).forEach(function (c) { for (var o2 = 0.5; o2 < 5; o2 *= 2) { var f = c * o2; if (f < ns[0] * 0.9 && f > best) best = f; } }); if (best) brass(m, best, x, d, 0.17, 2, 6, 0.35, sd++); }
      if (k >= 3) brass(m, ns[ns.length - 1] / 2, x, d, 0.16, 2, 5, 0.3, sd++);   // 1オクターブ下を重ねて太く
    });
    q.ch.forEach(function (c) { var f = F(c[2]), d = c[1] * b, x = t(c[0]); f.forEach(function (h, i) { brass(m, h, x, d, 0.12, k >= 3 ? 2 : 1, 3, -0.5 + i / Math.max(1, f.length - 1), sd++); if (k >= 3 && i < 3) brass(m, h / 2, x, d, 0.09, 1, 5, 0.5 - i * 0.4, sd++); }); if (k >= 3) strings(m, f.map(function (h) { return h * 2; }).concat(f[0]), x, d, k === 4 ? 0.030 : 0.024); if (k === 4 && c[1] >= 1) choir(m, f, x, d, 0.035); });
    q.bass.forEach(function (c) { low(m, fq(c[2]), t(c[0]), c[1] * b, 0.26); });
    q.timp.forEach(function (c) { timp(m, fq(c[1]), t(c[0]), 0.62, 1.5); if (q.big) timp(m, 49, t(c[0]), 0.4, 0.9); }); (q.roll || []).forEach(function (c) { roll(m, fq(c[2]), t(c[0]), c[1] * b, 0.4); swell(m, t(c[0]), c[1] * b, 0.16); });
    q.cym.forEach(function (c) { crash(m, t(c), 0.20 + 0.03 * k, 1.8 + 0.4 * k); }); (q.snr || []).forEach(function (c) { snare(m, t(c[0]), c[1] * b, 0.22); });
    if (q.orn) for (var i = 0; i < 6; i++) q.orn[1].forEach(function (n, j) { brass(m, fq(n), t(q.orn[0] + i / 3), (i === 5 ? 0.6 : 0.24) * b, 0.12, 1, 7, j * 0.5 - 0.5, sd++); });   // 終わりの和音の中で、三連符のラッパがもう一度鳴る
    (q.bell || []).forEach(function (c, i) { bell(m, fq(c[1]), t(c[0]), 0.09, i % 2 ? 0.6 : -0.6); }); if (k === 4) harp(m, t(fin), 0.05); if (k >= 3) roll(m, fq(k === 4 ? 'C3' : 'D3'), t(z[0] + z[1] - 1.2), 1.2 * b, 0.32);
    return pre + (z[0] + z[1]) * b + 0.8;
  }
  // 音の部品が多い（SG で約750個）ので、出走前に1曲分をまとめて計算しておき、本番は再生するだけにする。間に合わなければ、その場で鳴らす
  var done = {}, busy = {};
  function prep(g) {
    var C = window.OfflineAudioContext || window.webkitOfflineAudioContext, q = S[g]; if (!q || !C || done[g] || busy[g]) return; busy[g] = true;
    var z = q.mel[q.mel.length - 1], sec = (q.pre || 0) + (z[0] + z[1]) * 60 / q.bpm + 3.4;
    try { var c = new C(2, Math.round(44100 * sec), 44100), len = live(c, c.destination, g); c.startRendering().then(function (b) { done[g] = { b: b, len: len }; busy[g] = false; }, function () { busy[g] = true; }); } catch (x) { busy[g] = true; }
    A = null;   // 計算用の部品を、本番の音の出口で使わないように
  }
  function wait(g) { return !!busy[g] && !done[g]; }   // いま計算しているところか
  function play(ctx, to, g) { var d = done[g]; if (!d) return live(ctx, to, g); var s = ctx.createBufferSource(); s.buffer = d.b; s.connect(to); s.start(ctx.currentTime + 0.02); return d.len; }
  return { S: S, prep: prep, wait: wait, play: play, live: live };
})();

;
// ==== js/victory_snd.js
// 一人称3D — ファンファーレ（優勝・優勝戦の入場）・歓声・拍手（VSND、131・138回目）：2D版の 05_sound.js（CROWD・FANF）と同じ曲と作り方。音の出口と音量は motor_snd.js（MSND.out）
// ※ 鳴らすだけ。拍手は、手を打つ音を並べた波形を最初の1回だけ計算して使い回す（2D版は1打ごとに部品を作っていた）
var VSND = (function () {
  var ROAR = 1.5, A = null, out = null, nz = null, bus = null, cl = null, tm = 0, tier = 0, NT = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
  function ready() { var o = MSND.out(); if (!o) return false; if (A !== o.ctx) { A = o.ctx; out = A.createGain(); out.connect(A.destination); nz = cl = bus = null; } out.gain.cancelScheduledValues(A.currentTime); out.gain.setValueAtTime(o.v, A.currentTime); return true; }
  function buf(sec, f) { var b = A.createBuffer(1, Math.round(sec * A.sampleRate), A.sampleRate); f(b.getChannelData(0), A.sampleRate); return b; }
  function noise() { return nz || (nz = buf(3, function (d) { for (var i = 0, p = 0; i < d.length; i++) { p = 0.85 * p + 0.15 * (Math.random() * 2 - 1); d[i] = p * 2.2 + (Math.random() * 2 - 1) * 0.25; } })); }
  function filt(type, f, q) { var b = A.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  // 歓声：ノイズを人の声の高さの帯で5本鳴らし、少しずつずらす
  function roar(lv, dur) {
    var t = A.currentTime + 0.02; for (var v = 0; v < 5; v++) {
      var s = A.createBufferSource(), g = A.createGain(), sh = 0.85 + Math.random() * 0.3, a = 0.25 + Math.random() * 0.3, pk = lv * (0.6 + Math.random() * 0.5) / 5, d0 = t + Math.random() * 0.25; s.buffer = noise(); s.loop = true;
      [[650, 2.5, 1], [1150, 3, 1], [2600, 4, 0.35]].forEach(function (q) { var b = filt('bandpass', q[0] * sh, q[1]), h = A.createGain(); h.gain.value = q[2]; s.connect(b); b.connect(h); h.connect(g); });
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk, d0 + a); for (var x = a; x < dur * 0.7; x += 0.18) g.gain.setTargetAtTime(pk * (0.65 + Math.random() * 0.5), d0 + x, 0.08); g.gain.setTargetAtTime(0.0001, d0 + dur * 0.7, dur * 0.18);
      g.connect(out); s.start(t, Math.random() * 2); s.stop(t + dur + 1.5);
    }
  }
  // 拍手：3.2秒に420回。1回ごとに高さ・強さ・長さをばらつかせる
  function claps() {
    return cl || (cl = buf(3.2, function (d, fs) {
      for (var i = 0; i < 420; i++) { var p = Math.floor(Math.random() * (d.length - fs * 0.05)), f = [900, 1500, 2400][i % 3] * (0.8 + Math.random() * 0.5), w = 2 * Math.PI * f / fs, r = Math.exp(-w / 3), c = 2 * r * Math.cos(w), y1 = 0, y2 = 0, k = 0.02 + Math.random() * 0.04, n = Math.round(fs * (0.012 + Math.random() * 0.02)); for (var j = 0; j < n; j++) { var y = (Math.random() * 2 - 1) * (1 - j / n) * (1 - j / n) + c * y1 - r * r * y2; y2 = y1; y1 = y; d[p + j] += y * k; } }
      for (var m = 0, q = 0; q < d.length; q++) m = Math.max(m, Math.abs(d[q])); for (q = 0; q < d.length; q++) d[q] *= 0.6 / m;
    }));
  }
  function clap(lv, dur) { var s = A.createBufferSource(), g = A.createGain(), t = A.currentTime + 0.05; s.buffer = claps(); s.loop = true; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(lv, t + 0.25); g.gain.setValueAtTime(lv, t + dur * 0.55); g.gain.linearRampToValueAtTime(0.0001, t + dur); s.connect(g); g.connect(out); s.start(t, Math.random() * 3); s.stop(t + dur + 0.1); }

  function fq(n) { var m = n.match(/^([A-G])(#?)(\d)$/); return 440 * Math.pow(2, (NT[m[1]] + (m[2] ? 1 : 0) + (+m[3] - 4) * 12) / 12); }
  function env(g, t, a, pk, hold, rel) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk, t + a); g.gain.setValueAtTime(pk, t + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel); }
  function osc(type, f, det, to, t, end) { var o = A.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(to); o.start(t); o.stop(end); return o; }
  function brass(m, f, t, d, v) {
    var lp = filt('lowpass', f, 2), g = A.createGain(); lp.frequency.setValueAtTime(f * 1.5, t); lp.frequency.linearRampToValueAtTime(Math.min(9000, f * 7), t + 0.06); lp.frequency.linearRampToValueAtTime(f * 4, t + d); env(g, t, 0.025, v, Math.max(0, d - 0.08), 0.22); lp.connect(g); g.connect(m);
    var vg = A.createGain(); vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(d > 0.4 ? f * 0.006 : 0, t + Math.min(d, 0.35)); osc('sine', 5.5, 0, vg, t, t + d + 0.3);
    [['sawtooth', 1, -6, 0.5], ['sawtooth', 1, 6, 0.5], ['square', 0.5, 0, 0.18]].forEach(function (q) { var h = A.createGain(); h.gain.value = q[3]; h.connect(lp); vg.connect(osc(q[0], f * q[1], q[2], h, t, t + d + 0.3).frequency); });
  }
  function hit(m, type, f, q, t, v, len, nb) { var s = A.createBufferSource(), b = filt(type, f, q), g = A.createGain(); s.buffer = nb || noise(); s.loop = true; env(g, t, 0.003, v, 0, len); s.connect(b); b.connect(g); g.connect(m); s.start(t); s.stop(t + len + 0.1); }
  function timp(m, f, t, v, len, nb) { var g = A.createGain(), o = osc('sine', f, 0, g, t, t + len + 0.1); o.frequency.setValueAtTime(f * 1.6, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.06); env(g, t, 0.004, v, 0, len); g.connect(m); hit(m, 'lowpass', 600, 0.7, t, v * 0.5, 0.18, nb); }
  function strings(m, fs, t, d, v) { var lp = filt('lowpass', 2600, 0.7), g = A.createGain(); env(g, t, 0.35, v, Math.max(0, d - 0.35), 0.9); lp.connect(g); g.connect(m); fs.forEach(function (f) { osc('sawtooth', f, -9, lp, t, t + d + 1); osc('sawtooth', f, 9, lp, t, t + d + 1); }); }
  function bell(m, f, t, v) { [[1, 1, 2.4], [2.76, 0.45, 1.4], [5.4, 0.25, 0.8]].forEach(function (q) { var g = A.createGain(); env(g, t, 0.003, v * q[1], 0, q[2]); osc('sine', f * q[0], 0, g, t, t + q[2] + 0.1); g.connect(m); }); }
  // 曲：[開始(拍), 長さ(拍), 音]。格が上がるほど長く厚い
  var SONG = [
    { bpm: 150, mel: [[0, .4, 'C5'], [.5, .4, 'E5'], [1, .4, 'G5'], [1.5, 2, ['C5', 'E5', 'C6']]] },
    { bpm: 140, mel: [[0, .5, 'G4'], [.5, .5, 'C5'], [1, .5, 'E5'], [1.5, .5, 'G5'], [2, .5, 'E5'], [2.5, 2.5, ['C5', 'E5', 'G5', 'C6']]], timp: [[2.5, 'C3']], cym: [2.5] },
    { bpm: 128, mel: [[0, .33, 'G4'], [.33, .33, 'G4'], [.66, .34, 'G4'], [1, .5, 'C5'], [1.5, .5, 'E5'], [2, 1, 'G5'], [3, .5, 'A5'], [3.5, .5, 'B5'], [4, 3, ['C5', 'E5', 'G5', 'C6']]], harm: 1, timp: [[1, 'C3'], [4, 'C3']], cym: [4] },
    { bpm: 116, pre: 1, mel: [[0, .5, 'D5'], [.5, .5, 'F#5'], [1, .5, 'A5'], [1.5, 1, 'D6'], [2.5, .5, 'B5'], [3, .5, 'A5'], [3.5, .5, 'G5'], [4, .5, 'F#5'], [4.5, .5, 'E5'], [5, 3.5, ['D5', 'F#5', 'A5', 'D6']]], harm: 1, timp: [[1.5, 'D3'], [5, 'D3']], cym: [1.5, 5], str: [[5, 3.5, ['D4', 'A4', 'F#5']]], bell: [[5, 'D6'], [5.5, 'A6']] },
    { bpm: 96, pre: 2, mel: [[0, 1, ['G4', 'C5', 'E5']], [1, .5, 'G5'], [1.5, .5, 'E5'], [2, 1, ['F5', 'A5']], [3, 1, ['G5', 'B5']], [4, .5, 'C6'], [4.5, .5, 'B5'], [5, .5, 'A5'], [5.5, .5, 'B5'], [6, 5, ['C5', 'E5', 'G5', 'C6', 'E6', 'G6']]], timp: [[0, 'C3'], [2, 'F2'], [3, 'G2'], [6, 'C3']], cym: [0, 3, 6], str: [[0, 2, ['C4', 'G4', 'E5']], [2, 2, ['F4', 'C5', 'A5']], [4, 2, ['G4', 'D5', 'B5']], [6, 5, ['C4', 'G4', 'C5', 'E5', 'G5']]], bell: [[6, 'C6'], [6.5, 'E6'], [7, 'G6'], [7.5, 'C7'], [8.5, 'G6'], [9, 'C7']] }
  ];
  // 曲を m へ鳴らす。k＝格 0〜4、nb＝打楽器の雑音の波形。戻り値＝曲の長さ [s]
  function song(S, k, m, nb) {
    var b = 60 / S.bpm, T0 = A.currentTime + 0.08, x, t = function (q) { return T0 + (S.pre || 0) + q * b; }, z = S.mel[S.mel.length - 1];
    for (x = 0; x < (S.pre || 0); x += 0.045) hit(m, 'bandpass', 2400, 0.8, T0 + x, 0.35 * (0.3 + 0.7 * x / S.pre), 0.09, nb);
    S.mel.forEach(function (q) { var ns = [].concat(q[2]), d = q[1] * b; ns.forEach(function (n) { brass(m, fq(n), t(q[0]), d, 0.42 / Math.sqrt(ns.length)); }); if (S.harm && ns.length === 1) brass(m, fq(ns[0]) * Math.pow(2, -4 / 12), t(q[0]), d, 0.22); if (k >= 2 && q[1] >= 1) brass(m, fq(ns[0]) / 2, t(q[0]), d, 0.25); });
    (S.timp || []).forEach(function (q) { timp(m, fq(q[1]), t(q[0]), 0.9, 1.3, nb); }); (S.cym || []).forEach(function (q) { hit(m, 'highpass', 5200, 0.7, t(q), 0.32 + 0.05 * k, 1.6 + 0.3 * k, nb); });
    (S.str || []).forEach(function (q) { strings(m, q[2].map(fq), t(q[0]), q[1] * b, 0.12); }); (S.bell || []).forEach(function (q) { bell(m, fq(q[1]), t(q[0]), 0.16); });
    return (S.pre || 0) + (z[0] + z[1]) * b + 0.8;
  }
  function master(k, to) { var m = A.createGain(); m.gain.value = (0.10 + 0.012 * k) * 3.2; m.connect(to); return m; }
  function fanfare(k) { if (ready()) song(SONG[k], k, master(k, out)); }
  // 優勝戦の入場（曲と音は entry_snd.js）。g＝'G3'〜'SG'。戻り値：まだ音を出せない（画面に触れた直後など）なら 0、鳴らしたら長さ [s]
  function intro(g) { if (!ENTS.S[g] || !ready()) return 0; introStop(); bus = A.createGain(); bus.connect(out); return ENTS.play(A, bus, g); }
  function introStop() { if (!bus) return; var b = bus, t = A.currentTime; bus = null; b.gain.setValueAtTime(1, t); b.gain.linearRampToValueAtTime(0, t + 0.25); setTimeout(function () { b.disconnect(); }, 400); }
  // 歓声と拍手を続ける（毎コマ）。k＝格 0〜4、near＝スタンドまでの近さ 0〜1
  function cheer(dt, k, near) { tm -= dt; if (tm > 0 || !ready()) return; tm = 2.6; var g = (0.7 + 0.15 * k) * (0.35 + 0.65 * near); roar(ROAR * g, 3.2); clap(0.35 * g, 3); }
  function stop() { tm = 0; if (A && out) { out.gain.cancelScheduledValues(A.currentTime); out.gain.setTargetAtTime(0, A.currentTime, 0.2); } }
  return { fanfare: fanfare, intro: intro, introStop: introStop, cheer: cheer, stop: stop };
})();

;
// ==== js/victory.js
// 一人称3D — 優勝したあとのウイニングラン（VICT、131回目）：スタンド前へ戻って止まり、観客に応える。優勝の表示・紙吹雪・花火は2D版の 06_show.js（VIC）と同じ
// ※ レースが終わり、結果を計算したあとに start を呼ぶ。世界は進めず、自分の艇を決まった道の上で動かすだけなので、着順・タイム・記録は変わらない
//  VICT.start({ g 格 '一般'〜'SG', rib 帯の文字, title 大会名, name 選手名, note 決まり手などの1行, end 終わったら呼ぶ関数 })
var VICT = (function () {
  var K = { X0: 24, X1: 58, Z0: 32, Z1: 57, STOP: -4, V: 14, VT: 8.5, DEC: 2.2 };   // 道（スタンドに平行な座標。z は岸が66）：X0 から1マークの方へ流し、X1 で右へ回り、Z1 の線を戻って STOP で止まる [m]。速さ・回るときの速さ [m/s]・止まる減速 [m/s²]
  var G = { G3: 1, G2: 2, G1: 3, SG: 4 }, R = (K.Z1 - K.Z0) / 2, L1 = K.X1 - K.X0, L2 = L1 + Math.PI * R, LEN = L2 + K.X1 - K.STOP;
  var on = false, o = null, s = 0, v = 0, t = 0, at = -1, acc = 0, ban = false, ui = null, fx = null, c = null, conf = [], fw = [], tier = 0;
  function at0(q) { // 道の上の位置と向き（スタンドに平行な座標）
    if (q < L1) return [K.X0 + q, K.Z0, 0]; if (q > L2) return [K.X1 - (q - L2), K.Z1, -Math.PI]; var a = (q - L1) / R; return [K.X1 + R * Math.sin(a), K.Z0 + R - R * Math.cos(a), -a];
  }
  function put(r) { // 道の上に艇を置く（場の形に合わせて、スタンドと一緒に回す）
    var S = world.me.S, p = at0(s), a = SHORE_G.rotation.y, C = Math.cos(a), N = Math.sin(a), sw = at < 0 ? 0 : 0.03 * Math.sin(t * 1.8); S.x = SHORE_G.position.x + p[0] * C + p[1] * N; S.z = SHORE_G.position.z - p[0] * N + p[1] * C; S.psi = p[2] + a + sw;
    S.u = v; S.v = 0; S.r = r; S.ay = v * r; S.du = 0; S.phi = -0.09 * r; S.delta += (r * 0.32 - S.delta) * 0.05; S.thr = at < 0 ? 0.35 : 0;
  }
  function el(h) { var d = document.createElement('div'); d.innerHTML = h; return d.firstChild; }
  function esc(q) { return String(q == null ? '' : q).replace(/[&<>"]/g, function (k) { return '&#' + k.charCodeAt(0) + ';'; }); }
  function start(q) {
    if (on) return; o = q || {}; tier = G[o.g] || 0; on = true; s = t = acc = 0; v = K.V; at = -1; ban = false; conf = []; fw = [];
    if (TOPUI.on()) document.getElementById('topBtn').click(); if (world.me.auto) setAuto(false); stkFree(); venueDraw();
    var S = world.me.S; S.cap = 0; S.sv = S.vnt = S.dig = 0; S.wvHb = S.wvHs = 0; S.delta = 0; world.me.W.pts.length = 0; world.me.W.acc = 0;
    world.rivals.forEach(function (b, i) { b.S.u = b.S.v = 0; b.W.pts.length = 0; rvView(i).m.g.visible = false; }); trail.length = 0;
    ui = el('<div id="vicUI"><canvas></canvas><div class="vtag">ウイニングラン　スタンド前へ</div><button class="vskip">スキップ ▶</button></div>'); document.body.appendChild(ui); document.body.classList.add('vic'); fx = ui.firstChild; c = fx.getContext('2d');
    ui.querySelector('.vskip').addEventListener('click', skip); put(0);
  }
  function skip() { if (on && at < 0) { s = LEN; v = 0; world.me.W.pts.length = 0; arrive(); } }
  function arrive() { at = 0; v = 0; ui.querySelector('.vtag').remove(); ui.querySelector('.vskip').remove(); }
  function banner() {
    ban = true; var F = FRAMES[world.me.fr], W = tier >= 4 ? ['#ffd23f', '#fff2b0', '#e8b923', '#ffffff', '#c99a2e'] : ['#ffd23f', '#ffffff', '#e5484d', '#2f6fdf', '#2fbf71', '#f0a020', '#b56cf0', '#111111'];
    var d = el('<div class="ban vg' + tier + '">' + (o.rib ? '<div class="rib">' + esc(o.rib) + '</div>' : '') + (o.title ? '<div class="mt">' + esc(o.title) + '</div>' : '') + '<div class="g">優勝</div><div class="nm"><i style="background:' + F.main + ';color:' + (world.me.fr === 1 || world.me.fr === 5 ? '#111' : '#fff') + '">' + world.me.fr + '</i>' + esc(o.name) + '</div>' + (o.note ? '<div class="km">' + esc(o.note) + '</div>' : '') + '<button>表彰・結果へ</button></div>');
    ui.appendChild(d); d.querySelector('button').addEventListener('click', stop);
    for (var i = 0; i < 120 + 70 * tier; i++) conf.push({ x: Math.random(), y: -Math.random() * 0.9, vy: 0.10 + Math.random() * 0.12, sw: Math.random() * 6.28, sp: 1.5 + Math.random() * 2.5, w: 4 + Math.random() * 5, h: 2.5 + Math.random() * 3, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 8, c: W[i % W.length] });
    VSND.fanfare(tier);
  }
  function stop() { if (!on) return; on = false; ui.remove(); ui = null; document.body.classList.remove('vic'); lookT = 0; CROWDV.o.up = CROWDV.o.flash = 0; VSND.stop(); world.rivals.forEach(function (b, i) { rvView(i).m.g.visible = true; }); if (o.end) o.end(); }
  // 毎コマ（main.js から。世界を進める代わりに呼ぶ）
  function step(dt) {
    t += dt; acc = Math.min(acc + dt, 0.1); var S = world.me.S, r = 0;
    while (acc >= WLD.H) {
      acc -= WLD.H; world.t += WLD.H; if (at >= 0) continue;
      var tgt = s < L1 ? Math.min(K.V, Math.sqrt(K.VT * K.VT + 2 * K.DEC * (L1 - s))) : K.VT, e = LEN - s; tgt = Math.min(tgt, Math.sqrt(2 * K.DEC * Math.max(0, e)) + 0.3); v += UTL.clamp(tgt - v, -4 * WLD.H, 2 * WLD.H); s = Math.min(LEN, s + v * WLD.H);
      r = s > L1 && s < L2 ? -v / R : 0; put(r); WK.emit(world.me.W, S, world.t, WLD.H, PH.P); if (LEN - s < 0.1) arrive();
    }
    if (at >= 0) { at += dt; put(0); if (at > 0.35 && !ban) banner(); }
    // 頭の向き：回るあいだからスタンドを見て、止まったら左手のスタンドを見渡す
    lookT = at >= 0 ? 0.55 + 0.1 * Math.sin(at * 0.5) : s < L1 ? -0.12 : s < L2 ? -0.25 : 0.4 * UTL.smooth((s - L2) / 25); var near = at >= 0 ? 1 : UTL.smooth(s / LEN);
    CROWDV.o.up = 0.35 + 0.65 * near; CROWDV.o.flash = (0.3 + 0.7 * near) * (1 + tier) / 2; VSND.cheer(dt, tier, near); draw(dt);
  }
  // 紙吹雪・後光（G1以上）・花火（G2以上）。画面の上に重ねる
  function draw(dt) {
    var q = Math.min(1.5, window.devicePixelRatio || 1), W = innerWidth, H = innerHeight; if (fx.width !== Math.round(W * q) || fx.height !== Math.round(H * q)) { fx.width = Math.round(W * q); fx.height = Math.round(H * q); }
    c.setTransform(q, 0, 0, q, 0, 0); c.clearRect(0, 0, W, H); if (!ban) return; var i, g;
    if (tier >= 3) { var n = tier >= 4 ? 18 : 12, L = Math.max(W, H) * 0.9; c.save(); c.globalCompositeOperation = 'lighter'; c.translate(W / 2, H * 0.26); c.rotate(at * 0.25); g = c.createRadialGradient(0, 0, 0, 0, 0, L); g.addColorStop(0, 'rgba(255,215,90,' + (tier >= 4 ? 0.28 : 0.18) + ')'); g.addColorStop(1, 'rgba(255,215,90,0)'); c.fillStyle = g; c.beginPath(); for (i = 0; i < n; i++) { var a = i * 2 * Math.PI / n; c.moveTo(0, 0); c.lineTo(L * Math.cos(a - 0.09), L * Math.sin(a - 0.09)); c.lineTo(L * Math.cos(a + 0.09), L * Math.sin(a + 0.09)); } c.fill(); c.restore(); }
    if (tier >= 2) {
      if (Math.random() < dt * [0, 0, 0.8, 2.2, 4.5][tier]) { var P = tier >= 4 ? ['#ffd23f', '#fff2b0', '#ffb347'] : ['#ff5d73', '#ffd23f', '#5ad1ff', '#8dff8a', '#c79bff'], m = 36 + 14 * tier, sp = 70 + 30 * tier, p = []; for (i = 0; i < m; i++) p.push([i / m * 2 * Math.PI + Math.random() * 0.1, sp * (0.75 + Math.random() * 0.4)]); fw.push({ x: W * (0.12 + Math.random() * 0.76), y: H * (0.08 + Math.random() * 0.3), t: at, c: P[Math.floor(Math.random() * P.length)], p: p }); }
      c.save(); c.globalCompositeOperation = 'lighter'; fw = fw.filter(function (f) { return at - f.t < 1.8; });
      fw.forEach(function (f) { var d = at - f.t, k = 1 - d / 1.8, e = (1 - Math.exp(-d * 2.2)) / 1.1, z = 1.6 + 1.2 * k; c.fillStyle = f.c; c.globalAlpha = Math.max(0, k); c.beginPath(); f.p.forEach(function (u) { var x = f.x + Math.cos(u[0]) * u[1] * e, y = f.y + Math.sin(u[0]) * u[1] * e + 18 * d * d; c.moveTo(x + z, y); c.arc(x, y, z, 0, 7); }); c.fill(); }); c.restore();
    }
    conf.forEach(function (f) { f.y += f.vy * dt; f.sw += f.sp * dt; f.r += f.vr * dt; if (f.y > 1.05) { f.y = -0.05; f.x = Math.random(); } c.save(); c.translate(f.x * W + Math.sin(f.sw) * 14, f.y * H); c.rotate(f.r); c.scale(1, Math.cos(f.sw * 2)); c.fillStyle = f.c; c.fillRect(-f.w / 2, -f.h / 2, f.w, f.h); c.restore(); });
  }
  return { K: K, start: start, skip: skip, stop: stop, step: step, on: function () { return on; }, pitch: function () { return on ? 0.2 * UTL.clamp(Math.abs(look) / 0.5, 0, 1) : 0; } };
})();
// 単独で開いたとき：1着なら、結果の画面から見られる（統合版では優勝戦だけ。結果の画面は統合版では出ない）
(function () {
  var b = document.createElement('button'), res = document.getElementById('res'), d = document.createElement('div'); d.className = 'br'; b.textContent = 'ウイニングランを見る'; b.id = 'vicTry'; d.appendChild(b); d.hidden = true; document.getElementById('resAgain').parentNode.after(d);
  b.addEventListener('click', function () { res.hidden = true; VICT.start({ g: 'SG', rib: 'SG 制覇', title: '見本　優勝戦', name: 'あなた', note: '', end: function () { res.hidden = false; } }); });
  setInterval(function () { var w = race && race.over && race.order[0] === race.es[0] && race.es[0].fin != null && !race.es[0].dq; if (d.hidden === !!w) d.hidden = !w; }, 500);
})();

;
// ==== js/pause.js
// 一人称3D — 一時停止（PAUSE、144回目）：「真上」ボタンのすぐ下。走り・大時計・音を止め、「再開」か同じボタンでそのまま続ける
// ※ 止めている間は main.js のループが世界を進めない（レースログを開いているときと同じ止め方）。統合版の並び（#r3Row）では、その3つ目「真上」の下に同じ幅で置く（fpv.css）
var PAUSE = (function () {
  var bt = document.createElement('button'), bx = document.createElement('div'), on = false;
  bt.id = 'pzBtn'; bt.type = 'button'; bt.textContent = '一時停止'; bt.setAttribute('aria-label', '一時停止'); bt.hidden = true; document.getElementById('mapWrap').appendChild(bt);
  bx.id = 'pzBox'; bx.hidden = true; bx.innerHTML = '<div role="dialog" aria-label="一時停止中"><b>一時停止中</b><button type="button">再開</button></div>'; document.body.appendChild(bx);
  function live() { return !!world.go && !!race && !race.over && !VICT.on() && !RPV.on(); }   // 走り出してから、全艇が終わるまで
  function set(k) { if (k === on) return; on = k; bx.hidden = !k; bt.textContent = k ? '再開' : '一時停止'; MSND.hold(k); }
  bt.addEventListener('click', function () { if (live()) set(true); });
  // 止めている間は、画面全体を覆ってほかの操作を受けない。元のボタンの場所を押しても再開する
  bx.addEventListener('click', function (e) { var r = bt.getBoundingClientRect(); if (e.target.id === 'gear') return; if (e.target.tagName === 'BUTTON' || e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) set(false); });
  addEventListener('keydown', function (e) { if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && !e.repeat && live() && !(document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName))) set(!on); });   // PC：2D版と同じ P・Esc
  // 毎コマ（main.js のループの初め）。止まっていれば true
  function frame() { var k = live(); if (bt.hidden === k) bt.hidden = !k; if (on && !k) set(false); return on; }
  return { frame: frame, on: function () { return on; } };
})();

;
// ==== js/coach_draw.js
// 一人称3D — 師匠のお手本の画面（COACHV）：水面の線・切り始めの印・スティックの赤い印・ひとこと
// ※ 計算は coach.js（CCH）。ここは描くだけで、走りには手を出さない。main.js が、世界を1コマ進めるたびに step、毎コマ draw を呼ぶ
//  ・線：これから T 秒の通り道。白＝握る、オレンジ＝レバーを緩める所。赤い帯＝ハンドルを切り始める所
//  ・スティック：赤い丸＝いま指を置く所（角度とレバー）。切り始めの SOON 秒前から、次に動かす先を点線の丸で見せる
//  ・師匠は world.opt.coach で渡す：{ tac 得意戦法, pr 性格 0〜1, ab 能力, show 'both'・'line'・'mark'（なければ設定の値）, who 話し手（なければ師匠）, go true＝旋回ガイドの「戻す」も残す（授業） }、false＝出さない。渡されなければ設定「操作」の値（3D版だけで開いたとき）
var COACHV = (function () {
  var K = { N: 76, DT: 1 / 15, W: 0.42, SOON: 1.3, GAP: 0.12 };   // 線の節の数・間隔 [s]、線の半幅 [m]
  var el = function (id) { return document.getElementById(id); }, st = { show: 'both', tac: 'sen', pr: 0.5, lead: 0.4 }, c = null, key = '';
  try { var j = JSON.parse(localStorage.getItem('fpvCoach') || 'null'); if (j) for (var q in st) if (typeof j[q] === typeof st[q]) st[q] = j[q]; } catch (e) {}
  // ---- 水面の線 ----
  var pos = new Float32Array(K.N * 6), col = new Float32Array(K.N * 8), idx = [], i; for (i = 0; i < K.N - 1; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  var geo = new THREE.BufferGeometry(), aP = new THREE.BufferAttribute(pos, 3), aC = new THREE.BufferAttribute(col, 4); geo.setAttribute('position', aP); geo.setAttribute('color', aC); geo.setIndex(idx);
  aP.setUsage(THREE.DynamicDrawUsage); aC.setUsage(THREE.DynamicDrawUsage);
  var VS = WAKE_SH_H + 'attribute vec4 color; varying vec4 vC; void main(){vC=color;vec4 w=modelMatrix*vec4(position,1.0);w.y+=h(w.xz)+0.07;gl_Position=projectionMatrix*viewMatrix*w;}';
  var rib = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: waterMat.uniforms.uT }, vertexShader: VS, fragmentShader: 'varying vec4 vC; void main(){gl_FragColor=vC;}' }));
  rib.frustumCulled = false; rib.renderOrder = 3; rib.visible = false; scene.add(rib);
  // 切り始めの印：水面の赤い帯と、低い光の幕（目の高さが低いので、遠くから見えるように）
  var bar = new THREE.Group(), BM = function (f) { return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: waterMat.uniforms.uT }, vertexShader: WAKE_SH_H + 'varying vec2 q; void main(){q=uv;vec4 w=modelMatrix*vec4(position,1.0);w.y+=h(w.xz)+0.08;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: 'varying vec2 q; void main(){' + f + '}' }); };
  var b1 = new THREE.PlaneGeometry(0.9, 6, 1, 6); b1.rotateX(-Math.PI / 2); var b2 = new THREE.PlaneGeometry(6, 0.7, 6, 1); b2.rotateY(Math.PI / 2); b2.translate(0, 0.35, 0);
  [new THREE.Mesh(b1, BM('gl_FragColor=vec4(1.0,0.16,0.14,0.9);')), new THREE.Mesh(b2, BM('float k=1.0-q.y;gl_FragColor=vec4(1.0,0.2,0.16,0.1+0.65*k*k);'))].forEach(function (m) { m.frustumCulled = false; m.renderOrder = 3; bar.add(m); }); bar.visible = false; scene.add(bar);
  // ---- スティックの印 ----
  var pt = document.createElement('div'), nx = document.createElement('div'), cap = el('stickCap'), cap0 = ''; pt.id = 'coachPt'; nx.id = 'coachNx'; pt.hidden = nx.hidden = true; el('stick').insertBefore(nx, knob); el('stick').insertBefore(pt, knob);
  function put(e, th, thr) { var r = 106 * (thr > 0.97 ? 0.93 : levToR(thr)); e.style.left = (120 + Math.sin(th * D) * r) / 2.4 + '%'; e.style.top = (120 - Math.cos(th * D) * r) / 1.34 + '%'; }
  // ---- 線の節：時刻で番号を付けて持ち、考え直して線が変わっても、なめらかに寄せる ----
  var node = [], n0 = 0, last = null;
  function nodes(c, dt) {
    var P = c.path, h = P[1].t - P[0].t, a = Math.ceil(world.t / K.DT), z = Math.min(a + K.N - 1, Math.floor(P[P.length - 1].t / K.DT)), k = 1 - Math.exp(-dt * 9), o = {}, i, f, p, q, x, y, old;
    for (i = a; i <= z; i++) {
      f = (i * K.DT - P[0].t) / h; if (f < 0) f = 0; q = Math.min(P.length - 2, Math.floor(f)); p = P[q]; f = Math.min(1, f - q); x = p.x + (P[q + 1].x - p.x) * f; y = p.z + (P[q + 1].z - p.z) * f; old = node[i];
      o[i] = old && Math.hypot(old.x - x, old.z - y) < 25 ? { x: old.x + (x - old.x) * k, z: old.z + (y - old.z) * k, r: old.r + (p.th - old.r) * k } : { x: x, z: y, r: p.th };
    }
    node = o; n0 = a; return z - a + 1;
  }
  function ribbon(n) {
    var i, m, p, a, b, dx, dz, l, al, s, A = 6, B = 8;
    for (i = 0; i < K.N; i++) {
      m = Math.min(i, n - 1); p = node[n0 + m]; a = node[n0 + Math.max(0, m - 1)]; b = node[n0 + Math.min(n - 1, m + 1)]; dx = b.x - a.x; dz = b.z - a.z; l = Math.hypot(dx, dz) || 1;
      dx *= K.W / l; dz *= K.W / l; pos[i * A] = p.x - dz; pos[i * A + 1] = 0; pos[i * A + 2] = p.z + dx; pos[i * A + 3] = p.x + dz; pos[i * A + 4] = 0; pos[i * A + 5] = p.z - dx;
      al = i >= n ? 0 : 0.85 * Math.min(1, m / 5) * Math.min(1, (n - m) / 14); s = Math.max(0, Math.min(1, (0.97 - p.r) / 0.12));
      for (l = 0; l < 2; l++) { col[i * B + l * 4] = 0.9 + 0.1 * s; col[i * B + l * 4 + 1] = 0.98 - 0.42 * s; col[i * B + l * 4 + 2] = 1 - 0.9 * s; col[i * B + l * 4 + 3] = al; }
    }
    aP.needsUpdate = aC.needsUpdate = true;
  }
  // ---- ひとこと：師匠の今の考え（スティックの下） ----
  var TAC = { sen: '先マイ', sashi: '差し', makuri: 'まくり' }, said = '', mine = '', saidT = 0;
  function word(c) {
    var A = c.g.me.A, M = c.mark, dt = c.cut ? c.cut.t - world.t : 99, t = A.k === 0 ? TAC[A.cfg.ST] : '';
    if (A.rcv || A.rd) return 'マークを回り直す'; if (A.mode === 'turn') return M.r < 0.9 ? '切る・レバーを緩める' : M.dl > 20 * D ? '切ったまま、握る' : '少しずつ戻す';
    if (dt < 1.3) return M.dl < -2 * D ? '右へ開いて、まもなく切る' : 'まもなく切る'; if (A.yld) return '当たらないように譲る'; if (A.blocked && world.me.S.x * (A.next ? -1 : 1) > 100) return '内の艇を先に行かせる';
    if (M.r < 0.9) return 'レバーを緩める'; if (Math.abs(M.dl) > 2 * D) return M.dl > 0 ? '左へ寄せる' : '右へ寄せる'; return (t ? t + '狙い・' : '') + 'まっすぐ握る';
  }
  function show() { var o = world.opt.coach; return o && o.show || st.show; }
  function hide() { if (rib.visible) rib.visible = false; if (bar.visible) bar.visible = false; if (!pt.hidden) pt.hidden = true; if (!nx.hidden) nx.hidden = true; if (mine) { if (cap.textContent === mine) cap.textContent = cap0; cap.classList.remove('coach'); said = mine = ''; } node = []; }
  function who() { var o = world.opt.coach; return o === false ? null : o || (st.show === 'off' ? null : { tac: st.tac, pr: st.pr }); }
  // 世界を1コマ進めるたび
  function step(h) { var m = who(), k = m ? m.tac + '/' + m.pr : ''; if (k !== key || !!m !== !!c) { key = k; c = m ? CCH.make(world, m) : null; } if (!c) return; CCH.K.LEAD = st.lead; CCH.tick(c, h); }
  function draw(dt) {
    var on = !!(c && c.on && c.path) && !BANDV.now();   // 事故の帯が出ている間は、お手本をしまう
    if (!on) { hide(); return; } var sh = show(), line = sh !== 'mark', mk = sh !== 'line', top = TOPUI.on(), soon, q, w;
    if (line) { ribbon(nodes(c, dt)); rib.visible = !top; q = c.cut; bar.visible = !top && !!q; if (q) { var s = Math.atan2(q.v, Math.max(1, q.u)); if (!last || Math.hypot(last.x - q.x, last.z - q.z) > 15) last = { x: q.x, z: q.z }; var k = 1 - Math.exp(-dt * 9); last.x += (q.x - last.x) * k; last.z += (q.z - last.z) * k; bar.position.set(last.x, 0, last.z); bar.rotation.y = q.psi + s; } else last = null; } else { rib.visible = bar.visible = false; }
    if (!mk) { pt.hidden = nx.hidden = true; } else {
      pt.hidden = false; put(pt, c.mark.th, c.mark.r); q = c.cut; soon = q ? q.t - world.t : 99; var ns = soon < K.SOON && soon > CCH.K.LEAD - 0.1; if (nx.hidden === ns) nx.hidden = !ns;
      if (ns) { var e = c.path[Math.min(c.path.length - 1, c.path.indexOf(q) + 9)]; put(nx, CCH.stickOf(e, e.dl), e.th); nx.style.transform = 'scale(' + (1 + 1.1 * Math.max(0, soon - CCH.K.LEAD) / K.SOON).toFixed(2) + ')'; }
    }
    w = word(c); if (cap.textContent !== mine) { cap0 = cap.textContent; said = ''; }   // ほかの部品（ピット離れの終わりなど）が書き換えたら、戻す文を覚え直す
    if (w !== said && (!said || world.t - saidT > 0.5)) { said = w; saidT = world.t; cap.textContent = mine = (world.opt.coach && world.opt.coach.who || '師匠') + '：' + w; cap.classList.add('coach'); }
  }
  // 真上の画（top_view.js が呼ぶ。世界の座標のまま描く）
  function top(x, V) {
    if (!c || !c.on || !c.path || show() === 'mark') return; var i, p, b = null, w = Math.max(0.5, 3 / V.sc); x.lineWidth = w; x.lineCap = 'round'; x.lineJoin = 'round'; x.globalAlpha = 0.85;
    for (i = 0; (p = node[n0 + i]); i++) { var s = p.r < 0.9 ? '#ff9020' : '#eefaff'; if (s !== b) { if (b) { x.lineTo(p.x, p.z); x.stroke(); } x.strokeStyle = b = s; x.beginPath(); x.moveTo(p.x, p.z); } else x.lineTo(p.x, p.z); } if (b) x.stroke();
    if (last && c.cut) { var a = bar.rotation.y; x.strokeStyle = '#ff2a24'; x.lineWidth = Math.max(0.9, 4 / V.sc); x.beginPath(); x.moveTo(last.x - 3 * Math.sin(a), last.z - 3 * Math.cos(a)); x.lineTo(last.x + 3 * Math.sin(a), last.z + 3 * Math.cos(a)); x.stroke(); } x.globalAlpha = 1;
  }
  // ---- 設定（3D版だけで開いたとき） ----
  function bind(id, k, f) { var e = el(id); if (!e) return; e.value = String(st[k]); e.addEventListener('change', function () { st[k] = f(e.value); UTL.save('fpvCoach', st); }); }
  bind('coShow', 'show', String); bind('coTac', 'tac', String); bind('coPr', 'pr', Number); bind('coLead', 'lead', Number);
  return { K: K, st: st, step: step, draw: draw, top: top, on: function () { return !!(c && c.on && c.path) && show() !== 'line' && !(world.opt.coach && world.opt.coach.go); }, get: function () { return c; } };
})();

;
// ==== js/main.js
// 一人称3D 操作確認 — メインループ（入力→世界を進める→描画・HUD）と起動
// ※ 画面のファイル（scene〜main）はページ全体で変数を共有し、index.html の順に実行する。phys・autopilot・assist・wake は単独のモジュール（node でも読める）
// ---------- ループ ----------
var last = performance.now(), acc = 0, inThr = 0, trailT = 0;
var headV = new THREE.Vector3(), velP = new THREE.Vector3();
function frame(now) {
  var dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (PAUSE.frame() || RLOGV.isOpen()) { requestAnimationFrame(frame); return; } // レースログを開いている間は走りも描画も止める（シミュレーションに力を回す）
  if (RPV.on()) { RPV.frame(dt); requestAnimationFrame(frame); return; }     // 俯瞰リプレイの間も同じ
  // 入力
  stickRelax(dt);
  var th, r;
  if (keyInput(dt)) { th = kbTh; r = kbR; } else { th = IN.th; r = IN.r; }
  inThr = stickLev(r);
  // 計算：世界を 1/120 秒ずつ進める（world.js）
  var n = 0; world.inp.th = th; world.inp.thr = inThr; world.inp.on = IN.active || STK.wait > 0 || !!(kbTh || kbR); acc += dt;
  var cap = !!world.me.S.cap, ff = cap && race && !race.over ? 3 : 0, tf = performance.now() + 8;   // 自分が転覆したら、残りは早送り（1コマ 8ms まで）
  acc += dt * ff; if (VICT.on()) { acc = 0; VICT.step(dt); } while (acc >= WLD.H) { WLD.step(world, WLD.H); if (race) RACE.tick(race); COACHV.step(WLD.H); acc -= WLD.H; n++; if (ff && performance.now() > tf) acc = Math.min(acc, WLD.H * 0.9); }
  // ここから下は描くだけ（world は読むだけ）
  var me = world.me, S = me.S, vic = VICT.on(), R = vic ? [] : world.rivals, EV = world.ev, autoOn = me.auto || me.wd != null || !!me.tp, APS = me.A, simT = world.t;
  var sgW = autoOn && !!world.sg && !!me.sg && !me.sg.over && !PIT.on(me);   // 94回目：自動運転でラインを越えるまで。自動運転の出力（全開）ではなく、実際に効いている操作を映す
  if (autoOn && n) { th = sgW ? AP.deltaToStick(PH, me.inD) : me.out.th; inThr = sgW ? me.inT : me.out.r; } else if (me.hz != null) { th = 0; inThr = me.inT; }
  lastStick = th;
  if (!vic) recT += dt; if (recT >= REC_DT) { recT -= REC_DT; recRow(simT - world.t0); }
  trailT += dt; if (trailT > 0.25) { trailT = 0; trail.push([S.x, S.z]); if (trail.length > 600) trail.shift(); }
  waterMat.uniforms.uT.value = now / 1000; waterMat.uniforms.uSt.value = S.eT || 0; barrierDraw(dt); crestMat.uniforms.uT.value = foamMat.uniforms.uT.value = now / 1000;
  // 艇の姿勢
  var spd = Math.hypot(S.u, S.v);
  attitude(S, AT, dt, now / 1000); TOPUI.wreck(!!S.cap && Math.abs(S.phi) > 80 * D);   // 視界が横に回って水面が迫ったら、真上の画へ
  for (var ri = 0; ri < R.length; ri++) {
    var o = rvView(ri), g = o.m.g, s2 = o.b.S; g.visible = true; o.m.ghost(!!o.b.rt); o.m.man(!s2.cap);
    attitude(s2, o.AT, dt, now / 1000);
    g.position.set(s2.x + Math.cos(s2.psi) * P.hullC, o.AT.h + (s2.cap ? 0.15 : 0), s2.z - Math.sin(s2.psi) * P.hullC);
    g.rotation.order = 'YXZ'; g.rotation.set(o.AT.q, s2.psi, o.AT.p);
    o.m.mot.rotation.y = -s2.delta; o.m.prop.rotation.x += dt * (8 + 90 * s2.thr);
  }
  WLIGHT.draw(R, rvView);
  boat.position.set(S.x + Math.cos(S.psi) * P.hullC, AT.h, S.z - Math.sin(S.psi) * P.hullC); // 物理の原点＝重心、模型の原点＝艇体中央
  boat.rotation.order = 'YXZ'; boat.rotation.set(AT.q, S.psi, AT.p);
  var wf = wakeFeel(S, dt); boat.position.y += wf.y; boat.rotation.z += wf.p; // 引き波の揺れ（見た目だけ）
  motor.rotation.y = -S.delta;
  var hdeg = (S.delta / D) / P.MOTOR_MAX_DEG * 540;
  wheel.rotation.z = hdeg * D;
  prop.rotation.x += dt * (8 + 90 * S.thr);
  drawWake(me.W, wakeR[0], simT, true); for (var wi2 = 0; wi2 < 5; wi2++) drawWake(R[wi2] ? R[wi2].W : me.W, wakeR[wi2 + 1], simT, !!R[wi2]); updSpray(dt);
  // カメラ（頭）：艇に乗った位置から、遅れと体の傾きを足す
  look += (lookT - look) * Math.min(1, dt * 7);
  boat.updateMatrixWorld();
  var lean = AT.hr + AT.q * 0.7;
  headV.set(-0.55, 0.98 + (AT.hd - AT.h) , -lean * 0.9);
  headV.applyMatrix4(boat.matrixWorld);
  camera.position.copy(headV);
  SHL.z = -0.26 - lean * 0.6; SHR.z = 0.26 - lean * 0.6;
  camera.rotation.set(-0.09 + VICT.pitch() + AT.hp + wf.p * 0.7, S.psi - Math.PI / 2 + look * 135 * D, (AT.hr) * (1 - Math.abs(look) * 0.6));
  if (window.__ext) { var e = window.__ext; _a.set(e[0], e[1], e[2]); _a.applyMatrix4(boat.matrixWorld); camera.position.copy(_a); _b.set(0, 0.3, 0).applyMatrix4(boat.matrixWorld); camera.lookAt(_b); } // 確認用：外から見る
  venueDraw(); FLOWV.frame(dt); CLKV.frame(world); goalLine();
  SUNV.frame(dt, R); SCNV.frame(); CROWDV.frame(dt, now / 1000); RAINV.frame(dt, S, look * 135 * D, TOPUI.on());
  RSCV.draw(world, now / 1000);   // 救助艇とパトランプ
  BANDV.draw();   // 事故のときに通る線
  COACHV.draw(dt);   // 師匠のお手本
  if (TOPUI.on()) TOPUI.draw(dt); else renderer.render(scene, camera);
  // 実際に進んでいる方向の印
  var vm = document.getElementById('velMark');
  if (showVel && spd > 2 && Math.abs(look) < 0.3) {
    var cc = Math.cos(S.psi), ss = Math.sin(S.psi);
    var vx = S.u * cc - S.v * ss, vz = -S.u * ss - S.v * cc, k = 40 / spd;
    velP.set(camera.position.x + vx * k, camera.position.y - 0.6, camera.position.z + vz * k).project(camera);
    if (velP.z < 1 && Math.abs(velP.x) < 1.2) {
      vm.style.display = 'block'; velDir(S);
      vm.style.left = ((velP.x + 1) / 2 * innerWidth) + 'px'; vm.style.top = ((1 - velP.y) / 2 * innerHeight) + 'px';
    } else vm.style.display = 'none';
  } else vm.style.display = 'none';
  // 左上の枠（76回目：ふだんは順位と周回だけ。開発用の数字は「操作」の設定、速度は VIEWHUD.speed で出す）
  if (VIEW.dev || VIEWHUD.on()) hud.sp.textContent = (spd * 3.6).toFixed(0);
  if (VIEW.dev) {
  var Rr = Math.abs(S.r) > 0.02 ? S.u / Math.abs(S.r) : Infinity;
  hud.mo.textContent = (S.delta / D >= 0 ? '左 ' : '右 ') + Math.abs(S.delta / D).toFixed(1) + '°';
  hud.hd.textContent = Math.abs(hdeg).toFixed(0) + '°';
  hud.lv.textContent = (S.thr * 100).toFixed(0) + '%';
  hud.R.textContent = isFinite(Rr) && Rr < 999 ? Rr.toFixed(1) + 'm' : '直進';
  hud.b.textContent = (Math.atan2(S.v, Math.max(0.5, S.u)) / D).toFixed(1) + '°';
  hud.g.textContent = (Math.abs(S.ay) / 9.81).toFixed(2) + 'G'; hud.bd.textContent = bodyText(S);
  hud.lap.textContent = (race ? RACE.clock(race) : simT - world.t0).toFixed(1) + 's';
  if (R.length) {
    var cc2 = Math.cos(S.psi), ss2 = Math.sin(S.psi), best = null, bd = 1e9;
    R.forEach(function (o) { var dd = Math.hypot(o.S.x - S.x, o.S.z - S.z); if (dd < bd) { bd = dd; best = o; } });
    var ddx = best.S.x - S.x, ddz = best.S.z - S.z, ff = ddx * cc2 - ddz * ss2, ll = -ddx * ss2 - ddz * cc2;
    hud.rv.textContent = best.fr + '号艇 ' + (ff >= 0 ? '前' : '後ろ') + Math.abs(ff).toFixed(0) + 'm・' + (ll >= 0 ? '左' : '右') + Math.abs(ll).toFixed(0) + 'm';
  } else hud.rv.textContent = 'なし';
  }
  evTag.classList.toggle('fl', EV.foulT > 0);
  var evBig = EV.foulT > 0 && (EV.foul.ov && EV.foul.a === me.fr || !!BANDV.now());   // 線が出ている間はほかの艇の反則も同じ大きさ・同じ場所に出す（186回目：札が跳ねないように）
  if (EV.foulT > 0) { var FL = EV.foul, mF = me.fr; evTag.hidden = false; evTag.classList.remove('wk'); evTag.textContent = FL.ov ? (FL.a === mF ? '不良航法！' : FL.a + '号艇が不良航法') + (FL.bd ? '（赤い線を越えた）' : '（転覆艇の近くで追い越し）') : FL.a === mF ? '不良航法！（' + FL.b + '号艇への' + FL.k + '）' : FL.a + '号艇が不良航法（' + (FL.b === mF ? 'あなた' : FL.b + '号艇') + 'への' + FL.k + '）'; }
  else if (EV.mkT > 0 && EV.mkT >= EV.hitT) { evTag.hidden = false; evTag.classList.remove('wk'); evTag.textContent = 'ターンマークに接触！（' + EV.mkN + '回目）'; }
  else if (EV.hitT > 0) { evTag.hidden = false; evTag.classList.remove('wk'); evTag.textContent = '接触！ ' + EV.who + '号艇（' + EV.hitN + '回目）'; }
  else if (BANDV.now()) { var SLT = me.slow > 1 ? '速さは自動' : 'このあと約' + Math.round(WRK.K.VS * 3.6) + 'km/h', bo = BANDV.out(race.es[0].bo, world.t); evBig = true; evTag.hidden = false; evTag.classList.remove('wk'); evTag.textContent = bo ? (BANDV.now().w.side < 0 ? '赤い線の外側：不良航法になる' : '赤い線の内側：不良航法になる') : BANDV.now().w.side < 0 ? '「内」の指示：赤い線の内側を順番のまま（' + SLT + '）' : '転覆艇：赤い線の外側を順番のまま（' + SLT + '）'; }
  else if (RACE.ahead(race)) { evBig = true; evTag.hidden = false; evTag.classList.remove('wk'); evTag.textContent = '転覆艇に注意：避けて通過'; }
  else if (S.bar > 0.1) { evTag.hidden = false; evTag.classList.remove('wk'); evTag.textContent = '小回り防止の帯に接触'; }
  else if ((S.wvVent || 0) > 0.25) { evTag.hidden = false; evTag.classList.add('wk'); evTag.textContent = '引き波：ペラが空気を噛む'; }
  else if ((S.sv || 0) > 0.2) { evTag.hidden = false; evTag.classList.add('wk'); evTag.textContent = '切りすぎ：ペラが空気を噛む'; }
  else if ((S.wvCapNow || 1) < 0.97) { evTag.hidden = false; evTag.classList.add('wk'); evTag.textContent = '引き波の泡の中'; }
  else if ((S.wvLift || 0) > 0.45) { evTag.hidden = false; evTag.classList.add('wk'); evTag.textContent = '引き波に乗った'; }
  else evTag.hidden = true;
  evTag.classList.toggle('big', evBig); apTag.classList.toggle('big', autoOn && !!S.cap);
  MODE.draw(); SKLUI.hud(); TECUI.draw(); var tcT = TECUI.text();
  if (!vic) { wakeGlow(S, dt); nearDraw(dt); turnGuide(dt); }
  thBar.style.height = (inThr * 100) + '%';
  // スティックのつまみ
  var kr = IN.active ? IN.r : 0, kth = IN.active ? IN.th : (IN.hold ? IN.th : 0);
  // 158回目：離しても保持しているときは、つまみを離した所に薄く残す（159回目：レバーも保持）。前は中央に描いていて、戻ったように見えた
  var held = stkHeld() && !(kbTh || kbR) && me.hz == null && !autoOn; if (held) kr = IN.r || Math.max(0.5, IN.rH || 0); knob.style.opacity = held ? 0.55 : '';
  if (!IN.active && (kbTh || kbR)) { kr = kbR; kth = kbTh; }
  if (tcT) { apTag.classList.remove('semi'); apTag.hidden = false; apTag.textContent = tcT; }
  if (me.hz != null && !autoOn) { kr = 1; kth = 0; }   // 61回目：指を離していても全開で直進中
  if (autoOn) { kr = sgW ? me.sg.oko == null ? 0 : levToR(me.inT) : levToR(me.out.r); kth = sgW ? AP.deltaToStick(PH, me.inD || 0) : me.out.th; }
  if (tcT) { /* 技の表示を出している */ }
  else if (me.tp) apTag.hidden = true;   // 技ターン中は、進行方向の円の AUTO で知らせる
  else if (autoOn) { apTag.classList.remove('semi'); apTag.hidden = false; apTag.textContent = S.cap ? '転覆：残りのレースを早送り中' : me.wd != null ? RTR.text(me) : PIT.on(me) ? '自動運転中・待機行動' : '自動運転中・' + (APS.mode === 'turn' ? 'ターン' : (APS.blocked ? '内に艇・待つ' : '直線')) + (APS.yld ? '・譲る' : '') + '（' + (APS.next === 0 ? '1M' : '2M') + 'へ' + (APS.mode !== 'turn' && APS.ep && APS.ep.k === APS.k ? '・進入' + (APS.adj != null && APS.adjK === APS.k ? APS.adj : APS.ep.eT).toFixed(0) + 'm' + (APS.adjWhy ? '・' + APS.adjWhy : '') : '') + (APS.rcv ? '・マークの反対側から戻る' : '') + '）'; }
  else if (AS.C.ON && AS.st.mode) { apTag.hidden = false; apTag.classList.add('semi'); apTag.textContent = AS.st.mode === 1 ? 'セミ：出口の切り戻し' : 'セミ：当て舵 ' + (AS.st.act / D > 0 ? '左' : '右') + Math.abs(AS.st.act / D).toFixed(0) + '°'; }
  else if (!autoOn) apTag.hidden = true;
  var R0 = 106, kx = 120 + Math.sin(kth * D) * R0 * Math.max(kr, 0), ky = 120 - Math.cos(kth * D) * R0 * Math.max(kr, 0);
  knob.style.left = (kx / 240 * 100) + '%'; knob.style.top = (ky / 134 * 100) + '%';
  MSND.frame(world, look * 135 * D, race && race.over && !vic);
  drawMini(); WINDI.draw(dt);
  autoQ(dt);
  requestAnimationFrame(frame);
}
drawStick(); applyQ('mid'); MODE.boot(); reset(); rvUI.apply();
requestAnimationFrame(frame);

;
// ==== js/career/bridge.js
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

;
// ==== js/career/style.js
// ===== 走り方の攻め具合（STY）：自分で操作した1走を、0（慎重）〜100（強気）の点にする =====
// 画面に依存しない単独のモジュール（node でも動く）。走りには手を出さず、レース中に読むだけ。着順は使わない
var STY = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, B = '../';
  var _N = rq ? rq(B + 'near_calc.js') : NRC, _C = rq ? rq(B + 'course.js') : CRS, _R = rq ? rq(B + 'race.js') : RACE, _SK = rq ? rq(B + 'skill.js') : SKL;
  // 点の付け方（仮）。MID が50点になる値（自動運転133走の平均に合わせてある）で、0 が100点・MID の2倍が0点（引き波は逆）
  var K = {
    DT: 0.1, SEE: 12, TX: 25,          // 測る刻み [s]・これより離れた艇は見ない [m]・マークの手前これ以内からをターンとみなす [m]
    ST: 0.10,                          // 能力の平均STよりこれだけ早ければ100点、遅ければ0点 [s]。フライングは100点
    TURN: 4.1, STR: 4.1, WAKE: 1.5,    // ターンごと・直線ごとの、前か横の艇にいちばん詰めた間隔 [m]（後ろから詰められた分は数えない）。先頭でない間に引き波へ入った回数 [回/10秒]
    W: { turn: 0.4, str: 0.2, wake: 0.2, st: 0.2 }, BACK: 20    // 配分。引き波は、先頭でない時間が BACK 秒より短ければ数えない
  };
  function clip(x) { return Math.max(0, Math.min(100, x)); }
  // m（watch の記録）→ { s 攻め具合 0〜100, w 測れた割合 0〜1, p 項目ごとの点 }。近くに艇がいなかった項目は数えない。自動運転を使った・何も測れなければ null
  function score(m) {
    if (!m || m.auto) return null; var p = {}, a = 0, w = 0, k, av = function (L, mid) { return L.reduce(function (t, g) { return t + clip(100 - 50 * g / mid); }, 0) / L.length; };
    if (m.st != null) p.st = clip(m.dq === 'F' ? 100 : 50 + 50 * (m.aim - m.st) / K.ST);
    if (m.turn.length) p.turn = av(m.turn, K.TURN); if (m.str.length) p.str = av(m.str, K.STR);
    if (m.back >= K.BACK) p.wake = clip(50 * (m.wake / m.back * 10) / K.WAKE);
    for (k in p) { a += p[k] * K.W[k]; w += K.W[k]; } return w ? { s: a / w, w: w, p: p } : null;
  }
  function watch(r) {
    var w = r.w, e = r.es[0], next = 0, zone = 0, cur = null, m = { st: null, aim: null, dq: '', turn: [], str: [], wake: 0, back: 0, auto: false }, wet = false;
    function close() { if (cur && cur.see) (zone > 0 ? m.turn : m.str).push(cur.g); cur = null; }
    return { m: m, tick: function () {
      if (m.st == null && e.at.length) { m.st = _R.stOf(r, e); m.dq = e.dq; m.aim = _SK.stMean(w.me.ab ? w.me.ab.start : 50); if (w.me.auto) m.auto = true; }
      if (!e.at.length || e.fin != null || e.wd != null) { if (e.fin != null) close(); return; }
      if (w.me.auto) m.auto = true; if (w.t < next) return; next = w.t + K.DT;
      var S = w.me.S, z = Math.abs(S.x) > _C.M1.x - K.TX ? 1 : -1, g = 99; if (z !== zone) { close(); zone = z; } if (!cur) cur = { g: 99, see: false };
      w.rivals.forEach(function (b, i) { var o = r.es[i + 1]; if (o.wd != null || o.fin != null || Math.hypot(b.S.x - S.x, b.S.z - S.z) > K.SEE + 3 || (b.S.x - S.x) * Math.cos(S.psi) - (b.S.z - S.z) * Math.sin(S.psi) < -1) return; g = Math.min(g, Math.max(0, _N.gap(S, b.S))); });
      if (g < K.SEE) { cur.see = true; cur.g = Math.min(cur.g, g); }
      if (r.order[0] !== e) { m.back += K.DT; var on = (S.wvLift || 0) > 0.45 || (S.wvVent || 0) > 0.25; if (on && !wet) m.wake++; wet = on; }
    } };
  }
  return { K: K, watch: watch, score: score };
})();
if (typeof module !== 'undefined') module.exports = STY;

;
// ==== js/career/link.js
// ===== 年間キャリアの1レースを受け取って走らせ、結果を返す（R3L）。2D版の画面の中に開いた3D版の側 =====
// 走り・画面のファイルには手を入れない。main.js のあとに読み、レースの前に条件を差し替え、レース中は読むだけ、終わったら結果を1回送る
// 1レースごとにページごと開き直す前提（終わったら親が閉じる）ので、元に戻す処理は持たない
//  受け取る { r3: 'race', key, label, q, set 操作の設定 }  q＝{ ids 枠の順の選手番号, nos 号機, names, opt WLD の設定（13c_race3d.js の pack が作る）}
//  受け取る { r3: 'replay', key, D リプレイの記録, marks 助言の場面, at 始める場面 }：俯瞰リプレイだけを開き、閉じたら { r3: 'replayEnd', key } を返す
//  送る     { r3: 'shown', key } 中身を描き終えた ・ { r3: 'bad', key } 開けなかった
//  送る     { r3: 'ready' } ・ { r3: 'res', key, o, trk 航跡, rp リプレイの記録, fx 振り返り, more } ・ more（ウイニングランがある）のときは、終わったら { r3: 'bye', key }  o＝CRB.res の形（着順・F/L・決まり手・体力・ST・タイム・不良航法）
var R3L = (function () {
  if (window.parent === window) return null;   // 単独で開いたときは何もしない（いつもの3D版）
  var cur = null, wt = null, sy = null, sent = false, btn = null, FF_MS = 24, WAIT = 1.5, ff = false;
  function send(m) { window.parent.postMessage(m, '*'); }
  // キャリアの条件を変えてしまう操作（やり直し・抽選・艇や選手や風の設定）は出さない
  var css = document.createElement('style');
  css.textContent = '#gear,#panel,#envLine,#envPick,#tnBox,#enBox,#motTb,#res,#resOpen,#tabs button:not([data-t="tOp"]){display:none!important}#r3Info{font-weight:700;margin:8px 0}#r3Go{position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:60;min-height:52px;padding:12px 28px;font:800 18px sans-serif;border:0;border-radius:12px;background:#ffd84a;color:#111}';
  // 右上：コース図と、その下のセミ・自動・真上を同じ幅（--mw）にそろえる。全画面のボタンは列の左、幅の狭い縦画面では風と波の枠の下（使える端末だけ）。名前は短く固定し、入り切りは色で見せる
  // 左上：順位と周回の下に、風と波のアイコン（3D版の wind_icon.js）。川の流れがある場は円が3つになるので、右上の列を細くする。真上の画でも、コース図の幅と並びは同じ
  css.textContent += ':root{--mw:min(62vw,270px)}body.flow,body.swl{--mw:min(62vw,270px,calc(100vw - 180px))}#mapWrap,body.topv #mapWrap{display:grid;grid-template-columns:auto var(--mw);grid-template-rows:auto auto;justify-items:end;align-items:start;gap:6px}#mapWrap .br{display:none}#mini{grid-column:2;grid-row:1;width:var(--mw);height:calc(var(--mw)/3)}#mapWrap>#fsBtn{grid-column:1;grid-row:2;min-height:44px}@media(orientation:portrait) and (max-width:480px){#mapWrap>#fsBtn{position:fixed;left:10px;top:calc(118px + env(safe-area-inset-top))}}' +
    '#r3Row{grid-column:2;grid-row:2;width:100%;display:grid;grid-template-columns:repeat(3,1fr);gap:6px}#r3Row button{min-width:0;min-height:44px;padding:4px 0;font-size:0}#r3Row button::after{font-size:15px;font-weight:700}#asBtn::after{content:"セミ"}#apBtn::after{content:"自動"}#topBtn::after{content:"真上"}body.topv #topBtn::after{content:"一人称"}' +
    '.tv-hud{padding-right:10px}.tv-r{flex-direction:row!important;width:var(--mw)}.tv-sock,.tv-mini{height:56px!important}.tv-sock{width:46px!important}.tv-mini{width:auto!important;flex:1;min-width:0}body.topv #mapWrap{top:calc(72px + env(safe-area-inset-top))!important}' +
    '@media(max-height:480px){#stRow{top:calc(10px + env(safe-area-inset-top));right:calc(56px + var(--mw))}}';
  document.head.appendChild(css);
  (function () { var g = function (i) { return document.getElementById(i); }, row = document.createElement('div'); row.id = 'r3Row'; row.append(g('asBtn'), g('apBtn'), g('topBtn')); g('mini').after(row); g('mapWrap').append(g('fsBtn')); })();
  // コース図は、水面のある所だけを切り出して大きく描く（hud.js の drawMini は mini.width×height を画の大きさとして使うので、倍率を掛けた紙に描かせる）
  (function () { var k = Math.min(3, window.devicePixelRatio || 1) * 0.9, W = 300, H = 100; mini.width = W * k; mini.height = H * k; mc.setTransform(k, 0, 0, k, 0, 0); mini = { width: W, height: H }; })();
  [ENVUI, MOTUI, SKLUI, TUNUI].forEach(function (u) { u.draw = function () {}; });
  reset = function () {};
  var tick0 = RACE.tick; RACE.tick = function (r) { tick0(r); if (wt && r === race) { wt.tick(); sy.tick(); } };

  // 「スティックを離したとき」が「離した所に残る」のとき：指を離しても、レバーもハンドルもその位置のまま（中央へ戻して離せば放したことになる）
  //  待機行動の間は残さない（放すと自動に戻る決まりのため）。自動運転・ゴールのあと・画面を隠したときも、いつもどおり放す
  //  「レバーだけ戻る」（lvb）のとき：3D版の「保持」（sHold。159回目からハンドルもレバーも残す）を使い、レバーだけ放す
  var stay = false, lvb = false, guide = true, free0 = stkFree;   // guide＝授業でお手本を出すか
  stkFree = function (e, drop) {
    var m = world.me; if (!stay || document.hidden || !IN.active || IN.r < IN.dz || PIT.on(m) || m.auto || m.cr != null || m.wd != null) { free0(e, drop); if (lvb) IN.r = 0; return; }
    if (e) STK.up = { x: e.clientX, y: e.clientY, t: performance.now() }; STK.id = null; STK.wait = 0;
  };
  // 遊ぶ人の設定（親のトップの「操作の設定」。レースと授業の両方で受け取る）。3D版の設定の欄に入れて、元の処理に任せる。開発用の数字は出さない
  function opts(o) {
    function put1(id, v, ev) { var el = document.getElementById(id), ck = el.type === 'checkbox'; if (ck ? el.checked === v : el.value === v) return; if (ck) el.checked = v; else el.value = v; el.dispatchEvent(new Event(ev)); }
    put1('vDev', false, 'change'); put1('sCurve', 'mix', 'change'); put1('sCoast', 'soft2', 'change'); put1('vRing', true, 'change');   // ハンドルは半々・緩めは曲がりながらも・近くの艇は円の中（決定 2026-12-29）。選択肢には出さないので、端末に前の値が残っていても、いつもこれにする
    if (!o) return; guide = o.coach !== '0';
    put1('sKnee', o.knee, 'change'); put1('sDz', o.dz, 'input'); stay = o.rel === 'stay'; lvb = o.rel === 'hold'; put1('sHold', o.rel === 'hold', 'change'); if (o.rel !== 'hold' && !stay) put1('sRel', o.rel, 'input');
    put1('vTurn', o.turn === '1', 'change'); put1('vNear', o.near === '1', 'change'); put1('vShake', o.shake === '1', 'change'); put1('sQ', o.q, 'change'); if (o.snd != null) put1('sSnd', o.snd, 'input');
  }
  // 条件を入れて、スタート前の状態にする（レースと、養成所の授業 drill.js の両方で使う）
  function put(q) {
    var o = q.opt, k = 0; free0();
    CRB.put(world, q); WLD.setCap(world, o.cap);
    q.nos.forEach(function (n, j) { if (j + 1 !== o.meFr) RV_NO[k++] = n; });
    paintBoat(o.meFr, q.nos[o.meFr - 1]); world.me.fr = o.meFr; world.me.auto = false;
    WLD.reset(world); rvPaint(); MODE.arm(); trail.length = 0; recClear(); ENVUI.look();
  }
  function load(m) {
    if (cur) return; cur = m; var o = m.q.opt; o.coach = o.coach || false; put(m.q);   // coach＝師匠のお手本（出走表のボタンで選んだものだけ。3D版の coach_draw.js）
    wt = CRB.watch(race); sy = STY.watch(race);
    var p = document.createElement('p'); p.id = 'r3Info'; p.textContent = m.label + '　' + o.meFr + '号艇　' + ENV.text(o.env, o.month) + FLOWV.text(o.flow); document.getElementById('stGo').prepend(p);
    requestAnimationFrame(watch);
  }
  function done() { if (sent || !race.over) return; sent = true; var o = CRB.res(race, wt, cur.q.ids), s = STY.score(sy.m); if (s) o.sty = s; var v = cur.q.vic, me = cur.q.opt.meFr, win = !!v && o.order[0] === me && !o.flags[me], D = null, fx = null; try { D = MODE.replay(); fx = D ? RVW.facts(D) : null; } catch (e) { cur.rpe = String(e.message || e); } send({ r3: 'res', rpe: cur.rpe, key: cur.key, o: o, trk: track(), rp: D, fx: fx, more: win }); if (win) victory(v, o); }   // sty＝自分の走りの攻め具合（性格を動かす材料。自動運転を使ったら付けない）
  // 優勝戦で1着：ウイニングラン（victory.js）。結果は先に渡して記録してもらい（途中で閉じても優勝が消えない）、終わったら画面を閉じてもらう
  function victory(v, o) {
    var bye = function () { send({ r3: 'bye', key: cur.key }); };
    try { VICT.start({ g: v.g, rib: v.rib, title: v.title, name: v.name, note: '決まり手「' + o.kim + '」' + (o.order.length > 2 ? '　3連単 ' + o.order.slice(0, 3).join('-') : ''), end: bye }); } catch (e) { bye(); }
  }
  // 航跡（要点と全文）。この画面は結果のあと閉じるので、コピーと保存は親の結果画面で行う。端末に残すとセーブの場所を1MBほど使うので、渡したら消す
  function track() { recKeep(); try { localStorage.removeItem(LAST_KEY); } catch (e) {} try { return lastTrack ? { brief: TRB.brief(lastTrack), all: lastTrack } : null; } catch (e) { return null; } }
  // 自分がゴールした（F・Lで外れた）ら「結果へ」。押すと、残りの艇のゴールまでを描画なしで進める（計算は同じなので結果は変わらない）
  function watch() {
    if (sent) return; if (race.over) return done();
    var e = race.es[0], t = e.fin != null ? e.fin : e.wd;
    if (t != null && world.t > t + WAIT && !btn) { btn = document.createElement('button'); btn.id = 'r3Go'; btn.textContent = '結果へ'; btn.onclick = function () { ff = true; btn.disabled = true; btn.textContent = '計算中…'; }; document.body.appendChild(btn); }
    if (ff) for (var t0 = performance.now(); !race.over && performance.now() - t0 < FF_MS;) { WLD.step(world, WLD.H); RACE.tick(race); }
    requestAnimationFrame(watch);
  }
  // リプレイでは、岸の大時計と吹き流しを描かない（低い画面で操作の段の後ろに半分隠れる。残り秒と風は左上・右上に出ている）
  ['clock', 'socks'].forEach(function (k) { var f = TOPW[k]; TOPW[k] = function () { if (!RPV.on()) f.apply(TOPW, arguments); }; });
  function replay(m) { if (cur) return; cur = m; if (!m.D || !m.D.n) throw new Error('リプレイの記録がない'); RPV.open(m.D, { marks: m.marks, at: m.at, onClose: function () { send({ r3: 'replayEnd', key: m.key }); } }); }
  addEventListener('message', function (e) { if (e.source !== window.parent || !e.data) return; var m = e.data;
    try { if (m.r3 === 'race' || m.r3 === 'drill') opts(m.set); if (m.r3 === 'race') load(m); if (m.r3 === 'replay') replay(m); } catch (x) { send({ r3: 'bad', key: m.key, e: String(x.message || x) }); throw x; }
    requestAnimationFrame(function () { requestAnimationFrame(function () { send({ r3: 'shown', key: m.key }); }); });   // 中身を描き終えた。親はここで準備の幕を外す
  });
  addEventListener('load', function () { send({ r3: 'ready', v: '12/30 23:18', q: '52331849' }); });   // drill.js まで読み終えてから知らせる
  return { put: put, send: send, stay: function () { return stay; }, guide: function () { return guide; } };
})();

;
// ==== js/career/drill.js
// ===== 養成所の授業（DRL）：教官が教える 画面の見方・ピット離れと待機行動・スタート練習・旋回練習・レース練習 =====
// link.js のあとに読む。3D版の走り・画面のファイルには手を入れず、条件を入れて走らせ、読んで、教官のことばを重ねるだけ。成績には何も残さない
//  受け取る { r3: 'drill', key, kind: 'look'|'pit'|'start'|'turn'|'race', tc 教官の名前, me 自分の能力, cls 同期5人の能力, std 能力を決める前か（全員が標準の能力で走り、点 h を能力に直す）}
//  送る     { r3: 'drillEnd', key, kind, res }  res＝look { ok }／pit { n 見た・走った回数 }（合否も成績もなし）／start { n, ok, best, h }／turn { n, ok, best, h }／race { place, time, h }
//  h＝成績に入れた回の点を、回の順に並べたもの（受け取る h に足して返す）：start は種類ごとの並び [[点…]×4]、turn は [点…]、race は [点…]
//  点は、どの練習も 0〜PT。レース練習は着順で、1着から 6・5・4・3・2・1点、F・L・失格は0点、不良航法は1回につき −1点。成績に入るのは TRY 回目まで（スタートは種類ごと）で、回を重ねるほど伸びが小さくなる（能力への直し方は 12e_school.js）。自動運転を使った回・途中でやめた回は数えない
var DRL = (function () {
  if (!R3L) return null;
  // 合格の目安（仮）。旋回は、同じ能力の自動運転の艇がその場で走った値（refTurn）と比べる。WIDE＝出口の膨らみ [m]。緑の「戻す」どおりに戻しても8〜19m膨らむので、7から広げた
  var K = { ST_OK: 0.30, ST_RISK: 0.05, TURN_OK: 1.5, FAR: 5, DEEP: 6, WIDE: 20, SLOW: 6, IN: 60, PT: 6, ST_TOP: 0.10, TRY: 3, NEAR: 70, PIT_EARLY: 4, BUOY_AT: 30 };   // 能力の成績に使う点（仮。直し方は 12e_school.js）：スタートは ST_TOP 以内で満点・ST_OK で0点、旋回は手本と同じ時間で満点・TURN_OK 秒遅れで0点（6回の平均）。NEAR＝レース練習で、マークの手前これ以内とターン中は吹き出しを出さない [m]。PIT_EARLY＝目安よりこの秒数を超えて早くコースに入ったら早すぎ
  var used = false, demoOn = false;   // この回に自動運転を使ったか（待機行動の間は数えない）・手本を見せている間か
  var cfg = null, paused = false, tick = null, job = 0, tSay = 0, el = {}, css = document.createElement('style');
  css.textContent = '#resOpen,#res,#stGo,#envLine{display:none!important}' +
    '#drSay{position:fixed;left:10px;right:10px;top:calc(68px + var(--mw)/3 + env(safe-area-inset-top,0px));z-index:5;pointer-events:none;background:rgba(10,24,32,.84);color:#fff;border-left:4px solid #ffd84a;border-radius:8px;padding:7px 10px;font-size:14px;line-height:1.5}#drSay b{color:#ffd84a}#drSay small,#drBox small{opacity:.75}' +
    '#drWait{position:fixed;left:50%;transform:translateX(-50%);z-index:4;pointer-events:none;white-space:nowrap;background:rgba(10,24,32,.88);color:#fff;border-radius:8px;padding:3px 12px;font-size:13px;line-height:1.5;top:calc(143px + env(safe-area-inset-top,0px))}@media(max-height:480px){#drWait{left:42%;top:calc(57vh + 48px + env(safe-area-inset-top,0px))}}@media(min-height:481px) and (max-height:620px){body.stg #drQuit{bottom:calc(92px + env(safe-area-inset-bottom,0px))}}#drWait b{color:#ffd84a}#drWait.go{background:#c21d1d}body.drck #drWait{display:none}' +
    'body.stg #drSay{display:none}@media(max-height:480px){#drSay{top:calc(108px + env(safe-area-inset-top,0px));right:auto;max-width:270px;box-sizing:border-box}#apTag{left:290px;transform:none}}@media(min-height:481px){#stRow{top:calc(208px + env(safe-area-inset-top,0px))}#apTag{left:10px;transform:none}}' +
    // 大時計が出ている間のカード（drck）：大時計と目安の文をいちばん上へ寄せ、カードはその下（横画面は右）に収める。長い文はカードの中で送る
    'body.drck{--ck:min(64vw,31vh,340px)}body.drck #stClock{top:calc(12px + env(safe-area-inset-top,0px))!important;width:var(--ck)!important}body.drck #stHint{left:50%!important;right:auto!important;transform:translateX(-50%)!important;width:auto!important;white-space:nowrap!important;top:calc(20px + var(--ck) + env(safe-area-inset-top,0px))!important}body.drck #stTag,body.drck #stRow,body.drck #mapWrap,body.drck #hud,body.drck #apTag,body.drck #drQuit,body.drck #velMark{display:none!important}' +
    '#drQuit{position:fixed;left:max(8px,env(safe-area-inset-left,0px));bottom:calc(150px + env(safe-area-inset-bottom,0px));z-index:5;border:1px solid rgba(255,255,255,.4);border-radius:9px;background:rgba(10,24,32,.72);color:#fff;font-size:13px;font-weight:700;padding:11px 10px;touch-action:manipulation}' +
    '@media (orientation:landscape) and (max-height:500px) and (min-width:640px){#drWait{left:auto;right:calc(10px + env(safe-area-inset-right,0px));transform:none;top:calc(153px + env(safe-area-inset-top,0px))}body.drw #stTag{display:none}}' +   // 横画面の「待て」は、大時計と起こしの目安を避けてコース図の下へ。出ている間は、同じ所の進入の札を隠す
    '#drDim{position:fixed;inset:0;z-index:300;background:rgba(4,16,24,.5);touch-action:none}#drDim.spot{background:none}' +
    '#drHole{position:fixed;border:3px solid #ffd84a;border-radius:12px;box-shadow:0 0 0 200vmax rgba(4,16,24,.62);pointer-events:none}' +
    '#drBox{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(420px,calc(100vw - 20px));box-sizing:border-box;max-height:calc(100dvh - 24px);overflow-y:auto;touch-action:pan-y;background:#fff;color:#16262e;border-radius:14px;padding:14px;font-size:15px;line-height:1.65;box-shadow:0 10px 40px rgba(0,0,0,.4)}' +
    '#drBox.up{top:calc(12px + env(safe-area-inset-top,0px));transform:translateX(-50%)}#drBox.dn{top:auto;bottom:calc(12px + env(safe-area-inset-bottom,0px));transform:translateX(-50%)}' +
    'body.drck #drBox{top:auto;bottom:calc(10px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);max-height:calc(100dvh - 32px - var(--ck) - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px))}body.drck.drht #drBox{max-height:calc(100dvh - 78px - var(--ck) - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px))}' +
    '@media (orientation:landscape) and (max-height:500px){body.drck{--ck:54vh}body.drck #stClock,body.drck #stHint{left:24%!important}body.drck #drBox,body.drck.drht #drBox{left:auto;right:calc(10px + env(safe-area-inset-right,0px));top:50%;bottom:auto;transform:translateY(-50%);width:50vw;max-height:calc(100dvh - 16px)}}' +
    '#drBox .tc{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700;color:#5a6b74;margin-bottom:4px}#drBox .tc i{font-style:normal;background:#12384a;color:#ffd84a;border-radius:6px;padding:2px 8px}#drBox .tc span{margin-left:auto}' +
    '#drBox h3{margin:0 0 4px;font-size:18px}#drBox p{margin:4px 0}#drBox .big{font-size:34px;font-weight:800;line-height:1.2}#drBox .big small{font-size:14px}#drBox .ok{color:#0b7a45}#drBox .ng{color:#c21d1d}' +
    '#drBox table{width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums;margin:6px 0}#drBox th,#drBox td{padding:4px;border-bottom:1px solid #dde4e8;text-align:right;white-space:nowrap}#drBox th:first-child,#drBox td:first-child{text-align:left}' +
    '#drBox .tn{font-size:12px}#drBox .tn th{font-weight:600;line-height:1.25}#drBox .tn th,#drBox .tn td{padding:4px 2px}' +
    '#drBox .bt{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}#drBox .bt:last-child{position:sticky;bottom:-14px;background:#fff;padding:6px 0 14px;margin-bottom:-14px}#drBox .bt button{flex:1 1 40%;min-height:46px;border:0;border-radius:10px;background:#e4eaed;color:#16262e;font-size:15px;font-weight:800;padding:8px;touch-action:manipulation}#drBox .bt button.pri{background:#ffd84a}#drBox .bt.six button{flex:1 1 13%;padding:8px 0}';
  // ---------- 教官の吹き出し・カード ----------
  var wk = 0, el0 = document.getElementById('velMark'), vm0 = null;   // 進行方向の円。説明の間だけ見た目を変えるときの、元の姿
  function mk(tag, id, up) { var e = document.createElement(tag); e.id = id; (up || document.body).appendChild(e); return el[id] = e; }
  function say(h, sec) { clearTimeout(tSay); el.drSay.hidden = !h; el.drSay.innerHTML = h ? '<small>' + cfg.tc + '</small>　' + h : ''; if (h && sec) tSay = setTimeout(function () { el.drSay.hidden = true; }, sec * 1000); }
  // 大時計が出ている間のひとこと：針が薄い間は待たせ、濃くなったら知らせる
  function waitSay() { if (!cfg) return; var on = document.body.classList.contains('stg') && !paused && world.sg, t = on ? STG.clock(world) : 0, k = on && t > -40 && t < -12 ? 1 : on && t >= -12 && t < -10 ? 2 : 0; if (k === wk) return; wk = k; el.drWait.hidden = !k; document.body.classList.toggle('drw', !!k); el.drWait.className = k === 2 ? 'go' : ''; el.drWait.innerHTML = k === 1 ? 'オレンジの針が薄い間は、まだ1周前。<b>待て</b>' : '<b>オレンジの針が濃くなった。</b>最後の1周だ'; }
  // o＝{ t 見出し, h 本文, n 進み具合, clk 大時計も見せるか（出ていれば、いつも見せる）, b [[ことば, 処理, 主ボタンか]…], six 枠を選ぶ並び, spot 指す部品, pos }。出している間は走りを止める
  function card(o) {
    shut(); paused = true; say('');
    var ck = document.getElementById('stClock'), ht = document.getElementById('stHint'); if (o.clk) ck.hidden = false; document.body.classList.toggle('drck', !ck.hidden); document.body.classList.toggle('drht', !ck.hidden && !ht.hidden);
    if (o.on) { vm0 = el0.className; el0.className = o.on; } if (o.nr) nrShow();
    var d = mk('div', 'drDim'), b; if (o.spot) spot(d, o); b = mk('div', 'drBox', d); if (o.pos) b.className = o.pos;
    b.innerHTML = '<div class="tc"><i>教官</i>' + cfg.tc + (o.n ? '<span>' + o.n + '</span>' : '') + '</div>' + (o.t ? '<h3>' + o.t + '</h3>' : '') + o.h;
    [o.six, o.b].forEach(function (L, k) {
      if (!L) return; var r = document.createElement('div'); r.className = 'bt' + (k ? '' : ' six'); b.appendChild(r);
      L.forEach(function (x) { var u = document.createElement('button'); u.textContent = x[0]; if (x[2]) u.className = 'pri'; u.onclick = function () { shut(); x[1](); }; r.appendChild(u); });
    });
    if (o.at && ck.hidden) place(b, o.at);
  }
  // 説明の間だけ、円の中に近くの艇の見本を2つ出す（左＝4号艇の色、右＝2号艇の色でフチが緑）
  var nrs = [];
  function nrShow() { var a = el0.querySelector('.nr'); if (!a) return; [[-24, 14, 4, 'nr'], [21, -16, 2, 'nr ok']].forEach(function (x) { var c = a.cloneNode(true); c.setAttribute('class', x[3]); c.style.display = ''; c.style.opacity = 0.85; c.firstChild.setAttribute('fill', FRAMES[x[2]].main); c.setAttribute('transform', 'translate(' + x[0] + ' ' + x[1] + ') rotate(-90) scale(' + (NRR.K.PX * 2.9 / 27).toFixed(3) + ')'); a.parentNode.insertBefore(c, a); nrs.push(c); }); }
  function shut() { nrs.splice(0).forEach(function (c) { c.remove(); }); if (el.drDim) { el.drDim.remove(); el.drDim = null; } document.body.classList.remove('drck', 'drht'); if (vm0 != null) { el0.className = vm0; vm0 = null; } paused = false; }
  function spot(d, o) { // 部品の所だけ明るくする。カードの置き場所は place
    var r = null; [].concat(o.spot).forEach(function (s) { var e = typeof s === 'string' ? document.querySelector(s) : null, q; if (typeof s === 'string' ? !e : !s) return; q = e ? e.getBoundingClientRect() : s; if (!q.width) return; r = r ? { l: Math.min(r.l, q.left), t: Math.min(r.t, q.top), r: Math.max(r.r, q.right), b: Math.max(r.b, q.bottom) } : { l: q.left, t: q.top, r: q.right, b: q.bottom }; });
    if (!r) return; d.className = 'spot'; var p = o.pad == null ? 5 : o.pad, h; r.r += (o.padR || p) - p; h = document.createElement('div'); h.id = 'drHole'; d.appendChild(h);
    h.style.left = r.l - p + 'px'; h.style.top = r.t - p + 'px'; h.style.width = r.r - r.l + 2 * p + 'px'; h.style.height = r.b - r.t + 2 * p + 'px'; o.at = { l: r.l - p, t: r.t - p, r: r.r + p, b: r.b + p };
  }
  // カードを部品に重ねない：上・下・左・右のうち、カードがそのまま入る所へ置く。どこにも入らなければ、いちばん広い所で高さを抑えて中を送る
  function place(b, a) {
    var G = 8, W = innerWidth, H = innerHeight, S = [['dn', W, H - a.b], ['up', W, a.t], ['rt', W - a.r, H], ['lt', a.l, H]], best = null;
    S.forEach(function (s) { var w = Math.min(420, s[1] - 2 * G), h = s[2] - 2 * G, n; if (w < 230 || h < 60) return; b.style.width = w + 'px'; b.style.maxHeight = 'none'; n = b.offsetHeight; if (!best || (n <= h ? 1 : h / n) > best.f + 0.001) best = { f: n <= h ? 1 : h / n, k: s[0], w: w, h: h }; });
    if (!best) return; var k = best.k, up = k === 'up', side = k === 'rt' || k === 'lt'; b.style.width = best.w + 'px'; b.style.maxHeight = best.h + 'px';
    b.style.top = side ? '50%' : up ? G + 'px' : 'auto'; b.style.bottom = side || up ? 'auto' : G + 'px'; b.style.left = k === 'rt' ? 'auto' : k === 'lt' ? G + 'px' : '50%'; b.style.right = k === 'rt' ? G + 'px' : 'auto'; b.style.transform = side ? 'translateY(-50%)' : 'translateX(-50%)';
  }
  // 水面の物（x, z, 高さ h）の方へ顔を向けてから f を呼ぶ。スマホの縦画面は横に狭く、横にあるブイやマークが画面に入らないため。向けるのは見る向きだけで、艇の動きは変わらない
  function face(x, z, f) {
    var j = job, t0 = performance.now(); (function turn() {
      if (j !== job) return; var S = world.me.S, a = Math.atan2(-(z - S.z), x - S.x) - S.psi; a = Math.atan2(Math.sin(a), Math.cos(a)); lookT = Math.max(-1, Math.min(1, a / (135 * Math.PI / 180)));
      if (Math.abs(look - lookT) < 0.02 || performance.now() - t0 > 1500) f(); else requestAnimationFrame(turn);
    })();
  }
  // 水面の物の、画面の中の位置（下端と上端を囲む四角）。画面の外なら null
  function seen(x, z, h) {
    var a = new THREE.Vector3(x, 0, z).project(camera), b = new THREE.Vector3(x, h, z).project(camera); if (a.z > 1 || Math.abs(a.x) > 0.95) return null;
    var X = (a.x + 1) / 2 * innerWidth, Y0 = (1 - b.y) / 2 * innerHeight, Y1 = (1 - a.y) / 2 * innerHeight, w = Math.max(14, (Y1 - Y0) * 0.4); return { left: X - w, right: X + w, top: Y0 - 6, bottom: Y1 + 6, width: 2 * w };
  }
  // ---------- 走らせる ----------
  var open0 = RLOGV.isOpen; RLOGV.isOpen = function () { return paused || open0(); };   // main.js は、レースログを開いている間は走りも描画も止める。カードを出している間も同じ止め方にする
  var tick0 = RACE.tick; RACE.tick = function (r) { tick0(r); if (r !== race) return; if (world.me.auto && !demoOn && !PIT.on(world.me) && r.es[0].fin == null) used = true; waitSay(); if (tick) tick(); };
  // fr＝自分の枠、n＝相手の数、st＝大時計のスタートか（いいえ＝水面の途中から、握ると走り出す）。風・波なし、モーターは全艇同じ
  function OFF() { return R3L.stay() ? 'スティックを中央に戻しておく' : '指を放しておく'; }   // 「離した所に残る」の設定のとき、言い方を変える
  function ready(fr, n, st) {
    var ab = cfg.cls.slice(), j = ++job, rv; ab.splice(fr - 1, 0, cfg.me); rv = ab.filter(function (a, i) { return i !== fr - 1; });
    var tac = function (a, i) { return LUP.tacOf(a.ftac, i + 1); }, sts = ab.map(tac); tick = null; used = demoOn = false; setAuto(false);
    var o = { n: n, start: st, pit: st, fight: false, entry: null, cmin: null, lure: false, wake: true, hit: true, cap: 90, seed: 1 + Math.floor(Math.random() * 1e6), crowd: 0, env: ENV.cond(0, 'calm', 0), mot: ab.map(function () { return null; }), ab: ab, tune: ab.map(function () { return { tilt: TUN.K.BASE, prop: 'bal' }; }),
      coach: (cfg.kind === 'turn' || cfg.kind === 'race') && R3L.guide() ? { tac: cfg.kind === 'turn' ? 'sen' : sts[fr - 1], pr: 0.5, ab: cfg.me, show: 'both', who: '教官', go: true } : false,   // お手本：教官があなたの艇と能力で走る線と、スティックの赤い印
      meFr: fr, meSt: sts[fr - 1], mePr: 0.5, st: sts.filter(function (x, i) { return i !== fr - 1; }), pr: rv.map(function (a) { return (a.style == null ? 50 : a.style) / 100; }) };
    R3L.put({ opt: o, nos: [1, 2, 3, 4, 5, 6] }); return { o: o, on: function () { return j === job; } };
  }
  function skipTo(ok, lim) { for (var i = 0; i < lim * 120 && !ok(); i++) { WLD.step(world, WLD.H); RACE.tick(race); } }
  function after(ms, f) { var j = job; setTimeout(function () { if (j === job) f(); }, ms); }
  function finish(res) { job++; tick = null; paused = true; R3L.send({ r3: 'drillEnd', key: cfg.key, kind: cfg.kind, res: res }); }
  function lin(x, top, zero) { return K.PT * Math.max(0, Math.min(1, (zero - x) / (zero - top))); }
  // 能力の成績に使う点のひとこと（能力を決めたあとの練習では出さない）
  var H = [[]], cur = null;   // H＝成績に入れた回の点（スタートは種類ごと、ほかは H[0]）、cur＝途中でやめるときに返す、終わった回までの結果
  function left(i) { return Math.max(0, K.TRY - H[i || 0].length); }
  // この回の点 v を成績に入れる。入れなければ false
  function count(v, i) { if (!cfg.std || used || !left(i)) return false; H[i || 0].push(v); return true; }
  function leftText(i) { return !cfg.std ? '' : left(i) ? '<b>成績に入る：あと' + left(i) + '回</b><small>（回を重ねるほど、伸びは小さい）</small>' : '<b>自由練習</b>（成績は変わらない。好きなだけ走っていい）'; }
  // c＝この回が成績に入ったか
  function ptText(h, c, i) { return !cfg.std ? '' : '<p>' + (used ? '<b class="ng">自動運転を使ったので、成績には入らない。</b>' : c ? h + '<small>（' + H[i || 0].length + '回目）</small>' : '自由練習なので、成績は変わらない。') + (c || used ? '<br>' + leftText(i) : '') + '</p>'; }
  function ptOne(name, p, c, i) { return ptText('<b>' + name + 'の成績 ' + p.toFixed(1) + '／' + K.PT + '点</b>', c, i); }
  function s2(x) { return x.toFixed(2); }

  // ---------- 1. 画面の見方 ----------
  var RUN = [
    { s: '#hPos', t: '順位と周回', h: '左が、6艇の中の<b>いまの順位</b>。右が、<b>3周のうちの何周目か</b>だ。' },
    { s: '#envIc', t: '風と波', h: '左が<b>風</b>、右が<b>波</b>だ。絵の上が、<b>自分の艇の前</b>。矢印は進む向きで、艇が曲がると回る。' },
    { s: '#velMark', pad: 26, t: '進行方向の円', h: '<b>いちばん大事な印だ。</b>円の位置が、艇が<b>実際に進んでいる先</b>だ。' },
    { s: '#velMark', pad: 26, t: '円の中の白い艇', h: '白い艇は、<b>艇首の向き</b>。ボートは滑りながら曲がるので、進む先とはずれる。' },
    { s: '#velMark', pad: 26, nr: 1, t: '円の中の色の付いた艇', h: '<b>近くの相手</b>だ。枠の色で、近いほど濃い。<b>当たりそうだとフチが緑か赤になる。赤は、君の反則になりそうな合図</b>だ。' },
    { s: '#velMark', pad: 26, t: '円の「1M」「2M」', h: '<b>マークのある方向</b>だ。次に向かうマークが黄色になる。' },
    { s: '#velMark', pad: 26, t: '円のまわりの弧', h: '<b>残りの体力</b>だ。走ると減り、接触や技でも減る。少ないと直線が伸びず、切り返しも遅れる。' },
    { s: '#velMark', pad: 26, padR: 72, on: 'tg go', t: '緑の円と「戻す」', h: 'ターンの途中で円が<b>緑</b>になり「戻す」と出たら、<b>ハンドルを戻してよい合図</b>だ。' },
    { s: '#mini', t: 'コース図', h: '右端が1マーク、左端が2マーク。左回りに3周する。縦の線がスタートとゴールの線だ。' },
    { s: '#asBtn', t: 'セミ', h: 'ターンの出口の<b>切り戻しと当て舵だけ</b>、手伝う。もう一度押すと切れる。' },
    { s: '#apBtn', t: '自動', h: '運転を<b>全部、艇に任せる</b>。もう一度押すと自分の運転に戻る。' },
    { s: '#topBtn', t: '真上', h: '<b>上から見た画面</b>に変える。もう一度押すと元に戻る。' },
    { s: '#stickWrap', t: 'スティック：レバー', h: '<b>中心から指を離すほど、レバーを握る。</b>真上へいっぱいで、まっすぐ全開だ。' },
    { s: '#stickWrap', t: 'スティック：ハンドル', get h() { return '<b>指の左右の角度がハンドル</b>だ。左へ倒すと左に曲がる。' + (R3L.stay() ? '指を放しても、スティックはその位置に残る。直線に戻すときは、真上へ動かせ。' : '指を放すと、スティックは中央へ戻る。') + '放した後の動きと握り方は、トップの<b>「操作の設定」</b>で変えられる。'; } },
    { s: '#thWrap', t: 'レバーの棒', h: 'いま握っている量だ。棒がいっぱいなら全開。' },
    { s: '#looks button', all: 1, t: '振り返り', h: '押している間、左後ろ・右後ろを見る。後ろの艇がどちらから来るかを見るときに使う。' }
  ], STC = [
    { s: '#stClock', t: '大時計の読み方', h: '秒の表示は無い。<b>オレンジの針の位置で読む。</b><br>三角の目盛り1つで1秒。数字は、0秒までの残りの秒数だ。<b>10、5と進んで、真上の0でスタート。</b>' },
    { s: '#stClock', t: '大時計の薄い針', clk: -17, h: 'オレンジの針が<b>薄い</b>間は、<b>まだ1周前</b>だ。このとき針が5を指していても、残りは5秒ではなく、<b>17秒</b>。針が真上を一度通って<b>濃くなったら、最後の1周</b>が始まる。<br>白く細い針は、1分で1周する針だ。読まなくていい。' },
    { s: '#stClock', t: '大時計の黄色', h: '0秒から1秒の間だ。<b>針が黄色の中にある間に、艇の先がスタートラインを越える。</b>' },
    { s: '#stClock', t: 'フライングと出遅れ', h: '針が真上より前に越えたら<b>フライング（F）</b>、黄色を過ぎたら<b>出遅れ（L）</b>。どちらも、その場で競走から外れる。' },
    { s: '#stHint', t: '起こしの目安', h: '<b>君のスタート能力で読んだ、起こしの時間</b>だ。いまの位置からなら、0秒の何秒前に起こせばいいかを示す。起こす時刻の' + STUI.K.AHEAD + '秒前になると出る。<b>起こす＝レバーを握って加速を始めること。</b>' },
    { s: '#stHint', t: '目安の使い方', h: '針では、5の数字から三角の目盛りを数えると読みやすい。能力が上がるほど、読みは0秒に近い、きわどいスタートになる。この目安は、<b>一気にいっぱいまで握ったとき</b>の時間だ。ゆっくり握れば、その分だけ遅く着く。最後は針とスタートラインを見て合わせろ。' }
  ];
  function look() {
    // sceneA だけ弱い風と波を入れる（アイコンの矢印を見せるため。練習ではないので、成績には関係しない）
    var i = 0, L = RUN;
    function show() {
      if (i < 0) i = 0; if (i >= L.length) return L === RUN ? sceneB() : end();
      var x = L[i], s = x.all ? ['#lookL', '#lookR'] : x.s;
      if (L === STC) dial(x.clk);
      card({ t: x.t, h: '<p>' + x.h + '</p>', n: (L === RUN ? i : RUN.length + i) + 1 + '／' + (RUN.length + STC.length), spot: s, pad: x.pad, padR: x.padR, on: x.on, nr: x.nr, b: [i ? ['戻る', function () { i--; hold(show); }] : ['やめる', function () { finish(null); }], ['次へ', function () { i++; hold(show); }, 1]] });
    }
    function dial(t) { var c = STG.clock; if (t != null) STG.clock = function () { return t; }; STUI.draw(); STG.clock = c; }   // 説明用に、大時計だけを t 秒の姿で描く（なければいまの時刻）
    function hold(f) { paused = true; f(); }
    function sceneA() { paused = false; ready(3, 0, false); world.opt.env = ENV.cond(3, 'head', 3); setAuto(true); skipTo(function () { return world.me.S.x > 40; }, 20); setAuto(false); after(120, function () { paused = true; show(); }); }
    function sceneB() { paused = false; L = STC; i = 0; ready(3, 5, true); WLD.skipPit(world); skipTo(function () { return STG.clock(world) > -10; }, 60); after(120, function () { paused = true; show(); }); }
    function end() { card({ t: '画面の説明は以上だ', h: '<p>全部を一度に見る必要はない。<b>直線は前と相手、ターンは進行方向の円、スタートは大時計。</b>まずこの3つだ。</p>', b: [['もう一度', function () { L = RUN; i = 0; sceneA(); }], ['授業を終える', function () { finish({ ok: true }); }, 1]] }); }
    card({ t: '画面の見方', h: '<p>これがレース中の画面だ。止めたまま、一つずつ説明する。</p>', b: [['やめる', function () { finish(null); }], ['始める', sceneA, 1]] });
  }

  // ---------- 2. ピット離れと待機行動（成績には入れない） ----------
  // 手本＝触らずに走らせ、場面ごとに止めて説明する。自分の番（受けなくてもよい）＝触れている間は手動。間に合わなければ、本番と同じ pit.js の決まりで待機位置へ移される
  var PS = [
    { fr: 1, t: 'スロー（1号艇）', in: '2マークを回ったら、すぐ向き直る。', h: '内の3艇は<b>スロー</b>。2マークを回って早めにコースへ入り、スタートの時を待つ。待つ間も、艇はゆっくり進み続ける。' },
    { fr: 5, t: 'ダッシュ（5号艇）', in: '2マークを過ぎても、奥まで下がってから向き直る。', h: '外の3艇は<b>ダッシュ</b>。2マークの奥まで下がり、長い助走を取る。向き直ってから起こすまでが短いので、忙しい。' }
  ];
  var DIMT = 'オレンジの針が<b>薄い</b>間は、<b>まだ1周前</b>だ。0秒まで、12秒より長く残っている。このとき針が5を指しても、5秒前ではない。<br>針は真上を一度通ると<b>濃くなる。そこからが最後の1周</b>だ。目安の秒は、濃くなってから数えろ。';
  // いまの場面（pit.js の stage）。ブイは、回り始める BUOY_AT m 手前から（真横に来てからでは、見て回る備えができない）
  function stageOf(b) { if (!PIT.on(b)) return 'set'; var k = PIT.stage(b); return k === 'out' && b.pt.s > b.pt.P.sB - K.BUOY_AT ? 'buoy' : k; }
  function pit() {
    var i = 0, res = { n: 0 }, LT = Math.round(-PIT.K.LATE), LP = PIT.K.T - LT;   // LT＝移されるのは0秒の何秒前か、LP＝ピットを離れて何秒か
    cur = function () { return res.n ? res : null; };
    function out() { finish(res.n ? res : null); }
    function rule() { return '<p>・<b>何も触らなくていい。</b>艇が自分で進み、スタートの位置に着く。この授業も、見ているだけで終わる。<br>・触れている間だけ、<b>自分で全部操作できる</b>。難しいから、やりたい者だけでいい。放して' + PIT.K.REL + '秒たつと、自動に戻る。<br>・操作したときは、<b>ピットを離れて約' + LP + '秒</b>（スタートの約' + LT + '秒前）までに、2マークを回り、ラインの方へまっすぐ向く。<b>入った場所が、そのまま君のコースになる。</b>ただし、もう艇が入っている場所には入れない。回り終えなければ、<b>待機位置へ移される</b>。</p>'; }
    function intro() {
      var x = PS[i];
      card({ t: i ? x.t : 'ピット離れと待機行動', n: i + 1 + '／' + PS.length, h: (i ? '' : '<p>ピットを離れてから、スタートの位置に着くまでの動きだ。大時計が0を指す' + PIT.K.T + '秒前に始まる。</p>' + rule()) + '<p>' + (i ? '' : 'まず' + x.t + 'からだ。') + x.h + '</p><p><small>能力の成績には入らない。気楽にやれ。</small></p>', b: [['授業を終える', out], ['自分で触ってみる', run], ['手本を見る', demo, 1]] });
    }
    function nx(L) { return L.concat(i + 1 < PS.length ? [['授業を終える', out], ['次へ', function () { i++; intro(); }, 1]] : [['授業を終える', out, 1]]); }
    function setOff() { ready(PS[i].fr, 5, true); WLD.begin(world); }
    function demo() {
      setOff(); demoOn = true; var me = world.me, e = race.es[0], x = PS[i], stage = '', oko = false, fin = false, busy = false;
      var T = {
        out: ['ピット離れ', '6艇が一斉に離れた。水面とコース図の<b>黄色い点線</b>が、君の通り道だ。いまは指を放しているので、艇が自分で進んでいる。', '#mini'],
        buoy: ['小回り防止ブイ', '近道をさせないためのブイだ。<b>必ず左に見て回る。</b>ここで速すぎると、外へふくらむ。', '#mini', [CRS.BUOY_X, 0, 1.1]],
        mark: ['2マークへ', '向こう側を通って、2マークも左に見て回る。手本では、コースは枠番の順だ。内の3艇がスロー、外の3艇がダッシュになる。' + x.in, '#mini', [CRS.M2.x, CRS.M2.z, 2]],
        set: ['待機', 'コースに入った。<b>スロットルレバーを放しても、艇はゆっくり進み続ける</b>。止まっては待てない。早く入りすぎると、その分ラインに近づいて<b>助走が短くなる</b>。', '#stClock'],
        dim: ['大時計の薄い針', DIMT, '#stClock']
      };
      function stop(t, h, s, next) { card({ t: t, h: '<p>' + h + '</p>', spot: s, clk: t === '起こし', b: [['続ける', next || function () {}, 1]] }); }
      tick = function () {
        if (fin) return; if (busy) return; var k = stageOf(me);
        if (k !== stage && T[k] && !(k === 'out' && me.pt.t < 1.5)) { stage = k; busy = true; var q = T[k], go = function () { var a = q[3] && seen(q[3][0], q[3][1], q[3][2]); lookT = 0; busy = false; stop(q[0], q[1], a || q[2], k === 'set' ? function () { setAuto(true); if (STG.clock(world) < -12.5) stop(T.dim[0], T.dim[1], T.dim[2]); } : null); }; return q[3] ? face(q[3][0], q[3][1], go) : after(k === 'set' ? 250 : 0, go); }
        if (!oko && me.sg.oko != null) { oko = true; var d = STG.togo(me.S), t = -STG.clock(world); return after(0, function () { stop('起こし', 'いま、レバーを握って加速を始めた。スタートの<b>' + t.toFixed(1) + '秒前</b>、ラインまで<b>約' + d.toFixed(0) + 'm</b>。この間合いは、次のスタート練習でやる。', '#stClock'); }); }
        if (e.at.length || e.dq) { fin = true; after(900, function () { res.n++; card({ t: '手本はここまで', n: i + 1 + '／' + PS.length, h: '<p>ここまでが、レースの前の流れだ。<b>触らなければ、本番でもこの通りに進む。</b></p>', b: nx([['もう一度見る', demo], ['自分で触ってみる', run]]) }); }); }
      };
    }
    function run() {
      setOff(); var me = world.me, e = race.es[0], P = me.pt.P, stage = '', man = 0, set = null, late = false, why = 0, run0 = null, fin = false, warn = false, hit = 0, full = false;
      var T = { out: '点線に沿って進め。<b>軽く握り、少しずつ曲げる。</b>', buoy: 'ブイを左に見て回る。握りすぎるな。', mark: '2マークも左だ。' + PS[i].in, in: '空いた所に入って、<b>ラインの方へまっすぐ向け</b>。そこが君のコースだ。' };
      tick = function () {
        if (fin) return; var t = STG.clock(world), k;
        if (PIT.on(me)) {
          if (me.pt.man) man += WLD.H; k = stageOf(me); why = !me.pt.rd ? 0 : me.pt.full ? 1 : 2; if (k !== stage) { stage = k; say(T[k], 7); }
          if (me.pt.full && !full) say('<b>ここは埋まっている。</b>空いた所へ動け。', 4); full = !!me.pt.full;
          if (!warn && t > me.pt.P.late - 10) { warn = true; say('<b>あと10秒。</b>間に合わなければ、待機位置へ移される。', 5); }
          return;
        }
        if (set == null) { set = t; late = !!me.pt.late; hit = race.hits.filter(function (h) { return h.a === me.fr || h.b === me.fr; }).length; say(''); }
        if (run0 == null && me.sg.oko != null) run0 = STG.togo(me.S);
        if (e.at.length || e.dq) { fin = true; after(1200, function () { judge(); }); }
      };
      function judge() {
        var co = me.co, aim = me.pt.P.tA + 2.5, early = !late && set < aim - K.PIT_EARLY, x;   // P.tA＋2.5＝触らずに走った艇がコースに入り終わる時刻
        res.n++;
        x = late ? ['2マークを回り終える前に時間が来て、待機位置へ移された。<b>もう少し握って進め。</b>点線から外れたら、早めに指を放して艇に任せるのも手だ。', '2マークは回ったが、入ろうとした場所にはもう艇がいた。それで待機位置へ移された。<b>コース図を見て、空いた所を狙え。</b>', '2マークは回ったが、まっすぐ向ききれず、待機位置へ移された。<b>ラインの方へ向けて、指を放せ。</b>'][why] : hit ? 'ほかの艇に当たった。前が詰まったら、レバーを緩めて間を空けろ。' : early ? '早く着きすぎだ。待つ間にラインへ近づき、助走が短くなる。<b>向こう側で速度を落とせ。</b>' : '時間までに入れた。それでいい。';
        if (!late && co !== PS[i].fr) x = '<b>' + PS[i].fr + '号艇だが、' + co + 'コースに入った。</b>そこが君のコースだ。ほかの艇は残ったコースに入り、君は<b>' + ((me.sl == null ? co <= 3 : me.sl) ? 'スロー' : 'ダッシュ') + '</b>になる。</p><p>' + x;
        card({ t: PS[i].t, n: i + 1 + '／' + PS.length, h: '<div class="big ' + (late ? 'ng' : 'ok') + '">' + (late ? '待機位置へ移された' : co + 'コースに入れた') + '</div><p>' + x + '</p><table><tr><th></th><th>今回</th><th>目安</th></tr><tr><td>コースに入った</td><td>' + (late ? '×' : (-set).toFixed(0) + '秒前') + '</td><td>' + (-aim).toFixed(0) + '秒前</td></tr><tr><td>自分で操作した時間</td><td>' + man.toFixed(0) + '秒</td><td>自由</td></tr><tr><td>起こした位置</td><td>' + (run0 == null ? '−' : run0.toFixed(0) + 'm') + '</td><td>約' + STG.runOf(co, me.sl).toFixed(0) + 'm</td></tr></table><p><small>秒はスタートの何秒前か、mはラインまでの距離。スタートの時機は、次のスタート練習で合わせる。ここでは気にしなくていい。</small></p>',
          b: nx([['もう一度', run], ['手本を見る', demo]]) });
      }
    }
    intro();
  }

  // ---------- 3. スタート練習 ----------
  var SS = [
    { fr: 1, n: 0, t: 'スロー（1コース・1艇）', h: 'ラインの近くで待ち、約90m手前から起こす。助走は短いが、合わせやすい。' },
    { fr: 5, n: 0, t: 'ダッシュ（5コース・1艇）', h: '約200m手前から起こす。長く助走するので、ラインを越えるときの速度が乗る。そのぶん、起こしはずっと早い。' },
    { fr: 3, n: 5, t: '6艇で（3コース）', h: '同期と並んでスタートする。隣につられるな。合わせる相手は大時計だけだ。' },
    { fr: 6, n: 5, t: '6艇で（6コース・大外）', h: 'いちばん外からのダッシュだ。内の艇が先に動いて見えても、自分の時計で起こせ。<b>向かい風が強い日</b>は助走に時間がかかり、目安が12秒前より早くなることがある。そのときだけは、針が濃くなる少し前に起こせ。' }
  ];
  function start() {
    var i = 0, res = { n: 0, ok: 0, best: null, h: H };
    cur = function () { return res.n ? res : null; };
    function out() { finish(res.n ? res : null); }
    function intro() {
      var x = SS[i];
      card({ t: x.t, n: i + 1 + '／' + SS.length, h: '<p>' + x.h + '</p>' + (i ? '' : '<p>手順は4つ。<br>1. 待機中は<b>' + OFF() + '</b>。スロットルレバーを放しても、艇はゆっくり進み続ける。<br>2. オレンジの針が<b>薄い間は、まだ1周前</b>。起こすな。真上を通って濃くなったら、最後の1周だ。<br>3. 濃い針が<b>目安の秒</b>の目盛りに来たら、スティックを<b>真上へいっぱい</b>。これが起こしだ。<br>4. 起こすと水面に出る黄色い横線は、<b>目安どおりに起こした艇が、いまいる位置</b>だ。0秒の線ではない。艇の先が線より前なら目安より早い。後ろなら遅い。</p><p>ラインを越えるまでハンドルは効かない。レバーだけに集中しろ。</p>') + '<p>' + leftText(i) + '</p>', b: [['授業を終える', out], ['始める', run, 1]] });
    }
    function run() {
      ready(SS[i].fr, SS[i].n, true); WLD.skipPit(world); var e = race.es[0], fin = false;
      say(R3L.stay() ? '大時計を見ろ。スティックは中央に戻しておけ。' : '大時計を見ろ。指は放しておけ。', 3);
      tick = function () { if (!fin && (e.at.length || e.dq)) { fin = true; after(1500, function () { judge(e); }); } };
    }
    function judge(e) {
      var st = RACE.stOf(race, e), g = world.me.sg, dq = e.dq, aim = SKL.stMean(cfg.me.start), ok = !dq && st >= 0 && st <= K.ST_OK, x, d, pt = ok && !used ? lin(st, K.ST_TOP, K.ST_OK) : 0;
      var c = count(pt, i);
      res.n++; if (ok) { res.ok++; if (res.best == null || st < res.best) res.best = Math.round(st * 100) / 100; }
      if (dq === 'F') x = '早い。ラインを' + s2(Math.abs(st)) + '秒前に越えた。フライングは失格、本番なら期の成績にも響く。<b>起こしをその分遅らせるか、途中で緩めろ。</b>';
      else if (dq === 'L') x = g.oko == null ? (g.free ? '起こしていない。目安の秒で、スティックを上へいっぱいまで。' : 'レバーを握ったまま待っていたな。<b>一度' + (R3L.stay() ? 'スティックを中央に戻さないと' : '指を放さないと') + '、起こしにならない。</b>') : '出遅れだ。起こしが遅すぎる。目安の秒を待ちすぎるな。';
      else { d = st - aim; x = st < K.ST_RISK ? '決まったが、際どい。次に同じことをすればフライングだ。もう少し余裕を持て。' : d > 0.1 ? '遅い。起こしを<b>約' + s2(d) + '秒早く</b>。起こしたら一気に全開まで握れ。' : ok && d < -0.03 ? 'いいスタートだ。'+ (cfg.std ? '' : '君のふだんの力より速い。') : 'よし。その間合いを体で覚えろ。'; }
      var nx = i + 1 < SS.length;
      card({ t: SS[i].t, n: i + 1 + '／' + SS.length, h: '<div class="big ' + (ok ? 'ok' : 'ng') + '">' + (dq === 'L' ? '出遅れ' : dq === 'F' ? 'フライング ' + STG.stText(st, dq) : 'ST ' + STG.stText(st, dq)) + ' <small>' + (ok ? '合格' : 'やり直し') + '（合格は .00〜.30）</small></div><p>' + x + '</p>' + ptOne('スタート', pt, c, i) + '<p><small>' + (g.oko == null ? '' : '起こし ' + s2(Math.max(0, -g.oko)) + '秒前　') + (cfg.std ? '標準の' : '君の') + '能力の平均ST ' + STG.stText(aim, '') + '<br>ここまで' + res.n + '本中 合格' + res.ok + '本</small></p>',
        b: [['もう一度', run, !ok]].concat(nx ? [['次へ', function () { i++; intro(); }, ok]] : [], [['授業を終える', out, !nx && ok]]) });
    }
    intro();
  }

  // ---------- 4. 旋回練習 ----------
  // ターン1回ごとの記録。f(g, 途中か) を、入口・切り始めの手前・出口で呼ぶ。g＝{ d 1＝1M・−1＝2M, t 時間, ds マークとの最短, vo 出口の速度, X 奥行き, wz 出口のふくらみ, vi 入りの速度, vm いちばん落ちた速度, hit マークに当たった, cx cz 切り始め }
  function meter(w, f) {
    var g = null, n0 = 0;
    return function () {
      var S = w.me.S, d = S.x > 0 ? 1 : -1, X = d * S.x - CRS.M1.x, Z = d * S.z, v = Math.hypot(S.u, S.v) * 3.6;
      if (!g) { if (X > -K.IN && X < 0 && Z > 0) { g = { d: d, t0: w.t, ds: 99, X: -99, cx: null, vi: v, vm: v }; n0 = w.ev.mkN; f('in', g); } return; }
      if (d !== g.d) return void (g = null);
      g.ds = Math.min(g.ds, Math.hypot(X, Z)); g.X = Math.max(g.X, X); g.x = X; g.z = Z; g.vm = Math.min(g.vm, v);
      if (g.cx == null && S.delta > 0.1) { g.cx = X; g.cz = Z; } else if (g.cx != null && Z > 0 && g.X < -10 && S.delta < 0.05) g.cx = null;   // 直線での小さな当て舵は、戻したら数えない
      f('on', g); if (X < -K.IN && Z < 0) { g.t = w.t - g.t0; g.vo = v; g.wz = -Z; g.hit = w.ev.mkN > n0; var q = g; g = null; f('out', q); }
    };
  }
  // 手本の値：いまの自分と同じ能力の自動運転の艇を、描画なしで走らせて測る（2〜4回目のターンの平均。旋回の前後60mの間）
  function refTurn(o) {
    var q = {}, k, L = [], w, m, i; for (k in o) q[k] = o[k]; q.meSt = 'sen'; w = WLD.make(q); WLD.setAuto(w, true); m = meter(w, function (a, g) { if (a === 'out') L.push(g); });
    for (i = 0; i < 120 * 90 && L.length < 4; i++) { WLD.step(w, WLD.H); m(); } L.shift(); var r = {}; ['t', 'ds', 'vi', 'vm', 'vo', 'X', 'wz', 'cx', 'cz'].forEach(function (k) { r[k] = L.reduce(function (a, g) { return a + g[k]; }, 0) / L.length; }); return r;
  }
  // 切り始めの目印：手本の切り始めの位置に、黄色い門（2本の柱と水面の線）を1M・2Mに1つずつ置く。線は、艇の先が着いた時が切り始めになる位置
  var gates = null;
  function gate(R) {
    if (!gates) {
      gates = new THREE.Group(); var mat = new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.85, fog: false }), W = 5;
      [1, -1].forEach(function (d) {
        var g = new THREE.Group(), add = function (w, h, l, y, z) { var b = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), mat); b.position.set(0, y, z); g.add(b); };
        add(0.7, 0.05, 2 * W, 0.3, 0); add(0.25, 2.4, 0.25, 1.2, W); add(0.25, 2.4, 0.25, 1.2, -W);
        g.position.set(d * (CRS.M1.x + R.cx + PH.P.hullC + 1.5), 0, d * R.cz); gates.add(g);
      });
      scene.add(gates);
    }
  }
  function advise(g, R) { // いちばん大きな直し所を1つだけ
    if (g.hit) return ['マークに当たった。<b>切り始めをひと呼吸遅らせるか</b>、もう少し外から入れ。', 0];
    if (g.X > R.X + K.DEEP) return ['奥まで行きすぎだ。<b>もっと手前から切れ</b>。黄色い線に着いたら切り始めだ。', 0];
    if (g.ds > R.ds + K.FAR) return ['マークから' + g.ds.toFixed(0) + 'm離れている。<b>もう少し内を回れ</b>。間が空けば、そこを差される。', 0];
    if (g.wz > R.wz + K.WIDE) return ['出口でふくらんだ。円が緑になる前に戻したか、向きが足りないまま握っている。', 0];
    if (g.vo < R.vo - K.SLOW) return ['出口の速度が足りない。<b>円が緑になったらハンドルを戻し、すぐ全開</b>だ。', 0];
    if (g.t > R.t + K.TURN_OK) return ['形はいい。ターンの間も、握れる所は握り続けろ。', 0];
    return [g.t <= R.t ? '見事だ。手本より速い。' : 'よし、それでいい。', 1];
  }
  function turn() {
    var R = null, res = { n: 0, ok: 0, best: null, h: H[0] };
    cur = function () { return res.n ? res : null; };
    function out() { finish(res.n ? res : null); }
    function intro() {
      prep(); card({ t: '旋回練習', h: '<p>1艇だけで3周、6回ターンする。相手はいない。<b>必ずマークの外を回れ。回らずに反対側の直線へ入ると、近道で失格だ。</b></p><p>1. 直線は真上へいっぱい、マークの手前にある<b>黄色い門の間</b>を目指す。<br>2. <b>艇の先が黄色い線に着いたら</b>、左へいっぱい。レバーは少しだけ緩める。<br>3. 艇が向きを変え始めたら、また握る。<br>4. 円が<b>緑</b>になって「戻す」と出たら、ハンドルを戻して全開。</p>' + (R3L.guide() ? '<p><b>水面の白い線</b>が私の走る道、<b>スティックの赤い丸</b>が指を置く所だ。</p>' : '') + '<p><small>黄色い門と速度の表示は、この練習だけだ。本番では、赤い光の柱と景色で同じ場所を覚えろ。</small></p><p>まず手本を見ろ。' + (cfg.std ? '6回のターンで1回に数える。' : '') + leftText() + '</p>', b: [['授業を終える', out], ['自分で走る', run], ['手本を見る', demo, 1]] });
    }
    function prep() { var r = ready(3, 0, false); if (!R) R = refTurn(r.o); gate(R); }
    function demo() {
      prep(); demoOn = true; world.opt.meSt = 'sen'; setAuto(true); skipTo(function () { return world.me.S.z < 0 && world.me.S.x < CRS.M1.x - K.IN; }, 40);   // 最初の1マークは近い所から始まって線が内になるので、回り終えた所から見せる
      say('手本だ。直線は全開で、黄色い門の間へ寄せていく。'); var n = 0, st = 0;
      var m = meter(world, function (a, g) {
        if (a === 'in') { st = 0; say('黄色い門へ向かう。まだ切るな。'); }
        else if (a === 'on') { if (st < 1 && g.cx != null && g.x > R.cx - 10) { st = 1; say('<b>いま。</b>左へいっぱい。レバーは少し緩める。'); } else if (st === 1 && g.x > -8) { st = 2; say('向きが変わり始めた。<b>もう握っていい。</b>'); } else if (st === 2 && world.me.A.mode !== 'turn') { st = 3; say('ここで戻し始める。<b>自分で走るときは、円が緑になるのが合図だ。</b>'); } }
        else if (++n === 2) after(700, function () { card({ t: '手本はここまで', h: '<p>切り始めは<b>黄色い線</b>。いちばん落ちた所で時速' + R.vm.toFixed(0) + 'km、出口は<b>時速' + R.vo.toFixed(0) + 'km</b>まで戻る。同じ能力の艇の走りだ。</p>', b: [['もう一度見る', demo], ['自分で走る', run, 1]] }); });
        else say('出口。まっすぐ全開で、次のマークへ。');
      });
      tick = m;
    }
    function run() {
      prep(); var L = [], cue = false; say('握れば走り出す。<b>真上へいっぱい。</b>'); 
      var m = meter(world, function (a, g) {
        if (a === 'in') { cue = false; if (L.length < 2) say('黄色い門の間へ。まだ切るな。'); }
        else if (a === 'on') { if (!cue && L.length < 2 && g.x > R.cx - 6) { cue = true; say('<b>いま！　左へいっぱい！</b>'); } }   // 最初の2回だけ声をかける（指が動くまでの約0.3秒＝6m早く）
        else { var v = advise(g, R); g.ok = v[1]; L.push(g); res.n++; if (g.ok) res.ok++; if (!g.hit && (res.best == null || g.t < res.best)) res.best = Math.round(g.t * 100) / 100; say(L.length + '回目 <b>' + s2(g.t) + '秒</b>　' + v[0], L.length < 6 ? 6 : 0); if (L.length >= 6) { tick = null; after(1600, function () { sum(L); }); } }
      });
      tick = function () { m(); if (race.es[0].dq) { tick = null; say(race.es[0].dq === '転' ? '<b>転覆だ。</b>速すぎるまま、切り込みすぎた。' : '<b>失格だ。</b>マークを回らずに近道をした。'); return after(2200, function () { sum(L); }); } if (race.over) { tick = null; after(300, function () { sum(L); }); } };
    }
    // 切り始めは手本の線との差（＋＝遅い）[m]
    function row(n, g, c) { var d = g.cx == null ? null : Math.round(g.cx - R.cx); return '<tr><td>' + n + '</td><td class="' + c + '">' + s2(g.t) + '</td><td>' + (g === R ? '線' : d == null ? '−' : d === 0 ? '±0' : (d > 0 ? '+' : '−') + Math.abs(d)) + '</td><td>' + g.vi.toFixed(0) + '</td><td>' + g.vm.toFixed(0) + '</td><td>' + g.vo.toFixed(0) + '</td><td>' + (g.hit ? '接触' : g.ds.toFixed(1)) + '</td><td>' + g.wz.toFixed(0) + '</td></tr>'; }
    function sum(L) {
      var ok = L.filter(function (g) { return g.ok; }).length, c = {}, top = null, pt = used ? 0 : L.reduce(function (a, g) { return a + (g.hit ? 0 : lin(g.t, R.t, R.t + K.TURN_OK)); }, 0) / 6; var cn = count(pt); L.forEach(function (g) { if (!g.ok) { var a = advise(g, R)[0]; c[a.slice(0, 6)] = (c[a.slice(0, 6)] || { n: 0, a: a }); c[a.slice(0, 6)].n++; } });
      Object.keys(c).forEach(function (k) { if (!top || c[k].n > top.n) top = c[k]; });
      card({ t: '旋回練習の結果', h: '<div class="big ' + (ok >= 4 ? 'ok' : 'ng') + '">' + ok + '<small>／' + L.length + '回 合格</small></div><table class="tn"><tr><th></th><th>時間<br>秒</th><th>切り<br>始め</th><th>入り<br>km/h</th><th>最低<br>km/h</th><th>出口<br>km/h</th><th>間<br>m</th><th>膨らみ<br>m</th></tr>' + L.map(function (g, i) { return row(i + 1 + '回目', g, g.ok ? 'ok' : 'ng'); }).join('') + row('<b>手本</b>', R, '') + '</table><p>' + (race.es[0].dq === '転' ? '<b class="ng">転覆。</b>レバーを少し緩めてから切れ。' : race.es[0].dq ? '<b class="ng">失格。</b>マークを回らずに近道をした。必ずマークの外を回れ。' : top ? 'いちばんの直し所：' + top.a : '全部合格だ。言うことはない。') + '</p>' + ptOne('旋回', pt, cn) + '<p><small>切り始めは黄色い線との差（＋は遅い）[m]。間はマークにいちばん近い所、膨らみは60m先での外への広がり。時間はマークの60m手前から、回って60m先まで。合格は手本から' + K.TURN_OK + '秒以内で、膨らみが手本+' + K.WIDE + 'mまで、マークに当たらず、離れすぎないこと</small></p>', b: [['もう一度', run, ok < 4], ['手本を見る', demo], ['授業を終える', out, ok >= 4]] });
    }
    intro();
  }

  // ---------- 5. レース練習 ----------
  function raceDrill() {
    var res = null, fr = 1;
    cur = function () { return res; };
    function out() { finish(res); }
    function intro() {
      var go = function (k) { return function () { fr = k; run(); }; };
      card({ t: 'レース練習', h: '<p>同期5人と、ピット離れから3周。本番と同じ流れだ。要所で声をかける。選手の記録には残らない。</p>' + (cfg.std ? '<p>着順がスタミナの成績になる。<b>1着で6点、6着で1点。</b>フライングや失格は0点、不良航法は1回ごとに1点引く。' + leftText() + '</p>' : '') + '<p>走る枠を選べ。<b>内ほど1マークまでが近く、有利だ。</b>まずは1号艇から。</p>', six: [1, 2, 3, 4, 5, 6].map(function (k) { return [k, go(k), k === fr]; }), b: [['授業を終える', out]] });
    }
    function run() {
      ready(fr, 5, true);
      var e = race.es[0], me = world.me, seen = {}, nh = 0, nf = 0, nm = 0, fin = false, stage = '', wait = null, near = false;
      WLD.begin(world);
      // 直線の間だけ短く話す。マークが近い間に出来事があったら、ターンを出てから話す
      function talk(h, s) { if (near) wait = [h, s || 3]; else say(h, s || 3); }
      function once(k, h) { if (!seen[k]) { seen[k] = 1; talk(h); } }
      var PT = { out: 'ピット離れだ。点線に沿って進む。スティックに触れなければ、艇が自分で走る。', buoy: '小回り防止ブイを左に見て回る。', mark: '2マークを回って、スタートの位置へ向かう。', in: 'コースに入る。ここから先は指を放し、<b>大時計を待て</b>。' };
      tick = function () {
        if (fin) return; var t = STG.clock(world), a = e.at.length, x = me.S.x, p, k;
        if (PIT.on(me)) { k = stageOf(me); if (k !== stage) { stage = k; say(PT[k], 7); } return; }
        if (e.dq) { fin = true; say(''); return after(2200, function () { sum(); }); }
        if (e.fin != null) { fin = true; say(RACE.place(race, me) + '着だ。おつかれ。'); return after(2200, function () { sum(); }); }
        if (!a) return;
        k = Math.abs(x) > CRS.M1.x - K.NEAR; if (k !== near) { near = k; if (near) say(''); else if (wait) { say(wait[0], wait[1]); wait = null; } }
        for (k = nh; k < race.hits.length; k++) if (race.hits[k].a === fr || race.hits[k].b === fr) talk('接触だ。<b>空いた所を回れ。</b>'); nh = race.hits.length;
        for (k = nf; k < race.fouls.length; k++) if (race.fouls[k].a === fr) talk((race.fouls[k].bd ? '<b>赤い線を越えた。不良航法だ。</b>' : race.fouls[k].ov ? '<b>転覆艇の近くで追い越した。不良航法だ。</b>' : '<b>不良航法だ。</b>') + '本番なら10点引かれる。'); nf = race.fouls.length;
        for (k = nm; k < race.marks.length; k++) if (race.marks[k].a === fr) talk('マークに当たった。もう少し外から入れ。'); nm = race.marks.length;
        once('go', fr === 1 ? 'よし、先に回れ。' : '握ったまま。<b>前が流れたら内、詰まったら外だ。</b>');
        p = RACE.place(race, me);
        if (a === 1 && x < 60 && me.S.z < -5) once('b1', '<b>' + p + '番手</b>だ。' + (p === 1 ? '次のマークだけ考えろ。' : '引き波を避けて走れ。'));
        if (a === 2) once('l2', '2周目。' + (me.sk && me.sk.stam < 0.45 * cfg.me.stam ? '体力が減ってきた。' : 'いま' + p + '番手だ。') );
        if (a === 3) once('l3', '<b>最後の1周。</b>いま' + p + '番手だ。' + (p === 1 ? '無理をするな。' : '出口で詰めろ。'));
      };
    }
    function sum() {
      var p = RACE.place(race, world.me), e = race.es[0], st = RACE.stOf(race, e), tm = e.fin != null ? e.fin - race.t0 : null, mine = function (L) { return L.filter(function (x) { return x.a === fr; }).length; };
      var h = race.hits.filter(function (x) { return x.a === fr || x.b === fr; }).length, m = mine(race.marks), f = mine(race.fouls);
      if (!e.dq && tm != null) { if (!res || p < res.place) res = { place: p, time: Math.round(tm * 10) / 10 }; } else if (!res) res = { place: null, time: null };
      var pt = e.dq || tm == null ? 0 : Math.max(0, 7 - p - f), cn = count(pt); res.h = H[0];
      var x = e.dq === 'F' ? 'フライングだ。スタート練習に戻ってもいい。' : e.dq === 'L' ? '出遅れだ。目安の秒で、ためらわずに握れ。' : e.dq === '転' ? (e.rs === '外' ? '当てられて転覆した。<b>並んだ艇との間を空けて回れ。</b>' : '転覆だ。<b>ターンの前でレバーを緩め、無理に当てに行くな。</b>') : e.dq === '妨' ? '不良航法で相手を転覆させた。妨害失格だ。<b>並んだ艇の進む先へ切り込むな。</b>' : e.dq ? 'マークを回らずに近道をした。<b>1マークも2マークも、必ず外を回れ。</b>' : f ? (race.fouls.some(function (q) { return q.a === fr && q.bd; }) ? '赤い線を越えた。<b>転覆した艇を過ぎるまで、線の外側を順番のまま走れ。</b>' : race.fouls.some(function (q) { return q.a === fr && q.ov; }) ? '転覆艇の近くで追い越した。<b>転覆した艇を過ぎるまで、前の艇を抜くな。</b>' : '不良航法があった。内の艇を押し出さない線を選べ。') : m ? 'マークとの接触が多い。旋回練習で切り始めを確かめろ。' : h >= 3 ? '接触が多い。相手の動きを見てから、空いた所へ入れ。' : st > 0.3 ? 'スタートで後手を踏んだ。起こしをもう少し早く。' : p === 1 ? '言うことはない。卒業記念もこの調子で行け。' : p <= 3 ? 'まとまっていた。あとは1マークで、どこが空くかを読め。' : '大きな失敗はない。だが前に出る場面がなかった。1マークで、どこが空くかを先に読め。';
      card({ t: fr + '号艇のレース', h: '<div class="big ' + (e.dq ? 'ng' : 'ok') + '">' + (e.dq === 'F' ? 'フライング' : e.dq === 'L' ? '出遅れ' : e.dq === '転' ? '転覆' : e.dq === '妨' ? '妨害失格' : e.dq ? '失格' : tm != null ? p + '着' : '完走できず') + (tm != null ? ' <small>' + Math.floor(tm / 60) + '分' + (tm % 60).toFixed(1).padStart(4, '0') + '秒</small>' : '') + '</div><p>' + x + '</p>' + ptOne('レース', pt, cn) + '<p><small>ST ' + STG.stText(st, e.dq) + '　接触' + h + '回・マーク' + m + '回・不良航法' + f + '回。選手の記録には残らない</small></p>', b: [['枠を選んでもう一度', intro], ['授業を終える', out, 1]] });
    }
    intro();
  }

  var GO = { look: look, pit: pit, start: start, turn: turn, race: raceDrill };
  addEventListener('message', function (e) {
    var m = e.data; if (e.source !== window.parent || !m || m.r3 !== 'drill' || cfg || !GO[m.kind]) return; cfg = m; H = m.h || (m.kind === 'start' ? SS.map(function () { return []; }) : [[]]); if (m.kind !== 'start' && m.h) H = [m.h]; document.head.appendChild(css); if (m.kind === 'turn') VIEWHUD.speed(true); if (m.kind === 'pit') css.textContent += '#pitSkip{display:none}';
    mk('div', 'drSay').hidden = true; mk('div', 'drWait').hidden = true; var q = mk('button', 'drQuit'); q.textContent = '授業をやめる'; q.onclick = function () { card({ t: '授業をやめるか？', h: '<p>いま走っている回は数えない。終わった回の結果は残る。</p>', b: [['続ける', function () {}, 1], ['やめる', function () { finish(cur && cur()); }]] }); };
    GO[m.kind]();
  });
  return { K: K, meter: meter, refTurn: refTurn };
})();

;
// ==== js/venue_pick.js
// 一人称3D — 3D版だけで開いたときの「場」の選択（142回目）：9つの場の景色とスタンド、その場の昼の太陽の向き、早瀬の川の流れを、出走前の画面で選んで試し走りできる
// 統合版（R3L がある）では、場は番組が決めて渡すので、何も作らず何も変えない。並び・方位・流れは統合版の 02_venue.js（VN.LIST）と同じ
var VPICK = (function () {
  // [名前, 特徴, スタンドの向く方位 °, 川の流れ m/s（＋＝1マークへ）, 時間帯の番号（env_ui.js の SN。夕凪だけナイター）, コースの形（course.js の setVenue。なければ今までのコース）]
  var L = [['薄暮', '1マークの振り', 75, 0, 0, { name: '薄暮', tilt: 0.0917, stand: 37, bank: 70.5, bend: 5.2, lane: 0 }], ['早瀬', '川・流れあり', 330, 0.3], ['落陽', '海', 270, 0, 0, null, { a: 135, T: 2.5, p: [[5, 0.7], [10, 0.3]] }], ['潮騒', '港', 0, 0, 0, null, { a: 180, T: 2.5, p: [[5, 0.6], [10, 0.27], [15, 0.13]] }], ['疾風', '山のふもと', 225], ['夕凪', 'ナイター', 180, 0, 5], ['蒼天', '1マークが遠い', 100, 0, 0, { name: '蒼天', tilt: -0.0917, stand: 93.5, bank: 64.5, bend: -14.67, lane: 14.67 }], ['水鏡', '湖', 45], ['残照', '城下町', 150]];
  var KEY = 'fpvVenue', DAY = { day: 110, hour: 14 }, cur = -1, sel = null;   // DAY：「昼」を選んでいるときの日（1月1日から数えて）と時刻
  function put(i) { var q = L[i], o = world.opt; cur = q ? i : -1; o.look = q ? i : null; o.flow = q && q[3] || 0; o.venue = q && q[5] || null; o.sea = q && q[6] || null; day(); }
  // その場の「昼」の太陽。季節（月）を選んでいれば、その月のまん中の日の高さになる（日付の数え方は統合版の 02_venue.js と同じ）
  function day() { var q = L[cur], m = world.opt.month; world.opt.day = q ? { head: (q[2] + 90) % 360, day: m ? Math.round((m - 0.5) * 30.4) : DAY.day, hour: DAY.hour } : null; }
  // 選んだとき：走り出す前なら艇を並べ直して（流れは艇の状態に入る）、すぐ景色に出す
  function pick(i) {
    var a = L[cur] && L[cur][4] || 0, b = L[i] && L[i][4] || 0; put(i); UTL.save(KEY, cur); if (a !== b) ENVUI.setSun(b); else ENVUI.sun();
    if (!world.go) { ENVUI.draw(); WLD.setFrame(world, world.me.fr); ENVUI.show(); MOTUI.table(); }
  }
  addEventListener('load', function () {
    if (typeof R3L !== 'undefined') return; document.body.classList.add('vp');
    var d = document.createElement('label'); d.id = 'vnBox'; d.innerHTML = '場<select aria-label="レース場"><option value="-1">いつもの景色</option>' + L.map(function (q, i) { return '<option value="' + i + '">' + q[0] + '（' + q[1] + '）</option>'; }).join('') + '</select>';
    document.getElementById('stGo').insertBefore(d, document.getElementById('envLine')); sel = d.querySelector('select'); sel.addEventListener('change', function () { pick(+sel.value); });
    var j = -1; try { j = JSON.parse(localStorage.getItem(KEY) || '-1'); } catch (e) {} if (L[j]) { put(j); sel.value = j; ENVUI.sun(); if (!world.go) { ENVUI.draw(); WLD.setFrame(world, world.me.fr); ENVUI.show(); } }
  });
  return { L: L, pick: pick, day: day };
})();

;
// ==== js/race_ui.js
// 一人称3D — レース画面の並び（RUI、169回目）：3D版だけで開いたときも、シナリオ版（統合版）と同じ並びにする（の決定 2026-12-29「3Dの画面はシナリオ版に合わせる」）
//  右上：水面だけを切り出した大きいコース図。その下に セミ・自動・真上 を同じ幅で横一列、真上の下に一時停止。左上：順位・周回、その下に風と波
//  設定：レース中は出さない。スタート前の欄と、一時停止中の画面から開く（統合版ではトップの「操作の設定」）
// ※ 統合版（R3L がある）では、同じ並びを link.js が作るので何もしない。寸法は link.js と同じ値にしておく
addEventListener('DOMContentLoaded', function () {
  if (typeof R3L !== 'undefined') return;
  var g = function (i) { return document.getElementById(i); }, css = document.createElement('style'), row = document.createElement('div'), gear = g('gear'), pn = g('panel'), k = Math.min(3, window.devicePixelRatio || 1) * 0.9, W = 300, H = 100;
  css.textContent = ':root{--mw:min(62vw,270px)}body.flow,body.swl{--mw:min(62vw,270px,calc(100vw - 180px))}#mapWrap,body.topv #mapWrap{display:grid;grid-template-columns:auto var(--mw);grid-template-rows:auto auto;justify-items:end;align-items:start;gap:6px}#mapWrap .br{display:none}#mini{grid-column:2;grid-row:1;width:var(--mw);height:calc(var(--mw)/3)}#mapWrap>#fsBtn{grid-column:1;grid-row:2;min-height:44px}@media(orientation:portrait) and (max-width:480px){#mapWrap>#fsBtn{position:fixed;left:10px;top:calc(118px + env(safe-area-inset-top))}}' +
    '#r3Row{grid-column:2;grid-row:2;width:100%;display:grid;grid-template-columns:repeat(3,1fr);gap:6px}#r3Row button{min-width:0;min-height:44px;padding:4px 0;font-size:0}#r3Row button::after{font-size:15px;font-weight:700}#asBtn::after{content:"セミ"}#apBtn::after{content:"自動"}#topBtn::after{content:"真上"}body.topv #topBtn::after{content:"一人称"}' +
    '.tv-hud{padding-right:10px}.tv-r{flex-direction:row!important;width:var(--mw)}.tv-sock,.tv-mini{height:56px!important}.tv-sock{width:46px!important}.tv-mini{width:auto!important;flex:1;min-width:0}body.topv #mapWrap{top:calc(72px + env(safe-area-inset-top))!important}' +
    '@media(max-height:480px){#stGo #gear{min-height:32px;margin:0;font-size:13px}#stRow{top:calc(10px + env(safe-area-inset-top));right:calc(56px + var(--mw))}}' +
    // ここから3D版だけの分：設定と「結果を見る」の置き場所
    '#stGo #gear{width:100%;margin:0 0 8px;padding:0;color:#fff;min-height:44px;font-size:14px;font-weight:700;background:rgba(255,255,255,.14);border-radius:8px}#pzBox #gear{min-height:48px;min-width:180px;background:rgba(255,255,255,.16);color:#fff;font-size:16px}' +
    // 174回目（「設定を開いていると見えにくくて、閉じるときに不都合」）：設定は手前に1枚で開く。後ろは透かさず暗くし、閉じるボタンはいつも上に出す。外側を押しても閉じる
    '#panel{z-index:260;touch-action:pan-y;left:10px;right:10px;width:auto;max-width:440px;margin:0 auto;top:calc(10px + env(safe-area-inset-top));max-height:calc(100dvh - 20px - env(safe-area-inset-top) - env(safe-area-inset-bottom));background:#0b1c26;font-size:13px}#pnTop{position:sticky;top:0;z-index:2;margin:0 -12px;padding:8px 12px 6px;background:#0b1c26;border-bottom:1px solid rgba(255,255,255,.2)}#pnHd{display:flex;justify-content:space-between;align-items:center;font-size:17px;font-weight:800;margin-bottom:8px}#panel #pnClose{width:auto;min-width:128px;min-height:44px;margin:0;background:#ffd84a;color:#111;font-size:16px;font-weight:800}#pnTop #tabs{position:static;margin:0;padding:0;background:none}#panel #tabs button{flex:1 1 auto;min-height:36px;padding:6px 2px;white-space:nowrap}#pnBack{position:fixed;inset:0;z-index:259;background:rgba(2,10,16,.72);touch-action:none}#panel[hidden]+#pnBack{display:none}' +
    '#mapWrap>#resOpen{grid-column:2;grid-row:4;min-height:44px}';
  document.head.appendChild(css);
  row.id = 'r3Row'; row.append(g('asBtn'), g('apBtn'), g('topBtn')); g('mini').after(row); g('mapWrap').append(g('fsBtn'), g('resOpen'));
  // コース図は、水面のある所だけを切り出して大きく描く（hud.js の drawMini は mini.width×height を画の大きさとして使う）
  mini.width = W * k; mini.height = H * k; mc.setTransform(k, 0, 0, k, 0, 0); mini = { width: W, height: H };
  // リプレイでは、岸の大時計と吹き流しを描かない（統合版と同じ）
  ['clock', 'socks'].forEach(function (n) { var f = TOPW[n]; TOPW[n] = function () { if (!RPV.on()) f.apply(TOPW, arguments); }; });
  // 設定のボタン：いつもはスタート前の欄。一時停止の間だけ、止めた画面の「再開」の下へ
  var bx = g('pzBox'), tp = document.createElement('div'), hd = document.createElement('div'), cl = document.createElement('button'), bk = document.createElement('div');
  function shut() { pn.hidden = true; }
  tp.id = 'pnTop'; hd.id = 'pnHd'; hd.textContent = '設定'; cl.id = 'pnClose'; cl.type = 'button'; cl.textContent = '✕ 閉じる'; cl.addEventListener('click', shut); hd.appendChild(cl); tp.append(hd, g('tabs')); pn.prepend(tp);
  bk.id = 'pnBack'; bk.addEventListener('click', shut); pn.after(bk);
  function put() { if (bx.hidden) { if (gear.parentNode !== g('stGo')) { g('stSkip').after(gear); pn.hidden = true; } } else bx.firstElementChild.appendChild(gear); }
  put(); new MutationObserver(put).observe(bx, { attributes: true, attributeFilter: ['hidden'] });
});

;
// ==== js/ver.js
// 3D版だけで開いたときのバージョン（139回目）。表記は、統合版の表紙と同じ「Ver. 月/日 時:分」。更新のたびに日時を書き換える（報告にも同じものを書く）
// 統合版（R3L がある）では、表紙のほうに出るので何もしない
(function () {
  var VER = '12/30 22:35'; addEventListener('load', function () { if (typeof R3L !== 'undefined') return; ['stGo', 'panel'].forEach(function (id) { var e = document.createElement('div'); e.className = 'ver'; e.textContent = 'Ver. ' + VER; document.getElementById(id).appendChild(e); }); });
})();

