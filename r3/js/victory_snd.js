// 一人称3D — ファンファーレ（優勝・優勝戦の入場）・歓声・拍手（VSND、131・138回目）：2D版の 05_sound.js（CROWD・FANF）と同じ曲と作り方。音の出口と音量は motor_snd.js（MSND.out）
// ※ 鳴らすだけ。拍手は、手を打つ音を並べた波形を最初の1回だけ計算して使い回す（2D版は1打ごとに部品を作っていた）
var VSND = (function () {
  var ROAR = 1.5, A = null, out = null, nz = null, wn = null, rv = null, bus = null, cl = null, tm = 0, tier = 0, NT = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
  function ready() { var o = MSND.out(); if (!o) return false; if (A !== o.ctx) { A = o.ctx; out = A.createGain(); out.connect(A.destination); nz = wn = rv = cl = bus = null; } out.gain.cancelScheduledValues(A.currentTime); out.gain.setValueAtTime(o.v, A.currentTime); return true; }
  function buf(sec, f) { var b = A.createBuffer(1, Math.round(sec * A.sampleRate), A.sampleRate); f(b.getChannelData(0), A.sampleRate); return b; }
  function noise() { return nz || (nz = buf(3, function (d) { for (var i = 0, p = 0; i < d.length; i++) { p = 0.85 * p + 0.15 * (Math.random() * 2 - 1); d[i] = p * 2.2 + (Math.random() * 2 - 1) * 0.25; } })); }
  function white() { return wn || (wn = buf(2, function (d) { for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; })); }
  function filt(type, f, q) { var b = A.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  // 歓声：ノイズを人の声の高さの帯で5本鳴らし、少しずつずらす
  function roar(lv, dur) {
    var t = A.currentTime + 0.02; for (var v = 0; v < 5; v++) {
      var s = A.createBufferSource(), g = A.createGain(), sh = 0.85 + Math.random() * 0.3, a = 0.25 + Math.random() * 0.3, pk = lv * (0.6 + Math.random() * 0.5) / 5, d0 = t + Math.random() * 0.25; s.buffer = noise(); s.loop = true;
      [[650, 2.5, 1], [1150, 3, 1], [2600, 4, 0.35]].forEach(function (q) { var b = filt('bandpass', q[0] * sh, q[1]), h = A.createGain(); h.gain.value = q[2]; s.connect(b); b.connect(h); h.connect(g); });
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk, d0 + a); for (var x = a; x < dur * 0.7; x += 0.18) g.gain.setTargetAtTime(pk * (0.65 + Math.random() * 0.5), d0 + x, 0.08); g.gain.setTargetAtTime(0.0001, d0 + dur * 0.7, dur * 0.18);
      g.connect(out); s.start(t, Math.random() * 2); s.stop(t + dur + 1.5);
    }
  }
  // 拍手：3.2秒に420回。1回ごとに高さ・強さ・長さをばらつかせる
  function claps() {
    return cl || (cl = buf(3.2, function (d, fs) {
      for (var i = 0; i < 420; i++) { var p = Math.floor(Math.random() * (d.length - fs * 0.05)), f = [900, 1500, 2400][i % 3] * (0.8 + Math.random() * 0.5), w = 2 * Math.PI * f / fs, r = Math.exp(-w / 3), c = 2 * r * Math.cos(w), y1 = 0, y2 = 0, k = 0.02 + Math.random() * 0.04, n = Math.round(fs * (0.012 + Math.random() * 0.02)); for (var j = 0; j < n; j++) { var y = (Math.random() * 2 - 1) * (1 - j / n) * (1 - j / n) + c * y1 - r * r * y2; y2 = y1; y1 = y; d[p + j] += y * k; } }
      for (var m = 0, q = 0; q < d.length; q++) m = Math.max(m, Math.abs(d[q])); for (q = 0; q < d.length; q++) d[q] *= 0.6 / m;
    }));
  }
  function clap(lv, dur) { var s = A.createBufferSource(), g = A.createGain(), t = A.currentTime + 0.05; s.buffer = claps(); s.loop = true; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(lv, t + 0.25); g.gain.setValueAtTime(lv, t + dur * 0.55); g.gain.linearRampToValueAtTime(0.0001, t + dur); s.connect(g); g.connect(out); s.start(t, Math.random() * 3); s.stop(t + dur + 0.1); }

  function fq(n) { var m = n.match(/^([A-G])(#?)(\d)$/); return 440 * Math.pow(2, (NT[m[1]] + (m[2] ? 1 : 0) + (+m[3] - 4) * 12) / 12); }
  function env(g, t, a, pk, hold, rel) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk, t + a); g.gain.setValueAtTime(pk, t + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel); }
  function osc(type, f, det, to, t, end) { var o = A.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(to); o.start(t); o.stop(end); return o; }
  function brass(m, f, t, d, v) {
    var lp = filt('lowpass', f, 2), g = A.createGain(); lp.frequency.setValueAtTime(f * 1.5, t); lp.frequency.linearRampToValueAtTime(Math.min(9000, f * 7), t + 0.06); lp.frequency.linearRampToValueAtTime(f * 4, t + d); env(g, t, 0.025, v, Math.max(0, d - 0.08), 0.22); lp.connect(g); g.connect(m);
    var vg = A.createGain(); vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(d > 0.4 ? f * 0.006 : 0, t + Math.min(d, 0.35)); osc('sine', 5.5, 0, vg, t, t + d + 0.3);
    [['sawtooth', 1, -6, 0.5], ['sawtooth', 1, 6, 0.5], ['square', 0.5, 0, 0.18]].forEach(function (q) { var h = A.createGain(); h.gain.value = q[3]; h.connect(lp); vg.connect(osc(q[0], f * q[1], q[2], h, t, t + d + 0.3).frequency); });
  }
  function hit(m, type, f, q, t, v, len, nb) { var s = A.createBufferSource(), b = filt(type, f, q), g = A.createGain(); s.buffer = nb || noise(); s.loop = true; env(g, t, 0.003, v, 0, len); s.connect(b); b.connect(g); g.connect(m); s.start(t); s.stop(t + len + 0.1); }
  function timp(m, f, t, v, len, nb) { var g = A.createGain(), o = osc('sine', f, 0, g, t, t + len + 0.1); o.frequency.setValueAtTime(f * 1.6, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.06); env(g, t, 0.004, v, 0, len); g.connect(m); hit(m, 'lowpass', 600, 0.7, t, v * 0.5, 0.18, nb); }
  function strings(m, fs, t, d, v) { var lp = filt('lowpass', 2600, 0.7), g = A.createGain(); env(g, t, 0.35, v, Math.max(0, d - 0.35), 0.9); lp.connect(g); g.connect(m); fs.forEach(function (f) { osc('sawtooth', f, -9, lp, t, t + d + 1); osc('sawtooth', f, 9, lp, t, t + d + 1); }); }
  function bell(m, f, t, v) { [[1, 1, 2.4], [2.76, 0.45, 1.4], [5.4, 0.25, 0.8]].forEach(function (q) { var g = A.createGain(); env(g, t, 0.003, v * q[1], 0, q[2]); osc('sine', f * q[0], 0, g, t, t + q[2] + 0.1); g.connect(m); }); }
  // 曲：[開始(拍), 長さ(拍), 音]。格が上がるほど長く厚い
  var SONG = [
    { bpm: 150, mel: [[0, .4, 'C5'], [.5, .4, 'E5'], [1, .4, 'G5'], [1.5, 2, ['C5', 'E5', 'C6']]] },
    { bpm: 140, mel: [[0, .5, 'G4'], [.5, .5, 'C5'], [1, .5, 'E5'], [1.5, .5, 'G5'], [2, .5, 'E5'], [2.5, 2.5, ['C5', 'E5', 'G5', 'C6']]], timp: [[2.5, 'C3']], cym: [2.5] },
    { bpm: 128, mel: [[0, .33, 'G4'], [.33, .33, 'G4'], [.66, .34, 'G4'], [1, .5, 'C5'], [1.5, .5, 'E5'], [2, 1, 'G5'], [3, .5, 'A5'], [3.5, .5, 'B5'], [4, 3, ['C5', 'E5', 'G5', 'C6']]], harm: 1, timp: [[1, 'C3'], [4, 'C3']], cym: [4] },
    { bpm: 116, pre: 1, mel: [[0, .5, 'D5'], [.5, .5, 'F#5'], [1, .5, 'A5'], [1.5, 1, 'D6'], [2.5, .5, 'B5'], [3, .5, 'A5'], [3.5, .5, 'G5'], [4, .5, 'F#5'], [4.5, .5, 'E5'], [5, 3.5, ['D5', 'F#5', 'A5', 'D6']]], harm: 1, timp: [[1.5, 'D3'], [5, 'D3']], cym: [1.5, 5], str: [[5, 3.5, ['D4', 'A4', 'F#5']]], bell: [[5, 'D6'], [5.5, 'A6']] },
    { bpm: 96, pre: 2, mel: [[0, 1, ['G4', 'C5', 'E5']], [1, .5, 'G5'], [1.5, .5, 'E5'], [2, 1, ['F5', 'A5']], [3, 1, ['G5', 'B5']], [4, .5, 'C6'], [4.5, .5, 'B5'], [5, .5, 'A5'], [5.5, .5, 'B5'], [6, 5, ['C5', 'E5', 'G5', 'C6', 'E6', 'G6']]], timp: [[0, 'C3'], [2, 'F2'], [3, 'G2'], [6, 'C3']], cym: [0, 3, 6], str: [[0, 2, ['C4', 'G4', 'E5']], [2, 2, ['F4', 'C5', 'A5']], [4, 2, ['G4', 'D5', 'B5']], [6, 5, ['C4', 'G4', 'C5', 'E5', 'G5']]], bell: [[6, 'C6'], [6.5, 'E6'], [7, 'G6'], [7.5, 'C7'], [8.5, 'G6'], [9, 'C7']] }
  ];
  // 優勝戦の入場（138回目）：G3以上の優勝戦で、ピット離れと同時に鳴らす
  var INTRO = {
    G3: { bpm: 132, mel: [[0, .5, 'G4'], [.5, .5, 'C5'], [1, .5, 'E5'], [1.5, 1.5, 'G5'], [3, .5, 'E5'], [3.5, 2.5, ['C5', 'E5', 'G5']]], timp: [[3.5, 'C3']] },
    G2: { bpm: 120, mel: [[0, .33, 'C5'], [.33, .33, 'C5'], [.66, .34, 'C5'], [1, 1, 'G5'], [2, .5, 'F5'], [2.5, .5, 'E5'], [3, .5, 'D5'], [3.5, 2.5, ['C5', 'E5', 'G5', 'C6']]], harm: 1, timp: [[1, 'C3'], [3.5, 'C3']], cym: [3.5] },
    G1: { bpm: 108, pre: 1.2, mel: [[0, .5, 'A4'], [.5, .5, 'D5'], [1, .5, 'F#5'], [1.5, 1, 'A5'], [2.5, .5, 'F#5'], [3, .5, 'A5'], [3.5, 1, 'B5'], [4.5, .5, 'A5'], [5, 3, ['D5', 'F#5', 'A5', 'D6']]], harm: 1, timp: [[1.5, 'D3'], [5, 'D3']], cym: [5], str: [[5, 3, ['D4', 'A4', 'D5']]] },
    SG: { bpm: 92, pre: 1.8, mel: [[0, 1, ['C5', 'E5']], [1, .5, 'G4'], [1.5, .5, 'C5'], [2, 1, ['E5', 'G5']], [3, 1, ['G5', 'C6']], [4, .5, 'E5'], [4.5, .5, 'G5'], [5, 1.5, ['A5', 'C6']], [6.5, .5, 'B5'], [7, 4, ['C5', 'E5', 'G5', 'C6', 'E6']]], timp: [[0, 'C3'], [3, 'G2'], [7, 'C3']], cym: [3, 7], str: [[0, 3, ['C4', 'G4', 'E5']], [3, 4, ['F4', 'C5', 'A5']], [7, 4, ['C4', 'G4', 'C5', 'E5']]], bell: [[7, 'C6'], [7.5, 'G6'], [8, 'E6'], [8.5, 'C7']] }
  }, TIER = { G3: 1, G2: 2, G1: 3, SG: 4 };
  // 曲を m へ鳴らす。k＝格 0〜4、nb＝打楽器の雑音の波形。戻り値＝曲の長さ [s]
  function song(S, k, m, nb) {
    var b = 60 / S.bpm, T0 = A.currentTime + 0.08, x, t = function (q) { return T0 + (S.pre || 0) + q * b; }, z = S.mel[S.mel.length - 1];
    for (x = 0; x < (S.pre || 0); x += 0.045) hit(m, 'bandpass', 2400, 0.8, T0 + x, 0.35 * (0.3 + 0.7 * x / S.pre), 0.09, nb);
    S.mel.forEach(function (q) { var ns = [].concat(q[2]), d = q[1] * b; ns.forEach(function (n) { brass(m, fq(n), t(q[0]), d, 0.42 / Math.sqrt(ns.length)); }); if (S.harm && ns.length === 1) brass(m, fq(ns[0]) * Math.pow(2, -4 / 12), t(q[0]), d, 0.22); if (k >= 2 && q[1] >= 1) brass(m, fq(ns[0]) / 2, t(q[0]), d, 0.25); });
    (S.timp || []).forEach(function (q) { timp(m, fq(q[1]), t(q[0]), 0.9, 1.3, nb); }); (S.cym || []).forEach(function (q) { hit(m, 'highpass', 5200, 0.7, t(q), 0.32 + 0.05 * k, 1.6 + 0.3 * k, nb); });
    (S.str || []).forEach(function (q) { strings(m, q[2].map(fq), t(q[0]), q[1] * b, 0.12); }); (S.bell || []).forEach(function (q) { bell(m, fq(q[1]), t(q[0]), 0.16); });
    return (S.pre || 0) + (z[0] + z[1]) * b + 0.8;
  }
  function master(k, to) { var m = A.createGain(); m.gain.value = (0.10 + 0.012 * k) * 3.2; m.connect(to); return m; }
  function fanfare(k) { if (ready()) song(SONG[k], k, master(k, out)); }
  // 会場の響き：2.6秒で消える雑音を畳み込む（2D版と同じ）
  function hall() { if (rv) return rv; rv = A.createBuffer(2, Math.round(A.sampleRate * 2.6), A.sampleRate); for (var c = 0; c < 2; c++) for (var d = rv.getChannelData(c), i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.6); return rv; }
  // g＝'G3'〜'SG'。戻り値：まだ音を出せない（画面に触れた直後など）なら 0、鳴らしたら長さ [s]
  function intro(g) {
    var k = TIER[g]; if (!k || !ready()) return 0; introStop(); bus = A.createGain(); bus.connect(out);
    var m = master(k, bus), wet = A.createGain(), h = A.createConvolver(); wet.gain.value = 0.15 + 0.12 * k; h.buffer = hall(); m.connect(wet); wet.connect(h); h.connect(bus);
    if (k >= 4) for (var x = 0, d = INTRO[g].pre; x < d; x += 0.07) timp(m, fq('C3'), A.currentTime + 0.08 + x, 0.5 * (0.35 + 0.65 * x / d), 0.25, white());
    return song(INTRO[g], k, m, white());
  }
  function introStop() { if (!bus) return; var b = bus, t = A.currentTime; bus = null; b.gain.setValueAtTime(1, t); b.gain.linearRampToValueAtTime(0, t + 0.25); setTimeout(function () { b.disconnect(); }, 400); }
  // 歓声と拍手を続ける（毎コマ）。k＝格 0〜4、near＝スタンドまでの近さ 0〜1
  function cheer(dt, k, near) { tm -= dt; if (tm > 0 || !ready()) return; tm = 2.6; var g = (0.7 + 0.15 * k) * (0.35 + 0.65 * near); roar(ROAR * g, 3.2); clap(0.35 * g, 3); }
  function stop() { tm = 0; if (A && out) { out.gain.cancelScheduledValues(A.currentTime); out.gain.setTargetAtTime(0, A.currentTime, 0.2); } }
  return { fanfare: fanfare, intro: intro, introStop: introStop, cheer: cheer, stop: stop };
})();
