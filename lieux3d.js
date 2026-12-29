// Ce que la règle d'un lieu fait bouger à l'écran : conteneur de la grue, presse, débris, plantes, coupure de courant.
// Tout est créé au lancement du combat (caché sous le sol), rien pendant : pas d'à-coup au premier passage.
import * as T from './vendor/three.module.js';
import { Effets } from './effets.js';
const CACHE = -900, mat = (c, o = {}) => { const m = new T.MeshLambertMaterial({ color: c, ...o }); m.userData.own = true; return m; }, M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), Z = new T.Vector3(), X = new T.Vector3(1, 0, 0);
const boite = (g, m, w, h, d, x, y, z) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
const Lieu3D = {
  start(v, s) {
    this.l = new Map(); this.libres = []; this.noir = 1; this.presse = null; const k = s.lieu, sc = v.sc; if (!k) return;
    if (k === 'quai') for (let i = 0; i < 4; i++) { // trois conteneurs au plus restent posés, un quatrième descend
      const g = new T.Group(), a = mat(['#a8432f', '#2f5d8a', '#4b7a4e', '#b98a2c'][i]), b = mat('#2b2f31'); boite(g, a, 72, 38, 40, 0, 19, 0); for (const x of [-30, -15, 0, 15, 30]) boite(g, b, 2, 32, 41.5, x, 19, 0); const c = boite(g, b, 3, 900, 3, 0, 488, 0); g.userData.cable = c; g.position.y = CACHE * 2; sc.add(g); this.libres.push(g);
    } else if (k === 'fosse') { const g = this.presse = new T.Group(), a = mat('#4c5356'), b = mat('#d99a2b'), p = new T.Mesh(new T.CylinderGeometry(92, 98, 34, 28), a), r = new T.Mesh(new T.CylinderGeometry(99, 99, 8, 28), b), t = new T.Mesh(new T.CylinderGeometry(26, 26, 700, 12), a); p.position.y = 17; r.position.y = 30; t.position.y = 380; g.add(p, r, t); g.position.y = CACHE; g.userData = { y: 0, t: 9 }; sc.add(g); }
    else if (k === 'anneau') for (const q of s.sol) { if (q.k !== 'debris') continue; const g = new T.Group(), a = mat('#8b9096', { flatShading: true }), b = mat('#c0702e', { flatShading: true }), m = new T.Mesh(new T.IcosahedronGeometry(38, 0), a); m.scale.set(1, .8, .9); g.add(m); boite(g, b, 60, 9, 12, 8, 14, 10); boite(g, a, 12, 50, 10, -14, 18, -12); g.position.set(q.x, 36, q.y); sc.add(g); this.l.set(q.id, g); }
    else if (k === 'serre') for (const q of s.sol) { if (q.k !== 'buisson') continue; const n = 34, o = new T.InstancedMesh(new T.ConeGeometry(6, 62, 5), mat('#ffffff'), n), c = new T.Color(); o.frustumCulled = false; for (let i = 0; i < n; i++) { const a = i * 2.4, r = Math.sqrt((i + .5) / n) * q.r; M.compose(P.set(Math.cos(a) * r, 28, Math.sin(a) * r), Q.setFromAxisAngle(X, Math.sin(i * 7) * .28), Z.set(1, .7 + .5 * Math.abs(Math.sin(i * 3)), 1)); o.setMatrixAt(i, M); o.setColorAt(i, c.setHSL(.27 + .05 * Math.sin(i * 5), .45, .3 + .1 * Math.abs(Math.sin(i * 11)))); } o.position.set(q.x, 0, q.y); sc.add(o); this.l.set(q.id, o); }
  },
  event(v, f) {
    if (f.k === 'fauche') v.puff(f.x, 24, f.y, 14, '#7ba34f', { r: 8, r2: 30, a: .7, d: .9, sp: 90, haut: 26 });
    else if (f.k === 'craque') { v.puff(f.u.x, 4, f.u.y, 5, '#e8f6ff', { r: 6, r2: 22, a: .7, d: .6, sp: 40, haut: 8 }); Effets.marque(f.u.x, f.u.y, 40, 5); }
    else if (f.k === 'glace') { v.puff(f.x, 6, f.y, 14, '#dff2ff', { r: 14, r2: 50, a: .75, d: 1, sp: 110, haut: 50 }); v.spark(f.x, 14, f.y, 16, 300, '#e8f8ff', 7); v.onde(f.x, f.y, 76, '#bfe8ff', .5); Effets.marque(f.x, f.y, 62, 20); }
  },
  frame(v, s, dt) {
    if (!s.lieu) return;
    // Coupure de courant : la lumière baisse, en deux hésitations au départ
    if (s.lieu === 'noeud' && !v.nuit) { const but = s.panne > 0 ? (s.panne > 5.6 && Math.sin(s.panne * 40) > 0 ? .9 : .42) : 1; this.noir += (but - this.noir) * Math.min(1, dt * 9); if (Math.abs(this.noir - this.vu) > .002 || this.vu === undefined) { this.vu = this.noir; v.sun.intensity = 2.5 * this.noir; v.sc.children[0].intensity = 1.5 * this.noir; } }
    if (this.presse) { const q = s.sol.find(q => q.lieu === 'presse'), g = this.presse, u = g.userData; if (q) { g.position.set(q.x, q.t < .22 ? q.t / .22 * 300 : 300 + Math.min(1, (q.t - .22) / 2) * 260, q.y); u.t = 0; } else { u.t += dt; g.position.y = u.t < .5 ? 0 : u.t < 3 ? (u.t - .5) * 500 : CACHE; } }
    if (s.lieu === 'quai') {
      const vus = new Set(); for (const q of s.sol) {
        if (q.lieu !== 'grue' && q.k !== 'caisson') continue; const cle = Math.round(q.x) + ':' + Math.round(q.y); vus.add(cle); let g = this.l.get(cle); if (!g) { g = this.libres.pop(); if (!g) continue; this.l.set(cle, g); }
        const pose = q.k === 'caisson', y = pose ? (q.t < 1.2 ? (1.2 - q.t) * 500 : 0) : Math.max(0, q.t / q.d) ** 1.4 * 620; g.position.set(q.x, y, q.y); g.rotation.y = q.x; g.userData.cable.visible = !pose || q.t < 1.2 || q.t > 31;
      }
      for (const [k, g] of this.l) if (!vus.has(k)) { g.position.y = CACHE * 2; this.libres.push(g); this.l.delete(k); }
    } else for (const q of s.sol) {
      const g = this.l.get(q.id); if (!g) continue;
      if (q.k === 'debris') { g.position.set(q.x, 40 + 5 * Math.sin(v.t + q.id), q.y); g.rotation.y = v.t * .25; g.rotation.z = Math.sin(v.t * .4) * .2; }
      else if (q.k === 'buisson') { const p = q.pousse ? Math.max(.06, 1 - q.pousse / 12) : 1; g.scale.y += (p - g.scale.y) * Math.min(1, dt * (p < g.scale.y ? 14 : 5)); }
    }
  },
};
export { Lieu3D };
