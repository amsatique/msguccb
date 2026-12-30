// Carte complète, pleine illustration, 63 x 88 mm à 20 px/mm. Étape pour le pilote Chromium du jeu : textes et chiffres viennent de ses données.
// Variables : ID (« mole,brume »), ART (dossier des illustrations), SAMPLE=1 (filigrane de spécimen). Illustration portrait attendue dans illustrations/<id>.webp
const fs = require('fs'), path = require('path');
const HAUT = { metronome: -75, lazare: -50 }; // image remontée quand la tête passe sous le titre
module.exports = async ({ js, wait, send }) => {
  const pret = () => js('typeof Engine!=="undefined"&&typeof BY_ID!=="undefined"').catch(() => 0);
  // une page vide du jeu, avec ses seules données : pas de 3D à charger
  await send('Page.navigate', { url: await js('location.origin') + '/manifest.webmanifest' }); await wait(400);
  await js(`(async()=>{for(const f of ['data.js','engine.js'])await new Promise((ok,no)=>{const e=document.createElement('script');e.charset='utf-8';e.src='/'+f;e.onload=ok;e.onerror=no;document.head.append(e)})})()`);
  for (const id of (process.env.ID || 'vieillereine').split(',')) {
  const art = 'data:image/webp;base64,' + fs.readFileSync(path.join(process.env.ART || path.join(__dirname, 'illustrations'), id + '.webp')).toString('base64');
  const num = JSON.parse(fs.readFileSync(path.join(__dirname, 'numeros.json')))[id];
  for (let i = 0; i < 100 && !await pret(); i++) await wait(100);
  await send('Emulation.setDeviceMetricsOverride', { width: 630, height: 880, deviceScaleFactor: 2, mobile: false });
  await js(`(async()=>{
    const c=BY_ID['${id}'],R=RARITIES[c.r].name,coul=['#9aa79c','#6fb7a4','#e0785a','#f4d35e'][c.r],pts=n=>n+' pt'+(n>1?'s':'');
    const ligne=(e,n,t,d)=>'<p><em>'+e+'</em><b>'+n+'</b>'+(t?' <i>'+t+'</i>':'')+'<s>'+d+'</s>'+'</p>';
    const pil=c.type==='pilote',P=v=>Math.round(v*100)+' %',maj=t=>t[0].toUpperCase()+t.slice(1)+(/[.!]$/.test(t)?'':'.');
    const ops=pil?ligne('Don',c.don.name,'',c.don.text+' <i>'+maj(donText(c.don))+'</i>')+ligne('En soutien','','1 pt','+'+P(.16+.05*c.r)+' de dégâts en attaque, −'+P(.4+.07*c.r)+' subis en défense.'):(c.cap?ligne('Capacité',c.cap.name,c.cap.tp?pts(c.cap.tp):'gratuit',maj(c.cap.text)):'')+c.ops.map((o,i)=>ligne(o.boost?'Réglage':i?'Majeure':'Rupture',o.name,pts(o.tp)+(o.need>1?' · cadence '+o.need:''),o.boost?o.desc[0].toUpperCase()+o.desc.slice(1)+' pendant '+Engine.BOOST_TIME+' s.':Math.round(c.burst*Engine.IMPACT*o.x)+' dégâts'+(o.x>1?'. Sans pilote '+WEAPONS[c.weapon].name+(c.duo?' ou du duo':'')+' : −'+Math.round((1-Engine.MISFIT)*100)+' %.':'.'))).join('');
    const post=pil?'<span><small>Arme favorite</small>'+WEAPONS[c.fav].name+' (+12 %)</span>'+(CARDS.some(m=>m.duo===c.id)?'<span style="flex:2"><small>Duo</small>'+CARDS.filter(m=>m.duo===c.id).map(m=>m.name).join(', ')+'</span>':''):c.modes.map((v,i)=>v?'<span><small>'+Engine.STANCES[i]+'</small>'+WEAPONS[c.arms[i]].name+'</span>':'').join('');
    document.head.innerHTML='<meta charset="utf-8"><style>'+\`
      *{box-sizing:border-box;margin:0}html,body{background:transparent!important}body{width:630px;height:880px;overflow:hidden;font:19px/1.24 "Noto Sans",sans-serif;color:#f7f1e0;padding:0;display:block}
      .k{--c:\${coul};--n:#141b19;position:relative;width:630px;height:880px;border-radius:30px;overflow:hidden;background:var(--n)}
      .art{position:absolute;inset:0;background:url(${art}) 50% ${HAUT[id] || 0}px/cover no-repeat}.art:after{content:"";position:absolute;inset:0;background:linear-gradient(#0a0f12aa,transparent 13%,transparent calc(var(--h) - 40px),#0d1413a0 calc(var(--h) + 45px),#0d1413e0 calc(var(--h) + 95px),#0d1413 92%)}
      .bord{position:absolute;inset:0;border:11px solid var(--n);border-radius:30px}.bord:after{content:"";position:absolute;inset:0;border:3px solid var(--c);border-radius:19px}
      .cout{position:absolute;left:11px;top:11px;padding:5px 32px 6px 17px;background:var(--c);color:var(--n);border-radius:19px 0 0 0;clip-path:polygon(0 0,100% 0,calc(100% - 22px) 100%,0 100%)}.cout b{display:block;font-size:42px;line-height:.95;font-weight:900;letter-spacing:-2px}.cout small{display:block;font-size:12px;line-height:1.1;font-weight:800;letter-spacing:3px}
      .ref{position:absolute;right:30px;top:27px;text-align:right;font-size:16px;font-weight:700;letter-spacing:1px;text-shadow:0 0 5px #000,0 0 5px #000}.ref u{text-decoration:none;color:var(--c);font-size:20px;display:block}
      .bas{position:absolute;left:30px;right:30px;bottom:27px}
      h1{font-size:52px;line-height:1;font-weight:900;letter-spacing:-1px;text-shadow:0 0 9px #000,0 2px 4px #000}.sous{display:flex;align-items:center;gap:10px;margin:7px 0 11px;font-size:18px;font-weight:700;color:var(--c);text-shadow:0 0 5px #000}.sous:after{content:"";flex:1;height:3px;background:var(--c)}
      .reg p{margin-bottom:6px}.reg em{display:inline-block;font-style:normal;font-size:14px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;background:var(--c);color:var(--n);padding:1px 8px;border-radius:3px;margin-right:8px;vertical-align:2px}.reg p{white-space:nowrap}.reg s{text-decoration:none;float:right}.reg s.b{float:none;display:block;white-space:normal}.reg i{font-style:normal;color:var(--c);font-weight:600;font-size:17px}
      .post{display:flex;gap:6px;margin:10px 0}.post span{flex:1;background:#2d3a35;border-radius:5px;padding:3px 9px 4px;font-weight:700;font-size:18px;line-height:1.15}.post small{display:block;font-size:13px;font-weight:600;color:#b3beb2}
      .pied{display:flex;align-items:flex-end;gap:8px}.pied q{flex:1;quotes:none;font-size:15px;font-style:italic;color:#c5cfc4;padding-right:8px;line-height:1.25}.pied div{background:var(--c);color:var(--n);border-radius:5px;padding:4px 11px;text-align:center;font-size:12px;font-weight:800;letter-spacing:.5px;text-transform:uppercase}.pied b{display:block;font-size:28px;font-weight:900;line-height:1;letter-spacing:-1px}
      svg{position:absolute;inset:0}\`+'</style>';
    document.body.innerHTML='<div class="k"><div class="art"></div><div class="bord"></div><div class="cout"><b>'+c.cost+'</b><small>COÛT</small></div><div class="ref"><u>'+R+'</u>LR-${String(num).padStart(3, '0')}</div><div class="bas"><h1>'+c.name+'</h1><div class="sous">'+(pil?'Pilote':'Machine · '+TERRAINS[c.terrain]+(c.duo?' · Duo '+BY_ID[c.duo].name:''))+'</div><div class="reg">'+ops+ligne(pil?'En équipe':'En renfort',c.esc.name,'cadence '+ESC_NEED,maj(c.esc.text))+'</div><div class="post">'+post+'</div><div class="pied"><q>'+c.text+'</q>'+(pil?'<div><b>+'+P(c.aim)+'</b>Précision</div><div><b>+'+P(c.dodge)+'</b>Esquive</div>':'<div><b>'+Math.round(c.hp*1.9)+'</b>Coque</div><div><b>'+c.speed+'</b>Vitesse</div><div><b>'+c.power.toFixed(2).replace('.',',')+'</b>Puissance</div>')+'</div></div>'
      +(${process.env.SAMPLE ? 1 : 0}?'<svg viewBox="0 0 630 880"><text x="315" y="440" dominant-baseline="central" text-anchor="middle" textLength="850" lengthAdjust="spacingAndGlyphs" transform="rotate(-54.4 315 440)" style="font:400 170px Arial,Helvetica,sans-serif;fill:none;stroke:#fff;stroke-opacity:.9;stroke-width:2.6px">SAMPLE</text></svg>':'')+'</div>';
    await document.fonts.ready;const q=x=>document.querySelector(x),h=q('h1'),reg=q('.reg');h.style.whiteSpace='nowrap';
    for(let t=52;h.scrollWidth>570&&t>30;t--)h.style.fontSize=t+'px';
    // la description se met à droite du nom si elle y tient, sinon dessous ; trop de règles : corps réduit
    const range=()=>reg.querySelectorAll('s').forEach(e=>{e.className='';const p=e.parentNode;if(p.offsetHeight>32||e.offsetTop-p.offsetTop>8)e.className='b'});range();
    for(let t=18.5;q('.bas').offsetHeight>390&&t>=16;t-=.5){reg.style.fontSize=t+'px';range()}
    q('.k').style.setProperty('--h',880-27-q('.bas').offsetHeight+'px');const deborde=[...document.querySelectorAll('.bas *')].filter(e=>e.scrollWidth>e.clientWidth+1&&e.clientWidth);window.bilan=[h.style.fontSize,reg.style.fontSize,q('.bas').offsetHeight,deborde.length].join(' ');const i=new Image();i.src=getComputedStyle(document.querySelector('.art')).backgroundImage.slice(5,-2);await i.decode()})()`);
  await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } }); await wait(300);
  const f = path.join(process.argv[3], `carte-${id}${process.env.SAMPLE ? '-sample' : ''}.png`), { data } = await send('Page.captureScreenshot', { clip: { x: 0, y: 0, width: 630, height: 880, scale: 1 } }); fs.writeFileSync(f, Buffer.from(data, 'base64')); console.log(id, await js('bilan'));
  }
};
