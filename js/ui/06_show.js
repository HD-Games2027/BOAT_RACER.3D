// ---------- 結果 ----------
const clkT = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
function showResult() {
  const p = R.player, res = R.result;
  const big = p.status === 'fin' ? `${p.place}着` : p.flag === 'F' ? 'フライング' : p.flag === 'L' ? '出遅れ' : p.flag === '失' ? '失格' : p.flag === '転' ? '転覆' : p.flag === '妨' ? '妨害失格' : '完走できず';
  const sub = p.status === 'fin' ? (p.place === 1 ? `${/優勝戦$/.test(SC.kind) && SC.kind !== '準優勝戦' ? '優勝！ ' : ''}決まり手「${R.kimarite}」` : p.place <= 3 ? '舟券に絡んだ' : '着外') : p.flag === 'F' || p.flag === 'L' ? '返還' : p.flag === '失' ? 'マークを回らずに近道をした' : p.flag === '転' ? (p.rs3 === '外' ? 'ほかの艇に当てられた（責任外）' : '失格') : p.flag === '妨' ? '不良航法で相手を転覆させた' : '失格';
  const rows = res.map(b => {
    const pl = b.status === 'fin' ? b.place : b.flag || '欠';
    return `<tr class="${b.isPlayer ? 'me' : ''}"><td class="p">${pl}</td><td>${chip(b.waku)}</td><td style="font-weight:700">${clsTag(b.cls)}${esc(b.name)}${rvTag(b)}</td><td class="num" style="font-size:17px">ST ${KY.fmtST(b.st)}</td><td style="color:var(--muted);font-size:12px">${b.time3 ? clkT(b.time3) : '—'}</td></tr>`;
  }).join('');
  $('#resultUI').innerHTML = `<div class="sheet">
    <div class="resbig"><b>${big}</b><span>${esc(p.name)}・${p.waku}号艇　${sub}</span></div>
    <div class="kim"><div><span>決まり手</span><b>${R.kimarite}</b></div><div><span>3連単</span><b class="num" style="font-size:24px">${R.trifecta || '不成立'}</b></div>
    <div><span>水面</span><b style="font-size:15px">${R.cond.ws ? dirLbl[R.cond.dir] + R.cond.ws + 'm' : '無風'}・波${R.cond.wave}cm${VN.seaT(SC.at && SC.at.sea)}</b></div></div>
    <div class="tblwrap"><table class="res">${rows}</table></div>
    <div class="cta" style="margin-top:16px"><button class="btn primary" id="rSeries">${SC.mod.backLabel}</button></div>
  </div>`;
  $('#resultUI').hidden = false;
  const M = SC.mod;
  $('#resultUI .resbig span').textContent += M.ptsText(SC, p);
  M.record(SC.raceId, R);
  if (R.talk) $('#resultUI .cta').insertAdjacentHTML('beforebegin', R.talk);
  if (R.xpNote) $('#resultUI .cta').insertAdjacentHTML('beforebegin', `<p class="note" style="margin:10px 0 0">${R.xpNote}</p>`);
  $('#rSeries').onclick = () => { SC = null; M.meetHub(); };
}
// ---------- レースの入口と出口（年間キャリアとチャレンジで共通） ----------
// その日の水面 base に、レースごとのずれを足す。風速5mの境目はまたがない（6m以上は10%のまま）
function raceCond(base) {
  const c = { ...base };
  c.ws = Math.max(base.ws <= 5 ? 0 : 6, Math.min(base.ws <= 5 ? 5 : 8, base.ws + Math.round(Math.random() * 2 - 1)));
  if (!c.ws) { c.dir = 'calm'; c.tail = 0; c.cross = 0; } else { if (base.dir === 'calm') c.dir = 'head'; c.tail = c.dir === 'tail' ? c.ws : c.dir === 'head' ? -c.ws : 0; c.cross = (c.dir === 'left' || c.dir === 'right') ? c.ws : 0; }
  c.wave = Math.max(0, base.wave + Math.round(Math.random() * 2 - 1));
  return c;
}
// 走り終えたレース R → 成績に残す形（着順・F や失格・体力・ST・不良航法の回数・失格の責任）
function raceRes(R) {
  const o = { order: R.boats.filter(b => b.status === 'fin').sort((a, b) => a.place - b.place).map(b => b.rid), flags: {}, kim: R.kimarite, stam: {}, st: {}, foul: KY.foulOf(R), rs: {} };
  for (const b of R.boats) {
    if (b.status !== 'fin') o.flags[b.rid] = b.flag && '転妨不失FL'.includes(b.flag) ? b.flag : '欠';
    o.stam[b.rid] = Math.round(Math.max(0, b.stam ?? 0) * 10) / 10; if (b.st != null && isFinite(b.st)) o.st[b.rid] = Math.round(b.st * 100) / 100; if (b.rs3) o.rs[b.rid] = b.rs3;
  }
  return o;
}
