// 一人称3D — 景色の四季（SEAS）：開催の月（world.opt.month、1〜12）から、木・草・山・田畑の色と、積もった雪の量を決める。渡さなければ季節なし（場ごとの元の絵のまま）
// ※ 描くだけで、走りには影響しない。形にするのは scenery.js（SCNV）、どの木をどこに置くかは scenery_set.js（SCNS）。降る雪は雨の側（冬の雨）
// 暦は関東の平地をめやすに：桜は3月に咲き始め4月に満開、5〜6月は若葉、10月に色づき始め11月に紅葉、12〜2月は裸木。スギ・マツ・ヤシは一年中緑
var SEAS = (function () {
  function rgb(h) { return [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255]; }
  function mix(a, b, t) { return a.map(function (q, i) { return q + (b[i] - q) * t; }); }
  function H(a, b) { var x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); }
  var RED = [0xc4502c, 0xd8902e, 0xdcb23c, 0xa8462c, 0xb87a3a].map(rgb), TWIG = rgb(0x6c5c50), BUD = rgb(0x93906a), FRESH = rgb(0x98b85e), DEEP = rgb(0x4a7636), DRY = rgb(0xb3a071), PINK = rgb(0xf0bfcd);
  //          1     2     3     4     5     6     7     8     9     10    11    12月
  var GREEN = [null, null, null, [FRESH, 0.7], [FRESH, 0.5], [FRESH, 0.2], [DEEP, 0.35], [DEEP, 0.45], [DEEP, 0.1], null, null, null],   // 葉の緑：若葉→濃い緑
    AUT = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0.45, 0.95, 0],                        // 紅葉の進み
    GRASS = [[DRY, 0.85], [DRY, 0.85], [DRY, 0.45], [FRESH, 0.3], [FRESH, 0.3], [DEEP, 0.15], [DEEP, 0.45], [DEEP, 0.5], [DEEP, 0.2], [DRY, 0.25], [DRY, 0.55], [DRY, 0.75]],
    SNOW = { 4: [1, 1, 0.5, 0, 0, 0, 0, 0, 0, 0, 0, 0.8], 7: [0.75, 0.8, 0.3, 0, 0, 0, 0, 0, 0, 0, 0, 0.5] };   // 雪の積もる場（4疾風・7水鏡）の、地面と屋根の雪の割合
  function at(m) {
    if (!(m >= 1 && m <= 12)) return null; var i = m - 1, bare = m === 12 || m <= 2;
    return {
      m: m, bare: bare, aut: AUT[i],
      snow: function (look) { return SNOW[look] ? SNOW[look][i] : 0; },
      by: function (list) { return list[i]; },
      // 1本の木。kind：'saku' 桜、'icho' いちょう、ほかは広葉樹。返り値＝[色, 葉のつき方（1 葉がしげる、0 枝だけ）]
      leaf: function (c, sd, kind) {
        if (kind === 'saku') { if (m === 3) return [PINK, 0]; if (m === 4) return [PINK, 1]; c = rgb(0x5f8f48); }
        if (bare) return [TWIG, 0]; if (m === 3) return [BUD, 0];
        if (AUT[i]) return [mix(c, kind === 'icho' ? rgb(0xe2b92f) : kind === 'saku' ? RED[H(sd, 3) > 0.5 ? 0 : 1] : RED[Math.floor(H(sd, 7) * 5)], AUT[i] * (0.7 + 0.3 * H(sd, 9))), 1];
        return [mix(c, GREEN[i][0], GREEN[i][1]), 1];
      },
      // 木立の板（色と高さの割合の組）。紅葉の間は、色の違う板を重ねて混ぜる
      belt: function (c) {
        if (bare) return [[mix(c, TWIG, 0.8), 0.92]]; if (m === 3) return [[mix(c, BUD, 0.6), 0.95]];
        if (AUT[i]) return [[mix(c, RED[1], AUT[i]), 1], [mix(c, RED[3], AUT[i]), 0.93], [mix(c, RED[2], AUT[i] * 0.8), 0.84]];
        return [[mix(c, GREEN[i][0], GREEN[i][1]), 1]];
      },
      // 草地：緑の所だけ変える（土・舗装はそのまま）
      grass: function (c) { return c[1] < c[0] * 1.01 || c[1] < c[2] * 1.2 ? c : mix(c, GRASS[i][0], GRASS[i][1]); },
      // 山の木々：a・b＝でこぼこの番号、o.ev＝常緑の割合、o.hz＝かすみ（遠いほど色の違いが薄い）、o.grass＝木のない草の丘
      hill: function (c, a, b, o) {
        if (o.grass) return this.grass(c);
        var k = (1 - (o.ev == null ? 0.3 : o.ev)) * (1 - 0.6 * o.hz), n = H(a, b + o.sd); if (n < (o.ev == null ? 0.3 : o.ev)) k *= 0.3;
        if (bare) return mix(c, rgb(0x857668), k * 0.85); if (m === 3) return mix(c, BUD, k * 0.6); if (AUT[i]) return mix(c, RED[Math.floor(H(a, b + 5) * 5)], Math.min(1, k * AUT[i] * 1.25));
        return m === 4 && n > 0.86 ? mix(c, PINK, k * 0.8) : mix(c, GREEN[i][0], GREEN[i][1] * Math.min(1, k * 1.3));
      }
    };
  }
  return { at: at, rgb: rgb };
})();
