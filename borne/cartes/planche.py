"""Planches A4 recto verso, 9 cartes de 63 x 88 mm. python planche.py <dossier du jeu> <sortie.pdf> [id,id...] [--sample]
--sample : cartes à montrer, « SAMPLE » en travers et dos sans motif, donc illisibles par la borne.
Le dos porte le motif lu par la caméra : à imprimer au LASER (l'encre noire de beaucoup d'imprimantes à jet d'encre disparaît en infrarouge)."""
import json, subprocess, sys
from io import BytesIO
from pathlib import Path
import cv2
from PIL import Image
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader, simpleSplit
from reportlab.pdfgen import canvas

sample = "--sample" in sys.argv; sys.argv = [a for a in sys.argv if a != "--sample"]
jeu, sortie = Path(sys.argv[1]), sys.argv[2]
JS = "const D=require(process.argv[1]+'/data.js');console.log(JSON.stringify([...D.MACHINES,...D.PILOTS].map(c=>({id:c.id,name:c.name,r:c.r,cost:c.cost,type:c.type,text:c.text,regle:c.type==='pilote'?c.don&&c.don.name+' : '+c.don.text:c.cap?c.cap.name+' : '+c.cap.text:c.rupture}))))"
cartes = json.loads(subprocess.run(["node", "-e", JS, str(jeu.resolve())], capture_output=True, text=True, check=True).stdout)
# numéro de motif figé à la première impression : une carte déjà imprimée garde toujours le sien
F = Path(__file__).parent / "numeros.json"; num = json.loads(F.read_text()) if F.exists() else {}
for c in cartes: num.setdefault(c["id"], len(num))
assert len(num) <= 587
if not sample: F.write_text(json.dumps(num, indent=0))
if len(sys.argv) > 3: cartes = [c for i in sys.argv[3].split(",") for c in cartes if c["id"] == i]
DICO = cv2.aruco.getPredefinedDictionary(cv2.aruco.DICT_APRILTAG_36h11)
W, H, MOTIF = 63 * mm, 88 * mm, 48 * mm; X0, Y0 = (A4[0] - 3 * W) / 2, (A4[1] - 3 * H) / 2
COUL = ["#7c8a86", "#3f86c4", "#b04fc0", "#e0a020"]; RAR = ["Série", "Renforcée", "Prototype", "Relique"]
pdf = canvas.Canvas(sortie, pagesize=A4)

def coupe():
    pdf.setStrokeColor("#999999"); pdf.setLineWidth(.3)
    for i in range(4):
        x, y = X0 + i * W, Y0 + i * H
        for a in (4 * mm, A4[1] - 4 * mm): pdf.line(x, a - 3 * mm, x, a + 3 * mm)
        for a in (4 * mm, A4[0] - 4 * mm): pdf.line(a - 3 * mm, y, a + 3 * mm, y)

def tampon(x, y, coul, fond):
    """« SAMPLE » en diagonale, d'un coin à l'autre de la carte."""
    pdf.saveState(); q = pdf.beginPath(); q.rect(x, y, W, H); pdf.clipPath(q, stroke=0, fill=0)
    pdf.translate(x + W / 2, y + H / 2); pdf.rotate(50); pdf.setFont("Helvetica-Bold", 56); pdf.setLineWidth(1.2)
    pdf.setFillColor(coul, alpha=.6); pdf.setStrokeColor(fond, alpha=.75); pdf.drawCentredString(0, -20, "SAMPLE", mode=2); pdf.restoreState()

for p in range(0, len(cartes), 9):
    for k, c in enumerate(cartes[p:p + 9]):
        x, y = X0 + k % 3 * W, Y0 + (2 - k // 3) * H; pdf.setFillColor("#141b19"); pdf.rect(x, y, W, H, stroke=0, fill=1)
        pdf.setFillColor(COUL[c["r"]]); pdf.rect(x, y + H - 11 * mm, W, 11 * mm, stroke=0, fill=1)
        n = [f for f in (jeu / d / f"{c['id']}.webp" for d in ("machines", "pilotes", "portraits")) if f.exists()]
        if n:
            im = Image.open(n[0]).convert("RGB"); r = 57 / 43; w, h = im.size
            im = im.crop(((w - h * r) / 2, 0, (w + h * r) / 2, h)) if w / h > r else im.crop((0, 0, w, w / r)); b = BytesIO(); im.save(b, "JPEG", quality=92); b.seek(0)
            pdf.drawImage(ImageReader(b), x + 3 * mm, y + H - 56 * mm, 57 * mm, 43 * mm)
        t = 11
        while pdf.stringWidth(c["name"], "Helvetica-Bold", t) > W - 17 * mm: t -= .5
        pdf.setFillColor("#ffffff"); pdf.setFont("Helvetica-Bold", t); pdf.drawString(x + 3 * mm, y + H - 7.5 * mm, c["name"]); pdf.drawRightString(x + W - 3 * mm, y + H - 7.5 * mm, str(c["cost"]))
        pdf.setFont("Helvetica", 6.5); yy = y + 27 * mm; pdf.drawString(x + 3 * mm, yy, f"{RAR[c['r']]} · {c['type'].capitalize()}")
        for i, l in enumerate(simpleSplit(c["regle"] or "", "Helvetica-Bold", 7, W - 6 * mm)[:6]): pdf.setFont("Helvetica-Bold", 7); pdf.drawString(x + 3 * mm, yy - (5 + 3 * i) * mm, l)
        pdf.setFont("Helvetica-Oblique", 5.8); pdf.setFillColor("#b9c4c0")
        for i, l in enumerate(simpleSplit(c["text"], "Helvetica-Oblique", 5.8, W - 6 * mm)[:1]): pdf.drawString(x + 3 * mm, y + 3 * mm, l)
        if sample: tampon(x, y, "#ffffff", "#141b19")
    coupe(); pdf.showPage()
    for k, c in enumerate(cartes[p:p + 9]):  # verso : colonnes échangées, pour tomber en face en retournant sur le grand côté
        x, y = X0 + (2 - k % 3) * W, Y0 + (2 - k // 3) * H
        if sample:
            pdf.setFillColor("#141b19"); pdf.rect(x, y, W, H, stroke=0, fill=1); tampon(x, y, "#ffffff", "#141b19")
            pdf.setFillColor("#ffffff"); pdf.setFont("Helvetica", 6.5); pdf.drawCentredString(x + W / 2, y + 5 * mm, "Ligne de Rupture · spécimen, non jouable"); continue
        m = cv2.aruco.generateImageMarker(DICO, num[c["id"]], 8 * 40); b = BytesIO(); Image.fromarray(m).save(b, "PNG"); b.seek(0)
        pdf.drawImage(ImageReader(b), x + (W - MOTIF) / 2, y + (H - MOTIF) / 2, MOTIF, MOTIF)
        pdf.setFillColor("#000000"); pdf.setFont("Helvetica", 6); pdf.drawCentredString(x + W / 2, y + 5 * mm, f"{c['name']} · {num[c['id']]}")
        pdf.setFillColor("#000000"); q = pdf.beginPath(); q.moveTo(x + W / 2 - 4 * mm, y + H - 12 * mm); q.lineTo(x + W / 2 + 4 * mm, y + H - 12 * mm); q.lineTo(x + W / 2, y + H - 6 * mm); q.close(); pdf.drawPath(q, fill=1, stroke=0)
    coupe(); pdf.showPage()
pdf.save(); print(len(cartes), "cartes,", -(-len(cartes) // 9), "feuilles recto verso")
