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
// Moments tirés du nom d'un équipement qui vient de servir
const EQUIP_DIT = { 'Plaque arrachée': 'plaque', 'Blindage tombé': 'double', 'Cœur de réserve': 'reserve', 'Surchauffe': 'surpresseur', 'Refermée': 'volet', 'Glisse': 'graisse' };
const Radio = (() => {
  const box = document.getElementById('radio'); let actif = false, libre = 0, minuteur = 0, dites = null, etat = null, tueur = null, suite = [];
  const cache = () => { clearTimeout(minuteur); box.hidden = true; }, plus = (ms, f) => suite.push(setTimeout(() => { if (actif) f(); }, ms));
  function dire(p, foe, texte, cle, pause) {
    const n = performance.now(); if (!texte || n < libre || dites.has(cle)) return false; dites.add(cle); libre = n + pause;
    clearTimeout(minuteur); box.className = foe ? 'foe' : ''; box.innerHTML = `${Art.card(p)}<div><small>${p.name}</small><q>${texte}</q></div>`; box.hidden = false; Sound.radio(); minuteur = setTimeout(cache, 2800); return true;
  }
  const parle = (u, i, pause) => u?.p && dire(u.p, u.team, REPLIQUES[u.p.id]?.[i], u.team + u.p.id + i, pause);
  const moment = (u, k, pause = 5000) => { const l = Recits.MOMENTS[k]; return dire(u.p, u.team, l[Math.random() * l.length | 0], 'm' + k, pause); };
  function entree(s) {
    const q = Recits.lien(s.units), l = s.units.filter(u => !u.team);
    if (q && dire(q[0].p, q[0].team, q[2], 'lien', 2600)) plus(2900, () => { libre = 0; dire(q[1].p, q[1].team, q[3], 'lien2', 4500); }); else if (!q) parle(l[Math.random() * l.length | 0], 0, 4500);
  }
  return {
    // mot : [capitaine adverse, ce qu'il lance avant le combat]
    debut(s, muette, mot) { this.tait(); actif = !muette; etat = s; dites = new Set(); tueur = new Map(); libre = 0; if (!actif) return; if (mot) plus(900, () => dire(BY_ID[mot[0]], 1, mot[1], 'chef', 3000)); plus(mot ? 4200 : 1500, () => entree(s)); },
    dit(f) {
      if (!actif) return; if (f.k === 'wind') return cache(); // la grande bannière de Rupture prend la place
      if (f.k === 'esc' && !f.u.team && EQUIP_DIT[f.text]) moment(f.u, EQUIP_DIT[f.text], 4000);
      else if (f.k === 'boom') {
        libre = 0; const s = etat, moi = s.units.filter(u => !u.team), debout = moi.filter(u => !u.dead), nous = f.u && !f.u.team && f.e.team; if (!f.e.team) tueur.set(f.e, f.u);
        if (nous) { if (tueur.get(f.u) === f.e) { tueur.delete(f.u); if (moment(f.u, 'revanche')) return; } if (f.u.kills === 3 && moment(f.u, 'serie')) return; if (s.gauge[1] > 0 && s.gauge[1] < s.max[1] * .25 && moment(f.u, 'fin')) return; }
        else if (!f.e.team) { if (moi.length > 1 && debout.length === 1 && moment(debout[0], 'dernier')) return; if (debout.length && s.gauge[0] > 0 && s.gauge[0] < s.max[0] * .25 && moment(debout[0], 'jauge')) return; }
        const vante = f.u && f.u.team !== f.e.team && (f.e.team || Math.random() < .4); if (vante) parle(f.u, 1, 5000); else if (!f.e.team) parle(f.e, 3, 5000);
      } else if (f.k === 'open' && !f.u.team) parle(f.u, 2, 6000);
    },
    tait() { actif = false; etat = null; suite.forEach(clearTimeout); suite = []; cache(); },
  };
})();
