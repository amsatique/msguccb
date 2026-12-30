"""Plateau à imprimer sur calque : python plateau.py sortie.pdf [a3|a4]. A3 : 2 feuilles ; A4 : 6 feuilles, bord à bord.
Couleurs seulement, jamais de noir : l'encre noire pigmentée arrête l'infrarouge. Les 20 cadres numérotés servent au calage."""
import sys
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.colors import Color
from reportlab.lib.units import mm
LX, LY, E = 597.7, 336.2, 597.7 / 1200; HAUT = 640 * E  # terrain 1200 x 640 du jeu, centré sur la vitre
fw, fh, nx, ny = (297, 420, 2, 1) if (sys.argv[2:] or ["a3"])[0] == "a3" else (210, 297, 3, 2)
bleu, pale, orange = Color(.10, .45, .75), Color(.62, .80, .92), Color(.95, .55, .15)
c = Canvas(sys.argv[1], pagesize=(fw * mm, fh * mm)); c.setTitle("Plateau Ligne de Rupture")
def dessin():
    X, Y = lambda x: (x - 600) * E, lambda y: (320 - y) * E
    c.setLineWidth(.2); c.setStrokeColor(pale)
    for x in range(0, 1201, 50): c.line(X(x), Y(0), X(x), Y(640))
    for y in range(20, 640, 50): c.line(X(0), Y(y), X(1200), Y(y))
    c.setLineWidth(1); c.setStrokeColor(bleu); c.rect(X(0) + .5, Y(640), 1200 * E - 1, HAUT); c.circle(0, 0, 45); c.line(0, Y(0), 0, Y(640))
    c.setStrokeColor(orange); c.setDash(6, 4); [c.line(X(x), Y(0), X(x), Y(640)) for x in (240, 960)]; c.setDash()
    c.setFont("Helvetica", 4)
    for n in range(20):
        x, y = X(75 + 1050 / 4 * (n % 5)), Y(95 + 150 * (n // 5)); c.setStrokeColor(bleu); c.setFillColor(bleu); c.setLineWidth(.35)
        for a in (-1, 1):
            for b in (-1, 1): u, v = x + a * 31.5, y + b * 44; c.line(u, v, u - a * 8, v); c.line(u, v, u, v - b * 8)
        c.line(x - 3, y, x + 3, y); c.line(x, y - 3, x, y + 3); c.drawString(x + 2, y + 2, str(n + 1))
for j in range(ny):
    for i in range(nx):
        c.saveState(); c.scale(mm, mm); c.translate(nx * fw / 2 - i * fw, ny * fh / 2 - (ny - 1 - j) * fh); dessin(); c.restoreState(); c.showPage()
c.save()
