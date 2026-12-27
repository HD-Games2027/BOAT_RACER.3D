// 一人称3D — 太陽と日の光（SUNV、126回目）：太陽の向き（方位・日付・時刻から）・空の太陽とまわりの光・目に入ったときのまぶしさ・水面に落ちる艇の影。晴れの日だけ（SEA.z＝1。曇りと雨は rain_draw.js が0にする）
// ※ 太陽の方向は scene.js の SUN ひとつ。雲は sky_draw.js。水面のきらめきは scene.js の水面の色、艇の明るい側は sun・skyLight。世界は読むだけで、走りには影響しない
var SUNV = (function () {
  var K = {
    HALO: 62, VEIL: 150,        // 空の太陽のまわりの光・まぶしさの広がり（直径 [°]）
    GLARE: 0.6,                 // 太陽を真正面に見たときのまぶしさの強さ（仮）
    SHADE: 0.34                 // 水面の影のこさ（空からの光は残るので真っ黒にはならない）
  };
  function tex(f, n) { var s = document.createElement('canvas'); s.width = s.height = n; f(s.getContext('2d'), n / 2); return new THREE.CanvasTexture(s); }
  function rad(g, r, st) { var a = g.createRadialGradient(r, r, 0, r, r, r); st.forEach(function (q) { a.addColorStop(q[0], q[1]); }); g.fillStyle = a; g.fillRect(0, 0, 2 * r, 2 * r); }
  function spr(t, z) { var m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: z, fog: false })); m.renderOrder = z ? -1 : 9; m.frustumCulled = false; m.visible = false; scene.add(m); return m; }
  // 太陽：本物の見かけの大きさは0.5°。まぶしくて縁がにじむので、白い円は約2°に見せる
  var disc = spr(tex(function (g, r) { rad(g, r, [[0, 'rgba(255,255,250,1)'], [0.030, 'rgba(255,255,246,1)'], [0.045, 'rgba(255,248,222,.62)'], [0.10, 'rgba(255,241,204,.28)'], [0.25, 'rgba(255,238,200,.10)'], [0.55, 'rgba(255,238,205,.03)'], [1, 'rgba(255,238,205,0)']]); }, 512), true);
  // まぶしさ：目の中とシールドで散った光が景色にかぶる。太陽からの角度の2乗に反比例して弱まる（スタイルズ・ホラデーの式の形）。細い筋はシールドの細かい傷
  var veil = spr(tex(function (g, r) {
    var st = [], i; for (i = 0; i <= 16; i++) { var x = i / 16, a = (1 / (1 + 110 * x * x) - 1 / 111) * 0.6; st.push([x, 'rgba(255,246,224,' + Math.max(0, a).toFixed(3) + ')']); } rad(g, r, st);
    g.globalCompositeOperation = 'lighter'; g.translate(r, r); for (i = 0; i < 14; i++) { var L = r * (0.10 + 0.14 * (i * 0.618 % 1)), w = r * 0.006, q = g.createLinearGradient(0, 0, L, 0); q.addColorStop(0, 'rgba(255,250,235,.22)'); q.addColorStop(1, 'rgba(255,250,235,0)'); g.rotate(2.399); g.fillStyle = q; g.beginPath(); g.moveTo(0, -w); g.lineTo(L, 0); g.lineTo(0, w); g.fill(); }
  }, 512), false);
  function put(s, deg, d) { s.position.copy(SUN).multiplyScalar(d).add(camera.position); s.scale.setScalar(2 * d * Math.tan(deg / 2 * D)); }

  // ---------- 艇の影 ----------
  // 艇体・操縦席の囲い・モーターを、下の高さから上の高さまでの柱とみて、太陽と反対の水面へ写す（147回目）。高さ0は動かないので、影は艇が水に触れている所から始まり、太陽が低いほど伸びる（伸びる長さ＝高さ÷tan(太陽の高さ)）
  //  ht は点ごとの高さ [m]。選手の影は出さない（133回目）。寸法は boat_model.js の模型に合わせた
  var geo = (function () {
    var p = [], h = [], N = 4;   // N：柱の側面を高さで分ける数（長い影が波の面に沿うように）
    function tri(a, b, c) { [a, b, c].forEach(function (q) { p.push(q[0], 0, q[1]); h.push(q[2]); }); }
    // o＝上から見た輪郭 [x, z]、lo・hi＝下と上の高さ（hi は x の関数でもよい）
    function pillar(o, lo, hi) {
      var n = o.length, i, k; function at(q, t) { var u = typeof hi === 'function' ? hi(q[0]) : hi; return [q[0], q[1], lo + (u - lo) * t]; }
      for (i = 1; i < n - 1; i++) [0, 1].forEach(function (t) { tri(at(o[0], t), at(o[i], t), at(o[i + 1], t)); });
      for (i = 0; i < n; i++) for (k = 0; k < N; k++) { var a = o[i], b = o[(i + 1) % n], t0 = k / N, t1 = (k + 1) / N; tri(at(a, t0), at(b, t0), at(a, t1)); tri(at(b, t0), at(b, t1), at(a, t1)); }
    }
    function both(T, d) { return T.map(function (q) { return [q[0], -q[1] - d]; }).concat(T.slice().reverse().map(function (q) { return [q[0], q[1] + d]; })); }
    function ring(cx, rx, rz) { var o = [], i; for (i = 0; i < 12; i++) o.push([cx + rx * Math.cos(i * Math.PI / 6), rz * Math.sin(i * Math.PI / 6)]); return o; }
    pillar(both(HULL.HW, 0.03), 0, 0.25);                                                                    // 艇体（水面〜デッキ）
    pillar(both([[-1.29, 0.44], [-0.05, 0.44], [0.31, 0.38], [0.56, 0.27], [0.745, 0.02]], 0), 0.25, function (x) { return 0.25 + (x < 0 ? 0.25 : 0.25 * (1 - x / 0.745)); });   // 操縦席の囲いとカウル
    pillar(ring(-1.74, 0.11, 0.04), 0, 0.5); pillar(ring(-1.72, 0.26, 0.19), 0.48, 0.86);                       // モーターの脚と頭
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('ht', new THREE.BufferAttribute(new Float32Array(h), 1)); return g;
  })();
  // 重なった所が二重にこくならないよう、型抜き（ステンシル）で1度だけ塗る
  var sm = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: waterMat.uniforms.uT, uSun: { value: SUN }, uSea: { value: SEA }, uA: { value: K.SHADE } },
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp,
    vertexShader: WAKE_SH_H + 'uniform vec3 uSun; attribute float ht; varying float vd; void main(){vec4 w=modelMatrix*vec4(position,1.0);w.xz-=uSun.xz/uSun.y*ht;w.y=h(w.xz)+0.05;vd=length(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'uniform vec4 uSea; uniform float uA; varying float vd; void main(){gl_FragColor=vec4(0.02,0.09,0.13,uA*(1.0-smoothstep(uSea.x,uSea.y*0.6,vd)));}'
  }), shade = [];
  for (var i = 0; i < 6; i++) { var m = new THREE.Mesh(geo, sm); m.frustumCulled = false; m.visible = false; m.renderOrder = 2; scene.add(m); shade.push(m); }

  var dir = new THREE.Vector3(), key = '';
  // スタンドの日陰の値を入れる（場の形でスタンドが動いたときも）
  function stand() { var a = SHORE_G.rotation.y, c = Math.cos(a), s = Math.sin(a), z = SUN.x * s + SUN.z * c; STP.set(SHORE_G.position.x, SHORE_G.position.z, c, s); STS.set(SUN.x * c - SUN.z * s, SUN.y, z, lit && z > 0.02 ? 1 : 0); }
  // その点がスタンドの日陰に入っている割合 0〜1（scene.js の SHADE_GL と同じ式）
  function shade1(x, y, z) {
    if (!STS.w) return 0; var X = x - STP.x, Z = z - STP.y, lx = X * STP.z - Z * STP.w, lz = X * STP.w + Z * STP.z, t = (ROOF.z - lz) / STS.z; if (t < 0) return 1; var b = 0.3 + t * 0.006;
    function sm1(e, v) { return 1 - UTL.smooth((v - e + b) / (2 * b)); } return sm1(ROOF.y, y + t * STS.y) * sm1(ROOF.x, Math.abs(lx + t * STS.x));
  }
  // 太陽の向き。q＝{ head ホームを1マークへ走る向きの方位 [°、北0・東90], lat・lon 緯度・経度, day 1月1日から数えた日, hour 時刻 }、または { el 高さ [°], rel ホームを1マークへ走る向きから右回りの角 [°、0＝正面・90＝スタンドの真上・180＝真後ろ] }。渡さなければ scene.js の初期値のまま
  var SUN0 = SUN.clone(), C0 = sun.color.clone(), C1 = new THREE.Color(0xff9a4a), base = sun.intensity, lit = false, up = 1, glow = K.GLARE;
  function where(q) {
    var la = (q.lat == null ? 35 : q.lat) * D, B = 2 * Math.PI * ((q.day || 80) - 81) / 365, dc = 23.44 * D * Math.sin(B), eq = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);   // 太陽の赤緯・均時差 [分]
    var h = (15 * ((q.hour == null ? 12 : q.hour) + eq / 60 - 12) + ((q.lon == null ? 135 : q.lon) - 135)) * D, el = Math.asin(Math.sin(la) * Math.sin(dc) + Math.cos(la) * Math.cos(dc) * Math.cos(h));
    var az = Math.atan2(-Math.cos(dc) * Math.sin(h), Math.sin(dc) * Math.cos(la) - Math.cos(dc) * Math.sin(la) * Math.cos(h));   // 北から時計回り
    return { el: el, az: az };
  }
  function set(c, q) {
    var e = 1, el; SUN.copy(SUN0); if (q) { var w = q.el != null ? { el: q.el * D, az: (q.rel || 0) * D } : where(q), b = w.az - (q.el != null ? 0 : (q.head || 0) * D); SUN.set(Math.cos(w.el) * Math.cos(b), Math.sin(w.el), Math.cos(w.el) * Math.sin(b)); }   // 右（スタンド側）＝+z
    el = Math.asin(SUN.y) / D;
    // 低いほど空気を長く通るので、弱く赤くなる（空気の厚み＝1/sin(高さ)、快晴の透け具合 0.7^(厚み^0.678)）。初期値の高さで1
    function thru(y) { return Math.pow(0.7, Math.pow(1 / Math.max(0.05, y), 0.678)); } if (SUN.y !== SUN0.y) e = Math.min(1.15, thru(SUN.y) / thru(SUN0.y));
    up = Math.max(0, Math.min(1, (SUN.y - 0.02) / 0.06)); if (SUN.y < 0.03) { SUN.y = 0.03; SUN.normalize(); }   // 日の出前・日没後は太陽を出さない（空と明るさは night_draw.js）
    lit = SEA.z > 0 && up > 0; if (SEA.z > 0) SEA.z = up; base = sun.intensity * e * (lit ? 1 : SEA.z > 0 ? 0.4 : 1); sun.intensity = base; var low = lit ? Math.min(1, Math.max(0, 1.5 - SUN.y / 0.23)) : 0;   // 夕日らしさ：高さ約20°から始まり、7°以下で1
     sun.color.copy(C0).lerp(C1, low); FOG.lerp(C1, 0.42 * low); scene.fog.color.copy(FOG); SEASKY.lerp(C1, 0.25 * low); sun.position.copy(SUN).multiplyScalar(100);
    glow = K.GLARE * (1 + 0.7 * low); disc.material.color.copy(sun.color); veil.material.color.set(0xffffff).lerp(C1, 0.75 * low); SKYV.set(c); stand(); NIGHTV.set(el);
  }
  function frame(dt, R) {
    SKYV.frame(dt); var on = lit, k = on ? SKYV.clear() : 0; if (on) { SEA.z = Math.max(0.001, up * k); sun.intensity = base * (0.45 + 0.55 * k); disc.material.opacity = 0.25 + 0.75 * k; }   // 雲が太陽にかかると、日が陰る
    sm.uniforms.uA.value = K.SHADE * k;
    disc.visible = veil.visible = on; for (var i = 0; i < 6; i++) { var b = i ? R[i - 1] : world.me, o = shade[i]; o.visible = on && !!b; if (!o.visible) continue; var S = b.S; if (shade1(S.x, 0.5, S.z) > 0.5) { o.visible = false; continue; } o.position.set(S.x + Math.cos(S.psi) * P.hullC, 0, S.z - Math.sin(S.psi) * P.hullC); o.rotation.y = S.psi; }
    NIGHTV.frame(); if (!on) return;
    put(disc, K.HALO, 900); put(veil, K.VEIL, 2);
    // スタンドの日陰に入ったら、まぶしさも日の光も消える（光の強さは画面で1つなので、自分のいる所に合わせる）
    var q = SHORE_G.position, k2 = q.x + '_' + q.z + '_' + SHORE_G.rotation.y; if (k2 !== key) { key = k2; stand(); }
    var vis = 1 - shade1(camera.position.x, camera.position.y, camera.position.z); sun.intensity *= 0.12 + 0.88 * vis; disc.material.opacity *= vis;
    camera.getWorldDirection(dir); var c = Math.max(0, dir.dot(SUN)); veil.material.opacity = Math.min(1, glow * vis * k * up * c * c); veil.visible = veil.material.opacity > 0.02;
  }
  return { K: K, set: set, frame: frame, where: where };
})();
