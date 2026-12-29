// 一人称3D — 夜に照らした物の、水面への映り込み（NREF）：形を上下さかさにして、目から見て水面に重なる位置に描く。いまは水鏡の鳥居と灯籠の火
// ※ 描くだけで、走りには影響しない。景色（scenery.js）が、映す所の三角形だけを渡す。夜だけ、1回の描画
var NREF = (function () {
  var mesh = null, mat = new THREE.ShaderMaterial({
    uniforms: { uT: waterMat.uniforms.uT, uN: { value: SKYV.N } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    // さかさの点と目を結ぶ線が、水面（y＝0）と交わる所に置く。波に隠れないよう、奥行きだけ少し手前へ
    vertexShader: 'attribute vec3 col; varying vec3 vC,vW; void main(){vC=col;vec4 w=modelMatrix*vec4(position,1.0);float y=max(w.y,0.0),t=cameraPosition.y/max(cameraPosition.y+y,0.01);vW=cameraPosition+(vec3(w.x,-y,w.z)-cameraPosition)*t;vec4 v=viewMatrix*vec4(vW,1.0);v.xyz*=0.85;gl_Position=projectionMatrix*v;}',
    // さざ波で横に切れる：手前ほど切れ目がはっきり
    fragmentShader: 'uniform float uT; uniform vec4 uN; varying vec3 vC,vW; void main(){float d=length(cameraPosition-vW),s=sin(vW.z*1.9+uT*2.1+sin(vW.x*0.7+uT*1.3))+0.6*sin(vW.z*4.3-uT*2.9+vW.x*0.9),k=smoothstep(-0.9,0.9,s),m=mix(k,0.55,smoothstep(30.0,90.0,d));gl_FragColor=vec4(vC*vec3(1.0,0.85,0.7)*0.42*m*uN.x,1.0);}'
  });
  // 灯籠の火のまわりの、にじんだ光（光って見える点。全部で1回の描画）
  var halo = null, hm = new THREE.ShaderMaterial({
    uniforms: { uT: mat.uniforms.uT, uN: mat.uniforms.uN, uH: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'uniform float uH,uT; varying float k; void main(){vec4 q=modelViewMatrix*vec4(position,1.0);k=0.85+0.15*sin(uT*2.3+position.x*1.7+position.z)*sin(uT*3.7+position.x);gl_PointSize=clamp(uH*11.0/-q.z,16.0,150.0);gl_Position=projectionMatrix*q;}',
    fragmentShader: 'uniform vec4 uN; varying float k; void main(){float r=length(gl_PointCoord-0.5)*2.0;if(r>1.0)discard;float a=1.0-r;gl_FragColor=vec4(vec3(1.0,0.55,0.20)*k*uN.x*0.75*a*a,1.0);}'
  });
  function set(M) {
    if (halo) { halo.parent.remove(halo); halo.geometry.dispose(); halo = null; }
    if (M && M.refl2) { var hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute([].concat.apply([], M.refl2.lamp), 3)); halo = new THREE.Points(hg, hm); halo.frustumCulled = false; halo.renderOrder = 3; SHORE_G.add(halo); }
    if (mesh) { mesh.parent.remove(mesh); mesh.geometry.dispose(); mesh = null; } var R = M && M.refl, F = M && M.refl2; if (!R) return;
    var g = new THREE.BufferGeometry(), a = R[0], b = R[1], P = M.p.slice(a * 3, b * 3), C = M.c.slice(a * 3, b * 3), I = M.i.filter(function (i) { return i >= a && i < b; }).map(function (i) { return i - a; });
    if (F) { P = P.concat(F.p); C = C.concat(F.c.map(function (q) { return q * 1.9; })); I = I.concat(F.i.map(function (i) { return i + b - a; })); }   // 火の形（灯籠）。照らされた物より明るい
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('col', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 2; SHORE_G.add(mesh);
  }
  return { set: set, frame: function () {
    if (mesh) mesh.visible = SKYV.N.x > 0.02 && camera.position.y < 6;
    if (halo && (halo.visible = SKYV.N.x > 0.02)) hm.uniforms.uH.value = renderer.domElement.height / (2 * Math.tan(camera.fov * D / 2));
  } };
})();
