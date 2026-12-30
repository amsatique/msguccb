# Modèles 3D des machines

Chaque machine part d'un dessin original (`<id>.png`, vue de face, pose en A, style mecha réaliste) converti en `<id>.glb` avec TRELLIS.2 dans ComfyUI. Ces sources (environ 55 Mo chacune) ne sont pas dans le dépôt.

```
npm i @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer sharp watlas
ASSETS=/chemin/des/sources/ node matiere.mjs <id...>        # texture éclaircie, ombres de creux, zones d'équipe, dans c/
node modele.mjs /chemin/des/sources ../modeles <id...>    # allègement, squelette, contour, texture, relief
```


node objet.mjs <sources> ../objets <id[=triangles]...> : même chose pour les armes et les objets sans squelette. `affiches.cjs` photographie les adversaires de chaque mission dans leur décor (`missions/`).

Une nouvelle machine demande ses articulations dans `corps.mjs`, puis son id dans `MODELES` (`data.js`) et dans `sw.js`.

## Avec un ComfyUI du réseau local

`COMFY` est l'adresse de ComfyUI (`http://adresse:port`) ; aucune adresse n'est écrite dans le dépôt.

```
COMFY=… node image.mjs <sortie> <machines.json> [graines]   # texte -> images (Z-Image Turbo) ; « ! » en tête : texture de décor
COMFY=… node portraits.mjs <sortie> <liste.json>             # illustrations des machines : rendu posé + décor -> dessin (Z-Image, image -> image, force 0,5)
COMFY=… node comfy.mjs <sortie> <image.png...>              # image -> .glb (TRELLIS.2, 4 à 8 min)
node decors.mjs <images> ../decors                          # textures des six lieux : façades et sols
```

`portraits.cjs` pose les machines dans la 3D du jeu (`View3D.studio`, poses et décors dans `portraits.json`) ; on colle le PNG détouré sur un décor peint, `portraits.mjs` redessine le tout, et le résultat va dans `machines/` en 640 x 480.

Ensuite, `node peinture.mjs <sources> ../modeles <id...>` (ou `../objets ar-rivet...`) refait les textures depuis la surface d'origine : c'est cette version qui est publiée. La zone d'équipe y est rangée dans l'alpha, le jeu ne lit plus le rose vif de `matiere.mjs` et `objet.mjs` : cette étape est obligatoire.

Version du hangar (`-h`, accueil seulement : 45 000 triangles, textures 2048, carte des matières `-h-m`, sans contour), à refaire dès que la machine change :

```
HANGAR=45000 node modele.mjs <sources> ../modeles <id...>
HANGAR=1 TAILLE=2048 node peinture.mjs <sources> ../modeles <id...>
```

`node eclats.mjs ../modeles` retire ensuite les restes de main qui flottent près des jambes.
