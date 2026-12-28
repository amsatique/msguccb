// Textures des décors : node decors.mjs <images de image.mjs> <sortie>
import sharp from 'sharp';
const [,, I, O] = process.argv, crop = (f, x, y, X, Y) => sharp(`${I}/${f}.png`).extract({ left: x, top: y, width: X - x, height: Y - y }).resize(512, 512, { fit: 'fill' }).removeAlpha();
// Fenêtres du béton : deux sur trois sont éteintes
const b = await crop('facade-beton', 28, 36, 1000, 1002).linear(1.2, 0).raw().toBuffer(), on = [3, 8, 10, 17, 19, 24, 28, 29, 35];
for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const q = (y * 512 + x) * 3, c = (y * 6 >> 9) * 6 + (x * 6 >> 9); if (on.includes(c)) continue; const k = Math.min(1, Math.max(0, (b[q] - b[q + 2] - 22) / 40)), l = b[q] * .3 + b[q + 1] * .59 + b[q + 2] * .11; [.42, .5, .6].forEach((v, j) => { b[q + j] = b[q + j] * (1 - k) + l * v * k; }); }
await sharp({ create: { width: 1024, height: 1024, channels: 3, background: '#fff' } }).composite([
  { input: b, raw: { width: 512, height: 512, channels: 3 }, left: 0, top: 0 }, { input: await crop('facade-verre', 58, 56, 966, 738).modulate({ brightness: 1.5 }).png().toBuffer(), left: 512, top: 0 },
  { input: await crop('facade-brique', 64, 100, 962, 852).modulate({ brightness: 1.6 }).png().toBuffer(), left: 0, top: 512 }, { input: await crop('toit', 38, 34, 992, 988).png().toBuffer(), left: 512, top: 512 },
  { input: { create: { width: 5, height: 5, channels: 3, background: '#fff' } }, left: 512, top: 1019 }]).webp({ quality: 86 }).toFile(O + '/ville.webp');
// Port, mine et station : quatre motifs par texture (haut gauche, haut droite, bas gauche, bas droite)
const POINT = { input: { create: { width: 5, height: 5, channels: 3, background: '#fff' } }, left: 512, top: 1019 }, TOIT = ['toit', 38, 34, 992, 988];
for (const [nom, cases] of Object.entries({
  quai: [['conteneurs-1', 48, 46, 985, 979], ['entrepot-1', 0, 345, 1024, 970], ['navire-1', 0, 340, 1024, 1022], TOIT],
  fosse: [['falaise-1', 0, 135, 1024, 1022], ['ferraille-1', 0, 140, 1024, 885], ['usine-1', 85, 380, 935, 915], TOIT],
  glace: [['glacier-2', 0, 230, 1024, 980], ['usine-1', 85, 380, 935, 915], ['coque-gelee-1', 0, 310, 1024, 975], TOIT],
  serre: [['verriere-1', 0, 300, 1024, 990], ['hydro-1', 78, 70, 960, 935], ['cuve-1', 60, 70, 960, 930], ['sol-anneau-1', 0, 0, 1024, 1024]],
  anneau: [['paroi-1', 62, 58, 962, 962], ['reservoir-1', 70, 190, 955, 845], ['machinerie-1', 72, 135, 950, 890], ['sol-anneau-1', 0, 0, 1024, 1024]],
})) await sharp({ create: { width: 1024, height: 1024, channels: 3, background: '#fff' } }).composite([...await Promise.all(cases.map(async (c, i) => ({ input: await crop(...c).modulate({ brightness: { 'machinerie-1': 2.2, 'navire-1': 1.4 }[c[0]] || 1.1, saturation: nom === 'glace' && i === 1 ? .35 : { 'falaise-1': .65, 'glacier-2': .75 }[c[0]] || 1 }).png().toBuffer(), left: i % 2 * 512, top: (i >> 1) * 512 }))), POINT]).webp({ quality: 84 }).toFile(`${O}/${nom}.webp`);
// Sols sans couture : fondu avec leur copie décalée d'une demi-image
for (const [src, nom, gain] of [['asphalte', 'asphalte', 1.45], ['sol-quai-1', 'sol-quai', 1], ['sol-fosse-1', 'sol-fosse', 1], ['sol-anneau-1', 'sol-anneau', 1], ['sol-glace-2', 'sol-glace', .92], ['sol-serre-2', 'sol-serre', 1.25]]) {
  const N = src === 'asphalte' ? 512 : 1024, a = await sharp(`${I}/${src}.png`).resize(N, N).linear(gain, gain > 1 ? 6 : 0).modulate({ saturation: { 'sol-fosse': .55, 'sol-serre': .7 }[nom] || 1 }).removeAlpha().raw().toBuffer(), o = Buffer.alloc(N * N * 3), h = N / 2, bord = src.startsWith('sol-anneau') ? 1 : N * .14;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = Math.min(1, Math.min(x, y, N - 1 - x, N - 1 - y) / bord), q = (y * N + x) * 3, r = ((y + h) % N * N + (x + h) % N) * 3; for (let j = 0; j < 3; j++) o[q + j] = a[q + j] * k + a[r + j] * (1 - k); }
  await sharp(o, { raw: { width: N, height: N, channels: 3 } }).webp({ quality: nom === 'sol-serre' ? 50 : 80 }).toFile(`${O}/${nom}.webp`);
}
