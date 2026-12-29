// 一人称3D — レース場ごとの遠景とスタンド（SCNV）：山・街・川の土手・港・野原・湖・城と、9通りのスタンド。world.opt.look（0〜8）で選ぶ。渡さなければ今までの絵のまま
// ※ 描くだけで、走りには影響しない。形は場が変わったときに1回だけ組み立て、「遠くの景色」と「岸とスタンド」の2つにまとめて描く（どちらも1回の描画）
// 並びと名前は統合版の 02_venue.js（VN.LIST）と同じ：0薄暮 1早瀬 2落陽 3潮騒 4疾風 5夕凪 6蒼天 7水鏡 8残照。場の中身は scenery_set.js
var SCNV = (function () {
  // ---------- 形を集める入れ物。頂点ごとに、位置・面の向き・色・k（質感, かすみ, 模様の横, 模様の縦 [m]） ----------
  // 質感：0 無地、1 山、2 窓のある建物、3 木立（上の縁をでこぼこに切り抜く。縦は0〜1）、4 草地、5 夜に光る物、6 縦の筋（板・波板）、7 光の透ける帆、8 葉のかたまり、9 葉の落ちた枝、10 観覧車のかご、11 観覧車の光、12 流れる光の線（横＝流れる向きの位置 [m]）、13 夜だけ七色に光る物（横＝色の位置。1で一巡り）、14〜17 夜に下から照らす 8・9・0・6（小数の部分×2.5＝明るさ。雪は積もらせない）、20 夜だけ描く明かり（昼は何も描かない。横＝波の位相 [rad]、縦＝動き方 0〜3）、18 夜に自分の色で光る物（横＝明るさの波の位相 [rad]、縦＝1 なら波なし・2 なら遠い物なので強め）、19 夜だけ金色の光が流れる線（横＝流れる向きの位置 [m]）。小数の部分×2.5＝積もった雪の割合（上を向いた面だけ白くなる）
  // 10・11 は回る（横＝回る中心から見た角度 [rad]、縦＝中心からの距離 [m]）。動きは全部シェーダーの中なので、描く回数も形の数も増えない
  // かすみ：0以上＝晴れた日のかすみ具合（遠くの景色）。−1＝距離で決める（水面より少し遠くまで見える。水面は寝かせて見る分、かすみやすい）
  function Mesh() { this.p = []; this.n = []; this.c = []; this.k = []; this.i = []; this.hz = -1; this.q = null; this.sn = 0; }   // q＝季節（SEAS.at。なければ元の色のまま）、sn＝これから足す物に積もる雪 0〜1
  function rgb(h, m) { m = m == null ? 1 : m; return [(h >> 16 & 255) / 255 * m, (h >> 8 & 255) / 255 * m, (h & 255) / 255 * m]; }
  Mesh.prototype = {
    v: function (p, n, c, kd, u, w) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2]); this.k.push(kd + 0.4 * this.sn, this.hz, u || 0, w || 0); return this.p.length / 3 - 1; },
    // 四角（a→b→c→d の順。a→b が横、a→d が縦）
    quad: function (a, b, c, d, col, kd, uv) {
      var x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(n[0], n[1], n[2]) || 1, w = Math.hypot(x[0], x[1], x[2]), h = Math.hypot(y[0], y[1], y[2]), q = uv || [0, 0, w, h]; if (kd === 4 && this.q) col = this.q.grass(col);
      n = [n[0] / l, n[1] / l, n[2] / l]; var i = this.v(a, n, col, kd, q[0], q[1]); this.v(b, n, col, kd, q[2], q[1]); this.v(c, n, col, kd, q[2], q[3]); this.v(d, n, col, kd, q[0], q[3]); this.i.push(i, i + 1, i + 2, i, i + 2, i + 3);
    },
    // 箱：底の中心 x・y・z、幅 w（x方向）・高さ h・奥行 d。a＝縦の軸まわりの回転 [rad]、top＝上の面の色
    box: function (x, y, z, w, h, d, col, kd, a, top) {
      var C = Math.cos(a || 0), S = Math.sin(a || 0), P = function (i, j, k) { var X = i * w / 2, Z = k * d / 2; return [x + X * C + Z * S, y + j * h, z - X * S + Z * C]; }; kd = kd || 0; col = typeof col === 'number' ? rgb(col) : col;
      this.quad(P(-1, 0, 1), P(1, 0, 1), P(1, 1, 1), P(-1, 1, 1), col, kd); this.quad(P(1, 0, -1), P(-1, 0, -1), P(-1, 1, -1), P(1, 1, -1), col, kd); this.quad(P(1, 0, 1), P(1, 0, -1), P(1, 1, -1), P(1, 1, 1), col, kd); this.quad(P(-1, 0, -1), P(-1, 0, 1), P(-1, 1, 1), P(-1, 1, -1), col, kd);
      top = top == null ? col : typeof top === 'number' ? rgb(top) : top; if (this.q) top = this.q.grass(top); this.quad(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), top, 0); if (y > 2) this.quad(P(-1, 0, -1), P(1, 0, -1), P(1, 0, 1), P(-1, 0, 1), col, 0);
    },
    // 切妻の屋根（棟は x 方向。ov＝軒の出）。hip＝棟の両端を縮める長さ
    gable: function (x, y, z, w, h, d, col, a, hip, wall) {
      var C = Math.cos(a || 0), S = Math.sin(a || 0), P = function (X, Y, Z) { return [x + X * C + Z * S, y + Y, z - X * S + Z * C]; }, W = w / 2, E = d / 2, R = W - (hip || 0), q = typeof col === 'number' ? rgb(col) : col, ww = wall == null ? q : rgb(wall);
      this.quad(P(-W, 0, E), P(W, 0, E), P(R, h, 0), P(-R, h, 0), q, 6); this.quad(P(W, 0, -E), P(-W, 0, -E), P(-R, h, 0), P(R, h, 0), q, 6); this.quad(P(W, 0, E), P(W, 0, -E), P(R, h, 0), P(R, h, 0), hip ? q : ww, 0); this.quad(P(-W, 0, -E), P(-W, 0, E), P(-R, h, 0), P(-R, h, 0), hip ? q : ww, 0);
      this.quad(P(-W, 0, -E), P(W, 0, -E), P(W, 0, E), P(-W, 0, E), [q[0] * 0.7, q[1] * 0.7, q[2] * 0.7], 0);
    },
    // 丸い筒（r0 下・r1 上）
    cyl: function (x, y, z, r0, r1, h, m, col, kd) {
      col = typeof col === 'number' ? rgb(col) : col; var b = this.p.length / 3, i, a, s = (r0 - r1) / h; for (i = 0; i <= m; i++) { a = i / m * 2 * Math.PI; var C = Math.cos(a), S = Math.sin(a); this.v([x + r0 * C, y, z + r0 * S], [C, s, S], col, kd || 0, a * r0, 0); this.v([x + r1 * C, y + h, z + r1 * S], [C, s, S], col, kd || 0, a * r0, h); }
      for (i = 0; i < m; i++) this.i.push(b + 2 * i, b + 2 * i + 1, b + 2 * i + 2, b + 2 * i + 1, b + 2 * i + 3, b + 2 * i + 2); if (r1 > 0.05) { var t = this.v([x, y + h, z], [0, 1, 0], col, 0); for (i = 0; i <= m; i++) { a = i / m * 2 * Math.PI; this.v([x + r1 * Math.cos(a), y + h, z + r1 * Math.sin(a)], [0, 1, 0], col, 0); if (i) this.i.push(t, t + i + 1, t + i); } }
    },
    // 葉のかたまり：つぶれた球（半径 r・高さの割合 f）
    blob: function (x, y, z, r, f, col, sd, kd) { var b = this.p.length / 3, m = 8, n = 5, i, j; for (j = 0; j <= n; j++) for (i = 0; i <= m; i++) { var a = i / m * 6.2832 + sd, e = (j / n - 0.5) * Math.PI, w = r * (0.88 + 0.24 * fr(Math.sin((i % m) * 12.9 + j * 78.2 + sd) * 4375.8)), C = Math.cos(e); this.v([x + w * C * Math.cos(a), y + w * f * Math.sin(e), z + w * C * Math.sin(a)], [C * Math.cos(a), Math.sin(e), C * Math.sin(a)], col, kd || 8, i / m * 6 + sd, j / n * 3); if (i && j) { var q = b + j * (m + 1) + i; this.i.push(q - m - 2, q - 1, q, q - m - 2, q, q - m - 1); } } },
    // 2点を結ぶ棒（太さ t）
    bar: function (a, b, t, col, kd) {
      var d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]) || 1, u = Math.abs(d[1]) / l > 0.9 ? [1, 0, 0] : [0, 1, 0], s = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], m = Math.hypot(s[0], s[1], s[2]); s = s.map(function (q) { return q / m * t / 2; });
      var w = [(s[1] * d[2] - s[2] * d[1]) / l, (s[2] * d[0] - s[0] * d[2]) / l, (s[0] * d[1] - s[1] * d[0]) / l], c = typeof col === 'number' ? rgb(col) : col, me = this; function A(p, i, j) { return [p[0] + i * s[0] + j * w[0], p[1] + i * s[1] + j * w[1], p[2] + i * s[2] + j * w[2]]; }
      [[1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1], [-1, 1, 1, 1]].forEach(function (q) { me.quad(A(a, q[0], q[1]), A(b, q[0], q[1]), A(b, q[2], q[3]), A(a, q[2], q[3]), c, kd || 0); });
    },
    // 木立：線に沿って立てた板。上の縁は絵のほうで、こんもりした形に切り抜く
    trees: function (x0, z0, x1, z1, y, h, col, sd) {
      var me = this, q = me.q, c = typeof col === 'number' ? rgb(col) : col; if (!q) return me.belt(x0, z0, x1, z1, y, h, c, sd);
      q.belt(c).forEach(function (b, i) { var d = i * 1.2, l = Math.hypot(x1 - x0, z1 - z0), X = -(z1 - z0) / l * d, Z = (x1 - x0) / l * d; me.belt(x0 + X, z0 + Z, x1 + X, z1 + Z, y, h * b[1], b[0], sd + i * 3.7); });
    },
    belt: function (x0, z0, x1, z1, y, h, c, sd) { var l = Math.hypot(x1 - x0, z1 - z0); this.quad([x0, y, z0], [x1, y, z1], [x1, y + h, z1], [x0, y + h, z0], c, 3, [sd * 97.3, 0, sd * 97.3 + l / h, 1]); var n = this.n, i = n.length - 12; for (; i < n.length; i += 3) { n[i] = 0; n[i + 1] = 0.75; n[i + 2] = 0.66; } },
    // i 番目からの頂点の質感を kd に変え、横・縦の値を f(x, y, z) で入れる
    tag: function (i, kd, f) { for (; i < this.p.length / 3; i++) { var u = f(this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]); this.k[i * 4] += kd - Math.floor(this.k[i * 4] + 0.05); this.k[i * 4 + 2] = u[0]; this.k[i * 4 + 3] = u[1]; } },
    lit: function (i, s, wall) { var to = wall ? { 0: 16, 6: 17 } : { 8: 14, 9: 15 }; for (; i < this.p.length / 3; i++) { var t = to[Math.floor(this.k[i * 4] + 0.05)]; if (t) this.k[i * 4] = t + 0.38 * s; } },   // i 番目からの木（wall なら建物の壁と屋根）を、夜に明るさ s（0〜1）で照らす
    cnt: function () { return this.p.length / 3; },
    sub: function () { return new Mesh(); },   // 別の入れ物（水面に映す火の形など）
    // 平らな地面
    ground: function (x0, z0, x1, z1, y, col, kd) { var c = rgb(col); if (kd == null) kd = 4; if (this.q && kd !== 4) c = this.q.grass(c); this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], c, kd); }
  };
  var fr = function (x) { return x - Math.floor(x); }, hs = function (a, b) { return fr(Math.sin(a * 127.1 + b * 311.7) * 43758.5453); };
  function vn(x, y) { var a = Math.floor(x), b = Math.floor(y), s = x - a, t = y - b; s = s * s * (3 - 2 * s); t = t * t * (3 - 2 * t); return (hs(a, b) * (1 - s) + hs(a + 1, b) * s) * (1 - t) + (hs(a, b + 1) * (1 - s) + hs(a + 1, b + 1) * s) * t; }
  // 山なみ：方角 a0〜a1 [°]（0＝1Mの先、−90＝向こう岸の奥、90＝スタンドの奥）、手前 r0〜奥 r1 の地面を持ち上げる。pk＝[方角, 高さ, 幅°] の山、rg＝でこぼこの割合、snow＝雪の下の縁の高さ（snowM＝月ごと。0 は雪なし）、ev＝常緑の木の割合、rock＝雪の解けた山の上の色（季節があるとき）
  Mesh.prototype.range = function (o) {
    var nA = Math.max(12, Math.round((o.a1 - o.a0) * 1.1)), nR = 9, H = [], i, j, me = this, base = this.p.length / 3, lo = rgb(o.lo), hi = rgb(this.q && o.rock ? o.rock : o.hi), hz0 = this.hz, Q = this.q, SL = Q && o.snowM ? Q.by(o.snowM) : o.snow; this.hz = o.hz;
    function ht(i, j) {
      var a = o.a0 + (o.a1 - o.a0) * i / nA, t = j / (nR - 1), e = Math.min(1, i / 6, (nA - i) / 6), h = o.H || 0, f = 0, s = 1, n; (o.pk || []).forEach(function (p) { var d = Math.abs(a - p[0]) / p[2]; h = Math.max(h, p[1] * (p[3] ? Math.max(0, 1 - Math.pow(d * 0.62, 0.72)) : Math.exp(-d * d))); });   // p[3]：富士山のような裾の広い1つの山
      for (n = 0; n < 4; n++, s *= 0.5) f += s * (1 - Math.abs(2 * vn((a * 0.16 + o.sd * 9) * (1 << n), (t * 2.4 + o.sd) * (1 << n)) - 1)); f /= 1.875; var up = Math.pow(Math.min(1, t / 0.85), 1.25) * (t > 0.86 ? 1 - (t - 0.86) * 1.5 : 1); return h * e * up * (1 - o.rg + o.rg * 1.45 * f);
    }
    for (i = 0; i <= nA; i++) { H[i] = []; for (j = 0; j < nR; j++) H[i][j] = ht(i, j); }
    for (i = 0; i <= nA; i++) for (j = 0; j < nR; j++) {
      var a = (o.a0 + (o.a1 - o.a0) * i / nA) * Math.PI / 180, r = o.r0 + (o.r1 - o.r0) * j / (nR - 1), ds = r * (o.a1 - o.a0) / nA * Math.PI / 180, dr = (o.r1 - o.r0) / (nR - 1), I0 = Math.max(0, i - 1), I1 = Math.min(nA, i + 1), J0 = Math.max(0, j - 1), J1 = Math.min(nR - 1, j + 1);
      var gs = (H[I1][j] - H[I0][j]) / (ds * (I1 - I0)), gr = (H[i][J1] - H[i][J0]) / (dr * (J1 - J0)), C = Math.cos(a), S = Math.sin(a), n = [-(gr * C - gs * S), 1, -(gr * S + gs * C)], l = Math.hypot(n[0], 1, n[2]), h = H[i][j], k = Math.min(1, h / (o.top || 90)), c = lo.map(function (q, m) { return q + (hi[m] - q) * k; });
      if (Q) c = Q.hill(c, i, j, o);
      if (SL) { var w = Math.max(0, Math.min(1, (h - SL - 26 * (vn(i * 0.7, j * 1.3) - 0.5)) / 9)); c = c.map(function (q, m) { return q + ([0.95, 0.97, 1][m] - q) * w; }); }
      me.v([r * C, h - 2, r * S], [n[0] / l, 1 / l, n[2] / l], c, 1, (o.a0 + (o.a1 - o.a0) * i / nA) * 9, h); if (i && j) { var q = base + i * nR + j; me.i.push(q - nR - 1, q - 1, q, q - nR - 1, q, q - nR); }
    }
    // ゲレンデ（ski＝[方角, 右へのずれ °, 幅 °]）：雪の積もっている所だけ、山肌の少し手前に白い帯と、両わきの明かりを置く。夜だけ光る
    if (SL && o.ski) o.ski.forEach(function (s) {
      function P(u, j) { var x = (u - o.a0) / (o.a1 - o.a0) * nA, a = Math.floor(x), f = x - a, b = Math.min(nR - 2, Math.floor(j)), g = j - b, V = function (i) { return H[i][b] * (1 - g) + H[i][b + 1] * g; }, h = V(a) * (1 - f) + V(a + 1) * f, r = o.r0 + (o.r1 - o.r0) * j / (nR - 1) - 5, A = u * Math.PI / 180; return [r * Math.cos(A), h + 1, r * Math.sin(A)]; }
      var W = [0.86, 0.92, 1], pv = null, n0 = me.cnt(), Q = []; for (var j = nR - 3; j >= 0.6; j -= 0.4) { var u = s[0] + s[1] * Math.sin(j * 1.1), a = P(u - s[2] / 2, j), b = P(u + s[2] / 2, j); if (Math.min(a[1], b[1]) < SL + 6) break; if (pv) me.quad(a, b, pv[1], pv[0], W, 0); pv = [a, b]; Q.push(a, b); }
      me.tag(n0, 18, function () { return [0, 1]; }); Q.forEach(function (p, i) { if (i % 6 < 2) me.box(p[0], p[1] + 1, p[2], 2.6, 2.6, 2.6, 0xfff2cc, 5); });
    });
    this.hz = hz0;
  };
  Mesh.prototype.geo = function () { var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('col', new THREE.Uint8BufferAttribute(this.c.map(function (q) { return Math.round(255 * Math.max(0, Math.min(1, q))); }), 3, true)); g.setAttribute('k', new THREE.Float32BufferAttribute(this.k, 4)); g.setIndex(this.i); return g; };

  // ---------- 色 ----------
  var WHEEL_T = 180;   // 観覧車が1周する時間 [s]（本物の同じ大きさのものは6分前後。レース中に動きが見えるように速めた）
  var U = { uFog: { value: FOG }, uSea: { value: SEA }, uNt: { value: NT }, uN: { value: SKYV.N }, uSun: { value: SUN }, uSunC: { value: new THREE.Color() }, uUp: { value: new THREE.Color() }, uDn: { value: new THREE.Color() }, uSky: { value: SEASKY }, uT: waterMat.uniforms.uT };
  var mat = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide, extensions: { derivatives: true },
    vertexShader: 'uniform float uT; attribute vec3 col; attribute vec4 k; varying vec3 vC,vN,vP; varying vec4 vK; varying float vD; void main(){vC=col;vK=k;vN=mat3(modelMatrix)*normal;vec3 p=position;if(k.x>9.5&&k.x<11.9){float a=k.z+mod(uT,' + WHEEL_T.toFixed(1) + ')*6.2831853/' + WHEEL_T.toFixed(1) + ';p.xy+=k.w*vec2(cos(a)-cos(k.z),sin(a)-sin(k.z));}vec4 w=modelMatrix*vec4(p,1.0);vP=w.xyz;vec4 q=viewMatrix*w;vD=-q.z;gl_Position=projectionMatrix*q;}',
    fragmentShader: [
      'uniform vec3 uFog,uSun,uSunC,uUp,uDn,uSky; uniform vec4 uSea,uNt,uN; uniform float uT; varying vec3 vC,vN,vP; varying vec4 vK; varying float vD;',
      'vec3 rb(float h){return 0.5+0.5*cos(6.2832*(h+vec3(0.0,0.67,0.33)));}',   // 七色
      'float h2(vec2 p){p=fract(p*vec2(0.1031,0.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*43.7);}',
      'float nz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}',
      'void main(){float t=floor(vK.x+0.05),sn=(vK.x-t)*2.5;vec2 q=vK.zw;vec3 c=vC,n=normalize(vN),em=vec3(0.0);',
      'if(t>19.5){if(uN.x<0.02)discard;float p=0.5+0.5*sin(q.x-uT*1.5);p=q.y<0.5?0.30+0.85*p*p:q.y<1.5?0.22+1.0*smoothstep(0.55,0.95,p):q.y<2.5?0.72+0.14*p:0.45+0.75*nz(vec2(q.x*2.3+3.0,uT*0.9+q.x*0.37));em=c*p*uN.x;c*=0.3;sn=0.0;}else '+   // 20＝夜だけ描く明かり（昼は何も描かない）。動き方（縦の値）：0 波、1 粒が走る、2 ほぼ一定、3 またたく
      'if(t>12.5&&t<13.5&&sn>0.3){if(uN.x<0.02)discard;sn=0.0;}if(t>19.5){}else if(t>18.5){float p=0.5+0.5*sin(q.x*0.32-uT*2.4);em=vec3(1.0,0.70,0.32)*(0.45+0.65*p*p)*uN.x;c*=1.0-0.7*uN.x;}else if(t>17.5){float p=0.5+0.5*sin(q.x-uT*1.3);if(q.y>0.5)p=q.y>1.5?p*1.6+0.6:0.75;em=c*(0.42+0.55*p)*uN.x;c*=1.0-0.6*uN.x;}else if(t>15.5){if(t>16.5)c*=1.0-0.22*smoothstep(0.75,0.95,abs(fract(q.x/1.4)-0.5)*2.0);em=c*vec3(0.80,0.67,0.47)*(0.95-0.45*smoothstep(0.0,18.0,q.y))*(1.0-0.6*abs(n.y))*sn*uN.x;sn=0.0;}else if(t>13.5){if(t>14.5){float a=0.05+0.5*fwidth(q.x);if(abs(nz(q*3.1)-0.5)>a&&abs(nz(q*5.7+7.0)-0.5)>a)discard;c*=0.75+0.4*nz(q*6.0);}else c*=0.62+0.42*nz(q*3.0)+0.34*nz(q*8.0);em=min(c*c,1.0)*vec3(0.98,0.80,0.84)*(0.36+0.6*clamp(0.5-0.6*n.y,0.0,1.0))*sn*uN.x;sn=0.0;}else if(t>9.5){if(t>12.5){float p=0.5+0.5*sin(q.y*0.12-uT*1.6);em=rb(q.x-uT*0.07)*(0.55+0.65*p)*uN.x;c*=1.0-0.7*uN.x;}else if(t>11.5){float p=0.5+0.5*sin(q.x*0.2094-uT*2.4);p*=p;em=mix(c*0.3,c*c*(0.22+1.25*p)+vec3(0.35)*p*p,uN.x);}else if(t>10.5){float p=0.5+0.5*sin(q.x*4.0+q.y*0.2-uT*2.0);vec3 g=mix(c,rb(q.x*0.159+uT*0.05),0.45);em=mix(c*0.3,g*(0.28+1.05*p*p),uN.x);}}else if(t>4.5&&t<5.5){em=mix(c*0.3,c*c*1.25,uN.x);}',
      // 葉の落ちた枝：模様の等高線の所だけ残して、細い枝に見せる
      'else if(t>8.5){float a=0.05+0.5*fwidth(q.x);if(abs(nz(q*3.1)-0.5)>a&&abs(nz(q*5.7+7.0)-0.5)>a)discard;c*=0.75+0.4*nz(q*6.0);}else if(t>7.5){c*=0.62+0.42*nz(q*3.0)+0.34*nz(q*8.0);}else if(t>6.5){em=c*vec3(0.62,0.52,0.38)*(0.8+0.2*n.y)*uN.x;}else if(t>5.5&&t<6.5){float a=fwidth(q.x)*1.2,s=abs(fract(q.x/1.4)-0.5)*2.0;c*=mix(1.0-0.22*smoothstep(0.75,0.95,s),0.96,clamp(a,0.0,1.0));}',
      'else if(t>3.5){float f=clamp(fwidth(vP.x)+fwidth(vP.z),0.0,8.0);c*=0.86+0.30*nz(vP.xz*0.06)+0.16*(nz(vP.xz*0.9)-0.5)*(1.0-smoothstep(0.3,1.5,f));}',
      // 木立：大きいこぶと小さいこぶを重ねた形で上を切り抜く。下ほど暗い
      'else if(t>2.5){float r=0.42+0.42*nz(vec2(q.x*0.9,3.1))+0.16*nz(vec2(q.x*3.3,9.7))+0.07*nz(vec2(q.x*9.0,1.7));if(q.y>r)discard;float b=nz(q*vec2(5.0,5.5))*0.6+nz(q*vec2(13.0,12.0))*0.4;c*=(0.50+0.55*q.y/r)*(0.70+0.60*b);}',
      // 建物の窓：近くでは1枚ずつ、遠くでは平均の色。夜は半分くらいの部屋に灯がともる
      'else if(t>1.5){vec2 g=q/vec2(3.2,3.3),f=fract(g),i=floor(g);float a=max(fwidth(g.x),fwidth(g.y)),w=step(0.17,f.x)*step(f.x,0.83)*step(0.28,f.y)*step(f.y,0.80)*step(abs(n.y),0.5);w=mix(w,0.34,smoothstep(0.35,0.9,a));vec3 gl=mix(vec3(0.16,0.21,0.26),uSky*0.55,0.45);float on=step(h2(i+floor(vC.xy*91.0)),0.46);c=mix(c,gl,w);em=vec3(1.0,0.82,0.52)*mix(w*on,0.17,smoothstep(0.35,0.9,a))*uN.x*0.85;}',
      'else if(t>0.5){float s=nz(q*vec2(0.10,0.07))*0.45+nz(q*vec2(0.31,0.21))*0.33+nz(q*vec2(0.95,0.62))*0.22;c*=0.62+0.76*s;}',
      'if((t<0.5||t>1.5)&&dot(n,cameraPosition-vP)<0.0)n=-n;if(sn>0.02)c=mix(c,vec3(0.93,0.95,0.98),smoothstep(0.2,0.6,n.y)*smoothstep(0.72-sn,1.0-sn,nz(vP.xz*0.07)*0.6+nz(vP.xz*0.7)*0.4)*min(1.0,0.6+sn*0.4));float sd=dot(n,uSun);if(t>7.5&&t<9.5||t>13.5&&t<15.5)n=normalize(n+vec3(0.0,0.55,0.0));vec3 li=mix(uDn*1.35+uUp*0.34,uUp*1.12,0.5+0.5*n.y)+uSunC*(t>6.5&&t<7.5?0.30+0.45*abs(sd):max(sd,0.0));',   // 板は、見えている側を表とする。帆は光が透ける
      'float z=vK.y<0.0?smoothstep(uSea.x,uSea.y*1.7,vD):1.0-pow(1.0-vK.y,650.0/uSea.y);if(vK.y<0.0)li+=vec3(0.30,0.32,0.34)*uNt.y*uN.x;',   // 雨の日は、見える距離が縮んだ分だけ遠くの景色もかすむ
      'gl_FragColor=vec4(mix(c*li+em,uFog,z*(em.x>0.2||t>12.5&&uN.x>0.1?0.75:1.0)),1.0);}'].join('\n')
  });
  var A = new THREE.Group(), far = null, near = null, cur = null, W0 = [waterMat.uniforms.uDeep.value.clone(), waterMat.uniforms.uShal.value.clone()], RF0 = ROOF.clone(), tm = 0; scene.add(A);
  function drop(m) { if (m) { m.parent.remove(m); m.geometry.dispose(); } return null; }
  // 狭い場（変形コース）：向こう岸の物（スタンドから見て z<-50）を、岸までの距離が縮んだ分だけ手前へ寄せる。今までのコースでは 0
  function shift(g) {
    var V = CRS.V, d = 158 - (V.stand + V.bank) / Math.sqrt(1 + V.tilt * V.tilt), p = g.attributes.position, i; if (!V.tilt) return g;
    for (i = 0; i < p.count; i++) if (p.getZ(i) < -50) p.setZ(i, p.getZ(i) + d); return g;
  }
  function build(i, m) {
    var s = SCNS[i], q = SEAS.at(m), t0 = performance.now(), F = new Mesh(), N = new Mesh(); far = drop(far); near = drop(near); st.visible = land.visible = !s;
    [waterMat, crestMat].forEach(function (m) { m.uniforms.uDeep.value.copy(W0[0]); m.uniforms.uShal.value.copy(W0[1]); if (s && s.sea) { m.uniforms.uDeep.value.setHex(s.sea[0]); m.uniforms.uShal.value.setHex(s.sea[1]); } });
    ROOF.copy(s ? s.roof : RF0); CROWDV.seat(s ? s.seat : null); SLIT.set(s && s.beams); NREF.set(null); if (!s) return;
    F.q = N.q = q; s.far(F); N.sn = q ? q.snow(i) : 0; s.near(N); s.stand(N); NREF.set(N); far = new THREE.Mesh(F.geo(), mat); near = new THREE.Mesh(shift(N.geo()), mat); far.frustumCulled = near.frustumCulled = false; far.renderOrder = 50; near.renderOrder = 1; A.add(far); SHORE_G.add(near); tm = performance.now() - t0;
  }
  // 毎コマ（main.js）。遠くの景色は、カメラと一緒に8割5分だけ動かす（本物は何kmも先なので、300m走っても向きがほとんど変わらない）
  function frame() {
    var k = world.opt.look, m = world.opt.month || 0, id; if (k == null || !SCNS[k]) k = null; id = k === null ? null : k * 13 + m + '_' + CRS.V.tilt + '_' + CRS.V.stand + '_' + CRS.V.bank; if (id !== cur) { cur = id; build(k, m); } if (!far) return; SLIT.frame(); NREF.frame();
    far.position.set(camera.position.x * 0.85, 0, camera.position.z * 0.85); U.uUp.value.copy(skyLight.color).multiplyScalar(skyLight.intensity); U.uDn.value.copy(skyLight.groundColor).multiplyScalar(skyLight.intensity); U.uSunC.value.copy(sun.color).multiplyScalar(SUN.y < 0.04 ? 0 : sun.intensity);
  }
  return { frame: frame, rgb: rgb, hs: hs, info: function () { return { ms: +tm.toFixed(1), far: far && far.geometry.index.count / 3, near: near && near.geometry.index.count / 3 }; } };
})();
