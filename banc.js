'use strict';
// Test de fluidité : le même combat rejoué quelques secondes avec des réglages différents, pour savoir
// ce qui coûte vraiment sur l'appareil. La première ligne, sans aucun combat, donne le plafond de l'écran.
const Banc = (() => {
  const CAS = [['Écran seul, sans combat', null], ['Jeu normal, définition ×1', { banc: 1 }], ['Définition ×1,5', { banc: 1.5 }], ['Modèles détaillés', { banc: 1, fin: '' }], ['Anciennes machines', { banc: 1, fin: '-ancien' }], ['Sans ombres', { banc: 1, ombre: false }], ['Sans machines', { banc: 1, nu: true }], ['Vue 2D', { plat: true }], ['Jeu normal, à nouveau', { banc: 1 }]];
  const decks = [[['noctuelle', 'odile', null], ['pilon', 'anselme', null], ['chalumeau', 'celeste', null]], [['vieillereine', 'brume', null], ['grandecrecelle', 'nadja', null], ['crecelle', 'ismene', null]]];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  // Durées entre images pendant ms millisecondes
  const time = ms => new Promise(ok => { const l = []; let t0 = 0, last = 0; const f = t => { if (!t0) t0 = t; else l.push(t - last); last = t; t - t0 < ms ? requestAnimationFrame(f) : ok(l); }; requestAnimationFrame(f); });
  async function run(ms = 4000, pause = 1200) {
    const out = [], lock = await navigator.wakeLock?.request('screen').catch(() => null);
    try {
      for (const [name, o] of CAS) {
        if (o) {
          View3D.banc = o.banc; View3D.fin = o.fin;
          Battle.start({ decks, map: 0, seed: 4, view: o.plat ? '2d' : '3d', title: `Test ${out.length + 1} sur ${CAS.length} : ${name}` }, () => {});
          Battle.state.units.forEach(u => { u.hp = u.maxhp = 1e7; u.ctrl = 2; }); Battle.state.time = 999;
          if (o.ombre === false) View3D.sun.castShadow = false;
          if (o.nu) View3D.u.forEach(v => { v.root.scale.setScalar(1e-4); v.root.traverse(q => { if (q.isMesh) q.layers.disableAll(); }); });
        }
        await wait(pause); const l = await time(ms), sum = l.reduce((a, b) => a + b, 0); if (o) Battle.stop();
        out.push([name, `${Math.round(l.length * 1000 / sum)} FPS, pire image ${Math.round(Math.max(...l))} ms`]);
      }
    } finally { View3D.banc = View3D.fin = undefined; Battle.stop(); lock?.release(); }
    return out;
  }
  return { run };
})();
