'use strict';
// IA contre IA, réparti sur les cœurs : node tests/balance.js [parties]
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
const D = require('../data.js'), E = require('../engine.js');
if (!isMainThread) {
  const { from, to } = workerData, a = { left: 0, ko: 0, kills: 0, T: 0, draw: 0, st: {} };
  for (let i = from; i < to; i++) {
    const r = E.rng(i * 7919 + 77), decks = [E.enemyDeck(9, r), E.enemyDeck(9, r)], aids = decks.map(d => E.enemyAids(9, r, d)), s = E.create({ decks, aids, map: i % D.MAPS.length, seed: i });
    s.units.forEach(u => (u.ctrl = 2)); while (s.over === null) { E.step(s); s.fx.length = 0; }
    if (s.over === 0) a.left++; if (s.over < 0) a.draw++; if (!s.gauge[0] || !s.gauge[1]) a.ko++; a.T += s.t; a.kills += s.units.reduce((n, u) => n + u.kills, 0);
    aids.forEach((l, t) => l.flat(2).filter(Boolean).forEach(id => { const c = D.BY_ID[id], k = '_' + c.type + '.' + c.esc.k; (a.st[k] ??= [0, 0])[0]++; if (s.over === t) a.st[k][1]++; }));
    decks.forEach((d, t) => d.flat().filter(Boolean).forEach(id => { (a.st[id] ??= [0, 0])[0]++; if (s.over === t) a.st[id][1]++; }));
  }
  parentPort.postMessage(a);
} else {
  const N = +process.argv[2] || 2000, k = Math.max(1, Math.min(8, require('os').availableParallelism() - 2));
  Promise.all([...Array(k)].map((_, j) => new Promise((ok, no) => new Worker(__filename, { workerData: { from: Math.floor(j * N / k), to: Math.floor((j + 1) * N / k) } }).on('message', ok).on('error', no)))).then(l => {
    const sum = f => l.reduce((n, a) => n + a[f], 0), st = {};
    l.forEach(a => Object.entries(a.st).forEach(([id, [n, w]]) => { const q = (st[id] ??= [0, 0]); q[0] += n; q[1] += w; }));
    console.log(`camp gauche ${(sum('left') / N * 100).toFixed(1)} %, nuls ${sum('draw')}, K.-O. ${(sum('ko') / N * 100).toFixed(0)} %, durée ${(sum('T') / N).toFixed(0)} s, destructions ${(sum('kills') / N).toFixed(1)}`);
    console.log('escorte : ' + Object.entries(st).filter(([id]) => id[0] === '_').sort((a, b) => b[1][1] / b[1][0] - a[1][1] / a[1][0]).map(([id, [n, w]]) => `${id.slice(1)} ${(w / n * 100).toFixed(0)} % (${n})`).join(', '));
    for (const t of ['machine', 'pilote', 'equipement']) console.log(t + ' : ' + Object.entries(st).filter(([id]) => D.BY_ID[id]?.type === t).sort((a, b) => b[1][1] / b[1][0] - a[1][1] / a[1][0]).map(([id, [n, w]]) => `${id} ${(w / n * 100).toFixed(0)} % (${n})`).join(', '));
  });
}
