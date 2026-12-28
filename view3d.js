// Vue 3D : machines, terrain et effets construits par code (modèles originaux).
import * as T from './vendor/three.module.js';
import { lieu, terrain, chargeLieux, LIEUX } from './lieux.js';
const INK = '#151b19', TEAM = ['#f0b429', '#c2478a'], CREAM = '#f2ead6', STEEL = '#59635f', DARK = '#2f3835';
const ramp = new T.DataTexture(new Uint8Array([95, 175, 255]), 3, 1, T.RedFormat); ramp.needsUpdate = true;
const toon = new T.MeshToonMaterial({ vertexColors: true, gradientMap: ramp }), line = new T.MeshBasicMaterial({ color: INK, side: T.BackSide }), glow = new T.MeshBasicMaterial({ vertexColors: true });
const V = (x, y, z) => new T.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Machines réalistes dans modeles/r ; le style « dessin » garde les anciennes, sauf pour les machines arrivées après
const DESSINS = MODELES.slice(0, 14);
const REEL = (() => { try { return localStorage.getItem('rupture-style') !== 'dessin'; } catch { return true; } })();
const peint = new T.MeshLambertMaterial({ vertexColors: true });
const RUST = new T.Color('#5a3220');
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
    put(s, P);
    // Usure gratuite, dans la couleur des sommets : bas encrassé, tôles légèrement dépareillées
    for (let i = 0; i < s.length; i++) { if (o.lit || o.thin) { C.push(c.r, c.g, c.b); continue; } const low = .5 - s[i][1] / h, d = 1 + ((((i / 6 | 0) * 37 + P.length) % 7) - 3) * .022, k = low * .3; C.push((c.r + (RUST.r - c.r) * k) * d, (c.g + (RUST.g - c.g) * k) * d, (c.b + (RUST.b - c.b) * k) * d); }
    if (!o.thin) put(this.solid(w + this.t * 2, h + this.t * 2, d + this.t * 2, { ...o, ch: o.ch ? o.ch + this.t * .6 : 0 }), this.o);
    return this;
  }
  // Numéro au pochoir (7 segments), rayures de chantier et éclats de rouille, posés sur une face
  stencil(n, x, y, z, s, face, color = CREAM) {
    const D = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'], P = { a: [0, 2, 1], g: [0, 0, 1], d: [0, -2, 1], f: [-1, 1, 0], b: [1, 1, 0], e: [-1, -1, 0], c: [1, -1, 0] };
    [...String(n).padStart(2, '0')].forEach((ch, i) => { for (const q of D[+ch]) { const [u, v, flat] = P[q], a = ((i ? 1.7 : -1.7) + u * .95) * s, b = v * s, l = flat ? 1.7 * s : .6 * s, h = flat ? .6 * s : 1.7 * s; if (face === 'x') this.add(.5, h, l, x, y + b, z - a, color, { thin: 1 }); else this.add(l, h, .5, x - a, y + b, z, color, { thin: 1 }); } });
    return this;
  }
  hazard(x, y, z, len, h) { const n = 6; for (let i = 0; i < n; i++) this.add(.5, h, len / n, x, y, z + (i + .5) * len / n - len / 2, i % 2 ? INK : '#e3b23c', { thin: 1 }); return this; }
  chips(x, y, z, h, d, n, seed) { let r = seed * 7919 + 11; const R = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) this.add(.4, .8 + R() * 2.4, .8 + R() * 2.8, x, y + (R() - .5) * h, z + (R() - .5) * d, i % 3 ? '#6e3b22' : '#b9a98c', { thin: 1, rx: R() * 1.2 }); return this; }
  tube(r, len, x, y, z, color, o = {}) { return this.add(r * 2, len, r * 2, x, y, z, color, { ...o, ch: r * .58, rz: (o.rz ?? -Math.PI / 2) }); }
  // 'unit' : contour et volume dans un seul dessin (contour = coque retournée), sans ombre propre.
  build(mode = 'unit') {
    if (mode === 'unit') {
      const g = new T.Group(), n = this.p.length / 3, pos = this.p.slice(), col = this.c.slice(), k = new T.Color('#090c0b');
      for (let i = 0; i < this.o.length; i += 9) { const o = this.o; pos.push(o[i], o[i + 1], o[i + 2], o[i + 6], o[i + 7], o[i + 8], o[i + 3], o[i + 4], o[i + 5]); for (let j = 0; j < 3; j++) col.push(k.r, k.g, k.b); }
      for (const [p, c, mat] of [[pos, col, toon], [this.lp, this.lc, glow]]) if (p.length) { const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(p, 3)); b.setAttribute('color', new T.Float32BufferAttribute(c, 3)); b.computeVertexNormals(); const m = new T.Mesh(b, mat); if (mat === toon) m.userData.solid = n; g.add(m); }
      return g;
    }
    const shadow = mode === 'decor';
    const g = new T.Group(), mk = (p, c, mat, sh) => { if (!p.length) return; const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(p, 3)); if (c) b.setAttribute('color', new T.Float32BufferAttribute(c, 3)); b.computeVertexNormals(); const m = new T.Mesh(b, mat); g.add(m); if (sh) { const o = new T.Mesh(b, ghost); o.renderOrder = -1; o.frustumCulled = false; g.add(o); } };
    mk(this.p, this.c, toon, shadow); mk(this.o, null, line, false); mk(this.lp, this.lc, glow, false); return g;
  }
}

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
  const reel = REEL || !DESSINS.includes(id.replace('-b', '')), src = (reel ? 'modeles/r/' : 'modeles/') + id, [b, t, rl] = await Promise.all([fetch(src + '.bin').then(r => { if (!r.ok) throw Error(id); return r.arrayBuffer(); }), new T.TextureLoader().loadAsync(src + '.webp'), reel && new T.TextureLoader().loadAsync(src + '-n.webp')]);
  const [n, na, k, sn, sk, canon] = new Uint32Array(b, 0, 6); let o = 24; const take = (A, c) => { const a = new A(b, o, c); o += c * A.BYTES_PER_ELEMENT; return a; };
  const J = take(Float32Array, 36), hand = take(Float32Array, 3), pos = take(Int16Array, n * 3), uv = take(Int16Array, n * 2), sp = take(Int16Array, sn * 3), idx = take(Uint16Array, k), si = take(Uint16Array, sk), nor = take(Int8Array, n * 3), os = take(Uint8Array, n * 2), w = take(Uint8Array, n), so = take(Uint8Array, sn * 2), sw = take(Uint8Array, sn);
  // Attributs alignés sur 4 octets : exigé par certains pilotes graphiques, plus rapide partout
  const pad = (A, src, c, fill = 0) => { const a = new A(src.length / c * 4).fill(fill); for (let i = 0, m = src.length / c; i < m; i++) for (let j = 0; j < c; j++) a[i * 4 + j] = src[i * c + j]; return a; };
  const geo = (p, x, b2, wt) => { const g = new T.BufferGeometry(), c = wt.length, W = new Uint8Array(c * 4); for (let q = 0; q < c; q++) { W[q * 4] = 255 - wt[q]; W[q * 4 + 1] = wt[q]; } g.setAttribute('position', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(pad(Int16Array, p, 3), 4), 3, 0, true)); g.setIndex(new T.BufferAttribute(x, 1)); g.setAttribute('skinIndex', new T.BufferAttribute(pad(Uint8Array, b2, 2), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(W, 4, true)); g.userData.keep = true; return g; };
  const g = geo(pos, idx, os, w), s = geo(sp, si, so, sw), col = new Uint8Array(n * 4).fill(255, 0, na * 4);
  g.setAttribute('normal', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(pad(Int8Array, nor, 3), 4), 3, 0, true)); g.setAttribute('uv', new T.BufferAttribute(uv, 2, true)); g.setAttribute('color', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(col, 4), 3, 0, true));
  t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  if (rl) { rl.flipY = false; rl.anisotropy = 4; }
  MODEL[id] = { reel, rl, g, s, t, J, hand, canon, mats: {} };
}
// Les zones rose vif de la texture prennent la couleur de l'équipe ; la suie gagne avec les dégâts (usure de 0 à 1).
// Une matière par machine en combat (qui), mais un seul programme graphique pour toutes.
function skin(q, tint, qui = '', teinte = 0) {
  return q.mats[tint + qui + '/' + teinte] ??= (() => { const m = q.reel ? new T.MeshLambertMaterial({ map: q.t, normalMap: q.rl, vertexColors: true }) : new T.MeshToonMaterial({ map: q.t, vertexColors: true, gradientMap: ramp }), u = { value: new T.Color(tint) }, us = m.userData.usure = { value: 0 }; m.onBeforeCompile = s => { s.uniforms.equipe = u; s.uniforms.usure = us; s.uniforms.teinte = { value: teinte }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 equipe;\nuniform float usure;\nuniform float teinte;\nvarying vec3 vP;').replace('#include <map_fragment>', '#include <map_fragment>\n' + (q.reel ? 'diffuseColor.rgb = min(vec3(1.), diffuseColor.rgb * 1.35 + .012);' : '') + 'float vif = max(diffuseColor.r, diffuseColor.b), rose = ' + (q.reel ? 'smoothstep(.45, .75, (min(diffuseColor.r, diffuseColor.b) - diffuseColor.g) / (vif + .001))' : 'clamp((min(diffuseColor.r, diffuseColor.b) - diffuseColor.g) * 2.2 - .25, 0., 1.)') + '; if (teinte > 0.) { vec3 gris = vec3(.57735); diffuseColor.rgb = max(vec3(0.), diffuseColor.rgb * cos(teinte) + cross(gris, diffuseColor.rgb) * sin(teinte) + gris * dot(gris, diffuseColor.rgb) * (1. - cos(teinte))); diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))), diffuseColor.rgb, .68); }\ndiffuseColor.rgb = mix(diffuseColor.rgb, equipe' + (q.reel ? ' * min(1., vif * 1.25)' : '') + ', rose);\nfloat tache = .5 + .25 * (sin(vP.x * 31. + 3. * sin(vP.y * 13.)) + sin(vP.z * 27. + vP.y * 21. + 2. * sin(vP.x * 17.))), bord = 1. - usure;\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03, .026, .024), smoothstep(bord, bord + .07, tache) * .88);'); if (q.reel) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += vec3(.55, .62, .72) * pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 3.) * .14;\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => q.reel ? 'equipe-r' : 'equipe'; return m; })();
}
const LOAD = Promise.all(MODELES.flatMap(id => [id, id + '-b']).map(id => model(id).catch(e => console.warn('modèle absent', e.message))));
function skinned(q, m, team, qui) {
  const root = new T.Group(), hold = new T.Group(), bones = PARENT.map(() => new T.Bone()), size = 102 + clamp((m.hp - 600) / 640, 0, 1) * 20 + (m.r === 3 ? 8 : 0), at = i => [q.J[i * 3], q.J[i * 3 + 1], q.J[i * 3 + 2]], tint = team === null ? '#efe6cf' : TEAM[team];
  hold.scale.setScalar(size); hold.position.y = size * .5; root.add(hold);
  PARENT.forEach((p, i) => { const a = at(i), o = p < 0 ? [0, 0, 0] : at(p); bones[i].position.set(a[0] - o[0], a[1] - o[1], a[2] - o[2]); (p < 0 ? hold : bones[p]).add(bones[i]); });
  hold.updateMatrixWorld(true); const inv = hold.matrixWorld.clone().invert(), sk = new T.Skeleton(bones, bones.map(b => inv.clone().multiply(b.matrixWorld).invert()));
  sk.computeBoneTexture(); const os = sk.boneMatrices; os.elements = new T.Matrix4().elements; // tableau des 12 os, lu tel quel par le programme graphique
  for (const [g, mat] of [[q.g, skin(q, tint, qui, m.teinte)], [q.s, ghost]]) { const o = new T.SkinnedMesh(g, mat); o.bind(sk, new T.Matrix4()); o.bindMatrix = os; o.boundingSphere = new T.Sphere(V(), 1); o.frustumCulled = false; if (mat === ghost) o.renderOrder = -1; hold.add(o); }
  let gm = new T.Group(), tip = 0; const on = q.canon ? 0 : 3, a = at(on);
  if (!q.canon) { const w = arm(m, team === null ? undefined : tint); gm = w.g; tip = w.tip; if (q.reel) gm.traverse(o => { if (o.userData.solid) { o.geometry.setDrawRange(0, o.userData.solid); o.material = peint; } }); gm.rotation.z = -Math.PI / 2; }
  gm.scale.setScalar(1.05 / size); gm.position.set(q.hand[0] - a[0], q.hand[1] - a[1], q.hand[2] - a[2]); bones[on].add(gm);
  // Gros plan : même squelette, maillage et textures complets
  const corps = hold.children.find(o => o.isSkinnedMesh), fin = MODEL[(m.model || m.id)];
  const pres = q.reel && fin && fin !== q ? on => { corps.geometry = (on ? fin : q).g; corps.material = skin(on ? fin : q, tint, qui, m.teinte); if (on) corps.material.userData.usure.value = skin(q, tint, qui, m.teinte).userData.usure.value; } : null;
  return { pres, phase: 0, root, bones, base: q.J[1], leg: q.J[19] + .5, sk, body: bones[0], legs: [], usure: skin(q, tint, qui, m.teinte).userData.usure, gm, tip, hip: 40, moves: [], skin: true, smoke: (m.model || m.id) === 'braisier' ? (q.reel ? V(-.12, .52, .11) : V(.03, .52, 0)) : null };
}
function pose2(v, t, walk, recoil, wind) {
  const b = v.bones, s = Math.sin(v.phase), run = clamp(walk, 0, 1), breath = Math.sin(t * 1.7) * .003, L = v.leg;
  b[0].position.y = v.base - L * .012 + breath + Math.abs(s) * .035 * L * run - wind * .015; b[0].rotation.set(0, s * .1 * run, -.03 - .11 * run + wind * .08);
  for (const [i, ph, z] of [[6, 0, 1], [9, Math.PI, -1]]) { const q = Math.sin(v.phase + ph), c = Math.max(0, Math.cos(v.phase + ph)), h = .1 + q * .45 * run, k = -.16 - c * .65 * run; b[i].rotation.set(z * .04, 0, h + .03 + .1 * run); b[i + 1].rotation.z = k; b[i + 2].rotation.z = -(h + k) * .85; }
  b[2].rotation.set(.06, 0, .1 + wind * .25 + s * .06 * run); b[3].rotation.set(.08, 0, 1.38 - recoil * .25);
  if (v.choc) { const k = v.choc * v.choc; b[0].rotation.z += .42 * k; b[0].position.y -= L * .1 * k; for (const i of [6, 9]) { b[i].rotation.z -= .2 * k; b[i + 1].rotation.z -= .35 * k; } }
  const mal = v.mal || 0; if (mal) { b[0].rotation.z -= .13 * mal; b[0].rotation.x = Math.sin(t * 2.3) * .03 * mal + Math.max(0, s) * .1 * run * mal; } b[4].scale.setScalar(v.manchot ? .01 : 1);
  if (v.chute !== undefined) { const k = clamp(v.chute / .4, 0, 1); b[0].position.y -= L * .16 * k; for (const i of [6, 9]) { b[i].rotation.z += .55 * k; b[i + 1].rotation.z -= 1.05 * k; b[i + 2].rotation.z += .5 * k; } }
  b[4].rotation.set(-.05, 0, -s * .4 * run); b[5].rotation.set(-.05, 0, .35 + .3 * run); b[1].rotation.y = Math.sin(t * .6 + v.hip) * .18;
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
function arm(m, tc = '#d9a22e', K = () => new Kit(.95)) {
  const gun = K(); let tip = 30;
  if (m.weapon === 'rivet') { gun.add(17, 9, 8, 7, 0, 0, STEEL, { ch: 2 }).tube(5.5, 7, 6, -5, 0, tc).tube(1.7, 20, 23, 2, 2.2, DARK).tube(1.7, 20, 23, 2, -2.2, DARK); tip = 34; }
  else if (m.weapon === 'harpon') { gun.add(24, 7, 7, 8, 0, 0, STEEL, { ch: 2 }).tube(2, 30, 32, 0, 0, DARK).add(5, 12, 5, 50, 0, 0, CREAM, { ch: 1, tx: .1, tz: .1, rz: -Math.PI / 2 }).tube(4.5, 6, 2, 6, 0, tc, { rx: Math.PI / 2, rz: 0 }); tip = 56; }
  else if (m.weapon === 'torche') { gun.add(14, 9, 9, 6, 0, 0, STEEL, { ch: 3 }).tube(4, 13, 2, -7, 0, tc).add(7, 11, 7, 18, 0, 0, DARK, { ch: 2, tx: .5, tz: .5, rz: -Math.PI / 2 }).tube(1.6, 5, 25, 0, 0, '#ffb14a', { lit: 1 }); tip = 27; }
  else { gun.tube(7, 28, 12, 4, 0, STEEL, { rz: -Math.PI / 2 + .35 }).tube(8, 6, 24, 8.5, 0, tc, { rz: -Math.PI / 2 + .35 }).tube(5, 2, 28, 10, 0, INK, { rz: -Math.PI / 2 + .35, thin: 1 }); tip = 30; }
  return { g: gun.build(), tip };
}
function mech(m, team, fin = '', qui = '') {
  const q = MODEL[(m.model || m.id) + fin]; if (q) return skinned(q, m, team, qui);
  const l = m.look, main = `hsl(${l.hue}, 36%, 47%)`, deep = `hsl(${l.hue}, 34%, 27%)`, num = MACHINES.indexOf(m) * 6 + 7, tc = team === null ? `hsl(${(l.hue + 24) % 360}, 62%, 62%)` : TEAM[team], heavy = clamp((m.hp - 600) / 640, 0, 1), root = new T.Group(), body = new T.Group(), legs = [], K = () => new Kit(.95);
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
  torso.add(1.5, 6, 7, w / 2 + (l.hull === 'round' ? 2.5 : l.hull === 'wedge' ? 6 : 1.2), ty - 5, -2, CREAM, { thin: 1 }).add(8, 17, 17, -w / 2 - 3, ty + 1, 0, DARK, { ch: 2 }).tube(2.6, 7, -w / 2 - 6, ty - 6, 5, STEEL).tube(2.6, 7, -w / 2 - 6, ty - 6, -5, STEEL).hazard(-w / 2 - 7.3, ty + 6.5, 0, 14, 3.2).chips(-w / 2 - 7.3, ty, 0, 8, 13, 5, num);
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
  const { g: gg, tip } = arm(m, tc, K);
  const gm = at(gg, 3, -16, 2, R); at(R, 0, ty + 6, sz);
  const left = K().add(12, 6, 6, 4, -15, -1, STEEL, { ch: 2 });
  if (heavy > .25 || l.hull === 'box') left.add(4, 31, 19, 12, -13, -2, main, { ch: 3 }).add(1, 3, 15, 14.5, -5, -2, CREAM, { thin: 1 }).stencil(num, 14.4, -14, -2, 1.9, 'x').hazard(14.4, -25.5, -2, 15, 3).chips(14.4, -14, -2, 24, 15, 8, num);
  else left.stencil(num, 0, 1.5, -7.4, 1.35, 'z').add(9, 2.5, 2.5, 13, -13, -4, tc, { rz: -.35 }).add(9, 2.5, 2.5, 13, -17, 1, tc, { rz: .35 });
  G.add(left.build()); at(G, 0, ty + 6, -sz);
  if (m.r === 3) body.add(K().add(1.2, 24, 9, -w / 2 - 9, ty + 4, -8, tc, { rz: -.2 }).add(1.2, 20, 7, -w / 2 - 9, ty + 2, -17, deep, { rz: -.25 }).build());
  root.scale.setScalar(1.12 + heavy * .16);
  const moves = []; root.traverse(o => { if (o.userData.move) moves.push(o.userData.move); });
  return { phase: 0, root, body, legs, R, G, gm, head, tip, hip, moves, smoke: body.userData.smoke };
}
function pose(v, t, walk, recoil, wind) {
  if (v.skin) return pose2(v, t, walk, recoil, wind);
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
// Ombres : chaque volume est aplati sur le sol selon le soleil, en une passe. La carte d'ombres de three.js, relue
// pour chaque point de l'écran, faisait passer l'iPad de 58 à 39 images/s. Le pochoir évite que deux ombres
// superposées se foncent ; sous le sol ou hors du plancher (aire), rien n'est dessiné. Une forme simplifiée par machine.
const SOL = { pente: { value: new T.Vector2() }, aire: { value: new T.Vector4() } };
const ghost = new T.MeshBasicMaterial({ color: '#120d1c', transparent: true, opacity: .46, depthWrite: false, side: T.DoubleSide, fog: false, stencilWrite: true, stencilRef: 1, stencilFunc: T.NotEqualStencilFunc, stencilZPass: T.ReplaceStencilOp });
ghost.onBeforeCompile = s => {
  Object.assign(s.uniforms, SOL); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 pente;\nvarying vec3 vSol;').replace('#include <project_vertex>', 'vec4 mvPosition = modelMatrix * vec4(transformed, 1.);\nvSol.z = mvPosition.y;\nmvPosition.xz -= pente * max(mvPosition.y, 0.);\nmvPosition.y = .8;\nvSol.xy = mvPosition.xz;\nmvPosition = viewMatrix * mvPosition;\ngl_Position = projectionMatrix * mvPosition;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 aire;\nvarying vec3 vSol;').replace('#include <map_fragment>', 'if (vSol.z < .5 || any(greaterThan(abs(vSol.xy - aire.xy), aire.zw))) discard;');
};
ghost.customProgramCacheKey = () => 'ombre'; ghost.visible = false; // seulement en combat : fiches et caisses n'ont pas de pochoir
function caster(v) {
  if (v.skin) return;
  v.root.updateMatrixWorld(true); const inv = v.root.matrixWorld.clone().invert(), out = [], q = V(), M = new T.Matrix4();
  v.root.traverse(o => { if (!o.userData.solid) return; const p = o.geometry.attributes.position; M.multiplyMatrices(inv, o.matrixWorld); for (let i = 0; i < o.userData.solid; i++) { q.fromBufferAttribute(p, i).applyMatrix4(M); out.push(q.x, q.y, q.z); } });
  const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(out, 3)); const m = new T.Mesh(b, ghost); m.frustumCulled = false; v.root.add(m);
}
// Formes partagées par tous les tirs : rien à créer ni à envoyer à la carte graphique en plein combat
const ROD = new T.CylinderGeometry(1, 1, 1, 8), ORB = new T.IcosahedronGeometry(1, 2); ROD.userData.keep = ORB.userData.keep = true;
const drop = o => o.traverse(q => { q.skeleton?.dispose(); if (q.geometry && !q.geometry.userData.keep) q.geometry.dispose(); if (q.material && q.material.userData.own) { q.material.map?.dispose(); q.material.dispose(); } });
const own = m => { m.userData.own = true; return m; };
// --- Lieux : ciel, lumière, sol, obstacles et décor propres à chaque terrain ---
const THEME = {
  quai: { brume: [1.05, 2.4], sky: '#b9b4ab', sun: '#ffe2ba', hemi: '#e2e6ea', low: '#55524f', from: [180, 460, 640], deck: ['#a87d55', '#7d5939', '#94693f'], area: [1720, 830, 600, 330], under: '#2f6a70', planet: null },
  noeud: { brume: [1.05, 2.3], sky: '#8794a6', sun: '#ffe9cc', hemi: '#cfdcf0', low: '#4a4a50', from: [330, 620, 560], deck: ['#66789a', '#4d5c7c', '#5a6b8c'], planet: ['#a3b2c6', 1] },
  fosse: { brume: [1.05, 2.3], sky: '#cbb693', sun: '#ffedc8', hemi: '#fff1da', low: '#5c5040', from: [820, 640, 480], deck: ['#8f8a58', '#77713f', '#7f7a49'], planet: null },
  anneau: { sky: '#0e1220', sun: '#fff', hemi: '#c8d6f0', low: '#2b2f45', from: [420, 560, 620], deck: ['#a9b0b8', '#7f8892', '#959da6'], area: [1500, 860, 600, 325], planet: ['#c9785a', 1] },
};
function lights(sc, q) {
  sc.add(new T.HemisphereLight(q.hemi, q.low, 1.5)); const d = new T.DirectionalLight(q.sun, 2.5); d.position.set(...q.from); d.target.position.set(600, 0, 320);
  const n = d.position.clone().sub(d.target.position); SOL.pente.value.set(n.x / n.y, n.z / n.y); sc.add(d, d.target); return d;
}
function ground(kind, q) {
  if (LIEUX[kind]) { const { m, aire } = terrain(kind); SOL.aire.value.set(...aire); return m; }
  const c = document.createElement('canvas'), [a, b, e] = q.deck; c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = a; g.fillRect(0, 0, 512, 512); g.strokeStyle = b; g.fillStyle = e; g.lineWidth = 5;
  const l = (...v) => { g.beginPath(); for (let i = 0; i < v.length; i += 4) { g.moveTo(v[i], v[i + 1]); g.lineTo(v[i + 2], v[i + 3]); } g.stroke(); };
  if (kind === 'quai') { for (let i = 0; i < 8; i += 2) g.fillRect(0, i * 64, 512, 64); for (let i = 0; i < 8; i++) { const x = (i * 197) % 512; l(0, i * 64, 512, i * 64, x, i * 64, x, i * 64 + 64); g.fillStyle = b; g.fillRect(x + 10, i * 64 + 12, 5, 5); g.fillRect(x + 10, i * 64 + 46, 5, 5); g.fillStyle = e; } }
  else if (kind === 'fosse') { for (let i = 0; i < 46; i++) { g.beginPath(); g.ellipse((i * 197) % 512, (i * 283) % 512, 8 + (i * 31) % 34, 4 + (i * 17) % 14, i, 0, 7); g.fill(); } g.lineWidth = 9; g.setLineDash([16, 12]); l(150, 0, 150, 512, 205, 0, 205, 512); }
  else if (kind === 'anneau') { g.beginPath(); g.moveTo(0, 0); g.lineTo(512, 0); g.lineTo(0, 512); g.fill(); g.lineWidth = 7; g.strokeRect(0, 0, 512, 512); l(512, 0, 0, 512); g.lineWidth = 3; l(256, 0, 256, 256, 0, 256, 256, 256); }
  else { g.strokeRect(0, 0, 512, 512); g.lineWidth = 3; l(0, 170, 512, 170, 0, 340, 512, 340); for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) g.fillRect(24 + i * 54, 34 + j * 170, 26, 100); }
  const [w, h, x, z] = q.area || [5200, 4000, 600, 320], t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(w / 200, h / 200); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  const m = new T.Mesh(new T.PlaneGeometry(w, h), own(new T.MeshToonMaterial({ map: t, gradientMap: ramp }))); m.rotation.x = -Math.PI / 2; m.position.set(x, 0, z); SOL.aire.value.set(x, z, w / 2, h / 2); return m;
}
const up = { rz: 0 };
const OBST = {
  // Bollards d'amarrage et leurs cordages
  quai(k, o) { k.tube(o.r, 8, o.x, 4, o.y, STEEL, up).tube(o.r * .66, 34, o.x, 24, o.y, '#7c3b34', up); for (let i = 0; i < 3; i++) k.tube(o.r * (.8 - i * .03), 5, o.x, 12 + i * 6, o.y, '#d8bd86', { ...up, thin: 1 }); k.tube(o.r * .95, 10, o.x, 44, o.y, '#93473d', { ...up, tx: .8, tz: .8 }).tube(o.r * .4, 3, o.x, 50, o.y, CREAM, { ...up, thin: 1 }); },
  // Bobines de câble géantes
  noeud(k, o) { const h = 34 + o.r * .22; k.tube(o.r, 6, o.x, 3, o.y, STEEL, up).tube(o.r * .75, h, o.x, h / 2 + 4, o.y, DARK, up); for (let i = 0; i < 3; i++) k.tube(o.r * .8, 3, o.x, 11 + i * h * .28, o.y, '#c98a3c', { ...up, thin: 1 }); k.tube(o.r, 6, o.x, h + 5, o.y, '#c98a3c', up).tube(o.r * .25, 5, o.x, h + 10, o.y, CREAM, up); },
  // Balles de métal compressé
  fosse(k, o) { const c = ['#a4553a', '#56736b', '#b08a3c', '#6a6474'], a = o.r * 1.42; for (let i = 0; i < 3; i++) { const q = a * (1 - i * .14); k.add(q, 18, q, o.x, 9 + i * 19, o.y, c[(i + (o.x / 10 | 0)) % 4], { ry: i * .5 + o.x, ch: 3 }).add(q * 1.02, 2.5, 5, o.x, 9 + i * 19, o.y, CREAM, { ry: i * .5 + o.x, thin: 1 }).add(5, 2.5, q * 1.02, o.x, 9 + i * 19, o.y, CREAM, { ry: i * .5 + o.x, thin: 1 }); } },
  // Réacteurs encore allumés
  anneau(k, o) { k.tube(o.r, 9, o.x, 5, o.y, '#5c6675', up).tube(o.r * .6, 34, o.x, 26, o.y, '#7de0d2', { ...up, lit: 1 }).tube(o.r * .9, 9, o.x, 47, o.y, '#e4e0d4', { ...up, tx: .8, tz: .8 }); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; k.add(o.r * .2, 36, o.r * .2, o.x + Math.cos(a) * o.r * .72, 26, o.y + Math.sin(a) * o.r * .72, '#3d4657', { ry: -a }); } },
};
const SCENE = {
  quai(k, R) {
    // Épaves : quilles et membrures à moitié coulées
    for (const [x, z, n, h] of [[120, -190, 9, 90], [780, -170, 11, 110]]) { k.add(n * 38 + 60, 12, 14, x + n * 16, -22, z, '#5a3a34', { ch: 3 }); for (let i = 0; i < n; i++) { const q = h * Math.sin((i + 1.5) / (n + 2) * Math.PI); if (R() > .15) k.add(8, q, 8, x + i * 36, q / 2 - 22, z - 26, '#7a4a3c', { rx: -.35, ch: 1 }); if (R() > .3) k.add(8, q * .8, 8, x + i * 36, q * .4 - 22, z + 24, '#8f5a44', { rx: .35, ch: 1 }); } k.add(n * 24, 5, 5, x + n * 12, h * .7 - 22, z - 44, '#7a4a3c'); }
    // Phare, grue, pieux et barques
    k.tube(26, 26, 1290, -8, -150, STEEL, up).tube(17, 120, 1290, 60, -150, '#efe4cc', { ...up, tx: .7, tz: .7 }).tube(17, 16, 1290, 40, -150, '#b8473a', up).tube(10, 16, 1290, 128, -150, '#fff0b0', { ...up, lit: 1 }).tube(15, 7, 1290, 140, -150, '#b8473a', { ...up, tx: .4, tz: .4 });
    k.add(15, 230, 15, 610, 100, -130, '#4d6d6a', { ch: 3 }).add(210, 11, 11, 660, 214, -130, '#4d6d6a', { ch: 2 }).add(2, 110, 2, 740, 154, -130, INK, { thin: 1 });
    for (let x = -200; x <= 1400; x += 80) k.tube(8, 60, x, -4, -78 - R() * 8, '#6b4630', up); for (let i = 0; i < 9; i++) k.add(34, 26, 34, -110 - R() * 60, 13, 40 + i * 74, ['#a8683c', '#547a74', '#c2a04c'][i % 3], { ry: R(), ch: 2 }).add(38, 30, 34, 1300 + R() * 60, 15, 60 + i * 72, ['#547a74', '#8f4f4a', '#a8683c'][i % 3], { ry: R(), ch: 2 });
  },
  noeud(k, R) {
    // Pylônes et faisceaux de câbles qui convergent
    for (const x of [-60, 400, 800, 1260]) { k.add(46, 20, 46, x, 10, -130, STEEL, { ch: 6 }).add(28, 330, 28, x, 180, -130, '#4d5a86', { ch: 5, tx: .5, tz: .5 }).add(90, 12, 16, x, 210, -130, '#c98a3c', { ch: 3 }).add(7, 7, 7, x, 60, -114, '#ffd27a', { lit: 1 }); }
    for (const [a, b] of [[-60, 400], [400, 800], [800, 1260]]) for (let i = 0; i < 3; i++) for (let j = 0; j < 8; j++) { const f = t => 205 - i * 26 - Math.sin(t * Math.PI) * (70 + i * 18), t0 = j / 8, t1 = (j + 1) / 8, w = b - a, dy = f(t1) - f(t0), dx = w / 8; k.add(Math.hypot(dx, dy) + 3, 6, 6, a + w * (t0 + t1) / 2, (f(t0) + f(t1)) / 2, -124 + i * 7, ['#d08c3a', '#7a6fae', '#3d9189'][i], { rz: Math.atan2(dy, dx) }); }
    for (let i = 0; i < 12; i++) k.add(8 + R() * 6, 9, 150, 40 + i * 100 + R() * 40, 4, -60, ['#d08c3a', '#7a6fae', '#3d9189'][i % 3], { ry: (R() - .5) * .7, ch: 3 });
    for (let i = 0; i < 5; i++) for (const x of [-110, 1310]) { const z = 70 + i * 130, r = 34 + R() * 16; k.tube(r, 8, x - 20, r, z, '#c98a3c').tube(r * .7, 34, x, r, z, DARK).tube(r, 8, x + 20, r, z, '#c98a3c'); }
  },
  fosse(k, R) {
    // Gradins de la carrière, tas de rebuts, convoyeur et grue à aimant
    const c = ['#8a7a4a', '#7a693d', '#6b5a35']; for (let i = 0; i < 3; i++) { const h = 40 + i * 48; k.add(2400, h, 90, 600, h / 2, -100 - i * 88, c[i], { ch: 4 }).add(90, h, 1300, -130 - i * 88, h / 2, 420, c[i], { ch: 4 }).add(90, h, 1300, 1330 + i * 88, h / 2, 420, c[i], { ch: 4 }); }
    const m = ['#a4553a', '#56736b', '#b08a3c', '#6a6474', STEEL]; for (let i = 0; i < 64; i++) { const l = i % 3, x = -100 + R() * 1400; k.add(16 + R() * 30, 12 + R() * 22, 16 + R() * 24, x, 48 + l * 48 + R() * 8, -92 - l * 88 + R() * 30, m[i % 5], { rx: R() * 2, ry: R() * 3, rz: R() }); }
    k.add(330, 12, 34, 250, 104, -70, DARK, { rz: .32, ch: 2 }).add(330, 4, 24, 250, 113, -70, '#c2a04c', { rz: .32, thin: 1 }); for (let i = 0; i < 4; i++) k.add(8, 60 + i * 30, 8, 130 + i * 80, 30 + i * 15, -70, STEEL);
    k.add(20, 270, 20, 930, 135, -120, '#c2883a', { ch: 4 }).add(240, 14, 16, 870, 262, -100, '#c2883a', { ch: 3 }).add(2, 110, 2, 780, 202, -90, INK, { thin: 1 }).tube(30, 12, 780, 142, -90, '#8f3f36', up).add(22, 20, 20, 780, 128, -90, m[1], { ry: .6 });
  },
  anneau(k, R) {
    // Segments de l'anneau : parois courbes, brèches et hublots allumés
    for (let i = 0; i < 15; i++) { if (i === 4 || i === 9 || i === 10) continue; const a = -.62 + i * .0886, x = 600 + Math.sin(a) * 1280, z = 1180 - Math.cos(a) * 1290, h = 70 + ((i * 37) % 60); k.add(108, h, 44, x, h / 2, z, i % 2 ? '#8d97a6' : '#a7afb9', { ry: -a, ch: 5, tx: R() > .5 ? .8 : 1 }).add(100, 7, 48, x, h * .82, z, '#b8563f', { ry: -a, thin: 1 }); for (let j = -1; j < 2; j++) k.add(14, 10, 3, x + Math.cos(a) * j * 30 - Math.sin(a) * 23, h * .45, z + Math.sin(a) * j * 30 + Math.cos(a) * 23, '#ffe39a', { ry: -a, lit: 1, thin: 1 }); }
    for (let i = 0; i < 26; i++) k.add(14 + R() * 40, 10 + R() * 26, 14 + R() * 34, R() > .5 ? -260 - R() * 260 : 1460 + R() * 260, -60 + R() * 150, -200 + R() * 900, i % 3 ? '#7f8892' : '#b8563f', { rx: R() * 3, ry: R() * 3 });
    for (const x of [-120, 1320]) for (const z of [0, 220, 440, 660]) k.tube(16, 22, x, 11, z, '#5c6675', up).tube(7, 12, x, 28, z, '#7de0d2', { ...up, lit: 1 });
  },
};
function decor(s, kind, q) {
  const g = new T.Group(), k = new Kit(1.6); let r = 7; const R = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 5; i++) R();
  if (LIEUX[kind]) { g.add(lieu(kind, s, R, ghost)); if (kind === 'anneau') etoiles(g, R); astre(g, q); return g; }
  s.obs.forEach(o => OBST[kind](k, o)); SCENE[kind](k, R);
  for (const [x, z, w, d] of [[600, -4, 1212, 5], [600, 644, 1212, 5], [-4, 320, 5, 648], [1204, 320, 5, 648]]) k.add(w, 3, d, x, 1.5, z, CREAM, { thin: 1 });
  g.add(k.build('decor'));
  if (q.area) { const [w, h, x, z] = q.area, e = new Kit(1.6).add(w + 8, 44, h + 8, x, -23, z, STEEL).build('decor'); g.add(e); }
  if (q.under) { const w = new T.Mesh(new T.PlaneGeometry(6000, 5000), own(new T.MeshToonMaterial({ color: q.under, gradientMap: ramp }))); w.rotation.x = -Math.PI / 2; w.position.set(600, -30, 0); g.add(w); const f = new Kit(0); for (let i = 0; i < 70; i++) f.add(30 + R() * 90, 1, 3, -500 + R() * 2200, -29, -720 + R() * 620, '#8cc0b6', { thin: 1 }); g.add(f.build(false)); }
  if (kind === 'anneau') etoiles(g, R);
  astre(g, q); return g;
}
function etoiles(g, R) {
  const p = []; for (let i = 0; i < 700; i++) { const a = R() * 6.283, h = -.75 + R() * 1.5, d = Math.sqrt(1 - h * h); p.push(600 + Math.cos(a) * d * 5200, h * 5200, 320 + Math.sin(a) * d * 5200); } const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.add(new T.Points(b, own(new T.PointsMaterial({ color: '#fff', size: 2.4, sizeAttenuation: false, fog: false }))));
}
function astre(g, q) {
  if (q.planet) { const m = new T.Mesh(new T.SphereGeometry(900, 40, 24), own(new T.MeshBasicMaterial({ color: q.planet[0], fog: false }))); m.position.set(1500, 500, -4200); g.add(m); if (q.planet[1]) { const o = new T.Mesh(new T.RingGeometry(1150, 1700, 72), own(new T.MeshBasicMaterial({ color: '#efdcb8', side: T.DoubleSide, transparent: true, opacity: .75, fog: false }))); o.position.copy(m.position); o.rotation.set(1.25, .35, 0); g.add(o); } }
}
const flat = (c, o) => own(new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: T.DoubleSide }));

// Fumée, poussière et flammes : des points ronds aux bords fondus, tous dessinés en une passe
const NB = 220, bouffee = () => own(new T.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { h: { value: 500 } },
  vertexShader: 'attribute vec4 teinte;attribute float taille;uniform float h;varying vec4 c;void main(){c=teinte;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=c.a>0.?min(256.,taille*h*projectionMatrix[1][1]/-p.z):0.;}',
  fragmentShader: 'varying vec4 c;void main(){vec2 d=gl_PointCoord*2.-1.;float r=dot(d,d);if(r>1.)discard;gl_FragColor=vec4(c.rgb*(1.08-.22*gl_PointCoord.y),c.a*(1.-r)*(1.4-.4*r));\n#include <colorspace_fragment>\n}',
}));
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
  reel: REEL, style() { try { localStorage.setItem('rupture-style', REEL ? 'dessin' : 'reel'); } catch { /* stockage plein */ } location.reload(); },
  r: null, ok: true,
  start(cv, s, E) {
    this.stop();
    try { this.r ??= new T.WebGLRenderer({ canvas: cv, antialias: true, stencil: true, powerPreference: 'high-performance' }); } catch { this.ok = false; return false; }
    this.E = E; this.s = s; this.cv = cv; this.shade(true); this.t = 0; this.cine = this.gros = null; this.load = []; if (this.best === undefined) { try { const q = JSON.parse(localStorage.getItem('rupture-3d')); if (q && q.n === VERSION.n) { this.best = clamp(+q.best || 0, 0, 1.5); } } catch { /* réglage absent */ } } this.pr = this.best || Math.min(1.5, devicePixelRatio || 1); if (this.banc) this.pr = this.banc;
    const kind = s.map.theme, q = THEME[kind], sc = this.sc = new T.Scene(); sc.background = new T.Color(q.sky); sc.fog = new T.Fog(q.sky, 1700, 3600); this.sun = lights(sc, q); sc.add(ground(kind, q), decor(s, kind, q));
    this.cam = new T.PerspectiveCamera(30, 1, 20, 9000); this.home = V(); this.look = V(600, 0, 320); this.fx = []; this.u = new Map();
    for (const u of [...s.units, ...s.aids]) {
      const v = mech(u.m, u.team, this.fin ?? '-b', '#' + u.i + u.team); v.phase = u.i; v.gros = u.taille || 1; v.choc = 0; v.px = u.x; v.py = u.y; v.recoil = v.wind = v.walk = 0; if (u.boss) v.root.scale.multiplyScalar(u.taille); pose(v, 0, 0, 0, 0); v.top = extent(v).top;
      v.zone = new T.Mesh(area(u.w), flat(TEAM[u.team], .15)); v.zone.rotation.x = Math.PI / 2; v.pivot = new T.Group(); v.pivot.add(v.zone); v.pivot.position.y = 1.5 + u.i * .3 + u.team; sc.add(v.pivot, v.root);
      v.ring = new T.Mesh(new T.RingGeometry(27, 32, 32), flat(TEAM[u.team], .95)); v.ring.rotation.x = -Math.PI / 2; v.ring.position.y = 4; sc.add(v.ring);
      if (!u.team && !u.aid) { v.mark = new T.Group(); const f = flat(TEAM[0], .9); for (const [x, z, w, d] of [[0, -28, 76, 4], [0, 28, 76, 4], [-36, 0, 4, 56], [36, 0, 4, 56]]) { const q = new T.Mesh(new T.PlaneGeometry(w, d), f); q.rotation.x = -Math.PI / 2; q.position.set(x, 5, z); v.mark.add(q); } v.knob = new T.Mesh(new T.CylinderGeometry(15, 15, 7, 20), own(new T.MeshToonMaterial({ color: TEAM[0], gradientMap: ramp }))); sc.add(v.mark, v.knob); }
      if (!u.boss) pose(v, 0, 0, 0, 0); caster(v); this.u.set(u, v);
    }
    this.bits = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), own(new T.MeshBasicMaterial()), 160); this.bits.frustumCulled = false; this.bit = [...Array(160)].map(() => ({ t: 0, p: V(), v: V(), s: 1, d: 1 })); this.bi = 0; for (let i = 0; i < 160; i++) this.bits.setColorAt(i, new T.Color('#fff')); sc.add(this.bits);
    const g = new T.BufferGeometry(), att = (n, k) => { const a = new T.BufferAttribute(new Float32Array(NB * k), k); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); return a; }; this.nuage = new T.Points(g, bouffee()); this.nuage.frustumCulled = false; this.nuage.renderOrder = 5; this.na = [att('position', 3), att('teinte', 4), att('taille', 1)];
    this.puf = [...Array(NB)].map(() => ({ t: 0, d: 1, p: V(), v: V(), c: new T.Color(), a: 0, r: 1, r2: 1 })); this.pi = 0; this.suite = []; this.sol = POUSSIERE[kind]; sc.add(this.nuage);
    return true;
  },
  shade(on) { ghost.visible = on; },
  keep() { try { localStorage.setItem('rupture-3d', JSON.stringify({ n: VERSION.n, best: this.best })); } catch { /* stockage plein */ } },
  // Tout compiler et envoyer à la carte graphique avant le combat : sinon la première Rupture saccade
  warm() {
    const c = this.cam, seen = [], p = V(600, 30, 320); this.ball(p, 5, '#fff', 1); this.bolt(V(500, 30, 320), p, 2, '#fff', 1); this.sc.traverse(o => { if (o.isMesh && o.frustumCulled) { seen.push(o); o.frustumCulled = false; } });
    c.position.set(600, 40, 500); c.lookAt(700, 60, 0); c.updateMatrixWorld(); this.r.compile(this.sc, c); this.r.render(this.sc, c); this.u.forEach(v => v.pres?.(true)); this.r.render(this.sc, c); this.u.forEach(v => v.pres?.(false)); seen.forEach(o => { o.frustumCulled = true; });
    this.fx.forEach(f => { this.sc.remove(f.m); drop(f.m); }); this.fx = [];
  },
  stop() { this.shade(false); if (this.sc) { drop(this.sc); this.bits.dispose(); } this.sc = null; this.u = null; },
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
  onde(x, z, r, c, d = .5) { const m = new T.Mesh(ANNEAU, flat(c, .8)); m.position.set(x, 6, z); this.sc.add(m); this.fx.push({ k: 'ball', m, r, t: d, d }); },
  // Explosion : éclair, boule de feu, fumée noire qui monte, onde au sol, débris ; g = grosseur
  explose(p, g = 1) {
    this.puff(p.x, p.y, p.z, 2, '#fffbe8', { r: 90 * g, r2: 130 * g, a: 1, d: .16, sp: 4, haut: 0 }); this.puff(p.x, p.y, p.z, 9, '#ffb04a', { r: 24 * g, r2: 46 * g, a: .95, d: .42, sp: 75 * g, haut: 45 }); this.puff(p.x, p.y, p.z, 5, '#e8622a', { r: 20 * g, r2: 56 * g, a: .8, d: .65, sp: 60 * g, haut: 60 });
    this.puff(p.x, p.y + 10, p.z, 9, '#38373a', { r: 22 * g, r2: 78 * g, a: .6, d: 1.7, sp: 38 * g, haut: 48 }); this.onde(p.x, p.z, 120 * g, '#ffe9c4', .45); this.puff(p.x, 8, p.z, 8, this.sol, { r: 18 * g, r2: 52 * g, a: .5, d: 1, sp: 130 * g, haut: 8 }); this.spark(p.x, p.y, p.z, 16 * g | 0, 380, '#ffc36a', 5); this.spark(p.x, p.y, p.z, 10 * g | 0, 260, '#3b4440', 9);
  },
  tard(t, f) { this.suite.push({ t, f }); },
  // Pied posé : poussière et bruit sourd, selon la masse
  pas(v, u, n) { const c = n & 1 ? 1 : -1, l = 17 * v.gros, x = u.x - Math.sin(u.a) * c * l, z = u.y + Math.cos(u.a) * c * l; this.puff(x, 5, z, u.boss ? 5 : 2, this.sol, { r: 9 * v.gros, r2: 26 * v.gros, a: .42, d: .7, sp: 26, haut: 9 }); Sound.step(clamp((u.maxhp - 600) / 600, 0, 1)); },
  muzzle(u) { const v = this.u.get(u); v.root.updateMatrixWorld(true); return v.gm.localToWorld(V(v.tip, u.m.weapon === 'mortier' ? 12 : 0, 0)); },
  bolt(a, b, w, c, d) { const m = new T.Mesh(ROD, flat(c, 1)); this.sc.add(m); this.fx.push({ k: 'bolt', m, a, b, t: d, d, w }); return this.fx.at(-1); },
  ball(p, r, c, d) { const m = new T.Mesh(ORB, flat(c, .95)); m.position.copy(p); this.sc.add(m); this.fx.push({ k: 'ball', m, r, t: d, d }); },
  event(f) {
    if (!this.sc) return; const hit = e => V(e.x, 34, e.y);
    if (f.k === 'shot') { const v = this.u.get(f.u), a = this.muzzle(f.u), b = hit({ x: f.ex + (f.hit ? 0 : 34), y: f.ey + (f.hit ? 0 : 26) }), w = f.w; v.recoil = 1; this.ball(a, 6, '#ffe9a6', .09); if (w === 'torche') { const d = b.clone().sub(a); for (let i = 0; i < 5; i++) { const p = a.clone().addScaledVector(d, .15 + i * .18); this.puff(p.x, p.y, p.z, 1, i % 2 ? '#ffb04a' : '#ffe39a', { r: 6 + i * 2.4, r2: 13 + i * 4, a: .8, d: .28, sp: 10, haut: 16 }); } } else Object.assign(this.bolt(a, b, w === 'rivet' ? 1.6 : w === 'harpon' ? 2.4 : 6, w === 'mortier' ? '#ffb14a' : '#fff6dc', w === 'mortier' ? .4 : .16), { arc: w === 'mortier' ? 120 : 0 }); if (f.hit) { this.spark(b.x, b.y, b.z, 3, 130, '#ffd27a', 4); if (w === 'mortier' || w === 'harpon') { this.puff(b.x, b.y, b.z, 3, '#ffb04a', { r: 10, r2: 24, a: .8, d: .25, sp: 24 }); this.puff(b.x, b.y, b.z, 3, '#4a484a', { r: 10, r2: 36, a: .45, d: .9, sp: 20, haut: 26 }); this.u.get(f.e) && (this.u.get(f.e).choc = Math.max(this.u.get(f.e).choc, .4)); } } }
    else if (f.k === 'rupture') this.salve(f, hit(f.dmg ? f.e : { x: f.e.x + 46, y: f.e.y + 34 }));
    else if (f.k === 'percee') { const a = this.muzzle(f.u), b = hit(f.e); for (let i = 0; i < 3; i++) { const p = b.clone().add(V((i - 1) * 16, (i % 2) * 18, (1 - i) * 12)); this.bolt(a, p, 4, i % 2 ? '#fffaf0' : TEAM[f.u.team], .22 + i * .07).full = true; } if (f.dmg) { this.explose(b, .5); this.u.get(f.e).choc = .8; } this.u.get(f.u).recoil = 1; }
    else if (f.k === 'parry' || f.k === 'boost') this.ball(V(f.u.x, 40, f.u.y), 74, TEAM[f.u.team], .6);
    else if (f.k === 'leave') this.ball(V(f.u.x, 30, f.u.y), 44, '#cfd8d2', .35);
    else if (f.k === 'boom') { this.explose(V(f.x, 40, f.y), f.e.boss ? 1.8 : 1.15); this.tard(.35, () => this.explose(V(f.x + 18, 26, f.y - 10), .55)); this.tard(.85, () => { this.puff(f.x, 6, f.y, 12, this.sol, { r: 20, r2: 62, a: .5, d: 1.2, sp: 110, haut: 10 }); Sound.step(1); }); }
    else if (f.k === 'strike') { const b = hit(f.e); this.bolt(V(b.x - 60, 500, b.z - 90), b, 7, '#fff3cf', .3).full = true; this.explose(b, .8); this.u.get(f.e).choc = .7; }
    else if (f.k === 'spawn') this.ball(V(f.u.x, 30, f.u.y), 50, '#fff6dc', .4);
  },
  // Tir de Rupture, propre à chaque arme. Un coup manqué frappe le sol à côté.
  salve(f, b) {
    const a = this.muzzle(f.u), w = f.u.w.id, c = TEAM[f.u.team], v = this.u.get(f.u), e = this.u.get(f.e), autour = r => b.clone().add(V((Math.random() - .5) * r, (Math.random() - .5) * r * .6, (Math.random() - .5) * r)), touche = () => { if (f.dmg) e.choc = 1; }; v.recoil = 1; this.puff(a.x, a.y, a.z, 6, '#d9d4c8', { r: 10, r2: 40, a: .5, d: .8, sp: 40 });
    if (w === 'rivet') { for (let i = 0; i < 9; i++) this.tard(i * .045, () => { const p = autour(46); v.recoil = 1; this.ball(a, 9, '#ffe9a6', .07); this.bolt(a, p, 3.4, i % 3 ? '#fff6dc' : c, .1).full = true; this.puff(p.x, p.y, p.z, 2, '#ffb04a', { r: 12, r2: 26, a: .9, d: .3, sp: 30 }); this.spark(p.x, p.y, p.z, 4, 260, '#ffd27a', 5); }); this.tard(.42, () => { touche(); this.explose(b, .75); }); }
    else if (w === 'harpon') { this.bolt(a, b, 13, c, .55).full = true; this.bolt(a, b, 6, '#fffaf0', .5).full = true; for (let i = 1; i < 6; i++) { const p = a.clone().lerp(b, i / 6); this.tard(i * .02, () => this.onde(p.x, p.z, 26, c, .4)); } touche(); this.explose(b, .85); }
    else if (w === 'torche') { for (let i = 0; i < 16; i++) this.tard(i * .035, () => { const q = (i % 8 + 1) / 8, p = a.clone().lerp(b, q); this.puff(p.x, p.y, p.z, 4, ['#fff0b8', '#ffb04a', '#f07a2c'][i % 3], { r: 12 + 16 * q, r2: 30 + 34 * q, a: .85, d: .45, sp: 24 + 40 * q, haut: 20 }); }); this.tard(.3, () => { touche(); this.explose(b, .9); }); }
    else { for (let i = 0; i < 4; i++) { const p = i === 3 ? b : autour(110); p.y = 12; this.tard(i * .1, () => { this.bolt(V(p.x - 70, 520, p.z - 60), p, 5, '#fff3cf', .16).full = true; if (i === 3) touche(); this.explose(p, i === 3 ? 1 : .5); }); } }
  },
  // Dégâts visibles : suie, fumée sous la moitié de la coque, bras gauche arraché et dos voûté sous le quart
  wear(v, u, dt) {
    const h = u.hp / u.maxhp, bas = h < .25; if (v.usure) v.usure.value = clamp(1 - h, 0, 1) * .72; v.mal = clamp((.5 - h) * 4, 0, 1);
    if (bas && !v.manchot && dt) { const p = v.body.localToWorld(V(0, v.skin ? .22 : 24, v.skin ? -.2 : -20)); this.spark(p.x, p.y, p.z, 9, 200, `hsl(${u.m.look.hue}, 36%, 47%)`, 9); this.spark(p.x, p.y, p.z, 8, 240, '#ffd27a', 4); }
    v.manchot = bas; if (h < .5 && dt && Math.random() < dt * (bas ? 10 : 4)) { const p = v.body.localToWorld(V(v.skin ? -.08 : -8, v.skin ? .25 : 26, 0)); const feu = bas && Math.random() < .3; this.puff(p.x, p.y, p.z, 1, feu ? '#ff9a3c' : '#3a3a3d', feu ? { r: 8, r2: 16, a: .8, d: .3, sp: 6, haut: 30 } : { r: 9, r2: bas ? 38 : 28, a: .45, d: 1.3, sp: 8, haut: 34 }); }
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
  focus(u, e) { this.cine = { u, e, t: 0, d: 1.7, p: this.spot(u, e) }; },
  render(sel, dt, shake, live) {
    const s = this.s, c = this.cam; this.t += dt;
    // Sous 54 images/s de moyenne sur 45 images : définition réduite.
    // Fait avant le dessin, car changer la taille efface l'image.
    if (dt && !this.banc) this.load.push(dt);
    if (this.load.length >= 45) { const m = this.load.reduce((a, b) => a + b, 0) / this.load.length; this.load = []; if (m > 1 / 54) { if (this.pr > 1) { this.best = this.pr = Math.max(1, this.pr - .25); this.r.setPixelRatio(this.pr); this.r.setSize(this.w, this.h, false); this.keep(); } } }
    for (const [u, v] of this.u) {
      const on = !u.dead; v.root.visible = v.ring.visible = v.pivot.visible = on; if (v.mark) { v.mark.visible = on; v.knob.visible = on && u.ctrl === 0; } if (!on && u.aid) { v.px = u.x; v.py = u.y; continue; }
      if (!on) { v.px = u.x; v.py = u.y; this.wreck(v, u, dt); continue; }
      if (v.chute !== undefined) { v.chute = undefined; v.root.rotation.z = 0; } this.wear(v, u, live ? dt : 0);
      const m = Math.hypot(u.x - v.px, u.y - v.py); v.px = u.x; v.py = u.y; if (live && dt) { v.phase += Math.min(m, 20) * .09; const n = Math.floor(v.phase / Math.PI + .5); if (v.pasN !== undefined && n !== v.pasN && v.walk > .3) this.pas(v, u, n); v.pasN = n; v.walk += (clamp(m / dt / 45, 0, 1) - v.walk) * Math.min(1, dt * 9); } v.recoil = Math.max(0, v.recoil - dt * 7); v.choc = Math.max(0, v.choc - dt * 2.2); v.wind += ((u.wind ? 1 : 0) - v.wind) * Math.min(1, dt * 7);
      v.root.position.set(u.x, 0, u.y); v.root.rotation.y = -u.a; pose(v, this.t + u.i, v.walk, v.recoil, v.wind); v.ring.position.set(u.x, 4, u.y);
      const k = this.E.reach(u) / 1000; v.pivot.position.x = u.x; v.pivot.position.z = u.y; v.pivot.rotation.y = -u.a; v.zone.geometry = area(u.w); v.zone.scale.set(k, u.w.shape === 'lane' ? 1 : k, 1); v.zone.material.opacity = u.team ? (u.wind ? .42 : u.target ? .14 : .05) : u.i === sel ? .3 : .12;
      if (v.mark) { v.mark.position.set(u.tx, 0, u.ty); v.mark.rotation.y = -u.ta; v.mark.children[0].material.opacity = u.i === sel ? .95 : .45; const h = this.handle(u); v.knob.position.set(h.x, 6, h.y); }
      if (v.smoke && live && dt && Math.random() < dt * 9) { const p = v.body.localToWorld(v.smoke.clone()); this.puff(p.x, p.y, p.z, 1, '#4b4a4c', { r: 7, r2: 26, a: .4, d: 1.1, sp: 5, haut: 30 }); }
      if (u.wind && live) { const p = this.muzzle(u); this.spark(p.x, p.y, p.z, 1, 60, TEAM[u.team], 5); }
    }
    const up = V(0, 1, 0), M = this.M ??= new T.Matrix4(), Q = this.Q ??= new T.Quaternion(), Z = this.Z ??= V(); let alive = false;
    this.fx = this.fx.filter(f => { f.t -= dt; if (f.t <= 0) { this.sc.remove(f.m); drop(f.m); return false; } const q = 1 - f.t / f.d; if (f.k === 'ball') { f.m.scale.setScalar(f.r * (.25 + .75 * Math.sqrt(q))); f.m.material.opacity = 1 - q * q; } else { const at = t => f.a.clone().lerp(f.b, t).add(V(0, Math.sin(t * Math.PI) * (f.arc || 0), 0)), a = f.full ? f.a : at(Math.max(0, q - .25)), b = f.full ? f.b : at(Math.min(1, q + .1)), d = b.clone().sub(a), w = f.w * (f.full ? 1 - q : 1); f.m.position.copy(a).addScaledVector(d, .5); f.m.quaternion.setFromUnitVectors(up, d.clone().normalize()); f.m.scale.set(w, d.length(), w); } return true; });
    this.bit.forEach((b, i) => { if (b.t > 0) { alive = true; b.t -= dt; b.v.y -= 420 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < 2) { b.p.y = 2; b.v.multiplyScalar(.5); b.v.y *= -.4; } } const z = b.t > 0 ? b.s * b.t / b.d : 0; M.compose(b.p, Q, Z.setScalar(z)); this.bits.setMatrixAt(i, M); }); this.bits.visible = alive; if (alive) this.bits.instanceMatrix.needsUpdate = true;
    if (this.suite.length) { const l = this.suite; this.suite = []; for (const q of l) if ((q.t -= dt) <= 0) q.f(); else this.suite.push(q); }
    const [np, nc, nt] = this.na; let vifs = 0; for (let i = 0; i < NB; i++) { const b = this.puf[i]; if (b.t > 0) { b.t -= dt; const f = Math.max(0, 1 - dt * 2.6); b.v.x *= f; b.v.z *= f; b.p.addScaledVector(b.v, dt); } const o = b.t > 0; if (o) { vifs++; const q = 1 - b.t / b.d; np.setXYZ(i, b.p.x, b.p.y, b.p.z); nc.setXYZW(i, b.c.r, b.c.g, b.c.b, b.a * (1 - q) * Math.min(1, q * 9 + .3)); nt.setX(i, b.r + (b.r2 - b.r) * Math.sqrt(q)); } else nc.setW(i, 0); }
    this.nuage.visible = vifs > 0; if (vifs) { np.needsUpdate = nc.needsUpdate = nt.needsUpdate = true; this.nuage.material.uniforms.h.value = this.h * this.pr; }
    // Caméra : plan large, ou rapprochée au départ d'une Rupture
    const pos = this.home.clone(), look = this.look.clone(); let fov = 30;
    if (this.cine) { const q = this.cine; q.t += dt; if (q.t >= q.d || q.u.dead) this.cine = null; else { const e = clamp(Math.min(q.t / .4, (q.d - q.t) / .35), 0, 1), k = e * e * (3 - 2 * e), h = clamp(this.u.get(q.u).top / 88, 1, 1.9); pos.lerp(q.p, k); look.lerp(V(q.u.x, 46 * h, q.u.y), k); fov = 30 + 12 * k; } }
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
  // Ouverture de caisse : chute, lumière qui filtre, panneaux qui tombent, la machine s'avance
  crate(cv, card, tone, on) {
    let r; try { r = new T.WebGLRenderer({ canvas: cv, antialias: true }); } catch { return null; }
    const sc = new T.Scene(), v = card.type === 'machine' ? mech(card, null) : null, z = v ? (pose(v, 0, 0, 0, 0), Math.max(1, extent(v).top / 92)) : .8, w = 92 * z, h = 104 * z, wood = '#8b6a43', dark = '#5f4629';
    if (!Number.isFinite(z)) throw new Error('caisse : cadrage invalide');
    sc.background = new T.Color('#202a26'); sc.add(new T.HemisphereLight('#fff1dc', '#3a3a48', 1.1)); const d = new T.DirectionalLight('#fff', 2.1); d.position.set(160, 260, 190); sc.add(d); const glowL = new T.PointLight(tone, 0, 700, 0); glowL.position.set(0, 50 * z, 0); sc.add(glowL);
    const floor = new T.Mesh(new T.CircleGeometry(900, 48), own(new T.MeshToonMaterial({ color: '#46564f', gradientMap: ramp }))); floor.rotation.x = -Math.PI / 2; sc.add(floor); sc.fog = new T.Fog('#202a26', 420 * z, 900 * z);
    const box = new T.Group(); sc.add(box); const sides = [0, 1, 2, 3].map(i => { const hinge = new T.Group(), a = i * Math.PI / 2, k = new Kit(1.4).add(5, h, w, 0, h / 2, 0, wood); for (const y of [.08, .5, .92]) k.add(7, 9, w + 1, 1, h * y, 0, dark, { ch: 1 }); for (const q of [-1, 1]) k.add(7.5, h, 9, 1, h / 2, q * (w / 2 - 4), dark, { ch: 1 }); hinge.add(k.build(false)); hinge.position.set(Math.cos(a) * w / 2, 0, Math.sin(a) * w / 2); hinge.rotation.order = 'YXZ'; hinge.rotation.y = -a; box.add(hinge); return hinge; });
    const lid = new Kit(1.4).add(w + 8, 7, w + 8, 0, 0, 0, dark, { ch: 2 }).add(w - 16, 3, w - 16, 0, 4, 0, wood).build(false); lid.position.y = h + 3; box.add(lid);
    const core = new T.Mesh(new T.BoxGeometry(w * 1.02, h * .98, w * 1.02), flat(tone, 0)); core.position.y = h / 2; box.add(core); const rays = new T.Group(), n = [0, 4, 9, 14][card.r]; for (let i = 0; i < n; i++) { const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(420 * z, -24 * z); s.lineTo(420 * z, 24 * z); const m = new T.Mesh(new T.ShapeGeometry(s), flat(tone, 0)); m.rotation.z = i * Math.PI * 2 / n; rays.add(m); } sc.add(rays);
    if (v) { v.phase = 0; sc.add(v.root); v.root.visible = false; }
    const bits = [...Array(36)].map((_, i) => { const m = new T.Mesh(new T.BoxGeometry(5, 5, 5), flat(i % 3 ? tone : wood, 1)); m.visible = false; m.userData.v = V((Math.random() - .5) * 420, 120 + Math.random() * 300, (Math.random() - .5) * 420); sc.add(m); return m; });
    const c = new T.PerspectiveCamera(30, 1, 5, 2400), W = cv.clientWidth, H = cv.clientHeight; r.setPixelRatio(Math.min(1.5, devicePixelRatio || 1)); r.setSize(W, H, false); c.aspect = W / H; c.updateProjectionMatrix();
    const OPEN = 1.7, END = 3.5; let t = 0, last = 0, id = 0, st = 0; const ez = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
    const loop = now => {
      id = requestAnimationFrame(loop); const dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now; t += dt; const fall = clamp(t / .42, 0, 1), q = clamp((t - .5) / (OPEN - .5), 0, 1), o = Math.max(0, t - OPEN);
      if (st === 0 && t >= .42) { st = 1; on('land'); } if (st === 1 && t >= .7) { st = 2; on('charge'); } if (st === 2 && t >= OPEN) { st = 3; on('open'); bits.forEach(b => { b.visible = true; b.position.set(0, h * .6, 0); }); if (v) v.root.visible = true; } if (st === 3 && t >= END) { st = 4; on('done'); }
      box.position.y = (1 - fall * fall) * 420; const sh = o ? 0 : q * q * 3.4; box.position.x = Math.sin(t * 61) * sh; box.position.z = Math.cos(t * 53) * sh; box.rotation.y = Math.sin(t * 47) * sh * .008;
      core.material.opacity = o ? Math.max(0, .9 - o * 2.4) : q * .9; core.scale.setScalar(o ? 1 + o * 2.2 : 1 + q * .012); glowL.intensity = o ? 2 + 5 * Math.max(0, 1 - o) : q * 3;
      const f = 1 - (1 - clamp(o / .6, 0, 1)) ** 2; sides.forEach(p => { p.rotation.z = -f * Math.PI / 2 * .985; }); lid.position.set(-o * 260, h + 3 + o * 520 - o * o * 420, -o * 190); lid.rotation.set(o * 3, o * 2, o * 5); lid.visible = o < 1.5;
      bits.forEach(b => { if (!b.visible) return; b.userData.v.y -= 520 * dt; b.position.addScaledVector(b.userData.v, dt); b.rotation.x += dt * 6; b.rotation.y += dt * 4; if (b.position.y < 3) { b.position.y = 3; b.userData.v.multiplyScalar(.6); } b.scale.setScalar(Math.max(.001, 1 - o / 1.8)); });
      rays.position.set(-40 * z, 58 * z, -40 * z); rays.lookAt(c.position); rays.rotateZ(t * .22); rays.children.forEach(m => { m.material.opacity = ez(o / .5) * .2; });
      if (v) { const go = ez((o - .35) / 1.1); v.root.position.set(go * 46 * z, 0, 0); v.phase += dt * (go > 0 && go < 1 ? 7 : 0); v.root.rotation.y = -.12 * go; pose(v, t, go > 0 && go < 1 ? .8 : 0, 0, Math.max(0, 1 - o * 1.3)); }
      const a = .72 - ez((t - .3) / 3.4) * .34 + (st === 4 ? Math.sin((t - END) * .4) * .16 : 0), R = (430 - ez(o / 1.4) * 60 + (o ? Math.max(0, .25 - o) * 60 : 0)) * z; c.position.set(Math.cos(a) * R, 96 * z, Math.sin(a) * R); c.lookAt(14 * z, 52 * z, 0); r.render(sc, c);
    };
    id = requestAnimationFrame(loop);
    return { stop() { cancelAnimationFrame(id); drop(sc); r.dispose(); r.forceContextLoss(); }, skip() { t = Math.max(t, END); } };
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
await Promise.all([LOAD, chargeLieux()]); window.View3D = View3D; window.dispatchEvent(new Event('view3d'));
