'use strict';
// Tutoriel jouable : un vrai combat contre une cible qui ne riposte pas, une consigne à la fois.
const Tuto = (() => {
  // text : consigne ; look : bouton à montrer ; set : préparation ; keep : entretien à chaque image ; ok : étape réussie
  const lockOn = (u, e) => { if (u.target === e) { u.lockOn = e; u.lock = Math.min(1, u.lock + .02); } };
  const STEPS = [
    { text: 'Faites glisser votre machine, à gauche, vers le milieu du terrain.', set: (s, u, e) => { e.x = e.tx = 1050; }, ok: (s, u) => u.x > 330 },
    { text: 'La zone colorée est votre zone de tir. Approchez-vous de la cible : le tir part tout seul.', set: (s, u, e) => { e.x = e.tx = 820; }, ok: s => s.tally.first === 0 },
    { text: 'Chaque posture en bat une autre. Le trait vert montre celle qui bat la cible : touchez Garde.', look: '[data-st="3"]', ok: (s, u) => u.stance === 3 },
    { text: 'Une posture peut aussi changer d’arme. Essayez Éclair : la zone devient courte et large.', look: '[data-st="1"]', ok: (s, u) => u.stance === 1 },
    { text: 'Gardez la cible dans la zone pour remplir Visée, puis touchez Percée. C’est gratuit, et la cible en sort affaiblie.', look: '.sa', keep: lockOn, ok: s => s.count.percee > 0 },
    { text: 'La Rupture coûte de l’énergie et frappe bien plus fort. Touchez son bouton, lisez les chiffres, puis confirmez.', look: '.go', keep: (s, u, e) => { u.en = 100; lockOn(u, e); }, ok: s => s.count.rupture > 0 },
    { text: 'Touchez encore ce bouton : la rangée des postures propose d’autres manœuvres. Choisissez Égide, puis confirmez.', look: '.go', set: s => { s.lvl[0] = 3; }, keep: (s, u) => { if (!u.wind) u.en = 100; }, ok: (s, u) => u.bstT > 0 },
    { text: 'Appelez votre Renfort. Il se bat quelques secondes et apporte sa compétence.', look: '.tr', set: (s, u) => { u.tros.forEach(a => { a.cd = 0; }); }, ok: s => s.count.renfort > 0 },
    { text: 'Touchez-le de nouveau : au lieu de vous suivre, il tient la position et porte plus loin.', look: '.tr', keep: (s, u) => { if (u.tro.dead) { u.tro.cd = 0; Engine.callAid(s, u); } u.tro.left = Math.max(u.tro.left, 4); }, ok: (s, u) => u.tro.post },
    { text: 'L’adversaire prépare une Rupture. Votre Soutien peut la parer : touchez Parer.', look: '.tr', set: (s, u, e) => { u.tro.left = 0; e.windOp = 0; e.windLock = e.windOff = e.windAcc = 0; e.windOn = u; }, keep: (s, u, e) => { u.strs.forEach(q => { q.cd = 0; }); e.windOn = u; e.wind = Engine.WIND; }, ok: s => s.count.parade > 0 },
    { text: 'Ce bouton change le pilotage. Passez en Tout auto : la machine se bat seule, et une tactique s’affiche en haut.', look: '.ct', set: (s, u, e) => { e.wind = 0; e.windOn = null; }, ok: (s, u) => u.ctrl === 2 },
    { text: 'La cible est presque détruite. Chaque machine perdue coûte son prix à la jauge de son camp : achevez-la.', set: (s, u, e) => { e.hp = e.maxhp * .12; s.gauge[1] = Math.min(s.gauge[1], e.cost); }, last: true, ok: () => false },
  ];
  function guide() {
    let n = -1, box, seen = null;
    const next = s => { seen?.classList.remove('look'); seen = null; n = Math.min(n + 1, STEPS.length - 1); const q = STEPS[n], [u, e] = s.units; q.set?.(s, u, e); box.innerHTML = `<b>${n + 1} / ${STEPS.length}</b><p>${q.text}</p>${q.last ? '' : '<button>Passer</button>'}`; const b = box.querySelector('button'); if (b) b.onclick = () => { n === 9 && (s.units[1].wind = 0); next(s); }; };
    return {
      start(s) { box = document.getElementById('guide'); box.hidden = false; n = -1; const e = s.units[1]; e.stance = 0; e.maxhp = e.hp = 1e4; next(s); },
      tick(s) {
        if (s.over !== null) return; const q = STEPS[n], [u, e] = s.units; u.hp = Math.max(u.hp, u.maxhp * .6); if (!q.last) e.hp = Math.max(e.hp, e.maxhp * .5); q.keep?.(s, u, e);
        if (q.look) { const b = document.querySelector('#units article ' + q.look); if (b && !b.classList.contains('look')) { b.classList.add('look'); seen = b; } }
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
