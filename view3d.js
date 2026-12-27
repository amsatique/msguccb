// Vue 3D : machines, terrain et effets construits par code (modèles originaux).
import * as T from './vendor/three.module.js';
const INK = '#151b19', TEAM = ['#f0b429', '#c2478a'], CREAM = '#f2ead6', STEEL = '#59635f', DARK = '#2f3835';
const ramp = new T.DataTexture(new Uint8Array([95, 175, 255]), 3, 1, T.RedFormat); ramp.needsUpdate = true;
const toon = new T.MeshToonMaterial({ vertexColors: true, gradientMap: ramp }), line = new T.MeshBasicMaterial({ color: INK, side: T.BackSide }), glow = new T.MeshBasicMaterial({ vertexColors: true });
const V = (x, y, z) => new T.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// --- Atelier : solides à pans coupés, fusionnés par membre, avec coque noire pour le contour ---
class Kit {
  constructor(t = 1) { this.t = t; this.p = []; this.c = []; this.o = []; this.lp = []; this.lc = []; }
  solid(w, h, d, { ch = 0, tx = 1, tz = 1, ox = 0, oz = 0 }) {
    const ring = (sx, sz, y, mx, mz) => { const a = w / 2 * sx, b = d / 2 * sz, k = Math.min(ch, a * .8, b * .8); return (k ? [[a, b - k], [a - k, b], [k - a, b], [-a, b - k], [-a, k - b], [k - a, -b], [a - k, -b], [a, k - b]] : [[a, b], [-a, b], [-a, -b], [a, -b]]).map(([x, z]) => [x + mx, y, z + mz]); };
    const lo = ring(1, 1, -h / 2, 0, 0), hi = ring(tx, tz, h / 2, ox, oz), out = [], n = lo.length;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; out.push(lo[i], hi[i], hi[j], lo[i], hi[j], lo[j]); if (i > 1) out.push(hi[0], hi[i], hi[i - 1], lo[0], lo[i - 1], lo[i]); }
    return out;
  }
  add(w, h, d, x, y, z, color, o = {}) {
    const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(o.rx || 0, o.ry || 0, o.rz || 0)).setPosition(x, y, z), put = (l, to) => { for (const q of l) { const v = V(...q).applyMatrix4(m); to.push(v.x, v.y, v.z); } };
    const s = this.solid(w, h, d, o), c = new T.Color(color), P = o.lit ? this.lp : this.p, C = o.lit ? this.lc : this.c;
    put(s, P); for (let i = 0; i < s.length; i++) C.push(c.r, c.g, c.b);
    if (!o.thin) put(this.solid(w + this.t * 2, h + this.t * 2, d + this.t * 2, { ...o, ch: o.ch ? o.ch + this.t * .6 : 0 }), this.o);
    return this;
  }
  tube(r, len, x, y, z, color, o = {}) { return this.add(r * 2, len, r * 2, x, y, z, color, { ...o, ch: r * .58, rz: (o.rz ?? -Math.PI / 2) }); }
  build(shadow = true) {
    const g = new T.Group(), mk = (p, c, mat, sh) => { if (!p.length) return; const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(p, 3)); if (c) b.setAttribute('color', new T.Float32BufferAttribute(c, 3)); b.computeVertexNormals(); const m = new T.Mesh(b, mat); m.castShadow = sh; m.receiveShadow = sh; g.add(m); };
    mk(this.p, this.c, toon, shadow); mk(this.o, null, line, false); mk(this.lp, this.lc, glow, false); return g;
  }
}
// --- Pièces signature des Prototypes et Reliques : une forme par métier, avec une partie animée ---
const SIGN = {
  // Voiles de papillon de nuit, ocelles et antennes en peigne couchées vers l'arrière
  noctuelle({ K, body, head, w, main, deep, tc }) {
    for (const s of [-1, 1]) {
      const wing = new T.Group(), up = { ch: 5, tz: 1.55, rx: s * .62 }, lo = { ch: 4, tz: .55, rx: -s * .55 };
      wing.add(K().add(2.4, 46, 21, 0, 22, s * 17, main, up).add(4, 11, 11, 0, 28, s * 21, CREAM, { ch: 3.2, rx: s * .62, thin: 1 }).add(4.8, 5, 5, 0, 28, s * 21, INK, { ch: 1.5, rx: s * .62, thin: 1 }).add(2, 32, 19, -2, -9, s * 14, deep, lo).add(3.4, 3, 17, 0, 41, s * 30, tc, { rx: s * .62, thin: 1 }).build());
      wing.position.set(-w / 2 - 8, 14, 0); body.add(wing); wing.userData.move = t => { wing.rotation.y = s * (.28 + Math.sin(t * 1.3) * .1); };
      const a = K().add(17, 1.5, 1.5, -8, 11, s * 4, tc, { rz: -.35, ry: s * .3 }); for (let i = 0; i < 4; i++) a.add(1.2, 5, 1, -3 - i * 4, 10.5 + i * 1.4, s * (3 + i * 1.1), tc, { thin: 1 }); head.add(a.build());
    }
  },
  // Sonnette de battage : deux rails, un portique et la masse qui monte et retombe
  pilon({ K, body, w, main, deep, tc }) {
    const x = -w / 2 - 11, k = K(); for (const z of [-11, 11]) k.add(5, 72, 5, x, 38, z, deep, { ch: 1 });
    k.add(9, 7, 33, x, 75, 0, main, { ch: 2 }).add(6, 4, 24, x, 6, 0, STEEL).add(3, 3, 24, x - 3, 40, 0, STEEL, { thin: 1 }).tube(5, 6, x, 81, 0, tc, { rx: Math.PI / 2, rz: 0 }); body.add(k.build());
    const ram = K().add(15, 22, 16, 0, 0, 0, tc, { ch: 3 }).add(16, 4, 17, 0, -5, 0, INK, { ch: 3, thin: 1 }).add(1, 24, 1, 0, 22, 0, INK, { thin: 1 }).build(); ram.position.x = x + 1; body.add(ram); ram.userData.move = t => { const q = (t * .45) % 1; ram.position.y = 24 + 30 * (q < .82 ? q / .82 : 1 - ((q - .82) / .18) ** 2); };
  },
  // Deux roues à rochet plus grandes que les épaules
  grandecrecelle({ K, body, w, ty, main, deep, tc }) {
    for (const s of [-1, 1]) {
      const k = K().tube(17, 7, 0, 0, 0, main, { rx: Math.PI / 2, rz: 0 }).tube(10, 9, 0, 0, 0, deep, { rx: Math.PI / 2, rz: 0 }).tube(4, 12, 0, 0, 0, CREAM, { rx: Math.PI / 2, rz: 0 });
      for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; k.add(9, 7, 6, Math.cos(a) * 20, Math.sin(a) * 20, 0, tc, { rz: a + .5, ch: 1, tx: .5 }); }
      const wheel = k.build(); wheel.position.set(-5, ty + 18, s * (w / 2 + 21)); body.add(wheel); wheel.userData.move = t => { wheel.rotation.z = -s * (Math.floor(t * 2) + Math.min(1, (t * 2 % 1) * 4)) * Math.PI / 5; };
      body.add(K().add(6, 6, 12, -5, ty + 16, s * (w / 2 + 11), STEEL, { ch: 2 }).build());
    }
  },
  // Roue de cabestan dans le dos, phare à deux étages, jupe de plaques
  vieillereine({ K, body, head, w, ty, main, deep, tc }) {
    const k = K(), R = 33; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; k.add(5, 7, 14, 0, Math.cos(a) * R, Math.sin(a) * R, i % 2 ? main : deep, { rx: a, ch: 1 }); if (i % 2 === 0) k.add(4, 13, 4, 0, Math.cos(a) * (R + 9), Math.sin(a) * (R + 9), tc, { rx: a, ch: 1 }); if (i % 4 === 0) k.add(3, R, 3, 0, Math.cos(a) * R / 2, Math.sin(a) * R / 2, STEEL, { rx: a }); }
    const wheel = k.tube(7, 7, 0, 0, 0, tc).build(); wheel.position.set(-w / 2 - 13, ty + 17, 0); body.add(wheel); wheel.userData.move = t => { wheel.rotation.x = t * .25; };
    const skirt = K(); for (let i = 0; i < 9; i++) { const a = (i + .5) * Math.PI * 2 / 9; skirt.add(3, 21, 12, Math.cos(a) * 17, -7, Math.sin(a) * 17, i % 2 ? main : deep, { ry: -a, rz: .42, ch: 2, tz: .62 }); } body.add(skirt.build());
    const tower = K().add(7, 5, 7, 0, 12.5, 0, main, { ch: 2 }).add(7, 7, 7, 0, 18, 0, '#ffe9a6', { ch: 2.2, lit: 1 }).add(11, 3, 11, 0, 23, 0, tc, { ch: 3, tx: .5, tz: .5 }).add(1.6, 9, 1.6, 0, 28, 0, deep, { ch: .4 }); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .785; tower.add(1.2, 8, 1.2, Math.cos(a) * 4, 18, Math.sin(a) * 4, INK, { thin: 1 }); } head.add(tower.build());
  },
  // Haut-fourneau : trois cheminées inégales et le foyer ouvert sur le ventre
  braisier({ K, body, w, ty, main, deep, tc }) {
    const k = K(), x = -w / 2 - 8; for (const [z, h, r] of [[-15, 40, 6], [0, 58, 7.5], [15, 30, 6]]) k.tube(r, h, x, ty + h / 2 - 4, z, z ? deep : main, { rz: 0 }).tube(r + 2.4, 6, x, ty + h - 5, z, tc, { rz: 0 }).tube(r * .7, 2, x, ty + h - 1, z, '#ff9a3c', { rz: 0, lit: 1, thin: 1 }).tube(r + .8, 2.5, x, ty + h * .5, z, STEEL, { rz: 0, thin: 1 });
    k.add(10, 9, 40, x, ty - 5, 0, DARK, { ch: 3 }).add(5, 17, 20, w / 2 + 3, ty - 2, 0, DARK, { ch: 4 }).add(5, 12, 15, w / 2 + 4, ty - 2, 0, '#ff8a2a', { ch: 3, lit: 1, thin: 1 }); for (let i = -2; i <= 2; i++) k.add(2, 13, 1.4, w / 2 + 6.5, ty - 2, i * 3.2, INK, { thin: 1 }); body.add(k.build()); body.userData.smoke = V(x, ty + 60, 0);
  },
};
// --- Machines : un châssis humanoïde de chantier, décliné selon la fiche de la carte. Avant = +X ---
function mech(m, team) {
  const l = m.look, main = `hsl(${l.hue}, 36%, 47%)`, deep = `hsl(${l.hue}, 34%, 27%)`, tc = team === null ? `hsl(${(l.hue + 24) % 360}, 62%, 62%)` : TEAM[team], heavy = clamp((m.hp - 600) / 640, 0, 1), root = new T.Group(), body = new T.Group(), legs = [], K = () => new Kit(.95);
  const at = (g, x, y, z, to = body) => { g.position.set(x, y, z); to.add(g); return g; };
  // Jambes : deux porteuses à tibia évasé, ou un train de 3, 4 ou 6 pattes d'engin
  const n = l.legs, hip = n === 2 ? 34 : 26;
  for (let i = 0; i < n; i++) {
    const leg = new T.Group(), side = n === 3 && i === 2 ? 0 : i % 2 ? 1 : -1;
    if (n === 2) {
      leg.add(K().add(8, 15, 8, 0, -8, 0, deep, { ch: 2 }).build());
      const shin = K().add(9, 6, 9, 0, 0, 0, STEEL, { ch: 2 }).add(12, 17, 12, -1, -9, 0, main, { ch: 3, tx: .72, tz: .7 }).add(3, 12, 7, 5.6, -8, 0, tc, { rz: .16 }).add(19, 4.5, 13, 3, -17.5, 0, DARK, { ch: 3, tx: .72, tz: .8, ox: -2 }).build(); at(shin, 1, -16, 0, leg);
      at(leg, 0, hip, side * (8 + heavy * 2), root); leg.userData = { shin, ph: i * Math.PI, two: true };
    } else {
      const k = n === 3 ? (i === 2 ? Math.PI : side * .85) : side * (Math.PI / 2 + ((n / 2 - 1) / 2 - Math.floor(i / 2)) * (n === 6 ? .8 : 1.15) * -1);
      leg.add(K().add(18, 6, 7, 8, 3, 0, deep, { ch: 2, rz: .5 }).add(7, 7, 8, 16, 7, 0, tc, { ch: 2 }).add(6, 30, 7, 21, -8, 0, main, { ch: 2, tx: 1.4, tz: 1.2, ox: -5 }).add(11, 4, 11, 22, -24, 0, DARK, { ch: 3, tx: .6, tz: .6 }).build());
      leg.rotation.y = -k; at(leg, Math.cos(k) * 5, hip, Math.sin(k) * 5, root); leg.userData = { ry: -k, ph: (i % 2 ? 0 : Math.PI) + Math.floor(i / 2) * Math.PI };
    }
    legs.push(leg);
  }
  body.position.y = hip; root.add(body);
  body.add(K().add(15, 7, 17 + heavy * 5, 0, 2, 0, DARK, { ch: 3 }).add(11, 6, 11, 0, 7, 0, STEEL, { ch: 3 }).build());
  // Torse
  const w = 19 + heavy * 7, torso = K(), ty = 20;
  if (l.hull === 'round') torso.add(w + 2, 22, w + 7, 0, ty, 0, main, { ch: 9, tx: .82, tz: .82 }).add(4, 11, 13, w / 2, ty - 1, 0, deep, { ch: 2, rz: .1 });
  else if (l.hull === 'wedge') torso.add(w - 2, 17, w + 7, 0, ty, 0, main, { ch: 4, tx: 1.25, tz: 1.1, ox: 3 }).add(9, 9, 12, w / 2 + 3, ty + 1, 0, deep, { ch: 2, tx: .4, tz: .6, ox: -3 });
  else if (l.hull === 'tall') torso.add(w - 3, 25, w + 2, 0, ty + 2, 0, main, { ch: 4, tx: .85, tz: 1.2 }).add(5, 9, 18, 5, ty + 14, 0, deep, { ch: 2 });
  else torso.add(w, 20, w + 9, 0, ty, 0, main, { ch: 3, tx: .92 }).add(5, 8, w, w / 2, ty + 4, 0, deep, { ch: 1 });
  torso.add(1.5, 6, 7, w / 2 + (l.hull === 'round' ? 2.5 : l.hull === 'wedge' ? 6 : 1.2), ty - 5, -2, CREAM, { thin: 1 }).add(8, 17, 17, -w / 2 - 3, ty + 1, 0, DARK, { ch: 2 }).tube(2.6, 7, -w / 2 - 6, ty - 6, 5, STEEL).tube(2.6, 7, -w / 2 - 6, ty - 6, -5, STEEL);
  body.add(torso.build());
  // Tête : lanterne de phare décalée sur l'épaule, sous une casquette de tôle
  const top = l.hull === 'tall' ? 35 : 31, head = K().add(6, 4, 6, 0, 0, 0, STEEL, { ch: 2 }).add(8, 5.5, 8, 0, 4.5, 0, '#ffe9a6', { ch: 2.6, lit: 1 }).add(12, 3, 12, .8, 8.5, 0, tc, { ch: 3, tx: .55, tz: .55, ox: -1.5 }).add(1.3, 6, 1.3, 3.7, 4.5, 2.2, DARK, { thin: 1 }).add(1.3, 6, 1.3, 3.7, 4.5, -2.2, DARK, { thin: 1 }).build();
  at(head, 2, top, l.hull === 'wedge' ? 4 : -3);
  // Grue dorsale et son câble
  const L = 16 + l.boom * 38, boom = K().add(4, L, 4, 0, L / 2, 0, tc, { ch: 1, tx: .6, tz: .6 }).add(7, 7, 9, 0, 0, 0, STEEL, { ch: 3 }).add(.8, L * .6, .8, -4, L * .68, 0, INK, { thin: 1 }).add(4, 4, 3, -4, L * .37, 0, DARK, { ch: 1 }).build();
  boom.rotation.z = .55; if (SIGN[m.id]) SIGN[m.id]({ K, body, head, w, ty, main, deep, tc }); else at(boom, -w / 2 - 4, ty + 8, 7);
  // Épaules et bras ; l'arme à droite, la porte de soute ou le crochet à gauche
  const sz = w / 2 + 9, R = new T.Group(), G = new T.Group();
  R.add(K().add(13, 11, 9, 0, 2, 2, tc, { ch: 3, tx: .8, tz: .75, oz: -1 }).add(6, 14, 6, 0, -8, 1, deep, { ch: 2 }).build());
  G.add(K().add(15, 13, 10, 0, 2, -2, main, { ch: 3, tx: .8, tz: .75, oz: 1 }).add(6, 14, 6, 0, -8, -1, deep, { ch: 2 }).build());
  const gun = K(); let tip = 30;
  if (m.weapon === 'rivet') { gun.add(17, 9, 8, 7, 0, 0, STEEL, { ch: 2 }).tube(5.5, 7, 6, -5, 0, tc).tube(1.7, 20, 23, 2, 2.2, DARK).tube(1.7, 20, 23, 2, -2.2, DARK); tip = 34; }
  else if (m.weapon === 'harpon') { gun.add(24, 7, 7, 8, 0, 0, STEEL, { ch: 2 }).tube(2, 30, 32, 0, 0, DARK).add(5, 12, 5, 50, 0, 0, CREAM, { ch: 1, tx: .1, tz: .1, rz: -Math.PI / 2 }).tube(4.5, 6, 2, 6, 0, tc, { rx: Math.PI / 2, rz: 0 }); tip = 56; }
  else if (m.weapon === 'torche') { gun.add(14, 9, 9, 6, 0, 0, STEEL, { ch: 3 }).tube(4, 13, 2, -7, 0, tc).add(7, 11, 7, 18, 0, 0, DARK, { ch: 2, tx: .5, tz: .5, rz: -Math.PI / 2 }).tube(1.6, 5, 25, 0, 0, '#ffb14a', { lit: 1 }); tip = 27; }
  else { gun.tube(7, 28, 12, 4, 0, STEEL, { rz: -Math.PI / 2 + .35 }).tube(8, 6, 24, 8.5, 0, tc, { rz: -Math.PI / 2 + .35 }).tube(5, 2, 28, 10, 0, INK, { rz: -Math.PI / 2 + .35, thin: 1 }); tip = 30; }
  const gm = at(gun.build(), 3, -16, 2, R); at(R, 0, ty + 6, sz);
  const left = K().add(12, 6, 6, 4, -15, -1, STEEL, { ch: 2 });
  if (heavy > .25 || l.hull === 'box') left.add(4, 31, 19, 12, -13, -2, main, { ch: 3 }).add(1, 3, 15, 14.5, -5, -2, CREAM, { thin: 1 }).add(1.2, 9, 9, 14.5, -16, -2, deep, { ch: 2, thin: 1 });
  else left.add(9, 2.5, 2.5, 13, -13, -4, tc, { rz: -.35 }).add(9, 2.5, 2.5, 13, -17, 1, tc, { rz: .35 });
  G.add(left.build()); at(G, 0, ty + 6, -sz);
  if (m.r === 3) body.add(K().add(1.2, 24, 9, -w / 2 - 9, ty + 4, -8, tc, { rz: -.2 }).add(1.2, 20, 7, -w / 2 - 9, ty + 2, -17, deep, { rz: -.25 }).build());
  root.scale.setScalar(1.12 + heavy * .16);
  const moves = []; root.traverse(o => { if (o.userData.move) moves.push(o.userData.move); });
  return { root, body, legs, R, G, gm, head, tip, hip, moves, smoke: body.userData.smoke };
}
function pose(v, t, walk, recoil, wind) {
  const s = Math.sin(v.phase), run = clamp(walk, 0, 1);
  for (const g of v.legs) {
    const d = g.userData, q = Math.sin(v.phase + d.ph), c = Math.max(0, Math.cos(v.phase + d.ph));
    if (d.two) { g.rotation.z = q * .55 * run + .1; d.shin.rotation.z = -(.18 + c * .75 * run); } else { g.rotation.y = d.ry + q * .24 * run; g.position.y = v.hip + c * 4 * run; }
  }
  v.body.position.y = v.hip + Math.abs(s) * 1.8 * run + Math.sin(t * 1.7) * .5 - wind * 3; v.body.rotation.z = -.09 * run + wind * .12; v.body.rotation.y = s * .07 * run;
  v.R.rotation.z = wind * .28 + s * .05 * run; v.gm.position.x = 3 - recoil * 6; v.G.rotation.z = -s * .28 * run; v.head.rotation.y = Math.sin(t * .6 + v.hip) * .2; for (const f of v.moves) f(t);
}
// Encombrement réel, pour cadrer les machines plus grandes que les autres
const extent = v => { v.root.updateMatrixWorld(true); const b = new T.Box3().setFromObject(v.root); return { top: b.max.y, wide: Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) }; };
const drop = o => o.traverse(q => { if (q.geometry) q.geometry.dispose(); if (q.material && q.material.userData.own) { q.material.map?.dispose(); q.material.dispose(); } });
const own = m => { m.userData.own = true; return m; };
function lights(sc, warm) {
  sc.add(new T.HemisphereLight(warm ? '#fff3dc' : '#dcecff', '#4b4a55', 1.5)); const d = new T.DirectionalLight(warm ? '#fff0d0' : '#f2f6ff', 2.5); d.position.set(330, 620, 560); d.target.position.set(600, 0, 320);
  d.castShadow = true; d.shadow.mapSize.set(1024, 768); Object.assign(d.shadow.camera, { left: -720, right: 720, top: 430, bottom: -430, near: 50, far: 1700 }); d.shadow.bias = -.0012; d.shadow.normalBias = 1.5; sc.add(d, d.target); return d;
}
function ground(s, sol) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = sol ? '#a39472' : '#6f8791'; g.fillRect(0, 0, 512, 512);
  g.strokeStyle = sol ? '#8c7d5e' : '#5c727c'; g.lineWidth = 5; g.strokeRect(0, 0, 512, 512); g.lineWidth = 3; g.beginPath(); g.moveTo(256, 0); g.lineTo(256, 512); g.moveTo(0, 256); g.lineTo(256, 256); g.stroke();
  g.fillStyle = sol ? '#94855f' : '#657c86'; for (let i = 0; i < 26; i++) g.fillRect((i * 197) % 490, (i * 83) % 500, 14 + (i * 31) % 50, 4 + i % 5); for (const [x, y] of [[18, 18], [238, 18], [18, 238], [494, 494], [274, 18]]) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(26, 20); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  const m = new T.Mesh(new T.PlaneGeometry(5200, 4000), own(new T.MeshToonMaterial({ map: t, gradientMap: ramp }))); m.rotation.x = -Math.PI / 2; m.position.set(600, 0, 320); m.receiveShadow = true; return m;
}
function decor(s, sol) {
  const g = new T.Group(), k = new Kit(1.6), a = sol ? '#8f4f35' : '#49657a', b = sol ? '#5f7a63' : '#7a6f8c';
  for (const o of s.obs) { // bobines de câble géantes
    const h = 34 + o.r * .22, seg = { ch: 0 }; void seg;
    k.add(o.r * 2, 6, o.r * 2, o.x, 3, o.y, STEEL, { ch: o.r * .58 }).add(o.r * 1.5, h, o.r * 1.5, o.x, h / 2 + 4, o.y, DARK, { ch: o.r * .44 });
    for (let i = 0; i < 3; i++) k.add(o.r * 1.580, 3, o.r * 1.580, o.x, 11 + i * h * .28, o.y, a, { ch: o.r * .46, thin: 1 });
    k.add(o.r * 2, 6, o.r * 2, o.x, h + 5, o.y, a, { ch: o.r * .58 }).add(o.r * .5, 5, o.r * .5, o.x, h + 10, o.y, CREAM, { ch: o.r * .14 });
  }
  let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let x = -160; x < 1380; x += 112) for (let y = 0; y <= (rnd() * 3 | 0); y++) k.add(100, 42, 44, x + rnd() * 10, 21 + y * 43, -70 - rnd() * 24, [a, b, STEEL, '#a88443'][rnd() * 4 | 0], { ch: 2 });
  for (const x of [-120, 1320]) for (let z = 60; z < 640; z += 150) if (rnd() > .3) k.add(46, 42, 100, x + (x < 0 ? -20 : 20), 21, z, [a, b, STEEL][rnd() * 3 | 0], { ch: 2 });
  for (const x of [250, 980]) k.add(16, 260, 16, x, 130, -190, a, { ch: 3 }).add(230, 13, 13, x + 50, 262, -190, a, { ch: 3 }).add(26, 20, 26, x - 60, 256, -190, DARK, { ch: 3 }).add(2, 120, 2, x + 130, 196, -190, INK, { thin: 1 });
  for (const [x, z, w, d] of [[600, -4, 1212, 5], [600, 644, 1212, 5], [-4, 320, 5, 648], [1204, 320, 5, 648]]) k.add(w, 3, d, x, 1.5, z, CREAM, { thin: 1 });
  g.add(k.build());
  const p = new T.Mesh(new T.SphereGeometry(900, 40, 24), own(new T.MeshBasicMaterial({ color: sol ? '#d99a6c' : '#8fa9c9', fog: false }))); p.position.set(1500, 500, -4200); const ring = new T.Mesh(new T.RingGeometry(1150, 1700, 72), own(new T.MeshBasicMaterial({ color: '#efdcb8', side: T.DoubleSide, transparent: true, opacity: .75, fog: false }))); ring.position.copy(p.position); ring.rotation.set(1.250, .35, 0); g.add(p, ring);
  return g;
}
const flat = (c, o) => own(new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: T.DoubleSide }));

const View3D = {
  r: null, ok: true,
  start(cv, s, E) {
    this.stop();
    try { this.r ??= new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); } catch { this.ok = false; return false; }
    this.E = E; this.s = s; this.cv = cv; this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFShadowMap; this.t = 0; this.cine = null; this.load = []; this.tick = 0; this.r.shadowMap.autoUpdate = true; this.pr = Math.min(1.5, devicePixelRatio || 1);
    const sol = s.map.terrain === 'sol', sc = this.sc = new T.Scene(), sky = sol ? '#e2b98a' : '#2a3550'; sc.background = new T.Color(sky); sc.fog = new T.Fog(sky, 1700, 3600); this.sun = lights(sc, sol); sc.add(ground(s, sol), decor(s, sol));
    this.cam = new T.PerspectiveCamera(30, 1, 20, 9000); this.home = V(); this.look = V(600, 0, 320); this.fx = []; this.u = new Map();
    for (const u of s.units) {
      const v = mech(u.m, u.team); v.phase = u.i; v.px = u.x; v.py = u.y; v.recoil = v.wind = v.walk = 0; if (u.boss) v.root.scale.multiplyScalar(1.45); pose(v, 0, 0, 0, 0); v.top = extent(v).top;
      const sh = new T.Shape(); if (u.w.shape === 'lane') { sh.moveTo(0, -u.w.width); sh.lineTo(1000, -u.w.width); sh.lineTo(1000, u.w.width); sh.lineTo(0, u.w.width); } else { sh.moveTo(0, 0); sh.lineTo(1000 * Math.cos(u.w.half), -1000 * Math.sin(u.w.half)); sh.absarc(0, 0, 1000, -u.w.half, u.w.half, false); }
      v.zone = new T.Mesh(new T.ShapeGeometry(sh, 28), flat(TEAM[u.team], .15)); v.zone.rotation.x = Math.PI / 2; v.pivot = new T.Group(); v.pivot.add(v.zone); v.pivot.position.y = 1.5 + u.i * .3 + u.team; sc.add(v.pivot, v.root);
      v.ring = new T.Mesh(new T.RingGeometry(27, 32, 32), flat(TEAM[u.team], .95)); v.ring.rotation.x = -Math.PI / 2; v.ring.position.y = 4; sc.add(v.ring);
      if (!u.team) { v.mark = new T.Group(); const f = flat(TEAM[0], .9); for (const [x, z, w, d] of [[0, -28, 76, 4], [0, 28, 76, 4], [-36, 0, 4, 56], [36, 0, 4, 56]]) { const q = new T.Mesh(new T.PlaneGeometry(w, d), f); q.rotation.x = -Math.PI / 2; q.position.set(x, 5, z); v.mark.add(q); } v.knob = new T.Mesh(new T.CylinderGeometry(15, 15, 7, 20), own(new T.MeshToonMaterial({ color: TEAM[0], gradientMap: ramp }))); sc.add(v.mark, v.knob); }
      this.u.set(u, v);
    }
    this.bits = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), own(new T.MeshBasicMaterial()), 160); this.bits.frustumCulled = false; this.bit = [...Array(160)].map(() => ({ t: 0, p: V(), v: V(), s: 1, d: 1 })); this.bi = 0; for (let i = 0; i < 160; i++) this.bits.setColorAt(i, new T.Color('#fff')); sc.add(this.bits);
    return true;
  },
  // Tout compiler et envoyer à la carte graphique avant le combat : sinon la première Rupture saccade
  warm() {
    const c = this.cam, seen = [], p = V(600, 30, 320); this.ball(p, 5, '#fff', 1); this.bolt(V(500, 30, 320), p, 2, '#fff', 1); this.sc.traverse(o => { if (o.isMesh && o.frustumCulled) { seen.push(o); o.frustumCulled = false; } });
    c.position.set(600, 40, 500); c.lookAt(700, 60, 0); c.updateMatrixWorld(); this.r.compile(this.sc, c); this.r.render(this.sc, c); seen.forEach(o => { o.frustumCulled = true; });
    this.fx.forEach(f => { this.sc.remove(f.m); drop(f.m); }); this.fx = [];
  },
  stop() { if (this.sc) { drop(this.sc); this.sun.shadow.map?.dispose(); this.bits.dispose(); } this.sc = null; this.u = null; },
  resize(w, h) {
    if (!this.sc) return 1; this.w = w; this.h = h; this.r.setPixelRatio(this.pr); this.r.setSize(w, h, false); const c = this.cam; c.aspect = w / h; c.updateProjectionMatrix();
    const tilt = h > w ? 1.02 : .9, pts = [[0, 0, 0], [1200, 0, 0], [0, 0, 640], [1200, 0, 640], [90, 85, 20], [1110, 85, 20]].map(p => V(...p));
    for (let d = 700, z = 320; d < 6000; d += 15) { for (z = 260; z <= 380; z += 10) { c.position.set(600, Math.sin(tilt) * d, z + Math.cos(tilt) * d); c.lookAt(600, 0, z); c.updateMatrixWorld(); if (pts.every(p => { const q = p.clone().project(c); return Math.abs(q.x) < .985 && Math.abs(q.y) < .97; })) { this.home.copy(c.position); this.look.set(600, 0, z); this.sc.fog.near = d * 1.25; this.sc.fog.far = d * 2.8; const a = this.project(550, 320, 0), b = this.project(650, 320, 0); return (b.x - a.x) / 100; } } }
    return 1;
  },
  project(x, y, h = 0) { const q = V(x, h, y).project(this.cam); return { x: (q.x + 1) / 2 * this.w, y: (1 - q.y) / 2 * this.h }; },
  pick(px, py) { const r = new T.Raycaster(); r.setFromCamera(new T.Vector2(px / this.w * 2 - 1, 1 - py / this.h * 2), this.cam); const o = V(); return r.ray.intersectPlane(new T.Plane(V(0, 1, 0), 0), o) ? { x: o.x, y: o.z } : { x: 600, y: 320 }; },
  spark(x, y, z, n, sp, c, size = 4) { for (let i = 0; i < n; i++) { const k = this.bi = (this.bi + 1) % 160, b = this.bit[k]; b.p.set(x, y, z); b.v.set((Math.random() - .5) * sp, Math.random() * sp * .8, (Math.random() - .5) * sp); b.t = b.d = .35 + Math.random() * .5; b.s = size * (.5 + Math.random()); this.bits.setColorAt(k, new T.Color(c)); } this.bits.instanceColor.needsUpdate = true; },
  muzzle(u) { const v = this.u.get(u); v.root.updateMatrixWorld(true); return v.gm.localToWorld(V(v.tip, u.m.weapon === 'mortier' ? 12 : 0, 0)); },
  bolt(a, b, w, c, d) { const m = new T.Mesh(new T.CylinderGeometry(w, w, 1, 8), flat(c, 1)); this.sc.add(m); this.fx.push({ k: 'bolt', m, a, b, t: d, d, w }); return this.fx.at(-1); },
  ball(p, r, c, d) { const m = new T.Mesh(new T.IcosahedronGeometry(1, 2), flat(c, .95)); m.position.copy(p); this.sc.add(m); this.fx.push({ k: 'ball', m, r, t: d, d }); },
  event(f) {
    if (!this.sc) return; const hit = e => V(e.x, 34, e.y);
    if (f.k === 'shot') { const v = this.u.get(f.u), a = this.muzzle(f.u), b = hit({ x: f.ex + (f.hit ? 0 : 34), y: f.ey + (f.hit ? 0 : 26) }), w = f.u.m.weapon; v.recoil = 1; this.ball(a, 6, '#ffe9a6', .09); if (w === 'torche') { const d = b.clone().sub(a); for (let i = 0; i < 5; i++) { const p = a.clone().addScaledVector(d, .15 + i * .18); this.spark(p.x, p.y, p.z, 1, 30, i % 2 ? '#ffb14a' : '#ffe9a6', 12); } } else Object.assign(this.bolt(a, b, w === 'rivet' ? 1.6 : w === 'harpon' ? 2.4 : 6, w === 'mortier' ? '#ffb14a' : '#fff6dc', w === 'mortier' ? .4 : .16), { arc: w === 'mortier' ? 120 : 0 }); if (f.hit) this.spark(b.x, b.y, b.z, 3, 130, '#ffd27a', 4); }
    else if (f.k === 'rupture') { const a = this.muzzle(f.u), b = hit(f.e); this.bolt(a, b, 13, TEAM[f.u.team], .55).full = true; this.bolt(a, b, 6, '#fffaf0', .5).full = true; this.ball(b, 60, '#fff3cf', .4); this.spark(b.x, b.y, b.z, 34, 330, TEAM[f.u.team], 8); }
    else if (f.k === 'boom') { const p = V(f.x, 30, f.y); this.ball(p, 78, '#fff3cf', .3); this.ball(p, 58, '#ff9a4a', .6); this.spark(f.x, 30, f.y, 30, 360, '#ffb14a', 8); this.spark(f.x, 30, f.y, 14, 220, '#3b4440', 11); }
    else if (f.k === 'strike') { const b = hit(f.e); this.bolt(V(b.x - 60, 500, b.z - 90), b, 7, '#fff3cf', .3).full = true; this.ball(b, 46, '#ffb14a', .4); }
    else if (f.k === 'spawn') this.ball(V(f.u.x, 30, f.u.y), 50, '#fff6dc', .4);
  },
  focus(u, e) { this.cine = { u, e, t: 0, d: 1.7 }; },
  render(sel, dt, shake, live) {
    const s = this.s, c = this.cam; this.t += dt;
    // Sous 54 images/s de moyenne sur 45 images : définition réduite, puis ombres
    // actualisées une image sur trois (les couper forcerait une recompilation, donc un à-coup).
    // Fait avant le dessin, car changer la taille efface l'image.
    if (dt) this.load.push(dt);
    if (this.load.length >= 45) { const m = this.load.reduce((a, b) => a + b, 0) / this.load.length; this.load = []; if (m > 1 / 54) { if (this.pr > 1) { this.pr = Math.max(1, this.pr - .25); this.r.setPixelRatio(this.pr); this.r.setSize(this.w, this.h, false); } else this.r.shadowMap.autoUpdate = false; } }
    if (!this.r.shadowMap.autoUpdate && ++this.tick % 3 === 0) this.r.shadowMap.needsUpdate = true;
    for (const [u, v] of this.u) {
      const on = !u.dead; v.root.visible = v.ring.visible = v.pivot.visible = on; if (v.mark) { v.mark.visible = on; v.knob.visible = on && u.ctrl === 0; } if (!on) { v.px = u.x; v.py = u.y; continue; }
      const m = Math.hypot(u.x - v.px, u.y - v.py); v.px = u.x; v.py = u.y; if (live && dt) { v.phase += Math.min(m, 20) * .09; v.walk += (clamp(m / dt / 45, 0, 1) - v.walk) * Math.min(1, dt * 9); } v.recoil = Math.max(0, v.recoil - dt * 7); v.wind += ((u.wind ? 1 : 0) - v.wind) * Math.min(1, dt * 7);
      v.root.position.set(u.x, 0, u.y); v.root.rotation.y = -u.a; pose(v, this.t + u.i, v.walk, v.recoil, v.wind); v.ring.position.set(u.x, 4, u.y);
      const k = this.E.reach(u) / 1000; v.pivot.position.x = u.x; v.pivot.position.z = u.y; v.pivot.rotation.y = -u.a; v.zone.scale.set(k, u.w.shape === 'lane' ? 1 : k, 1); v.zone.material.opacity = u.team ? (u.wind ? .42 : u.target ? .14 : .05) : u.i === sel ? .3 : .12;
      if (v.mark) { v.mark.position.set(u.tx, 0, u.ty); v.mark.rotation.y = -u.ta; v.mark.children[0].material.opacity = u.i === sel ? .95 : .45; const h = this.handle(u); v.knob.position.set(h.x, 6, h.y); }
      if (v.smoke && live && dt && Math.random() < dt * 9) { const p = v.body.localToWorld(v.smoke.clone()); this.spark(p.x, p.y, p.z, 1, 40, Math.random() < .35 ? '#ff9a3c' : '#59635f', 7); }
      if (u.wind && live) { const p = this.muzzle(u); this.spark(p.x, p.y, p.z, 1, 60, TEAM[u.team], 5); }
    }
    const up = V(0, 1, 0), M = new T.Matrix4(), Q = new T.Quaternion();
    this.fx = this.fx.filter(f => { f.t -= dt; if (f.t <= 0) { this.sc.remove(f.m); drop(f.m); return false; } const q = 1 - f.t / f.d; if (f.k === 'ball') { f.m.scale.setScalar(f.r * (.25 + .75 * Math.sqrt(q))); f.m.material.opacity = 1 - q * q; } else { const at = t => f.a.clone().lerp(f.b, t).add(V(0, Math.sin(t * Math.PI) * (f.arc || 0), 0)), a = f.full ? f.a : at(Math.max(0, q - .25)), b = f.full ? f.b : at(Math.min(1, q + .1)), d = b.clone().sub(a), w = f.full ? 1 - q : 1; f.m.position.copy(a).addScaledVector(d, .5); f.m.quaternion.setFromUnitVectors(up, d.clone().normalize()); f.m.scale.set(w, d.length(), w); } return true; });
    this.bit.forEach((b, i) => { if (b.t > 0) { b.t -= dt; b.v.y -= 420 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < 2) { b.p.y = 2; b.v.multiplyScalar(.5); b.v.y *= -.4; } } const z = b.t > 0 ? b.s * b.t / b.d : 0; M.compose(b.p, Q, V(z, z, z)); this.bits.setMatrixAt(i, M); }); this.bits.instanceMatrix.needsUpdate = true;
    // Caméra : plan large, ou rapprochée au départ d'une Rupture
    const pos = this.home.clone(), look = this.look.clone(); let fov = 30;
    if (this.cine) { const q = this.cine; q.t += dt; if (q.t >= q.d || q.u.dead) this.cine = null; else { const e = clamp(Math.min(q.t / .4, (q.d - q.t) / .35), 0, 1), k = e * e * (3 - 2 * e), a = Math.atan2(q.e.y - q.u.y, q.e.x - q.u.x), side = q.u.y > 320 ? -1 : 1, h = clamp(this.u.get(q.u).top / 88, 1, 1.9); pos.lerp(V(q.u.x + Math.cos(a) * 95 * h - Math.sin(a) * 105 * h * side, 30 * h, q.u.y + Math.sin(a) * 95 * h + Math.cos(a) * 105 * h * side), k); look.lerp(V(q.u.x, 46 * h, q.u.y), k); fov = 30 + 12 * k; } }
    if (shake) pos.add(V((Math.random() - .5) * shake * 1.5, (Math.random() - .5) * shake * 1.5, 0)); c.position.copy(pos); if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix(); } c.lookAt(look); c.updateMatrixWorld(); this.r.render(this.sc, c);
  },
  // Illustrations des cartes : une image par machine, rendue une seule fois
  thumbs(list) {
    let r; try { r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); } catch { return null; }
    const out = {}; r.setPixelRatio(1); r.setSize(480, 360, false);
    for (const m of list) {
      const sc = new T.Scene(), v = mech(m, null), h = m.look.hue, c = new T.PerspectiveCamera(26, 4 / 3, 5, 900); v.phase = .9; v.root.rotation.y = -.62; pose(v, 1, .35, 0, .5); sc.add(v.root); sc.background = new T.Color(`hsl(${(h + 185) % 360}, 24%, 68%)`);
      const fl = new T.Mesh(new T.CircleGeometry(400, 40), own(new T.MeshToonMaterial({ color: `hsl(${(h + 185) % 360}, 16%, 40%)`, gradientMap: ramp }))); fl.rotation.x = -Math.PI / 2; sc.add(fl);
      sc.add(new T.HemisphereLight('#fff6e6', '#4b4a55', 1.6)); const d = new T.DirectionalLight('#fff', 2.5); d.position.set(80, 120, 90); sc.add(d); const z = Math.max(v.root.scale.x / 1.12, extent(v).top / 88); c.position.set(30, 34 * z, 205 * z); c.lookAt(12 / z, 44 * z, 0); r.render(sc, c); out[m.id] = r.domElement.toDataURL('image/jpeg', .86); drop(sc);
    }
    r.dispose(); r.forceContextLoss(); return out;
  },
  // Aperçu tournant d'une machine (fiche de la collection)
  preview(cv, m) {
    let r; try { r = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch { return null; }
    const sc = new T.Scene(), v = mech(m, null), c = new T.PerspectiveCamera(28, 1, 5, 900); v.phase = 0; sc.add(v.root); sc.add(new T.HemisphereLight('#fff6e6', '#4b4a55', 1.6)); const d = new T.DirectionalLight('#fff', 2.5); d.position.set(80, 120, 90); sc.add(d); const w = cv.clientWidth, h = cv.clientHeight; r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(w, h, false); c.aspect = w / h; c.updateProjectionMatrix(); pose(v, 0, 0, 0, 0); const q = extent(v), z = Math.max(1, q.top / 124, q.wide / 100); c.position.set(0, 84 * z, 325 * z); c.lookAt(0, 48 * z, 0);
    let a = -1.15, drag = null, id = 0, last = 0; cv.onpointerdown = e => { drag = e.clientX; cv.setPointerCapture(e.pointerId); }; cv.onpointermove = e => { if (drag !== null) { a += (e.clientX - drag) * .012; drag = e.clientX; } }; cv.onpointerup = cv.onpointercancel = () => { drag = null; };
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, loop = t => { id = requestAnimationFrame(loop); const dt = Math.min(.1, (t - last) / 1000); last = t; if (drag === null && !calm) a += dt * .45; v.root.rotation.y = a; pose(v, calm ? 0 : t / 1000, 0, 0, 0); r.render(sc, c); }; id = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(id); drop(sc); r.dispose(); r.forceContextLoss(); };
  },
};
window.View3D = View3D; window.dispatchEvent(new Event('view3d'));
