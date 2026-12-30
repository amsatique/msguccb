"""Pose détourée + décor -> image à redessiner, et liste pour outils/portraits.mjs. python assembler.py <jeu> <poses> <decors peints> <sortie>"""
import json, sys
from pathlib import Path
from PIL import Image
jeu, poses, fonds, out = map(Path, sys.argv[1:]); W, H = 1088, 1520; out.mkdir(exist_ok=True)
L = json.loads((jeu / "outils/portraits.json").read_text()); D = json.loads((Path(__file__).parent / "decors.json").read_text()); j = {}
for id, decor in D.items():
    if not (poses / f"{id}.png").exists(): continue
    m = Image.open(poses / f"{id}.png").convert("RGBA"); m = m.crop(m.getbbox()); s = max(W * .95 / m.width, H / m.height)
    m = m.resize((round(m.width * s), round(m.height * s)), Image.LANCZOS); f = Image.open(fonds / f"{id}-1.png").convert("RGBA").resize((W, H))
    c = Image.new("RGBA", (W, H)); c.paste(m, ((W - m.width) // 2, 150)); f.alpha_composite(c); f.convert("RGB").save(out / f"{id}.png"); t = L[id][2]
    texte = f"1990s military mecha anime OVA key art, hand-drawn cel animation, crisp ink outlines, two-tone cel shading, painted background. Low angle hero shot of a colossal military robot, detailed mechanical armour with panel lines, vents and hydraulics, small glowing eyes. Any free hand is an empty mechanical hand with five fingers. {t[0].upper() + t[1:]}, cream coloured shoulder armour. Background: {decor[0].lower() + decor[1:]}. Dramatic rim light, intense war mood. No text, no logo, no letters."
    for g in (1, 2): j[f"{id}-{g}"] = {"image": str(out / f"{id}.png"), "texte": texte, "force": .5, "graine": g}
(out / "liste.json").write_text(json.dumps(j))
