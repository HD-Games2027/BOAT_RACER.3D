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
