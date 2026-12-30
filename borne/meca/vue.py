"""Vue ombrée d'un .off coloré, sans carte graphique : python vue.py entree.off sortie.png [azimut hauteur]"""
import sys, numpy as np, cv2
T = open(sys.argv[1]).read().split("\n"); n = T[0].split(); i = 1
if len(n) > 1: nv, nf = int(n[1]), int(n[2])
else: nv, nf = map(int, T[1].split()[:2]); i = 2
V = np.array([l.split()[:3] for l in T[i:i + nv]], float); F, C = [], []
for l in T[i + nv:i + nv + nf]:
    q = l.split(); k = int(q[0]); s = list(map(int, q[1:1 + k])); c = [float(x) for x in q[1 + k:4 + k]] or [200, 200, 200]; c = [x * 255 for x in c] if max(c) <= 1 and "." in l else c
    for j in range(1, k - 1): F.append([s[0], s[j], s[j + 1]]); C.append(c)
F, C = np.array(F), np.array(C); az, el = [np.radians(float(x)) for x in (sys.argv[3:5] or (28, 34))]
R = np.array([[np.cos(az), np.sin(az), 0], [np.sin(az) * np.sin(el), -np.cos(az) * np.sin(el), -np.cos(el)], [-np.sin(az) * np.cos(el), np.cos(az) * np.cos(el), -np.sin(el)]])
Q = V @ R.T; W, Hh = 1400, 1150; m, M = Q.min(0), Q.max(0); e = min((W - 60) / (M[0] - m[0]), (Hh - 60) / (M[1] - m[1]))
X = (Q[:, 0] - (m[0] + M[0]) / 2) * e + W / 2; Y = (Q[:, 1] - (m[1] + M[1]) / 2) * e + Hh / 2; Z = Q[:, 2]
img = np.full((Hh, W, 3), 255, np.float32); zb = np.full((Hh, W), 1e9)
N = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9; lum = .55 + .45 * np.clip(N @ np.array([-.35, -.5, .79]), 0, 1)
for t in range(len(F)):
    a, b, c = F[t]; x, y, z = X[[a, b, c]], Y[[a, b, c]], Z[[a, b, c]]; x0, x1, y0, y1 = max(0, int(x.min())), min(W, int(x.max()) + 2), max(0, int(y.min())), min(Hh, int(y.max()) + 2)
    d = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0])
    if abs(d) < 1e-6 or x1 <= x0 or y1 <= y0: continue
    gy, gx = np.mgrid[y0:y1, x0:x1]; u = ((gx - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (gy - y[0])) / d; v = ((x[1] - x[0]) * (gy - y[0]) - (gx - x[0]) * (y[1] - y[0])) / d
    p = z[0] + u * (z[1] - z[0]) + v * (z[2] - z[0]); o = (u >= 0) & (v >= 0) & (u + v <= 1) & (p < zb[y0:y1, x0:x1]); zb[y0:y1, x0:x1][o] = p[o]; img[y0:y1, x0:x1][o] = C[t][::-1] * lum[t]
cv2.imwrite(sys.argv[2], cv2.resize(img, (W // 2 * 2, Hh)).astype(np.uint8))
