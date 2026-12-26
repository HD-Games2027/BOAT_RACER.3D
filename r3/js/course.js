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
  // 38回目：スタートの並びを映像に合わせた（SG優勝戦 福岡2025、線の5m手前の真上から。中心どうし 1-2 4.8・2-3 2.75・3-4 7.7・4-5 3.95・5-6 2.75m）。
  // スロー勢は詰まり、3号艇と4号艇の間（カド）だけ大きく開く。6艇の幅 約22m（前は25m）
  var LANE_Z = [0, 10, 14.8, 17.55, 25.25, 29.2, 31.95];
  var LINE_X = M1.x - 140;                      // スタート・ゴールライン（1Mの140m手前。年間版と同じ）
  function lineZ(fr) { return LANE_Z[fr] != null ? LANE_Z[fr] : LINE_Z1 + (fr - 1) * LINE_GAP; }
  // 1M〜2Mの間の帯（25回目：固い壁をやめ、力のかけ方は barrier.js）。戻り値＝触れたか。S.bar＝めり込み [m]（自動運転が見る）
  function hitWall(S, W, h) { S.bar = _B.push(S, W, SEGS, h); return S.bar > 0; }
  // 触れている所がマークの根元（中心から艇の長さ以内）か
  function nearMark(S) { return Math.min(Math.hypot(S.x - M1.x, S.z - M1.z), Math.hypot(S.x - M2.x, S.z - M2.z)) < 3; }
  // 36回目：スタンドの壁も、小回り防止ブイ・帯と同じ力のかけ方（barrier.js の stand）。壁の面＝STAND_Z＋STAND_R（前は重心を STAND_Z で止めていたので、艇体の縁はおよそそこまで届いていた）
  var STAND_R = 0.66;
  function hitStand(S, h) { return _B.stand(S, STAND_Z + STAND_R, h); }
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
  return { M1: M1, M2: M2, WALL_HALF: WALL_HALF, SEGS: SEGS, BUOY_X: BUOY_X, POLE_X: POLE_X, START: START, LINE_X: LINE_X, STAND_Z: STAND_Z, lineZ: lineZ, hitWall: hitWall, nearMark: nearMark, hitStand: hitStand, along: along, R0: R0, LEN: LEN, lapWrap: lapWrap };
})();
if (typeof module !== 'undefined') module.exports = CRS;
