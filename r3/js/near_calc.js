// ===== 近づいてくる艇の先読み（NRC） 33回目p =====
// 画面に依存しない単独のモジュール（node でも require できる）。2艇が今の速さと回り方（円弧）のまま進んだとき、何秒後にどこまで近づくかを出す
//  前はマークを「すき間6m以内」だけで出していて、旋回中に内の後ろから速い艇が来ると、出てから約1秒で当たっていた
var NRC = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, _PH = rq ? rq('./phys.js') : PH;
  var K = {
    T: 2.6, DT: 0.1,        // 先読みの長さ・刻み [s]
    FAR: 24,                // これより離れた艇は先読みしない [m]
    G_ON: 1.5, G_OFF: 2.2,  // 先読みで、すき間がこれ未満になるなら出す／出したあとはこれを超えるまで消さない [m]
    HOLD: 0.5               // 出したら少なくともこの時間は出しておく [s]（ちらつき防止。near_draw.js）
  };
  // t 秒後の位置（前速・横速・回頭を保つ）
  function arc(S, t, o) {
    var a = S.r * t, s1, c1; if (Math.abs(a) < 1e-4) { s1 = t; c1 = 0; } else { s1 = Math.sin(a) / S.r; c1 = (1 - Math.cos(a)) / S.r; }
    var f = S.u * s1 - S.v * c1, l = S.u * c1 + S.v * s1, c = Math.cos(S.psi), n = Math.sin(S.psi);
    o.x = S.x + f * c - l * n; o.z = S.z - f * n - l * c; o.psi = S.psi + a; return o;
  }
  // 艇体どうしのすき間 [m]（当たりの計算と同じ3つの円。負＝重なり）
  function gap(a, b) {
    var H = _PH.P.hitC, h0 = _PH.P.hullC, ca = Math.cos(a.psi), na = Math.sin(a.psi), cb = Math.cos(b.psi), nb = Math.sin(b.psi), g = 1e9;
    for (var i = 0; i < H.length; i++) for (var j = 0; j < H.length; j++) {
      var xa = h0 + H[i][0], xb = h0 + H[j][0];
      g = Math.min(g, Math.hypot(a.x + ca * xa - b.x - cb * xb, a.z - na * xa - b.z + nb * xb) - H[i][1] - H[j][1]);
    }
    return g;
  }
  var A = {}, B = {}, R = { t: 0, g: 0, now: 0 };
  // S から見た O：now＝今のすき間、g＝先読みの最小のすき間、t＝すき間が lim を切るまでの秒数（切らなければ Infinity）
  function look(S, O, lim) {
    R.now = R.g = gap(S, O); R.t = R.now < lim ? 0 : Infinity;
    if (Math.hypot(S.x - O.x, S.z - O.z) > K.FAR) return R;
    for (var t = K.DT; t <= K.T + 1e-6; t += K.DT) { var g = gap(arc(S, t, A), arc(O, t, B)); if (g < R.g) R.g = g; if (g < lim && R.t === Infinity) { R.t = t; break; } }
    return R;
  }
  return { K: K, arc: arc, gap: gap, look: look };
})();
if (typeof module !== 'undefined') module.exports = NRC;
