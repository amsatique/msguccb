// Affiches des missions : les vrais adversaires, dans leur décor. Étape pour un pilote Chromium ; sort des PNG par toDataURL.
// Variables : M (missions, « 0,1,2 »), SORTIE (dossier), TRIO (JSON { foe, map } : un trio choisi au lieu d'une mission), H (hauteur, 488).
const fs = require('fs');
module.exports = async ({ js, wait }) => {
  for (let i = 0; i < 200 && !await js('!!window.View3D&&typeof Campaign!=="undefined"').catch(() => 0); i++) await wait(150);
  const liste = process.env.M ? process.env.M.split(',').map(Number) : [...Array(await js('MISSIONS.length')).keys()];
  for (const i of liste) {
    await js(`View3D.besoin([...['bricole','palan','chalumeau'],...(${process.env.TRIO || 'null'}||Campaign.setup(${i})).foe.map(q=>q[0])].map(q=>BY_ID[q])).then(()=>1)`);
    const url = await js(`(()=>{
      View3D.banc=1;const T=${process.env.TRIO||'null'},c=T||Campaign.setup(${i}),d=[['bricole','odile',null],['palan','tiburce',null],['chalumeau','yelda',null]];
      Battle.start({decks:[T?d:Campaign.team(${i},d),c.foe],levels:[{},{}],map:c.map,obs:[],seed:4,goal:c.goal,boost:c.boost,supports:[[],[]],aids:[[],[]]},()=>{});
      const v=View3D,s=Battle.state,F=s.units.filter(u=>u.team),n=F.length,k=${i},sens=k%2?1:-1,cx=440+(k*73)%320,z0=235;s.units.forEach(u=>{if(!u.team){u.dead=1;v.u.get(u).chute=9}});
      F.forEach((u,j)=>{const lat=n===1?0:(j-(n-1)/2)*(n===2?96:92),av=j===Math.floor((n-1)/2)?42:0;Object.assign(u,{x:cx+lat*(sens),y:z0+av,a:Math.PI/2+sens*(.25+.12*j)-.1,ta:0,tx:0,ty:0,dead:0,lock:0});});
      if(s.obj){s.obj.x=cx-sens*150;s.obj.y=z0-46}v.film=true;v.resize(1280,${process.env.H||488});
      F.forEach(u=>{const w=v.u.get(u);w.tombe=null;w.pres?.(true);w.phase=.7+u.i*1.9;w.px=u.x;w.py=u.y});v.render(-1,.016,0,true);
      if(k%3===0){for(let q=0;q<9;q++){v.puff(cx+(q-4)*95,14,z0-110-(q%3)*30,2,q%2?'#ff9a3c':'#e2662c',{r:22,r2:52,a:.7,d:2.2,sp:50,haut:26});v.puff(cx+(q-4)*95,40,z0-125,2,'#3a383a',{r:34,r2:100,a:.4,d:3,sp:60,haut:34})}v.spark(cx,30,z0-90,40,320,'#ffc36a',5);}else if(k%3===1){for(let q=0;q<5;q++)v.puff(cx+(q-2)*150,20,z0-90,3,'#4a484a',{r:40,r2:120,a:.45,d:3,sp:60,haut:30})}else{const u=F[Math.floor((n-1)/2)];u.wind=1;u.windOn=F[0]}
      for(let q=0;q<8;q++){F.forEach(u=>{const w=v.u.get(u);w.px=u.x-2.2;w.py=u.y});if(k%3===2&&q>4){const l=v.u.get(F[Math.floor((n-1)/2)]);l.wind=.12}v.render(-1,.045,0,true)}
      const g=Math.max(...F.map(u=>v.u.get(u).top)),h=Math.max(1,g/118),cam=v.cam;cam.fov=33;cam.aspect=1280/${process.env.H||488};cam.updateProjectionMatrix();cam.position.set(cx+sens*(70+(k%4)*22),(16+(k%3)*13)*h,Math.min(622,z0+42+(n===1?195+(h-1)*70:205)*h));cam.lookAt(cx-sens*6,(n===1?56:60)*h,z0);if(n===1&&h>1.3){const d=cam.position.z-z0;cam.fov=2*Math.atan(g*.6/d)*57.3;cam.position.y=22;cam.lookAt(cx-sens*6,g*.53,z0);cam.updateProjectionMatrix()}cam.updateMatrixWorld();v.r.render(v.sc,cam);
      const o=v.r.domElement.toDataURL('image/png');Battle.stop();return o})()`);
    fs.writeFileSync(`${process.env.SORTIE}/${String(i + 1).padStart(2, '0')}.png`, Buffer.from(url.split(',')[1], 'base64')); console.log(i + 1);
  }
};
