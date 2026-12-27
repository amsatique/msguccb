# Ligne de Rupture

Jeu de cartes et d'action en temps réel, 3 contre 3, pensé pour l'iPad. Jouable hors ligne, en solo contre une IA.
Le principe s'inspire des bornes d'arcade où l'on glisse des cartes sur un écran ; l'univers, les noms, les machines,
les dessins et les sons sont originaux.

## Règles en bref

- Une unité = une machine + un pilote + un équipement facultatif. Trois unités, 1 000 points au plus.
- Glisser la carte déplace l'unité ; elle tire seule quand un ennemi est dans sa zone.
- Assaut bat Tir, Tir bat Garde, Garde bat Assaut.
- Garder la cible en zone remplit la visée. Visée pleine + énergie = Rupture, à confirmer après lecture des chiffres.
- Une machine détruite retire son coût à la jauge de son camp (1 500), puis revient. Trois minutes au plus.
- Trois pilotages par unité : manuel, visée auto, tout auto.

## Cartes

44 cartes (14 machines, 14 pilotes, 8 équipements, 8 appuis), quatre raretés : Série 62 %, Renforcée 26 %, Prototype 9 %, Relique 3 %. Prototype ou mieux garanti en
10 caisses, Relique en 50. La ferraille se gagne en jouant, aucun achat n'existe. Un doublon améliore la carte (niveau 5 max).

Deux appuis par deck, sans coût : les dégâts infligés font monter la cadence de l'équipe, qui débloque un appel par carte.

## Campagne

Dix missions (`campaign.js`) : vider la jauge, tenir le temps, ou détruire une machine renforcée. Trois étoiles chacune.

## Lancer et tester

HTML + JavaScript, sans dépendance ni build.

```bash
python3 -m http.server 8000
node tests/test.js          # moteur, tirage, import, cache hors ligne
node tests/ui.js [dossier]  # parcours réel dans Chromium, captures facultatives
node tests/ui.js [dossier] 3d  # vue 3D : fiches, combat, Rupture
node tests/ui.js [dossier] lieux   # les 4 terrains et les portraits
node tests/ui.js [dossier] caisse  # l'ouverture de caisse
node tests/ui.js [dossier] mesure  # coût du rendu 3D : appels de dessin, tampons créés
node tests/campaign.js      # difficulté de chaque mission, IA contre IA
node tests/balance.js 2000  # IA contre IA, victoires par carte
```

| Fichier | Rôle |
|---|---|
| `data.js` | Cartes, armes, terrains, raretés |
| `engine.js` | Combat à pas et graine fixes, IA |
| `gacha.js` | Tirage, garanties, sauvegarde |
| `campaign.js` | Missions et étoiles |
| `battle.js` | Terrain, tactile, tableau de bord |
| `view3d.js` | Vue 3D : machines, terrain, effets, caméra (three.js, dans `vendor/`, licence MIT) |
| `app.js` | Écrans |
| `portraits.js` | Portraits de l'équipage, un dessin par pilote |
| `art.js`, `sound.js` | Dessins et sons procéduraux |

## Déploiement

doco-cd déploie chaque commit de `main` (port 8134, `RUPTURE_PORT` pour en changer). Premier branchement
(doco-cd, Caddy, Prometheus, homepage), à lancer une fois :

```bash
scp deploy/setup-dev-server.sh dev-server: && ssh -t dev-server sudo bash setup-dev-server.sh
```

En ajoutant un fichier au jeu, l'ajouter aussi à `FILES` dans `sw.js`.
À chaque publication, augmenter ensemble `VERSION` (`data.js`, affichée en bas de l'accueil) et `CACHE` (`sw.js`).
