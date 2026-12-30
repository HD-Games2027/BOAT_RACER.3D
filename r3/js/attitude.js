// 一人称3D 操作確認 — 艇の揺れ（上下・前後・左右のばね、見た目用）
// ※ 画面のファイル（scene〜main）はページ全体で変数を共有し、index.html の順に実行する。phys・autopilot・assist・wake は単独のモジュール（node でも読める）
// 艇の上下・前後・左右の揺れ（ばね＋ダンパー、見た目用）。水面の高さ＝画面の波＋引き波
function newAT() { return { h: 0, hv: 0, p: 0, pv: 0, q: 0, qv: 0, qw: 0, hd: 0, hdv: 0, hp: 0, hpv: 0, hr: 0, hrv: 0, chopT: 0 }; }
var AT = newAT();
function spring(x, v, target, f, z, dt) { var w = 2 * Math.PI * f, n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (var i = 0; i < n; i++) { var a = w * w * (target - x) - 2 * z * w * v; v += a * h; x += v * h; } return [x, v]; } // 10回目：コマが遅い端末（10fps）でも発散しないよう 1/120秒刻み
function attitude(S, AT, dt, t) {
  var c = Math.cos(S.psi), sn = Math.sin(S.psi), spd = Math.hypot(S.u, S.v);
  var wb = S.wvHb || 0, ws = S.wvHs || 0; // 引き波の高さ（物理の PH.wave で艇首・艇尾で拾った値）
  function at(f, l) { var w = f > 0.5 ? wb : f < -0.5 ? ws : (wb + ws) / 2; f += P.hullC; var x = S.x + c * f - sn * l, z = S.z - sn * f - c * l; return waveH(x, z, t) + w; } // 前 f・左 l の点
  var hb = at(1.2, 0), hs = at(-1.3, 0), hl = at(0, 0.65), hr = at(0, -0.65);
  // 出会う波：速いほど細かく強く当たる
  AT.chopT += dt * (1.5 + spd * 0.55);
  var chop = (Math.sin(AT.chopT * 2.1) * 0.6 + Math.sin(AT.chopT * 3.7 + 1.3) * 0.4) * Math.min(1, spd / 18) * (1 + (VIEW.shake ? 16 * (S.eH || 0) : 0));   // 60回目：風波が高いほど細かく揺れる
  var plane = Math.min(1, spd / 13);
  var sw = S.wA ? ENV.swell(S, S.x, S.z, S.eT).d * (S.wP * c - S.wQ * sn) : 0;   // うねりの坂（艇の前の向き）
  var hTarget = (hb + hs + hl + hr) / 4 + 0.03 + 0.07 * plane + chop * 0.012;
  var hump = Math.exp(-Math.pow((spd - 6) / 3, 2));
  var pTarget = sw + (hb - hs) / 2.5 + (2.2 * plane + 4.5 * hump) * D + Math.max(-4, Math.min(5, S.du * 0.9)) * D + chop * 0.7 * D - S.dig * 3.5 * D; // 落とすと艇首が沈む
  // 16回目：左右の傾きは物理のロール（PH の phi：遠心力・選手の体重移動・縁の戻り）＋水面の傾きと細かい波（見た目）
  var qTarget = (hr - hl) / 1.3 + chop * 0.4 * D;
  var r1 = spring(AT.h0 || 0, AT.hv, hTarget, 2.0, 0.4, dt); AT.h0 = r1[0]; AT.hv = r1[1]; AT.h = AT.h0 + (S.wA ? S.hz : 0);
  var r2 = spring(AT.p, AT.pv, pTarget, 1.6, 0.32, dt); AT.p = r2[0]; AT.pv = r2[1];
  var r3 = spring(AT.qw, AT.qv, qTarget, 1.2, 0.3, dt); AT.qw = r3[0]; AT.qv = r3[1];
  AT.q = AT.qw + (S.phi || 0);
  // 頭：艇の動きに遅れてついていく
  var r4 = spring(AT.hd, AT.hdv, AT.h, 2.6, 0.45, dt); AT.hd = r4[0]; AT.hdv = r4[1];
  var r5 = spring(AT.hp, AT.hpv, AT.p * 0.6, 2.2, 0.55, dt); AT.hp = r5[0]; AT.hpv = r5[1];
  var lean = Math.max(-0.16, Math.min(0.16, S.ay * 0.013)); // 体を内側へ
  var r6 = spring(AT.hr, AT.hrv, lean - AT.q * 0.7, 1.6, 0.5, dt); AT.hr = r6[0]; AT.hrv = r6[1];
}
