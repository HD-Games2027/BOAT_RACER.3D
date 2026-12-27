// 一人称3D — スタンドの観客（CROWDV、130回目）：段ごとに横長の板を1枚ずつ置き、板の上に人の形を模様として描く（全部で36枚の三角形・1回の描画）
// ※ 描くだけ。混み具合は world.opt.crowd で受け取る：0〜1 の数、または { g 格（'一般' 'G3' 'G2' 'G1' 'SG'）, r レース番号 1〜12 }。渡さなければ K.DEF
var CROWDV = (function () {
  var K = { DEF: 0.5, G: { '一般': 0.3, G3: 0.42, G2: 0.58, G1: 0.75, SG: 0.92 }, R1: 0.35 };   // その日の12Rの混み具合（格ごと）と、1Rの割合。12Rへ向けて同じ幅で増える。値は仮
  // 混み具合：メイン（12R）に近いほど、格が高いほど多い
  function rate(q) {
    if (q == null) return K.DEF; if (typeof q === 'number') return UTL.clamp(q, 0, 1);
    var g = K.G[q.g] != null ? K.G[q.g] : K.G['一般'], r = UTL.clamp(q.r || 12, 1, 12); return g * (K.R1 + (1 - K.R1) * (r - 1) / 11);
  }
  // 板：段（6段）に3列ずつ。奥から順に並べて、手前が上に重なる。a＝列の番号
  var pos = [], row = [], idx = [], n = 0, r, j, X = 209, H = 1.8;
  for (r = 5; r >= 0; r--) for (j = 2; j >= 0; j--) {
    var y = 2.2 * (r + 1), z = 75.9 + r * 5 + j * 1.5; pos.push(-X, y, z, X, y, z, X, y + H, z, -X, y + H, z); for (var k = 0; k < 4; k++) row.push(r * 3 + j); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
  }
  var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('a', new THREE.BufferAttribute(new Float32Array(row), 1)); g.setIndex(idx);
  var U = { uT: { value: 0 }, uDen: { value: 0 }, uUp: { value: 0 }, uL: { value: new THREE.Color(1, 1, 1) }, uFog: { value: FOG }, uSea: { value: SEA }, uFl: { value: 0 }, uW: { value: 999 }, uX: { value: CRS.LINE_X } };
  var mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, extensions: { derivatives: true }, uniforms: U,
    vertexShader: 'attribute float a; varying vec3 v; varying float d; void main(){v=vec3(position.x,uv0(position.y),a);vec4 q=modelViewMatrix*vec4(position,1.0);d=-q.z;gl_Position=projectionMatrix*q;}'.replace('uv0(position.y)', 'mod(position.y+0.01,2.2)-0.01'),
    fragmentShader: [
      'varying vec3 v; varying float d; uniform float uT,uDen,uUp,uFl,uX,uW; uniform vec3 uL,uFog; uniform vec4 uSea;',
      'float h(vec2 p){p=fract(p*vec2(0.1031,0.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*43.7);}',
      // 服の色：白・灰・紺・黒・ベージュが多く、赤・青・黄が少し
      'vec3 cloth(float k){return k<0.2?vec3(0.86,0.87,0.88):k<0.36?vec3(0.50,0.52,0.55):k<0.54?vec3(0.13,0.17,0.27):k<0.68?vec3(0.10,0.10,0.11):k<0.8?vec3(0.70,0.62,0.50):k<0.87?vec3(0.70,0.16,0.15):k<0.94?vec3(0.18,0.38,0.68):vec3(0.86,0.70,0.22);}',
      'void main(){if(abs(v.x)>uW)discard;',
      ' float rw=floor(v.z+0.5),W=0.62,x=v.x/W+fract(rw*0.37),id=floor(x),p=(fract(x)-0.5)*W,px=fwidth(x);',
      ' float g1=h(vec2(floor(x/7.0),rw)),den=clamp(uDen*(1.2-0.5*abs(v.x-uX)/215.0-0.012*rw)+(g1-0.5)*1.2*uDen*(1.0-uDen),0.0,0.96);',   // ゴールの線に近い所と下の段から埋まる。組ごとにむら
      ' float k=h(vec2(id,rw*1.7+3.0)),on=step(k,den);if(on<0.5&&px<0.45)discard;',   // 空いた席は早く抜ける
      ' float c=h(vec2(id*1.3+7.0,rw)),s=h(vec2(id+0.5,rw*2.3)),stand=step(s,uUp*0.9);',
      ' float hop=stand*uUp*0.16*abs(sin(uT*(5.0+2.0*c)+c*40.0)),top=mix(1.02,1.5,stand)+0.14*(s-0.5)+hop,sway=0.02*sin(uT*1.3+c*30.0),q=p-sway*step(0.4,v.y);',
      ' float hd=length(vec2(q,(v.y-top)*0.86)),e=max(fwidth(v.y),0.004),m=1.0-smoothstep(0.13-e,0.13+e,hd);',
      ' float bw=0.24*(1.0-smoothstep(top-0.27,top-0.14,v.y))*step(0.0,v.y),b=(1.0-smoothstep(bw-px*W,bw+px*W+0.001,abs(q)))*step(0.001,bw);',
      ' float arm=stand*uUp*step(0.45,c)*(1.0-smoothstep(0.04,0.06+e,abs(abs(q)-0.2-0.05*sin(uT*7.0+c*50.0)*(v.y-top+0.2))))*step(top-0.25,v.y)*(1.0-smoothstep(top+0.25,top+0.3,v.y));',   // 手を振る
      ' vec3 skin=vec3(0.80,0.62,0.49),hair=c<0.75?vec3(0.09,0.08,0.08):cloth(s),cl=cloth(fract(c*7.31+s));',
      ' vec3 col=mix(cl,v.y>top+0.03?hair:skin,m);col=mix(col,skin,arm*(1.0-max(m,b)));float al=max(max(m,b),arm)*on;',
      // 遠くて1人が画面の点より細いとき：何人かをまとめた色と、埋まり具合の濃さにする（ちらつき止め）
      ' float far=smoothstep(0.45,1.3,px),lod=max(1.0,floor(px*2.0+0.5)),gi=floor(x/(lod*2.0));',
      ' vec3 fc=mix(vec3(0.40,0.38,0.38),cloth(h(vec2(gi,rw+0.3))),0.3);float fa=den*0.86*(1.0-smoothstep(0.95+0.3*uUp,1.25+0.35*uUp,v.y));',
      ' col=mix(col,fc,far);al=mix(al,fa,far);if(al<0.02)discard;',
      ' col*=uL*(0.62+0.38*smoothstep(0.0,0.9,v.y));',   // 前の人の陰になる足もとは暗い
      ' if(uFl>0.0){float ft=floor(uT*9.0),f=h(vec2(floor(x/2.0)+ft*17.0,rw*3.1+ft));if(f<uFl*0.012)col+=vec3(1.6)*exp(-6.0*length(vec2((fract(x/2.0)-0.5)*1.2,v.y-1.25)))*on;}',   // カメラの光
      ' float fg=smoothstep(uSea.x,uSea.y,d);gl_FragColor=vec4(mix(col,uFog,fg),al);}'
    ].join('\n')
  });
  var mesh = new THREE.Mesh(g, mat), up = 0; mesh.frustumCulled = false; mesh.renderOrder = 1; SHORE_G.add(mesh);
  var A = new THREE.Color(), B = new THREE.Color(), o = { up: 0, flash: 0 };   // o＝ウイニングランなどが入れる：立ち上がって手を振る割合・カメラの光
  function frame(dt, t) {
    var q = rate(world.opt.crowd); U.uDen.value = q; mesh.visible = q > 0.005; if (deck) deck.visible = mesh.visible; if (!mesh.visible) return;
    up += (o.up - up) * Math.min(1, dt * 2); U.uUp.value = up; U.uFl.value = o.flash; U.uT.value = t % 1000;
    // 明るさ：屋根の下なので空の明るさが主。低い日が水面側から差すときは日の色が乗る。夜はスタンドの照明
    A.copy(skyLight.color).add(B.copy(skyLight.groundColor)).multiplyScalar(0.62 * skyLight.intensity);
    if (SUN.y > 0) A.add(B.copy(sun.color).multiplyScalar(sun.intensity * 0.7 * Math.max(0, -(SUN.x * STP.w + SUN.z * STP.z)))); U.uL.value.copy(A).addScalar(0.34 * NT.y * (1 - NT.x) / 0.56);
  }
  // 席の数を場の形に合わせる（scenery.js）。q＝{ n 下からの段の数, w 左右の端 [m], up 2階席の [高さ, 奥行] のずれ }。null なら6段・左右209m
  var deck = null;
  function seat(q) {
    var n = q ? q.n : 6; g.setDrawRange((6 - n) * 18, n * 18); U.uW.value = q ? q.w : 999; if (deck) { SHORE_G.remove(deck); deck = null; }
    if (q && q.up) { deck = new THREE.Mesh(g, mat); deck.position.set(0, q.up[0], q.up[1]); deck.frustumCulled = false; deck.renderOrder = 1; SHORE_G.add(deck); }
  }
  return { K: K, rate: rate, frame: frame, seat: seat, o: o };
})();
