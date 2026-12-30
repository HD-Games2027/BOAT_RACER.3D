var PH = (function () {
  var _H = typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./hull.js') : HULL, _B = typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./body.js') : BODY, _E = typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./env.js') : ENV;   // 39回目：艇底の形（V字の丸い艇底・フィン）から出る量
  // 63回目：レースタイムを実際に合わせた。前は1着の平均104秒で、出力低減モーター（2014年12月〜）の最高記録1分45秒0より速かった（それまでの目安「約102秒」は旧モーターの記録）
  //  ・直線は遅すぎた（150m 7.16秒。実際は平均6.82秒）→ vTop。加速は、公式の目安「100m手前を残り6秒」に近づけた → etaP（100m 7.01→6.65秒）
  //  ・ターンは小さく速く回りすぎていた（横G 約2.0→1.3）→ kf・kr・sideK・khU・dig*・kfd・kV・digLat を、1艇の周回（1周 約36.6秒）・出口の速さの目安・戦法の差に合うよう合わせ直した
  // 78回目：もう一度レースタイムを実際に合わせた。前は1着の平均106.4秒で、2025年の公式成績（6人ともA1級・静水面の432レース）の109.13秒より約2.8秒速かった
  //  ・直線は展示タイムとほぼ同じ（公式の計測区間で 150m 6.87秒と6.79秒）。速すぎたのはターンだけ（1回あたり約0.4秒）
  //  ・原因：フィンが実物より前にあり（艇尾から130cm。実物は72cm＝重心のほぼ真下）、艇首を内へ引き込む力が出ていた → hull.js を実物の寸法に直した
  //  ・フィンの値と合わせてあった、資料のない係数（kr・kf・stallDeg・kfd・khU・xh・xs・sideK・dig*）は、①小さな舵（4・8・15°）の回頭は前と同じ ②舵いっぱいで緩めても止まらない ③1周の時間・出口の速さが実際に近い、の3つで決め直した（検証/fit.js）
  var P = {
    MOTOR_MAX_DEG: 35,   // モーターの最大振れ角（変えるのはここだけ）
    LIN_DEG: 30,
    MOTOR_RATE: 60,      // モーターが首を振る最大の速さ [°/s]（ワイヤーとモーターの重さ）
    motorTau: 0.08,      // ワイヤーのたわみの遅れ [s]         // スティックがハンドルと1:1で動く範囲（これより外で大きく切れる）
    m: 170,              // 艇＋モーター＋選手 [kg]
    I: 114,              // 慣性モーメント [kg·m²]（7回目：部品から計算。艇体70kg・モーター47kg・選手53kg）
    myK: 1.8,            // 横向きの付加質量（横に動かすと周りの水も動く）
    iK: 4.43,            // 【22・23回目で変更】 回頭の付加慣性
    // 22回目：切ってから進む向きが変わるまでの遅れ（艇首が先に向き、艇は横へ滑りながら遅れて曲がる）。目標＝艇首10°まで約0.5秒・進む向き10°まで約0.7秒・横滑り10〜15°・切った瞬間の横G 1.6以下
    //  下の kf・khU・xs・kr・iK・dig* なども一緒に合わせ直した（18回目の旋回半径と出口速度は保つ）
    myP: 1.1,            // 滑走中の横の付加質量（浮いて走ると動かす水が少ない。遅いときは myK、前速12m/sで myP）
    latL: 1.57,           // 艇底と縁の横の力が育つまでに進む距離 [m]（艇の長さの半分。21m/sで0.07秒、遅いほど長い）
    legL: 0.241,           // モーターの脚の横の力が育つまでに進む距離 [m]（脚の幅くらい）
    hullC: 0.79,         // 重心から艇体中央までの距離（前が+）[m]。重心は艇尾から0.71m（7回目：見た目の位置合わせ用）
    lm: 0.95,            // 重心〜モーターの脚（推力・脚の作用点）[m]（7回目：重心が艇尾から0.71m、脚は艇尾の0.24m後ろ）
    // 23回目：推力をモーターの出力から計算する（公式：31PS＝23.5kW）。前は速さでほとんど落ちない1370Nで、76km/hで36馬力ぶんになっていた
    pkW: 23.5,           // モーターの最高出力 [kW]
    etaP: 0.85,          // 【63回目：0.75→】 ペラの損（翼の抵抗・空気の噛み）を引いた割合（仮定）
    propD: 0.19,         // ペラの直径 [m]（仮定）
    pLow: 0.6, pU: 21.1, // 止まっているときに出せる出力の割合と、いっぱいになる速さ [m/s]（ペラのピッチが固定なので、遅いと回転が上がりきらない。仮定）。36回目f：18→21.1（最高速まで回転が上がり続ける＝伸び）
    vTop: 22.2,          // 【63回目：21.1→】 平水の最高速 [m/s]（80km/h。展示タイムの全国平均 150m 6.82秒＝79km/h に合わせた）。抵抗 cq はここでつり合うように決める
    capU: 10,            // 33回目m：引き波で推力が落ちる割合は、この前速 [m/s] 以下では速さに比例して小さくする（波に当たる抵抗も、ペラが空気を噛むのも、速いほど強い。前は止まりかけでも満額で、滑走に乗れなかった）。0 で前の動き
    capN: 2.7,           // 引き波の強度で推力を落とす指数（推力が速さで落ちるので、cap の2乗では足りない。行き着く速さがちょうど cap 倍になる値）
    cl: 5, cq: 1.58,     // 前後の抵抗 cl·u + cq·u²（cq は読み込み時に vTop でつり合う値を計算して入れる。23回目：2.6→約1.58）
    hump: 520, humpU: 6, humpW: 3.2, // 滑走に入る前の抵抗の山
    // 36回目f：滑走中の抵抗の形。速いほど艇が浮いて濡れる面積が減るので、抵抗は速さの2乗ほどは増えない（1乗の分を足し、cq を下げる）。滑走に入る前（排水量航走）には効かせない
    clP: 25, clPU: 10, clPW: 2, // 足す1乗の係数 [N·s/m]・効き始めの中心の速さ [m/s]・なだらかさ [m/s]
    wkCq: 1.583,         // 引き波の強さを決める抵抗の2乗の係数（36回目e3までの cq のまま。波を作る抵抗の形は変えない）
    // 39回目：艇底の形（hull.js）を入れたので、旋回（レバー4通り×速さ2通り）が38回目と重なるように khU・sideK・xh・xs・dig*・kf・kr・kfd・kV を合わせ直した
    kf: 3.231,             // 【163回目：3.552→】 【78回目：3.6→】 【63回目：3.482→】 【54回目：4.257→】 【22・23回目で変更】 脚の揚力係数（7回目：3.5→8.5 重心〜脚が1.55→0.95mに縮んだので脚の効きで回す）
    stallDeg: 11.99,        // 【163回目：11.85→】 【78回目：14→】 脚の失速角
    kh1: 18, kh2: 18,    // 艇体の横の抵抗（遅いときは艇が沈んで強くなる：7回目）
    xh: 0.4743,            // 【163回目：0.4901→】 【78回目：0.604→】 【54回目：0.4793→】 【22・23回目で変更】 横の抵抗の中心（重心より前が+）[m]（7回目：艇体の同じ場所＝艇体中央の0.3m後ろ）
    xs: 0.03058,             // 【163回目：0.01965→】 【78回目：0.01572→】 【54回目：0.1078→】 【22・23回目で変更】 サイドの力の中心（重心より前が+）[m]（7回目：外側の縁、重心の0.12m後ろ）
    xhLow: 0.0,          // 遅いとき（排水量航走）に艇首の反りが水に入って中心が前へ出る量 [m]
    khU: 4.077,              // 【163回目：4.021→】 【78回目：2.616→】 【63回目：5.934→】 【54回目：3.688→】 【22・23回目で変更】 速いほど強くなる横の抵抗（16回目：13→16）
    vSat: 100,           // 横の抵抗が頭打ちになる横速 [m/s]（100＝頭打ちなし）
    xhMax: 1.9,          // 18回目：横の抵抗の中心が前へ出る上限 [m]（艇首の少し手前。重心から艇首まで2.29m）
    kr: 742.7,             // 【163回目：825.1→】 【78回目：955.84→】 【63回目：522.8→】 【54回目：614.6→】 【53回目で変更：630.4→614.6】ターン能力80の選手が後ろへ乗ったときの値。前後の体重移動の遅れの分を合わせ直した。 回頭の減衰（7回目：300→800、17回目：800→200、18回目：200→230＝上手い選手の全速ターンR20m）
    krL: 1000,              // 遅いときの回頭の減衰 [N·m·s]（17回目）
    thrTau: 0.22,        // レバー→推力の遅れ [s]
    sideK: 5.284,          // 【163回目：4.483→】 【78回目：3.247→】 【63回目：6.911→】 【54回目：6.661→】 【22・23回目で変更】 サイドの強さ（16回目：8→7。量は傾きで決まる。中心は xs）
    // レバーを落とすと艇首が沈んで水をつかむ（dig 0〜1）
    digS: 0.3,            // 【66回目・新設】 レバーをこれ以上抜いたとき、艇首の沈み dig が前と同じになる。それより浅いとなめらかに0へ（滑走中の艇の浮き方は速さで決まり、推力が数%減っても沈まない。前は1割緩めると80→58km/hまで落ちた）。0＝前の動き
    digTau: 0.286,        // 【22・23回目で変更】 沈むまでの遅れ [s]（18回目：0.25→0.15）
    digLat: 3.277,              // 【163回目：4.694→】 【78回目：5.206→】 【63回目：4.412→】 【54回目：7→】 44回目：63.74→7。滑走中に水に触れる側面は約0.035m²、艇首まで沈むと約0.35m²＝横の抵抗が増えるのは10倍くらいまで。前は64倍で、レバーを2割抜くだけで半径8.6m・2.7Gで回れ、1着の平均が日本記録並みだった（実際のレースは1分46〜50秒）。前の経緯： 沈んだときの横の抵抗の増え方（倍率に足す。18回目：4.5→22＝艇首が沈むと前の艇底が大きく水に入る）
    digXh: 1.402,          // 【163回目：1.289→】 【78回目：1.328→】 【63回目：2.023→】 【54回目：2.712→】 【22・23回目で変更】 沈んだときに艇底の横の抵抗の中心が前へ出る量 [m]（18回目：1.2→2.4。上限 xhMax）
    digC0: 1.0,             // 【170回目（の決定 2026-12-29「レバーを緩めたときは曲がりながらも緩める」）：8.204→】 【163回目：8.339→】 155回目（比べるための試作）：まっすぐ走りながら緩めたときの、艇首が沈む抵抗。digCq と同じ＝今まで、1.0＝ゆるめる（設定「操作」の「レバーを緩めたとき」が書き換える。全艇に同じ）
    digB: 6,                // digCq がいっぱい効く、艇首の横すべり角 [°]（digC0 が小さいときだけ意味がある）
    digCq: 3.0,              // 【170回目：8.204→。「曲がりながらもゆるめる」を標準に】 【163回目：8.339→】 【78回目：13.653→】 【63回目：5.074→】 【54回目：5.067→】 【22・23回目で変更】 沈んだときの前後の抵抗の増え方（cq に足す。18回目：3→6）
    digKf: 0.0007,          // 【22・23回目で変更】 沈んだときの脚の効きの増え方
    // 32回目：横向きに滑っているとき（接触・スピンのあと）。横滑り角が slA°を超えると効き始め、slB°でいっぱい。普通のターンの横滑りは最大約17°なので変わらない
    slA: 22, slB: 38,
    slK: 0.9,            // 艇首が沈んだときの横の抵抗の増え方（digLat）をこの割合だけ減らす。真横では艇首で水をつかめず、側面で水を押すだけ（上限の目安 ½ρCAv²＝喫水0.12m×長さ2.9mで約5kN@20km/h。前は約17kN）
    // 47回目：機力（motor.js が艇の状態に付ける mB 低速・mN 高速の推力の倍率、mW 波の損の倍率）。速さで mB から mN へ移す（2D版の accLaw と同じ考え）
    motV0: 12.5, motV1: 20.7,   // mB だけの速さ・mN だけの速さ [m/s]（45・75km/h）
    motL0: 0.1, motL1: 0.4,     // レバーがこれ以下なら機力の差なし／これ以上で全部（微速は選手がレバーで速さを合わせる）
    // 引き波（並走：2026-12-09）
    wvK: 0.7,            // 水面の傾きで押される力の効き（m·g·傾き に掛ける。波長が艇と同じくらいなので1より小さい）
    wvBow: 1.0,          // 波を拾う点：艇体中央からの前（艇首寄り）[m]
    wvStern: -1.25,      // 同じく後ろ（ペラの近く）[m]
    wvVentT: 0.25,       // 【63回目：0.35→】 艇尾が波に乗る・泡の中でペラが空気を噛む → 推力が減る割合（14回目：0.55→0.35）
    wvVentU: 12,         // 14回目：空気を噛む量は前速に比例（この速さ[m/s]以上でいっぱい）。遅いと艇尾が水から出ないので噛まない
    wvVentF: 0.3,        // 【63回目：0.5→】 同じく脚の効きが減る割合
    // 15回目：空気を噛む量のならし。噛むのは一瞬（ペラが水面を割った瞬間）、抜けるのは遅い（ペラの周りの泡が流れ去り、水が戻るまで）
    wvVentAtk: 0.03,     // 噛み始めの遅れ [s]
    wvVentRel: 0.3,      // 抜けるまでの遅れ [s]（ペラ約100回転/s・泡が後ろへ流れ去るまで数十回転）
    // 33回目o：切りすぎ（脚に当たる水の角度＝迎え角が大きすぎる）で、脚の裏の空洞に水面から空気が入り、ペラも空気を噛む。推力は wvVentT、脚の効きは svF の割合で抜ける
    //  失速角を少し超えても、空気が通り始めるまでは持ちこたえる（svA）。いったん入ると、角度を失速角より小さく（svR）戻すまで抜けきらない。遅いと水面がへこまず空気が届かない
    svA: 20, svB: 28,    // 噛み始める迎え角と、いっぱいになる迎え角 [°]（仮定）
    svR: 14,             // ここまで戻すと空気が抜け始める迎え角 [°]（脚の失速角）
    //  52回目：艇の状態の vA [°] を svA・svB に足す（ターン能力。skill.js）。回頭の減衰 kr は、前後の体重移動で変わる（53回目：body.js）
    svU0: 5, svU1: 12,   // 噛まない速さ／いっぱいに噛む速さ [m/s]（脚の水深約0.2mのフルード数 約3.5 から）
    svF: 0.1,            // いっぱいに噛んだときに脚の効きが減る割合（失速の分は揚力曲線に入っているので、引き波の wvVentF より小さく）
    svAtk: 0.25,         // 空気が回るまでの遅れ [s]
    // 39回目：艇底の形（hull.js）の効き。どれも 0 で平らな艇底・フィンなし（38回目まで）
    finSt: 22,           // フィンの失速角 [°]（縦横比1.3の低い板なので、脚の14°より粘る。仮定）
    finH: 0.34,          // 重心〜フィンの横の力の高さ [m]
    wvLift: 0.25,         // 【63回目：0.4→】 艇が波に持ち上げられて艇底の横の抵抗が減る割合
    wvLiftH: 0.2,        // それがいっぱいになる波の高さ（山・谷）[m]
    wvVentH0: 0.02, wvVentH1: 0.08,   // 38回目：空気を噛む波の高さ。H0 m 以下では噛まず、H1 m でいっぱい（ペラの沈みに比べて艇尾の水面の上下が大きいときだけ）
    wvVentH: 0.6,        // 空気を噛む量がいっぱいになる、艇尾の水面の上下の速さ [m/s]
    wvSlamH: 0.8,        // 艇首が波頭に当たる抵抗がいっぱいになる、艇首の水面の上がる速さ [m/s]
    wvSlam: 1.2,         // 艇首が波頭に当たったときの抵抗（·u²）
    // 12回目：引き波の強度マップ（wakemap.js）。強度 I（0〜1）のエリアでは最高速度を (1−wvCap·I) 倍にする
    //  抵抗はおよそ u² なので、推力を p² 倍にすると行き着く速さがちょうど p 倍になる（ターン中・出口の加速も同じ割合で鈍る。速さを切り捨てないので急に減速しない）
    wvCap: 0.10,         // 【63回目：0.15→】 強度1（真後ろの泡・できたての高い波頭）で最高速度 90%（設定の「引き波の中の最高速度」で変わる）
    // 艇どうしの接触（艇体を前後3つの円で近似。艇体中央からの x・半径）
    hitC: [[-0.95, 0.66], [0.05, 0.66], [0.85, 0.48]],
    hitE: 0.35,          // 跳ね返り係数（木とFRPの艇体＋縁のゴム）
    hitMu: 0.25,         // こすれの摩擦
    hitZ: 0.08,          // 35回目：艇の縁（ゴム）の高さ・重心から上 [m]（艇底から縁 約0.38m、重心は艇底から約0.3m）。null で前のとおり艇底の高さで傾ける
    hcM: 0.065,          // 立ち乗りで上がる重心の高さ [m]：艇とモーター117kg（艇底から約0.2m）＋立った選手53kg（約0.8m）＝約0.39m。伏せているときは0.30m
    wvRoll: 1,           // 引き波の斜面で艇が傾く：戻す力は水平ではなく、水面の傾きに対して働く（1＝全部、0＝前のとおり）
    hitG: 0.3, rideH: 0.06, rideA: 0.15,   // 当たる所の高さ：艇底から重心 [m]・縁と艇底の重なりがこれより少ないと乗り上げ始める [m]・丸い艇底の傾き [rad]（チャイン0.1m／半幅0.68m）
    hitTrim: 0.07,       // 35回目：滑走中の艇首の上がり（約4°＝0.07rad。前後の位置1mで7cm高い）
    rcK: 0.05,           // 35回目c：ぶつかった瞬間に選手の体が艇の上で残る量 [m/(m/s)]（足腰が追いつくまで約0.1秒、その間の平均の遅れ＝dv×0.1/2）
    // rcT：ぶつかった瞬間から、選手が動き直すまでの反応の時間 [s]
    rcT: 0.2,
    rcMax: 0.65,         // そのずれの上限 [m]（艇の半幅。これ以上は落水の話）
    // ターンマーク（11回目）：水面での半径。つなぎ留めた空気入りの浮き（重さは艇よりずっと大きいとみなす＝動かない）
    mkR: 0.3,            // 29回目：自動運転が避ける半径 [m]＝帯の先端の丸み（barrier.js の HW）。見た目のマークは半径0.55m（scene.js）
    // 17回目：傾き（ロール）。滑走艇は旋回で内へ傾く（ヤマハ技報 TR30：旋回中の横力は滑走揚力の横の分が遠心力とつり合う）
    //  内へ傾くと艇を浮かせている揚力（≈重さ）が内を向き、その横の分 m·g·tanφ が曲がる力になる。選手は体を内へ入れて傾きを作る（モンキーターン）
    //  重さ・高さ・係数は仮定（公式の数字なし）。φ＋＝右舷が沈む
    Ix: 25,              // ロールの慣性モーメント [kg·m²]（艇体70kg×0.4²＋モーター47kg×0.15²＋選手53kg×0.5²）
    ixK: 1.3,            // ロールの付加慣性（周りの水）
    hH: 0.25,            // 重心〜艇底の横の力の作用点の高さ [m]（重心は艇底から約0.3m）。横の力は艇を外へ倒す向き
    hL: 0.30,            // 重心〜脚（ペラ）の横の力の作用点の高さ [m]。切り込みでは艇を内へ倒す
    hS: 0.25,            // 内の縁（サイド）の横の力の高さ [m]
    kV: 25.334,              // 【63回目：26→】 【54回目：69.90→】 【22・23回目で変更】 横滑りで内へ倒れるモーメント [N·m/(m/s)²]：外へ滑ると外側（流れが当たる側）の艇底の圧力が上がり、内へ倒す（kV·u·v）
    gm0: 3.5,            // 止まっているときの傾きの戻りやすさ GM [m]（平らで広い艇底・浮力が外へ動く）
    gmP: 1.5,            // 滑走中の GM [m]（接水するのは艇底の後ろの一部とサイドだけ）
    rollZ: 0.3,          // ロールの減衰比（艇底と縁が水を叩く）
    bkMax: 35,           // 揚力の横の分を数える傾きの上限 [°]
    bkD: 0.06062,           // 【163回目：0.0502→】 傾いて揚力が増えた分（W/cosφ − W）にかかる抵抗の割合（滑走の揚抗比 約6）
    phO: 20, sMin: 0.3,  // 54回目：外の腹が水から浮ききる内傾 [°]・そのとき残るサイド（内の角と艇底の分。仮定）
    armX: 0.6,           // 54回目：横滑りで揚力の中心が横へずれる上限 [m]（艇の半幅0.68mの少し内側）
    phS: 28,             // これより傾くと舷が水に入り急に戻る [°]
    // 108回目：転覆。phC＝舷の縁が水に沈みきる傾き [°]（縁の高さ0.38m／半幅0.68m）・phN＝そこから先の戻す力の減り方（仮定）・cpA＝転覆した艇の水の抵抗 CdA [m²]（仮定）
    phC: 29.2, phN: 3, cpA: 0.07,
    //  低い側へ滑ったとき縁が刺さる力：dg0 刺さり始める傾き [°]・dgC 板の抵抗係数・dgL 縁の長さ [m]・dgA 力の腕 [m]
    dg0: 20, dgC: 1.2, dgL: 2.5, dgA: 0.35,
    csK: 8,              // 舷が水に入ってからの戻りの強さ（GM の何倍か）
    ovK: 0.9,            // 傾きすぎ（phS を超えた分）の舷が水を押す抵抗（·u²·rad）
    sideU: 16,           // この前速 [m/s] 以下ではサイドの効きを速さに比例して薄くする（滑走に乗りきるまで）
    phB: 1,             // 【54回目：22.4→】 【22・23回目で変更】 選手が狙う内傾 [°]（横Gが約0.9G以上のとき。それ以下は横Gに比例）
    mr: 53,              // 選手の体重 [kg]
    yMax: 0.55,          // 選手の見かけの重さがかかる位置を横へ出せる量 [m]（立って体を内へ入れる・外の足で艇を蹴る。艇の半幅0.65m）
    yTau: 0.221,          // 【22・23回目で変更】 体重移動の遅れ [s]
    rdF: 2.5,            // 選手が傾きを合わせる速さ（閉ループの固有振動数 [Hz]）。腕の差はあとでここと yTau・yMax に入れる
    rdZ: 0.7,            // 同じく減衰比
  };
  var D = Math.PI / 180;
  function cl(a) { // 脚の揚力曲線（失速あり）
    var s = P.stallDeg * D, aa = Math.abs(a), sg = a < 0 ? -1 : 1;
    if (aa <= s) return a / s;
    var k = Math.min(1, (aa - s) / (20 * D));
    return sg * (1 - 0.45 * k);
  }
  function make() { return { sv: 0, fhL: 0, fsL: 0, Lg: 0, x: 0, z: 0, psi: 0, u: 0, v: 0, r: 0, thr: 0, du: 0, ay: 0, delta: 0, side: 0, dig: 0, vnt: 0, phi: 0, p: 0, yr: 0, xr: 0 }; }
  // 全開の推力 [N]（速さ u m/s）。運動量理論：出力×効率 ＝ T·(u＋√(u²＋2T/ρA))/2 を解く。0.25m/s ごとの表にしておき、間は直線で補う
  var tb = null, tbK = '';
  function solveT(u) {
    var W = P.pkW * 1000 * P.etaP * (P.pLow + (1 - P.pLow) * Math.min(1, u / P.pU)), rA = 1000 * Math.PI / 4 * P.propD * P.propD, lo = 0, hi = 6000;
    for (var i = 0; i < 40; i++) { var T = (lo + hi) / 2; if (T * (u + Math.sqrt(u * u + 2 * T / rA)) / 2 > W) hi = T; else lo = T; }
    return lo;
  }
  function thrust(u) {
    var k = P.pkW * 1e6 + P.etaP * 1e4 + P.propD * 100 + P.pLow + P.pU * 1e-3; if (k !== tbK) { tbK = k; tb = []; for (var i = 0; i <= 130; i++) tb.push(solveT(i * 0.25)); }
    var x = Math.max(0, Math.min(32, u)) * 4, j = Math.floor(x); return tb[j] + (tb[j + 1] - tb[j]) * (x - j);
  }
  // 平水の最高速 vTop でつり合う cq
  function clPlane(u) { return P.clP / (1 + Math.exp(-(Math.abs(u) - P.clPU) / P.clPW)); } // 滑走中に足す1乗の係数
  function needAt(v) { return ((P.cl + clPlane(v)) * v + P.cq * v * v + P.hump * Math.exp(-Math.pow((v - P.humpU) / P.humpW, 2))) / thrust(v); } // 速さ v を保つのに要る推力の倍率（1＝平均のモーターの全開）
  // 47回目：機力による推力の倍率（付いていない艇は1）
  function motF(s, u) {
    if (!s.mB) return 1; var w = Math.max(0, Math.min(1, (u - P.motV0) / (P.motV1 - P.motV0))), l = Math.max(0, Math.min(1, (s.thr - P.motL0) / (P.motL1 - P.motL0)));
    return 1 + (s.mB + (s.mN - s.mB) * w - 1) * l;
  }
  function cqFor(v) { return (thrust(v) - (P.cl + clPlane(v)) * v - P.hump * Math.exp(-Math.pow((v - P.humpU) / P.humpW, 2))) / (v * v); }
  P.cq = cqFor(P.vTop);
  // 32回目：横の付加質量の倍率。前は前向きの速さだけで決めていて、横を向いて速く滑る艇と、艇どうしの接触では「遅い艇」の1.8倍になっていた
  function myF(v) { return P.myK + (P.myP - P.myK) * Math.min(1, v / 12); }
  function myOf(s) { return P.slK > 0 ? myF(Math.hypot(s.u, s.v)) : P.myK; }   // 接触の計算用
  function vaOf(s) { return (s.vA || 0) - (s.tl ? _B.K.TV * s.tl : 0); }   // 空気を噛み始める角の差 [°]：ターン能力と、62回目：チルト
  // 33回目o：切りすぎでペラが空気を噛む量 0〜1
  function selfVent(s, u, vs, d, dt) {
    if (!(P.svB > P.svA)) return 0;
    var a = Math.abs(Math.atan2(vs, Math.max(Math.abs(u), 0.01)) + d) / D, sv = s.sv || 0, vA = vaOf(s), x = Math.max(0, Math.min(1, (a - P.svA - vA) / (P.svB - P.svA)));
    var fu = Math.max(0, Math.min(1, (u - P.svU0) / (P.svU1 - P.svU0))), want = x * x * (3 - 2 * x) * fu;
    if (want > sv) return sv + (want - sv) * Math.min(1, dt / P.svAtk);
    var rel = Math.max(1 - fu, Math.max(0, Math.min(1, (P.svA + vA - a) / (P.svA - P.svR)))); // 角度を戻すほど早く抜ける（svR でいっぱいの速さ）
    return Math.max(want, sv - sv * rel * Math.min(1, dt / P.wvVentRel));
  }
  // 選手の舵の止め方：脚の迎え角が aMax°を超えないところまで舵を戻す（切る向きは変えない）
  function holdCut(s, delta, aMax) {
    if (s.u < P.svU0 || !aMax) return delta;
    var f = Math.atan2(s.v - s.r * P.lm, Math.max(Math.abs(s.u), 0.01)), g = Math.sign(delta), lim = Math.max(0, aMax * D - g * f);
    return g * Math.min(Math.abs(delta), lim);
  }
  // inp: { thr: 0..1, delta: rad }
  // 転覆した艇：推力も舵もなく、裏返ったまま水の抵抗で止まる（½ρ·CdA·速さ²。CdA は仮定）
  function capStep(s, dt) {
    var q = Math.hypot(s.u, s.v), k = Math.max(0, 1 - (500 * P.cpA * q / P.m + 0.15) * dt), a = Math.PI * s.cap;
    s.u *= k; s.v *= k; s.r *= Math.max(0, 1 - 1.5 * dt); s.psi += s.r * dt;
    s.p = 3 * (a - s.phi); s.phi += s.p * dt; s.thr = s.delta = s.du = s.ay = s.dv = s.side = s.sv = s.wvVent = s.wvLift = s.dig = 0; s.wvCapNow = 1;   // 残りの半回転は、見た目のためになめらかに
    var c = Math.cos(s.psi), sn = Math.sin(s.psi); s.x += (s.u * c - s.v * sn) * dt; s.z += (-s.u * sn - s.v * c) * dt; if (s.cX) s.x += s.cX * dt; return s;   // 川の流れには、転覆した艇も運ばれる
  }
  function step(s, inp, dt) {
    if (s.cap) return capStep(s, dt);
    s.thr += (inp.thr - s.thr) * Math.min(1, dt / P.thrTau);
    // モーターは指どおりにはすぐ向かない：ワイヤーのたわみ＋首振りの速さの上限
    var want = s.delta + (inp.delta - s.delta) * Math.min(1, dt / P.motorTau);
    var mx = P.MOTOR_RATE * D * dt;
    s.delta += Math.max(-mx, Math.min(mx, want - s.delta));
    var u = s.u, v = s.v, r = s.r, d = s.delta;
    var uu = Math.max(Math.abs(u), 0.01);
    // 32回目：横滑りの大きさ sl（0〜1）と、滑走しているかを判定する速さ uP（横向きなら前向きの速さではなく全体の速さで見る）
    var Vt = Math.hypot(u, v), sl = Math.max(0, Math.min(1, (Math.atan2(Math.abs(v), uu) / D - P.slA) / (P.slB - P.slA))); sl = P.slK > 0 ? sl * sl * (3 - 2 * sl) : 0;
    var uP = uu + (Vt - uu) * sl;
    // 推力（速度で少し落ちる）
    var dX = Math.max(0, 1 - s.thr), dQ = P.digS > 0 ? Math.min(1, dX / P.digS) : 1, digT = dX * dQ * dQ * (3 - 2 * dQ) * Math.min(1, uu / 8);   // 66回目：全開から少し緩めただけでは艇首は沈まない（digS）
    s.dig += (digT - s.dig) * Math.min(1, dt / P.digTau);
    var dg = s.dig;
    var wv = inp.wv; // 引き波（PH.wave の結果）。なければ平水
    // 15回目：空気を噛む量をならす（そのコマの値 → s.vnt）。上がるときは速く、下がるときはゆっくり
    var vRaw = wv ? wv.vent : 0; if (!(s.vnt >= 0)) s.vnt = 0;
    s.vnt += (vRaw - s.vnt) * Math.min(1, dt / (vRaw > s.vnt ? P.wvVentAtk : P.wvVentRel));
    s.sv = selfVent(s, u, v - r * P.lm, d, dt);
    var mW = s.mW || 1, vnA = 1 - (1 - Math.min(1, s.vnt * mW)) * (1 - s.sv); // 引き波で噛む分と切りすぎで噛む分を合わせる
    var hw = s.wA ? _E.heave(s, dt) : null;   // うねりでの上下
    var T = (hw ? hw.p : 1) * thrust(u) * motF(s, u) * s.thr * (1 - P.wvVentT * vnA) * (wv && wv.cap < 1 ? 1 - mW * (1 - Math.pow(wv.cap, P.capN)) * (P.capU > 0 ? Math.min(1, uu / P.capU) : 1) : 1);
    var Fx = T * Math.cos(d), Fy = -T * Math.sin(d), Mz = 0;
    Mz += -P.lm * Fy;
    var hc = s.hc = P.hcM * Math.min(1, Math.abs(r) * uu / 9);   // 立ち乗り：ターン中は選手が立つので、艇と選手を合わせた重心が高くなる
    var Mx = (P.hL + hc) * Fy; // 16回目：ロールのモーメント（横の力×重心より下の高さ。＋＝右舷が沈む）
    // 53回目：前後の体重移動（body.js）。切り始めたら後ろへ乗り、立ち上がったら前へ戻る。量は腕（s.mX [m]）、遅れは左右と同じ
    var xT = -(s.mX == null ? _B.K.XR : s.mX) * _B.want(d, r, u); if (s.tOn) { /* 55回目：覚える技 */ s.inL = inp.thr; var tX = _B.tech(s, d, r, u, dt); if (tX != null) xT = Math.min(xT, -tX); } s.xr = (s.xr || 0) + (xT - (s.xr || 0)) * Math.min(1, dt / (P.yTau * (s.mT || 1)));
    var bd = _B.calc(s.xr, P.mr, P.m, uu, clPlane(u) * uu + P.cq * uu * uu, s.tl); Fx += bd.fx * Math.sign(u); var slW = bd.sl;
    // 82回目：泡で水が軽くなると、ペラの推力と同じ割合で艇底の摩擦も減る（前は推力だけ減らしていて、泡の中の損が約2倍だった）
    if (wv && wv.cap < 1) Fx += _B.K.FR * (1 - Math.pow(wv.cap, P.capN)) * (clPlane(u) * uu + P.cq * uu * uu) * Math.sign(u) * (P.capU > 0 ? Math.min(1, uu / P.capU) : 1);
    // 前後の抵抗
    // 155回目：沈んだ艇首が斜めに水を受ける抵抗は、横すべり角の2乗で増える（操縦性の式の X_vv と同じ形）。digC0＝digCq なら今までと同じ
    var bb = dg > 0 ? Math.atan2(Math.abs(v + r * (P.hullC + 1)), uu) / (P.digB * D) : 0; bb = Math.min(1, bb * bb);
    Fx -= ((P.cl + clPlane(u)) * u + (P.cq + (P.digC0 + (P.digCq - P.digC0) * bb) * dg) * u * Math.abs(u) + P.hump * (s.tl ? 1 + _B.K.TH * s.tl * Math.max(0, Math.min(1, (uu - 3) / 2)) : 1) * Math.exp(-Math.pow((u - P.humpU) / P.humpW, 2)) * Math.sign(u));   // 62回目：チルトを跳ねると滑走に乗りにくい（微速では変わらない）
    // モーターの脚（艇尾の流れ）
    var vs = v - r * P.lm;
    var U2 = u * u + vs * vs;
    var a = Math.atan2(vs, uu) + d; 
    var L = (hw ? hw.p : 1) * P.kf * (1 + P.digKf * dg) * U2 * cl(a) * (1 - P.wvVentF * s.vnt) * (1 - P.svF * s.sv);
    if (P.legL > 0) { s.Lg = s.Lg + (L - s.Lg) * Math.min(1, dt * Math.max(uu, 4) / P.legL); L = s.Lg; }
    var ffy = -L * Math.cos(d), ffx = -L * Math.sin(d);   // 163回目：脚の横の力 L は板に直角なので、モーターを d 切ると後ろ向きの分 L·sin(d) が出る（操縦性の標準の式 MMG の X_R＝−F_N·sinδ と同じ形）。前は、資料のない係数 kfd·sin²(迎え角) で代えていて、大きく切ったときの抵抗が小さすぎた
    Fx += ffx; Fy += ffy; Mz += -P.lm * ffy; Mx += (P.hL + hc) * ffy;
    var gW = (s.eT == null ? 1 : _E.grip(s)) * bd.g * (hw ? hw.g : 1);   // 60回目：風波で艇底が水から浮く分、艇底・サイド・フィンの横の力が減る
    // 艇体の横の抵抗
    // サイド：回っていると外側の縁が水をつかむ（遅れあり）
    var eng = s.phi * Math.tanh(v / 0.3), phS = P.phS * D;
    //  低い側へ滑るとき（内へ押された・外へ傾いた）は、水に入った縁が前に来るので強く抵抗する（36回目b と同じ向き）
    //  54回目：サイド＝外の腹（滑っていく側の舷）の沈み。公式の用語「右腹を水に沈めて旋回」に合わせた。水平か外傾でいっぱい、内へ傾くほど外の腹が浮いて sMin まで減る（前は内の縁の刺さりで、内へ傾くほど効いた）
    s.side = Math.max(P.sMin, Math.min(1, 1 - (1 - P.sMin) * eng / (P.phO * D)));
    // 17回目：横の抵抗は、その力がかかる場所の横の速さ（v＋r·x）で決まる。回っていると艇首側と艇尾側で水の当たり方が違う＝回頭の減衰が物理から出る
    function fLat(vl) { return -(P.kh1 * vl + P.kh2 * vl * Math.abs(vl) + P.khU * uu * P.vSat * Math.tanh(vl / P.vSat)) * (1 + 2.5 * (1 - Math.min(1, uP / 8))) * (wv ? 1 - P.wvLift * wv.lift : 1) * gW; }
    var xhNow = Math.min(P.xhMax, P.xh + P.xhLow * (1 - Math.min(1, uP / 8)) + P.digXh * dg + bd.dx); // 18回目：艇首（重心の2.29m前）より前には出ない
    var fh0 = fLat(v + r * xhNow), fs0 = fLat(v + r * P.xs);
    // 艇底（段差の前の滑走面）の横の抵抗：中心は重心より前。レバーを落とすと艇首が沈んでさらに前へ
    var fh = fh0 * (1 + P.digLat * dg * (1 - P.slK * sl));
    var kL = P.latL > 0 ? Math.min(1, dt * Math.max(uu, 4) / P.latL) : 1; s.fhL = s.fhL + (fh - s.fhL) * kL; fh = s.fhL;
    Fy += fh; Mx += (P.hH + hc) * fh; Mz += xhNow * fh;
    // サイド：傾いた艇の外側の縁が水をつかむ力。中心は重心の近く（xs）
    var fs = fs0 * P.sideK * s.side * (P.sideU > 0 ? Math.min(1, uu / P.sideU) : 1); // 16回目：縁で水をつかむのは滑走中の話（流れが縁ではがれる）。沈んで走る遅いときは効きが薄い
    s.fsL = s.fsL + (fs - s.fsL) * kL; fs = s.fsL;
    Fy += fs; Mz += P.xs * fs; Mx += (P.hS + hc) * fs;
    // 転覆：低い側へ滑ると、沈んだ舷の縁が水に刺さり、板のように水を受けて倒れる（½ρ·Cd·面積·速さ²。面積＝縁の長さ dgL ×沈んだ深さ）
    var dgv = -v * Math.sign(s.phi), dgh = 0.68 * (Math.sin(Math.min(1.2, Math.abs(s.phi))) - Math.sin(P.dg0 * D));
    if (dgv > 0 && dgh > 0) { var fd = 500 * P.dgC * P.dgL * dgh * dgv * dgv * Math.sign(s.phi); Fy += fd; Mx += P.dgA * fd; }
    // 17回目：内へ傾いた揚力の横の分（曲がる力）と、揚力が増えた分の抵抗。傾きすぎは舷が水を押す
    var bk = Math.max(-P.bkMax * D, Math.min(P.bkMax * D, s.phi)), Wg = P.m * 9.81;
    // 39回目：丸い艇底は、傾くと水に触れる所が内の舷側へ転がるので、揚力が内を向く角度は傾きより小さい（滑走中だけ）
    var pl9 = Math.min(1, uP / 8), bkE = bk - pl9 * _H.wetSlope(bk, P.m, uP);
    var fv = -pl9 * _H.veeSide(P.m, uP) * Math.atan2(v - r * 0.6, uu) * (1 - sl); Fy += fv; Mz += -0.6 * fv; Mx += (P.hH + hc) * fv;   // V字の面が横滑りで水を押す（濡れているのは艇尾の近く）
    // フィン
    var xf = P.hullC + _H.fin.x, vf = v + r * xf, af = Math.atan2(vf, uu), sf = P.finSt * D, aa = Math.abs(af);
    var ff = -_H.fin.k * (u * u + vf * vf) * Math.sign(af) * (aa <= sf ? aa : sf * (1 - 0.4 * Math.min(1, (aa - sf) / (20 * D)))) * (wv ? 1 - P.wvLift * wv.lift : 1) * (hw ? gW / Math.max(1e-6, hw.g) * hw.f : gW);
    Fy += ff; Mz += xf * ff; Mx += (P.finH + hc) * ff; s.fin = ff;
    Fy += -Wg * Math.tan(bkE); // φ＜0（左舷が沈む）で左（＋）へ
    Fx -= P.bkD * Wg * (1 / Math.cos(bk) - 1) * Math.sign(u);
    var ov = Math.max(0, Math.abs(s.phi) - phS); Fx -= P.ovK * ov * u * Math.abs(u);
    // 回頭の減衰
    Mz += -P.kr * bd.k * r * (1 + 0.15 * uu);
    Mz += -P.krL * r * (1 - Math.min(1, uP / 8)); // 17回目：遅いとき（沈んで走る）は艇の長さ全体（約3m）が横に水を受けるので回頭の減衰が大きい（長さの3乗に比例）
    // 引き波：水面の傾きで横へ押される・艇首が波に当たる抵抗
    if (wv) { Fx += wv.fx - slW * mW * P.wvSlam * (1 + (_H.slam - 1)) * wv.slam * u * Math.abs(u); Fy += wv.fy; Mz += wv.mz; Mx += ((P.hH + hc) - P.wvRoll * (P.gmP + (P.gm0 - P.gmP) * (1 - Math.min(1, uP / 8)))) * wv.fy; s.wvVent = s.vnt; s.wvLift = wv.lift; s.wvHb = wv.hb; s.wvHs = wv.hs; s.wvI = wv.I; s.wvCapNow = wv.cap; } else { s.wvVent = s.vnt; s.wvLift = 0; s.wvHb = 0; s.wvHs = 0; s.wvI = 0; s.wvCapNow = 1; }
    if (hw) Fx -= P.m * hw.r;
    if (s.eT != null) { s.eT += dt; var fE = _E.force(s); Fx += fE.fx; Fy += fE.fy; Mz += fE.mz; Mx += fE.mx; }   // 60回目：風と波（env.js）
    // 運動方程式（艇体座標）
    var my = P.m * myF(uP);
    Mz += (P.m - my) * u * v * sl; // 付加質量の違いで生じる回頭のモーメント（ムンク）。これがないと、回りながら横へ滑るだけで (my−m)·u·v·r のエネルギーが消える。普通のターンは値を合わせてあるので入れない
    var du = (Fx + my * v * r) / P.m, dv = (Fy - P.m * u * r) / my, dr = Mz / (P.I * P.iK);
    s.u += du * dt; s.v += dv * dt; s.r += dr * dt;
    if (s.u < 0 && s.thr < 0.02) s.u *= 0.98;
    s.du = du; s.ay = (dv + u * r); s.dv = dv; // 横加速度（世界）
    // 17回目：ロール。横滑りで内へ倒れる（kV·u·v、外へ滑る v で内へ）。戻り＝m·g·GM（滑走で小さく）、舷が入ると急に戻る
    //  54回目：揚力の中心が横へずれる量は、濡れている艇底の幅より外へは出ない（armX で頭打ち）。前は上限がなく1.8〜2.3m（半幅0.68m）ずれる計算で、30°も内へ傾いていた
    var Wn = P.m * 9.81 * P.armX, mV = P.kV * uu * v * (P.sideU > 0 ? Math.min(1, uu / P.sideU) : 1); Mx += Wn * Math.tanh(mV / Wn);
    var pl = Math.min(1, uP / 8), C = P.m * 9.81 * (P.gmP + (P.gm0 - P.gmP) * (1 - pl) - hc), Ie = P.Ix * P.ixK;
    // 転覆：舷の縁（ふち）が水に沈みきる角 phC で戻す力がいちばん大きくなり、そこから先は減って、重心が角の真上に来る phV で0になる（その先は倒す向き）
    var phC = P.phC * D, phV = Math.atan(0.68 / (P.hitG + hc));
    function rest(ph) { var a = Math.abs(ph), b = Math.min(a, phC), m = C * Math.sin(b) + P.csK * C * Math.max(0, b - phS); return (a > phC ? m * Math.pow(Math.max(0, (phV - a) / (phV - phC)), P.phN) - (a > phV ? P.m * 9.81 * Math.hypot(0.68, P.hitG + hc) * Math.sin(a - phV) : 0) : m) * Math.sign(ph); }
    var cEff = C * (1 + (Math.abs(s.phi) > phS ? P.csK : 0)), bR = 2 * P.rollZ * Math.sqrt(cEff * Ie);
    // 選手（ちょうどいい量）：54回目：狙いはほぼ水平（phB）。回り始めの内傾を、右足（外）を踏んで起こす。狙いの内傾へ rdF Hz・減衰 rdZ で寄せるのに要る体重のかけ方。48回目：腕は、動かせる量 s.mY・遅れ s.mT（skill.js）
    var phT = -P.phB * D * Math.min(1, Math.abs(r) * uu / 9) * Math.tanh(r / 0.05); // 左へ回る（r＞0）なら左舷を沈める（φ＜0）
    var gE = Math.hypot(9.81, s.ay || 0), wc = 2 * Math.PI * P.rdF;
    var Mrd = rest(s.phi) - Mx + Ie * (wc * wc * (phT - s.phi) - 2 * P.rdZ * wc * s.p) + bR * s.p;
    var yM = P.yMax * (s.mY == null ? 1 : s.mY), yT = Math.max(-yM, Math.min(yM, -Mrd / (P.mr * gE)));
    if (s.rt > 0) s.rt -= dt; else s.yr += (yT - s.yr) * Math.min(1, dt / (P.yTau * (s.mT || 1)));   // 当てられた直後は、反応するまで体を動かせない
    var Mr = -P.mr * gE * s.yr * Math.cos(s.phi); // 見かけの重さが左（＋）にかかると左舷が沈む
    var dp = (Mx + Mr - rest(s.phi) - bR * s.p) / Ie;
    s.p += dp * dt; s.phi += s.p * dt; if (Math.abs(s.phi) > phV) s.cap = Math.sign(s.phi);   // 重心が舷の角を越えた：転覆
    s.psi += s.r * dt;
    var c = Math.cos(s.psi), sn = Math.sin(s.psi);
    // 前 = (c,0,-sn)、左 = (-sn,0,-c)
    s.x += (s.u * c - s.v * sn) * dt;
    s.z += (-s.u * sn - s.v * c) * dt;
    if (s.cX) s.x += s.cX * dt;   // 川の流れ：艇は水ごと運ばれる（s.u・s.v は水に対する速さ）
    if (s.eT != null) { s.x += _E.K.CU * s.eX * dt; s.z += _E.K.CU * s.eZ * dt; }   // 60回目：風が水面の水を流す（艇は水ごと運ばれる）
    return s;
  }
  // スティック角 θ[deg]（右+）→ モーター角 δ[rad]（左+）
  function stickToDelta(th) {
    var a = Math.min(90, Math.abs(th)), L = P.LIN_DEG;
    var g = a <= L ? a : a + (540 - 90) * Math.pow((a - L) / (90 - L), 2);
    return -Math.sign(th) * P.MOTOR_MAX_DEG * g / 540 * D;
  }
  // 引き波の力：Q(x,z) → { h 波の高さ[m], gx, gz 傾き（世界）, aer 泡 0〜1, I 強度 0〜1（なければ h と aer から出す） }
  function wave(s, Q) {
    var c = Math.cos(s.psi), sn = Math.sin(s.psi), fx = c, fz = -sn, lx = -sn, lz = -c;
    var xb = P.hullC + P.wvBow, xs_ = P.hullC + P.wvStern;
    var qb = Q(s.x + fx * xb, s.z + fz * xb), qs = Q(s.x + fx * xs_, s.z + fz * xs_);
    var w = 0.5 * P.m * 9.81 * P.wvK, o = { fx: 0, fy: 0, mz: 0, vent: 0, lift: 0, slam: 0, hb: qb.h, hs: qs.h, aer: Math.max(qb.aer, qs.aer), I: 0, cap: 1 };
    [[qb, xb], [qs, xs_]].forEach(function (q) {
      var Fx = -w * q[0].gx, Fz = -w * q[0].gz; // 坂を下る向き
      var bx = Fx * fx + Fz * fz, by = Fx * lx + Fz * lz;
      o.fx += bx; o.fy += by; o.mz += q[1] * by;
    });
    // 12回目：そのエリアの最高速度（艇首と艇尾の強度の平均）。泡の中・波の上でずっと遅いのはこちらで表す
    function inten(q) { return q.I != null ? q.I : Math.min(1, Math.max(Math.max(0, (Math.abs(q.h) - 0.06) / 0.14), q.aer)); }
    o.I = 0.5 * (inten(qb) + inten(qs)); o.cap = 1 - P.wvCap * 0.5 * (qb.aer + qs.aer);   // 82回目：泡だけで決める（波の高さの分は、噛む・当たる・坂の力で別に数えているので二重だった）
    // 波を横切る速さ：その点の高さが変わる速さ dh/dt ＝ 傾き·その点の速度（12回目：前のコマとの差でなく傾きから出す。マップを作り直した瞬間に跳ねない）
    function dhdt(q, xp) { var vp = s.v + s.r * xp, vx = s.u * fx + vp * lx, vz = s.u * fz + vp * lz; return q.gx * vx + q.gz * vz; }
    // 横切ったときの一撃：艇尾が波頭を越えて上下するとペラが空気を噛む（0.6m/s で最大）。泡の中の分（前は＋0.35·泡）は最高速度（cap）へ移した
    // 38回目：噛むのは波の高さ（艇首・艇尾の大きいほう）が wvVentH0 を超えたときだけ、wvVentH1 でいっぱい（前は高さを見ず、1〜2cmの波でも横切る速さだけで噛んでいた）
    o.vent = Math.min(1, 0.6 * Math.min(1, Math.abs(dhdt(qs, xs_)) / P.wvVentH)) * Math.min(1, Math.max(0, s.u) / P.wvVentU) * (P.wvVentH1 > P.wvVentH0 ? Math.min(1, Math.max(0, (Math.max(Math.abs(qs.h), Math.abs(qb.h)) - P.wvVentH0) / (P.wvVentH1 - P.wvVentH0))) : 1);
    o.lift = Math.min(1, Math.max(Math.abs(qb.h), Math.abs(qs.h)) / P.wvLiftH);
    // 艇首が波頭にぶつかる抵抗も、波頭を越えるとき（艇首の高さの変わる速さ 0.8m/s で最大）
    o.slam = Math.min(1, Math.max(0, dhdt(qb, xb)) / P.wvSlamH);
    return o;
  }
  // 艇どうしの接触：重なっていれば押し離し、撃力（付加質量込み）で速さと回頭を変える。戻り値：法線の撃力 [N·s]（0＝接触なし）
  function collide(a, b) {
    if (Math.abs(a.x - b.x) > 6 || Math.abs(a.z - b.z) > 6) return 0;
    var best = null;
    function circ(s) {
      var c = Math.cos(s.psi), sn = Math.sin(s.psi);
      return P.hitC.map(function (h) { var x = P.hullC + h[0]; return { x: s.x + c * x, z: s.z - sn * x, r: h[1] }; });
    }
    var ca = circ(a), cb = circ(b);
    ca.forEach(function (p) { cb.forEach(function (q) {
      var dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz), pen = p.r + q.r - d;
      if (pen > 0 && (!best || pen > best.pen)) { d = Math.max(d, 1e-6); best = { pen: pen, nx: dx / d, nz: dz / d, cx: p.x + dx / d * p.r - dx / d * pen / 2, cz: p.z + dz / d * p.r - dz / d * pen / 2 }; }
    }); });
    if (!best) return 0;
    var nx = best.nx, nz = best.nz;
    function body(s) {
      var c = Math.cos(s.psi), sn = Math.sin(s.psi), fx = c, fz = -sn, lx = -sn, lz = -c;
      var rx = (best.cx - s.x) * fx + (best.cz - s.z) * fz, ry = (best.cx - s.x) * lx + (best.cz - s.z) * lz;
      var pu = s.u - s.r * ry, pv = s.v + s.r * rx; // 接触点の速さ（艇体座標）
      return { my: P.m * myOf(s), fx: fx, fz: fz, lx: lx, lz: lz, rx: rx, ry: ry, vx: pu * fx + pv * lx, vz: pu * fz + pv * lz };
    }
    function invM(B, tx, tz) { var bx = tx * B.fx + tz * B.fz, by = tx * B.lx + tz * B.lz, k = B.rx * by - B.ry * bx; return bx * bx / P.m + by * by / B.my + k * k / (P.I * P.iK); }
    function shift(s, B, jx, jz) { var bx = jx * B.fx + jz * B.fz, by = jx * B.lx + jz * B.lz, du = bx / P.m, dv = by / B.my; s.x += du * B.fx + dv * B.lx; s.z += du * B.fz + dv * B.lz; s.psi += (B.rx * by - B.ry * bx) / (P.I * P.iK); }
    // 35回目：横の撃力が傾きを変える腕＝当たった高さ。前は艇底の高さ（重心の hH 下）としていたので、当てた艇の内傾が起きてサイドが抜け、当てられた艇はかえって内へ傾いて踏んばっていた
    //  当たる所の高さ（重心から上＋）＝縁の高さ hitZ ＋ 横の位置×sinφ（内へ傾くと内の縁が下がる）＋ 前後の位置×艇首の上がり hitTrim（滑走中は艇首が高い）。2艇の縁の高さの平均で押し合う
    function zOf(s, B) { return P.hitZ - (s.hc || 0) + B.ry * Math.sin(s.phi) + B.rx * P.hitTrim * Math.min(1, Math.max(0, s.u) / 12); }
    // 35回目c：選手は艇に足で立っているだけで、ぶつかった瞬間は体が元の速さのまま残る（慣性）。艇が横へ dv 動くと、選手の体は艇の上で反対へ rcK·dv ずれる
    //  ずれた体重は、ふだんの体重移動（yr、yTau で戻す）と同じように艇を傾ける。外へ押された艇は体が内に残る、内へ押された艇は体が外に振られる
    // 当たる所の、艇体の側面の下（チャイン）と上（縁）の高さ [m]（重心から）。傾いた側の縁は水面近くまで下がり、反対側のチャインは持ち上がる
    function band(s, B) { var h = zOf(s, B), x = B.rx - P.hullC; B.hi = h; B.lo = h - P.hitZ - P.hitG + _H.keelY(x) + _H.chineH(x); B.zv = B.ry * Math.cos(s.phi) * (s.p || 0); }
    function apply(s, B, jx, jz, zc) {
      var bx = jx * B.fx + jz * B.fz, by = jx * B.lx + jz * B.lz, dv = by / B.my; s.u += bx / P.m; s.v += dv; s.r += (B.rx * by - B.ry * bx) / (P.I * P.iK); s.p += (zc == null ? P.hH : -zc) * by / (P.Ix * P.ixK);
      if (P.rcK > 0) s.yr = Math.max(-P.rcMax, Math.min(P.rcMax, (s.yr || 0) - P.rcK * dv * (s.mH || 1))); if (Math.abs(dv) > 0.3) s.rt = P.rcT;
    }
    var A_ = body(a), B_ = body(b);
    band(a, A_); band(b, B_);
    // 乗り上げ：片方の縁が、もう片方の艇底より低ければ、側面どうしでは止まらず、上の艇の艇底が下の艇の縁に乗る（ride 0〜1）。面は寝ているので、押す力の多くは上下に向く
    var top = A_.lo > B_.lo ? a : b, T = top === a ? A_ : B_, L = top === a ? B_ : A_, hv = Math.min(A_.hi, B_.hi) - Math.max(A_.lo, B_.lo), ride = Math.max(0, Math.min(1, 1 - hv / P.rideH));
    var al = Math.max(0.1, Math.min(1.2, P.rideA + Math.sign(T.ry) * top.phi)), ang = al + (Math.PI / 2 - al) * (1 - ride), nH = Math.sin(ang), nV = Math.cos(ang), Ir = P.Ix * P.ixK;
    var zc = ride > 0.5 ? L.hi : 0.5 * (Math.min(A_.hi, B_.hi) + Math.max(A_.lo, B_.lo));   // 押し合う高さ＝側面が重なっている帯のまん中。乗り上げたら下の艇の縁
    // 押し離す。33回目z：重心が艇尾寄りなので、艇首で触れた艇は回って逃げやすく、重心の近く（艇の後ろ寄り）で触れた艇は動きにくい
    //  → 並んで押し合うと、前にいる艇（相手の艇首を押している側）が押し込める。撃力と同じ式（invM）で、動く量と向きの変わる量を分ける
    var wA = invM(A_, nx, nz), wB = invM(B_, nx, nz), lam = best.pen / (wA + wB) * nH * nH;   // 乗り上げたら、上から見て重なったままになる
    shift(a, A_, -nx * lam, -nz * lam); shift(b, B_, nx * lam, nz * lam);
    var vn = ((B_.vx - A_.vx) * nx + (B_.vz - A_.vz) * nz) * nH + (T.zv - L.zv) * nV;
    if (vn >= 0) return 1e-3; // 離れていく向き（押し離しだけ）
    function up(B) { return nV > 0 ? nV * nV * (1 / P.m + B.rx * B.rx / P.I + B.ry * B.ry / Ir) : 0; }   // 上下の動きやすさ（縦揺れ・横揺れ）
    var j = -(1 + P.hitE) * vn / ((invM(A_, nx, nz) + invM(B_, nx, nz)) * nH * nH + up(A_) + up(B_)), jh = j * nH;
    var tx = -nz, tz = nx, vt = (B_.vx - A_.vx) * tx + (B_.vz - A_.vz) * tz;
    var jt = -vt / (invM(A_, tx, tz) + invM(B_, tx, tz)); jt = Math.max(-P.hitMu * j, Math.min(P.hitMu * j, jt));
    var Jx = jh * nx + jt * tx, Jz = jh * nz + jt * tz;
    apply(a, A_, -Jx, -Jz, zc); apply(b, B_, Jx, Jz, zc);
    if (nV > 0) { top.p += j * nV * T.ry / Ir; var low = top === a ? b : a; low.p -= j * nV * L.ry / Ir; }   // 上の艇は持ち上がり、下の艇の縁は沈む
    return j;
  }
  // マークと艇体のすき間 [m]（艇体の3つの円のうち一番近いもの。負＝めり込み）
  function markGap(s, mx, mz) {
    var c = Math.cos(s.psi), sn = Math.sin(s.psi), g = 1e9;
    for (var i = 0; i < P.hitC.length; i++) { var h = P.hitC[i], x = P.hullC + h[0]; g = Math.min(g, Math.hypot(s.x + c * x - mx, s.z - sn * x - mz) - h[1] - P.mkR); }
    return g;
  }
  return { P: P, thrust: thrust, needAt: needAt, make: make, step: step, stickToDelta: stickToDelta, holdCut: holdCut, vaOf: vaOf, wave: wave, collide: collide, myOf: myOf, markGap: markGap, D: D };
})();
if (typeof module !== 'undefined') module.exports = PH;
