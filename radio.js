'use strict';
// Radio de bord : pendant le combat, un pilote réagit à ce qui lui arrive. Une réplique à la fois, jamais deux de suite trop vite.
// Dans l'ordre : entrée en scène, machine adverse détruite, blindage ouvert, machine perdue
const REPLIQUES = {
  odile: ['Équipe en place. On travaille proprement.', 'Une de moins. Rangez-moi ça.', 'Blindage ouvert, je tiens.', 'Je saute ! Finissez le chantier.'],
  tiburce: ['Deux cents câbles, pas un de lâche.', 'Celui-là était mal arrimé.', 'Ça tire sur la coque !', 'Amarre rompue…'],
  yelda: ['Livraison express, on y va !', 'Colis remis en main propre !', 'Hé, attention à la peinture !', 'Retour à l’expéditeur…'],
  anselme: ['Prions, puis tirons.', 'Paix à sa ferraille.', 'Le Seigneur éprouve mon blindage.', 'Je reviendrai. C’est l’usage.'],
  ismene: ['J’ai changé trois pièces cette nuit !', 'Je peux garder les morceaux ?', 'Oh non, oh non, ça fume !', 'D’accord, celle-là, je la répare plus.'],
  gaspard: ['Radio claire, je vous entends tous.', 'Une voix de moins sur la fréquence.', 'Ça grésille là-dedans !', 'Je perds le signal…'],
  sorel: ['Terrain relevé. Suivez mes cotes.', 'Écart nul.', 'Trois degrés de trop, je suis à découvert.', 'Erreur de calcul. La mienne.'],
  maud: ['Encore debout ? Tant mieux.', 'Suivant !', 'C’est rien, c’est rien !', 'Je n’ai pas dit mon dernier mot !'],
  ruben: ['Elle est de bonne humeur ce matin.', 'Bien joué, ma grande.', 'Elle a mal, je l’entends !', 'Repose-toi. Je reviens te chercher.'],
  nadja: ['Au feu vert, essayez de suivre.', 'Doublé !', 'Accrochée dans le virage !', 'Sortie de piste !'],
  octave: ['Restez derrière moi.', 'J’espère qu’il a sauté à temps.', 'Je tiens encore, passez !', 'Ne m’attendez pas !'],
  perle: ['Tout doit disparaître !', 'Vendu !', 'Hé, qui casse paie !', 'Fermeture exceptionnelle…'],
  celeste: ['J’ai une balle. Ça ira.', 'C’était celle-là.', 'Ils m’ont trouvée.', 'Je rate rarement ma sortie.'],
  ivo: ['Vous ne m’avez pas vu arriver.', 'Et personne n’a rien vu.', 'Repéré. C’est vexant.', 'Je disparais, vous avez l’habitude.'],
  hermance: ['Tous les paramètres sont au vert.', 'Résultat conforme.', 'Surcharge sur le blindage !', 'Défaillance totale. Je note.'],
  leopold: ['J’ai construit ce quai, je connais ses failles.', 'Démolition terminée.', 'La structure cède !', 'Tout finit par s’effondrer.'],
  isaure: ['Hissez les couleurs !', 'Coulé !', 'Voie d’eau à bâbord !', 'Un capitaine quitte le bord en dernier !'],
  brume: ['Cordée, en ordre. On rentre tous.', 'Voie libre. Avancez.', 'Je suis touchée. Gardez la ligne.', 'Continuez sans moi. C’est un ordre.'],
  zephyrin: ['Quel beau matin pour ça.', 'Il a souri, je crois.', 'Enfin quelqu’un d’intéressant.', 'Ah. Le silence, déjà.'],
  marius: ['Pile, je gagne.','Face, tu perds.','Mauvais tirage…','On rejoue ?'],
  firmin: ['Bien calé.','J’y suis, j’y reste.','Ça secoue, là !','Il me faut un mur…'],
  gustave: ['Prêt ? Parti !','Trop lent, l’ami !','Déjà à plat ?','Laissez-moi repartir !'],
  agathe: ['Passage payant.','Et un reçu, un.','On force la barrière !','Vous me devez ça.'],
  zelie: ['Et derrière, il y a quoi ?','Secteur relevé !','Pas prévu sur le plan…','Je connais le chemin.'],
  philippine: ['Restez où vous êtes.','Une de moins.','Inutile de venir.','J’avais dit : seule.'],
  gontran: ['Économisons.','Placement rentable.','Qui va payer ça ?','La caisse est vide !'],
  cyprien: ['Je m’adapte.','Lu comme un livre.','Bien joué, celle-là.','Changeons d’avis.'],
  mahaut: ['J’ai ton nom sur un papier.','Prime encaissée.','Ça, ce sera facturé.','Le contrat tient toujours.'],
  wilfrid: ['À gauche ! À droite !','Et de deux !','Hé, un à la fois !','Où est l’autre ?'],
  blandine: ['À mon signal, croisez.','Pris entre deux.','Couvrez mon angle !','Reprenez vos places.'],
  emile: ['La ligne est ouverte.','Ça circule bien.','Je prends ma part.','Rebranchez-moi.'],
  jocaste: ['Je n’oublie rien.','Un nom de moins.','Pas encore. Pas moi.','Ajoutez-moi à la liste.'],
  anatole: ['Belle vue, ce soir.','Au loin, un feu s’éteint.','Trop près. Bien trop près.','Il me faut du recul.'],
  noemie: ['(Elle salue bien bas.)','Je le fais mieux que toi.','Ça, je ne copie pas.','Rideau.'],
  ombeline: ['Pas un mot.','Transmission coupée.','Insolent.','Je reprends la main.'],
  thibault: ['Tapez plus fort.','Voilà la monnaie.','C’est tout ?','Je tiens debout.'],
  ysee: ['Elle monte, vous sentez ?','Emporté par le fond.','Ce n’est pas l’heure.','La lune tourne.'],
  constantin: ['Je n’élève jamais la voix.','Vous avez entendu ?','Un bruit de trop.','J’aurai le dernier mot.'],
  aliette: ['On ne recule plus.','Il en reste ? Tant mieux.','Je ne tomberai pas.','Encore debout.'],
  fulbert: ['On pousse, on cause après.', 'Fallait se garer !', 'Même pas mal.', 'Attention à la porte…'],
  colombe: ['Regardez où vous marchez.', 'Je l’avais pourtant signalée.', 'Ça chauffe, là-dedans.', 'Bon. J’aurais dû rester chez moi.'],
  barnabe: ['Je prends ce qui traîne.', 'Ça, c’est pour moi !', 'Hé, ça vaut de l’argent !', 'Ne touchez pas à mon épave !'],
  judith: ['Restez dans mon ombre.', 'Menace écartée.', 'C’est mon travail.', 'Quelqu’un doit prendre le relais.'],
  basile: ['Voyons vos cartes.', 'La maison encaisse.', 'Mauvaise main.', 'Je me couche.'],
  mirabelle: ['En place pour l’ouverture.', 'Rideau !', 'Faux pas !', 'Sans rappel, alors.'],
  achille: ['La meute est lâchée.', 'Curée !', 'Resserrez les rangs !', 'Sans moi, vous savez faire.'],
  oriane: ['Je suis déjà derrière eux.', 'Trop lent à se retourner.', 'De face… quelle idée.', 'Bien vu.'],
  casimir: ['J’ai tout mon temps.', 'Et d’un.', 'On m’a trouvé.', 'J’ai bougé trop tôt.'],
  wanda: ['Je désigne, vous frappez !', 'Cible effacée, au suivant !', 'Ils me voient aussi !', 'Gardez la marque !'],
  lazare: ['Encore ce monde-ci.', 'Tu verras, on s’y fait.', 'Plus près. Venez plus près.', 'À tout de suite.'],
  sidonie: ['Ne me cherchez pas.', 'Il n’a rien vu.', 'Je suis restée trop longtemps.', 'L’ombre me suffira.'],
  solene: ['Quarante et une, bientôt.', 'Comptée.', 'Bien visé.', 'Impossible.'],
};
const Radio = (() => {
  const box = document.getElementById('radio'); let actif = false, libre = 0, minuteur = 0, dites = null, etat = null;
  const cache = () => { clearTimeout(minuteur); box.hidden = true; };
  function parle(u, i, pause) {
    const l = REPLIQUES[u?.p?.id], n = performance.now(); if (!l || n < libre || dites.has(u.team + u.p.id + i)) return; dites.add(u.team + u.p.id + i); libre = n + pause;
    clearTimeout(minuteur); box.className = u.team ? 'foe' : ''; box.innerHTML = `${Art.card(u.p)}<div><small>${u.p.name}</small><q>${l[i]}</q></div>`; box.hidden = false; Sound.radio(); minuteur = setTimeout(cache, 2800);
  }
  return {
    debut(s, muette) { cache(); actif = !muette; etat = s; dites = new Set(); libre = 0; if (!actif) return; setTimeout(() => { if (actif && etat === s) { const l = s.units.filter(u => !u.team); parle(l[Math.random() * l.length | 0], 0, 4500); } }, 1500); },
    dit(f) {
      if (!actif) return; if (f.k === 'wind') return cache(); // la grande bannière de Rupture prend la place
      if (f.k === 'boom') { libre = 0; const vante = f.u && f.u.team !== f.e.team && (f.e.team || Math.random() < .4); if (vante) parle(f.u, 1, 5000); else if (!f.e.team) parle(f.e, 3, 5000); } else if (f.k === 'open' && !f.u.team) parle(f.u, 2, 6000);
    },
    tait() { actif = false; etat = null; cache(); },
  };
})();
