'use strict';
// Score noté de fin de combat et grades : l'expérience monte et descend, un grade peut se perdre.
(function (root) {
  const GRADES = ['Arpète', 'Docker', 'Haleur', 'Riveteur', 'Grutier', 'Chef de quai', 'Maître de cale', 'Grand Éclusier', 'Intendant des lunes', 'Grand Amarreur'];
  const SAFE = 3, DUEL = 6; // jusqu'à SAFE on ne redescend pas ; à partir de DUEL, seule la Ligue fait monter
  const NOTES = [['S', 3100], ['A', 2550], ['B', 2100], ['C', 1000], ['D', 0]], WIN = { S: 50, A: 40, B: 32, C: 25, D: 20 }, SCRAP = { S: 80, A: 50, B: 25, C: 10, D: 0 }, REWARD = 10;
  const need = g => 40 + 20 * g, name = g => GRADES[g - 1];
  // Lignes du score : [libellé, points]
  function score(s) {
    const t = s.tally, win = s.over === 0, l = [['Jauge restante', Math.round(1500 * s.gauge[0] / s.max[0])]];
    const add = (text, n, pts) => { if (n > 0) l.push([n > 1 ? `${text} × ${n}` : text, n * pts]); };
    if (win) { l.push(['Victoire', 500]); if (s.goal !== 'hold') add('Temps restant', 1, Math.round(Math.max(0, s.time - s.t) * 3)); }
    if (win && !s.losses[0]) l.push(['Aucune machine perdue', 300]);
    if (t.first === 0) l.push(['Première touche', 80]);
    if (s.lvl[0] > 1) l.push([`Cadence ${s.lvl[0]}`, 30 * (s.lvl[0] - 1)]);
    add('Machine détruite', s.losses[1], 60); add('Achevée par une Rupture', t.op, 80); add('Détruite d’un seul coup', t.one, 120);
    add('Percée réussie', t.percee, 40); add('Parade', s.count.parade, 60);
    const total = l.reduce((n, q) => n + q[1], 0); return { lines: l, total, note: NOTES.find(q => total >= q[1])[0] };
  }
  // Une sortie ou un duel de Ligue. Renvoie ce qui a changé ; modifie rank, exp, top.
  function apply(save, s, note, duel, k = 1) {
    const from = save.rank, was = save.exp, win = s.over === 0; let gain = 0, wait = false, reward = 0;
    if (win) {
      gain = Math.round(WIN[note] * k); save.exp += gain;
      if (save.exp >= need(save.rank)) {
        if (save.rank === GRADES.length) save.exp = need(save.rank);
        else if (save.rank >= DUEL && !duel) { save.exp = need(save.rank); wait = true; }
        else { save.exp -= need(save.rank); save.rank++; save.exp = Math.min(save.exp, need(save.rank) - 1); if (save.rank > save.top) { save.top = save.rank; reward = REWARD; save.jetons += REWARD; } }
      }
    } else if (s.over === 1) {
      const lost = Math.round((12 + 2 * save.rank) * ({ S: .5, A: .5, B: .7, C: .85 }[note] || 1));
      if (save.exp <= 0 && save.rank > SAFE) { save.rank--; save.exp = Math.floor(need(save.rank) * .5); } else save.exp = Math.max(0, save.exp - lost);
      gain = save.rank < from ? 0 : save.exp - was;
    }
    return { from, to: save.rank, gain, wait, reward };
  }
  // État affiché : promotion ou rétrogradation à portée
  function state(save) {
    const n = need(save.rank);
    if (save.exp <= 0 && save.rank > SAFE) return 'Une défaite vous ferait redescendre';
    if (save.rank === GRADES.length) return 'Le plus haut grade';
    if (save.rank >= DUEL && save.exp >= n - 40) return 'Promotion à jouer en Ligue';
    return save.exp >= n - 40 ? 'Promotion proche' : '';
  }
  const api = { GRADES, SAFE, DUEL, SCRAP, need, name, score, apply, state };
  if (typeof module !== 'undefined') module.exports = api; else root.Grade = api;
})(typeof window !== 'undefined' ? window : globalThis);
