'use strict';
// Ligue, saisons mensuelles, contrats du jour et planche à gratter. Tout est calculé sur l'appareil :
// les rivaux sont fictifs et joués par l'IA, aucun serveur n'est consulté.
(function (root) {
  const D = typeof module !== 'undefined' ? require('./data.js') : { STYLES, CARDS, BY_ID, WEAPONS, MAPS, SUPPORTS };
  const EQ = (typeof module !== 'undefined' ? require('./recits.js') : Recits).EQUIPAGES;
  const E = typeof module !== 'undefined' ? require('./engine.js') : Engine;
  const START = 2026 * 12 + 11; // décembre 2026 = saison 1
  const THEMES = [['Marée basse', 'harpon'], ['Nuit des chalumeaux', 'torche'], ['Grand rivetage', 'rivet'], ['Pluie de lest', 'mortier']];
  const CLASSES = [
    { name: 'Matelot', min: 0, jet: 10 }, { name: 'Gabier', min: 120, jet: 20 }, { name: 'Bosco', min: 280, jet: 35 },
    { name: 'Second', min: 480, jet: 50, bon2: 1 }, { name: 'Capitaine', min: 720, jet: 70, bon2: 1 }, { name: 'Commodore', min: 1000, jet: 100, bon3: 1 },
  ];
  const CREWS = ['Les Sept-Amarres', 'Cale Sèche', 'La Bruyante', 'Équipage Tarasque', 'Les Contre-Rails', 'Dame Oriflamme', 'Quai Zéro', 'Les Mal-Lunés', 'Fonderie Basse', 'Vent Debout', 'La Triplette', 'Les Dépareillés', 'Astre et Fils', 'Cordée Blanche', 'Le Dernier Quart'];
  const index = d => Math.max(0, d.getFullYear() * 12 + d.getMonth() - START);
  const day = d => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 864e5);
  function info(n) {
    const [name, weapon] = THEMES[n % THEMES.length], pick = (r, k) => { const l = D.CARDS.filter(c => c.r === r && c.type === 'machine'); return l[(n * k + k) % l.length].id; };
    const relic = pick(3, 1), a = pick(2, 3), b = pick(2, 2);
    return { n, name, weapon, val: .08, feat: a === b ? [relic, a] : [relic, a, b] };
  }
  const classOf = p => CLASSES.reduce((k, c, i) => (p >= c.min ? i : k), 0);
  // Quinze équipages qui montent au fil du mois
  function rivals(n, date) {
    const r = E.rng(n * 101 + 17), total = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate(), q = .35 + .65 * date.getDate() / total;
    return CREWS.map((name, i) => ({ i, name, pts: Math.round((60 + i * 78 + r() * 40) * q) })).sort((a, b) => b.pts - a.pts);
  }
  // Trois adversaires proches : un plus faible, un égal, un plus fort
  // Chaque équipage garde la même stratégie : on apprend à le connaître
  const STYLE = Object.keys(D.STYLES), style = i => STYLE[i * 5 % STYLE.length];
  function opponents(n, date, pts, round) {
    const l = rivals(n, date), near = [...l].sort((a, b) => Math.abs(a.pts - pts) - Math.abs(b.pts - pts)).slice(0, 5), r = E.rng(n * 7919 + day(date) * 13 + round), base = 1 + Math.min(9, pts / 115);
    for (let i = near.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [near[i], near[j]] = [near[j], near[i]]; }
    return [['Prudent', -1.2, 22, 12], ['Équilibré', 0, 32, 14], ['Risqué', 1.6, 46, 16]].map(([label, d, win, lose], k) => {
      const rank = Math.max(1, Math.min(10, Math.round(base + d))), seed = Math.floor(r() * 2 ** 31), q = E.rng(seed), deck = E.enemyDeck(rank, q, style(near[k].i), EQ[near[k].i].chef), aid = E.enemyAids(rank, q, deck);
      const lv = 1 + Math.floor(rank / 3), levels = Object.fromEntries([...deck.flat(), ...aid.flat(2)].filter(Boolean).map(id => [id, lv]));
      return { ...near[k], style: style(near[k].i), chef: EQ[near[k].i].chef, label, rank, win, lose, seed, deck, aid, levels, map: Math.floor(q() * D.MAPS.length), skill: Math.min(1, .12 + rank * .088), sup: rank < 3 ? [] : D.SUPPORTS.filter(c => c.r <= rank / 3).sort((a, b) => (a.id < b.id ? -1 : 1)).filter((_, j, a) => (j + seed) % a.length < (rank < 6 ? 1 : 2)).map(c => c.id) };
    });
  }
  // Une défaite ne fait jamais redescendre de classe
  function score(pts, win, o) { return win ? pts + o.win : Math.max(CLASSES[classOf(pts)].min, pts - o.lose); }
  // Passage de saison : récompense de la classe atteinte, puis 40 % des points conservés
  function roll(save, date) {
    const n = index(date); if (save.season.n === n) return null; if (save.season.n > n) { return null; }
    const c = CLASSES[classOf(save.season.pts)], played = save.season.games > 0, old = save.season.n;
    save.season = { n, pts: Math.floor(save.season.pts * .4), games: 0 };
    if (!played) return null; save.jetons += c.jet; save.bons[0] += c.bon2 || 0; save.bons[1] += c.bon3 || 0; return { old, c };
  }
  // --- Contrats du jour : trois, sans série à tenir ---
  const JOBS = [['win', 1, 'Gagnez un combat'], ['win', 2, 'Gagnez deux combats'], ['percee', 4, 'Lancez 4 Percées'], ['rupture', 3, 'Lancez 3 Ruptures'], ['kill', 6, 'Détruisez 6 machines'], ['renfort', 3, 'Appelez 3 Renforts'], ['parade', 1, 'Parez une Rupture avec un Soutien'], ['games', 3, 'Terminez 3 combats']];
  function jobs(d) { const r = E.rng(d * 31 + 5), l = JOBS.map((j, i) => i), out = []; while (out.length < 3) { const i = l.splice(Math.floor(r() * l.length), 1)[0]; if (!out.some(k => JOBS[k][0] === JOBS[i][0])) out.push(i); } return out.map(i => ({ key: JOBS[i][0], goal: JOBS[i][1], text: JOBS[i][2] })); }
  function today(save, date) { const d = day(date); if (save.jobs.day !== d) save.jobs = { day: d, prog: [0, 0, 0] }; return jobs(d).map((j, i) => ({ ...j, prog: Math.min(j.goal, save.jobs.prog[i]) })); }
  const JOB_PAY = { jet: 5, scrap: 100 };
  // Compte un combat terminé ; renvoie les contrats remplis à l'instant
  function progress(save, date, st) {
    return today(save, date).filter((j, i) => { const add = Math.max(0, st[j.key] || 0); save.jobs.prog[i] = Math.min(j.goal, j.prog + add); const ok = j.prog < j.goal && save.jobs.prog[i] >= j.goal; if (ok) { save.jetons += JOB_PAY.jet; save.scrap += JOB_PAY.scrap; } return ok; });
  }
  // --- Planche à gratter : douze lots connus d'avance, seul l'ordre est caché ; tous finissent par sortir ---
  const LOTS = n => [n % 4 === 3 ? 'bon3' : 'bon2', 'jet10', 'jet10', 'jet5', 'jet5', 'jet5', 'sc200', 'sc200', 'sc100', 'sc100', 'sc100', 'sc100'];
  const LOT = { bon3: 'Bon Relique', bon2: 'Bon Prototype', jet10: '10 jetons', jet5: '5 jetons', sc200: '200 ferraille', sc100: '100 ferraille' };
  function sheet(save) { const l = LOTS(save.sheet.n), r = E.rng(save.sheet.seed + save.sheet.n * 977); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }
  function scratch(save, i) {
    if (save.grat < 1 || save.sheet.open.includes(i) || !(i >= 0 && i < 12)) return null;
    const k = sheet(save)[i]; save.grat--; save.sheet.open.push(i);
    if (k === 'bon3') save.bons[1]++; else if (k === 'bon2') save.bons[0]++; else if (k.startsWith('jet')) save.jetons += +k.slice(3); else save.scrap += +k.slice(2);
    if (save.sheet.open.length === 12) { save.sheet.n++; save.sheet.open = []; }
    return k;
  }
  const api = { CLASSES, LOT, JOB_PAY, index, day, info, classOf, rivals, opponents, score, roll, today, progress, sheet, scratch, LOTS };
  if (typeof module !== 'undefined') module.exports = api; else root.Season = api;
})(typeof window !== 'undefined' ? window : globalThis);
