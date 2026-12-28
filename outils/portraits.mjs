// Illustrations des machines : le rendu 3D posé (portraits.cjs) sur un décor peint, repeint par Z-Image (image -> image).
// COMFY=http://adresse:port node portraits.mjs <sortie> <liste.json> ; liste : { "id": { image, texte, force, graine } }
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
const B = process.env.COMFY, [out, list] = process.argv.slice(2);
if (!B || !list) { console.error('Usage : COMFY=http://adresse:port node portraits.mjs <sortie> <liste.json>'); process.exit(1); }
const get = async (p, o) => { const r = await fetch(B + p, o); if (!r.ok) throw new Error(`${p} : ${r.status} ${(await r.text()).slice(0, 1500)}`); return r; };
const flow = (image, text, seed, denoise, name) => ({
  1: { class_type: 'UNETLoader', inputs: { unet_name: 'z_image_turbo_bf16.safetensors', weight_dtype: 'default' } },
  2: { class_type: 'CLIPLoader', inputs: { clip_name: 'qwen_3_4b.safetensors', type: 'lumina2', device: 'default' } },
  3: { class_type: 'VAELoader', inputs: { vae_name: 'ae.safetensors' } },
  4: { class_type: 'ModelSamplingAuraFlow', inputs: { model: ['1', 0], shift: 3 } },
  5: { class_type: 'CLIPTextEncode', inputs: { clip: ['2', 0], text } },
  6: { class_type: 'ConditioningZeroOut', inputs: { conditioning: ['5', 0] } },
  7: { class_type: 'LoadImage', inputs: { image } },
  11: { class_type: 'VAEEncode', inputs: { pixels: ['7', 0], vae: ['3', 0] } },
  8: { class_type: 'KSampler', inputs: { model: ['4', 0], positive: ['5', 0], negative: ['6', 0], latent_image: ['11', 0], seed, steps: 12, cfg: 1, sampler_name: 'res_multistep', scheduler: 'simple', denoise } },
  9: { class_type: 'VAEDecode', inputs: { samples: ['8', 0], vae: ['3', 0] } },
  10: { class_type: 'SaveImage', inputs: { images: ['9', 0], filename_prefix: `rupture/${name}` } },
});
await mkdir(out, { recursive: true }); const jobs = [];
for (const [name, q] of Object.entries(JSON.parse(await readFile(list)))) {
  const form = new FormData(); form.append('image', new Blob([await readFile(q.image)]), `rupture-${name}.png`); form.append('overwrite', 'true');
  const image = (await (await get('/upload/image', { method: 'POST', body: form })).json()).name;
  jobs.push([name, (await (await get('/prompt', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt: flow(image, q.texte, q.graine || 1, q.force || .55, name) }) })).json()).prompt_id]);
}
console.log(jobs.length, 'images en file');
for (const [name, id] of jobs) {
  let h; while (!(h = (await (await get('/history/' + id)).json())[id])) await new Promise(r => setTimeout(r, 2000));
  if (h.status.status_str !== 'success') throw new Error(name + ' : ' + JSON.stringify(h.status.messages.at(-1)).slice(0, 1500));
  const { filename, subfolder, type } = h.outputs[10].images[0];
  await writeFile(path.join(out, name + '.png'), Buffer.from(await (await get('/view?' + new URLSearchParams({ filename, subfolder, type }))).arrayBuffer())); console.log(name);
}
