// Poses des machines pour les cartes en portrait (1088 x 1520, fond transparent). Étape pour le pilote Chromium du jeu.
// Variables : ID (« mole,standard »), JEU (dossier du jeu). La pose vient de outils/portraits.json ; seule la caméra change : plus loin et plus basse.
const fs = require('fs'), path = require('path'), O = path.join(process.env.JEU, 'outils'), L = JSON.parse(fs.readFileSync(O + '/portraits.json')), src = fs.readFileSync(O + '/portraits.cjs', 'utf8');
const { LUEUR, POSES } = new Function(src.slice(src.indexOf('const LUEUR'), src.indexOf('module.exports')) + 'return { LUEUR, POSES }')();
module.exports = async ({ js, wait }) => {
  for (let i = 0; i < 200 && !await js('!!window.View3D&&typeof MACHINES!=="undefined"').catch(() => 0); i++) await wait(150);
  await js(`document.querySelector('[data-go=cards]')?.click()`); // l'accueil 3D ralentirait tout
  for (const id of process.env.ID.split(',')) { const [p, d] = L[id], o = POSES[p]; await js(`View3D.besoin([BY_ID['${id}']]).then(()=>1)`);
    const u = await js(`View3D.studio(BY_ID['${id}'],${JSON.stringify({ c: LUEUR[d], ...o, fov: 36, cam: [o.cam[0], -4, 205], vx: 0, vy: -20 })},1088,1520)`); fs.writeFileSync(path.join(process.argv[3], id + '.png'), Buffer.from(u.split(',')[1], 'base64')); console.log(id); }
};
