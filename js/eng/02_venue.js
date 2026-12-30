// ---------- 9つのレース場（VN）：名前・方位・発走時刻・コースの形。計算だけ（画面に依存しない）----------
//  face＝スタンドからバックを見る方角 [°]（北0・東90、時計回り）。ホームを1マークへ走る方角＝face＋90（3D版の opt.sun.head）
//  方位は、西日とスタンドの影の見え方から決めた設定（実在の場の向きではない）
//  flow＝川の流れ [m/s]（＋＝ホームで1マークへ押す。3D版の opt.flow）。書いていない場は流れなし
//  sea＝うねり（2026-12-30 決定「場ごとに抽選で入れる」。値は3D版の venue_pick.js と同じ）：a 進む角度 [°]（0＝1マークの方へ、180＝1マークの方から）・T 周期 [s]・p [[高さ cm, 割合]…]。書いていない場はうねりなし
//  shape＝3D版の opt.venue（コースの形）。tilt スタンドと岸の傾き・stand 1マーク横のスタンドまで・bank 向こう岸まで・bend マークの間の帯がスタートラインの所で向こう岸の側へ折れる量・lane スタートの並びを外へずらす量 [m]。null＝今までのコース
//  薄暮＝1マークがスタンドに近い（戸田の水面図の形）、蒼天＝1マークがスタンドから27.5m遠い（どちらも2026-12-30 決定。値は3D版の venue_pick.js と同じ）
const VN = (() => {
  const LIST = [
    { name: '薄暮', yomi: 'はくぼ', type: '狭いプール', face: 75, shape: { name: '薄暮', tilt: 0.0917, stand: 37, bank: 70.5, bend: 5.2, lane: 0 } },
    { name: '早瀬', yomi: 'はやせ', type: '川', face: 330, shape: null, flow: 0.3 },
    { name: '落陽', yomi: 'らくよう', type: '海', face: 270, shape: null, sea: { a: 135, T: 2.5, p: [[5, 0.7], [10, 0.3]] } },
    { name: '潮騒', yomi: 'しおさい', type: '河口', face: 0, shape: null, sea: { a: 180, T: 2.5, p: [[5, 0.6], [10, 0.27], [15, 0.13]] } },
    { name: '疾風', yomi: 'はやて', type: '山のふもと', face: 225, shape: null },
    { name: '夕凪', yomi: 'ゆうなぎ', type: '静かなプール', face: 180, shape: null },
    { name: '蒼天', yomi: 'そうてん', type: '静かなプール', face: 100, shape: { name: '蒼天', tilt: -0.0917, stand: 93.5, bank: 64.5, bend: -14.67, lane: 14.67 } },
    { name: '水鏡', yomi: 'みずかがみ', type: '湖', face: 45, shape: null },
    { name: '残照', yomi: 'ざんしょう', type: '静かなプール', face: 150, shape: null }
  ];
  const get = v => v == null ? null : LIST[v] || null;
  // 重賞の場（2026-12-27 の依頼）：月 → その月の重賞の場。並びは格の順（SCHED と同じ）
  //  SG・G1・G2 は、同じ格の中では場が重ならない（G1 は9場で1回ずつ）。合わせると年15開催で9場より多いので、1つの場に2つまで・間は5か月以上。G3 は1つの場に1〜2回。重賞は1つの場に年3〜4回
  //  持ち回り：この表は y＝0 の年。1年ごとに全部の場を5つずつずらす（グランプリも）。9年で元に戻り、SGはどれも9場を1回ずつ回る。SG・G1・G2 の間の5か月以上は、年をまたいでも守れる（ずらす数が1か5のときだけ）
  const CAL = { 1: [1, 0], 2: [4, 7], 3: [5, 6], 4: [2, 1], 5: [7, 4, 0], 6: [3, 8, 5], 7: [1, 2], 8: [6, 7, 3], 9: [5, 0, 8], 10: [4, 1, 2], 11: [3, 7, 6], 12: [8] };
  const of0 = (idx, month) => (idx + 4 * ((month || 1) - 1)) % 9;   // 前の決め方（この表ができる前に始まった月の開催だけが使う）
  // その月の開催 idx の場：重賞は表のとおり、一般戦は残りの場
  const cal = (month, y) => CAL[month || 1].map(v => (v + 5 * (y || 0)) % 9);
  const of = (idx, month, y) => { const c = cal(month, y), rest = LIST.map((p, i) => of0(i, month)).filter(v => !c.includes(v)); return idx < c.length ? c[idx] : rest[idx - c.length]; };
  // ナイターの開催：場では決めず、開催ごと。毎月9場のうち3場で、どの場も年4回（月をずらして回る）。グランプリは必ず夜。月の初めに決めて開催（nt）に入れる
  //  nt がないのは、この決め方になる前に始まった開催＝夕凪だけ夜
  const night = (v, month, y) => (v - cal(12, y)[0] + 12 - month + 18) % 3 === 0, isN = (v, nt) => nt == null ? v === 5 : !!nt;
  // 発走時刻 [時]：1R〜12Rを等間隔。昼 11:10〜16:30、6〜8月 12:00〜17:45、ナイター 15:20〜20:35（どの月も同じ）
  const DAY = [11 + 10 / 60, 16.5], SUMMER = [12, 17.75], NIGHT = [15 + 20 / 60, 20 + 35 / 60];
  const clock = (v, month, rno, nt) => { const k = isN(v, nt) ? NIGHT : month >= 6 && month <= 8 ? SUMMER : DAY; return k[0] + (k[1] - k[0]) * (rno - 1) / 11; };
  const hm = h => { const m = Math.round(h * 60); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
  const tag = (v, nt) => { const p = get(v); return p ? p.name + (isN(v, nt) ? '（ナイター）' : '') : ''; };
  // 1つのレースの場の条件：at＝{ v 場番号, month 月, rno レース番号, nt ナイターか }。養成所など場のないレースは null
  // その日のうねり { h 高さ [cm], T, a }：風と同じく、開催の中の1日は同じ。開催ごとに決まっている水面（conds）と日から決めるので、保存は増えず、出走表を開き直しても変わらない
  const sea = (v, conds, day) => {
    const o = (get(v) || {}).sea; if (!o || !conds) return null; let h = 0x811c9dc5; for (const c of JSON.stringify(conds) + '/' + day) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; let r = (h >>> 0) / 4294967296;
    const q = o.p.find(x => (r -= x[1]) < 0) || o.p[o.p.length - 1]; return { h: q[0], T: o.T, a: o.a };
  };
  const seaT = s => s ? `・うねり${s.h}cm` : '';
  const race = at => { const p = at && get(at.v); if (!p) return null; const h = clock(at.v, at.month, at.rno, at.nt); return { name: p.name, time: hm(h), venue: p.shape, flow: p.flow || 0, sea: at.sea || null, look: at.v, month: at.month, sun: { head: (p.face + 90) % 360, day: Math.round((at.month - 0.5) * 30.4), hour: h } }; };
  // 天候の呼び名：冬（12〜2月。3D版の ENV.winter と同じ）の「雨」は「雪」。表示だけで、保存と計算の値は「雨」のまま
  const wx = (w, month) => w === '雨' && (month === 12 || month === 1 || month === 2) ? '雪' : w;
  return { LIST, get, of, of0, night, clock, hm, tag, race, sea, seaT, wx };
})();
if (typeof module !== 'undefined') module.exports = VN;
