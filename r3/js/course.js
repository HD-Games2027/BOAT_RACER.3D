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
