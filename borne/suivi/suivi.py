"""Suivi des cartes vues par-dessous : image infrarouge -> identité, position et angle de chaque carte.

Repère de sortie : celui du jeu, 1200 x 640, y vers le bas ; angle en radians, 0 vers la droite.
Le calage est un polynôme de degré 3 image -> plateau : il absorbe la déformation de l'objectif,
l'inclinaison de la caméra et l'effet miroir de la vue par-dessous, sans modèle d'objectif.
"""
import json, math
import cv2, numpy as np

L, H = 1200.0, 640.0
DICO = cv2.aruco.getPredefinedDictionary(cv2.aruco.DICT_APRILTAG_36h11)  # 587 motifs


def detecteur():
    p = cv2.aruco.DetectorParameters()
    p.adaptiveThreshWinSizeMin = p.adaptiveThreshWinSizeMax = 45  # un peu plus de quatre cases du motif
    p.adaptiveThreshConstant = 3
    p.minMarkerPerimeterRate, p.maxMarkerPerimeterRate = 0.12, 0.5
    p.cornerRefinementMethod = cv2.aruco.CORNER_REFINE_SUBPIX
    p.cornerRefinementWinSize = 4
    return cv2.aruco.ArucoDetector(DICO, p)


def cherche(det, img):
    """Motifs vus : {numéro: quatre coins en pixels}. Sans le flou, le grain crée des milliers de faux contours (dix fois plus lent)."""
    c, ids, _ = det.detectMarkers(cv2.GaussianBlur(img, (5, 5), 0))
    return {} if ids is None else {int(i): q[0] for q, i in zip(c, ids.ravel())}


def _base(p):
    x, y = (p[:, 0] - 640) / 640, (p[:, 1] - 400) / 640
    return np.stack([x**i * y**j for i in range(4) for j in range(4 - i)], 1)


class Calage:
    """Couples (coin dans l'image, point du plateau) -> polynôme. 20 poses d'une carte suffisent."""

    def __init__(self, coef=None):
        self.coef = None if coef is None else np.array(coef)

    def ajuste(self, image, plateau):
        self.coef = np.linalg.lstsq(_base(np.asarray(image, float)), np.asarray(plateau, float), rcond=None)[0]
        return self

    def __call__(self, pts):
        return _base(np.asarray(pts, float)) @ self.coef

    def ecrit(self, f):
        json.dump(self.coef.tolist(), open(f, "w"))

    @staticmethod
    def lit(f):
        return Calage(json.load(open(f)))


def pose(coins):
    """Quatre coins sur le plateau (haut gauche, haut droit, bas droit, bas gauche) -> x, y, angle."""
    x, y = coins.mean(0)
    v = coins[0] + coins[1] - coins[2] - coins[3]
    return float(x), float(y), math.atan2(v[1], v[0])


class Suivi:
    """Lisse les poses et garde une carte masquée un court instant."""

    GARDE = 0.35  # s : une carte non vue plus longtemps est déclarée retirée

    def __init__(self, calage):
        self.det, self.cal, self.cartes = detecteur(), calage, {}

    def brut(self, img):
        return {i: pose(self.cal(q)) for i, q in cherche(self.det, img).items()}

    def image(self, img, t):
        for i, (x, y, a) in self.brut(img).items():
            o = self.cartes.get(i)
            if o:
                # immobile : très lissé, pour ne pas trembler ; en mouvement : suivi direct
                d = math.hypot(x - o[0], y - o[1]); da = math.atan2(math.sin(a - o[2]), math.cos(a - o[2]))
                k, ka = min(1, .12 + d / 6), min(1, .12 + abs(da) / .10)
                x, y, a = o[0] + (x - o[0]) * k, o[1] + (y - o[1]) * k, o[2] + da * ka
            self.cartes[i] = (x, y, math.atan2(math.sin(a), math.cos(a)), t)
        self.cartes = {i: q for i, q in self.cartes.items() if t - q[3] < self.GARDE}
        return {i: q[:3] for i, q in self.cartes.items()}
