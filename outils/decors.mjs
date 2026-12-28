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
// Asphalte sans couture : fondu avec sa copie décalée d'une demi-image
const N = 512, a = await sharp(I + '/asphalte.png').resize(N, N).linear(1.45, 6).removeAlpha().raw().toBuffer(), o = Buffer.alloc(N * N * 3), h = N / 2;
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const e = Math.min(x, y, N - 1 - x, N - 1 - y) / 70, k = Math.min(1, e), q = (y * N + x) * 3, r = ((y + h) % N * N + (x + h) % N) * 3; for (let j = 0; j < 3; j++) o[q + j] = a[q + j] * k + a[r + j] * (1 - k); }
await sharp(o, { raw: { width: N, height: N, channels: 3 } }).webp({ quality: 84 }).toFile(O + '/asphalte.webp');
