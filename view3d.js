// Vue 3D : machines, terrain et effets (modèles originaux).
import * as T from './vendor/three.module.js';
import { Lieu3D } from './lieux3d.js';
import { Effets } from './effets.js';
import { lieu, terrain, hangar, chargeLieux, LIEUX, CAISSE, chargeCaisse } from './lieux.js';
const TEAM = ['#f0b429', '#c2478a'];
const ramp = new T.DataTexture(new Uint8Array([95, 175, 255]), 3, 1, T.RedFormat); ramp.needsUpdate = true;
const V = (x, y, z) => new T.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// --- Modèles externes : un maillage unique par machine, animé par un squelette de 12 os ---
// Deux finesses par machine : « -b », légère, pour le combat vu de haut ; la complète pour les cartes et la caisse.
// Les os passent en simples uniformes : la texture d'os de three.js serait renvoyée à chaque image et pour chaque
// machine au milieu du dessin, ce qui coûte cher aux puces graphiques d'iPad. Deux os au plus par sommet.
T.ShaderChunk.skinning_pars_vertex = '#ifdef USE_SKINNING\nuniform mat4 bindMatrix[12];\nuniform mat4 bindMatrixInverse;\n#endif';
T.ShaderChunk.skinbase_vertex = '#ifdef USE_SKINNING\nmat4 os = bindMatrixInverse * (bindMatrix[int(skinIndex.x)] * skinWeight.x + bindMatrix[int(skinIndex.y)] * skinWeight.y);\n#endif';
T.ShaderChunk.skinnormal_vertex = '#ifdef USE_SKINNING\nobjectNormal = mat3(os) * objectNormal;\n#endif';
T.ShaderChunk.skinning_vertex = '#ifdef USE_SKINNING\ntransformed = (os * vec4(transformed, 1.)).xyz;\n#endif';
const PARENT = [-1, 0, 0, 2, 0, 4, 0, 6, 7, 0, 9, 10], MODEL = {};
async function model(id) {
  const src = 'modeles/' + id, h = id.endsWith('-h'), [b, t, rl, mt] = await Promise.all([fetch(src + '.bin').then(r => { if (!r.ok) throw Error(id); return r.arrayBuffer(); }), new T.TextureLoader().loadAsync(src + '.webp'), new T.TextureLoader().loadAsync(src + '-n.webp'), h && new T.TextureLoader().loadAsync(src + '-m.webp')]);
  const [n, na, k, sn, sk, canon] = new Uint32Array(b, 0, 6); let o = 24; const take = (A, c) => { const a = new A(b, o, c); o += c * A.BYTES_PER_ELEMENT; return a; };
  const J = take(Float32Array, 36), hand = take(Float32Array, 3), pos = take(Int16Array, n * 3), uv = take(Int16Array, n * 2), sp = take(Int16Array, sn * 3), idx = take(Uint16Array, k), si = take(Uint16Array, sk), nor = take(Int8Array, n * 3), os = take(Uint8Array, n * 2), w = take(Uint8Array, n), so = take(Uint8Array, sn * 2), sw = take(Uint8Array, sn);
  // Attributs alignés sur 4 octets : exigé par certains pilotes graphiques, plus rapide partout
  const pad = (A, src, c, fill = 0) => { const a = new A(src.length / c * 4).fill(fill); for (let i = 0, m = src.length / c; i < m; i++) for (let j = 0; j < c; j++) a[i * 4 + j] = src[i * c + j]; return a; };
  const geo = (p, x, b2, wt) => { const g = new T.BufferGeometry(), c = wt.length, W = new Uint8Array(c * 4); for (let q = 0; q < c; q++) { W[q * 4] = 255 - wt[q]; W[q * 4 + 1] = wt[q]; } g.setAttribute('position', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(pad(Int16Array, p, 3), 4), 3, 0, true)); g.setIndex(new T.BufferAttribute(x, 1)); g.setAttribute('skinIndex', new T.BufferAttribute(pad(Uint8Array, b2, 2), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(W, 4, true)); g.userData.keep = true; return g; };
  const g = geo(pos, idx, os, w), s = geo(sp, si, so, sw), col = new Uint8Array(n * 4).fill(255, 0, na * 4);
  g.setAttribute('normal', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(pad(Int8Array, nor, 3), 4), 3, 0, true)); g.setAttribute('uv', new T.BufferAttribute(uv, 2, true)); g.setAttribute('color', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(col, 4), 3, 0, true));
  t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  rl.flipY = false; rl.anisotropy = 4;
  if (mt) mt.flipY = false;
  MODEL[id] = { rl, mt, g, s, t, J, hand, canon, mats: {} };
}
// Les zones d'équipe (rangées dans l'alpha de la texture) prennent la couleur de l'équipe ; la suie gagne avec les dégâts (usure de 0 à 1).
// Une matière par machine en combat (qui), mais un seul programme graphique pour toutes.
function skin(q, tint, qui = '', teinte = 0, livree = [0, '#fff']) {
  return q.mats[tint + qui + '/' + teinte + livree] ??= (() => { const m = new T.MeshLambertMaterial({ map: q.t, normalMap: q.rl, vertexColors: true }), u = { value: new T.Color(tint) }, us = m.userData.usure = { value: 0 }; m.onBeforeCompile = s => { s.uniforms.equipe = u; s.uniforms.usure = us; s.uniforms.teinte = { value: teinte }; s.uniforms.motif = { value: livree[0] }; s.uniforms.accent = { value: new T.Color(livree[1]) }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 equipe;\nuniform float usure;\nuniform float teinte;\nuniform float motif;\nuniform vec3 accent;\nvarying vec3 vP;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = min(vec3(1.), diffuseColor.rgb * 1.35 + .012);float vif = max(diffuseColor.r, diffuseColor.b), rose = clamp((1. - diffuseColor.a) * 2.008, 0., 1.); diffuseColor.a = 1.; if (teinte > 0.) { vec3 gris = vec3(.57735); diffuseColor.rgb = max(vec3(0.), diffuseColor.rgb * cos(teinte) + cross(gris, diffuseColor.rgb) * sin(teinte) + gris * dot(gris, diffuseColor.rgb) * (1. - cos(teinte))); diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))), diffuseColor.rgb, .68); }\nif (motif > 0.) { float lu = dot(diffuseColor.rgb, vec3(.3, .59, .11)), z = abs(vP.z), y = vP.y, k = 0.; if (motif < 1.5) k = step(abs(z - .035), .016) + step(abs(z - .235), .02); else if (motif < 2.5) k = step(abs(fract(y * 7.5) - .5), .13) * step(.11, z + step(y, -.05)); else if (motif < 3.5) k = step(0., vP.z); else if (motif < 4.5) { float a = fract(y * 3.1 + vP.z * 2.3 + vP.x * 1.7), b = fract(y * 2.2 - vP.z * 3.4 + .37); k = step(a, .42) * step(b, .5); } else k = step(fract((y + z * .9) * 5.5), .3) * step(-.12, y) + step(fract((y + z * .9) * 5.5), .3) * step(y, -.27); diffuseColor.rgb = mix(diffuseColor.rgb, accent * clamp(sqrt(lu) * 1.15 + .08, 0., 1.1), min(k, 1.) * smoothstep(.015, .06, lu)); }\ndiffuseColor.rgb = mix(diffuseColor.rgb, equipe * min(1., vif * 1.25), rose);\nfloat tache = .5 + .25 * (sin(vP.x * 31. + 3. * sin(vP.y * 13.)) + sin(vP.z * 27. + vP.y * 21. + 2. * sin(vP.x * 17.))), bord = 1. - usure;\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03, .026, .024), smoothstep(bord, bord + .07, tache) * .88);'); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += vec3(.55, .62, .72) * pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 3.) * .14;\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'equipe-r'; return m; })();
}
// Tôle peinte pour les gros plans du hangar : reflets de l'éclairage d'atelier, mêmes couleurs d'équipe et même usure
function tole(root) {
  root.traverse(o => { if (o.material?.isMeshLambertMaterial && o.material.userData.usure) o.material = enTole(o.material); });
}
// mt : carte des matières (vert = rugosité, bleu = métal), pour les modèles du hangar
function enTole(m, mt) {
  const n = own(new T.MeshStandardMaterial({ map: m.map, normalMap: m.normalMap, vertexColors: true, roughness: mt ? 1 : .46, metalness: mt ? .85 : .42, roughnessMap: mt || null, metalnessMap: mt || null })); n.normalScale.setScalar(mt ? 1 : 1.25); n.onBeforeCompile = m.onBeforeCompile; n.customProgramCacheKey = () => 'tole'; n.userData.garde = true; return n;
}
// Modèles du hangar (« -h », quatre fois plus de détail) : ceux de l'équipe seulement. Le modèle courant tient la place le temps du chargement
const HAUTS = new Map();
async function haute(list) {
  const ids = [...new Set(list.filter(Boolean).map(socle))];
  for (const id of [...HAUTS.keys()]) if (!ids.includes(id)) { const p = HAUTS.get(id); HAUTS.delete(id); p.then(() => { const q = MODEL[id + '-h']; if (!q || HAUTS.has(id)) return; delete MODEL[id + '-h']; for (const x of [q.t, q.rl, q.mt, q.g, q.s, ...Object.values(q.mats)]) x.dispose(); }); }
  for (const id of ids) if (!HAUTS.has(id)) HAUTS.set(id, model(id + '-h').catch(e => { HAUTS.delete(id); console.warn('modèle du hangar absent', e.message); }));
}
function enHaut(v, m) {
  const q = MODEL[socle(m) + '-h'], o = v.root.getObjectByProperty('isSkinnedMesh', true); if (!q || !o) return false;
  const n = enTole(skin(q, '#efe6cf', '', m.teinte, m.livree), q.mt); o.material.dispose(); o.geometry = q.g; o.material = n; return true;
}
// Ce que la tôle reflète : verrière, tubes au plafond, sol sombre
function atelier(r) {
  const sc = new T.Scene(), b = (c, k, w, h, d, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); sc.add(m); };
  b('#3a4148', 1, 40, 20, 40, 0, 8, 0); b('#4a3f34', .7, 39, .2, 39, 0, -1.8, 0); for (const x of [-9, 0, 9]) b('#fff0d6', 9, 1.6, .2, 26, x, 17, 0); b('#cfe2ff', 5, .2, 7, 24, -19, 9, 0); b('#ffd9a0', 4, .2, 5, 12, 19, 7, 8); b('#ffffff', 2.4, 16, 5, .2, 0, 10, 19);
  const g = new T.PMREMGenerator(r), e = g.fromScene(sc, .03); g.dispose(); drop(sc); return e;
}
// --- Objets sans squelette : armes, camion et capsules des objectifs ---
const OBJET = {}, OBJETS = ['ar-rivet', 'ar-harpon', 'ar-torche', 'ar-mortier', 'ob-convoi', 'ob-ravitaillement'];
async function objet(id) {
  const [b, t, rl] = await Promise.all([fetch(`objets/${id}.bin`).then(r => { if (!r.ok) throw Error(id); return r.arrayBuffer(); }), new T.TextureLoader().loadAsync(`objets/${id}.webp`), new T.TextureLoader().loadAsync(`objets/${id}-n.webp`)]);
  const [n, k, sn, sk] = new Uint32Array(b, 0, 4); let o = 16; const take = (A, c) => { const a = new A(b, o, c); o += c * A.BYTES_PER_ELEMENT; return a; }, f = (a, d = 32767) => Float32Array.from(a, v => v / d), at = (g, nom, a, c) => g.setAttribute(nom, new T.BufferAttribute(a, c));
  const pos = take(Int16Array, n * 3), uv = take(Int16Array, n * 2), sp = take(Int16Array, sn * 3), idx = take(Uint16Array, k), si = take(Uint16Array, sk), nor = take(Int8Array, n * 3), g = new T.BufferGeometry(), s = new T.BufferGeometry();
  at(g, 'position', f(pos), 3); at(g, 'uv', f(uv), 2); at(g, 'normal', f(nor, 127), 3); at(g, 'color', new Float32Array(n * 3).fill(1), 3); g.setIndex(new T.BufferAttribute(idx, 1)); at(s, 'position', f(sp), 3); s.setIndex(new T.BufferAttribute(si, 1)); g.userData.keep = s.userData.keep = true;
  t.flipY = rl.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = rl.anisotropy = 4; OBJET[id] = { g, s, t, rl, mats: {} };
}
// Pièce posée sur le terrain, avec son ombre
function piece(id, l) { const q = OBJET[id], g = new T.Group(); if (!q) return g; const o = new T.Mesh(q.s, ghost); o.renderOrder = -1; o.frustumCulled = false; g.add(new T.Mesh(q.g, skin(q, '#c8742c')), o); g.scale.setScalar(l); return g; }
const LOAD = Promise.all([...OBJETS.map(id => objet(id).catch(e => console.warn('objet absent', e.message)))]);
// Machines chargées à la demande : celles du combat ou de l'écran ouvert. Au-delà de GARDE, les plus anciennes rendent leur mémoire
const VENUE = new Map(), GARDE = 10, socle = m => m.model || m.id;
function besoin(list) {
  const ids = [...new Set(list.filter(Boolean).map(socle))];
  for (const id of ids) { const p = VENUE.get(id) || Promise.all([id, id + '-b'].map(model)).catch(e => { VENUE.delete(id); console.warn('modèle absent', e.message); }); VENUE.delete(id); VENUE.set(id, p); }
  for (const id of [...VENUE.keys()].slice(0, Math.max(0, VENUE.size - Math.max(GARDE, ids.length)))) if (!ids.includes(id) && MODEL[id + '-b'] && MODEL[id]) { VENUE.delete(id); for (const k of [id, id + '-b']) { const q = MODEL[k]; delete MODEL[k]; q.t.dispose(); q.rl.dispose(); q.g.dispose(); q.s.dispose(); Object.values(q.mats).forEach(m => m.dispose()); } }
  return Promise.all(ids.map(id => VENUE.get(id)));
}
const pret = list => list.every(m => !m || (MODEL[socle(m)] && MODEL[socle(m) + '-b']));
function skinned(q, m, team, qui) {
  const root = new T.Group(), hold = new T.Group(), bones = PARENT.map(() => new T.Bone()), size = 102 + clamp((m.hp - 600) / 640, 0, 1) * 20 + (m.r === 3 ? 8 : 0), at = i => [q.J[i * 3], q.J[i * 3 + 1], q.J[i * 3 + 2]], tint = team === null ? '#efe6cf' : TEAM[team];
  hold.scale.setScalar(size); hold.position.y = size * .5; root.add(hold);
  PARENT.forEach((p, i) => { const a = at(i), o = p < 0 ? [0, 0, 0] : at(p); bones[i].position.set(a[0] - o[0], a[1] - o[1], a[2] - o[2]); (p < 0 ? hold : bones[p]).add(bones[i]); });
  hold.updateMatrixWorld(true); const inv = hold.matrixWorld.clone().invert(), sk = new T.Skeleton(bones, bones.map(b => inv.clone().multiply(b.matrixWorld).invert()));
  sk.computeBoneTexture(); const os = sk.boneMatrices; os.elements = new T.Matrix4().elements; // tableau des 12 os, lu tel quel par le programme graphique
  for (const [g, mat] of [[q.g, skin(q, tint, qui, m.teinte, m.livree)], [q.s, ghostOs]]) { const o = new T.SkinnedMesh(g, mat); o.bind(sk, new T.Matrix4()); o.bindMatrix = os; o.boundingSphere = new T.Sphere(V(), 1); o.frustumCulled = false; if (mat === ghostOs) o.renderOrder = -1; hold.add(o); }
  let gm = new T.Group(), tip = 0; const on = q.canon ? 0 : 3, a = at(on);
  if (!q.canon) { const w = arm(m, tint); gm = w.g; tip = w.tip; gm.rotation.z = -Math.PI / 2; }
  gm.scale.setScalar(1.05 / size); gm.position.set(q.hand[0] - a[0], q.hand[1] - a[1], q.hand[2] - a[2]); bones[on].add(gm);
  // Gros plan : même squelette, maillage et textures complets
  const corps = hold.children.find(o => o.isSkinnedMesh), fin = MODEL[(m.model || m.id)];
  const pres = fin && fin !== q ? on => { corps.geometry = (on ? fin : q).g; corps.material = skin(on ? fin : q, tint, qui, m.teinte, m.livree); if (on) corps.material.userData.usure.value = skin(q, tint, qui, m.teinte, m.livree).userData.usure.value; } : null;
  return { pres, phase: 0, root, bones, base: q.J[1], leg: q.J[19] + .5, sk, body: bones[0], usure: skin(q, tint, qui, m.teinte, m.livree).userData.usure, gm, tip, hip: 40, smoke: (m.model || m.id) === 'braisier' ? V(-.12, .52, .11) : null };
}
function pose(v, t, walk, recoil, wind) {
  const b = v.bones, s = Math.sin(v.phase), run = clamp(walk, 0, 1), breath = Math.sin(t * 1.7) * .003, L = v.leg;
  b[0].position.y = v.base - L * .012 + breath + Math.abs(s) * .035 * L * run - wind * .015; b[0].rotation.set(0, s * .1 * run, -.03 - .11 * run + wind * .08);
  for (const [i, ph, z] of [[6, 0, 1], [9, Math.PI, -1]]) { const q = Math.sin(v.phase + ph), c = Math.max(0, Math.cos(v.phase + ph)), h = .1 + q * .45 * run, k = -.16 - c * .65 * run; b[i].rotation.set(z * .04, 0, h + .03 + .1 * run); b[i + 1].rotation.z = k; b[i + 2].rotation.z = -(h + k) * .85; }
  b[2].rotation.set(.06, 0, .1 + wind * .25 + s * .06 * run); b[3].rotation.set(.08, 0, 1.38 - recoil * .25);
  if (v.choc) { const k = v.choc * v.choc; b[0].rotation.z += .42 * k; b[0].position.y -= L * .1 * k; for (const i of [6, 9]) { b[i].rotation.z -= .2 * k; b[i + 1].rotation.z -= .35 * k; } }
  if (v.salut) { const k = Math.min(1, v.salut), e = k * k * (3 - 2 * k); b[3].rotation.z += 1.35 * e; b[2].rotation.z += .35 * e; b[1].rotation.z = .16 * e; } else b[1].rotation.z = 0;
  const mal = v.mal || 0; if (mal) { b[0].rotation.z -= .13 * mal; b[0].rotation.x = Math.sin(t * 2.3) * .03 * mal + Math.max(0, s) * .1 * run * mal; } b[4].scale.setScalar(v.manchot ? .01 : 1);
  if (v.chute !== undefined) { const k = clamp(v.chute / .4, 0, 1); b[0].position.y -= L * .16 * k; for (const i of [6, 9]) { b[i].rotation.z += .55 * k; b[i + 1].rotation.z -= 1.05 * k; b[i + 2].rotation.z += .5 * k; } }
  b[4].rotation.set(-.05, 0, -s * .4 * run); b[5].rotation.set(-.05, 0, .35 + .3 * run); b[1].rotation.y = Math.sin(t * .6 + v.hip) * .18;
  if (v.repos) repos(v, t);
}
// À quai : personne ne vise personne. Bras le long du corps, arme vers le sol, appui sur une jambe ; trois tenues pour que l'équipe ne soit pas au garde-à-vous
const TENUES = [{ s: 1, bras: [-.16, -.1, .2], libre: [.14, .06, .34], tete: .22, buste: .07 }, { s: -1, bras: [-.13, .04, .3], libre: [.12, -.12, .22], tete: 0, buste: -.05 }, { s: -1, bras: [-.18, -.04, .16], libre: [.13, .1, .42], tete: -.22, buste: -.08 }];
function repos(v, t) {
  const b = v.bones, q = TENUES[v.repos - 1], s = Math.sin(t * 1.1), L = v.leg, lent = Math.sin(t * .43);
  b[0].position.y = v.base - L * .014 + s * .0025; b[0].rotation.set(q.s * .025, q.buste, -.02 + s * .004);
  for (const [i, z] of [[6, 1], [9, -1]]) { const appui = z === q.s, h = appui ? .03 : .2, k = appui ? -.05 : -.26; b[i].rotation.set(-z * .05 - q.s * .025, 0, h); b[i + 1].rotation.z = k; b[i + 2].rotation.set(z * .05, 0, -(h + k) + .02); }
  b[2].rotation.set(q.bras[0], 0, q.bras[1] + s * .012); b[3].rotation.set(0, 0, q.bras[2] + s * .01 + (v.leve || 0));
  b[4].rotation.set(q.libre[0], 0, q.libre[1] - s * .012); b[5].rotation.set(0, 0, q.libre[2]);
  b[1].rotation.set(0, q.tete * (.6 + .4 * lent) + Math.sin(t * .31 + v.repos * 2) * .16, .03);
}
// --- Armes et machines. Avant = +X ---
// Arme en main : canon vers +x, axe du canon sur la main
const LONG = { rivet: 50, harpon: 66, torche: 46, mortier: 48 };
function arm(m, tint) {
  const q = OBJET['ar-' + m.weapon], g = new T.Group(), l = LONG[m.weapon]; if (q) { const c = new T.Mesh(q.g, skin(q, tint)); c.scale.setScalar(l); c.position.set(l * .17, -l * .17, 0); c.userData.ombre = q.s; g.add(c); }
  return { g, tip: l * .67 };
}
// Un modèle qui n'a pas pu se charger est remplacé par un autre, le temps d'un rechargement
const mech = (m, team, fin = '', qui = '') => skinned(MODEL[(m.model || m.id) + fin] || Object.values(MODEL)[0], m, team, qui);
// Encombrement réel, pour cadrer les machines plus grandes que les autres
const extent = v => { v.root.updateMatrixWorld(true); const b = new T.Box3().setFromObject(v.root); return { top: b.max.y, wide: Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) }; };
// Ombres : chaque volume est aplati sur le sol selon le soleil, en une passe. La carte d'ombres de three.js, relue
// pour chaque point de l'écran, faisait passer l'iPad de 58 à 39 images/s. Le pochoir évite que deux ombres
// superposées se foncent ; sous le sol ou hors du plancher (aire), rien n'est dessiné. Une forme simplifiée par machine.
const SOL = { pente: { value: new T.Vector2() }, aire: { value: new T.Vector4() } };
// forceSinglePass : sinon three.js dessine deux fois, et reconfigure à chaque image, toute matière transparente à deux faces
const ghost = new T.MeshBasicMaterial({ forceSinglePass: true, color: '#120d1c', transparent: true, opacity: .46, depthWrite: false, side: T.DoubleSide, fog: false, stencilWrite: true, stencilRef: 1, stencilFunc: T.NotEqualStencilFunc, stencilZPass: T.ReplaceStencilOp });
ghost.onBeforeCompile = s => {
  Object.assign(s.uniforms, SOL); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 pente;\nvarying vec3 vSol;').replace('#include <project_vertex>', 'vec4 mvPosition = modelMatrix * vec4(transformed, 1.);\nvSol.z = mvPosition.y;\nmvPosition.xz -= pente * max(mvPosition.y, 0.);\nmvPosition.y = .8;\nvSol.xy = mvPosition.xz;\nmvPosition = viewMatrix * mvPosition;\ngl_Position = projectionMatrix * mvPosition;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 aire;\nvarying vec3 vSol;').replace('#include <map_fragment>', 'if (vSol.z < .5 || any(greaterThan(abs(vSol.xy - aire.xy), aire.zw))) discard;');
};
ghost.customProgramCacheKey = () => 'ombre';
// Une matière par genre de maillage : partagée entre machines articulées et objets fixes, elle serait reconfigurée à chaque alternance
const ghostOs = ghost.clone(); ghostOs.onBeforeCompile = ghost.onBeforeCompile; ghostOs.customProgramCacheKey = ghost.customProgramCacheKey; ghost.visible = ghostOs.visible = false; // seulement en combat : fiches et caisses n'ont pas de pochoir
function caster(v) {
  v.root.updateMatrixWorld(true); const inv = v.root.matrixWorld.clone().invert(), out = [], q = V(), M = new T.Matrix4();
  v.root.traverse(o => { const s = o.userData.ombre; if (!s) return; const p = s.attributes.position; M.multiplyMatrices(inv, o.matrixWorld); for (const i of s.index.array) { q.fromBufferAttribute(p, i).applyMatrix4(M); out.push(q.x, q.y, q.z); } });
  const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(out, 3)); const m = new T.Mesh(b, ghost); m.frustumCulled = false; v.root.add(m);
}
// Formes partagées par tous les tirs : rien à créer ni à envoyer à la carte graphique en plein combat
const ROD = new T.CylinderGeometry(1, 1, 1, 8), ORB = new T.IcosahedronGeometry(1, 2); ROD.userData.keep = ORB.userData.keep = true;
const drop = o => o.traverse(q => { q.skeleton?.dispose(); if (q.geometry && !q.geometry.userData.keep) q.geometry.dispose(); for (const m of [].concat(q.material || [])) if (m.userData.own) { if (!m.userData.garde) m.map?.dispose(); m.dispose(); } });
const own = m => { m.userData.own = true; return m; };
// --- Lieux : ciel, lumière, sol, obstacles et décor propres à chaque terrain ---
const THEME = {
  quai: { brume: [1.05, 2.4], sky: '#b9b4ab', sun: '#ffe2ba', hemi: '#e2e6ea', low: '#55524f', from: [180, 460, 640], planet: null },
  noeud: { brume: [1.05, 2.3], sky: '#8794a6', sun: '#ffe9cc', hemi: '#cfdcf0', low: '#4a4a50', from: [330, 620, 560], planet: ['#a3b2c6', 1] },
  fosse: { brume: [1.05, 2.3], sky: '#cbb693', sun: '#ffedc8', hemi: '#fff1da', low: '#5c5040', from: [820, 640, 480], planet: null },
  anneau: { sky: '#0e1220', sun: '#fff', hemi: '#c8d6f0', low: '#2b2f45', from: [420, 560, 620], planet: ['#c9785a', 1] },
  glace: { brume: [1.05, 2.1], sky: '#b4c4d2', sun: '#fff1dc', hemi: '#dcebfa', low: '#5f6d7c', from: [260, 420, 620], planet: null },
  serre: { sky: '#0f1a2b', sun: '#fff6e0', hemi: '#dcefe0', low: '#33443a', from: [760, 640, 560], planet: ['#6fa3b8', 1] },
};
function lights(sc, q) {
  sc.add(new T.HemisphereLight(q.hemi, q.low, 1.5)); const d = new T.DirectionalLight(q.sun, 2.5); d.position.set(...q.from); d.target.position.set(600, 0, 320);
  const n = d.position.clone().sub(d.target.position); SOL.pente.value.set(n.x / n.y, n.z / n.y); sc.add(d, d.target); return d;
}
function ground(kind) { const { m, aire } = terrain(kind); SOL.aire.value.set(...aire); return m; }
function decor(s, kind, q) {
  const g = new T.Group(); let r = 7; const R = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 5; i++) R();
  g.add(lieu(kind, s, R, ghost)); if (kind === 'anneau' || kind === 'serre') etoiles(g, R); astre(g, q); return g;
}
function etoiles(g, R) {
  const p = []; for (let i = 0; i < 700; i++) { const a = R() * 6.283, h = -.75 + R() * 1.5, d = Math.sqrt(1 - h * h); p.push(600 + Math.cos(a) * d * 5200, h * 5200, 320 + Math.sin(a) * d * 5200); } const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.add(new T.Points(b, own(new T.PointsMaterial({ color: '#fff', size: 2.4, sizeAttenuation: false, fog: false }))));
}
function astre(g, q) {
  if (q.planet) { const m = new T.Mesh(new T.SphereGeometry(900, 40, 24), own(new T.MeshBasicMaterial({ color: q.planet[0], fog: false }))); m.position.set(1500, 500, -4200); g.add(m); if (q.planet[1]) { const o = new T.Mesh(new T.RingGeometry(1150, 1700, 72), own(new T.MeshBasicMaterial({ color: '#efdcb8', side: T.DoubleSide, forceSinglePass: true, transparent: true, opacity: .75, fog: false }))); o.position.copy(m.position); o.rotation.set(1.25, .35, 0); g.add(o); } }
}
const flat = (c, o) => own(new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: T.DoubleSide, forceSinglePass: true }));

// Fumée, poussière et flammes : des points ronds aux bords fondus, tous dessinés en une passe
const NB = 300, bouffee = () => own(new T.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { h: { value: 500 } },
  vertexShader: 'attribute vec4 teinte;attribute float taille;uniform float h;varying vec4 c;void main(){c=teinte;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=c.a>0.?min(256.,taille*h*projectionMatrix[1][1]/-p.z):0.;}',
  fragmentShader: 'varying vec4 c;void main(){vec2 d=gl_PointCoord*2.-1.;float r=dot(d,d);if(r>1.)discard;gl_FragColor=vec4(c.rgb*(1.08-.22*gl_PointCoord.y),c.a*(1.-r)*(1.4-.4*r));\n#include <colorspace_fragment>\n}',
}));
// Traits de lumière : un ruban toujours face à la caméra, cœur blanc et halo coloré, ou un éclat rond (rond = 1, étoile = 2)
const RUBAN = new T.PlaneGeometry(1, 2); RUBAN.translate(.5, 0, 0); RUBAN.userData.keep = true;
const traitMat = (c, w, mode) => own(new T.ShaderMaterial({
  transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { a: { value: V() }, b: { value: V() }, w: { value: w }, c: { value: new T.Color(c) }, o: { value: 1 }, m: { value: mode } },
  vertexShader: 'uniform vec3 a,b;uniform float w,m;varying vec2 q;void main(){q=position.xy;vec4 A=viewMatrix*vec4(a,1.),B=viewMatrix*vec4(b,1.),P;if(m>.5){q.x=q.x*2.-1.;P=A+vec4(q*w,w*.2,0.);}else{vec2 d=B.xy-A.xy;float l=length(d);d=l>.01?d/l:vec2(1.,0.);P=mix(A,B,q.x);P.xy+=vec2(-d.y,d.x)*q.y*w+d*(q.x-.5)*w;}gl_Position=projectionMatrix*P;}',
  fragmentShader: 'uniform vec3 c;uniform float o,m;varying vec2 q;void main(){float g,k;if(m>.5){float r=length(q);g=exp(-r*r*5.)*(1.-r);k=exp(-r*r*26.);if(m>1.5){vec2 f=max(1.-q*q,0.);f*=f;g+=exp(-abs(q.x)*3.)*exp(-abs(q.y)*34.)*.9*f.x+exp(-abs(q.y)*4.)*exp(-abs(q.x)*34.)*.6*f.y;}}else{float y=q.y*q.y,e=smoothstep(0.,.75,q.x)*smoothstep(1.,.94,q.x);g=exp(-y*5.)*(1.-y)*e;k=exp(-y*46.)*e;}gl_FragColor=vec4(c*max(g,0.)*.9+vec3(1.)*k,1.)*o;\n#include <colorspace_fragment>\n}',
}));
const CAISSON = new T.BoxGeometry(1.7, 1.7, 1.7); CAISSON.userData.keep = true;
const CONE = new T.ConeGeometry(1, 1, 8), OGIVE = new T.CapsuleGeometry(1, 1.6, 4, 10); CONE.userData.keep = OGIVE.userData.keep = true;
const ANNEAU = new T.RingGeometry(.82, 1, 40); ANNEAU.rotateX(-Math.PI / 2); ANNEAU.userData.keep = true;
const POUSSIERE = { quai: '#a79f92', noeud: '#a09c96', fosse: '#b59a72', anneau: '#98a0ab' };

// Zone de tir de chaque arme, construite une fois : la posture peut changer l'arme en plein combat
const AREA = {};
function area(w) {
  if (AREA[w.id]) return AREA[w.id]; const sh = new T.Shape();
  if (w.shape === 'lane') { sh.moveTo(0, -w.width); sh.lineTo(1000, -w.width); sh.lineTo(1000, w.width); sh.lineTo(0, w.width); } else { sh.moveTo(0, 0); sh.lineTo(1000 * Math.cos(w.half), -1000 * Math.sin(w.half)); sh.absarc(0, 0, 1000, -w.half, w.half, false); }
  const g = AREA[w.id] = new T.ShapeGeometry(sh, 28); g.userData.keep = true; return g;
}
const View3D = {
  r: null, ok: true, besoin, pret, charges: () => Object.keys(MODEL).filter(k => !k.endsWith('-h')), hauts: () => Object.keys(MODEL).filter(k => k.endsWith('-h')),
  start(cv, s, E) {
    this.stop(); if (!this.charges().length) return false;
    try { this.r ??= new T.WebGLRenderer({ canvas: cv, antialias: true, stencil: true, powerPreference: 'high-performance' }); } catch { this.ok = false; return false; }
    this.E = E; this.s = s; this.cv = cv; this.shade(true); this.t = this.nuit = 0; this.fete = null; this.ciel = null; this.film = false; this.cine = this.gros = null; this.load = []; if (this.best === undefined) { try { const q = JSON.parse(localStorage.getItem('rupture-3d')); if (q && q.n === VERSION.n) { this.best = clamp(+q.best || 0, 0, 1.5); } } catch { /* réglage absent */ } } this.pr = this.best || Math.min(1.5, devicePixelRatio || 1); if (this.banc) this.pr = this.banc;
    const kind = s.map.theme, q = THEME[kind], sc = this.sc = new T.Scene(); sc.background = new T.Color(q.sky); sc.fog = new T.Fog(q.sky, 1700, 3600); this.sun = lights(sc, q); sc.add(ground(kind), decor({ ...s, obs: s.obs.filter(o => !o.vx) }, kind, q));
    this.cam = new T.PerspectiveCamera(30, 1, 20, 9000); this.home = V(); this.look = V(600, 0, 320); this.fx = []; this.u = new Map();
    this.pose_but(s); this.poses = new Map();
    for (const u of [...s.units, ...s.aids]) {
      const v = mech(u.m, u.team, this.fin ?? '-b', '#' + u.i + u.team); v.phase = u.i; v.gros = u.taille || 1; v.choc = 0; v.px = u.x; v.py = u.y; v.recoil = v.wind = v.walk = 0; if (u.boss) v.root.scale.multiplyScalar(u.taille); pose(v, 0, 0, 0, 0); v.top = extent(v).top;
      v.zone = new T.Mesh(area(u.w), flat(TEAM[u.team], .15)); v.zone.rotation.x = Math.PI / 2; v.pivot = new T.Group(); v.pivot.add(v.zone); v.pivot.position.y = 1.5 + u.i * .3 + u.team; sc.add(v.pivot, v.root);
      v.ring = new T.Mesh(new T.RingGeometry(27, 32, 32), flat(TEAM[u.team], .95)); v.ring.rotation.x = -Math.PI / 2; v.ring.position.y = 4; sc.add(v.ring);
      if (!u.team && !u.aid) { v.mark = new T.Group(); const f = flat(TEAM[0], .9); for (const [x, z, w, d] of [[0, -28, 76, 4], [0, 28, 76, 4], [-36, 0, 4, 56], [36, 0, 4, 56]]) { const q = new T.Mesh(new T.PlaneGeometry(w, d), f); q.rotation.x = -Math.PI / 2; q.position.set(x, 5, z); v.mark.add(q); } v.knob = new T.Mesh(new T.CylinderGeometry(15, 15, 7, 20), own(new T.MeshToonMaterial({ color: TEAM[0], gradientMap: ramp }))); sc.add(v.mark, v.knob); }
      if (!u.boss) pose(v, 0, 0, 0, 0); caster(v); this.u.set(u, v);
    }
    this.bits = new T.InstancedMesh(new T.OctahedronGeometry(.5, 1), own(new T.MeshBasicMaterial()), 160); this.bits.frustumCulled = false; this.bit = [...Array(160)].map(() => ({ t: 0, p: V(), v: V(), s: 1, d: 1 })); this.bi = 0; for (let i = 0; i < 160; i++) this.bits.setColorAt(i, new T.Color('#fff')); sc.add(this.bits);
    const g = new T.BufferGeometry(), att = (n, k) => { const a = new T.BufferAttribute(new Float32Array(NB * k), k); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); return a; }; this.nuage = new T.Points(g, bouffee()); this.nuage.frustumCulled = false; this.nuage.renderOrder = 5; this.na = [att('position', 3), att('teinte', 4), att('taille', 1)];
    this.puf = [...Array(NB)].map(() => ({ t: 0, d: 1, p: V(), v: V(), c: new T.Color(), a: 0, r: 1, r2: 1 })); this.pi = 0; this.suite = []; this.sol = POUSSIERE[kind] || '#a7a5a0'; sc.add(this.nuage); Effets.start(this, s); Lieu3D.start(this, s); if (!s.essai && !s.drill) s.units.forEach(u => Effets.largue(this.u.get(u), .15 + .16 * u.i));
    return true;
  },
  shade(on) { ghost.visible = ghostOs.visible = on; },
  keep() { try { localStorage.setItem('rupture-3d', JSON.stringify({ n: VERSION.n, best: this.best })); } catch { /* stockage plein */ } },
  // Tout compiler et envoyer à la carte graphique avant le combat : sinon la première Rupture saccade
  warm() {
    const c = this.cam, seen = [], p = V(600, 30, 320); this.ball(p, 5, '#fff', 1); this.bolt(V(500, 30, 320), p, 2, '#fff', 1); this.lance(V(500, 30, 320), p, 'obus', 1, 1); this.sc.traverse(o => { if (o.isMesh && o.frustumCulled) { seen.push(o); o.frustumCulled = false; } });
    c.position.set(600, 40, 500); c.lookAt(700, 60, 0); c.updateMatrixWorld(); this.r.compile(this.sc, c); this.r.render(this.sc, c); this.u.forEach(v => v.pres?.(true)); this.r.render(this.sc, c); this.u.forEach(v => v.pres?.(false)); seen.forEach(o => { o.frustumCulled = true; });
    // Gardés cachés jusqu'à la fin : un programme sans matériau est libéré, donc recompilé au premier tir
    this.fx.forEach(f => { f.m.visible = false; if (f.cable) f.cable.visible = false; }); this.fx = [];
  },
  stop() { this.shade(false); Effets.stop(); if (this.sc) { drop(this.sc); this.bits.dispose(); } this.sc = null; this.u = null; },
  resize(w, h) {
    if (!this.sc) return 1; this.w = w; this.h = h; this.r.setPixelRatio(this.pr); this.r.setSize(w, h, false); const c = this.cam; c.aspect = w / h; c.updateProjectionMatrix();
    const tilt = h > w ? 1.02 : .9, pts = [[0, 0, 0], [1200, 0, 0], [0, 0, 640], [1200, 0, 640], [90, 85, 20], [1110, 85, 20]].map(p => V(...p));
    for (let d = 700, z = 320; d < 6000; d += 15) { for (z = 260; z <= 380; z += 10) { c.position.set(600, Math.sin(tilt) * d, z + Math.cos(tilt) * d); c.lookAt(600, 0, z); c.updateMatrixWorld(); if (pts.every(p => { const q = p.clone().project(c); return Math.abs(q.x) < .985 && Math.abs(q.y) < .97; })) { this.home.copy(c.position); this.look.set(600, 0, z); const [n, f] = THEME[this.s.map.theme].brume || [1.25, 2.8]; this.sc.fog.near = d * n; this.sc.fog.far = d * f; const a = this.project(550, 320, 0), b = this.project(650, 320, 0); return (b.x - a.x) / 100; } } }
    return 1;
  },
  project(x, y, h = 0) { const q = V(x, h, y).project(this.cam); return { x: (q.x + 1) / 2 * this.w, y: (1 - q.y) / 2 * this.h }; },
  pick(px, py) { const r = new T.Raycaster(); r.setFromCamera(new T.Vector2(px / this.w * 2 - 1, 1 - py / this.h * 2), this.cam); const o = V(); return r.ray.intersectPlane(new T.Plane(V(0, 1, 0), 0), o) ? { x: o.x, y: o.z } : { x: 600, y: 320 }; },
  spark(x, y, z, n, sp, c, size = 4) { for (let i = 0; i < n; i++) { const k = this.bi = (this.bi + 1) % 160, b = this.bit[k]; b.p.set(x, y, z); b.v.set((Math.random() - .5) * sp, Math.random() * sp * .8, (Math.random() - .5) * sp); b.t = b.d = .35 + Math.random() * .5; b.s = size * (.5 + Math.random()); this.bits.setColorAt(k, new T.Color(c)); } this.bits.instanceColor.needsUpdate = true; },
  // Bouffées : c couleur, r -> r2 taille, a opacité, sp dispersion, haut vitesse verticale
  puff(x, y, z, n, c, { r = 14, r2 = 34, a = .5, d = .8, sp = 30, haut = 14 } = {}) { for (let i = 0; i < n; i++) { const b = this.puf[this.pi = (this.pi + 1) % NB]; b.p.set(x + (Math.random() - .5) * sp * .3, y, z + (Math.random() - .5) * sp * .3); b.v.set((Math.random() - .5) * sp * 2, haut * (.5 + Math.random()), (Math.random() - .5) * sp * 2); b.c.set(c); b.t = b.d = d * (.7 + Math.random() * .6); b.a = a; b.r = r * (.7 + Math.random() * .6); b.r2 = r2 * (.7 + Math.random() * .6); } },
  onde(x, z, r, c, d = .5) { const m = new T.Mesh(ANNEAU, flat(c, .8)); m.position.set(x, 6, z); this.sc.add(m); this.fx.push({ k: 'onde', m, r, t: d, d }); },
  // Explosion : éclair, boule de feu, fumée noire qui monte, onde au sol, débris ; g = grosseur
  explose(p, g = 1) {
    this.puff(p.x, p.y, p.z, 2, '#fffbe8', { r: 90 * g, r2: 130 * g, a: 1, d: .16, sp: 4, haut: 0 }); this.puff(p.x, p.y, p.z, 9, '#ffb04a', { r: 24 * g, r2: 46 * g, a: .95, d: .42, sp: 75 * g, haut: 45 }); this.puff(p.x, p.y, p.z, 5, '#e8622a', { r: 20 * g, r2: 56 * g, a: .8, d: .65, sp: 60 * g, haut: 60 });
    this.puff(p.x, p.y + 10, p.z, 9, '#38373a', { r: 22 * g, r2: 78 * g, a: .6, d: 1.7, sp: 38 * g, haut: 48 }); this.onde(p.x, p.z, 120 * g, '#ffe9c4', .45); this.puff(p.x, 8, p.z, 8, this.sol, { r: 18 * g, r2: 52 * g, a: .5, d: 1, sp: 130 * g, haut: 8 }); this.spark(p.x, p.y, p.z, 16 * g | 0, 380, '#ffc36a', 5); this.spark(p.x, p.y, p.z, 10 * g | 0, 260, '#3b4440', 9);
  },
  tard(t, f) { this.suite.push({ t, f }); },
  // Pied posé : poussière et bruit sourd, selon la masse
  pas(v, u, n) { const c = n & 1 ? 1 : -1, l = 17 * v.gros, x = u.x - Math.sin(u.a) * c * l, z = u.y + Math.cos(u.a) * c * l; this.puff(x, 5, z, u.boss ? 5 : 2, this.sol, { r: 9 * v.gros, r2: 26 * v.gros, a: .42, d: .7, sp: 26, haut: 9 }); Sound.step(clamp((u.maxhp - 600) / 600, 0, 1)); },
  muzzle(u) { const v = this.u.get(u); v.root.updateMatrixWorld(true); return v.gm.localToWorld(V(v.tip, 0, 0)); },
  trait(a, b, w, c, mode) { const m = new T.Mesh(RUBAN, traitMat(c, w, mode)); m.frustumCulled = false; m.renderOrder = 6; m.material.uniforms.a.value.copy(a); m.material.uniforms.b.value.copy(b); this.sc.add(m); return m; },
  bolt(a, b, w, c, d) { this.fx.push({ k: 'bolt', m: this.trait(a, a, w * 3.2, c, 0), a, b, t: d, d, w }); return this.fx.at(-1); },
  ball(p, r, c, d, mode = 1) { this.fx.push({ k: 'ball', m: this.trait(p, p, r, c, mode), r: r * 2.1, t: d, d }); },
  // Objet lancé : harpon et son câble, ou obus en cloche qui laisse une traînée ; `f` part à l'impact
  lance(a, b, genre, k, d, f) {
    const m = new T.Group(), acier = own(new T.MeshLambertMaterial({ color: genre === 'harpon' ? '#c9ced2' : '#4a4f45' })), piece = (g, x, y, z, h) => { const q = new T.Mesh(g, acier); q.scale.set(x, y, z); q.position.y = h; m.add(q); };
    if (genre === 'harpon') { piece(ROD, 1.1 * k, 34 * k, 1.1 * k, -17 * k); piece(CONE, 3.4 * k, 11 * k, 3.4 * k, 4 * k); piece(CONE, 2.6 * k, 6 * k, 2.6 * k, -31 * k); } else if (genre === 'caisse') { acier.color.set('#c8743c'); piece(CAISSON, 5 * k, 5 * k, 5 * k, 0); piece(CAISSON, 5.3 * k, .8 * k, 5.3 * k, 0); m.rotation.y = .6; } else piece(OGIVE, 4.2 * k, 4.2 * k, 4.2 * k, 0);
    m.position.copy(a); this.sc.add(m); this.fx.push({ k: 'objet', m, a, b, t: d, d, arc: genre === 'harpon' ? 0 : 130, gros: k, f, cable: genre === 'harpon' ? this.trait(a, a, 2.2 * k, '#9a8f78', 0) : null });
  },
  // Impact d'un tir : éclat, étincelles et bouffée, selon l'arme
  touche(b, w) { this.ball(b, w === 'mortier' ? 26 : 13, '#ffb45a', .16, 2); this.spark(b.x, b.y, b.z, w === 'rivet' ? 4 : 8, 210, '#ffd27a', 3); if (w === 'mortier') this.explose(b, .42); else this.puff(b.x, b.y, b.z, 2, '#5a5654', { r: 7, r2: 24, a: .42, d: .6, sp: 20, haut: 26 }); },
  event(f) {
    if (!this.sc) return; const hit = e => V(e.x, 34, e.y); Effets.event(f); Lieu3D.event(this, f);
    if (f.k === 'shot') {
      const v = this.u.get(f.u), a = this.muzzle(f.u), b = hit({ x: f.ex + (f.hit ? 0 : 34), y: f.ey + (f.hit ? 0 : 26) }), w = f.w, fin = () => { if (!f.hit) return; this.touche(b, w); const e = this.u.get(f.e); if (e && (w === 'mortier' || w === 'harpon')) e.choc = Math.max(e.choc, .4); }; v.recoil = 1;
      if (w === 'rivet') for (let i = 0; i < 3; i++) this.tard(i * .055, () => { const p = b.clone().add(V((Math.random() - .5) * 14, (Math.random() - .5) * 12, (Math.random() - .5) * 14)); this.ball(a, 9, '#ffc46a', .06, 2); this.bolt(a, p, 1.5, '#ffb24d', .13); if (i === 2) fin(); });
      else if (w === 'harpon') { this.ball(a, 13, '#cfe6ff', .1, 2); this.puff(a.x, a.y, a.z, 2, '#d5d9da', { r: 6, r2: 20, a: .4, d: .5, sp: 18 }); this.lance(a, b, 'harpon', 1, .15, fin); }
      else if (w === 'torche') { const d = b.clone().sub(a); Object.assign(this.bolt(a, b, 6, '#ff8a2e', .2), { full: true }); this.ball(a, 14, '#ffb45a', .14); for (let i = 0; i < 7; i++) { const p = a.clone().addScaledVector(d, .1 + i * .14); this.puff(p.x, p.y, p.z, 1, i < 2 ? '#fff0c0' : i < 5 ? '#ffb04a' : '#e2662c', { r: 5 + i * 2, r2: 11 + i * 4, a: .7, d: .3, sp: 10, haut: 18 }); } this.tard(.08, fin); }
      else { this.ball(a, 20, '#ffb45a', .12, 2); this.puff(a.x, a.y, a.z, 4, '#b9b4aa', { r: 8, r2: 32, a: .5, d: .7, sp: 26 }); this.lance(a, b, 'obus', 1, .5, fin); }
    }
    else if (f.k === 'rupture') this.salve(f, hit(f.dmg ? f.e : { x: f.e.x + 46, y: f.e.y + 34 }));
    else if (f.k === 'percee') { const a = this.muzzle(f.u), b = hit(f.e); for (let i = 0; i < 3; i++) { const p = b.clone().add(V((i - 1) * 16, (i % 2) * 18, (1 - i) * 12)); this.bolt(a, p, 4, i % 2 ? '#fffaf0' : TEAM[f.u.team], .22 + i * .07).full = true; } if (f.dmg) { this.explose(b, .5); this.u.get(f.e).choc = .8; } this.u.get(f.u).recoil = 1; }
    else if (f.k === 'parry' || f.k === 'boost') this.ball(V(f.u.x, 40, f.u.y), 74, TEAM[f.u.team], .6);
    else if (f.k === 'ravit') { this.ball(V(f.x, 30, f.y), 60, '#8dffb0', .5); this.onde(f.x, f.y, 70, '#8dffb0', .5); }
    else if (f.k === 'cap') { const c = f.c.k, p = V(f.u.x, 34, f.u.y), h = SIGNE[f.u.m.id]?.[1] || TEAM[f.u.team]; this.onde(f.u.x, f.u.y, { secousse: 210, onde: 240, provoque: 330, aimant: 330, accorde: 420 }[c] || 90, h, .7); if (['bond', 'charge', 'saut', 'relais', 'retour'].includes(c)) { this.bolt(V(f.de.x, 30, f.de.y), p, 6, h, .35).full = true; this.puff(f.de.x, 8, f.de.y, 8, this.sol, { r: 14, r2: 44, a: .5, d: .8, sp: 60 }); } else this.ball(p, 60, h, .4); if (c === 'secousse' || c === 'charge' || c === 'onde') this.puff(f.u.x, 6, f.u.y, 12, this.sol, { r: 18, r2: 60, a: .5, d: 1, sp: 130, haut: 10 }); }
    else if (f.k === 'trait') { const a = this.muzzle(f.u); this.bolt(a, V(f.x, 34, f.y), 7, SIGNE[f.u.m.id]?.[1] || '#fff', .45).full = true; }
    else if (f.k === 'chute') { this.bolt(V(f.x - 40, 520, f.y - 60), V(f.x, 10, f.y), 8, '#fff3cf', .3).full = true; this.explose(V(f.x, 20, f.y), 1.3); this.onde(f.x, f.y, f.r, '#ff6a1f', .6); }
    else if (f.k === 'echo') { this.onde(f.e.x, f.e.y, 110, '#cfe0ff', .7); this.ball(hit(f.e), 46, '#cfe0ff', .35); }
    else if (f.k === 'dard') { const b = hit(f.e); this.bolt(V(f.u.x, 78, f.u.y), b, 1.6, '#ffd23f', .15); this.touche(b, 'rivet'); }
    else if (f.k === 'sortie') { this.onde(f.x, f.y, f.r, '#ffb24d', .6); this.puff(f.x, 8, f.y, 16, this.sol, { r: 18, r2: 60, a: .6, d: 1, sp: 110, haut: 30 }); }
    else if (f.k === 'tourelle') { const b = hit(f.e); this.bolt(V(f.x, 30, f.y), b, 1.6, '#ffb24d', .13); this.ball(V(f.x, 30, f.y), 9, '#ffc46a', .07, 2); this.touche(b, 'rivet'); }
    else if (f.k === 'epave') { this.ball(V(f.x, 30, f.y), 60, '#ffd23f', .5); this.onde(f.x, f.y, 70, '#ffd23f', .5); }
    else if (f.k === 'don' && f.fort) this.onde(f.u.x, f.u.y, 80, '#ffd23f', .5);
    else if (f.k === 'mine') this.explose(V(f.x, 16, f.y), .7);
    else if (f.k === 'souffle') { this.explose(V(f.x, 30, f.y), 1.7); this.onde(f.x, f.y, f.r, '#ff6a1f', .7); this.onde(f.x, f.y, f.r * .7, '#ffd23f', .5); }
    else if (f.k === 'coup') { const e = this.u.get(f.e); if (e) e.choc = .7; if (f.u) this.touche(hit(f.e), 'mortier'); }
    else if (f.k === 'leave') this.ball(V(f.u.x, 30, f.u.y), 44, '#cfd8d2', .35);
    else if (f.k === 'boom') { this.explose(V(f.x, 40, f.y), f.e.boss ? 1.8 : 1.15); this.tard(.35, () => this.explose(V(f.x + 18, 26, f.y - 10), .55)); this.tard(.85, () => { this.puff(f.x, 6, f.y, 12, this.sol, { r: 20, r2: 62, a: .5, d: 1.2, sp: 110, haut: 10 }); Sound.step(1); }); }
    else if (f.k === 'filet') { const c = V(f.x, 20, f.y); f.l.forEach(e => { this.bolt(V(e.x, 34, e.y), c, 4, '#d8c59a', .7).full = true; this.puff(e.x, 8, e.y, 6, this.sol, { r: 12, r2: 40, a: .5, d: .8, sp: 60 }); }); }
    else if (f.k === 'strike' && f.sol) { const b = hit(f.e); this.explose(b, .7); this.u.get(f.e).choc = .7; }
    else if (f.k === 'strike') { const b = hit(f.e); this.bolt(V(b.x - 60, 500, b.z - 90), b, 7, '#fff3cf', .3).full = true; this.explose(b, .8); this.u.get(f.e).choc = .7; }
    else if (f.k === 'spawn') this.ball(V(f.u.x, 30, f.u.y), 50, '#fff6dc', .4);
  },
  // Machine d'as : sa propre mise en scène. Tout tient en une seconde, le temps du gel de l'image (battle.js).
  signe(f, b, [k, c, n]) {
    const u = f.u, v = this.u.get(u), e = this.u.get(f.e), a = this.muzzle(u), G = f.op?.x > 1 ? 1.35 : 1, sol = V(b.x, 6, b.z), d = b.clone().sub(a).setY(0).normalize(), cote = V(-d.z, 0, d.x).multiplyScalar((q => (q.x - b.x) * -d.z + (q.z - b.z) * d.x > 0 ? -1 : 1)(this.spot(f.e, u))), pt = (x, y, z) => b.clone().addScaledVector(d, x).addScaledVector(cote, z).add(V(0, y, 0)), at = (t, g) => this.tard(t, g), R = q => (Math.random() - .5) * q;
    const trace = (p, q, w, t = .3, x = c) => { this.bolt(p, q, w * 2, x, t).full = true; this.bolt(p, q, w * .8, '#fffaf0', t * .8).full = true; }, fin = (t, g = 1) => at(t, () => { if (f.dmg) e.choc = 1; this.ball(b, 60 * G, c, .3, 2); this.onde(b.x, b.z, 190 * G, c, .7); this.explose(b, g * G); });
    v.recoil = 1; this.ball(a, 34, c, .2, 2);
    if (k === 'fonce') { v.fente = { t: 0, d: .95, x: b.x + d.x * 70, z: b.z + d.z * 70 }; for (let i = 0; i < 8; i++) at(i * .04, () => { const p = a.clone().lerp(b, i / 7); this.puff(p.x, 8, p.z, 4, this.sol, { r: 16, r2: 54, a: .55, d: .9, sp: 70, haut: 10 }); if (n > 1) this.onde(p.x, p.z, 40 + i * 9, c, .45); }); at(.2, () => { for (let i = 0; i < n; i++) trace(pt(-150, 6 + i * 16, (i - (n - 1) / 2) * 34), pt(120, 6 + i * 16, (i - (n - 1) / 2) * 34), 7, .5); }); fin(.3, .9); }
    else if (k === 'colis') { v.fente = { t: 0, d: .95, x: b.x - d.x * 60 + cote.x * 70, z: b.z - d.z * 60 + cote.z * 70 }; for (let i = 0; i < n; i++) at(.22 + i * .09, () => this.lance(pt(-50, 40, 60), pt((i - 1) * 34, -26, (i - 1) * 22), 'obus', 2.2, .22)); for (let i = 0; i < n; i++) at(.6 + i * .07, () => this.explose(pt((i - 1) * 44, 0, (i - 1) * 30), .55)); fin(.82, 1.05); }
    else if (k === 'derriere') { this.ball(V(u.x, 40, u.y), 80, c, .35, 2); this.puff(u.x, 30, u.y, 8, '#3a3346', { r: 20, r2: 70, a: .7, d: .8, sp: 50 }); v.fente = { t: 0, d: 1, x: b.x + d.x * 85, z: b.z + d.z * 85, saut: true }; at(.22, () => { this.ball(pt(85, 6, 0), 90, c, .35, 2); this.puff(b.x + d.x * 85, 30, b.z + d.z * 85, 6, '#3a3346', { r: 18, r2: 60, a: .6, d: .7, sp: 50 }); }); for (let i = 0; i < n; i++) at(.36 + i * .07, () => { const s = i % 2 ? 1 : -1; trace(pt(60, 44 - i * 8, -60 * s), pt(-60, -10 + i * 6, 60 * s), 5, .24); this.spark(b.x, b.y, b.z, 5, 280, c, 4); }); fin(.74, .8); }
    else if (k === 'cables') { for (let i = 0; i < n; i++) { const q = i / n * 6.283 + .4, p = b.clone().add(V(Math.cos(q) * 190, n > 5 ? 60 + (i % 3) * 70 : 200, Math.sin(q) * 190)); at(i * .34 / n, () => { this.lance(p, b.clone().add(V(R(16), R(24), R(16))), 'harpon', n > 5 ? .9 : 1.5, .16); at(.16, () => { this.bolt(p, b, n > 5 ? 1.6 : 3, c, .6).full = true; if (f.dmg) e.choc = Math.max(e.choc, .35); }); }); } at(.62, () => this.onde(b.x, b.z, 120, c, .25)); fin(.72, 1); }
    else if (k === 'angles') { const l = [[-170, 0], [0, -170], [170, 0], [0, 170]]; for (let i = 0; i < n; i++) at(i * .13, () => { const [x, z] = l[i], [X, Z] = l[(i + 1) % 4]; trace(pt(x, 0, z), pt(X, 0, Z), 1.8, .8 - i * .13); this.ball(pt(x, 0, z), 22, c, .3, 2); }); at(.54, () => { for (const [x, z] of l) trace(pt(x, 0, z), b, 3, .3); }); fin(.62, .95); }
    else if (k === 'rayon') { for (let i = 0; i < n; i++) at(i * .42, () => { const p = this.muzzle(u); v.recoil = 1; trace(p, b.clone().addScaledVector(d, 260), i ? 13 : 4, i ? .55 : .3); for (let j = 1; j < 7; j++) { const q = p.clone().lerp(b, j / 6); this.onde(q.x, q.z, 24 + 22 * i, c, .5); } if (!i) { this.spark(b.x, b.y, b.z, 10, 300, c, 5); if (f.dmg) e.choc = .5; } }); fin(.44, 1); }
    else if (k === 'caisses') { for (let i = 0; i < n; i++) { const der = i === n - 1, p = der ? b : pt(R(170), -28, R(170)); at(i * .09, () => this.lance(V(p.x - 20, 430, p.z), p, 'caisse', der ? 6 : 3.4, .24, () => { if (!der) { this.explose(p, .4); this.puff(p.x, 16, p.z, 4, c, { r: 7, r2: 20, a: .7, d: .7, sp: 90, haut: 50 }); } })); } fin(.72, 1.15); }
    else if (k === 'bordee') { for (let i = 0; i < n; i++) { const s = (i - (n - 1) / 2) * (n > 8 ? 26 : 40), p = pt(-300, 60, s * 1.6), q = pt(R(40), R(26), s * .55); at(i * .045 + (n > 8 ? 0 : .1), () => { this.ball(p, 20, c, .16, 2); this.lance(p, q, 'obus', 1.5, .24, () => { this.explose(q, .28); if (f.dmg) e.choc = Math.max(e.choc, .3); }); trace(p, q, 1.3, .22); }); } fin(.78, 1.05); }
    else if (k === 'cloches') { for (let i = 0; i < n; i++) at(i * (.66 / n), () => { this.onde(b.x, b.z, 70 + 170 * (i + 1) / n, c, .6); this.onde(u.x, u.y, 60 + 90 * (i + 1) / n, c, .5); this.ball(b.clone().add(V(0, 66, 0)), 24 + 2 * i, c, .1); if (f.dmg) e.choc = Math.max(e.choc, .3); }); at(.62, () => trace(V(b.x, 520, b.z), sol, 9, .4)); fin(.7, 1.1); }
    else if (k === 'tambour') { for (let i = 0; i < n; i++) at(i * .024, () => { const p = this.muzzle(u), q = pt(R(30), R(56), Math.sin(i * .7) * 46); v.recoil = 1; this.bolt(p, q, 2.8, i % 3 ? '#fff6dc' : c, .09).full = true; if (i % 2) this.ball(p, 15, c, .06, 2); else this.puff(q.x, q.y, q.z, 1, '#ffb04a', { r: 12, r2: 30, a: .9, d: .25, sp: 30 }); if (i % 5 === 0) { this.spark(q.x, q.y, q.z, 4, 280, c, 5); if (f.dmg) e.choc = Math.max(e.choc, .3); } }); fin(.78, .9); }
    else if (k === 'echo') { for (let i = 0; i < n; i++) { const q = i / n * 6.283, p = b.clone().add(V(Math.cos(q) * 150, 30, Math.sin(q) * 150)); at(i * .3 / n, () => { this.ball(p, 20, c, .5, 2); this.onde(p.x, p.z, 50, c, .5); }); at(.36 + i * .2 / n, () => { trace(p, b, 3, .3); if (f.dmg) e.choc = Math.max(e.choc, .4); }); } at(.2, () => this.onde(b.x, b.z, 150, c, .5)); fin(.62, .95); }
    else if (k === 'lames') { if (n < 5) v.fente = { t: 0, d: .95, x: b.x - d.x * 55, z: b.z - d.z * 55 }; for (let i = 0; i < n; i++) at(.2 + i * (.42 / n), () => { const q = i * 2.4 + .5, r = 120 * G, x = Math.cos(q) * r, y = Math.sin(q) * r * .55; trace(pt(0, 14 - y, -x), pt(0, 14 + y, x), n < 5 ? 5 : 3.4, .32); this.spark(b.x, b.y, b.z, 6, 320, c, 5); if (f.dmg) e.choc = Math.max(e.choc, .4); }); fin(.7, .9); }
    else if (k === 'colonne') { for (let i = 0; i < 20; i++) at(i * .034, () => { const q = i * .9, h = i * 9; this.puff(b.x + Math.cos(q) * 34, h, b.z + Math.sin(q) * 34, 4, [c, '#ffb04a', '#fff0b8'][i % 3], { r: 24, r2: 62, a: .85, d: .6, sp: 24, haut: 130 }); if (i % 4 === 0) { this.onde(b.x, b.z, 60 + i * 6, c, .4); if (f.dmg) e.choc = Math.max(e.choc, .4); } }); at(.3, () => trace(sol, V(b.x, 480, b.z), 22, .55)); fin(.72, 1.25); }
    else { this.nuit = .8; for (let i = 0; i < 6; i++) at(i * .05, () => this.puff(b.x + R(120), 40, b.z + R(120), 2, '#0a0d14', { r: 50, r2: 130, a: .8, d: .9, sp: 20, haut: 10 })); at(.5, () => trace(this.muzzle(u), b.clone().addScaledVector(d, 320), 5, .5)); fin(.56, .85); }
  },
  // Tir de Rupture, propre à chaque arme. Un coup manqué frappe le sol à côté.
  salve(f, b) {
    if (SIGNE[f.u.m.id]) return this.signe(f, b, SIGNE[f.u.m.id]);
    const a = this.muzzle(f.u), w = f.u.w.id, c = TEAM[f.u.team], v = this.u.get(f.u), e = this.u.get(f.e), autour = r => b.clone().add(V((Math.random() - .5) * r, (Math.random() - .5) * r * .6, (Math.random() - .5) * r)), touche = () => { if (f.dmg) e.choc = 1; }; v.recoil = 1; this.puff(a.x, a.y, a.z, 6, '#d9d4c8', { r: 10, r2: 40, a: .5, d: .8, sp: 40 });
    if (w === 'rivet') { for (let i = 0; i < 9; i++) this.tard(i * .045, () => { const p = autour(46); v.recoil = 1; this.ball(a, 9, '#ffe9a6', .07); this.bolt(a, p, 3.4, i % 3 ? '#fff6dc' : c, .1).full = true; this.puff(p.x, p.y, p.z, 2, '#ffb04a', { r: 12, r2: 26, a: .9, d: .3, sp: 30 }); this.spark(p.x, p.y, p.z, 4, 260, '#ffd27a', 5); }); this.tard(.42, () => { touche(); this.explose(b, .75); }); }
    else if (w === 'harpon') { this.lance(a, b, 'harpon', 2, .12); this.bolt(a, b, 15, c, .6).full = true; this.bolt(a, b, 6, '#dfeeff', .5).full = true; this.ball(a, 40, '#cfe6ff', .2, 2); for (let i = 1; i < 6; i++) { const p = a.clone().lerp(b, i / 6); this.tard(i * .02, () => this.onde(p.x, p.z, 26, c, .4)); } touche(); this.explose(b, .85); }
    else if (w === 'torche') { for (let i = 0; i < 16; i++) this.tard(i * .035, () => { const q = (i % 8 + 1) / 8, p = a.clone().lerp(b, q); this.puff(p.x, p.y, p.z, 4, ['#fff0b8', '#ffb04a', '#f07a2c'][i % 3], { r: 12 + 16 * q, r2: 30 + 34 * q, a: .85, d: .45, sp: 24 + 40 * q, haut: 20 }); }); this.tard(.3, () => { touche(); this.explose(b, .9); }); }
    else { for (let i = 0; i < 4; i++) { const p = i === 3 ? b : autour(110); p.y = 12; this.tard(i * .1, () => { this.lance(V(p.x - 70, 520, p.z - 60), p, 'obus', 1.8, .2, () => { if (i === 3) touche(); this.explose(p, i === 3 ? 1 : .5); }); }); } }
  },
  // Dégâts visibles : suie, fumée sous la moitié de la coque, bras gauche arraché et dos voûté sous le quart
  wear(v, u, dt) {
    const h = u.hp / u.maxhp, bas = h < .25; if (v.usure) v.usure.value = clamp(1 - h, 0, 1) * .72; v.mal = clamp((.5 - h) * 4, 0, 1);
    if (bas && !v.manchot && dt) { const p = v.body.localToWorld(V(0, .22, -.2)); this.spark(p.x, p.y, p.z, 9, 200, `hsl(${u.m.look.hue}, 36%, 47%)`, 9); this.spark(p.x, p.y, p.z, 8, 240, '#ffd27a', 4); }
    v.manchot = bas; if (h < .5 && dt && Math.random() < dt * (bas ? 10 : 4)) { const p = v.body.localToWorld(V(-.08, .25, 0)); const feu = bas && Math.random() < .3; this.puff(p.x, p.y, p.z, 1, feu ? '#ff9a3c' : '#3a3a3d', feu ? { r: 8, r2: 16, a: .8, d: .3, sp: 6, haut: 30 } : { r: 9, r2: bas ? 38 : 28, a: .45, d: 1.3, sp: 8, haut: 34 }); }
  },
  // Mise hors de combat : les genoux lâchent, la machine tombe, brûle un instant puis disparaît sous le sol
  wreck(v, u, dt) {
    if (v.chute === undefined) { v.chute = 0; v.manchot = true; v.mal = 1; if (v.usure) v.usure.value = .85; this.spark(v.root.position.x, 45, v.root.position.z, 14, 300, `hsl(${u.m.look.hue}, 36%, 42%)`, 13); }
    v.chute += dt; const t = v.chute; if (t > 3) return; v.root.visible = true; pose(v, 0, 0, 0, 0);
    const q = clamp((t - .3) / .6, 0, 1), k = q * q, saut = t > .9 && t < 1.2 ? Math.sin((t - .9) / .3 * Math.PI) * .07 : 0; v.root.rotation.z = (u.i % 2 ? 1 : -1) * (1.42 * k - saut); v.root.position.y = 12 * k - Math.max(0, t - 2.2) * 60;
    if (dt && Math.random() < dt * 14) this.puff(v.root.position.x + (Math.random() - .5) * 50, 18, v.root.position.z + (Math.random() - .5) * 30, 1, ...(Math.random() < .4 ? ['#ff9a3c', { r: 12, r2: 26, a: .8, d: .35, sp: 8, haut: 34 }] : ['#38373a', { r: 14, r2: 50, a: .5, d: 1.5, sp: 10, haut: 40 }]));
  },
  // Point de vue rapproché : le premier d'où aucun obstacle ne cache la machine, sinon en hauteur
  // Point de vue dégagé, et à l'intérieur du terrain : au-delà, le décor boucherait l'image
  clear(p, u) { return p.x > -10 && p.x < 1210 && p.z > -10 && p.z < 660 && this.s.obs.every(o => { const dx = u.x - p.x, dz = u.y - p.z, k = clamp(((o.x - p.x) * dx + (o.y - p.z) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(p.x + dx * k - o.x, p.z + dz * k - o.y) > o.r + 14 || (k > .8 && Math.hypot(p.x - o.x, p.z - o.y) > o.r + 60); }); },
  spot(u, e) {
    const h = clamp(this.u.get(u).top / 88, 1, 1.9), a = Math.atan2(e.y - u.y, e.x - u.x), s = (u.y > 320) === (Math.cos(a) > 0) ? -1 : 1, at = (f, d, y) => V(u.x + (Math.cos(a) * f - Math.sin(a) * d) * h, y * h, u.y + (Math.sin(a) * f + Math.cos(a) * d) * h);
    for (const [f, d] of [[95, 105], [95, -105], [135, 45], [135, -45], [20, 140], [20, -140], [-70, 125], [-70, -125]]) { const p = at(f, d * s, 30); if (this.clear(p, u)) return p; }
    return at(70, 80 * s, 165);
  },
  // Ralenti de fin de combat : terrain sans repères, caméra sur l'attaquant puis sur la cible
  rejoue(u, e, d) { this.film = true; this.fete = null; this.fx.forEach(f => { this.sc.remove(f.m); drop(f.m); if (f.cable) { this.sc.remove(f.cable); drop(f.cable); } }); this.fx = []; this.suite = []; this.puf.forEach(b => { b.t = 0; }); this.bit.forEach(b => { b.t = 0; }); for (const [q, v] of this.u) { if (q.dead) v.chute = 9; v.px = q.x; v.py = q.y; v.salut = 0; v.tombe = null; } this.focus(u, e); Object.assign(this.cine, { d, t: .4, garde: true }); },
  // Victoire : les machines encore debout lèvent leur arme, caméra sur la meilleure
  salue(u, d) { this.film = true; this.focus(u, { x: u.x + Math.cos(u.a) * 100, y: u.y + Math.sin(u.a) * 100 }); Object.assign(this.cine, { d: d + .4, garde: true, haut: 20 }); const q = this.cine; q.p.x += (q.p.x - u.x) * .6; q.p.z += (q.p.z - u.y) * .6; this.fete = u.team; },
  impact(e, u) { const c = this.cine; if (!c) return; this.focus(e, u); Object.assign(this.cine, { d: c.d, t: Math.max(.4, c.t), garde: true }); },
  focus(u, e, cote = 0) { this.cine = { u, e, t: 0, d: 1.7, p: this.spot(u, e), cote }; },
  // Objectif de mission : cercle au sol à la couleur du camp qui avance, camion, capsules parachutées
  pose_but(s) {
    const o = s.obj; this.but = null; if (!o) return; const g = new T.Group(), b = this.but = { g, caps: new Map() }; this.sc.add(g);
    if (o.k !== 'ravit') { b.bord = new T.Mesh(new T.RingGeometry(o.r - 5, o.r, 72), flat('#fff', .9)); b.fond = new T.Mesh(new T.CircleGeometry(o.r - 5, 60), flat('#fff', .16)); for (const m of [b.bord, b.fond]) { m.rotation.x = -Math.PI / 2; m.position.y = 1.6; g.add(m); } }
    if (o.k === 'convoi') { b.camion = piece('ob-convoi', 118); g.add(b.camion); b.route = new T.Mesh(new T.PlaneGeometry(980, 7), flat('#fff', .35)); b.route.rotation.x = -Math.PI / 2; b.route.position.set(600, 1.4, o.y); this.sc.add(b.route); }
    if (o.k === 'ravit') { b.pool = [0, 1].map(() => { const m = piece('ob-ravitaillement', 46), h = new T.Mesh(new T.RingGeometry(34, 42, 48), flat('#8dffb0', .9)); h.rotation.x = -Math.PI / 2; h.position.y = 1.8; const q = new T.Group(); q.add(m, h); q.userData = { m, h }; q.visible = false; g.add(q); return q; }); }
  },
  // Tourelles, caisses et sol en feu posés par les capacités
  bouge_sol(s, dt) {
    const l = this.poses ??= new Map(), vus = new Set();
    for (const q of s.sol) {
      if (q.k === 'feu') { if (dt && Math.random() < dt * 11) this.puff(q.x + (Math.random() - .5) * 34, 5, q.y + (Math.random() - .5) * 34, 1, Math.random() < .5 ? '#ffb04a' : '#e2662c', { r: 7, r2: 17, a: .75, d: .5, sp: 8, haut: 34 }); continue; }
      if (q.k === 'nuage') { if (dt && Math.random() < dt * 22) { const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * q.r; this.puff(q.x + Math.cos(a) * d, 14, q.y + Math.sin(a) * d, 1, '#dfe3e4', { r: 26, r2: 70, a: .42, d: 1.7, sp: 10, haut: 16 }); } continue; }
      if (q.k === 'dock') { if (dt && Math.random() < dt * 14) { const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * q.r; this.puff(q.x + Math.cos(a) * d, 8, q.y + Math.sin(a) * d, 1, '#8dffb0', { r: 4, r2: 9, a: .9, d: 1, sp: 3, haut: 60 }); } continue; }
      if (q.k === 'boulet') { vus.add(q.id); let b = l.get(q.id); if (!b) { b = new T.Group(); const c = own(new T.MeshLambertMaterial({ color: '#33383a' })), m = new T.Mesh(new T.SphereGeometry(46, 18, 12), c), f = new T.Mesh(new T.CylinderGeometry(4, 4, 700, 6), c); m.position.y = 48; f.position.y = 440; b.add(m, f); this.sc.add(b); l.set(q.id, b); } b.position.set(q.x, 0, q.y); if (dt && q.y > 0 && q.y < 640) this.puff(q.x + (Math.random() - .5) * 60, 6, q.y, 1, this.sol, { r: 14, r2: 44, a: .5, d: .7, sp: 40 }); continue; }
      const f = q.k === 'tourelle' ? ['ar-rivet', 58] : q.k === 'caisse' ? ['ob-ravitaillement', 40] : null; if (!f && q.k !== 'mur') continue; vus.add(q.id); let g = l.get(q.id);
      if (!g) { g = new T.Group(); if (q.k === 'mur') { const c = own(new T.MeshLambertMaterial({ color: '#8d8a80' })), j = own(new T.MeshLambertMaterial({ color: '#d99a2b' })); for (let i = -1; i < 2; i++) { const p = new T.Mesh(new T.BoxGeometry(20, 84, 32), c), b = new T.Mesh(new T.BoxGeometry(24, 9, 33), j); p.position.set(0, 42, i * 33); b.position.set(0, 74, i * 33); g.add(p, b); } g.position.set(q.x, 0, q.y); g.rotation.y = -q.a; if (q.app) g.scale.z = q.r / 48; this.sc.add(g); l.set(q.id, g); this.puff(q.x, 6, q.y, 12, this.sol, { r: 14, r2: 48, a: .55, d: .9, sp: 70 }); continue; } const m = piece(...f); if (q.k === 'tourelle') { m.position.y = 26; const p = new T.Mesh(new T.CylinderGeometry(7, 13, 24, 8), own(new T.MeshLambertMaterial({ color: '#4d5257' }))); p.position.y = 12; g.add(p); } const h = new T.Mesh(new T.RingGeometry(22, 27, 32), flat(TEAM[q.team], .9)); h.rotation.x = -Math.PI / 2; h.position.y = 2; g.add(m, h); g.position.set(q.x, 0, q.y); this.sc.add(g); l.set(q.id, g); }
      if (q.k === 'tourelle') g.rotation.y = -q.a;
    }
    // Essaim de la Ruche : trois drones en ronde autour d'elle
    for (const u of s.units) if (!u.dead && Engine.enCap(u, 'essaim')) { const id = 'e' + u.team + u.i; vus.add(id); let g = l.get(id); if (!g) { g = new T.Group(); for (let i = 0; i < 3; i++) g.add(new T.Mesh(new T.OctahedronGeometry(8), own(new T.MeshLambertMaterial({ color: '#e8b23a' })))); this.sc.add(g); l.set(id, g); } g.position.set(u.x, 0, u.y); g.children.forEach((m, i) => { const a = this.t * 3 + i * 2.1; m.position.set(Math.cos(a) * 48, 74 + 7 * Math.sin(this.t * 5 + i), Math.sin(a) * 48); m.rotation.y = -a; }); }
    // Sous le sol, seule la terre remuée trahit la machine
    for (const u of s.units) if (dt && Engine.enCap(u, 'terrier') && Math.random() < dt * 16) this.puff(u.x, 5, u.y, 1, this.sol, { r: 12, r2: 34, a: .6, d: .7, sp: 24, haut: 12 });
    for (const [id, g] of l) if (!vus.has(id)) { this.sc.remove(g); g.children.forEach(m => { if (m.isMesh) drop(m); }); l.delete(id); }
  },
  bouge_but(s, dt) {
    const o = s.obj, b = this.but; if (!b) return; const c = o.who === 0 ? TEAM[0] : o.who === 1 ? TEAM[1] : '#f2ead6';
    if (b.bord) { b.g.position.set(o.x, 0, o.y); b.bord.material.color.set(c); b.fond.material.color.set(c); b.fond.material.opacity = .13 + (o.who === 0 || o.who === 1 ? .07 * Math.sin(this.t * 5) : 0); }
    if (b.camion && o.who === 0 && dt && Math.random() < dt * 14) this.puff(o.x - 50, 5, o.y + (Math.random() - .5) * 26, 1, this.sol, { r: 6, r2: 24, a: .35, d: .8, sp: 14, haut: 10 });
    if (b.pool) b.pool.forEach((q, i) => { const l = o.l.find(l => l.id % 2 === i); q.visible = !!l; if (!l) return; if (q.userData.id !== l.id) { q.userData.id = l.id; q.userData.t = 0; } const u = q.userData; u.t += dt; const k = Math.min(1, u.t / .7); if (k === 1 && !u.sol) { u.sol = 1; this.puff(l.x, 5, l.y, 8, this.sol, { r: 12, r2: 40, a: .45, d: .9, sp: 60, haut: 8 }); } else if (k < 1) u.sol = 0; q.position.set(l.x, 0, l.y); u.m.position.y = (1 - k) * (1 - k) * 420; u.h.scale.setScalar(1 + .12 * Math.sin(this.t * 4)); });
  },
  render(sel, dt, shake, live) {
    const s = this.s, c = this.cam; this.t += dt; this.bouge_but(s, dt); this.bouge_sol(s, dt); Effets.frame(dt, live && !this.film); Lieu3D.frame(this, s, dt);
    // Fanal noir : la lumière tombe avant le tir, puis revient d'un coup
    if (this.nuit) { this.nuit = Math.max(0, this.nuit - dt); const k = this.nuit > .24 ? .1 : 1 - .9 * this.nuit / .24; this.sun.intensity = 2.5 * k; this.sc.children[0].intensity = 1.5 * k; const q = this.ciel ??= this.sc.background.clone(); this.sc.background.copy(q).multiplyScalar(k); this.sc.fog.color.copy(this.sc.background); if (!this.nuit) this.ciel = null; }
    // Sous 54 images/s de moyenne sur 45 images : définition réduite.
    // Fait avant le dessin, car changer la taille efface l'image.
    if (dt && !this.banc) this.load.push(dt);
    if (this.load.length >= 45) { const m = this.load.reduce((a, b) => a + b, 0) / this.load.length; this.load = []; if (m > 1 / 54) { if (this.pr > 1) { this.best = this.pr = Math.max(1, this.pr - .25); this.r.setPixelRatio(this.pr); this.r.setSize(this.w, this.h, false); this.keep(); } } }
    for (const [u, v] of this.u) {
      const on = !u.dead; v.root.visible = on; v.ring.visible = v.pivot.visible = on && !this.film; if (v.mark) { v.mark.visible = on && !this.film; v.knob.visible = on && !this.film && u.ctrl === 0; } if (!on && u.aid) { v.px = u.x; v.py = u.y; continue; }
      if (!on) { v.px = u.x; v.py = u.y; this.wreck(v, u, dt); continue; }
      if (v.chute !== undefined) { v.chute = undefined; v.root.rotation.z = 0; } this.wear(v, u, live ? dt : 0);
      const m = Math.hypot(u.x - v.px, u.y - v.py); v.px = u.x; v.py = u.y; if (live && dt) { v.phase += Math.min(m, 20) * .09; const n = Math.floor(v.phase / Math.PI + .5); if (v.pasN !== undefined && n !== v.pasN && v.walk > .3) this.pas(v, u, n); v.pasN = n; v.walk += (clamp(m / dt / 45, 0, 1) - v.walk) * Math.min(1, dt * 9); } v.recoil = Math.max(0, v.recoil - dt * 7); v.choc = Math.max(0, v.choc - dt * 2.2); v.wind += ((u.wind ? 1 : 0) - v.wind) * Math.min(1, dt * 7);
      v.haut = (v.haut || 0) + ((u.capD > 0 ? { vol: 46, terrier: -150 }[u.m.cap.k] || 0 : 0) - (v.haut || 0)) * Math.min(1, dt * 5); v.root.position.set(u.x, v.haut + Effets.chute(v, u, live ? dt : 0), u.y); v.root.rotation.y = -u.a; const F = v.fente; if (F) { if ((F.t += dt) >= F.d) v.fente = null; else { const ez = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, q = F.saut ? +(F.t > .2 && F.t < F.d - .15) : ez(F.t / .26) * (1 - ez((F.t - F.d + .24) / .24)); v.root.position.x += (F.x - u.x) * q; v.root.position.z += (F.z - u.y) * q; if (F.saut && q) v.root.rotation.y += Math.PI; } }
      if (this.fete === u.team && this.film) { v.salut = (v.salut || 0) + dt * 2.6; if (dt && Math.random() < dt * 9) this.spark(u.x + (Math.random() - .5) * 60, 120, u.y + (Math.random() - .5) * 60, 2, 160, TEAM[u.team], 6); }
      pose(v, this.t + u.i, v.fente && !v.fente.saut ? 1 : v.walk, v.recoil, v.wind); v.ring.position.set(u.x, 4, u.y);
      const k = this.E.reach(u) / 1000; v.pivot.position.x = u.x; v.pivot.position.z = u.y; v.pivot.rotation.y = -u.a; v.zone.geometry = area(u.w); v.zone.scale.set(k, u.w.shape === 'lane' ? 1 : k, 1); v.zone.material.opacity = u.team ? (u.wind ? .42 : u.target ? .14 : .05) : u.i === sel ? .3 : .12;
      if (v.mark) { v.mark.position.set(u.tx, 0, u.ty); v.mark.rotation.y = -u.ta; v.mark.children[0].material.opacity = u.i === sel ? .95 : .45; const h = this.handle(u); v.knob.position.set(h.x, 6, h.y); }
      if (v.smoke && live && dt && Math.random() < dt * 9) { const p = v.body.localToWorld(v.smoke.clone()); this.puff(p.x, p.y, p.z, 1, '#4b4a4c', { r: 7, r2: 26, a: .4, d: 1.1, sp: 5, haut: 30 }); }
      // Charge d'une Rupture : une lueur enfle au bout du canon et aspire des filets de lumière
      if (u.wind) { const p = this.muzzle(u), l = v.lueur ??= this.trait(p, p, 1, TEAM[u.team], 2), q = l.material.uniforms; l.visible = true; q.a.value.copy(p); q.b.value.copy(p); q.w.value = (10 + 34 * v.wind) * (1 + .12 * Math.sin(this.t * 38)); q.o.value = .35 + .65 * v.wind; if (live && dt && Math.random() < dt * 26) { const e = V((Math.random() - .5) * 70, (Math.random() - .5) * 60, (Math.random() - .5) * 70); this.bolt(p.clone().add(e), p, 1.1, TEAM[u.team], .22); } } else if (v.lueur) v.lueur.visible = false;
      // Machine d'as en charge : ondes au sol à sa couleur
      if (u.wind && live && dt && SIGNE[u.m.id] && (v.onde = (v.onde || 0) - dt) <= 0) { v.onde = .22; this.onde(u.x, u.y, 95 * v.gros, SIGNE[u.m.id][1], .55); this.spark(u.x, 10, u.y, 3, 200, SIGNE[u.m.id][1], 4); }
    }
    const up = V(0, 1, 0), M = this.M ??= new T.Matrix4(), Q = this.Q ??= new T.Quaternion(), Z = this.Z ??= V(), D = this.D ??= V(); let alive = false;
    this.fx = this.fx.filter(f => { f.t -= dt; if (f.t <= 0) { this.sc.remove(f.m); drop(f.m); if (f.cable) { this.sc.remove(f.cable); drop(f.cable); } if (f.f) this.tard(0, f.f); return false; } const q = 1 - f.t / f.d, un = f.m.material?.uniforms; if (f.k === 'onde') { f.m.scale.setScalar(f.r * (.25 + .75 * Math.sqrt(q))); f.m.material.opacity = .8 * (1 - q * q); } else if (f.k === 'ball') { un.w.value = f.r * (.45 + .55 * Math.sqrt(q)); un.o.value = 1 - q * q; } else if (f.k === 'objet') { const at = x => f.a.clone().lerp(f.b, x).add(V(0, Math.sin(x * Math.PI) * f.arc, 0)), p = at(q), d = at(Math.min(1, q + .02)).sub(at(Math.max(0, q - .02))); f.m.position.copy(p); if (d.lengthSq() > .01) f.m.quaternion.setFromUnitVectors(up, d.normalize()); if (f.cable) f.cable.material.uniforms.b.value.copy(p); else if (live) this.puff(p.x, p.y, p.z, 1, q < .3 ? '#ffb04a' : '#c9c4ba', { r: 5 * f.gros, r2: 17 * f.gros, a: .5, d: .5, sp: 3, haut: 4 }); } else { const at = t => f.a.clone().lerp(f.b, t).add(V(0, Math.sin(t * Math.PI) * (f.arc || 0), 0)), a = f.full ? f.a : at(Math.max(0, q - .25)), b = f.full ? f.b : at(Math.min(1, q + .1)); un.a.value.copy(a); un.b.value.copy(b); un.w.value = f.w * 3.2 * (f.full ? 1 - q * .7 : 1); un.o.value = f.full ? 1 - q * q : 1; } return true; });
    this.bit.forEach((b, i) => { if (b.t > 0) { alive = true; b.t -= dt; b.v.y -= 420 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < 2) { b.p.y = 2; b.v.multiplyScalar(.5); b.v.y *= -.4; } } let z = b.t > 0 ? b.s * b.t / b.d : 0; if (b.s > 7) { if (this.cine) z *= .5; Q.set(Math.sin(i + b.t * 7), Math.cos(i * 2 + b.t * 5), Math.sin(i * 3), 1).normalize(); Z.set(z * .8, z * .28, z * .5); } else { const l = b.v.length(); Q.setFromUnitVectors(up, l > 1 ? D.copy(b.v).divideScalar(l) : up); Z.set(z * .2, z * (.3 + Math.min(2.6, l * .012)), z * .2); } M.compose(b.p, Q, Z); this.bits.setMatrixAt(i, M); }); this.bits.visible = alive; if (alive) this.bits.instanceMatrix.needsUpdate = true;
    if (this.suite.length) { const l = this.suite; this.suite = []; for (const q of l) if ((q.t -= dt) <= 0) q.f(); else this.suite.push(q); }
    const [np, nc, nt] = this.na; let vifs = 0; for (let i = 0; i < NB; i++) { const b = this.puf[i]; if (b.t > 0) { b.t -= dt; const f = Math.max(0, 1 - dt * 2.6); b.v.x *= f; b.v.z *= f; b.p.addScaledVector(b.v, dt); } const o = b.t > 0; if (o) { vifs++; const q = 1 - b.t / b.d; np.setXYZ(i, b.p.x, b.p.y, b.p.z); nc.setXYZW(i, b.c.r, b.c.g, b.c.b, b.a * (1 - q) * Math.min(1, q * 9 + .3)); nt.setX(i, b.r + (b.r2 - b.r) * Math.sqrt(q)); } else nc.setW(i, 0); }
    this.nuage.visible = vifs > 0; if (vifs) { np.needsUpdate = nc.needsUpdate = nt.needsUpdate = true; this.nuage.material.uniforms.h.value = this.h * this.pr; }
    // Caméra : plan large, ou rapprochée au départ d'une Rupture
    const pos = this.home.clone(), look = this.look.clone(); let fov = 30;
    if (this.cine) { const q = this.cine; q.t += dt; if (q.t >= q.d || (q.u.dead && !q.garde)) this.cine = null; else { const e = clamp(Math.min(q.t / .4, (q.d - q.t) / .35), 0, 1), k = e * e * (3 - 2 * e), h = clamp(this.u.get(q.u).top / 88, 1, 1.9); pos.lerp(q.p, k); look.lerp(V(q.u.x, 46 * h + (q.haut || 0), q.u.y), k); fov = 30 + 12 * k; if (q.cote) { const haut = this.h > this.w; c.setViewOffset(this.w, this.h, haut ? 0 : -q.cote * .17 * k * this.w, haut ? -.26 * k * this.h : 0, this.w, this.h); } } }
    if (!this.cine?.cote && c.view?.enabled) c.clearViewOffset();
    if (this.cine) for (const [u, v] of this.u) if (u !== this.cine.u && !u.dead) { const dx = this.cine.u.x - pos.x, dz = this.cine.u.y - pos.z, k = clamp(((u.x - pos.x) * dx + (u.y - pos.z) * dz) / (dx * dx + dz * dz), 0, 1); if (k < .97 && Math.hypot(pos.x + dx * k - u.x, pos.z + dz * k - u.y) < 62) v.root.visible = false; }
    const gros = this.cine && this.cine.u; if (gros !== this.gros) { this.u.get(this.gros)?.pres?.(false); this.u.get(gros)?.pres?.(true); this.gros = gros; }
    if (shake) pos.add(V((Math.random() - .5) * shake * 1.5, (Math.random() - .5) * shake * 1.5, 0)); c.position.copy(pos); if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix(); } c.lookAt(look); c.updateMatrixWorld(); this.r.render(this.sc, c);
  },
  // Planche de contrôle : toutes les machines, au repos, en marche de profil, en visée de trois quarts (tests)
  poses(cv, from, fin) {
    const r = new T.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }); r.setSize(1180, 820); r.setScissorTest(true);
    MACHINES.slice(from, from + 5).forEach((m, i) => [[0, 0, 0, 0, -.7], [1.4, 1, 0, 0, 0], [4.4, 1, 0, 1, 2.3]].forEach(([ph, w, k, wi, a], j) => { const sc = new T.Scene(), v = mech(m, i % 2, fin), c = new T.PerspectiveCamera(26, 236 / 273, 5, 900), q = [i * 236, (2 - j) * 273, 236, 273]; sc.background = new T.Color('#aeb8bd'); sc.add(new T.HemisphereLight('#fff6e6', '#4b4a55', 1.6)); const d = new T.DirectionalLight('#fff', 2.5); d.position.set(80, 120, 90); sc.add(d, v.root); v.phase = ph; pose(v, 1, w, k, wi); v.root.rotation.y = a;
      c.position.set(0, 75, 300); c.lookAt(0, 56, 0); r.setViewport(...q); r.setScissor(...q); r.render(sc, c); }));
  },
  // Studio (outils/portraits.cjs) : une machine posée, sur fond transparent, à faire repeindre pour sa carte
  studio(m, o, w = 1152, h = 864) {
    const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), sc = new T.Scene(), v = mech(m, null), c = new T.PerspectiveCamera(o.fov || 38, w / h, 5, 900); r.setSize(w, h, false); r.setClearColor(0, 0);
    v.phase = o.ph || 0; pose(v, 1, o.w || 0, 0, o.wind || 0); for (const [i, q] of Object.entries(o.b || {})) { const e = v.bones[i].rotation; e.set(e.x + q[0], e.y + q[1], e.z + q[2]); } v.root.rotation.set(o.rx || 0, -Math.PI / 2 + o.a, 0, 'XYZ'); sc.add(v.root);
    sc.add(new T.HemisphereLight('#dfe8ff', '#3a3440', 1.1)); for (const [q, k, x, y, z] of [['#fff1d8', 3, 120, 150, 120], [o.c || '#ff9a5a', 3.2, -140, 60, -110]]) { const d = new T.DirectionalLight(q, k); d.position.set(x, y, z); sc.add(d); }
    const e = extent(v), k = e.top / 100, tete = new T.Vector3(), main = new T.Vector3(); v.bones[1].getWorldPosition(tete); v.bones[3].getWorldPosition(main);
    c.position.set(o.cam[0] * k, o.cam[1] * k, o.cam[2] * k); c.lookAt(tete.x + (o.vx || 0) * k, tete.y + (o.vy || 0) * k, tete.z); r.render(sc, c); const u = r.domElement.toDataURL('image/png'); drop(sc); r.dispose(); r.forceContextLoss(); return u;
  },
  // Accueil : l'équipe dans son hangar. `noms` : étiquettes à placer sous chaque machine ; `on(i)` : machine touchée
  hangar(cv, list, noms, on) {
    if (!LIEUX.quai) return null; let r; try { r = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'low-power' }); } catch { return null; }
    let g = 11; const R = () => (g = g * 16807 % 2147483647) / 2147483647, sc = new T.Scene(), c = new T.PerspectiveCamera(30, 1, 5, 2500), calm = matchMedia('(prefers-reduced-motion: reduce)').matches; sc.background = new T.Color('#171c20'); sc.fog = new T.Fog('#171c20', 420, 900); sc.add(hangar(R));
    r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = .92; const env = atelier(r); sc.environment = env.texture; sc.environmentIntensity = 1;
    sc.add(new T.HemisphereLight('#dfe8f2', '#3a322c', .45)); for (const [q, k, x, y, z] of [['#ffe3b5', 2.9, 130, 210, 130], ['#8fb6e0', 2.6, -170, 110, -120]]) { const d = new T.DirectionalLight(q, k); d.position.set(x, y, z); sc.add(d); }
    const o = document.createElement('canvas'); o.width = o.height = 64; const x2 = o.getContext('2d'), gr = x2.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x2.fillStyle = gr; x2.fillRect(0, 0, 64, 64); const ot = new T.CanvasTexture(o);
    const V3 = list.map((m, i) => { if (!m) return null; const v = mech(m, null), x = (i - 1) * 105, z = i === 1 ? 26 : 0; v.phase = 0; v.repos = i + 1; tole(v.root); v.root.position.set(x, 0, z); v.root.rotation.y = -Math.PI / 2 + [.42, 0, -.42][i]; pose(v, i, 0, 0, 0); const bas = new T.Box3(); for (v.leve = 0; v.leve < 1.3; v.leve += .08) { pose(v, i, 0, 0, 0); v.root.updateMatrixWorld(true); if (!v.gm.children.length || bas.setFromObject(v.gm, true).min.y > 5) break; } /* arme longue : le coude se plie jusqu'à dégager le sol */ const e = extent(v), k = Math.min(1, 104 / e.top, 47 / Math.max(1, Math.min(e.wide - Math.abs(x), 60))); v.root.scale.multiplyScalar(k); sc.add(v.root); const s = new T.Mesh(new T.PlaneGeometry(96, 78), own(new T.MeshBasicMaterial({ map: ot.clone(), transparent: true, depthWrite: false }))); s.material.map.needsUpdate = true; s.rotation.x = -Math.PI / 2; s.position.set(x, 1, z); sc.add(s); return v; });
    let id = 0, a = 0, but = 0, drag = null, move = 0, W = 0, H = 0, net = Math.min(2, devicePixelRatio || 1), lent = 0, vues = 0; const ray = new T.Raycaster(), tail = () => { const w = cv.clientWidth, h = cv.clientHeight; if (!w || (w === W && h === H)) return; W = w; H = h; r.setPixelRatio(net); r.setSize(w, h, false); c.aspect = w / h; c.fov = 30; c.updateProjectionMatrix(); };
    const vue = () => { const d = Math.max(345, 350 / (2 * Math.tan(c.fov * Math.PI / 360) * c.aspect)); c.position.set(Math.sin(a) * d, 34 + d * .03, Math.cos(a) * d); c.lookAt(0, c.aspect < 1 ? 50 : 43, 0); sc.fog.near = d + 80; sc.fog.far = d + 620; };
    const place = () => noms.forEach((n, i) => { if (!n) return; const p = V((i - 1) * 105, 0, i === 1 ? 62 : 44).project(c); n.style.transform = `translate(-50%,0) translate(${(p.x * .5 + .5) * W}px,${(.5 - p.y * .5) * H}px)`; });
    cv.onpointerdown = e => { drag = e.clientX; move = 0; cv.setPointerCapture(e.pointerId); }; cv.onpointermove = e => { if (drag === null) return; move += Math.abs(e.clientX - drag); but = clamp(but - (e.clientX - drag) * .003, -.42, .42); drag = e.clientX; };
    cv.onpointerup = e => { if (drag !== null && move < 8) { const b = cv.getBoundingClientRect(); c.updateMatrixWorld(); ray.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), c); const t = -(ray.ray.origin.z - 10) / ray.ray.direction.z, x = ray.ray.origin.x + ray.ray.direction.x * t; if (Math.abs(x) < 158) on(clamp(Math.round(x / 105) + 1, 0, 2)); } drag = null; }; cv.onpointercancel = () => { drag = null; };
    haute(list); const attend = new Set(V3.map((v, i) => (v ? i : -1)).filter(i => i >= 0));
    let last = 0; const loop = t => { id = requestAnimationFrame(loop); if (document.hidden || t - last < 30) return; const dt = Math.min(.1, (t - last) / 1000); last = t; if (net > 1.5) { lent += dt; if (++vues === 60) { if (lent > 3) { net = 1.5; W = 0; } lent = vues = 0; } } tail(); if (!W) return; for (const i of attend) if (enHaut(V3[i], list[i])) { attend.delete(i); break; } a += (but + (calm ? 0 : Math.sin(t / 5200) * .06) - a) * Math.min(1, dt * 5); vue(); V3.forEach((v, i) => v && pose(v, calm ? 0 : t / 1000 + i * 1.7, 0, 0, 0)); c.updateMatrixWorld(); place(); r.render(sc, c); }; id = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(id); drop(sc); ot.dispose(); env.dispose(); r.dispose(); r.forceContextLoss(); };
  },
  // Ouverture de caisse : le pont roulant la dépose dans le hangar, les gyrophares montent jusqu'à la couleur de la rareté,
  // les verrous lâchent un par un, les parois tombent et la machine sort de la vapeur
  crate(cv, card, tone, on) {
    if (!CAISSE.panneau || !LIEUX.quai) return null; let r; try { r = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); } catch { return null; }
    const sc = new T.Scene(), v = card.type === 'machine' ? mech(card, null) : null, w = 104, h = 118, rare = card.r, lin = x => clamp(x, 0, 1), ez = x => { x = lin(x); return x * x * (3 - 2 * x); }; let g = 7; sc.background = new T.Color('#14191d'); sc.fog = new T.Fog('#14191d', 520, 1100); sc.add(hangar(() => (g = g * 16807 % 2147483647) / 2147483647, true));
    const hemi = new T.HemisphereLight('#cfdcea', '#40372f', .95), sun = new T.DirectionalLight('#ffe6bf', 2.1), dos = new T.DirectionalLight(tone, .2), coeur = new T.PointLight(tone, 0, 520, 0); sun.position.set(130, 240, 190); dos.position.set(-90, 120, -160); coeur.position.set(0, 60, -10); sc.add(hemi, sun, dos, coeur);
    // La caisse : quatre parois à charnières et un couvercle, textures dehors et dedans, cadres et barres en relief
    const mat = (t, c) => own(new T.MeshLambertMaterial({ map: t.clone(), color: c })), fer = own(new T.MeshLambertMaterial({ color: '#3b4147' })), ton = '#c9c6ba', ext = mat(CAISSE.panneau, ton), int = mat(CAISSE.interieur, '#d8d8d8'), toit = mat(CAISSE.couvercle, ton), box = new T.Group(); sc.add(box); for (const m of [ext, int, toit]) m.map.needsUpdate = true;
    const barre = (to, a, b, c, x, y, z, m = fer) => { const q = new T.Mesh(new T.BoxGeometry(a, b, c), m); q.position.set(x, y, z); to.add(q); return q; }, lampes = [];
    const parois = [0, 1, 2, 3].map(i => { const p = new T.Group(), a = i * Math.PI / 2, corps = new T.Mesh(new T.BoxGeometry(w, h, 5), [fer, fer, fer, fer, ext, int]); corps.position.set(0, h / 2, -2.5); p.add(corps); for (const c of [-1, 1]) { barre(p, 6, h, 8, c * (w / 2 - 3), h / 2, -1); barre(p, 3.4, h * .8, 3, c * 17, h / 2, 1.6); } for (const y of [3, h - 3]) barre(p, w, 6, 8, 0, y, -1); p.position.set(Math.sin(a) * w / 2, 0, Math.cos(a) * w / 2); p.rotation.order = 'YXZ'; p.rotation.y = a; box.add(p); return p; });
    const couv = new T.Group(); { const q = new T.Mesh(new T.BoxGeometry(w + 6, 7, w + 6), [fer, fer, toit, fer, fer, fer]); couv.add(q); for (const a of [-1, 1]) for (const b of [-1, 1]) { const l = barre(couv, 6, 7, 6, a * (w / 2 - 6), 7, b * (w / 2 - 6), own(new T.MeshBasicMaterial({ color: '#30363a' }))); lampes.push(l); const c = barre(couv, .9, 420, .9, a * w * .22, 208, b * w * .22); c.rotation.set(b * .1, 0, -a * .1); } } couv.position.y = h + 4; box.add(couv);
    barre(box, w - 4, 4, w - 4, 0, 2, 0); const lueur = own(new T.MeshBasicMaterial({ color: tone, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })), noyau = new T.Mesh(new T.BoxGeometry(w + .6, h - 1, w + .6), lueur); noyau.position.y = h / 2; box.add(noyau);
    // Ombre de contact et halos : un même dégradé rond
    const o = document.createElement('canvas'); o.width = o.height = 128; const x2 = o.getContext('2d'), gr = x2.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, '#fff'); gr.addColorStop(.4, 'rgba(255,255,255,.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x2.fillStyle = gr; x2.fillRect(0, 0, 128, 128);
    const rond = (c, a, add) => own(new T.MeshBasicMaterial({ map: new T.CanvasTexture(o), color: c, transparent: true, opacity: a, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, fog: false })), ombre = new T.Mesh(new T.PlaneGeometry(230, 230), rond('#000', 0)); ombre.rotation.x = -Math.PI / 2; ombre.position.y = 1.2; sc.add(ombre); const halo = new T.Mesh(new T.PlaneGeometry(560, 560), rond(tone, 0, true)); halo.position.set(0, 70, -70); sc.add(halo);
    const rayons = new T.Group(), n = [0, 0, 7, 11][rare]; for (let i = 0; i < n; i++) { const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(520, -20); s.lineTo(520, 20); const m = new T.Mesh(new T.ShapeGeometry(s), own(new T.MeshBasicMaterial({ color: tone, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, forceSinglePass: true, fog: false }))); m.rotation.z = i * Math.PI * 2 / n; rayons.add(m); } rayons.position.set(0, 66, -74); sc.add(rayons);
    // Vapeur, poussière et étincelles
    const ng = new T.BufferGeometry(), att = (k, l) => { const a = new T.BufferAttribute(new Float32Array(NB * l), l); a.setUsage(T.DynamicDrawUsage); ng.setAttribute(k, a); return a; }, [np, nc, nt] = [att('position', 3), att('teinte', 4), att('taille', 1)], nuage = new T.Points(ng, bouffee()); nuage.frustumCulled = false; nuage.renderOrder = 5; sc.add(nuage);
    const puf = [...Array(NB)].map(() => ({ t: 0, d: 1, p: V(), v: V(), c: new T.Color(), a: 0, r: 1, r2: 1 })); let pi = 0; const hz = k => (Math.random() - .5) * k, jet = (x, y, z, vx, vy, vz, c, r1, r2, a, d, fou = 20) => { const b = puf[pi = (pi + 1) % NB]; b.p.set(x, y, z); b.v.set(vx + hz(fou), vy + hz(fou), vz + hz(fou)); b.c.set(c); b.t = b.d = d * (.7 + Math.random() * .6); b.a = a; b.r = r1; b.r2 = r2; };
    const poussiere = (x, z, k, l = 1) => { for (let i = 0; i < k; i++) { const a = Math.random() * 6.283; jet(x + hz(w * l), 4, z + hz(w * l), Math.cos(a) * 95, 14, Math.sin(a) * 95, '#a79f92', 12, 46, .42, 1.2); } };
    let k = 1, hv = 100; if (v) { v.phase = 0; v.root.rotation.y = -Math.PI / 2; pose(v, 0, 0, 0, 0); const e = extent(v); k = Math.min(1, 106 / e.top, 46 / Math.max(1, Math.min(e.wide, 70))); v.root.scale.multiplyScalar(k); hv = e.top * k; sc.add(v.root); v.root.visible = false; }
    const c = new T.PerspectiveCamera(32, 1, 5, 2600), W = cv.clientWidth, H = cv.clientHeight; r.setPixelRatio(this.banc || Math.min(1.5, devicePixelRatio || 1)); r.setSize(W, H, false); c.aspect = W / H; c.updateProjectionMatrix(); const large = Math.max(1, .95 / c.aspect);
    // Déroulé : pose, montée des couleurs (un cran par rareté), verrous, ouverture, sortie
    const POSE = 1.25, CRAN = .42, OPEN = POSE + .45 + CRAN * (rare + 1) + .35, END = OPEN + (v ? 2.7 : 1.7), TONS = ['#c3cfc6', '#6fd0b6', '#ff8a5c', '#ffd84f']; let t = 0, last = 0, id = 0, cran = -1, secousse = 0, pasn = 0; const fait = {}, une = (n, f) => { if (!fait[n]) { fait[n] = 1; f(); } };
    const loop = now => {
      id = requestAnimationFrame(loop); const dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now; t += dt; const a = Math.max(0, t - OPEN), bas = lin(t / POSE);
      // Descente au bout des câbles, freinée avant le sol
      box.position.y = 190 * (1 - bas) ** 2; box.rotation.y = Math.sin(t * 2.1) * .07 * (1 - bas); if (t >= POSE) une('pose', () => { on('land'); secousse = 1; poussiere(0, 0, 34); });
      const vise = t < POSE + .45 ? -1 : Math.min(rare, Math.floor((t - POSE - .45) / CRAN)); if (vise > cran) { cran = vise; if (!cran) on('charge'); on('cran', cran); secousse = Math.max(secousse, .3 + cran * .16); for (const x of [-1, 1]) for (let i = 0; i < 12; i++) jet(x * w / 2, 12 + cran * 28, w / 2 - 6, x * (60 + Math.random() * 200), 10, 30, '#dfe5e8', 3, 26, .26, .75, 46); }
      const feu = cran < 0 ? '#ffb23e' : TONS[cran], clin = t < POSE ? .25 : .5 + .5 * Math.sin(t * 17); lampes.forEach(l => l.material.color.set(feu).multiplyScalar(.25 + .75 * clin)); lueur.color.set(feu); coeur.color.set(feu); const ch = cran < 0 ? 0 : (cran + 1) / 4; lueur.opacity = a ? Math.max(0, .75 - a * 2.6) : ch * (.1 + .1 * clin); dos.intensity = .2 + ch * 1.3 + (a ? 1.4 : 0); coeur.intensity = a ? 1.4 + 5 * Math.max(0, 1 - a * 1.1) : ch * .8 * clin; hemi.intensity = .95 - ez((t - POSE) / 1.2) * .45 + ez(a / 1.6) * .75; sun.intensity = 2.1 - ez((t - POSE) / 1.2) * 1.2 + ez((a - .3) / 1.4) * 1.7;
      if (a) une('ouvre', () => { on('open'); secousse = 1; if (v) v.root.visible = true; for (let i = 0; i < 60; i++) jet(hz(w), Math.random() * h * .8, hz(w), hz(160), 30, 60 + Math.random() * 90, i % 4 ? '#e6ebee' : tone, 16, 62, .5, 1.5, 50); for (let i = 0; i < 26 + rare * 14; i++) jet(hz(w), h * .7, w / 2, hz(420), 120 + Math.random() * 160, 160, tone, 3, 1, 1, .9, 90); });
      // Le couvercle repart avec le pont ; la paroi avant tombe la première, les autres suivent
      couv.position.y = h + 4 + ez(a / 1.5) * 330; couv.rotation.y = a * .12; parois.forEach((p, i) => { const q = lin((a - [0, .16, .3, .16][i]) / .62); p.rotation.x = q * q * Math.PI / 2 * .985; if (q === 1) une('p' + i, () => { secousse = Math.max(secousse, .75); on('pan'); poussiere(Math.sin(i * Math.PI / 2) * w, Math.cos(i * Math.PI / 2) * w, 9, .8); }); });
      ombre.material.opacity = .75 * bas ** 3; ombre.scale.setScalar(1 + (1 - bas) * .5); halo.material.opacity = a ? .5 * ez(a / .25) - .28 * ez((a - .4) / 1.4) : ch * .1; rayons.children.forEach(m => { m.material.opacity = ez((a - .1) / .6) * (.16 - .07 * ez((a - 1.6) / 1.2)); }); rayons.rotation.z = t * .14;
      // Trois pas en avant, puis la pose
      if (v) { const go = ez((a - .75) / 1.35), av = go > 0 && go < 1; v.root.position.z = go * 74; v.phase += dt * (av ? 6.6 : 0); pose(v, t, av ? .85 : 0, 0, Math.max(0, .5 - a)); const q = Math.floor(v.phase / Math.PI + .5); if (av && q !== pasn) { pasn = q; on('pas'); secousse = Math.max(secousse, .32); poussiere(0, v.root.position.z + 12, 6, .4); } }
      if (t >= END) une('fin', () => on('done'));
      secousse = Math.max(0, secousse - dt * 2.8); np.needsUpdate = nc.needsUpdate = nt.needsUpdate = true; for (let i = 0; i < NB; i++) { const b = puf[i]; if (b.t > 0) { b.t -= dt; const f = Math.max(0, 1 - dt * 2.4); b.v.multiplyScalar(f); if (b.r2 < b.r) b.v.y -= 240 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < 2) b.p.y = 2; const q = 1 - Math.max(0, b.t) / b.d; np.setXYZ(i, b.p.x, b.p.y, b.p.z); nc.setXYZW(i, b.c.r, b.c.g, b.c.b, b.a * (1 - q) * Math.min(1, q * 9 + .3)); nt.setX(i, b.r + (b.r2 - b.r) * Math.sqrt(q)); } else nc.setW(i, 0); } nuage.material.uniforms.h.value = H * r.getPixelRatio();
      // Caméra : plan large sur la descente, serrée sur les verrous, puis basse et montante devant la machine
      const s1 = ez((t - .5) / (OPEN - .5)), s2 = ez((a - .1) / 1.9), fin = Math.max(0, t - END), an = .62 - s1 * .3 - s2 * (v ? .62 : .3) + Math.sin(fin * .35) * .2, d = (455 - s1 * 95 - (v ? s2 * 20 : 0)) * large, y = 110 - s1 * 52 - s2 * (v ? 34 : 0) + ez(fin / 4) * 20, sk = secousse * secousse * 5; c.position.set(Math.sin(an) * d + hz(sk), y + hz(sk), Math.cos(an) * d + (v ? s2 * 60 : 0)); c.lookAt(0, 74 - s1 * 12 + (v ? s2 * (hv * .54 - 62) : 0), v ? s2 * 60 : 0); halo.lookAt(c.position); r.render(sc, c);
    };
    id = requestAnimationFrame(loop);
    return { stop() { cancelAnimationFrame(id); drop(sc); r.dispose(); r.forceContextLoss(); }, skip() { t = Math.max(t, END); cran = rare; if (v) v.root.visible = true; } };
  },
  // Aperçu tournant d'une machine (fiche de la collection)
  preview(cv, m) {
    let r; try { r = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch { return null; }
    const sc = new T.Scene(), v = mech(m, null), c = new T.PerspectiveCamera(28, 1, 5, 900); v.phase = 0; sc.add(v.root); sc.add(new T.HemisphereLight('#fff6e6', '#4b4a55', 1.6)); const d = new T.DirectionalLight('#fff', 2.5); d.position.set(80, 120, 90); sc.add(d); const w = cv.clientWidth, h = cv.clientHeight; r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(w, h, false); c.aspect = w / h; c.updateProjectionMatrix(); pose(v, 0, 0, 0, 0); const q = extent(v), z = Math.max(q.top / 136, q.wide * h / w / 70); c.position.set(0, q.top * .5 + 36 * z, 325 * z); c.lookAt(0, q.top * .5, 0);
    let a = -1.15, drag = null, id = 0, last = 0; cv.onpointerdown = e => { drag = e.clientX; cv.setPointerCapture(e.pointerId); }; cv.onpointermove = e => { if (drag !== null) { a += (e.clientX - drag) * .012; drag = e.clientX; } }; cv.onpointerup = cv.onpointercancel = () => { drag = null; };
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, loop = t => { id = requestAnimationFrame(loop); const dt = Math.min(.1, (t - last) / 1000); last = t; if (drag === null && !calm) a += dt * .45; v.root.rotation.y = a; pose(v, calm ? 0 : t / 1000, 0, 0, 0); r.render(sc, c); }; id = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(id); drop(sc); r.dispose(); r.forceContextLoss(); };
  },
};
await Promise.all([LOAD, chargeLieux(), chargeCaisse()]); window.View3D = View3D; window.dispatchEvent(new Event('view3d'));
