// 一人称3D — 救助艇の模型とパトランプ（183回目、ユーザーの希望）。動きは rescue.js、ここは描くだけ。レースの艇には当たらない
// 赤い回転灯：灯の玉・回る光の筋2本・こちらを向いた瞬間に強く光るにじみ。真上の画（top_view.js）も同じ角度 ang() で回す
var RSCV = (function () {
  var RPS = 1.2, LY = 2.15, list = [], hull = null, fan = null, glow = null;   // 回る速さ [回転/秒]（仮）・灯の高さ [m]
  function ang(t) { return t * RPS * 2 * Math.PI; }
  // 船体：前後 x・上下 y・左右 z の箱を並べて1つの形にまとめ、色は頂点に持たせる（1回で描ける）
  function build() {
    var pos = [], col = [], c = new THREE.Color();
    function tri(a, b, d) { pos.push.apply(pos, a.concat(b, d)); for (var i = 0; i < 3; i++) col.push(c.r, c.g, c.b); }
    function quad(a, b, d, e) { tri(a, b, d); tri(a, d, e); }
    // 断面 [x, 半幅, 下 y, 上 y] をつなぐ
    function loft(L, k) {
      c.set(k); for (var i = 0; i < L.length - 1; i++) { var p = L[i], q = L[i + 1]; [1, -1].forEach(function (s) { quad([p[0], p[2], s * p[1] * 0.75], [q[0], q[2], s * q[1] * 0.75], [q[0], q[3], s * q[1]], [p[0], p[3], s * p[1]]); }); quad([p[0], p[3], p[1]], [q[0], q[3], q[1]], [q[0], q[3], -q[1]], [p[0], p[3], -p[1]]); }
      var z = L[0]; quad([z[0], z[2], z[1] * 0.75], [z[0], z[3], z[1]], [z[0], z[3], -z[1]], [z[0], z[2], -z[1] * 0.75]);
    }
    loft([[-2.1, 0.95, -0.15, 0.32], [0.6, 1, -0.15, 0.4], [1.7, 0.7, -0.05, 0.52], [2.5, 0.04, 0.25, 0.62]], 0xf6f8f8);
    loft([[-2.12, 0.98, 0.3, 0.46], [0.6, 1.03, 0.38, 0.54], [1.7, 0.73, 0.5, 0.66], [2.56, 0.06, 0.6, 0.76]], 0xff6a1f);
    loft([[-0.2, 0.42, 0.5, 1.05], [0.45, 0.42, 0.5, 1.05]], 0xdfe6e8); loft([[0.35, 0.45, 1.05, 1.4], [0.42, 0.45, 1.05, 1.4]], 0x4a6a78);
    loft([[-2.45, 0.2, 0.1, 0.95], [-2.1, 0.2, 0.1, 0.95]], 0x20262a);
    [[-0.55, 0.1], [-1.45, -0.3]].forEach(function (p) { [[0.2, 0.5, 1.2, 0xff6a1f], [0.13, 1.2, 1.46, 0xffffff]].forEach(function (b) { c.set(b[3]); var x0 = p[0] - b[0], x1 = p[0] + b[0], z0 = p[1] - b[0], z1 = p[1] + b[0]; quad([x0, b[1], z0], [x1, b[1], z0], [x1, b[2], z0], [x0, b[2], z0]); quad([x0, b[1], z1], [x1, b[1], z1], [x1, b[2], z1], [x0, b[2], z1]); quad([x0, b[1], z0], [x0, b[1], z1], [x0, b[2], z1], [x0, b[2], z0]); quad([x1, b[1], z0], [x1, b[1], z1], [x1, b[2], z1], [x1, b[2], z0]); quad([x0, b[2], z0], [x1, b[2], z0], [x1, b[2], z1], [x0, b[2], z1]); }); });
    c.set(0x8a9499); [[0.04, 0], [0, 0.04]].forEach(function (p) { quad([-0.1 - p[0], 0.5, -p[1]], [-0.1 + p[0], 0.5, p[1]], [-0.1 + p[0], LY - 0.12, p[1]], [-0.1 - p[0], LY - 0.12, -p[1]]); });
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
  }
  // 光の筋：灯から水平に14 m、先へ薄れる三角（2枚を十字に重ね、横からも見える）
  function fans() {
    var p = [], a = [], X = 14; [1, -1].forEach(function (s) { [[0, 1.5], [1, 0]].forEach(function (w) { p.push(0, 0, 0, s * X, w[0], w[1], s * X, -w[0], -w[1]); a.push(1, 0, 0); }); });
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(a, 1)); return g;
  }
  function make() {
    if (!hull) {
      hull = build(); fan = { g: fans(), m: new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'attribute float a; varying float v; void main(){v=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}', fragmentShader: 'varying float v; void main(){gl_FragColor=vec4(1.0,0.12,0.08,v*v*0.55);}' }) };
      var cv = document.createElement('canvas'), x = cv.getContext('2d'), r; cv.width = cv.height = 64; r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.18, 'rgba(255,90,70,.95)'); r.addColorStop(0.5, 'rgba(255,20,10,.35)'); r.addColorStop(1, 'rgba(255,0,0,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); glow = new THREE.CanvasTexture(cv);
    }
    var g = new THREE.Group(), o = { g: g };
    g.add(new THREE.Mesh(hull, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
    o.d = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.28, 10), new THREE.MeshBasicMaterial({ color: 0xff2010 })); o.d.position.set(-0.1, LY, 0); g.add(o.d);
    o.f = new THREE.Mesh(fan.g, fan.m); o.f.position.copy(o.d.position); g.add(o.f);
    o.s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false })); o.s.position.copy(o.d.position); g.add(o.s);
    scene.add(g); return o;
  }
  // w：レースの世界、t：画面の時計 [s]
  function draw(w, t) {
    if (TOPUI.on()) return; var L = RSC.tick(w);   // 真上の画では、そちらが動かす
    for (var i = 0; i < Math.max(L.length, list.length); i++) {
      var q = L[i]; if (!q && !list[i]) continue; var o = list[i] || (list[i] = make()); o.g.visible = !!q; if (!q) continue;
      o.g.position.set(q.x, 0.05 * Math.sin(t * 1.7 + i), q.z); o.g.rotation.set(0, q.psi, 0.02 * Math.sin(t * 1.3 + i) + 0.006 * q.v);
      var a = ang(t) + i, dx = camera.position.x - q.x, dz = camera.position.z - q.z, d = Math.hypot(dx, dz), k = Math.pow(Math.abs(Math.cos(a + q.psi - Math.atan2(-dz, dx))), 6);   // k：光の筋がこちらを向いている度合い
      o.f.rotation.y = a; o.d.material.color.setRGB(0.75 + 0.25 * k, 0.08 + 0.4 * k, 0.05 + 0.3 * k);
      var s = (0.9 + 1.9 * k) * Math.max(1, d / 32); o.s.scale.set(s, s, 1); o.s.material.opacity = 0.45 + 0.55 * k;   // 遠くでも点が消えない大きさ
    }
  }
  return { draw: draw, ang: ang };
})();
