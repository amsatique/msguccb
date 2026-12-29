// Effets d'état du combat : ce qui arrive à une machine se voit sur elle, sans avoir à lire son étiquette.
// Budget iPad : deux dessins de plus en tout (auras et traces au sol, regroupées), le reste passe par les
// étincelles et les bouffées déjà partagées par view3d.js. Rien n'est créé pendant le combat.
import * as T from './vendor/three.module.js';
const DOME = new T.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * .62), DISQUE = new T.PlaneGeometry(2, 2); DISQUE.rotateX(-Math.PI / 2); DOME.userData.keep = DISQUE.userData.keep = true;
const N = 6, TRACES = 64, M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), Z = new T.Vector3(), Y = new T.Vector3(0, 1, 0), C = new T.Color();
const V3 = (x, y, z) => new T.Vector3(x, y, z);
const alea = n => (Math.random() - .5) * n;
// Bulle de protection : bord lumineux, bandes qui montent, éclat quand elle encaisse (coup)
const bulle = () => new T.ShaderMaterial({
  transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: { value: 0 } },
  vertexShader: 'attribute vec4 etat;uniform float t;varying vec4 e;varying float b;varying float h;void main(){vec4 p=instanceMatrix*vec4(position,1.);vec4 v=modelViewMatrix*p;vec3 n=normalize(mat3(modelViewMatrix)*(mat3(instanceMatrix)*normal));b=pow(1.-abs(dot(n,normalize(-v.xyz))),2.2);h=position.y;e=etat;gl_Position=projectionMatrix*v;}',
  fragmentShader: 'uniform float t;varying vec4 e;varying float b;varying float h;void main(){if(e.a<=0.)discard;float l=.5+.5*sin(h*26.-t*5.);float k=min(e.a,1.);float c=max(e.a-1.,0.);gl_FragColor=vec4(e.rgb,1.)*(b*(.75+.25*l)+.05+c*(.35+.4*l))*k;\n#include <colorspace_fragment>\n}',
});
// Brûlures et impacts : une tache irrégulière qui s'efface d'elle-même, calculée par la carte graphique
const trace = () => new T.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { t: { value: 0 } },
  vertexShader: 'attribute vec3 vie;uniform float t;varying vec2 q;varying float o;varying float g;void main(){q=position.xz;g=vie.z;o=vie.y>0.?clamp((vie.x+vie.y-t)/6.,0.,1.)*smoothstep(0.,.08,t-vie.x):0.;gl_Position=o>0.?projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.):vec4(2.,2.,2.,1.);}',
  fragmentShader: 'varying vec2 q;varying float o;varying float g;void main(){float r=length(q),a=atan(q.y,q.x);r*=1.+.13*sin(a*5.+g)+.09*sin(a*11.+g*2.3);if(r>1.)discard;float k=smoothstep(1.,.15,r);gl_FragColor=vec4(.045,.04,.045,k*k*.62*o);\n#include <colorspace_fragment>\n}',
});
const Effets = {
  start(v, s) {
    this.v = v; this.s = s; this.t = 0; this.i = 0; this.etat = new Map(); this.calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const inst = (g, m, n, nom, k) => { const q = g.clone(); q.setAttribute(nom, new T.InstancedBufferAttribute(new Float32Array(n * k), k)); q.getAttribute(nom).setUsage(T.DynamicDrawUsage); m.userData.own = true; const o = new T.InstancedMesh(q, m, n); o.frustumCulled = false; for (let i = 0; i < n; i++) o.setMatrixAt(i, M.makeScale(.001, .001, .001)); v.sc.add(o); return o; };
    this.aura = inst(DOME, bulle(), N, 'etat', 4); this.aura.renderOrder = 7; this.sol = inst(DISQUE, trace(), TRACES, 'vie', 3); this.sol.renderOrder = -2;
  },
  stop() { this.aura?.dispose(); this.sol?.dispose(); this.aura = this.sol = this.v = this.s = null; },
  // Trace au sol ; r : rayon, d : secondes avant de disparaître
  marque(x, z, r, d = 26) {
    if (!this.sol || x < -20 || x > 1220 || z < -20 || z > 660) return; const i = this.i = (this.i + 1) % TRACES, a = this.sol.geometry.getAttribute('vie');
    this.sol.setMatrixAt(i, M.compose(P.set(x, 1.1 + i * .008, z), Q.setFromAxisAngle(Y, Math.random() * 6.28), Z.set(r, 1, r * (.8 + Math.random() * .3)))); a.setXYZ(i, this.t, d, Math.random() * 6.28); a.needsUpdate = this.sol.instanceMatrix.needsUpdate = true;
  },
  // Douille éjectée sur le côté de l'arme
  douille(p, a) { const v = this.v, k = v.bi = (v.bi + 1) % 160, b = v.bit[k]; b.p.copy(p); b.v.set(Math.sin(a) * 90 + alea(40), 110 + Math.random() * 60, -Math.cos(a) * 90 + alea(40)); b.t = b.d = .8; b.s = 7.5; v.bits.setColorAt(k, C.set('#d8a545')); v.bits.instanceColor.needsUpdate = true; },
  // Morceaux de tôle qui roulent au sol
  tole(x, y, z, n, c) { const v = this.v, a = v.bi; v.spark(x, y, z, n, 300, c, 15); for (let i = 1; i <= n; i++) { const b = v.bit[(a + i) % 160]; b.t = b.d = 1.6 + Math.random() * 1.4; } },
  monte(u, c, n = 9) { for (let i = 0; i < n; i++) this.v.puff(u.x + alea(56), 8 + Math.random() * 40, u.y + alea(56), 1, c, { r: 5, r2: 9, a: .95, d: .9, sp: 4, haut: 62 }); },
  // Machine qui descend du ciel : hauteur restante, puis choc à l'arrivée
  largue(v, retard = 0) { if (!this.calme) v.tombe = { t: -retard, d: .5 }; },
  chute(v, u, dt) {
    const q = v.tombe; if (!q) return 0; q.t += dt; const k = Math.max(0, q.t) / q.d; if (k < 1) { if (k > 0 && dt) this.v.puff(u.x + alea(20), (1 - k * k) * 420 + 70, u.y + alea(20), 1, '#ffd79a', { r: 10, r2: 24, a: .7, d: .3, sp: 6, haut: 40 }); return (1 - k * k) * 420; }
    v.tombe = null; v.choc = .75; this.v.puff(u.x, 6, u.y, 12, this.v.sol, { r: 14, r2: 50, a: .55, d: .9, sp: 90, haut: 10 }); this.v.onde(u.x, u.y, 74 * v.gros, '#ffe9c4', .4); this.marque(u.x, u.y, 34 * v.gros, 14); Sound.step(1); return 0;
  },
  event(f) {
    const v = this.v; if (!v) return; const u = f.u, corps = u && v.u.get(u);
    if (f.k === 'shot') { if (f.w === 'rivet' && u.x !== undefined) { const p = v.muzzle(u); for (let i = 0; i < 2; i++) this.douille(p, u.a); } if (f.hit && f.w === 'torche' && Math.random() < .35) this.marque(f.ex + alea(20), f.ey + alea(20), 17, 14); else if (f.w === 'mortier') this.marque(f.ex + (f.hit ? 0 : 34), f.ey + (f.hit ? 0 : 26), 28); else if (!f.hit) this.marque(f.ex + 34, f.ey + 26, 9, 12); const e = f.hit && this.etat.get(f.e); if (e) e.coup = 1; }
    else if (f.k === 'rupture' && f.dmg) { this.marque(f.e.x, f.e.y, 62, 40); const e = this.etat.get(f.e); if (e) e.coup = 1.6; }
    else if (f.k === 'boom') { this.marque(f.x, f.y, 74, 45); this.tole(f.x, 40, f.y, 9, `hsl(${f.e.m.look.hue}, 36%, 42%)`); }
    else if (f.k === 'percee' && f.dmg) { this.marque(f.e.x, f.e.y, 34); this.tole(f.e.x, 40, f.e.y, 4, `hsl(${f.e.m.look.hue}, 36%, 47%)`); }
    else if (['chute', 'mine', 'souffle'].includes(f.k)) this.marque(f.x, f.y, f.k === 'mine' ? 32 : 80, 40);
    else if (f.k === 'spawn' && u && !u.aid && this.t > 1) this.largue(corps);
    else if (f.k === 'open') { v.spark(u.x, 46, u.y, 12, 260, '#ffd27a', 5); this.tole(u.x, 44, u.y, 2, `hsl(${u.m.look.hue}, 36%, 47%)`); }
    else if (f.k === 'level') this.s.units.forEach(q => { if (q.team === f.team && !q.dead) v.onde(q.x, q.y, 58, f.team ? '#ee8fbd' : '#ffd23f', .55); });
    else if (f.k === 'support') this.appui(f);
    else if (f.k === 'esc') this.mot(f.text, u);
  },
  // Appuis : l'effet passe sur chaque machine concernée
  appui({ team, c }) {
    const v = this.v, k = c.effect; for (const u of this.s.units) { if (u.dead) continue; const moi = u.team === team, p = P.set(u.x, 40, u.y).clone();
      if (moi && k === 'dock') { this.monte(u, '#8dffb0', 8); } else if (moi && k === 'energie') { this.monte(u, '#ffd23f', 12); v.ball(p, 46, '#ffd23f', .4); }
      else if (moi && k === 'lock') { v.onde(u.x, u.y, 90, '#fff3cf', .35); } else if (moi && k === 'phares') { v.ball(V3(u.x, 70, u.y), 70, '#fff3cf', .5); v.onde(u.x, u.y, 120, '#fff3cf', .6); }
      else if (!moi && k === 'filet') { v.onde(u.x, u.y, 70, '#9fd4ee', .6); this.monte(u, '#9fd4ee', 6); } else if (!moi && k === 'open') v.ball(p, 60, '#ff8a4d', .4, 2); }
  },
  // Équipements et dons annoncés d'un mot au-dessus de la machine
  mot(t, u) {
    const v = this.v, p = P.set(u.x, 44, u.y).clone();
    if (t === 'Plaque arrachée' || t === 'Blindage tombé') { this.tole(u.x, 46, u.y, t[0] === 'P' ? 7 : 12, '#8b9299'); v.ball(p, 48, '#dfe8ee', .25, 2); v.puff(u.x, 40, u.y, 5, '#8a8782', { r: 10, r2: 34, a: .5, d: .7, sp: 50 }); }
    else if (t === 'Surchauffe') { v.puff(u.x, 62, u.y, 14, '#eef1f2', { r: 10, r2: 46, a: .7, d: 1.5, sp: 46, haut: 70 }); v.ball(p, 40, '#ff5a2a', .4); Sound.step(1); }
    else if (t === 'Cœur de réserve') { v.ball(p, 96, '#7dffc0', .7, 2); v.onde(u.x, u.y, 120, '#7dffc0', .8); this.monte(u, '#7dffc0', 16); }
    else if (t === 'Jonction' || t === '+2 points') { this.monte(u, '#ffd23f', 8); v.ball(p, 34, '#ffd23f', .3); }
    else if (t === 'Refermée') { v.ball(p, 50, '#cfe6ff', .3, 2); v.puff(u.x, 34, u.y, 4, '#d5d9da', { r: 8, r2: 26, a: .5, d: .5, sp: 40 }); }
    else if (t === 'Glisse') v.puff(u.x, 6, u.y, 9, v.sol, { r: 12, r2: 40, a: .5, d: .7, sp: 70 });
    else if (t === 'Distraite' || t === 'Au pas') v.onde(u.x, u.y, 46, '#ffffff', .4);
    else if (t === 'Coincée') v.spark(u.x, 44, u.y, 14, 280, '#ffb45a', 6);
    else if (['Réparée', 'Relevée', 'Sauvée'].includes(t)) { this.monte(u, '#8dffb0', 12); v.onde(u.x, u.y, 70, '#8dffb0', .6); }
  },
  // À chaque image : bulles, puis petites émissions selon l'état. dt = 0 en pause
  frame(dt, vif) {
    const v = this.v; if (!v) return; this.t += dt; this.aura.material.uniforms.t.value = this.sol.material.uniforms.t.value = this.t; const a = this.aura.geometry.getAttribute('etat'), on = (t, k) => (this.s.status[t][k] || 0) > 0, de = n => vif && dt && Math.random() < dt * n; let vu = false;
    this.s.units.slice(0, N).forEach((u, i) => {
      const e = this.etat.get(u) || this.etat.set(u, { k: 0, coup: 0 }).get(u), corps = v.u.get(u), cap = u.capD > 0 ? u.m.cap.k : '', c = u.dead || corps?.tombe ? null : on(u.team, 'shield') ? '#58b8ff' : cap === 'miroir' ? '#f2f6ff' : cap === 'provoque' ? '#ff5a3c' : cap === 'paravent' ? '#ffc04a' : u.bouc > 0 ? '#a9bccb' : null;
      if (c) e.c = c; e.k += ((c ? 1 : 0) - e.k) * Math.min(1, dt * 8); e.coup = Math.max(0, e.coup - dt * 4); const g = (corps?.gros || 1) * (50 + 5 * e.coup), voit = e.k > .02 && !u.dead;
      if (voit) { vu = true; C.set(e.c); a.setXYZW(i, C.r, C.g, C.b, e.k * .8 + (e.k > .5 ? e.coup * .8 : 0)); this.aura.setMatrixAt(i, M.compose(P.set(u.x, 10 + (corps?.haut || 0), u.y), Q.identity(), Z.set(g * e.k, Math.max(g * 1.75, (corps?.top || 0) + 6) * e.k, g * e.k))); } else a.setW(i, 0);
      if (u.dead || !vif || !dt || cap === 'terrier') return; const x = u.x, z = u.y, q = Math.hypot(x - (e.x ?? x), z - (e.z ?? z)) / dt; e.x = x; e.z = z;
      if (u.open > 0 && de(11)) { v.spark(x + alea(20), 40 + alea(24), z + alea(20), 2, 150, '#ffd27a', 4); if (Math.random() < .5) v.puff(x + alea(16), 44, z + alea(16), 1, '#ff8a3c', { r: 9, r2: 18, a: .75, d: .25, sp: 6, haut: 16 }); }
      if (on(u.team, 'smoke') && de(7)) v.puff(x + alea(40), 60, z + alea(40), 1, '#5c5a5f', { r: 18, r2: 46, a: .6, d: 1.1, sp: 14, haut: 8 });
      if (on(u.team, 'slow') && de(9)) v.puff(x + alea(44), 5, z + alea(44), 1, '#9fd4ee', { r: 7, r2: 20, a: .7, d: .8, sp: 5, haut: 6 });
      if ((u.brouille || u.tu) && de(9)) v.spark(x + alea(24), 82, z + alea(24), 1, 90, '#7fe6ff', 4);
      if (u.sonne > 0 && de(16)) v.spark(x + Math.cos(this.t * 7) * 26, 92, z + Math.sin(this.t * 7) * 26, 1, 24, '#fff2a8', 6);
      if (u.brkT > 0 && de(5)) v.spark(x + alea(18), 50, z + alea(18), 1, 120, '#9fc9ff', 4);
      if (u.bstT > 0 && de(8)) v.puff(x + alea(40), 8, z + alea(40), 1, u.team ? '#ee8fbd' : '#ffd23f', { r: 4, r2: 8, a: .9, d: .7, sp: 3, haut: 66 });
      if (u.eq === 'graisse' && u.eqT > 0 && q > 20 && de(30)) v.puff(x, 5, z, 1, '#cfc6a8', { r: 9, r2: 26, a: .5, d: .5, sp: 10, haut: 5 });
      if (u.eq === 'turbine' && u.eqC > .6 && de(20)) v.puff(x - Math.cos(u.a) * 20, 46, z - Math.sin(u.a) * 20, 1, Math.random() < .5 ? '#8fd4ff' : '#e6f6ff', { r: 9, r2: 4, a: .8, d: .28, sp: 4, haut: 2 });
      if (u.eq === 'surpresseur' && u.eqC > .4 && de(14 * u.eqC)) v.puff(x + alea(18), 58, z + alea(18), 1, u.eqC > .75 ? '#ff6a3a' : '#d8d4cd', { r: 6, r2: 18, a: .6, d: .6, sp: 6, haut: 44 });
    });
    this.aura.visible = vu && !v.cine; if (vu) { a.needsUpdate = true; this.aura.instanceMatrix.needsUpdate = true; }
  },
};
export { Effets };
