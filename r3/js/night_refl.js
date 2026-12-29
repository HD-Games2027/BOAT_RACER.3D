// 一人称3D — 夜に照らした物の、水面への映り込み（NREF）：形を上下さかさにして、目から見て水面に重なる位置に描く。いまは水鏡の鳥居だけ
// ※ 描くだけで、走りには影響しない。景色（scenery.js）が、映す所の三角形だけを渡す。夜だけ、1回の描画
var NREF = (function () {
  var mesh = null, mat = new THREE.ShaderMaterial({
    uniforms: { uT: waterMat.uniforms.uT, uN: { value: SKYV.N } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    // さかさの点と目を結ぶ線が、水面（y＝0）と交わる所に置く。波に隠れないよう、奥行きだけ少し手前へ
    vertexShader: 'attribute vec3 col; varying vec3 vC,vW; void main(){vC=col;vec4 w=modelMatrix*vec4(position,1.0);float y=max(w.y,0.0),t=cameraPosition.y/max(cameraPosition.y+y,0.01);vW=cameraPosition+(vec3(w.x,-y,w.z)-cameraPosition)*t;vec4 v=viewMatrix*vec4(vW,1.0);v.xyz*=0.85;gl_Position=projectionMatrix*v;}',
    // さざ波で横に切れる：手前ほど切れ目がはっきり
    fragmentShader: 'uniform float uT; uniform vec4 uN; varying vec3 vC,vW; void main(){float d=length(cameraPosition-vW),s=sin(vW.z*1.9+uT*2.1+sin(vW.x*0.7+uT*1.3))+0.6*sin(vW.z*4.3-uT*2.9+vW.x*0.9),k=smoothstep(-0.9,0.9,s),m=mix(k,0.55,smoothstep(30.0,90.0,d));gl_FragColor=vec4(vC*vec3(1.0,0.85,0.7)*0.42*m*uN.x,1.0);}'
  });
  function set(M) {
    if (mesh) { mesh.parent.remove(mesh); mesh.geometry.dispose(); mesh = null; } var R = M && M.refl; if (!R) return;
    var g = new THREE.BufferGeometry(), a = R[0], b = R[1]; g.setAttribute('position', new THREE.Float32BufferAttribute(M.p.slice(a * 3, b * 3), 3)); g.setAttribute('col', new THREE.Float32BufferAttribute(M.c.slice(a * 3, b * 3), 3));
    g.setIndex(M.i.filter(function (i) { return i >= a && i < b; }).map(function (i) { return i - a; })); mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 2; SHORE_G.add(mesh);
  }
  return { set: set, frame: function () { if (mesh) mesh.visible = SKYV.N.x > 0.02 && camera.position.y < 6; } };
})();
