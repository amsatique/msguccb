# Borne Ligne de Rupture

Base à cartes qui se branche sur un PC : une caméra infrarouge lit par-dessous des cartes en papier posées sur un plateau en calque.
Le dossier de fabrication (achats, câblage, pièces, découpe) est dans `dossier/index.html` ; la première idée, avec une dalle LCD, dans `dossier/borne-complete-lcd.html`.

| Dossier | Contenu |
|---|---|
| `suivi/` | lecture des cartes, calage, liaison avec le jeu, banc d'essai sans matériel |
| `elec/` | programme CircuitPython du Pico |
| `meca/` | pièces OpenSCAD ; toutes les cotes dans `cotes.scad` |
| `cartes/` | planches A4 recto verso ; `numeros.json` ne se renumérote jamais |
| `jeu/` | script de liaison, à charger dans le jeu |

`nix develop` fournit les outils. Rien n'a encore tourné sur du vrai matériel.
