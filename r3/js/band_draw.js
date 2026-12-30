// 一人称3D — 事故のときに通る線の絵（211回目、ユーザーの指定：線は赤・この線より外ならどこでもよい）。どこに引くかは band.js、いつ効くかは race.js（bandOf）。ここは描くだけ
// 太い赤い線1本と、入ってはいけない側（転覆艇の側）の、線から離れるほど薄くなる赤い斜め縞。通ってよい側には何も描かない
// 186回目（ユーザーの指摘「常にブレる」）：波で上下させず平らに置き、奥行きだけ手前へ寄せて波に隠れないようにする。真上の画（top_view.js）は poly() の点を塗る
var BANDV = (function () {
  var N = 100, IN = 7, pos = new Float32Array(N * 6), q = new Float32Array(N * 6), idx = [], i, cur = null, key = null, kx = 0, kz = 0, P = []; for (i = 0; i < N - 1; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);   // IN＝縞の幅 [m]
  var geo = new THREE.BufferGeometry(), aP = new THREE.BufferAttribute(pos, 3), aQ = new THREE.BufferAttribute(q, 3); geo.setAttribute('position', aP); geo.setAttribute('q', aQ); geo.setIndex(idx);
  // q：x 線から入ってはいけない側へ [m]・y 進み [m]・z 濃さ
  var mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, extensions: { derivatives: true },
    vertexShader: 'attribute vec3 q; varying vec3 vq; void main(){vq=q;vec4 v=viewMatrix*modelMatrix*vec4(position,1.0);v.xyz*=0.8;gl_Position=projectionMatrix*v;}',
    fragmentShader: 'varying vec3 vq; void main(){float wx=fwidth(vq.x)+0.001,l=1.0-smoothstep(1.1-wx*0.5,1.1+wx*0.5,vq.x);float g=vq.y+vq.x,wg=fwidth(g)+0.001,m=abs(mod(g,5.0)-2.5);float h=mix(smoothstep(1.25-wg*0.5,1.25+wg*0.5,m),0.5,smoothstep(1.5,4.0,wg));float f=1.0-clamp((vq.x-1.1)/5.9,0.0,1.0);gl_FragColor=vec4(mix(vec3(0.93,0.08,0.08),vec3(1.0,0.16,0.12),l),max(l*0.95,(0.12+0.42*h)*f)*vq.z);}' }));
  mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.visible = false; scene.add(mesh);
  function build(b) {
    var S = b.q.b.S, s0 = RACE.sAt(S.x, S.z), K = BAND.K, a = -b.w.C + 0.1, z = K.C1 - 0.1, o = b.w.side > 0 ? 1 : -1; P = [];
    for (var i = 0; i < N; i++) {
      var ds = a + (z - a) * i / (N - 1), r = BAND.at(b.w, ds)[o > 0 ? 0 : 1], g = Math.max(0.5, r - o * IN), A = BAND.pt(s0 + ds, r), B = BAND.pt(s0 + ds, g), al = Math.min(1, 0.25 + (ds - a) / 12, 0.25 + (z - ds) / 6); P.push([A.x, A.z, B.x, B.z]);
      pos.set([A.x, 0, A.z, B.x, 0, B.z], i * 6); q.set([0, ds, al, Math.abs(r - g), ds, al], i * 6);
    }
    aP.needsUpdate = aQ.needsUpdate = true;
  }
  function draw() {
    cur = race ? RACE.bandOf(race, race.es[0]) : null; if (!cur) { mesh.visible = false; key = null; oOn = false; return; }
    var S = cur.q.b.S, k = cur.q.b.fr + '/' + cur.w.side; if (k !== key || Math.hypot(S.x - kx, S.z - kz) > 0.1) { key = k; kx = S.x; kz = S.z; build(cur); } mesh.visible = !TOPUI.on();
  }
  // 「線の内」の札：ふちの上で文が行き来しないよう、反則と同じ量で出し、1.5m 戻るまで（少なくとも 1 秒は）そのままにする
  var oOn = false, oT = 0;
  function out(bo, t) { if (t < oT) oOn = false; if (bo > BAND.K.TOL) { oOn = true; oT = t; } else if (oOn && bo < BAND.K.TOL - 1.5 && t - oT > 1) oOn = false; return oOn; }
  return { draw: draw, out: out, now: function () { return cur; }, poly: function () { return cur ? P : null; } };
})();
