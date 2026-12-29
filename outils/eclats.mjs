// Retire les éclats qui flottent une fois les membres séparés (restes de main sur une jambe, ou l'inverse), dans les .bin publiés.
// node eclats.mjs <dossier des modèles> [essai]   : « essai » compte sans écrire. Les faces retirées sont aplaties, la disposition du fichier ne change pas.
import fs from 'fs';
const [, , DIR, essai] = process.argv, groupe = b => b > 8 ? 4 : b > 5 ? 3 : b > 3 ? 2 : b > 1 ? 1 : 0;
for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.bin'))) {
  const buf = fs.readFileSync(`${DIR}/${f}`), ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), [n, na, k, sn, sk] = new Uint32Array(ab, 0, 5); let o = 24 + 39 * 4; const take = (T, c) => { const a = new T(ab, o, c); o += c * T.BYTES_PER_ELEMENT; return a; };
  const P = take(Int16Array, n * 3); take(Int16Array, n * 2); const SP = take(Int16Array, sn * 3), I = take(Uint16Array, k), SI = take(Uint16Array, sk); take(Int8Array, n * 3); const B = take(Uint8Array, n * 2), W = take(Uint8Array, n), SB = take(Uint8Array, sn * 2), SW = take(Uint8Array, sn), bilan = [];
  const net = (P, I, B, W, de, a) => {
    const id = new Map(), pere = [], tete = i => { while (pere[i] !== i) i = pere[i] = pere[pere[i]]; return i; }, g = v => groupe(W[v] > 127 ? B[v * 2 + 1] : B[v * 2]), cle = v => { const q = [0, 1, 2].map(c => Math.round(P[v * 3 + c] / 40)).join() + '/' + g(v); let i = id.get(q); if (i === undefined) { id.set(q, i = pere.length); pere.push(i); } return i; }, T = [];
    for (let i = de; i < a; i += 3) { const t = [I[i], I[i + 1], I[i + 2]]; if (new Set(t).size < 3) continue; const c = t.map(cle); pere[tete(c[1])] = tete(c[0]); pere[tete(c[2])] = tete(c[0]); T.push([i, t, c[0]]); }
    const lots = new Map(); for (const t of T) { const r = tete(t[2]); (lots.get(r) || lots.set(r, []).get(r)).push(t); }
    const L = [...lots.values()].map(l => ({ l, v: [...new Set(l.flatMap(t => t[1]))] })); let retire = 0;
    for (const p of L) {
      if (p.l.length > (a - de) / 3 * .02) continue; const mg = g(p.v[0]); if (mg < 3 || p.v.some(v => g(v) !== mg)) continue; // seulement des restes de main restés sur une jambe : ailleurs, une petite pièce isolée peut être voulue
      let d = 9e9; for (const q of L) if (q !== p && q.l.length > (a - de) / 3 * .02) for (const y of q.v) if (g(y) === mg) for (const x of p.v) { const e = (P[x * 3] - P[y * 3]) ** 2 + (P[x * 3 + 1] - P[y * 3 + 1]) ** 2 + (P[x * 3 + 2] - P[y * 3 + 2]) ** 2; if (e < d) d = e; }
      if (Math.sqrt(d) / 32767 < .012) continue; for (const [i] of p.l) I[i + 1] = I[i + 2] = I[i]; retire += p.l.length;
    }
    return retire;
  };
  let lim = 0; while (lim < k && I[lim] < na) lim += 3; // détail d'abord, contour ensuite
  bilan.push(net(P, I, B, W, 0, lim), net(P, I, B, W, lim, k), net(SP, SI, SB, SW, 0, sk)); if (bilan.some(Boolean)) console.log(f, 'détail', bilan[0], 'contour', bilan[1], 'ombre', bilan[2]);
  if (!essai && bilan.some(Boolean)) fs.writeFileSync(`${DIR}/${f}`, Buffer.from(ab));
}
