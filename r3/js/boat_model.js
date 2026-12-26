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
