// 一人称3D — 川の流れの見え方（FLOWV）：水に浮いた泡と、ブイの下流の筋を、流れの速さで動かす
// 描くだけ。世界（world.opt.flow＝1マークの向きへの流れ [m/s]）を読むだけで、走りには影響しない。流れのない場では何も描かない
var FLOWV = (function () {
  var K = { N: 700, R: 50, L: 0.8, W: 0.2, A: 0.6, BL: 5 };   // 泡の数・艇のまわりの範囲 [m]・泡の長さと幅 [m]・濃さ、ブイの筋の長さ [m]（秒速0.3m のとき）
  var x = 0, v = -1, MOD = 20000, G = new THREE.Group(); G.visible = false; scene.add(G);
  // 波は水の上を秒速5mほどで進むので、秒速0.3m の流れは波では見えない。水に浮いた物で見せる。高さは水面・引き波と同じ h（wake_draw.js）
  var U = waterMat.uniforms, u = { uT: U.uT, uFl: { value: 0 }, uNt: U.uNt, uC: { value: new THREE.Vector2() }, uA: { value: K.A } };
  function mat(vs, fs) { return new THREE.ShaderMaterial({ uniforms: u, vertexShader: WAKE_SH_H + 'uniform float uFl;' + vs, fragmentShader: 'uniform vec3 uNt; uniform float uA,uT;' + fs, transparent: true, depthWrite: false, side: THREE.DoubleSide }); }
  // 泡：四角を1枚の形にまとめ、艇のまわり ±R m に繰り返して並べる（描画1回・CPUの計算なし）。向きは流れにほぼ沿う
  (function () {
    var p = [], q = [], id = [], i, s = 7; function rnd() { return (s = (s * 16807) % 2147483647) / 2147483647; }
    for (i = 0; i < K.N; i++) { var a = rnd() * 2 * K.R, b = rnd() * 2 * K.R, k = 0.5 + rnd(), t = rnd(); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (e) { p.push(a, 0, b); q.push(e[0], e[1], k, t); }); id.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2); }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('q', new THREE.Float32BufferAttribute(q, 4)); g.setIndex(id);
    var m = new THREE.Mesh(g, mat('attribute vec4 q; uniform vec2 uC; varying vec2 vQ; varying float vF,vS; void main(){vS=q.w*40.0;vec2 p=position.xz+vec2(uFl,0.0);p=uC+mod(p-uC+' + K.R + '.0,' + 2 * K.R + '.0)-' + K.R + '.0;float r=q.w-0.5,c=cos(r),s=sin(r);vec2 o=q.xy*vec2(' + K.L.toFixed(2) + ',' + K.W.toFixed(2) + ')*q.z;p+=vec2(o.x*c-o.y*s,o.x*s+o.y*c);vQ=q.xy;vF=1.0-smoothstep(' + (K.R * 0.45).toFixed(1) + ',' + (K.R * 0.95).toFixed(1) + ',distance(p,uC));gl_Position=projectionMatrix*viewMatrix*vec4(p.x,h(p)+0.03,p.y,1.0);}',
      'varying vec2 vQ; varying float vF,vS; void main(){float n=0.7*sin(vQ.x*5.0+vS+1.8*sin(vQ.y*2.3+vS*1.7))+0.5*sin(vQ.x*3.1-vQ.y*3.7+vS*2.3);float a=(1.0-smoothstep(0.2,1.0,length(vQ)))*smoothstep(-0.8,0.8,n)*vF*uA;if(a<0.01)discard;gl_FragColor=vec4(vec3(0.90,0.96,0.97)*uNt.z,a);}'));
    m.frustumCulled = false; m.renderOrder = 1; G.add(m);
  })();
  // ブイの下流の筋：左右2本が下流へ薄れていく（渦が流れていくように濃さを揺らす）
  var tails = null;
  function build() {
    if (tails) { G.remove(tails); tails.geometry.dispose(); } var p = [], q = [], id = [], n = 0, V = CRS.V, d = Math.sign(v), L = K.BL * Math.min(2.5, Math.sqrt(Math.abs(v) / 0.3));
    function one(bx, bz, r) { [-1, 1].forEach(function (sd) { for (var i = 0; i <= 8; i++) { var k = i / 8, X = bx + d * (k * L * (0.5 + r)), Z = bz + sd * (r * 0.95 + k * r * 0.7), w = 0.05 + 0.10 * k; p.push(X, 0, Z - w, X, 0, Z + w); q.push(k, -1, k, 1); if (i) { id.push(n - 2, n - 1, n, n, n - 1, n + 1, n - 2, n, n - 1, n, n + 1, n - 1); } n += 2; } }); }
    [CRS.M1, CRS.M2].forEach(function (m) { one(m.x, m.z, 0.55); }); one(CRS.BUOY_X, 0, 0.45);
    buoys.forEach(function (b) { one(b[0], V.tilt ? Math.max(CRS.bankZ(b[0]) + 5, Math.min(CRS.standZ(b[0]) - 4, b[1])) : b[1], 0.35); });
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('q', new THREE.Float32BufferAttribute(q, 2)); g.setIndex(id);
    tails = new THREE.Mesh(g, mat('attribute vec2 q; varying vec2 vQ; varying float vX; void main(){vQ=q;vX=position.x-uFl;gl_Position=projectionMatrix*viewMatrix*vec4(position.x,h(position.xz)+0.035,position.z,1.0);}',
      'varying vec2 vQ; varying float vX; void main(){float a=(1.0-vQ.x)*(1.0-vQ.y*vQ.y)*(0.55+0.45*sin(vX*5.0))*0.75;gl_FragColor=vec4(vec3(0.90,0.96,0.97)*uNt.z,a);}'));
    tails.frustumCulled = false; tails.renderOrder = 1; G.add(tails);
  }
  // 毎コマ（main.js）。dt＝絵の経過時間 [s]
  function frame(dt) {
    var f = world.opt.flow || 0; if (f !== v) { v = f; G.visible = !!f; document.body.classList.toggle('flow', !!f); if (f) build(); else x = 0; }
    if (!f) return; x += f * dt; if (Math.abs(x) > MOD) x -= Math.sign(x) * MOD; u.uFl.value = x; u.uC.value.set(camera.position.x, camera.position.z);
  }
  // 出走前の画面などに出す言葉
  function text(f) { return !f ? '' : '・流れ ' + (f > 0 ? '1マークへ' : '2マークへ') + Math.abs(f) + 'm'; }
  // 真上の画（top_view.js）：水に浮いた泡とブイの下流の筋。c は「1＝1m」の座標、V 見えている範囲、T 絵の時計 [s]
  function top(c, V, T, f) {
    if (!f || V.sc < 1.6) return; var S = 14, o = f * T, x0 = Math.floor((V.x0 - o) / S), x1 = Math.ceil((V.x0 + V.w - o) / S), y0 = Math.floor(V.y0 / S), y1 = Math.ceil((V.y0 + V.h) / S), i, j, d = Math.sign(f);
    function hs(a, b) { var q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return q - Math.floor(q); }
    c.strokeStyle = 'rgba(225,244,250,.32)'; c.lineCap = 'round'; c.lineWidth = Math.max(0.16, 1.4 / V.sc); c.beginPath();
    for (i = x0; i < x1; i++) for (j = y0; j < y1; j++) { var y = (j + hs(j, i)) * S; if (y < TOPW.T || y > TOPW.B) continue; var X = (i + hs(i, j)) * S + o, a = hs(i * 3, j * 5) - 0.5, l = 0.35 + 0.5 * hs(i, j * 7); c.moveTo(X - Math.cos(a) * l, y - Math.sin(a) * l); c.lineTo(X + Math.cos(a) * l, y + Math.sin(a) * l); } c.stroke();
    [[CRS.M1, 1], [CRS.M2, 1], [{ x: CRS.BUOY_X, z: 0 }, 0.7]].forEach(function (q) { var m = q[0], r = q[1] * Math.max(1, 2.8 / V.sc); if (!TOPW.hit(V, m.x, m.z, 12)) return; [-1, 1].forEach(function (s) { var g = c.createLinearGradient(m.x, 0, m.x + d * 7 * r, 0); g.addColorStop(0, 'rgba(225,244,250,.7)'); g.addColorStop(1, 'rgba(225,244,250,0)'); c.strokeStyle = g; c.beginPath(); for (var k = 0; k <= 7; k += 0.5) c[k ? 'lineTo' : 'moveTo'](m.x + d * k * r, m.z + s * r * (0.95 + 0.09 * k + 0.08 * Math.sin((k * r - Math.abs(o)) * 1.8))); c.stroke(); }); }); c.lineCap = 'butt';
  }
  return { K: K, frame: frame, text: text, top: top };
})();
