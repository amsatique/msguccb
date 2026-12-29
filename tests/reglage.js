'use strict';
// Cherche, mission par mission, le réglage DUR qui amène la version difficile à la réussite voulue. node tests/reglage.js [réussite, .5] [parties par essai] [missions]
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
const E = require('../engine.js'), { MISSIONS, Campaign } = require('../campaign.js'), BUT = +process.argv[2] || .5, N = +process.argv[3] || 40, L = process.argv[4] ? process.argv[4].split(',').map(n => n - 1) : MISSIONS.map((_, i) => i);
if (!isMainThread) for (const i of workerData) {
  const essai = h => { let w = 0, e3 = 0; const c = Campaign.setup(i, true, h); for (let k = 0; k < N; k++) { const d = Campaign.team(i, E.enemyDeck(10, E.rng(k * 97 + i))), lv = Object.fromEntries(d.flat().filter(Boolean).map(id => [id, 5])), s = E.create({ lieu: true, decks: [d, c.foe], levels: [lv, c.foeLevels], map: c.map, obs: c.obs, tp: c.tp, dur: c.dur, style: c.style, seed: k, skill: [.6, c.foeSkill], time: c.time, gauge: c.gauge, goal: c.goal, boost: c.boost, supports: [['depanneuse', 'batterie'], c.foeSup], aids: [E.enemyAids(10, E.rng(k + 5), d), c.foeAid] }); s.autoSup[0] = true; s.units.forEach(u => (u.ctrl = 2)); while (s.over === null) { E.step(s); s.fx.length = 0; } const r = Campaign.stars(i, s, true); w += r[0]; e3 += r.every(Boolean); } return [w / N, e3 / N]; };
  let a = .82, b = 1.6, r; for (let n = 0; n < 5; n++) { const h = (a + b) / 2; r = essai(h); if (r[0] > BUT) a = h; else b = h; } const h = +((a + b) / 2).toFixed(2); parentPort.postMessage([i, h, ...essai(h)]);
} else {
  const k = Math.max(1, Math.min(6, require('os').availableParallelism() - 2)), out = []; let live = k;
  for (let j = 0; j < k; j++) new Worker(__filename, { argv: process.argv.slice(2), workerData: L.filter((_, i) => i % k === j) }).on('message', m => out.push(m)).on('exit', () => { if (!--live) { out.sort((a, b) => a[0] - b[0]); console.log(out.map(q => `${q[0] + 1}:${q[1]} (${Math.round(q[2] * 100)} %, ${Math.round(q[3] * 100)} %)`).join('  ')); console.log('const DUR = { ' + out.map(q => `${q[0]}: ${q[1]}`).join(', ') + ' };'); } });
}
