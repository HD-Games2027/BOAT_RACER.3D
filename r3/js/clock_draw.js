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
