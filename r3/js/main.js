// 一人称3D 操作確認 — メインループ（入力→世界を進める→描画・HUD）と起動
// ※ 画面のファイル（scene〜main）はページ全体で変数を共有し、index.html の順に実行する。phys・autopilot・assist・wake は単独のモジュール（node でも読める）
// ---------- ループ ----------
var last = performance.now(), acc = 0, inThr = 0, trailT = 0;
var headV = new THREE.Vector3(), velP = new THREE.Vector3();
function frame(now) {
  var dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (PAUSE.frame() || RLOGV.isOpen()) { requestAnimationFrame(frame); return; } // レースログを開いている間は走りも描画も止める（シミュレーションに力を回す）
  if (RPV.on()) { RPV.frame(dt); requestAnimationFrame(frame); return; }     // 俯瞰リプレイの間も同じ
  // 入力
  stickRelax(dt);
  var th, r;
  if (keyInput(dt)) { th = kbTh; r = kbR; } else { th = IN.th; r = IN.r; }
  inThr = stickLev(r);
  // 計算：世界を 1/120 秒ずつ進める（world.js）
  var n = 0; world.inp.th = th; world.inp.thr = inThr; world.inp.on = IN.active || STK.wait > 0 || !!(kbTh || kbR); acc += dt;
  var cap = !!world.me.S.cap, ff = cap && race && !race.over ? 3 : 0, tf = performance.now() + 8;   // 自分が転覆したら、残りは早送り（1コマ 8ms まで）
  acc += dt * ff; if (VICT.on()) { acc = 0; VICT.step(dt); } while (acc >= WLD.H) { WLD.step(world, WLD.H); if (race) RACE.tick(race); COACHV.step(WLD.H); acc -= WLD.H; n++; if (ff && performance.now() > tf) acc = Math.min(acc, WLD.H * 0.9); }
  // ここから下は描くだけ（world は読むだけ）
  var me = world.me, S = me.S, vic = VICT.on(), R = vic ? [] : world.rivals, EV = world.ev, autoOn = me.auto || me.wd != null || !!me.tp, APS = me.A, simT = world.t;
  var sgW = autoOn && !!world.sg && !!me.sg && !me.sg.over && !PIT.on(me);   // 94回目：自動運転でラインを越えるまで。自動運転の出力（全開）ではなく、実際に効いている操作を映す
  if (autoOn && n) { th = sgW ? AP.deltaToStick(PH, me.inD) : me.out.th; inThr = sgW ? me.inT : me.out.r; } else if (me.hz != null) { th = 0; inThr = me.inT; }
  lastStick = th;
  if (!vic) recT += dt; if (recT >= REC_DT) { recT -= REC_DT; recRow(simT - world.t0); }
  trailT += dt; if (trailT > 0.25) { trailT = 0; trail.push([S.x, S.z]); if (trail.length > 600) trail.shift(); }
  waterMat.uniforms.uT.value = now / 1000; waterMat.uniforms.uSt.value = S.eT || 0; barrierDraw(dt); crestMat.uniforms.uT.value = foamMat.uniforms.uT.value = now / 1000;
  // 艇の姿勢
  var spd = Math.hypot(S.u, S.v);
  attitude(S, AT, dt, now / 1000); TOPUI.wreck(!!S.cap && Math.abs(S.phi) > 80 * D);   // 視界が横に回って水面が迫ったら、真上の画へ
  for (var ri = 0; ri < R.length; ri++) {
    var o = rvView(ri), g = o.m.g, s2 = o.b.S; g.visible = true; o.m.ghost(!!o.b.rt); o.m.man(!s2.cap);
    attitude(s2, o.AT, dt, now / 1000);
    g.position.set(s2.x + Math.cos(s2.psi) * P.hullC, o.AT.h + (s2.cap ? 0.15 : 0), s2.z - Math.sin(s2.psi) * P.hullC);
    g.rotation.order = 'YXZ'; g.rotation.set(o.AT.q, s2.psi, o.AT.p);
    o.m.mot.rotation.y = -s2.delta; o.m.prop.rotation.x += dt * (8 + 90 * s2.thr);
  }
  WLIGHT.draw(R, rvView);
  boat.position.set(S.x + Math.cos(S.psi) * P.hullC, AT.h, S.z - Math.sin(S.psi) * P.hullC); // 物理の原点＝重心、模型の原点＝艇体中央
  boat.rotation.order = 'YXZ'; boat.rotation.set(AT.q, S.psi, AT.p);
  var wf = wakeFeel(S, dt); boat.position.y += wf.y; boat.rotation.z += wf.p; // 引き波の揺れ（見た目だけ）
  motor.rotation.y = -S.delta;
  var hdeg = (S.delta / D) / P.MOTOR_MAX_DEG * 540;
  wheel.rotation.z = hdeg * D;
  prop.rotation.x += dt * (8 + 90 * S.thr);
  drawWake(me.W, wakeR[0], simT, true); for (var wi2 = 0; wi2 < 5; wi2++) drawWake(R[wi2] ? R[wi2].W : me.W, wakeR[wi2 + 1], simT, !!R[wi2]); updSpray(dt);
  // カメラ（頭）：艇に乗った位置から、遅れと体の傾きを足す
  look += (lookT - look) * Math.min(1, dt * 7);
  boat.updateMatrixWorld();
  var lean = AT.hr + AT.q * 0.7;
  headV.set(-0.55, 0.98 + (AT.hd - AT.h) , -lean * 0.9);
  headV.applyMatrix4(boat.matrixWorld);
  camera.position.copy(headV);
  SHL.z = -0.26 - lean * 0.6; SHR.z = 0.26 - lean * 0.6;
  camera.rotation.set(-0.09 + VICT.pitch() + AT.hp + wf.p * 0.7, S.psi - Math.PI / 2 + look * 135 * D, (AT.hr) * (1 - Math.abs(look) * 0.6));
  if (window.__ext) { var e = window.__ext; _a.set(e[0], e[1], e[2]); _a.applyMatrix4(boat.matrixWorld); camera.position.copy(_a); _b.set(0, 0.3, 0).applyMatrix4(boat.matrixWorld); camera.lookAt(_b); } // 確認用：外から見る
  venueDraw(); FLOWV.frame(dt); CLKV.frame(world); goalLine();
  SUNV.frame(dt, R); SCNV.frame(); CROWDV.frame(dt, now / 1000); RAINV.frame(dt, S, look * 135 * D, TOPUI.on());
  RSCV.draw(world, now / 1000);   // 救助艇とパトランプ
  BANDV.draw();   // 事故のときに通る線
  COACHV.draw(dt);   // 師匠のお手本
  if (TOPUI.on()) TOPUI.draw(dt); else renderer.render(scene, camera);
  // 実際に進んでいる方向の印
  var vm = document.getElementById('velMark');
  if (showVel && spd > 2 && Math.abs(look) < 0.3) {
    var cc = Math.cos(S.psi), ss = Math.sin(S.psi);
    var vx = S.u * cc - S.v * ss, vz = -S.u * ss - S.v * cc, k = 40 / spd;
    velP.set(camera.position.x + vx * k, camera.position.y - 0.6, camera.position.z + vz * k).project(camera);
    if (velP.z < 1 && Math.abs(velP.x) < 1.2) {
      vm.style.display = 'block'; velDir(S);
      vm.style.left = ((velP.x + 1) / 2 * innerWidth) + 'px'; vm.style.top = ((1 - velP.y) / 2 * innerHeight) + 'px';
    } else vm.style.display = 'none';
  } else vm.style.display = 'none';
  // 左上の枠（76回目：ふだんは順位と周回だけ。開発用の数字は「操作」の設定、速度は VIEWHUD.speed で出す）
  if (VIEW.dev || VIEWHUD.on()) hud.sp.textContent = (spd * 3.6).toFixed(0);
  if (VIEW.dev) {
  var Rr = Math.abs(S.r) > 0.02 ? S.u / Math.abs(S.r) : Infinity;
  hud.mo.textContent = (S.delta / D >= 0 ? '左 ' : '右 ') + Math.abs(S.delta / D).toFixed(1) + '°';
  hud.hd.textContent = Math.abs(hdeg).toFixed(0) + '°';
  hud.lv.textContent = (S.thr * 100).toFixed(0) + '%';
  hud.R.textContent = isFinite(Rr) && Rr < 999 ? Rr.toFixed(1) + 'm' : '直進';
  hud.b.textContent = (Math.atan2(S.v, Math.max(0.5, S.u)) / D).toFixed(1) + '°';
  hud.g.textContent = (Math.abs(S.ay) / 9.81).toFixed(2) + 'G'; hud.bd.textContent = bodyText(S);
  hud.lap.textContent = (race ? RACE.clock(race) : simT - world.t0).toFixed(1) + 's';
  if (R.length) {
    var cc2 = Math.cos(S.psi), ss2 = Math.sin(S.psi), best = null, bd = 1e9;
    R.forEach(function (o) { var dd = Math.hypot(o.S.x - S.x, o.S.z - S.z); if (dd < bd) { bd = dd; best = o; } });
    var ddx = best.S.x - S.x, ddz = best.S.z - S.z, ff = ddx * cc2 - ddz * ss2, ll = -ddx * ss2 - ddz * cc2;
    hud.rv.textContent = best.fr + '号艇 ' + (ff >= 0 ? '前' : '後ろ') + Math.abs(ff).toFixed(0) + 'm・' + (ll >= 0 ? '左' : '右') + Math.abs(ll).toFixed(0) + 'm';
  } else hud.rv.textContent = 'なし';
  }
  evTag.classList.toggle('fl', EV.foulT > 0);
  var evBig = EV.foulT > 0 && (EV.foul.ov && EV.foul.a === me.fr || !!BANDV.now());   // 線が出ている間はほかの艇の反則も同じ大きさ・同じ場所に出す（186回目：札が跳ねないように）
  if (EV.foulT > 0) { var FL = EV.foul, mF = me.fr; evTag.hidden = false; evTag.classList.remove('wk'); evTag.textContent = FL.ov ? (FL.a === mF ? '不良航法！' : FL.a + '号艇が不良航法') + (FL.bd ? '（赤い線を越えた）' : '（転覆艇の近くで追い越し）') : FL.a === mF ? '不良航法！（' + FL.b + '号艇への' + FL.k + '）' : FL.a + '号艇が不良航法（' + (FL.b === mF ? 'あなた' : FL.b + '号艇') + 'への' + FL.k + '）'; }
  else if (EV.mkT > 0 && EV.mkT >= EV.hitT) { evTag.hidden = false; evTag.classList.remove('wk'); evTag.textContent = 'ターンマークに接触！（' + EV.mkN + '回目）'; }
  else if (EV.hitT > 0) { evTag.hidden = false; evTag.classList.remove('wk'); evTag.textContent = '接触！ ' + EV.who + '号艇（' + EV.hitN + '回目）'; }
  else if (BANDV.now()) { var SLT = me.slow > 1 ? '速さは自動' : 'このあと約' + Math.round(WRK.K.VS * 3.6) + 'km/h', bo = BANDV.out(race.es[0].bo, world.t); evBig = true; evTag.hidden = false; evTag.classList.remove('wk'); evTag.textContent = bo ? (BANDV.now().w.side < 0 ? '赤い線の外側：不良航法になる' : '赤い線の内側：不良航法になる') : BANDV.now().w.side < 0 ? '「内」の指示：赤い線の内側を順番のまま（' + SLT + '）' : '転覆艇：赤い線の外側を順番のまま（' + SLT + '）'; }
  else if (RACE.ahead(race)) { evBig = true; evTag.hidden = false; evTag.classList.remove('wk'); evTag.textContent = '転覆艇に注意：避けて通過'; }
  else if (S.bar > 0.1) { evTag.hidden = false; evTag.classList.remove('wk'); evTag.textContent = '小回り防止の帯に接触'; }
  else if ((S.wvVent || 0) > 0.25) { evTag.hidden = false; evTag.classList.add('wk'); evTag.textContent = '引き波：ペラが空気を噛む'; }
  else if ((S.sv || 0) > 0.2) { evTag.hidden = false; evTag.classList.add('wk'); evTag.textContent = '切りすぎ：ペラが空気を噛む'; }
  else if ((S.wvCapNow || 1) < 0.97) { evTag.hidden = false; evTag.classList.add('wk'); evTag.textContent = '引き波の泡の中'; }
  else if ((S.wvLift || 0) > 0.45) { evTag.hidden = false; evTag.classList.add('wk'); evTag.textContent = '引き波に乗った'; }
  else evTag.hidden = true;
  evTag.classList.toggle('big', evBig); apTag.classList.toggle('big', autoOn && !!S.cap);
  MODE.draw(); SKLUI.hud(); TECUI.draw(); var tcT = TECUI.text();
  if (!vic) { wakeGlow(S, dt); nearDraw(dt); turnGuide(dt); }
  thBar.style.height = (inThr * 100) + '%';
  // スティックのつまみ
  var kr = IN.active ? IN.r : 0, kth = IN.active ? IN.th : (IN.hold ? IN.th : 0);
  // 158回目：離しても保持しているときは、つまみを離した所に薄く残す（159回目：レバーも保持）。前は中央に描いていて、戻ったように見えた
  var held = stkHeld() && !(kbTh || kbR) && me.hz == null && !autoOn; if (held) kr = IN.r || Math.max(0.5, IN.rH || 0); knob.style.opacity = held ? 0.55 : '';
  if (!IN.active && (kbTh || kbR)) { kr = kbR; kth = kbTh; }
  if (tcT) { apTag.classList.remove('semi'); apTag.hidden = false; apTag.textContent = tcT; }
  if (me.hz != null && !autoOn) { kr = 1; kth = 0; }   // 61回目：指を離していても全開で直進中
  if (autoOn) { kr = sgW ? me.sg.oko == null ? 0 : levToR(me.inT) : levToR(me.out.r); kth = sgW ? AP.deltaToStick(PH, me.inD || 0) : me.out.th; }
  if (tcT) { /* 技の表示を出している */ }
  else if (me.tp) apTag.hidden = true;   // 技ターン中は、進行方向の円の AUTO で知らせる
  else if (autoOn) { apTag.classList.remove('semi'); apTag.hidden = false; apTag.textContent = S.cap ? '転覆：残りのレースを早送り中' : me.wd != null ? RTR.text(me) : PIT.on(me) ? '自動運転中・待機行動' : '自動運転中・' + (APS.mode === 'turn' ? 'ターン' : (APS.blocked ? '内に艇・待つ' : '直線')) + (APS.yld ? '・譲る' : '') + '（' + (APS.next === 0 ? '1M' : '2M') + 'へ' + (APS.mode !== 'turn' && APS.ep && APS.ep.k === APS.k ? '・進入' + (APS.adj != null && APS.adjK === APS.k ? APS.adj : APS.ep.eT).toFixed(0) + 'm' + (APS.adjWhy ? '・' + APS.adjWhy : '') : '') + (APS.rcv ? '・マークの反対側から戻る' : '') + '）'; }
  else if (AS.C.ON && AS.st.mode) { apTag.hidden = false; apTag.classList.add('semi'); apTag.textContent = AS.st.mode === 1 ? 'セミ：出口の切り戻し' : 'セミ：当て舵 ' + (AS.st.act / D > 0 ? '左' : '右') + Math.abs(AS.st.act / D).toFixed(0) + '°'; }
  else if (!autoOn) apTag.hidden = true;
  var R0 = 106, kx = 120 + Math.sin(kth * D) * R0 * Math.max(kr, 0), ky = 120 - Math.cos(kth * D) * R0 * Math.max(kr, 0);
  knob.style.left = (kx / 240 * 100) + '%'; knob.style.top = (ky / 134 * 100) + '%';
  MSND.frame(world, look * 135 * D, race && race.over && !vic);
  drawMini(); WINDI.draw(dt);
  autoQ(dt);
  requestAnimationFrame(frame);
}
drawStick(); applyQ('mid'); MODE.boot(); reset(); rvUI.apply();
requestAnimationFrame(frame);
