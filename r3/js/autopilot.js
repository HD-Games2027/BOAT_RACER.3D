// ===== 自動運転（人間と同じ入力：スティック角・レバーだけを出す） =====
var AP = (function () {
  var D = Math.PI / 180, WR_ = typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./wreck.js') : WRK;
  var C0 = {
    LANE: 16,        // 直線で走る線（中央線からの距離）[m]＝戦法の基準の進入位置
    LOOK: 40,        // 直線で前を見る距離 [m]
    TRIG: 46,        // 22回目：50→45（曲がり始めが遅れる物理に合わせて早く切る）。 マークがこの角度（左前）に見えたら切り始める [°]（7回目：35→40、17回目：40→45、18回目：45→50＝先マイが頂点R10mで小さく回れるようになったのでマークに当たらないよう遅らせる）
    DROP_LEV: 0.6,   // 切るときに落とすレバー（0〜1）
    DROP_T: 0.8,     // 落としておく時間 [s]
    CUT: 90,         // ターン中のスティック角 [°]
    EXIT: 155,       // この角度向いたら直線の操作に戻す [°]
    EXIT_LIM: 25,    // 直線に戻った直後、向きのずれが大きいときに使ってよいモーター角 [°]
    RG: 14,          // 切り始めの補正に使う回る円の半径 [m]（線が±6mずれてもマークとの距離が変わりにくい値を測って決めた）
  };
  // ---- 2D版（本体 ver.1209-187）の進路のルールと同じ値（9回目 2026-12-09） ----
  var K = {
    SL: 1, SL_S1: 115, SL_LO: 14, SL_HI: 26, SL_P: 1.2, SL_I: 0.1, SL_R: 0.6, SL_LK: 55, SL_CH: 1, SL_YS: 1, SL_AD: 1, SL_BK: 25,
    EX_PRE: 0.6, EX_AT: 180, EX_MIN: 120, // 33回目w：いまの回頭のまま EX_PRE 秒後に EX_AT° 向くなら出口（ハンドルを戻してもモーターは60°/sでしか戻らず、155°で戻し始めると10〜16°回りすぎていた）
    WD_D: 38, WD_LEV: 0.6, WD_DEEP: 15, WD_T: 2.5, WD_SLOW: 0.3,            // 33回目z：競走をやめた艇（A.wd）：中央からこの線の大外を、このレバーで回る
    EX_T: 1.2, EX_TL: 0.35, EX_W: 1,     // 33回目w：出口から EX_T 秒は、進んでいる向きではなく EX_TL 秒先の艇首の向きで合わせる
    SEP: 3.0, OVL: 4.8, APPROACH: 70,  // 艇と艇の横の間隔・横に並んでいるとみなす前後の幅・回り始めの位置（マークの手前）[m]
    P_OFF: 1.5,                        // persOff：艇ごとの進入の好み ±m（走り直すたびに決まる）
    EP_MIN: 10, EP_ANG: 8, EP_FLOW: 40, // entryPlan：前のマークを出て10m以上・向きが直線と8°以内（または40m過ぎ）で決める
    EP_LOOK: 40, EP_GAP: 1.0, BD_S1: 125, BD_R: 12, BD_S: 70, BD_L: 6, BD_E: 0.03, EP_WI: 1.0, EP_WM: 0.5, EP_WK: 3, EP_WKL: 37, EP_WW: 1.8, EP_SIDE: 6,
    CP_A: 36, CP_W: 8, CP_T: 0.4, CP_L: 0.1, CP_R: 0.5, // 転覆しそうと気づく傾き [°]・いっぱいに戻すまでの幅 [°]・反応の時間 [s]・先を読む時間 [s]・残すレバー
    LO: 4, HI: 34,                     // 線の範囲（中央線から）[m]
    IF_CLR: 4, IF_TAU: 0.6, CUT_CLR: 4, // 内へ入るとき：内の艇が後ろに 4m＋近づく速さ×0.6秒 離れていなければ／前の艇は4m以上前でなければ入らない
    RELANE: 1.5,                       // 直線で当てられたら、これだけたってから決め直す [s]
    TCH_KEEP: 0.6, TCH_LEV: 0.7,       // tchHold：ターンで当たった外の艇は、相手が前なら（後ろから押している）レバーを0.7に落として後ろに付く
    HIT_D: 2.3,                        // 艇の中心どうしがこれより近ければ「当たっている」[m]
    LOWU_U: 10, LOWU_U0: 6, LOWU_K: 0.6, // 14回目：ターン中に前速が LOWU_U m/s を切ったら切りを緩める（LOWU_U0 以下で LOWU_K 倍）。失速したら回るより立ち上がりを優先
    BRK_MIN: 0.7,                      // 14回目：ターン中に前の艇を見てレバーを落とすときの下限（そのターンの落とすレバーとの小さい方）
    OPN_D: 0.5, OPN_K: 0.83            // 13回目B：ターン中、内（左）の艇との横のすき間（中心間−HIT_D）が OPN_D m を切ったら、切りを OPN_K 倍まで（すき間0で）緩めて外へ逃がす
  };
  // 回り方の型（画面の戦法と同じ値）。決めた線が戦法の線から TAC_SW m 以上離れたら、その位置に一番近い型で回る（2D版で位置から戦法を選ぶのと同じ考え方）
  var TURNS = [
    // 18回目：TRIG を戦法の設定（state.js の STRAT）と同じに直した（17回目に STRAT だけ変えて、ここが40°のままだった＝締める・型の切り替えのときにマークに当たっていた）
    { name: '差し', LANE: 9, TRIG: 31, DROP_LEV: 0.4, DROP_T: 1.1, RG: 22 },   // 18回目：RG 7→22（線4〜12mでマークとのすき間2〜4m。7のままだと線4mからマークに当たる）
    { name: '先マイ', LANE: 12, TRIG: 46, DROP_LEV: 0.66, DROP_T: 1.2, RG: 14 },   // 66回目：0.7→0.66
    { name: 'まくり', LANE: 20, TRIG: 46, DROP_LEV: 1, DROP_T: 0, RG: 22 },      // 18回目：RG 24→22（線16〜28mでマークとのすき間5〜6mでそろう）
    { name: 'まくり差し', LANE: 20, TRIG: 46, DROP_LEV: 0.6, DROP_T: 1.2, RG: 14 }       // 24回目：途中まで握り、先行艇に合わせて放して内へ（切り始めは K.MZ_DS）
  ];
  K.TAC_SW = 6;
  // ---- 11回目（2026-12-10）：2D版の outStop・leadChased・stk・soOn ----
  //  3D版の線は2D版より外寄り（物理で回る半径が大きい。先マイ16m＝2D版の先マイ10m前後）。位置で決まる値は「差しの線10m」を2D版の差し（dTurn 7m）に合わせて +3m で写す
  K.WKX = 0.04;      // outStop：外へ移るとき、途中にこの高さ[m]以上の引き波（前0〜30mのどこか）があればその1m手前で止める（2D版 T.wkX）
  K.NG_AHEAD = 15;   // 前にこれ以内の艇がいなければ「先頭」[m]（2D版 T.ngAhead）
  K.LC_BACK = 7;     // leadChased：先頭のすぐ後ろ（これ以内）に艇がいれば迫られている [m]（2D版 T.lcBack）
  K.IN_LINE = 12;    // 迫られている先頭が締める線（2D版 innerLine 9m＝差しの線＋2m を写す）。内に並ぶ艇がいればその外 SEP
  K.ST_AHEAD = 20;   // stk：前（これ以内）の艇と同じ線（SEP＋1m 以内）を狙っていれば、その外 SEP＋1.5m へずらす（2D版 T.stAhead）
  K.SO_AH = 20, K.SO_ROOM = 13, K.SO_OFF = 3, K.SO_BACK = 6; // soOn：すぐ前の艇がブイ際（差しの線＋SEP＝13m 以内）なら、その外 3m へ振る（2D版 soAh・soRoom・soOff・soBack）
  K.ADJ0 = 150 - 70 - 30, K.ADJ1 = 150 - 50; // 進入の位置を見直す区間（マークの100m手前〜50m手前）。50m手前で固定（2D版 apFix）
  // 21回目：回りながら「マークの外を通れるか」を見て、内側を通りそうなら舵を戻す（pass）。レバーが落ちる・入口が遅い・線が型と違うと円が縮み、マークの手前で回り切っていた
  K.PS_C = 2.5;   // 重心が通る点：マークの中心からの外への距離 [m]（艇の半幅0.68＋マーク0.92＋余裕0.9。3.0だと大回りして接触が増える）
  K.PS_T = 0.4;                // 何秒先の位置と向きで見るか（モーターの首振りと回頭の遅れの分）
  K.PS_KR = 0.5;               // 回頭の出しすぎに当てる量 [rad/(rad/s)]
  K.LC_K1B = 30;   // 36回目f2：1周1Mの締めを内に艇がいない先頭だけにする。数える後ろの範囲 [m]
  K.PS_SS = 0.115;             // 回頭 ≈ PS_SS·u·モーター角（定常の実測。22回目：0.165→0.115）
  K.FN_S = 8;                  // 33回目i：最後の直線で線を決める区間の終わり＝ゴールラインあたり（直線の座標 s）[m]
  K.FB_L = 20; K.FB_BK = 20; K.FB_D = 5; K.FB_V = 2; K.FB_T = 1.5;   // 100回目：最後の直線の邪魔。ゴールまでこれより近ければ動かない [m]・見る後ろの距離 [m]・寄る幅の上限 [m]・横へ動く速さの見込み [m/s]・決めた線を保つ時間 [s]
  K.FN_W = 0.4;                // 同じく、横へ1m動く損 [m]（遠回りそのものは小さいが、切ると少し遅くなる分。ふだんは 1.5）
  K.PS_LIM = 12;               // 逆へ当てるモーター角の上限 [°]
  K.PS_LEV = 0.5;              // 舵を戻している間のレバーの下限（落とすと艇首が沈んでさらに小さく回る）
  // 24回目：差しの直し
  K.SK_S = 60;                 // 構えを始める位置（マークの手前 m）
  K.SK_BK = 3;                 // 内の艇がこれ以上後ろなら構えない（自分が前なので握る・先マイ）[m]
  K.SK_LEV = 0.4;              // 構えで落とすレバー
  K.SK_U = 14;                 // 構えで落とすのはこの速さまで [m/s]（落としすぎると回ったあと失速する）
  K.SK_DM = 22;                // これより外の線からは構えない（差しの型で回れず、減速したまままくりで回って混み合う）[m]
  K.SK_GAP = 3.2;              // 内の艇が自分よりこれだけ前に出たら構えを終える [m]
  K.SK_TD = 0.4;               // 構えて差すとき、回り始めに落とすレバー（もう減速しているので、差しの型の30%までは落とさない）
  K.WS_T = 0.5;                // 壁に張り付いたとみなすまでの時間 [s]
  K.DS_SK = 21; K.DS_N = 20;   // 差しの切り始め（マークの手前 m）：構えて差すとき・ふつうの差し。0 で前の式
  // 29回目：マークの当たりを帯の先端（柔らかい丸い端）にしたのに合わせた、触れたときの動きと立て直し
  K.TN_S = 40;                 // ターンに入ってよいのは、直線のここより先 [m]（マークの手前110m以内）。前は直線を出たばかりで横を向くと、300m先のマークが「真横」に見えて回り始めていた
  K.RC_CLR = 1.8;              // 立て直し：マークの中心からこれだけ外を通れる直線が引けたら、次の直線の側へ向かう [m]
  K.LS_H = 130; K.LS_D = 3;    // 回り直しへ移る：向きの変わり [°]・中央線からの距離 [m]
  K.RC_ANG = 28;               // 立て直しのモーター角の上限 [°]
  K.SL_A = 20; K.SL_U0 = 7; K.SL_U1 = 10; // 33回目m：直線・立て直しで遅いときの切りの上限 [°]と、効く速さ [m/s]（U0 以下で A°、U1 で制限なし）。SL_A＝0 で前の動き
  K.RC_LEV = 1;                // 立て直しのレバー（前は0.5で、滑走に乗らず約13km/hのまま大回りしていた）
  // 40回目：マークの先端に当たって手前側へ戻される・回り直しの直し
  K.XC = 0.9;     // ターンの出口で、中心線の向こうへこれだけ出る円で回る [m]（帯の半幅0.3＋艇の半幅0.7 に近い値。1.3だと接触が増えた）。前はマークの外の1点だけを見ていて、出口が中心線の上になり先端へ向かっていた
  K.XC_L = 60;                 // 向きだけ回り終えたとき、先端までに右へよけ切れるか：よけられる幅 ＝ 距離²/XC_L [m]
  K.RD_LEV = 0.8; // 回り直し：同じマークを左へ小さくもう一度回る（前は全開で半径15m前後・約105mの輪）・その間のレバー
  K.RD_U0 = 2; K.RD_U1 = 5; K.RD_A0 = 15; // 回り直しで、ほぼ止まっているとき（U0 以下）の切りの上限 [°]・制限がなくなる速さ [m/s]（止まったまま35°切ると、前へ進まずその場で回り続ける）
  K.TB_S = 8; K.TB_D = 9; K.TB_U = 10; K.TB_LEV = 0.65; // 回り終えたあと当てられて、先端のそばで手前側を向いた遅い艇：レバーを落として35°まで切り、その場で向きを戻す（前は20°・全開で、向きが戻る前に手前側へ出ていた）。先端からの前後・横の範囲 [m]・使う速さ [m/s]・レバー
  K.RD_XC = 3; K.RD_LIM = 25;  // 回り直しで、出口に中心線の向こうへ出る量 [m]・逆へ当てるモーター角の上限 [°]（遅くて舵の効きが鈍いので、ふつうのターンより多め）
  // 41回目：艇首が前の艇の艇尾の横に当たったまま、2艇とも全開で外へ走り抜けるのを止める
  K.JM_T = 0.5; K.JM_LEV = 0.15; K.JM_HOLD = 0.5; // 後ろの艇が JM_T 秒続けて押していたら、離れてから JM_HOLD 秒までレバーをここまで落とす
  K.JM_F0 = 0.8; K.JM_F1 = 4; K.JM_L = 2.2;  // 押しているとみなす相手の位置：前 F0〜F1 m・横 L m 以内
  K.FAR_S = 188;               // ターン中にマークを通り過ぎてここより外へ出たら、マークの外の点へまっすぐ戻る [m]（ふつうのターンの頂点は150〜182m）
  K.PZ_LO = 3;                 // 43回目：押されて逃げる・よける先は、中心線からこれより内へ行かない [m]（帯の切れ目を通って反対側へ出ていた）
  K.WR_X = -110; K.WR_W = 15; // 43回目：帯の反対側へ出てしまったら、切れ目（中心 x・半幅）から戻る
  K.TUCK_GAP = 2;   // 差しがくぐれる内の艇：自分より前へ出ている距離 [m]（2D版 T.tuckGap）
  K.MZ_D0 = 15; K.MZ_D1 = 30; // まくり差し：使う線の範囲 [m]
  K.MZ_DS = 26;                // 切り始め（マークの手前 m）
  K.MZ_W = 6;                  // 先行艇との横の間がこれ以上 [m]
  K.MZ_B = 2;                  // これより後ろの艇は間にいても数えない（すぐ内の艇が差しで下がったとき）[m]
  // 31回目：差し構えの間合い・先マイの切り始め・締めの相手
  K.SK_G2 = 1.2; K.SK_TX = 20; K.SK_TT = 0.6; K.SK_KP2 = 0.35; // 37回目B：構えの新しい合わせ方・付く間合い [m]（40組：3.5で1号艇40%・3.8で60%・4.2で63%・5で65%）・内の艇が切る点（マークの手前）[m]・残り時間の下限 [s]・速さのずれ1m/sあたりのレバー
  K.SN_A = 0.4;                // 先マイの切り始めを早める量 [m]（マークから約9m離れて回り、1ターンで差しより0.45秒遅い）。1にすると1号艇がほぼ全勝になる
  K.SN_D0 = 19;                // それを使う線の上限 [m]
  K.IL_BK = 4.8;               // 締め：これより後ろまで食い込んでいる内の艇の外に止まる [m]（前は1.5mで、半艇身後ろの内の艇へ寄ってレバーを落としていた）
  K.IL_GAP = 1;                // 締めるとき、内の艇との間に足す余裕 [m]
  K.MZ_BK = 28;                // まくり差し：内の艇がこの距離以内の後ろから来ていれば切り込まない（マークの横へ同時に着いて当たる）[m]。0で見ない
  // 38回目：旋回の物理の直し（kf 5・digLat 50）で、全開以外は小さく回れるようになった（差しのレバー0.4で半径約6.5m）のに合わせた切り始め
  K.SA_MAX = 15;               // 差しの型で回れる横の距離の上限 [m]（全切りの円が小さく、これより外からではマークの手前で回り切る）。これより外は先マイの型
  K.SA_F = 55; K.SA_LOOK = 20; K.SA_OV = 3.3; // 差しの型で回るつもりの艇は、マークの SA_F m 手前から SA_MAX の内側へ寄せる・その間に前を見る距離 [m]・内の艇がこれより前（艇が重ならない）なら、その後ろを横切ってよい [m]
  K.DS0 = 23; K.DS_IN = -0.7; K.DS_L = 12;     // 差しの型の切り始め：マークの手前 DS0 m（1艇の実測：横4.4〜10.6mのどこからでも頂点3〜4m）。DS_IN：内にいるほど早める量 [m/m]
  K.NC_S = 0.6;                // 44回目：旋回の物理を直したら、67km/hでも75km/hでも一番よい切り始めは同じだった（1艇の実測）。前は1（遅いほど近くで切る）で、差し構えの艇が切り遅れて膨らんでいた
  K.NC_U = 20.8;               // 切り始めの距離はこの速さ [m/s]（75km/h）のときの値。遅ければそのぶん近くで切る（切ってから回り始めるまでに進む距離が速さに比例）
  K.SN_F = 26; K.SN_IN = -0.8; K.SN_L = 11; K.SN_MAX = 17; // 先マイの型の切り始め：マークの手前 SN_F m（163回目：24.5→26。舵を切ったときの脚の抵抗を入れて、早めに切って小さく回るほうが速くなった。1艇の1周1M 12.64→12.49秒。48回目：25.5→24.5。これより早いと急に大回りになる境目にいて、1m遅らせると1ターン0.25秒速い）、横が SN_L m より内なら 1m あたり SN_IN m 早く（線10〜16mで頂点4〜6m）
  K.MK_LD = 2; K.MK_EF = 30; K.MK_EF7 = 26;   // MK_EF7：絞ったまくり（先マイの型・レバー0.7）の早切り。横17〜26mから手前16〜20mで頂点約2.5m・出口6〜14m
    // 38回目：まくり（全開・半径約21m）は、同じ直線の内の艇すべてより MK_LD m 以上前に出ていれば、マークの手前 MK_EF m（×速さ）で先に切る（横20mから手前24mで頂点約6m。15mでは頂点15m）
  K.SA_LEV = 0.5; K.SA_T = 1.1; // 46回目：差しの型で回り始めに落とすレバーと時間 [s]（0で前の 0.4・1.1秒）。1号艇と2艇・引き波ありで総当たりした値（SK_G2 1.5→1.2・SK_TX 26→20・DS0 22→23 も同じ）。前は39km/hまで失速していた。1艇だけなら0.6が最速だが、引き波を長く踏む
  K.SB_F = 1;                  // 46回目：差しは、内の艇が自分よりこれだけ前なら、まだ回り始めていなくても切ってよい [m]（切ると進みが遅くなり、横が重なる前に後ろへ抜ける）。前は1号艇が切り遅れると差しも一緒に遅れ、空いた内へ入れなかった（0で前の動き）
  K.SK_GP = 0.6; K.SB_M = 0.2; // 51回目：差し構えの間合いに性格を掛ける＝SK_G2＋SK_GP×(1−2×性格)（慎重1.8m・普通1.2m・強気0.6m。0で全員同じ）。切ってよい差 SB_F も、詰めた間合いより SB_M m 小さくする（詰めた艇が切れずに待たないように）
  K.CUT = 5;                  // 63回目：旋回が大きくなった分、どの戦法も切り始めをこれだけ早める [m]（差し構えの基準点・技ターンの入り方にも同じだけ効く）
  K.MK_A = 5;                  // まくりの切り始めを早める量 [m]。63回目：0→5（0だと先マイ・差しより1周1秒以上遅く、9だとまくりが勝ちすぎて1号艇61%）
  // まくり差しの差し場：先行艇（内で自分の −2〜＋8m）のうち一番外の艇との間が MZ_W m 以上
  function mzGap(A, S, d) {
    var dir = sgn(A), L = null, i, O, rl, od;
    for (i = 0; A._os && i < A._os.length; i++) { O = A._os[i]; if (!O || O === S || O.z * dir < 0) continue; rl = (O.x - S.x) * dir; od = O.z * dir; if (od < d - 1 && rl <= -K.MZ_B && rl > -K.MZ_BK && Math.cos(O.psi) * dir > 0) return false; if (od < d - 1 && rl > -K.MZ_B && rl < 8 && (!L || od > L)) L = od; }
    return L != null && d - L >= K.MZ_W;
  }
  function turnCfg(C, d) {
    if (Math.abs(d - C.LANE) <= K.TAC_SW) return C;
    var b = 0; for (var i = 1; i < 3; i++) if (Math.abs(TURNS[i].LANE - d) < Math.abs(TURNS[b].LANE - d)) b = i;
    return turnCfgOf(C, b);
  }
  function turnCfgOf(C, b) {
    if (!C._tc) C._tc = [];
    if (!C._tc[b]) { var o = { ...C }; o._tc = undefined; for (var k2 in TURNS[b]) o[k2] = TURNS[b][k2]; C._tc[b] = o; }
    return C._tc[b];
  }
  var M = [{ x: 150, z: 0 }, { x: -150, z: 0 }];
  // 14回目：進路の判断・譲り合い（plan.js）。なければ13回目と同じ動き
  function pl() { if (typeof PL !== 'undefined') return PL.K.ON ? PL : null; if (typeof require !== 'undefined') { try { var m = require('./plan.js'); return m.K.ON ? m : null; } catch (e) {} } return null; }
  function en_(A) { var E = A.en && A.en.k === A.k && !A.rcv ? (typeof ENT !== 'undefined' ? ENT : require('./entry.js')) : null; return E; }   // 59回目：技ターンの入り方（entry.js）
  var UT_ = (typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./util.js') : UTL), wrap = UT_.wrapStep, clamp = UT_.clamp, sgn = UT_.sgn;
  // 44回目：切り始めの距離の、速さによる倍率（NC_S：0＝速さによらない・1＝速さに比例）
  function ncV(u) { return clamp(1 - K.NC_S * (1 - u / K.NC_U), 0.6, 1.1); }
  function flowS(u) { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }
  // モーター角（左+ rad）→ スティック角（右+ °）：PH.stickToDelta の逆
  function deltaToStick(PH, dl) {
    var lo = 0, hi = 90, want = Math.abs(dl);
    for (var i = 0; i < 30; i++) { var mid = (lo + hi) / 2; if (Math.abs(PH.stickToDelta(mid)) < want) lo = mid; else hi = mid; }
    return (dl > 0 ? -1 : 1) * (lo + hi) / 2;
  }
  // cfg：艇ごとの設定（戦法）。なければ共通の C
  function make(cfg) { return { mode: 'straight', next: 0, t: 0, h0: 0, log: [], cfg: cfg || null, k: 0, ep: null, hold: null, seed: Math.random() * 1000, id: 0, tch: {}, tt: 0, hitT: -99, adj: null, adjK: -1, adjT: -9 }; }
  function seed(A, s) { A.seed = s; A._pOff = null; }
  // persOff（2D版と同じ考え方）：艇ごと・走り直しごとの好み。同じ戦法の艇がみな同じ線に集まらない
  function skGap(A) { return K.SK_G2 + K.SK_GP * (1 - 2 * (A.pers != null ? A.pers : 0.5)); }   // 51回目：差し構えの間合い [m]
  function persOff(A) {
    if (A._pOff == null) { var h = Math.sin(((A.id || 0) * 12.9898 + A.seed * 0.0007 + ((A.cfg || C0).LANE) * 0.131) * 43758.5453); A._pOff = (2 * (h - Math.floor(h)) - 1) * K.P_OFF; }
    return A._pOff;
  }
  // 直線の座標：s＝次のマークへ向かう進み（マークで150）、d＝中央線から外への距離（次のマークの側）
  function sOf(A, x) { return x * sgn(A); }
  function dOf(A, z) { return z * sgn(A); }
  // 決めた進路の、進み s での線
  function laneAt(A, s) {
    var e = A.ep;
    if (!e || e.k !== A.k) return A.hold != null ? A.hold : (A.cfg || C0).LANE;
    if (s <= e.s0) return e.d0;
    var se = e.sm != null ? e.sm : e.s1;
    if (e.ln) return e.d0 + (e.eT - e.d0) * Math.min(1, (s - e.s0) / Math.max(1, se - e.s0));
    return e.d0 + (e.eT - e.d0) * flowS((s - e.s0) / Math.max(1, se - e.s0)) + (e.m0 ? lean(e.m0, s, e.s0, se) : 0);
  }
  // 振りのあるコースの、スタートから1Mまで：ダッシュの艇はスタンドに平行＝中央線に斜めに走っている。その向きを引き継ぐ
  //  slope＝進み1mあたりに外へ動く量。lean＝決めた進路（flowS は横の動き0から始まる）に足す、今の向きから始めるための分
  var CV_ = null;   // 場の形（course.js の V。読み込みの順が後なので、使うときに取る）
  function slope(A, S) { if (!CV_) CV_ = (typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./course.js') : CRS).V; if (A.k !== 0 || !CV_.tilt) return 0; var x = S.u * Math.cos(S.psi) - S.v * Math.sin(S.psi), z = -S.u * Math.sin(S.psi) - S.v * Math.cos(S.psi); return x > 3 ? clamp(z / x, -0.2, 0.2) : 0; }
  // 折れのある場の、スタートから1Mまで：自動の艇が（まだ決めていなければ）向かう位置 m1 と、そこへの傾き
  function goM1(A) { return A && A.k === 0 && A.m1 != null && CV_ && CV_.bend ? A.m1 : null; }
  function lean(m, s, s0, se) { var L = Math.max(1, se - s0), u = clamp((s - s0) / L, 0, 1); return m * L * u * (1 - u) * (1 - u); }
  // 引き波の高さ：横位置 dd（自分の直線の座標）で、前 5・15・25m の一番高いところ（2D版 wakeAhead）。A._wq は sense で渡す
  function wakeAt(A, S, dd) {
    if (!A._wq) return 0;
    var w = 0, dir = sgn(A);
    for (var f = 5; f <= 25; f += 10) w = Math.max(w, A._wq(S.x + dir * f, dir * dd).h);
    return w;
  }
  // outStop（2D版 15_guard）：今の位置から外の狙い tg へ移る途中に引き波があれば、その1m手前で止める
  function outStop(A, S, d, tg) {
    if (!A._wq || tg <= d + 0.5) return tg;
    for (var dd = d + 0.5; dd <= tg; dd += 0.5) if (wakeAt(A, S, dd) >= K.WKX) { A.oStop = (A.oStop || 0) + 1; return Math.max(d, dd - 1); }
    return tg;
  }
  // 先頭か（同じ直線で前 NG_AHEAD m 以内に艇がいない）・迫られている先頭か（2D版 08_tactic の leadChased）
  function isLead(A, S) {
    for (var i = 0; A._os && i < A._os.length; i++) { var O = A._os[i]; if (!O || O === S) continue; var q = other(A, S, O); if (q.same && q.rl > 0 && q.rl < K.NG_AHEAD) return false; }
    return true;
  }
  // レースの1着を走っているか（前の直線・次のターン・その先の直線に、だれもいない）。見える位置だけで決める（手動の艇も数える）
  function isTop(A, S) {
    var dir = sgn(A);
    for (var i = 0; A._os && i < A._os.length; i++) { var O = A._os[i]; if (!O || O === S || O.cap) continue; var x = O.x * dir; if (Math.cos(O.psi) * dir > 0.3 && O.z * dir > -2 ? x > S.x * dir : x > 0) return false; }
    return true;
  }
  function leadChased(A, S) {
    
    if (!isLead(A, S)) return false;
    if (A.k === 0) { var d0 = dOf(A, S.z); for (var j = 0; A._os && j < A._os.length; j++) { var Oj = A._os[j]; if (!Oj || Oj === S) continue; var qj = other(A, S, Oj); if (qj.same && qj.d < d0 - 1 && qj.rl > -K.LC_K1B) return false; } }   // 36回目f2：1周1Mで内の線に艇がいる先頭（前に出たダッシュ）は締めない。内へ寄せるのは絞り（shibori.js）。締めると外の線から先マイの型で切り込み、マーク・帯に当たっていた
    var bk = K.SL && A.k > 0 && isTop(A, S) ? K.SL_BK : K.LC_BACK;   // 1着の艇は、すぐ後ろの艇に内へ入られないように内を締める
    for (var i = 0; A._os && i < A._os.length; i++) { var O = A._os[i]; if (!O || O === S) continue; var q = other(A, S, O); if (q.same && q.rl < 0 && q.rl > -bk) return true; }
    return false;
  }
  // 締める線：IN_LINE。内に並ぶ艇（前後 −1.5〜OVL＋1m）がいればその外 SEP（2D版 innerLine）
  function innerLine(A, S, d) {
    var lim = K.IN_LINE;
    for (var i = 0; A._os && i < A._os.length; i++) { var O = A._os[i]; if (!O || O === S) continue; var q = other(A, S, O); if (q.same && q.d < d - 0.5 && q.rl > -K.IL_BK && q.rl < K.OVL + 1) lim = Math.max(lim, q.d + K.SEP + K.IL_GAP); }
    return lim;
  }
  // 100回目（ユーザー決定）：最後の直線はまっすぐが基本。このままだとゴールまでに抜かれそうな後ろの艇がいて、間に合い、得なときだけ、その艇の前へ寄る。寄る線を返す（なければ null）
  function finBlock(A, S, s, d) {
    var best = null, L = -s; if (L < K.FB_L) return null;   // L：ゴールラインまで [m]（直線の座標 s＝0 がライン）
    for (var i = 0; A._os && i < A._os.length; i++) {
      var O = A._os[i]; if (!O || O === S) continue; var q = other(A, S, O); if (!q.same) continue;
      if (Math.abs(q.rl) < K.OVL + 1 && Math.abs(q.d - d) < K.FB_D) return null;   // 横に並ぶ艇がいるあいだは動かない（当てない）
      if (q.rl > -K.OVL || q.rl < -K.FB_BK) continue;
      var cl = O.u - S.u, gap = -q.rl, D_ = Math.abs(q.d - d), left = gap - cl * L / Math.max(5, O.u);   // left：このまま行くと、ゴールで何m残るか
      if (cl <= 0 || left > K.OVL || D_ > K.FB_D || D_ < 0.5) continue;                // 艇1つ分より残るなら、抜かれそうではない
      var cost = D_ * D_ / (2 * L) + K.FN_W * D_;                                      // 斜めに走る遠回り＋切って遅くなる分 [m]
      if (gap - cl * D_ / K.FB_V - cost < K.OVL + 1) continue;                         // 前へ入り終えるまでに艇1つ分の間が残らない → 切り込みになるので動かない
      if (!best || gap < best.gap) best = { gap: gap, d: q.d };
    }
    return best ? best.d : null;
  }
  // 相手が回り始めにねらう位置（見直した位置 → 決めた進路 → 今の位置）
  function slotOf(A, q) {
    var oA = q.A;
    if (oA && oA.mode === 'straight' && oA.next === A.next) { if (oA.adj != null && oA.adjK === oA.k) return oA.adj; if (oA.ep && oA.ep.k === oA.k) return oA.ep.eT; }
    return q.d;
  }
  // 進入の位置の見直し（2D版 08_tactic refreshPlan の leadChased・stk・soOn。0.25秒ごと、マークの50m手前で固定）
  function adjust(A, S, s, d) {
    var C = A.cfg || C0, base = A.ep && A.ep.k === A.k ? A.ep.eT : C.LANE, dA = base, why = '';
    var lead = isLead(A, S), chased = lead && !(K.SL && A.k > 0 && !K.SL_CH) && leadChased(A, S);
    if (!chased && A.shimeK === A.k) A.shimeK = -1;
    if (chased && C.ST !== 'sashi') { dA = Math.min(dA, innerLine(A, S, d)); why = '締め'; A.shimeK = A.k; }   // 迫られている先頭は舞い幅を取らず内を締める
    else if (C.ST !== 'sashi') {   // 差しは内の艇の後ろをくぐる（くぐれなければ握る）ので外へずらさない（2D版 stkCut。3D版の差しは進入を別に決めている）
      var ahead = [];
      for (var i = 0; A._os && i < A._os.length; i++) { var O = A._os[i]; if (!O || O === S) continue; var q = other(A, S, O); if (q.same && q.rl > 0.5) ahead.push(q); }
      // soOn：すぐ前（SO_AH m）の艇が同じ線か内で、ブイ際（差す隙間がない）→ その外 SO_OFF m へ振る
      var F = null; ahead.forEach(function (q) { if (q.rl < K.SO_AH && (!F || q.rl < F.rl)) F = q; });
      if (F) {
        var fd = Math.min(F.d, slotOf(A, F));
        if (fd <= d + 1 && fd <= K.SO_ROOM) {
          var tg = fd + K.SEP + K.SO_OFF, behind = false, walled = false;
          for (var j = 0; A._os && j < A._os.length; j++) {
            var O2 = A._os[j]; if (!O2 || O2 === S || O2 === F.O) continue; var q2 = other(A, S, O2); if (!q2.same) continue;
            if (q2.rl < 0 && q2.rl > -K.SO_BACK && q2.d < d + 1) behind = true;                          // すぐ後ろの内から迫られている
            if (Math.abs(q2.rl) < K.OVL + 1.5 && q2.d > d && q2.d < tg + K.SEP) walled = true;            // 外に並ぶ艇がいて振れない
          }
          if (!behind && !walled && tg > dA) { dA = tg; why = '外へ振る'; }
        }
      }
      // stk：前（ST_AHEAD m）の艇と同じ線を狙っていれば、その外 SEP＋1.5m へずらす（1列に並んで前の艇のターンを待たない）
      for (var it = 0; it < 4; it++) {
        var blk = null; ahead.forEach(function (q) { if (!blk && q.rl < K.ST_AHEAD && Math.abs(slotOf(A, q) - dA) < K.SEP + 1) blk = q; });
        if (!blk) break;
        dA = slotOf(A, blk) + K.SEP + 1.5; why = 'ずらす';
      }
      var P_ = pl();
      if (P_) dA = crossStop(P_, A, S, s, d, clamp(dA, K.LO, K.HI));   // 14回目：外へ移る途中の引き波は、横切る損が性格で決まる許容を超えるなら越えない
      else if (!lead) dA = outStop(A, S, d, clamp(dA, K.LO, K.HI));   // 外へ移る途中の引き波は越えない
    }
    A.adj = clamp(dA, K.LO, K.HI); A.adjK = A.k; A.adjWhy = why;
  }
  // 相手の情報（自分の直線の座標で）
  function other(A, S, O) {
    var dir = sgn(A), oA = O._A;
    var same = Math.cos(O.psi) * dir > 0.3 && O.z * dir > -2;  // 同じ直線を同じ向きに走っている
    var rl = (O.x - S.x) * dir, od = dOf(A, O.z);
    var planned = !!(oA && oA.ep && oA.mode === 'straight' && oA.next === A.next && oA.ep.k === oA.k);
    var m = same ? slope(A, O) : 0, g1 = same && O !== S ? goM1(oA) : null; if (g1 != null) m = (g1 - od) / Math.max(20, 150 - K.APPROACH - sOf(A, O.x));
    return { O: O, A: oA, same: same, rl: rl, d: od, m: m, slot: planned ? oA.ep.eT : m ? Math.max(K.LO, od + m * Math.max(0, 150 - K.APPROACH - sOf(A, O.x))) : od, planned: planned, g1: g1 };   // m：斜めに走っている艇（まだ決めていない）は、そのまま行った先を見る
  }
  // entryPlan（2D版 15_guard と同じ決め方）：次のマークの回り始めの位置（APPROACH m 手前の横位置）eT を1回だけ決める
  //  候補：戦法の線＋好み／今の位置／近くの艇の決めた位置（まだなら今の位置）の内外 SEP＋EP_GAP
  //  罰点：基準からの差×EP_WI＋横へ動く量×EP_WM＋前の艇の引き波（進路6点で重なる割合×EP_WK×近さ）＋横に並ぶ艇と同じ位置・前を横切る（不可）
  function entryPlan(A, S, OS) {
    var r = evalPlan(A, S, OS);
    A.ep = { k: A.k, eT: r.c, s0: r.s0, d0: r.d0, s1: r.s1, sm: r.sm, cost: r.cost, m0: r.m0, ln: r.ln }; A.epT = A.tt;
  }
  // 前の艇（同じ直線・前 1.5〜XLOOK m）：横切る損に使う。lane(s)＝その艇の決めた線（まだなら今の位置）
  function fronts(A, S, OS) {
    var a = [];
    for (var i = 0; OS && i < OS.length; i++) {
      var O = OS[i]; if (!O || O === S) continue; var q = other(A, S, O); if (!q.same || q.rl <= 1.5) continue;
      (function (q) { a.push({ rl: q.rl, U: Math.hypot(q.O.u, q.O.v), lane: q.planned ? function (ss) { return laneAt(q.A, ss); } : q.m ? function (ss) { return q.d + q.m * Math.max(0, ss - sOf(A, q.O.x)); } : function () { return q.d; } }); })(q);
    }
    return a;
  }
  // 進路の評価：候補（位置 c × 移る形 sm）ごとの罰点。keep＝今の計画の位置（判断し続けるとき、乗り換えるかの比べる相手）
  //  14回目：前の艇の引き波は「筋に乗る損」（EP_WK）と「横切る損」（PL.crossCost）を、性格の重み（慎重1.4〜強気0.6）で足す。outStop はしない
  function evalPlan(A, S, OS, keep) {
    var C = A.cfg || C0, s = sOf(A, S.x), d = dOf(A, S.z), ln = K.SL && A.k > 0 && !A.fin, g1 = A.fin ? null : goM1(A), s1 = A.fin ? K.FN_S : ln ? K.SL_S1 : g1 != null ? K.BD_S1 : 150 - K.APPROACH, P_ = pl(); if (g1 != null) ln = true;   // 折れのある場の1Mまで：ラインを越えたら、すぐ1マークの方を向いてまっすぐ（S字に寄せると、切る角度が大きくなって遅くなる）
    if (ln && g1 == null && A.slK !== A.k) { A.slK = A.k; A.slD = clamp(d, K.SL_LO, K.SL_HI); }
    var ei = A.fin ? d : ln && g1 == null ? A.slD : clamp(C.LANE + persOff(A), K.LO, K.HI), wi = A.fin ? K.FN_W : K.EP_WI, wm = A.fin ? 0 : K.EP_WM;   // 最後の直線は、次のターンの線ではなく今の位置が基準
    var lead = isLead(A, S);
    if (!A.fin && !(ln && g1 == null && !K.SL_CH) && lead && leadChased(A, S) && C.ST !== 'sashi') { ei = Math.min(ei, innerLine(A, S, d)); A.shimeK = A.k; }   // 迫られている先頭は内の線を保つ（2D版と同じ）
    var near = [];
    for (var i = 0; OS && i < OS.length; i++) { var O = OS[i]; if (!O || O === S) continue; var q = other(A, S, O); if (q.same && Math.abs(q.rl) < K.EP_LOOK) near.push(q); }
    var m0 = A.fin ? 0 : slope(A, S), dg = m0 ? Math.max(K.LO, d + m0 * (s1 - s)) : d; if (g1 != null) { dg = g1; m0 = 0; }   // dg：舵を切らずに行った先（向きが中央線に平行なら今の位置）
    var cands = [ei, dg];
    if (P_) { var vd = sgn(A) * (-S.u * Math.sin(S.psi) - S.v * Math.cos(S.psi)); cands.push(d + vd * P_.K.HOLD_T); }   // 14回目：今の横の動きのまま止まる位置（動いている途中で止めると戻りが出るため）
    near.forEach(function (q) { cands.push(q.slot + K.SEP + K.EP_GAP, q.slot - K.SEP - K.EP_GAP); });
    var shapes = [s1];
    if (P_ && !ln && s + P_.K.SHORT < s1 - 5) shapes.push(s + P_.K.SHORT);   // 早めに一気に移る形
    var FR = P_ ? fronts(A, S, OS) : null, ww = P_ ? P_.wWave(A) : 1;
    function costOf(c, sm) {
      var cost = wi * Math.abs(c - ei) + wm * Math.abs(c - dg), wk = 0;
      var my = function (ss) { return ss >= sm ? c : d + (c - d) * (ln ? (ss - s) / Math.max(1, sm - s) : flowS((ss - s) / Math.max(1, sm - s))) + (m0 ? lean(m0, ss, s, sm) : 0); };
      for (var j = 0; j < near.length; j++) {
        var q = near[j];
        if (Math.abs(q.rl) < K.OVL + K.EP_SIDE && Math.abs(c - q.slot) < K.SEP + 0.5) cost += 1000;   // 横に並ぶ艇と同じ位置
        if (Math.abs(q.rl) < K.OVL + 1 && (q.d - d) * ((q.m && !q.planned || q.g1 != null ? q.slot : q.d) - c) < 0) cost += 1000;                  // 横に並ぶ艇の前を横切る
        if (q.rl > 1.5 && q.rl < K.EP_WKL) {                                                        // 前の艇の引き波の筋に乗る
          var hit = 0;
          for (var m = 1; m <= 6; m++) {
            var sj = s + (s1 - s) * m / 6, mm = my(sj);
            var od = q.planned && sj >= q.A.ep.s0 ? laneAt(q.A, Math.min(sj, s + q.rl)) : q.d;
            if (Math.abs(mm - (q.m && !q.planned ? od + q.m * Math.max(0, sj - sOf(A, q.O.x)) : od)) < K.EP_WW) hit++;   // 84回目：真後ろの泡の筋だけ（2m横では損は0。検証/calib.js）。EP_WK も測った値（約90m付いて走ると、間10mで2.1m・20mで1.1m）
          }
          wk += K.EP_WK * (1 - q.rl / K.EP_WKL) * hit / 6;
        }
      }
      if (FR) wk += P_.crossCost(s, s1, my, FR).cost;   // 前の艇の波を横切る
      return cost + ww * wk;
    }
    var best = null, bsm = s1, bc = Infinity;
    for (var ci = 0; ci < cands.length; ci++) {
      var c = clamp(cands[ci], K.LO, K.HI);
      for (var si = 0; si < shapes.length; si++) { var sh = si ? Math.min(s1, Math.max(shapes[si], s + P_.K.SHORT_R * Math.abs(c - d))) : shapes[si], cs = costOf(c, sh); if (cs < bc - 1e-9) { bc = cs; best = c; bsm = sh; } }   // 66回目：大きく寄せるときは、その分長い距離で
    }
    if (!P_ && !lead) best = outStop(A, S, d, best);   // 13回目まで：外へ移る途中の引き波は越えない（2D版 outStop）
    var kc = null;
    if (keep != null) { var ksm = Math.max(s + 5, Math.min(s1, A.ep.sm != null ? A.ep.sm : s1)); kc = costOf(keep, ksm); kc = { cost: kc, sm: ksm }; }
    return { c: best, sm: bsm, cost: bc, s0: s, d0: d, s1: s1, m0: m0, keep: kc, ln: ln };
  }
  // 14回目：判断し続ける（出口から RE_DT 秒ごと、見直しの区間 ADJ0 の手前まで）。今の計画より MARGIN（性格）以上よく、前の乗り換えから HOLD 秒たっていれば乗り換える
  function replan(P_, A, S, OS) {
    var r = evalPlan(A, S, OS, A.ep.eT);
    if (Math.abs(r.c - A.ep.eT) < 0.5 && Math.abs(r.sm - r.keep.sm) < 1) return;
    // 今動いている向きと逆へ戻す乗り換えは、余裕を REV 倍にする（行って戻るふらつきを防ぐ）
    var d = dOf(A, S.z), mv = sgn(A) * (-S.u * Math.sin(S.psi) - S.v * Math.cos(S.psi)), rev = mv * (r.c - d) < 0 && Math.abs(mv) > 0.3 ? P_.K.REV : 1;   // mv：今の横の速さ [m/s]
    if (r.cost < r.keep.cost - P_.margin(A) * rev && A.tt - (A.epT || -99) >= P_.K.HOLD) {
      if (A.onSw) A.onSw(d, A.ep.eT, r.c, r.keep.cost, r.cost, sOf(A, S.x));
      A.ep = { k: A.k, eT: r.c, s0: r.s0, d0: r.d0, s1: r.s1, sm: r.sm, cost: r.cost, m0: r.m0, ln: r.ln }; A.epT = A.tt; A.swN = (A.swN || 0) + 1;
    }
  }
  // 14回目：見直し（締め・ずらす・外へ振る）で外へ移るとき、前の艇の波を横切る損が許容（性格）を超えるなら、越えない所で止める（outStop の置き換え）
  function crossStop(P_, A, S, s, d, tg) {
    if (tg <= d + 0.5) return tg;
    var FR = fronts(A, S, A._os); if (!FR.length) return tg;
    var se = s + 40, ok = P_.crossOK(A), ww = P_.wWave(A);
    for (var dd = tg; dd > d + 0.5; dd -= 0.5) {
      var my = function (ss) { return ss >= se ? dd : d + (dd - d) * flowS((ss - s) / (se - s)); };
      if (ww * P_.crossCost(s, se, my, FR).cost <= ok) { if (dd < tg) A.oStop = (A.oStop || 0) + 1; return dd; }
    }
    A.oStop = (A.oStop || 0) + 1;
    return d;
  }
  // 21回目：このまま回るとマークの内側を通るとき、外側の点（マークから PS_C m）をちょうど通るモーター角 [rad] を返す。通れるなら null
  //  今の位置から、進んでいる向きに接してその点を通る円の半径 ρ＝|q|²/(2·左への距離)。要る回頭＝速さ/ρ
  // 55回目：Vモンキーのターンだけ使う差しの型の値（1艇・平水で1400通りから選んだ。艇首が軽くよく回るので、ふつうの値だとマークの内側へ入りそうになって舵を戻し、出口で膨らむ）
  K.V = { DS0: 22.4, DS_IN: -0.24, SA_LEV: 0.478, SA_T: 0.91, PS_C: 2, PS_SS: 0.197, XC: 0.746, EX_PRE: 0.521 };
  function kv(S, n) { return S.tk === 2 && S.tOn && K.V[n] != null ? K.V[n] : K[n]; }
  function passDelta(A, S) {
    var dir = sgn(A), V = Math.hypot(S.u, S.v), T = K.PS_T, d0 = dOf(A, S.z); if (d0 < 0.3 || V < 3) return null;
    if (A.rd && S.psi - A.h0 < -Math.PI / 3) return null;   // 40回目：回り直しの前半（マークに背を向けている間）は、いっぱいに切って小さく回る
    var ch = S.psi + Math.atan2(S.v, Math.max(1, S.u)) - (dir > 0 ? 0 : Math.PI), cm = ch + S.r * T / 2;
    var s = sOf(A, S.x) + V * Math.cos(cm) * T, d = d0 - V * Math.sin(cm) * T, c1 = ch + S.r * T;   // T 秒先の位置と向き
    var qs = 150 + kv(S, 'PS_C') - s, qd = -d, cs = Math.cos(c1), sn = Math.sin(c1);
    var al = qs * cs - qd * sn, nl = -qs * sn - qd * cs;                                           // その点の前・左の成分
    if (al <= 0.5 || d <= 0) return null;
    var rT = nl > 0.05 ? 2 * nl * V / (qs * qs + qd * qd) : 0;
    return rT / (kv(S, 'PS_SS') * Math.max(5, S.u)) + K.PS_KR * (rT - S.r);
  }
  // 40回目：出口で中心線の向こう XC m へ出られる円より小さく回るとき、そのモーター角 [rad]。足りていれば大きな値を返すので、呼ぶ側で小さいほうを使う
  function exitDelta(A, S) {
    var XC = A.rd ? K.RD_XC : kv(S, 'XC');
    var dir = sgn(A), V = Math.hypot(S.u, S.v), T = K.PS_T, d0 = dOf(A, S.z), s0 = sOf(A, S.x); if (V < 3 || s0 < 150 || d0 < -XC) return null;
    var ch = wrap(S.psi + Math.atan2(S.v, Math.max(1, S.u)) - (dir > 0 ? 0 : Math.PI)), cm = ch + S.r * T / 2, c1 = ch + S.r * T; if (c1 < 0) return null;
    var d = d0 - V * Math.sin(cm) * T, nd = d + XC; if (nd <= 0) return null;
    var rT = c1 >= Math.PI ? 0 : V * (1 + Math.cos(c1)) / nd;
    return rT / (kv(S, 'PS_SS') * Math.max(5, S.u)) + K.PS_KR * (rT - S.r);
  }
  // 41回目：前の艇の艇尾の横を押し続けていたら、落とすレバー。なければ null
  function jam(A, S, dt) {
    if (!A._os) return null; var c = Math.cos(S.psi), sn = Math.sin(S.psi), hit = false;
    for (var i = 0; i < A._os.length && !hit; i++) { var O = A._os[i]; if (!O || O === S) continue; var dx = O.x - S.x, dz = O.z - S.z; if (dx * dx + dz * dz > 20) continue; var f = dx * c - dz * sn, l = -dx * sn - dz * c; hit = f > K.JM_F0 && f < K.JM_F1 && Math.abs(l) < K.JM_L && Math.hypot(dx, dz) < K.HIT_D + 0.2; }
    A.jmT = hit ? (A.jmT || 0) + dt : Math.max(0, (A.jmT || 0) - dt * 2);
    if (A.jmT > K.JM_T) { A.jmE = A.tt + K.JM_HOLD; A.jmT = Math.min(A.jmT, K.JM_T + 0.1); }
    if (A.jmE != null && A.tt < A.jmE) { A.jmN = (A.jmN || 0) + dt; return K.JM_LEV; }
    return null;
  }
  // 56回目：差しの入り方で内へ寄せるときの内側の限り。前へ ov m 以上離れた艇（艇が重ならない）なら、その後ろを横切ってよい
  function xlo(A, S, d, ov) { var lo = K.LO; for (var i = 0; A._os && i < A._os.length; i++) { var O = A._os[i]; if (!O || O === S) continue; var q = other(A, S, O); if (q.same && q.d < d && q.rl > -(K.IF_CLR + Math.max(0, S.u - O.u) * K.IF_TAU) && q.rl < ov) lo = Math.max(lo, q.d + K.SEP - 0.2); } return lo; }
  // 40回目：向きは回り終えたのにマークの手前側にいて、右へよけても先端に当たる
  function noClear(A, S) { var L = Math.max(0, sOf(A, S.x) - 151 - 0.3 * Math.max(0, S.u)); return dOf(A, S.z) + K.XC > L * L / K.XC_L; }
  // 40回目：同じマークの回り直しを始める（ターンのまま、向きの数え方を1周戻す）
  function redo(A, S) {
    var rel = wrap(S.psi - (sgn(A) > 0 ? 0 : Math.PI)); if (rel > Math.PI / 2) rel -= 2 * Math.PI;
    A.mode = 'turn'; A.h0 = S.psi - rel; A.t = 99; A.rd = true; A.rdN = (A.rdN || 0) + 1; A.wsT = 0; A.rcv = 0; A.tch = {}; A.tdL = null; A._mg = null; A.ep = null;
    if (!A.tc) A.tc = turnCfgOf(A.cfg || C0, 1);
  }
  // 次のマークと走る線：0 → 1M（スタンド側 z=+d、+x方向）、1 → 2M（バック側 z=−d、−x方向）
  // 折れた帯が張り出している直線（course.js の warp）：艇の位置と向きを、帯に沿って伸ばした座標へ写してから、いつもの drive を使う
  var BP = [];
  function flat(O, i, dir) {
    if (!O || O.z * dir < 0) return O; var w = CC_.warp(O.x, dir); if (!w.z && !w.k) return O;
    var p = BP[i] = Object.assign(BP[i] || {}, O); p.z = O.z - w.z; p.psi = O.psi + Math.atan(w.k); return p;
  }
  function bent(PH, A, S, dt) {
    if (!CC_) CC_ = typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./course.js') : CRS;
    var dir = sgn(A); if (!(CC_.V.bend < 0 && dir > 0) || A.mode !== 'straight' || A.pre || A.wd) return drive(PH, A, S, dt);
    var os = A._os, wq = A._wq, P = null, i, L = null;
    if (os) { L = []; for (i = 0; i < os.length; i++) { L[i] = flat(os[i], i, dir); if (os[i] === S) P = L[i]; } }
    if (!P) P = flat(S, 9, dir);
    A._os = L; if (wq) A._wq = function (x, z) { return wq(x, z * dir > 0 ? z + CC_.warp(x, dir).z : z); };
    A._rw = A.wkz ? { S: S, os: os } : null; var o = drive(PH, A, P, dt); A._rw = null; A._os = os; A._wq = wq; return o;
  }
  var CC_ = null;
  // 1コマの操作。転覆した艇が水面にあるときだけ、避ける操作（wreck.js）を重ねる
  function step(PH, A, S, dt) {
    var o = bent(PH, A, S, dt), tl = Math.abs(S.phi) + Math.max(0, S.p * Math.sign(S.phi)) * K.CP_L;
    if (A.wk) {
      if (A.wkz && A.mode === 'turn') o = WR_.orbit(PH, A, S, A._os, sgn(A), o, dt); else A.wkI = null;   // 帯が効くまでは、いつもどおり回り、ぶつかりそうなときだけ避ける（guard）
      var lv = A.wkz && !A.slw ? WR_.follow(S, A._os) : null; if (lv != null) o.r = Math.min(o.r, lv);
      o = WR_.guard(PH, A, S, A._os, o, dt, A.wkz);
    }
    // 傾きすぎて転覆しそうなら、気づいてから CP_T 秒後にハンドルとレバーを戻す
    A.cpT = !A.pre && tl > K.CP_A * D ? (A.cpT || 0) + dt : 0;
    if (A.cpT > K.CP_T) { var ck = clamp((tl / D - K.CP_A) / K.CP_W, 0, 1); o.th *= 1 - ck; o.r *= 1 - (1 - K.CP_R) * ck; }
    return o;
  }
  function drive(PH, A, S, dt) {
    if (A.k > 0 && A.cfg2) { A.cfg = A.cfg2; A.cfg2 = null; } var C = A.cfg || C0;   // 74・87回目：2つ目のターンからは、全艇が先マイの型・LANE2 の線（world.js の tactic）
    A.tt = (A.tt || 0) + dt;
    var m = M[A.next], c = Math.cos(S.psi), sn = Math.sin(S.psi);
    var dx = m.x - S.x, dz = m.z - S.z;
    var f = dx * c - dz * sn, l = -dx * sn - dz * c; // 前・左の成分
    var TK = A.tk && A.tt < A.tk.tE ? A.tk : null;   // 42回目：先読みで選んだ手（think.js）
    if (A.mode === 'straight') {
      var dir = sgn(A), s = sOf(A, S.x), d = dOf(A, S.z);
      var course = S.psi + Math.atan2(S.v, Math.max(1, S.u)); // 実際に進んでいる方向
      // 進路を決める（直線を向いた順に。当てられたら RELANE 秒後に決め直す）
      var faced = Math.cos(course) * dir >= Math.cos(K.EP_ANG * D) && s > -150 + K.EP_MIN;
      // 最後の直線（レースのときだけ A.fin が立つ）：遠回りしないよう、直線を向いた位置のまま行くのが基本。33回目i：ただし縛らない。前の艇の引き波や遅い艇を避けたほうが得なら動く（evalPlan の fin）。迫られていて自分が引き波の中でなければ、締めもする
      if (!A.fin) A.finD = A.fb0 = null; else if (faced && A.finD == null) A.hold = A.finD = d;
      var due = A.pre ? false : !A.ep || A.ep.k !== A.k || (A.replan && A.tt - A.hitT > K.RELANE);
      if (due && (faced || !A.fin && s > -150 + K.EP_FLOW) && s < (A.fin ? K.FN_S - 30 : 150 - K.APPROACH - 10)) { entryPlan(A, S, A._os); A.replan = false; A.reT = A.tt; }
      else { var P1 = pl(); if (P1 && A.ep && A.ep.k === A.k && s < (A.fin ? K.FN_S - 30 : K.ADJ0) && A.tt - (A.reT || -99) >= P1.K.RE_DT) { A.reT = A.tt; replan(P1, A, S, A._os); } }
      // 前を見る点：決めた進路の LOOK m 先。内へ入る／外へ出るときは横に並ぶ艇を越えない（ifClr・cutClr）
      if (A.ep && A.ep.k === A.k && s >= K.ADJ0 && s < K.ADJ1 && A.tt - A.adjT >= 0.25) { A.adjT = A.tt; adjust(A, S, s, d); }
      if (A.adjK !== A.k) A.adj = null;
      var slm = K.SL && A.k > 0, LK = slm ? K.SL_LK : C.LOOK, tgt = laneAt(A, s + LK), lo = K.LO, hi = K.HI;
      if (A.adj != null && (!slm || K.SL_AD) && s + LK > A.ep.s1) tgt = A.adj; var g1 = goM1(A), bk = g1 != null && !A.pre ? Math.min(1, LK / Math.max(LK, K.BD_S1 - s)) : 0; if (bk) { var bT = A.adj != null && s + LK > 150 - K.APPROACH ? A.adj : A.ep && A.ep.k === A.k ? A.ep.eT : g1; tgt = d + (bT - d) * bk; }   // bk：1マークの手前の点へ、今いる所からまっすぐ向かう（決めた線へ戻ろうとすると、遅れた分だけ大きく切って隣に寄る）
      if (A.fin && A.finD != null) { var fb = finBlock(A, S, s, d); if (fb != null) { if (A.fb0 == null) A.fb0 = A.finD; A.fbD = clamp(fb, A.fb0 - K.FB_D, A.fb0 + K.FB_D); A.fbE = A.tt + K.FB_T; } if (A.fbE > A.tt) { tgt = A.finD = A.hold = A.fbD; A.fbT = (A.fbT || 0) + dt; } }   // 100回目：最後の直線はまっすぐ。抜かれそうな後ろの艇の前へだけ動く
      for (var i = 0; A._os && i < A._os.length; i++) {
        var O = A._os[i]; if (!O || O === S) continue; var q = other(A, S, O); if (!q.same) continue;
        var close = Math.max(0, S.u - O.u), qd = q.d + (q.m || 0) * C.LOOK / 2;   // qd：斜めに走っている艇は、約1秒先（LOOK の半分＝20m先）にいる所で見る
        if (q.d < d && q.rl > -(K.IF_CLR + close * K.IF_TAU) && q.rl < K.CUT_CLR) lo = Math.max(lo, qd + K.SEP + 0.2); // 内に並ぶ艇
        if (q.d > d && Math.abs(q.rl) < K.OVL + 1) hi = Math.min(hi, qd - K.SEP - 0.2);                                    // 外に並ぶ艇
      }
      // 差しの進入（2D版 08_tactic の sashi・tuck と同じ考え方）：マークの APPROACH m 手前から、
      //  内に TUCK_GAP m 以上前へ出た艇がいれば、その艇の線（艇尾の後ろ）へ寄せてくぐる。並んでいる内の艇の内へは入らない
      //  くぐる艇がいない：内に並ぶ艇がいれば握る（まくりの回り方）、内の艇がみな後ろ（自分が先頭）なら先マイの回り方。内に誰もいなければ差しのまま
      if (A.cfgM && !A.pre) { var SH_ = typeof SHB !== 'undefined' ? SHB : require('./shibori.js'); if (SH_.favor(A, S, A._os, dir, s, d)) { A.cfg = C = A.cfgM; A.cfgM = null; if (A.cfg2) A.cfg2 = Object.assign({}, A.cfg2, { ST1: 'makuri' }); A.xp = null; A.replan = true; A.sw = 1; } }   // 差しの艇も、まくりが有利ならまくる
      A.sashiT = null; A.sk = false; A.skO = null;
      if (C.ST === 'sashi' && s > 150 - K.APPROACH - 40) {
        var tg = null, side = false, behind = false, sq = null;
        for (var si = 0; A._os && si < A._os.length; si++) {
          var Os = A._os[si]; if (!Os || Os === S) continue; var qs = other(A, S, Os); if (!qs.same || qs.d > d - 1) continue;
          if (qs.rl >= K.TUCK_GAP && qs.rl < K.EP_LOOK) { if (!tg || qs.d > tg.d) tg = qs; }
          else if (qs.rl >= K.EP_LOOK) continue;   // 24回目：遠く前の艇を「並んでいる」と数えていた
          else if (qs.rl > -K.OVL) { side = true; if (!sq || qs.d > sq.d) sq = qs; }
          else if (qs.rl > -20) behind = true;
        }
        // 構え：並んでいる一番近い内の艇が SK_GAP m 前へ出るまで、マークの SK_S m 手前からレバーを落とす（内の艇が回り始めたあとは other() の same から外れて終わる）
        var skq = sq && (!tg || sq.d > tg.d) ? sq : tg && tg.rl < K.SK_GAP ? tg : null;
        // 36回目d：構える相手（すぐ内の艇）が自分も差し構えで下がっているなら、その後ろに付くと二重に落ちる（2コース・3コースの両方が差しのとき、3号艇は50km/hで1Mへ入っていた）→ 構えずに握る（まくりの回り方）
        //  自分が先に構えていても、内の艇が構えたらやめる。やめたら、このマークでは構え直さない
        if (skq && skq.O && skq.O._A && skq.O._A.sk) { A.skX = A.k; if (A.skK === A.k) A.skK = null; }
        if (A.skX === A.k) skq = null;
        if (skq && (A.skK === A.k || d <= K.SK_DM) && s > 150 - K.SK_S && skq.rl > -K.SK_BK) { A.skK = A.k; A.sk = true; side = false; tg = tg || skq; }
        A.skO = sq && (!tg || sq.d >= tg.d) ? sq : tg;   // 31回目：間合いを取る相手＝一番外の内の艇
        if (tg) { A.sashiT = 'sashi'; if (s > 150 - K.APPROACH) tgt = Math.max(lo, Math.min(d + 2, tg.d)); }
        else if (side) A.sashiT = 'makuri';
        else if (behind) A.sashiT = 'sen';
      }
      if (lo > hi) tgt = d; else tgt = clamp(tgt, Math.min(lo, Math.max(d, K.LO)), Math.max(hi, Math.min(d, K.HI)));
      var P5 = pl(), ys = P5 && P5.yose && !(slm && !K.SL_YS) && !(TK && TK.ns) && !A.pre && !A.rcv && !A.wd && !A.fin && A.skK !== A.k ? P5.yose(A, S, A._os, dir, s, dt) : null;   // 34回目：並んだ艇へ寄せる（舞い幅を消す・絞る）
      if (ys != null) { tgt = clamp(ys, K.LO, K.HI); A.ysT = (A.ysT || 0) + dt; }
      var SQ_ = typeof SHB !== 'undefined' ? SHB : typeof require !== 'undefined' ? (function () { try { return require('./shibori.js'); } catch (e) { return null; } })() : null;   // 36回目e：内の艇より前に出たまくりは、内へ絞って先に回る（shibori.js）
      var sqz = SQ_ && !(TK && TK.ns && A._sqK !== A.k) && C.ST === 'makuri' && !A.mz && !A.pre && !A.rcv && !A.wd && !A.fin ? SQ_.lane(A, S, A._os, dir, s, d, dt) : null;
      if (sqz != null) tgt = sqz;   // 45回目：内の艇との間は shibori.js が見る（lo で止めると、4m以上前に出ないと絞れなかった）
      // 33回目k：横から寄せられたら、握ったまま空いている側へよける（plan.js の dodge）。差し構え・ラインまで・立て直しの間は使わない
      var P4 = pl(), dg = P4 && P4.dodge && !A.pre && !A.rcv && A.skK !== A.k ? P4.dodge(A, S, A._os, dir) : null, look = sqz != null ? SQ_.K.LOOK : LK;
      if (dg) { tgt = dg.d; look = P4.K.DG_LOOK; if (A.finD != null) A.hold = A.finD = dg.d; A.dgT = (A.dgT || 0) + dt; }
      var pz = P4 && P4.pressed && !A.pre && !A.rcv ? P4.pressed(A, S, A._os, dir) : null;   // 33回目z：並んで押し合い、艇首側を押されている → 押されるほうへ逃げる
      if (pz != null) { tgt = pz; look = P4.K.DG_LOOK; if (A.finD != null) A.hold = A.finD = pz; A.prT = (A.prT || 0) + dt; }
      if (A.wd) { if (A.wdT == null) A.wdT = A.tt; var wd1 = A.tt - A.wdT < K.WD_T; tgt = wd1 ? d : Math.min(K.WD_D, Math.max(d, hi)); dg = null; pz = null; look = C.LOOK; }   // 33回目z：競走をやめた艇は、まず WD_T 秒ゆるめて艇団を先に行かせ、外に並ぶ艇がいなくなってから大外へ
      if (C.ST === 'sashi' && (A.sashiT === 'sashi' || A.saK === A.k) && !dg && !pz && !A.wd && !A.rcv && f > 0 && f < K.SA_F) { var lo2 = K.LO; for (var ai = 0; A._os && ai < A._os.length; ai++) { var Oa = A._os[ai]; if (!Oa || Oa === S) continue; var qa = other(A, S, Oa); if (qa.same && qa.d < d && qa.rl > -(K.IF_CLR + Math.max(0, S.u - Oa.u) * K.IF_TAU) && qa.rl < K.SA_OV) lo2 = Math.max(lo2, qa.d + K.SEP + 0.2); } var sat = Math.max(lo2, K.SA_MAX - 0.5); if (sat < tgt) { tgt = sat; look = Math.min(look, K.SA_LOOK); A.saK = A.k; } }   // 38回目：差しの型で回れる横まで寄せてから切る（内の艇が回り始めて差しの相手でなくなっても、切るまで寄せ続ける＝saK）
      if (!A.pre && tgt < K.PZ_LO && d > -0.3) tgt = K.PZ_LO;
      // 56回目：1周1Mの差しの入り方（sashi1m.js が先読みで選ぶ）。A.xp＝選んだ入り方。線・切り始め・回り始めのレバーだけを決め、回り方は今までの型のまま
      var XP = A.xp && A.k === (A.xp.k || 0) && !A.pre && !A.rcv && s > A.xp.s0 ? A.xp : null; if (XP) { tgt = Math.max(bk && XP.ld ? d + (XP.dT - d) * bk : XP.dT != null ? XP.dT : A.xpD != null ? A.xpD : (A.xpD = d), xlo(A, S, d, XP.ov)); look = XP.lk; if (!bk && hi < K.HI) tgt = Math.min(tgt, Math.max(d, hi));
        if (slm && XP.k) { if (A.xpO !== XP) { A.xpO = XP; A.xpA = { s: s, d: d }; } look = 40; tgt = Math.max(lo > hi ? d : lo, A.xpA.d + (XP.dT - A.xpA.d) * Math.min(1, (s + look - A.xpA.s) / Math.max(20, K.SL_S1 - A.xpA.s))); if (hi < K.HI) tgt = Math.min(tgt, Math.max(d, hi)); } }
      if (A.wk) { var RW = A.wkz ? A._rw : null, wo = RW ? CC_.warp(S.x + dir * 35, dir).z : 0, wt = RW ? WR_.lane(RW.S, RW.os, dir, RW.S.z * dir, tgt + wo, true) - wo : WR_.lane(S, A._os, dir, d, tgt, A.wkz);   // RW：帯（band.js）は元の座標で決まっている
        if (wt !== tgt) { tgt = wt; look = Math.min(look, 35); } }   // 転覆した艇の外を通る（wreck.js）
      A.tgt = tgt;
      var tx = S.x + dir * look, tz = dir * tgt;
      var wr = !A.pre && !A.rcv && d < -0.3 && s > -125 && Math.abs(S.x) < 145;
      if (wr) { A.wrT = (A.wrT || 0) + dt; if (Math.abs(S.x - K.WR_X) < K.WR_W) { tx = K.WR_X + dir * 4; tz = dir * 8; } else { tx = K.WR_X - 0; tz = -dir * 7; } }
      // 11回目：接触などでマークを回り切れず、壁の反対側（来た側）へ出てしまったとき（マークの当たり判定を入れたので、すり抜けられない）
      //  ① マークの奥（12m後ろ）へ回り込む → ② マークの外を回って正しい側（横7m）へ出る → ③ 横2m以上で普段の直線に戻る。その間はレバー50%
      if (!A.pre && !A.wd && !A.rcv && A.k > 0 && d < -0.3 && s < -150 + 25) { A.next = 1 - A.next; A.k--; redo(A, S); return drive(PH, A, S, 0); }
      var rcv = A.rcv || (d < -0.3 && s < -150 + 25 ? 1 : 0);
      if (rcv) {
        if (d >= 2) rcv = 0;
        else if (rcv === 1 && (d >= 0 ? s < -150 : -(s + (-151.5 - s) * -d / (6 - d)) >= 150 + K.RC_CLR)) rcv = 2;   // 今の位置から（-151.5, 6）への直線が、マークの外を通る
        else if (rcv === 2 && s > -149 && d < 0) rcv = 1;   // 24回目：マークの手前側（来た側）へ出てしまったら、奥へ回り直すところからやり直す
      }
      A.rcv = rcv;
      if (rcv) { var ps = rcv === 1 ? -157 : -151.5, pd = rcv === 1 ? -2 : 6; tx = ps * dir; tz = pd * dir; A.rcvN = (A.rcvN || 0) + dt; }
      var want = Math.atan2(-(tz - S.z), tx - S.x); // 進みたい方向（左回り+）
      // 23回目：遅いとき・中央の壁ぎわでは、進んでいる向きではなく艇首の向きで合わせる（壁に艇首を押し付けたまま横へずれていると、進む向きは合って見えて舵を切らなかった）
      var wS = (S.bar > 0 || (Math.abs(S.z) < 1.0 && Math.abs(S.x) < 150) ? 0 : clamp((S.u - 4) / 6, 0, 1));
      var e = wrap(want - S.psi - wS * wrap(course - S.psi));
      var exk = K.EX_T && A.exT != null ? clamp(1 - (A.tt - A.exT) / K.EX_T, 0, 1) * K.EX_W : 0;   // 33回目w
      if (exk > 0) e = e + (wrap(want - S.psi - S.r * K.EX_TL) - e) * exk;
      if (rcv === 1 && e < -0.6 && d < 0 && s > -150) e += 2 * Math.PI;   // 帯の手前側で逆を向いているときは、帯から離れる向き（左）に回る
      if (wr && Math.abs(S.x - K.WR_X) >= K.WR_W && e < -0.6 && d > -12) e += 2 * Math.PI;   // 帯から離れる向き（左）に回る
      A.ei = bk && Math.abs(e) > K.BD_E ? 0 : Math.max(-0.5, Math.min(0.5, (A.ei || 0) + e * dt)); // ずれが残るときの積分
      var lim = (wr ? 30 : rcv ? K.RC_ANG : (wS < 1 && Math.abs(e) > 0.35) ? 35 : Math.abs(e) > 0.2 ? C.EXIT_LIM : 10) * D;
      if (K.SL_A && !A.pre && S.u < K.SL_U1) { var slk = clamp((S.u - K.SL_U0) / (K.SL_U1 - K.SL_U0), 0, 1); lim = Math.min(lim, (K.SL_A + (35 - K.SL_A) * slk) * D); }   // 33回目m：遅いときに切りすぎると滑走に乗れない（35°・全開で約18km/hのまま回り続ける）ので、切りを抑えて先に速さを戻す
      if (bk && s < K.BD_S && !dg && !pz) lim = Math.min(lim, K.BD_L * D * Math.max(1, Math.abs(CV_.tilt + CV_.bend / 140) / 0.129));   // 折れのある場：ラインのあとの向き直しは、小さい舵でゆっくり（薄暮の 7°で 6°、角度に比例）（大きく切ると横すべりと傾きで速さが落ちる）
      var tb = !A.pre && !rcv && A.k > 0 && s < -150 + K.TB_S && d > -0.3 && d < K.TB_D && S.u < K.TB_U && Math.sin(S.psi) * dir > 0.35 && Math.abs(e) > 0.35;
      if (tb) { lim = 35 * D; A.tbT = (A.tbT || 0) + dt; }
      var EN = rcv || wr ? null : en_(A), dl = EN ? EN.steer(A, S, dt) : Math.max(-lim, Math.min(lim, slm && !dg && !pz && !rcv && !wr ? K.SL_P * e + K.SL_I * A.ei - K.SL_R * S.r : 1.6 * e + 0.4 * A.ei - 0.35 * S.r)); if (EN) { A.skK = null; A.sk = false; XP = A.en; }   // 59回目：いまの位置から切り始めの点へまっすぐ
      var sl_ = A.k === 0 && CV_ && CV_.bend < 0 && !A.pre ? K.BD_R * Math.sin(clamp(course, 0, 0.35)) : 0;   // 折れのある場の1周1M：内を向いて斜めにマークへ来る分、同じ円に乗るのは、円の上でその角度だけ先（半径×sin）
      if (XP && XP.sw && !dg && !pz && f - K.CUT + (A.er || 0) * S.u + sl_ <= XP.f1 && f > 0 && !A.swB) dl = Math.max(dl, XP.d1 * D);   // 早めから少しずつ切る
      var thr = Math.min(A.brk == null ? 1 : A.brk, rcv ? K.RC_LEV : tb ? K.TB_LEV : 1);
      // 24回目：差し構え。SK_HD＝1 なら、落としたあと切るまで握り直さず SK_U の速さを保って待つ
      if (A.skK === A.k) {   // 31回目：内の艇と同じ速さ＋間合いのずれ分。相手が回り始めたら（skO なし）そのまま握って自分の切り始めを待つ
        var so = A.sashiT && A.skO;
        if (so) {   // 37回目B：内の艇が切る点（マークの手前 SK_TX m）に着くまでの残り時間で、間合い SK_G2 m まで下がる速さに合わせる（前は60m手前から50km/hまで落とし、切る時点で7m後ろ・61km/h）
          var Tk = Math.max(K.SK_TT, (150 - K.SK_TX - K.CUT - (s + so.rl)) / Math.max(so.O.u, 5)), ut = so.O.u - (skGap(A) - so.rl) / Tk;
          thr = Math.min(thr, clamp(1 + K.SK_KP2 * (ut - S.u), K.SK_LEV, 1));
        }
      } else if (A.sk && S.u > K.SK_U) thr = Math.min(thr, K.SK_LEV);
      if (A.wd) thr = Math.min(thr, wd1 ? K.WD_SLOW : K.WD_LEV);
      var P2 = pl(), yl = P2 && !rcv && !A.pre && !(dg && dg.ok) ? P2.yieldIn(A, S, A._os, thr, 0, false, m.x, m.z) : null;   // 14回目：優先の艇に当たりそうならレバーを落として譲る
      // 38回目：ラインを越えるまで（A.pre）は譲らない。各艇は自分のコースをまっすぐ走るので、並びが詰まっても（中心2.75m）当たらない。前は隣が近いとレバーを落とし、STが遅れていた
      A.yld = yl ? yl.c : dg ? 6 : 0; if (yl) { thr = yl.lev; A.yT = (A.yT || 0) + dt; }
      var jl0 = !A.pre && !rcv ? jam(A, S, dt) : null; if (jl0 != null) thr = Math.min(thr, jl0);
      if (P2 && !rcv) { var ph = P2.pushing(A, S, A._os, dt); if (ph != null) thr = Math.min(thr, ph); } // 23回目：追突したら押し続けない
      // 切り始め：決めた線（LANE）でマークが左前 TRIG° に見える点と、回る円（半径 RG）の中心からマークまでが同じ距離になったら。
      // 線どおりなら「左前 TRIG°」と同じ。線より外（内）にずれていれば、そのぶん遅く（早く）切る
      var stI = A.sashiT ? (A.sashiT === 'sashi' ? 0 : A.sashiT === 'sen' ? 1 : 2) : -1; if (stI >= 0 && d > TURNS[stI].LANE + 2 * K.TAC_SW) stI = -1; if (stI === 0 && d > K.SA_MAX + 1) stI = 1; // 18回目：決めた型の線より12m以上外にいるなら、その型では回らない（線25mから差しの型で小さく回り、マークの手前で回り切っていた）
      var Ct = A.shimeK === A.k || A._sqK === A.k ? turnCfgOf(C, 1) : stI >= 0 ? turnCfgOf(C, stI) : turnCfg(C, d); if (TK && TK.ty != null) Ct = turnCfgOf(C, TK.ty); var f0 = Ct.LANE / Math.tan(Ct.TRIG * D), RG = Ct.RG || 22;
      // 36回目e2：絞ったまくり（shibori.js）は先マイの型で回る（内へ12m前後まで絞ると、線で選ぶと差しの型＝レバー30%で回り、40km/hまで失速していた）
      // 内に並ぶ艇がいるうちは切らない（内の艇の上をかぶせて回れるのは、内の艇より OVL m 以上前に出ているときだけ）。マークを過ぎたら切る
      var blocked = false;
      if (f > -5) for (var bi = 0; A._os && bi < A._os.length; bi++) {
        var Ob = A._os[bi]; if (!Ob || Ob === S || Math.cos(Ob.psi - S.psi) < Math.cos(20 * D)) continue; // 向きが20°以上違う艇は数えない
        if (Ob._A && Ob._A.mode === 'turn') continue; // 内の艇がもう回り始めた → 外を並んで回る
        var bx = Ob.x - S.x, bz = Ob.z - S.z, bf = bx * c - bz * sn, bl = -bx * sn - bz * c;
        var ovl = A._sqK === A.k && SQ_ ? SQ_.K.OV : K.OVL;   // 36回目e：絞っているまくりは、1艇身前に出ていればかぶせて回れる（shibori.js）
        if (K.SB_F && A.sashiT === 'sashi' && bf > Math.min(K.SB_F, skGap(A) - K.SB_M)) continue;   // 46回目：差しは前の艇の後ろを通るので、その艇が回り始めるのを待たない
        if (bl > 0.5 && bl < K.SEP + 3.5 && bf > -ovl && bf < K.OVL + 2) { blocked = true; break; }
      }
      A.blocked = blocked; A.swB = blocked;
      // 24回目：差しの型は、マークの手前 DS m で切る（1艇だけの実測：線8〜18mのどこからでも、すき間2.5mで回れる位置はほぼ同じ）。前の式では3〜6m遅く、内の艇と同じ大回りになって引き波の中を回っていた
      //  まくり差し：握って攻め、先行艇（内で並ぶ〜前）との間に艇がいなければ（すぐ内の艇が下がっている）、放して先行艇の内へ切り込む。いればそのまままくる
      A.mz = Ct.DROP_LEV === 1 && A.shimeK !== A.k && A._sqK !== A.k && d > K.MZ_D0 && d < K.MZ_D1 && f > -5 && f < 40 ? mzGap(A, S, d) : false;
      if (A.mz) Ct = turnCfgOf(C, 3);
      var DS = Ct.DROP_LEV < 0.5 ? (A.skK === A.k ? K.DS_SK : K.DS_N) : 0;
      if (A.mz) DS = K.MZ_DS;
      var fI = f - K.CUT + (TK ? TK.dl : 0) + (A.er || 0) * S.u;   // 48回目：A.er＝腕による切り遅れ [s]（skill.js）
      var inArc = DS ? fI <= DS - 0.4 * Math.max(0, 9 - l) : Math.hypot(Math.max(0, fI - (Ct.RG === 14 ? (l < K.SN_D0 ? K.SN_A : 0) : Ct.DROP_LEV === 1 ? K.MK_A : 0)), l - RG) <= Math.hypot(f0, Ct.LANE - RG);
      if (!A.mz && A.shimeK !== A.k && A._sqK !== A.k) { if (Ct.DROP_LEV < 0.5 && l > K.SA_MAX + 1) Ct = turnCfgOf(C, 1); if (Ct.DROP_LEV >= 0.5 && Ct.DROP_LEV < 1 && l > K.SN_MAX) Ct = turnCfgOf(C, 2); }   // 38回目：横の距離で回れる型に
      if (!A.mz) {
        if (Ct.DROP_LEV < 0.5 && l <= K.SA_MAX + 1) inArc = fI <= (kv(S, 'DS0') + kv(S, 'DS_IN') * Math.max(0, K.DS_L - l)) * ncV(S.u);
        else if (Ct.DROP_LEV < 1 && Ct.DROP_LEV >= 0.5 || Ct.DROP_LEV < 0.5) inArc = fI <= (K.SN_F + K.SN_IN * clamp(K.SN_L - l, 0, 4)) * ncV(S.u);
      }
      if ((Ct.DROP_LEV === 1 || A._sqK === A.k) && !A.mz && l > K.SA_MAX) { var mkL = true, mkN = 0; for (var mi = 0; A._os && mi < A._os.length; mi++) { var Om = A._os[mi]; if (!Om || Om === S) continue; var qm = other(A, S, Om); if (!qm.same || qm.d >= d) continue; mkN++; if (qm.rl > -K.MK_LD) mkL = false; } if (mkL && mkN && fI <= (Ct.DROP_LEV === 1 ? K.MK_EF : K.MK_EF7) * ncV(S.u)) { inArc = true; A.mkE = A.k; } }   // 38回目：前に出たまくりは先に切る
      if (XP) { inArc = fI + sl_ <= XP.f; Ct = turnCfgOf(C, XP.ty); if (!EN && !XP.k) blocked = false; A.mz = false; }   // 59回目：技ターンの艇も、内に並ぶ艇がいるうちは切らない（ほかの自動の艇と同じ）
      var late = f <= -5 && f > (A.wd ? -60 : -40) && l > 0 && s > 150 - 25 && !rcv;
      if (A.wd && f > -K.WD_DEEP) late = inArc = false;   // 33回目z：競走をやめた艇は、マークを WD_DEEP m 過ぎてから大回り（ターン中の艇のじゃまにならない）
      if ((s > K.TN_S && f > -5 && f < 80 && l > 0 && !blocked && !rcv && inArc) || late) {
        // 11回目：マークを過ぎてから切る（内に並ばれて待った）ときは、レバーを落とさず大きく回る（まくりの型）。小さく回るとマークの手前側で回り切ってしまい、マークを回らないまま逆の直線へ出ていた
        A.mode = 'turn'; A.t = 0; A.sw_ = XP && XP.sw && !EN ? XP : null; A.h0 = EN || A.sw_ ? S.psi - wrap(S.psi - (dir > 0 ? 0 : Math.PI)) : S.psi; A.tch = {}; A.tc = late && A.skK !== A.k ? turnCfgOf(C, 2) : Ct; A.tdL = K.SA_LEV && Ct.DROP_LEV < 0.5 ? kv(S, 'SA_LEV') : A.skK === A.k && Ct.DROP_LEV < K.SK_TD ? K.SK_TD : null; A.tdT = K.SA_LEV && Ct.DROP_LEV < 0.5 ? kv(S, 'SA_T') : null;
        if (XP) { A.tdL = XP.tl; A.tdT = XP.tt; }
      }
      if (TK && TK.lv != null) thr = Math.min(thr, TK.lv);
      return { th: deltaToStick(PH, dl), r: thr };
    }
    // ターン
    C = A.tc || C;
    A.t += dt;
    var turned = S.psi - A.h0;
    var lev = Math.min(A.t < (A.tdT != null ? A.tdT : C.DROP_T) ? (A.tdL != null ? A.tdL : C.DROP_LEV) : 1, A.brk == null ? 1 : Math.max(A.brk, Math.min(A.tdL != null ? A.tdL : C.DROP_LEV, K.BRK_MIN)));
    // tchHold（2D版 19_race_move と同じ考え方）：このターンで当たった相手と並んでいる間、外の艇で相手が前なら落として後ろに付く（何度もこすらない）
    for (var w in A.tch) {
      var T = A.tch[w], O2 = T.O; if (A.tt - T.last > K.TCH_KEEP && !T.keep) continue;
      var ex = O2.x - S.x, ez = O2.z - S.z, ff = ex * c - ez * sn, ll = -ex * sn - ez * c;
      if (Math.abs(ff) > K.OVL + 1.5 || Math.abs(ll) > K.SEP + 2.5) { delete A.tch[w]; continue; }
      T.keep = true;
      if (ll > 0 && ff > 0) lev = Math.min(lev, K.TCH_LEV);   // 相手が内（左）で前
    }
    if (A.rd) lev = Math.min(lev, K.RD_LEV);
    // 出口：向きが EXIT° になっても、まだマークの手前側（次の直線の側に出ていない）なら、178° まで回り続ける
    var wrong = S.z * sgn(A) > (sOf(A, S.x) > 151 ? -K.XC : 0);   // 38回目：EX_WZ 2→0（38回目の旋回の物理で小さく回れるようになり、出口が中心線から0.5〜2m。2mのままだと「まだ手前側」と見て178°まで全切りを続け、190°まで回りすぎて帯をこすっていた）
    var tpre = turned + (K.EX_PRE ? Math.max(0, S.r) * kv(S, 'EX_PRE') : 0);   // 33回目w：いまの回頭のまま EX_PRE 秒後の向き（ハンドルを戻してもモーターは60°/sでしか戻らず、出口で回りすぎていた）
    if (turned >= 178 * D && dOf(A, S.z) > 0 && noClear(A, S)) { redo(A, S); turned = S.psi - A.h0; tpre = turned; }
    var xo = CV_ && CV_.bend < 0 && sgn(A) < 0 ? Math.atan(CV_.bend / 160) : 0;   // 折れた帯が張り出している場：2マークの出口の直線は、その分だけ外を向く
    if ((K.EX_PRE ? tpre >= K.EX_AT * D + xo && turned >= K.EX_MIN * D + xo : turned >= C.EXIT * D) && (!wrong || turned >= 178 * D)) {
      A.mode = 'straight'; A.next = 1 - A.next; A.ei = 0; A.k++; A.ep = null; A.hold = dOf(A, S.z); A.tch = {}; A.tc = null; A.tdT = null; A.exT = A.tt; A.rd = false;
    }
    // 24回目：マークを回り切れず手前側の壁に張り付いたら、ターンをやめて立て直し（直線の rcv＝マークの奥へ回り直す）へ移る。前はターンのまま壁を押し続けて止まっていた
    A.wsT = A.mode === 'turn' && (S.bar > 0 || Math.abs(S.z) < 1) && Math.abs(S.x) < 150 && S.z * sgn(A) > 0 && S.u < 6 ? (A.wsT || 0) + dt : 0;
    // 29回目：マークの手前側（来た側）へ抜けて、もう逆を向いている → 回り切るのを待たずに回り直しへ
    var lost = K.LS_H && A.mode === 'turn' && sOf(A, S.x) < 149 && sOf(A, S.x) > 120 && dOf(A, S.z) > 0 && dOf(A, S.z) < K.LS_D && turned > K.LS_H * D;
    if (!A.wd && (A.wsT > K.WS_T && !A.rd || lost)) { redo(A, S); turned = S.psi - A.h0; }
    else if (A.wsT > K.WS_T * 6 || lost) { A.mode = 'straight'; A.next = 1 - A.next; A.ei = 0; A.k++; A.ep = null; A.hold = null; A.tch = {}; A.tc = null; A.wsT = 0; A.rcv = 1; }
    // 11回目：マークに当たりそうなら切りを緩める（0.25秒後のすき間を今のすき間と縮む速さで見積もり、0.05m を切りそうなら開く。人がブイを避けるのと同じ）
    var cut = A.sw_ ? deltaToStick(PH, -A.sw_.d2 * D) : C.CUT, mg = PH.markGap ? PH.markGap(S, m.x, m.z) : 9;
    // 13回目B：内（左）に並ぶ艇と当たっている・当たりそうなら、外の艇はハンドルを少し戻して押し付け合いをやめる（人が舵を開けて相手をかわすのと同じ）
    var opn = 0;
    for (var oi = 0; A._os && oi < A._os.length; oi++) {
      var Oo = A._os[oi]; if (!Oo || Oo === S) continue;
      var ox = Oo.x - S.x, oz = Oo.z - S.z, of = ox * c - oz * sn, ol = -ox * sn - oz * c;
      if (ol <= 0 || Math.abs(of) > K.OVL) continue;
      opn = Math.max(opn, clamp((K.HIT_D + K.OPN_D - ol) / K.OPN_D, 0, 1));
    }
    if (opn > 0) { cut *= 1 - (1 - K.OPN_K) * opn; A.opnT = (A.opnT || 0) + dt; }
    var lowu = clamp((K.LOWU_U - S.u) / (K.LOWU_U - K.LOWU_U0), 0, 1);
    if (A.rd) { lowu = 0; if (S.u < K.RD_U1) cut = Math.min(cut, Math.abs(deltaToStick(PH, (K.RD_A0 + (35 - K.RD_A0) * clamp((S.u - K.RD_U0) / (K.RD_U1 - K.RD_U0), 0, 1)) * D))); }
    if (lowu > 0) { cut *= 1 - (1 - K.LOWU_K) * lowu; A.lowuT = (A.lowuT || 0) + dt; }
    A.opn = opn;
    if (mg < 3 && A._mg != null) {
      var gp = mg + (mg - A._mg) / dt * 0.25;
      if (gp < 0.05) { cut = cut * clamp((gp + 0.15) / 0.2, 0, 1); A.mkAvoid = (A.mkAvoid || 0) + dt; }
    }
    A._mg = mg;
    A.ps = 0;
    var pd = A.sw_ && A.sw_.ld && !A.cch ? null : passDelta(A, S), xd = exitDelta(A, S); if (xd != null && (pd == null || xd < pd)) pd = xd; var cd = PH.stickToDelta(-cut); if (pd != null && pd < cd) { A.ps = 1; A.psT = (A.psT || 0) + dt; cut = -deltaToStick(PH, Math.max(-(A.rd ? K.RD_LIM : K.PS_LIM) * D, pd)); lev = Math.max(lev, Math.min(K.PS_LEV, A.brk == null ? 1 : A.brk)); }
    var P3 = pl(), yt = P3 ? P3.yieldIn(A, S, A._os, lev, cut, true, m.x, m.z) : null;   // 14回目：優先の艇（前の艇）に当たりそうなら、切りを戻す／レバーを落として譲る
    A.yld = yt ? yt.c : 0; if (yt) { lev = yt.lev; cut = yt.cut; A.yT = (A.yT || 0) + dt; }
    if (P3) { var pt = P3.pushing(A, S, A._os, dt); if (pt != null) lev = Math.min(lev, Math.max(pt, P3.K.LV1)); } // ターン中は LV1 まで（落としすぎると小さく回る）
    var SP_ = typeof SPIN !== 'undefined' ? SPIN : typeof require !== 'undefined' ? require('./spin.js') : null, sd = SP_ ? SP_.delta(A, S, PH.stickToDelta(-cut), dt, Math.PI - turned) : null;   // 33回目m：接触ではじかれて回りすぎたら、切りを戻して当てる（spin.js）
    if (TK && !A.rd) { if (TK.dk != null) cut *= TK.dk; if (TK.lv != null) lev = Math.min(lev, TK.lv); }
    var jl = jam(A, S, dt); if (jl != null) lev = Math.min(lev, jl);
    if (sd != null) return { th: deltaToStick(PH, sd), r: lev };
    if (K.FAR_S && sOf(A, S.x) > K.FAR_S) {   // 41回目：通り過ぎた艇は、近いほうへ回ってマークの外の点へ戻る
      var fe = wrap(Math.atan2(-(sgn(A) * -2 - S.z), sgn(A) * 157 - S.x) - S.psi); A.farT = (A.farT || 0) + dt; A.h0 = S.psi - wrap(S.psi - (sgn(A) > 0 ? 0 : Math.PI)); if (S.psi - A.h0 < -Math.PI / 2) A.h0 -= 2 * Math.PI;
      return { th: deltaToStick(PH, clamp(1.6 * fe - 0.35 * S.r, -30 * D, 30 * D)), r: lev };
    }
    return { th: -cut, r: lev };
  }
  // まわりの艇を見る：step の前に呼ぶ。OS＝全艇の状態の配列（自分 S が入っていてもよい、飛ばす）。相手の自動運転は O._A
  // 前にいて追突しそうならレバーを緩める（A.brk）。当たったら記録（直線＝決め直し、ターン＝tchHold）
  function sense(A, S, OS, dt, wq) {
    A.wk = !A.pre && !A.wd && WR_.any(Array.isArray(OS) ? OS : OS ? [OS] : null);
    var brk = 1;
    A._wq = wq || null;
    if (OS && !Array.isArray(OS)) OS = [OS];
    A._os = OS;
    var c = Math.cos(S.psi), sn = Math.sin(S.psi);
    for (var i = 0; OS && i < OS.length; i++) {
      var O = OS[i]; if (!O || O === S) continue;
      var dx = O.x - S.x, dz = O.z - S.z;
      if (dx * dx + dz * dz > 400) continue;
      var f = dx * c - dz * sn, l = -dx * sn - dz * c; // 相手の前・左
      if (dx * dx + dz * dz < K.HIT_D * K.HIT_D) {
        if (A.mode === 'turn') { var tc = A.tch[i] || (A.tch[i] = { O: O, keep: false }); tc.last = A.tt; }
        else { A.hitT = A.tt; A.replan = true; }
      }
      if (f > 2 && f < 10 && Math.abs(l) < 1.7) {
        var vo = O.u * Math.cos(O.psi - S.psi) - O.v * Math.sin(O.psi - S.psi), close = S.u - vo;
        if (close > 0) brk = Math.min(brk, 0.2 + 0.8 * Math.max(0, Math.min(1, (f - 2) / 8 - close * 0.05)));
      }
    }
    A.brk = brk;
  }
  return { C: C0, K: K, make: make, seed: seed, step: step, sense: sense, deltaToStick: deltaToStick, TURNS: TURNS };
})();
if (typeof module !== 'undefined') module.exports = AP;
