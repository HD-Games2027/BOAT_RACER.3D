// 一人称3D 操作確認 — スタート・ゴールラインの見た目（水に沈んだ市松模様。2D版と同じ：1M側へ幅10m、2.5m角）
// 33回目y：レースでは、自分がスタートラインを越えるまでと、最終周（次がゴール）のときだけ出す。練習ではいつも出す。main.js が毎コマ goalLine() を呼ぶ
// 35回目：最終周は、1マークを回り終えてから出す（2マークへ向かう直線から）
var goalLine = (function () {
  var W = 10, Z0 = 2.5, Z1 = CRS.STAND_Z + 2.5, g = new THREE.PlaneGeometry(W, Z1 - Z0, 10, 40); g.rotateX(-Math.PI / 2);
  var m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uT: waterMat.uniforms.uT, uK: { value: 0 } }, // 時刻は水面と共有
    vertexShader: WAKE_SH_H + 'varying vec2 q; void main(){vec4 w=modelMatrix*vec4(position,1.0);q=w.xz;w.y+=h(w.xz)+0.04;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'uniform float uT,uK; varying vec2 q; void main(){vec2 p=q-vec2(uK*q.y,0.0)-vec2(' + CRS.LINE_X.toFixed(1) + ',' + Z0.toFixed(1) + ');p.x+=0.12*sin(q.y*1.7+uT*1.9);float c=mod(floor(p.x/2.5)+floor(p.y/2.5),2.0);gl_FragColor=vec4(mix(vec3(0.07,0.13,0.28),vec3(0.95),c),0.34);}'
  });
  var M1END = (CRS.M1.x - CRS.LINE_X) + Math.PI * RACE.K.R0; // 35回目：1周の中で1Mを回り終えた進み [m]（RACE の進みの数え方）
  var o = new THREE.Mesh(g, m); o.position.set(CRS.LINE_X + W / 2, 0, (Z0 + Z1) / 2); o.renderOrder = 1; LINE_G.add(o); // LINE_G：venue_draw.js
  return function () {
    m.uniforms.uK.value = CRS.V.tilt;
    var e = race && race.es[0];   // es[0]＝自分。at＝越えたラインの時刻（0本目＝スタート、laps 本目＝ゴール）
    o.visible = !e || e.fin == null && (e.at.length === 0 || e.at.length >= race.laps && e.q >= (race.laps - 1) * RACE.LEN + M1END);
  };
})();
