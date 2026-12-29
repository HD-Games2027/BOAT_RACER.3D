// ===== 進入争い（LUP）：どのコースを狙うかと、水面の上でどちらが先に着いたか =====
// 画面に依存しない単独のモジュール（node でも require できる）。決めるのは「狙うコース」と「急ぐか」だけ。取れるかどうかは pit.js・phys.js の走りで決まる
//  ・枠番 b.fr は艇の色と番号、コース b.co は内から何番目か。待機位置・通り道・スタートは b.co を見る
//  ・門＝向こう側の直線の x=GX（2マークを回り始める手前）。先に門へ来た艇から、入るコースが決まる。決まった艇の内へは割り込めない
//  ・早く着いた艇は、微速で流される時間が長く、起こす位置がラインに近くなる（深い起こし）。罰の倍率はない
// w.lu = { line 内からの並び[艇], ev 出来事[] }  艇 b.lu = { want 狙うコース, hold 内を守る気があるか, pos 並び方の選択（自分だけ）, done 決まったか, rush 急いでいるか }
var LUP = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, _U = rq ? rq('./util.js') : UTL;
  var K = {
    GX: -135,                 // 門の x [m]
    GAP: 6,                   // 前へ出たとみなす差 [m]：艇の長さの2倍（内の艇の前を、当てずに横切れる）
    SEE: 12,                  // 守る艇が気づく：外の艇が、門までの残りでこれだけ後ろまで来たら [m]
    NEAR: 2, FAR: 1, AF: 0.13,       // 近い＝内へ何コースまでか。それより遠くを狙うのは、いちばん強気な艇（性格 PF 以上）のこの割合だけ
    PF: 0.75,
    A0: 0, A1: 2.2,           // 狙う割合＝（A0＋A1×性格）×（2つ以上内なら AF）×得な分。104回目：内の艇が譲るようになった分、枠なりが実際の約80%・2つ以上内へ動くレースが7%に近いように決め直した。107回目：スーパーピット離れの分で2.6→2.2（501〜900番で80.8%・8.0%。実際80.0%・7%）
    GAIN: 1, W: [0, 56, 12.9, 12.9, 10.3, 6.2, 1.8],   // GAIN 1：動いて得な分だけ狙う＝1−（今のコースの1着率／狙うコースの1着率）。1コースは必ず守られるので2コースで見積もる。W は2025年の公式成績のコース別1着率 [%]
    SUP: 80, SQ: 0.6,         // スーパーピット離れ：スタート能力がこれ以上で覚える（2D版と同じ）。自分が持てば SQ だけ強気に、狙うコースの艇が持てば控えめに（仮）。範囲も1コース広がる
    K3: 1,                    // 3コースのまくり得意が引いてカドを取る割合＝K3×性格（仮。501〜660番で2対4が160レース中25）
    YA: 67, YB: 20, H0: 0.3, H1: 0.6, SIDE: 2, WAY: 6, END: true,          // SIDE：すぐ外の艇がこれだけ先に出たら合わせて出る [m]（150回目・仮）。 守る割合＝H0＋H1×性格。1号艇は必ず守る（ユーザー決定）。YA・YB：守る艇が譲る起こしの深さ [m]（104回目・仮。成功39%はユーザー決定）
  };
  function sup(b) { return !!b.ab && (b.ab.sk ? b.ab.sk.indexOf('pit') >= 0 : b.ab.start >= K.SUP); }   // スーパーピット離れを持っているか（ab.sk＝覚えた技。tech.js の known と同じ）
  // 新人の進入制限（2D版の placeMin と同じ）：cm[枠番-1]＝このコースより内に入れない。制限の強い艇・外の艇から、今の位置と制限の外側に近い空きへ。残りは元の並び順
  function placeMin(a, cm) {
    var n = a.length, R = [], out = new Array(n), rest;
    a.forEach(function (b, i) { b.lu.cm = Math.min(n, cm[b.fr - 1] || 1); if (b.lu.cm > 1) R.push({ b: b, i: i }); });
    R.sort(function (x, y) { return y.b.lu.cm - x.b.lu.cm || y.i - x.i; }).forEach(function (r) { var p = Math.max(r.i, r.b.lu.cm - 1), k = -1, j; for (j = p; j < n; j++) if (!out[j]) { k = j; break; } if (k < 0) for (j = p; j >= 0; j--) if (!out[j]) { k = j; break; } out[k] = r.b; });
    rest = a.filter(function (b) { return out.indexOf(b) < 0; }); for (var i = 0; i < n; i++) if (!out[i]) out[i] = rest.shift(); return out;
  }
  // 得意戦法から狙うコース：逃げ1・差し2・まくりはカド（4）
  function best(fav) { return fav === 'sen' ? 1 : fav === 'sashi' ? 2 : 4; }
  // コースが決まったあとの戦法（ユーザー決定 2026-12-26）
  function tacOf(fav, co) { return co === 1 ? 'sen' : fav === 'sashi' || co === 2 && fav !== 'makuri' ? 'sashi' : 'makuri'; }
  // 画面用：内からの並び（スロー／ダッシュ）
  function text(w) { var s = w.lu.line.map(function (b) { return b.fr; }), n = w.lu.line.filter(function (b) { return slow(b); }).length; return '進入 ' + s.slice(0, n).join('') + '／' + s.slice(n).join(''); }
  function slow(b) { return b.sl == null ? b.co <= 3 : b.sl; }
  // 98回目：自分の選択を、選べる形に直す。c＝狙うコース（枠番より内だけ）、f＝'auto'おまかせ・'slow'スロー・'dash'ダッシュ・'kado'カド
  //  スロー：4コースまで（5・6号艇は4コースを狙う）。ダッシュ：2・3コースの艇は引いて3コースのダッシュ（2対4）。カド：3コースは引く、5・6コースは4コースを狙う。1号艇は1コースのまま
  function can(fr, c, f) { var q = c && c < fr ? c : fr; return f === 'auto' || f === 'slow' ? true : fr > 1 && (q >= 3 || f === 'dash' && q === 2 && q === fr); }
  function choice(fr, e) {
    var c = e && e.c && e.c < fr ? e.c : fr, f = e && e.f || 'auto'; if (!can(fr, c, f)) f = 'auto';
    if (c > 4 && (f === 'slow' || f === 'kado')) c = 4; if (c === 2 && f === 'dash') c = 3; return { c: c, f: f };
  }
  // 自分の選択で決まる、スローの艇の数（ふだんは3対3）
  function nSlow(w) {
    var m = w.me, f = m.lu && m.lu.pos;
    if (f === 'slow' && m.cN === 4) return 4; if (f && f !== 'auto' && m.cN === 3) return f === 'slow' ? 3 : 2;   // 出走表の選択が先
    return w.lu.line.some(function (b) { return b.cN === 3 && b.lu.k3; }) && !(f === 'kado' && m.cN === 4) ? 2 : 3;   // 106回目（ユーザー決定）：CPUのまくり得意は、3コースになったら性格×K3 の割合で引いてカドを取る（2対4）
  }
  function plan(w) {
    var o = w.opt, a = [w.me].concat(w.rivals).sort(function (x, y) { return x.fr - y.fr; }); w.lu = null; if (!o.fight || !o.pit || a.length < 6) return;   // 6艇そろったときだけ
    w.lu = { line: a, ev: [] };
    a.forEach(function (b) {
      var p = b.i < 0 ? o.mePr : o.pr[b.i], r = _U.rng((o.seed == null ? Math.floor(Math.random() * 1e6) : o.seed) * 3571 + b.fr * 97), fav = o.fav && o.fav[b.fr - 1] || b.ab && b.ab.tac || (b.i < 0 ? o.meSt : o.st[b.i]) || 'sen', t = best(fav), d = b.fr - t, me = b.i < 0 && o.entry ? choice(b.fr, o.entry) : null, q = r(), f = r(), h = r();
      var su = sup(b), pq = p + (su ? K.SQ : 0) - (d > 0 && a[t - 1] !== b && sup(a[t - 1]) ? K.SQ : 0);
      var go = b.fr > 1 && d > 0 && q < Math.max(0, K.A0 + K.A1 * pq) * (d > 1 ? K.AF : 1) * (K.GAIN ? Math.max(0, 1 - K.W[b.fr] / K.W[Math.max(2, t)]) : 1) && (d <= K.NEAR + (su ? 1 : 0) || p >= K.PF && f < K.FAR);
      if (b.i < 0 && !b.auto) go = false; if (o.want && o.want[b.fr - 1]) { t = o.want[b.fr - 1]; go = t < b.fr; }
      if (me) { t = me.c; go = t < b.fr; }   // 出走表で選んだとき（98回目）
      b.lu = { p: p, mine: !!me, k3: b.i >= 0 && fav === 'makuri' && r() < K.K3 * p, fav: fav, want: go || me ? t : b.fr, pos: me ? me.f : 'auto', hold: b.fr === 1 || !!me || h < K.H0 + K.H1 * p, done: false, rush: false };
    });
    if (w.me.lu.want > w.me.fr) { a.splice(a.indexOf(w.me), 1); a.splice(w.me.lu.want - 1, 0, w.me); }   // 引いてダッシュへ：内を譲って、スローの艇の外へ
    if (o.cmin && o.cmin.some(function (c) { return c > 1; })) { w.lu.line = a = placeMin(a, o.cmin); a.forEach(function (b, i) { if (b.lu.cm > 1) { b.lu.want = i + 1; b.lu.hold = true; } }); }   // 制限のある艇は、内を狙わない
    if (o.fixed) a.forEach(function (b, i) { b.lu.want = i + 1; b.lu.done = true; });   // 進入固定：どの艇もコースを変えない
    a.forEach(function (b, i) { b.lu.i0 = i; });
    put(w);
  }
  function rem(b) { return b.pt.P.sG - b.pt.s; }
  function put(w) {
    w.lu.line.forEach(function (b, i) { b.cN = i + 1; }); var n = nSlow(w);
    w.lu.line.forEach(function (b) { var s = b.cN <= n === b.cN <= 3 ? null : b.cN <= n; if (b.pt.set || b.co === b.cN && (b.sl == null ? null : b.sl) === s) return; b.co = b.cN; b.sl = s; b.pt.re(b); });
  }
  // 試作（回り終えた順）：外の艇 b は、内の艇 d がまだ向き直っていなければ、(1) d より先に向き直れて (2) 向き直るまで d と当たらない（中心の間 YD m 以上）と見たとき、d の内へ入る。押し出された艇も、守る気があれば同じ条件で取り返せる
  function early(w, b) { var P = b.pt.P; return P.tA - (w.t - w.sg.t0) - (P.sA - b.pt.s) / Math.max(5, b.S.u); }   // 着いてほしい時刻より何秒早く向き直れそうか
  function fight(w, b) {
    var L = w.lu, g = b.lu, i = L.line.indexOf(b), d, n = nSlow(w), to = g.hold ? Math.min(g.want, g.i0 + 1) : g.want;
    while (i > 0 && i + 1 > to) {
      d = L.line[i - 1]; if (d.lu.done) break;
      if (d.pt.man || b.pt.man ? rem(d) - rem(b) < K.GAP : !b.pt.cross(w, b, d, i, i <= n, i + 1 <= n)) break;
      L.line[i] = d; L.line[i - 1] = b; i--; g.won = true; d.lu.won = false; L.ev.push([b.fr, d.fr, 1, +rem(b).toFixed(0)]); put(w);
    }
  }
  // 艇 b の1コマ：急ぐかどうかと、門に来たときの割り込み。戻り値＝急ぐか（急ぐのは、争う相手との差が足りない間だけ。差がつけば、着く時刻に合わせた速さに戻る）
  function tick(w, b) {
    var L = w.lu, g = b.lu; if (!L || !g) return false;
    var i = L.line.indexOf(b), R = rem(b), k, d, go = false;
    // ダッシュの艇：早く向き直ると、大時計が動くまでに流されて前へ出る（微速は約2m/s）。それが WAY m を超えるなら、争うために急ぐのはやめる（よけた艇から離れる分は別）
    if (K.END) { if (R <= 0 && !g.done) fight(w, b); i = L.line.indexOf(b); }   // 試作：回り終えるまで、コースは仮。向き直ったら決まり（pit.js の fix）
    else if (!g.done && R <= 0) {
      while (i > 0 && i + 1 > g.want) { d = L.line[i - 1]; if (d.lu.done || rem(d) < K.GAP) { L.ev.push([b.fr, d.fr, 0]); break; } L.line[i] = d; L.line[i - 1] = b; i--; g.won = true; L.ev.push([b.fr, d.fr, 1]); }
      g.done = true; put(w);
    }
    if (g.done) { if (g.won) { if (slow(b)) go = true;   // 162回目：ダッシュの艇は、よけた艇より WAY m 先に出たら、もう急がない（急いだままだと待機位置に早く着きすぎ、大時計が動くまでに流されて、内のダッシュの艇より20〜30m前に出ていた）
      else for (k = i + 1; k < L.line.length; k++) if (rem(L.line[k]) < R + K.WAY) go = true; } }                                            // 前を横切った艇は、回り終えるまで急ぐ（ゆるめると、よけた艇に追いつかれて当たる）
    else if (K.END && R <= 0) { go = g.won && slow(b);
      if (!go) for (k = g.want - 1; k < i; k++) { d = L.line[k]; if (!d.lu.done && (slow(b) || !slow(d) && 2 * early(w, b) < K.WAY) && Math.abs(b.pt.lead(b, d)) < K.GAP + K.SEE) go = true; }
      if (!go && g.won) for (k = i + 1; k < L.line.length; k++) if (!L.line[k].lu.done && b.pt.lead(b, L.line[k]) < K.WAY) go = true; }   // 回り始めてから：まだ向き直っていない内の艇と、着くのが近い間だけ急ぐ
    else for (k = g.want - 1; k < i; k++) if (rem(L.line[k]) < R + K.GAP + K.SEE) go = true;   // 狙う艇：内の艇の前へ出るまで
    if (!go && (g.hold || g.won) && (!g.done || slow(b)) ) { var cp = K.END && R <= 0 && !slow(b) && 2 * early(w, b) >= K.WAY; for (k = i + 1; k < L.line.length; k++) { d = L.line[k]; if (cp && (d.pt.man || d.lu.done || b.pt.lead(b, d) > 0)) continue; if (d.lu.want < d.fr && rem(d) < R + K.SEE || d.pt.man && rem(d) < R) go = true; } }   // cp：ダッシュの守る艇は、早く着きすぎる間は急がない。ただし、狙う艇に先へ出られたら速さを合わせる
      // 手で動かしている艇は、前へ出られたら急ぐ（96回目）
    // 間に挟まれない：すぐ外のスローの艇（内を狙っていない艇）が先に出ていくなら、守る気がなくても合わせて出る。後ろに残ると両隣の引き波の中を走ることになる
    if (!go && K.SIDE && i < L.line.length - 1 && slow(b)) { d = L.line[i + 1]; if (slow(d) && d.lu.want >= i + 2 && !d.pt.man && rem(d) < R + K.SIDE) go = true; }
      // 守る艇：外から来る艇より先に。スローは150m見透し線に着くまで（着くまでは割り込まれる）
    // 譲る：外から来る艇と競って急ぐと、時計の80秒より早く向きが整い、その分ラインへ流れて起こしが浅くなる。その見込みが YA−YB×性格 m を切ったら守るのをやめる（1号艇と、出走表で自分のコースを選んだ艇は譲らない）
    if (go && g.hold && b.fr > 1 && !g.mine && !g.won && !g.done && g.want === b.fr && R < 60 && (!K.END || R > 0)) { var P = b.pt.P, te = P.tA - (w.t - w.sg.t0) - b.pt.eta(b); if (te > 0 && 100 - 2 * te < K.YA - K.YB * g.p) { g.hold = false; go = false; } }
    return go;
  }
  return { K: K, sup: sup, tacOf: tacOf, text: text, can: can, choice: choice, plan: plan, tick: tick };
})();
if (typeof module !== 'undefined') module.exports = LUP;
