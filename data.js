'use strict';
// Données du jeu : tout l'univers (noms, machines, équipages) est original.
// Affichée sur l'accueil ; même numéro que CACHE dans sw.js (un test le vérifie).
const VERSION = { n: 46, date: '29/12/2026' };
// Machines qui ont un modèle 3D dans modeles/ ; à défaut, view3d.js les construit par code
const MODELES = ['bricole', 'palan', 'chalumeau', 'pelle', 'cabestan', 'musaraigne', 'crecelle', 'longuevue', 'etambot', 'noctuelle', 'pilon', 'grandecrecelle', 'vieillereine', 'braisier', 'vigie', 'soute', 'gabier', 'semeuse', 'fanal', 'etrave', 'bourdon', 'mole', 'standard', 'rabot', 'scaphandre', 'cerfvolant', 'brise', 'faucheuse', 'horloge', 'echassier', 'bouee', 'alambic', 'comete'];
const RARITIES = [
  { id: 0, name: 'Série', rate: 0.62, salvage: 20 },
  { id: 1, name: 'Renforcée', rate: 0.26, salvage: 45 },
  { id: 2, name: 'Prototype', rate: 0.09, salvage: 140 },
  { id: 3, name: 'Relique', rate: 0.03, salvage: 400 },
];
// shape: cone (éventail) ou lane (couloir). arc: tire par-dessus les obstacles.
const WEAPONS = {
  rivet:   { name: 'Riveteuse', shape: 'cone', range: 275, half: 0.52, dmg: 20, cd: 0.62 },
  harpon:  { name: 'Harpon', shape: 'lane', range: 430, width: 30, dmg: 54, cd: 2.1 },
  torche:  { name: 'Torche', shape: 'cone', range: 190, half: 0.9, dmg: 19, cd: 0.32 },
  mortier: { name: 'Mortier', shape: 'cone', range: 370, half: 0.3, dmg: 40, cd: 2.3, arc: true },
};
for (const k in WEAPONS) WEAPONS[k].id = k;
const TERRAINS = { vide: 'Vide', sol: 'Sol' };
// look : pattes, coque, bras, teinte — sert au dessin procédural
const M = (id, name, r, cost, hp, speed, turn, power, weapon, terrain, rupture, burst, energy, look, text) =>
  ({ id, type: 'machine', name, r, cost, hp, speed, turn, power, weapon, terrain, rupture, burst, energy, look, text });
const MACHINES = [
  M('bricole','Bricole',0,190,680,88,2.6,1.00,'rivet','sol','Volée de rivets',230,45,{legs:4,hull:'box',w:.50,h:.26,boom:.30,hue:38},'Engin de chantier que tout le monde sait réparer.'),
  M('palan','Palan',0,205,700,74,2.1,1.00,'harpon','vide','Câble tendu',250,50,{legs:3,hull:'tall',w:.34,h:.42,boom:.46,hue:196},'Treuil de quai, patient et précis.'),
  M('chalumeau','Chalumeau',0,195,690,100,2.9,1.00,'torche','sol','Découpe franche',250,45,{legs:2,hull:'wedge',w:.44,h:.28,boom:.22,hue:14},'Découpeur d’épaves. Travaille au contact.'),
  M('pelle','Pelle-Neuve',0,200,710,70,1.9,1.04,'mortier','sol','Tir en cloche',240,50,{legs:6,hull:'box',w:.56,h:.22,boom:.28,hue:78},'Lance des charges de terrassement.'),
  M('cabestan','Cabestan',0,215,820,64,1.8,1.00,'rivet','vide','Grand serrage',240,50,{legs:4,hull:'round',w:.44,h:.38,boom:.24,hue:220},'Lourd, lent, difficile à déloger.'),
  M('musaraigne','Musaraigne',1,235,750,124,3.5,1.10,'torche','sol','Morsure',285,45,{legs:6,hull:'wedge',w:.40,h:.20,boom:.18,hue:330},'Éclaireur de galerie. Toujours dans le dos.'),
  M('crecelle','Crécelle',1,250,760,96,2.7,1.14,'rivet','vide','Rafale longue',285,50,{legs:2,hull:'tall',w:.32,h:.40,boom:.38,hue:52},'On l’entend avant de la voir.'),
  M('longuevue','Longue-Vue',1,255,740,78,2.2,1.26,'harpon','sol','Trait lointain',310,55,{legs:3,hull:'wedge',w:.36,h:.30,boom:.62,hue:168},'Ancien théodolite, reconverti au tir.'),
  M('etambot','Étambot',1,265,1030,66,1.9,1.06,'torche','vide','Mur de feu',290,50,{legs:4,hull:'box',w:.52,h:.36,boom:.22,hue:8},'La poupe d’un remorqueur, avec des pattes.'),
  M('noctuelle','Noctuelle',2,300,820,118,3.3,1.24,'harpon','vide','Aile coupante',350,55,{legs:2,hull:'wedge',w:.52,h:.24,boom:.52,hue:276},'Prototype silencieux de la compagnie Orvane.'),
  M('pilon','Marteau-Pilon',2,320,1040,66,1.9,1.18,'mortier','sol','Frappe de fond',370,60,{legs:6,hull:'round',w:.52,h:.40,boom:.32,hue:24},'Fait trembler le pont à chaque pas.'),
  M('grandecrecelle','Double-Crécelle',2,310,910,98,2.8,1.28,'rivet','sol','Double rafale',350,55,{legs:4,hull:'tall',w:.42,h:.42,boom:.44,hue:60},'Deux tambours, un seul bouton d’arrêt. Cassé.'),
  M('vieillereine','Vieille-Reine',3,385,1130,82,2.4,1.40,'harpon','vide','Dernier amarrage',450,65,{legs:6,hull:'tall',w:.46,h:.50,boom:.58,hue:348},'La première Haleuse. Personne ne sait qui l’a construite.'),
  M('braisier','Grand Braisier',3,380,1090,98,2.9,1.36,'torche','sol','Coulée blanche',440,60,{legs:4,hull:'round',w:.50,h:.44,boom:.34,hue:18},'Un haut-fourneau qui a appris à courir.'),
  M('vigie','Vigie',0,195,650,96,2.9,1.00,'rivet','vide','Feu de repérage',235,45,{legs:2,hull:'box',w:.36,h:.32,boom:.34,hue:40},'Fabriquée en mille exemplaires. Il en reste mille et une.'),
  M('soute','Soute',1,255,900,70,2.0,1.10,'mortier','vide','Déchargement',290,50,{legs:4,hull:'box',w:.54,h:.42,boom:.24,hue:18},'Livrait du grain. Livre autre chose, dans les mêmes caisses.'),
  M('gabier','Gabier',1,245,730,120,3.4,1.10,'torche','vide','Descente en rappel',280,45,{legs:2,hull:'tall',w:.30,h:.38,boom:.30,hue:268},'Grimpe aux câbles que les autres regardent d’en bas.'),
  M('semeuse','Semeuse',1,250,830,82,2.3,1.12,'rivet','sol','Champ semé',285,50,{legs:4,hull:'round',w:.46,h:.34,boom:.30,hue:52},'Elle sème, elle recule, elle attend.'),
  M('fanal','Fanal',2,305,870,90,2.7,1.31,'harpon','sol','Extinction des feux',360,55,{legs:2,hull:'tall',w:.32,h:.46,boom:.58,hue:214},'Il éclairait les quais. Il choisit maintenant qui reste dans le noir.'),
  M('etrave','Étrave',2,310,930,108,3.0,1.22,'torche','vide','Coup de proue',355,55,{legs:2,hull:'wedge',w:.46,h:.34,boom:.24,hue:204},'Dessinée pour fendre la glace. Le reste est moins dur.'),
  M('bourdon','Bourdon',2,315,1060,68,1.9,1.18,'mortier','vide','Glas',365,60,{legs:4,hull:'round',w:.54,h:.44,boom:.34,hue:130},'Quand il sonne, on compte les coups. Puis les absents.'),
  M('mole','Le Môle',3,385,1180,68,1.9,1.27,'mortier','sol','Fermeture du port',450,65,{legs:6,hull:'box',w:.60,h:.52,boom:.36,hue:350},'Une digue, un port et sa garnison. Le tout se déplace.'),
  M('standard','Le Standard',3,385,1060,84,2.2,1.35,'harpon','vide','Ne quittez pas',450,65,{legs:4,hull:'tall',w:.52,h:.56,boom:.40,hue:176},'Douze mille lignes passent par lui. Il les écoute toutes.'),
  M('rabot','Rabot',0,200,750,82,2.2,1.00,'torche','vide','Coup de lame',245,50,{legs:4,hull:'box',w:.52,h:.30,boom:.24,hue:12},'Aplanit tout : les quais, les tôles, les avis contraires.'),
  M('scaphandre','Scaphandre',1,260,980,66,1.9,1.12,'harpon','vide','Appel du fond',295,50,{legs:4,hull:'round',w:.50,h:.44,boom:.40,hue:206},'Descendu réparer une écluse. Remonté douze ans plus tard.'),
  M('cerfvolant','Cerf-Volant',1,240,635,126,3.5,1.05,'mortier','sol','Lâcher de lest',280,45,{legs:2,hull:'wedge',w:.34,h:.34,boom:.30,hue:210},'Trop léger pour encaisser, trop rapide pour en avoir besoin.'),
  M('brise','Brise-Glace',2,315,1080,74,2.1,1.20,'torche','sol','Débâcle',360,60,{legs:4,hull:'box',w:.54,h:.42,boom:.24,hue:2},'Ouvre le passage. Ce qui se trouvait dans le passage n’a pas d’avis.'),
  M('faucheuse','Faucheuse',2,305,905,104,3.0,1.27,'rivet','vide','Moisson',355,55,{legs:2,hull:'tall',w:.38,h:.46,boom:.44,hue:110},'Machine agricole, dit la plaque. La plaque ne précise pas la récolte.'),
  M('horloge','Grande Horloge',3,385,1170,80,2.3,1.38,'rivet','sol','Heure pile',450,65,{legs:4,hull:'tall',w:.54,h:.56,boom:.40,hue:224},'Elle avance d’une minute par siècle. Personne n’ose la remettre à l’heure.'),
  M('echassier','Échassier',0,200,690,102,2.7,1.06,'harpon','sol','Coup de bec',245,50,{legs:2,hull:'tall',w:.36,h:.42,boom:.40,hue:38},'Conçu pour les marées. Les marées ont disparu, il attend.'),
  M('bouee','Bouée',0,200,700,66,1.8,.89,'mortier','vide','Signal de détresse',250,50,{legs:2,hull:'round',w:.50,h:.40,boom:.30,hue:48},'Insubmersible, d’après son constructeur, qui a coulé.'),
  M('alambic','Alambic',2,310,1010,80,2.2,1.24,'torche','vide','Dernière distillation',355,55,{legs:2,hull:'box',w:.54,h:.46,boom:.24,hue:275},'Ce qui en sort est très pur, très chaud et parfaitement illégal.'),
  M('comete','La Comète',3,385,1030,112,3.0,1.36,'rivet','vide','Passage à blanc',450,65,{legs:2,hull:'tall',w:.42,h:.56,boom:.42,hue:46},'Elle repasse tous les soixante-seize ans. Cette fois, elle s’est arrêtée.'),
];
// Portée de chaque machine selon la posture [Assaut, Éclair, Fracas, Garde] ; 0 = posture absente
const MODES = {
  bricole: [1, .92, 0, 1.05], palan: [1, 0, 1.08, .95], chalumeau: [1.05, 1.2, 1.05, 0], pelle: [.95, 0, 1.02, .9], cabestan: [.95, 0, 1, 1.1],
  musaraigne: [1.05, 1.22, 0, .95], crecelle: [1.12, 1.1, 1, 0], longuevue: [1.12, .95, 1, 0], etambot: [1, 0, 1.1, 1],
  noctuelle: [1.05, 1.12, .95, .9], pilon: [1, .95, 1.05, 1], grandecrecelle: [1, 1, 1.08, .95], vieillereine: [1.08, 1, 1.08, 1], braisier: [1, 1.1, 1.1, 1],
  vigie: [1.05, 1.05, 0, 1], soute: [1, 0, 1.05, 1], gabier: [1, 1.2, .95, 0], semeuse: [1, 0, 1, 1.12], fanal: [1.12, 1, 1.02, .9], etrave: [1.05, 1.15, 1.08, .95], bourdon: [1, .95, 1.08, 1], mole: [1.02, .95, 1.1, 1.05], standard: [1.1, 1, 1.05, 1],
  rabot: [1, 0, 1.08, 1.05], scaphandre: [1.08, 0, 1.02, 1.05], cerfvolant: [1, 1.12, 1.05, 0], brise: [1, .95, 1.12, 1.05], faucheuse: [1.08, 1.1, 1, .95], horloge: [1.05, 1, 1.08, 1.05],
  echassier: [1.1, 1.05, 1, 0], bouee: [1, 0, 1.02, 1.1], alambic: [1.05, 1, 1.1, 1], comete: [1.08, 1.12, 1, 1],
};
// Arme de chaque posture : celle de la machine, sauf exceptions { posture: arme }
const ARMS = {
  bricole: { 1: 'torche' }, palan: { 3: 'rivet' }, chalumeau: { 0: 'rivet' }, pelle: { 3: 'torche' }, cabestan: { 2: 'harpon' },
  musaraigne: { 0: 'rivet' }, crecelle: { 2: 'mortier' }, longuevue: { 1: 'rivet' }, etambot: { 3: 'mortier' },
  noctuelle: { 1: 'torche', 3: 'rivet' }, pilon: { 1: 'rivet', 3: 'torche' }, grandecrecelle: { 2: 'mortier', 3: 'harpon' }, vieillereine: { 1: 'rivet', 2: 'torche' }, braisier: { 0: 'rivet', 3: 'mortier' },
  vigie: { 0: 'harpon' }, soute: { 3: 'rivet' }, gabier: { 0: 'harpon' }, semeuse: { 3: 'mortier' }, fanal: { 1: 'rivet', 3: 'torche' }, etrave: { 0: 'harpon', 3: 'rivet' }, bourdon: { 1: 'rivet', 3: 'torche' }, mole: { 0: 'harpon', 1: 'rivet' }, standard: { 1: 'rivet', 2: 'mortier' },
  rabot: { 0: 'rivet' }, scaphandre: { 3: 'torche' }, cerfvolant: { 1: 'rivet' }, brise: { 0: 'mortier', 3: 'rivet' }, faucheuse: { 1: 'torche', 2: 'harpon' }, horloge: { 2: 'torche', 3: 'mortier' },
  echassier: { 1: 'rivet' }, bouee: { 0: 'harpon' }, alambic: { 0: 'rivet', 3: 'mortier' }, comete: { 0: 'harpon', 2: 'torche' },
};
MACHINES.forEach(m => { m.modes = MODES[m.id]; m.arms = [0, 1, 2, 3].map(i => ARMS[m.id][i] || m.weapon); });
// Machines d'as : un modèle existant, repeint et réglé pour un pilote. duo : +8 % de dégâts et visée plus rapide avec lui.
// Livrée peinte par-dessus : [motif, couleur]. 1 bandes de course, 2 anneaux aux membres, 3 moitié gauche, 4 éclats, 5 chevrons
const LIVREE = {
  bricole_as: [1, '#f4f1e6'], palan_as: [2, '#e8b23a'], chalumeau_as: [4, '#ffe08a'], cabestan_as: [2, '#f0dfb0'], longuevue_as: [5, '#f2ead8'], musaraigne_as: [4, '#d8402f'], noctuelle_as: [1, '#f0a040'],
  crecelle_as: [3, '#eceff2'], pelle_as: [5, '#e6c04a'], etambot_as: [1, '#f5d23c'], pilon_as: [2, '#e9e4d2'], grandecrecelle_as: [4, '#f07a28'], vieillereine_as: [3, '#d9b95a'], braisier_as: [5, '#59c8f0'],
  vigie_as: [5, '#2f9a8c'], soute_as: [3, '#ece8dc'], gabier_as: [4, '#e86f9c'], etrave_as: [1, '#c8322c'], fanal_as: [4, '#2a2c3a'], bourdon_as: [2, '#d08a3a'],
};
const AS = (model, duo, id, name, r, cost, hp, speed, turn, power, rupture, burst, energy, teinte, hue, text) => { const b = MACHINES.find(m => m.id === model); return { ...b, modes: b.modes.map(v => v || .95), id, model, duo, name, r, cost, hp, speed, turn, power, rupture, burst, energy, teinte, livree: LIVREE[id], look: { ...b.look, hue }, text }; };
MACHINES.push(
  AS('bricole','nadja','bricole_as','Bricole de course',2,285,830,124,3.2,1.22,'Tour d’honneur',330,50,2.6,190,'Allégée au chalumeau. Nadja a gardé les freins, par politesse.'),
  AS('palan','sorel','palan_as','Palan au cordeau',2,295,860,82,2.4,1.26,'Fil à plomb',350,55,3.0,20,'Chaque boulon est à sa place. Sorel a vérifié deux fois.'),
  AS('chalumeau','maud','chalumeau_as','Chalumeau de minuit',2,290,830,110,3.1,1.24,'Heure supplémentaire',345,50,3.9,215,'Il travaille encore quand le quai est fermé.'),
  AS('cabestan','ruben','cabestan_as','Cabestan bavard',2,310,1120,70,2.0,1.16,'Longue réponse',340,55,2.2,100,'Sa radio grésille même débranchée.'),
  AS('longuevue','celeste','longuevue_as','Longue-Vue d’Ondoyer',2,315,860,86,2.4,1.30,'Coup unique',375,60,2.4,300,'Une seule munition à bord. Elle suffit.'),
  AS('musaraigne','ivo','musaraigne_as','Musaraigne Sans-Port',3,365,900,134,3.7,1.38,'Sortie de secours',430,60,1.7,60,'Immatriculée nulle part, vue partout.'),
  AS('noctuelle','zephyrin','noctuelle_as','Noctuelle d’aube',3,380,930,124,3.4,1.38,'Premier rayon',455,65,2.2,30,'Ses ailes ont gardé la couleur du dernier matin.'),
  AS('crecelle','brume','crecelle_as','Crécelle de la Commandante',3,385,990,102,2.9,1.38,'Trente ans de cordée',440,60,3.4,240,'Elle fait moins de bruit. C’est bien plus inquiétant.'),
  AS('pelle','anselme','pelle_as','Pelle du dimanche',2,290,830,78,2.1,1.22,'Dernier sermon',345,55,2.7,250,'Elle ne sort qu’après l’office. Les absents sont notés.'),
  AS('etambot','yelda','etambot_as','Étambot express',2,300,1000,84,2.4,1.18,'Livraison contre signature',345,55,3.2,165,'Yelda a retiré tout ce qui ne servait pas à arriver.'),
  AS('pilon','tiburce','pilon_as','Marteau aux mille nœuds',3,375,1110,72,2.1,1.28,'Compte à rebours',445,65,2.5,140,'Tiburce a noué chaque câble lui-même. Il connaît leur nombre.'),
  AS('grandecrecelle','ismene','grandecrecelle_as','Double-Crécelle débridée',3,375,960,108,3.0,1.38,'Bouton d’arrêt absent',435,60,3.8,290,'Ismène a démonté le limiteur. Elle cherche encore où il allait.'),
  AS('vieillereine','odile','vieillereine_as','Vieille-Reine des quais',3,385,1220,80,2.4,1.38,'Quai dégagé',445,65,2.0,110,'Odile l’a repeinte en une nuit, sans réveiller personne.'),
  AS('braisier','hermance','braisier_as','Braisier d’essai',3,385,1020,104,3.0,1.38,'Hors tolérance',445,60,3.3,205,'Le plan disait impossible. Hermance a corrigé le plan.'),
  AS('vigie','gaspard','vigie_as','Vigie longues ondes',2,290,840,112,3.1,1.24,'Appel général',335,50,1.3,95,'Gaspard entend les autres arriver avant qu’ils partent.'),
  AS('soute','octave','soute_as','Soute aux grands cœurs',2,305,980,74,2.1,1.20,'Tout doit partir',345,55,2.9,160,'Octave a peint la caisse. Le contenu est une surprise.'),
  AS('gabier','perle','gabier_as','Gabier de contrebande',2,295,820,128,3.5,1.24,'Double fond',345,50,2.0,330,'Trois compartiments cachés. Perle en avoue deux.'),
  AS('etrave','isaure','etrave_as','Étrave amirale',3,380,1060,112,3.1,1.38,'Droit devant',440,60,4.2,45,'Isaure a perdu un œil et deux navires. Jamais un cap.'),
  AS('fanal','solene','fanal_as','Fanal noir',3,385,1040,106,3.0,1.38,'Heure sans lune',450,65,3.0,265,'On ne voit sa lumière qu’une fois.'),
  AS('bourdon','leopold','bourdon_as','Bourdon de cathédrale',3,380,1140,72,2.1,1.36,'Volée de bronze',445,65,3.7,200,'Quarante ans de plans, une seule cloche.'),
);
// Manœuvres : la Rupture de base, un réglage qui renforce la machine elle-même, une Rupture majeure.
// need : cadence d'équipe exigée ; x : dégâts ; acc : précision
// Rupture propre à chaque machine d'as : [mise en scène, couleur, nombre]. Voir View3D.signe
const SIGNE = {
  bricole_as: ['fonce', '#ffb02e', 1], etambot_as: ['colis', '#ff7a3a', 3], etrave_as: ['fonce', '#ff5a6e', 3], musaraigne_as: ['derriere', '#b58cff', 5],
  gabier_as: ['cables', '#c98cff', 3], pilon_as: ['cables', '#ffd23f', 12], palan_as: ['angles', '#7fd4ff', 4], longuevue_as: ['rayon', '#8dffb0', 2],
  soute_as: ['caisses', '#ff9ec4', 6], vieillereine_as: ['bordee', '#ff4d4d', 10], crecelle_as: ['bordee', '#c2d8ff', 6], pelle_as: ['cloches', '#fff0b8', 3], bourdon_as: ['cloches', '#ffb45a', 7],
  grandecrecelle_as: ['tambour', '#ffe14d', 30], cabestan_as: ['echo', '#7dffd8', 4], vigie_as: ['echo', '#8fc7ff', 8],
  chalumeau_as: ['lames', '#6a8cff', 3], noctuelle_as: ['lames', '#ffb3a0', 7], braisier_as: ['colonne', '#ff6a1f', 1], fanal_as: ['eclipse', '#e9f2ff', 1],
};
const BOOSTS = {
  power: { label: 'Fièvre', val: .28, desc: 'dégâts +28 %' }, speed: { label: 'Turbo', val: .40, desc: 'vitesse +40 %, esquive +8 %' },
  armor: { label: 'Égide', val: .28, desc: 'dégâts subis −28 %' }, lock: { label: 'Acuité', val: .60, desc: 'visée +60 %, précision +6 %' },
};
const BOOST = { bricole: 'armor', palan: 'lock', chalumeau: 'speed', pelle: 'power', cabestan: 'armor', noctuelle: 'speed', pilon: 'power', grandecrecelle: 'power', vieillereine: 'armor', braisier: 'power', bricole_as: 'speed', palan_as: 'lock', chalumeau_as: 'power', cabestan_as: 'armor', longuevue_as: 'lock', musaraigne_as: 'speed', noctuelle_as: 'lock', crecelle_as: 'power', pelle_as: 'armor', etambot_as: 'speed', pilon_as: 'lock', grandecrecelle_as: 'speed', vieillereine_as: 'power', braisier_as: 'lock', vigie: 'lock', soute: 'armor', semeuse: 'armor', fanal: 'lock', etrave: 'speed', bourdon: 'power', mole: 'armor', standard: 'lock', echassier: 'speed', bouee: 'armor', alambic: 'power', comete: 'speed', rabot: 'armor', scaphandre: 'armor', cerfvolant: 'speed', brise: 'power', faucheuse: 'speed', horloge: 'power', vigie_as: 'speed', soute_as: 'power', gabier_as: 'lock', etrave_as: 'power', fanal_as: 'speed', bourdon_as: 'armor' };
const MAJOR = { alambic: 'Part des anges', comete: 'Soixante-seize ans', musaraigne: 'Terrier sans fond', crecelle: 'Tambour vidé', longuevue: 'Point de fuite', etambot: 'Tuyère ouverte', noctuelle: 'Nuit tranchée', pilon: 'Pont effondré', grandecrecelle: 'Grand vacarme', vieillereine: 'Toutes amarres larguées', braisier: 'Gueule du four', bricole_as: 'Dernier virage', palan_as: 'Angle parfait', chalumeau_as: 'Nuit blanche', cabestan_as: 'Dernier mot', longuevue_as: 'Seconde munition', musaraigne_as: 'Porte dérobée', noctuelle_as: 'Plein soleil', crecelle_as: 'Ordre de la Commandante', pelle_as: 'Cloches à la volée', etambot_as: 'Colis piégé', pilon_as: 'Millième nœud', grandecrecelle_as: 'Roulement sans fin', vieillereine_as: 'Relève de l’équipe', braisier_as: 'Prototype numéro neuf', soute: 'Rupture de stock', gabier: 'Corde coupée', semeuse: 'Récolte', fanal: 'Nuit sans phare', etrave: 'Brise-ligne', bourdon: 'Douzième coup', mole: 'Marée noire', standard: 'Fin de communication', scaphandre: 'Pression maximale', cerfvolant: 'Ciel dégagé', brise: 'Banquise ouverte', faucheuse: 'Champ rasé', horloge: 'Dernière minute', vigie_as: 'Silence radio', soute_as: 'Caisse ouverte', gabier_as: 'Troisième compartiment', etrave_as: 'Pavillon noir', fanal_as: 'Dernière lueur', bourdon_as: 'Clocher abattu' };
MACHINES.forEach(m => {
  m.ops = [{ label: 'Frappe', name: m.rupture, tp: Math.round(m.energy / 20) + 1, need: 1, x: 1, acc: 0 }]; const b = BOOST[m.id];
  if (b) m.ops.push({ label: BOOSTS[b].label, name: BOOSTS[b].label, tp: 1, need: 2, boost: b, desc: BOOSTS[b].desc });
  if (MAJOR[m.id]) m.ops.push({ label: 'Majeure', name: MAJOR[m.id], tp: Math.round(m.energy / 20) + 3, need: m.r === 2 ? 4 : 3, x: 1.65, acc: -.06 });
});
const P = (id, name, r, cost, aim, dodge, fav, skill, val, text) => ({ id, type: 'pilote', name, r, cost, aim, dodge, fav, skill, val, text });
// skill : lock (verrouillage), energy (points tactiques), armor (blindage), speed (vitesse), burst (Rupture), lowhp (rage)
const SKILLS = {
  lock: 'Verrouillage plus rapide', energy: 'Points tactiques gagnés', armor: 'Dégâts subis réduits',
  speed: 'Vitesse', burst: 'Dégâts de Rupture', lowhp: 'Dégâts sous 40 % de coque', don: 'Don',
};
const PILOTS = [
  P('odile','Odile Mazerat',0,30,.02,.02,'rivet','armor',.06,'Cheffe d’équipe. A horreur du bruit inutile.'),
  P('tiburce','Tiburce Lann',0,30,.03,.01,'harpon','lock',.12,'Compte les câbles pour s’endormir.'),
  P('yelda','Yelda Corvo',0,30,.01,.04,'torche','speed',.06,'Livreuse, puis pilote, puis les deux.'),
  P('anselme','Père Anselme',0,30,.03,.01,'mortier','burst',.08,'Aumônier de quai, artilleur le dimanche.'),
  P('ismene','Ismène Tarr',0,30,.02,.03,'rivet','energy',.08,'Apprentie. Démonte ce qu’on lui prête.'),
  P('gaspard','Gaspard Nille',0,30,.03,.02,'rivet','lock',.12,'Opérateur radio. N’a jamais retiré son casque.'),
  P('sorel','Sorel Vantuyl',1,50,.06,.03,'harpon','lock',.22,'Géomètre renvoyé pour excès d’exactitude.'),
  P('maud','Maud Quillebert',1,45,.03,.06,'torche','lowhp',.22,'Ne rentre jamais avant d’avoir fini.'),
  P('ruben','Ruben Achterberg',1,50,.04,.03,'mortier','armor',.07,'Parle à sa machine. Elle répond, dit-il.'),
  P('nadja','Nadja Orsk',1,50,.05,.05,'rivet','speed',.10,'Championne des courses de pont.'),
  P('octave','Octave Brand',1,50,.03,.04,'mortier','armor',.11,'Porte les blessés d’une main, sa machine de l’autre.'),
  P('perle','Perle Davout',1,50,.04,.06,'torche','energy',.17,'Tout ce qu’elle vend est tombé d’un cargo.'),
  P('celeste','Céleste Ondoyer',2,75,.08,.07,'harpon','burst',.20,'Ne tire qu’une fois. Rarement deux.'),
  P('ivo','Ivo Sans-Port',2,75,.06,.09,'torche','speed',.15,'Recherché sur quatre lunes, attendu sur la cinquième.'),
  P('hermance','Hermance Doule',2,65,.08,.05,'mortier','energy',.27,'Ingénieure en chef d’Orvane, démissionnaire.'),
  P('leopold','Léopold Quint',2,75,.07,.05,'mortier','armor',.17,'A dessiné la moitié du port. L’autre moitié s’est effondrée.'),
  P('isaure','Isaure Valmer',2,75,.09,.06,'torche','lock',.30,'Capitaine sans navire. Elle en cherche un à prendre.'),
  P('brume','La Commandante Brume',3,100,.11,.09,'rivet','lock',.40,'Trente ans de cordée, aucun équipier perdu.'),
  P('zephyrin','Zéphyrin Aulne',3,90,.10,.12,'harpon','lowhp',.38,'Sourit seulement quand l’alarme sonne.'),
  P('solene','Solène Kerr',3,90,.12,.10,'harpon','burst',.30,'Quarante victoires. Elle n’en raconte aucune.'),
  P('fulbert','Fulbert Moss',0,30,.02,.02,'torche','don',0,'Docker. Considère les portes comme une suggestion.'),
  P('colombe','Colombe Arlet',0,30,.03,.02,'mortier','don',0,'Démineuse à la retraite. Elle a changé d’avis.'),
  P('barnabe','Barnabé Lisle',0,30,.02,.04,'rivet','don',0,'Ferrailleur. Tout a un prix, surtout vos restes.'),
  P('judith','Judith Kasprzak',1,50,.03,.02,'rivet','don',0,'Garde du corps. N’a jamais demandé de qui.'),
  P('basile','Basile Oum',1,45,.07,.06,'mortier','don',0,'Joueur ruiné trois fois, riche quatre.'),
  P('mirabelle','Mirabelle Sen',1,50,.03,.03,'torche','don',0,'Danseuse étoile. La machine suit, d’habitude.'),
  P('achille','Achille Renn',1,45,.03,.03,'rivet','don',0,'Chef de meute. Siffle une fois, jamais deux.'),
  P('oriane','Oriane Vesper',2,75,.08,.08,'torche','don',0,'On ne connaît d’elle que le bruit de ses pas.'),
  P('casimir','Casimir Thorne',2,75,.09,.03,'harpon','don',0,'Est resté onze jours sur une crête. Pour voir.'),
  P('wanda','Wanda Krol',2,70,.08,.05,'rivet','don',0,'Observatrice d’artillerie. Montre du doigt, très poliment.'),
  P('lazare','Lazare Quill',3,90,.08,.07,'mortier','don',0,'Déclaré mort six fois. Conteste les six.'),
  P('sidonie','Sidonie Lao',3,95,.12,.10,'harpon','don',0,'Vous l’avez déjà croisée. Vous ne le savez pas.'),
];
// Dons : au lieu d'un bonus chiffré, une règle de combat propre au pilote. v : sa force ; à la cadence 3, elle est multipliée par DON_FORT
const DON_FORT = 1.4, DONS = {
  fulbert: { k: 'epaule', v: 95, name: 'Coup d’épaule', text: 'Foncer dans un adversaire le blesse, le repousse et vide sa visée. Une fois toutes les 2,5 s.', aide: 'Foncez au contact' },
  colombe: { k: 'mines', v: 80, name: 'Semis', text: 'Pose une mine derrière elle en se déplaçant, trois au plus. Une mine blesse et entrave l’adversaire qui marche dessus.', aide: 'Déplacez-vous pour miner' },
  barnabe: { k: 'epaves', v: .07, name: 'Récupération', text: 'Toute machine détruite laisse une épave pendant 14 s. En la rejoignant, il répare sa coque et remplit un tiers de sa visée.', aide: 'Ramassez les épaves' },
  judith: { k: 'rempart', v: .34, name: 'Rempart', text: 'Encaisse à leur place une partie des dégâts des alliés proches, en les réduisant d’un tiers.', aide: 'Restez près d’un allié' },
  basile: { k: 'tapis', v: .60, name: 'Tapis', text: 'Ses Ruptures dépensent tous ses points tactiques : chaque point en trop augmente les dégâts.', aide: 'Accumulez les points' },
  mirabelle: { k: 'volte', v: 20, name: 'Volte-face', text: 'Change de posture sans attendre. Le premier tir après un changement touche toujours et frappe bien plus fort. Une fois toutes les 5 s.', aide: 'Changez de posture' },
  achille: { k: 'meute', v: .6, name: 'Meute', text: 'Ses Renforts arrivent dès la cadence 1, restent plus longtemps et se rechargent plus vite.', aide: 'Appelez un Renfort' },
  oriane: { k: 'dos', v: .75, name: 'Dans le dos', text: 'Dégâts très augmentés sur une cible qui lui tourne le dos, réduits de 10 % de face.', aide: 'Passez dans son dos' },
  casimir: { k: 'affut', v: .28, name: 'À l’affût', text: 'Immobile depuis 1,5 s : portée +22 %, tirs et visée renforcés. Le moindre pas annule tout.', aide: 'Ne bougez plus' },
  wanda: { k: 'pointeur', v: .22, name: 'Cible désignée', text: 'La machine qu’elle vise subit davantage de dégâts de tous ses alliés, qui la visent aussi plus vite.', aide: 'Visez, vos alliés frappent' },
  lazare: { k: 'revenant', v: 210, name: 'Revenant', text: 'Détruit, il explose : les adversaires proches sont blessés et leur blindage s’ouvre. Il revient deux fois plus vite.', aide: 'Mourez bien entouré' },
  sidonie: { k: 'embuscade', v: .18, name: 'Embuscade', text: 'Après 2,5 s hors de toute zone de tir adverse, sa prochaine cible est visée presque aussitôt et ses dégâts montent pendant 5 s.', aide: 'Sortez des zones de tir' },
};
PILOTS.forEach(p => { p.don = DONS[p.id] || null; });
// Force d'un don, en clair
const donText = d => ({ epaule: v => `${v} dégâts`, mines: v => `${v} dégâts par mine`, epaves: v => `${p100(v)} de coque par épave`, rempart: v => `${p100(v)} des dégâts détournés`, tapis: v => `+${p100(v)} par point en trop`, volte: v => `${v} dégâts de plus`, meute: v => `+${p100(v)} de présence et de recharge`, dos: v => `+${p100(v)} de dégâts`, affut: v => `+${p100(v)} de dégâts et de visée`, pointeur: v => `+${p100(v)} de dégâts alliés`, revenant: v => `${v} dégâts autour de lui`, embuscade: v => `+${p100(v)} de dégâts` }[d.k](d.v));
// Ce que dit chaque pilote en lançant une Rupture : [frappe, majeure]
const CRIS = {
  odile: ['Dégagez le quai !', 'On ferme. Tout le monde dehors.'], tiburce: ['Le câble tient. Toi, non.', 'Mille nœuds, un seul coup !'],
  yelda: ['Colis en approche !', 'Livraison sans signature !'], anselme: ['Que la terre te soit lourde.', 'Dernier sermon, mes enfants.'],
  ismene: ['Et si j’appuie là ?', 'Limiteur débranché !'], sorel: ['Angle parfait.', 'Au millimètre. Adieu.'],
  maud: ['Je n’ai pas fini !', 'La nuit est encore longue !'], ruben: ['Elle dit que c’est ton tour.', 'Vas-y ma grande, parle-leur !'],
  nadja: ['Trop lent !', 'Dernier virage, plein gaz !'], celeste: ['Une seule suffit.', 'Ne bouge plus.'],
  ivo: ['Tu ne m’as jamais vu.', 'Rien à déclarer !'], hermance: ['Le calcul est juste.', 'Hors tolérance. Tant mieux.'],
  brume: ['Cordée, avec moi !', 'Personne ne tombe aujourd’hui. Sauf toi.'], zephyrin: ['Ah. Enfin l’alarme.', 'Regarde bien le jour se lever.'],
  gaspard: ['Je vous reçois cinq sur cinq !', 'À tous les postes : feu !'], octave: ['Pardon d’avance.', 'Derrière moi, tout le monde !'],
  perle: ['Cadeau de la maison !', 'Marchandise ni reprise, ni échangée !'], leopold: ['Conforme au plan.', 'Quarante ans que j’attends ça.'],
  fulbert: ['Pardon, je passe !', 'Tout le monde pousse !'], colombe: ['Reculez. Encore.', 'Celle-là, je la gardais.'], barnabe: ['Ça, ça se revend !', 'En pièces détachées !'],
  judith: ['Derrière moi, j’ai dit.', 'Il fallait passer par moi.'], basile: ['Je relance.', 'Tapis !'], mirabelle: ['Et… en place !', 'Dernier mouvement.'], achille: ['Au pied !', 'La meute a faim.'],
  oriane: ['Derrière toi.', 'Ne te retourne pas.'], casimir: ['Onze jours.', 'Expirez. Voilà.'], wanda: ['C’est celui-là !', 'Tous sur ma marque !'], lazare: ['On se reverra.', 'Suis-moi en bas.'], sidonie: ['Bonsoir.', 'Vous regardiez ailleurs.'],
  isaure: ['Tenez le cap !', 'À l’abordage !'], solene: ['Terminé.', 'Tu ne l’entendras pas venir.'],
};
// Second talent de chaque pilote, actif quand la cadence de l'équipe atteint le niveau indiqué : [effet, valeur, cadence]
const TALENTS = {
  odile: ['speed', .08, 3], tiburce: ['burst', .10, 3], yelda: ['lowhp', .12, 2], anselme: ['armor', .07, 3], ismene: ['lock', .15, 2],
  sorel: ['burst', .14, 3], maud: ['speed', .12, 2], ruben: ['energy', .20, 3], nadja: ['lock', .22, 2],
  celeste: ['lock', .28, 3], ivo: ['lowhp', .28, 2], hermance: ['burst', .18, 3],
  brume: ['armor', .14, 2], zephyrin: ['burst', .24, 3],
  gaspard: ['energy', .10, 2], octave: ['lowhp', .18, 2], perle: ['speed', .12, 3], leopold: ['energy', .25, 3], isaure: ['burst', .18, 3], solene: ['speed', .18, 2],
};
for (const id in DONS) TALENTS[id] = ['don', DON_FORT - 1, 3];
// Compétences d'escorte, actives à partir de la cadence ESC_NEED. La valeur croît avec la rareté.
// Renfort (machine) : à l'arrivée, ou tant qu'il est présent ; Soutien (pilote) : quand il appuie une Rupture ou pare.
const ESC_NEED = 3, p100 = v => Math.round(v * 100) + '\u00a0%';
const dec = v => v.toFixed(1).replace(/\.0$/, '').replace('.', ',');
// Nom d'usage : le prénom, ou le dernier mot après un titre
const prenom = p => (/^(La|Le|Père) /.test(p.name) ? p.name.split(' ').pop() : p.name.split(' ')[0]);
const RENFORTS = {
  soin: { name: 'Réparation', val: .10, text: v => `répare ${p100(v)} de la coque de sa machine pendant sa présence` },
  energie: { name: 'Ravitaillement', val: .5, text: v => `donne ${dec(v)} point tactique à toute l’équipe en arrivant` },
  abri: { name: 'Couverture', val: .16, text: v => `réduit de ${p100(v)} les dégâts subis par sa machine tant qu’il est là` },
  reperage: { name: 'Repérage', val: .30, text: v => `accélère de ${p100(v)} la visée de sa machine tant qu’il est là` },
  grappin: { name: 'Grappin', val: 6, text: v => `entrave l’adversaire le plus proche pendant ${Math.round(v)}\u00a0s en arrivant` },
  brouillage: { name: 'Brouillage', val: 5, text: v => `vide la visée de l’adversaire le plus proche et le sonne ${Math.round(v)}\u00a0s en arrivant` },
};
const SOUTIENS = {
  soin: { name: 'Main sûre', val: .07, text: v => `répare ${p100(v)} de la coque de sa machine` },
  energie: { name: 'Réserve', val: .8, text: v => `rend ${dec(v)} point tactique à sa machine` },
  cadence: { name: 'Meneur', val: 170, text: v => `fait monter la cadence de l’équipe (${Math.round(v)} points)` },
  precision: { name: 'Œil juste', val: .09, text: v => `+${p100(v)} de précision en attaque, −${p100(v)} à l’adversaire en parade` },
  visee: { name: 'Second regard', val: .45, text: v => `rend ${p100(v)} de visée à sa machine` },
};
const ESC = {
  bricole: 'soin', palan: 'grappin', chalumeau: 'energie', pelle: 'brouillage', cabestan: 'abri', musaraigne: 'brouillage', crecelle: 'reperage', longuevue: 'reperage', etambot: 'abri', noctuelle: 'brouillage', pilon: 'grappin',
  grandecrecelle: 'energie', vieillereine: 'soin', braisier: 'energie', bricole_as: 'soin', palan_as: 'reperage', chalumeau_as: 'energie', cabestan_as: 'abri', longuevue_as: 'reperage', musaraigne_as: 'brouillage', noctuelle_as: 'grappin', crecelle_as: 'soin', pelle_as: 'brouillage', etambot_as: 'abri', pilon_as: 'grappin', grandecrecelle_as: 'reperage', vieillereine_as: 'soin', braisier_as: 'energie',
  vigie: 'reperage', soute: 'soin', gabier: 'grappin', semeuse: 'grappin', fanal: 'reperage', etrave: 'brouillage', bourdon: 'brouillage', mole: 'abri', standard: 'brouillage',
  rabot: 'abri', scaphandre: 'soin', cerfvolant: 'reperage', brise: 'grappin', faucheuse: 'energie', horloge: 'energie', echassier: 'reperage', bouee: 'abri', alambic: 'energie', comete: 'grappin',
  odile: 'soin', tiburce: 'visee', yelda: 'energie', anselme: 'cadence', ismene: 'energie', sorel: 'precision', maud: 'soin', ruben: 'cadence', nadja: 'visee', celeste: 'precision', ivo: 'visee', hermance: 'energie', brume: 'cadence', zephyrin: 'precision',
  gaspard: 'cadence', octave: 'soin', perle: 'energie', leopold: 'soin', isaure: 'cadence', solene: 'visee',
  fulbert: 'soin', colombe: 'energie', barnabe: 'energie', judith: 'soin', basile: 'energie', mirabelle: 'visee', achille: 'cadence', oriane: 'precision', casimir: 'precision', wanda: 'visee', lazare: 'cadence', sidonie: 'visee',
  vigie_as: 'reperage', soute_as: 'soin', gabier_as: 'grappin', etrave_as: 'brouillage', fanal_as: 'reperage', bourdon_as: 'abri',
};
for (const [l, t] of [[MACHINES, RENFORTS], [PILOTS, SOUTIENS]]) l.forEach(c => { const k = ESC[c.id], q = t[k], val = q.val * (1 + .2 * c.r); c.esc = { k, val, name: q.name, text: q.text(val) }; });
const Q = (id, name, r, cost, mod, val, text) => ({ id, type: 'equipement', name, r, cost, mod, val, text });
const MODS = { hp: 'Coque', speed: 'Vitesse', range: 'Portée', power: 'Dégâts', lock: 'Verrouillage', energy: 'Points tactiques', start: 'Départ', breach: 'Dégâts de Percée', shut: 'Durée d’ouverture', call: 'Présence des Renforts' };
// Effet d'un équipement, en clair
const modText = c => (c.mod === 'start' ? `+${c.val} point tactique` : `${c.mod === 'shut' ? '−' : '+'}${Math.round(c.val * 100)} %`);
const EQUIPS = [
  Q('plaque','Plaque soudée',0,15,'hp',.08,'Une porte de soute, en gros.'),
  Q('graisse','Graisse de course',0,15,'speed',.07,'Sent très mauvais.'),
  Q('lunette','Lunette d’arpenteur',0,15,'range',.06,'Graduée en unités oubliées.'),
  Q('condensateur','Condensateur',1,28,'energy',.20,'Bourdonne quand il est content.'),
  Q('double','Double blindage',1,30,'hp',.16,'Deux portes de soute.'),
  Q('gyro','Gyroscope de quai',1,22,'lock',.25,'Garde le cap même quand vous le perdez.'),
  Q('surpresseur','Surpresseur',2,45,'power',.17,'Interdit par trois règlements.'),
  Q('oeil','Œil d’Orvane',3,45,'range',.17,'Regarde parfois ailleurs.'),
  Q('cor','Cor d’appel',0,15,'call',.25,'Trois notes. Tout le quai connaît la troisième.'),
  Q('jonction','Boîte de jonction',1,28,'start',1,'Déjà chargée. Ne demandez pas où.'),
  Q('coin','Coin d’abattage',1,28,'breach',.45,'Il suffit d’une fissure.'),
  Q('volet','Volet rapide',2,40,'shut',.40,'Se referme avant qu’on ait fini de regarder.'),
  Q('plomb','Fil à plomb',0,15,'lock',.14,'Ne ment jamais, même en apesanteur.'),
  Q('ressort','Ressort de culasse',0,15,'power',.05,'À ne pas démonter sans casque.'),
  Q('turbine','Turbine de course',2,38,'speed',.18,'Gagnée aux cartes, un soir de tempête.'),
  Q('reserve','Cœur de réserve',3,48,'energy',.40,'Bat encore. On ignore pour qui.'),
];
// Appuis : un seul appel par combat, disponible à partir d'une cadence d'équipe.
const S = (id, name, r, need, effect, val, dur, desc, text) => ({ id, type: 'appui', name, r, need, effect, val, dur, desc, text });
const SUPPORTS = [
  S('depanneuse','Dépanneuse',0,2,'heal',.28,0,'Répare une part de la coque de l’équipe','Arrive toujours en retard, repart toujours en avance.'),
  S('batterie','Chariot de batteries',0,2,'energy',2,0,'Donne des points tactiques à toute l’équipe','Ne pas renverser.'),
  S('vapeur','Rideau de vapeur',1,2,'smoke',1,6,'Vide la visée adverse et la bloque','Une chaudière, une fuite, une idée.'),
  S('filet','Filet de halage',1,3,'slow',.45,7,'Ralentit les machines adverses','Conçu pour les conteneurs. Marche aussi sur le reste.'),
  S('blindage','Rempart mobile',1,3,'shield',.35,7,'Réduit les dégâts subis','Quatre plaques et beaucoup de courage.'),
  S('barrage','Tir de barrage',2,3,'strike',190,0,'Frappe toutes les machines adverses','La batterie du quai 4 répond enfin.'),
  S('remorqueur','Remorqueur d’urgence',2,4,'revive',1,0,'Ramène aussitôt vos machines détruites','Personne ne reste sur la ligne.'),
  S('signal','Grand Signal',3,4,'lock',1,0,'Remplit la visée des machines qui ont une cible','Toutes les cornes de brume, en même temps.'),
  S('projecteurs','Projecteurs du port',0,2,'smoke',1,3.5,'Vide la visée adverse et la bloque un instant','Quarante lampes, un seul interrupteur.'),
  S('grue','Grue de démolition',1,2,'strike',100,0,'Frappe toutes les machines adverses','Le boulet s’appelle Simone.'),
  S('belier','Bélier de siège',2,3,'open',5,0,'Ouvre le blindage de toutes les machines adverses','Il n’a jamais frappé avant d’entrer.'),
  S('dock','Dock-hôpital',3,4,'heal',.55,0,'Répare une grande part de la coque de l’équipe','On y entre en pièces, on en sort en marchant.'),
];
const CARDS = [...MACHINES, ...PILOTS, ...EQUIPS, ...SUPPORTS];
const BY_ID = Object.fromEntries(CARDS.map(c => [c.id, c]));
const MAPS = [
  { name: 'Quai aux Épaves', theme: 'quai', terrain: 'sol', obs: [[600,320,62],[380,170,38],[820,470,38],[400,480,34],[800,160,34]] },
  { name: 'Nœud, ville orbitale', theme: 'noeud', terrain: 'vide', obs: [[600,150,46],[600,490,46],[430,320,40],[770,320,40]] },
  { name: 'Fosse de tri', theme: 'fosse', terrain: 'sol', obs: [[480,250,50],[720,390,50],[330,470,30],[870,170,30],[600,560,28],[600,80,28]] },
  { name: 'Anneau brisé', theme: 'anneau', terrain: 'vide', obs: [[600,320,84],[330,320,30],[870,320,30]] },
  { name: 'Port de glace', theme: 'glace', terrain: 'sol', obs: [[600,215,44],[600,425,44],[360,130,32],[840,510,32],[300,430,30],[900,210,30]] },
  { name: 'Serre orbitale', theme: 'serre', terrain: 'vide', obs: [[470,320,40],[730,320,40],[600,110,36],[600,530,36],[330,200,26],[870,440,26]] },
];
const COST_LIMIT = 1000, AID_LIMIT = 1800, AID_SLOTS = 3, PULL_COST = 100, PULL10_COST = 900, MAX_LEVEL = 5;
if (typeof module !== 'undefined') module.exports = { DONS, donText, SIGNE, CRIS, VERSION, MODELES, ESC_NEED, BOOSTS, TALENTS, AID_LIMIT, AID_SLOTS, RARITIES, WEAPONS, TERRAINS, MACHINES, PILOTS, EQUIPS, SUPPORTS, SKILLS, MODS, CARDS, BY_ID, MAPS, COST_LIMIT, PULL_COST, PULL10_COST, MAX_LEVEL };
