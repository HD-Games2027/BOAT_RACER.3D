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
