'use strict';
// Force de chaque stratégie adverse, à budget égal, contre des équipes sans stratégie. Cible : 45 à 58 %.
// node tests/styles.js [parties par stratégie, 400] [grade, 9] [stratégies, « siege,meute »]
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads'), D = require('../data.js'), E = require('../engine.js'), N = +process.argv[2] || 400, G = +process.argv[3] || 9, L = [...Object.keys(D.STYLES), null];
if (!isMainThread) for (const st of workerData) {
  let w = 0, t = 0; for (let k = 0; k < N; k++) {
    const r = E.rng(k * 7919 + 53), decks = [E.enemyDeck(G, r), E.enemyDeck(G, r, st)], s = E.create({ decks, aids: decks.map(d => E.enemyAids(G, r, d)), map: k % D.MAPS.length, lieu: true, seed: k, style: st });
    s.units.forEach(u => (u.ctrl = 2)); while (s.over === null) { E.step(s); s.fx.length = 0; } w += s.over === 1 ? 1 : s.over < 0 ? .5 : 0; t += s.t;
  }
  parentPort.postMessage([st || 'aucune', w / N, t / N]);
}
else for (const st of process.argv[4] ? process.argv[4].split(',') : L) new Worker(__filename, { workerData: [st], argv: process.argv.slice(2) }).on('message', ([n, w, t]) => console.log(n.padEnd(12), (w * 100).toFixed(1) + ' %', Math.round(t) + ' s'));
