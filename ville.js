// Décor « ville » : immeubles, rues, voitures et lampadaires à l'échelle d'une machine de 20 m (1 unité = 18 cm).
// Tout tient dans une texture et deux maillages (volumes qui portent une ombre, marquages au sol).
import * as T from './vendor/three.module.js';
const ETAGE = 17.5, TUILE = 8 * ETAGE; // une façade de la texture = 8 étages
const CASE = { beton: [0, 0], verre: [1, 0], brique: [0, 1], toit: [1, 1] };
export const texture = (src, repete) => new T.TextureLoader().loadAsync(src).then(t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (repete) t.wrapS = t.wrapT = T.RepeatWrapping; return t; });
export const VILLE = {};
export const chargeVille = () => Promise.all([texture('decors/ville.webp').then(t => { VILLE.atlas = t; }), texture('decors/asphalte.webp', true).then(t => { VILLE.sol = t; })]);

class Maille {
  constructor() { this.p = []; this.u = []; this.c = []; this.n = []; }
  // Quadrilatère a, b, c, d (sens direct vu de face) ; teintes du bas et du haut ; uv = [u0, v0, u1, v1] dans la texture
  quad(a, b, c, d, n, bas, haut, uv = [.502, .002, .502, .002]) {
    const [s, t, e, f] = uv; for (const [p, u, v, k] of [[a, s, t, bas], [b, e, t, bas], [c, e, f, haut], [a, s, t, bas], [c, e, f, haut], [d, s, f, haut]]) { this.p.push(...p); this.n.push(...n); this.u.push(u, v); this.c.push(k.r, k.g, k.b); }
  }
  build(mat) { const g = new T.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['color', this.c, 3]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n)); return new T.Mesh(g, mat); }
}
const col = (c, k = 1) => new T.Color(c).multiplyScalar(k);
// Boîte posée à la hauteur y ; sans `mur`, elle est unie. Le bas des murs est assombri : ombre de contact gratuite.
function boite(m, w, h, d, x, y, z, c, { mur, toit, ry = 0, ao = .55 } = {}) {
  const C = Math.cos(ry), S = Math.sin(ry), P = (a, b, e) => [x + a * C + e * S, y + b, z - a * S + e * C], N = (a, e) => [a * C + e * S, 0, -a * S + e * C], haut = col(c), bas = col(c, ao), W = w / 2, D = d / 2;
  for (const [l, at, n] of [[w, t => [t - W, D], N(0, 1)], [d, t => [W, D - t], N(1, 0)], [w, t => [W - t, -D], N(0, -1)], [d, t => [-W, t - D], N(-1, 0)]]) {
    if (!mur) { const [a, e] = at(0), [b, f] = at(l); m.quad(P(a, 0, e), P(b, 0, f), P(b, h, f), P(a, h, e), n, bas, haut); continue; }
    const [cx, cy] = CASE[mur], nx = Math.max(1, Math.round(l / TUILE)), ny = Math.ceil(h / TUILE), pas = l / nx, large = Math.min(1, l / TUILE), q = l < TUILE ? Math.max(.25, Math.round(large * 4) / 4) : 1;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const y0 = j * TUILE, y1 = Math.min(h, y0 + TUILE), [a, e] = at(i * pas), [b, f] = at((i + 1) * pas), k = v => haut.clone().multiplyScalar(ao + (1 - ao) * Math.min(1, v / 70)), v0 = (1 - cy) * .5, u0 = cx * .5; m.quad(P(a, y0, e), P(b, y0, f), P(b, y1, f), P(a, y1, e), n, k(y0), k(y1), [u0 + .004, v0 + .004, u0 + .496 * q, v0 + .004 + .492 * (y1 - y0) / TUILE]); }
  }
  m.quad(P(-W, h, D), P(W, h, D), P(W, h, -D), P(-W, h, -D), [0, 1, 0], haut, haut, toit ? [.506, .006, .994, .494] : undefined);
}
const plat = (m, w, d, x, z, c, y = .5) => { const k = col(c), a = w / 2, b = d / 2; m.quad([x - a, y, z + b], [x + a, y, z + b], [x + a, y, z - b], [x - a, y, z - b], [0, 1, 0], k, k); };
const TOLE = ['#b9bdc0', '#2c3036', '#7c2f2b', '#35506e', '#d8d4c8', '#5b6157', '#a5762c'];
function voiture(m, x, z, ry, R, y = 0) {
  const c = TOLE[R() * TOLE.length | 0], bus = R() < .1, l = bus ? 62 : 25, w = bus ? 14 : 10.5;
  if (bus) { boite(m, l, 15, w, x, y + 2, z, c, { ry }); boite(m, l - 3, 5, w + .4, x, y + 9, z, '#1c2329', { ry, ao: 1 }); return; }
  boite(m, l, 4.6, w, x, y + 1.4, z, c, { ry }); boite(m, 13, 3.8, w - 1.4, x - Math.cos(ry), y + 6, z + Math.sin(ry), '#1c2329', { ry, ao: 1 }); boite(m, 10, .6, w - 2, x - Math.cos(ry), y + 9.8, z + Math.sin(ry), c, { ry, ao: 1 });
}
function lampadaire(m, x, z, s) { boite(m, 1.6, 46, 1.6, x, 0, z, '#4a5056'); boite(m, 1.4, 1.4, 14, x, 45, z + s * 6, '#4a5056'); boite(m, 3, 1, 6, x, 44, z + s * 12, '#ffe9b8', { ao: 1 }); }
function immeuble(m, w, h, d, x, z, mur, c, R) {
  boite(m, w, h, d, x, 0, z, c, { mur, toit: 1 });
  for (const [a, b, e, f] of [[w + 2, 3, 0, d / 2], [w + 2, 3, 0, -d / 2], [3, d, w / 2, 0], [3, d, -w / 2, 0]]) boite(m, a, 5, b, x + e, h - 1, z + f, col(c, .82), { ao: 1 }); // acrotère
  if (h > 150) { boite(m, w * .4, 22, d * .4, x, h, z, col(c, .8), { ao: .7 }); if (R() > .5) { boite(m, 2, 60, 2, x, h + 22, z, '#5c6268'); boite(m, 4, 3, 4, x, h + 82, z, '#ff5a3c', { ao: 1 }); } }
}
// Les obstacles du terrain sont de petits immeubles : le rayon de jeu reste celui des règles
function bloc(m, sol, o, i, R) {
  const a = o.r * 1.5, h = [54, 58, 50, 47][i % 4], mur = ['brique', 'beton', 'verre', 'beton'][i % 4]; plat(sol, a + 22, a + 22, o.x, o.y, '#a5a49e', .7);
  immeuble(m, a, h, a, o.x, o.y, mur, ['#e6d8c8', '#e2e2dc', '#d3dde6', '#d8cfc0'][i % 4], R);
  boite(m, 13, 7, 9, o.x - a * .22, h, o.y - a * .2, '#aab0b2'); boite(m, 9, 9, 9, o.x + a * .24, h, o.y + a * .16, '#8d9498'); boite(m, 18, 3, 4, o.x + a * .04, h, o.y - a * .06, '#c3c6c4');
}
export function ville(s, R, ombre) {
  const m = new Maille(), sol = new Maille(), g = new T.Group(), jaune = '#d2a63c', blanc = '#c9ccca', trottoir = '#8f908c', murs = ['beton', 'verre', 'brique'], tons = { beton: ['#e8e6e0', '#d2d0c8', '#c3c8c8'], verre: ['#dfe9f2', '#c5d2dd'], brique: ['#eadccd', '#d8c6b4'] };
  const tour = (w, h, d, x, z) => { const k = murs[R() * 3 | 0], t = tons[k]; immeuble(m, w, h, d, x, z, k, t[R() * t.length | 0], R); };
  // Chaussée du carrefour : voies, passages piétons, bouches d'égout
  for (const z of [212, 428]) for (let x = 20; x < 1190; x += 46) if (!s.obs.some(o => Math.hypot(o.x - x, o.y - z) < o.r + 24)) plat(sol, 24, 2.2, x, z, blanc);
  for (const z of [317, 323]) for (let x = 40; x < 1180; x += 40) if (!s.obs.some(o => Math.hypot(o.x - x, o.y - z) < o.r + 34)) plat(sol, 40, 1.6, x, z, jaune);
  for (const x of [170, 1030]) for (let z = 40; z < 620; z += 16) plat(sol, 40, 8, x, z, blanc);
  for (let i = 0; i < 14; i++) plat(sol, 7, 7, 60 + R() * 1080, 40 + R() * 560, '#2b2e31'); for (let i = 0; i < 16; i++) plat(sol, 30 + R() * 80, 14 + R() * 26, 60 + R() * 1080, 40 + R() * 560, '#474b50', .4);
  // Limite de jeu peinte au sol
  for (const [x, z, w, d] of [[600, -4, 1212, 4], [600, 644, 1212, 4], [-4, 320, 4, 648], [1204, 320, 4, 648]]) plat(sol, w, d, x, z, '#efe7d0', .9);
  s.obs.forEach((o, i) => bloc(m, sol, o, i, R));
  // Trottoirs et mobilier autour du carrefour
  for (const z of [-24, 664]) { boite(m, 1500, 2, 22, 600, 0, z, trottoir, { ao: .8 }); for (let x = -40; x < 1260; x += 130) lampadaire(m, x, z, z < 0 ? 1 : -1); }
  for (const x of [-26, 1226]) boite(m, 24, 2, 650, x, 0, 320, trottoir, { ao: .8 });
  // Voie rapide surélevée, derrière le terrain
  boite(m, 3000, 7, 58, 600, 56, -96, '#a9aaa5', { ao: .7 }); for (const z of [-126, -67]) boite(m, 3000, 6, 2, 600, 63, z, '#bdbeb8', { ao: .8 }); for (let x = -540; x < 1800; x += 170) boite(m, 14, 56, 30, x, 0, -96, '#8d8e8a');
  for (let i = 0; i < 26; i++) voiture(m, -500 + i * 86 + R() * 40, i % 2 ? -110 : -82, i % 2 ? 0 : Math.PI, R, 63);
  // Voitures garées et circulation
  for (let i = 0; i < 24; i++) { if (R() > .3) voiture(m, -20 + i * 54, -46, 0, R); if (R() > .35) voiture(m, -20 + i * 54, 686, Math.PI, R); }
  for (let i = 0; i < 12; i++) { if (R() > .3) voiture(m, -52, 30 + i * 54, Math.PI / 2, R); if (R() > .3) voiture(m, 1252, 30 + i * 54, -Math.PI / 2, R); }
  // Quartiers : hauts au fond, plus bas sur les côtés et devant, pour ne jamais couvrir le terrain
  for (let k = 0; k < 4; k++) for (let x = -900 + k * 40; x < 2150; ) { const w = 90 + R() * 80; tour(w, 90 + k * 75 + R() * 170, 90 + R() * 40, x + w / 2, -205 - k * 175); x += w + (R() < .25 ? 60 : 12); }
  for (const c of [-1, 1]) for (let k = 0; k < 3; k++) for (let z = -120; z < 900; ) { const d = 80 + R() * 70, w = 90 + R() * 30, x = 600 + c * (735 + k * 175); tour(w, 60 + k * 60 + R() * 90, d, x, z + d / 2); z += d + (R() < .3 ? 55 : 10); }
  for (let k = 0; k < 2; k++) for (let x = -200; x < 1400; ) { const w = 80 + R() * 70; tour(w, 46 + k * 60 + R() * 26, 80, x + w / 2, 770 + k * 150); x += w + (R() < .3 ? 50 : 10); }
  // Fenêtres allumées : les points chauds et clairs de la texture brillent d'eux-mêmes
  const mat = new T.MeshLambertMaterial({ map: VILLE.atlas, vertexColors: true }); mat.userData.own = true;
  mat.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <emissivemap_fragment>', '#ifdef USE_MAP\nvec3 vu = texture2D(map, vMapUv).rgb;\ntotalEmissiveRadiance += vu * smoothstep(.12, .3, vu.r - vu.b) * smoothstep(.08, .2, vu.g - vu.b);\n#endif'); }; mat.customProgramCacheKey = () => 'ville';
  const murs3d = m.build(mat), marques = sol.build(mat), o = new T.Mesh(murs3d.geometry, ombre); o.renderOrder = -1; o.frustumCulled = false; g.add(murs3d, marques, o); return g;
}
export function chaussee() { const t = VILLE.sol.clone(); t.repeat.set(5200 / 260, 4000 / 260); t.needsUpdate = true; const m = new T.Mesh(new T.PlaneGeometry(5200, 4000), new T.MeshLambertMaterial({ map: t, color: '#dfe5ee' })); m.material.userData.own = true; m.rotation.x = -Math.PI / 2; m.position.set(600, 0, 320); return m; }
