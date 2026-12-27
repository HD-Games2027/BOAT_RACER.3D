// 一人称3D — 夕焼け・夜の空・ナイターの照明（NIGHTV、127回目）：太陽の高さだけから決める。sun_draw.js の set が、天気の色を決めたあとに呼ぶ
// ※ 世界は読むだけで、走りには影響しない。値の入れ物 NT・照明の位置 LAMP・水面の式 LAMP_GL は scene.js
var NIGHTV = (function () {
  var NAVY = new THREE.Color(0x0b1526), HAZE = new THREE.Color(0x182334), SEAN = new THREE.Color(0x1b2a3f), WHITE = new THREE.Color(0xeaf2ff);
  // 照明：スタンドの屋根の前の縁と、向こう岸のポールの上。光って見える点だけ（1回でまとめて描く）
  var n = Math.floor(430 / LAMP.gap), p = [], i; function X(i) { return (i - (n - 1) / 2) * LAMP.gap; }   // 水面の式（LAMP_GL）は、間隔の余り0.5の所に照明がある
  var off = ((X(0) / LAMP.gap - 0.5) % 1 + 1) % 1 * LAMP.gap; for (i = 0; i < n; i++) p.push(X(i) - off, LAMP.y, LAMP.z, X(i) - off, LAMP.y2, LAMP.z2);
  var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3));
  var glow = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNt: { value: NT }, uH: { value: 1 } },
    vertexShader: 'uniform float uH; varying float k; void main(){vec4 q=modelViewMatrix*vec4(position,1.0);float s=uH*14.0/-q.z;k=clamp(s/14.0,0.35,1.0);gl_PointSize=clamp(s,20.0,190.0);gl_Position=projectionMatrix*q;}',
    fragmentShader: 'uniform vec4 uNt; varying float k; void main(){float r=length(gl_PointCoord-0.5)*2.0;if(r>1.0)discard;float a=1.0-r;gl_FragColor=vec4(vec3(0.95,0.98,1.0)*uNt.y*(0.45*a*a*a+smoothstep(0.18,0.09,r)),1.0);}'
  })); glow.frustumCulled = false; glow.visible = false; glow.renderOrder = 3; SHORE_G.add(glow);
  // 向こう岸のポール（昼も立っている）
  var pm = new THREE.MeshLambertMaterial({ color: 0xaab2b8 }), pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.26, LAMP.y2, 6), pm, n), mx = new THREE.Matrix4(); for (i = 0; i < n; i++) { mx.makeTranslation(X(i) - off, LAMP.y2 / 2, LAMP.z2); pole.setMatrixAt(i, mx); } pole.frustumCulled = false; SHORE_G.add(pole); NIGHTM.push([pm, 0.2]);
  function set(el) {
    var dark = UTL.smooth((2 - el) / 12), lamp = UTL.smooth((4 - el) / 7), red = UTL.smooth((13 - el) / 11) * UTL.smooth((el + 10) / 9);   // 高さ2°から暗くなり始め、−10°で夜。照明は4°から点き始め、−3°で全部。夕焼けは0°前後がいちばん濃い
    SKY.lerp(NAVY, dark); FOG.lerp(HAZE, dark); scene.fog.color.copy(FOG); SEASKY.lerp(SEAN, dark); SKYV.N.set(dark, red, lamp * dark, 0);
    NT.set(1 - 0.56 * dark, lamp, 1 - 0.32 * dark, 0); glow.visible = lamp > 0.01;
    skyLight.intensity *= 1 - 0.68 * dark;
    if (SUN.y < 0.04 && lamp > 0) { sun.position.set(-30, 60, 55); sun.color.copy(WHITE); sun.intensity = sun.intensity * (1 - lamp) + 0.85 * lamp * (0.35 + 0.65 * dark); }   // 日が沈んだら、艇を照らす光はスタンドの照明
    NIGHTM.forEach(function (q) { q[0].emissive.copy(q[0].color).multiplyScalar(Math.max(q[2] || 0, q[1] * lamp * dark)); });
  }
  function frame() { if (glow.visible) glow.material.uniforms.uH.value = renderer.domElement.height / (2 * Math.tan(camera.fov * D / 2)); }
  return { set: set, frame: frame };
})();
