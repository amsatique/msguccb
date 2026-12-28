'use strict';
// Tutoriel jouable : un vrai combat contre une cible qui ne riposte pas, une consigne à la fois.
const Tuto = (() => {
  // text : consigne ; look : bouton à montrer ; set : préparation ; keep : entretien à chaque image ; ok : étape réussie
  const lockOn = (u, e) => { if (u.target === e) { u.lockOn = e; u.lock = Math.min(1, u.lock + .02); } };
  // Points pleins et Soutiens reposés, sauf pendant un duel : il faut garder ce qui vient d'être payé
  const ready = (s, u) => { if (!s.duel) { u.tp = Engine.TP_MAX; u.strs.forEach(q => { q.cd = 0; }); } };
  const STEPS = [
    { text: 'Faites glisser votre machine, à gauche, vers le milieu du terrain.', set: (s, u, e) => { e.x = e.tx = 1050; }, ok: (s, u) => u.x > 330 },
    { text: 'La zone colorée est votre zone de tir. Approchez-vous de la cible : le tir part tout seul.', set: (s, u, e) => { e.x = e.tx = 820; }, ok: s => s.tally.first === 0 },
    { text: 'Chaque posture en bat une autre. Le coin vert montre celle qui bat la cible : touchez Garde. Des chevrons verts sur elle confirment votre avantage.', look: '[data-st="3"]', ok: (s, u) => u.stance === 3 },
    { text: 'Une posture peut aussi changer d’arme. Essayez Éclair : la zone devient courte et large.', look: '[data-st="1"]', ok: (s, u) => u.stance === 1 },
    { text: 'Une machine abîmée s’ouvre quelques secondes, avec des équerres autour d’elle. Gardez-la en zone pour remplir Visée : le gros bouton devient Percée, et c’est gratuit.', look: ['.sa'], keep: (s, u, e) => { e.open = Engine.OPEN; lockOn(u, e); }, ok: s => s.count.percee > 0 },
    { text: 'La Rupture se paie en points tactiques, gagnés avec la cadence. Touchez son bouton : le combat s’arrête. Engagez votre Soutien si vous voulez, puis lancez.', look: ['#duel .main', '.go'], set: (s, u, e) => { e.open = 0; }, keep: (s, u, e) => { ready(s, u); lockOn(u, e); }, ok: s => s.count.rupture > 0 },
    { text: 'Rouvrez cet écran : il propose d’autres manœuvres. Choisissez Égide, puis activez-la.', look: ['#duel [data-op="1"]:not(.on)', '#duel .main', '.go'], set: s => { s.lvl[0] = 3; }, keep: ready, ok: (s, u) => u.bstT > 0 },
    { text: 'Appelez votre Renfort. Il se bat quelques secondes et apporte sa compétence.', look: '.tr', set: (s, u) => { u.tros.forEach(a => { a.cd = 0; }); }, ok: s => s.count.renfort > 0 },
    { text: 'Touchez-le de nouveau : au lieu de vous suivre, il tient la position et porte plus loin.', look: '.tr', keep: (s, u) => { if (u.tro.dead) { u.tro.cd = 0; Engine.callAid(s, u); } u.tro.left = Math.max(u.tro.left, 4); }, ok: (s, u) => u.tro.post },
    { text: 'L’adversaire lance une Rupture. Engagez votre Soutien, puis touchez Défendre : les dégâts baissent de moitié.', look: ['#duel [data-q]:not(.on)', '#duel .main'], set: (s, u) => { u.tro.left = 0; u.ctrl = 1; }, keep: (s, u, e) => { ready(s, u); if (s.duel) return; u.hp = u.maxhp; e.tp = Engine.TP_MAX; e.lock = 1; e.lockOn = u; Engine.rupture(s, e, 0); }, ok: s => s.count.parade > 0 },
    { text: 'Ce bouton change le pilotage. Touchez-le jusqu’à Tout auto : la machine se bat seule, et une tactique s’affiche en haut.', look: '.ct', ok: (s, u) => u.ctrl === 2 },
    { text: 'La cible est presque détruite. Chaque machine perdue coûte son prix à la jauge de son camp : achevez-la.', set: (s, u, e) => { e.hp = e.maxhp * .12; s.gauge[1] = Math.min(s.gauge[1], e.cost); }, last: true, ok: () => false },
  ];
  function guide() {
    let n = -1, box, seen = null;
    const next = s => { seen?.classList.remove('look'); seen = null; n = Math.min(n + 1, STEPS.length - 1); const q = STEPS[n], [u, e] = s.units; q.set?.(s, u, e); box.innerHTML = `<b>${n + 1} / ${STEPS.length}</b><p>${q.text}</p>${q.last ? '' : '<button>Passer</button>'}`; const b = box.querySelector('button'); if (b) b.onclick = () => { Duel.close(); if (s.duel) { s.duel.u.wind = 0; s.duel.u.windOn = null; s.duel = null; } next(s); }; };
    return {
      start(s) { box = document.getElementById('guide'); box.hidden = false; n = -1; const e = s.units[1]; e.stance = 0; e.maxhp = e.hp = 1e4; next(s); },
      tick(s) {
        if (s.over !== null) return; const q = STEPS[n], [u, e] = s.units; u.hp = Math.max(u.hp, u.maxhp * .6); if (!q.last) e.hp = Math.max(e.hp, e.maxhp * .5); q.keep?.(s, u, e);
        if (q.look) { const b = [].concat(q.look).map(c => document.querySelector(c[0] === '#' ? c : Duel.on ? null : '#units article ' + c)).find(Boolean); if (b !== seen) { seen?.classList.remove('look'); b?.classList.add('look'); seen = b; } }
        if (q.ok(s, u, e)) { Sound.card(1); next(s); }
      },
      stop() { seen?.classList.remove('look'); if (box) { box.hidden = true; box.innerHTML = ''; } },
    };
  }
  // done(réussi) : appelé à la fin ou après un abandon
  function run(view, done) {
    Battle.start({ decks: [[['bricole', 'odile', null]], [['chalumeau', 'yelda', null]]], aids: [[[['pelle'], ['maud']]], [[[], []]]], map: 1, seed: 3, time: 1800, drill: true, fps: false, view, guide: guide(), title: 'Tutoriel' }, s => done(s.over === 0));
  }
  return { run, STEPS };
})();
