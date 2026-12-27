// ---------- 9つのレース場（VN）：名前・方位・発走時刻・コースの形。計算だけ（画面に依存しない）----------
//  face＝スタンドからバックを見る方角 [°]（北0・東90、時計回り）。ホームを1マークへ走る方角＝face＋90（3D版の opt.sun.head）
//  方位は、西日とスタンドの影の見え方から決めた設定（実在の場の向きではない）
//  shape＝3D版の opt.venue（コースの形）。まだ作っていない場は null＝今までのコース
const VN = (() => {
  const LIST = [
    { name: '薄暮', yomi: 'はくぼ', type: '狭いプール', face: 75, shape: null },
    { name: '早瀬', yomi: 'はやせ', type: '川', face: 330, shape: null },
    { name: '落陽', yomi: 'らくよう', type: '海', face: 270, shape: null },
    { name: '潮騒', yomi: 'しおさい', type: '河口', face: 0, shape: null },
    { name: '疾風', yomi: 'はやて', type: '山のふもと', face: 225, shape: null },
    { name: '夕凪', yomi: 'ゆうなぎ', type: '静かなプール', face: 180, shape: null, night: true },
    { name: '蒼天', yomi: 'そうてん', type: '静かなプール', face: 100, shape: null },
    { name: '水鏡', yomi: 'みずかがみ', type: '湖', face: 45, shape: null },
    { name: '残照', yomi: 'ざんしょう', type: '静かなプール', face: 150, shape: null }
  ];
  const get = v => v == null ? null : LIST[v] || null;
  // その月の開催 idx の場（12か月で、どの場にも上の格の開催が回る）
  const of = (idx, month) => (idx + 4 * ((month || 1) - 1)) % 9;
  // 発走時刻 [時]：1R〜12Rを等間隔。昼 11:10〜16:30、6〜8月 12:00〜17:45、ナイター 15:20〜20:35（一年中）
  const DAY = [11 + 10 / 60, 16.5], SUMMER = [12, 17.75], NIGHT = [15 + 20 / 60, 20 + 35 / 60];
  const clock = (v, month, rno) => { const k = LIST[v].night ? NIGHT : month >= 6 && month <= 8 ? SUMMER : DAY; return k[0] + (k[1] - k[0]) * (rno - 1) / 11; };
  const hm = h => { const m = Math.round(h * 60); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
  const tag = v => { const p = get(v); return p ? p.name + (p.night ? '（ナイター）' : '') : ''; };
  // 1つのレースの場の条件：at＝{ v 場番号, month 月, rno レース番号 }。養成所など場のないレースは null
  const race = at => { const p = at && get(at.v); if (!p) return null; const h = clock(at.v, at.month, at.rno); return { name: p.name, time: hm(h), venue: p.shape, sun: { head: (p.face + 90) % 360, day: Math.round((at.month - 0.5) * 30.4), hour: h } }; };
  return { LIST, get, of, clock, hm, tag, race };
})();
if (typeof module !== 'undefined') module.exports = VN;
