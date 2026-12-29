'use strict';
// Petites histoires : équipages de Ligue et leurs capitaines, dialogues à la radio, journal de bord.
// Ton : sec, un peu drôle, des gens de port plutôt que des héros. Rien n'est à lire pour jouer.
(function (root) {
  // Dans l'ordre de Season.CREWS. chef : pilote qui commande. Répliques : première rencontre, il vient de perdre contre vous, il vient de gagner,
  // puis, en fin de combat : sa défaite, sa victoire
  const EQUIPAGES = [
    { chef: 'firmin', devise: 'Sept nœuds valent mieux qu’un moteur', mots: ['On ne bouge pas d’ici. C’est vous qui venez.', 'On a refait le mur depuis la dernière fois. Plus épais.', 'Revenez quand vous voulez, le mur n’a rien senti.', 'Bon. Le mur était mal placé.', 'Je n’ai même pas eu à me lever.'] },
    { chef: 'judith', devise: 'Au sec, et au complet', mots: ['Personne ne touche à mes équipiers. Rien de personnel.', 'La dernière fois, vous en avez touché un. Je m’en souviens.', 'Tout le monde est rentré, la dernière fois. On recommence.', 'Ils sont vivants. C’est tout ce que je note.', 'Vous n’avez touché que moi. C’était le but.'] },
    { chef: 'fulbert', devise: 'On frappe, puis on se présente', mots: ['La porte était ouverte ? Non ? Ah.', 'J’ai encore votre porte dans l’épaule.', 'J’ai gardé un morceau de votre coque. Joli presse-papier.', 'Là, d’accord. C’était un mur.', 'Rien de cassé ? Dommage.'] },
    { chef: 'agathe', devise: 'Qui passe paie', mots: ['Le tarif est affiché. Vous l’avez lu ?', 'Il reste un impayé à votre nom.', 'Merci pour votre contribution de la dernière fois.', 'Je vous fais un avoir. Un seul.', 'Réglé. Voici votre reçu.'] },
    { chef: 'achille', devise: 'Une seule cible, toujours la même', mots: ['On en a choisi un chez vous. Devinez lequel.', 'La meute a mal dormi à cause de vous.', 'Ils ont retenu votre odeur, la dernière fois.', 'On rentre. J’ai dit : on rentre.', 'Curée finie. Bien, mes grands.'] },
    { chef: 'philippine', devise: 'Tenez vos distances', mots: ['Restez où vous êtes, je vous vois très bien d’ici.', 'Vous vous êtes approchés, l’autre jour. Quelle familiarité.', 'Vous étiez charmants, vus de loin.', 'Vous voilà bien près. Je me retire.', 'Vous n’avez pas passé le portail.'] },
    { chef: 'casimir', devise: 'On était là avant vous', mots: ['Je suis en place depuis hier soir.', 'J’ai eu onze jours pour repenser à notre combat.', 'Vous êtes repassés exactement au même endroit.', 'J’ai bougé trop tôt. Encore.', 'Il suffisait d’attendre.'] },
    { chef: 'ysee', devise: 'La marée remettra tout en ordre', mots: ['La lune est mauvaise pour vous. Je dis ça comme ça.', 'J’avais lu la mauvaise lune, la dernière fois.', 'La lune vous avait prévenus.', 'Marée basse. Ça arrive deux fois par jour.', 'Elle est montée juste à l’heure.'] },
    { chef: 'gustave', devise: 'On freinera à l’arrivée', mots: ['Vous êtes prêts ? Moi non plus. Allez !', 'J’ai refait le moteur. Et le mur du hangar.', 'Vous avez vu passer quelque chose, la dernière fois ? C’était moi.', 'Il me manquait dix secondes. Et une aile.', 'Déjà fini ? J’étais lancé !'] },
    { chef: 'basile', devise: 'La banque a toujours un point de plus', mots: ['Je mise tout. Et vous ?', 'Vous me devez une revanche, et trois machines.', 'Vous êtes un très bon client.', 'La chance tourne. Elle tourne trop.', 'Merci, les jeux sont faits.'] },
    { chef: 'blandine', devise: 'Trois angles, un seul point', mots: ['Mettez-vous au milieu, s’il vous plaît.', 'On a revu nos angles. Le vôtre surtout.', 'Vous étiez pile au croisement. Merci.', 'Un angle de travers, et tout s’écroule.', 'Pris entre trois. C’est géométrique.'] },
    { chef: 'wilfrid', devise: 'Rien ne va ensemble, tout tire', mots: ['À gauche ou à droite ? Trop tard, les deux.', 'On a retrouvé presque toutes nos pièces.', 'On vous a pris un bras, la dernière fois. Il nous va très bien.', 'Il me reste un gant. Le mauvais.', 'Et de deux ! Et de trois !'] },
    { chef: 'anatole', devise: 'De père en fils, jamais de près', mots: ['Mon père vous aurait touchés d’ici.', 'Mon père n’a rien dit après le dernier combat. C’est pire.', 'Mon père a souri, la dernière fois. Une fois tous les dix ans.', 'On ne racontera pas ça à table.', 'Celle-là, je la raconte ce soir.'] },
    { chef: 'aliette', devise: 'On en ramène au moins un', mots: ['J’étais la dernière debout au premier Nœud. J’ai l’habitude.', 'Vous m’avez couchée une fois. Je me suis relevée.', 'Vous vous êtes bien battus, la dernière fois. Pas assez longtemps.', 'Cette fois, on ne m’a pas laissée seule. C’est déjà ça.', 'Encore debout. On s’y fait.'] },
    { chef: 'lazare', devise: 'On a déjà vu la fin', mots: ['Ne vous en faites pas, on en revient.', 'Vous m’avez tué, l’autre jour. Bien essayé.', 'C’était comment, de l’autre côté ? Vous avez vu le guichet ?', 'Sept. Ça fait sept.', 'Après vous. J’insiste.'] },
  ];
  // Ceux qui se connaissent. Même équipe : le premier parle, le second répond. m : 1 alliés, 2 adversaires, 3 les deux
  const LIENS = [
    ['brume', 'odile', 1, 'Odile, la Vieille-Reine tire à gauche.', 'Je sais. C’est moi qui l’ai réparée.'],
    ['ismene', 'ruben', 1, 'Je peux démonter votre machine ? Juste un peu ?', 'Elle dit non. Très fort.'],
    ['yelda', 'nadja', 1, 'La dernière arrivée paie le café !', 'Tu paies depuis trois ans, Yelda.'],
    ['gaspard', 'ombeline', 3, 'Vous recevez, Ombeline ?', 'Fréquence interdite. Raccrochez.'],
    ['sorel', 'zelie', 1, 'Votre carte est fausse de deux degrés.', 'C’est la lune qui est de travers.'],
    ['leopold', 'firmin', 1, 'Ne vous appuyez pas là, c’est moi qui l’ai construit.', 'Alors je change de mur.'],
    ['perle', 'mahaut', 2, 'Vous cherchez quelqu’un, Mahaut ?', 'Ton portrait est très ressemblant.'],
    ['ivo', 'mahaut', 2, 'Toujours sur ma piste ?', 'Quatre lunes, quatre primes.'],
    ['solene', 'brume', 2, 'On m’a payée pour vous, Commandante.', 'On ne vous a pas payée assez.'],
    ['solene', 'celeste', 3, 'Combien, Céleste ?', 'Moins que vous. Mais avec moins de balles.'],
    ['anselme', 'lazare', 3, 'Je vous ai déjà enterré, Lazare.', 'Deux fois, mon père. Très beaux discours.'],
    ['octave', 'jocaste', 1, 'Pas de nouveau nom ce soir, Jocaste.', 'Alors ramène-les tous.'],
    ['basile', 'marius', 3, 'Pile ou face, Marius ?', 'Avec ta pièce ? Jamais.'],
    ['basile', 'gontran', 1, 'Je mise la caisse, Gontran.', 'Quelle caisse ? QUELLE caisse ?'],
    ['constantin', 'aliette', 3, 'Vous étiez au premier Nœud, Vaillant.', 'Et vous n’y étiez pas, Maréchal.'],
    ['isaure', 'agathe', 2, 'Je ne paie pas les péages.', 'C’est marqué en rouge à côté de votre nom.'],
    ['noemie', 'mirabelle', 3, '(Elle refait votre dernier pas, en mieux.)', 'Mon entrée ! Voleuse !'],
    ['cyprien', 'sidonie', 3, 'On ne s’est pas déjà vus ?', 'Si. Vous portiez un autre nom.'],
    ['philippine', 'achille', 3, 'Tenez vos bêtes, Achille.', 'Elles vous trouvent hautaine.'],
    ['hermance', 'zephyrin', 3, 'Vous souriez, Zéphyrin. C’est mauvais signe.', 'Votre jauge est au rouge. C’est ravissant.'],
    ['barnabe', 'colombe', 1, 'Je peux garder les morceaux ?', 'Une fois que ça a fini d’exploser, oui.'],
    ['maud', 'gustave', 1, 'On ne rentre pas avant la fin.', 'Moi je suis déjà presque arrivé !'],
    ['tiburce', 'gaspard', 1, 'Qui a coupé mon câble ?', 'Il y avait un très beau silence dessus.'],
    ['judith', 'thibault', 3, 'Mettez-vous derrière moi.', 'J’allais vous dire la même chose.'],
  ];
  // Moments qui font parler n'importe quel pilote
  const MOMENTS = {
    dernier: ['Il ne reste que moi. Bon.', 'Je tiens. Dépêchez-vous de revenir.', 'Tout seul, on s’entend mieux penser.'],
    revanche: ['Ça, c’était pour tout à l’heure.', 'On est quittes.', 'Je t’avais dit que je repasserais.'],
    serie: ['Trois ! Quelqu’un compte ?', 'On va manquer de place pour les épaves.', 'Au suivant. Il en reste ?'],
    jauge: ['On ne tient plus qu’à un câble !', 'Encore une perte et on rentre à la nage.', 'Plus le droit à l’erreur, tout le monde.'],
    fin: ['Leur ligne va lâcher, on pousse !', 'Encore un effort, ils craquent !', 'Une de plus et on ferme le quai.'],
    plaque: ['Ma plaque ! Elle était presque neuve.'], double: ['Blindage tombé. Au moins, je respire.'], reserve: ['Ce cœur-là n’était pas le mien.'], surpresseur: ['Ça siffle, ça siffle… ça ne siffle plus.'], volet: ['Fermé ! Repassez demain.'], graisse: ['Ça glisse ! Ça glisse trop !'],
  };
  // Journal de bord : une ligne d'après ce qui s'est vraiment passé. Le cas le plus rare l'emporte
  const JOURNAL = [
    [10, (u, s) => u.bil.pris < 1 && u.deal > 0, ['%M rentre sans une rayure. %P refuse d’expliquer comment.', 'Pas un coup reçu pour %M. Le peintre s’ennuie.']],
    [9, u => u.kills >= 4, ['%P a compté %K épaves, puis a demandé qui rangeait.', '%K machines pour %P. Le quai manque de place.']],
    [8, u => u.bil.morts >= 4, ['%M a sauté %D fois. L’assurance ne décroche plus.', 'On a remonté %M %D fois. Il reste une vis, on ne sait pas d’où.']],
    [7, u => u.sauf, ['%P aurait dû y rester. Le Cœur de réserve n’était pas d’accord.']],
    [6, u => (u.bil.don.pv || 0) > 900, ['%P a rendu plus de tôle que l’atelier en une semaine.']],
    [6, u => (u.bil.don.ev || 0) > 900, ['Sans %P, on ramassait les autres à la pelle.']],
    [5, u => u.bil.don.d > 0.45 * u.deal && u.deal > 1200, ['%P a fait à sa façon. Pour une fois, on n’a rien dit.', 'La méthode de %P n’est dans aucun manuel. Elle marche.']],
    [4, u => u.kills >= 2 && !u.bil.morts, ['%M part à trois et revient en tête.', '%P a fait le travail et raccroché son casque.']],
    [3, u => u.bil.morts >= 2 && !u.kills, ['%P demande une autre machine. Ou un autre métier.', 'Mauvaise journée pour %M. Le café est offert.']],
    [2, u => u.bil.pris > 2.5 * (u.deal || 0) && u.bil.pris > 1500, ['%M a servi de mur. Un bon mur.']],
  ];
  const ISSUES = { gagne: ['Le câble tient. On rentre avant la marée.', 'Le quai est à nous jusqu’à demain matin.', 'Personne n’a chanté, mais on a senti que ça venait.'], perd: ['On a tout ramené, en plusieurs morceaux.', 'La remorqueuse a demandé si on prenait un abonnement.', 'On n’en parlera pas à table.'], nul: ['Match nul. Chacun dit qu’il a gagné.'] };
  function journal(s, h = 0) {
    const l = s.units.filter(u => !u.team), cas = []; for (const u of l) for (const [n, si, t] of JOURNAL) if (si(u, s)) cas.push([n, u, t]);
    const max = Math.max(0, ...cas.map(c => c[0])), top = cas.filter(c => c[0] === max), c = top[h % (top.length || 1)], t = c ? c[2] : ISSUES[s.over === 0 ? 'gagne' : s.over < 0 ? 'nul' : 'perd'], q = t[h % t.length];
    return c ? q.replaceAll('%M', c[1].m.name).replaceAll('%P', c[1].p.name).replaceAll('%K', c[1].kills).replaceAll('%D', c[1].bil.morts) : q;
  }
  // Ce que dit le capitaine avant le combat : m = [victoires sur lui, défaites, dernier résultat (1 gagné, 2 perdu)]
  const pique = (i, m) => EQUIPAGES[i].mots[m?.[2] || 0], adieu = (i, win) => EQUIPAGES[i].mots[win ? 3 : 4];
  // Dialogue possible entre deux pilotes présents : [qui parle, qui répond, réplique, réponse]
  function lien(units, h = Math.random()) {
    const l = []; for (const [a, b, m, x, y] of LIENS) for (const u of units) if (u.p.id === a) for (const v of units) if (v.p.id === b && m & (u.team === v.team ? 1 : 2)) l.push([u, v, x, y]);
    const mien = l.filter(q => !q[0].team || !q[1].team); return mien[Math.floor(h * mien.length)] || null;
  }
  const api = { EQUIPAGES, LIENS, MOMENTS, JOURNAL, ISSUES, journal, pique, adieu, lien };
  if (typeof module !== 'undefined') module.exports = api; else root.Recits = api;
})(typeof window !== 'undefined' ? window : globalThis);
