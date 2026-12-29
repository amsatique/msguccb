'use strict';
// Force de chaque Appui : deux équipes tirées au sort, à budget égal, une seule a l'Appui. 50 % = inutile ; cible : 53 à 63 %, plus haut pour les plus rares.
// node tests/appuis.js [parties par Appui, 300] [« id,id »]
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads'), D = require('../data.js'), E = require('../engine.js'), N = +process.argv[2] || 300;
const L = D.SUPPORTS.filter(c => !process.argv[3] || process.argv[3].split(',').includes(c.id));
if (!isMainThread) for (const i of workerData) {
  const c = L[i]; let w = 0, n = 0; for (let k = 0; k < N; k++) {
    const r = E.rng(k * 7919 + 77), cote = k & 1, decks = [E.enemyDeck(9, r), E.enemyDeck(9, r)], s = E.create({ decks, aids: decks.map(d => E.enemyAids(9, r, d)), supports: [0, 1].map(t => (t === cote ? [c.id] : [])), map: (k >> 1) % D.MAPS.length, lieu: true, seed: k });
    s.autoSup = [true, true]; s.units.forEach(u => (u.ctrl = 2)); while (s.over === null) { E.step(s); s.fx.length = 0; } w += s.over === cote ? 1 : s.over < 0 ? .5 : 0; n += s.sup[cote][0].used;
  }
  parentPort.postMessage([{ id: c.id, r: c.r }, w / N, n / N]);
} else {
  const k = Math.max(1, Math.min(6, require('os').availableParallelism() - 2)), out = []; let live = k;
  for (let j = 0; j < k; j++) new Worker(__filename, { argv: process.argv.slice(2), workerData: L.map((_, i) => i).filter(i => i % k === j) }).on('message', m => out.push(m)).on('exit', () => { if (!--live) out.sort((a, b) => b[1] - a[1]).forEach(([c, w, n]) => console.log(c.id.padEnd(12), 'r' + c.r, (w * 100).toFixed(1) + ' %', 'appelé ' + Math.round(n * 100) + ' %')); });
}
