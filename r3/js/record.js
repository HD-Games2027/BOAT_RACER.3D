// 一人称3D 操作確認 — 航跡の記録・コピー用の文字列
// ※ 画面のファイル（scene〜main）はページ全体で変数を共有し、index.html の順に実行する。phys・autopilot・assist・wake は単独のモジュール（node でも読める）
// 航跡の記録（0.1秒ごと、最大120秒）
var REC = [], recT = 0, REC_DT = 0.1, REC_MAX = 1200, REC_RACE = 2400, lastStick = 0;
function recRow(t) {
  if (race && race.over) return;   // 全艇がゴールしたあとの巡航は記録しない（続けると、量の上限でスタートの分から消えていく）
  var S = world.me.S, R = world.rivals, EV = world.ev, autoOn = world.me.auto;
  var f = function (v, d) { return (+v).toFixed(d).replace(/\.0+$/, ''); };
  REC.push([f(t, 1), f(S.x, 1), f(S.z, 1), f(S.psi / D, 0), f(S.u, 1), f(S.v, 1), f(S.r / D, 0), f(S.delta / D, 1), f(lastStick, 0), Math.round(S.thr * 100), f(S.side, 2), autoOn ? 1 : world.me.tp ? 2 : 0, AS.C.ON && !autoOn ? 1 + AS.st.mode : 0,
    f(S.wvVent || 0, 2), f(S.wvLift || 0, 2), f(S.wvI || 0, 2), Math.round((S.wvCapNow == null ? 1 : S.wvCapNow) * 100), f(EV.jRow, 0), f(EV.mkRow, 0), f((S.phi || 0) / D, 1), f(S.bar || 0, 2), f(S.sv || 0, 2)].concat(R.map(function (o) { return [f(o.S.x, 1), f(o.S.z, 1), f(o.S.psi / D, 0), f(o.S.u, 1), f(o.S.wvVent || 0, 2), Math.round(o.S.thr * 100), Math.round((o.S.wvCapNow == null ? 1 : o.S.wvCapNow) * 100), f(o.S.side, 2), o.A.mode === 'turn' ? f(o.A.opn || 0, 2) : 0, f(o.S.jRow || 0, 0), o.S.jRow ? o.S.jWho : 0, o.A.yld || 0, o.A.ep && o.A.ep.k === o.A.k ? f(o.A.ep.eT, 1) : '', o.rsRow || 0].join(','); })).join(','));
  WLD.clearRow(world);
  if (REC.length > (race ? REC_RACE : REC_MAX)) REC.shift();
  if (race && !race.snapF && race.es.some(function (e) { return e.b === world.me && e.fin != null; })) { race.snapF = true; recSnap(); }   // 156回目：自分がゴールしたら、いったん残す
}
function recText() {
  var R = world.rivals;
  var head = race ? 'レース（' + race.laps + '周）　順位 ' + race.order.map(function (e) { return e.b.fr + '号艇' + (e.fin != null ? '=' + (e.fin - race.t0).toFixed(2) + 's' : '=走行中'); }).join(' ') + '　自分は' + world.me.fr + '号艇　時計の0は t=' + (race.t0 == null ? '-' : (race.t0 - world.t0).toFixed(2)) + (world.sg ? '（大時計の0秒）' + (world.me.pt ? '　ピット離れから（t=0がピット離れ）' + (world.me.pt.late ? '・待機位置に間に合わず移した' : '') : '') + (race.fouls.length ? '　不良航法 ' + race.fouls.map(function (f) { return (f.t - world.t0).toFixed(1) + '秒 ' + f.a + '→' + f.b + '号艇 ' + f.k + '（相手の減速' + f.dv.toFixed(0) + 'km/h・横' + f.push.toFixed(1) + 'm・向き' + f.turn.toFixed(0) + '°）'; }).join(' ') : '　不良航法なし') + '　スタート ' + race.es.map(function (e) { var g = e.b.sg; return e.b.fr + '号艇=ST' + STG.stText(RACE.stOf(race, e), e.dq) + '/起こし' + (g.oko == null ? '-' : g.oko.toFixed(2)); }).join(' ') : '') : '練習';
  return ['# 一人称3D 航跡 ' + new Date().toLocaleString('ja-JP'), '# ' + head,
    '# MOTOR_MAX_DEG=' + P.MOTOR_MAX_DEG + ' LIN_DEG=' + P.LIN_DEG + ' MOTOR_RATE=' + P.MOTOR_RATE + ' 不感帯=' + Math.round(IN.dz * 100) + '% ハンドルの効き方=' + (SLOW.K.CV || '今まで') + ' 緩めたとき=' + (P.digC0 === P.digCq ? '前の減り方' : P.digC0 + '/' + P.digCq) + ' 距離30%のレバー=' + (IN.knee ? IN.knee * 100 + '%' : '直線') + ' 全開の帯=' + Math.round(IN.full * 100) + '%から 保持=' + (IN.hold ? 1 : 0) + ' 離した後のハンドル=' + IN.relT + 's 手動の対応=' + [45, 60, 75, 90].map(function (a) { return a + '°→' + Math.abs(SLOW.hand(PH, a) / D).toFixed(0) + '°'; }).join('・') + ' 走りの版=' + SIM.VER, stkText(),
    '# 1M=(150,0) 2M=(-150,0) マークの間の帯z=0(±' + CRS.WALL_HALF + '、x=' + CRS.BUOY_X + '〜' + CRS.POLE_X + 'は開いている) スタンド側=+z 座標[m] 向き[°]0=+x方向・左回りが+',
    '# t秒,x,z,向き,前速m/s,横速m/s(+左),回頭°/s(+左),モーター°(+左),スティック°(+右),レバー%,サイド0-1,自動運転0/1（2＝技ターンの自動）,セミ(0=OFF 1=ON 2=出口の補助中 3=当て舵の補助中)',
    '# 自動運転の設定：2D版の進路ルール＋14回目（進路は出口から考え続ける・好み±' + AP.K.P_OFF + 'm・並ぶ艇を越えない・内に並ばれたら待つ・引き波は損で比べる・迫られた先頭は締める・前と同じ線ならずらす・ブイ際の艇の後ろなら外へ振る）ターンマークの当たり判定あり基準の線' + AP.C.LANE + 'm 切り始め' + AP.C.TRIG + '° 落とすレバー' + Math.round(AP.C.DROP_LEV * 100) + '% 落とす時間' + AP.C.DROP_T + 's（ap列=1が自動運転中）',
    '# 並走：相手' + R.length + '艇 ' + R.map(function (o, i) { var c = STRAT[RV.st[i]]; return o.fr + '号艇=' + c.name + '(線' + c.LANE + 'm ' + c.TRIG + '° ' + Math.round(c.DROP_LEV * 100) + '% ' + c.DROP_T + 's)'; }).join(' ') + ' 引き波' + (RV.wake ? 'あり（強度マップ・最強で最高速度' + RV.cap + '%）' : 'なし') + ' 接触' + (RV.hit ? 'あり（当たると横の撃力で艇が揺れてサイドが抜ける・ターン中に内の艇と' + AP.K.OPN_D + 'm以内ならハンドルを最大' + Math.round((1 - AP.K.OPN_K) * 100) + '%戻す）' : 'なし') + ' 空気を噛む量は' + P.wvVentU + 'm/s以上でいっぱい・推力' + Math.round(P.wvVentT * 100) + '%減 ターン中' + AP.K.LOWU_U + 'm/s未満で切りを最大' + Math.round((1 - AP.K.LOWU_K) * 100) + '%緩める・前の艇でレバーを落とす下限' + Math.round(AP.K.BRK_MIN * 100) + '%',
    '# ' + (world.lu ? LUP.text(world) + '（内からの艇番。／の外がダッシュ）' : '進入 枠なり'),
    '# 選手：' + [world.me].concat(R).map(function (o) { return o.fr + '号艇=' + SKLUI.info(o); }).join(' ') + '　自分の残り体力 ' + (world.me.sk ? world.me.sk.stam.toFixed(0) : '-'),
    '# 水面：' + ENVUI.text() + (world.opt.env ? '（追い風＝ホームで1マークへ吹く）' : ''),
    '# 機力：' + [world.me].concat(R).map(function (o) { return o.fr + '号艇=' + MOTUI.info(o); }).join(' '),
    '# 14回目の進路：出口から' + PL.K.RE_DT + '秒ごとに考え直す（乗り換えは罰点で' + PL.K.MARGIN + '×性格以上よいとき・' + PL.K.HOLD + '秒は乗り換えない・動いている向きと逆へ戻すのは横に並ぶ艇とぶつかるときだけ）・前の艇の波を横切る損 最大' + PL.K.XC0 + 'm（間で減る）・優先＝前の艇（' + PL.K.FR_L + 'm以上前）だけ・並んだら譲らない・譲る＝' + PL.K.YLD_T + '秒先に間隔（2.3m＋' + PL.K.YLD_GAP0 + '−' + PL.K.YLD_GAP1 + '×性格）を切るなら切りを戻す／レバー' + Math.round(PL.K.LV1 * 100) + '%・' + Math.round(PL.K.LV2 * 100) + '%（ターン中は' + Math.round(PL.K.LV1 * 100) + '%まで）。相手の性格 ' + R.map(function (o, i) { return o.fr + '号艇=' + RV.pr[i]; }).join(' '),
    '# wk=自分のペラが空気を噛む量0-1 lift=波に持ち上げられた量0-1 wi=引き波の強度0-1（マップ） cap=そのエリアの最高速度% J=その0.1秒の自分の接触の撃力N·s mk=同じくターンマークとの接触の撃力N·s bar=マークの間の帯へのめり込みm phi=自分の艇の左右の傾き°（+＝右舷が沈む。物理のロール） sv=切りすぎで自分のペラが空気を噛む量0-1（脚の迎え角' + P.svA + '〜' + P.svB + '°）/ 相手ごとに x,z,向き,前速,空気を噛む量,レバー%,最高速度%,サイド0-1,opn=内の艇をかわしてハンドルを戻している量0-1,J=その0.1秒の接触の撃力N·s,jw=当たった相手の枠番,y=譲っている（0なし 1切りを戻す 2大きく戻す 3レバー60% 4切りを戻す＋レバー60% 5レバー30% 6直線で進路を変えてよける）,ep=決めた進入位置m,rs=当てられて抵抗している（0なし 1押し返す小 2押し返す大。resist.js）（列名の数字＝枠番。途中で艇数を変えると列の数が変わる）',
    ['t,x,z,hdg,u,v,r,mot,stk,lev,side,ap,semi,wk,lift,wi,cap,J,mk,phi,bar,sv'].concat(R.map(function (o) { var k = o.fr; return ['x', 'z', 'hdg', 'u', 'wk', 'lev', 'cap', 'side', 'opn', 'J', 'jw', 'y', 'ep', 'rs'].map(function (c) { return c + k; }).join(','); })).join(',')].concat(REC).join('\n');
}
// ---------- 直前のレースの航跡：やり直し・練習へ戻る・ページの開き直しのあとも残す（1レース分だけ） ----------
var LAST_KEY = 'fpvLastTrack', lastTrack = null;
try { lastTrack = localStorage.getItem(LAST_KEY); } catch (e) {}
// 艇やモードを変える前・記録を消す前に呼ぶ。走り始めたレースだけ、1レースにつき1回残す
function recKeep() {
  if (recSnap()) race.kept = true;
}
// 156回目：今のレースを、ここまでの分で残す（このあとも走り続ければ、次に残すときに全部入りで上書きする）。自分のゴール・画面が隠れたとき・recKeep から呼ぶ
//  前は、全艇のゴールかやり直しまで残さなかったので、その前にアプリを閉じると、開き直したあとに前のレースが出ていた
function recSnap() {
  if (!race || race.kept || !world.go || REC.length < 20) return false;
  lastTrack = recText();
  try { localStorage.setItem(LAST_KEY, lastTrack); } catch (e) { try { localStorage.removeItem(LAST_KEY); localStorage.setItem(LAST_KEY, lastTrack); } catch (x) {} }   // 入りきらないときは、古い記録を消してから
  return true;
}
document.addEventListener('visibilitychange', function () { if (document.hidden) recSnap(); });
addEventListener('pagehide', recSnap);
// レース中・ゴール後なら今のレース、それ以外は直前のレース。なければ null
function raceTrack() { return race && world.go && !race.kept && REC.length ? recText() : lastTrack; }
// 文字をコピーする。msg：結果を書く要素、box：コピーできないときに出す枠、ok：できたときの文
function copyText(txt, msg, box, ok) {
  function bad() { msg.textContent = 'コピーできなかったので、下の枠から選んでコピーしてください'; box.value = txt; box.hidden = false; box.select(); }
  try { navigator.clipboard.writeText(txt).then(function () { msg.textContent = ok; box.hidden = true; }, bad); } catch (e) { bad(); }
}
// 要点だけのコピー（track_brief.js）。t＝航跡の全文
function copyBrief(t, msg, box) { var b = TRB.brief(t); copyText(b, msg, box, '要点をコピーしました（約' + b.length.toLocaleString() + '文字）'); }
// 全部入りの記録をファイルで保存する。claude.ai の画面では、保存は downloads の機能を通す（iPhone のアプリでは共有シートが出る）。
// 使えない画面では、全文を枠に出してコピーしてもらう
var saver = null; try { if (window.claude && window.claude.use) window.claude.use('downloads').then(function (d) { saver = d; }, function () {}); } catch (e) {}
function saveTrack(t, msg, box) {
  var d = new Date(), z = function (v) { return ('0' + v).slice(-2); }, n = 'koseki_' + d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + '_' + z(d.getHours()) + z(d.getMinutes()) + '.txt';
  function alt(why) { msg.textContent = why + '代わりに、全部の記録を下の枠に出しました。選んでコピーし、メモなどに貼って使ってください'; box.value = t; box.hidden = false; box.select(); }
  if (!saver) { alt('この画面ではファイルを保存できません。'); return; }
  msg.textContent = '保存の確認を待っています…';
  saver.save({ filename: n, data: t }).then(function () { box.hidden = true; msg.textContent = '保存先に渡しました：' + n + '（約' + Math.round(new Blob([t]).size / 1024) + 'KB）'; }, function (e) {
    var c = e && e.code; if (c === 'declined') msg.textContent = '保存をやめました'; else if (c === 'rate_limited') msg.textContent = '保存の確認がもう出ています。少し待ってから、もう一度押してください'; else alt('ファイルを保存できませんでした。');
  });
}
// 直前のレースの航跡を、f（copyBrief か saveTrack）に渡す
function lastRace(f, msg, box) { var t = raceTrack(); if (t) f(t, msg, box); else msg.textContent = 'まだレースの航跡がありません'; }
