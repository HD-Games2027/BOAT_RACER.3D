// 一人称3D — 雨の見た目（RAINV、122回目）：落ちてくる雨・遠くのかすみ・空と水面の色・ヘルメットのシールドに当たって流れる雨粒。世界は読むだけで、走りには影響しない
// ※ 雨の強さの段階と雨量は env.js（ENV.RAIN）。見え方は雨量 R [mm/h] から計算する
//  ・遠くの見え方：雨が光をさえぎる割合 σ＝0.16·R^0.74 [1/km]（Shipley ら 1974 の実測の式）。強い雨は 1km 先で約2割、激しい雨は約7%しか景色が残らない。ふだんのかすみに掛け合わせる
//    168回目：それに、もや・しぶきの分 MIST を足す。景色が2割だけ残る距離は、小雨 約390m・雨 約285m・強い雨 約180m・激しい雨 約110m（晴れは約500m）。CPUの走りと真上の画は変わらない
//  ・雨粒の大きさと数：マーシャル・パルマーの分布 N＝8000·exp(−Λd) [個/m³/mm]、Λ＝4.1·R^−0.21。真ん中の大きさ 3.67/Λ mm。落ちる速さ 9.65−10.3·exp(−0.6d) [m/s]（アトラスら 1973）
//  ・シールドの雨粒：向かってくる空気と落ちる速さで当たる数が決まり、重さ・空気に押される力・表面張力で留まる力の差で流れる。止まっていれば下へ、走れば上へ流れる
//  ・冬の開催（world.opt.month が12・1・2）は雪（145回目）：雪片は遅く落ち、風に流される。遠くは雨よりずっと見えにくい。シールドに当たった雪はすぐ溶けて水の粒になり、あとは雨粒と同じに流れる。水面では溶けて消えるので輪は出ない
//    雪片の分布 N＝3800·R^−0.87·exp(−2.55·R^−0.48·D)（ガン・マーシャル 1958。D は溶かしたときの直径 [mm]）
var RAINV = (function () {
  var K = {
    BOX: [9, 6, 9], SHOW: 0.012, MAX: 4200,   // 落ちてくる雨を描く箱（目のまわり）[m]・箱の中の雨粒のうち描く割合（重さのため）・上限の数
    EXP: 1 / 50,                             // 雨粒が線に見える長さ：目に残る時間 [s]
    VW: 0.11, LEAN: 0.26,                    // シールドの、画面の横いっぱいに見えている幅 [m]・上向きの傾き [rad]（どちらも仮）
    TAIL: 0.045,                             // 流れる粒の尾の長さの上限 [m]（仮。小さい粒は短い）
    STAG: 0.12,                              // 向かってくる空気がシールドの上で止まる点が、画面の中央からどれだけ下か [m]（仮）。前かがみで乗り、カウルが風を上へ流すので、あごの辺り＝見えている所はどこも上へ流れる（124回目、ユーザーの希望）
    SHK: 0.6,                                // 走っているとき（10m/s 以上）、水面をたたく振動で、留まる力が減る割合（仮）
    DV: 1.5, NV: 260,                        // シールドに描く雨粒：これより大きい粒だけ [mm]・同時に置く数の上限
    SP: 1.5, CA: 0.35, CD: 0.5, CF: 900, VM: 0.7, // 当たって広がる倍率・表面張力で留まる力の係数（前後の接触角の差）・空気に押される係数・流れにくさ・流れる速さの上限 [m/s]
    PUP: 0.0012,                             // ひとみの半径 [m]（昼の明るさ）。シールドは目に近くピントが合わないので、粒はこの分だけ大きく、ふちがぼけて見える
    SNOW: {
      FALL: 1.1, DM: 2.5,                    // 雪片の落ちる速さ [m/s]（ふつう 1m/s 前後）・雪片の大きさ÷溶かしたときの直径（密度 約64kg/m³）（どちらも仮）
      D1: 0.8, SHOW: 0.02,                   // 描く雪片：溶かした直径がこれより大きいもの [mm]・そのうち描く割合
      EA: 2.4, EB: 0.66,                     // 光をさえぎる割合 σ＝EA·R^EB [1/km]。強い雪（4cm/h）で見通し（コントラスト5%）約500m（仮。実際は同じ量でも雪の質で何倍も違う）
      EXP: 1 / 220, PX: 2.8,                 // 雪は1片ずつの形が見えるように、線にする時間を短く [s]・見える大きさの下限を大きく [画素]（どちらも見やすさのための仮）
      HIT: 0.3, MELT: 1.2                    // 軽いので空気と一緒によけていき、シールドに当たるのは一部（仮）・当たってから溶けるまで [s]（仮）
    },
    MIST: [0, 2, 4, 7, 12],                  // 168回目（の決定 2026-12-29「雨天時の視界を悪くする」）：雨と一緒に出る、もや・水しぶきの細かい粒が光をさえぎる割合 [1/km]（仮。雨粒だけの式では、300m先のマークもほとんどかすまない）
    FILM: 0.2, FILMP: 0.6                    // 激しい雨の中を全速で走るとき、シールドの水の膜で景色が白くなる割合・弱い雨での減り方（仮。168回目：0.14・1→）
  };
  var SKY0 = SKY.clone(), FOG0 = FOG.clone(), SEA0 = SEASKY.clone(), SK1 = new THREE.Color(0x98a5ac), FG1 = new THREE.Color(0xa3afb5), NEAR = SEA.x, FAR = SEA.y, SUN0 = sun.intensity, AMB0 = skyLight.intensity;
  var SKS = new THREE.Color(0xaeb8be), FGS = new THREE.Color(0xc2cbd0);   // 雪の日の空・かすみ（雨より白い）
  var snow = false, lam = 1, dMin = K.DV, lv = 0, R = 0, nDrop = 0, nVis = 0, nFall = 0, D50 = 0, fall = 0, wind = { x: 0, z: 0 };
  var wasSnow = false;
  function smooth(d) { return UTL.smooth((d - NEAR) / (FAR - NEAR)); }
  // c＝世界の条件（ENV.cond）。雨なしなら、前とまったく同じ見た目
  function set(c) {
    lv = c && c.rain || 0; var cl = !lv && !!(c && c.cloud); var F = ENV.falls(world.opt.month), top = F[4].mm, Q = K.SNOW; snow = !!lv && ENV.winter(world.opt.month); R = F[lv].mm; var L = lam = snow ? 2.55 * Math.pow(R, -0.48) : 4.1 * Math.pow(R || 1, -0.21), sig = !R ? 0 : (snow ? Q.EA * Math.pow(R, Q.EB) : 0.16 * Math.pow(R, 0.74)) / 1000, k = lv ? 0.35 + 0.65 * Math.pow(R / top, 0.5) : cl ? 0.28 : 0;   // 曇りは小雨より少し明るい灰色
    if (lv) sig = Math.max(snow ? sig : 0, (0.16 * Math.pow(R, 0.74) + K.MIST[lv]) / 1000);   // 雪は、もとの式のほうが見えにくければそのまま
    D50 = 3.67 / L; fall = 9.65 - 10.3 * Math.exp(-0.6 * D50); nDrop = R ? 8000 / L * Math.exp(-L) : 0; nVis = R ? 8000 / L * Math.exp(-L * K.DV) : 0; dMin = K.DV;
    if (snow) { fall = Q.FALL; dMin = Q.D1; nDrop = 3800 * Math.pow(R, -0.87) / L * Math.exp(-L * Q.D1); nVis = nDrop * Q.HIT; }
    wind.x = !c ? 0 : c.dir === 'tail' ? c.ws : c.dir === 'head' ? -c.ws : 0; wind.z = !c ? 0 : c.dir === 'left' ? c.ws : c.dir === 'right' ? -c.ws : 0;
    // かすみ：ふだんの見え方 × exp(−σ·距離) を、始まり・終わりの2つの距離で表す（残りが8割・2割になる所で合わせる）
    var a = 0, b = 0, d; for (d = 5; d < 1200 && !b; d += 1) { var T = (1 - smooth(d)) * Math.exp(-sig * d); if (!a && T < 0.8) a = d; if (T < 0.2) b = d; }
    var w = (b - a) / 0.426, n = a - 0.287 * w; SEA.x = scene.fog.near = lv ? n : NEAR; SEA.y = scene.fog.far = lv ? n + w : FAR;   // smoothstep が 0.2・0.8 になるのは 0.287・0.713
    SEA.z = lv || cl ? 0 : 1; SEA.w = lv && !snow ? Math.min(1, 0.12 + 0.88 * R / 45) : 0;
    SKY.copy(SKY0).lerp(snow ? SKS : SK1, k); FOG.copy(FOG0).lerp(snow ? FGS : FG1, k); scene.fog.color.copy(FOG); SEASKY.copy(SEA0).lerp(snow ? FGS : FG1, k); sun.intensity = lv || cl ? 0.315 * (1 - 0.6 * k) : SUN0; skyLight.intensity = lv || cl ? 0.85 * (1 - 0.12 * k) : AMB0;
    if (lv && !fallM) makeFall(); if (fallM) { fallM.visible = !!lv; nFall = Math.min(K.MAX, nDrop * K.BOX[0] * K.BOX[1] * K.BOX[2] * (snow ? Q.SHOW : K.SHOW)); fu.uS.value = snow ? 1 : 0; }
    cv.hidden = !lv; if (!lv || wasSnow !== snow) { V.length = 0; wasSnow = snow; }
  }

  // ---------- 落ちてくる雨 ----------
  // 箱の中の点を、目の動きと雨の動きに合わせてずらし、はみ出したら反対側へ回す（計算は GPU。毎コマ送るのはずれだけ）。線の向きは、艇から見た雨の速さ
  var fallM = null, fu = { uO: { value: new THREE.Vector3() }, uV: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3(K.BOX[0], K.BOX[1], K.BOX[2]) }, uW: { value: 0 }, uPx: { value: 1 }, uD: { value: 1 }, uC: { value: new THREE.Color(0xe4ecf0) }, uS: { value: 0 }, uM: { value: 1.6 }, uT: { value: 0 } };
  function makeFall() {
    var n = K.MAX, p = new Float32Array(n * 12), q = new Float32Array(n * 8), ix = new Uint16Array(n * 6), g = new THREE.BufferGeometry(), i, j;
    for (i = 0; i < n; i++) { var x = Math.random(), y = Math.random(), z = Math.random(); for (j = 0; j < 4; j++) { p.set([x, y, z], (i * 4 + j) * 3); q.set([j & 1 ? 1 : -1, j >> 1], (i * 4 + j) * 2); } ix.set([0, 1, 2, 2, 1, 3].map(function (k) { return i * 4 + k; }), i * 6); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('c', new THREE.BufferAttribute(q, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    fallM = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: fu, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: ['uniform vec3 uO,uV,uB; uniform float uW,uPx,uD,uS,uT,uM; attribute vec2 c; varying float va,vl; varying vec2 vc;',
        'void main(){vec3 o=mod(position*uB+uO,uB)-0.5*uB;if(uS>0.5)o+=0.06*sin(uT*vec3(2.1,1.3,1.7)+position.zxy*50.0);vec4 a=viewMatrix*vec4(cameraPosition+o,1.0),b=viewMatrix*vec4(cameraPosition+o-uV,1.0);float y=cameraPosition.y+o.y;',
        'float z=max(0.01,-a.z);vec2 s=a.xy/z-b.xy/max(0.01,-b.z);float ln=length(s);s=normalize(s+vec2(1e-5,0.0));float wd=uW*(uS>0.5?0.5+position.x:1.0),w=max(wd,uM*uD*z/uPx);vl=ln*z/w;',   // 細すぎて消えないよう、幅は画面の1.6画素まで。その分うすくする
        'vec4 e=mix(a,b,c.y);e.xy+=vec2(-s.y,s.x)*c.x*w*0.5;if(uS>0.5)e.xy+=s*(1.0-2.0*c.y)*w*0.5;vc=c;va=min(1.0,wd*uPx/z/(uM*uD));',   // 雪は丸いので、両端を半径の分だけ伸ばす
        'va=(uS>0.5?(0.5+0.45*va)/(1.0+0.09*vl):0.42+0.4*va)*smoothstep(0.35,0.9,z)*(1.0-smoothstep(0.35*uB.x,0.5*uB.x,length(o.xz)))*step(0.0,y)*step(0.2,-b.z);gl_Position=projectionMatrix*e;}'].join('\n'),
      fragmentShader: 'uniform vec3 uC; uniform float uS; varying float va,vl; varying vec2 vc; void main(){if(uS>0.5){float y=vc.y*(vl+1.0);y-=clamp(y,0.5,vl+0.5);gl_FragColor=vec4(uC,va*smoothstep(0.5,0.12,length(vec2(vc.x*0.5,y))));}else gl_FragColor=vec4(uC,va*(1.0-abs(vc.x)*0.6)*(1.0-0.7*vc.y));}'
    })); fallM.frustumCulled = false; fallM.renderOrder = 5; scene.add(fallM);
  }
  var off = new THREE.Vector3();
  function wrap(v, b) { return v - Math.floor(v / b) * b; }
  function falling(dt, vx, vz) {
    fallM.geometry.setDrawRange(0, 6 * Math.round(nFall * (qNow === 'low' ? 0.5 : 1)));   // 画質が「低」のときは半分
    off.x = wrap(off.x + wind.x * dt, K.BOX[0]); off.y = wrap(off.y - fall * dt, K.BOX[1]); off.z = wrap(off.z + wind.z * dt, K.BOX[2]); var c = camera.position;
    fu.uO.value.set(wrap(off.x - c.x, K.BOX[0]), wrap(off.y - c.y, K.BOX[1]), wrap(off.z - c.z, K.BOX[2]));
    fu.uV.value.set(wind.x - vx, -fall, wind.z - vz).multiplyScalar(snow ? K.SNOW.EXP : K.EXP); fu.uM.value = snow ? K.SNOW.PX : 1.6; fu.uW.value = snow ? 3.67 / lam * K.SNOW.DM / 1000 : D50 / 1000; fu.uT.value = (fu.uT.value + dt) % 600; fu.uC.value.set(snow ? 0xfafcfd : 0xe4ecf0).multiplyScalar(0.35 + 0.65 * NT.z); fu.uD.value = renderer.getPixelRatio(); fu.uPx.value = renderer.domElement.height / (2 * Math.tan(camera.fov * D / 2));
  }

  // ---------- ヘルメットのシールドの雨粒 ----------
  var cv = document.createElement('canvas'), c2 = cv.getContext('2d'), V = [], acc = 0, spr = null, flk = null, tail = null, W = 0, H = 0, film = 0; cv.id = 'rainCv'; cv.hidden = true;
  (document.getElementById('topCv') || cvs).insertAdjacentElement('afterend', cv);
  // 1粒の絵：水の玉はレンズになり、景色が上下さかさまに見える（上が水面の暗い色、下が空の明るい色）。目に近いのでふちはぼける
  function sprite() {
    var s = document.createElement('canvas'), g = s.getContext('2d'), n = 64, r = 27; s.width = s.height = n; g.translate(n / 2, n / 2);
    var a = g.createLinearGradient(0, -r, 0, r); a.addColorStop(0, 'rgba(24,46,56,.62)'); a.addColorStop(0.42, 'rgba(70,98,108,.30)'); a.addColorStop(0.62, 'rgba(190,206,212,.30)'); a.addColorStop(1, 'rgba(244,249,251,.80)');
    g.fillStyle = a; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
    var m = g.createRadialGradient(0, 0, r * 0.62, 0, 0, r); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(0.45, 'rgba(0,0,0,.25)'); m.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = m; g.fillRect(-n / 2, -n / 2, n, n);
    g.globalCompositeOperation = 'source-over'; m = g.createRadialGradient(-r * 0.26, -r * 0.36, 0, -r * 0.26, -r * 0.36, r * 0.3); m.addColorStop(0, 'rgba(255,255,255,.45)'); m.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = m; g.fillRect(-n / 2, -n / 2, n, n); return s;
  }
  // シールドに付いた雪：ふちのぼけた、でこぼこの白い固まり
  function flake() {
    var s = document.createElement('canvas'), g = s.getContext('2d'), i; s.width = s.height = 64;
    for (i = 0; i < 9; i++) { var a = i * 2.4, d = i ? 7 + 4 * (i % 3) : 0, x = 32 + d * Math.cos(a), y = 32 + d * Math.sin(a), r = i ? 9 + 2 * (i % 2) : 18, m = g.createRadialGradient(x, y, 0, x, y, r); m.addColorStop(0, 'rgba(252,254,255,.7)'); m.addColorStop(1, 'rgba(240,246,250,0)'); g.fillStyle = m; g.fillRect(0, 0, 64, 64); }
    return s;
  }
  // 尾の絵（右端が頭）。1枚だけ作って、伸ばして使い回す
  function tailSprite() {
    var s = document.createElement('canvas'), g = s.getContext('2d'), w = 128, h = 32, x; s.width = w; s.height = h;
    for (x = 0; x < w; x++) { // 1列ずつ：頭へ近いほど太く、こく。ふちは暗く、しんは明るい（空の前でも水面の前でも見える）
      var t = (x + 1) / w, b = h / 2 * (0.12 + 0.88 * Math.pow(t, 0.8)), a = Math.pow(t, 1.5), q = g.createLinearGradient(0, h / 2 - b, 0, h / 2 + b);
      q.addColorStop(0, 'rgba(60,88,98,0)'); q.addColorStop(0.2, 'rgba(60,88,98,' + (0.34 * a).toFixed(3) + ')'); q.addColorStop(0.5, 'rgba(246,251,253,' + (0.85 * a).toFixed(3) + ')'); q.addColorStop(0.8, 'rgba(60,88,98,' + (0.34 * a).toFixed(3) + ')'); q.addColorStop(1, 'rgba(60,88,98,0)'); g.fillStyle = q; g.fillRect(x, 0, 1, h);
    }
    return s;
  }
  function size() { W = innerWidth; H = innerHeight; var k = Math.min(1.5, window.devicePixelRatio || 1); cv.width = Math.round(W * k); cv.height = Math.round(H * k); c2.setTransform(k, 0, 0, k, 0, 0); }
  // 当たった粒。近くに粒があれば1つにまとまる。r は貼りついた粒の半径 [m]（かさは r³ に比例）
  function land(x, y, r, u) {
    // 速く当たるほど広くはじけ、まわりの粒をまとめる（はじける広さは止まった粒の 1＋u/20 倍・仮）。大きくなった粒は空気に押されて流れ出す
    for (var i = V.length - 1, w = r * (1 + u / 20); i >= 0; i--) { var o = V[i], q = o.r * 0.8 + w; if ((o.x - x) * (o.x - x) + (o.y - y) * (o.y - y) < q * q) { r = Math.cbrt(r * r * r + o.r * o.r * o.r); V.splice(i, 1); } }
    r = Math.min(0.0045, r);
    if (V.length >= K.NV) V.shift(); V.push({ x: x, y: y, r: r, vx: 0, vy: 0, hit: snow ? 0 : 0.1, ice: snow ? 1 : 0, tr: 0, run: 0, a: x * 9000 });
  }
  // f 前から当たる空気・l 左から当たる空気の速さ [m/s]（頭の向きから見て）
  function visor(dt, f, l, roll) {
    if (W !== innerWidth || H !== innerHeight) size(); var px = W / K.VW, hw = K.VW / 2, hh = H / px / 2, flux = Math.max(0, f * Math.cos(K.LEAN) + fall * Math.sin(K.LEAN)), L = lam, i, j, o;
    acc = Math.min(20, acc + nVis * flux * 4 * hw * hh * dt); while (acc >= 1) { acc--; land((Math.random() * 2 - 1) * hw, (Math.random() * 2 - 1) * hh, Math.min(5, dMin - Math.log(1 - Math.random()) / L) / 2000 * K.SP, flux); }
    var shake = 1 - K.SHK * Math.min(1, Math.max(0, f) / 10);   // 走ると艇の振動で粒が離れやすい
    var gx = Math.sin(roll), gy = Math.cos(roll);
    for (i = V.length - 1; i >= 0; i--) {
      o = V[i]; o.hit -= dt; if (o.ice > 0) o.ice -= dt / K.SNOW.MELT; var m = 2094 * o.r * o.r * o.r, u = Math.max(0, f), ry = o.y - K.STAG, rr = Math.hypot(o.x, ry) + 1e-6, w = 1.5 * u * Math.sin(Math.min(Math.PI / 2, rr / 0.09)) / rr, ex = o.x * w - l * 0.6, ey = ry * w, e = Math.hypot(ex, ey), q = 0.6 * K.CD * 1.57 * o.r * o.r * e;   // 前からの空気は、止まる点（STAG）から外へ、球のまわりの流れと同じ 1.5·u·sin(角) の速さで流れる
      var Fx = m * 9.81 * gx + q * ex, Fy = m * 9.81 * gy + q * ey, F = Math.hypot(Fx, Fy), hold = 0.072 * 2 * o.r * K.CA * shake * (Math.hypot(o.vx, o.vy) > 0.01 ? 0.5 : 1), v = F > hold ? Math.min(K.VM, (F - hold) / (K.CF * 0.001 * o.r)) : 0, a = Math.min(1, dt * 14);
      o.vx += ((F ? Fx / F : 0) * v - o.vx) * a; o.vy += ((F ? Fy / F : 0) * v - o.vy) * a; o.x += o.vx * dt; o.y += o.vy * dt; var s = Math.hypot(o.vx, o.vy) * dt;
      o.run = Math.min(K.TAIL * Math.min(1, 0.35 + o.r / 0.002), o.run + s); if (Math.hypot(o.vx, o.vy) < 0.02) o.run *= Math.max(0, 1 - dt * 3);
      if (s > 0 && Math.abs(o.x) < hw + o.r && Math.abs(o.y) < hh + o.r) { // 流れる粒は、通り道の粒を飲みこみ、うしろに小さな粒を残す
        for (j = V.length - 1; j >= 0; j--) { var z = V[j]; if (z === o || z.r > o.r) continue; var d = o.r + z.r * 0.6; if (Math.abs(z.x - o.x) < d && Math.abs(z.y - o.y) < d) { o.r = Math.min(0.0045, Math.cbrt(o.r * o.r * o.r + z.r * z.r * z.r)); V.splice(j, 1); if (j < i) i--; } }
        o.tr += s; if (o.tr > 0.011 && o.r > 0.0011 && V.length < K.NV) { o.tr = 0; var b = o.r * (0.22 + 0.2 * Math.random()); o.r = Math.cbrt(o.r * o.r * o.r - b * b * b); V.unshift({ x: o.x - o.vx * 0.02, y: o.y - o.vy * 0.02, r: b, vx: 0, vy: 0, hit: 0, ice: 0, tr: 0, run: 0, a: 0 }); i++; }
      }
      if (Math.abs(o.x) > hw + 0.006 + o.run || Math.abs(o.y) > hh + 0.006 + o.run) V.splice(i, 1);
    }
    // 描く
    if (!spr) { spr = sprite(); flk = flake(); tail = tailSprite(); } c2.clearRect(0, 0, W, H);
    film += (K.FILM * Math.pow(Math.min(1, R * flux / (45 * 22)), K.FILMP) - film) * Math.min(1, dt * 2); if (film > 0.004) { c2.fillStyle = 'rgba(205,216,221,' + film.toFixed(3) + ')'; c2.fillRect(0, 0, W, H); }
    for (i = 0; i < V.length; i++) {
      o = V[i]; var X = W / 2 + o.x * px, Y = H / 2 + o.y * px, gone = Math.abs(o.x) > hw + 0.006 || Math.abs(o.y) > hh + 0.006, r = (o.r + K.PUP) * px * 1.18, sp = Math.hypot(o.vx, o.vy), st = 1 + Math.min(1.6, sp * 5);
      if (o.hit > 0) { // 叩きつけられた瞬間：しぶきの細かい粒が輪になって飛び散る
        var h = 1 - o.hit / 0.1, q = r * (0.9 + 1.5 * h); c2.globalAlpha = 0.75 * (1 - h); c2.fillStyle = '#f0f7fa'; c2.beginPath();
        for (j = 0; j < 9; j++) { var A = o.a + j * 0.7 + (j % 3) * 0.16, B = q * (1 + (j % 4) * 0.16), C = r * (0.07 + 0.05 * (j % 3)); c2.moveTo(X + Math.cos(A) * B + C, Y + Math.sin(A) * B); c2.arc(X + Math.cos(A) * B, Y + Math.sin(A) * B, C, 0, 7); } c2.fill();
      }
      if (o.run > 0.003 && sp > 0.01 && !(o.ice > 0.4)) { // 流れる粒のうしろの尾（125回目、ユーザーの希望：流星のように）。頭が太く明るく、うしろへ細く消える
        c2.globalAlpha = Math.min(1, 1.9 * o.r / (o.r + K.PUP)); c2.save(); c2.translate(X, Y); c2.rotate(Math.atan2(o.vy, o.vx)); c2.drawImage(tail, -o.run * px, -r * 0.72, o.run * px, r * 1.44); c2.restore();
      }
      if (gone) continue;   // 粒は画面の外で、尾だけ残っている
      if (o.ice > 0) { var I = r * (1 + 0.5 * o.ice); c2.globalAlpha = Math.min(1, 1.6 * o.ice); c2.drawImage(flk, X - I, Y - I, 2 * I, 2 * I); }   // 溶けるにつれて小さく、透明に
      c2.globalAlpha = Math.min(1, 2 * o.r / (o.r + K.PUP)) * (o.ice > 0 ? 1 - o.ice : 1);   // 小さい粒ほど、ぼけてうすい
      if (sp < 0.02) { c2.drawImage(spr, X - r, Y - r, 2 * r, 2 * r); continue; }
      c2.save(); c2.translate(X, Y); c2.rotate(Math.atan2(o.vy, o.vx)); c2.scale(st, 1 / Math.sqrt(st)); c2.rotate(-Math.atan2(o.vy, o.vx)); c2.drawImage(spr, -r, -r, 2 * r, 2 * r); c2.restore();
    }
    c2.globalAlpha = 1; dim();
  }
  // 夜：描いた粒と膜だけを暗くする（すき間はそのまま）
  function dim() { if (NT.z > 0.98) return; c2.globalCompositeOperation = 'source-atop'; c2.fillStyle = 'rgba(8,14,24,' + ((1 - NT.z) * 0.9).toFixed(2) + ')'; c2.fillRect(0, 0, W, H); c2.globalCompositeOperation = 'source-over'; }
  // 真上から見た画の雪：白い点がゆっくり流れ、水面に着くと消える
  var A = [];
  function aboveSnow(dt) {
    var n = Math.round(Math.min(170, nDrop * 0.45 * W * H / 330000)), i, o, w = 2.2 + 0.7 * Math.sqrt(R); while (A.length < n) A.push({ x: Math.random(), y: Math.random(), t: Math.random() }); A.length = n; c2.fillStyle = '#fff';
    for (i = 0; i < n; i++) { o = A[i]; o.t += dt / 2.4; if (o.t >= 1) { o.t -= 1; o.x = Math.random(); o.y = Math.random(); } var u = 1 - o.t, s = 1 + 0.12 * u; c2.globalAlpha = 0.8 * Math.min(1, 5 * o.t, 5 * u); c2.beginPath(); c2.arc(W * (0.5 + (o.x - 0.5) * s) + 5 * Math.sin(o.t * 6 + i), H * (0.5 + (o.y - 0.5) * s), w * (0.5 + 0.35 * (i % 3)) * (0.6 + 0.5 * u), 0, 7); c2.fill(); }
    c2.globalAlpha = 1; dim();
  }
  // 真上から見た画：上から落ちていく雨（まん中へ縮む短い線）と、水面の輪
  function above(dt) {
    if (W !== innerWidth || H !== innerHeight) size(); c2.clearRect(0, 0, W, H); if (snow) { aboveSnow(dt); return; } var n = Math.round(Math.min(160, nDrop * 0.3 * W * H / 330000)), i, a = Math.hypot(W, H) / 2; c2.lineWidth = 1;
    c2.strokeStyle = 'rgba(225,238,244,.34)'; c2.beginPath(); for (i = 0; i < n; i++) { var x = Math.random() * W, y = Math.random() * H, k = 0.05 + 0.05 * Math.random(); c2.moveTo(x, y); c2.lineTo(x + (W / 2 - x) * k, y + (H / 2 - y) * k); } c2.stroke();
    c2.strokeStyle = 'rgba(225,238,244,.26)'; c2.beginPath(); for (i = 0; i < n; i++) { x = Math.random() * W; y = Math.random() * H; k = 1 + 3 * Math.random(); c2.moveTo(x + k, y); c2.arc(x, y, k, 0, 7); } c2.stroke();
  }
  // 毎コマ main.js から呼ぶ。S 自分の艇・look 頭の横向き [rad]・top 真上の画か
  function frame(dt, S, look, top) {
    if (!lv) return; if (top) { V.length = 0; above(dt); return; } var vx = UTL.velX(S), vz = UTL.velZ(S), y = S.psi + look, c = Math.cos(y), s = Math.sin(y), ax = vx - wind.x, az = vz - wind.z;
    falling(dt, vx, vz); visor(dt, ax * c - az * s, -ax * s - az * c, -camera.rotation.z);
  }
  return { K: K, set: set, frame: frame, level: function () { return lv; }, snow: function () { return snow; }, count: function () { return V.length; }, drops: function () { return V; } };
})();
