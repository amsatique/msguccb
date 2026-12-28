# Modèles 3D des machines

Chaque machine part d'un dessin original (`<id>.png`, vue de face, pose en A, zones d'équipe en rose vif) converti en `<id>.glb` avec TRELLIS.2 dans ComfyUI. Ces sources (environ 55 Mo chacune) ne sont pas dans le dépôt.

```
npm i @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer sharp watlas
ASSETS=/chemin/des/sources/ node couleurs.mjs <id...>       # couleurs du dessin reportées sur le modèle, dans c/
node modele.mjs /chemin/des/sources ../modeles <id...>      # allègement, squelette, contour, texture
```

Une nouvelle machine demande ses articulations dans `corps.mjs`, puis son id dans `MODELES` (`data.js`) et dans `sw.js`.
