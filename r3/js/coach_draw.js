// 一人称3D — 師匠のお手本の画面（COACHV）：水面の線・切り始めの印・スティックの赤い印・ひとこと
// ※ 計算は coach.js（CCH）。ここは描くだけで、走りには手を出さない。main.js が、世界を1コマ進めるたびに step、毎コマ draw を呼ぶ
//  ・線：これから T 秒の通り道。白＝握る、オレンジ＝レバーを緩める所。赤い帯＝ハンドルを切り始める所
//  ・スティック：赤い丸＝いま指を置く所（角度とレバー）。切り始めの SOON 秒前から、次に動かす先を点線の丸で見せる
//  ・師匠は world.opt.coach で渡す：{ tac 得意戦法, pr 性格 0〜1, ab 能力, show 'both'・'line'・'mark'（なければ設定の値）, who 話し手（なければ師匠）, go true＝旋回ガイドの「戻す」も残す（授業） }、false＝出さない。渡されなければ設定「操作」の値（3D版だけで開いたとき）
var COACHV = (function () {
  var K = { N: 76, DT: 1 / 15, W: 0.42, SOON: 1.3, GAP: 0.12 };   // 線の節の数・間隔 [s]、線の半幅 [m]
  var el = function (id) { return document.getElementById(id); }, st = { show: 'both', tac: 'sen', pr: 0.5, lead: 0.4 }, c = null, key = '';
  try { var j = JSON.parse(localStorage.getItem('fpvCoach') || 'null'); if (j) for (var q in st) if (typeof j[q] === typeof st[q]) st[q] = j[q]; } catch (e) {}
  // ---- 水面の線 ----
  var pos = new Float32Array(K.N * 6), col = new Float32Array(K.N * 8), idx = [], i; for (i = 0; i < K.N - 1; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  var geo = new THREE.BufferGeometry(), aP = new THREE.BufferAttribute(pos, 3), aC = new THREE.BufferAttribute(col, 4); geo.setAttribute('position', aP); geo.setAttribute('color', aC); geo.setIndex(idx);
  aP.setUsage(THREE.DynamicDrawUsage); aC.setUsage(THREE.DynamicDrawUsage);
  var VS = WAKE_SH_H + 'attribute vec4 color; varying vec4 vC; void main(){vC=color;vec4 w=modelMatrix*vec4(position,1.0);w.y+=h(w.xz)+0.07;gl_Position=projectionMatrix*viewMatrix*w;}';
  var rib = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: waterMat.uniforms.uT }, vertexShader: VS, fragmentShader: 'varying vec4 vC; void main(){gl_FragColor=vC;}' }));
  rib.frustumCulled = false; rib.renderOrder = 3; rib.visible = false; scene.add(rib);
  // 切り始めの印：水面の赤い帯と、低い光の幕（目の高さが低いので、遠くから見えるように）
  var bar = new THREE.Group(), BM = function (f) { return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: waterMat.uniforms.uT }, vertexShader: WAKE_SH_H + 'varying vec2 q; void main(){q=uv;vec4 w=modelMatrix*vec4(position,1.0);w.y+=h(w.xz)+0.08;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: 'varying vec2 q; void main(){' + f + '}' }); };
  var b1 = new THREE.PlaneGeometry(0.9, 6, 1, 6); b1.rotateX(-Math.PI / 2); var b2 = new THREE.PlaneGeometry(6, 0.7, 6, 1); b2.rotateY(Math.PI / 2); b2.translate(0, 0.35, 0);
  [new THREE.Mesh(b1, BM('gl_FragColor=vec4(1.0,0.16,0.14,0.9);')), new THREE.Mesh(b2, BM('float k=1.0-q.y;gl_FragColor=vec4(1.0,0.2,0.16,0.1+0.65*k*k);'))].forEach(function (m) { m.frustumCulled = false; m.renderOrder = 3; bar.add(m); }); bar.visible = false; scene.add(bar);
  // ---- スティックの印 ----
  var pt = document.createElement('div'), nx = document.createElement('div'), cap = el('stickCap'), cap0 = ''; pt.id = 'coachPt'; nx.id = 'coachNx'; pt.hidden = nx.hidden = true; el('stick').insertBefore(nx, knob); el('stick').insertBefore(pt, knob);
  function put(e, th, thr) { var r = 106 * (thr > 0.97 ? 0.93 : levToR(thr)); e.style.left = (120 + Math.sin(th * D) * r) / 2.4 + '%'; e.style.top = (120 - Math.cos(th * D) * r) / 1.34 + '%'; }
  // ---- 線の節：時刻で番号を付けて持ち、考え直して線が変わっても、なめらかに寄せる ----
  var node = [], n0 = 0, last = null;
  function nodes(c, dt) {
    var P = c.path, h = P[1].t - P[0].t, a = Math.ceil(world.t / K.DT), z = Math.min(a + K.N - 1, Math.floor(P[P.length - 1].t / K.DT)), k = 1 - Math.exp(-dt * 9), o = {}, i, f, p, q, x, y, old;
    for (i = a; i <= z; i++) {
      f = (i * K.DT - P[0].t) / h; if (f < 0) f = 0; q = Math.min(P.length - 2, Math.floor(f)); p = P[q]; f = Math.min(1, f - q); x = p.x + (P[q + 1].x - p.x) * f; y = p.z + (P[q + 1].z - p.z) * f; old = node[i];
      o[i] = old && Math.hypot(old.x - x, old.z - y) < 25 ? { x: old.x + (x - old.x) * k, z: old.z + (y - old.z) * k, r: old.r + (p.th - old.r) * k } : { x: x, z: y, r: p.th };
    }
    node = o; n0 = a; return z - a + 1;
  }
  function ribbon(n) {
    var i, m, p, a, b, dx, dz, l, al, s, A = 6, B = 8;
    for (i = 0; i < K.N; i++) {
      m = Math.min(i, n - 1); p = node[n0 + m]; a = node[n0 + Math.max(0, m - 1)]; b = node[n0 + Math.min(n - 1, m + 1)]; dx = b.x - a.x; dz = b.z - a.z; l = Math.hypot(dx, dz) || 1;
      dx *= K.W / l; dz *= K.W / l; pos[i * A] = p.x - dz; pos[i * A + 1] = 0; pos[i * A + 2] = p.z + dx; pos[i * A + 3] = p.x + dz; pos[i * A + 4] = 0; pos[i * A + 5] = p.z - dx;
      al = i >= n ? 0 : 0.85 * Math.min(1, m / 5) * Math.min(1, (n - m) / 14); s = Math.max(0, Math.min(1, (0.97 - p.r) / 0.12));
      for (l = 0; l < 2; l++) { col[i * B + l * 4] = 0.9 + 0.1 * s; col[i * B + l * 4 + 1] = 0.98 - 0.42 * s; col[i * B + l * 4 + 2] = 1 - 0.9 * s; col[i * B + l * 4 + 3] = al; }
    }
    aP.needsUpdate = aC.needsUpdate = true;
  }
  // ---- ひとこと：師匠の今の考え（スティックの下） ----
  var TAC = { sen: '先マイ', sashi: '差し', makuri: 'まくり' }, said = '', mine = '', saidT = 0;
  function word(c) {
    var A = c.g.me.A, M = c.mark, dt = c.cut ? c.cut.t - world.t : 99, t = A.k === 0 ? TAC[A.cfg.ST] : '';
    if (A.rcv || A.rd) return 'マークを回り直す'; if (A.mode === 'turn') return M.r < 0.9 ? '切る・レバーを緩める' : M.dl > 20 * D ? '切ったまま、握る' : '少しずつ戻す';
    if (dt < 1.3) return M.dl < -2 * D ? '右へ開いて、まもなく切る' : 'まもなく切る'; if (A.yld) return '当たらないように譲る'; if (A.blocked && world.me.S.x * (A.next ? -1 : 1) > 100) return '内の艇を先に行かせる';
    if (M.r < 0.9) return 'レバーを緩める'; if (Math.abs(M.dl) > 2 * D) return M.dl > 0 ? '左へ寄せる' : '右へ寄せる'; return (t ? t + '狙い・' : '') + 'まっすぐ握る';
  }
  function show() { var o = world.opt.coach; return o && o.show || st.show; }
  function hide() { if (rib.visible) rib.visible = false; if (bar.visible) bar.visible = false; if (!pt.hidden) pt.hidden = true; if (!nx.hidden) nx.hidden = true; if (mine) { if (cap.textContent === mine) cap.textContent = cap0; cap.classList.remove('coach'); said = mine = ''; } node = []; }
  function who() { var o = world.opt.coach; return o === false ? null : o || (st.show === 'off' ? null : { tac: st.tac, pr: st.pr }); }
  // 世界を1コマ進めるたび
  function step(h) { var m = who(), k = m ? m.tac + '/' + m.pr : ''; if (k !== key || !!m !== !!c) { key = k; c = m ? CCH.make(world, m) : null; } if (!c) return; CCH.K.LEAD = st.lead; CCH.tick(c, h); }
  function draw(dt) {
    var on = !!(c && c.on && c.path) && !BANDV.now();   // 事故の帯が出ている間は、お手本をしまう
    if (!on) { hide(); return; } var sh = show(), line = sh !== 'mark', mk = sh !== 'line', top = TOPUI.on(), soon, q, w;
    if (line) { ribbon(nodes(c, dt)); rib.visible = !top; q = c.cut; bar.visible = !top && !!q; if (q) { var s = Math.atan2(q.v, Math.max(1, q.u)); if (!last || Math.hypot(last.x - q.x, last.z - q.z) > 15) last = { x: q.x, z: q.z }; var k = 1 - Math.exp(-dt * 9); last.x += (q.x - last.x) * k; last.z += (q.z - last.z) * k; bar.position.set(last.x, 0, last.z); bar.rotation.y = q.psi + s; } else last = null; } else { rib.visible = bar.visible = false; }
    if (!mk) { pt.hidden = nx.hidden = true; } else {
      pt.hidden = false; put(pt, c.mark.th, c.mark.r); q = c.cut; soon = q ? q.t - world.t : 99; var ns = soon < K.SOON && soon > CCH.K.LEAD - 0.1; if (nx.hidden === ns) nx.hidden = !ns;
      if (ns) { var e = c.path[Math.min(c.path.length - 1, c.path.indexOf(q) + 9)]; put(nx, CCH.stickOf(e, e.dl), e.th); nx.style.transform = 'scale(' + (1 + 1.1 * Math.max(0, soon - CCH.K.LEAD) / K.SOON).toFixed(2) + ')'; }
    }
    w = word(c); if (cap.textContent !== mine) { cap0 = cap.textContent; said = ''; }   // ほかの部品（ピット離れの終わりなど）が書き換えたら、戻す文を覚え直す
    if (w !== said && (!said || world.t - saidT > 0.5)) { said = w; saidT = world.t; cap.textContent = mine = (world.opt.coach && world.opt.coach.who || '師匠') + '：' + w; cap.classList.add('coach'); }
  }
  // 真上の画（top_view.js が呼ぶ。世界の座標のまま描く）
  function top(x, V) {
    if (!c || !c.on || !c.path || show() === 'mark') return; var i, p, b = null, w = Math.max(0.5, 3 / V.sc); x.lineWidth = w; x.lineCap = 'round'; x.lineJoin = 'round'; x.globalAlpha = 0.85;
    for (i = 0; (p = node[n0 + i]); i++) { var s = p.r < 0.9 ? '#ff9020' : '#eefaff'; if (s !== b) { if (b) { x.lineTo(p.x, p.z); x.stroke(); } x.strokeStyle = b = s; x.beginPath(); x.moveTo(p.x, p.z); } else x.lineTo(p.x, p.z); } if (b) x.stroke();
    if (last && c.cut) { var a = bar.rotation.y; x.strokeStyle = '#ff2a24'; x.lineWidth = Math.max(0.9, 4 / V.sc); x.beginPath(); x.moveTo(last.x - 3 * Math.sin(a), last.z - 3 * Math.cos(a)); x.lineTo(last.x + 3 * Math.sin(a), last.z + 3 * Math.cos(a)); x.stroke(); } x.globalAlpha = 1;
  }
  // ---- 設定（3D版だけで開いたとき） ----
  function bind(id, k, f) { var e = el(id); if (!e) return; e.value = String(st[k]); e.addEventListener('change', function () { st[k] = f(e.value); UTL.save('fpvCoach', st); }); }
  bind('coShow', 'show', String); bind('coTac', 'tac', String); bind('coPr', 'pr', Number); bind('coLead', 'lead', Number);
  return { K: K, st: st, step: step, draw: draw, top: top, on: function () { return !!(c && c.on && c.path) && show() !== 'line' && !(world.opt.coach && world.opt.coach.go); }, get: function () { return c; } };
})();
