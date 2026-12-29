// 一人称3D — 事故のときに通る帯の絵（182回目、ユーザーの指定：広めの帯・赤）。どこを通るかは band.js、いつ効くかは race.js（bandOf）。ここは描くだけ
// 赤い帯の中を、進む向きの白い山形が流れる（入るなの赤と読み違えないように）。真上の画（top_view.js）は poly() の点を塗る
var BANDV = (function () {
  var N = 90, pos = new Float32Array(N * 6), q = new Float32Array(N * 6), idx = [], i, cur = null, key = null, P = []; for (i = 0; i < N - 1; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  var geo = new THREE.BufferGeometry(), aP = new THREE.BufferAttribute(pos, 3), aQ = new THREE.BufferAttribute(q, 3); geo.setAttribute('position', aP); geo.setAttribute('q', aQ); geo.setIndex(idx);
  // q：x 横 −1〜1・y 進み [m]・z 濃さ
  var mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: waterMat.uniforms.uT },
    vertexShader: WAKE_SH_H + 'attribute vec3 q; varying vec3 vq; void main(){vq=q;vec4 w=modelMatrix*vec4(position,1.0);w.y+=h(w.xz)+0.06;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'uniform float uT; varying vec3 vq; void main(){float e=smoothstep(0.9,0.95,abs(vq.x));float m=fract((vq.y+abs(vq.x)*16.0-uT*6.0)/16.0);float c=step(m,0.16)*step(abs(vq.x),0.42);gl_FragColor=vec4(mix(mix(vec3(0.93,0.08,0.08),vec3(1.0,0.3,0.25),e),vec3(1.0),c),(0.36+0.5*e+0.42*c)*vq.z);}' }));
  mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.visible = false; scene.add(mesh);
  function build(b) {
    var S = b.q.b.S, s0 = RACE.sAt(S.x, S.z), K = BAND.K, a = -b.w.C - K.RAMP + 0.5, z = K.C1 + K.RAMP - 0.5; P = [];
    for (var i = 0; i < N; i++) {
      var ds = a + (z - a) * i / (N - 1), r = BAND.at(b.w, ds), A = BAND.pt(s0 + ds, r[0]), B = BAND.pt(s0 + ds, r[1]), al = Math.min(1, (ds - a) / 25, (z - ds) / 25); P.push([A.x, A.z, B.x, B.z]);
      pos.set([A.x, 0, A.z, B.x, 0, B.z], i * 6); q.set([-1, ds, al, 1, ds, al], i * 6);
    }
    aP.needsUpdate = aQ.needsUpdate = true;
  }
  function draw() {
    cur = race ? RACE.bandOf(race, race.es[0]) : null; if (!cur) { mesh.visible = false; key = null; return; }
    var S = cur.q.b.S, k = cur.q.b.fr + '/' + Math.round(S.x) + '/' + Math.round(S.z) + '/' + cur.w.side; if (k !== key) { key = k; build(cur); } mesh.visible = !TOPUI.on();
  }
  return { draw: draw, now: function () { return cur; }, poly: function () { return cur ? P : null; } };
})();
