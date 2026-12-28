'use strict';
// Alerte de la semaine : une machine géante, une règle spéciale, des dégâts qui s'additionnent d'un combat à l'autre.
// Tout vient de la date, du lundi au dimanche : aucun serveur, la même alerte pour tout le monde.
(function (root) {
  const D = typeof module !== 'undefined' ? require('./data.js') : { BY_ID, WEAPONS, MAPS };
  const jour = d => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 864e5), semaine = d => Math.floor((jour(d) - 4) / 7), reste = d => 7 - ((jour(d) - 4) % 7);
  // [machine, pilote, équipement, taille, ce qu'on en dit]
  const GEANTS = [
    ['braisier', 'hermance', 'surpresseur', 1.9, 'La fonderie s’est levée cette nuit. Elle marche vers le port, et elle a faim.'],
    ['mole', 'brume', 'volet', 2.1, 'Quelqu’un a remis le Môle debout. Il cherche encore sa digue.'],
    ['pilon_as', 'tiburce', 'double', 1.9, 'Mille câbles rompus, un seul marteau. Il frappe tout ce qui dépasse.'],
    ['standard', 'gaspard', 'condensateur', 2, 'Le Standard rappelle tous ses abonnés, un par un. Ne décrochez pas.'],
    ['vieillereine', 'odile', 'oeil', 1.9, 'La Reine refait son tour des quais. Personne n’a osé lui dire que c’était fini.'],
    ['bourdon_as', 'leopold', 'double', 1.9, 'On l’entend depuis trois lunes. Faites-le taire avant le douzième coup.'],
    ['etrave_as', 'isaure', 'surpresseur', 1.8, 'Elle fonce tout droit depuis Orvane et n’a pas l’air de vouloir freiner.'],
  ];
  const LEGER = 260;
  const REGLES = [
    { k: 'leger', name: 'Poids plume', text: () => `Seules les machines à ${LEGER} points ou moins peuvent sortir.` },
    { k: 'arme', name: 'Arsenal', text: w => `Les armes de type ${D.WEAPONS[w].name} font 25 % de dégâts en plus, dans les deux camps.` },
    { k: 'seul', name: 'Sans filet', text: () => 'Ni Renforts, ni Soutiens, ni Appuis : vos trois machines et rien d’autre.' },
    { k: 'plein', name: 'Pleine charge', text: () => 'Tout le monde commence avec 6 points tactiques, le géant aussi.' },
    { k: 'court', name: 'Compte à rebours', text: () => 'Le combat ne dure que 90 secondes.' },
  ];
  const PALIERS = [[4000, 'scrap', 200], [12000, 'jet', 10], [26000, 'scrap', 500], [45000, 'bon2', 1], [75000, 'jet', 40]];
  const LOT = { scrap: n => `${n} ferraille`, jet: n => `${n} jetons`, bon2: () => 'un bon Prototype' };
  function info(w) { const [id, pilote, eq, taille, text] = GEANTS[w % GEANTS.length], r = REGLES[w % REGLES.length], arme = Object.keys(D.WEAPONS)[w % 4]; return { w, id, pilote, eq, taille, text, regle: r.k, name: r.name, dit: r.text(arme), arme, map: w % D.MAPS.length }; }
  // Remet le compteur à zéro au changement de semaine ; une date reculée ne rouvre rien
  function etat(save, d) { const w = semaine(d); if (w > save.alerte.w) save.alerte = { w, dmg: 0, palier: 0, best: 0 }; return info(save.alerte.w); }
  const refus = (a, deck) => (a.regle === 'leger' ? deck.filter(q => q[0] && D.BY_ID[q[0]].cost > LEGER).map(q => D.BY_ID[q[0]].name) : []);
  function setup(a, save) {
    const g = save.rank, seul = a.regle === 'seul', lv = Math.min(5, 1 + Math.floor(g / 2)), m = D.BY_ID[a.id], cost = [a.id, a.pilote, a.eq].reduce((n, id) => n + D.BY_ID[id].cost, 0);
    return { foe: [[a.id, a.pilote, a.eq]], foeLevels: { [a.id]: lv, [a.pilote]: lv, [a.eq]: lv }, map: a.map, goal: 'boss', gauge: [1500, cost], time: a.regle === 'court' ? 90 : 180, boost: { hp: (5.5 + .55 * g) * 1100 / m.hp, power: 1.35 + .055 * g, taille: a.taille }, skill: Math.min(1, .45 + .055 * g),
      sup: seul ? [null, null] : [...save.support], foeSup: seul ? [] : g < 4 ? ['vapeur'] : ['vapeur', 'depanneuse'], aid: seul ? [[], [], []] : save.aid.map(q => [...q]), tp: a.regle === 'plein' ? [6, 6] : undefined, theme: a.regle === 'arme' ? { weapon: a.arme, val: .25 } : undefined };
  }
  // Dégâts laissés sur la coque du géant, un quart de plus s'il tombe ; renvoie les paliers franchis
  function bilan(save, s) {
    const u = s.units.find(q => q.boss), n = Math.round(Math.max(0, u.maxhp - (s.over === 0 && u.dead ? 0 : u.hp)) * (s.over === 0 ? 1.25 : 1)), a = save.alerte, lots = []; a.dmg = Math.min(1e7, a.dmg + n); const rec = n > a.best; a.best = Math.max(a.best, n);
    while (a.palier < PALIERS.length && a.dmg >= PALIERS[a.palier][0]) { const [, k, q] = PALIERS[a.palier++]; if (k === 'scrap') save.scrap += q; else if (k === 'jet') save.jetons += q; else save.bons[0] += q; lots.push(LOT[k](q)); }
    return { n, rec, lots };
  }
  const api = { GEANTS, REGLES, PALIERS, LEGER, semaine, reste, info, etat, refus, setup, bilan, lot: i => LOT[PALIERS[i][1]](PALIERS[i][2]) };
  if (typeof module !== 'undefined') module.exports = api; else root.Alerte = api;
})(typeof window !== 'undefined' ? window : globalThis);
