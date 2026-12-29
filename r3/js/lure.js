// ===== つられて出る（LURE。ユーザーの依頼 2026-12-29） =====
// 外の艇が先に起こして前へ出てきそうだと、まくられまいとして、自分のタイミングより早く起こすことがある（フライングになることもある）
// 仕組み：外の艇（すぐ外と、その外）が全開のままならラインに着く時刻を見て、それが自分の狙いより SEE 秒以上早ければ、狙いをその艇に合わせ直す。あせる分だけ、さらに早くなる
// 起きるかどうかはレースごと・艇ごとに1回だけ決める。画面に依存しない
var LURE = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null;
  var K = {
    P: function (pers) { return Math.cbrt(100 * Math.max(0, Math.min(1, pers))) / 100; },   // つられる確率：性格（0〜100）の立方根をそのまま%に（ユーザー決定 2026-12-29）。100で4.6%、50で3.7%、20で2.7%、0で0%
    OV: 0.1,         // あせって余分に早くなる幅の最大 [s]
    SEE: 0.03,       // 外の艇がこれだけ早そうなら気になる [s]
    EYE: 0.4,        // 外の艇が起こしてから、それに気づくまで [s]
    N: 2,            // 何艇外まで気にするか
    HOLD: 0.6        // プレイヤー：つられて握ってしまい、自分で戻せるまで [s]
  };
  // b.sg に、このレースのくじ（lr）と、あせる幅（lo）を置く。r1・r2＝0〜1の乱数
  function put(g, r1, r2) { g.lr = r1; g.lo = K.OV * r2; }
  function on(g, pers) { return g.lr != null && g.lr < K.P(pers); }   // 場面が来たら、つられるか
  // 艇 b の、いまの狙いのST。aim＝もともとの狙い。L＝コース順の全艇、eta(c)＝艇 c が全開のままラインに着く時刻（大時計の秒）
  function aim(b, aim0, t, L, eta) {
    var g = b.sg, i, k, c, a = aim0; i = L.indexOf(b);
    for (k = i + 1; k < L.length && k <= i + K.N; k++) { c = L[k]; if (!c.sg || c.sg.over || c.sg.oko == null || t - c.sg.oko < K.EYE) continue; var e = eta(c); if (e < aim0 - K.SEE) a = Math.min(a, e - g.lo); }
    return a;
  }
  return { K: K, put: put, on: on, aim: aim };
})();
if (typeof module !== 'undefined') module.exports = LURE;
