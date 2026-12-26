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
