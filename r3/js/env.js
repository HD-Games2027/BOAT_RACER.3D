// ===== 風と波（ENV） 60回目 =====
// 画面に依存しない単独のモジュール（node・Worker でも動く）。条件の決め方（風速・風向き・波高・安定板）は2D版（02 の makeCond・STB）と同じ。効き方は倍率ではなく力で計算する
//  条件 c = { ws 風速 [m/s], dir calm・tail・head・left・right（ホームを1マークへ走る艇から見て）, wave 波高 [cm], stab 安定板, ph 風の息のずれ [s]（レースごと） }
//  艇の状態 S に数字だけを付ける（先読み・反則の判定の写しにもそのまま入る）：eX・eZ 風が吹いていく速さ [m/s]（世界の座標）、eH 波高 [m]、eB 安定板、eT 風の時計 [s]、eN 1＝風の息なし。無風・波なしなら何も付けない＝前と同じ走り
//  ・風：艇と選手に当たる空気の力 ½ρCA・|V|V を、風があるときと無いときの差で足す（無風の空気抵抗は phys.js の抵抗に入っている）。追い風のホームは速く、同じ風がバックでは向かい風になる
//  ・波：吹送距離の短い水面なので波長は約1m。艇（2.9m）は波頭を渡るので、①波頭を叩く抵抗（波に向かうほど強い）②艇底が水から浮く分だけ横の踏ん張りが減る ③左右に揺さぶられる
//  ・安定板：波の影響が半分・横風の影響が6割になる代わりに、板の抵抗で最高速が落ちる（2D版の STB の値）
var ENV = (function () {
  var K = {
    RHO: 1.2, CX: 0.5, CY: 1.5,          // 空気の密度 [kg/m³]・抵抗係数×面積：前後・横 [m²]（前 1.3×0.4m＋伏せた選手、横 2.9×0.4m＋選手。仮定）
    CT: 0.7,                             // ターン中、選手が体を起こして立つ分の面積×係数（前後にも横にも足す）[m²]
    CU: 0.008,                           // 風が、艇底とフィンの深さ（0〜10cm）の水を流す速さ（風速の0.8%）。3%は水面の薄い膜の値で、波が運ぶ分も含む（Wu 1975）。対数の分布で深さ方向にならした値
    XA: 0.2, HA: 0.35,                   // 横風の力の中心：重心より前・上 [m]（仮定）
    G1: 0.12, G2: 0.08, T1: 7.3, T2: 3.1,// 風の息：強弱の幅（割合）・周期 [s]
    WR: 1.25, WD: 0.35,                  // 波の抵抗＝WR×波高×u²×(1＋WD×波に向かう向き) [N]。波高5cmで最高速が約1.3km/h落ちる（2D版と同じ大きさ）
    WG: 1.2,                             // 横の踏ん張りの減り：波高1mあたりの割合（5cmで6%）
    SF: 584, SX0: 1.79, SX1: -0.46, SR: -1.25,   // うねりの坂：押される力 m·g·0.7 の半分 [N]（傾き1あたり、1点分）・艇首寄りと艇尾寄りの点 [m]・傾ける腕 [m]。どれも引き波（phys.js の wave）と同じ値
    HW0: 2.3, HW1: 0.54, HZ: 0.4,        // うねりでの上下：滑走する艇の上下の固有の速さ ＝HW0＋HW1×艇速 [rad/s]（Fridsma 1969 の模型試験で揺れが最大になる波長、艇長の約4倍から。速いほうは延長）・減衰比（仮定。attitude.js のばねと同じ）
    FD: 0.073, PD: 0.19,                 // フィンの深さ（hull.js の実寸）・ペラの直径 [m]（艇底がこれだけ水から離れると、完全に空中）
    WM: 900,                             // 揺さぶり：波高1mあたりのロールのモーメント [N·m]
    SW: 0.5, SC: 0.6, SD: 0.095,         // 安定板：波・横風の影響の倍率、板の抵抗 [N/(m/s)²]（最高速が約2km/h落ちる）
    SWS: 7, SWH: 8                       // 安定板を付ける風速 [m/s]・波高 [cm]（どちらか以上）
  };
  // 雨（122回目、ユーザーの希望）：強さの段階と1時間の雨量 mm。「強い雨」20〜30mm・「激しい雨」30〜50mm は気象庁の区分、その真ん中あたりの値。見え方だけに使う（rain_draw.js）。艇の走りには効かない
  var RAIN = [{ n: 'なし', mm: 0 }, { n: '小雨', mm: 2 }, { n: '雨', mm: 8 }, { n: '強い雨', mm: 25 }, { n: '激しい雨', mm: 45 }];
  // 冬の雪（145回目、ユーザーの希望）：開催の月が12・1・2月なら、雨の段階をそのまま雪として見せる。mm は1時間に降る量（水に直した値）で、降雪量 cm/h とほぼ同じ数になる（新雪の密度を約100kg/m³とみて）
  // 「弱い雪」1cm/h 未満・「強い雪」3cm/h 以上は気象庁の用語。いちばん上の段の名前と、量の値は仮。月が渡されなければ雨のまま
  var SNOW = [{ n: 'なし', mm: 0 }, { n: '弱い雪', mm: 0.5 }, { n: '雪', mm: 2 }, { n: '強い雪', mm: 4 }, { n: 'とても強い雪', mm: 6 }];
  function winter(m) { return m === 12 || m === 1 || m === 2; }
  function falls(m) { return winter(m) ? SNOW : RAIN; }
  // 雨の抽選：雨の日の割合は2D版の天候と同じ（風5m以上は1/3、ほかは1/4）。雨の日の強さは 小雨50・雨30・強い雨15・激しい雨5%（仮）
  function drawRain(rnd, ws) { if (rnd() >= (ws >= 5 ? 1 / 3 : 1 / 4)) return 0; var r = rnd(); return r < 0.5 ? 1 : r < 0.8 ? 2 : r < 0.95 ? 3 : 4; }
  // 曇り（126回目）：2D版の天候と同じく、雨でない日は、風5m以上なら曇り、ほかは1/3が曇り。見え方だけに使う（sun_draw.js・rain_draw.js）
  function drawCloud(rnd, ws) { var r = rnd(); return ws >= 5 || r < 1 / 3 ? 1 : 0; }
  var DIR = { calm: '無風', tail: '追い風', head: '向かい風', left: '左横風', right: '右横風' };
  function cond(ws, dir, wave, rain) { ws = Math.max(0, ws); if (!ws) dir = 'calm'; wave = Math.max(0, wave); return { ws: dir === 'calm' ? 0 : ws, dir: dir, wave: wave, rain: rain || 0, cloud: 0, ph: 0, stab: ws >= K.SWS || wave >= K.SWH }; }
  // 風速から見込む波高 [cm]（乱数 r 0〜1 で −1〜+2cm）
  function waveOf(ws, r) { return Math.max(0, Math.round(ws * 1.1 + r * 3 - 1)); }
  // 抽選：0〜5mが90%（等確率）、6m 5%・7m 3%・8m 2%。向きは 追い風・向かい風 各1/3、左・右の横風 各1/6
  function draw(rnd) {
    var r = rnd(), ws = r < 0.9 ? Math.floor(r / 0.9 * 6) : r < 0.95 ? 6 : r < 0.98 ? 7 : 8, d = ['tail', 'head', 'head', 'tail', 'left', 'right'][Math.min(5, Math.floor(rnd() * 6))];
    var c = cond(ws, d, waveOf(ws, rnd())); c.ph = rnd() * 100; c.rain = drawRain(rnd, ws); c.cloud = c.rain ? 0 : drawCloud(rnd, ws); return c;
  }
  function apply(S, c, t) {
    if (!c || !c.ws && !c.wave && !(c.sw && c.sw.h)) return S; var sc = c.stab ? K.SC : 1;
    S.eX = c.dir === 'tail' ? c.ws : c.dir === 'head' ? -c.ws : 0; S.eZ = c.dir === 'left' ? c.ws * sc : c.dir === 'right' ? -c.ws * sc : 0;   // ホームで1マーク（+x）へ走る艇の左は −z
    // うねり c.sw＝{ h 有義波高 [cm], T 周期 [s], a 角度 [°] }。周期の少し違う2つの波の和（大きい波が群れで来る）。1つの振幅＝波高/4
    if (c.sw && c.sw.h) { var b = c.sw.a * Math.PI / 180; S.wA = c.sw.h / 400; S.wW = 2 * Math.PI / c.sw.T; S.wP = Math.cos(b); S.wQ = Math.sin(b); S.hz = 0; S.hv = 0; }
    S.eH = c.wave / 100 * (c.stab ? K.SW : 1); S.eB = c.stab ? 1 : 0; S.eT = (t || 0) + (c.ph || 0); S.eN = 0; return S;
  }
  function grip(s) { return Math.max(0.6, 1 - K.WG * s.eH * (s.mW || 1) * (s.tl > 0.5 ? 1 + 0.25 * (s.tl - 0.5) : 1)); }   // 62回目：チルトを0°より跳ねるほど波に弱い（2D版と同じ割合）
  var o = { fx: 0, fy: 0, mz: 0, mx: 0 };
  // 艇に足す力（艇の座標。fy は左＋、mx は右舷が沈む向き＋）
  function force(s) {
    var c = Math.cos(s.psi), n = Math.sin(s.psi), t = s.eT, g = s.eN ? 1 : 1 + K.G1 * Math.sin(6.283 * t / K.T1 + 1) + K.G2 * Math.sin(6.283 * t / K.T2 + 2);
    var wf = (s.eX * c - s.eZ * n) * g, wl = (-s.eX * n - s.eZ * c) * g, u = s.u, v = s.v, au = u - wf, av = v - wl, q = 0.5 * K.RHO;   // 風の前・左の成分、艇から見た空気に対する速さ
    var V = Math.hypot(au, av), V0 = Math.hypot(u, v), up = K.CT * Math.min(1, Math.abs(s.r) / 0.6); o.fx = -q * (K.CX + up) * (V * au - V0 * u); o.fy = -q * (K.CY + up) * (V * av - V0 * v);
    o.mz = K.XA * o.fy; o.mx = -K.HA * o.fy;
    var W = Math.hypot(s.eX, s.eZ), to = W > 0 ? -(s.eX * c - s.eZ * n) / W : 0, mW = s.mW || 1, pl = Math.min(1, Math.max(0, u) / 12);
    o.fx -= K.WR * s.eH * mW * (1 + K.WD * to) * u * Math.abs(u) + (s.eB ? K.SD * u * Math.abs(u) : 0);
    // うねりの坂を下る向きに押される
    if (s.wA) for (var i = 0; i < 2; i++) { var xb = i ? K.SX1 : K.SX0, hx = s.wP * c - s.wQ * n, hy = -s.wP * n - s.wQ * c, F = -K.SF * swell(s, s.x + xb * c, s.z - xb * n, t).d; o.fx += F * hx; o.fy += F * hy; o.mz += xb * F * hy; o.mx += K.SR * F * hy; }
    // 揺さぶり：出会う波の群れ（艇ごとに位置が違うので、別々に揺れる）
    var a = 1.9 * s.x + 1.3 * s.z, b = 0.83 * s.x - 1.7 * s.z; o.mx += K.WM * s.eH * pl * (0.6 * Math.sin(a * 0.5 + 2.1 * t) + 0.4 * Math.sin(b * 0.7 + 3.3 * t));
    return o;
  }
  // 場のうねり：o＝{ a 角度, T 周期, p [[波高cm, 割合]…] }。r は 0〜1 の乱数
  function sea(c, o, r) { if (!o) return c; var h = 0, i; for (i = 0; i < o.p.length; i++) { h = o.p[i][0]; if ((r -= o.p[i][1]) < 0) break; } if (!h) return c; c = c || cond(0, 'calm', 0); c.sw = { h: h, T: o.T, a: o.a }; return c; }
  // うねりの水面：高さ h [m]・進む向きの傾き d・その場所の水面の上下の速さ v [m/s]。s は艇の状態（wA・wW・wP・wQ）
  var sq = { h: 0, d: 0, v: 0 };
  function swell(s, x, z, t) {
    var r = s.wP * x + s.wQ * z, w = s.wW, k = w * w / 9.81, a = k * r - w * t, w2 = w * 1.13, k2 = w2 * w2 / 9.81, b = k2 * r - w2 * t + 1, A = s.wA;
    sq.h = A * (Math.cos(a) + Math.cos(b)); sq.d = -A * (k * Math.sin(a) + k2 * Math.sin(b)); sq.v = A * (w * Math.sin(a) + w2 * Math.sin(b)); return sq;
  }
  // うねりの上を走る艇の上下（ばね＝艇底の揚力、ダンパー＝水を押しのける力）。水面に付いていけないと艇底が浮き、踏ん張り・推力が抜ける。波を越えるたびに失うエネルギーが抵抗になる
  //  返り値：g 艇底の沈み（ふだん＝1、0＝離れた）・f フィンの水に入っている割合・p ペラの水に入っている割合・r 抵抗 [N／kg]
  var hv = { g: 1, f: 1, p: 1, r: 0 };
  function heave(s, dt) {
    var c = Math.cos(s.psi), n = Math.sin(s.psi), V = Math.max(0, s.u), q = swell(s, s.x, s.z, s.eT), sv = q.v + q.d * (s.wP * (s.u * c - s.v * n) + s.wQ * (-s.u * n - s.v * c));
    var w = K.HW0 + K.HW1 * V, h0 = 9.81 / (w * w), im = h0 + q.h - s.hz, rv = sv - s.hv, dm = im > 0 ? 2 * K.HZ * w * rv : 0, N = Math.max(0, im > 0 ? im / h0 * 9.81 + dm : 0);
    s.hv += (N - 9.81) * dt; s.hz += s.hv * dt; hv.g = Math.max(0, Math.min(1.6, im / h0)); hv.f = Math.max(0, Math.min(1, 1 + im / K.FD)); hv.p = Math.max(0, Math.min(1, 1 + im / K.PD));
    hv.r = im > 0 ? dm * rv / Math.max(5, V) : 0; s.hN = N / 9.81; s.hi = im; return hv;
  }
  function text(c, m) {   // m 開催の月（なくてもよい）
    return !c ? '無風・波なし' : (c.ws ? DIR[c.dir] + ' ' + c.ws + 'm' : '無風') + (c.ws || c.wave ? '・波 ' + c.wave + 'cm' : '・波なし') + (c.sw ? '・うねり ' + c.sw.h + 'cm' : '') + (c.rain ? '・' + falls(m)[c.rain].n : c.cloud ? '・曇り' : '') + (c.stab ? '・安定板' : ''); }
  return { K: K, DIR: DIR, RAIN: RAIN, winter: winter, falls: falls, drawRain: drawRain, drawCloud: drawCloud, cond: cond, waveOf: waveOf, draw: draw, apply: apply, grip: grip, force: force, sea: sea, swell: swell, heave: heave, text: text };
})();
if (typeof module !== 'undefined') module.exports = ENV;
