'use strict';
// Parcours réel dans Chromium sans tête : node tests/ui.js [dossier des captures]. CHROME = chemin du navigateur.
const { spawn } = require('child_process'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const ROOT = path.join(__dirname, '..'), OUT = process.argv[2], TROIS = process.argv[3] === '3d', wait = ms => new Promise(r => setTimeout(r, ms));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const base = path.join(os.homedir(), '.cache/ms-playwright');
const found = fs.existsSync(base) ? fs.readdirSync(base).filter(d => d.startsWith('chromium_headless')).map(d => path.join(base, d, 'chrome-headless-shell-linux64/chrome-headless-shell'))[0] : null;
const chrome = process.env.CHROME || found;
if (!chrome) { console.log('Chromium absent, test ignoré'); process.exit(0); }
let live; const stop = setTimeout(() => { console.error('Test bloqué : arrêt après 80 s'); live?.kill(); process.exit(1); }, 80000);
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, path.normalize(q.url.split('?')[0] === '/' ? '/index.html' : q.url.split('?')[0])); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MIME[path.extname(f)] || 'text/plain' }); r.end(e ? '' : b); }); }).listen(0, '127.0.0.1');
  await new Promise(r => srv.on('listening', r)); const url = `http://127.0.0.1:${srv.address().port}/`, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rupture-'));
  const p = spawn(chrome, ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--remote-debugging-port=0', '--user-data-dir=' + dir, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  live = p;
  try {
    const port = await new Promise((ok, no) => { let t = ''; p.stderr.on('data', d => { t += d; const m = t.match(/127\.0\.0\.1:(\d+)\/devtools/); if (m) ok(m[1]); }); p.on('exit', () => no(new Error(t))); });
    const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'), ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => (ws.onopen = r));
    let n = 0; const cb = {}, errs = []; ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { cb[d.id](d); delete cb[d.id]; } else if (d.method === 'Runtime.exceptionThrown') errs.push(d.params.exceptionDetails.exception?.description); };
    const send = (method, params = {}) => new Promise((ok, no) => { cb[++n] = d => (d.error ? no(new Error(method + ' ' + d.error.message)) : ok(d.result)); ws.send(JSON.stringify({ id: n, method, params })); });
    const js = async e => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(e + '\n' + r.exceptionDetails.exception?.description); return r.result.value; };
    const click = q => js(`(()=>{const b=document.querySelector(${JSON.stringify(q)});if(!b)throw Error('absent '+${JSON.stringify(q)});b.click()})()`);
    const size = (w, h) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true });
    const fit = async l => { const o = await js(`[...document.querySelectorAll('#bar,#screen,#units,#hud')].filter(e=>e.offsetParent&&e.scrollWidth>e.clientWidth+1).map(e=>e.id)`); assert.deepEqual(o, [], 'débordement ' + l); };
    const shot = async name => { await fit(name); if (OUT) { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from((await send('Page.captureScreenshot')).data, 'base64')); } };
    await send('Runtime.enable'); await send('Page.enable'); await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); await size(1180, 820);
    await send('Page.navigate', { url: url + (process.env.TOUS ? '?tous' : '') }); await wait(1200);
    if (process.argv[3] === 'modele') {
      assert(await js('!!window.View3D'), 'module 3D');
      for (const [k, f] of [[0, ''], [5, ''], [10, ''], [0, '-b'], [5, '-b'], [10, '-b']]) { await js(`document.querySelector('#pz')?.remove();View3D.poses(document.body.appendChild(Object.assign(document.createElement('canvas'),{id:'pz',style:'position:fixed;inset:0;z-index:99'})),${k},'${f}')`); await shot('m-poses-' + k + f); }
      await js(`document.querySelector('#pz').remove();localStorage['ligne-de-rupture']=JSON.stringify({...Gacha.fresh(),help:true,owned:Object.fromEntries(CARDS.map(c=>[c.id,1]))})`); await send('Page.reload'); await wait(1500);
      await click('[data-go=cards]'); await shot('m-collection'); await click('[data-id=chalumeau]'); await wait(900); await shot('m-fiche'); await click('[data-close]');
      await js(`Battle.start({decks:[[['chalumeau','odile',null],['pilon','anselme',null],['noctuelle','celeste',null]],[['chalumeau','brume',null],['grandecrecelle','nadja',null],['crecelle','ismene',null]]],map:0,seed:4},()=>{})`); await wait(3500); await shot('m-combat');
      // Dégâts, chute et retour : l'épave se couche puis s'efface, la machine revient debout et entière
      await js(`(()=>{const U=Battle.state.units;U.forEach(u=>u.ctrl=0);[.6,.4,.15,1].forEach((h,i)=>{U[i].hp=U[i].maxhp*h});const d=U[4];d.hp=0;d.dead=99;window.epave=View3D.u.get(d);const w=View3D.wreck;window.fige=1;View3D.wreck=function(v,u,dt){w.call(this,v,u,window.fige&&v.chute>1.3?0:dt)}})()`); for (let i = 0; i < 300 && !await js('epave.chute>1.3'); i++) await wait(50);
      await shot('m-degats'); assert(await js('Math.abs(epave.root.rotation.z)>1.2&&epave.root.visible'), 'épave au sol'); assert(await js(`View3D.u.get(Battle.state.units[2]).manchot&&!View3D.u.get(Battle.state.units[0]).manchot`), 'bras arraché'); await js('window.fige=0');
      for (let i = 0; i < 300 && !await js('epave.chute>3&&!epave.root.visible'); i++) await wait(50); assert(await js('!epave.root.visible'), 'épave effacée'); await js(`Battle.state.units[4].dead=.01`); for (let i = 0; i < 100 && await js('epave.chute!==undefined'); i++) await wait(50); await wait(600);
      assert(await js('epave.root.visible&&epave.root.rotation.z===0&&epave.root.position.y===0&&!epave.manchot'), 'retour debout');
      await js(`(()=>{const s=Battle.state,u=s.units[0],e=s.units[3];u.dead=e.dead=0;u.x=u.tx=330;u.y=u.ty=200;e.x=e.tx=480;e.y=e.ty=200;e.hp=e.maxhp;u.hp=u.maxhp;u.a=0;u.lock=1;u.lockOn=e;u.en=100;Engine.rupture(s,u)})()`); await wait(1300); await shot('m-rupture'); await js(`View3D.cine=null;(()=>{const s=Battle.state,u=s.units[0],e=s.units[3];s.units.forEach(q=>{q.wind=0;q.ctrl=0});u.dead=0;u.hp=u.maxhp*.2;View3D.focus(u,e);View3D.cine.d=6;View3D.cine.t=1})()`); await wait(1200); await shot('m-abimee'); assert.deepEqual(errs, []); console.log('Parcours modèle OK'); return;
    }
    if (process.argv[3] === 'banc') {
      // Test de fluidité lancé depuis l'accueil : une ligne par réglage, puis retour à un état normal
      await js(`localStorage['ligne-de-rupture']=JSON.stringify({...Gacha.fresh(),help:true,fps:true})`); await send('Page.reload'); await wait(1500);
      await js(`(()=>{const r=Banc.run;Banc.run=()=>r(700,500)})()`); await click('#banc'); for (let i = 0; i < 600 && !await js(`!!document.querySelector('dialog[open] dl')`); i++) await wait(100);
      const l = await js(`[...document.querySelectorAll('dialog dd')].map((d,i)=>document.querySelectorAll('dialog dt')[i].textContent+' : '+d.textContent)`); console.log(l.join('\n')); assert.equal(l.length, 9); await shot('b-banc');
      assert(await js(`View3D.banc===undefined&&View3D.fin===undefined&&Battle.state===null`)); assert.deepEqual(errs, []); console.log('Parcours banc OK'); return;
    }
    if (process.argv[3] === 'mesure') {
      // Coût d'un combat chargé : appels de dessin, temps de calcul, géométries créées en jeu
      await js(`localStorage['ligne-de-rupture']=JSON.stringify({...Gacha.fresh(),help:true})`); await send('Page.reload'); await wait(1200);
      await js(`Battle.start({decks:[[['braisier','odile',null],['pilon','anselme',null],['noctuelle','celeste',null]],[['vieillereine','brume',null],['grandecrecelle','nadja',null],['crecelle','ismene',null]]],map:0,seed:4},()=>{})`); await wait(1500);
      const m = await js(`(async()=>{const o=View3D.render,R=View3D.r,L=[],B=WebGL2RenderingContext.prototype,cb=B.createBuffer;let n=0;B.createBuffer=function(){n++;return cb.call(this)};const tx=B.texSubImage2D;let envois=0;B.texSubImage2D=function(...a){envois++;return tx.apply(this,a)};Battle.state.units.forEach((u,i)=>{u.hp=u.maxhp=1e7;u.ctrl=2});
        View3D.render=function(...a){const t=performance.now();o.apply(this,a);L.push([performance.now()-t,R.info.render.calls,R.info.render.triangles])};await new Promise(r=>setTimeout(r,12000));View3D.render=o;B.createBuffer=cb;B.texSubImage2D=tx;L.sort((a,b)=>a[0]-b[0]);return{appels:Math.max(...L.map(x=>x[1])),triangles:Math.max(...L.map(x=>x[2])),calcul_ms:+L[L.length>>1][0].toFixed(1),tampons:n,envois,images:L.length}})()`);
      console.log(JSON.stringify(m)); if (!process.env.LIBRE) { assert(m.appels < 190, 'trop d’appels de dessin'); assert(m.tampons < 10, 'géométries créées en plein combat'); assert(m.envois < 10, 'textures envoyées en plein combat'); } assert.deepEqual(errs, []); return;
    }
    if (['lieux', 'caisse'].includes(process.argv[3])) {
      const load = async x => { await js(`localStorage['ligne-de-rupture']=JSON.stringify({...Gacha.fresh(),help:true,scrap:5000,owned:Object.fromEntries(CARDS.map(c=>[c.id,1]))${x}})`); await send('Page.reload'); await wait(1200); };
      await load(''); if (process.argv[3] === 'lieux') { await click('[data-go=cards]'); await click('[data-ty=pilote]'); await wait(100); await shot('d-pilotes');
      for (const i of [0, 1, 2, 3]) { await js(`Battle.start({decks:[[['braisier','odile',null],['pilon','anselme',null],['noctuelle','celeste',null]],[['vieillereine','brume',null],['grandecrecelle','nadja',null],['crecelle','ines',null].map(q=>q==='ines'?'ismene':q)]],map:${i},seed:4},()=>{})`); await wait(2600); await shot('d-terrain-' + i); await js(`(()=>{const s=Battle.state;View3D.focus(s.units[i=2],s.units[3])})()`.replace('i=2', '2')); await wait(500); await shot('d-camera-' + i);
        const cam = await js(`(()=>{const s=Battle.state,u=s.units[0],e=s.units[3],r=Engine.rng(5),k=[u.x,u.y];let low=0,bad=0,n=0;while(n<400){u.x=30+r()*1140;u.y=30+r()*580;if(s.obs.some(o=>Math.hypot(o.x-u.x,o.y-u.y)<o.r+24))continue;n++;const p=View3D.spot(u,e);if(p.y<100){low++;if(s.obs.some(o=>Math.hypot(o.x-p.x,o.y-p.z)<o.r+12))bad++}}[u.x,u.y]=k;return{low,bad}})()`); assert.equal(cam.bad, 0, 'caméra dans un obstacle'); assert(cam.low > 340, 'plans rapprochés : ' + cam.low); await js('Battle.stop()'); }
      assert.deepEqual(errs, []); console.log('Parcours lieux OK'); return; }
      await click('[data-go=pull]'); await click('#p10'); await wait(600); await shot('d-caisse-1');
      for (let i = 0; i < 100 && await js(`document.querySelector('.cap').hidden`); i++) await wait(100); await wait(200); await shot('d-caisse-2'); await click('#skip'); await wait(200); assert.equal(await js(`document.querySelectorAll('.flip .card').length`), 1, 'carte vedette déjà ouverte'); await click('#all'); await wait(1600); assert.equal(await js(`document.querySelectorAll('.flip .card').length`), 10); await click('#all'); await wait(150); assert.equal(await js(`document.querySelector('dialog').open`), false);
      // Rendu d'une Relique et d'un pilote, et fermeture en pleine animation
      for (const [n, id] of [['relique', 'vieillereine'], ['pilote', 'zephyrin']]) { await js(`Gacha.roll=()=>({id:'${id}',level:1,isNew:true})`); await click('#p1'); for (let i = 0; i < 100 && await js(`document.querySelector('.cap').hidden`); i++) await wait(100); await wait(300); await shot('d-caisse-' + n); await click('#skip'); await wait(150); }
      await click('#p1'); await wait(300); await js(`document.querySelector('dialog').close()`); await wait(200); assert.equal(await js(`document.querySelector('dialog').open`), false); assert.deepEqual(errs, []); console.log('Parcours caisse OK'); return;
    }
    if (TROIS) {
      await js(`localStorage['ligne-de-rupture']=JSON.stringify({...Gacha.fresh(),help:true,owned:Object.fromEntries(CARDS.map(c=>[c.id,1])),stars:[7,7,7,7,7,7,7,7,7]})`); await send('Page.reload'); await wait(1200); assert(await js('!!window.View3D'), 'module 3D');
      await shot('3d-accueil'); await click('[data-go=cards]'); assert.equal(await js(`document.querySelectorAll('.grid img').length`), 14); await shot('3d-collection'); for (const id of ['vieillereine', 'braisier', 'noctuelle', 'pilon', 'grandecrecelle']) { await click(`[data-id=${id}]`); await wait(900); await shot('3d-fiche-' + id); await click('[data-close]'); await wait(150); }
      await click('[data-go=camp]'); await click('[data-m="7"]'); await wait(100); await click('#fight'); await wait(2500); await shot('3d-combat');
      assert.equal(await js(`document.querySelector('#gl').hidden`), false, 'vue 3D active');
      // Aller-retour écran -> sol, puis glisser une unité
      const e = await js(`(()=>{const u=Battle.state.units[0],q=View3D.project(u.tx,u.ty),p=View3D.pick(q.x,q.y);return Math.hypot(p.x-u.tx,p.y-u.ty)})()`); assert(e < 1, 'projection ' + e);
      const q = await js(`(()=>{const u=Battle.state.units[0],b=document.querySelector('#field').getBoundingClientRect(),a=View3D.project(u.tx,u.ty),z=View3D.project(500,200);return{tx:u.tx,a:{x:a.x+b.left,y:a.y+b.top},z:{x:z.x+b.left,y:z.y+b.top}}})()`);
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...q.a, id: 0 }] }); await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...q.z, id: 0 }] }); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      const end = await js(`(()=>{const u=Battle.state.units[0];return[u.tx,u.ty]})()`); assert(Math.hypot(end[0] - 500, end[1] - 200) < 45, 'glisser ' + end);
      const prog = await js('View3D.r.info.programs.length'); await js(`(()=>{const s=Battle.state,u=s.units[0],e=s.units[3];u.dead=e.dead=0;u.wind=0;u.x=u.tx=330;u.y=u.ty=200;e.x=e.tx=480;e.y=e.ty=200;e.hp=e.maxhp;u.hp=u.maxhp;u.a=0;u.lock=1;u.lockOn=e;u.en=100;Engine.rupture(s,u);const w=s.units[2],o=View3D.render;w.dead=0;w.hp=w.maxhp;w.x=200;w.tx=900;w.y=w.ty=560;window.seen=[];View3D.render=function(...a){if(this.cine)seen.push(w.x);return o.apply(this,a)}})()`); await wait(1100); await shot('3d-rupture'); await wait(2600); await shot('3d-apres'); const mv = await js('[new Set(seen).size, seen.length]'); assert(mv[1] > 4 && mv[0] >= mv[1] * .8, 'mouvement continu au ralenti : ' + mv); console.log('positions distinctes au ralenti : ' + mv.join(' sur ')); assert.equal(await js('View3D.r.info.programs.length'), prog, 'aucune compilation pendant une Rupture');
      await size(820, 1180); await wait(900); assert.match(await js(`document.querySelector('#fps').textContent`), /^\d+ FPS · pire image \d+ ms · 3D ×/); await shot('3d-portrait'); await size(1180, 820); await js('Battle.state.gauge[1]=0'); await wait(2200); assert(await js(`document.querySelector('dialog').open`), 'fin de mission'); assert.match(await js(`document.querySelector('dialog').textContent`), /FPS en moyenne/); await shot('3d-bilan'); assert.deepEqual(errs, []); console.log('Parcours 3D OK'); return;
    }     await js(`localStorage['ligne-de-rupture']=JSON.stringify({...Gacha.fresh(),view:'2d'})`); await send('Page.reload'); await wait(700);
    assert.match(await js(`document.querySelector('#version').textContent`), /^Version \d+/); await shot('1-accueil');
    await click('[data-go=pull]'); await shot('2-tirage'); await click('#p10'); await click('#all'); await wait(1900); assert.equal(await js(`document.querySelectorAll('.flip .card').length`), 10); await shot('3-caisses'); await click('#all'); await wait(100);
    assert.equal(await js(`JSON.parse(localStorage['ligne-de-rupture']).scrap`) >= 100, true);
    await click('[data-go=cards]'); await shot('4-collection'); await click('.grid .card'); await wait(100); await shot('5-detail'); await click('[data-close]');
    await click('[data-go=deck]'); await shot('6-hangar'); await click('[data-s="0"][data-t="0"]'); await wait(100); await click('dialog .grid .card'); await wait(100); assert.equal(await js(`document.querySelectorAll('.slots:not(.sups) .card').length`), 9);
    await js(`localStorage['ligne-de-rupture']=JSON.stringify({...Gacha.fresh(),help:true,view:'2d'})`); await send('Page.reload'); await wait(600); await click('#go'); await wait(500);
    // Deux doigts, deux unités
    const pos = await js(`(()=>{const b=document.querySelector('#field').getBoundingClientRect(),k=Math.min(b.width/1200,b.height/640),x=b.left+(b.width-1200*k)/2,y=b.top+(b.height-640*k)/2;return Battle.state.units.slice(0,2).map(u=>({x:x+u.tx*k,y:y+u.ty*k}))})()`);
    const tp = dx => pos.map((q, id) => ({ x: q.x + dx, y: q.y, id }));
    const x0 = await js(`Battle.state.units.slice(0,2).map(u=>u.tx)`); await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp(0) }); await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tp(150) }); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const x1 = await js(`Battle.state.units.slice(0,2).map(u=>u.tx)`); assert(x1.every((v, i) => v > x0[i] + 100), 'deux doigts : ' + x0 + ' -> ' + x1);
    await wait(3000); await shot('7-combat');
    // Rupture : aperçu ralenti, puis confirmation
    await js(`(()=>{const s=Battle.state,u=s.units[0],e=s.units[3];s.obs.length=0;s.units[4].dead=s.units[5].dead=60;u.dead=e.dead=0;u.maxhp=u.hp=e.maxhp=1e6;u.x=u.tx=500;u.y=u.ty=300;e.x=e.tx=600;e.y=e.ty=300;e.hp=e.maxhp;u.a=0;u.lock=1;u.lockOn=e;u.en=100;return new Promise(r=>requestAnimationFrame(()=>{u.lock=1;u.lockOn=e;document.querySelector('#units .go').disabled=false;document.querySelector('#units .go').click();r()}))})()`); await wait(120); await shot('8-rupture');
    for (let i = 0; i < 30 && !/dégâts/.test(await js(`document.querySelector('#units em').textContent`)); i++) { await js(`(()=>{if(document.querySelector('#units em').textContent==='Prête')document.querySelector('#units .go').click();return new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})()`); await wait(50); }
    assert.match(await js(`document.querySelector('#units em').textContent`), /dégâts/); await click('#units .go'); assert(await js(`Battle.state.units[0].wind>0`), 'Rupture lancée');
    await size(820, 1180); await wait(200); await shot('9-portrait'); await size(1180, 820);
    await click('#pause'); await wait(80); const t = await js('Battle.state.t'); await wait(300); assert.equal(await js('Battle.state.t'), t); await click('dialog .main');
    await js('Battle.state.gauge[1]=0'); await wait(1500); await shot('10-resultat'); assert.equal(await js(`JSON.parse(localStorage['ligne-de-rupture']).wins`), 1);
    // Campagne : mission 1, appui, victoire, étoiles
    await click('[data-close]'); await click('[data-go=deck]'); assert.equal(await js(`document.querySelectorAll('.sups [data-a]').length`), 2); await shot('11-appuis'); await click('[data-go=camp]'); await shot('12-campagne'); await click('[data-m="0"]'); await wait(80); await shot('13-briefing'); await click('#fight'); await wait(400);
    await js(`Battle.state.lvl[0]=5;Battle.state.units[0].hp=200`); await wait(80); await click('[data-sup="0"]'); assert(await js('Battle.state.units[0].hp>300'), 'dépanneuse'); await wait(200); await shot('14-mission'); await size(820, 1180); await wait(150); await shot('15-mission-portrait'); await size(1180, 820);
    await js('Battle.state.gauge[1]=0'); await wait(1500); await shot('16-etoiles'); assert.equal(await js(`JSON.parse(localStorage['ligne-de-rupture']).stars[0]`), 7);
    // Hors ligne
    await js('navigator.serviceWorker.ready.then(()=>1)'); await wait(300); srv.closeAllConnections(); await new Promise(r => srv.close(r)); await send('Page.reload'); await wait(900); assert.equal(await js(`!!document.querySelector('#go')`), true, 'hors ligne');
    assert.deepEqual(errs, []); console.log('Parcours OK (tactile, tirage, combat, pause, hors ligne)');
  } finally { clearTimeout(stop); p.kill(); srv.close(); await wait(200); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); }
})().catch(e => { console.error(e); process.exit(1); });
