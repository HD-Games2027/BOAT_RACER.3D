// ===== チルトとペラ（TUN）：レース前の調整を、物理の値に直す（62回目） =====
// 画面に依存しない単独のモジュール（node・Worker でも動く）。選び方（枠ごとの割合）とペラの型の増減は2D版（03_tune_stb の cpuTilt・propShift・cpuProp）と同じ
//  ・チルト：モーターの取り付け角度 [°]。−0.5 が基準（3D版の物理はこの状態で合わせてあるので、−0.5・バランスなら60回目と同じ走り）
//    跳ねる（上げる）と、水中のギヤケースと水切り板が艇尾を押し下げ、艇首が浮く → 濡れる長さが縮む → 摩擦が減って伸びる。代わりに、水をつかむ長さも縮んで横の踏ん張りが減り、滑走に乗るまで艇首が上がりすぎて出足が落ちる
//    押し下げる力は速さの2乗に比例するので、遅いうちは伸びの得が出ない。計算は body.js（濡れる長さ）と phys.js
//  ・ペラの型：出足型＝低い速さの推力が増えて高い速さで減る、伸び型＝その逆（羽根の角度＝ピッチの違い）。モーター値の点に足して motor.js で推力にする
var TUN = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, _MO = rq ? rq('./motor.js') : MOT;
  var K = {
    BASE: -0.5, STAB: 0,              // 基準のチルト・安定板のときの上限 [°]（2D版と同じ）
    A0: 2, A1: 6, LOSS: 0.4           // ペラの型の増減 A＝A0＋A1×ペラ能力/100（モーター値の点）。反対側は −LOSS×A
  };
  var TILTS = [-0.5, 0, 0.5, 1, 1.5, 2, 3], PROPS = ['burst', 'bal', 'start'], PNAME = { burst: '出足型', bal: 'バランス', start: '伸び型' };
  function limit(tilt, env) { return env && env.stab ? Math.min(K.STAB, tilt) : tilt; }
  // 自動の艇の選び方：r＝乱数の関数、fr＝枠（進入は枠なり）、env＝風と波
  function pick(r, fr, env) {
    var p = r(), a = r(), b = r(), t, prop = fr <= 3 ? (p < 0.6 ? 'burst' : p < 0.9 ? 'bal' : 'start') : (p < 0.5 ? 'start' : p < 0.8 ? 'bal' : 'burst');
    if (env && env.stab) return { tilt: a < 0.6 ? -0.5 : 0, prop: prop };
    t = fr <= 2 ? -0.5 : fr === 3 ? (a < 0.6 ? -0.5 : 0) : fr === 4 ? (a < 0.6 ? 0 : -0.5) : fr === 5 ? (a < 0.5 ? 0.5 : 0) : a < 0.25 ? 1.5 : b < 0.6 ? 0.5 : 0;
    if (env && env.wave >= 6 && t > 0) t -= 0.5;
    return { tilt: t, prop: prop };
  }
  // ペラの型をモーター値に足す（m は変えずに写しを返す）
  function prop(m, ab, dir) {
    if (!m || !dir || dir === 'bal') return m; var A = K.A0 + K.A1 * (ab ? ab.prop : 80) / 100, o = {}, k, x = dir === 'burst' ? 'start' : 'burst'; for (k in m) o[k] = m[k];
    o[dir] += A; o[x] -= K.LOSS * A; return o;
  }
  // 艇の状態 S に付ける数字 tl＝基準から跳ねた角度 [°]（0なら付けない）
  function fit(S, tilt) { var t = tilt - K.BASE; if (t > 0) S.tl = t; return S; }
  function deg(t) { return (t < 0 ? '−' : t > 0 ? '+' : '') + Math.abs(t).toFixed(1); }
  return { K: K, TILTS: TILTS, PROPS: PROPS, PNAME: PNAME, limit: limit, pick: pick, prop: prop, fit: fit, deg: deg, rng: _MO.rng };
})();
if (typeof module !== 'undefined') module.exports = TUN;
