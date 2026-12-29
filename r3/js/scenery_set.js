// 一人称3D — 9つのレース場の景色の中身（SCNS）：場ごとに、遠くの景色 far・岸 near・スタンド stand・水の色 sea・屋根の前の縁 roof・席 seat。部品と描き方は scenery.js（SCNV）
// 座標：x＝1Mの方が+、z＝スタンドの方が+ [m]。向こう岸は z＝−100 から奥、スタンドは z＝75 から奥。方角は [°]（0＝1Mの先、−90＝向こう岸の奥、90＝スタンドの奥、180＝2Mの先）
var SCNS = (function () {
  function hs(a, b) { return SCNV.hs(a, b); }
  function V3(x, y, z) { return new THREE.Vector3(x, y, z); }
  // ---------- 岸 ----------
  // 四角い池の岸：コンクリートの縁と、そのまわりの地面。side＝左右も岸で囲むか
  function bank(M, wall, land, side, h) {
    h = h || 1.6; var B = -100, R = 285, L = -300; M.box(-7, -1, B - 0.6, 586, h + 1, 1.2, wall); M.ground(-700, -450, 700, B - 1, h - 0.1, land);
    if (side) { M.box(R + 0.6, -1, -15, 1.2, h + 1, 172, wall); M.ground(R + 1, B - 1, 700, 450, h - 0.1, land); M.box(L - 0.6, -1, -15, 1.2, h + 1, 172, wall); M.ground(-700, B - 1, L - 1, 450, h - 0.1, land); }
  }
  // スタンド側の岸と地面
  function quay(M, col, x) { x = x || 285; M.box(0, -1, 70, x * 2, 1.8, 1.5, 0x324048); M.ground(-x, 70.7, x, 450, 0.75, col, 0); }
  // 芝の土手（川）：前の斜面と天端
  function levee(M, z, d, h, x0, x1, col, top) { var g = SCNV.rgb(col); M.quad([x0, -0.5, z], [x1, -0.5, z], [x1, h, z - d], [x0, h, z - d], g, 4); M.ground(x0, z - d - 9, x1, z - d, h, top, 0); }
  // ---------- 建物 ----------
  var WALLS = [0xd9d4c8, 0xc7ccd0, 0xb9a893, 0xe3e1da, 0xa9b2b8, 0xcbb9a6, 0x9c8f86, 0xd2c3b2];
  // 街：奥行 z0〜z1 の帯に、間隔 gap・高さ h0〜h1 の建物を並べる
  function town(M, x0, x1, z0, z1, gap, h0, h1, sd, wall) {
    for (var x = x0, i = 0; x < x1; i++) { var w = gap * (0.55 + 0.5 * hs(i, sd)), t = hs(i, sd + 3), z = z0 + (z1 - z0) * hs(i, sd + 7), h = h0 + (h1 - h0) * t * t, d = 10 + 8 * hs(i, sd + 5), C = SCNV.rgb((wall || WALLS)[Math.floor(hs(i, sd + 11) * 7.99) % (wall || WALLS).length], 0.88 + 0.14 * hs(i, sd + 2)); M.box(x + w / 2, 1, z, w, h, d, C, 2, 0, 0x8c9296); if (h > 26 && t > 0.6) M.box(x + w / 2, 1 + h, z, w * 0.4, 3.5, 4, 0xa7adb0); x += w + gap * 0.22 * (0.4 + hs(i, sd + 9)); }
  }
  var TILE = [0x59636c, 0x6d5248, 0x47525c, 0x7a5a46, 0x4c5a52];
  // 家並み：切妻の屋根の低い家
  function houses(M, x0, x1, z0, z1, gap, sd, roofs) { for (var x = x0, i = 0; x < x1; x += gap * (0.75 + 0.5 * hs(i, sd + 1)), i++) { var w = 8 + 4 * hs(i, sd), h = 4.5 + 2.5 * hs(i, sd + 2), z = z0 + (z1 - z0) * hs(i, sd + 4), a = (hs(i, sd + 6) - 0.5) * 0.3 + (hs(i, sd + 8) > 0.6 ? Math.PI / 2 : 0); M.box(x, 1, z, w, h, 7.5, WALLS[Math.floor(hs(i, sd + 3) * 8)], 2, a); M.gable(x, 1 + h, z, w + 1.4, 2.6, 9, (roofs || TILE)[Math.floor(hs(i, sd + 5) * (roofs || TILE).length)], a, 0, 0xcfc9bd); } }
  // 広葉樹・針葉樹。kind＝木の種類（'saku' 桜、'icho' いちょう）。季節があれば葉の色が変わり、冬は枝だけになる
  function tree(M, x, z, y, h, col, sd, kind) {
    if (M.q) { var L = M.q.leaf(SCNV.rgb(col), sd, kind); if (!L[1]) return bare(M, x, z, y, h, L[0], sd); col = L[0]; }
    var c = (typeof col === 'number' ? SCNV.rgb(col) : col).map(function (q) { return q * (0.88 + 0.24 * hs(sd, 4)); }), k = c.map(function (q) { return q * 1.1; }); M.cyl(x, y, z, 0.22, 0.16, h * 0.4, 5, 0x5a4636); M.blob(x, y + h * 0.60, z, h * 0.40, 0.92, c, sd); M.blob(x + h * 0.20, y + h * 0.48, z + h * 0.1, h * 0.27, 0.85, k, sd + 2); M.blob(x - h * 0.22, y + h * 0.50, z - h * 0.05, h * 0.27, 0.85, k, sd + 5);
  }
  // 桜のライトアップの明るさ：花の3・4月（と季節なし）はいっぱい、紅葉の10・11月は中くらい、葉だけ・枝だけの月はうっすら
  // 残照の庭の木：紅葉の10・11月（と季節なし）がいちばん明るく、桜の混じる3・4月、葉、枝の順
  function parkLit(M) { return M.q ? M.q.by([0.3, 0.3, 0.7, 0.8, 0.5, 0.5, 0.5, 0.5, 0.5, 0.8, 0.9, 0.3]) : 0.9; }
  function sakuLit(M) { return M.q ? M.q.by([0.2, 0.2, 1, 1, 0.25, 0.25, 0.25, 0.25, 0.25, 0.5, 0.8, 0.2]) : 1; }
  // 葉の落ちた木（咲き始めの桜も）：幹と太い枝に、細かい枝のかたまり
  function bare(M, x, z, y, h, c, sd) {
    var B = 0x5e4d40; M.cyl(x, y, z, 0.24, 0.13, h * 0.5, 5, B); for (var i = 0; i < 5; i++) { var a = i * 1.257 + hs(sd, 6) * 6, r = h * (0.22 + 0.1 * hs(i, sd)); M.bar([x, y + h * (0.28 + 0.05 * i), z], [x + r * Math.cos(a), y + h * (0.62 + 0.06 * i), z + r * Math.sin(a)], 0.13, B); }
    M.blob(x, y + h * 0.64, z, h * 0.36, 0.9, c, sd, 9); M.blob(x, y + h * 0.60, z, h * 0.26, 0.95, c, sd + 3, 9);
  }
  function cedar(M, x, z, y, h, col, sd) { var c = SCNV.rgb(col, 0.8 + 0.4 * hs(sd, 4)); M.cyl(x, y, z, 0.3, 0.3, h * 0.2, 5, 0x4a3a2c); for (var i = 0; i < 3; i++) M.cyl(x, y + h * (0.14 + 0.25 * i), z, h * (0.19 - 0.045 * i), h * 0.02, h * (0.42 - 0.04 * i), 7, c, 4); }
  function palm(M, x, z, y, h, sd) { M.cyl(x, y, z, 0.28, 0.18, h, 6, 0x8a7558); for (var i = 0; i < 9; i++) { var a = i * 0.698 + hs(sd, 1) * 3, C = Math.cos(a), S = Math.sin(a), k = SCNV.rgb(0x4f8a3c, 0.85 + 0.3 * hs(i, sd)); M.quad([x - S * 0.1, y + h, z + C * 0.1], [x + C * 1.7 - S * 0.5, y + h + 0.8, z + S * 1.7 + C * 0.5], [x + C * 3.4, y + h - 0.7, z + S * 3.4], [x + C * 1.7 + S * 0.5, y + h + 0.8, z + S * 1.7 - C * 0.5], k, 0); } }

  // 石の灯籠（湖岸に立つ常夜灯。高さ約5m）：台・竿・火袋・笠・宝珠。火袋の窓は、昼は暗い穴、夜だけ火の色。R＝水面に映す火の形を集める入れ物（night_refl.js）
  function toro(M, x, y, z, a, sd, R) {
    var G = SCNV.rgb(0x9a9a90, 0.92 + 0.16 * hs(sd, 1)), n0 = M.cnt(); M.box(x, y - 1.2, z, 2.8, 1.7, 2.8, G, 0, a); M.cyl(x, y + 0.5, z, 0.55, 0.45, 1.7, 8, G); M.box(x, y + 2.2, z, 1.9, 0.35, 1.9, G, 0, a); M.box(x, y + 2.55, z, 1.35, 1.25, 1.35, G, 0, a); M.lit(n0, 0.45, true); M.cyl(x, y + 3.8, z, 1.75, 0.35, 0.85, 6, G); M.cyl(x, y + 4.65, z, 0.3, 0.06, 0.55, 6, G);
    M.box(x, y + 2.72, z, 1.0, 0.92, 1.4, 0x24221e, 0, a); M.box(x, y + 2.72, z, 1.4, 0.92, 1.0, 0x24221e, 0, a); n0 = M.cnt(); M.box(x, y + 2.70, z, 1.04, 0.96, 1.46, 0xffa038, 0, a); M.box(x, y + 2.70, z, 1.46, 0.96, 1.04, 0xffa038, 0, a); glow(M, n0, 3, function () { return sd * 3.7; });
    // 映り込み：ふちへ消えていく縦長の光の筋（a＝灯籠の向き。面は水面の方を向ける）
    var C = Math.cos(a), S = Math.sin(a), b = R.cnt(); [[0.2, 0], [2.2, 0.75], [3.2, 1], [5.2, 0.4], [9, 0]].forEach(function (h, j) { [-1.5, 0, 1.5].forEach(function (u, i) { var k = i === 1 ? h[1] : 0; R.v([x + u * C, y + h[0], z - u * S], [0, 0, 1], [k, 0.60 * k, 0.24 * k], 0); if (i && j) { var q = b + j * 3 + i; R.i.push(q - 4, q - 3, q, q - 4, q, q - 1); } }); }); R.lamp.push([x, y + 3.2, z]);
  }

  // ---------- スタンド ----------
  // 段：n 段・左右 w [m]・段の色を交互に。段の位置と高さは観客（crowd_draw.js）に合わせて全場同じ
  function tiers(M, n, w, c1, c2, back, sn) { M.sn = 0; for (var r = 0; r < n; r++) M.box(0, r * 2.2, 78 + r * 5, w * 2, 2.2, 6, r % 2 ? c1 : c2, 0, 0); for (var x = -w + 25; x < w; x += 25) for (r = 0; r < n; r++) M.box(x, r * 2.2, 75 + r * 5 + 0.05, 1.2, 2.24, 0.2, back || 0xdfe3e6); M.sn = sn || 0; }   // 通路の筋。客席には雪を積もらせない
  // ---------- スタンドの夜の明かり（質感 20＝夜だけ描く。昼の絵は変わらない） ----------
  // mv＝動き方：0 波、1 粒が走る、2 ほぼ一定、3 またたく
  function glow(M, n0, mv, f) { M.tag(n0, 20, function (x, y, z) { return [f(x, y, z), mv]; }); }
  // 客席の段のふち：左右 w、下の段からの色 cs、段ごとの位相のずれ dr、横の細かさ kx。y0・z0＝いちばん下の段の床の高さと前の面
  function rims(M, w, cs, mv, kx, dr, y0, z0) { cs.forEach(function (c, i) { var y = (y0 || 0) + 2.2 * i + 1.8, z = (z0 || 75) - 0.2 + 5 * i, n0 = M.cnt(); M.quad([-w, y, z], [w, y, z], [w, y + 0.42, z], [-w, y + 0.42, z], SCNV.rgb(c), 0); glow(M, n0, mv, function (x) { return x * kx + i * dr; }); }); }
  // 折れ線の明かり：点を順に結ぶ。len＝始めからの長さ [m] で位相を進める
  function line(M, P, t, c, mv, k, s0) { for (var i = 1, L = s0 || 0; i < P.length; i++) { var a = P[i - 1], b = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n0 = M.cnt(); M.bar(a, b, t, c); (function (L) { glow(M, n0, mv, function (x, y, z) { return k * (L + ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1]) + (z - a[2]) * (b[2] - a[2])) / l); }); })(L); L += l; } }
  // 柱の明かり：x の並び・高さ y0〜y1
  function posts(M, xs, z, y0, y1, t, c, mv) { xs.forEach(function (x, i) { line(M, [[x, y0, z], [x, y1, z]], t, Array.isArray(c) ? c[i % c.length] : c, mv, 0.35, i * 7); }); }
  function row(x0, x1, d) { for (var a = []; x0 <= x1 + 0.1; x0 += d) a.push(x0); return a; }
  function cols(M, w, gap, z, h, t, col) { for (var x = -w; x <= w + 0.1; x += gap) M.bar([x, 0.5, z], [x, h, z], t, col); }
  function poles(M, w) { for (var i = -5; i <= 5; i++) { if (Math.abs(i * 42) > w + 60) continue; M.cyl(i * 42, 0, 74.6, 0.32, 0.2, 22, 6, 0xaab2b8); M.box(i * 42, 21.4, 74.4, 5, 1.2, 0.5, 0x59636a); } }   // 照明の柱（屋根が低い場）
  function flags(M, w, n, y, z, cs) { for (var i = 0; i < n; i++) { var x = -w + 2 * w * (i + 0.5) / n; M.bar([x, y, z], [x, y + 7, z], 0.16, 0xe8ecef); M.quad([x, y + 5, z], [x + 3, y + 4.7, z + 0.5], [x + 3, y + 6.6, z + 0.5], [x, y + 6.9, z], SCNV.rgb(cs[i % cs.length]), 0); } }

  return [
    // 0 薄暮：街なかの狭いプール。住宅とビルが岸のすぐ奥まで迫る。スタンドはガラス張りの四角い建物で、西日を背中に隠す
    { sea: [0x204c56, 0x3f7a7c], roof: V3(160, 25, 74), seat: { n: 6, w: 148 },
      far: function (M) { M.hz = 0.62; for (var i = 0; i < 46; i++) { var a = (-178 + 178 * i / 46) * Math.PI / 180, r = 640 + 90 * hs(i, 1), h = 26 + 62 * Math.pow(hs(i, 2), 2.2); M.box(r * Math.cos(a), -1, r * Math.sin(a), 26 + 22 * hs(i, 3), h, 20, WALLS[i % 8], 2, -a + Math.PI / 2); } M.hz = 0.45; var n0 = M.cnt(); M.cyl(560, 0, -210, 8, 1.2, 150, 4, 0xd85a3a); M.cyl(560, 62, -210, 11, 11, 6, 12, 0xeef0f1); M.cyl(560, 100, -210, 6, 6, 4, 10, 0xeef0f1); M.tag(n0, 18, function (x, y) { return [y * 0.05, 2]; }); },   // 電波塔。夜は、光の濃淡が根元から上へ上っていく
      near: function (M) {
        bank(M, 0x8f979b, 0x7d827f, true, 2.4); quay(M, 0x8b9093, 700);
        M.box(-7, 1.4, -101.2, 586, 1.1, 0.4, 0x5f7f98); if (M.q) for (var t = -290; t < 285; t += 13) tree(M, t + 3 * hs(t, 1), -106, 2, 6.5 + hs(t, 2), 0x4e7343, t + 300, 'icho'); else M.trees(-300, -106, 285, -106, 2, 6.5, 0x4e7343, 1);
        houses(M, -330, 330, -122, -114, 15, 3); town(M, -360, 380, -168, -140, 26, 10, 34, 5); town(M, -420, 440, -235, -205, 34, 18, 62, 8);
        for (var i = 0; i < 6; i++) { M.box(305 + 8 * hs(i, 2), 2, -80 + i * 28, 15, 9 + 16 * hs(i, 4), 20, WALLS[(i * 3) % 8], 2); M.box(345, 2, -70 + i * 34, 18, 20 + 28 * hs(i, 6), 22, WALLS[(i * 5 + 1) % 8], 2); M.box(-322, 2, -85 + i * 30, 15, 8 + 12 * hs(i, 8), 20, WALLS[(i * 7 + 2) % 8], 2); }
        for (i = 0; i <= 23; i++) M.box(-345 + i * 30, 2, -186, 2.2, 8.5, 3, 0xa3a9ab); M.box(0, 10.5, -186, 720, 1.8, 9, 0xb8bdbf); M.box(0, 12.3, -181.8, 720, 1, 0.3, 0xcfd3d4);   // 高架
        for (i = 0; i < 6; i++) { M.box(-60 + i * 20.6, 12.4, -186, 20, 3.4, 3, 0xe4e7e8); M.box(-60 + i * 20.6, 13.2, -184.4, 19, 0.7, 0.1, 0xe07b2c); M.box(-60 + i * 20.6, 14.2, -184.4, 18, 0.9, 0.1, 0x2b3a44); }   // 電車
      },
      stand: function (M) {
        tiers(M, 6, 150, 0x8fa0ab, 0x6b7c88, 0xf0c24a); M.box(0, 0, 118, 312, 28, 22, 0xb5c2ca, 2, 0, 0x7f8a90); M.box(0, 25, 96, 316, 1.6, 44, 0xe9edf0); M.box(0, 24.2, 74.2, 316, 2.6, 0.5, 0x2f6f9f);
        [-157, 157].forEach(function (x) { M.box(x, 0, 101, 7, 25, 50, 0x9fb2bd, 2); }); cols(M, 150, 50, 107, 25, 0.8, 0xe4e8ea); M.box(-40, 28, 118, 34, 9, 14, 0xdde3e6, 2, 0, 0x7f8a90); M.box(185, 0, 104, 44, 14, 36, 0xcfc7ba, 2, 0, 0x8a8f92);
        // 夜：段は夕暮れの空の色（藍→紫→紅→橙）、屋根のふちに白い光の粒が走る
        rims(M, 150, [0x3a4cff, 0x6a48f0, 0xa848e0, 0xe8509c, 0xff6a5a, 0xff9a3c], 2, 0.03, 0.9); line(M, [[-160.7, 0.5, 74], [-160.7, 27.2, 73.7], [160.7, 27.2, 73.7], [160.7, 0.5, 74]], 0.5, 0xfff0d8, 1, 0.42); line(M, [[-158, 24, 73.7], [158, 24, 73.7]], 0.4, 0xff9a4a, 2, 0.05);
      } },

    // 1 早瀬：川の土手。1マークの先に赤い鉄橋、向こうは芝の土手と桜並木と瓦屋根の町。スタンドは屋根のない低い段だけ
    { sea: [0x2c4f49, 0x55795f], roof: V3(170, 9.6, 95), seat: { n: 4, w: 168 },
      far: function (M) { M.hz = 0.66; M.range({ a0: -200, a1: 20, r0: 640, r1: 800, H: 26, rg: 0.5, lo: 0x5f8257, hi: 0x4d7050, sd: 3, hz: 0.66, pk: [[-140, 46, 16], [-40, 40, 14]] }); },
      near: function (M) {
        levee(M, -99, 15, 6.5, -700, 700, 0x6d9448, 0xb7ac93); M.ground(-700, -450, 700, -123, 1.5, 0x7a9858); quay(M, 0x7a9558, 700); M.trees(-700, -300, 700, -300, 1, 13, 0x55784a, 4);
        var n0 = M.cnt(); for (var x = -330, i = 0; x < 340; x += 15 + 4 * hs(i, 1), i++) tree(M, x, -121 - 3 * hs(i, 3), 6, 9 + 2.5 * hs(i, 2), 0xeab4c4, i, 'saku'); M.lit(n0, sakuLit(M));   // 桜。夜はライトアップ
        houses(M, -420, 440, -165, -138, 14, 21); houses(M, -420, 440, -200, -176, 15, 33); M.cyl(-190, 1, -190, 1.4, 1.1, 30, 8, 0xb9b0a4);
        // 鉄橋：川を横切る。x＝345、橋脚と三角の骨組み
        for (i = 0; i < 5; i++) { var z0 = -178 + i * 64, z1 = z0 + 64, X = 345, R = 0xc2412c; M.box(X, -1, z0, 5, 10, 5, 0xa9a79f); [-5, 5].forEach(function (s) { M.bar([X + s, 9.5, z0], [X + s, 9.5, z1], 1.3, R); M.bar([X + s, 23, z0 + 9], [X + s, 23, z1 - 9], 1.1, R); M.bar([X + s, 9.5, z0], [X + s, 23, z0 + 9], 1, R); M.bar([X + s, 23, z1 - 9], [X + s, 9.5, z1], 1, R); for (var j = 0; j < 4; j++) { var a = z0 + 9 + j * 11.5; M.bar([X + s, 23, a], [X + s, 9.5, a + 5.75], 0.55, R); M.bar([X + s, 9.5, a + 5.75], [X + s, 23, a + 11.5], 0.55, R); } }); M.box(X, 9.2, (z0 + z1) / 2, 9, 0.8, 64, 0x6b6f70); }
        M.trees(-420, -98, -420, 80, 0, 7, 0x8aa05a, 9); M.box(-430, -1, -10, 16, 2.2, 190, 0x9aa37a);   // 上流の中州とアシ
      },
      stand: function (M) {
        tiers(M, 4, 170, 0xb8b2a4, 0x9b9587, 0x6f9c4e); M.box(0, 0, 100, 360, 8.8, 14, 0x8fae62, 4, 0, 0xb7ac93);
        for (var i = -5; i <= 5; i++) { var x = i * 30; if (!i) continue; M.cyl(x, 12.4, 102, 6, 0.1, 3.2, 4, i % 2 ? 0xf2f4f4 : 0x4f8fc0); [[-4, -4], [4, -4], [4, 4], [-4, 4]].forEach(function (q) { M.bar([x + q[0], 8.8, 102 + q[1]], [x + q[0], 12.5, 102 + q[1]], 0.2, 0xd6dadc); }); }   // 売店のテント
        M.box(12, 8.8, 104, 22, 10, 9, 0xe6e2d6, 2, 0, 0x7d868a); M.box(12, 18.8, 103, 12, 3.4, 7, 0x4a6a7c, 2, 0, 0xd8dcde); var n0 = M.cnt(); poles(M, 170); for (x = -160, i = 50; x < 170; x += 27, i++) if (Math.abs(x - 12) > 18) tree(M, x, 118 + 6 * hs(i, 2), 0.7, 10, 0xeab4c4, i, 'saku'); M.lit(n0, sakuLit(M));
        // 夜：段は若草から桜色、柱と柱の間に提灯の列
        rims(M, 170, [0x58c86a, 0x9ad07a, 0xf0a8c0, 0xff86b0], 0, 0.05, 1.1); n0 = M.cnt(); for (i = -5; i < 5; i++) for (var j = 0; j < 7; j++) { var u = (j + 0.5) / 7; M.cyl((i + u) * 42, 15.2 - 9.6 * u * (1 - u), 74.2, 0.62, 0.62, 1.7, 6, j % 2 ? 0xffb4c4 : 0xff5a3c); } glow(M, n0, 3, function (x) { return Math.round(x / 6) * 1.7; });
      } },

    // 2 落陽：西に開けた海。防波堤の赤い灯台と沖の島、貨物船。夕日は向こう正面の海へ沈む。スタンドは白い帆のテント屋根とヤシ並木
    { beams: [[80, 14.2, -112, 1, 0], [80, 14.2, -112, 1, Math.PI], [330, 22.4, -28, 1, 1.9], [330, 22.4, -28, 1, 1.9 + Math.PI], [-180, 20, -640, 2], [-120, 28, -640, 2], [590, 26, -205, 2], [590, 26, -160, 2]],   // 灯台の回る光（2方向）と、沖の2隻の船のサーチライト（search_light.js）
      sea: [0x0f4a72, 0x2c86a0], roof: V3(200, 18.5, 74), seat: { n: 6, w: 193 },
      far: function (M) {
        M.range({ a0: -152, a1: -112, r0: 700, r1: 800, rg: 0.35, lo: 0x4f7a55, hi: 0x5d8a5f, sd: 5, hz: 0.52, ev: 0.6, pk: [[-138, 46, 7], [-125, 28, 8]] }); M.range({ a0: -66, a1: -44, r0: 720, r1: 800, rg: 0.35, lo: 0x4f7a55, hi: 0x5d8a5f, sd: 8, hz: 0.62, ev: 0.6, pk: [[-55, 34, 6]] }); M.range({ a0: 2, a1: 62, r0: 700, r1: 820, rg: 0.5, lo: 0x5d8259, hi: 0x55775a, sd: 12, hz: 0.50, ev: 0.6, pk: [[34, 66, 16]] });
        M.hz = 0.36; M.box(-150, -1, -640, 92, 9, 14, 0x9a2f2a); M.box(-150, 8, -640, 88, 1, 13, 0x6c7376); for (var i = 0; i < 7; i++) M.box(-176 + i * 11, 9, -640, 10, 5 + 4 * hs(i, 3), 12, [0x3b6ea5, 0xc9772f, 0x5d8f5b, 0xb8bdc0][i % 4]); M.box(-112, 9, -640, 11, 17, 12, 0xf1f1ec, 2); M.cyl(-111, 26, -640, 2.6, 2.2, 6, 8, 0xd06a2a); var n0 = M.cnt(); M.bar([-196, 10, -632], [-150, 27, -632], 0.9, 0xb8bdc0); M.bar([-150, 27, -632], [-111, 32, -632], 0.9, 0xb8bdc0); M.bar([-111, 32, -632], [-104, 10, -632], 0.9, 0xb8bdc0); M.tag(n0, 18, function () { return [0, 1]; });   // 貨物船（夜は船首から船尾へ渡した飾りの明かり）
        M.hz = 0.3; M.box(590, -1, -190, 14, 11, 96, 0x2f4f77); M.box(590, 10, -190, 13, 1, 92, 0x7a4038); M.box(590, 11, -160, 12, 15, 10, 0xf1f1ec, 2); for (i = 0; i < 4; i++) M.bar([590, 11, -232 + i * 17], [590, 25, -232 + i * 17], 1.4, 0xe0c04a);   // もう1隻、1Mの先
      },
      near: function (M) {
        quay(M, 0xd8c9a0, 700); var i, x;
        for (i = 0; i < 2; i++) { x = i ? 175 : -205; var W = i ? 200 : 190; M.box(x, -1.5, -112, W, 3.7, 9, 0xaaa89f, 0, 0, 0xc4c1b6); for (var j = 0; j < W / 4.2; j++) M.cyl(x - W / 2 + 2 + j * 4.2, -1.5, -118 - 2 * hs(j, i), 2.1, 0.7, 2.9 + 1.2 * hs(j, i + 5), 4, 0x9a9a92); }   // 防波堤と消波ブロック
        [[80, -112, 1, 0xd5322b], [330, -28, 1.7, 0xd5322b]].forEach(function (q) { var x = q[0], z = q[1], k = q[2], R = q[3], n0 = M.cnt(); M.cyl(x, 2.2, z, 3 * k, 2.7 * k, 1.4 * k, 14, 0xd4d1c6); M.cyl(x, 2.2 + 1.2 * k, z, 1.8 * k, 1.55 * k, 4 * k, 14, R); M.cyl(x, 2.2 + 5.2 * k, z, 1.55 * k, 1.45 * k, 2 * k, 14, 0xf0f0ea); M.cyl(x, 2.2 + 7.2 * k, z, 1.45 * k, 1.3 * k, 3.5 * k, 14, R); M.cyl(x, 2.2 + 10.7 * k, z, 2 * k, 2 * k, 0.4 * k, 14, 0xf0f0ea); M.cyl(x, 2.2 + 11.1 * k, z, k, k, 1.7 * k, 10, 0xfff0b0, 5); M.cyl(x, 2.2 + 12.8 * k, z, 1.3 * k, 0.2, 1.1 * k, 10, R); M.lit(n0, 0.8, true); });
        M.cyl(-113, 2.2, -112, 1.6, 1.2, 8, 14, 0xf2f2ec); M.cyl(-113, 10.2, -112, 0.9, 0.9, 1.4, 10, 0xc8ffd0, 5);
        M.box(330, -1.5, 22, 10, 3.7, 118, 0xaaa89f, 0, 0, 0xc4c1b6); for (j = 0; j < 27; j++) M.cyl(323.5 - 1.5 * hs(j, 8), -1.5, -34 + j * 4.2, 2.1, 0.7, 2.9 + 1.2 * hs(j, 9), 4, 0x9a9a92);
        // ヨットの数は季節で変わる（夏は多く、冬は1艘）
        [[-40, -210, 0.3], [30, -260, -0.4], [190, -170, 0.8], [-280, -240, 0.1], [120, -230, 0.5], [-130, -180, -0.2], [250, -250, 0.2], [-90, -290, 0.6]].slice(0, M.q ? M.q.by([1, 1, 2, 4, 5, 6, 8, 8, 5, 4, 2, 1]) : 4).forEach(function (b) { var X = b[0], Z = b[1], c = Math.cos(b[2]), s = Math.sin(b[2]); M.box(X, -0.3, Z, 7, 1.3, 2, 0xf4f4f2, 0, b[2]); M.bar([X, 1, Z], [X, 11, Z], 0.16, 0xdddddd); M.quad([X, 1.8, Z], [X + 4 * c, 1.8, Z - 4 * s], [X, 10.6, Z], [X, 10.6, Z], SCNV.rgb(0xffffff), 0); M.quad([X, 2, Z], [X - 3 * c, 2, Z + 3 * s], [X, 9, Z], [X, 9, Z], SCNV.rgb(0xf0a040), 0); });   // ヨット
        for (x = -330; x <= 340; x += 23) palm(M, x + 4 * hs(x, 1), Math.abs(x) < 212 ? 133 : 80 + 8 * hs(x, 2), 0.7, Math.abs(x) < 212 ? 23 : 10 + 3 * hs(x, 3), x + 400);
      },
      stand: function (M) {
        tiers(M, 6, 195, 0x4aa3b8, 0xe4eef0, 0xffffff); M.box(0, 0, 112, 392, 14, 8, 0xf0ede4, 2, 0, 0xd9d6cc);
        for (var i = 0; i < 8; i++) { var x = -171.5 + i * 49, w = SCNV.rgb(0xf7f8f6), g = SCNV.rgb(0xe3e8ea), T = [x, 32, 97]; M.bar([x, 13, 97], [x, 34, 97], 0.7, 0xdfe5e8);
          var P = [[x - 24.5, 21, 74], [x, 17.5, 72], [x + 24.5, 21, 74], [x + 24.5, 19, 118], [x, 16.5, 120], [x - 24.5, 19, 118]]; for (var j = 0; j < 6; j++) { var a = P[j], b = P[(j + 1) % 6], m = [(a[0] + b[0]) / 2 * 0.5 + T[0] * 0.5, (a[1] + b[1]) / 4 + T[1] / 2 - 3.2, (a[2] + b[2]) / 4 + T[2] / 2], a2 = a.map(function (q, k) { return (q + T[k]) / 2 - (k === 1 ? 3 : 0); }), b2 = b.map(function (q, k) { return (q + T[k]) / 2 - (k === 1 ? 3 : 0); }); M.quad(a, b, b2, a2, j % 2 ? w : g, 7); M.quad(a2, b2, T, T, j % 2 ? w : g, 7);
            var n0 = M.cnt(), U = function (p) { return [p[0], p[1] + 0.35, p[2] - 0.25]; }, WH = 0xf4f6f4; if (j < 2) M.bar(U(a), U(b), 0.6, WH); if (j < 3) { M.bar(U(a), U(a2), 0.45, WH); M.bar(U(a2), U(T), 0.45, WH); } M.tag(n0, 13.25, function (x, y) { return [x / 130 + y * 0.03, x * 0.9 + y * 2]; }); }   // 帆のふちと稜線。夜だけ七色の光が流れる（13.25＝昼は描かない。帆の上に暗い線が出るため）
         
          M.bar([x - 24.5, 0.5, 74], [x - 24.5, 21, 74], 0.45, 0xdfe5e8); M.bar([x - 24.5, 13, 118], [x - 24.5, 19, 118], 0.45, 0xdfe5e8); } M.bar([196, 0.5, 74], [196, 21, 74], 0.45, 0xdfe5e8);
        // 夜だけの明かり：客席の段のふちに海の色の波、柱に金色の光がのぼる
        for (i = 0; i < 6; i++) { n0 = M.cnt(); var y = 2.2 * i + 1.8, z = 74.8 + 5 * i; M.quad([-195, y, z], [195, y, z], [195, y + 0.42, z], [-195, y + 0.42, z], SCNV.rgb([0x1f7dff, 0x1f9dff, 0x22bdf5, 0x2ad6e0, 0x4be6d0, 0x8af0dc][i]), 0); M.tag(n0, 20, function (x) { return [x * 0.075 + i * 0.8, 0]; }); }
        n0 = M.cnt(); for (i = 0; i < 9; i++) { x = -196 + i * 49; M.bar([x, 0.5, 73.7], [x, 20.6, 73.7], 0.42, 0xffc860); if (i < 8) M.bar([x + 24.5, 13.2, 96.5], [x + 24.5, 33.6, 96.5], 0.5, 0xffc860); } M.tag(n0, 20, function (x, y) { return [y * 0.35 + x * 0.05, 0]; });
      } },

    // 3 潮騒：川と海が出合う港（造船所）。赤白のクレーン、タンクと煙突、奥に白い斜張橋。スタンドは工場のようなのこぎり屋根
    { beams: [[-142, 4, -126], [-18, 4, -126], [112, 4, -126], [190, 4, -126]],   // 夜のサーチライトの置き場所（search_light.js）
      sea: [0x1f4650, 0x4b7a78], roof: V3(196, 19.5, 74), seat: { n: 6, w: 190 },
      far: function (M) {
        M.range({ a0: -190, a1: -130, r0: 660, r1: 800, H: 20, rg: 0.5, lo: 0x5f7f62, hi: 0x5a7560, sd: 6, hz: 0.68, pk: [[-160, 48, 14]] }); M.hz = 0.48; var W = 0xeef1f2, y = 24;   // 斜張橋
        M.hz = 0.30; var n0 = M.cnt(); M.box(600, y, -120, 10, 3.2, 1000, 0xd5dadd); [-250, 20].forEach(function (z) { M.bar([594, -1, z - 1], [600, 122, z], 6, W); M.bar([606, -1, z + 1], [600, 122, z], 6, W); for (var i = 1; i <= 8; i++) { M.bar([600, 118 - i * 4, z], [600, y + 2, z + i * 16], 0.9, W); M.bar([600, 118 - i * 4, z], [600, y + 2, z - i * 16], 0.9, W); } }); M.tag(n0, 13, function (x, y, z) { return [z / 270, y]; });   // 夜は七色のイルミネーション（色は橋の向きに流れ、明るさは上へ流れる）
        for (var i = 0; i < 6; i++) M.box(-300 - i * 45, -1, -600 + i * 30, 5, 26, 6, 0xc9ced1);
      },
      near: function (M) {
        var i, x, R = 0xd4472f, W = 0xeef0ee; bank(M, 0x7e878a, 0x8b8d87, false, 2.6); quay(M, 0x83888a, 700); M.box(-330, -1, -120, 60, 3.6, 40, 0x7e878a);
        [-190, -95, 60, 165, 215].forEach(function (x, n) { var z = -112, Y = 34; [[-9, -8], [9, -8], [-9, 8], [9, 8]].forEach(function (q) { for (var j = 0; j < 4; j++) M.bar([x + q[0], 2.5 + j * Y / 4, z + q[1]], [x + q[0], 2.5 + (j + 1) * Y / 4, z + q[1]], 1.5, j % 2 ? W : R); }); [-9, 9].forEach(function (s) { M.bar([x + s, 14, z - 8], [x + s, 14, z + 8], 1.2, R); M.bar([x + s, 14, z - 8], [x + s, 34, z + 8], 0.6, W); }); M.box(x, 33, z - 6, 6, 2.6, 58, n % 2 ? W : R); M.box(x, 33, z, 20, 2, 3, R); M.bar([x, 35, z + 4], [x, 52, z], 1.4, R); M.bar([x, 52, z], [x, 35, z + 15], 0.5, W); M.bar([x, 52, z], [x, 35, z - 30], 0.5, W); M.box(x, 35.4, z - 20, 10, 5, 9, W); });   // 岸壁のクレーン
        for (i = 0; i < 64; i++) { var c = [0x3b6ea5, 0xc05a34, 0x4f8d62, 0xb9bec1, 0xd1a33a, 0x7a4a6c][Math.floor(hs(i, 7) * 6)]; x = -250 + (i % 32) * 13; if (hs(i, 9) < 0.8) M.box(x, 2.5 + Math.floor(i / 32) * 2.7, -138 - 3 * (i % 2), 12.2, 2.6, 6, c, 6); }   // コンテナ
        [[178, 13, 15], [210, 13, 15], [242, 13, 15], [274, 10, 20]].forEach(function (t, i) { M.cyl(t[0], 2.5, -152, t[1], t[1], t[2], 20, i % 2 ? 0xe6e6e0 : 0xcfd6d2); M.cyl(t[0], 2.5 + t[2], -152, t[1], 1, 2.2, 20, 0xdcdeda); });
        [[132, 74], [146, 60]].forEach(function (t) { for (i = 0; i < 6; i++) M.cyl(t[0], 2 + i * t[1] / 6, -205, 3.4 - i * 0.28, 3.4 - (i + 1) * 0.28, t[1] / 6, 12, i > 2 && i % 2 ? R : W); }); town(M, -60, 330, -230, -200, 42, 12, 26, 41, [0x9aa5a8, 0xb5b3a8, 0x84939a, 0xa7a08f]); town(M, -360, -70, -215, -190, 48, 9, 17, 44, [0x9aa5a8, 0xb5b3a8, 0x84939a]); if (M.q) for (x = -285, i = 0; x < -205; x += 11, i++) tree(M, x, -108 - 4 * hs(i, 2), 2.5, 9 + 2 * hs(i, 3), 0x4f7a49, i + 20); if (M.q) for (x = 80, i = 40; x < 160; x += 11, i++) tree(M, x, -108 - 3 * hs(i, 2), 2.5, 8 + 2 * hs(i, 3), 0x4f7a49, i);   // 港の緑地（季節があるときだけ）
        M.box(330, -1, -60, 26, 7, 92, 0x33586f); M.box(330, 6, -92, 16, 12, 14, 0xeeeeea, 2); M.box(330, 6, -50, 20, 3.4, 60, 0xb1512f, 6); M.box(420, -1, 20, 12, 3.6, 260, 0x8d918f);   // 泊まっている船
      },
      stand: function (M) {
        tiers(M, 6, 192, 0x7f8c90, 0x5d696e, 0xe0a030); M.box(0, 0, 114, 394, 19, 12, 0x5b7f86, 6, 0, 0x6c7376); for (var i = 0; i < 9; i++) { var x = -196 + i * 43.5, g = SCNV.rgb(0x6f8f95), h = SCNV.rgb(0xb7c9d0), r = SCNV.rgb(0x4f6f76), a = 72.5, b = 121; M.quad([x, 20, b], [x + 43.5, 27, b], [x + 43.5, 27, a], [x, 20, a], g, 6); M.quad([x + 43.5, 20, a], [x + 43.5, 27, a], [x + 43.5, 27, b], [x + 43.5, 20, b], h, 2); M.quad([x, 19, a], [x + 43.5, 19, a], [x + 43.5, 27, a], [x, 20, a], r, 6); M.bar([x, 0.5, 74], [x, 20, 74], 0.7, 0xe0a030); M.bar([x, 13, 104], [x, 20, 104], 0.7, 0xe0a030); M.bar([x, 14, 74], [x + 7, 19.4, 74], 0.4, 0xe0a030); M.bar([x + 43.5, 14, 74], [x + 36.5, 19.4, 74], 0.4, 0xe0a030); } M.bar([196, 0.5, 74], [196, 20, 74], 0.7, 0xe0a030); M.bar([-196, 19.6, 73], [196, 19.6, 73], 0.8, 0xe0a030);
        [-120, 40, 150].forEach(function (x) { M.cyl(x, 19, 117, 1.6, 1.6, 14, 10, 0xb9c2c5); });
        // 夜：のこぎり屋根の線に橙の作業灯の粒が走り、段は港の青緑、柱は赤
        var P = [[-196, 20, 72.1]]; for (i = 0; i < 9; i++) { x = -196 + i * 43.5; P.push([x + 43.5, 27, 72.1], [x + 43.5, 20, 72.1]); } line(M, P, 0.6, 0xffa030, 1, 0.38); rims(M, 192, [0x14b8a0, 0x14b8a0, 0x1cc8b0, 0x1cc8b0, 0x40dcc0, 0x40dcc0], 0, 0.04, 0.5); posts(M, row(-196, 196, 43.5), 73.4, 0.5, 18.8, 0.5, 0xff4a30, 2);
      } },

    // 4 疾風：雪をかぶった山のふもと。大きな山が向こう正面にそびえ、枯れ色の畑と防風林。スタンドは雪国風の大きな三角屋根（夜は屋根と木組みを照らし、軒の線に金色の光が流れる。雪の月は山にゲレンデの明かり）
    { sea: [0x21505c, 0x44808a], roof: V3(190, 15, 74), seat: { n: 6, w: 184 },
      far: function (M) { M.range({ a0: -215, a1: 50, r0: 640, r1: 830, H: 62, rg: 0.62, lo: 0x5b6b52, hi: 0x7a7f86, sd: 2, hz: 0.30, top: 150, snow: 78, snowM: [14, 14, 40, 72, 105, 150, 0, 0, 0, 160, 105, 30], ski: [[-103, 1.3, 2], [-93, -1.2, 1.8], [-63, 1.3, 2]], ev: 0.4, pk: [[-128, 168, 19], [-98, 205, 17], [-66, 176, 18], [-30, 190, 17], [4, 158, 18], [-165, 150, 18], [-196, 120, 14]] }); M.range({ a0: -200, a1: 40, r0: 560, r1: 640, H: 30, rg: 0.6, lo: 0x6b7550, hi: 0x5d6a4c, sd: 9, hz: 0.24, top: 60, pk: [[-150, 46, 14], [-50, 42, 16]] }); },
      near: function (M) {
        // 田畑と草地の色は季節で変わる：春は土と若草、夏は青田、秋は稲穂から刈り跡
        var q = M.q, F = q && q.by([0, 0, [0x86724e, 0x9a8a56, 0x7c6a48], [0x86724e, 0x95a857, 0x7c6a48], [0x8fae5e, 0x9dbb5c, 0x7c8a50], [0x7fae4c, 0x8ab552, 0x6d9a48], [0x6a9f42, 0x79a84a, 0x5f8f42], [0x79a545, 0x8fae4c, 0x5f8f42], [0xd2b04a, 0xdcbc58, 0x8f9a4c], [0xc9ab5c, 0xb59a62, 0x8a7650], 0, 0]), LD = q ? q.by([0xa89262, 0xa89262, 0xa2985f, 0x96a45c, 0x8aa656, 0x83a352, 0x7a9a4c, 0x7a9a4c, 0x8a9c54, 0x9c9858, 0xab9560, 0xa89262]) : 0xa89262; F = F || [0x8f8a4a, 0xc2ab72, 0x7c6a48];
        bank(M, 0x8d8f86, LD, true, 1.6); quay(M, q ? LD : 0xa79a72, 700); var i, x, z;
        for (i = 0; i < 9; i++) M.ground(-520 + i * 120, -190 - 40 * (i % 3), -420 + i * 120, -150 - 30 * (i % 2), 1.55 + i * 0.012, F[i % 3]);
        for (x = -340, i = 0; x < 360; x += 9.5, i++) cedar(M, x + 3 * hs(i, 1), -116 - 4 * hs(i, 2), 1.4, 13 + 5 * hs(i, 3), 0x3f5a3c, i);   // 防風林
        for (z = -90, i = 90; z < 80; z += 10, i++) { cedar(M, 300 + 4 * hs(i, 2), z, 1.4, 13 + 5 * hs(i, 3), 0x3f5a3c, i); cedar(M, -322 - 4 * hs(i, 4), z, 1.4, 13 + 5 * hs(i, 5), 0x3f5a3c, i); }
        houses(M, -300, 380, -215, -170, 46, 61, [0x7a3f34, 0x4b5560, 0x5a4a40]); M.trees(-700, -330, 700, -330, 1, 17, 0x5d6b48, 6); for (i = 0; i < 6; i++) { x = -260 + i * 110; M.bar([x, 1, -250], [x, 25, -250], 0.8, 0x8f979b); M.bar([x - 5, 20, -250], [x + 5, 20, -250], 0.5, 0x8f979b); M.bar([x - 4, 23, -250], [x + 4, 23, -250], 0.5, 0x8f979b); if (i) M.bar([x - 110, 19.8, -250], [x, 19.8, -250], 0.14, 0x4b5357); }
      },
      stand: function (M) {
        tiers(M, 6, 186, 0x9c7a55, 0x7a5c40, 0xe8dcc4, M.sn); M.box(0, 0, 113, 376, 16, 10, 0xd8ccb4, 2, 0, 0x6b4a3a);
        var n0 = M.cnt(); for (var i = 0; i < 5; i++) { var x = -152 + i * 76, w = 38, a = 71, b = 121, R = SCNV.rgb(0x8d3b2e), D = SCNV.rgb(0x7a3227), T = 35, L = 15.5; M.quad([x - w, L, b], [x, T, b], [x, T, a], [x - w, L, a], R, 6); M.quad([x, T, b], [x + w, L, b], [x + w, L, a], [x, T, a], D, 6); M.quad([x - w, L, a + 2.5], [x + w, L, a + 2.5], [x, T, a + 2.5], [x, T, a + 2.5], SCNV.rgb(0xe2d5bb), 0); M.bar([x, L, a + 2.2], [x, T, a + 2.2], 0.9, 0x5b4030); M.bar([x - w, L, a + 2.2], [x + w, L, a + 2.2], 1.1, 0x5b4030); M.bar([x - w / 2, L, a + 2.2], [x, T - 9, a + 2.2], 0.7, 0x5b4030); M.bar([x + w / 2, L, a + 2.2], [x, T - 9, a + 2.2], 0.7, 0x5b4030); [-1, 1].forEach(function (s) { var n1 = M.cnt(); M.bar([x + s * w, L + 0.3, a - 0.2], [x, T + 0.3, a - 0.2], 0.9, 0x5b4030); M.tag(n1, 19, function (X, y) { return [y - L + i * 5, 0]; }); }); M.bar([x - w, 0.5, 74], [x - w, L, 74], 1, 0x5b4030); M.bar([x, 0.5, 74], [x, L, 74], 0.8, 0x5b4030); } M.bar([190, 0.5, 74], [190, 15.5, 74], 1, 0x5b4030); M.lit(n0, 1, true); for (i = 0; i < 6; i++) M.cyl(-190 + i * 76, 15, 73.8, 0.2, 0.2, 7, 6, 0xaab2b8);
        // 夜：段は雪あかりの白と淡い青がまたたく
        rims(M, 186, [0x9cc8ff, 0xc0dcff, 0x9cc8ff, 0xc0dcff, 0x9cc8ff, 0xe4f0ff], 3, 0.22, 5.3);
      } },

    // 5 夕凪：港町の夜景。光る観覧車と高層ビル。スタンドは弓なりの屋根に光の帯
    { sea: [0x173f5c, 0x3a7492], roof: V3(205, 21, 74), seat: { n: 6, w: 199 },
      far: function (M) { M.hz = 0.42; for (var i = 0; i < 58; i++) { var a = (-172 + 186 * i / 58) * Math.PI / 180, k = Math.exp(-Math.pow((i / 58 - 0.36) / 0.13, 2)) + 0.7 * Math.exp(-Math.pow((i / 58 - 0.8) / 0.08, 2)), r = 600 + 130 * hs(i, 1), h = 22 + 34 * hs(i, 2) + 118 * k * (0.35 + 0.65 * hs(i, 4)), w = 18 + 16 * hs(i, 3); M.box(r * Math.cos(a), -1, r * Math.sin(a), w, h, 18, [0x9fb0bd, 0xc6ced3, 0x7f93a3, 0xb4b9bd, 0x8a9aa6][i % 5], 2, -a + Math.PI / 2); if (h > 95) M.box(r * Math.cos(a), h - 1, r * Math.sin(a), 1.2, 12, 1.2, 0xff5a4a, 5); } },
      near: function (M) {
        bank(M, 0x8b9599, 0x6d7a72, true, 2); quay(M, 0x7c878c, 700); var i, x, X = 262, Z = -138, R = 34, Y = 41;   // 観覧車
        for (i = 0; i < 28; i++) { var a = i / 28 * 2 * Math.PI, b = (i + 1) / 28 * 2 * Math.PI, n = M.cnt(); [-2.4, 2.4].forEach(function (s) { M.bar([X + R * Math.cos(a), Y + R * Math.sin(a), Z + s], [X + R * Math.cos(b), Y + R * Math.sin(b), Z + s], 0.7, i % 2 ? 0x7fe0ff : 0xff8fd0, 5); });
          M.tag(n, 11, function (x, y) { var t = Math.atan2(y - Y, x - X); return [t + 2 * Math.PI * Math.round((a - t) / 2 / Math.PI), Math.hypot(x - X, y - Y)]; }); if (i % 2) { n = M.cnt(); M.bar([X, Y, Z], [X + R * Math.cos(a), Y + R * Math.sin(a), Z], 0.32, 0xe8eef2, 5); M.tag(n, 11, function (x, y) { return [a, Math.hypot(x - X, y - Y)]; }); n = M.cnt(); M.box(X + (R + 2.4) * Math.cos(a), Y + (R + 2.4) * Math.sin(a) - 1.8, Z, 2.8, 3, 2.8, [0xf06a5a, 0xf5c04a, 0x62c27a, 0x5aa0e8][(i >> 1) % 4]); M.tag(n, 10, function () { return [a, R + 2.4]; }); } }   // 輪と軸は回り、かごは立ったまま運ばれる
        [[-13, -5], [13, -5], [-13, 5], [13, 5]].forEach(function (q) { M.bar([X + q[0], 2, Z + q[1]], [X, Y, Z + q[1] * 0.6], 1.3, 0xe6ebee); }); M.cyl(X, Y - 3, Z, 3, 3, 6, 12, 0xffe08a, 5);
        town(M, -350, 205, -150, -124, 30, 14, 46, 71, [0xb8c0c4, 0xc9b9a8, 0x9fb0ba, 0xd6d2c8]); town(M, 318, 420, -150, -124, 30, 12, 40, 75, [0xb8c0c4, 0xc9b9a8, 0x9fb0ba]); town(M, -400, 420, -240, -200, 36, 30, 82, 78, [0x93a3ae, 0xb4bcc0, 0x7d909e]);
        for (x = -285, i = 0; x < 285; x += 19, i++) { tree(M, x, -107, 1.9, 7, 0x4f7a49, i, 'icho'); M.bar([x + 9, 1.9, -103], [x + 9, 7, -103], 0.2, 0x59636a); M.box(x + 9, 7, -103, 0.9, 0.7, 0.9, 0xffe2a0, 5); }
        for (i = 0; i < 6; i++) { M.box(312, 2, -80 + i * 28, 18, 14 + 26 * hs(i, 4), 22, [0xb8c0c4, 0xc9b9a8][i % 2], 2); M.box(-326, 2, -80 + i * 28, 18, 10 + 18 * hs(i, 8), 22, [0xb8c0c4, 0x9fb0ba][i % 2], 2); }
      },
      stand: function (M) {
        tiers(M, 6, 201, 0x46586a, 0x35434f, 0x3fc4e8); M.box(0, 0, 116, 412, 20, 14, 0x4d6274, 2, 0, 0x5d6a74); var n = 24, i; function Y(x) { return 21 + 13 * Math.cos(x / 205 * Math.PI / 2); }
        for (i = 0; i < n; i++) { var a = -206 + 412 * i / n, b = -206 + 412 * (i + 1) / n, w = SCNV.rgb(0xe3eaee), f = SCNV.rgb(0x3b4c5a); M.quad([a, Y(a) + 3, 124], [b, Y(b) + 3, 124], [b, Y(b), 70], [a, Y(a), 70], w, 0); M.quad([a, Y(a) + 1.6, 124], [b, Y(b) + 1.6, 124], [b, Y(b) - 1.4, 70], [a, Y(a) - 1.4, 70], f, 0); M.quad([a, Y(a) - 1.4, 69.9], [b, Y(b) - 1.4, 69.9], [b, Y(b), 69.9], [a, Y(a), 69.9], SCNV.rgb(0x46d0ff), 12, [Math.abs(a), 0, Math.abs(b), 0]); if (i % 4 === 0) { M.bar([a + 4, 13, 104], [a + 4, Y(a + 4) + 0.5, 100], 0.9, 0xdfe6ea); M.bar([a + 4, 15, 103], [a + 4, Y(a + 4) - 1, 80], 0.6, 0xdfe6ea); } }
        M.box(0, 14.6, 107.4, 380, 0.7, 0.3, 0xffb04a, 5); [-212, 212].forEach(function (x) { M.box(x, 0, 100, 12, 30, 20, 0x5a7084, 2); var n = M.cnt(); M.box(x, 30, 100, 12.4, 1, 20.4, 0x46d0ff, 12); M.tag(n, 12, function (x) { return [Math.abs(x), 0]; }); });
        // 夜：段は紫から青のネオン。真ん中から左右へ流れる（屋根の青い線と同じ向き）
        [0xff3cc8, 0xd848f0, 0xa050ff, 0x7060ff, 0x4880ff, 0x38b0ff].forEach(function (c, i) { [-1, 1].forEach(function (s) { line(M, [[0, 2.2 * i + 2, 74.75 + 5 * i], [s * 201, 2.2 * i + 2, 74.75 + 5 * i]], 0.42, c, 0, 0.07, i * 6); }); });
      } },

    // 6 蒼天：見渡すかぎりの原っぱ。ゆるい丘と白い風車、気球。スタンドは前へ跳ね上がる青と白の翼の屋根
    { sea: [0x1c5566, 0x3f93a0], roof: V3(190, 25.5, 71), seat: { n: 6, w: 183 },
      far: function (M) {
        M.range({ a0: -205, a1: 60, r0: 560, r1: 720, H: 20, rg: 0.25, lo: 0x84a858, hi: 0x739a52, sd: 4, hz: 0.24, top: 45, grass: 1, pk: [[-150, 34, 20], [-85, 27, 22], [-30, 38, 18], [15, 30, 18]] }); M.range({ a0: -205, a1: 60, r0: 740, r1: 830, H: 34, rg: 0.5, lo: 0x7c9f78, hi: 0x708f78, sd: 14, hz: 0.66, top: 60, pk: [[-120, 50, 16], [-55, 56, 20]] });
        M.hz = 0.26; var n0 = M.cnt(); [[-158, 0.4], [-141, 1.1], [-121, 0.1], [-100, 0.8], [-77, 1.6], [-58, 0.3], [-37, 1.2], [-14, 0.7]].forEach(function (q, i) { var a = q[0] * Math.PI / 180, r = 590 + 40 * (i % 3), x = r * Math.cos(a), z = r * Math.sin(a), H = 74, y = 12, C = Math.cos(-a - Math.PI / 2), S = -Math.sin(-a - Math.PI / 2); M.cyl(x, 0, z, 2.2, 1.2, H + y, 8, 0xf6f8f9); M.cyl(x, H + y - 1.5, z, 2, 2, 3, 8, 0xeef1f3); for (var j = 0; j < 3; j++) { var b = q[1] + j * 2.094, L = 34; M.bar([x - 3 * Math.cos(a), H + y, z - 3 * Math.sin(a)], [x - 3 * Math.cos(a) + L * Math.cos(b) * C, H + y + L * Math.sin(b), z - 3 * Math.sin(a) + L * Math.cos(b) * S], 1.5, 0xf6f8f9); } }); M.lit(n0, 0.85, true);   // 風車。夜は下から照らす
      },
      near: function (M) {
        // 花畑：春は菜の花、夏はラベンダーとひまわり、秋はコスモス、冬は土
        bank(M, 0xa3aaa4, 0x7fa650, true, 1.2); quay(M, 0x86a85a, 700); var i, x, W = [0x8a7350, 0x9c8a5e, 0x7d6b4c], FL = M.q && M.q.by([W, W, [0xc9bd50, 0x9c8a5e, 0x8a7350], [0xe8d23c, 0x9dbb5c, 0xe8d23c], [0xd9c94a, 0x9dbb5c, 0x7f9fd8], [0x9dbb5c, 0x8fae4c, 0xa38ad0], [0xe6bc34, 0x79a84a, 0x9a80cc], [0xe6bc34, 0x79a84a, 0x6f9a48], [0xb5b45a, 0x8fae4c, 0xdc9ab8], [0xe08fb4, 0xb5a060, 0xecc4d6], [0xc9a0a8, 0xb5a060, 0x9c8a5e], W]) || [0xd9c94a, 0x9dbb5c, 0xc79bc4];
        for (i = 0; i < 7; i++) M.ground(-600 + i * 180, -330 + 25 * (i % 3), -470 + i * 180, -250 + 25 * (i % 3), 1.14 + i * 0.012, FL[i % 3]);   // 花畑
        [[-250, -150], [-120, -175], [30, -140], [190, -165], [300, -190], [-330, -190]].forEach(function (p, i) { tree(M, p[0], p[1], 1, 15, 0x5b9a45, i + 3); tree(M, p[0] + 9, p[1] - 5, 1, 11, 0x66a34c, i + 30); }); for (x = -420; x < 440; x += 6) M.bar([x, 1, -112], [x, 2.5, -112], 0.22, 0xf2efe6); M.bar([-420, 2.3, -112], [440, 2.3, -112], 0.16, 0xf2efe6); M.bar([-420, 1.7, -112], [440, 1.7, -112], 0.16, 0xf2efe6);   // 牧場の柵
        M.box(-60, 1, -205, 26, 9, 13, 0xb5442f, 6); M.gable(-60, 10, -205, 28, 7, 15, 0xe6e6e0, 0, 0, 0xb5442f); M.cyl(-38, 1, -208, 4, 4, 15, 12, 0xdfe2e2); M.cyl(-38, 16, -208, 4, 0.6, 3, 12, 0xb8bcbe);   // 牛舎とサイロ
        [[-130, 62, -190, 0xe8503a, 0xf6d04a], [55, 84, -205, 0x3f8fd8, 0xf4f6f7], [300, 58, -90, 0xf08a2c, 0xfff1d0], [-330, 70, -60, 0x5fae5a, 0xf6f2d8]].forEach(function (b, bi) { var r = 11, i, n0 = M.cnt(), P = [[0.18, -1.25], [0.62, -0.75], [0.95, -0.15], [0.98, 0.3], [0.7, 0.78], [0.02, 1.02]]; for (i = 0; i < 5; i++) M.cyl(b[0], b[1] + r * P[i][1], b[2], r * P[i][0], r * P[i + 1][0], r * (P[i + 1][1] - P[i][1]), 14, i % 2 ? b[4] : b[3]); M.tag(n0, 18, function (x, y) { return [bi * 1.7 + (y - b[1]) * 0.06, 0]; }); M.box(b[0], b[1] - r * 1.75, b[2], 2.4, 2, 2.4, 0x8a6a44); [-1, 1].forEach(function (s) { M.bar([b[0] + s, b[1] - r * 1.6, b[2]], [b[0] + s * 1.8, b[1] - r * 1.2, b[2]], 0.15, 0x555555); }); });   // 気球。夜はバーナーの火で、中からゆっくり光る
        for (i = 0; i < 9; i++) { tree(M, 312 + 30 * hs(i, 3), -90 + i * 20, 1, 9 + 4 * hs(i, 1), 0x5b9a45, i + 60); tree(M, -330 - 30 * hs(i, 5), -90 + i * 20, 1, 9 + 4 * hs(i, 7), 0x5b9a45, i + 80); }
      },
      stand: function (M) {
        tiers(M, 6, 185, 0x3f8fd0, 0xf0f3f5, 0xffffff); M.box(0, 0, 112, 372, 13.4, 7, 0xf3f5f5, 2, 0, 0xdfe5e8);
        for (var i = 0; i < 6; i++) { var a = -188 + i * 62.7 + 1.2, b = a + 60.3, w = SCNV.rgb(0xf7f9fa), u = SCNV.rgb(0x2f7fc4), m = (a + b) / 2; M.quad([a, 16.5, 122], [b, 16.5, 122], [b, 27, 69], [a, 27, 69], w, 0); M.quad([a, 15.4, 122], [b, 15.4, 122], [b, 25.6, 69], [a, 25.6, 69], u, 0); M.quad([a, 25.6, 68.9], [b, 25.6, 68.9], [b, 27, 68.9], [a, 27, 68.9], u, 0); [a + 9, b - 9].forEach(function (x) { M.bar([x, 0, 116], [x, 38, 108], 1.1, 0xf4f6f7); M.bar([x, 37.6, 108], [x, 26.4, 72], 0.3, 0xdde3e6); M.bar([x, 37.6, 108], [x, 21.5, 97], 0.3, 0xdde3e6); }); }
        // 夜：翼の前のふちは空色から白の波、つり柱は緑、段は花畑の色
        for (i = 0; i < 6; i++) { a = -188 + i * 62.7 + 1.2; line(M, [[a, 27, 68.6], [a + 60.3, 27, 68.6]], 0.5, 0xd8f0ff, 0, 0.05, i * 62.7); line(M, [[a, 25.6, 68.6], [a + 60.3, 25.6, 68.6]], 0.5, 0x2f9cff, 0, 0.05, i * 62.7 + 30); [a + 9, a + 51.3].forEach(function (x) { line(M, [[x, 29.5, 109.5], [x, 38, 107.3]], 1.2, 0x5af08c, 2, 0.2); line(M, [[x, 37.6, 107.8], [x, 27.2, 72]], 0.35, 0x5af08c, 0, 0.12, i * 9); }); }
        rims(M, 185, [0x4ad06a, 0x8ad84a, 0xf0dc40, 0xffa8d0, 0xb890ff, 0x70b8ff], 2, 0.04, 1.3);
      } },

    // 7 水鏡：山に囲まれた湖。向こうに富士のような独立峰、岸は深い森、水の中に朱の鳥居。スタンドは木の柱と大きな寄棟の屋根
    { sea: [0x12504f, 0x2f8a86], roof: V3(160, 14, 72), seat: { n: 4, w: 150 },
      far: function (M) { M.range({ a0: -115, a1: 60, r0: 700, r1: 850, H: 0, rg: 0.10, lo: 0x5f7f78, hi: 0x7f8fa3, rock: 0x6e6260, sd: 3, hz: 0.50, top: 190, snow: 142, snowM: [58, 54, 74, 108, 134, 178, 0, 0, 0, 200, 150, 100], ev: 0.75, pk: [[-27, 262, 27, 1]] }); M.range({ a0: -215, a1: 55, r0: 600, r1: 700, H: 40, rg: 0.62, lo: 0x3f6b48, hi: 0x4c7a55, sd: 11, hz: 0.34, ev: 0.35, top: 90, pk: [[-160, 92, 17], [-128, 60, 12], [-95, 78, 14], [-60, 58, 12], [28, 76, 16]] }); M.range({ a0: -215, a1: 55, r0: 500, r1: 580, H: 13, rg: 0.6, lo: 0x35603c, hi: 0x3f6f45, sd: 17, hz: 0.16, ev: 0.35, top: 40, pk: [[-150, 32, 12], [-30, 28, 12]] }); },
      near: function (M) {
        quay(M, 0x7a8a62, 330); var i, x, z, V = 0xd8442a;
        M.box(-260, -1, -150, 230, 2.2, 60, 0x6d6a55, 0, 0.12, 0x57763f); M.box(300, -1, -165, 210, 2.2, 60, 0x6d6a55, 0, -0.15, 0x57763f);   // 岬
        for (i = 0; i < 46; i++) { x = i < 24 ? -365 + i * 9.4 : 205 + (i - 24) * 9.4; z = -148 - 24 * hs(i, 2); cedar(M, x, z, 1, 14 + 9 * hs(i, 3), [0x2f5a37, 0x3a6a3d, 0x285034][i % 3], i); if (M.q && i % 2) tree(M, x + 4.5, z + 9, 1, 10 + 3 * hs(i, 6), 0x4f7f45, i + 300); }   // 季節があるときは、手前に広葉樹を混ぜる
        for (i = 0; i < 18; i++) cedar(M, 350 + 14 * hs(i, 5), -110 + i * 13, 0, 14 + 8 * hs(i, 7), 0x2f5a37, i + 90); M.box(358, -1, 0, 30, 2, 260, 0x6d6a55, 0, 0, 0x57763f);
        var TX = 105, n0 = M.cnt(); [[-7.5], [7.5]].forEach(function (s) { M.cyl(TX + s[0], -1, -128, 0.95, 0.75, 13.5, 12, V); M.cyl(TX + s[0], -1, -124, 0.45, 0.4, 6.5, 8, V); M.cyl(TX + s[0], -1, -132, 0.45, 0.4, 6.5, 8, V); M.bar([TX + s[0], 4.6, -132], [TX + s[0], 4.6, -124], 0.5, V); }); M.box(TX, 9, -128, 18.5, 0.9, 0.7, V); M.box(TX, 10, -128, 1.3, 2.2, 0.4, 0x2a2a2a); M.bar([TX - 12, 13.6, -128], [TX, 12.8, -128], 1.3, V); M.bar([TX, 12.8, -128], [TX + 12, 13.6, -128], 1.3, V); M.bar([TX - 12.6, 14.5, -128], [TX, 13.7, -128], 0.8, 0x33302e); M.bar([TX, 13.7, -128], [TX + 12.6, 14.5, -128], 0.8, 0x33302e); M.lit(n0, 1, true); M.refl = [n0, M.cnt()];   // 鳥居。夜は照らして、水面にも映す（night_refl.js）
        // 灯籠：左右の岬の水ぎわ、鳥居の両わきの水の中、1マークの奥の岸に並べる
        var R = M.refl2 = M.sub(); R.lamp = [];
        [[-260, -150, 115, 0.12, 30, 1, 1.2], [300, -165, 105, -0.15, 30, 1, 1.2]].forEach(function (b, s) { var C = Math.cos(b[3]), S = Math.sin(b[3]); for (var i = 0; i < 9; i++) { var X = (s ? -1 : 1) * (b[2] - 5 - i * 21), Z = b[4] - 3; toro(M, b[0] + X * C + Z * S, b[6], b[1] - X * S + Z * C, b[3], i + s * 20, R); } });
        for (i = 0; i < 8; i++) toro(M, 346, 1, -112 + i * 24, Math.PI / 2, i + 50, R);
        for (x = -125; x < 185; x += 25) if (Math.abs(x - TX) > 14) toro(M, x, 0.7, -121 - 4 * hs(x, 1), 0, x + 200, R);   // 鳥居の並びは、水の中の石の台の上に
        [[70, -210], [-90, -240], [110, -190]].forEach(function (b, i) { M.box(b[0], -0.3, b[1], 9, 1.1, 2.2, 0x7a5a3c, 0, i * 0.7); M.box(b[0], 0.8, b[1], 4, 2, 1.8, 0xd9cfb8, 0, i * 0.7, 0x7a5a3c); });
      },
      stand: function (M) {
        tiers(M, 4, 152, 0xa9845a, 0x8a6843, 0xd8c49a, M.sn); M.box(0, 0, 100, 310, 13, 10, 0xe8dcc2, 2, 0, 0x5a4634); var K = 0x4a5257;
        [-104, 0, 104].forEach(function (x, i) { var w = i === 1 ? 118 : 98; M.gable(x, 14, 91, w, i === 1 ? 14 : 9.5, 44, K, 0, i === 1 ? 24 : 20); M.box(x, 13, 91, w - 3, 1.1, 41, 0x6b4a30); if (i === 1) { M.box(0, 26, 91, 46, 3.4, 12, 0xe8dcc2, 2); M.gable(0, 29, 91, 62, 7, 22, K, 0, 13); M.box(0, 36, 91, 34, 0.9, 1.2, 0x33393d); M.box(-17, 36, 91, 1.4, 2.4, 1.4, 0xc9a640); M.box(17, 36, 91, 1.4, 2.4, 1.4, 0xc9a640); } else M.box(x, 23.3, 91, w - 41, 0.8, 1.2, 0x33393d); });
        cols(M, 150, 16.67, 74, 13.4, 0.85, 0x7a4f30); M.bar([-152, 11.6, 74], [152, 11.6, 74], 0.7, 0x7a4f30); poles(M, 150);
        for (var i = 0; i < 26; i++) cedar(M, -200 + i * 16, 128 + 12 * hs(i, 3), 0.7, 16 + 8 * hs(i, 2), 0x2f5a37, i + 200);
        // 夜：静かな湖の宿。軒に丸い灯りをつるし、段のふちは行灯の色でほとんど動かない
        rims(M, 152, [0xffb060, 0xffa850, 0xffa040, 0xff9838], 2, 0.03, 0.7); var n0 = M.cnt(); for (i = 0; i < 36; i++) M.cyl(-145.8 + i * 8.335, 9.3, 73.6, 0.7, 0.7, 1.5, 6, 0xffd08a); glow(M, n0, 3, function (x) { return Math.round(x / 8.335) * 2.1; });
      } },

    // 8 残照：城のある古い町と、夕焼けに重なる山なみ。グランプリの大舞台で、スタンドは2階建ての大きなスタジアム
    { sea: [0x1a4658, 0x3d7a86], roof: V3(222, 37, 82), seat: { n: 6, w: 209, up: [19.8, 19] },
      far: function (M) { M.range({ a0: -205, a1: 45, r0: 720, r1: 840, H: 58, rg: 0.55, lo: 0x5e7688, hi: 0x6a8094, sd: 21, hz: 0.62, top: 120, snowM: [58, 54, 76, 0, 0, 0, 0, 0, 0, 0, 0, 80], pk: [[-150, 96, 20], [-105, 84, 18], [-60, 112, 20], [-15, 90, 18]] }); M.range({ a0: -205, a1: 45, r0: 600, r1: 700, H: 30, rg: 0.55, lo: 0x4a6b50, hi: 0x557758, sd: 26, hz: 0.36, top: 70, ev: 0.2, pk: [[-170, 58, 16], [-128, 44, 14], [-32, 54, 15], [10, 60, 16]] }); },
      near: function (M) {
        bank(M, 0x9a948a, 0x7d8f62, true, 2); quay(M, 0x8f8f8a, 700); var i, x, W = 0xf3f1ea, G = 0x5a6a70, X = 372, Z = -72, n0 = M.cnt();
        M.quad([X - 62, 0, Z + 42], [X + 62, 0, Z + 42], [X + 44, 18, Z + 24], [X - 44, 18, Z + 24], SCNV.rgb(0x8f8b80), 2.0 * 0 + 6); M.quad([X + 62, 0, Z + 42], [X + 62, 0, Z - 42], [X + 44, 18, Z - 24], [X + 44, 18, Z + 24], SCNV.rgb(0x7f7b71), 6); M.quad([X - 62, 0, Z - 42], [X - 62, 0, Z + 42], [X - 44, 18, Z + 24], [X - 44, 18, Z - 24], SCNV.rgb(0x7f7b71), 6); M.ground(X - 44, Z - 24, X + 44, Z + 24, 18, 0x8c9470, 4);   // 石垣
        for (i = 0; i < 5; i++) { var w = 38 - i * 6.4, d = 27 - i * 4.4, y = 18 + i * 8; M.box(X, y, Z, w, 5.6, d, W, 0); M.box(X, y + 1.8, Z + d / 2 + 0.05, w - 5, 1.4, 0.1, 0x2b3034); M.gable(X, y + 5.4, Z, w + 6, i === 4 ? 6.5 : 3.6, d + 6, G, 0, i === 4 ? 2 : w * 0.24); if (i % 2 === 1) M.gable(X, y + 5.6, Z + d / 2, 10, 4.4, 5, G, Math.PI / 2, 0, W); } [-1, 1].forEach(function (s) { M.bar([X + s * 7, 62, Z], [X + s * 8, 65.4, Z], 0.9, 0xd8b03a); }); [-52, 48].forEach(function (s) { M.box(X + s * 0.72, 18, Z + 16, 12, 7, 9, W); M.gable(X + s * 0.72, 25, Z + 16, 16, 4, 13, G, 0, 3); }); M.lit(n0, 1, true);   // 天守と櫓。夜は石垣ごと下から照らす
        n0 = M.cnt(); for (i = 0; i < 26; i++) tree(M, X - 78 + 156 * hs(i, 1), Z + 48 + 7 * hs(i, 2), 1.8, 10 + 4 * hs(i, 3), (M.q ? [0x4f7443, 0x5d7f48, 0x56794a, 0x5d7f48] : [0x4f7443, 0xc8643a, 0xd09a3c, 0x5d7f48])[i % 4], i, i % 3 ? '' : 'saku'); M.lit(n0, parkLit(M));   // 色づいた木。夜は照らす
        M.box(0, 1.8, -108, 560, 2.6, 0.8, W); M.gable(0, 4.4, -108, 562, 1.2, 2.4, G); houses(M, -330, 345, -140, -120, 13, 81, [0x4b5358, 0x59636a, 0x454c52]); houses(M, -380, -110, -180, -155, 14, 84, [0x4b5358, 0x59636a]); houses(M, 60, 390, -185, -155, 14, 87, [0x4b5358, 0x59636a]);
        for (i = 0; i < 5; i++) { w = 13 - i * 1.7; y = 2 + i * 7; M.box(-40, y, -170, w * 0.62, 6, w * 0.62, 0xa3452f); M.gable(-40, y + 5.4, -170, w + 2, 2.4, w + 2, G, 0, w * 0.45); } M.cyl(-40, 38, -170, 0.4, 0.1, 9, 6, 0xc9a640);   // 五重塔
        n0 = M.cnt(); for (i = 0; i < 9; i++) { tree(M, 296 + 10 * hs(i, 3), -88 + i * 20, 1.8, 11 + 3 * hs(i, 1), (M.q ? [0x4f7443, 0x5d7f48, 0x56794a] : [0x4f7443, 0xc8643a, 0xd09a3c])[i % 3], i + 60, i % 3 === 1 ? 'saku' : ''); tree(M, -322 - 10 * hs(i, 5), -88 + i * 20, 1.8, 11 + 3 * hs(i, 7), (M.q ? [0x4f7443, 0x5d7f48, 0x56794a] : [0x4f7443, 0xd09a3c, 0xc8643a])[i % 3], i + 80, i % 3 === 1 ? 'saku' : ''); } M.lit(n0, parkLit(M));
      },
      stand: function (M) {
        var i, x; tiers(M, 6, 211, 0x9a2f38, 0x77232c, 0xd8b45a); M.box(0, 0, 117, 430, 22, 18, 0x6d5a50, 2); M.box(0, 18.6, 91, 430, 1.6, 34, 0xe9e2d2); M.box(0, 17.6, 73.8, 430, 3.8, 0.6, 0x7d1f2a); M.box(0, 21.2, 73.7, 430, 0.5, 0.8, 0xd8b45a);   // 1階の屋根＝2階席の床
        for (i = 0; i < 6; i++) M.box(0, 19.8 + i * 2.2, 97 + i * 5, 422, 2.2, 6, i % 2 ? 0x9a2f38 : 0x77232c); M.box(0, 19.8, 138, 430, 19, 22, 0x6d5a50, 2);
        M.box(0, 38, 112, 446, 2.2, 62, 0xf0ebdf); M.box(0, 37, 80.8, 446, 3.4, 0.7, 0x7d1f2a); M.box(0, 40.4, 80.7, 446, 0.6, 0.9, 0xd8b45a);
        for (x = -210; x <= 210; x += 42) { M.bar([x, 21, 92], [x, 38, 92], 1, 0xf0ebdf); M.bar([x, 0.5, 76], [x, 18.6, 76], 0.9, 0xf0ebdf); }
        [-232, 232].forEach(function (x) { M.box(x, 0, 96, 24, 52, 26, 0xe6dccb, 2, 0, 0x7d1f2a); M.box(x, 52, 96, 27, 2, 29, 0xd8b45a); M.gable(x, 54, 96, 27, 9, 29, 0x7d1f2a, 0, 12); }); flags(M, 200, 12, 40.2, 84, [0xd8b45a, 0x9a2f38, 0xf4f4f0]);
        // 夜：グランプリの大舞台。1階と2階のふちに金の粒が走り、段は紅から橙、塔のふちも金
        var AU = 0xffcc58; line(M, [[-222, 41, 80.1], [222, 41, 80.1]], 0.6, AU, 1, 0.34); line(M, [[222, 21.6, 73.2], [-222, 21.6, 73.2]], 0.6, AU, 1, 0.34); rims(M, 211, [0xff2c40, 0xff3c3c, 0xff5038, 0xff6834, 0xff8034, 0xff9838], 0, 0.045, 0.7); rims(M, 211, [0xff2c40, 0xff3c3c, 0xff5038, 0xff6834], 0, 0.045, 0.7, 19.8, 94); posts(M, row(-210, 210, 42), 75.4, 0.5, 17.4, 0.6, AU, 0);
        [-232, 232].forEach(function (x) { [-12.2, 12.2].forEach(function (s) { line(M, [[x + s, 0.5, 82.7], [x + s, 52, 82.7]], 0.7, AU, 0, 0.12); }); line(M, [[x - 13.6, 53, 81.2], [x + 13.6, 53, 81.2]], 0.7, AU, 2, 0.1); });
      } }
  ];
})();
