// Image -> modèle 3D avec TRELLIS.2, sur un ComfyUI du réseau local.
// COMFY=http://adresse:port node comfy.mjs <dossier de sortie> <image.png...>
// trellis2.json : workflow « Pixal3D & TRELLIS.2 » de ComfyUI, au format API.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
const B = process.env.COMFY, [out, ...images] = process.argv.slice(2);
if (!B || !images.length) { console.error('Usage : COMFY=http://adresse:port node comfy.mjs <sortie> <image.png...>'); process.exit(1); }
const get = async (p, o) => { const r = await fetch(B + p, o); if (!r.ok) throw new Error(`${p} : ${r.status} ${(await r.text()).slice(0, 1500)}`); return r; };
const flow = JSON.parse(await readFile(new URL('trellis2.json', import.meta.url)));
await mkdir(out, { recursive: true });
for (const f of images) {
  const name = path.basename(f, path.extname(f)), form = new FormData(), t0 = Date.now(), w = structuredClone(flow);
  form.append('image', new Blob([await readFile(f)]), `rupture-${name}.png`); form.append('overwrite', 'true');
  w[122].inputs.image = (await (await get('/upload/image', { method: 'POST', body: form })).json()).name;
  if (process.env.RES) w[94].inputs.target_resolution = +process.env.RES; // 1024 quand un gros volume creux déborde de la carte graphique (1536 d'origine)
  w[316].inputs.value = true; w[322].inputs.filename_prefix = `rupture/${name}`; // 316 : TRELLIS.2 plutôt que Pixal3D
  const { prompt_id } = await (await get('/prompt', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt: w }) })).json();
  console.log(name, 'en file', prompt_id);
  let h; while (!(h = (await (await get('/history/' + prompt_id)).json())[prompt_id])) await new Promise(r => setTimeout(r, 3000));
  if (h.status.status_str !== 'success') throw new Error(name + ' : ' + JSON.stringify(h.status.messages.at(-1)).slice(0, 1500));
  // Le nœud de sortie range son fichier sous une clé qui dépend de la version : on cherche le .glb
  const files = []; JSON.stringify(h.outputs, (k, v) => { if (v?.filename?.endsWith('.glb')) files.push(v); else if (typeof v === 'string' && v.endsWith('.glb') && k !== 'filename') files.push({ filename: path.posix.basename(v.replaceAll('\\', '/')), subfolder: path.posix.dirname(v.replaceAll('\\', '/')), type: 'output' }); return v; });
  if (!files.length) throw new Error('aucun .glb : ' + JSON.stringify(h.outputs).slice(0, 800));
  const { filename, subfolder = '', type = 'output' } = files.at(-1), data = Buffer.from(await (await get('/view?' + new URLSearchParams({ filename, subfolder, type }))).arrayBuffer());
  await writeFile(path.join(out, name + '.glb'), data); console.log(name, (data.length / 1e6).toFixed(1) + ' Mo en ' + Math.round((Date.now() - t0) / 1000) + ' s');
}
