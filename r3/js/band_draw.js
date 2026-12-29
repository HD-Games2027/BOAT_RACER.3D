// 一人称3D — 事故のときに通る帯の絵（182回目、ユーザーの指定：広めの帯・赤）。どこを通るかは band.js、いつ効くかは race.js（bandOf）。ここは描くだけ
// 赤い帯の中に、進む向きの白い山形（入るなの赤と読み違えないように）。
// 186回目（ユーザーの指摘「常にブレる」）：帯は波で上下させず平らに置き、奥行きだけ手前へ寄せて波に隠れないようにする。山形は流さず水面に止め、遠くて細かい縞になる所では消す。真上の画（top_view.js）は poly() の点を塗る
var BANDV = (function () {
  var N = 90, pos = new Float32Array(N * 6), q = new Float32Array(N * 6), idx = [], i, cur = null, key = null, kx = 0, kz = 0, P = []; for (i = 0; i < N - 1; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  var geo = new THREE.BufferGeometry(), aP = new THREE.BufferAttribute(pos, 3), aQ = new THREE.BufferAttribute(q, 3); geo.setAttribute('position', aP); geo.setAttribute('q', aQ); geo.setIndex(idx);
  // q：x 横 −1〜1・y 進み [m]・z 濃さ
  var mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, extensions: { derivatives: true },
    vertexShader: 'attribute vec3 q; varying vec3 vq; void main(){vq=q;vec4 v=viewMatrix*modelMatrix*vec4(position,1.0);v.xyz*=0.8;gl_Position=projectionMatrix*v;}',
    fragmentShader: 'varying vec3 vq; void main(){float ax=abs(vq.x),wx=fwidth(vq.x)+0.001,g=vq.y+ax*16.0,wg=fwidth(g)+0.001;float e=smoothstep(0.92-max(0.03,wx),0.92+max(0.03,wx),ax);float m=abs(mod(g,16.0)-8.0);float c=(1.0-smoothstep(1.3-wg*0.5,1.3+wg*0.5,m))*(1.0-smoothstep(0.42-wx,0.42+wx,ax))*(1.0-smoothstep(1.2,3.5,wg));gl_FragColor=vec4(mix(mix(vec3(0.93,0.08,0.08),vec3(1.0,0.3,0.25),e),vec3(1.0),c),(0.36+0.5*e+0.42*c)*vq.z);}' }));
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
    cur = race ? RACE.bandOf(race, race.es[0]) : null; if (!cur) { mesh.visible = false; key = null; oOn = false; return; }
    var S = cur.q.b.S, k = cur.q.b.fr + '/' + cur.w.side; if (k !== key || Math.hypot(S.x - kx, S.z - kz) > 0.1) { key = k; kx = S.x; kz = S.z; build(cur); } mesh.visible = !TOPUI.on();
  }
  // 「帯の外」の札：ふちの上で文が行き来しないよう、反則と同じ量で出し、1.5m 戻るまで（少なくとも 1 秒は）そのままにする
  var oOn = false, oT = 0;
  function out(bo, t) { if (t < oT) oOn = false; if (bo > BAND.K.TOL) { oOn = true; oT = t; } else if (oOn && bo < BAND.K.TOL - 1.5 && t - oT > 1) oOn = false; return oOn; }
  return { draw: draw, out: out, now: function () { return cur; }, poly: function () { return cur ? P : null; } };
})();
