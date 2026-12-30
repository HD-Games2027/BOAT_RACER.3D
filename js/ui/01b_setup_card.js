// ---------- 能力設定 ----------
// 初期能力：ベース（標準38＋養成所の練習の点。12e_school.js の schBase）に、ボーナス10点を自由に足せる（足した分だけ戻せる）
const SDESC = Object.fromEntries(STATS.map(([k, l, d]) => [k, [l, d]]));
const PERK = { start: '', turn: '', stam: '', prop: 'ペラ職人', maint: 'モーター職人' };
const AB5 = KY.AB5;
function normCfg() {
  if (!cfg.base || AB5.some(k => cfg.base[k] == null)) cfg.base = Object.fromEntries(AB5.map(k => [k, KY.TOTAL0 / AB5.length]));
  cfg.bonus = cfg.bonus || {}; AB5.forEach(k => { cfg.bonus[k] = Math.max(0, cfg.bonus[k] | 0); });
  let used = AB5.reduce((s, k) => s + cfg.bonus[k], 0);
  for (const k of AB5) while (used > KY.BONUS0 && cfg.bonus[k] > 0) { cfg.bonus[k]--; used--; }
  if (cfg.style == null) cfg.style = 50; if (!cfg.ftac) cfg.ftac = 'nige'; cfg.fav = KY.zoneOfTac(cfg.ftac);
  if (cfg.sex !== 'f') cfg.sex = 'm';   // 性別（2026-12-02 ②）
  cfg.ab = Object.fromEntries(AB5.map(k => [k, Math.min(100, cfg.base[k] + cfg.bonus[k])]));
}
const bonusLeft = () => KY.BONUS0 - AB5.reduce((s, k) => s + cfg.bonus[k], 0);
const styleLbl = s => s >= 80 ? '強気' : s >= 60 ? 'やや強気' : s > 40 ? 'ふつう' : s > 20 ? 'やや慎重' : '慎重';
function buildSetup() {
  normCfg();
  $('#pName').value = cfg.name;
  $('#stats').innerHTML = `<div class="ab5">${AB5.map(k => `<div class="ab5r"><span class="l">${SDESC[k][0]}</span><span class="b num" id="ob_${k}"></span>
      <button type="button" class="pm" data-k="${k}" data-d="-1" aria-label="${SDESC[k][0]}を下げる">−</button><output class="num" id="o_${k}"></output><button type="button" class="pm" data-k="${k}" data-d="1" aria-label="${SDESC[k][0]}を上げる">＋</button>
      <span class="perk" id="pk_${k}" hidden></span><small>${SDESC[k][1]}</small></div>`).join('')}</div>
    <div class="ab5f"><span></span><span>ボーナス残り <b class="num" id="bLeft"></b>／${KY.BONUS0}点</span></div>`;
  $('#stats').querySelectorAll('.pm').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.k, d = +b.dataset.d;
    if (d > 0 && bonusLeft() > 0 && cfg.base[k] + cfg.bonus[k] < 100) cfg.bonus[k]++;
    if (d < 0 && cfg.bonus[k] > 0) cfg.bonus[k]--;
    normCfg(); refreshSetup();
  }));
  $('#sStyle').value = cfg.style;
  $('#sStyle').addEventListener('input', e => { cfg.style = +e.target.value; refreshSetup(); });
  $('#favSeg').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { cfg.ftac = b.dataset.v; refreshSetup(); }));
  const sx = $('#sexSeg'); if (sx) sx.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { cfg.sex = b.dataset.v; refreshSetup(); }));
  $('#pName').addEventListener('input', e => { cfg.name = e.target.value.trim() || 'プレイヤー'; });
  refreshSetup();
}
function refreshSetup() {
  for (const k of AB5) {
    $('#o_' + k).textContent = cfg.ab[k];
    $('#ob_' + k).textContent = cfg.bonus[k] ? `${cfg.base[k]}+${cfg.bonus[k]}` : `${cfg.base[k]}`;
    const pk = $('#pk_' + k), tq = k === 'turn' ? KY.techOf({ ...cfg.ab, style: cfg.style, ftac: cfg.ftac, learn: cfg.learn || [] }) : null;
    const label = k === 'turn' ? ({ v: 'Vモンキー', w: 'ウイリー' }[tq] || '') : PERK[k];
    const crk = k === 'prop' || k === 'maint', has = crk && cfg.ab[k] >= KY.CRAFT_AT, pf = crk ? KY.craftOf(cfg.ab[k]) : 0;
    pk.hidden = !((k === 'turn' ? !!tq : has) && label); pk.textContent = crk && pf < 1 ? `${label} ${Math.round(pf * 100)}%` : label;
  }
  const left = bonusLeft();
  $('#bLeft').textContent = left;
  $('#stats').querySelectorAll('.pm').forEach(b => { const k = b.dataset.k; b.disabled = +b.dataset.d > 0 ? (left <= 0 || cfg.ab[k] >= 100) : cfg.bonus[k] <= 0; });
  $('#abTotal').textContent = AB5.reduce((s, k) => s + cfg.ab[k], 0);
  $('#oStyle').textContent = `${cfg.style}　${styleLbl(cfg.style)}`;
  $('#favSeg').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === cfg.ftac));
  const sx = $('#sexSeg'); if (sx) sx.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === cfg.sex));
  const tq = KY.techOf({ ...cfg.ab, style: cfg.style }); cfg.tech = tq;
  { const L = KY.learnOf({ ...cfg.ab, ftac: cfg.ftac }).filter(k => k !== 'pit');
    $('#techShow').innerHTML = L.length ? L.map(k => `<span class="badge">${KY.SKILL_L[k]}</span>`).join(' ') : '<span style="color:var(--muted);font-weight:700">なし（ターンが伸びると得意戦法の技を覚える）</span>'; }
}
// ---------- モーター抽選 ----------
const genMotor = rng => { const g = () => Math.max(5, Math.min(95, Math.round(50 + KY.gauss(rng) * 18))); return { burst: g(), start: g(), power: g() }; };
// 前検：あなた（0）が引いたモーターを、もとの持ち主 o と取り替える
const takeMotor = (meet, o) => { const M = meet.motors; [M[0], M[o]] = [M[o], M[0]]; meet.drawn = true; };
const mSum = m => m.burst + m.start + m.power;
const mGrade = s => s >= 186 ? ['エース機', 'ace'] : s >= 165 ? ['好素性', 'good'] : s >= 135 ? ['普通', ''] : s >= 114 ? ['低調', 'low'] : ['ワースト級', 'bad'];
const MOT_L = { burst: '出足', start: '伸び', power: 'パワー' }, PERA_L = { burst: '出足', start: '伸び', turn: '回り足' };
// モーターの型（数値は出さない）：3項目の平均からの偏りで「〇〇型／〇〇寄り／バランス型」
function motType(m) {
  if (!m) return '—';
  const ks = ['burst', 'start', 'power'], av = ks.reduce((t, k) => t + (m[k] || 0), 0) / 3;
  const d = ks.map(k => [k, (m[k] || 0) - av]).sort((a, b) => b[1] - a[1]);
  if (d[0][1] >= 3 && d[1][1] >= 3) return `${MOT_L[d[0][0]]}・${MOT_L[d[1][0]]}寄り`;
  return d[0][1] >= 8 ? `${MOT_L[d[0][0]]}型` : d[0][1] >= 3 ? `${MOT_L[d[0][0]]}寄り` : 'バランス型';
}
const motTxt = m => m ? `${mGrade(mSum(m))[0]}・${motType(m)}` : '—';
// ペラの型（数値は出さない）
function peraType(p) {
  if (!p) return '中間';
  const d = ['burst', 'start', 'turn'].map(k => [k, p[k] || 0]).sort((a, b) => b[1] - a[1]);
  return d[0][1] >= 6 ? `${PERA_L[d[0][0]]}型` : d[0][1] >= 1 ? `${PERA_L[d[0][0]]}寄り` : '中間';
}
let drawTimer = null;
function drawMeters(m) {
  $('#drMeters').innerHTML = [['出足', 'burst'], ['伸び', 'start'], ['パワー', 'power']].map(([l, k]) => `<div class="meter"><span>${l}</span><div class="bar"><i style="width:${m ? m[k] : 0}%"></i></div><span class="num"></span></div>`).join('');
}
// 引いたモーターの表示（授業でも使う）。ev：年間版の2月以降：実際のモーター勝率で評価（使われていないモーターは当初評価）
function drawShow(pick, ev) {
  $('#drNo').textContent = pick.motorNo; drawMeters(pick.motor);
  if (ev) { $('#drRank').textContent = ev.grade[0]; $('#drRank').className = 'drrank ' + ev.grade[1]; $('#drInfo').innerHTML = ev.html; }
  else {
    const s = mSum(pick.motor), [g, cls] = mGrade(s);
    $('#drRank').textContent = g; $('#drRank').className = 'drrank ' + cls;
    $('#drInfo').innerHTML = `<div><span>型</span><b>${motType(pick.motor)}</b></div>`;
  }
}
// opt: { title, sub, lead, pool, onDraw(i), nextLabel, next, back }
function openDraw(opt) {
  clearInterval(drawTimer);
  $('#drTitle').textContent = opt.title; $('#drSub').textContent = opt.sub; $('#drLead').textContent = opt.lead;
  $('#drNo').textContent = '??'; $('#drNoBox').classList.remove('spin'); $('#drRank').textContent = ''; $('#drRank').className = 'drrank';
  $('#drInfo').innerHTML = ''; drawMeters(null);
  $('#drBtn').hidden = false; $('#drBtn').disabled = false; $('#drNext').hidden = true; $('#drNext').textContent = opt.nextLabel; $('#drBack').hidden = false;
  $('#drBack').onclick = () => { clearInterval(drawTimer); opt.back(); };
  $('#drNext').onclick = () => opt.next();
  $('#drBtn').onclick = () => {
    $('#drBtn').disabled = true; $('#drBack').hidden = true;
    const i = Math.floor(Math.random() * opt.pool.length), pick = opt.pool[i];
    const reveal = () => {
      clearInterval(drawTimer); $('#drNoBox').classList.remove('spin');
      drawShow(pick, opt.evalOf ? opt.evalOf(i) : null);
      opt.onDraw(i);
      $('#drBtn').hidden = true; $('#drNext').hidden = false;
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { reveal(); return; }
    $('#drNoBox').classList.add('spin');
    const t0 = performance.now();
    drawTimer = setInterval(() => {
      const r = opt.pool[Math.floor(Math.random() * opt.pool.length)];
      $('#drNo').textContent = r.motorNo; drawMeters(r.motor);
      if (performance.now() - t0 > 1300) reveal();
    }, 70);
  };
  show('#scr-draw');
}
// ---------- 出走表 ----------
const dirLbl = { calm: '無風', tail: '追い風', head: '向かい風', left: '左横風', right: '右横風' };
const favLbl = { in: 'イン', center: 'センター', out: 'アウト' };
const TACL = { nige: '逃げ', sashi: '差し', makuri: 'まくり', makurizashi: 'まくり差し' };
const favCell = b => { const t = KY.favTac(b.ab); return t ? TACL[t] : (favLbl[b.ab.fav] || '—'); };
const tiltStr = t => (t > 0 ? '+' : t < 0 ? '−' : '') + Math.abs(t).toFixed(1);

const clsTag = c => c ? `<span class="cb c${c}" style="margin-right:4px">${c === 'SUB' ? '補充' : c}</span>` : '';
const rvTag = b => (b && b.rv ? `<span class="rvb" style="background:${b.rv.c}">ライバル</span>` : '') + (b && b.ms ? `<span class="rvb" style="background:#5f3dc4">${b.ms === 'old' ? '元師匠' : '師匠'}</span>` : '');
const stCell = b => b.ast == null ? '—' : b.ast.toFixed(2);   // 過去6か月の平均ST（E.avgSt）。記録がなければ「—」
function buildCard() {
  const c = R.cond;
  $('#raceSub').textContent = `${SC.label}　あなたは${R.player.waku}号艇`;
  $('#autoRes').hidden = !SC.mod.autoRace; $('#cardCta').classList.toggle('career', !$('#autoRes').hidden);
  R3D.guideBtns();
  $('#autoRes').onclick = () => { if (SC && SC.mod.autoRace) SC.mod.autoRace(SC.raceId); };
  const v = VN.race(SC.at);
  $('#cond').innerHTML = [
    ...(v ? [['レース場', `${v.name}<small>　${v.time}発走</small>`]] : []),
    ['天候', VN.wx(c.weather, v && v.month)], ['風', c.ws ? `${dirLbl[c.dir]} ${c.ws}m` : '無風'], ['波高', `${c.wave}cm`], ...(v && v.sea ? [['うねり', `${v.sea.h}cm<small>　${v.sea.a === 180 ? '1マーク側から' : '斜め沖から'}</small>`]] : []), ...(v && v.flow ? [['流れ', `${v.flow > 0 ? '1' : '2'}マークへ ${Math.abs(v.flow)}m`]] : []), ...(c.stab ? [['安定板', '使用']] : []),
  ].map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');
  // 2026-12-03：能力はあなただけ表示。モーターは型だけ（数値は出さない）。調整で上下したら▲▼
  const madj = b => { const a = ['burst', 'start', 'power'].reduce((t, k) => t + (b.eff[k] - b.motor[k]), 0); return a >= 0.5 ? '<i class="up">▲</i>' : a <= -0.5 ? '<i class="dn">▼</i>' : ''; };
  const mcellT = b => `<span class="mot">${motTxt(b.eff)}${madj(b)}</span>`;
  const abv = (b, k) => b.isPlayer ? (b.ab[k] ?? '—') : '—';
  let h = `<tr><th>枠</th><th style="text-align:left">選手</th><th>スタート</th><th>体力</th><th>ターン</th><th>ペラ</th><th>整備</th><th>性格</th><th>得意</th><th>平均ST</th><th>No.</th><th>モーター</th><th>チルト</th></tr>`;
  for (const b of R.boats) {
    h += `<tr class="${b.isPlayer ? 'me' : b.rv ? 'rv' : ''}"><td>${chip(b.waku)}</td><td class="nm">${clsTag(b.cls)}${esc(b.name)}${rvTag(b)}${b.ab.tech ? `<span class="badge ${b.ab.tech}">${{ v: 'V', w: 'ウイリー' }[b.ab.tech]}</span>` : ''}</td>
      <td class="n">${abv(b, 'start')}</td><td class="n">${abv(b, 'stam')}</td><td class="n">${abv(b, 'turn')}</td><td class="n">${abv(b, 'prop')}</td><td class="n">${abv(b, 'maint')}</td>
      <td>${styleLbl(b.ab.style)}</td><td>${favCell(b)}</td><td class="n">${stCell(b)}</td><td class="n">${b.motorNo}</td>
      <td style="white-space:nowrap">${mcellT(b)}</td>
      <td class="n" id="tiltCell${b.waku}">${tiltStr(b.tilt)}</td></tr>`;
  }
  $('#cardTbl').innerHTML = h;
  { const A = SC && SC.msAdv; $('#msAdv').innerHTML = A ? `<div class="msbox"><div class="msh">師匠からのアドバイス</div><p>「${esc(A.text)}」</p><small>おすすめ：1マークは<b>${({ nige: '先マイ', sashi: '差し', makuri: 'まくり', makurizashi: 'まくり差し' })[A.tac]}</b></small></div>` : ''; $('#msAdv').insertAdjacentHTML('beforeend', (SC && SC.talk) || ''); }

  $('#cardList').innerHTML = R.boats.map(b => `<div class="bc ${b.isPlayer ? 'me' : ''}">
    <div class="bc-h">${chip(b.waku)}<span class="nm">${clsTag(b.cls)}${esc(b.name)}${rvTag(b)}${b.ab.tech ? `<span class="badge ${b.ab.tech}">${{ v: 'V', w: 'ウイリー' }[b.ab.tech]}</span>` : ''}</span><span class="tl"><small>チルト</small><span id="tiltCard${b.waku}">${tiltStr(b.tilt)}</span></span></div>
    <div class="bc-g">
      ${b.isPlayer ? `<div><span>スタート</span><b>${b.ab.start}</b></div><div><span>体力</span><b>${b.ab.stam ?? '—'}</b></div><div><span>ターン</span><b>${b.ab.turn}</b></div><div><span>ペラ</span><b>${b.ab.prop}</b></div>
      <div><span>整備</span><b>${b.ab.maint ?? '—'}</b></div>` : ''}<div><span>性格</span><b class="t">${styleLbl(b.ab.style)}</b></div><div><span>得意戦法</span><b class="t">${favCell(b)}</b></div><div><span>平均ST</span><b>${stCell(b)}</b></div>
    </div>
    <div class="bc-g bc-sep">
      <div><span>モーター</span><b>${b.motorNo}</b></div><div style="grid-column:span 3"><span>型</span><b class="t">${motTxt(b.eff)}${madj(b)}</b></div>
    </div></div>`).join('');
  const T = [-0.5, 0, 0.5, 1, 1.5, 2, 3];   // 3D版の tune.js の TILTS と同じ
  $('#tilts').innerHTML = T.map(t => `<button data-t="${t}"${c.stab && t > 0 ? ' disabled title="安定板使用中はチルト0度まで"' : ''}>${tiltStr(t)}</button>`).join('');
  $('#stabNote').hidden = !c.stab; $('#stabTag').hidden = !c.stab;
  $('#tilts').querySelectorAll('button').forEach(btn => btn.addEventListener('click', () => { R.player.tilt = +btn.dataset.t; lastTilt = R.player.tilt; refreshTilt(); }));
  refreshTilt();
  pEntry.c = null; refreshEntry();
  { const I = KY.craftInfo(R.player.ab, R.player.motor), L = KY.learnOf(R.player.ab);
    const pr = R.player.pera;
    const L2 = [L.includes('pc'), L.includes('mc')];
    $('#propBox').hidden = !pr && !L2[0] && !L2[1];
    $('#propNote').innerHTML = [pr ? `<b>ペラ</b>（${R.player.motorNo}号機に付いた1枚）：<b>${peraType(pr)}</b>（出足・伸び・回り足は「あなたの足」の棒に入っている。回り足が良いほど、ターンが鋭くなる）。寄せる方向は当日の予定の「ペラを叩く方向」で選ぶ` : '', L.includes('pc') ? `<b>ペラ職人</b>：得意戦法に合わせてペラを上乗せ（ペラ調整の枠とは別）` : '', L.includes('mc') ? `<b>モーター職人</b>：弱い${I.mk || '部分'}を補強` : ''].filter(Boolean).join('<br>'); }
}
// チルトを −0.5 から変えたときの増減：burst・start＝モーターの点に直した分、v＝最高速 [km/h]、t＝時速50kmまでの秒。TURN_D：turn＝回り足（ターン能力の点）、s＝1ターンの秒
const TILT_D = {"0":{"burst":-2,"start":5,"v":0.2,"t":0.02},"1":{"burst":-7,"start":17,"v":0.5,"t":0.05},"2":{"burst":-11,"start":28,"v":0.8,"t":0.09},"3":{"burst":-17,"start":40,"v":1.2,"t":0.13},"-0.5":{"burst":0,"start":0,"v":0,"t":0},"0.5":{"burst":-4,"start":11,"v":0.3,"t":0.03},"1.5":{"burst":-9,"start":22,"v":0.7,"t":0.07}};
const TURN_D = {"0": {"turn": -0.9, "s": 0}, "1": {"turn": -10.2, "s": 0.05}, "2": {"turn": -50.8, "s": 0.27}, "3": {"turn": -96.7, "s": 0.51}, "-0.5": {"turn": 0, "s": 0}, "0.5": {"turn": -4.2, "s": 0.02}, "1.5": {"turn": -30.6, "s": 0.16}};
// 足の4本の棒：濃い所＝モーターとペラ（職人の分も）、オレンジ＝チルトで増えた分、青＝チルトで減った分。チルトを変えると、前の長さから伸び縮みする（棒は作り直さず、長さだけ変える）
function tiltMeters(eff, tilt) {
  const D0 = TILT_D[tilt] || TILT_D[-0.5], Q = TURN_D[tilt] || TURN_D[-0.5], D = { ...D0, turn: Math.round(Q.turn * KY.LEG_R) }, cl = x => Math.max(0, Math.min(100, x)), box = $('#meters'), K = [['出足', 'burst'], ['伸び', 'start'], ['回り足', 'turn'], ['パワー', 'power']];
  if (!box.querySelector('.up')) box.innerHTML = K.map(([l]) => `<div class="meter"><span>${l}</span><div class="bar"><i></i><em class="up"></em><em class="dn"></em></div><span class="num td"></span></div>`).join('') + '<p class="note" style="margin:2px 0 0"></p>';
  box.querySelectorAll('.meter').forEach((m, n) => {
    const a = eff[K[n][1]], d = D[K[n][1]] || 0, b = cl(a + d), [i, up, dn] = m.querySelectorAll('i,em'), t = m.querySelector('.td'), was = t.dataset.b;
    i.style.width = Math.min(a, b) + '%'; up.style.left = a + '%'; up.style.width = Math.max(0, b - a) + '%'; dn.style.right = 100 - a + '%'; dn.style.width = Math.max(0, a - b) + '%';
    t.textContent = d > 0 ? '▲' : d < 0 ? '▼' : ''; t.dataset.b = b; t.className = 'num td' + (d > 0 ? ' up' : d < 0 ? ' dn' : ''); m.classList.remove('go');
    if (d && was !== String(b)) { void m.offsetWidth; m.classList.add('go'); }   // 縞の流れと矢印の動きを、もう一度始める
  });
  box.querySelector('.note').innerHTML = D.v ? `チルト${tiltStr(tilt)}で、最高速 <b>+${D.v.toFixed(1)}km/h</b>、時速50kmまで <b>+${D.t.toFixed(2)}秒</b>、1ターンの時間 <b>${Q.s < 0.01 ? 'ほぼ同じ' : `+${Q.s.toFixed(2)}秒`}</b>（−0.5と比べて）。${Q.turn * KY.LEG_R <= -50 ? '回り足は、ペラで補える幅を大きく超えて落ちる。' : ''}パワーは変わらない` : 'チルト−0.5は基準。棒はモーターとペラを合わせた力';
}
// 進入：狙うコース c（null＝枠なり）と隊形 f。前付けは毎回選び直し、隊形は前の選択を残す（2D版と同じ）。選べる形は、3D版の lineup.js と同じ計算
const entCan = function can(fr, c, f) { var q = c && c < fr ? c : fr; return f === 'auto' || f === 'slow' ? true : fr > 1 && (q >= 3 || f === 'dash' && q === 2 && q === fr); }, entTac = function tacOf(fav, co) { return co === 1 ? 'sen' : fav === 'sashi' || co === 2 && fav !== 'makuri' ? 'sashi' : 'makuri'; }, entPick = function choice(fr, e) {
    var c = e && e.c && e.c < fr ? e.c : fr, f = e && e.f || 'auto'; if (!entCan(fr, c, f)) f = 'auto';
    if (c > 4 && (f === 'slow' || f === 'kado')) c = 4; if (c === 2 && f === 'dash') c = 3; return { c: c, f: f };
  };
function entNote(fr, q) {
  const s = fr === 1 ? '1号艇は1コースを守る。' : q.f === 'slow' && q.c === 4 ? `${fr > 4 ? '4コースを狙い、取れたら' : ''}スローの4艇目に入る（4対2）。`
    : (q.f === 'dash' || q.f === 'kado') && q.c === 3 ? `${fr > 3 ? '3コースを狙い、取れたら引いて' : fr === 2 ? '内を1艇に譲り、引いて' : '引いて'}、3コースのカドから行く（2対4）。`
    : q.c < fr ? `${q.c}コースを狙う。内の艇より先に2マークを回り終えれば入れる。早く回るほど、助走は短くなる。` : `枠番のコースに入る（${fr <= 3 ? 'スロー' : fr === 4 ? q.f === 'kado' ? 'ダッシュのカド' : 'ダッシュ。3コースの艇が引かなければカド' : 'ダッシュ'}）。`;
  return `<b>${s}</b>ピットからは自動で動く。水面で自分で操作したときは、入った場所がコースになる。`;
}
// 新人の進入制限（cmin＝このコースより内に入れない。4か6）：4〜6号艇は枠番どおり。1〜3号艇は、4コースより外の間だけ4〜6コースから選べる（ユーザー決定 2026-12-27）
//  at＝選ばないときのコース、c＝狙うコース、can＝選べるコース。ほかの新人が先に入るコースは選べない
function entLimit() {
  const P = R.player, lim = P.cmin || 1; if (lim < 2) return null;
  const put = m => KY.placeMin(R.boats, b => b === P ? m : b.cmin).indexOf(P) + 1, at = put(lim), can = P.waku < 4 && lim < 6 ? [4, 5, 6].filter(c => c >= lim && put(c) === c) : [];
  return { lim, at, can, c: can.includes(pEntry.c) ? pEntry.c : at };
}
// 3D版へ渡す進入：制限のある間は、選んだコースを「それより内に入れない」制限として渡す
function entSend() {
  const L = entLimit(), P = R.player;
  return { entry: L ? { c: null, f: L.c === 4 && pEntry.f === 'slow' ? 'slow' : 'auto' } : { ...pEntry }, cmin: R.boats.map(b => b === P && L && L.can.includes(L.c) ? L.c : b.cmin || 1) };
}
function limNote(fr, L, f) {
  const t = L.c === 4 ? f === 'slow' ? 'スローの4艇目。4対2' : 'ダッシュ。3コースの艇が引かなければカド' : 'ダッシュ', no = L.can.length ? [4, 5, 6].filter(c => !L.can.includes(c)) : [];
  const a = L.lim === 6 ? `${L.at}コースに入る（${t}）。` : L.can.length ? `${L.c === L.at ? '' : '内を譲って、'}${L.c}コースに入る（${t}）。` : `${L.at === fr ? '枠番どおり、' : ''}${L.at}コースに入る（${t}）。`;
  const b = L.lim === 6 ? '新人は、デビューから半年、または初めて1着を取るまで6コースだけ。1着を取ると4コースまで入れる。'
    : `新人が入れるのは4〜6コースだけ（デビューから1年、またはB1に上がるか、初めて優勝するまで）。${L.can.length ? '1〜3号艇のときは、4〜6コースから選べる。' : fr > 3 ? '4〜6号艇のときは、枠番どおりのコース。' : ''}${no.length ? `${no.join('・')}コースは、ほかの新人が入るので選べない。` : ''}`;
  return `<b>${a}</b>${b}`;
}
function refreshEntry() {
  const fr = R.player.waku, L = entLimit(), ok = (c, f) => L ? f === 'auto' || f === 'slow' && L.c === 4 : entCan(fr, c, f);
  if (pEntry.c && !(L ? L.can.includes(pEntry.c) : ok(pEntry.c, 'auto'))) pEntry.c = null;
  const f = ok(pEntry.c, pEntry.f) ? pEntry.f : 'auto', btn = (v, l, on, no) => `<button data-v="${v}" aria-pressed="${on}"${no ? ' disabled' : ''}>${l}</button>`;
  $('#maeSeg').innerHTML = (L ? L.can.length ? [4, 5, 6].map(c => btn(c, c, c === L.c, !L.can.includes(c))) : [btn(0, `${L.at}コース`, true)]
    : Array.from({ length: fr }, (_, i) => i + 1).map(c => c === fr ? btn(0, '枠なり', !pEntry.c) : btn(c, c, pEntry.c === c, !ok(c, 'auto')))).join('');
  $('#formSeg').innerHTML = [['auto', 'おまかせ'], ['slow', 'スロー'], ['dash', 'ダッシュ'], ['kado', 'カド']].map(([v, l]) => btn(v, l, f === v, !ok(pEntry.c, v))).join('');
  $('#entNote').innerHTML = L ? limNote(fr, L, f) : entNote(fr, entPick(fr, { c: pEntry.c, f }));
  $('#maeSeg').querySelectorAll('button').forEach(b => { b.onclick = () => { pEntry.c = +b.dataset.v || null; refreshEntry(); }; });
  $('#formSeg').querySelectorAll('button').forEach(b => { b.onclick = () => { pEntry.f = b.dataset.v; refreshEntry(); }; });
}
function refreshTilt() {
  const p = R.player;
  $('#tilts').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.t === p.tilt));
  $('#tiltCell' + p.waku).textContent = tiltStr(p.tilt);
  $('#tiltCard' + p.waku).textContent = tiltStr(p.tilt);
  tiltMeters(p.eff, p.tilt);
}
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
