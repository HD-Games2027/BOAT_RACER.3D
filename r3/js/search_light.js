// 一人称3D — 夜のサーチライト（SLIT）：岸から空へ伸びて、ゆっくり首を振る光の筋。場の景色（scenery_set.js の beams）に置き場所があるときだけ、夜だけ描く
// ※ 描くだけで、走りには影響しない。1本＝カメラの方を向く細長い板。全部で1回の描画。動きはシェーダーの中
// 置き場所の4つ目が1なら灯台：水平より少し上を、12秒で1回り（5つ目＝向きのずれ [rad]。本物と同じく、反対向きの1本と組にする）。カメラの方を向くときは弱める（目つぶしにしない）
// 2なら沖の船：遠くの景色と一緒に動く（scenery.js の far と同じ 0.85）。遠いので太く
// 水面やブイを照らさず、操縦席へも向けない：サーチライトの向きは空だけで、いつもコースと反対側（奥）へ倒す
var SLIT = (function () {
  var L = 230, N = 6, mesh = null, U = { uT: waterMat.uniforms.uT, uN: { value: SKYV.N } };   // L＝筋の長さ [m]
  var mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    // k：x 左右 −1・1、y 根元からの割合 0〜1、z 首振りのずれ、w 1＝灯台・2＝沖の船
    vertexShader: 'uniform float uT; attribute vec4 k; varying vec2 q; varying float w; void main(){q=k.xy;float a=k.z;vec3 d=normalize(vec3(0.62*sin(uT*0.23+a),1.0,-0.30+0.26*sin(uT*0.17+a*1.7)));w=1.0;vec3 o=position;float z=1.0;if(k.w>1.5){o.xz+=0.85*cameraPosition.xz;z=2.0;d=normalize(vec3(0.85*sin(uT*0.26+a),1.0,-0.2));}else if(k.w>0.5){float r=mod(uT,12.0)*0.5235988+a;d=normalize(vec3(cos(r),0.07,sin(r)));w=1.0-0.88*smoothstep(-0.2,0.55,dot(d,normalize(cameraPosition-position)));}vec3 p=o+d*k.y*' + L.toFixed(1) + ';vec3 s=normalize(cross(d,cameraPosition-p));p+=s*k.x*(1.4+k.y*13.0)*z;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);}',
    fragmentShader: 'uniform vec4 uN; varying vec2 q; varying float w; void main(){float e=1.0-abs(q.x);float f=1.0-q.y;gl_FragColor=vec4(vec3(0.80,0.90,1.0)*e*e*(0.16+0.40*f*f)*f*w*uN.x,1.0);}'
  });
  function set(B) {
    if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); mesh = null; } if (!B) return;
    var p = [], k = [], ix = [], g = new THREE.BufferGeometry(); B.forEach(function (b, n) { for (var i = 0; i <= N; i++) { [-1, 1].forEach(function (s) { p.push(b[0], b[1], b[2]); k.push(s, i / N, b[4] == null ? n * 1.9 : b[4], b[3] || 0); }); if (i) { var j = p.length / 3 - 4; ix.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); } } });
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(k, 4)); g.setIndex(ix); mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 60; scene.add(mesh);
  }
  return { set: set, frame: function () { if (mesh) mesh.visible = SKYV.N.x > 0.02; } };
})();
