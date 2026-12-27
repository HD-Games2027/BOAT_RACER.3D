// 一人称3D — 起こした後の ST0 のバー（水面の光る帯と低い光の幕）。切っ先がバーに重なったまま全開で走ると、ちょうど0秒でラインに着く
// ※ 位置の計算は start.js（STG.barX）。ここは描くだけ。黄＝まだ前にある、赤＝切っ先が追い越した（このままだとフライング）
var startBar = (function () {
  var Z0 = 3, Z1 = CRS.STAND_Z + 2, L = Z1 - Z0, g = new THREE.Group(), U = { uT: waterMat.uniforms.uT, uC: { value: new THREE.Color(0xffd21a) } };
  function add(geo, frag) {
    var m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: U,
      vertexShader: WAKE_SH_H + 'varying vec2 q; void main(){q=uv;vec4 w=modelMatrix*vec4(position,1.0);w.y+=h(w.xz)+0.06;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: 'uniform vec3 uC; varying vec2 q; void main(){' + frag + '}' })); m.renderOrder = 3; m.frustumCulled = false; g.add(m);
  }
  var a = new THREE.PlaneGeometry(6, L, 6, 32); a.rotateX(-Math.PI / 2); a.translate(-3, 0, 0);       // 水面：バーの手前6mへ薄れる
  add(a, 'gl_FragColor=vec4(uC,q.x>0.94?0.95:0.42*q.x*q.x);');
  var b = new THREE.PlaneGeometry(L, 0.45, 32, 1); b.rotateY(Math.PI / 2); b.translate(0, 0.225, 0);  // 低い光の幕（目の高さ約1mから遠くても見えるように）
  add(b, 'float k=1.0-q.y;gl_FragColor=vec4(uC,0.12+0.6*k*k);');
  g.position.set(0, 0, (Z0 + Z1) / 2); g.visible = false; LINE_G.add(g); // LINE_G：venue_draw.js
  return function (x, early) { g.visible = x != null; if (x == null) return; g.position.x = x - CRS.V.tilt * world.me.S.z; U.uC.value.setHex(early ? 0xff3322 : 0xffd21a); };
})();
