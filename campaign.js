'use strict';
// Campagne originale : l'équipage de la Ligne 9 contre la compagnie Orvane.
// goal : gauge (vider la jauge), hold (tenir jusqu'au bout), boss (une seule machine renforcée)
const MISSIONS = [
  { name: 'Premier câble', who: 'odile', map: 0, goal: 'gauge', gauge: [1500, 700], skill: .1, foe: [['bricole','ismene',null],['chalumeau','anselme',null]], sup: [], text: 'Deux pilleurs découpent notre quai. Montrez-leur la sortie, et gardez-les dans votre zone de tir.' },
  { name: 'Marée de ferraille', who: 'yelda', map: 2, goal: 'gauge', gauge: [1500, 1100], skill: .2, foe: [['chalumeau','yelda',null],['pelle','anselme',null],['bricole','odile',null]], sup: [], text: 'Ils reviennent avec un mortier. Il tire par-dessus les piliers : ne restez pas plantés derrière.' },
  { name: 'Tenir le nœud', who: 'tiburce', map: 1, goal: 'hold', time: 75, gauge: [1100, 9999], skill: .3, foe: [['palan','tiburce',null],['crecelle','nadja',null],['cabestan','odile',null]], sup: [], text: 'La navette part dans une minute et quart. Inutile de gagner, il suffit d’être encore là.' },
  { name: 'La géomètre', who: 'sorel', map: 3, goal: 'gauge', gauge: [1500, 1400], skill: .4, foe: [['longuevue','sorel','lunette'],['longuevue','tiburce',null],['musaraigne','maud',null]], sup: ['vapeur'], text: 'Orvane a posté des tireurs autour de l’anneau. Coupez leurs lignes de vue avant d’approcher.' },
  { name: 'Le contremaître', who: 'ruben', map: 0, goal: 'boss', boost: { hp: 4.3, power: 2.2 }, skill: .5, foe: [['etambot','ruben','double']], sup: ['blindage'], text: 'Un seul Étambot, mais blindé trois fois. Attaquez à plusieurs : chaque machine en appui renforce la Rupture.' },
  { name: 'Galeries noires', who: 'maud', map: 2, goal: 'gauge', gauge: [1500, 1250], skill: .45, foe: [['musaraigne','maud','graisse'],['musaraigne','ivo','graisse'],['chalumeau','nadja','plaque']], sup: ['filet'], text: 'Trois torches rapides. Elles veulent le contact : reculez, et passez en Garde contre l’Assaut.' },
  { name: 'Dernière navette', aid: [[['palan'], ['tiburce']], [], [['chalumeau'], ['odile']]], who: 'nadja', map: 3, goal: 'hold', time: 80, gauge: [1500, 9999], skill: .38, foe: [['noctuelle','sorel',null],['crecelle','nadja','condensateur'],['pilon','anselme',null]], sup: ['batterie'], text: 'Tout le monde évacue la lune basse. Quatre-vingts secondes, pas une de moins.' },
  { name: 'Rouage de trop', aid: [[['pelle'], ['maud']], [['musaraigne'], ['ivo']], []], who: 'hermance', map: 1, goal: 'gauge', gauge: [1500, 1000], skill: .42, foe: [['grandecrecelle','brume','surpresseur'],['noctuelle','celeste','gyro'],['cabestan','ruben','double']], sup: ['barrage','depanneuse'], text: 'J’ai dessiné ces prototypes. Ils sont précis, mais leur énergie remonte lentement après une Rupture.' },
  { name: 'Les hauts-fourneaux', aid: [[['chalumeau'], ['yelda']], [['cabestan'], ['ruben']], []], who: 'ivo', map: 0, goal: 'gauge', gauge: [1500, 1000], skill: .5, foe: [['braisier','maud','plaque'],['pilon','hermance','lunette'],['etambot','ivo','graisse']], sup: ['blindage','barrage'], text: 'La fonderie d’Orvane se défend elle-même. Faites tomber le Braisier et le reste suivra.' },
  { name: 'Ligne de rupture', aid: [[['longuevue'], ['sorel']]], who: 'brume', map: 3, goal: 'boss', boost: { hp: 4.3, power: 1.9 }, skill: 1, foe: [['vieillereine','brume','oeil']], sup: ['signal','depanneuse'], text: 'La Vieille-Reine tient le dernier câble. Je l’ai pilotée trente ans. Je sais qu’on peut l’arrêter.' },
];
const GOALS = { gauge: 'Videz la jauge adverse', hold: 'Tenez jusqu’à la fin du temps', boss: 'Détruisez la machine renforcée' };
const Campaign = {
  setup(i) {
    const m = MISSIONS[i], cost = m.foe.reduce((n, s) => n + s.reduce((a, id) => a + (id ? BY_ID_C(id).cost : 0), 0), 0), lv = {};
    m.foe.flat().concat(m.sup).forEach(id => { if (id) lv[id] = 1 + Math.floor(i / 3); });
    return { foe: m.foe, foeLevels: lv, map: m.map, goal: m.goal, time: m.time || 180, gauge: m.goal === 'boss' ? [1500, cost] : m.gauge, boost: m.boost, foeSup: m.sup, foeAid: m.aid || [], foeSkill: m.skill };
  },
  // Trois étoiles : réussir, garder la moitié de sa jauge, ne perdre aucune machine ou finir vite.
  stars(i, s) {
    if (s.over !== 0) return [false, false, false];
    return [true, s.gauge[0] >= s.max[0] / 2, MISSIONS[i].goal === 'hold' ? s.losses[0] <= 1 : s.t <= 100];
  },
  starText: i => ['Mission réussie', 'Au moins la moitié de votre jauge', MISSIONS[i].goal === 'hold' ? 'Une machine perdue au plus' : 'En 100 secondes ou moins'],
};
const BY_ID_C = id => (typeof module !== 'undefined' ? require('./data.js').BY_ID : BY_ID)[id];
if (typeof module !== 'undefined') module.exports = { MISSIONS, GOALS, Campaign };
