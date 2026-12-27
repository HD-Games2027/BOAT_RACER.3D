// 一人称3D 操作確認 — しぶき（ルースターテール・旋回のしぶき）
// ※ 画面のファイル（scene〜main）はページ全体で変数を共有し、index.html の順に実行する。phys・autopilot・assist・wake は単独のモジュール（node でも読める）
// しぶき（ペラの後ろの噴き上げ＝ルースターテール、旋回中の外側のしぶき）
var SPN = 1600, spP = new Float32Array(SPN * 3), spV = new Float32Array(SPN * 3), spL = new Float32Array(SPN), spA = new Float32Array(SPN), spI = 0;
var spGeo = new THREE.BufferGeometry(); spGeo.setAttribute('position', new THREE.BufferAttribute(spP, 3)); spGeo.setAttribute('a', new THREE.BufferAttribute(spA, 1));
var spMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { uNt: { value: NT } },
  vertexShader: 'attribute float a; varying float va; void main(){va=a;vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=clamp(120.0/-mv.z,1.5,34.0);gl_Position=projectionMatrix*mv;}',
  fragmentShader: 'uniform vec4 uNt; varying float va; void main(){vec2 d=gl_PointCoord-0.5;float r=dot(d,d);if(r>0.25)discard;gl_FragColor=vec4(vec3(0.96,0.98,1.0)*uNt.z,va*(1.0-r*4.0));}'
});
var spray = new THREE.Points(spGeo, spMat); spray.frustumCulled = false; scene.add(spray);
for (var i0 = 0; i0 < SPN; i0++) spP[i0 * 3 + 1] = -10;
var _p = new THREE.Vector3();
function emit(x, y, z, vx, vy, vz, life) { var k = spI++ % SPN; spP[k * 3] = x; spP[k * 3 + 1] = y; spP[k * 3 + 2] = z; spV[k * 3] = vx; spV[k * 3 + 1] = vy; spV[k * 3 + 2] = vz; spL[k] = life; }
function emitSpray(S, prop, E, dt) {
  var c = Math.cos(S.psi), sn = Math.sin(S.psi), spd = Math.hypot(S.u, S.v);
  var fx = c, fz = -sn, lx = -sn, lz = -c; // 前・左（世界）
  // 噴き上げ：推力と速さに応じて
  var rate = S.thr * Math.min(1, spd / 6) * 420 * (1 - 0.5 * Math.max(S.wvVent || 0, S.sv || 0)); // 空気を噛むと噴き上げが弱い
  E.acc += rate * dt;
  prop.getWorldPosition(_p);
  while (E.acc >= 1) {
    E.acc -= 1; var j = (Math.random() - 0.5), back = 1 + Math.random() * 2.5, up = 1.8 + Math.random() * 3.2 * S.thr;
    var jt = Math.random() * dt; // フレームの間にばらまく（fpsが低くても塊にならない）
    emit(_p.x - fx * 0.2 - (fx * S.u) * jt, 0.1, _p.z - fz * 0.2 - (fz * S.u) * jt, (S.u * 0.55 - back) * fx + j * 1.2 * lx, up, (S.u * 0.55 - back) * fz + j * 1.2 * lz, 0.7 + Math.random() * 0.4);
  }
  // 旋回中の外側のしぶき（横Gと横滑りに応じて）
  var side = S.r > 0 ? -1 : 1, sk = Math.min(1, Math.abs(S.ay) / 9) * Math.min(1, spd / 10);
  var n2 = Math.random() < sk * 0.9 ? 2 : 0;
  for (var m = 0; m < n2; m++) {
    var fo = P.hullC + 0.3 + Math.random() * 0.8, bx = S.x + fx * fo + lx * side * 0.7, bz = S.z + fz * fo + lz * side * 0.7;
    emit(bx, 0.15, bz, fx * S.u * 0.3 + lx * side * (2 + Math.random() * 2), 1.2 + Math.random() * 1.5, fz * S.u * 0.3 + lz * side * (2 + Math.random() * 2), 0.5 + Math.random() * 0.3);
  }
  // 引き波を越えた・波頭に当たった：艇首のしぶき
  if ((S.wvLift || 0) > 0.25 && spd > 8 && Math.random() < S.wvLift) {
    for (var m2 = 0; m2 < 3; m2++) { var fo2 = P.hullC + 1.2, sg = Math.random() < 0.5 ? -1 : 1; emit(S.x + fx * fo2 + lx * sg * 0.5, 0.2, S.z + fz * fo2 + lz * sg * 0.5, fx * S.u * 0.5 + lx * sg * 2.5, 1.5 + Math.random() * 2, fz * S.u * 0.5 + lz * sg * 2.5, 0.5); }
  }
}
var spE1 = { acc: 0 };
function updSpray(dt) {
  emitSpray(world.me.S, prop, spE1, dt);
  for (var ri = 0; ri < world.rivals.length; ri++) { var v = rvView(ri); emitSpray(v.b.S, v.m.prop, v.sp, dt); }
  for (var k = 0; k < SPN; k++) {
    if (spL[k] <= 0) { spA[k] = 0; continue; }
    spL[k] -= dt; spV[k * 3 + 1] -= 9.8 * dt;
    var dr = Math.exp(-1.6 * dt); spV[k * 3] *= dr; spV[k * 3 + 2] *= dr;
    spP[k * 3] += spV[k * 3] * dt; spP[k * 3 + 1] += spV[k * 3 + 1] * dt; spP[k * 3 + 2] += spV[k * 3 + 2] * dt;
    if (spP[k * 3 + 1] < 0) spL[k] = 0;
    spA[k] = Math.max(0, Math.min(1, spL[k] * 2.0)) * 0.42;
  }
  spGeo.attributes.position.needsUpdate = true; spGeo.attributes.a.needsUpdate = true;
}
var SHL = new THREE.Vector3(-0.68, 0.66, -0.26), SHR = new THREE.Vector3(-0.68, 0.66, 0.26);
