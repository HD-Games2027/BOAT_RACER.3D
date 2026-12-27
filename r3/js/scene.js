// 一人称3D 操作確認 — 画面の土台：レンダラー・カメラ・光・画質・水面・コース（マーク・壁・ブイ・スタンド）
// ※ 画面のファイル（scene〜main）はページ全体で変数を共有し、index.html の順に実行する。phys・autopilot・assist・wake は単独のモジュール（node でも読める）
var P = PH.P, D = PH.D;
var cvs = document.getElementById('cv');
var renderer = new THREE.WebGLRenderer({ canvas: cvs, antialias: true, powerPreference: 'high-performance' });
var scene = new THREE.Scene();
var SKY = new THREE.Color(0xa9cfe6), FOG = new THREE.Color(0xc4dbe8);
scene.background = SKY;
scene.fog = new THREE.Fog(FOG, 120, 650);
// 水面の色で共通に使う値（雨のとき rain_draw.js が変える）。SEA：かすみの始まり・終わり [m]、日の照り返し 0〜1、雨粒の輪の多さ 0〜1。SEASKY：水面に映る空の色
var SEA = new THREE.Vector4(scene.fog.near, scene.fog.far, 1, 0), SEASKY = new THREE.Color(0xcfe4f0);
// スタンドの日陰（126回目。値は sun_draw.js が入れる）：水面の点から太陽の方へ線を引き、スタンドの屋根の前の縁より下を通るなら日陰。STS：太陽の向き（スタンドから見た x・高さ・奥）と、日陰があるか。STP：スタンドの位置 x・z と向きの cos・sin。SHADE_GL は sun_draw.js の shade() と同じ式
var STS = new THREE.Vector4(0, 1, 0, 0), STP = new THREE.Vector4(0, 0, 1, 0), ROOF = { y: 19.6, z: 75, x: 215 };
var SHADE_GL = 'uniform vec4 uSts,uStp; float shade(vec3 w){if(uSts.w<0.5)return 0.0;vec2 q=w.xz-uStp.xy;vec2 l=vec2(q.x*uStp.z-q.y*uStp.w,q.x*uStp.w+q.y*uStp.z);float t=(' + ROOF.z.toFixed(1) + '-l.y)/uSts.z;if(t<0.0)return 1.0;float b=0.3+t*0.006,x=l.x+t*uSts.x;return (1.0-smoothstep(' + ROOF.y.toFixed(1) + '-b,' + ROOF.y.toFixed(1) + '+b,w.y+t*uSts.y))*(1.0-smoothstep(' + ROOF.x.toFixed(1) + '-b,' + ROOF.x.toFixed(1) + '+b,abs(x)));}';
// 夜と照明（127回目。値は night_draw.js が入れる）。NT：水の中の色の明るさ・照明の強さ・白い泡やしぶきの明るさ・未使用。昼は 1,0,1
//  水面への照明の映り込み：照明は決まった間隔で一列に並ぶので、反射した光の線が照明の列の面に当たる所を1回だけ計算し、間隔の余りで一番近い照明からのずれを出す（数だけ繰り返さない）
var NT = new THREE.Vector4(1, 0, 1, 0), LAMP = { gap: 42, y: 22, z: 74, y2: 13, z2: -104 };   // 照明の間隔・スタンド側の高さと位置・向こう岸のポールの高さと位置 [m]
var LAMP_GL = 'uniform vec4 uNt; float lampRow(vec2 l,vec3 r,float z,float y){float t=(z-l.y)/r.z;if(t<=0.0)return 0.0;float s=0.6+t*0.028,dx=l.x+t*r.x,dy=(t*r.y-y)/(1.2+t*0.17);if(abs(dx)>215.0)return 0.0;dx=(fract(dx/' + LAMP.gap.toFixed(1) + ')-0.5)*' + LAMP.gap.toFixed(1) + '/s;return exp(-dx*dx-dy*dy)*(0.35+10.0/(10.0+t*0.4));}'
 + 'vec3 lamps(vec3 w,vec3 r){vec2 q=w.xz-uStp.xy;vec2 l=vec2(q.x*uStp.z-q.y*uStp.w,q.x*uStp.w+q.y*uStp.z);vec3 R=vec3(r.x*uStp.z-r.z*uStp.w,r.y,r.x*uStp.w+r.z*uStp.z);return vec3(0.93,0.97,1.0)*uNt.y*(R.z>0.0?lampRow(l,R,' + LAMP.z.toFixed(1) + ',' + LAMP.y.toFixed(1) + '):0.8*lampRow(l,R,' + LAMP.z2.toFixed(1) + ',' + LAMP.y2.toFixed(1) + '));}';
var camera = new THREE.PerspectiveCamera(70, 1, 0.05, 1500);
camera.rotation.order = 'YXZ';
var skyLight = new THREE.HemisphereLight(0xdbeeff, 0x2f4a55, 0.64); scene.add(skyLight);
var sun = new THREE.DirectionalLight(0xfff0d8, 0.96);
var SUN = new THREE.Vector3(-0.45, 0.62, 0.64).normalize();   // 太陽の方向（初期値は高さ約38°。場の方位・日付・時刻を渡すと sun_draw.js が計算して入れる）。空の太陽・影・水面の照り返し・物の明るい側は、全部これを使う
sun.position.copy(SUN).multiplyScalar(100); scene.add(sun);

// ---------- 画質 ----------
var Q = { high: { dpr: 2, seg: 1.0 }, mid: { dpr: 1.5, seg: 0.6 }, low: { dpr: 1, seg: 0.35 } };
var qMode = 'auto', qNow = 'mid';
function applyQ(q) {
  qNow = q;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q[q].dpr));
  buildWater(Q[q].seg); if (typeof rebuildWake === 'function' && wakeR) rebuildWake({ high: 11, mid: 9, low: 7 }[q]); resize();
  document.getElementById('qNow').textContent = { high: '高', mid: '中', low: '低' }[q] + (qMode === 'auto' ? '（自動）' : '');
}

// ---------- 水面 ----------
var water, waterMat = new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 }, uSun: { value: SUN }, uSunC: { value: sun.color }, uFog: { value: FOG }, uSky: { value: SEASKY }, uSea: { value: SEA }, uSts: { value: STS }, uStp: { value: STP }, uNt: { value: NT }, uDeep: { value: new THREE.Color(0x1d4d5e) }, uShal: { value: new THREE.Color(0x3b7d86) }, uWv: { value: new THREE.Vector4(1, 0, 0, 0) } },   // uWv：風波の進む向き x・z、波高 [m]、白波の量（60回目。env_ui.js）
  vertexShader: [
    'uniform float uT; varying vec3 vW;',
    'float h(vec2 p){return 0.05*sin(dot(p,vec2(0.21,0.13))+uT*1.3)+0.035*sin(dot(p,vec2(-0.17,0.29))+uT*1.7)+0.02*sin(dot(p,vec2(0.43,-0.37))+uT*2.3);}',
    'void main(){vec4 w=modelMatrix*vec4(position,1.0);w.y+=h(w.xz);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}'
  ].join('\n'),
  fragmentShader: [
    'uniform float uT; uniform vec3 uSun,uSunC,uFog,uSky,uDeep,uShal; uniform vec4 uWv,uSea; varying vec3 vW;', SHADE_GL, LAMP_GL,
    'float nz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);vec4 k=vec4(0.0,1.0,57.0,58.0)+dot(i,vec2(1.0,57.0));k=fract(sin(k)*43758.5453);return mix(mix(k.x,k.y,f.x),mix(k.z,k.w,f.x),f.y);}',
    'vec2 g(vec2 p,vec2 k,float a,float s){float t=dot(p,k)+uT*s;return a*k*cos(t);}',
    // 雨粒の輪：升目ごとに1つ、ずらした時刻に広がって消える（uSea.w＝輪が出る升目の割合）
    'vec2 drop(vec2 p,float o){vec2 i=floor(p);float h=fract(sin(dot(i,vec2(12.71,31.17))+o)*4375.85),t=uT*1.8+h*7.0,k=fract(sin(h*91.7+floor(t))*437.58);t=fract(t);vec2 q=fract(p)-0.5-0.3*vec2(k-0.5,h-0.5);float r=length(q)+0.001,w=(r-t*0.32)*16.0;return step(k,uSea.w)*q/r*w*exp(-w*w)*(1.0-t);}',
    'void main(){vec2 p=vW.xz;vec2 d=vec2(0.0);',
    'd+=g(p,vec2(0.21,0.13),0.05,1.3);d+=g(p,vec2(-0.17,0.29),0.035,1.7);d+=g(p,vec2(0.43,-0.37),0.02,2.3);',
    'd+=g(p,vec2(1.7,0.9),0.012,3.1);d+=g(p,vec2(-1.1,2.3),0.009,3.9);d+=g(p,vec2(3.1,-2.6),0.006,5.2);d+=g(p,vec2(-4.7,-3.3),0.004,6.1);',
    'vec3 v=normalize(cameraPosition-vW);float dist=length(cameraPosition-vW);vec2 e=uWv.xy;vec2 q=vec2(-e.y,e.x);float cap=0.0;',
    'if(uWv.z>0.001){float A=uWv.z*0.5*(1.0-smoothstep(40.0,220.0,dist))*(0.55+0.9*nz(p*0.23+e*uT*-0.3));d+=g(p,e*4.6+q*0.9,A*0.55,-6.7);d+=g(p,e*3.3-q*1.3,A*0.6,-5.9);d+=g(p,e*6.9+q*2.1,A*0.25,-8.4);',
    'vec2 c=vec2(dot(p,e)-uT*1.6,dot(p,q));cap=uWv.w*smoothstep(0.74-0.12*uWv.w,0.90,0.65*nz(c*vec2(1.5,0.5))+0.35*nz(c*vec2(4.7,1.9)))*smoothstep(0.35,0.65,nz(c*0.16+7.0))*(1.0-smoothstep(60.0,260.0,dist));}',
    'if(uSea.w>0.001&&dist<30.0){float k=0.9*(1.0-smoothstep(8.0,30.0,dist));d+=k*(drop(p*2.6,0.0)+drop(p*4.1+3.7,1.7));}',
    'vec3 n=normalize(vec3(-d.x,1.0,-d.y));',
    'float shd=shade(vW),lit=uSea.z*(1.0-shd);float fr=pow(1.0-max(dot(n,v),0.0),4.0);fr=mix(0.04,1.0,fr);',
    'vec3 base=mix(uDeep,uShal,0.5+0.5*n.x)*(1.0-0.42*shd)*uNt.x;vec3 col=mix(base,uSky*(1.0-0.22*shd),fr*0.85);',
    // 日の照り返し：波の傾きがちょうど太陽を映す向きになる割合（gl。傾きのばらつきは風波が高いほど大きい＝光の帯が広がる）と、その中で点々と光るきらめき、太陽のまわりの明るい空の映りこみ
    'vec3 r=reflect(-v,n);float rs=max(dot(r,uSun),0.0),sp=pow(rs,120.0)*0.8;if(lit>0.001){vec3 H=normalize(v+uSun);vec2 e2=H.xz/H.y+d;float s2=0.006+0.0052*uWv.z*90.0,gl=exp(-dot(e2,e2)/(2.0*s2))*(0.35+0.65*fr);sp+=pow(rs,7.0)*0.07;if(gl>0.004){float k=exp2(floor(log2(90.0/max(dist,2.0))))*3.0;vec2 c=floor(p*k);float h1=fract(sin(dot(c,vec2(12.99,78.23)))*43758.55),tw=fract(h1*7.3+uT*(1.5+2.0*h1));vec2 fc=fract(p*k)-0.5;sp+=gl*(0.32+6.0*step(0.80,h1)*(1.0-smoothstep(0.0,0.45,length(fc)))*exp(-tw*7.0));}}col+=uSunC*min(sp,1.6)*lit;if(uNt.y>0.001)col+=lamps(vW,r)*(0.5+0.9*fr);col=mix(col,vec3(0.93,0.97,0.98)*uNt.z,cap*0.8);',
    'float f=smoothstep(uSea.x,uSea.y,dist);gl_FragColor=vec4(mix(col,uFog,f),1.0);}'
  ].join('\n')
});
function buildWater(seg) {
  if (water) { scene.remove(water); water.geometry.dispose(); }
  var g = new THREE.PlaneGeometry(1400, 900, Math.round(280 * seg), Math.round(180 * seg));
  g.rotateX(-Math.PI / 2);
  water = new THREE.Mesh(g, waterMat); scene.add(water);
}

// ---------- コース ----------
var M1 = CRS.M1, M2 = CRS.M2; // 位置は course.js
// 上へ伸びる光（マーク・転覆した艇 wreck_light.js で共通）。geo：高さ BEAM_H の筒（y＝±BEAM_H/2）。下の3割は濃いまま、上へ徐々に薄れて先端で消える。遠くからも見えるよう霧をかけない
var BEAM_H = 10;
function beam(geo, col, op, add) {
  var p = geo.attributes.position, c = new Float32Array(p.count * 4);
  for (var i = 0; i < p.count; i++) { var h = (p.getY(i) / BEAM_H + 0.5 - 0.3) / 0.7; c[4 * i] = c[4 * i + 1] = c[4 * i + 2] = 1; c[4 * i + 3] = h <= 0 ? 1 : 1 - h; }   // 頂点ごとの透け具合
  geo.setAttribute('color', new THREE.BufferAttribute(c, 4));
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, vertexColors: true, transparent: true, opacity: op, depthWrite: false, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
}
function mark(m) {
  var g = new THREE.Group();
  var or = new THREE.MeshLambertMaterial({ color: 0xd8262c }), wh = new THREE.MeshLambertMaterial({ color: 0xf4f4f0 });
  // 公式の寸法：幅110cm・高さ95cm・3段の浮き（赤と白）。水の下に0.2m沈めておく（波で底が見えないように）
  [[0.55, 0.50, -0.2, 0.34, or], [0.42, 0.36, 0.34, 0.66, wh], [0.28, 0.16, 0.66, 0.95, or]].forEach(function (k) {
    var a = new THREE.Mesh(new THREE.CylinderGeometry(k[1], k[0], k[3] - k[2], 24), k[4]); a.position.y = (k[2] + k[3]) / 2; g.add(a);
  });
  // 33回目w：マークの上に赤い光の柱。75回目：5→10m
  function pillar(r, seg, col, op, add) { var b = beam(new THREE.CylinderGeometry(r, r, BEAM_H, seg, 10, true), col, op, add); b.position.y = 0.95 + BEAM_H / 2; g.add(b); }
  pillar(0.07, 10, 0xff3030, 1, false); pillar(0.22, 14, 0xff2020, 0.35, true);
  g.position.set(m.x, 0, m.z); scene.add(g);
}
mark(M1); mark(M2);
// 1マーク〜2マークの間の帯は barrier_draw.js
// 外側の小さいブイ（速さの目安）
var NIGHTM = [];   // 夜に自分で少し光らせる物（[材質, 明るさ]。照明が当たっている分。night_draw.js）
var bg = new THREE.SphereGeometry(0.35, 10, 8), bm = new THREE.MeshLambertMaterial({ color: 0xffb21a });
var buoys = [];
for (var x = -230; x <= 230; x += 20) buoys.push([x, -78]);
for (var z = -78; z <= 62; z += 20) { buoys.push([245, z]); if (z < 20) buoys.push([-258, z]); }   // 2M側は、ピット（z≧24）と回り込む艇の外に置く
var bInst = new THREE.InstancedMesh(bg, bm, buoys.length), mtx = new THREE.Matrix4();
buoys.forEach(function (b, i) { mtx.makeTranslation(b[0], 0.15, b[1]); bInst.setMatrixAt(i, mtx); });
scene.add(bInst);
// スタンド（SHORE_G＝スタンド側の物をまとめた親。場の形に合わせて venue_draw.js が動かす）
var SHORE_G = new THREE.Group(); scene.add(SHORE_G);
var st = new THREE.Group(), gm = new THREE.MeshLambertMaterial({ color: 0x9aa3a8 }), gm2 = new THREE.MeshLambertMaterial({ color: 0x6f7a80 });
for (var r = 0; r < 6; r++) { var s1 = new THREE.Mesh(new THREE.BoxGeometry(420, 2.2, 6), r % 2 ? gm : gm2); s1.position.set(0, 1.1 + r * 2.2, 78 + r * 5); st.add(s1); }
var roof = new THREE.Mesh(new THREE.BoxGeometry(430, 1.2, 40), new THREE.MeshLambertMaterial({ color: 0xe8ecef })); roof.position.set(0, 19, 95); st.add(roof);
var wall = new THREE.Mesh(new THREE.BoxGeometry(520, 1.0, 1.5), new THREE.MeshLambertMaterial({ color: 0x324048 })); wall.position.set(0, 0.3, 70); st.add(wall);
SHORE_G.add(st);
// 大時計
var ck = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 0.6, 40), new THREE.MeshLambertMaterial({ color: 0xffffff }));
NIGHTM.push([ck.material, 0.85], [bm, 0.35], [gm, 0.26], [gm2, 0.2], [roof.material, 0.16]);   // 大時計は内側から照らす
ck.rotation.x = Math.PI / 2; ck.position.set(-40, 14, 68); SHORE_G.add(ck);
var ckp = new THREE.Mesh(new THREE.BoxGeometry(0.6, 9, 0.6), gm2); ckp.position.set(-40, 4.5, 68.5); SHORE_G.add(ckp);
// 標識ポール
[[-20, 62], [20, 62], [60, 62]].forEach(function (p) { var pl = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 8, 8), new THREE.MeshLambertMaterial({ color: 0xf2f2f2 })); pl.position.set(p[0], 4, p[1]); SHORE_G.add(pl); });
// 遠くの陸
var land = new THREE.Mesh(new THREE.BoxGeometry(1600, 14, 40), new THREE.MeshLambertMaterial({ color: 0x5f7f62 })); land.position.set(0, 5, -470); scene.add(land);
