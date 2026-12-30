// Cartes complètes à imprimer, 63 x 88 mm à 20 px/mm. Étape pour le pilote Chromium du jeu : le dessin est celui de carte.js et styles.css.
// Variables : ID (« mole,brume »), ART (dossier des illustrations), SAMPLE=1 (filigrane de spécimen). Illustration portrait attendue dans illustrations/<id>.webp
const fs = require('fs'), path = require('path');
module.exports = async ({ js, wait, send }) => {
  const num = JSON.parse(fs.readFileSync(path.join(__dirname, 'numeros.json')));
  // une page vide du jeu, avec ses seules données : pas de 3D à charger
  await send('Page.navigate', { url: await js('location.origin') + '/manifest.webmanifest' }); await wait(400);
  await js(`(async()=>{document.head.innerHTML='<link rel="stylesheet" href="/styles.css"><style>html,body{background:transparent!important}body{display:block;width:630px;height:880px;margin:0;padding:0;overflow:hidden;font-family:"Noto Sans",sans-serif}</style>';
    for(const f of ['data.js','engine.js','carte.js'])await new Promise((ok,no)=>{const e=document.createElement('script');e.charset='utf-8';e.src='/'+f;e.onload=ok;e.onerror=no;document.head.append(e)})})()`);
  await send('Emulation.setDeviceMetricsOverride', { width: 630, height: 880, deviceScaleFactor: 2, mobile: false }); await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  for (const id of (process.env.ID || 'vieillereine').split(',')) {
    if (await js(`Carte.NUM['${id}']`) !== num[id]) throw new Error(`numéro de ${id} : carte.js et numeros.json diffèrent`);
    const art = 'data:image/webp;base64,' + fs.readFileSync(path.join(process.env.ART || path.join(__dirname, 'illustrations'), id + '.webp')).toString('base64');
    await js(`(async()=>{await document.fonts.ready;const i=new Image();i.src='${art}';await i.decode();document.body.innerHTML=Carte.html(BY_ID['${id}'],{sample:${!!process.env.SAMPLE},art:i.src});Carte.cale(document.body)})()`); await wait(400);
    const f = path.join(process.argv[3], `carte-${id}${process.env.SAMPLE ? '-sample' : ''}.png`), { data } = await send('Page.captureScreenshot', { clip: { x: 0, y: 0, width: 630, height: 880, scale: 1 } }); fs.writeFileSync(f, Buffer.from(data, 'base64')); console.log(f);
  }
};
