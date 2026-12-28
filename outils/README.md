# Modèles 3D des machines

Chaque machine part d'un dessin original (`<id>.png`, vue de face, pose en A, style mecha réaliste) converti en `<id>.glb` avec TRELLIS.2 dans ComfyUI. Ces sources (environ 55 Mo chacune) ne sont pas dans le dépôt.

```
npm i @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer sharp watlas
ASSETS=/chemin/des/sources/ node matiere.mjs <id...>        # texture éclaircie, ombres de creux, zones d'équipe, dans c/
node modele.mjs /chemin/des/sources ../modeles/r <id...>    # allègement, squelette, contour, texture, relief
```

`modeles/r/` contient le style réaliste, `modeles/` l'ancien style dessiné, encore proposé dans les réglages (il n'est plus régénéré).

Une nouvelle machine demande ses articulations dans `corps.mjs`, puis son id dans `MODELES` (`data.js`) et dans `sw.js`.

## Avec un ComfyUI du réseau local

`COMFY` est l'adresse de ComfyUI (`http://adresse:port`) ; aucune adresse n'est écrite dans le dépôt.

```
COMFY=… node image.mjs <sortie> <machines.json> [graines]   # texte -> images (Z-Image Turbo) ; « ! » en tête : texture de décor
COMFY=… node comfy.mjs <sortie> <image.png...>              # image -> .glb (TRELLIS.2, 4 à 8 min)
node decors.mjs <images> ../decors                          # textures des quatre lieux : façades et sols
```
