// 一人称3D — 艇底の模型（39回目）：hull.js の形から、丸いV字の艇底・フィン・艇尾の部品を作る。boat_model.js の buildHull から呼ぶ
var HULL_DRAW = (function () {
  // 丸い艇底（左右対称）と艇尾の面。nx・ns：前後・左右の分け方の細かさ
  function bottom(mat, nx, ns) {
    var pos = [], idx = [], i, j;
    for (i = 0; i <= nx; i++) {
      var x = -1.5 + 3 * i / nx, hw = HULL.halfW(x) * 0.999, k = HULL.keelY(x), h = HULL.chineH(x);
      for (j = 0; j <= ns; j++) { var q = 2 * j / ns - 1, t = 1 - Math.pow(1 - Math.abs(q), 2.2); pos.push(x, k + h * HULL.prof(t), Math.sign(q) * t * hw); }
    }
    for (i = 0; i < nx; i++) for (j = 0; j < ns; j++) { var a = i * (ns + 1) + j, c = a + ns + 1; idx.push(a, a + 1, c, a + 1, c + 1, c); }
    var n0 = pos.length / 3; pos.push(-1.5, HULL.S.CH, 0); for (j = 0; j < ns; j++) idx.push(n0, j + 1, j);
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    mat.side = THREE.DoubleSide; return new THREE.Mesh(g, mat);
  }
  // フィン・艇番の板・ゴム・ブラケットパネル。戻り値：艇番の板を塗る関数 (枠の色, 艇番)
  function parts(boat, whiteM) {
    var blk = new THREE.MeshLambertMaterial({ color: 0x15181b }), gry = new THREE.MeshLambertMaterial({ color: 0xb9c0c5 });
    function box(l, h, w, m, x, y, z) { var b = new THREE.Mesh(new THREE.BoxGeometry(l, h, w), m); b.position.set(x, y, z); boat.add(b); }
    // フィン：長さ26cm・深さ7.3cmのアルミの板（78回目に実物の寸法へ。前は半円）。前の下の角だけ丸い
    var FL = HULL.S.FIN_L / 2, FD = HULL.S.FIN_D, fs = new THREE.Shape(); fs.moveTo(-FL, 0); fs.lineTo(-FL, -FD); fs.lineTo(FL - 0.06, -FD); fs.quadraticCurveTo(FL - 0.01, -FD, FL, 0); fs.closePath();
    var fg = new THREE.ExtrudeGeometry(fs, { depth: 0.01, bevelEnabled: false }); fg.translate(0, 0, -0.005);
    var fin = new THREE.Mesh(fg, whiteM); fin.position.set(HULL.S.FIN_X, HULL.keelY(HULL.S.FIN_X) + 0.004, 0); boat.add(fin);
    var pc = document.createElement('canvas'); pc.width = 256; pc.height = 96; var pg = pc.getContext('2d'), tex = new THREE.CanvasTexture(pc), pm = new THREE.MeshLambertMaterial({ map: tex });
    [-1, 1].forEach(function (sd) {
      var pl = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.1), pm); pl.position.set(-1.0, 0.165, sd * 0.695); if (sd < 0) pl.rotation.y = Math.PI; boat.add(pl);
      box(0.9, 0.035, 0.03, blk, -1.0, 0.232, sd * 0.70);   // ガンネルクッションゴム
      box(0.04, 0.09, 0.12, blk, -1.5, 0.2, sd * 0.56);     // 後部クッションゴム
      box(0.05, 0.1, 0.16, blk, -1.51, 0.06, sd * 0.48);    // 飛沫防止ゴム
    });
    box(0.02, 0.2, 0.42, gry, -1.505, 0.14, 0);             // ブラケットパネル
    return function (F, fr) {
      pg.fillStyle = F.main; pg.fillRect(0, 0, 256, 96); pg.fillStyle = fr === 1 || fr === 5 ? '#111' : '#fff';
      pg.font = '900 78px Arial,sans-serif'; pg.textAlign = 'center'; pg.textBaseline = 'middle'; pg.fillText(String(fr), 128, 52); tex.needsUpdate = true;
    };
  }
  return { bottom: bottom, parts: parts };
})();
