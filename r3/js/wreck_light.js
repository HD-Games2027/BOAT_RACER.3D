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
