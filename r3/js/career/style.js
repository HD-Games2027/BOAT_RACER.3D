// ===== 走り方の攻め具合（STY）：自分で操作した1走を、0（慎重）〜100（強気）の点にする =====
// 画面に依存しない単独のモジュール（node でも動く）。走りには手を出さず、レース中に読むだけ。着順は使わない
var STY = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, B = '../';
  var _N = rq ? rq(B + 'near_calc.js') : NRC, _C = rq ? rq(B + 'course.js') : CRS, _R = rq ? rq(B + 'race.js') : RACE, _SK = rq ? rq(B + 'skill.js') : SKL;
  // 点の付け方（仮）。MID が50点になる値（自動運転133走の平均に合わせてある）で、0 が100点・MID の2倍が0点（引き波は逆）
  var K = {
    DT: 0.1, SEE: 12, TX: 25,          // 測る刻み [s]・これより離れた艇は見ない [m]・マークの手前これ以内からをターンとみなす [m]
    ST: 0.10,                          // 能力の平均STよりこれだけ早ければ100点、遅ければ0点 [s]。フライングは100点
    TURN: 4.1, STR: 4.1, WAKE: 1.5,    // ターンごと・直線ごとの、前か横の艇にいちばん詰めた間隔 [m]（後ろから詰められた分は数えない）。先頭でない間に引き波へ入った回数 [回/10秒]
    W: { turn: 0.4, str: 0.2, wake: 0.2, st: 0.2 }, BACK: 20    // 配分。引き波は、先頭でない時間が BACK 秒より短ければ数えない
  };
  function clip(x) { return Math.max(0, Math.min(100, x)); }
  // m（watch の記録）→ { s 攻め具合 0〜100, w 測れた割合 0〜1, p 項目ごとの点 }。近くに艇がいなかった項目は数えない。自動運転を使った・何も測れなければ null
  function score(m) {
    if (!m || m.auto) return null; var p = {}, a = 0, w = 0, k, av = function (L, mid) { return L.reduce(function (t, g) { return t + clip(100 - 50 * g / mid); }, 0) / L.length; };
    if (m.st != null) p.st = clip(m.dq === 'F' ? 100 : 50 + 50 * (m.aim - m.st) / K.ST);
    if (m.turn.length) p.turn = av(m.turn, K.TURN); if (m.str.length) p.str = av(m.str, K.STR);
    if (m.back >= K.BACK) p.wake = clip(50 * (m.wake / m.back * 10) / K.WAKE);
    for (k in p) { a += p[k] * K.W[k]; w += K.W[k]; } return w ? { s: a / w, w: w, p: p } : null;
  }
  function watch(r) {
    var w = r.w, e = r.es[0], next = 0, zone = 0, cur = null, m = { st: null, aim: null, dq: '', turn: [], str: [], wake: 0, back: 0, auto: false }, wet = false;
    function close() { if (cur && cur.see) (zone > 0 ? m.turn : m.str).push(cur.g); cur = null; }
    return { m: m, tick: function () {
      if (m.st == null && e.at.length) { m.st = _R.stOf(r, e); m.dq = e.dq; m.aim = _SK.stMean(w.me.ab ? w.me.ab.start : 50); if (w.me.auto) m.auto = true; }
      if (!e.at.length || e.fin != null || e.wd != null) { if (e.fin != null) close(); return; }
      if (w.me.auto) m.auto = true; if (w.t < next) return; next = w.t + K.DT;
      var S = w.me.S, z = Math.abs(S.x) > _C.M1.x - K.TX ? 1 : -1, g = 99; if (z !== zone) { close(); zone = z; } if (!cur) cur = { g: 99, see: false };
      w.rivals.forEach(function (b, i) { var o = r.es[i + 1]; if (o.wd != null || o.fin != null || Math.hypot(b.S.x - S.x, b.S.z - S.z) > K.SEE + 3 || (b.S.x - S.x) * Math.cos(S.psi) - (b.S.z - S.z) * Math.sin(S.psi) < -1) return; g = Math.min(g, Math.max(0, _N.gap(S, b.S))); });
      if (g < K.SEE) { cur.see = true; cur.g = Math.min(cur.g, g); }
      if (r.order[0] !== e) { m.back += K.DT; var on = (S.wvLift || 0) > 0.45 || (S.wvVent || 0) > 0.25; if (on && !wet) m.wake++; wet = on; }
    } };
  }
  return { K: K, watch: watch, score: score };
})();
if (typeof module !== 'undefined') module.exports = STY;
