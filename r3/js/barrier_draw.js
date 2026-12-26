// 一人称3D 操作確認 — マークの間の帯（小回り防止）の見た目。水に浮いたオレンジの筒をつないだもの（力のかけ方は barrier.js、区間は course.js の CRS.SEGS）
// 艇が触れた所は沈み、離れるとゆっくり戻る。開けた所（スタートの通り道）の両端に、小回り防止ブイと100mの標識ポールを立てる
var barrierDraw = (function () {
  var L = 1.5, HW = CRS.WALL_HALF, xs = [], act = [];
  var ropeM = new THREE.MeshLambertMaterial({ color: 0x2b3238 }), orange = new THREE.MeshLambertMaterial({ color: 0xff7a1a });
  CRS.SEGS.forEach(function (g) { // 筒の位置。マーク側の端は1m空ける、開いた端はぴったり端まで
    var a = g.a + (g.openA ? 0 : 1), b = g.b - (g.openB ? 0 : 1), n = Math.floor((b - a) / L), x0 = g.openA ? a + L / 2 : b - (n - 0.5) * L;
    for (var i = 0; i < n; i++) xs.push(x0 + i * L);
    var line = new THREE.Mesh(new THREE.BoxGeometry(n * L, 0.05, 0.05), ropeM); line.position.set(x0 + (n - 1) * L / 2, 0.1, 0); scene.add(line); // つなぐ綱
  });
  var N = xs.length, sink = new Float32Array(N), m = new THREE.Matrix4();
  var geo = new THREE.CylinderGeometry(HW, HW, L * 0.86, 12); geo.rotateZ(Math.PI / 2);
  var inst = new THREE.InstancedMesh(geo, orange, N);
  function set(i) { m.makeTranslation(xs[i], 0.1 - sink[i], 0); inst.setMatrixAt(i, m); }
  for (var i = 0; i < N; i++) set(i);
  inst.frustumCulled = false; scene.add(inst);
  // 端の目印（当たりは帯の先端が受ける。見た目だけ）
  function post(x, r1, r2, h, mat) { var o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 14), mat); o.position.set(x, h / 2 - 0.1, 0); scene.add(o); }
  post(CRS.BUOY_X, 0.12, 0.45, 1.1, orange);                                             // 小回り防止ブイ（2Mの20m内側）
  post(CRS.POLE_X, 0.06, 0.06, 2.2, new THREE.MeshLambertMaterial({ color: 0xffffff }));  // 100m標識ポール
  post(CRS.POLE_X, 0.3, 0.3, 0.4, orange);
  function boatOn(S) { // 触れている艇の下の筒を沈める
    if (!(S.bar > 0)) return;
    var c = Math.cos(S.psi), a = S.x + c * (P.hullC - 1.5), b = S.x + c * (P.hullC + 1.5), lo = Math.min(a, b) - L / 2, hi = Math.max(a, b) + L / 2;
    for (var k = 0; k < N; k++) if (xs[k] >= lo && xs[k] <= hi) { if (!sink[k]) act.push(k); sink[k] = Math.max(sink[k], Math.min(0.35, S.bar * 0.4)); }
  }
  return function (dt) {
    boatOn(world.me.S); world.rivals.forEach(function (o) { boatOn(o.S); });
    if (!act.length) return;
    act = act.filter(function (k) { sink[k] *= Math.exp(-dt * 2.5); if (sink[k] < 0.01) sink[k] = 0; set(k); return sink[k] > 0; });
    inst.instanceMatrix.needsUpdate = true;
  };
})();
