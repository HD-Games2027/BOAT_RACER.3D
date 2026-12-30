  // ---- レース ----
  function play(race) {
    const ch = cur(), L = lvOf(ch), m = ch.meet, cc = ch.cc;
    CE.cpuTune(cc, m, race);
    const lineup = race.lineup.map(id => { const r = cc.racers[id]; return { id, isPlayer: id === 0, cls: r.cls, name: r.name, rv: r.rvc ? { c: r.rvc } : null, ab: CE.raceAb(cc, m, id), motor: CE.motEff(cc, m, id), mawari: CE.mawariOf(cc, m, id), motorNo: m.motors[id].motorNo, stam0: stamStart(cc, m, race, id) }; });
    R = KY.createRace(lineup, raceCond(m.conds[race.day - 1]), lastTilt);
    SC = { mod: CH, raceId: race.id, kind: race.kind, meet: meetName(L), grade: L.grade, rno: race.rno, at: { v: m.venue, month: monOf(m), rno: race.rno, nt: m.nt, sea: VN.sea(m.venue, m.conds, race.day) }, label: `${VN.get(m.venue).name}　${meetName(L)} ${race.day}日目 ${race.rno}R ${m.cgp && race.kind === '優勝戦' ? 'グランプリ優勝戦' : race.kind}` };
    buildCard(); show('#scr-card');
  }
  function record(raceId, Rr) {
    const ch = cur(); if (!ch) return;
    const m = ch.meet, race = m.races[raceId]; if (!race || race.res) return;
    race.res = raceRes(Rr);
    CE.maintainRace(ch.cc, m, race); fill(ch);
    save();
  }
  function ptsText(sc, p) {
    if (sc.kind === '予選') return p.status === 'fin' ? `　予選得点 +${SER[p.place - 1]}` : '　予選得点 0';
    if (sc.kind === 'ドリーム戦') return p.status === 'fin' ? `　予選得点 +${DRM[p.place - 1]}` : '　予選得点 0';
    if (/^トライアル/.test(sc.kind)) return p.status === 'fin' ? `　トライアル得点 +${SER[p.place - 1]}` : '　トライアル得点 0';
    if (sc.kind === '優勝戦') { const ch = cur(); return p.status === 'fin' && p.place === 1 ? `　チャレンジ${NUM[ch ? ch.n : 0]} クリア！` : ''; }
    return '';
  }
  return { hub, meetHub, record, ptsText, backLabel: '開催表へ', LV };
})();
$('#ttChal').onclick = () => { if (CR.summary()) CH.hub(); };
