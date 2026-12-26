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
