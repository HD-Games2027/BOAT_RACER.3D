// ===== いくつものモジュールで使う小さな計算（UTL） 73回目 =====
// 同じ中身の関数が各ファイルにあったのを1つにした。画面に依存しない（node・Worker でも動く）。ほかのどのファイルよりも先に読む
var UTL = (function () {
  // 角度を −π〜π に直す。書き方が違うと最後の桁が変わり、レースの結果も変わるので、3通りとも残してある
  function wrapStep(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }   // assist・autopilot
  function wrapRound(a) { return a - 2 * Math.PI * Math.round(a / (2 * Math.PI)); }                                 // entry・tech
  function wrapTan(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }                                             // retire・turn_calc
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }                                                   // x を a〜b に収める
  function sgn(A) { return A.next === 0 ? 1 : -1; }                                                                 // 自動運転 A が次に向かうマークの向き（1M＝＋1・2M＝−1）
  function smooth(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }                               // 0〜1 をなめらかに
  // 種から決まる乱数：rng は列、rnd は1つだけ
  function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function rnd(a) { var h = Math.sin(a * 12.9898) * 43758.5453; return h - Math.floor(h); }
  // 艇の状態：世界の向きの速さ・数字だけの写し・壁の状態の写し
  function velX(S) { return S.u * Math.cos(S.psi) - S.v * Math.sin(S.psi); }
  function velZ(S) { return -S.u * Math.sin(S.psi) - S.v * Math.cos(S.psi); }
  function copyNum(S) { var o = { ...S }; for (var k in o) if (typeof o[k] !== 'number') o[k] = undefined; return o; }
  function copyWall(W) { return { side: W.side, s: (W.s || [0, 0, 0]).slice() }; }
  // 設定の保存（使えない環境では何もしない）
  function save(key, o) { try { localStorage.setItem(key, JSON.stringify(o)); } catch (e) {} }
  return { wrapStep: wrapStep, wrapRound: wrapRound, wrapTan: wrapTan, clamp: clamp, sgn: sgn, smooth: smooth, rng: rng, rnd: rnd, velX: velX, velZ: velZ, copyNum: copyNum, copyWall: copyWall, save: save };
})();
if (typeof module !== 'undefined') module.exports = UTL;
