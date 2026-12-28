// Décors à l'échelle d'une machine de 20 m (1 unité = 18 cm) : ville, port, mine et station.
// Chaque lieu tient dans deux textures (façades, sol) et trois dessins : volumes, leur ombre, marquages au sol.
import * as T from './vendor/three.module.js';
const ETAGE = 17.5, TUILE = 8 * ETAGE; // une façade de la ville = 8 étages
// Case de la texture (colonne, ligne) et taille d'un motif dans le jeu
const mur = (c, l, w = TUILE, h = w) => ({ uv: [c * .5 + .004, (1 - l) * .5 + .004, c * .5 + .496, (1 - l) * .5 + .496], w, h });
const MUR = { beton: mur(0, 0), verre: mur(1, 0), brique: mur(0, 1), entrepot: mur(1, 0, 230, 150), navire: mur(0, 1, 300, 110), falaise: { ...mur(0, 0, 150, 120), teinte: '#8d7458' }, ferraille: { ...mur(1, 0, 190, 150), teinte: '#6a635b' }, usine: { ...mur(0, 1, 170, 150), teinte: '#83857f' }, paroi: mur(0, 0, 150), reservoir: mur(1, 0, 130, 110), machinerie: mur(0, 1, 160), glacier: { ...mur(0, 0, 190, 150), teinte: '#e8eff5' }, raffinerie: { ...mur(1, 0, 190, 150), teinte: '#e4ebf0' }, gelee: mur(0, 1, 300, 110), verriere: mur(0, 0, 170, 150), hydro: mur(1, 0, 110, 90), cuve: mur(0, 1, 120, 100) };
const BAC = [[0, 0, '#8f4036'], [1, 0, '#35567f'], [0, 1, '#7d4a38'], [1, 1, '#8b807a']].map(([c, l, teinte]) => ({ uv: [c * .25 + .006, .75 - l * .25 + .004, c * .25 + .244, .996 - l * .25], w: 1e3, h: 1e3, teinte })); // un conteneur par quart
export const texture = (src, repete) => new T.TextureLoader().loadAsync(src).then(t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (repete) t.wrapS = t.wrapT = T.RepeatWrapping; return t; });
export const LIEUX = {};
const SOLS = { noeud: ['ville', 'asphalte', 260, '#dfe5ee'], quai: ['quai', 'sol-quai', 300, '#cfd2d4'], fosse: ['fosse', 'sol-fosse', 420, '#e6e2dc'], anneau: ['anneau', 'sol-anneau', 330, '#d5dae2'], glace: ['glace', 'sol-glace', 380, '#e3e9ef'], serre: ['serre', 'sol-serre', 260, '#c9d6bf'] };
export const chargeLieux = () => Promise.all(Object.entries(SOLS).map(([k, [a, b]]) => Promise.all([texture(`decors/${a}.webp`), texture(`decors/${b}.webp`, true)]).then(([atlas, sol]) => { LIEUX[k] = { atlas, sol }; }).catch(e => console.warn('décor absent', k, e.message))));

class Maille {
  constructor() { this.p = []; this.u = []; this.c = []; this.n = []; }
  // Quadrilatère a, b, c, d (sens direct vu de face) ; teintes du bas et du haut ; uv = [u0, v0, u1, v1] dans la texture ; n : une normale, ou une par coin pour un arrondi
  quad(a, b, c, d, n, bas, haut, uv = [.502, .002, .502, .002]) {
    const [s, t, e, f] = uv; for (const [p, u, v, k, i] of [[a, s, t, bas, 0], [b, e, t, bas, 1], [c, e, f, haut, 2], [a, s, t, bas, 0], [c, e, f, haut, 2], [d, s, f, haut, 3]]) { this.p.push(...p); this.n.push(...(n[0].length ? n[i] : n)); this.u.push(u, v); this.c.push(k.r, k.g, k.b); }
  }
  build(mat) { const g = new T.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['color', this.c, 3]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n)); return new T.Mesh(g, mat); }
}
const col = (c, k = 1) => new T.Color(c).multiplyScalar(k);
// Boîte posée à la hauteur y ; sans `mur`, elle est unie. Le bas des murs est assombri : ombre de contact gratuite.
function boite(m, w, h, d, x, y, z, c, { mur: M, toit, ry = 0, ao = .55 } = {}) {
  const mur = typeof M === 'string' ? MUR[M] : M, C = Math.cos(ry), S = Math.sin(ry), P = (a, b, e) => [x + a * C + e * S, y + b, z - a * S + e * C], N = (a, e) => [a * C + e * S, 0, -a * S + e * C], haut = col(c), bas = col(c, ao), W = w / 2, D = d / 2;
  for (const [l, at, n] of [[w, t => [t - W, D], N(0, 1)], [d, t => [W, D - t], N(1, 0)], [w, t => [W - t, -D], N(0, -1)], [d, t => [-W, t - D], N(-1, 0)]]) {
    if (!mur) { const [a, e] = at(0), [b, f] = at(l); m.quad(P(a, 0, e), P(b, 0, f), P(b, h, f), P(a, h, e), n, bas, haut); continue; }
    const [u0, v0, u1, v1] = mur.uv, nx = Math.max(1, Math.round(l / mur.w)), ny = Math.ceil(h / mur.h), pas = l / nx, q = mur.w > 900 ? 1 : l < mur.w ? Math.max(.25, Math.round(l / mur.w * 4) / 4) : 1;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const y0 = j * mur.h, y1 = Math.min(h, y0 + mur.h), [a, e] = at(i * pas), [b, f] = at((i + 1) * pas), k = v => haut.clone().multiplyScalar(ao + (1 - ao) * Math.min(1, v / 70)); m.quad(P(a, y0, e), P(b, y0, f), P(b, y1, f), P(a, y1, e), n, k(y0 + y), k(y1 + y), [u0, v0, u0 + (u1 - u0) * q, v0 + (v1 - v0) * (mur.w > 900 ? 1 : (y1 - y0) / mur.h)]); }
  }
  const dessus = mur?.teinte ? col(mur.teinte) : haut; m.quad(P(-W, h, D), P(W, h, D), P(W, h, -D), P(-W, h, -D), [0, 1, 0], dessus, dessus, toit ? [.506, .006, .994, .494] : undefined);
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
function noeud(m, sol, s, R) {
  const jaune = '#d2a63c', blanc = '#c9ccca', trottoir = '#8f908c', murs = ['beton', 'verre', 'brique'], tons = { beton: ['#e8e6e0', '#d2d0c8', '#c3c8c8'], verre: ['#dfe9f2', '#c5d2dd'], brique: ['#eadccd', '#d8c6b4'] };
  const tour = (w, h, d, x, z) => { const k = murs[R() * 3 | 0], t = tons[k]; immeuble(m, w, h, d, x, z, k, t[R() * t.length | 0], R); };
  // Chaussée du carrefour : voies, passages piétons, bouches d'égout
  for (const z of [212, 428]) for (let x = 20; x < 1190; x += 46) if (!s.obs.some(o => Math.hypot(o.x - x, o.y - z) < o.r + 24)) plat(sol, 24, 2.2, x, z, blanc);
  for (const z of [317, 323]) for (let x = 40; x < 1180; x += 40) if (!s.obs.some(o => Math.hypot(o.x - x, o.y - z) < o.r + 34)) plat(sol, 40, 1.6, x, z, jaune);
  for (const x of [170, 1030]) for (let z = 40; z < 620; z += 16) plat(sol, 40, 8, x, z, blanc);
  for (let i = 0; i < 14; i++) plat(sol, 7, 7, 60 + R() * 1080, 40 + R() * 560, '#2b2e31'); for (let i = 0; i < 16; i++) plat(sol, 30 + R() * 80, 14 + R() * 26, 60 + R() * 1080, 40 + R() * 560, '#474b50', .4);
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
}
const pris = (s, x, z, k = 24) => s.obs.some(o => Math.hypot(o.x - x, o.y - z) < o.r + k);
// Pile de conteneurs : n de large, p en profondeur, h couches
function pile(m, x, z, n, p, h, R, ry = 0) { const C = Math.cos(ry), S = Math.sin(ry); for (let i = 0; i < n; i++) for (let j = 0; j < p; j++) { const e = Math.max(1, h - (R() * 1.6 | 0)); for (let k = 0; k < e; k++) { const a = (i - (n - 1) / 2) * 16, b = (j - (p - 1) / 2) * 52; boite(m, 14.6, 15, 49, x + a * C + b * S, k * 15.2, z - a * S + b * C, '#fff', { mur: BAC[R() * 4 | 0], ry, ao: .75 }); } } }
function camion(m, x, z, ry, R) { const C = Math.cos(ry), S = Math.sin(ry); boite(m, 15, 15, 13, x + 23 * C, 2, z - 23 * S, ['#c9c5ba', '#a8452f', '#3c5a77'][R() * 3 | 0], { ry }); boite(m, 4, 5, 13.4, x + 29 * C, 10, z - 29 * S, '#1c2329', { ry, ao: 1 }); boite(m, 44, 14, 13.5, x - 8 * C, 4, z + 8 * S, '#fff', { mur: BAC[R() * 4 | 0], ry, ao: .8 }); }
function portique(m, x, z) {
  const j = '#c98f2d'; for (const a of [-52, 52]) for (const b of [-44, 44]) { boite(m, 9, 168, 9, x + a, 0, z + b, j); boite(m, 16, 7, 14, x + a, 0, z + b, '#3b4146'); }
  for (const b of [-44, 44]) { boite(m, 104, 8, 8, x, 78, z + b, j, { ao: .8 }); boite(m, 112, 9, 9, x, 165, z + b, j, { ao: .8 }); } for (const a of [-14, 14]) boite(m, 6, 12, 330, x + a, 174, z - 60, j, { ao: .85 });
  boite(m, 40, 20, 40, x, 184, z + 46, '#d8d5cb'); boite(m, 24, 14, 20, x, 158, z - 110, '#2c3338', { ao: .8 }); boite(m, 1.5, 90, 1.5, x - 8, 70, z - 110, '#23282b'); boite(m, 1.5, 90, 1.5, x + 8, 70, z - 110, '#23282b'); boite(m, 15, 15, 49, x, 55, z - 110, '#fff', { mur: BAC[1], ao: .9 });
}
function navire(m, x, z, l, R) { // coque, pont chargé et passerelle éclairée
  boite(m, l, 78, 96, x, -6, z, '#e9e6e2', { mur: 'navire', ao: .5 }); for (const c of [-1, 1]) boite(m, 40, 84, 60, x + c * (l / 2 + 14), -6, z, '#b9b4b0', { mur: 'navire', ao: .5 }); for (let i = 0; i < l / 70 - 2; i++) for (let k = 0; k < 5; k++) { const e = 2 + R() * 3 | 0; for (let n = 0; n < e; n++) boite(m, 49, 15, 15, x - l / 2 + 60 + i * 56, 73 + n * 15.2, z - 34 + k * 17, '#fff', { mur: BAC[R() * 4 | 0], ao: .8 }); }
  boite(m, 46, 96, 84, x + l / 2 - 40, 72, z, '#dedcd4', { ao: .8 }); boite(m, 47, 7, 78, x + l / 2 - 40, 146, z, '#ffdf9a', { ao: 1 }); boite(m, 20, 34, 24, x + l / 2 - 34, 168, z, '#9c3b2e');
}
function quai(m, sol, s, R) {
  // Rails des portiques, allées peintes, plaques et flaques
  for (const z of [22, 30, 606, 614]) plat(sol, 2600, 2, 600, z, '#4b4f52'); for (const x of [150, 1050]) for (let z = 60; z < 590; z += 30) plat(sol, 3, 18, x, z, '#d0a83c'); for (let i = 0; i < 9; i++) { const x = 60 + R() * 1080, z = 60 + R() * 520; plat(sol, 40 + R() * 90, 12 + R() * 30, x, z, i % 2 ? '#8f8d86' : '#85847e', .4 + i * .008); }
  for (const x of [320, 600, 880]) for (const c of [-1, 1]) if (!pris(s, x, 320 + c * 225, 40)) for (let i = 0; i < 5; i++) plat(sol, 5, 40, x - 24 + i * 12, 320 + c * 225, '#d0a83c');
  s.obs.forEach(o => { const n = Math.max(2, Math.round(o.r * 1.42 / 16)), gros = o.r > 50; pile(m, o.x, o.y, n, gros ? 2 : 1, gros ? 4 : 3, () => R() * .7); });
  // Bassin, bordure et navires à quai
  plat(sol, 4200, 1500, 600, -860, '#2c4650', .6); boite(m, 4200, 5, 14, 600, 0, -108, '#c4b27a', { ao: .7 }); for (let i = 0; i < 90; i++) plat(sol, 40 + R() * 120, 2, -900 + R() * 3000, -140 - R() * 700, '#48666f', .8);
  for (let x = -300; x < 1500; x += 90) boite(m, 7, 9, 7, x, 5, -100, '#33383b'); navire(m, 180, -210, 620, R); navire(m, 1130, -220, 700, R); navire(m, 700, -560, 760, R); portique(m, 70, -40); portique(m, 660, -40); portique(m, 1190, -40);
  // Entrepôts, parcs à conteneurs et camions
  for (const c of [-1, 1]) { for (let i = 0; i < 4; i++) { const z = -10 + i * 200, x = 600 + c * 800; boite(m, 190, 110 + R() * 30, 180, x, 0, z + 90, i % 2 ? '#e8e4dc' : '#c9d3d8', { mur: 'entrepot', toit: 1 }); } for (let i = 0; i < 6; i++) pile(m, 600 + c * 656, 40 + i * 112, 3, 1, 3, R); for (let i = 0; i < 4; i++) boite(m, 240, 160 + R() * 70, 170, 600 + c * 1040, 0, i * 210, '#cfd0cb', { mur: 'entrepot', toit: 1 }); }
  for (let i = 0; i < 9; i++) { if (R() > .25) camion(m, -20 + i * 150, 672, Math.PI, R); if (R() > .4) voiture(m, 40 + i * 140, -72, 0, R); } for (let i = 0; i < 7; i++) boite(m, 190, 52 + R() * 14, 110, -90 + i * 230, 0, 800, i % 2 ? '#d5d8d6' : '#e0d6c8', { mur: 'entrepot', toit: 1 });
  for (let x = -40; x < 1260; x += 185) lampadaire(m, x, 650, -1);
}
function benne(m, x, z, ry) { const C = Math.cos(ry), S = Math.sin(ry), j = '#c08a24'; boite(m, 46, 9, 26, x, 7, z, '#3a3a38', { ry }); boite(m, 36, 17, 30, x - 8 * C, 15, z + 8 * S, j, { ry }); boite(m, 14, 13, 16, x + 17 * C, 15, z - 17 * S, j, { ry }); boite(m, 4, 6, 14, x + 23 * C, 20, z - 23 * S, '#1c2329', { ry, ao: 1 }); for (const a of [-14, 15]) for (const b of [-13, 13]) boite(m, 14, 14, 6, x + a * C + b * S, 0, z - a * S + b * C, '#1d1e1e', { ry, ao: .8 }); }
function fosse(m, sol, s, R) {
  for (let i = 0; i < 60; i++) { const x = R() * 1200, z = R() * 640, a = 4 + R() * 8; if (!pris(s, x, z, 10)) boite(m, a, a * .5, a * .8, x, 0, z, '#8a6a48', { ry: R() * 3, ao: .7 }); }
  // Obstacles : balles de ferraille compressée, posées de travers
  s.obs.forEach(o => { const a = o.r * 1.38; for (let k = 0; k < 2; k++) boite(m, a * (1 - k * .16), 25, a * (1 - k * .16), o.x, k * 25, o.y, k ? '#efe9e0' : '#d9d2c8', { mur: { ...MUR.ferraille, w: a, h: a * .8 }, ry: o.x + k * .35, ao: .65 }); for (let k = 0; k < 4; k++) boite(m, 24, 4.6, 10.5, o.x + (R() - .5) * a * .5, 50 + k * 1.5, o.y + (R() - .5) * a * .5, TOLE[k], { ry: R() * 3 }); });
  // Gradins de la mine, sur quatre côtés, plus bas devant
  const roche = ['#f0e2cc', '#dfcfb6', '#cfbd9f', '#bca98d']; for (let k = 0; k < 4; k++) { const h = 62 + k * 74; boite(m, 3600, h, 150, 600, 0, -170 - k * 140, roche[k], { mur: 'falaise', ao: .6 }); for (const c of [-1, 1]) boite(m, 150, h, 1700, 600 + c * (745 + k * 140), 0, 420, roche[k], { mur: 'falaise', ao: .6 }); } boite(m, 3000, 48, 150, 600, 0, 800, roche[0], { mur: 'falaise', ao: .6 }); boite(m, 3400, 118, 180, 600, 0, 970, roche[1], { mur: 'falaise', ao: .6 });
  for (let i = 0; i < 90; i++) { const l = i % 3, a = 8 + R() * 17, c = R() > .5 ? 1 : -1; if (i % 2) boite(m, a, a * .7, a, -300 + R() * 1800, 0, -66 - R() * 24, roche[i % 4], { mur: { ...MUR.falaise, w: a * 2, h: a * 2 }, ry: R() * 3 }); else boite(m, a, a * .7, a, 600 + c * (640 + R() * 22), 0, R() * 680, roche[i % 4], { mur: { ...MUR.falaise, w: a * 2, h: a * 2 }, ry: R() * 3 }); }
  // Usine de tri sur le premier gradin, tas de ferraille, engins
  for (const x of [250, 420, 590]) boite(m, 160, 150, 90, x, 62, -190, '#e9e6df', { mur: 'usine', ao: .85 }); for (const [x, w] of [[850, 180], [1040, 130], [80, 120]]) boite(m, w, 84, 90, x, 62, -180, '#e4ddd2', { mur: 'ferraille', ao: .8 }); boite(m, 12, 210, 12, 960, 62, -150, '#c08a24'); boite(m, 220, 10, 12, 890, 262, -150, '#c08a24', { ao: .9 }); boite(m, 1.5, 100, 1.5, 800, 162, -150, '#23282b'); boite(m, 26, 8, 26, 800, 156, -150, '#6d2f27');
  for (const [x, z, a] of [[-50, 90, 1.57], [-50, 480, 1.57], [1250, 200, -1.57], [1250, 560, -1.57], [340, -42, 0], [760, -42, 3.14], [240, 690, 0], [900, 690, 3.14]]) benne(m, x, z, a); for (let i = 0; i < 9; i++) { benne(m, -400 + i * 230, -140 - (i % 3) * 140 - 20, 0); } for (let x = 20; x < 1260; x += 230) lampadaire(m, x, 668, -1);
}
function anneau(m, sol, s, R) {
  const [w, h] = AIRE.anneau; // plateforme d'amarrage suspendue dans le vide
  boite(m, w, 60, h, 600, -61, 325, '#c9ced6', { mur: 'machinerie', ao: .8 }); for (const x of [150, 1050]) for (let i = 0; i < 16; i++) plat(sol, 30, 9, x, 50 + i * 36, i % 2 ? '#d58a35' : '#3a4048');
  for (const z of [165, 475]) for (let x = 30; x < 1190; x += 44) if (!pris(s, x, z)) plat(sol, 22, 2.4, x, z, '#e9edf2');
  s.obs.forEach(o => { const a = o.r * 1.45, gros = o.r > 50, k = gros ? 60 : 46; boite(m, a, k, a, o.x, 0, o.y, '#f2f1ec', { mur: { ...MUR[gros ? 'reservoir' : 'paroi'], w: gros ? a : a * 1.2, h: gros ? k : 70 }, ao: .6 }); boite(m, a * .8, 5, a * .8, o.x, k, o.y, '#8b939d', { ao: .9 }); boite(m, a * .4, 8, a * .3, o.x + a * .1, k + 5, o.y, '#d9dce0'); boite(m, 1.6, 26, 1.6, o.x - a * .3, k + 5, o.y - a * .3, '#59616b'); boite(m, 3.5, 3, 3.5, o.x - a * .3, k + 31, o.y - a * .3, '#ff6a3c', { ao: 1 }); });
  // Garde-corps, balises et navettes
  for (const z of [-84, 734]) for (let x = -140; x < 1350; x += 62) { boite(m, 3, 13, 3, x, 0, z, '#d9dce0'); boite(m, 62, 2, 2, x + 31, 12, z, '#d9dce0', { ao: 1 }); } for (let i = 0; i < 16; i++) { const x = -90 + i * 92; if (R() > .35) voiture(m, x, -46, 0, R); if (R() > .5) voiture(m, x, 690, 3.14, R); }
  for (const x of [-95, 1295]) for (let i = 0; i < 4; i++) { boite(m, 74, 60 + R() * 60, 96, x, 0, 60 + i * 175, '#eceef0', { mur: i % 2 ? 'paroi' : 'reservoir', ao: .6 }); lampadaire(m, x + (x < 0 ? 46 : -46), 140 + i * 175, 0); }
  // L'anneau de la station, en arc derrière la plateforme, avec sa brèche
  for (let i = -16; i <= 16; i++) { if (i === 5 || i === 6) continue; const a = i * .085, r = 1500, x = 600 + Math.sin(a) * r, z = 1150 - Math.cos(a) * r, e = 190 + ((i * 53 + 900) % 90); boite(m, 134, e, 120, x, -60, z, i % 3 ? '#e6e9ee' : '#c6ccd6', { mur: 'paroi', ao: .8, ry: -a }); boite(m, 136, 16, 132, x, e - 60, z, '#c4702f', { ry: -a, ao: .9 }); if (i % 4 === 0) { boite(m, 5, 150, 5, x, e - 44, z, '#c9ced6', { ry: -a }); for (const c of [-1, 1]) boite(m, 118, 62, 2, x + c * 66 * Math.cos(a), e + 24, z + c * 66 * Math.sin(a), '#263f78', { ry: -a, ao: .8 }); } }
  for (let i = 0; i < 40; i++) { const c = R() > .5 ? 1 : -1; boite(m, 14 + R() * 50, 10 + R() * 26, 14 + R() * 40, 600 + c * (950 + R() * 500), -80 + R() * 260, -200 + R() * 900, '#aeb5bf', { mur: 'machinerie', ry: R() * 3, ao: .8 }); }
}
// Boule un peu irrégulière : feuillage à facettes, ou congère aplatie et lissée
function boule(m, x, y, z, r, c, R, plate = 1, lisse = plate < .5) {
  const N = lisse ? 12 : 8, L = 4, haut = col(c, 1.12), bas = col(c, lisse ? .74 : .5), k = [...Array(L + 1)].map((_, j) => [...Array(N)].map(() => r * (j === 0 || j === L ? 1 : .86 + R() * .26))), at = (i, j) => { const a = i / N * 6.283, b = -Math.PI / 2 + j / L * Math.PI, q = k[j][i % N]; return [x + Math.cos(a) * Math.cos(b) * q, y + Math.sin(b) * q * plate, z - Math.sin(a) * Math.cos(b) * q]; };
  for (let i = 0; i < N; i++) for (let j = 0; j < L; j++) { const a = (i + .5) / N * 6.283, b = -Math.PI / 2 + (j + .5) / L * Math.PI; m.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), lisse ? [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([p, q]) => { const e = p / N * 6.283, f = -Math.PI / 2 + q / L * Math.PI, v = [Math.cos(e) * Math.cos(f) * plate, Math.sin(f), -Math.sin(e) * Math.cos(f) * plate], l = Math.hypot(...v); return v.map(w => w / l); }) : [Math.cos(a) * Math.cos(b), Math.sin(b), -Math.sin(a) * Math.cos(b)], bas.clone().lerp(haut, j / L), bas.clone().lerp(haut, (j + 1) / L)); }
}
const FEUILLE = ['#4f7a3a', '#5f8a42', '#41683a', '#7a9448', '#3d6b4a'];
function arbre(m, x, z, h, R, y = 0) { const c = FEUILLE[R() * 5 | 0], r = h * .3; boite(m, h * .07, h * .6, h * .07, x, y, z, '#6b5138'); boule(m, x, y + h * .72, z, r, c, R); boule(m, x + r * .6, y + h * .58, z + r * .3, r * .72, c, R); boule(m, x - r * .55, y + h * .6, z - r * .35, r * .68, c, R); }
function glace(m, sol, s, R) {
  const neige = '#eef3f7', bleu = '#cfe0ec';
  // Obstacles : blocs de banquise dressés, coiffés de neige
  s.obs.forEach((o, i) => { const a = o.r * 1.42, h = [56, 50, 46, 52][i % 4]; boite(m, a, h, a, o.x, 0, o.y, '#e4f0f8', { mur: { ...MUR.glacier, w: a * 1.3, h: h * 1.2 }, ry: .2 + i * .5, ao: .7 }); boite(m, a * .62, h * .34, a * .62, o.x + a * .06, h, o.y, '#dcebf6', { mur: { ...MUR.glacier, w: a, h }, ry: i * .8, ao: .85 }); boule(m, o.x - a * .1, h, o.y + a * .1, a * .5, neige, R, .3); });
  for (const x of [170, 1030]) for (let z = 50; z < 610; z += 30) plat(sol, 4, 18, x, z, '#d8743a');
  // Bassin gelé, brise-glace pris dans la banquise, icebergs
  plat(sol, 4200, 1500, 600, -860, '#a9c6d8', .6); boite(m, 4200, 6, 14, 600, 0, -108, neige, { ao: .7 }); for (let i = 0; i < 46; i++) boite(m, 60 + R() * 150, 5 + R() * 6, 50 + R() * 90, -900 + R() * 3000, 0, -180 - R() * 560, i % 3 ? neige : bleu, { ry: R() * 3, ao: .75 });
  const coque = (x, z, l) => { boite(m, l, 84, 100, x, -6, z, '#eef0f2', { mur: 'gelee', ao: .55 }); for (const c of [-1, 1]) boite(m, 44, 92, 62, x + c * (l / 2 + 16), -6, z, '#d5dade', { mur: 'gelee', ao: .55 }); boite(m, 150, 74, 80, x + l * .2, 78, z, '#e6e4dd', { ao: .8 }); boite(m, 152, 9, 78, x + l * .2, 128, z, '#ffd890', { ao: 1 }); boite(m, 30, 46, 30, x + l * .14, 152, z, '#c8502f'); boite(m, 4, 90, 4, x + l * .27, 152, z, '#59616b'); for (let i = 0; i < 5; i++) boite(m, 34, 16 + R() * 14, 60, x - l * .42 + i * 48, 78, z, i % 2 ? '#c8502f' : '#dfe5ea', { ao: .8 }); };
  coque(260, -230, 620); coque(1080, -330, 700); for (let i = 0; i < 9; i++) { const x = -700 + i * 330 + R() * 80, a = 150 + R() * 140, h = 130 + R() * 190; boite(m, a, h, a * .8, x, -8, -640 - R() * 160, '#dcebf6', { mur: 'glacier', ry: R() * 2, ao: .7 }); boite(m, a * .6, h * .5, a * .5, x + 20, h - 8, -690, '#e9f3fa', { mur: 'glacier', ry: R() * 2, ao: .85 }); }
  // Raffinerie sur les côtés, réservoirs, congères devant
  for (const c of [-1, 1]) { for (let i = 0; i < 5; i++) { const z = -40 + i * 190, h = 110 + R() * 50, x = 600 + c * 800; boite(m, 180, h, 170, x, 0, z + 85, '#eceff1', { mur: 'raffinerie', ao: .6 }); boite(m, 184, 5, 174, x, h, z + 85, neige, { ao: .9 }); } for (let i = 0; i < 4; i++) { const z = 30 + i * 180; for (const [dy, r] of [[0, 34], [34, 34]]) boite(m, r * 1.7, 34, r * 1.7, 600 + c * 672, dy, z, '#dfe4e8', { ry: .4, ao: dy ? .9 : .6 }); boule(m, 600 + c * 672, 68, z, 30, neige, R, .3); } for (let i = 0; i < 3; i++) boite(m, 16, 260, 16, 600 + c * (740 + i * 60), 0, -30 + i * 260, '#c8502f', { ao: .7 }); }
  for (let i = 0; i < 20; i++) boule(m, -120 + i * 76, 0, 700 + R() * 30, 34 + R() * 30, neige, R, .42); for (let i = 0; i < 7; i++) { boite(m, 180, 48 + R() * 12, 100, -90 + i * 230, 0, 810, '#e6eaed', { mur: 'raffinerie' }); boite(m, 184, 5, 104, -90 + i * 230, 58, 810, neige, { ao: .9 }); }
  for (let i = 0; i < 7; i++) if (R() > .3) camion(m, 20 + i * 170, -66, 0, R); for (let x = 20; x < 1260; x += 200) lampadaire(m, x, 662, -1);
}
function serre(m, sol, s, R) {
  const [w, h] = AIRE.serre, blanc = '#e3e8e6'; boite(m, w, 60, h, 600, -61, 325, '#c9d2ce', { mur: 'cuve', ao: .8 });
  // Allées dallées dans la pelouse
  for (const z of [212, 428]) for (let x = 10; x < 1200; x += 34) if (!pris(s, x, z, 18)) plat(sol, 28, 26, x, z, x % 3 ? '#b9beb6' : '#aeb4ab', .5); for (const x of [170, 1030]) for (let z = 20; z < 630; z += 34) plat(sol, 26, 28, x, z, '#b4b9b0', .56);
  // Obstacles : bacs plantés
  s.obs.forEach(o => { const a = o.r * 1.42; boite(m, a, 26, a, o.x, 0, o.y, '#eef1ee', { mur: { ...MUR.cuve, w: a, h: 40 }, ao: .6 }); boite(m, a * .9, 2, a * .9, o.x, 25, o.y, '#5a4634', { ao: 1 }); const n = o.r > 30 ? 3 : 1; for (let i = 0; i < n; i++) arbre(m, o.x + (n > 1 ? Math.cos(i * 2.1) * a * .24 : 0), o.y + (n > 1 ? Math.sin(i * 2.1) * a * .24 : 0), 42 + R() * 10, R, 25); });
  // Verrière en arc derrière, travées de culture sur les côtés
  for (let i = -13; i <= 13; i++) { const a = i * .1, r = 1250, x = 600 + Math.sin(a) * r, z = 960 - Math.cos(a) * r, e = 260; boite(m, 126, e, 14, x, -60, z, '#f2f6f2', { mur: 'verriere', ry: -a, ao: .85 }); boite(m, 128, 12, 30, x, e - 60, z, blanc, { ry: -a, ao: .9 }); boite(m, 9, e + 80, 24, x + Math.cos(a) * 63, -60, z + Math.sin(a) * 63, blanc, { ry: -a, ao: .8 }); boite(m, 7, 7, 260, x + Math.cos(a) * 63 - Math.sin(a) * 110, e + 14, z + Math.sin(a) * 63 + Math.cos(a) * 110, blanc, { ry: -a, ao: .9 }); }
  for (const c of [-1, 1]) for (let i = 0; i < 5; i++) { const z = -10 + i * 160; boite(m, 60, 84, 120, 600 + c * 700, 0, z + 40, '#fff', { mur: 'hydro', ao: .7 }); boite(m, 64, 6, 126, 600 + c * 700, 84, z + 40, blanc, { ao: .9 }); if (i < 4) arbre(m, 600 + c * 662, z + 120, 60 + R() * 20, R); }
  for (let i = 0; i < 20; i++) arbre(m, -110 + i * 76 + R() * 20, -52 - R() * 34, 62 + R() * 44, R); for (let i = 0; i < 9; i++) boite(m, 130, 24, 34, -80 + i * 170, 0, 712, '#fff', { mur: { ...MUR.hydro, h: 60 }, ao: .7 }); for (let i = 0; i < 34; i++) { const x = R() * 1200, z = R() < .5 ? -14 - R() * 16 : 660 + R() * 20; boule(m, x, 2, z, 7 + R() * 8, FEUILLE[R() * 5 | 0], R, .8); }
  for (let x = -60; x < 1300; x += 180) lampadaire(m, x, 690, -1);
}
const AIRE = { anneau: [1500, 860], serre: [1560, 900] }, PLAN = { noeud, quai, fosse, anneau, glace, serre };
export function lieu(kind, s, R, ombre) {
  const m = new Maille(), sol = new Maille(), g = new T.Group(), lueur = kind === 'noeud' || kind === 'glace'; PLAN[kind](m, sol, s, R);
  // Limite de jeu peinte au sol
  for (const [x, z, w, d] of [[600, -4, 1212, 4], [600, 644, 1212, 4], [-4, 320, 4, 648], [1204, 320, 4, 648]]) plat(sol, w, d, x, z, '#efe7d0', .9);
  // Fenêtres allumées : les points jaunes et clairs de la texture brillent d'eux-mêmes
  const mat = new T.MeshLambertMaterial({ map: LIEUX[kind].atlas, vertexColors: true }); mat.userData.own = true;
  if (lueur) { mat.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <emissivemap_fragment>', '#ifdef USE_MAP\nvec3 vu = texture2D(map, vMapUv).rgb;\ntotalEmissiveRadiance += vu * smoothstep(.12, .3, vu.r - vu.b) * smoothstep(.08, .2, vu.g - vu.b);\n#endif'); }; mat.customProgramCacheKey = () => 'lueur'; }
  const murs = m.build(mat), o = new T.Mesh(murs.geometry, ombre); o.renderOrder = -1; o.frustumCulled = false; g.add(murs, sol.build(mat), o); return g;
}
export function terrain(kind) { // sol répété ; renvoie aussi son étendue, pour les ombres
  const [, , pas, color] = SOLS[kind], [w, h] = AIRE[kind] || [5200, 4000], t = LIEUX[kind].sol.clone(); t.repeat.set(w / pas, h / pas); t.needsUpdate = true;
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({ map: t, color })); m.material.userData.own = true; m.rotation.x = -Math.PI / 2; m.position.set(600, 0, AIRE[kind] ? 325 : 320); return { m, aire: [600, m.position.z, w / 2, h / 2] };
}

// Hangar de l'accueil : une salle, trois postes d'entretien, tout en un seul dessin (la même texture que le port)
export const CAISSE = {}; // panneau, intérieur et couvercle de la caisse du tirage
export const chargeCaisse = () => Promise.all(['panneau', 'interieur', 'couvercle'].map(n => texture(`decors/caisse-${n}.webp`).then(t => { CAISSE[n] = t; }).catch(e => console.warn('caisse', n, e.message))));
// vide : la même salle sans poste central, pour l'ouverture des caisses
export function hangar(R, vide) {
  const m = new Maille(), g = new T.Group(), jaune = '#d0a02e', acier = '#59616a', sombre = '#343a41', beton = '#8b8d8c';
  boite(m, 900, 300, 20, 0, 0, -170, '#a9b0b6', { mur: { ...MUR.entrepot, w: 225, h: 150 }, ao: .45 }); for (const c of [-1, 1]) boite(m, 20, 300, 620, c * 330, 0, 130, '#8f979e', { mur: { ...MUR.entrepot, w: 225, h: 150 }, ao: .4 });
  for (const x of [-220, -73, 73, 220]) boite(m, 13, 300, 16, x, 0, -152, sombre, { ao: .6 }); boite(m, 660, 9, 14, 0, 206, -150, sombre, { ao: .8 });
  // Pont roulant et rampes de lumière
  for (const z of [-60, 60]) boite(m, 660, 12, 9, 0, 232 + (vide ? 60 : 0), z, jaune, { ao: .7 }); if (!vide) { boite(m, 34, 16, 134, 60, 238, 0, sombre); boite(m, 1.4, 44, 1.4, 60, 190, 6, '#1f2428'); boite(m, 9, 8, 9, 60, 184, 6, jaune); }
  for (const x of vide ? [-170, 170] : [-105, 0, 105]) {
    // Portique d'entretien : deux mâts, passerelles, garde-corps et projecteurs
    for (const c of [-1, 1]) { boite(m, 7, 138, 9, x + c * 45, 0, -66, acier, { ao: .5 }); boite(m, 11, 6, 15, x + c * 45, 0, -66, jaune); boite(m, 5, 9, 4, x + c * 45, 126, -60, '#fff2cf', { ao: 1 }); boite(m, 3, 30, 1, x + c * 45, 40, -61, '#ffe2a0', { ao: 1 }); }
    for (const y of [48, 96]) { boite(m, 98, 3, 26, x, y, -74, sombre, { ao: .8 }); boite(m, 98, 1.6, 1.6, x, y + 11, -62, jaune, { ao: 1 }); for (let i = -4; i <= 4; i++) boite(m, 1, 11, 1, x + i * 12, y, -62, jaune, { ao: .8 }); }
    boite(m, 98, 7, 12, x, 136, -70, acier); plat(m, 82, 2.5, x, 48, jaune, .6); plat(m, 82, 2.5, x, -40, jaune, .6); for (const c of [-1, 1]) plat(m, 2.5, 90, x + c * 41, 4, jaune, .6);
    for (let i = 0; i < 7; i++) plat(m, 6, 3, x - 36 + i * 12, 54, i % 2 ? '#24282b' : jaune, .7);
  }
  if (vide) { for (const c of [-1, 1]) { plat(m, 190, 4, 0, c * 88, jaune, .6); plat(m, 4, 180, c * 95, 0, jaune, .6); for (let i = 0; i < 14; i++) plat(m, 8, 5, -91 + i * 14, c * 97, i % 2 ? '#24282b' : jaune, .7); } }
  // Caisses, conteneurs, camion et voiture : l'échelle se lit d'un coup d'œil
  pile(m, -235, -96, 3, 1, 3, R); pile(m, 238, -92, 3, 1, 2, R); pile(m, 268, 30, 2, 1, 2, R); camion(m, -226, 42, -.5, R); voiture(m, 205, 78, .5, R); voiture(m, -178, 92, 2.6, R);
  for (let i = 0; i < 14; i++) { const c = i % 2 ? 1 : -1, a = 6 + R() * 6; boite(m, a, a * .8, a, c * (166 + R() * 34), 0, -20 + R() * 60, [beton, jaune, '#6d4336', '#47606f'][i % 4], { ry: R() * 3, ao: .6 }); }
  const mat = new T.MeshLambertMaterial({ map: LIEUX.quai.atlas, vertexColors: true }); mat.userData.own = true;
  // `drop` libère les textures propres aux scènes : celle du port est partagée, on la copie
  mat.map = mat.map.clone(); g.add(m.build(mat)); const t = LIEUX.quai.sol.clone(); t.repeat.set(3, 3); t.needsUpdate = true; const f = new T.Mesh(new T.PlaneGeometry(900, 900), new T.MeshLambertMaterial({ map: t, color: '#8d9296' })); f.material.userData.own = true; f.rotation.x = -Math.PI / 2; f.position.z = 200; g.add(f); return g;
}
