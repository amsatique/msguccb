"""Vérifie le calage de borne.py de bout en bout, avec des images simulées : 20 repères, puis relecture d'une carte."""
import argparse, math, tempfile
from pathlib import Path
import borne
from banc import rendu, CAS, MM
from suivi import Calage, Suivi
borne.ICI = Path(tempfile.mkdtemp())  # n'écrase pas un vrai calage
b = borne.Borne(argparse.Namespace(calage=True)); cas = CAS["dalle LCD, attendu"]
b.image = rendu({}, *cas); assert not b.repere(0)["ok"], "repère accepté sans carte"
for n, (x, y) in enumerate(borne.REPERES): b.image = rendu({7: (x, y, -math.pi / 2)}, *cas); r = b.repere(n); assert r["ok"], r
print(r); s = Suivi(Calage.lit(borne.ICI / "calibration.json"))
for v in ((300, 200, 0), (900, 450, 2.1), (610, 330, -1.2)):
    x, y, a = s.brut(rendu({31: v}, *cas))[31]; e, d = math.hypot(x - v[0], y - v[1]) * MM, math.degrees(abs(a - v[2]))
    print(f"{v} -> écart {e:.2f} mm, {d:.2f}°"); assert e < 2 and d < 2
