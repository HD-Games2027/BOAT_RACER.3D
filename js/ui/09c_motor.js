  // ---- 場ごとのモーター（1年使い回し） ----
  //  C.vpool = { year, v: [ { m: {号機: {burst,start,power}}, pen: {号機: 翌月に引く分} } × 9場 ] }
  function venuePool(C, idx) {
    if (!C.vpool || C.vpool.year !== C.year) {
      C.vpool = { year: C.year, v: Array.from({ length: 9 }, () => { const m = {}; for (let no = 11; no <= 70; no++) m[no] = genMotor(rnd); return { m, pen: {} }; }) };
    }
    const P = C.vpool.v[idx];
    motRecInit(P);
    // 前の開催で整備の低い選手が乗っていた分（モーターの力を出しきれなかった分）を、この開催で能力から引く
    for (const no in P.pen) { const d = P.pen[no], m = P.m[no]; if (m && d > 0) for (const k of ['burst', 'start', 'power']) m[k] = Math.max(1, Math.round(m[k] - d)); }
    P.pen = {};
    return P;
  }
  // モーター調整の1年の合計（号機ごと）：P.tk[号機] = {burst,start,power}。開催ではこれを M.tuneK（今の合計）・M.tk0（開催前）に写す
  const tkOf = (P, no) => { const t = (P.tk && P.tk[no]) || { burst: 0, start: 0, power: 0 }, pr = (P.pr && P.pr[no]) || { burst: 0, start: 0, turn: 0 }; return { tuneK: { ...t }, tk0: { ...t }, pera: { ...pr }, pr0: { ...pr }, s0: P.s0 && P.s0[no] ? { ...P.s0[no] } : null }; };   // s0＝素性（1月の値。1203-169）   // ペラ（2026-11-25）：1月は中間（0）。開催の始めの状態を pr0 に
  // モーターの成績（1年間）：rec[号機] = { n: 出走, pts: 着順点の合計（1着10・8・6・4・2・6着1、事故・欠場0）, t2: 2連対 }
  //  当初評価 init[号機] = 1月に作ったときの総合（出足＋伸び＋パワー）。前の保存データは、最初に読んだときの値で代用
  const MOT_PTS = [10, 8, 6, 4, 2, 1];
  function motRecInit(P) {
    if (!P.rec) P.rec = {};
    if (!P.init) { P.init = {}; for (const no in P.m) P.init[no] = P.m[no].burst + P.m[no].start + P.m[no].power; }
    if (!P.s0) { P.s0 = {}; for (const no in P.m) P.s0[no] = { burst: P.m[no].burst, start: P.m[no].start, power: P.m[no].power }; }   // 素性（1203-169）：整備の伸び方の比。前の保存データは最初に読んだときの値で代用
  }
  // 開催の全レースの結果を、乗ったモーターの成績に足す
  function motRecAdd(P, meet) {
    motRecInit(P);
    for (const r of meet.races) {
      if (!r.res || r.res.skip || !r.lineup) continue;
      for (const id of r.lineup) {
        const M = meet.motors[id]; if (!M) continue;
        const e = P.rec[M.motorNo] || (P.rec[M.motorNo] = { n: 0, pts: 0, t2: 0 });
        const f = r.res.flags && r.res.flags[id], pl = r.res.order.indexOf(id);
        e.n++; if (!f && pl >= 0) { e.pts += MOT_PTS[pl] || 0; if (pl < 2) e.t2++; }
      }
    }
  }
  // 抽選画面のモーター評価（2月以降）：使われたモーターは実際の勝率で、使われていないモーターは当初評価のまま
  //  勝率の評価は、この開催の48機のうち使われたモーターの中での順位で決める（上位12%エース機・31%まで好素性・69%まで普通・88%まで低調・残りワースト級。当初評価の総合の分かれ目と同じ割合）
  function motorEval(C, meet, id) {
    if ((C.month || 1) < 2 || meet.venue == null || !C.vpool || C.vpool.year !== meet.vYear) return null;
    const P = C.vpool.v[meet.venue]; if (!P) return null; motRecInit(P);
    const M = meet.motors[id], no = M.motorNo, e = P.rec[no];
    const rate = x => x.pts / x.n;
    if (e && e.n > 0) {
      const used = meet.ids.map(i => P.rec[meet.motors[i].motorNo]).filter(x => x && x.n > 0);
      const rank = 1 + used.filter(x => rate(x) > rate(e)).length, q = (rank - 0.5) / used.length;
      const grade = q <= 0.12 ? ['エース機', 'ace'] : q <= 0.31 ? ['好素性', 'good'] : q <= 0.69 ? ['普通', ''] : q <= 0.88 ? ['低調', 'low'] : ['ワースト級', 'bad'];
      return { grade, kind: 'rate', rate: rate(e), n: e.n, rank, of: used.length };
    }
    const s0 = P.init[no] ?? (M.m0 ? M.m0.burst + M.m0.start + M.m0.power : 150);
    return { grade: null, kind: 'init', sum0: s0 };
  }
  // 開催が終わったら、使ったモーターの状態（整備・転覆の結果）を場へ戻す
  function poolBack(C, meet) {
    if (meet.venue == null || !C.vpool || C.vpool.year !== meet.vYear) return;
    const P = C.vpool.v[meet.venue]; if (!P) return;
    motRecAdd(P, meet);
    for (const id of meet.ids) { const M = meet.motors[id]; if (!M || P.m[M.motorNo] == null) continue;
      // 開催終了後：この開催で増えた分は一律50%減らす（減らす量は小数点以下切り上げ）。減った分はそのまま
      //  レース間のモーター調整の増減（M.tuneK）は部品の分として残すが、消耗で開催ごとに MT_WEAR（40%）だけ0へ戻る（1203-169。1月に全場のモーターが新しくなる）
      const wr = 1 - MT_WEAR, r2 = x => Math.round(x * 100) / 100;
      const keep = k => { const t = (M.tuneK && M.tuneK[k]) || 0, t0 = (M.tk0 && M.tk0[k]) || 0, v = Math.round(M.motor[k]) - t, v0 = M.m0 ? M.m0[k] - t0 : v, inc = v - v0; return Math.max(1, Math.min(99, (inc > 0 ? v - Math.ceil(inc * 0.5) : v) + r2(t * wr))); };
      P.m[M.motorNo] = { burst: keep('burst'), start: keep('start'), power: keep('power') };
      if (M.tuneK) { P.tk = P.tk || {}; P.tk[M.motorNo] = { burst: r2((M.tuneK.burst || 0) * wr), start: r2((M.tuneK.start || 0) * wr), power: r2((M.tuneK.power || 0) * wr) }; }
      if (M.pera) { P.pr = P.pr || {}; P.pr[M.motorNo] = { ...M.pera }; }   // ペラは次の節（次にこのモーターを引いた選手）へ引き継ぐ
      if (M.pen > 0) P.pen[M.motorNo] = Math.round(M.pen * 10) / 10; }
  }

