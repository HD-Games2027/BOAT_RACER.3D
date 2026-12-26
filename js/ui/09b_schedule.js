  // ---- 番組の手直し用の差分計算（2026-12-08 最適化）----
  //  選手×日ごとのレース番号の表 at を持ち、入れ替えで変わる選手・レースの分だけ数え直す（全体を数え直すのと結果は同じ）
  //  key は id と日から作る数（id は0以上の整数、日は1〜8）
  const SK = (id, day) => id * 16 + day;
  function slotIdx(races) {
    const at = new Map();
    for (const r of races) if (r.lineup) for (const id of r.lineup) { if (id == null) continue; const k = SK(id, r.day); let a = at.get(k); if (!a) at.set(k, a = []); a.push(r.rno); }
    return at;
  }
  const slotPairs = a => { let n = 0; if (a) for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (Math.abs(a[i] - a[j]) < GAP) n++; return n; };
  function slotMove(at, id, d0, r0, d1, r1) {   // id の (d0,r0) を (d1,r1) へ
    if (id == null) return;
    const a = at.get(SK(id, d0)); a.splice(a.indexOf(r0), 1);
    const k = SK(id, d1); let b = at.get(k); if (!b) at.set(k, b = []); b.push(r1);
  }
  // 入れ替え（もう一度呼べば元に戻る）：swapAll＝レースごと、swapSeat＝a の i 番の席と b の j 番の席
  function swapAll(at, a, b) { for (const id of a.lineup) slotMove(at, id, a.day, a.rno, b.day, b.rno); for (const id of b.lineup) slotMove(at, id, b.day, b.rno, a.day, a.rno); [a.lineup, b.lineup] = [b.lineup, a.lineup]; }
  function swapSeat(at, a, i, b, j) { const x = a.lineup[i], y = b.lineup[j]; slotMove(at, x, a.day, a.rno, b.day, b.rno); slotMove(at, y, b.day, b.rno, a.day, a.rno); a.lineup[i] = y; b.lineup[j] = x; }
  const dupN = l => { let n = 0; for (let i = 1; i < l.length; i++) for (let j = 0; j < i; j++) if (l[j] === l[i]) { n++; break; } return n; };
  // 予選の番組の手直し：同じ回（rd）のレースどうしで、同じ枠番の選手を入れ替える／レースごと入れ替える（枠番が節で重ならない決まりは保ったまま）
  function fixGaps(races, dream) {
    const Q = races.filter(r => r.rd != null && r.kind === '予選');
    if (!Q.length) return 0;
    let v = gapViol(races, dream);
    if (v <= 0) return v;
    const at = slotIdx(races), SAME = new Map(Q.map(a => [a, Q.filter(r => r !== a && r.rd === a.rd)]));
    const pen = r => { if (!dream || r.day !== 1 || r.kind === 'ドリーム戦') return 0; let n = 0; for (const id of r.lineup) if (id != null && dream.has(id)) n += 100; return n; };
    const keysOf = (ids, a, b) => { const ks = new Set(); for (const id of ids) if (id != null) { ks.add(SK(id, a.day)); ks.add(SK(id, b.day)); } return ks; };
    const sumK = ks => { let n = 0; for (const k of ks) n += slotPairs(at.get(k)); return n; };
    for (let it = 0; it < 150000 && v > 0; it++) {
      const a = Q[Math.floor(rnd() * Q.length)], same = SAME.get(a);
      if (!same.length) continue;
      const b = same[Math.floor(rnd() * same.length)];
      if (rnd() < 0.3) {
        const ks = keysOf(a.lineup.concat(b.lineup), a, b), v0 = sumK(ks) + pen(a) + pen(b);
        swapAll(at, a, b);
        const nv = v - v0 + sumK(ks) + pen(a) + pen(b);
        if (nv <= v) v = nv;
        else swapAll(at, a, b);
      } else {
        const w = Math.floor(rnd() * 6), ks = keysOf([a.lineup[w], b.lineup[w]], a, b), v0 = sumK(ks) + pen(a) + pen(b);
        swapSeat(at, a, w, b, w);
        const nv = v - v0 + sumK(ks) + pen(a) + pen(b);
        if (nv <= v) v = nv;
        else swapSeat(at, a, w, b, w);
      }
    }
    return v;
  }
  // あとから決まる番組（準優勝戦・一般戦）の席の手直し：同じ日にすでに走った（走る）レースと3レース空くように、レースどうしで選手を入れ替える
  //  keepSlot：席（枠番）を変えた分の罰（準優の枠番は予選順位で決まっているので、なるべく同じ枠番の中で入れ替える）
  function fixSeats(meet, list, keepSlot) {
    if (!list.length) return;
    const day = list[0].day, prev = {};
    for (const r of meet.races) if (r.day === day && r.lineup && !list.includes(r)) for (const id of r.lineup) if (id != null) (prev[id] = prev[id] || []).push(r.rno);
    const orig = {}; list.forEach(r => r.lineup.forEach((id, i) => { orig[id] = { r, i }; }));
    const seat = (r, id, i) => { let c = 0; for (const q of prev[id] || []) if (Math.abs(q - r.rno) < GAP) c += 1000; const o = orig[id]; if (keepSlot) c += 10 * Math.abs(o.i - i) + (o.r !== r ? 1 : 0); return c; };
    let c = 0; for (const r of list) r.lineup.forEach((id, i) => { c += seat(r, id, i); });
    if (c < 1000) return;
    for (let it = 0; it < 6000 && c > 0; it++) {   // 違反をなくしたあとも、席の動きが少なくなるよう続ける（差分は入れ替えた2席の分だけ）
      const a = list[Math.floor(rnd() * list.length)], b = list[Math.floor(rnd() * list.length)];
      if (a === b) continue;
      const i = Math.floor(rnd() * a.lineup.length), j = keepSlot && rnd() < 0.85 ? Math.min(i, b.lineup.length - 1) : Math.floor(rnd() * b.lineup.length);
      const x = a.lineup[i], y = b.lineup[j], nc = c - seat(a, x, i) - seat(b, y, j) + seat(a, y, i) + seat(b, x, j);
      if (nc <= c) { c = nc; a.lineup[i] = y; b.lineup[j] = x; }
    }
  }
  // 4日開催の予選：2日間（各日12R）、1人3走。枠番は 1-2枠・3-4枠・5-6枠 から1回ずつ
  function build4Yosen(ids, tries = 0) {
    const nR = ids.length / 2, G = [0, 1, 2];
    const L = Array.from({ length: nR }, () => new Array(6));
    for (const g of G) { const pm = shuffle(ids.slice()); for (let k = 0; k < nR; k++) { const sw = rnd() < 0.5; L[k][2 * g] = pm[2 * k + (sw ? 1 : 0)]; L[k][2 * g + 1] = pm[2 * k + (sw ? 0 : 1)]; } }
    const races = L.map((l, i) => ({ day: i < 12 ? 1 : 2, rno: i % 12 + 1, kind: '予選', lineup: l }));
    // 罰：同じ日の2走が3レース空かない 1000・1日3走 30・同じレースに同じ選手 100（差分で数える）
    const at = slotIdx(races), kc = k => { const a = at.get(k); return a ? slotPairs(a) * 1000 + (a.length >= 3 ? 30 : 0) : 0; };
    const sumK = ks => { let n = 0; for (const k of ks) n += kc(k); return n; };
    let c = 0; for (const r of races) c += dupN(r.lineup) * 100; for (const k of at.keys()) c += kc(k);
    for (let it = 0; it < 60000 && c > 0; it++) {
      if (rnd() < 0.15) {
        const a = races[Math.floor(rnd() * races.length)], b = races[Math.floor(rnd() * races.length)]; if (a === b) continue;
        const ks = new Set(); for (const id of a.lineup.concat(b.lineup)) { ks.add(SK(id, a.day)); ks.add(SK(id, b.day)); }
        const c0 = sumK(ks);
        swapAll(at, a, b);
        const nc = c - c0 + sumK(ks);
        if (nc <= c) c = nc;
        else swapAll(at, a, b);
        continue;
      }
      const g = Math.floor(rnd() * 3), a = races[Math.floor(rnd() * races.length)], b = races[Math.floor(rnd() * races.length)];
      const i = 2 * g + Math.floor(rnd() * 2), j = 2 * g + Math.floor(rnd() * 2);
      if (a === b && i === j) continue;
      if (a === b) { [a.lineup[i], b.lineup[j]] = [b.lineup[j], a.lineup[i]]; continue; }   // 同じレースの中の入れ替えは罰が変わらない（そのまま採用）
      const x = a.lineup[i], y = b.lineup[j], ks = new Set([SK(x, a.day), SK(x, b.day), SK(y, a.day), SK(y, b.day)]);
      const c0 = sumK(ks) + (dupN(a.lineup) + dupN(b.lineup)) * 100;
      swapSeat(at, a, i, b, j);
      const nc = c - c0 + sumK(ks) + (dupN(a.lineup) + dupN(b.lineup)) * 100;
      if (nc <= c) c = nc;
      else swapSeat(at, a, i, b, j);
    }
    if (c >= 1000 && tries < 8) return build4Yosen(ids, tries + 1);   // 行き詰まったら組み直す
    return races;
  }
  // 準優の日・優勝戦の日の一般戦：最初の1レースは成績のいちばん悪い6人（1回だけ）。残りのレースを残りの選手で割り振る（同じ日の2走は3レース空ける）
  //  pool：予選の成績が悪い順
  function packDay(gen, pool, tries = 0) {
    if (!gen.length) return;
    gen.sort((a, b) => a.rno - b.rno);
    gen[0].lineup = shuffle(pool.slice(0, 6));
    const rest = pool.slice(6), races = gen.slice(1);
    if (!rest.length) { races.forEach(r => { r.lineup = []; }); return; }
    const S = races.length * 6, n = rest.length, base = Math.floor(S / n), ex = S - base * n, seats = [];
    shuffle(rest.slice()).forEach((id, i) => { for (let k = 0; k < base + (i < ex ? 1 : 0); k++) seats.push(id); });
    shuffle(seats);
    races.forEach((r, i) => { r.lineup = seats.slice(i * 6, i * 6 + 6); });
    // 罰：3レース空かない 1000・同じレースに同じ選手 100（全員同じ日なので日は0として差分で数える）
    const at = new Map(); for (const r of races) for (const id of r.lineup) { let a = at.get(id); if (!a) at.set(id, a = []); a.push(r.rno); }
    const mv = (id, r0, r1) => { const a = at.get(id); a[a.indexOf(r0)] = r1; };
    let c = 0; for (const r of races) c += dupN(r.lineup) * 100; for (const a of at.values()) c += slotPairs(a) * 1000;
    for (let it = 0; it < 30000 && c > 0; it++) {
      const a = races[Math.floor(rnd() * races.length)], b = races[Math.floor(rnd() * races.length)];
      if (a === b || !a.lineup.length || !b.lineup.length) continue;
      const i = Math.floor(rnd() * a.lineup.length), j = Math.floor(rnd() * b.lineup.length);
      const x = a.lineup[i], y = b.lineup[j];
      if (x === y) continue;   // 同じ選手どうしの入れ替えは何も変わらない
      const c0 = (slotPairs(at.get(x)) + slotPairs(at.get(y))) * 1000 + (dupN(a.lineup) + dupN(b.lineup)) * 100;
      a.lineup[i] = y; b.lineup[j] = x; mv(x, a.rno, b.rno); mv(y, b.rno, a.rno);
      const nc = c - c0 + (slotPairs(at.get(x)) + slotPairs(at.get(y))) * 1000 + (dupN(a.lineup) + dupN(b.lineup)) * 100;
      if (nc <= c) c = nc;
      else { a.lineup[i] = x; b.lineup[j] = y; mv(x, b.rno, a.rno); mv(y, a.rno, b.rno); }
    }
    if (c >= 100 && tries < 8) { gen.forEach(r => { r.lineup = null; }); return packDay(gen, pool, tries + 1); }   // 行き詰まったら組み直す
    races.forEach(r => { r.lineup = r.lineup.filter(x => x != null); shuffle(r.lineup); });   // 枠番はばらばらに
  }
  let meet_dream = null;
