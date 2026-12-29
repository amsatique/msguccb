'use strict';
// Force de chaque carte à budget d'équipe égal : la carte est imposée, le reste de l'équipe et l'adversaire sont tirés au sort.
// node tests/cartes.js [parties par carte, 200] [type ou « id,id »] — à 200 parties, l'écart de hasard est d'environ 3,5 points
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
const D = require('../data.js'), E = require('../engine.js'), N = +process.argv[2] || 200, q = process.argv[3] || 'machine';
const L = D.CARDS.filter(c => (['machine', 'pilote', 'equipement'].includes(q) ? c.type === q : q.split(',').includes(c.id)));
const CAP = Math.min(D.COST_LIMIT, 720 + 9 * 32), rang = { machine: 0, pilote: 1, equipement: 2 };
function equipe(c, r) {
  const pris = l => l[Math.floor(r() * l.length)]; let best = null;
  for (let k = 0; k < 400 || !best; k++) {
    const u = new Set(c ? [c.id] : []), un = l => { let x; do x = pris(l); while (u.has(x.id)); u.add(x.id); return x.id; }, d = [0, 1, 2].map(() => [un(D.MACHINES), un(D.PILOTS), r() < .7 ? un(D.EQUIPS) : null]);
    if (c) d[0][rang[c.type]] = c.id; const p = E.deckCost(d); if (p <= CAP && (!best || p > E.deckCost(best))) { best = d; if (p > CAP - 40) break; }
  }
  return best;
}
if (!isMainThread) for (const i of workerData) {
  const c = L[i]; let w = 0; for (let k = 0; k < N; k++) {
    const r = E.rng(k * 7919 + 31), cote = k & 1, a = equipe(c, r), b = equipe(null, r), decks = cote ? [b, a] : [a, b], s = E.create({ decks, aids: decks.map(d => E.enemyAids(9, r, d)), map: (k >> 1) % D.MAPS.length, lieu: true, seed: k });
    s.units.forEach(u => (u.ctrl = 2)); while (s.over === null) { E.step(s); s.fx.length = 0; } if (s.over === cote) w++;
  }
  parentPort.postMessage([c.id, c.r, w / N]);
} else {
  const k = Math.max(1, Math.min(6, require('os').availableParallelism() - 2)), out = []; let live = k;
  for (let j = 0; j < k; j++) new Worker(__filename, { argv: process.argv.slice(2), workerData: L.map((_, i) => i).filter(i => i % k === j) }).on('message', m => out.push(m)).on('exit', () => { if (--live) return;
    for (const r of [0, 1, 2, 3]) { const l = out.filter(o => o[1] === r).sort((a, b) => b[2] - a[2]); if (l.length) console.log(`${D.RARITIES?.[r]?.name || 'rareté ' + r} (moyenne ${Math.round(l.reduce((n, o) => n + o[2], 0) / l.length * 100)} %) : ` + l.map(o => `${o[0]} ${Math.round(o[2] * 100)}`).join(', ')); } });
}
