// ===== 覚える技（TEC）：ウイリーモンキー・Vモンキーを、いつ出すか・体力・プレイヤーの選び方と自動の技ターン（55回目） =====
// 画面に依存しない単独のモジュール（node・Worker でも動く）。体の動かし方（後ろへ乗る量・時期）は body.js の tech、Vの切り方は autopilot.js の K.V
//  ・覚える条件：ターン能力 LV 以上。得意戦法が逃げ・まくり＝ウイリーモンキー、差し＝Vモンキー（1人1つ）
//  ・1周1M：握り・抜きの条件なしで必ず発動する（ユーザー決定 12/24）。プレイヤーは、起こしてからラインを越えるまでに、2マーク以降と同じメニューで選んだときだけ（55回目e）
//  ・2マーク以降：自動の艇は直線の中央で決める。プレイヤーは直線の中央（|x|＜MX）のメニューで選んだときだけ。ウイリーは握って・Vはレバーを抜いて入ったときに出る
//  ・プレイヤーの技ターンは、マークの手前 F1〜F0 m から出口まで自動運転。途中で指を離しても触れ直しても続ける（取り消しは55回目hでなくした）
//  ・体力 COST は、技が出た瞬間に引く。出なければ減らない
// 艇 b：tc1 1周1Mでやるか、tcH いま何個目のターンへ向かっているか（0＝1周1M）、tcS 次のマークで使うか、tcW メニューを出してよいか、tp 自動の技ターン中（null＝していない）、tcM・tcMT 画面に出すひとことと時刻
var TEC = (function () {
  var K = {
    ON: 1, FM: 1,                      // FM：1周1Mの条件を外す（0＝2マーク以降と同じ条件。比較用）
    LV: 80, A0: 0.25, A1: 0.36, A1V: 0.29,        // 覚えるターン能力・後ろへ乗る量 [m]（LV のとき・100のとき。63回目：0.38→0.36、A1V はVモンキーの100のとき。旋回が大きくなって技の効きが強まった分を戻した）
    COST: 10, USE: 30, TURNS: 6,       // 1回の体力・ふつうに3周する体力・3周のターンの数
    MX: 40, NEAR: 12,                  // 直線の中央の範囲 [m]・自動の艇が「近くに艇がいる」とみる距離 [m]
    F0: 60, F1: 40,                    // プレイヤーの技ターンを始める区間：マークの手前 [m]
    HD: 0.5, UMIN: 8,                  // 始めてよい向きのずれ [rad]・前速 [m/s]
    OR: 0.35, OH: 0.25, OT: 0.9,       // 手動に戻す条件：回頭 [rad/s]・向きのずれ [rad]・ターンを終えてからの上限 [s]
    W0: 0.5, W1: 1.0,                  // 予告（円の AUTO の早い点滅）：自動に入る W0 秒前・手動に戻る約 W1 秒前（ユーザー決定。55回目iで 0.3・0.5 から）
    P0: 0.76, P1: 0.654, P2: 0.293,    // 手動に戻るまでの残り秒の見積もり＝P0＋P1×出口の向きまでの角 [rad]−P2×回頭 [rad/s]（282ターンの記録から合わせた）
    HT: 5, HL: 5,                      // 指を離していても直進を保つ時間の上限（自動が終わったあと）[s]・保つ線の内側の限り [m]
    MIX: 0.5, TMAX: 14                 // 戻すときに自動から手動へなめらかにつなぐ時間 [s]・技ターンの時間の上限 [s]
  };
  var NAME = ['', 'ウイリーモンキー', 'Vモンキー'], D = Math.PI / 180;
  var wrap = (typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./util.js') : UTL).wrapRound;
  function kindOf(tac) { return tac === 'sashi' ? 2 : 1; }
  // ab.sk＝覚えた技の配列（'w' ウイリー・'v' V・'pit' スーパーピット離れ）。渡されたら、いまの能力ではなくこれで決める（覚えた技は、能力が下がっても消えない）。なければターン能力 LV 以上で覚えている
  function known(ab, tac) {
    if (!K.ON || !ab) return 0; var k = kindOf(tac), o = 3 - k, n = ['', 'w', 'v'];
    return !ab.sk ? (ab.turn >= K.LV ? k : 0) : ab.sk.indexOf(n[k]) >= 0 ? k : ab.sk.indexOf(n[o]) >= 0 ? o : 0;
  }
  // 艇の状態を作り直したとき（world.js の newS）
  function fit(b, tac) {
    var S = b.S, k = known(b.ab, tac); S.tk = k; S.tA = k ? K.A0 + ((k === 2 ? K.A1V : K.A1) - K.A0) * Math.max(0, b.ab.turn - K.LV) / (100 - K.LV) : 0;   // LV を下回ったら、LV のときの量（仮）
    S.tOn = S.tF = S.tFM = 0; b.tcK = -1; b.tcN = 0; if (b.tc1 == null) b.tc1 = 0;
    b.hf = 0; b.hz = null; b.tcH = 0; b.tcD = 0; b.tcS = 0; b.tcW = false; b.tp = null; b.tpE = null; b.tcM = ''; b.tcMT = -99;
  }
  function say(b, t, m) { b.tcM = m; b.tcMT = t; }
  // 技が出た瞬間：体力を引く。body.js が S.tF を 1 にする
  function fired(b) { if (b.S.tF !== 1) return false; b.S.tF = 2; b.tcN++; if (b.sk) b.sk.stam = Math.max(0, b.sk.stam - K.COST); return true; }
  function arm(S, on, first) { S.tF = 0; S.tG = S.tC = S.tQ = 0; S.tFM = first ? K.FM : 0; S.tOn = on ? 1 : 0; }
  // ---------- 自動の艇 ----------
  // 残りの体力で、あと何回使えるか（ふつうに走り切る分は残す）
  function left(b, k) { return b.sk ? Math.floor((b.sk.stam - K.USE * (K.TURNS - k) / K.TURNS + 0.5) / K.COST) : 0; }
  function want(b, all) {
    var k = b.A.k, n = left(b, k), S = b.S; if (n < 1) return false; if (k === 0 || n >= K.TURNS - k) return true;
    for (var i = 0; i < all.length; i++) { var o = all[i]; if (o && o !== S && Math.hypot(o.x - S.x, o.z - S.z) < K.NEAR && Math.cos(o.psi - S.psi) > 0.7) return true; }
    return false;
  }
  function tick(b, all) {
    var S = b.S, A = b.A; if (!S.tk) return;
    if (b.tcK !== A.k && A.mode === 'straight' && Math.abs(S.x) < K.MX && Math.abs(S.r) < 0.35) { b.tcK = A.k; arm(S, want(b, all), A.k === 0); }
    fired(b);
  }
  // ---------- プレイヤーの艇 ----------
  // 何個目のターンへ向かっているかを数える（自動・手動の両方。ラインを越えてから呼ぶ）。直線の中央を逆向きに通るたびに1つ進む
  function count(b) {
    var S = b.S, c = Math.cos(S.psi), d = c > 0.7 ? 1 : c < -0.7 ? -1 : 0; if (!d || Math.abs(S.x) > K.MX || d === b.tcD) return;
    if (b.tcD) b.tcH++; b.tcD = d; if (!b.auto) { b.tcS = b.tcH === 0 && b.tc1 && can(b) ? 1 : 0; if (!b.tp) arm(S, false, false); }
  }
  function can(b) { return !!(b.S.tk && b.sk && b.sk.stam >= K.COST); }
  // 技ターンに入れる向き・側・速さか
  function ready(b) { var S = b.S; return S.z * b.tcD > 0.5 && Math.abs(wrap(S.psi - (b.tcD > 0 ? 0 : Math.PI))) < K.HD && S.u > K.UMIN; }
  // 切り替わりの予告：1＝まもなく自動に入る、2＝まもなく手動に戻る、0＝どちらでもない（表示用。走りには使わない）
  function soon(b, t) {
    var S = b.S, p = b.tp, d, e;
    if (p) { e = wrap(S.psi - (b.tcD > 0 ? Math.PI : 0)); return e > -2 && e < 0.5 && K.P0 - K.P1 * e - K.P2 * S.r < K.W1 || p.tE != null && t - p.tE > K.OT - K.W1 ? 2 : 0; }
    if (!b.tcS || !b.tcD || S.x * b.tcD < 0 || !ready(b)) return 0;
    d = 150 - Math.abs(S.x) - K.F0; return d < K.W0 * S.u * Math.abs(Math.cos(S.psi)) ? 1 : 0;
  }
  // 手動の艇の1コマ。戻り値 true＝いま技ターンを始める（world.js が自動運転を用意して start を呼ぶ）
  function hand(b, t) {
    var S = b.S, f = 150 - Math.abs(S.x); b.tcW = !b.tp && b.tcH > 0 && b.tcH < K.TURNS && b.tcD !== 0 && Math.abs(S.x) < K.MX && Math.cos(S.psi) * b.tcD > 0.7 && can(b);
    if (fired(b)) say(b, t, NAME[S.tk] + '！');
    if (b.tp || !b.tcS || !b.tcD || S.x * b.tcD < 0) return false;
    if (f > K.F0) return false;
    var ok = ready(b);
    if (ok && f > K.F1) return true;
    if (f <= K.F1) { b.tcS = 0; say(b, t, '技に入れなかった（向き・速さが足りない）'); }
    return false;
  }
  function start(b, t) { b.tp = { t: t, k: b.A.k, tE: null }; arm(b.S, true, b.tcH === 0); b.tcS = 0; }
  // 技ターン中の1コマ。出口まで来たら手動へ戻す
  function pilot(b, t) {
    var p = b.tp, S = b.S, A = b.A; if (!p) return;
    if (A.k > p.k && p.tE == null) p.tE = t;
    var er = Math.abs(wrap(S.psi - (b.tcD > 0 ? Math.PI : 0)));   // 出口の向き（次の直線）とのずれ
    if (p.tE != null && (Math.abs(S.r) < K.OR && er < K.OH || t - p.tE > K.OT) || t - p.t > K.TMAX) end(b, t, S.tF ? '手動に戻った' : '技は出なかった（体力は減らない）');
  }
  // 61回目（ユーザー了承 12/24）：指を離しても全開のまままっすぐ走る時間。技を選んでから自動に入るまでと、自動が終わってから次に触れるまで（最大 HT 秒）
  //  on＝いまスティックに触れているか（キーも）。戻り値 true＝保つ。b.hz は保つ線（向こう側では −）、b.hf は「終わってからまだ触れていない」印
  function held(b, t, on) {
    if (on || b.tp || t - b.tpE > K.HT) b.hf = 0;
    var h = !on && !b.tp && b.tcD !== 0 && !!(b.tcS || b.hf); if (!h) b.hz = null; return h;
  }
  // 保つときの操作。線は帯から HL m 以上はなす。前の艇に追いつくときはレバーをゆるめる
  function hold(b, all, o) {
    var S = b.S, d = Math.cos(S.psi) >= 0 ? 1 : -1, i, c = Math.cos(S.psi), n = Math.sin(S.psi); if (b.hz == null) b.hz = d * Math.max(K.HL, Math.min(34, (S.z - S.u * 0.6 * Math.sin(S.psi)) * d));
    var e = wrap(Math.atan2(S.z - b.hz, 40 * d) - S.psi) - Math.atan2(S.v, Math.max(1, S.u)), L = 10 * D;
    o.delta = Math.max(-L, Math.min(L, 1.5 * e - 0.35 * S.r)); o.thr = 1;
    for (i = 0; i < all.length; i++) { var O = all[i]; if (!O || O === S) continue; var x = O.x - S.x, z = O.z - S.z, f = x * c - z * n, l = -x * n - z * c; if (f > 2 && f < 9 && Math.abs(l) < 1.7 && S.u > O.u) o.thr = Math.min(o.thr, 0.3 + 0.7 * (f - 2) / 7); }
  }
  function end(b, t, m) { b.hf = 1; b.hz = null; b.tp = null; b.tpE = t; b.thJ = null; b.A.tk = null; b.tpD = b.S.delta; b.tpR = b.S.thr; say(b, t, m); }
  // 手動に戻った直後の、手動の効き 0〜1
  function mix(b, t) { if (b.tpE == null) return 1; var x = (t - b.tpE) / K.MIX; return x >= 1 ? 1 : x < 0 ? 0 : x * x * (3 - 2 * x); }
  return { K: K, NAME: NAME, known: known, fit: fit, left: left, tick: tick, count: count, can: can, hand: hand, start: start, pilot: pilot, held: held, hold: hold, soon: soon, mix: mix };
})();
if (typeof module !== 'undefined') module.exports = TEC;
