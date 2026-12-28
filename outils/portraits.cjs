// Poses des machines pour leurs cartes. Étape pour un pilote Chromium ; sort un PNG détouré par machine (View3D.studio).
// Variables : SORTIE (dossier), ID (« bricole,palan », toutes par défaut)
const fs = require('fs'), L = JSON.parse(fs.readFileSync(__dirname + '/portraits.json'));
const LUEUR = { ville: '#ff8a3c', forge: '#ff6a2a', port: '#ff9a5a', fosse: '#ffd08a', desert: '#ffc878', aube: '#ffb0a0', orage: '#b8a8ff', pluie: '#5ae0d0', vide: '#a890ff', soleil: '#7ab0ff', anneau: '#a8c8ff', neige: '#8ac0ff', hangar: '#ffe07a' };
const POSES = { // a : cap ; cam, vx, vy : caméra et visée depuis la tête ; b : angles ajoutés aux os
  leve: { a: -.5, cam: [10, 18, 135], vy: -13, b: { 2: [.25, 0, .3], 3: [0, 0, .95], 4: [-.45, 0, -.25], 5: [0, 0, .55] } },
  leve2: { a: -.2, cam: [-24, 22, 142], vy: -6, w: .6, ph: .9, b: { 0: [0, .15, -.05], 2: [.35, 0, .45], 3: [0, 0, .7], 4: [-.6, 0, .15], 5: [0, 0, .9] } },
  course: { a: .7, cam: [-10, 26, 140], vx: 9, vy: -13, ph: 1.4, w: 1, b: { 0: [0, 0, -.12], 4: [-.4, 0, -.2] } },
  course2: { a: .42, cam: [18, 16, 136], vx: 8, vy: -13, ph: 4.4, w: 1, b: { 0: [0, 0, -.15], 2: [.1, 0, -.05], 4: [-.5, 0, -.3], 5: [0, 0, .5] } },
  face: { a: .3, cam: [-30, 24, 130], vx: 5, vy: -14, w: .5, ph: 2, b: { 0: [0, 0, -.05], 2: [.2, 0, -.12], 4: [-.55, 0, .2], 5: [0, 0, .9] } },
  poing: { a: -.35, cam: [8, 16, 135], vy: -11, w: .5, ph: .9, b: { 0: [0, .1, -.05], 2: [.35, 0, .2], 3: [0, 0, .5], 4: [-.45, 0, -.3], 5: [0, 0, .5] } },
  poing2: { a: .4, cam: [-14, 20, 134], vy: -11, w: .8, ph: 1.4, b: { 0: [0, 0, -.1], 2: [.4, 0, .1], 3: [0, 0, .1], 4: [-.6, 0, .5], 5: [0, 0, .9] } },
};
module.exports = async ({ js, wait }) => {
  for (let i = 0; i < 200 && !await js('!!window.View3D&&typeof MACHINES!=="undefined"').catch(() => 0); i++) await wait(150);
  for (const id of process.env.ID ? process.env.ID.split(',') : Object.keys(L)) { await js(`View3D.besoin([BY_ID['${id}']]).then(()=>1)`); const [p, d] = L[id], u = await js(`View3D.studio(MACHINES.find(m=>m.id==='${id}'),${JSON.stringify({ fov: 31, c: LUEUR[d], ...POSES[p] })})`); fs.writeFileSync(`${process.env.SORTIE}/${id}.png`, Buffer.from(u.split(',')[1], 'base64')); }
};
