// 一人称3D 操作確認 — 引き波の描画（波頭の盛り上げ・白波・泡の帯）
// ※ 画面のファイル（scene〜main）はページ全体で変数を共有し、index.html の順に実行する。phys・autopilot・assist・wake は単独のモジュール（node でも読める）
// ---------- 引き波（10回目：WK の波頭を本当の高さで盛り上げた水面として描く） ----------
// 波頭：種ごとに横 NC 点の断面（物理と同じ形 WK.prof：山と内側の谷。33回目n）で水面を持ち上げ、法線を傾けて水と同じ光り方（空の映り込み・太陽の照り返し）で描く。
//  急な波頭（高さ÷幅が大きい・新しい）は白く砕ける。帯の端は透明にして水面へなじませる。細かいさざ波（ケルビン波の短い山）を法線に足す
//  谷は水面より下げると海の面に隠れるので、高さはそのまま・法線だけ傾けて陰影で見せる
// 真ん中：泡の帯（2D版と同じ範囲：半幅 1.1＋0.15·秒、強さ exp(−秒/1.3)）。手続きノイズのまだらな白
// 重さ：種 WN 列×断面 NC 点を毎コマ CPU で書き換える（高 11・中 9・低 7 点）。6艇で約1.5万頂点、携帯でも軽い
// 33回目n：奥行きだけカメラへ 0.25m 寄せる（画面上の位置は同じ）。海の面の網目が粗く、泡や波が所々その下に隠れて四角く切れていた
var WAKE_SH_H = 'uniform float uT; float h(vec2 p){return 0.05*sin(dot(p,vec2(0.21,0.13))+uT*1.3)+0.035*sin(dot(p,vec2(-0.17,0.29))+uT*1.7)+0.02*sin(dot(p,vec2(0.43,-0.37))+uT*2.3);}';
var WAKE_SH_N = [
  'vec2 g(vec2 p,vec2 k,float a,float s){float t=dot(p,k)+uT*s;return a*k*cos(t);}',
  'vec2 amb(vec2 p){vec2 d=vec2(0.0);d+=g(p,vec2(0.21,0.13),0.05,1.3);d+=g(p,vec2(-0.17,0.29),0.035,1.7);d+=g(p,vec2(0.43,-0.37),0.02,2.3);',
  'd+=g(p,vec2(1.7,0.9),0.012,3.1);d+=g(p,vec2(-1.1,2.3),0.009,3.9);d+=g(p,vec2(3.1,-2.6),0.006,5.2);d+=g(p,vec2(-4.7,-3.3),0.004,6.1);return d;}',
  'float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
  'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}'
].join('\n');
// 95回目：色は引き波の強さで決める。強さ1＝真っ白、0＝引き波のない水面の色、間は強さに比例してなめらかに変わる（まだらの模様はなし）
//  波頭の強さ＝その場所の盛り上がり [m]÷ WAKE_H1（谷は0）。泡の帯の強さ＝WK.foam の a（0〜1）に、帯の端へ向かう弱まりを掛けたもの
//  WAKE_GRAD を false にすると、94回目までの見た目（急な波頭だけまだらに白い）に戻る
var WAKE_GRAD = true, WAKE_H1 = 0.2;   // 0.2m＝実際のレースで、できたての波頭の高いほうから約3%
var crestMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  uniforms: { uT: { value: 0 }, uSea: { value: SEA }, uNt: { value: NT }, uSun: { value: SUN }, uFog: { value: FOG }, uSky: { value: SEASKY }, uDeep: { value: new THREE.Color(0x1d4d5e) }, uShal: { value: new THREE.Color(0x3b7d86) }, uG: { value: WAKE_GRAD ? 1 : 0 } },
  vertexShader: [WAKE_SH_H,
    'attribute vec3 nrm; attribute float a; attribute float fo; attribute float s; attribute float e;',
    'varying vec3 vW; varying vec3 vN; varying float va; varying float vfo; varying float vs; varying float ve;',
    'void main(){vec4 w=modelMatrix*vec4(position,1.0);w.y+=h(w.xz);vW=w.xyz;vN=nrm;va=a;vfo=fo;vs=s;ve=e;vec4 q=viewMatrix*w;q.xyz*=1.0-min(0.3,0.25/length(q.xyz));gl_Position=projectionMatrix*q;}'].join('\n'),
  fragmentShader: ['uniform float uT; uniform float uG; uniform vec4 uSea,uNt; uniform vec3 uSun,uFog,uSky,uDeep,uShal;', WAKE_SH_N,
    'varying vec3 vW; varying vec3 vN; varying float va; varying float vfo; varying float vs; varying float ve;',
    'void main(){vec2 p=vW.xz;vec2 d=amb(p);',
    // ケルビン波の短い山：波頭に沿って斜めに並ぶさざ波（波頭の中ほどで強い）
    'float rip=sin(vs*2.6-ve*1.8-uT*3.0)*0.10*exp(-ve*ve);',
    'vec3 n=normalize(vec3(vN.x-d.x+rip*0.3,vN.y,vN.z-d.y+rip*0.3));vec3 v=normalize(cameraPosition-vW);float dist=length(cameraPosition-vW);',
    'float fr=pow(1.0-max(dot(n,v),0.0),4.0);fr=mix(0.04,1.0,fr);',
    'vec3 base=mix(uDeep,uShal,0.5+0.5*n.x)*uNt.x;vec3 col=mix(base,uSky,fr*0.85);',
    'vec3 r=reflect(-v,n);float sp=pow(max(dot(r,uSun),0.0),120.0)*1.4*uSea.z;col+=vec3(1.0,0.97,0.9)*sp;',
    // 砕ける白：波頭の上ほど・まだらに
    'float nz=vn(vec2(vs*0.9,ve*2.2+uT*0.4))*0.6+vn(vec2(vs*2.7+ve*1.3,ve*5.0))*0.4;float fz=vfo*smoothstep(0.45,0.8,nz+0.3*vfo);col=mix(mix(col,vec3(0.94,0.97,1.0)*uNt.z,clamp(fz,0.0,0.85)),mix(col,vec3(uNt.z),clamp(vfo,0.0,1.0)),uG);',
    'float f=smoothstep(uSea.x,uSea.y,dist);gl_FragColor=vec4(mix(col,uFog,f),va);}'].join('\n')
});
var foamMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  uniforms: { uT: { value: 0 }, uSea: { value: SEA }, uNt: { value: NT }, uFog: { value: FOG }, uG: { value: WAKE_GRAD ? 1 : 0 } },
  vertexShader: [WAKE_SH_H, 'attribute float a; attribute float u;', 'varying vec3 vW; varying float va; varying float vu;',
    'void main(){vec4 w=modelMatrix*vec4(position,1.0);w.y+=h(w.xz);vW=w.xyz;va=a;vu=u;vec4 q=viewMatrix*w;q.xyz*=1.0-min(0.3,0.25/length(q.xyz));gl_Position=projectionMatrix*q;}'].join('\n'),
  fragmentShader: ['uniform float uT; uniform float uG; uniform vec4 uSea,uNt; uniform vec3 uFog;', WAKE_SH_N, 'varying vec3 vW; varying float va; varying float vu;',
    'void main(){vec2 p=vW.xz;float m=vn(p*1.3+vec2(uT*0.2,0.0))*0.6+vn(p*3.7-vec2(0.0,uT*0.5))*0.4;',
    'float al=va*smoothstep(0.25,0.75,m+va*0.45)*(1.0-smoothstep(0.6,1.0,abs(vu)))*0.9;',
    'vec3 col=mix(mix(vec3(0.55,0.72,0.75),vec3(0.95,0.98,1.0),smoothstep(0.3,0.8,m)),vec3(1.0),uG)*uNt.z;al=mix(al,clamp(va*(1.0-smoothstep(0.3,1.0,abs(vu))),0.0,1.0),uG);',
    'float f=smoothstep(uSea.x,uSea.y,length(cameraPosition-vW));gl_FragColor=vec4(mix(col,uFog,f),al);}'].join('\n')
});
var WN = 126, wakeNC = 9, wakeR = null;
function makeGrid(nc, mat, attrs) {
  var g = new THREE.BufferGeometry(), nv = WN * nc, idx = [];
  for (var i = 0; i < WN - 1; i++) for (var j = 0; j < nc - 1; j++) { var a0 = i * nc + j, b0 = a0 + nc; idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); }
  g.setIndex(idx); var o = { g: g, nc: nc, pos: new Float32Array(nv * 3) };
  g.setAttribute('position', new THREE.BufferAttribute(o.pos, 3));
  attrs.forEach(function (k) { var n = k[1]; o[k[0]] = new Float32Array(nv * n); g.setAttribute(k[0], new THREE.BufferAttribute(o[k[0]], n)); });
  var m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 1; scene.add(m); o.m = m;
  return o;
}
function makeWake(nc) {
  return { L: makeGrid(nc, crestMat, [['nrm', 3], ['a', 1], ['fo', 1], ['s', 1], ['e', 1]]), R: makeGrid(nc, crestMat, [['nrm', 3], ['a', 1], ['fo', 1], ['s', 1], ['e', 1]]), F: makeGrid(5, foamMat, [['a', 1], ['u', 1]]) };
}
function rebuildWake(nc) {
  if (wakeR && nc === wakeNC) return;
  if (wakeR) wakeR.forEach(function (w) { [w.L, w.R, w.F].forEach(function (o) { scene.remove(o.m); o.g.dispose(); }); });
  wakeNC = nc; wakeR = []; for (var wi = 0; wi < 6; wi++) wakeR.push(makeWake(nc));
}
rebuildWake(9);
function drawSide(o, pts, n, now, sg) {
  var nc = o.nc;
  for (var i = 0; i < WN; i++) {
    var p = pts[Math.min(i, n - 1)], age = now - p.t, nx = p.hz, nz = -p.hx, cr = WK.crest(p, age);
    var Y = sg > 0 ? cr.yL : cr.yR, W = sg > 0 ? cr.wL : cr.wR, A = i < n ? (sg > 0 ? cr.aL : cr.aR) : 0;
    var slope = 0.86 * A / W, e0 = Math.max(WK.C.IN, -Y / W), fo0 = Math.max(0, Math.min(1, (slope - 0.11) / 0.15)) * Math.exp(-age / 1.8); // 砕ける白：急な・新しい波頭だけ
    var on = Math.min(1, age / 0.35) * (A > 0.004 ? 1 : A / 0.004), sAl = p.U * age;
    for (var j = 0; j < nc; j++) {
      var q = j / (nc - 1), e = e0 + (2.2 - e0) * (1 - Math.pow(1 - q, 1.3)), dd = sg * (Y + e * W), hh = A * WK.prof(e), k = i * nc + j; // 外の山の側ほど点を細かく
      o.pos[k * 3] = p.x + nx * dd; o.pos[k * 3 + 1] = Math.max(0, hh) + 0.004; o.pos[k * 3 + 2] = p.z + nz * dd;
      var gs = sg * A * WK.dprof(e) / W; o.nrm[k * 3] = -gs * nx; o.nrm[k * 3 + 1] = 1; o.nrm[k * 3 + 2] = -gs * nz;
      o.a[k] = on * (1 - Math.max(0, Math.min(1, (e > 0 ? e - 1.5 : e0 - e + 0.7) / 0.7)));
      o.fo[k] = WAKE_GRAD ? Math.max(0, hh) / WAKE_H1 : fo0 * Math.exp(-2 * e * e); o.s[k] = sAl; o.e[k] = e;
    }
  }
  ['position', 'nrm', 'a', 'fo', 's', 'e'].forEach(function (k) { o.g.attributes[k].needsUpdate = true; });
}
function drawFoam(o, pts, n, now) {
  for (var i = 0; i < WN; i++) {
    var p = pts[Math.min(i, n - 1)], age = now - p.t, nx = p.hz, nz = -p.hx, f = WK.foam(p, age), al = i < n ? f.a * Math.min(1, age / 0.1) : 0;
    for (var j = 0; j < 5; j++) {
      var u = -1 + j * 0.5, k = i * 5 + j;
      o.pos[k * 3] = p.x + nx * u * f.hw; o.pos[k * 3 + 1] = 0.012; o.pos[k * 3 + 2] = p.z + nz * u * f.hw;
      o.a[k] = al * (1 - 0.5 * Math.abs(u)); o.u[k] = u;
    }
  }
  o.g.attributes.position.needsUpdate = true; o.g.attributes.a.needsUpdate = true; o.g.attributes.u.needsUpdate = true;
}
function drawWake(src, R, now, show) {
  var n = src.pts.length, vis = !!show && n > 1;
  R.L.m.visible = R.R.m.visible = R.F.m.visible = vis;
  if (!vis) return;
  n = Math.min(WN, n);
  drawSide(R.L, src.pts, n, now, 1); drawSide(R.R, src.pts, n, now, -1); drawFoam(R.F, src.pts, n, now);
}

function waveH(x, z, t) {
  return 0.05 * Math.sin(x * 0.21 + z * 0.13 + t * 1.3) + 0.035 * Math.sin(-x * 0.17 + z * 0.29 + t * 1.7) + 0.02 * Math.sin(x * 0.43 - z * 0.37 + t * 2.3);
}
