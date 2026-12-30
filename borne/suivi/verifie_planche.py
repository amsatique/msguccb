"""Relit une page de dos exportée en image (pdftoppm -r 100) : python verifie_planche.py page.png"""
import cv2, json, math, sys
import numpy as np
from pathlib import Path
from suivi import cherche, detecteur, pose
im = cv2.imread(sys.argv[1], 0); k = 44 / 100; im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)  # environ 1,7 pixel par mm, comme la caméra
f = np.full((800, 1280), 255, np.uint8); f[20:20 + im.shape[0], 400:400 + im.shape[1]] = im
n = {v: q for q, v in json.loads((Path(__file__).parent.parent / "cartes/numeros.json").read_text()).items()}
print({n[i]: round(math.degrees(pose(q)[2])) for i, q in cherche(detecteur(), f).items()})
