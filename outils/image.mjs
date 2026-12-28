// Texte -> image de machine avec Z-Image Turbo, sur un ComfyUI du réseau local.
// COMFY=http://adresse:port node image.mjs <dossier de sortie> <machines.json> [graines par machine]
// machines.json : { "nom": "Silhouette: … Head: … Chest: … Back: … Shoulders: … Colours: …" }
// Un texte qui commence par « ! » est envoyé tel quel, en 1024 x 1024 (ou TAILLE=1344x768) et en tête de file (textures des décors).
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
const B = process.env.COMFY, [out, list, n = 2] = process.argv.slice(2);
if (!B || !list) { console.error('Usage : COMFY=http://adresse:port node image.mjs <sortie> <machines.json> [graines]'); process.exit(1); }
const [W, H] = (process.env.TAILLE || '1024x1024').split('x'); // taille des textes « ! »
const get = async (p, o) => { const r = await fetch(B + p, o); if (!r.ok) throw new Error(`${p} : ${r.status} ${(await r.text()).slice(0, 1500)}`); return r; };
const text = d => `Full body front view of a colossal 20-metre military mecha, a giant piloted humanoid war machine from a serious real-robot science fiction film. Ultra detailed hard-surface 3D render, like a premium master-grade scale model.
${d}
Design language: sharp angular armour plates with bevelled edges, layered armour over a dark mechanical inner frame, very fine thin panel lines, small vents, small thruster nozzles, armoured skirt plates around the hips, wide armoured lower legs, big angular feet. Small head compared with the body.
Scale details are tiny: small warning stripes, small stencil markings, small maintenance hatches. No big rivets, no round toy shapes, no steampunk.
Finish: matte military paint, subtle edge wear and light weathering, satin metal joints.
Pose: standing perfectly straight facing the camera, symmetrical A-pose, arms held away from the body, empty open mechanical hands, legs apart, feet flat, whole machine visible with a margin.
Isolated on a plain pure white background, soft even studio lighting, no weapon, no logo.`;
const flow = (d, seed, name) => ({
  1: { class_type: 'UNETLoader', inputs: { unet_name: 'z_image_turbo_bf16.safetensors', weight_dtype: 'default' } },
  2: { class_type: 'CLIPLoader', inputs: { clip_name: 'qwen_3_4b.safetensors', type: 'lumina2', device: 'default' } },
  3: { class_type: 'VAELoader', inputs: { vae_name: 'ae.safetensors' } },
  4: { class_type: 'ModelSamplingAuraFlow', inputs: { model: ['1', 0], shift: 3 } },
  5: { class_type: 'CLIPTextEncode', inputs: { clip: ['2', 0], text: d[0] === '!' ? d.slice(1) : text(d) } },
  6: { class_type: 'ConditioningZeroOut', inputs: { conditioning: ['5', 0] } },
  7: { class_type: 'EmptySD3LatentImage', inputs: { width: +W, height: d[0] === '!' ? +H : 1536, batch_size: 1 } },
  8: { class_type: 'KSampler', inputs: { model: ['4', 0], positive: ['5', 0], negative: ['6', 0], latent_image: ['7', 0], seed, steps: 8, cfg: 1, sampler_name: 'res_multistep', scheduler: 'simple', denoise: 1 } },
  9: { class_type: 'VAEDecode', inputs: { samples: ['8', 0], vae: ['3', 0] } },
  10: { class_type: 'SaveImage', inputs: { images: ['9', 0], filename_prefix: `rupture/${name}` } },
});
await mkdir(out, { recursive: true });
const jobs = [];
for (const [name, d] of Object.entries(JSON.parse(await readFile(list))))
  for (let s = 1; s <= +n; s++) {
    const { prompt_id } = await (await get('/prompt', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt: flow(d, s, name), front: d[0] === '!' }) })).json();
    jobs.push([`${name}-${s}`, prompt_id]);
  }
console.log(jobs.length, 'images en file');
for (const [name, id] of jobs) {
  let h; while (!(h = (await (await get('/history/' + id)).json())[id])) await new Promise(r => setTimeout(r, 2000));
  if (h.status.status_str !== 'success') throw new Error(name + ' : ' + JSON.stringify(h.status.messages.at(-1)).slice(0, 1500));
  const { filename, subfolder, type } = h.outputs[10].images[0];
  await writeFile(path.join(out, name + '.png'), Buffer.from(await (await get('/view?' + new URLSearchParams({ filename, subfolder, type }))).arrayBuffer())); console.log(name);
}
