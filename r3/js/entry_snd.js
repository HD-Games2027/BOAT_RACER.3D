// 一人称3D — 優勝戦の入場のファンファーレ（ENTS、149回目。ユーザーの希望 2026-12-27「ゴージャス感を増して」）：G3・G2・G1・SG の4曲
// ※ メロディー（mel）と速さは2D版のまま。まわりに和音（ch）・低音（bass）・飾りのラッパ（orn）を足し、1つの音を何人かで吹く形にして左右へ広げた。格が上がるほど、人数と楽器が増える
//  G3：トランペット・ホルン・低音・ティンパニ／G2：＋ハモリ・小太鼓・シンバル／G1：＋弦・トロンボーン・飾りのラッパ／SG：＋合唱・鐘・ハープ・大太鼓
// 画面・世界に依存しない。play(ctx, 出口, 格) で鳴らし、曲の長さ [s] を返す。どの音も WebAudio の部品だけで作る（録音は使わない）
var ENTS = (function () {
  var NT = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
  // 音：[開始(拍), 長さ(拍), 音]。n＝トランペットの人数、pre＝前の小太鼓とティンパニ [s]
  var S = {
    G3: { bpm: 132, n: 2, vol: 0.37, mel: [[0, .5, 'G4'], [.5, .5, 'C5'], [1, .5, 'E5'], [1.5, 1.5, 'G5'], [3, .5, 'E5'], [3.5, 2.5, ['C5', 'E5', 'G5']]],
      ch: [[0, 1.5, 'C4 E4 G4'], [1.5, 1.5, 'B3 E4 G4'], [3, .5, 'B3 D4 G4'], [3.5, 2.5, 'C4 E4 G4']], bass: [[0, 1.5, 'C3'], [1.5, 1.5, 'E3'], [3, .5, 'G2'], [3.5, 2.5, 'C3']], timp: [[0, 'C3'], [1.5, 'G2'], [3, 'G2'], [3.5, 'C3']], cym: [3.5] },
    G2: { bpm: 120, n: 2, vol: 0.38, harm: 1, mel: [[0, .33, 'C5'], [.33, .33, 'C5'], [.66, .34, 'C5'], [1, 1, 'G5'], [2, .5, 'F5'], [2.5, .5, 'E5'], [3, .5, 'D5'], [3.5, 2.5, ['C5', 'E5', 'G5', 'C6']]],
      ch: [[0, 1, 'C4 E4 G4'], [1, 1, 'C4 E4 G4'], [2, .5, 'C4 F4 A4'], [2.5, .5, 'C4 E4 G4'], [3, .5, 'B3 D4 G4'], [3.5, 2.5, 'C4 E4 G4 C5']], bass: [[0, 2, 'C3'], [2, .5, 'F2'], [2.5, .5, 'E3'], [3, .5, 'G2'], [3.5, 2.5, 'C3']],
      timp: [[0, 'C3'], [1, 'C3'], [2, 'F2'], [3, 'G2'], [3.5, 'C3']], cym: [1, 3.5], snr: [[0, 1], [3, .5]] },
    G1: { bpm: 108, pre: 1.2, n: 3, vol: 0.42, harm: 1, mel: [[0, .5, 'A4'], [.5, .5, 'D5'], [1, .5, 'F#5'], [1.5, 1, 'A5'], [2.5, .5, 'F#5'], [3, .5, 'A5'], [3.5, 1, 'B5'], [4.5, .5, 'A5'], [5, 3, ['D5', 'F#5', 'A5', 'D6']]],
      ch: [[0, 1.5, 'D4 F#4 A4'], [1.5, 1, 'D4 F#4 A4'], [2.5, .5, 'D4 F#4 B4'], [3, .5, 'D4 F#4 A4'], [3.5, 1, 'D4 G4 B4'], [4.5, .5, 'C#4 E4 A4'], [5, 3, 'D4 F#4 A4 D5']], bass: [[0, 2.5, 'D3'], [2.5, .5, 'B2'], [3, .5, 'F#2'], [3.5, 1, 'G2'], [4.5, .5, 'A2'], [5, 3, 'D2']],
      timp: [[0, 'D3'], [1.5, 'D3'], [3.5, 'G2'], [4.5, 'A2'], [5, 'D3']], cym: [1.5, 5], roll: [[4, 1, 'A2']], snr: [[3, 2]], orn: [6, ['A4', 'D5', 'F#5']] },
    SG: { bpm: 92, pre: 1.8, n: 3, vol: 0.46, harm: 1, big: 1, mel: [[0, 1, ['C5', 'E5']], [1, .5, 'G4'], [1.5, .5, 'C5'], [2, 1, ['E5', 'G5']], [3, 1, ['G5', 'C6']], [4, .5, 'E5'], [4.5, .5, 'G5'], [5, 1.5, ['A5', 'C6']], [6.5, .5, 'B5'], [7, 4, ['C5', 'E5', 'G5', 'C6', 'E6']]],
      ch: [[0, 2, 'C4 E4 G4'], [2, 1, 'B3 E4 G4'], [3, 1, 'C4 E4 G4 C5'], [4, 1, 'C4 E4 A4'], [5, 1.5, 'C4 F4 A4'], [6.5, .5, 'B3 D4 G4'], [7, 4, 'C4 E4 G4 C5']], bass: [[0, 2, 'C3'], [2, 1, 'E3'], [3, 1, 'C3'], [4, 1, 'A2'], [5, 1.5, 'F2'], [6.5, .5, 'G2'], [7, 4, 'C2']],
      timp: [[0, 'C3'], [2, 'E3'], [3, 'C3'], [5, 'F2'], [6.5, 'G2'], [7, 'C3'], [9, 'C3']], cym: [0, 3, 7], roll: [[5.5, 1.5, 'G2']], snr: [[5, 2]], orn: [8, ['G4', 'C5', 'E5']], bell: [[7, 'C6'], [7.5, 'G6'], [8, 'E6'], [8.5, 'C7'], [9, 'G6'], [9.5, 'E6'], [10, 'C6']] }
  };
  var A = null, W = null, H = null;
  function fq(n) { var m = n.match(/^([A-G])(#?)(\d)$/); return 440 * Math.pow(2, (NT[m[1]] + (m[2] ? 1 : 0) + (+m[3] - 4) * 12) / 12); }
  function rnd(i) { var x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }   // 人のばらつき（毎回同じ）
  function noise(sec, dec) { var n = Math.round(A.sampleRate * sec), b = A.createBuffer(2, n, A.sampleRate); for (var c = 0; c < 2; c++) for (var d = b.getChannelData(c), i = 0, y = 0; i < n; i++) { var x = Math.random() * 2 - 1; if (dec) { var t = i / n, k = 0.75 - 0.6 * t; y += k * (x - y); d[i] = y * Math.pow(1 - t, 3) * Math.min(1, i / (A.sampleRate * 0.02)); } else d[i] = x; } return b; }   // dec：会場の響き（後ろほど高い音が先に消える）
  function filt(type, f, q, g) { var b = A.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (g) b.gain.value = g; return b; }
  function gain(v) { var g = A.createGain(); g.gain.value = v; return g; }
  function pan(x, to) { if (!A.createStereoPanner) return to; var p = A.createStereoPanner(); p.pan.value = x; p.connect(to); return p; }
  function env(g, t, a, pk, hold, rel) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk, t + a); g.gain.setValueAtTime(pk * 0.86, t + a + Math.max(0.03, hold)); g.gain.exponentialRampToValueAtTime(0.0001, t + a + Math.max(0.03, hold) + rel); }
  function osc(type, f, det, to, t, end) { var o = A.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(to); o.start(t); o.stop(end); return o; }
  // 金管の組：n 人が少しずつ違う高さ・出だし・場所で吹く。吹き始めに高い音が開き、伸ばすと少し落ち着く。br＝明るさ（基音の何倍の音まで出るか）、長い音にはビブラート
  function brass(m, f, t, d, v, n, br, spread, seed) {
    var end = t + d + 0.4, lp = filt('lowpass', f * 2, 0.8), pk = filt('peaking', 1400, 0.9, 4), g = A.createGain(), top = Math.min(11000, f * br + 1200), i; lp.frequency.setValueAtTime(f * 1.6, t); lp.frequency.linearRampToValueAtTime(top, t + 0.05); lp.frequency.setTargetAtTime(top * 0.62, t + 0.07, 0.18); if (d > 1.4) lp.frequency.linearRampToValueAtTime(top * 1.05, t + d);
    env(g, t, 0.022, v / Math.sqrt(n), d - 0.08, 0.2); if (d > 1.4) { g.gain.cancelScheduledValues(t + 0.03); g.gain.setTargetAtTime(v / Math.sqrt(n) * 0.72, t + 0.05, 0.12); g.gain.setTargetAtTime(v / Math.sqrt(n), t + d * 0.45, d * 0.2); g.gain.setTargetAtTime(0.0001, t + d - 0.04, 0.07); }
    lp.connect(pk); pk.connect(g); g.connect(m);
    var vg = gain(0); vg.gain.setValueAtTime(0, t); if (d > 0.5) { vg.gain.setValueAtTime(0, t + 0.25); vg.gain.linearRampToValueAtTime(9, t + 0.7); osc('sine', 5.3 + rnd(seed), 0, vg, t, end); }
    for (i = 0; i < n; i++) { var c = pan(Math.max(-1, Math.min(1, spread + (n > 1 ? (i / (n - 1) - 0.5) * 0.7 : 0))), lp), q = rnd(seed * 3.1 + i), o = osc('sawtooth', f, (q - 0.5) * 16 + (i % 2 ? 5 : -5), c, t + q * 0.012, end); o.detune.setValueAtTime(o.detune.value - 45, t); o.detune.linearRampToValueAtTime((q - 0.5) * 16 + (i % 2 ? 5 : -5), t + 0.035); vg.connect(o.detune); }
  }
  // 低音（チューバとコントラバス）
  function low(m, f, t, d, v) { var lp = filt('lowpass', Math.max(420, f * 7), 0.7), g = A.createGain(); env(g, t, 0.03, v, d - 0.1, 0.3); lp.connect(g); g.connect(m); osc('sawtooth', f, -5, lp, t, t + d + 0.5); osc('sawtooth', f, 6, lp, t, t + d + 0.5); var s = gain(0.9); s.connect(g); osc('sine', f, 0, s, t, t + d + 0.5); }
  function strings(m, F, t, d, v) { F.forEach(function (f, i) { var p = pan((i / Math.max(1, F.length - 1) - 0.5) * 1.3, m), lp = filt('lowpass', 3600, 0.5), g = A.createGain(); env(g, t, 0.16, v, d - 0.16, 0.6); lp.connect(g); g.connect(p); [-11, 2, 12].forEach(function (c) { osc('sawtooth', f, c, lp, t, t + d + 0.8); }); }); }
  // 合唱「アー」：声の高さの帯（のどの形で決まる 700・1150・2700Hz）
  function choir(m, F, t, d, v) { var g = A.createGain(), src = gain(1); env(g, t, 0.35, v, d - 0.35, 0.9); g.connect(m); [[700, 5, 1], [1150, 7, 0.7], [2700, 8, 0.28]].forEach(function (q) { var b = filt('bandpass', q[0], q[1]), h = gain(q[2] * 3); src.connect(b); b.connect(h); h.connect(g); }); F.forEach(function (f, i) { [-13, 9].forEach(function (c, k) { var o = osc('sawtooth', f, c, src, t, t + d + 1.1), l = gain(11); osc('sine', 4.8 + 0.3 * i + 0.2 * k, 0, l, t, t + d + 1.1); l.connect(o.detune); }); }); }
  function hit(m, type, f, q, t, v, len) { var s = A.createBufferSource(), b = filt(type, f, q), g = A.createGain(); s.buffer = W; s.loop = true; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(b); b.connect(g); g.connect(m); s.start(t, rnd(t) * 1.5); s.stop(t + len + 0.05); }
  // ティンパニ：皮の響きの比 1・1.5・1.98・2.44
  function timp(m, f, t, v, len) { [[1, 1, 1], [1.5, 0.55, 0.7], [1.98, 0.35, 0.5], [2.44, 0.2, 0.35]].forEach(function (q) { var g = A.createGain(), o = osc('sine', f * q[0], 0, g, t, t + len + 0.1); o.frequency.setValueAtTime(f * q[0] * 1.12, t); o.frequency.exponentialRampToValueAtTime(f * q[0], t + 0.05); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * q[1], t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len * q[2]); g.connect(m); }); hit(m, 'lowpass', 700, 0.7, t, v * 0.5, 0.12); }
  function roll(m, f, t, d, v) { for (var x = 0; x < d; x += 0.062) timp(m, f, t + x, v * (0.25 + 0.75 * x / d), 0.35); }
  function snare(m, t, d, v) { for (var x = 0, i = 0; x < d; x += 0.045, i++) hit(m, 'bandpass', 2600, 0.6, t + x, v * (0.35 + 0.65 * x / d) * (i % 4 ? 0.8 : 1), 0.08); }
  function crash(m, t, v, len) { hit(m, 'highpass', 4200, 0.5, t, v, len); hit(m, 'bandpass', 7800, 1.2, t, v * 0.8, len * 0.7); hit(m, 'bandpass', 420, 1, t, v * 0.5, 0.25); }
  function swell(m, t, d, v) { var s = A.createBufferSource(), b = filt('highpass', 3800, 0.5), g = A.createGain(); s.buffer = W; s.loop = true; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + d); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.05); s.connect(b); b.connect(g); g.connect(m); s.start(t); s.stop(t + d + 0.1); }
  function bell(m, f, t, v, sp) { var p = pan(sp || 0, m); [[1, 1, 2.6], [2.0, 0.5, 1.9], [2.76, 0.42, 1.4], [5.4, 0.2, 0.7]].forEach(function (q) { var g = A.createGain(), o = osc('sine', f * q[0], 0, g, t, t + q[2] + 0.1); o.detune.value = 3 * q[0]; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * q[1], t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + q[2]); g.connect(p); }); }
  function harp(m, t, up) { ['C4', 'E4', 'G4', 'C5', 'E5', 'G5', 'C6', 'E6', 'G6', 'C7'].forEach(function (n, i) { var g = A.createGain(), x = t + i * up; osc('triangle', fq(n), 0, g, x, x + 1.2); g.gain.setValueAtTime(0.0001, x); g.gain.linearRampToValueAtTime(0.10, x + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, x + 1.1); g.connect(pan(-0.6 + i * 0.12, m)); }); }

  function live(ctx, to, g) {
    var q = S[g], k = { G3: 1, G2: 2, G1: 3, SG: 4 }[g]; if (!q) return 0; if (A !== ctx) { A = ctx; W = noise(2); H = noise(3.2, true); }
    // 出口：直接の音＋会場の響き → 大きい所だけ抑える（割れないように）
    var m = gain(1), end = A.createDynamicsCompressor(), o = gain(q.vol), wet = gain(0.32 + 0.14 * k), cv = A.createConvolver(), dl = A.createDelay(0.1); end.threshold.value = -14; end.ratio.value = 3; end.attack.value = 0.008; end.release.value = 0.2; cv.buffer = H; dl.delayTime.value = 0.022; m.connect(end); m.connect(dl); dl.connect(cv); cv.connect(wet); wet.connect(end); end.connect(o); o.connect(to);
    var b = 60 / q.bpm, pre = q.pre || 0, T0 = A.currentTime + 0.08, t = function (x) { return T0 + pre + x * b; }, F = function (s) { return s.split(' ').map(fq); }, z = q.mel[q.mel.length - 1], fin = z[0], sd = 1;
    function chord(x) { for (var i = 0; i < q.ch.length; i++) if (x < q.ch[i][0] + q.ch[i][1] - 1e-6) return F(q.ch[i][2]); return F(q.ch[q.ch.length - 1][2]); }
    if (pre) { snare(m, T0, pre, 0.30); roll(m, fq(k === 4 ? 'C3' : 'A2'), T0, pre, 0.42); swell(m, T0, pre, 0.10 + 0.03 * k); if (k === 4) harp(m, t(0) - 0.42, 0.042); }
    // メロディー：トランペット。単音のときは、その時の和音の1つ下の音でハモる
    q.mel.forEach(function (n) {
      var ns = [].concat(n[2]).map(fq), d = n[1] * b, x = t(n[0]); ns.forEach(function (f, i) { brass(m, f, x, d, (ns.length === 1 ? 0.30 : 0.36 / Math.sqrt(ns.length)), ns.length > 3 ? Math.min(2, q.n) : q.n, 7, ns.length > 1 ? -0.4 + 0.8 * i / (ns.length - 1) : -0.15, sd++); });
      if (q.harm && ns.length === 1) { var best = 0; chord(n[0]).forEach(function (c) { for (var o2 = 0.5; o2 < 5; o2 *= 2) { var f = c * o2; if (f < ns[0] * 0.9 && f > best) best = f; } }); if (best) brass(m, best, x, d, 0.17, 2, 6, 0.35, sd++); }
      if (k >= 3) brass(m, ns[ns.length - 1] / 2, x, d, 0.16, 2, 5, 0.3, sd++);   // 1オクターブ下を重ねて太く
    });
    q.ch.forEach(function (c) { var f = F(c[2]), d = c[1] * b, x = t(c[0]); f.forEach(function (h, i) { brass(m, h, x, d, 0.12, k >= 3 ? 2 : 1, 3, -0.5 + i / Math.max(1, f.length - 1), sd++); if (k >= 3 && i < 3) brass(m, h / 2, x, d, 0.09, 1, 5, 0.5 - i * 0.4, sd++); }); if (k >= 3) strings(m, f.map(function (h) { return h * 2; }).concat(f[0]), x, d, k === 4 ? 0.030 : 0.024); if (k === 4 && c[1] >= 1) choir(m, f, x, d, 0.035); });
    q.bass.forEach(function (c) { low(m, fq(c[2]), t(c[0]), c[1] * b, 0.26); });
    q.timp.forEach(function (c) { timp(m, fq(c[1]), t(c[0]), 0.62, 1.5); if (q.big) timp(m, 49, t(c[0]), 0.4, 0.9); }); (q.roll || []).forEach(function (c) { roll(m, fq(c[2]), t(c[0]), c[1] * b, 0.4); swell(m, t(c[0]), c[1] * b, 0.16); });
    q.cym.forEach(function (c) { crash(m, t(c), 0.20 + 0.03 * k, 1.8 + 0.4 * k); }); (q.snr || []).forEach(function (c) { snare(m, t(c[0]), c[1] * b, 0.22); });
    if (q.orn) for (var i = 0; i < 6; i++) q.orn[1].forEach(function (n, j) { brass(m, fq(n), t(q.orn[0] + i / 3), (i === 5 ? 0.6 : 0.24) * b, 0.12, 1, 7, j * 0.5 - 0.5, sd++); });   // 終わりの和音の中で、三連符のラッパがもう一度鳴る
    (q.bell || []).forEach(function (c, i) { bell(m, fq(c[1]), t(c[0]), 0.09, i % 2 ? 0.6 : -0.6); }); if (k === 4) harp(m, t(fin), 0.05); if (k >= 3) roll(m, fq(k === 4 ? 'C3' : 'D3'), t(z[0] + z[1] - 1.2), 1.2 * b, 0.32);
    return pre + (z[0] + z[1]) * b + 0.8;
  }
  // 音の部品が多い（SG で約750個）ので、出走前に1曲分をまとめて計算しておき、本番は再生するだけにする。間に合わなければ、その場で鳴らす
  var done = {}, busy = {};
  function prep(g) {
    var C = window.OfflineAudioContext || window.webkitOfflineAudioContext, q = S[g]; if (!q || !C || done[g] || busy[g]) return; busy[g] = true;
    var z = q.mel[q.mel.length - 1], sec = (q.pre || 0) + (z[0] + z[1]) * 60 / q.bpm + 3.4;
    try { var c = new C(2, Math.round(44100 * sec), 44100), len = live(c, c.destination, g); c.startRendering().then(function (b) { done[g] = { b: b, len: len }; busy[g] = false; }, function () { busy[g] = true; }); } catch (x) { busy[g] = true; }
    A = null;   // 計算用の部品を、本番の音の出口で使わないように
  }
  function wait(g) { return !!busy[g] && !done[g]; }   // いま計算しているところか
  function play(ctx, to, g) { var d = done[g]; if (!d) return live(ctx, to, g); var s = ctx.createBufferSource(); s.buffer = d.b; s.connect(to); s.start(ctx.currentTime + 0.02); return d.len; }
  return { S: S, prep: prep, wait: wait, play: play, live: live };
})();
