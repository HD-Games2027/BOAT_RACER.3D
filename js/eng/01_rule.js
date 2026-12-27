// ===== 波頭記念 レースエンジン =====
// 得点率が同じときの順位：上位着順の数（1着の数→2着の数→…6着）の多い方、それも同じなら抽選（節ごとに固定）
function tieOrder(a, b, salt) {
  for (let k = 1; k <= 6; k++) { const d = b.rides.filter(x => x === k).length - a.rides.filter(x => x === k).length; if (d) return d; }
  const h = id => { let x = (id + 1) * 2654435761 ^ (salt * 40503 + 12345); x = Math.imul(x ^ (x >>> 15), 2246822507); x = Math.imul(x ^ (x >>> 13), 3266489909); return (x ^ (x >>> 16)) >>> 0; };
  return h(a.id) - h(b.id);
}
const rateCmp = (a, b) => Math.abs(b.rate - a.rate) > 1e-9 ? b.rate - a.rate : 0;
const KY = (() => {
  
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function gauss(rng) { let u = 0; while (u === 0) u = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng()); }
  const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
  // ---- 生成 ----
  const FAM = ['佐藤', '鈴木', '高橋', '田中', '渡辺', '伊藤', '山本', '中村', '小林', '加藤', '吉田', '山田', '松本', '井上', '木村', '清水', '山崎', '池田', '橋本', '阿部', '石川', '前田', '藤田', '岡田', '後藤', '村上', '近藤', '坂本', '遠藤', '青木', '西村', '福田', '太田', '三浦', '藤原', '松田', '中島', '原田', '小野', '竹内', '金子', '和田', '中野', '上田', '野口', '菅原', '大野', '久保'];
  const GIV = ['翔太', '大輔', '健太', '拓也', '雄一', '隆', '誠', '浩二', '直樹', '亮', '和也', '達也', '剛', '修', '祐介', '啓太', '慎吾', '光', '蓮', '陸', '優斗', '大地', '美咲', '彩', '遥', '千尋', '真由', '勇気', '颯', '海斗'];
  // 実在の現役選手・著名人と同姓同名になる組み合わせ（2026-12-26 決定）。新しく作る名前だけに効き、すでにある選手の名前は変えない
  //  選手＝公式の期別成績、著名人＝人名の辞典（NEologd、2020年まで）と手で足した6人、プロ野球（NPB歴代）・J1の今の選手・オリンピック日本代表（東京・北京・パリ・ミラノ）。名簿や辞典にない人は残る
  const NGN = {
    佐藤: 'さくら 亮 修 健一 健太 光 剛 加奈 匠 千尋 和也 圭 大和 大地 大輔 宏 彩 恵 拓也 明日香 智也 楓 洋平 浩二 直樹 瞳 祐介 秀樹 美咲 美穂 舞 航 莉子 葵 蓮 裕太 誠 達也 遥 陽菜 隆 雄一 香織',
    鈴木: '亮 修 健一 健太 光 剛 匠 千尋 和也 啓太 圭 大地 大輔 奈央 宏 将太 康平 彩 恵 慎吾 拓也 明日香 杏 沙織 洋平 理沙 直樹 真奈美 秀樹 竜也 美咲 美穂 翔太 舞 葵 裕太 誠 達也 遥 隆 隼人 雄一 香織 大和 楓',
    高橋: '一輝 亮 修 健一 健太 優斗 光 剛 加奈 和也 圭 大地 大輔 奈央 宏 彩 恭平 恵 拓也 明日香 沙織 洋平 理沙 由佳 直樹 真由 瞳 秀樹 結衣 美咲 美穂 舞 航 葵 誠 達也 隆 雄一 颯 香織',
    田中: '亮 修 健一 健太 光 剛 千尋 和也 啓太 圭 大地 大輔 奈央 宏 康平 拓也 明日香 智也 沙織 浩二 理沙 直樹 真奈美 瞳 祐介 秀樹 美咲 美穂 翔太 舞 菜々 葵 裕太 誠 達也 陸 隼人 雄一 颯',
    渡辺: 'さくら 亮 修 健一 健太 光 剛 勇気 匠 千尋 和也 啓太 圭 大地 大輔 奈央 宏 恵 拓也 拓海 明日香 杏 楓 浩二 理沙 由佳 直樹 真奈美 瞳 祐介 秀樹 竜也 美穂 翔太 舞 航 葵 裕太 誠 陽菜 隆 雄一 陸',
    伊藤: 'さくら 亮 修 健一 健太 光 剛 匠 千尋 和也 啓太 圭 大和 大地 大輔 宏 彩 恵 早紀 明日香 智也 杏 楓 洋平 浩二 直樹 真奈美 瞳 祐介 秀樹 竜也 結衣 美咲 美穂 翔太 舞 裕太 誠 達也 遥 隆 航',
    山本: 'さくら 一輝 亮 修 健一 健太 剛 勇気 千尋 圭 大輔 将太 康平 彩 恵 慎吾 拓也 杏 浩二 理沙 直樹 真由 秀樹 航 蓮 誠 達也 隆 雄一',
    中村: 'さくら 亮 修 健一 健太 優斗 光 剛 匠 千尋 大地 大輔 宏 康平 恭平 慎吾 拓海 楓 沙織 洋平 浩二 祐介 秀樹 美穂 航 葵 誠 達也 隆 隼人 雄一 香織',
    小林: 'さくら 亮 修 健一 健太 優斗 光 剛 加奈 千尋 大地 大輔 宏 彩 恭平 恵 智也 洋平 浩二 由佳 直樹 真由 祐介 秀樹 竜也 美穂 航 莉子 誠 達也 隆 隼人 雄一 颯 香織',
    加藤: '修 健一 健太 光 剛 千尋 和也 啓太 圭 大和 大輔 将太 彩 恭平 恵 慎吾 拓也 明日香 智也 沙織 洋平 直樹 真由 秀樹 美穂 葵 誠 達也 遥 隆 隼人 雄一 蓮',
    吉田: '亮 修 健一 光 剛 匠 千尋 圭 奈央 宏 康平 恵 早紀 杏 沙織 洋平 浩二 直樹 秀樹 竜也 結衣 美穂 翔太 舞 葵 裕太 誠 達也 遥 陽菜 隼人 香織',
    山田: '亮 修 健一 健太 剛 和也 大地 大輔 宏 彩 智也 直樹 秀樹 竜也 結衣 美穂 舞 航 菜々 葵 誠 達也 陸 隆 雄一 香織 海斗 翔太',
    松本: 'さくら 亮 修 健一 健太 剛 匠 和也 大輔 彩 恵 慎吾 拓也 明日香 智也 楓 洋平 理沙 直樹 秀樹 竜也 美咲 美穂 航 誠 達也 陸 隆',
    井上: '一輝 亮 修 健一 健太 光 剛 千尋 大地 大輔 宏 康平 彩 恵 早紀 明日香 智也 直樹 瞳 祐介 美咲 翔太 舞 裕太 誠 達也 隆 雄一 香織',
    木村: '修 健太 優斗 剛 和也 啓太 大輔 彩 慎吾 拓也 楓 沙織 浩二 直樹 秀樹 美咲 美穂 翔太 舞 航 葵 蓮 誠 達也 遥 隼人 光',
    清水: '一輝 亮 健一 健太 光 剛 千尋 和也 圭 大輔 宏 康平 恵 明日香 智也 楓 洋平 理沙 直樹 真由 瞳 秀樹 美穂 翔太 舞 裕太 誠 達也 隆 香織',
    山崎: '亮 修 健一 健太 光 剛 大地 大輔 宏 彩 恵 智也 由佳 直樹 瞳 舞 裕太 誠 達也 隆 早紀',
    池田: '亮 修 優斗 光 剛 匠 千尋 圭 大輔 宏 彩 恵 拓也 明日香 浩二 直樹 美穂 舞 航 誠 隆 隼人 雄一 香織',
    橋本: '修 剛 和也 大地 宏 彩 恵 拓也 楓 直樹 美穂 翔太 舞 裕太 達也 陸 陽菜 雄一',
    阿部: '亮 修 健一 健太 和也 大輔 宏 彩 恵 悠真 沙織 浩二 理沙 直樹 翔太 裕太 誠 達也 隆 雄一 香織',
    石川: '亮 修 千尋 大地 慎吾 智也 沙織 海斗 湊 直樹 真奈美 瞳 秀樹 竜也 舞 航 葵 誠 達也 雄一 香織',
    前田: '健太 剛 勇気 和也 大和 大輔 宏 将太 恵 慎吾 明日香 晴人 洋平 浩二 直樹 秀樹 達也 陽菜 隆 隼人',
    藤田: 'さくら 健一 剛 大和 大輔 奈央 宏 彩 恭平 恵 拓也 明日香 智也 洋平 直樹 真奈美 瞳 舞 誠 香織',
    岡田: '光 剛 和也 大輔 恭平 恵 慎吾 拓也 沙織 理沙 直樹 真奈美 祐介 秀樹 誠 達也 陽菜 隆',
    後藤: 'さくら 亮 修 健一 光 剛 匠 圭 大輔 奈央 彩 拓也 早紀 明日香 沙織 浩二 理沙 直樹 秀樹 美穂 翔太 航 裕太 誠 隆 雄一 香織',
    村上: '修 健一 和也 啓太 大輔 彩 恵 沙織 海斗 由佳 航 達也 遥 隆',
    近藤: '健一 光 剛 加奈 千尋 和也 大輔 奈央 宏 慎吾 楓 直樹 真由 瞳 祐介 秀樹 誠 隆',
    坂本: '一輝 健一 剛 和也 大地 大輔 奈央 彩 理沙 秀樹 葵 達也',
    遠藤: 'さくら 亮 修 健太 大輔 宏 慎吾 浩二 真由 瞳 竜也 舞 航 誠 達也 遥 隆',
    青木: '亮 修 剛 大和 康平 智也 理沙 真奈美 秀樹 莉子 蓮 誠 達也 遥 陸 陽菜 隆 香織',
    西村: '一輝 修 健一 勇気 大輔 奈央 宏 慎吾 拓也 洋平 浩二 理沙 由佳 直樹 秀樹 美咲 誠 雄一 香織',
    福田: '修 健一 健太 和也 宏 康平 拓也 明日香 海斗 由佳 祐介 舞 誠 達也 隆 雄一',
    太田: '一輝 亮 健一 光 剛 大輔 宏 早紀 浩二 理沙 真由 瞳 祐介 美穂 誠 達也 隆',
    三浦: '修 健太 光 剛 加奈 千尋 和也 大地 大輔 沙織 直樹 真奈美 祐介 翔太 舞 葵 隆',
    藤原: 'さくら 健一 健太 剛 大輔 宏 将太 拓也 拓海 秀樹 竜也 美穂 舞 誠',
    松田: '一輝 亮 修 光 和也 大地 大輔 宏 早紀 明日香 浩二 理沙 直樹 瞳 美咲 翔太 誠 陸 雄一 颯',
    中島: '健一 健太 剛 和也 啓太 大地 大輔 宏 康平 彩 恵 拓也 洋平 浩二 舞 航 菜々 葵 蓮 誠 隆 雄一 香織',
    原田: '一輝 亮 健一 剛 大輔 宏 直樹 秀樹 翔太 葵 達也 隼人 雄一 香織',
    小野: '亮 修 健一 剛 勇気 匠 大地 大輔 恵 明日香 沙織 浩二 真由 達也 遥 隆',
    竹内: 'さくら 亮 修 優斗 光 千尋 和也 宏 彩 瞳 舞 葵 誠 香織',
    金子: '一輝 修 健一 剛 千尋 大地 大輔 宏 将太 彩 恭平 恵 沙織 洋平 祐介 美穂 翔太 舞 誠 達也 隼人',
    和田: '剛 圭 宏 拓也 明日香 理沙 瞳 秀樹 翔太 誠 達也 隆 颯',
    中野: 'さくら 健一 健太 光 剛 匠 和也 圭 大輔 宏 彩 恵 杏 直樹 真奈美 瞳 祐介 秀樹 美穂 翔太 裕太 誠 達也 香織',
    上田: '修 健一 健太 大地 大輔 宏 洋平 浩二 瞳 祐介 秀樹 竜也 美穂 誠 遥',
    野口: '修 大輔 宏 恵 拓也 洋平 由佳 航 達也 隆 香織',
    菅原: 'さくら 亮 健一 剛 和也 圭 大輔 宏 康平 拓也 洋平',
    大野: '亮 修 健一 大輔 恵 智也 由佳 舞 誠',
    久保: '修 優斗 明日香 直樹 隆'
  };
  for (const f in NGN) NGN[f] = new Set(NGN[f].split(' '));
  const ngName = n => { const [f, g] = n.split(' '); return !!(NGN[f] && NGN[f].has(g)); };
  function randomName(rng, used) { let n; do { n = pick(rng, FAM) + ' ' + pick(rng, GIV); } while (used.has(n) || ngName(n)); used.add(n); return n; }
  // 能力は5つ（各1〜100）：スタート・スタミナ・ターン・プロペラ調整・モーター整備。性格（style：0＝慎重〜100＝強気）と得意コースは別
  const AB5 = ['start', 'stam', 'turn', 'prop', 'maint'];
  const TOTAL0 = 190, BONUS0 = 10, SPREAD = 0.2;   // あなたの初期：各38を±20%でばらつかせて合計190（ボーナス込みでB2級の平均200）、ボーナス10点を自由に
  // 合計 total を5能力に配る：平均（total/5）の±spread でばらつかせ、合計を total ぴったりに合わせる（各 lo〜100）
  function randomAb(rng, total = TOTAL0, spread = SPREAD, lo = 5) {
    const m = total / 5, v = AB5.map(() => m * (1 + (rng() * 2 - 1) * spread));
    const s = v.reduce((a, b) => a + b, 0);
    let a = v.map(x => Math.max(lo, Math.min(100, Math.round(x * total / s))));
    let diff = total - a.reduce((x, y) => x + y, 0), guard = 0;
    while (diff !== 0 && guard++ < 5000) {
      const i = Math.floor(rng() * 5);
      if (diff > 0 && a[i] < 100) { a[i]++; diff--; } else if (diff < 0 && a[i] > lo) { a[i]--; diff++; }
    }
    return Object.fromEntries(AB5.map((k, i) => [k, a[i]]));
  }
  // CPUの ST の平均（スタート能力から）：0 .300、50 .200、80 .150、100 .100（2026-11-26）
  //  基準の間は直線でつなぐ：0〜50は1上がるごとに−.002、50〜80は約−.00167、80〜100は−.0025
  const CPU_ST = [[0, 0.300], [50, 0.200], [80, 0.150], [100, 0.100]];   // 2026-11-26 指定：0で.30・50で.20・80で.15・100で.10（間は直線）
  const cpuStMean = a => { a = clamp(a ?? 50, 0, 100); if (a <= CPU_ST[0][0]) return CPU_ST[0][1]; for (let i = 1; i < CPU_ST.length; i++) { const [x0, y0] = CPU_ST[i - 1], [x1, y1] = CPU_ST[i]; if (a <= x1) return y0 + (y1 - y0) * (a - x0) / (x1 - x0); } return CPU_ST[CPU_ST.length - 1][1]; };
  // ばらつきの幅（平均に対する±の割合）：弱気（style 0）±20%〜強気（100）±80%
  const cpuStSpread = st => 0.2 + 0.6 * clamp(st ?? 50, 0, 100) / 100;
  // CPUのペラの型：内の枠（1〜3）は出足寄り、外の枠（4〜6）は伸び寄りを選びやすい
  const CRAFT_AT = 60;
  const PERA_PT = 7.5, MOT_PT = 18, LEG_R = MOT_PT / PERA_PT;   // ばらつき（標準偏差）：ペラ・モーター。LEG_R＝回り足（ターン能力の点）を、出足・伸びと同じ幅の点に直す倍率
  const craftOf = v => Math.max(0, Math.min(1, ((v ?? 0) - CRAFT_AT) / (100 - CRAFT_AT)));   // 職人の効き 0〜1（60で0、100で1）
  const PROP_CRAFT = 4, MOT_CRAFT = 4;
  const MK3 = ['burst', 'start', 'power'];
  const bestK = m => MK3.reduce((a, k) => (m[k] > m[a] ? k : a), MK3[0]);
  const worstK = m => { const b = bestK(m); return MK3.filter(k => k !== b).reduce((a, k) => (m[k] < m[a] ? k : a), MK3.find(k => k !== b)); };   // 得意分野とは別の項目（3つ同じ値のとき重ならないように）
  const TUNE_MAX = 6, CRAFT_MAX = 4;   // 1項目あたり：調整（ペラ＋モーター）で上がるのは+6まで、職人で上がるのは+4まで（合計+10まで）（2026-11-24）
  function propAdj(ab, motor) {
    const fm = hasSk(ab, 'mc') ? craftOf(ab.maint) : 0, a = {};
    MK3.forEach(k => { a[k] = 0; });   // ペラ調整（全員）の自動の増減はなくした（2026-11-24）：レース間に「ペラ調整」を選んだときだけ効く（meet.ptune）
    if (motor) { if (fm) a[worstK(motor)] += MOT_CRAFT * fm; }   // ペラ職人はここではなく pcBonus（ペラに上乗せ）
    for (const k of MK3) a[k] = Math.min(CRAFT_MAX, Math.round(a[k]));
    return a;
  }
  // ペラ職人（2026-11-25）：得意戦法の足に上乗せ（出足・伸びはモーター値と同じ単位でMK倍、回り足はターン能力と同じ単位）
  // 配分（2026-11-25）：逃げ＝出足に全部、まくり＝伸びに全部、差し＝出足と回り足に半分ずつ
  const PC_SPLIT = { nige: { burst: 1 }, makuri: { start: 1 }, sashi: { burst: 0.5, turn: 0.5 } };
  const pcTac = ab => (ab && (ab.ftac || favTac(ab))) || 'nige';
  function pcBonus(ab) { const f = hasSk(ab, 'pc') ? craftOf(ab.prop) : 0, o = { burst: 0, start: 0, turn: 0 }; if (f) for (const [k, w] of Object.entries(PC_SPLIT[pcTac(ab)] || PC_SPLIT.nige)) o[k] = Math.round(PROP_CRAFT * f * w * 10) / 10; return o; }
  // 職人の内容（出走表の説明用）
  function craftInfo(ab, motor) {
    const L = { burst: '出足', start: '伸び', power: 'パワー', turn: '回り足' }, fp = hasSk(ab, 'pc') ? craftOf(ab.prop) : 0, fm = hasSk(ab, 'mc') ? craftOf(ab.maint) : 0;
    const pb = pcBonus(ab), pt = Object.entries(pb).filter(([, v]) => v > 0).map(([k, v]) => `${L[k]}+${v}`).join('・');
    return { fp, fm, pk: pt, mk: motor ? L[worstK(motor)] : '', pv: Math.round(PROP_CRAFT * fp * 10) / 10, mv: Math.round(MOT_CRAFT * fm * 10) / 10 };
  }
  // 水面の硬さ：レース場ごとにいつも同じ（9場を3段階に3場ずつ）。硬いほど転覆しやすい（柔らかい×0.72・普通×1・硬い×1.28）
  const HARD_LV = { soft: 15, normal: 50, hard: 85 };
  const VENUE_HARD = ['hard', 'normal', 'soft', 'normal', 'hard', 'soft', 'soft', 'hard', 'normal'];
  const venueHard = i => HARD_LV[VENUE_HARD[((i % 9) + 9) % 9]];
  function makeCond(rng) {
    // 風（2026-11-24）：基本は0〜5m（90%、等確率）。6m以上は10%（6m 5%・7m 3%・8m 2%）
    const wr = rng(), ws = wr < 0.9 ? Math.floor(wr / 0.9 * 6) : wr < 0.95 ? 6 : wr < 0.98 ? 7 : 8;
    const dir = ws === 0 ? 'calm' : pick(rng, ['tail', 'head', 'head', 'tail', 'left', 'right']);
    const tail = dir === 'tail' ? ws : dir === 'head' ? -ws : 0;
    const cross = (dir === 'left' || dir === 'right') ? ws : 0;
    const wave = Math.max(0, Math.round(ws * 1.1 + rng() * 3 - 1));
    const hard = HARD_LV[pick(rng, ['soft', 'normal', 'hard'])];   // 水面の硬さは3段階（柔らかい15・普通50・硬い85）。年間版は場ごとに固定
    const weather = pick(rng, ws >= 5 ? ['曇り', '雨', '曇り'] : ['晴', '晴', '曇り', '雨']);
    return { ws, dir, tail, cross, wave, hard, weather };
  }
  // ---- 安定板（2026-11-24）：荒れ水面（風7m以上か波8cm以上）で全艇に付ける ----
  //  よい点：波・横風に強くなる（握り・伸びの削れ、半径の膨らみが半分程度）、跳ね・転覆・引き波の揺さぶりが減る
  //  悪い点：最高速・伸び・出足が落ちる（まくりが届きにくくイン有利）、艇の返りが鈍く旋回半径が少し大きい、チルトは0度まで
  const STB = { on: c => (c.ws || 0) >= 7 || (c.wave || 0) >= 8, tiltMax: 0 };   // 安定板：風7m以上か波8cm以上。チルトは0度まで。効き方は3D版の env.js
  function cpuTilt(rng, w, cond) {
    if (cond && cond.stab) return rng() < 0.6 ? -0.5 : 0;   // 安定板：チルトは −0.5 か 0
    let t;
    if (w <= 2) t = -0.5;
    else if (w === 3) t = rng() < 0.6 ? -0.5 : 0;
    else if (w === 4) t = rng() < 0.6 ? 0 : -0.5;
    else if (w === 5) t = rng() < 0.5 ? 0.5 : 0;
    else t = rng() < 0.25 ? 1.5 : (rng() < 0.6 ? 0.5 : 0);
    if (cond.wave >= 6 && t > 0) t -= 0.5;
    return t;
  }
  // ---- 得意戦法 ----
  // 戦法ごとの得意度（0〜100）：逃げ・差し・まくり・まくり差し。使った戦法が伸びる（年間版）。CPUは得意戦法が級に応じて40〜100
  const TACF = ['nige', 'sashi', 'makuri', 'makurizashi'];
  // 技（3D版の tech.js と同じ）：ターン80で1つ。得意戦法が逃げ・まくり＝ウイリーモンキー、差し＝Vモンキー。覚えた技は、能力が下がっても忘れない
  const SKILLS = [['nige', 80, 'w'], ['makuri', 80, 'w'], ['sashi', 80, 'v']];
  const SKILL_L = { pc: 'ペラ職人', mc: 'モーター職人', pit: 'スーパーピット離れ', w: 'ウイリーモンキー', v: 'Vモンキー' };
  const OLD = new Set(['o', 'v', 'k', 'w', 'mz', 't']);   // 2D版のセーブに残っている技の印。13c の convert が読むまで消さない
  const favTac = ab => ab.ftac || null;
  // スーパーピット離れはスタート80で覚える（得意戦法に関係なし。2026-11-21変更）
  const PIT_START = 80;
  const learnOf = ab => { const had = new Set(ab.learn || []), s = [];
    for (const [tac, th, k] of SKILLS) if (tac === ab.ftac && ((ab.turn || 0) >= th || had.has(k))) s.push(k);
    for (const [k, v, th] of [['pit', ab.start, PIT_START], ['pc', ab.prop, CRAFT_AT], ['mc', ab.maint, CRAFT_AT]]) if ((v || 0) >= th || had.has(k)) s.push(k);
    for (const k of had) if (OLD.has(k) && !s.includes(k)) s.push(k);
    return s; };
  const techOf = ab => learnOf(ab).find(k => k === 'v' || k === 'w') || null;   // 表示用：ターンの技
  const hasSk = (ab, k) => !!ab && learnOf(ab).includes(k);
  const relearn = ab => { ab.learn = learnOf(ab); ab.tech = techOf(ab); };       // 能力が変わったあと、技を決め直す
  // 不良航法：1走につき得点から10点引く（2026-12-25 決定。同じ走で2回取られても10点）
  const FOUL_PT = 10;
  const foulOf = R => { const o = {}; R.boats.forEach(b => { if (b.foul3) o[b.rid] = b.foul3; }); return o; };             // 結果に残す形：選手番号 → 回数
  const foulCut = (s, res, id) => { if (res.foul && res.foul[id]) { s.pts -= FOUL_PT; s.foul = (s.foul || 0) + 1; } };   // s＝順位表の1人分
  const foulTxt = s => s.foul ? `<small>（減点${s.foul * FOUL_PT}）</small>` : '';
  // 得意戦法から進入の好み（逃げ＝イン、差し＝センター、まくり系＝アウト）
  const zoneOfTac = t => t === 'nige' ? 'in' : t === 'sashi' ? 'center' : 'out';
  // CPUの得意度：得意戦法は級に応じて（B2 40・B1 60・A2 80・A1 100）、ほかは0〜40。まくり80以上のCPUはまくり差しも伸ばしている
  function cpuTprof(rng, lvl, ftac) {
    const main = { B2: 40, B1: 60, A2: 80, A1: 100 }[lvl] ?? 50, o = {};
    for (const k of TACF) o[k] = Math.round(rng() * 40);
    o[ftac] = main;
    o.makurizashi = o.makuri >= 80 ? Math.round(40 + rng() * 60) : 0;   // まくり差しはまくり80から
    return o;
  }
  const courseZone = c => c <= 2 ? 'in' : c <= 4 ? 'center' : 'out';
  // 出走表：lineup＝枠の順の6人、c＝水面、tilt＝あなたのチルト。結果は 13c_race3d.js が書き足す
  function createRace(lineup, c, tilt) {
    const seed = (Math.random() * 4294967296) >>> 0, rng = mulberry32(seed), cond = { ...c }; if (cond.stab == null) cond.stab = STB.on(cond);   // 安定板を付けるか（水面で自動）
    const boats = lineup.map((L, i) => {
      const w = i + 1, ab = { ...L.ab }, eff = {}, adj = propAdj(ab, L.motor), pc = pcBonus(ab); ab.tech = techOf(ab);
      for (const k of MK3) eff[k] = clamp(Math.round(L.motor[k] + adj[k] + (pc[k] || 0)), 0, 100);   // 職人の分を足した、表示用の機力（3D版へは元の motor を渡し、職人は skill.js が足す）
      eff.turn = clamp(Math.round(50 + LEG_R * ((L.mawari || 0) + pc.turn)), 0, 100);   // 回り足（表示だけ。走りでは mawari をターン能力に足す）：50が真ん中
      const t = L.isPlayer ? tilt : cpuTilt(rng, w, cond);
      return { waku: w, course: w, isPlayer: !!L.isPlayer, name: L.name, rid: L.id, cls: L.cls, rv: L.rv || null, ms: L.ms || null, cmin: L.cmin || 1, mawari: L.mawari || 0, pera: L.pera || null, ab, stam0: L.stam0 ?? null, motorNo: L.motorNo, motor: { ...L.motor }, eff, tilt: cond.stab ? Math.min(t, STB.tiltMax) : t };
    });
    return { seed, cond, boats, player: boats.find(b => b.isPlayer) || null };
  }
  // ---- 進入（前付け・隊形） ----
  // 進入制限（2026-11-25・新人）：cmin＝このコースより内に入れない。制限の強い艇・枠の外の艇から、今の位置と制限の外側に近い空きへ。残りは元の並び順
  function placeMin(arr, cminOf) {
    const n = arr.length, slots = Array(n).fill(null);
    const rs = arr.map((b, i) => ({ b, i, m: Math.min(n, cminOf(b) || 1) })).filter(x => x.m > 1).sort((a, b) => b.m - a.m || b.i - a.i);
    if (!rs.length) return arr.slice();
    for (const x of rs) {
      const want = Math.max(x.i, x.m - 1); let j = -1;
      for (let k = want; k < n; k++) if (slots[k] === null) { j = k; break; }
      if (j < 0) for (let k = want - 1; k >= 0; k--) if (slots[k] === null) { j = k; break; }
      slots[j] = x.b;
    }
    const set = new Set(rs.map(x => x.b)), rest = arr.filter(b => !set.has(b)); let q = 0;   // 選手番号0（あなた）もあるので null で判定
    for (let k = 0; k < n; k++) if (slots[k] === null) slots[k] = rest[q++];
    return slots;
  }
  function fmtST(st) { if (st == null) return '—'; if (st < 0) return 'F' + (-st).toFixed(2).replace(/^0/, ''); return st.toFixed(2).replace(/^0/, ''); }
  return { LEG_R, venueHard, cpuStMean, cpuStSpread, TUNE_MAX, craftOf, AB5, TOTAL0, BONUS0, techOf, makeCond, randomAb, ngName, randomName, gauss, createRace, fmtST, courseZone, mulberry32, TACF, SKILLS, SKILL_L, PIT_START, CRAFT_AT, craftInfo, learnOf, relearn, FOUL_PT, foulOf, foulCut, foulTxt, favTac, zoneOfTac, cpuTprof, placeMin };
})();
if (typeof module !== 'undefined') module.exports = KY;
