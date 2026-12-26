// 一人称3D — ピットの桟橋と、待機行動の通り道（水面の点線）の見た目
// ※ 位置と通り道の計算は pit.js（PIT）。ここは描くだけ。画面のファイルはページ全体で変数を共有する（wake_draw.js・boat_model.js の後に読む）
(function () { // 桟橋：2マークの奥、スタンド側。艇と艇の間に細い桟橋、うしろに枠番の板と屋根
  var g = new THREE.Group(), K = PIT.K, wood = new THREE.MeshLambertMaterial({ color: 0xb9b4a6 }), dark = new THREE.MeshLambertMaterial({ color: 0x5c666c }), roof = new THREE.MeshLambertMaterial({ color: 0xe8ecef });
  function box(w, h, d, x, y, z, m) { var b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); }
  var zA = K.Z1 - K.DZ / 2, zB = K.Z1 + 5.5 * K.DZ, zc = (zA + zB) / 2, L = zB - zA, x0 = K.X - 2.6;
  box(9, 0.5, L + 1, x0 - 4.5, 0.2, zc, wood); box(11, 0.25, L + 3, x0 - 5, 4.6, zc, roof);
  for (var i = 0; i <= 6; i++) { var z = zA + i * K.DZ; box(4.2, 0.35, 0.7, x0 + 2.1, 0.12, z, wood); box(0.2, 4.4, 0.2, x0 - 0.5, 2.4, z, dark); box(0.2, 4.4, 0.2, x0 - 9.5, 2.4, z, dark); }
  for (i = 1; i <= 6; i++) { // 枠番の板（水面側を向く）
    var c = document.createElement('canvas'); c.width = c.height = 64; var q = c.getContext('2d'); q.fillStyle = FRAMES[i].main; q.fillRect(0, 0, 64, 64); q.fillStyle = i === 1 || i === 5 ? '#111' : '#fff'; q.font = '800 50px sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(i, 32, 35);
    var p = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) })); p.rotation.y = Math.PI / 2; p.position.set(x0 - 0.3, 3.4, K.Z1 + (i - 1) * K.DZ); g.add(p);
  }
  scene.add(g);
})();
// 通り道の点線：自分で動かせる間だけ、今いる所より先を出す。流れる向き＝進む向き
var pitRoute = (function () {
  var mesh = null, fr = 0, W = 0.45, U = { uT: waterMat.uniforms.uT, uS: { value: 0 }, uE: { value: 0 } };
  var mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: U,
    vertexShader: WAKE_SH_H + 'attribute float s; varying float k; void main(){k=s;vec4 w=modelMatrix*vec4(position,1.0);w.y+=h(w.xz)+0.06;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'uniform float uT,uS,uE; varying float k; void main(){float d=k-uS;if(d<3.0||k>uE||fract((k-uT*3.0)/4.0)>0.55)discard;gl_FragColor=vec4(1.0,0.86,0.25,0.8*smoothstep(3.0,8.0,d)*(1.0-0.75*smoothstep(25.0,90.0,d)));}' });
  function build(P) {
    if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); }
    var n = P.p.length, v = [], s = [], ix = [], i; fr = P;
    for (i = 0; i < n; i++) { var a = P.p[Math.max(0, i - 1)], b = P.p[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * W, nz = (b[0] - a[0]) / l * W; v.push(P.p[i][0] + nx, 0, P.p[i][1] + nz, P.p[i][0] - nx, 0, P.p[i][1] - nz); s.push(P.S[i], P.S[i]); if (i) ix.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i); }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('s', new THREE.Float32BufferAttribute(s, 1)); g.setIndex(ix);
    mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 3; scene.add(mesh);
  }
  return function (b) { // b＝自分の艇（null なら消す）
    var on = !!b && PIT.on(b); if (mesh) mesh.visible = on; if (!on) return;
    if (!mesh || fr !== b.pt.P) build(b.pt.P); U.uS.value = b.pt.s; U.uE.value = b.pt.P.sA + 8;
  };
})();
