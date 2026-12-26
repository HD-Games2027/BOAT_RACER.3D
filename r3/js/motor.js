// ===== 機力（MOT）：モーター3項目（出足・伸び・パワー）を、物理の値に直す（47回目） =====
// 画面に依存しない単独のモジュール（node・Worker でも動く）。値の作り方と意味は2D版（05_derived.js・08a_career_core.js）と同じ：0〜100、平均50・ばらつき18
//  ・出足 burst：低〜中速の推力の倍率（時速45km以下で全部、75km以上で0、間は直線）。レバーを絞っている待機中は差が出ない
//  ・伸び start：最高速。平均の艇が phys.js の vTop（80km/h）、1点で0.03km/h（ばらつき1つ分で±0.54km/h。58回目）。その速さで抵抗とつり合う推力の倍率に直す
//  ・パワー power：引き波で推力が落ちる・ペラが空気を噛む・波頭に当たる損の倍率（強いほど小さい）
// 物理へは艇の状態 S の数字3つ（mB・mN・mW）で渡す。先読み・不良航法の判定などは S の写しを走らせるので、そのまま機力ごと写る
var MOT = (function () {
  var rq = typeof module !== 'undefined' && typeof require !== 'undefined' ? require : null, _PH = rq ? rq('./phys.js') : PH;
  var KEYS = ['burst', 'start', 'power'], NAME = { burst: '出足', start: '伸び', power: 'パワー' };
  var K = {
    AVG: 50, SD: 18, MIN: 5, MAX: 95,   // 値の作り方（2D版の genMotor）
    B_SD: 0.05,                         // 出足：ばらつき1つ分で変わる低速の推力の割合。2D版の加速の差をそのまま移すと0.15だが、上位12%の機の2連対率が66%・下位12%が7%になり、
                                        //  1着が98秒台（出力低減モーターの最高記録は105.0秒）まで出た。実際のモーターの2連対率（おおむね20〜50%台）に合わせて下げた
    B_LO: 26,                           // 出足がこれより低くても、ここで下げ止まり（2D版と同じ）
    N_KMH: 0.03,                        // 伸び1点あたりの最高速 [km/h]。58回目：0.06→0.03。SG5大会（2024〜2026年・延べ260人）の前検タイムから出した速さのばらつきは±0.58km/h（同じ選手の中だけなら±0.51）で、
                                        //  体重差・測定の誤差も入っているので、モーターの差はこれより小さい。前の±1.1（2D版：74.5〜80.5 の幅）は実際の約2倍だった
    W_K: 0.0105, W0: 0.6, W1: 1.3       // パワー1点あたりの波の損の変わり方と、その下限・上限（2D版の wakeRes）
  };
  var clamp = (rq ? rq('./util.js') : UTL).clamp;
  var rng = (rq ? rq('./util.js') : UTL).rng;
  // モーター1機を作る。r＝乱数（0〜1を返す関数）
  function gen(r) {
    function g() { var z = Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r()); return clamp(Math.round(K.AVG + z * K.SD), K.MIN, K.MAX); }
    return { burst: g(), start: g(), power: g() };
  }
  // 号機 no のモーター。seed（場・年にあたる番号）が同じなら、いつも同じ性能
  function byNo(seed, no) { var m = gen(rng(seed * 7907 + no * 104729)); m.no = no; return m; }
  function vTop(m) { return _PH.P.vTop + (m.start - K.AVG) * K.N_KMH / 3.6; }   // 平水の最高速 [m/s]
  // 艇の状態 S に機力を付ける（m が null なら平均の艇＝機力なしと同じ）
  function fit(S, m) {
    if (!m) { S.mB = S.mN = S.mW = 1; return S; }
    S.mB = 1 + K.B_SD * (Math.max(m.burst, K.B_LO) - K.AVG) / K.SD;
    S.mN = _PH.needAt(vTop(m)) / _PH.needAt(_PH.P.vTop);
    S.mW = clamp(1 - K.W_K * (m.power - K.AVG), K.W0, K.W1);
    return S;
  }
  return { K: K, KEYS: KEYS, NAME: NAME, rng: rng, gen: gen, byNo: byNo, vTop: vTop, fit: fit };
})();
if (typeof module !== 'undefined') module.exports = MOT;
