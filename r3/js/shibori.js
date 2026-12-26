// ===== 絞りまくり（SHB）：まくりの艇が内の艇より前に出ていたら、マークの手前で内へ絞り、内の艇の前を横切って先に回る =====
// 36回目e：画面に依存しない単独のモジュール（node でも require できる）。autopilot.js の直線から呼び、進む線（中央線からの距離 d）だけを返す
//  調べた結果（claude/調査_1号艇が逃げすぎる理由_36回目d.md）：まくりは入口で前に出ていても1号艇の外を大回りし（頂点11〜23m）、x=50で約1.0秒遅れていた。1号艇は1Mで引き波を一度も踏んでいなかった
//  ・内の艇（同じ直線・自分より内）の全部より AH m 以上前に出ているときだけ絞る。1艇でも並んでいれば絞らない（前を横切れない）
//  ・絞る先＝前に出た内の艇のうち一番外の艇の線＋SEP。先に回るかどうかは autopilot の blocked が決める（ふだんは内の艇より OVL 4.8m 前、絞っているときは OV 3.2m＝1艇身前）
//  ・絞り始めたら、内の艇に並ばれるまで（前の差が AH0 m を切るまで）続ける。線は RATE m/s で少しずつ寄せる（急に横へ切らない）
var SHB = (function () {
  //  45回目：絞っていた艇も横へほとんど動いていなかった（線22.8→22.6m）。絞る先が「すぐ内の艇のすぐ外」で止まり、autopilot の横の艇よけ（lo）にも止められていた
  //  → 内の艇を1艇ずつ見て、CL m（1艇身＋余裕）以上前に出た艇の前は横切り、まだ届かない艇のすぐ外で止まる。全部の前に出ていれば FIN の線まで絞って先に回る
  var K = { ON: 1, S0: 15, S1: 140, MK1: 90, AH: 1.6, AH0: 0.8, CL: 3.4, CL0: 3.1, OV: 3.2, BACK: 30, SEP: 3.0, FIN: 12, RATE: 3.5, LOOK: 22, CLP: 0.8, AHP: 0.5 };
  // 51回目：慎重な艇は、前に出切ってから絞る。CLP・AHP：性格0のとき CL・CL0 と AH に足す差 [m]（性格0.5以上は足さない。強気でゆるめると、まくりは増えず接触だけ増えるため）
  // S0〜S1：使う区間（直線の座標 s＝マークで150。スタートラインは10）。AH：すぐ内の艇よりこれだけ前なら絞り始める [m]（半艇身。艇の長さ約3.1m）、AH0：やめる前の差
  // CL：この差があれば前を横切ってよい [m]、CL0：横切り始めたあとに続けてよい差。OV：絞っている艇は、内の艇よりこれだけ前（1艇身）ならかぶせて先に回れる（autopilot の blocked）、BACK：これより後ろの艇は数えない [m]
  // SEP：横切れない艇との横の間 [m]。FIN：絞り切った線 [m]（先マイの型で回れる線）。RATE：寄せる速さ [m/s]。LOOK：絞る間に前を見る距離 [m]（ふだんの40では線の動きに遅れる）
  function lane(A, S, OS, dir, s, d, dt) {
    if (!K.ON || !OS || A.k > 0 || s < K.S0 || s > K.S1) { A._sqK = null; return null; }   // 36回目e3：絞るのは1周1Mだけ
    var on = A._sqK === A.k, near = null, nl = 0, to = K.FIN, w = Math.max(0, 1 - 2 * (A.pers != null ? A.pers : 0.5)), cl = (on ? K.CL0 : K.CL) + K.CLP * w;
    for (var i = 0; i < OS.length; i++) {
      var O = OS[i]; if (!O || O === S) continue;
      if (!(Math.cos(O.psi) * dir > 0.3 && O.z * dir > -2)) continue;   // 同じ直線を同じ向きに走っている艇だけ
      var od = O.z * dir, ld = (S.x - O.x) * dir + Math.min(0, S.u - O.u) * 0.5;   // ld：自分の前の差（追い上げられていれば、その分を引く）
      if (od >= d - 0.3 || ld > K.BACK) continue;                      // 外・同じ線の艇、遠く後ろの艇は数えない
      if (near == null || od > near) { near = od; nl = ld; }
      if (ld < cl) to = Math.max(to, od + K.SEP);                      // まだ前を横切れない艇 → そのすぐ外まで
    }
    if (near == null && !on || near != null && nl < (on ? K.AH0 : K.AH + K.AHP * w)) { A._sqK = null; return null; }   // すぐ内の艇が並んでいる → 絞れない
    if (!on) { A._sqK = A.k; A._sqD = d; A.sqN = (A.sqN || 0) + 1; }
    var st = K.RATE * (dt || 1 / 120);
    to = Math.min(to, Math.max(d, K.FIN));                             // 外へは動かない
    A._sqD = A._sqD + Math.max(-st, Math.min(st, to - A._sqD));
    A.sqT = (A.sqT || 0) + (dt || 1 / 120);
    return A._sqD;
  }
  // まくりが有利な状況か（ユーザー決定 2026-12-26：状況がまくりなら、得意に関係なくまくる）：すぐ内の艇の前を横切れる差（CL＝1艇身＋余裕。慎重な艇は＋CLP）以上前に出ている
  //  見るのは1周1M、スタートラインを越えてから、差しが構え始める所（マークの60m手前＝MK1）まで
  function favor(A, S, OS, dir, s, d) {
    if (!K.ON || !OS || A.k > 0 || s < K.S0 || s > K.MK1) return false;
    var near = null, nl = 0;
    for (var i = 0; i < OS.length; i++) {
      var O = OS[i]; if (!O || O === S || !(Math.cos(O.psi) * dir > 0.3 && O.z * dir > -2)) continue;
      var od = O.z * dir; if (od < d - 0.3 && (near == null || od > near)) { near = od; nl = (S.x - O.x) * dir + Math.min(0, S.u - O.u) * 0.5; }
    }
    return near != null && nl >= K.CL + K.CLP * Math.max(0, 1 - 2 * (A.pers != null ? A.pers : 0.5));
  }
  return { K: K, lane: lane, favor: favor };
})();
if (typeof module !== 'undefined') module.exports = SHB;
