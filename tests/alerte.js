'use strict';
// Alerte de la semaine : dégâts moyens par combat selon le grade, l'IA jouant le camp du joueur. node tests/alerte.js [parties]
const E = require('../engine.js'), A = require('../alerte.js'), G = require('../gacha.js'), D = require('../data.js'), N = +process.argv[2] || 12;
for (let w = 0; w < 35; w += 1) { if (w >= 7 && w % 5 !== (w % 7) % 5) continue; const a = A.info(w), out = [];
  for (const g of [1, 4, 7, 10]) { let dm = 0, win = 0, t = 0;
    for (let k = 0; k < N; k++) { const r = E.rng(k * 97 + w); let deck = E.enemyDeck(g, r); if (a.regle === 'leger') { const l = D.MACHINES.filter(m => m.cost <= A.LEGER); deck = deck.map((q, i) => [l[(k * 5 + i * 3) % l.length].id, q[1], q[2]]); }
      const save = { ...G.fresh(), rank: g, deck, support: ['depanneuse', 'batterie'], aid: E.enemyAids(g, r, deck), alerte: { w, dmg: 0, palier: 0, best: 0 }, bons: [0, 0], jetons: 0, scrap: 0 }, c = A.setup(a, save), lv = Object.fromEntries([...deck.flat(), ...save.aid.flat(2)].filter(Boolean).map(id => [id, 1 + Math.floor(g / 3)]));
      const s = E.create({ lieu: true, decks: [deck, c.foe], levels: [lv, c.foeLevels], map: c.map, seed: k, skill: [.6, c.skill], time: c.time, gauge: c.gauge, goal: c.goal, boost: c.boost, supports: [c.sup, c.foeSup], aids: [c.aid, [[], [], []]], tp: c.tp, theme: c.theme }); s.autoSup[0] = true; s.units.forEach(u => (u.ctrl = 2)); while (s.over === null) { E.step(s); s.fx.length = 0; }
      const b = A.bilan(save, s); dm += b.n; win += s.over === 0; t += s.t; }
    out.push(`g${g} ${Math.round(dm / N)} dég. ${Math.round(win / N * 100)} % ${Math.round(t / N)} s`); }
  console.log(String(w).padStart(2), a.id.padEnd(13), a.regle.padEnd(6), out.join(' | ')); }
