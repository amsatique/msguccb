'use strict';
// Difficulté des missions : l'IA joue le camp du joueur. node tests/campaign.js [parties par mission] [missions, « 9,24 »] ; DUR=1 : version difficile
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
const E = require('../engine.js'), { MISSIONS, Campaign } = require('../campaign.js'), N = +process.argv[2] || 60, DUR = !!process.env.DUR, LISTE = process.argv[3] ? process.argv[3].split(',').map(n => n - 1) : MISSIONS.map((_, i) => i);
if (!isMainThread) {
  for (const i of workerData.list) {
    let w = 0, w3 = 0, T = 0; const c = Campaign.setup(i, DUR);
    for (let k = 0; k < workerData.N; k++) {
      const d = Campaign.team(i, E.enemyDeck(DUR ? 10 : Math.min(10, i + 1), E.rng(k * 97 + i))), lv = Object.fromEntries(d.flat().filter(Boolean).map(id => [id, DUR ? 5 : Math.min(5, 1 + Math.floor(i / 3))]));
      const s = E.create({ lieu: true, decks: [d, c.foe], levels: [lv, c.foeLevels], map: c.map, obs: c.obs, tp: c.tp, dur: c.dur, style: c.style, seed: k, skill: [.6, c.foeSkill], time: c.time, gauge: c.gauge, goal: c.goal, boost: c.boost, supports: [['depanneuse', 'batterie'], c.foeSup], aids: [E.enemyAids(DUR ? 10 : Math.min(10, i + 1), E.rng(k + 5), d), c.foeAid] });
      s.autoSup[0] = true; s.units.forEach(u => (u.ctrl = 2)); while (s.over === null) { E.step(s); s.fx.length = 0; }
      const r = Campaign.stars(i, s, DUR); w += r[0]; w3 += r.every(Boolean); T += s.t;
    }
    parentPort.postMessage([i, w, w3, T]);
  }
} else {
  const k = Math.max(1, Math.min(5, require('os').availableParallelism() - 2)), out = []; let live = k;
  for (let j = 0; j < k; j++) new Worker(__filename, { workerData: { N, list: LISTE.filter((_, i) => i % k === j) } }).on('message', m => out.push(m)).on('exit', () => { if (!--live) out.sort((a, b) => a[0] - b[0]).forEach(([i, w, w3, T]) => console.log(String(i + 1).padStart(2), MISSIONS[i].name.padEnd(22), `réussite ${(w / N * 100).toFixed(0)} %, trois étoiles ${(w3 / N * 100).toFixed(0)} %, ${(T / N).toFixed(0)} s`)); });
}
