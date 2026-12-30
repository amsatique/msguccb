# Ligne de Rupture

Jeu de cartes et d'action en temps réel, 3 contre 3, pensé pour l'iPad. Jouable hors ligne, en solo contre une IA.
Le principe s'inspire des bornes d'arcade où l'on glisse des cartes sur un écran ; l'univers, les noms, les machines,
les dessins et les sons sont originaux.

## Règles en bref

- Une unité = une machine + un pilote + un équipement facultatif. Trois unités, 1 000 points au plus.
- Glisser la carte déplace l'unité ; elle tire seule quand un ennemi est dans sa zone.
- Quatre postures en cercle : Assaut (précision) bat Éclair (esquive), qui bat Fracas (dégâts, critiques, lenteur), qui bat Garde (protection), qui bat Assaut. Chacune a son arme et sa portée ; certaines machines n'en ont que trois.
- **Percée** : une machine qui perd un quart de sa coque s'ouvre 9 s ; visée pleine sur elle, attaque gratuite et immédiate, qui l'affaiblit et fait monter la cadence.
- **Rupture** : la grosse attaque, payée en points tactiques (2 au départ, 2 par niveau de cadence, 10 au plus). Le combat se fige : l'attaquant puis le défenseur engagent leurs Soutiens (`duel.js`).
- **Escorte** (1 800 points, facultative) : par unité, jusqu'à trois Renforts (machines appelées 9 s, à partir de la cadence 2) et trois Soutiens (pilotes engagés sur l'écran de Rupture, 1 point chacun).
- Les dégâts font monter la cadence : points tactiques pour l'équipe, appuis débloqués, dons des pilotes renforcés.
- Une machine détruite retire son coût à la jauge de son camp (1 500), puis revient. Trois minutes au plus.
- **Dons** : chaque pilote change une règle au lieu de donner un bonus (mines, épaves à ramasser, attaque dans le dos, tir à l'affût, câble qui tire la cible, Rupture à crédit, alliés relevés…). Aucun don n'existe en double. Voir `DONS` dans `data.js`, `stepDon` et `donMult` dans `engine.js`.
- **Capacités** : chacune des vingt machines d'as et des dix machines de la v50 a un bouton à elle (bond, tourelle, grappin, obus, envol…), payé en points tactiques puis en recharge. Les autres machines, volontairement plus simples, n’en ont pas. Voir `CAPS` dans `data.js`, `useCap` et `capUtile` (IA) dans `engine.js`.
- **Règle de chaque lieu** : grue qui pose des conteneurs, coupures de courant, presse, débris à la dérive, glace qui cède, hautes herbes. Voir `LIEUX` dans `data.js`, `stepLieu` dans `engine.js`, `lieux3d.js` pour l'image. Activée par `create({ lieu: true })`, coupée à l'entraînement.
- **Appuis** : une règle chacun, un seul appel par combat (mur, nuage, filet, obus à éviter, zone de réparation, boulet qui traverse le terrain…). Voir `SUPPORTS` dans `data.js`, `support` et `stepSol` dans `engine.js` ; force mesurée par `node tests/appuis.js`.
- **Équipements** : chacun change une règle (plaque qui arrête le premier gros coup, seconde coque qui alourdit, visée à travers les obstacles, tir qui surchauffe…). Voir `EQUIPS` dans `data.js`, `stepEq` et `hurt` dans `engine.js`.
- **Stratégies adverses** : chaque équipage de Ligue garde la sienne (Embuscade, Siège, Meute, Pillards, Abordage, Cordon), annoncée avec la façon de la contrer ; les sorties en tirent une au hasard. Voir `STYLES` dans `data.js`, `styleCible` et `styleBut` dans `engine.js` ; force mesurée par `node tests/styles.js`.
- **Récits** (`recits.js`) : chaque équipage de Ligue a un capitaine, une devise, et se souvient de ses combats contre vous (`save.memo`) ; dialogues entre pilotes qui se connaissent, réactions en combat (`radio.js`), et une ligne de journal de bord écrite d'après le bilan.
- **Effets d'état** (`effets.js`) : bulles de protection, étincelles d'une machine ouverte, surchauffe, brûlures au sol, douilles, largage et pose de victoire. Deux appels de dessin en tout, rien n'est créé pendant le combat ; largage et pose sont coupés si l'appareil demande moins d'animations.
- **Dossiers et rumeurs** (`dossiers.js`) : deux pages d'histoire par pilote et par machine, ouvertes aux niveaux 2 et 4 dans la Collection ; une phrase par combat selon le lieu.
- **Bilan de fin de combat** : par machine, dégâts infligés et encaissés, destructions, et ce que son pilote, sa capacité et ses Renforts ont ajouté (dégâts, dégâts évités, coque rendue, points). La part d'un don est ce que le coup aurait perdu sans lui. Compteurs `u.bil` dans `engine.js`, écran `rapport` dans `app.js`.
- Quatre pilotages par unité, réglés au hangar : manuel, visée auto, semi-auto (le joueur déplace et perce, l'IA gère le reste), tout auto. En semi et tout auto, une manœuvre peut être prioritaire.
- Une Rupture majeure perd 20 % si le pilote ne préfère pas l'arme de la machine.

## Cartes

144 cartes (64 machines dont 20 versions d’as, 52 pilotes, 16 équipements, 12 appuis), quatre raretés : Série 62 %, Renforcée 26 %, Prototype 9 %, Relique 3 %. Prototype ou mieux garanti en
10 caisses, Relique en 50. Chaque combat, perdu ou gagné, donne aussi une carte de n'importe quelle rareté (`Gacha.sortie`), distribuée face cachée. La ferraille se gagne en jouant, aucun achat n'existe. Un doublon améliore la carte (niveau 5 max).

Trois caisses aux mêmes chances : vedettes de saison, toutes cartes, machines seules. Jetons et bons s'échangent au comptoir contre
la carte de son choix. Chaque combat donne une ou deux cases de la planche à gratter, dont tous les lots finissent par sortir. 8 % de
cartes brillantes, purement visuelles.

## Ligue

Saisons mensuelles avec une arme favorisée, six classes, trois adversaires au choix, contrats du jour (`season.js`). Les rivaux sont
fictifs, joués par l'IA ; tout est calculé sur l'appareil.

Deux appuis par deck, sans coût : les dégâts infligés font monter la cadence de l'équipe, qui débloque un appel par carte.

## Campagne

Cinq chapitres de dix missions (`campaign.js`) : vider la jauge, tenir le temps, détruire une machine renforcée, ou un contre un. Trois étoiles chacune ; à partir du chapitre 2, la troisième demande souvent un défi (Percées, défenses, Ruptures, Renforts).

Un chapitre terminé s'ouvre en difficile : adversaires renforcés (`DUR`, réglé mission par mission avec `node tests/reglage.js`), étoiles à part payées en jetons, bon Relique pour trente étoiles.

### Alerte de la semaine

Du lundi au dimanche (`alerte.js`) : une machine géante parmi sept et une règle parmi cinq, tirées de la date. Les dégâts s'additionnent d'un combat à l'autre et ouvrent cinq paliers de récompenses. `node tests/alerte.js` donne les dégâts moyens par combat selon le grade.

## Lancer et tester

HTML + JavaScript, sans dépendance ni build.

```bash
python3 -m http.server 8000
node tests/test.js          # moteur, tirage, import, cache hors ligne
node tests/ui.js [dossier]  # parcours réel dans Chromium, captures facultatives
node tests/ui.js [dossier] objectifs  # zone, convoi, capsules et ralenti de fin
node tests/ui.js [dossier] camp    # campagne : missions, étoiles, chapitres, hors ligne
node tests/ui.js [dossier] 3d  # vue 3D : fiches, combat, Rupture
node tests/ui.js [dossier] lieux   # les 6 terrains et les portraits
node tests/ui.js [dossier] caisse  # l'ouverture de caisse
node tests/ui.js [dossier] ligue   # ligue, tirage, escorte et combat classé
node tests/ui.js [dossier] tuto    # tutoriel joué en entier
node tests/ui.js [dossier] mesure  # coût du rendu 3D : appels de dessin, tampons créés
node tests/campaign.js      # difficulté de chaque mission, IA contre IA
node tests/balance.js 2000  # IA contre IA, victoires par carte
node tests/cartes.js 400 machine  # force de chaque carte à budget égal (ou pilote, equipement, « id,id »)
```

Manœuvres (`ops` dans `data.js`) : chaque machine a sa Rupture, puis un réglage sur elle-même et/ou une Rupture majeure, débloqués par la cadence. Le pilote automatique gagne un niveau à l'usage (1 à 10) et suit la tactique choisie en combat.

| Fichier | Rôle |
|---|---|
| `data.js` | Cartes, armes, terrains, raretés |
| `engine.js` | Combat à pas et graine fixes, IA |
| `gacha.js` | Tirage, garanties, sauvegarde |
| `campaign.js` | Missions et étoiles |
| `grade.js` | Score noté, grades, promotions et rétrogradations |
| `tuto.js` | Tutoriel jouable, douze étapes |
| `season.js` | Ligue, saisons, contrats, planche à gratter |
| `banc.js` | Test de fluidité lancé depuis l'accueil |
| `duel.js` | Écran de Rupture, attaque et défense |
| `battle.js` | Terrain, tactile, tableau de bord |
| `view3d.js` | Vue 3D : machines, terrain, effets, caméra (three.js, dans `vendor/`, licence MIT) |
| `app.js` | Écrans |
| `pilotes/` | Portraits de l'équipage, une image par pilote |
| `musique.js`, `radio.js` | Deux thèmes musicaux originaux calculés au lancement ; répliques des pilotes en combat |
| `art.js`, `sound.js` | Illustrations des cartes (`pilotes/`, `cartes/`) et sons procéduraux |

## Déploiement

doco-cd déploie chaque commit de `main` (port 8134, `RUPTURE_PORT` pour en changer). Premier branchement
(doco-cd, Caddy, Prometheus, homepage), à lancer une fois :

```bash
scp deploy/setup-dev-server.sh dev-server: && ssh -t dev-server sudo bash setup-dev-server.sh
```

En ajoutant un fichier au jeu, l'ajouter aussi à `FILES` dans `sw.js`.
À chaque publication, augmenter ensemble `VERSION` (`data.js`, affichée dans les réglages) et `CACHE` (`sw.js`).

## Borne maison et cartes imprimées

`borne/` : plans de la borne à cartes, lecture des cartes par caméra, et cartes complètes à imprimer (`borne/cartes/`). Rien de ce dossier n’est publié avec le jeu.
