// 一人称3D — 空と雲（SKYV、126回目）：晴れ＝青空に浮かぶ雲、曇り・雨＝空をおおう雲。雲は風が吹いていく向きへ流れる
// ※ 雲の絵は最初に1枚だけ計算し、空の丸い面へ貼って動かす（毎コマの計算は、ずらす量だけ）。空・かすみの色は scene.js の SKY・FOG（天気で rain_draw.js が変える）
var SKYV = (function () {
  var N = 256, K = { TILE: 5200, H: 1000, COVER: 0.36 };   // 雲の絵1枚の幅・雲の底の高さ [m]、晴れの日の雲の量（空の割合）
  // 雲の絵：大きさの違うなめらかなむらを5段重ねる。端がつながるように作る。R＝こさ（割合に直す。0.7＝こい方から3割の境目）
  var D8 = (function () {
    var f = new Float32Array(N * N), o, x, y, A = 1, rnd = UTL.rng(20261227);
    for (o = 0; o < 5; o++, A *= 0.55) {
      var c = 4 << o, g = new Float32Array(c * c), i; for (i = 0; i < c * c; i++) g[i] = rnd();
      for (y = 0; y < N; y++) for (x = 0; x < N; x++) { var u = x * c / N, v = y * c / N, a = u | 0, b = v | 0, s = u - a, t = v - b, a1 = (a + 1) % c, b1 = (b + 1) % c; s = s * s * (3 - 2 * s); t = t * t * (3 - 2 * t); f[y * N + x] += A * ((g[b * c + a] * (1 - s) + g[b * c + a1] * s) * (1 - t) + (g[b1 * c + a] * (1 - s) + g[b1 * c + a1] * s) * t); }
    }
    var srt = Float32Array.from(f).sort(), d = new Uint8Array(N * N * 4), lo, hi, m; for (i = 0; i < N * N; i++) { lo = 0; hi = N * N - 1; while (lo < hi) { m = lo + hi >> 1; if (srt[m] < f[i]) lo = m + 1; else hi = m; } d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = 255 * lo / (N * N); d[4 * i + 3] = 255; } return d;
  })();
  var tx = new THREE.DataTexture(D8, N, N, THREE.RGBAFormat); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.magFilter = THREE.LinearFilter; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.generateMipmaps = true; tx.needsUpdate = true;
  var U = { uTex: { value: tx }, uSun: { value: SUN }, uFog: { value: FOG }, uSky: { value: SKY }, uOff: { value: new THREE.Vector2() }, uC: { value: new THREE.Vector4(K.COVER, 0, 0, 0) }, uN: { value: new THREE.Vector4(0, 0, 0, 0) } };   // uN：暗さ 0〜1、夕焼けの強さ、照明が雲や空気を照らす明るさ
    // uC：雲の量、くもり空か（0/1）、暗さ、1＝画質が低いので雲の陰影を省く
  var dome = new THREE.Mesh(new THREE.SphereGeometry(1100, 24, 16), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 d; void main(){d=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.0);}',
    fragmentShader: ['uniform sampler2D uTex; uniform vec3 uSun,uFog,uSky; uniform vec2 uOff; uniform vec4 uC,uN; varying vec3 d;',
      'void main(){vec3 v=normalize(d);float y=max(v.y,0.0);vec3 c=mix(uFog,uSky,smoothstep(0.0,0.30,y));c=mix(c,uSky*vec3(0.62,0.80,0.96),(1.0-uC.y)*smoothstep(0.12,0.95,y)*0.85);',
      'if(y>0.004){vec2 q=v.xz/(y+0.06)*' + (K.H / K.TILE).toFixed(4) + '+uOff;float a=texture2D(uTex,q).r*0.72+texture2D(uTex,q*2.7+0.37).r*0.28;',   // y+0.06：地球の丸みの分、水平線の近くでも細かくなりすぎない
      'vec2 L=normalize(uSun.xz+1e-4)*0.012;float b=uC.w>0.5?a:texture2D(uTex,q+L).r*0.72+texture2D(uTex,(q+L)*2.7+0.37).r*0.28,far=smoothstep(0.01,0.16,y);',
      'float e=1.0-uC.x,m=smoothstep(e-0.02,e+0.20,a),sh=clamp(0.80+(a-b)*2.6-(a-e)*0.55,0.0,1.0);',    // 太陽の側が明るく、厚い所の底は暗い
      'vec3 cl=mix(vec3(0.66,0.72,0.78),vec3(1.0,0.99,0.97),sh);float gl=pow(max(dot(v,uSun),0.0),6.0);cl+=vec3(0.10,0.08,0.04)*gl;cl=mix(cl,cl*vec3(1.0,0.66,0.52),uN.y*0.8)*(1.0-0.93*uN.x);',
      'vec3 fine=mix(c,cl,m*far*0.93);vec3 dull=c*(1.0+(0.5-a)*0.34*far+(a-b)*0.7*far)*(1.0-uC.z*smoothstep(0.1,0.8,y));c=mix(fine,dull,uC.y);}',
      // 夕焼け：日の沈む方の水平線に近いほど赤く、上へ薄れる。照明：水平線の近くの空気がうっすら明るい
      'float az=max(dot(normalize(v.xz+1e-4),normalize(uSun.xz+1e-4)),0.0);c+=vec3(0.95,0.36,0.10)*uN.y*(0.25+0.75*az*az)*exp(-y*7.0)*(1.0-0.75*uC.y)*(1.0-0.35*uN.x)*0.62;c+=vec3(0.05,0.065,0.085)*uN.z*exp(-y*5.0);',
      'gl_FragColor=vec4(c,1.0);}'].join('\n')
  })); dome.frustumCulled = false; dome.renderOrder = 100; scene.add(dome);   // renderOrder：不透明な物の最後に描き、水面や艇で隠れる所は計算しない
  var vx = 0, vz = 0, clr = 1;
  function set(c) {
    var dull = !!(c && (c.rain || c.cloud)), w = c ? c.ws : 0; U.uC.value.set(K.COVER, dull ? 1 : 0, c && c.rain ? 0.05 + 0.03 * c.rain : 0, 0);
    // 上空の風は水面の約1.5倍（仮。地面のこすれが少ない分）。無風の日もゆっくり流れる
    var s = Math.max(2, w * 1.5), a = !w ? 0.6 : c.dir === 'tail' ? 0 : c.dir === 'head' ? Math.PI : c.dir === 'left' ? Math.PI / 2 : -Math.PI / 2; vx = s * Math.cos(a); vz = s * Math.sin(a);
    U.uOff.value.set(Math.random(), Math.random()); if (!dull) for (var i = 0; i < 40 && look() > K.COVER * 0.5; i++) U.uOff.value.set(Math.random(), Math.random()); clr = dull ? 0 : 1 - look();   // 晴れは、太陽が出ている所から始める
  }
  function at(u, v) { u -= Math.floor(u); v -= Math.floor(v); return D8[4 * ((v * N | 0) * N + (u * N | 0))] / 255; }
  // 太陽の所の雲のこさ 0〜1（絵と同じ式）
  function look() { var k = K.H / K.TILE / (SUN.y + 0.06), o = U.uOff.value, x = SUN.x * k + o.x, z = SUN.z * k + o.y, e = 1 - K.COVER; return UTL.smooth((at(x, z) * 0.72 + at(x * 2.7 + 0.37, z * 2.7 + 0.37) * 0.28 - e + 0.02) / 0.22); }
  function frame(dt) { var o = U.uOff.value; U.uC.value.w = qNow === 'low' ? 1 : 0; o.x = (o.x - vx * dt / K.TILE + 1) % 1; o.y = (o.y - vz * dt / K.TILE + 1) % 1; if (!U.uC.value.y) clr += (1 - look() - clr) * Math.min(1, dt * 1.5); }
  return { K: K, N: U.uN.value, set: set, frame: frame, clear: function () { return clr; } };
})();
