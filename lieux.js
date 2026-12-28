// Décors à l'échelle d'une machine de 20 m (1 unité = 18 cm) : ville, port, mine et station.
// Chaque lieu tient dans deux textures (façades, sol) et trois dessins : volumes, leur ombre, marquages au sol.
import * as T from './vendor/three.module.js';
const ETAGE = 17.5, TUILE = 8 * ETAGE; // une façade de la ville = 8 étages
// Case de la texture (colonne, ligne) et taille d'un motif dans le jeu
const mur = (c, l, w = TUILE, h = w) => ({ uv: [c * .5 + .004, (1 - l) * .5 + .004, c * .5 + .496, (1 - l) * .5 + .496], w, h });
const MUR = { beton: mur(0, 0), verre: mur(1, 0), brique: mur(0, 1), entrepot: mur(1, 0, 230, 150), navire: mur(0, 1, 300, 110), falaise: { ...mur(0, 0, 150, 120), teinte: '#8d7458' }, ferraille: { ...mur(1, 0, 190, 150), teinte: '#6a635b' }, usine: { ...mur(0, 1, 170, 150), teinte: '#83857f' }, paroi: mur(0, 0, 150), reservoir: mur(1, 0, 130, 110), machinerie: mur(0, 1, 160) };
const BAC = [[0, 0, '#8f4036'], [1, 0, '#35567f'], [0, 1, '#7d4a38'], [1, 1, '#8b807a']].map(([c, l, teinte]) => ({ uv: [c * .25 + .006, .75 - l * .25 + .004, c * .25 + .244, .996 - l * .25], w: 1e3, h: 1e3, teinte })); // un conteneur par quart
export const texture = (src, repete) => new T.TextureLoader().loadAsync(src).then(t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (repete) t.wrapS = t.wrapT = T.RepeatWrapping; return t; });
export const LIEUX = {};
const SOLS = { noeud: ['ville', 'asphalte', 260, '#dfe5ee'], quai: ['quai', 'sol-quai', 300, '#cfd2d4'], fosse: ['fosse', 'sol-fosse', 420, '#e6e2dc'], anneau: ['anneau', 'sol-anneau', 330, '#d5dae2'] };
export const chargeLieux = () => Promise.all(Object.entries(SOLS).map(([k, [a, b]]) => Promise.all([texture(`decors/${a}.webp`), texture(`decors/${b}.webp`, true)]).then(([atlas, sol]) => { LIEUX[k] = { atlas, sol }; }).catch(e => console.warn('décor absent', k, e.message))));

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
const AIRE = { anneau: [1500, 860] }, PLAN = { noeud, quai, fosse, anneau };
export function lieu(kind, s, R, ombre) {
  const m = new Maille(), sol = new Maille(), g = new T.Group(), lueur = kind === 'noeud'; PLAN[kind](m, sol, s, R);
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

// Objets des missions : camion du convoi et capsule de ravitaillement, dessinés avec la texture du port
const matiere = () => { const m = new T.MeshLambertMaterial({ map: LIEUX.quai.atlas.clone(), vertexColors: true }); m.userData.own = true; return m; };
export function convoi() {
  const m = new Maille(), sable = '#c8b489', nuit = '#2b3035', orange = '#c8742c';
  boite(m, 104, 7, 34, 0, 10, 0, nuit, { ao: .8 }); for (let i = 0; i < 6; i++) for (const c of [-1, 1]) boite(m, 13, 13, 7, -44 + i * 17.5, 0, c * 15, '#17191b', { ao: .7 });
  boite(m, 22, 22, 32, 41, 16, 0, sable); boite(m, 5, 9, 27, 52, 25, 0, '#1c2a33', { ao: 1 }); boite(m, 24, 4, 33, 41, 38, 0, orange, { ao: .9 }); boite(m, 8, 7, 34, 54, 12, 0, orange); for (const c of [-1, 1]) boite(m, 1, 4, 6, 58.4, 17, c * 11, '#fff0c4', { ao: 1 });
  for (let i = 0; i < 2; i++) boite(m, 33, 27, 31, -34 + i * 35, 17, 0, '#fff', { mur: BAC[i ? 0 : 3], ao: .75 }); boite(m, 4, 12, 4, 30, 42, -10, nuit); boite(m, 7, 4, 7, 30, 54, -10, '#ff8a2e', { ao: 1 });
  return m.build(matiere());
}
export function capsule() {
  const m = new Maille(), blanc = '#d9dbd6'; boite(m, 26, 24, 26, 0, 7, 0, blanc, { ao: .6 }); boite(m, 27, 5, 27, 0, 16, 0, '#c8742c', { ao: .9 }); for (const a of [-1, 1]) for (const b of [-1, 1]) boite(m, 5, 9, 5, a * 14, 0, b * 14, '#2f353a');
  for (const c of [-1, 1]) { boite(m, 13, 8, .8, 0, 9, c * 13.4, '#8dffb0', { ao: 1 }); boite(m, .8, 8, 13, c * 13.4, 9, 0, '#8dffb0', { ao: 1 }); } boite(m, 12, 5, 12, 0, 31, 0, '#3b4248'); return m.build(matiere());
}
