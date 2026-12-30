"""Banc d'essai sans matériel : fabrique l'image que verrait la caméra, puis compare le suivi à la vérité.

Tout est simulé : géométrie, objectif déformant, flou, contraste, bruit. Les niveaux de contraste de la dalle LCD
sont des estimations (40 % d'infrarouge transmis à chaque passage), à remplacer par de vraies photos dès l'étape 1.
"""
import math, sys, time
import cv2, numpy as np
from suivi import Calage, Suivi, cherche, detecteur, DICO, L, H

LARG = 597.7                      # mm, dalle 27 pouces 16/9
MM = LARG / L                     # mm par unité du jeu
MOTIF, CARTE = 48.0, (63.0, 88.0)  # mm
F, DIST, K1 = 550.0, 281.0, -.055  # OV9281 1280 x 720, objectif 1,65 mm et pixels de 3 µm : focale en pixels, distance caméra-carte, déformation
rng = np.random.default_rng(3)


def projette(p):
    """Point du plateau (unités du jeu) -> pixel. x inversé : la caméra regarde par-dessous, et elle est un peu de travers."""
    P = np.stack([-(p[:, 0] - L / 2) * MM, (p[:, 1] - H / 2) * MM, np.full(len(p), DIST)], 1)
    P = P @ cv2.Rodrigues(np.array([.02, -.015, .01]))[0].T
    q = P[:, :2] / P[:, 2:]; r = (q**2).sum(1, keepdims=True)
    return q * (1 + K1 * r + .008 * r * r) * F + [640, 360]


def coins(x, y, a, w, h):
    """Rectangle posé, vu de dessus. L'avant de la carte est son haut."""
    u, v = np.array([math.cos(a), math.sin(a)]), np.array([-math.sin(a), math.cos(a)])  # avant, droite
    return np.array([[x, y] + u * h / 2 * s + v * w / 2 * d for s, d in ((1, 1), (1, -1), (-1, -1), (-1, 1))])  # dos : gauche et droite échangées


def rendu(cartes, blanc, noir, flou, bruit, inegal, ech=2):
    img = np.full((720 * ech, 1280 * ech), noir * 1.0, np.float32)
    S = np.diag([ech, ech, 1.0])
    for i, (x, y, a) in cartes.items():
        n = 10; g = (np.linspace(0, 1, n + 1))
        for (w, h, tex) in ((*CARTE, None), (MOTIF, MOTIF, i)):
            C = coins(x, y, a, w / MM, h / MM); T = 400
            src = np.full((T, T), 255, np.uint8) if tex is None else cv2.aruco.generateImageMarker(DICO, tex, T)
            # découpe en petites plaques pour suivre la déformation de l'objectif
            for r in range(n):
                for c in range(n):
                    def pt(u, v): return (C[0] * (1 - u) + C[1] * u) * (1 - v) + (C[3] * (1 - u) + C[2] * u) * v
                    q = np.array([pt(g[c], g[r]), pt(g[c + 1], g[r]), pt(g[c + 1], g[r + 1]), pt(g[c], g[r + 1])])
                    d = projette(q).astype(np.float32) * ech; s = np.float32([[g[c], g[r]], [g[c + 1], g[r]], [g[c + 1], g[r + 1]], [g[c], g[r + 1]]]) * T
                    x0, y0 = np.floor(d.min(0)).astype(int) - 1; x1, y1 = np.ceil(d.max(0)).astype(int) + 2
                    x0, y0, x1, y1 = max(0, x0), max(0, y0), min(1280 * ech, x1), min(720 * ech, y1)
                    if x1 <= x0 or y1 <= y0: continue
                    M = cv2.getPerspectiveTransform(s, d - np.float32([x0, y0])); t = (x1 - x0, y1 - y0)
                    m = np.zeros((t[1], t[0]), np.uint8); cv2.fillConvexPoly(m, np.round(d - [x0, y0]).astype(np.int32), 1)
                    v = cv2.warpPerspective(src, M, t, borderMode=cv2.BORDER_REPLICATE).astype(np.float32) / 255
                    z = img[y0:y1, x0:x1]; z[m > 0] = (noir + v * (blanc - noir))[m > 0]
    img = cv2.GaussianBlur(cv2.resize(img, (1280, 720), interpolation=cv2.INTER_AREA), (0, 0), flou)
    yy, xx = np.mgrid[:720, :1280]; img *= 1 - inegal * (((xx - 640) / 640) ** 2 + ((yy - 360) / 360) ** 2) / 2
    return np.clip(img * 255 + rng.normal(0, bruit, img.shape), 0, 255).astype(np.uint8)


# nom : blanc, noir, flou en pixels, bruit en niveaux, inégalité de lumière vers les bords
CAS = {"plateau en calque": (.60, .25, 1.7, 4, .45), "vitre seule": (.80, .10, .8, 3, .35), "dalle LCD, attendu": (.38, .14, 1.4, 4, .45), "dalle LCD, mauvais cas": (.22, .12, 2.2, 5, .6)}

if __name__ == "__main__":
    cv2.setNumThreads(1)  # temps de processeur sur un seul coeur
    N = int(sys.argv[1]) if len(sys.argv) > 1 else 40
    for nom, cas in CAS.items():
        # calage : une carte posée sur 20 emplacements affichés, avec 0,5 mm et 0,5 degré d'erreur de main
        A, B = [], []; det = detecteur()
        for gx in np.linspace(75, L - 75, 5):
            for gy in np.linspace(95, H - 95, 4):
                vrai = (gx + rng.normal(0, .5) / MM, gy + rng.normal(0, .5) / MM, -math.pi / 2 + math.radians(rng.normal(0, .5)))
                c = cherche(det, rendu({7: vrai}, *cas))
                if 7 in c: A += list(c[7]); B += list(coins(gx, gy, -math.pi / 2, MOTIF / MM, MOTIF / MM))
        s = Suivi(Calage().ajuste(A, B)); ep, ea, vus, ms = [], [], 0, []
        for _ in range(N):
            cartes = {}
            while len(cartes) < 3:
                q = (rng.uniform(75, L - 75), rng.uniform(75, H - 75), rng.uniform(-math.pi, math.pi))
                if all(math.hypot(q[0] - o[0], q[1] - o[1]) > 220 for o in cartes.values()): cartes[int(rng.integers(0, 587))] = q
            im = rendu(cartes, *cas); t = time.process_time(); r = s.brut(im); ms.append((time.process_time() - t) * 1000)
            faux = set(r) - set(cartes); assert not faux, f"motif inventé {faux}"
            for i, q in cartes.items():
                if i in r: vus += 1; ep.append(math.hypot(r[i][0] - q[0], r[i][1] - q[1]) * MM); ea.append(abs(math.degrees(math.atan2(math.sin(r[i][2] - q[2]), math.cos(r[i][2] - q[2])))))
        cv2.imwrite(f"sortie/{nom.replace(' ', '-').replace(',', '')}.png", im)
        print(f"{nom:24s} cartes lues {vus}/{3 * N}, position {np.median(ep):.2f} mm (95 % sous {np.percentile(ep, 95):.2f}, max {max(ep):.2f}), angle {np.median(ea):.2f}° (95 % sous {np.percentile(ea, 95):.2f}), calcul {np.median(ms):.1f} ms, calage sur {len(A) // 4}/20 poses")
