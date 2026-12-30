// Textures des machines, refaites depuis le modèle d'origine pour le maillage déjà publié (la forme ne change pas).
// node peinture.mjs <dossier des .glb> <dossier des modèles> <id...>   (calcul en 2048, publié en 1024 : même netteté à l'écran, quatre fois moins de mémoire)
// HANGAR=1 : textures de la version « -h » (2048), avec en plus la carte des matières « -h-m »
// Armes et objets : node peinture.mjs <dossier des .glb> <dossier des objets> ar-rivet...
// Couleur lue sur la surface d'origine, ombre des creux cuite. La zone d'équipe est rangée dans l'alpha
// (255 = peinture, 128 = zone d'équipe) : plus de rose vif, donc plus de liseré rose au bord des plaques.
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import sharp from 'sharp'; import fs from 'fs'; import CORPS from './corps.mjs';
const [, , SRC, DST, ...ids] = process.argv, io = new NodeIO().registerExtensions(ALL_EXTENSIONS), HD = !!process.env.HANGAR, S = HD ? 4096 : 2048, FIN = HD ? 2048 : 1024, D = 48, R = 420, GRAND = +process.env.TAILLE || 2048, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
for (const id of ids) {
  const t0 = Date.now(), arme = id.startsWith('ar-'), M = CORPS[id] || {}, corps = !!CORPS[id], d = await io.read(`${SRC}/${id}.glb`), pr = d.getRoot().listMeshes()[0].listPrimitives()[0], P0 = pr.getAttribute('POSITION').getArray(), N0 = pr.getAttribute('NORMAL').getArray(), U = pr.getAttribute('TEXCOORD_0').getArray(), I = pr.getIndices().getArray(), n = P0.length / 3;
  const tex = await sharp(d.getRoot().listMaterials()[0].getBaseColorTexture().getImage()).resize(S, S).removeAlpha().linear(M.gain || 1, 0).raw().toBuffer();
  // Hangar : ce qui est métal ou peinture, lu dans le modèle d'origine (vert = rugosité, bleu = métal)
  const mr = HD && await sharp(d.getRoot().listMaterials()[0].getMetallicRoughnessTexture().getImage()).resize(S, S).removeAlpha().blur(2).raw().toBuffer();
  const ao = corps ? creux(P0, N0, I, n) : new Float32Array(n).fill(.73);
  // Repère du jeu : x = z d'origine, z = -x d'origine
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3); for (let i = 0; i < n; i++) { P[i * 3] = P0[i * 3 + 2]; P[i * 3 + 1] = P0[i * 3 + 1]; P[i * 3 + 2] = -P0[i * 3]; N[i * 3] = N0[i * 3 + 2]; N[i * 3 + 1] = N0[i * 3 + 1]; N[i * 3 + 2] = -N0[i * 3]; }
  if (!corps) caler(P, N, id);
  // Triangles d'origine rangés par case, pour trouver le point de surface le plus proche
  const G = .006, C = 200, cell = new Map(), key = (a, b, c) => (a * C * 2 + b) * C * 2 + c, ix = v => Math.floor(v / G) + C;
  for (let t = 0; t < I.length; t += 3) { const v = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], lo = [0, 1, 2].map(k => ix(Math.min(...v.map(q => P[q + k])))), hi = [0, 1, 2].map(k => ix(Math.max(...v.map(q => P[q + k])))); for (let a = lo[0]; a <= hi[0]; a++) for (let b = lo[1]; b <= hi[1]; b++) for (let c = lo[2]; c <= hi[2]; c++) { const k = key(a, b, c), l = cell.get(k); if (l) l.push(t); else cell.set(k, [t]); } }
  const W = [0, 0, 0], proche = (px, py, pz, t) => { // point du triangle le plus proche (Ericson), poids dans W
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ax = P[a], ay = P[a + 1], az = P[a + 2], ux = P[b] - ax, uy = P[b + 1] - ay, uz = P[b + 2] - az, vx = P[c] - ax, vy = P[c + 1] - ay, vz = P[c + 2] - az, wx = px - ax, wy = py - ay, wz = pz - az;
    const d1 = ux * wx + uy * wy + uz * wz, d2 = vx * wx + vy * wy + vz * wz, uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz, d3 = d1 - uu, d4 = d2 - uv, d5 = d1 - uv, d6 = d2 - vv; let q, r;
    const vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
    if (d1 <= 0 && d2 <= 0) q = r = 0; else if (d3 >= 0 && d4 <= d3) { q = 1; r = 0; } else if (vc <= 0 && d1 >= 0 && d3 <= 0) { q = d1 / (d1 - d3); r = 0; } else if (d6 >= 0 && d5 <= d6) { q = 0; r = 1; } else if (vb <= 0 && d2 >= 0 && d6 <= 0) { q = 0; r = d2 / (d2 - d6); } else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { r = (d4 - d3) / ((d4 - d3) + (d5 - d6)); q = 1 - r; } else { const k = 1 / (va + vb + vc); q = vb * k; r = vc * k; }
    W[0] = 1 - q - r; W[1] = q; W[2] = r; const ex = wx - ux * q - vx * r, ey = wy - uy * q - vy * r, ez = wz - uz * q - vz * r; return ex * ex + ey * ey + ez * ez;
  };
  const lit = (u, v, tex) => { u = clamp(u * S - .5, 0, S - 1.001); v = clamp(v * S - .5, 0, S - 1.001); const x = u | 0, y = v | 0, f = u - x, g = v - y, q = (y * S + x) * 3; return [0, 1, 2].map(k => (tex[q + k] * (1 - f) + tex[q + 3 + k] * f) * (1 - g) + (tex[q + S * 3 + k] * (1 - f) + tex[q + S * 3 + 3 + k] * f) * g); };
  const [ey, ez] = M.ep || [], [gy, gz] = M.ge || [], B = .0012, zone = (x, y, z) => { const a = Math.abs(z), e = Math.min((a - ez * .93) / B, (y - (M.co[0] + (ey - M.co[0]) * .62)) / B, (M.haut + .02 - y) / B), g = Math.min((x - (M.gx ?? .03)) / B, (.052 - Math.abs(y - gy)) / B, (.05 - Math.abs(a - gz)) / B); return clamp(Math.max(e, g), 0, 1); };
  for (const [suf, Q] of HD ? [['-h', GRAND]] : corps ? [['', GRAND], ['-b', 512]] : [['', 1024]]) {
    const b = fs.readFileSync(`${DST}/${id}${suf}.bin`), ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), [nv, na, k, sn, sk] = corps ? new Uint32Array(ab, 0, 6) : (([n, k, a, b]) => [n, n, k, a, b])(new Uint32Array(ab, 0, 4)); let o = corps ? 24 + 39 * 4 : 16; const take = (T, c) => { const a = new T(ab, o, c); o += c * T.BYTES_PER_ELEMENT; return a; };
    const mp = take(Int16Array, nv * 3), mu = take(Int16Array, nv * 2); take(Int16Array, sn * 3); const mi = take(Uint16Array, k); take(Uint16Array, sk); const mn = take(Int8Array, nv * 3);
    const tx = Buffer.alloc(Q * Q * 4), nm = Buffer.alloc(Q * Q * 3, 128), mt = HD && Buffer.alloc(Q * Q * 3), set = new Uint8Array(Q * Q); for (let q = 2; q < nm.length; q += 3) nm[q] = 255;
    for (let i = 0; i < k; i += 3) {
      const t = [mi[i], mi[i + 1], mi[i + 2]]; if (t[0] >= na) continue; const [ax, ay, bx, by, cx, cy] = t.flatMap(v => [mu[v * 2] / 32767 * Q - .5, mu[v * 2 + 1] / 32767 * Q - .5]), ar = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(ar) < 1e-9) continue;
      const pt = t.map(v => [0, 1, 2].map(c => mp[v * 3 + c] / 32767)), nt = t.map(v => [0, 1, 2].map(c => mn[v * 3 + c] / 127)), e1 = pt[1].map((v, c) => v - pt[0][c]), e2 = pt[2].map((v, c) => v - pt[0][c]), du = [bx - ax, cx - ax], dv = [by - ay, cy - ay];
      for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy))); y <= Math.min(Q - 1, Math.max(ay, by, cy) + 1); y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx))); x <= Math.min(Q - 1, Math.max(ax, bx, cx) + 1); x++) {
        // Un point au bord d'un îlot appartient au triangle qui le contient ; à défaut, à un voisin à moins d'un point
        const u = ((bx - x) * (cy - y) - (cx - x) * (by - y)) / ar, v = ((cx - x) * (ay - y) - (ax - x) * (cy - y)) / ar, w = 1 - u - v, dans = u >= -.001 && v >= -.001 && w >= -.001, q = y * Q + x; if (dans ? set[q] === 2 : set[q]) continue;
        let uu = u, vv = v, ww = w; if (!dans) { uu = Math.max(0, u); vv = Math.max(0, v); ww = Math.max(0, w); const s = uu + vv + ww; uu /= s; vv /= s; ww /= s; if (Math.hypot(ax * uu + bx * vv + cx * ww - x, ay * uu + by * vv + cy * ww - y) > .8) continue; }
        const mix = A => [0, 1, 2].map(c => A[0][c] * uu + A[1][c] * vv + A[2][c] * ww), p = mix(pt), nn = mix(nt), l = Math.hypot(...nn) || 1; nn.forEach((_, c) => (nn[c] /= l)); const a = ix(p[0]), f = ix(p[1]), g = ix(p[2]); let m = 9, j = -1, B3 = [0, 0, 0];
        for (let r = 1; r < 5 && j < 0; r++) for (let h = -r; h <= r; h++) for (let e = -r; e <= r; e++) for (let c = -r; c <= r; c++) { if (r > 1 && Math.max(Math.abs(h), Math.abs(e), Math.abs(c)) < r) continue; const L = cell.get(key(a + h, f + e, g + c)); if (L) for (const z of L) { let s = proche(p[0], p[1], p[2], z); if (s >= m) continue; const v0 = I[z] * 3; if (N[v0] * nn[0] + N[v0 + 1] * nn[1] + N[v0 + 2] * nn[2] < .1) s += 1e-4; if (s < m) { m = s; j = z; B3 = [...W]; } } }
        if (j < 0) continue; const V = [I[j], I[j + 1], I[j + 2]], va = (A, c, s) => A[V[0] * s + c] * B3[0] + A[V[1] * s + c] * B3[1] + A[V[2] * s + c] * B3[2], c3 = lit(va(U, 0, 2), va(U, 1, 2), tex), lum = c3[0] * .3 + c3[1] * .59 + c3[2] * .11, om = .34 + .8 * Math.pow(clamp(va(ao, 0, 1), 0, 1), .9), sable = arme ? clamp((lum - 78) / 30, 0, 1) * clamp((c3[0] - c3[2]) / 6 + .5, 0, 1) * clamp((110 - Math.max(...c3) + Math.min(...c3)) / 25, 0, 1) : 0, z = corps ? zone(...p) * clamp((lum - (M.seuil ?? 42)) / 18, 0, 1) : sable * clamp(Math.min(p[0] + .23, -.13 - p[0]) / .002 + .5, 0, 1), gris = corps ? Math.min(255, 150 + lum * .75) : Math.min(255, 60 + lum); if (arme) [.56, .6, .64].forEach((g, c) => { c3[c] += (lum * g - c3[c]) * sable; });
        for (let c = 0; c < 3; c++) tx[q * 4 + c] = Math.min(255, (c3[c] * (1 - z) + gris * z) * om); tx[q * 4 + 3] = 255 - Math.round(z * 127); set[q] = dans ? 2 : 1; if (HD) { const e = lit(va(U, 0, 2), va(U, 1, 2), mr); mt[q * 3 + 1] = e[1] * (1 - z) + 140 * z; mt[q * 3 + 2] = e[2] * (1 - z); }
        // Relief : normale d'origine dans le repère de three.js (getTangentFrame)
        const qa = cr(e2, nn), qb = cr(nn, e1), T3 = qa.map((v, c) => v * du[0] + qb[c] * du[1]), Bt = qa.map((v, c) => v * dv[0] + qb[c] * dv[1]), sc = 1 / Math.sqrt(Math.max(dt(T3, T3), dt(Bt, Bt)) || 1), tt = T3.map(v => v * sc), bb = Bt.map(v => v * sc), hn = [va(N, 0, 3), va(N, 1, 3), va(N, 2, 3)], de = dt(tt, cr(bb, nn));
        if (Math.abs(de) > .05) { const r = [dt(hn, cr(bb, nn)) / de, dt(tt, cr(hn, nn)) / de, dt(tt, cr(bb, hn)) / de]; r[2] = Math.max(.15, r[2]); const h = Math.hypot(...r); r.forEach((v, c) => { nm[q * 3 + c] = Math.round((v / h * .5 + .5) * 255); }); }
      }
    }
    // Débord autour des îlots : les réductions de texture n'y mélangent plus de noir
    let bord = []; for (let q = 0; q < Q * Q; q++) if (set[q]) bord.push(q);
    while (bord.length) { const add = []; for (const q of bord) for (const j of [q - 1, q + 1, q - Q, q + Q]) if (j >= 0 && j < Q * Q && !set[j]) { set[j] = 1; tx.copy(tx, j * 4, q * 4, q * 4 + 4); nm.copy(nm, j * 3, q * 3, q * 3 + 3); if (HD) mt.copy(mt, j * 3, q * 3, q * 3 + 3); add.push(j); } bord = add; }
    await sharp(tx, { raw: { width: Q, height: Q, channels: 4 } }).resize(Math.min(Q, FIN), null, { kernel: 'lanczos3' }).webp({ quality: HD ? 80 : 88, alphaQuality: 90, smartSubsample: true }).toFile(`${DST}/${id}${suf}.webp`);
    await sharp(nm, { raw: { width: Q, height: Q, channels: 3 } }).resize(Math.min(Q, FIN)).webp({ quality: HD ? 80 : 88, smartSubsample: true }).toFile(`${DST}/${id}${suf}-n.webp`);
    if (HD) await sharp(mt, { raw: { width: Q, height: Q, channels: 3 } }).resize(512).webp({ quality: 82, smartSubsample: true }).toFile(`${DST}/${id}${suf}-m.webp`);
    console.log(id + suf, Q, fs.statSync(`${DST}/${id}${suf}.webp`).size >> 10, 'Ko', Math.round((Date.now() - t0) / 1000) + ' s');
  }
}
// Ombre des creux : part du ciel vue par chaque sommet, dans 48 directions (une image de profondeur par direction)
function creux(P, N, I, n) {
  const vu = new Float32Array(n), tot = new Float32Array(n), X = new Float32Array(n), Y = new Float32Array(n), Q = new Float32Array(n);
  for (let k = 0; k < D; k++) {
    const y = 1 - (k + .5) / D * 1.7, r = Math.sqrt(1 - y * y), f = k * 2.39996, a = [Math.cos(f) * r, y, Math.sin(f) * r], h = Math.abs(a[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
    let u = cr(h, a); const l = Math.hypot(...u); u = u.map(v => v / l); const w = cr(a, u), Z = new Float32Array(R * R).fill(-9), s = R / 1.8;
    for (let i = 0; i < n; i++) { const x = P[i * 3], b = P[i * 3 + 1], z = P[i * 3 + 2]; X[i] = (x * u[0] + b * u[1] + z * u[2]) * s + R / 2; Y[i] = (x * w[0] + b * w[1] + z * w[2]) * s + R / 2; Q[i] = x * a[0] + b * a[1] + z * a[2]; }
    for (let i = 0; i < I.length; i += 3) { const a = I[i], b = I[i + 1], c = I[i + 2], ar = (X[b] - X[a]) * (Y[c] - Y[a]) - (X[c] - X[a]) * (Y[b] - Y[a]); for (const v of [a, b, c]) { const q = (Y[v] | 0) * R + (X[v] | 0); if (Q[v] > Z[q]) Z[q] = Q[v]; } if (Math.abs(ar) < .5) continue;
      for (let y = Math.max(0, Math.ceil(Math.min(Y[a], Y[b], Y[c]))); y <= Math.min(R - 1, Math.max(Y[a], Y[b], Y[c])); y++) for (let x = Math.max(0, Math.ceil(Math.min(X[a], X[b], X[c]))); x <= Math.min(R - 1, Math.max(X[a], X[b], X[c])); x++) { const e = ((X[b] - x) * (Y[c] - y) - (X[c] - x) * (Y[b] - y)) / ar, f = ((X[c] - x) * (Y[a] - y) - (X[a] - x) * (Y[c] - y)) / ar, g = 1 - e - f; if (e < 0 || f < 0 || g < 0) continue; const z = Q[a] * e + Q[b] * f + Q[c] * g, q = y * R + x; if (z > Z[q]) Z[q] = z; } }
    for (let i = 0; i < n; i++) { const c = N[i * 3] * a[0] + N[i * 3 + 1] * a[1] + N[i * 3 + 2] * a[2]; if (c <= .05) continue; tot[i] += c; if (Z[(Y[i] | 0) * R + (X[i] | 0)] < Q[i] + .012) vu[i] += c; }
  }
  return vu.map((v, i) => tot[i] ? v / tot[i] : 1);
}

// Arme ou objet : même repère que le maillage publié (longueur ramenée à 1, posé à y = 0). Le sens retenu est celui qui colle au maillage
function caler(P, N, id) {
  const b = fs.readFileSync(`${DST}/${id}.bin`), nv = b.readUInt32LE(0), mp = new Int16Array(b.buffer.slice(b.byteOffset + 16, b.byteOffset + 16 + nv * 6)), O = Float32Array.from(P), ON = Float32Array.from(N); let best = null;
  for (const [x, z] of [[1, 1], [-1, -1]]) for (const tour of [0, 1]) {
    const q = Float32Array.from(O), f = A => { for (let i = 0; i < A.length; i += 3) { const [a, c] = [A[i], A[i + 2]]; A[i] = x * (tour ? c : a); A[i + 2] = z * (tour ? -a : c); } }; f(q); const lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < q.length; i++) { lo[i % 3] = Math.min(lo[i % 3], q[i]); hi[i % 3] = Math.max(hi[i % 3], q[i]); }
    const L = hi[0] - lo[0], m = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]; for (let i = 0; i < q.length; i++) q[i] = (q[i] - m[i % 3]) / L;
    let s = 0, c = 0; for (let i = 0; i < nv; i += Math.ceil(nv / 120)) { let d = 9; for (let j = 0; j < q.length; j += 9) d = Math.min(d, (q[j] - mp[i * 3] / 32767) ** 2 + (q[j + 1] - mp[i * 3 + 1] / 32767) ** 2 + (q[j + 2] - mp[i * 3 + 2] / 32767) ** 2); s += Math.sqrt(d); c++; }
    if (!best || s / c < best.e) { const nn = Float32Array.from(ON); f(nn); best = { e: s / c, q, nn }; }
  }
  console.log(id, 'écart moyen au maillage', best.e.toFixed(4)); if (best.e > .008) throw Error('modèle différent : ' + id); P.set(best.q); N.set(best.nn);
}
