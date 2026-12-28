'use strict';
// Test de fluidité : le même combat rejoué quelques secondes avec des réglages différents, pour savoir
// ce qui coûte vraiment sur l'appareil. La première ligne, sans aucun combat, donne le plafond de l'écran.
const Banc = (() => {
  const CAS = [['Écran seul, sans combat', null], ['Jeu normal, définition ×1', { banc: 1 }], ['Définition ×1,5', { banc: 1.5 }], ['Modèles détaillés', { banc: 1, fin: '' }], ['Détaillés et ×1,5', { banc: 1.5, fin: '' }], ['Sans ombres', { banc: 1, ombre: false }], ['Sans machines', { banc: 1, nu: true }], ['Jeu normal, à nouveau', { banc: 1 }]];
  const decks = [[['noctuelle', 'odile', null], ['pilon', 'anselme', null], ['chalumeau', 'celeste', null]], [['vieillereine', 'brume', null], ['grandecrecelle', 'nadja', null], ['crecelle', 'ismene', null]]];
  const aids = [[['pelle', null], ['palan', null], ['bricole', null]], [['cabestan', null], ['musaraigne', null], ['etambot', null]]]; // escortes appelées en continu : le cas le plus lourd
  const wait = ms => new Promise(r => setTimeout(r, ms));
  // Durées entre images pendant ms millisecondes
  const time = ms => new Promise(ok => { const l = []; let t0 = 0, last = 0; const f = t => { if (!t0) t0 = t; else l.push(t - last); last = t; t - t0 < ms ? requestAnimationFrame(f) : ok(l); }; requestAnimationFrame(f); });
  async function run(ms = 4000, pause = 1200) {
    const out = [], lock = await navigator.wakeLock?.request('screen').catch(() => null);
    await View3D.besoin([decks, aids].flat(9).map(id => BY_ID[id]).filter(c => c?.type === 'machine'));
    try {
      for (const [name, o] of CAS) {
        if (o) {
          View3D.banc = o.banc; View3D.fin = o.fin;
          Battle.start({ decks, aids, map: 1, seed: 4, title: `Test ${out.length + 1} sur ${CAS.length} : ${name}` }, () => {});
          Battle.state.units.forEach(u => { u.hp = u.maxhp = 1e7; u.ctrl = 2; }); Battle.state.time = 999; Battle.state.aids.forEach(a => { a.dead = 0; a.left = 1e6; a.x = a.tx = a.team ? 900 : 300; a.y = a.ty = 120 + a.owner.i * 190; });
          if (o.ombre === false) View3D.shade(false);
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
