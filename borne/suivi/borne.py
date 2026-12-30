"""Programme de la borne : caméra et boutons -> navigateur, par WebSocket sur cette machine seulement.

  python borne.py --camera 0 --calage      # une fois : pose une carte sur les 20 repères affichés
  python borne.py --camera 0               # en jeu
  python borne.py --simule                 # sans matériel : trois cartes qui tournent

Envoyé au jeu : {"cartes": {"12": [x, y, angle]}, "touches": [[numéro, 1 ou 0]]}
Reçu du jeu   : {"voyants": [[numéro, r, v, b], ...], "repere": n}  (voyants relayés au Pico)
"""
import argparse, asyncio, json, math, threading, time
from pathlib import Path
import cv2, numpy as np
import websockets
from suivi import Calage, Suivi, cherche, detecteur, L, H

ICI = Path(__file__).parent
ORIGINES = ["https://rupture.server.home", "http://localhost:8134", "http://127.0.0.1:8134", None]
REPERES = [(x, y) for y in np.linspace(95, H - 95, 4) for x in np.linspace(75, L - 75, 5)]
MOTIF = 48 / (597.7 / L)  # côté du motif en unités du jeu ; 597.7 mm = largeur utile de la dalle


class Borne:
    def __init__(self, o):
        self.o, self.cartes, self.touches, self.clients, self.serie, self.image = o, {}, [], set(), None, None
        self.det, self.coins, self.plateau = detecteur(), [], []

    def camera(self):
        c = cv2.VideoCapture(self.o.camera, cv2.CAP_V4L2)
        for k, v in ((cv2.CAP_PROP_FOURCC, cv2.VideoWriter_fourcc(*"MJPG")), (cv2.CAP_PROP_FRAME_WIDTH, 1280), (cv2.CAP_PROP_FRAME_HEIGHT, 720), (cv2.CAP_PROP_FPS, 120), (cv2.CAP_PROP_BUFFERSIZE, 1), (cv2.CAP_PROP_AUTO_EXPOSURE, 1), (cv2.CAP_PROP_EXPOSURE, self.o.pose)): c.set(k, v)
        s = None if self.o.calage else Suivi(Calage.lit(ICI / "calibration.json"))
        while True:
            ok, im = c.read()
            if not ok: time.sleep(.2); continue
            if im.ndim == 3: im = im[:, :, 0]
            self.image = im
            if s: self.cartes = s.image(im, time.monotonic())

    def simule(self):
        n = 0; suite = time.monotonic() + 2
        while True:
            t = time.monotonic()
            if t > suite: self.touches += [[n, 1], [n, 0]]; n = (n + 1) % 13; n += n == 5; suite = t + .5  # les touches une par une, sans la pause
            self.cartes = {i: (300 + 250 * i + 90 * math.cos(t + i), 320 + 160 * math.sin(t * .7 + i), t * .5 + i) for i in range(3)}; time.sleep(1 / 60)

    def boutons(self):
        import serial
        while True:
            try:
                with serial.Serial(self.o.pico, 115200, timeout=1) as s:
                    self.serie = s; s.write(b"I 1\n")
                    while True:
                        l = s.readline().split()
                        if len(l) == 2 and l[0] in (b"+", b"-"): self.touches.append([int(l[1]), int(l[0] == b"+")])
            except (serial.SerialException, ValueError) as e:
                self.serie = None; print("boutons :", e); time.sleep(2)

    def repere(self, n):
        """Calage : la carte est posée sur le repère n, avant vers le haut de l'écran."""
        vus = cherche(self.det, self.image) if self.image is not None else {}
        if len(vus) != 1: return {"repere": n, "ok": False, "vus": len(vus)}
        x, y = REPERES[n]; m = MOTIF / 2
        self.coins += list(next(iter(vus.values()))); self.plateau += [(x + m, y - m), (x - m, y - m), (x - m, y + m), (x + m, y + m)]
        if n == len(REPERES) - 1:
            c = Calage().ajuste(self.coins, self.plateau); e = np.hypot(*(c(self.coins) - self.plateau).T).mean() * 597.7 / L
            c.ecrit(ICI / "calibration.json"); return {"repere": n, "ok": True, "fini": True, "erreur_mm": round(float(e), 2)}
        return {"repere": n, "ok": True}

    async def client(self, ws):
        self.clients.add(ws)
        try:
            if self.o.calage: await ws.send(json.dumps({"reperes": REPERES}))
            async for m in ws:
                m = json.loads(m)
                if self.serie: [self.serie.write(b"L %d %d %d %d\n" % tuple(int(v) & 255 for v in q)) for q in m.get("voyants", [])]
                if self.o.calage and "repere" in m: await ws.send(json.dumps(self.repere(int(m["repere"]))))
        finally: self.clients.discard(ws)

    async def va(self):
        for f in ([self.simule] if self.o.simule else [self.camera]) + ([self.boutons] if self.o.pico else []): threading.Thread(target=f, daemon=True).start()
        async with websockets.serve(self.client, "127.0.0.1", self.o.port, origins=ORIGINES + self.o.origine):
            avant = None
            while True:
                t, self.touches = self.touches, []; c = {i: [round(x, 1), round(y, 1), round(a, 3)] for i, (x, y, a) in self.cartes.items()}
                if t or c != avant: websockets.broadcast(self.clients, json.dumps({"cartes": c, "touches": t})); avant = c
                await asyncio.sleep(1 / 120)


if __name__ == "__main__":
    p = argparse.ArgumentParser(); p.add_argument("--camera", type=int, default=0); p.add_argument("--pose", type=int, default=20, help="temps de pose, en dixièmes de ms (V4L2)")
    p.add_argument("--pico", help="port des boutons, par exemple /dev/ttyACM1"); p.add_argument("--port", type=int, default=8765); p.add_argument("--origine", action="append", default=[], help="adresse supplémentaire autorisée, pour les essais"); p.add_argument("--calage", action="store_true"); p.add_argument("--simule", action="store_true")
    asyncio.run(Borne(p.parse_args()).va())
