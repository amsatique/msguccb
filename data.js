'use strict';
// Données du jeu : tout l'univers (noms, machines, équipages) est original.
// Affichée sur l'accueil ; même numéro que CACHE dans sw.js (un test le vérifie).
const VERSION = { n: 61, date: '29/12/2026' };
// Machines qui ont un modèle 3D dans modeles/ ; à défaut, view3d.js les construit par code
const MODELES = ['bricole', 'palan', 'chalumeau', 'pelle', 'cabestan', 'musaraigne', 'crecelle', 'longuevue', 'etambot', 'noctuelle', 'pilon', 'grandecrecelle', 'vieillereine', 'braisier', 'vigie', 'soute', 'gabier', 'semeuse', 'fanal', 'etrave', 'bourdon', 'mole', 'standard', 'rabot', 'scaphandre', 'cerfvolant', 'brise', 'faucheuse', 'horloge', 'echassier', 'bouee', 'alambic', 'comete', 'paravent', 'taupe', 'passerelle', 'aimant', 'psyche', 'ruche', 'ventouse', 'diapason', 'soufflet', 'metronome', 'huissier'];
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
  M('longuevue','Longue-Vue',1,255,785,78,2.2,1.31,'harpon','sol','Trait lointain',310,55,{legs:3,hull:'wedge',w:.36,h:.30,boom:.62,hue:168},'Ancien théodolite, reconverti au tir.'),
  M('etambot','Étambot',1,265,980,66,1.9,1.04,'torche','vide','Mur de feu',290,50,{legs:4,hull:'box',w:.52,h:.36,boom:.22,hue:8},'La poupe d’un remorqueur, avec des pattes.'),
  M('noctuelle','Noctuelle',2,300,820,118,3.3,1.24,'harpon','vide','Aile coupante',350,55,{legs:2,hull:'wedge',w:.52,h:.24,boom:.52,hue:276},'Prototype silencieux de la compagnie Orvane.'),
  M('pilon','Marteau-Pilon',2,320,1040,66,1.9,1.18,'mortier','sol','Frappe de fond',370,60,{legs:6,hull:'round',w:.52,h:.40,boom:.32,hue:24},'Fait trembler le pont à chaque pas.'),
  M('grandecrecelle','Double-Crécelle',2,310,910,98,2.8,1.28,'rivet','sol','Double rafale',350,55,{legs:4,hull:'tall',w:.42,h:.42,boom:.44,hue:60},'Deux tambours, un seul bouton d’arrêt. Cassé.'),
  M('vieillereine','Vieille-Reine',3,385,1130,82,2.4,1.40,'harpon','vide','Dernier amarrage',450,65,{legs:6,hull:'tall',w:.46,h:.50,boom:.58,hue:348},'La première Haleuse. Personne ne sait qui l’a construite.'),
  M('braisier','Grand Braisier',3,380,1090,98,2.9,1.36,'torche','sol','Coulée blanche',440,60,{legs:4,hull:'round',w:.50,h:.44,boom:.34,hue:18},'Un haut-fourneau qui a appris à courir.'),
  M('vigie','Vigie',0,195,650,96,2.9,1.00,'rivet','vide','Feu de repérage',235,45,{legs:2,hull:'box',w:.36,h:.32,boom:.34,hue:40},'Fabriquée en mille exemplaires. Il en reste mille et une.'),
  M('soute','Soute',1,255,900,70,2.0,1.10,'mortier','vide','Déchargement',290,50,{legs:4,hull:'box',w:.54,h:.42,boom:.24,hue:18},'Livrait du grain. Livre autre chose, dans les mêmes caisses.'),
  M('gabier','Gabier',1,245,730,120,3.4,1.10,'torche','vide','Descente en rappel',280,45,{legs:2,hull:'tall',w:.30,h:.38,boom:.30,hue:268},'Grimpe aux câbles que les autres regardent d’en bas.'),
  M('semeuse','Semeuse',1,250,830,82,2.3,1.12,'rivet','sol','Champ semé',285,50,{legs:4,hull:'round',w:.46,h:.34,boom:.30,hue:52},'Elle sème, elle recule, elle attend.'),
  M('fanal','Fanal',2,305,905,90,2.7,1.35,'harpon','sol','Extinction des feux',360,55,{legs:2,hull:'tall',w:.32,h:.46,boom:.58,hue:214},'Il éclairait les quais. Il choisit maintenant qui reste dans le noir.'),
  M('etrave','Étrave',2,310,930,108,3.0,1.22,'torche','vide','Coup de proue',355,55,{legs:2,hull:'wedge',w:.46,h:.34,boom:.24,hue:204},'Dessinée pour fendre la glace. Le reste est moins dur.'),
  M('bourdon','Bourdon',2,315,1060,68,1.9,1.18,'mortier','vide','Glas',365,60,{legs:4,hull:'round',w:.54,h:.44,boom:.34,hue:130},'Quand il sonne, on compte les coups. Puis les absents.'),
  M('mole','Le Môle',3,385,1180,68,1.9,1.27,'mortier','sol','Fermeture du port',450,65,{legs:6,hull:'box',w:.60,h:.52,boom:.36,hue:350},'Une digue, un port et sa garnison. Le tout se déplace.'),
  M('standard','Le Standard',3,385,1060,84,2.2,1.35,'harpon','vide','Ne quittez pas',450,65,{legs:4,hull:'tall',w:.52,h:.56,boom:.40,hue:176},'Douze mille lignes passent par lui. Il les écoute toutes.'),
  M('rabot','Rabot',0,200,790,82,2.2,1.05,'torche','vide','Coup de lame',245,50,{legs:4,hull:'box',w:.52,h:.30,boom:.24,hue:12},'Aplanit tout : les quais, les tôles, les avis contraires.'),
  M('scaphandre','Scaphandre',1,260,920,66,1.9,1.07,'harpon','vide','Appel du fond',295,50,{legs:4,hull:'round',w:.50,h:.44,boom:.40,hue:206},'Descendu réparer une écluse. Remonté douze ans plus tard.'),
  M('cerfvolant','Cerf-Volant',1,240,635,126,3.5,1.05,'mortier','sol','Lâcher de lest',280,45,{legs:2,hull:'wedge',w:.34,h:.34,boom:.30,hue:210},'Trop léger pour encaisser, trop rapide pour en avoir besoin.'),
  M('brise','Brise-Glace',2,315,1080,74,2.1,1.20,'torche','sol','Débâcle',360,60,{legs:4,hull:'box',w:.54,h:.42,boom:.24,hue:2},'Ouvre le passage. Ce qui se trouvait dans le passage n’a pas d’avis.'),
  M('faucheuse','Faucheuse',2,305,905,104,3.0,1.27,'rivet','vide','Moisson',355,55,{legs:2,hull:'tall',w:.38,h:.46,boom:.44,hue:110},'Machine agricole, dit la plaque. La plaque ne précise pas la récolte.'),
  M('horloge','Grande Horloge',3,385,1170,80,2.3,1.38,'rivet','sol','Heure pile',450,65,{legs:4,hull:'tall',w:.54,h:.56,boom:.40,hue:224},'Elle avance d’une minute par siècle. Personne n’ose la remettre à l’heure.'),
  M('echassier','Échassier',0,200,660,102,2.7,1.04,'harpon','sol','Coup de bec',245,50,{legs:2,hull:'tall',w:.36,h:.42,boom:.40,hue:38},'Conçu pour les marées. Les marées ont disparu, il attend.'),
  M('bouee','Bouée',0,200,700,66,1.8,.89,'mortier','vide','Signal de détresse',250,50,{legs:2,hull:'round',w:.50,h:.40,boom:.30,hue:48},'Insubmersible, d’après son constructeur, qui a coulé.'),
  M('alambic','Alambic',2,310,1010,80,2.2,1.24,'torche','vide','Dernière distillation',355,55,{legs:2,hull:'box',w:.54,h:.46,boom:.24,hue:275},'Ce qui en sort est très pur, très chaud et parfaitement illégal.'),
  M('comete','La Comète',3,385,1030,112,3.0,1.36,'rivet','vide','Passage à blanc',450,65,{legs:2,hull:'tall',w:.42,h:.56,boom:.42,hue:46},'Elle repasse tous les soixante-seize ans. Cette fois, elle s’est arrêtée.'),
  M('paravent','Paravent',1,255,900,76,2.2,1.06,'rivet','vide','Volet claqué',285,50,{legs:2,hull:'box',w:.50,h:.44,boom:.30,hue:130},'Protégeait les soudeurs du vent. Il n’y a pas de vent dans le vide, il n’a rien dit.'),
  M('taupe','Taupe',1,250,820,86,2.5,1.10,'torche','sol','Percée de galerie',290,50,{legs:2,hull:'round',w:.50,h:.40,boom:.24,hue:16},'Creuse sous les quais. Les quais s’en rendent compte plus tard.'),
  M('passerelle','Passerelle',1,250,860,78,2.2,1.10,'mortier','sol','Tablier levé',285,50,{legs:2,hull:'box',w:.52,h:.42,boom:.36,hue:28},'Pose des ponts. À la verticale, un pont s’appelle un mur.'),
  M('aimant','Gros-Aimant',2,310,960,78,2.2,1.18,'mortier','vide','Ferraille lourde',355,55,{legs:2,hull:'round',w:.54,h:.44,boom:.30,hue:350},'Trie la ferraille depuis trente ans. Tout ce qui vient à lui en est.'),
  M('psyche','Psyché',2,310,780,92,2.7,1.12,'harpon','sol','Plein reflet',355,55,{legs:2,hull:'tall',w:.38,h:.48,boom:.46,hue:200},'Un miroir de chantier solaire. Il rend ce qu’on lui donne.'),
  M('ruche','La Ruche',2,310,920,88,2.6,1.22,'rivet','vide','Sortie d’essaim',355,55,{legs:2,hull:'round',w:.50,h:.46,boom:.34,hue:44},'Trois drones de contrôle et leur logement. Ils n’aiment pas qu’on frappe au logement.'),
  M('ventouse','Ventouse',2,310,910,96,2.7,1.15,'torche','vide','Grande aspiration',355,55,{legs:2,hull:'round',w:.50,h:.42,boom:.24,hue:290},'Vidait les cales inondées. Vide maintenant ce qui se présente.'),
  M('diapason','Diapason',2,310,930,86,2.5,1.22,'mortier','sol','Note tenue',360,60,{legs:2,hull:'tall',w:.40,h:.50,boom:.40,hue:176},'Accordait les cloches du port. Tout le monde finit par chanter comme lui.'),
  M('soufflet','Maître-Soufflet',3,380,1110,86,2.4,1.29,'torche','vide','Souffle entier',445,65,{legs:2,hull:'box',w:.56,h:.52,boom:.30,hue:10},'Le poumon de la Grande Forge. Il respire pour les autres.'),
  M('metronome','Métronome',3,385,970,98,2.8,1.27,'harpon','sol','Contretemps',450,65,{legs:2,hull:'tall',w:.44,h:.56,boom:.48,hue:222},'Il bat la mesure. Quand elle ne lui plaît pas, il la reprend du début.'),
  M('huissier','L’Huissier',3,385,1160,78,2.2,1.40,'mortier','vide','Saisie générale',450,65,{legs:2,hull:'box',w:.56,h:.52,boom:.34,hue:140},'Un coffre-fort qui se déplace à domicile. Il sonne toujours avant.'),
];
// Portée de chaque machine selon la posture [Assaut, Éclair, Fracas, Garde] ; 0 = posture absente
const MODES = {
  bricole: [1, .92, 0, 1.05], palan: [1, 0, 1.08, .95], chalumeau: [1.05, 1.2, 1.05, 0], pelle: [.95, 0, 1.02, .9], cabestan: [.95, 0, 1, 1.1],
  musaraigne: [1.05, 1.22, 0, .95], crecelle: [1.12, 1.1, 1, 0], longuevue: [1.12, .95, 1, 0], etambot: [1, 0, 1.1, 1],
  noctuelle: [1.05, 1.12, .95, .9], pilon: [1, .95, 1.05, 1], grandecrecelle: [1, 1, 1.08, .95], vieillereine: [1.08, 1, 1.08, 1], braisier: [1, 1.1, 1.1, 1],
  vigie: [1.05, 1.05, 0, 1], soute: [1, 0, 1.05, 1], gabier: [1, 1.2, .95, 0], semeuse: [1, 0, 1, 1.12], fanal: [1.12, 1, 1.02, .9], etrave: [1.05, 1.15, 1.08, .95], bourdon: [1, .95, 1.08, 1], mole: [1.02, .95, 1.1, 1.05], standard: [1.1, 1, 1.05, 1],
  rabot: [1, 0, 1.08, 1.05], scaphandre: [1.08, 0, 1.02, 1.05], cerfvolant: [1, 1.12, 1.05, 0], brise: [1, .95, 1.12, 1.05], faucheuse: [1.08, 1.1, 1, .95], horloge: [1.05, 1, 1.08, 1.05],
  paravent: [1.05, 0, 1, 1.1], taupe: [1.05, 1.15, 1.05, 0], passerelle: [1, 0, 1.05, 1.02], aimant: [1, .95, 1.08, 1.05], psyche: [1.05, 1.08, .95, 1], ruche: [1.05, 1.05, 1, .95], ventouse: [1.05, 1.15, 1.05, .95], diapason: [1, .98, 1.05, 1], soufflet: [1.02, 1.05, 1.1, 1.05], metronome: [1.08, 1.08, 1, 1], huissier: [1.02, .95, 1.08, 1.05],
  echassier: [1.1, 1.05, 1, 0], bouee: [1, 0, 1.02, 1.1], alambic: [1.05, 1, 1.1, 1], comete: [1.08, 1.12, 1, 1],
};
// Arme de chaque posture : celle de la machine, sauf exceptions { posture: arme }
const ARMS = {
  bricole: { 1: 'torche' }, palan: { 3: 'rivet' }, chalumeau: { 0: 'rivet' }, pelle: { 3: 'torche' }, cabestan: { 2: 'harpon' },
  musaraigne: { 0: 'rivet' }, crecelle: { 2: 'mortier' }, longuevue: { 1: 'rivet' }, etambot: { 3: 'mortier' },
  noctuelle: { 1: 'torche', 3: 'rivet' }, pilon: { 1: 'rivet', 3: 'torche' }, grandecrecelle: { 2: 'mortier', 3: 'harpon' }, vieillereine: { 1: 'rivet', 2: 'torche' }, braisier: { 0: 'rivet', 3: 'mortier' },
  vigie: { 0: 'harpon' }, soute: { 3: 'rivet' }, gabier: { 0: 'harpon' }, semeuse: { 3: 'mortier' }, fanal: { 1: 'rivet', 3: 'torche' }, etrave: { 0: 'harpon', 3: 'rivet' }, bourdon: { 1: 'rivet', 3: 'torche' }, mole: { 0: 'harpon', 1: 'rivet' }, standard: { 1: 'rivet', 2: 'mortier' },
  rabot: { 0: 'rivet' }, scaphandre: { 3: 'torche' }, cerfvolant: { 1: 'rivet' }, brise: { 0: 'mortier', 3: 'rivet' }, faucheuse: { 1: 'torche', 2: 'harpon' }, horloge: { 2: 'torche', 3: 'mortier' },
  paravent: { 2: 'harpon' }, taupe: { 0: 'rivet' }, passerelle: { 3: 'rivet' }, aimant: { 1: 'rivet', 3: 'torche' }, psyche: { 1: 'rivet', 3: 'mortier' }, ruche: { 1: 'torche', 2: 'mortier' }, ventouse: { 0: 'harpon', 3: 'rivet' }, diapason: { 0: 'harpon', 1: 'torche' }, soufflet: { 0: 'rivet', 3: 'mortier' }, metronome: { 1: 'torche', 2: 'mortier' }, huissier: { 0: 'rivet', 1: 'torche' },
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
  AS('bricole','nadja','bricole_as','Bricole de course',2,285,875,124,3.2,1.27,'Tour d’honneur',330,50,2.6,190,'Allégée au chalumeau. Nadja a gardé les freins, par politesse.'),
  AS('palan','sorel','palan_as','Palan au cordeau',2,295,910,82,2.4,1.31,'Fil à plomb',350,55,3.0,20,'Chaque boulon est à sa place. Sorel a vérifié deux fois.'),
  AS('chalumeau','maud','chalumeau_as','Chalumeau de minuit',2,290,830,110,3.1,1.24,'Heure supplémentaire',345,50,3.9,215,'Il travaille encore quand le quai est fermé.'),
  AS('cabestan','ruben','cabestan_as','Cabestan bavard',2,310,1070,70,2.0,1.13,'Longue réponse',340,55,2.2,100,'Sa radio grésille même débranchée.'),
  AS('longuevue','celeste','longuevue_as','Longue-Vue d’Ondoyer',2,315,860,86,2.4,1.30,'Coup unique',375,60,2.4,300,'Une seule munition à bord. Elle suffit.'),
  AS('musaraigne','ivo','musaraigne_as','Musaraigne Sans-Port',3,365,970,134,3.7,1.44,'Sortie de secours',430,60,1.7,60,'Immatriculée nulle part, vue partout.'),
  AS('noctuelle','zephyrin','noctuelle_as','Noctuelle d’aube',3,380,930,124,3.4,1.38,'Premier rayon',455,65,2.2,30,'Ses ailes ont gardé la couleur du dernier matin.'),
  AS('crecelle','brume','crecelle_as','Crécelle de la Commandante',3,385,1120,102,2.9,1.47,'Trente ans de cordée',440,60,3.4,240,'Elle fait moins de bruit. C’est bien plus inquiétant.'),
  AS('pelle','anselme','pelle_as','Pelle du dimanche',2,290,830,78,2.1,1.22,'Dernier sermon',345,55,2.7,250,'Elle ne sort qu’après l’office. Les absents sont notés.'),
  AS('etambot','yelda','etambot_as','Étambot express',2,300,900,84,2.4,1.10,'Livraison contre signature',345,55,3.2,165,'Yelda a retiré tout ce qui ne servait pas à arriver.'),
  AS('pilon','tiburce','pilon_as','Marteau aux mille nœuds',3,375,1110,72,2.1,1.28,'Compte à rebours',445,65,2.5,140,'Tiburce a noué chaque câble lui-même. Il connaît leur nombre.'),
  AS('grandecrecelle','ismene','grandecrecelle_as','Double-Crécelle débridée',3,375,1060,108,3.0,1.50,'Bouton d’arrêt absent',435,60,3.8,290,'Ismène a démonté le limiteur. Elle cherche encore où il allait.'),
  AS('vieillereine','odile','vieillereine_as','Vieille-Reine des quais',3,385,1070,80,2.4,1.26,'Quai dégagé',445,65,2.0,110,'Odile l’a repeinte en une nuit, sans réveiller personne.'),
  AS('braisier','hermance','braisier_as','Braisier d’essai',3,385,1140,104,3.0,1.49,'Hors tolérance',445,60,3.3,205,'Le plan disait impossible. Hermance a corrigé le plan.'),
  AS('vigie','gaspard','vigie_as','Vigie longues ondes',2,290,910,112,3.1,1.32,'Appel général',335,50,1.3,95,'Gaspard entend les autres arriver avant qu’ils partent.'),
  AS('soute','octave','soute_as','Soute aux grands cœurs',2,305,940,74,2.1,1.17,'Tout doit partir',345,55,2.9,160,'Octave a peint la caisse. Le contenu est une surprise.'),
  AS('gabier','perle','gabier_as','Gabier de contrebande',2,295,790,128,3.5,1.20,'Double fond',345,50,2.0,330,'Trois compartiments cachés. Perle en avoue deux.'),
  AS('etrave','isaure','etrave_as','Étrave amirale',3,380,1100,112,3.1,1.43,'Droit devant',440,60,4.2,45,'Isaure a perdu un œil et deux navires. Jamais un cap.'),
  AS('fanal','solene','fanal_as','Fanal noir',3,385,1040,106,3.0,1.38,'Heure sans lune',450,65,3.0,265,'On ne voit sa lumière qu’une fois.'),
  AS('bourdon','leopold','bourdon_as','Bourdon de cathédrale',3,380,1100,72,2.1,1.33,'Volée de bronze',445,65,3.7,200,'Quarante ans de plans, une seule cloche.'),
);
// Capacités des machines d'as, déclenchées par le joueur : [effet, nom, points tactiques, recharge en s, valeur, durée, ce qu'elle fait]
const CAPS = {
  bricole_as: ['bond', 'Dérapage', 1, 9, 230, 0, 'Bondit vers sa destination. Les adversaires frôlés perdent leur visée'],
  palan_as: ['piege', 'Cordeau', 1, 14, .55, 9, 'Tend des câbles au sol autour de la cible : tout adversaire y avance au ralenti'],
  chalumeau_as: ['forcage', 'Heures supplémentaires', 1, 15, 2.2, 5, 'Tire deux fois plus vite, mais ne peut plus se déplacer'],
  cabestan_as: ['provoque', 'Prise de parole', 1, 16, .35, 6, 'Force les adversaires proches à la viser, et encaisse mieux'],
  longuevue_as: ['perce', 'Tir traversant', 2, 14, 150, 0, 'Un trait qui traverse obstacles et machines, droit devant'],
  musaraigne_as: ['saut', 'Porte dérobée', 2, 13, 80, 0, 'Réapparaît aussitôt derrière sa cible'],
  noctuelle_as: ['vol', 'Envol', 1, 14, .25, 6, 'Passe au-dessus des obstacles, plus vite et plus difficile à toucher'],
  crecelle_as: ['ralliement', 'Ralliement', 2, 18, .45, 0, 'Remplit une part de la visée de toute l’équipe'],
  pelle_as: ['obus', 'Sermon tombé du ciel', 1, 12, 170, 1.6, 'Un obus tombe sur la cible après un court délai : la zone s’affiche au sol'],
  etambot_as: ['caisse', 'Colis', 1, 13, .24, 20, 'Dépose une caisse qui répare la première machine alliée abîmée à la ramasser'],
  pilon_as: ['secousse', 'Coup de masse', 2, 16, 210, 2, 'Assomme les adversaires proches : ni mouvement, ni visée'],
  grandecrecelle_as: ['tournante', 'Tambours tournants', 1, 15, 1, 6, 'Tire tout autour d’elle, même dans son dos'],
  vieillereine_as: ['relais', 'Relève', 2, 18, .18, 0, 'Échange sa place avec l’allié le plus abîmé et le répare'],
  braisier_as: ['trainee', 'Traînée', 1, 14, 34, 5, 'Laisse derrière lui un sol en feu'],
  vigie_as: ['balise', 'Longues ondes', 2, 18, .20, 7, 'Désigne tous les adversaires : ils subissent plus de dégâts'],
  soute_as: ['tourelle', 'Cadeau surprise', 1, 18, 17, 13, 'Pose une tourelle qui tire toute seule'],
  gabier_as: ['grappin', 'Grappin', 1, 11, 95, 0, 'Arrache sa cible à sa place et la ramène au contact'],
  etrave_as: ['charge', 'Éperonnage', 2, 12, 135, 0, 'Charge à travers les adversaires et les blesse au passage'],
  fanal_as: ['noir', 'Extinction', 2, 18, .42, 6, 'Raccourcit la portée de tous les adversaires'],
  bourdon_as: ['onde', 'Coup de cloche', 1, 13, 70, 150, 'Repousse au loin les adversaires proches et les blesse'],
  // Machines ordinaires bâties autour de leur capacité
  paravent: ['paravent', 'Volets fermés', 1, 14, .75, 5, 'Arrête presque tout ce qui arrive de face. Le dos reste nu'],
  taupe: ['terrier', 'Sous le pont', 1, 14, 120, 3, 'Disparaît sous le sol, traverse les obstacles, puis ressort en blessant les adversaires proches'],
  passerelle: ['mur', 'Pont levé', 1, 15, 46, 10, 'Dresse un mur devant elle : il arrête les tirs tendus et barre la route'],
  aimant: ['aimant', 'Pleine charge', 1, 15, 170, 0, 'Attire à lui tous les adversaires des environs, en les tirant de leur abri'],
  psyche: ['miroir', 'Face au miroir', 1, 16, .45, 5, 'Renvoie à l’attaquant près de la moitié de chaque coup reçu'],
  ruche: ['essaim', 'Ouvrir la ruche', 1, 17, 13, 8, 'Trois drones harcèlent l’adversaire le plus proche, même derrière un obstacle'],
  ventouse: ['aspire', 'Appel d’air', 1, 16, .6, 7, 'Se répare d’une grande part des dégâts qu’elle inflige'],
  diapason: ['accorde', 'Donner le la', 2, 17, 420, 5, 'Force les adversaires proches à prendre leur posture la plus faible face à la sienne, et les y bloque'],
  soufflet: ['souffle', 'Deuxième souffle', 0, 18, .22, 2, 'Sacrifie une part de sa coque : chaque coéquipière gagne 2 points tactiques'],
  metronome: ['retour', 'Reprendre la mesure', 2, 18, 5, 0, 'Revient où elle était cinq secondes plus tôt, avec la coque qu’elle avait alors'],
  huissier: ['facture', 'Mise en demeure', 1, 13, 52, 5, 'Dans 5 s, chaque point tactique que la cible garde encore lui coûte de la coque'],
};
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
const BOOST = { huissier: 'armor', paravent: 'armor', taupe: 'speed', passerelle: 'armor', aimant: 'power', psyche: 'lock', ruche: 'lock', ventouse: 'speed', diapason: 'power', soufflet: 'armor', metronome: 'lock', bricole: 'armor', palan: 'lock', chalumeau: 'speed', pelle: 'power', cabestan: 'armor', noctuelle: 'speed', pilon: 'power', grandecrecelle: 'power', vieillereine: 'armor', braisier: 'power', bricole_as: 'speed', palan_as: 'lock', chalumeau_as: 'power', cabestan_as: 'armor', longuevue_as: 'lock', musaraigne_as: 'speed', noctuelle_as: 'lock', crecelle_as: 'power', pelle_as: 'armor', etambot_as: 'speed', pilon_as: 'lock', grandecrecelle_as: 'speed', vieillereine_as: 'power', braisier_as: 'lock', vigie: 'lock', soute: 'armor', semeuse: 'armor', fanal: 'lock', etrave: 'speed', bourdon: 'power', mole: 'armor', standard: 'lock', echassier: 'speed', bouee: 'armor', alambic: 'power', comete: 'speed', rabot: 'armor', scaphandre: 'armor', cerfvolant: 'speed', brise: 'power', faucheuse: 'speed', horloge: 'power', vigie_as: 'speed', soute_as: 'power', gabier_as: 'lock', etrave_as: 'power', fanal_as: 'speed', bourdon_as: 'armor' };
const MAJOR = { huissier: 'Liquidation totale', paravent: 'Tempête sous abri', taupe: 'Effondrement', passerelle: 'Pont coupé', aimant: 'Attraction totale', psyche: 'Mille éclats', ruche: 'Essaim entier', ventouse: 'Vide absolu', diapason: 'Fausse note', soufflet: 'Dernier souffle', metronome: 'Point d’orgue', alambic: 'Part des anges', comete: 'Soixante-seize ans', musaraigne: 'Terrier sans fond', crecelle: 'Tambour vidé', longuevue: 'Point de fuite', etambot: 'Tuyère ouverte', noctuelle: 'Nuit tranchée', pilon: 'Pont effondré', grandecrecelle: 'Grand vacarme', vieillereine: 'Toutes amarres larguées', braisier: 'Gueule du four', bricole_as: 'Dernier virage', palan_as: 'Angle parfait', chalumeau_as: 'Nuit blanche', cabestan_as: 'Dernier mot', longuevue_as: 'Seconde munition', musaraigne_as: 'Porte dérobée', noctuelle_as: 'Plein soleil', crecelle_as: 'Ordre de la Commandante', pelle_as: 'Cloches à la volée', etambot_as: 'Colis piégé', pilon_as: 'Millième nœud', grandecrecelle_as: 'Roulement sans fin', vieillereine_as: 'Relève de l’équipe', braisier_as: 'Prototype numéro neuf', soute: 'Rupture de stock', gabier: 'Corde coupée', semeuse: 'Récolte', fanal: 'Nuit sans phare', etrave: 'Brise-ligne', bourdon: 'Douzième coup', mole: 'Marée noire', standard: 'Fin de communication', scaphandre: 'Pression maximale', cerfvolant: 'Ciel dégagé', brise: 'Banquise ouverte', faucheuse: 'Champ rasé', horloge: 'Dernière minute', vigie_as: 'Silence radio', soute_as: 'Caisse ouverte', gabier_as: 'Troisième compartiment', etrave_as: 'Pavillon noir', fanal_as: 'Dernière lueur', bourdon_as: 'Clocher abattu' };
MACHINES.forEach(m => {
  { const c = CAPS[m.id]; m.cap = c ? { k: c[0], name: c[1], tp: c[2], cd: c[3], v: c[4], dur: c[5], text: c[6] } : null; }
  m.ops = [{ label: 'Frappe', name: m.rupture, tp: Math.round(m.energy / 20) + 1, need: 1, x: 1, acc: 0 }]; const b = BOOST[m.id];
  if (b) m.ops.push({ label: BOOSTS[b].label, name: BOOSTS[b].label, tp: 1, need: 2, boost: b, desc: BOOSTS[b].desc });
  if (MAJOR[m.id]) m.ops.push({ label: 'Majeure', name: MAJOR[m.id], tp: Math.round(m.energy / 20) + 3, need: m.r === 2 ? 4 : 3, x: 1.65, acc: -.06 });
});
const P = (id, name, r, cost, aim, dodge, fav, text) => ({ id, type: 'pilote', name, r, cost, aim, dodge, fav, text });
const PILOTS = [
  P('odile','Odile Mazerat',0,30,.02,.02,'rivet','Cheffe d’équipe. A horreur du bruit inutile.'),
  P('tiburce','Tiburce Lann',0,30,.03,.01,'harpon','Compte les câbles pour s’endormir.'),
  P('yelda','Yelda Corvo',0,30,.01,.04,'torche','Livreuse, puis pilote, puis les deux.'),
  P('anselme','Père Anselme',0,30,.03,.01,'mortier','Aumônier de quai, artilleur le dimanche.'),
  P('ismene','Ismène Tarr',0,30,.02,.03,'rivet','Apprentie. Démonte ce qu’on lui prête.'),
  P('gaspard','Gaspard Nille',0,30,.03,.02,'rivet','Opérateur radio. N’a jamais retiré son casque.'),
  P('sorel','Sorel Vantuyl',1,50,.06,.03,'harpon','Géomètre renvoyé pour excès d’exactitude.'),
  P('maud','Maud Quillebert',1,45,.03,.06,'torche','Ne rentre jamais avant d’avoir fini.'),
  P('ruben','Ruben Achterberg',1,50,.04,.03,'mortier','Parle à sa machine. Elle répond, dit-il.'),
  P('nadja','Nadja Orsk',1,50,.05,.05,'rivet','Championne des courses de pont.'),
  P('octave','Octave Brand',1,50,.03,.04,'mortier','Porte les blessés d’une main, sa machine de l’autre.'),
  P('perle','Perle Davout',1,50,.04,.06,'torche','Tout ce qu’elle vend est tombé d’un cargo.'),
  P('celeste','Céleste Ondoyer',2,75,.08,.07,'harpon','Ne tire qu’une fois. Rarement deux.'),
  P('ivo','Ivo Sans-Port',2,75,.06,.09,'torche','Recherché sur quatre lunes, attendu sur la cinquième.'),
  P('hermance','Hermance Doule',2,65,.08,.05,'mortier','Ingénieure en chef d’Orvane, démissionnaire.'),
  P('leopold','Léopold Quint',2,75,.07,.05,'mortier','A dessiné la moitié du port. L’autre moitié s’est effondrée.'),
  P('isaure','Isaure Valmer',2,75,.09,.06,'torche','Capitaine sans navire. Elle en cherche un à prendre.'),
  P('brume','La Commandante Brume',3,100,.11,.09,'rivet','Trente ans de cordée, aucun équipier perdu.'),
  P('zephyrin','Zéphyrin Aulne',3,90,.10,.12,'harpon','Sourit seulement quand l’alarme sonne.'),
  P('solene','Solène Kerr',3,90,.12,.10,'harpon','Quarante victoires. Elle n’en raconte aucune.'),
  P('fulbert','Fulbert Moss',0,30,.02,.02,'torche','Docker. Considère les portes comme une suggestion.'),
  P('colombe','Colombe Arlet',0,30,.03,.02,'mortier','Démineuse à la retraite. Elle a changé d’avis.'),
  P('barnabe','Barnabé Lisle',0,30,.02,.04,'rivet','Ferrailleur. Tout a un prix, surtout vos restes.'),
  P('judith','Judith Kasprzak',1,50,.03,.02,'rivet','Garde du corps. N’a jamais demandé de qui.'),
  P('basile','Basile Oum',1,45,.07,.06,'mortier','Joueur ruiné trois fois, riche quatre.'),
  P('mirabelle','Mirabelle Sen',1,50,.03,.03,'torche','Danseuse étoile. La machine suit, d’habitude.'),
  P('achille','Achille Renn',1,45,.03,.03,'rivet','Chef de meute. Siffle une fois, jamais deux.'),
  P('oriane','Oriane Vesper',2,75,.08,.08,'torche','On ne connaît d’elle que le bruit de ses pas.'),
  P('casimir','Casimir Thorne',2,75,.09,.03,'harpon','Est resté onze jours sur une crête. Pour voir.'),
  P('wanda','Wanda Krol',2,70,.08,.05,'rivet','Observatrice d’artillerie. Montre du doigt, très poliment.'),
  P('lazare','Lazare Quill',3,90,.08,.07,'mortier','Déclaré mort six fois. Conteste les six.'),
  P('sidonie','Sidonie Lao',3,95,.12,.10,'harpon','Vous l’avez déjà croisée. Vous ne le savez pas.'),
  P('marius','Marius Pile-Face',0,30,0.02,0.03,'rivet','Joue sa solde à chaque tir. Personne ne sait s’il gagne.'),
  P('firmin','Firmin Baste',0,30,0.02,0.02,'mortier','Terrassier. Dort adossé, mange adossé, combat adossé.'),
  P('gustave','Gustave Hallier',0,30,0.02,0.04,'torche','Part toujours le premier. Arrive rarement entier.'),
  P('agathe','Agathe Roumens',1,50,0.05,0.02,'mortier','Péagère du grand canal. Même la marée a payé.'),
  P('zelie','Zélie Ouattara',1,45,0.03,0.06,'harpon','Cartographe. Il lui manque toujours un coin de la carte.'),
  P('philippine','Philippine d’Arsac',1,50,0.05,0.05,'harpon','A demandé une équipe. Puis a demandé qu’elle parte.'),
  P('gontran','Gontran Fief',1,50,0.03,0.03,'mortier','Trésorier de la Ligue. Considère un point dépensé comme un point perdu.'),
  P('cyprien','Cyprien Nahas',1,50,0.04,0.05,'rivet','Quatre identités, quatre passeports, un seul sourire.'),
  P('mahaut','Mahaut Vire',1,50,0.05,0.04,'torche','Chasseuse de primes. Vous connaît déjà.'),
  P('wilfrid','Wilfrid Casse',1,45,0.05,0.05,'rivet','A deux gâchettes et refuse de choisir.'),
  P('blandine','Blandine Sok',1,50,0.05,0.04,'harpon','Règle les tirs croisés comme d’autres règlent des horloges.'),
  P('emile','Émile Castagnet',2,80,0.03,0.02,'mortier','Relie les machines entre elles. Les gens, il n’y arrive pas.'),
  P('jocaste','Jocaste Ferrand',2,75,0.07,0.06,'torche','A gardé les noms de tous ceux qui ne sont pas rentrés.'),
  P('anatole','Anatole Brisset',2,75,0.09,0.03,'harpon','Trouve que l’ennemi manque de recul.'),
  P('noemie','Noémie Silène',2,75,0.06,0.08,'rivet','Mime. Fait de vous une imitation un peu trop bonne.'),
  P('ombeline','Ombeline Krest',2,85,0.02,0.03,'rivet','Censure de la Ligue. A coupé la fin de cette phrase.'),
  P('thibault','Thibault Roc',2,65,0.05,0.02,'torche','On lui a déjà tout lancé dessus. Il a tout gardé.'),
  P('ysee','Ysée Lunaire',2,75,0.07,0.07,'mortier','Règle ses montres sur une lune que personne ne voit.'),
  P('constantin','Le Maréchal Constantin',3,90,0.14,0.08,'mortier','Dernier maréchal du Nœud. Quand il parle, les murs répètent.'),
  P('aliette','Aliette Vaillant',3,100,0.09,0.08,'harpon','Seule revenue du premier Nœud. Y retourne.'),
];
// Dons : une règle de combat propre à chaque pilote. v : sa force ; à la cadence DON_CADENCE, elle est multipliée par DON_FORT
const DON_FORT = 1.4, DON_CADENCE = 3, DONS = {
  odile: { k: 'unisson', v: .12, name: 'À l’unisson', text: 'Quand un ou plusieurs alliés tiennent la même posture qu’elle, toutes ces machines subissent moins de dégâts.', aide: 'Même posture que vos alliés' },
  tiburce: { k: 'cable', v: 40, name: 'Câble tendu', text: 'Dès que sa visée dépasse la moitié, il tire lentement sa cible vers lui et l’arrache à son abri.', aide: 'Visez pour tirer la cible à vous' },
  yelda: { k: 'livraison', v: .075, name: 'Livraison', text: 'En rejoignant un allié abîmé, elle répare une part de sa coque. Une fois toutes les 8 s.', aide: 'Rejoignez un allié abîmé' },
  anselme: { k: 'eclats', v: 0.5, name: 'Éclats', text: 'Ses tirs réussis blessent aussi les adversaires proches de sa cible.', aide: 'Visez une machine entourée' },
  ismene: { k: 'sabotage', v: .05, name: 'Sabotage', text: 'Chaque tir réussi fait baisser la visée de la cible.', aide: 'Tirez sur qui vous vise' },
  gaspard: { k: 'brouille', v: .35, name: 'Brouilleur', text: 'Les adversaires proches de lui visent bien plus lentement.', aide: 'Approchez-vous pour brouiller' },
  sorel: { k: 'ricochet', v: .05, name: 'Ricochet', text: 'Tire et perce malgré les obstacles. Une cible qui se croit à l’abri subit même plus de dégâts.', aide: 'Tirez depuis un abri' },
  maud: { k: 'acharne', v: .05, name: 'Acharnement', text: 'Chaque tir réussi sur la même cible augmente les dégâts du suivant, huit fois au plus. Changer de cible remet à zéro.', aide: 'Ne changez pas de cible' },
  ruben: { k: 'repos', v: 0.03, name: 'Convalescence', text: 'Sa coque se répare tant qu’il n’a pas été touché depuis 3,5 s.', aide: 'Repliez-vous pour réparer' },
  nadja: { k: 'elan', v: .22, name: 'Élan', text: 'Plus sa machine va vite, plus elle frappe fort. À l’arrêt, aucun effet.', aide: 'Ne vous arrêtez jamais' },
  octave: { k: 'brancard', v: 0.9, name: 'Brancard', text: 'Quand un allié tombe, le rejoindre avant son retour le relève sur place, avec une partie de sa coque.', aide: 'Relevez les alliés tombés' },
  perle: { k: 'vol', v: 2.3, name: 'Marché noir', text: 'Ses Percées volent des points tactiques à la cible.', aide: 'Percez pour voler des points' },
  celeste: { k: 'balle', v: 2.0, name: 'Une seule balle', text: 'Tire deux fois moins souvent, mais chaque tir frappe bien plus fort.', aide: 'Chaque tir compte' },
  ivo: { k: 'fumee', v: 2.8, name: 'Disparition', text: 'Quand son blindage s’ouvre, il devient invisible : personne ne peut plus le viser pendant quelques secondes. Une fois toutes les 14 s.', aide: 'Quand il s’ouvre, déplacez-vous' },
  hermance: { k: 'dette', v: .045, name: 'Hors tolérance', text: 'Peut lancer une Rupture avec trois points de moins : chaque point manquant est payé en coque.', aide: 'Rupture possible à crédit' },
  leopold: { k: 'chantier', v: .42, name: 'Chantier', text: 'À l’arrêt, il monte un abri au sol pendant 10 s : les alliés qui s’y tiennent subissent moins de dégâts. Un abri toutes les 14 s.', aide: 'Arrêtez-vous pour bâtir un abri' },
  isaure: { k: 'abordage', v: .35, name: 'Abordage', text: 'Dégâts très augmentés à courte distance, réduits de 8 % au-delà.', aide: 'Collez à la cible' },
  brume: { k: 'sauve', v: .20, name: 'Personne ne tombe', text: 'Un allié proche qui devrait être détruit survit avec une partie de sa coque. Une fois toutes les 25 s.', aide: 'Restez près des alliés fragiles' },
  zephyrin: { k: 'alarme', v: 1.1, name: 'Alarme', text: 'Plus sa coque est basse, plus il tire vite.', aide: 'Plus il souffre, plus il tire' },
  solene: { k: 'finit', v: .06, name: 'Quarante et unième', text: 'Achève d’un coup toute machine presque détruite, et gagne un point tactique à chaque destruction.', aide: 'Achevez les plus abîmés' },
  fulbert: { k: 'epaule', v: 95, name: 'Coup d’épaule', text: 'Foncer dans un adversaire le blesse, le repousse et vide sa visée. Une fois toutes les 2,5 s.', aide: 'Foncez au contact' },
  colombe: { k: 'mines', v: 80, name: 'Semis', text: 'Pose une mine derrière elle en se déplaçant, trois au plus. Une mine blesse et entrave l’adversaire qui marche dessus.', aide: 'Déplacez-vous pour miner' },
  barnabe: { k: 'epaves', v: .07, name: 'Récupération', text: 'Toute machine détruite laisse une épave pendant 14 s. En la rejoignant, il répare sa coque et remplit un tiers de sa visée.', aide: 'Ramassez les épaves' },
  judith: { k: 'rempart', v: .34, name: 'Rempart', text: 'Encaisse à leur place une partie des dégâts des alliés proches, en les réduisant d’un tiers.', aide: 'Restez près d’un allié' },
  basile: { k: 'tapis', v: .60, name: 'Tapis', text: 'Ses Ruptures dépensent tous ses points tactiques : chaque point en trop augmente les dégâts.', aide: 'Accumulez les points' },
  mirabelle: { k: 'volte', v: 29, name: 'Volte-face', text: 'Change de posture sans attendre. Le premier tir après un changement touche toujours et frappe bien plus fort. Une fois toutes les 5 s.', aide: 'Changez de posture' },
  achille: { k: 'meute', v: .6, name: 'Meute', text: 'Ses Renforts arrivent dès la cadence 1, restent plus longtemps et se rechargent plus vite.', aide: 'Appelez un Renfort' },
  oriane: { k: 'dos', v: .75, name: 'Dans le dos', text: 'Dégâts très augmentés sur une cible qui lui tourne le dos, réduits de 10 % de face.', aide: 'Passez dans son dos' },
  casimir: { k: 'affut', v: .28, name: 'À l’affût', text: 'Immobile depuis 1,5 s : portée +22 %, tirs et visée renforcés. Le moindre pas annule tout.', aide: 'Ne bougez plus' },
  wanda: { k: 'pointeur', v: .22, name: 'Cible désignée', text: 'La machine qu’elle vise subit davantage de dégâts de tous ses alliés, qui la visent aussi plus vite.', aide: 'Visez, vos alliés frappent' },
  lazare: { k: 'revenant', v: 290, name: 'Revenant', text: 'Détruit, il explose : les adversaires proches sont blessés et leur blindage s’ouvre. Il revient deux fois plus vite.', aide: 'Mourez bien entouré' },
  sidonie: { k: 'embuscade', v: .18, name: 'Embuscade', text: 'Après 2,5 s hors de toute zone de tir adverse, sa prochaine cible est visée presque aussitôt et ses dégâts montent pendant 5 s.', aide: 'Sortez des zones de tir' },
  marius: { k: 'pari', v: 0.85, name: 'Pile ou face', text: 'Chacun de ses tirs qui touche frappe presque deux fois plus fort, ou fait moins de la moitié.', aide: 'Tirez souvent, la chance suivra' },
  firmin: { k: 'adosse', v: .2, name: 'Dos au mur', text: 'Collé à un obstacle, il subit beaucoup moins de dégâts.', aide: 'Restez contre un obstacle' },
  gustave: { k: 'depart', v: 0.32, name: 'Départ canon', text: 'Pendant les 25 s qui suivent chaque arrivée sur le terrain : plus rapide, et dégâts augmentés. Ensuite, plus rien.', aide: 'Frappez dès l’arrivée' },
  agathe: { k: 'peage', v: .8, name: 'Péage', text: 'Chaque fois qu’un adversaire lance une Rupture ou une capacité, elle gagne des points tactiques.', aide: 'Laissez l’adversaire dépenser' },
  zelie: { k: 'arpent', v: 0.5, name: 'Terrain inconnu', text: 'Entrer dans un secteur du terrain qu’elle n’a pas vu depuis longtemps lui donne des points tactiques.', aide: 'Changez sans cesse de secteur' },
  philippine: { k: 'solitaire', v: .36, name: 'Seule en lice', text: 'Aucun allié à proximité : dégâts augmentés.', aide: 'Éloignez-la des autres' },
  gontran: { k: 'coussin', v: 0.05, name: 'Bas de laine', text: 'Chaque point tactique gardé en réserve réduit les dégâts qu’il subit.', aide: 'Gardez vos points' },
  cyprien: { k: 'cameleon', v: 0.12, name: 'Caméléon', text: 'Prend tout seul la posture qui domine celle de sa cible, et frappe plus fort quand il a cet avantage.', aide: 'Choisissez la cible, il s’adapte' },
  mahaut: { k: 'contrat', v: 1.4, name: 'Contrat', text: 'Un adversaire est mis à prix. Quand il est détruit, toute l’équipe gagne des points tactiques, et un autre nom sort.', aide: 'Abattez la cible mise à prix' },
  wilfrid: { k: 'deux', v: .85, name: 'Deux fronts', text: 'Chaque tir part aussi vers un second adversaire dans sa zone, à puissance réduite.', aide: 'Placez deux cibles dans la zone' },
  blandine: { k: 'croise', v: 0.32, name: 'Feux croisés', text: 'Dégâts augmentés quand un allié vise la même cible depuis un autre côté.', aide: 'Prenez la cible en tenaille' },
  emile: { k: 'vases', v: .012, name: 'Vases communicants', text: 'Partage sa coque avec l’allié proche le moins bien loti, ou reçoit de lui : ce qui est donné arrive augmenté de moitié.', aide: 'Restez près d’un allié' },
  jocaste: { k: 'venge', v: .7, name: 'Vengeance', text: 'Quand un allié tombe : pendant 12 s, elle va plus vite et frappe bien plus fort.', aide: 'Frappez quand un allié tombe' },
  anatole: { k: 'horizon', v: .29, name: 'Ligne d’horizon', text: 'Plus sa cible est loin, plus il frappe fort. De près, il perd 15 %.', aide: 'Gardez vos distances' },
  noemie: { k: 'mime', v: 0.85, name: 'Imitation', text: 'Copie, en un peu moins fort, le don du pilote qu’elle vise, et le garde jusqu’à la cible suivante.', aide: 'Visez le pilote à imiter' },
  ombeline: { k: 'baillon', v: .03, name: 'Bâillon', text: 'La machine qu’elle vise ne gagne plus de points tactiques, en perd peu à peu, et ne peut utiliser ni capacité ni Soutien.', aide: 'Gardez-la dans votre visée' },
  thibault: { k: 'contre', v: .6, name: 'Rendu pour rendu', text: 'S’il survit à une Rupture qui l’a touché, sa prochaine Rupture est gratuite et renforcée.', aide: 'Encaissez, puis rendez' },
  ysee: { k: 'maree', v: .15, name: 'Marée', text: 'Marée haute pendant 8 s : dégâts augmentés. Marée basse pendant 8 s : dégâts subis réduits. Et ainsi de suite.', aide: 'Attaquez à marée haute' },
  constantin: { k: 'echo', v: .9, name: 'Écho', text: 'Chacune de ses Ruptures qui touche frappe une seconde fois, trois secondes plus tard, où que soit la cible.', aide: 'Une Rupture en vaut deux' },
  aliette: { k: 'dernier', v: 1.1, name: 'Dernier carré', text: 'Plus ses alliés sont à terre, plus elle frappe fort et résiste. À son maximum quand elle est la dernière debout.', aide: 'Tenez quand les autres tombent' },
};
PILOTS.forEach(p => { p.don = DONS[p.id]; });
// Force d'un don, en clair
const donText = d => ({ pari: v => `+${p100(v)} ou −60\u00a0%`, adosse: v => `−${p100(Math.min(.6, v))} de dégâts subis`, depart: v => `+${p100(v)} de dégâts, +20\u00a0% de vitesse`, peage: v => `${dec(v)} point${v < 2 ? '' : 's'} à chaque fois`, arpent: v => `${dec(v)} point par secteur`, solitaire: v => `+${p100(v)} de dégâts`, coussin: v => `−${dec(v * 100)}\u00a0% de dégâts par point`, cameleon: v => `+${p100(v)} de dégâts avec l’avantage`, contrat: v => `${dec(v)} points par prime`, deux: v => `${p100(v)} des dégâts sur la seconde cible`, croise: v => `+${p100(v)} de dégâts`, vases: v => `${dec(v * 100)}\u00a0% de coque par seconde`, venge: v => `+${p100(v)} de dégâts, +25\u00a0% de vitesse`, horizon: v => `jusqu’à +${p100(v)} de dégâts`, mime: () => 'à la force du don copié', baillon: v => `−${dec(v * 10)} point en 10 s`, contre: v => `+${p100(v)} sur cette Rupture`, maree: v => `+${p100(v)} de dégâts, puis −${p100(Math.min(.6, v))} subis`, echo: v => `${p100(v)} des dégâts, une seconde fois`, dernier: v => `jusqu’à +${p100(v)} de dégâts et −40\u00a0% subis`,
  unisson: v => `−${p100(v)} de dégâts subis`, cable: v => `${v} de traction par seconde`, livraison: v => `${p100(v)} de coque rendue`, eclats: v => `${p100(v)} des dégâts autour de la cible`, sabotage: v => `−${p100(v)} de visée par tir`, brouille: v => `visée adverse −${p100(v)}`, ricochet: v => `+${p100(v)} de dégâts à travers un obstacle`, acharne: v => `+${p100(v)} par tir`, repos: v => `${dec(v * 100)}\u00a0% de coque par seconde`, elan: v => `jusqu’à +${p100(v)} de dégâts`, brancard: v => `relevé avec ${p100(v)} de coque`, vol: v => `${dec(v)} points volés`, balle: v => `dégâts ×\u00a0${dec(v)}`, fumee: v => `${dec(v)}\u00a0s d’invisibilité`, dette: v => `${p100(v)} de coque par point manquant`, chantier: v => `−${p100(v)} de dégâts dans l’abri`, abordage: v => `+${p100(v)} de dégâts de près`, sauve: v => `survit avec ${p100(v)} de coque`, alarme: v => `jusqu’à +${p100(v)} de cadence de tir`, finit: v => `sous ${p100(v)} de coque`,
  epaule: v => `${v} dégâts`, mines: v => `${v} dégâts par mine`, epaves: v => `${p100(v)} de coque par épave`, rempart: v => `${p100(v)} des dégâts détournés`, tapis: v => `+${p100(v)} par point en trop`, volte: v => `${v} dégâts de plus`, meute: v => `+${p100(v)} de présence et de recharge`, dos: v => `+${p100(v)} de dégâts`, affut: v => `+${p100(v)} de dégâts et de visée`, pointeur: v => `+${p100(v)} de dégâts alliés`, revenant: v => `${v} dégâts autour de lui`, embuscade: v => `+${p100(v)} de dégâts` }[d.k](d.v));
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
  marius: ['Pile !','Double ou rien !'],
  firmin: ['Venez me chercher.','Le mur tient. Moi aussi.'],
  gustave: ['Plein gaz !','Le premier servi !'],
  agathe: ['Vous avez l’appoint ?','La barrière est baissée.'],
  zelie: ['Ici, c’est noté.','Fin de la carte pour toi !'],
  philippine: ['Laissez-la-moi.','Je n’ai besoin de personne.'],
  gontran: ['C’est une dépense, hélas.','Vous allez me ruiner !'],
  cyprien: ['Tu préfères laquelle ?','Je sais ce que tu vas faire.'],
  mahaut: ['Tu vaux cher, tu sais ?','Contrat rempli.'],
  wilfrid: ['Un pour toi, un pour lui !','Tout le monde est servi !'],
  blandine: ['Tenaille fermée.','Tu regardes du mauvais côté.'],
  emile: ['Un pour tous.','Branchez tout sur moi.'],
  jocaste: ['Celui-là, c’est pour eux.','Je me souviens de tout.'],
  anatole: ['Trop près de l’horizon.','Tu ne sauras pas d’où.'],
  noemie: ['(Elle vous imite.)','À toi. À moi.'],
  ombeline: ['Silence.','Vous n’avez plus la parole.'],
  thibault: ['À mon tour.','Reprenez votre bien.'],
  ysee: ['La mer monte.','Tout finit par redescendre.'],
  constantin: ['Écoutez bien. Je ne répète pas. Si.','Que la montagne réponde !'],
  aliette: ['Je suis toujours là.','Une seule suffit pour tenir.'],
};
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
  paravent: 'abri', taupe: 'brouillage', passerelle: 'abri', aimant: 'grappin', psyche: 'brouillage', ruche: 'reperage', ventouse: 'soin', diapason: 'brouillage', soufflet: 'energie', metronome: 'reperage', huissier: 'energie',
  odile: 'soin', tiburce: 'visee', yelda: 'energie', anselme: 'cadence', ismene: 'energie', sorel: 'precision', maud: 'soin', ruben: 'cadence', nadja: 'visee', celeste: 'precision', ivo: 'visee', hermance: 'energie', brume: 'cadence', zephyrin: 'precision',
  gaspard: 'cadence', octave: 'soin', perle: 'energie', leopold: 'soin', isaure: 'cadence', solene: 'visee',
  fulbert: 'soin', colombe: 'energie', barnabe: 'energie', judith: 'soin', basile: 'energie', mirabelle: 'visee', achille: 'cadence', oriane: 'precision', casimir: 'precision', wanda: 'visee', lazare: 'cadence', sidonie: 'visee',
  vigie_as: 'reperage', soute_as: 'soin', gabier_as: 'grappin', etrave_as: 'brouillage', fanal_as: 'reperage', bourdon_as: 'abri',
  marius: 'energie', firmin: 'soin', gustave: 'cadence', agathe: 'energie', zelie: 'visee', philippine: 'precision', gontran: 'energie', cyprien: 'cadence', mahaut: 'cadence', wilfrid: 'visee', blandine: 'visee', emile: 'soin', jocaste: 'cadence', anatole: 'precision', noemie: 'visee', ombeline: 'precision', thibault: 'soin', ysee: 'soin', constantin: 'cadence', aliette: 'precision',
};
for (const [l, t] of [[MACHINES, RENFORTS], [PILOTS, SOUTIENS]]) l.forEach(c => { const k = ESC[c.id], q = t[k], val = q.val * (1 + .2 * c.r); c.esc = { k, val, name: q.name, text: q.text(val) }; });
// Équipements : chacun change une règle, aucun ne donne un simple bonus. v : force au niveau 1, dite en clair par « force »
const Q = (id, name, r, cost, v, regle, aide, force, text) => ({ id, type: 'equipement', name, r, cost, v, regle, aide, force, text });
const p100e = v => `${Math.round(v * 100)}\u00a0%`, un = v => String(Math.round(v * 10) / 10).replace('.', ',');
const EQUIPS = [
  Q('plaque','Plaque soudée',0,15,170,'Le premier gros coup reçu après chaque arrivée sur le terrain tombe sur la plaque, pas sur la coque. Elle ne sert qu’une fois.','Le premier gros coup est pour elle', v => `Arrête ${Math.round(v)} dégâts`,'Une porte de soute, en gros.'),
  Q('graisse','Graisse de course',0,15,.7,'Quand son blindage s’ouvre, la machine file à toute allure pendant 4 s.','Ouverte, fuyez : elle file', v => `+${p100e(v)} de vitesse`,'Sent très mauvais.'),
  Q('lunette','Lunette d’arpenteur',0,12,0.9,'Sa visée ne retombe presque plus quand la cible sort de la zone ou passe derrière un obstacle.','Cachez-vous sans perdre la visée', v => `Visée perdue ${p100e(Math.min(.95, v))} moins vite`,'Graduée en unités oubliées.'),
  Q('condensateur','Condensateur',1,28,2.6,'Les dégâts subis se changent en points tactiques.','Encaissez pour gagner des points', v => `${un(v)} points par coque entière perdue`,'Bourdonne quand il est content.'),
  Q('double','Double blindage',1,30,0.16,'Une seconde coque par-dessus la première, à chaque arrivée. Tant qu’elle tient, la machine ne s’ouvre pas mais avance 15 % moins vite.','Lourde, puis libérée', v => `Seconde coque de ${p100e(v)}`,'Deux portes de soute.'),
  Q('gyro','Gyroscope de quai',1,17,0.75,'Après une Percée ou une Rupture, sa visée ne repart pas de zéro.','Enchaînez les attaques', v => `Visée gardée à ${p100e(Math.min(.9, v))}`,'Garde le cap même quand vous le perdez.'),
  Q('surpresseur','Surpresseur',2,45,.85,'Plus la machine tire, plus elle tire vite. Après huit secondes de tir sans pause, elle surchauffe et se tait 2,5 s.','Tirez, puis laissez refroidir', v => `Jusqu’à +${p100e(v)} de cadence de tir`,'Interdit par trois règlements.'),
  Q('oeil','Œil d’Orvane',3,40,1,'Vise bien au-delà de sa portée et à travers les obstacles, sans pouvoir y tirer. Une Rupture, elle, peut partir de là.','Lancez une Rupture depuis un abri', v => `Visée à ${p100e(1 + v)} de la portée`,'Regarde parfois ailleurs.'),
  Q('cor','Cor d’appel',0,15,.3,'Appeler un Renfort détourne l’attention : tous ceux qui visaient la machine perdent leur visée. Le Renfort reste aussi plus longtemps.','Un Renfort au bon moment', v => `Renfort présent ${p100e(v)} plus longtemps`,'Trois notes. Tout le quai connaît la troisième.'),
  Q('jonction','Boîte de jonction',1,28,1.4,'Chacune de ses Ruptures donne des points tactiques à ses alliés.','Ses Ruptures chargent l’équipe', v => `${un(v)} point${v < 2 ? '' : 's'} par allié`,'Déjà chargée. Ne demandez pas où.'),
  Q('coin','Coin d’abattage',1,23,6.5,'Sa Percée ne referme pas la cible : un allié peut la percer à son tour.','Percez, puis passez le relais', v => `Ouverte ${un(v)} s de plus`,'Il suffit d’une fissure.'),
  Q('volet','Volet rapide',2,33,26,'Quand son blindage s’ouvre, toucher un obstacle le referme aussitôt.','Ouverte ? Touchez un obstacle', () => 'Fermeture immédiate','Se referme avant qu’on ait fini de regarder.'),
  Q('plomb','Fil à plomb',0,15,.8,'Une cible en posture Éclair n’esquive presque plus ses tirs.','Visez les machines en Éclair', v => `${p100e(Math.min(1, v))} des esquives annulées`,'Ne ment jamais, même en apesanteur.'),
  Q('ressort','Ressort de culasse',0,15,19,'Chaque tir réussi repousse un peu la cible.','Tenez l’adversaire à distance', v => `Recul de ${Math.round(v)} par tir`,'À ne pas démonter sans casque.'),
  Q('turbine','Turbine de course',2,38,.15,'Tant que la machine reste en mouvement, les tirs adverses la manquent plus souvent. À l’arrêt, aucun effet.','Ne vous arrêtez pas', v => `+${p100e(v)} d’esquive en mouvement`,'Gagnée aux cartes, un soir de tempête.'),
  Q('reserve','Cœur de réserve',3,48,0.28,'Une fois par combat, le coup qui devait détruire la machine la laisse debout, avec trois points tactiques.','Une seconde chance, une seule', v => `Repart avec ${p100e(v)} de coque`,'Bat encore. On ignore pour qui.'),
];
// Appuis : un seul appel par combat, disponible à partir d'une cadence d'équipe.
const S = (id, name, r, need, effect, val, dur, desc, text, force) => ({ id, type: 'appui', name, r, need, effect, val, dur, desc, text, force });
// Chaque Appui a sa règle et une seule utilisation. force : ce que montre la fiche, selon le niveau
const SUPPORTS = [
  S('depanneuse','Dépanneuse',0,2,'soin',.33,0,'Répare votre machine la plus abîmée, referme son blindage et efface ce qui la gêne','Arrive toujours en retard, repart toujours en avance.', v => `${Math.round(v * 100)} % de la coque`),
  S('batterie','Chariot de batteries',0,2,'energie',3,0,'Donne beaucoup de points aux machines à l’arrêt, un seul à celles qui bougent','Ne pas renverser.', v => `${v.toFixed(1).replace('.', ',').replace(',0', '')} points à l’arrêt, 1 en mouvement`),
  S('vapeur','Rideau de vapeur',1,2,'nuage',185,9,'Pose un nuage sur votre équipe : on ne peut pas y être visé, sauf une demi-seconde après chaque tir','Une chaudière, une fuite, une idée.'),
  S('filet','Filet de halage',1,3,'filet',150,4,'Tire les machines adverses les unes vers les autres, vide leur visée et les entrave','Conçu pour les conteneurs. Marche aussi sur le reste.'),
  S('blindage','Rempart mobile',1,3,'murs',38,8,'Pose un mur devant chacune de vos machines : il arrête les tirs adverses et laisse passer les vôtres','Quatre plaques et beaucoup de courage.'),
  S('barrage','Tir de barrage',2,3,'barrage',300,0,'Un obus tombe sur chaque machine adverse 1,6 s plus tard : qui bouge l’évite','La batterie du quai 4 répond enfin.', v => `${Math.round(v)} dégâts par obus`),
  S('remorqueur','Remorqueur d’urgence',2,4,'revive',1,0,'Ramène aussitôt vos machines détruites, à côté de la plus solide des vôtres et avec 3 points chacune','Personne ne reste sur la ligne.'),
  S('signal','Grand Signal',3,4,'lock',1,0,'Remplit la visée des machines qui ont une cible','Toutes les cornes de brume, en même temps.'),
  S('projecteurs','Projecteurs du port',0,2,'phares',.1,7,'Plus aucune cachette : vos tirs passent les obstacles, et les disparitions ne marchent plus','Quarante lampes, un seul interrupteur.'),
  S('grue','Grue de démolition',1,2,'boulet',250,3,'Un boulet traverse le terrain de haut en bas, là où l’adversaire est le plus groupé, et assomme ce qu’il touche pendant 2 s','Le boulet s’appelle Simone.', v => `${Math.round(v)} dégâts`),
  S('belier','Bélier de siège',2,2,'open',8,0,'Ouvre le blindage de toutes les machines adverses et remplit vos visées aux deux tiers','Il n’a jamais frappé avant d’entrer.', v => `${Math.round(v)} s`),
  S('dock','Dock-hôpital',3,4,'dock',.035,12,'Pose une zone de réparation au milieu de votre équipe : restez-y pour en profiter','On y entre en pièces, on en sort en marchant.', v => `${(v * 100).toFixed(1).replace('.', ',')} % de la coque par seconde`),
];
// Stratégies des équipages adverses : cartes préférées, et façon de jouer (voir « styleBut » dans engine.js)
const STYLES = {
  embuscade: { name: 'Embuscade', dit: 'Attend à l’abri que vous approchiez.', contre: 'Prenez l’avantage, elle devra sortir.', pilotes: ['firmin', 'gaspard', 'casimir', 'sidonie', 'colombe', 'ivo', 'sorel'], machines: ['cabestan', 'palan', 'taupe', 'fanal', 'fanal_as', 'palan_as', 'bouee', 'semeuse', 'noctuelle'], equips: ['lunette', 'volet', 'oeil', 'plaque'] },
  siege: { part: 0.45, name: 'Siège', dit: 'Tire de loin et recule quand on s’approche.', contre: 'Foncez avec des machines rapides.', pilotes: ['anatole', 'leopold', 'anselme', 'wilfrid', 'wanda', 'philippine', 'solene', 'gontran'], machines: ['palan', 'longuevue', 'soute', 'passerelle', 'bourdon', 'longuevue_as', 'pelle_as', 'soute_as', 'fanal', 'standard', 'cerfvolant', 'echassier', 'bourdon_as'], equips: ['ressort', 'lunette', 'oeil', 'jonction'] },
  meute: { name: 'Meute', dit: 'Les trois machines s’acharnent sur la même cible.', contre: 'Mettez la machine visée à l’abri, frappez avec les autres.', pilotes: ['achille', 'maud', 'wanda', 'blandine', 'nadja', 'mahaut', 'solene'], machines: ['bricole', 'vigie', 'crecelle', 'grandecrecelle', 'faucheuse', 'comete', 'crecelle_as', 'vigie_as', 'bricole_as', 'ruche', 'gabier'], equips: ['coin', 'cor', 'plomb', 'surpresseur'] },
  pillards: { name: 'Pillards', dit: 'Volent vos points et gardent les leurs pour de grosses Ruptures.', contre: 'Dépensez vos points sans attendre.', pilotes: ['perle', 'ombeline', 'agathe', 'zelie', 'basile', 'gontran', 'constantin'], machines: ['noctuelle', 'scaphandre', 'echassier', 'brise', 'braisier', 'soufflet', 'noctuelle_as', 'braisier_as', 'vieillereine', 'musaraigne', 'huissier'], equips: ['condensateur', 'gyro', 'jonction', 'reserve'] },
  abordage: { part: 0.45, name: 'Abordage', dit: 'Se jette sur vous dès le départ.', contre: 'Reculez en tirant, gardez vos Soutiens.', pilotes: ['isaure', 'fulbert', 'gustave', 'marius', 'lazare', 'zephyrin', 'nadja'], machines: ['chalumeau', 'rabot', 'musaraigne', 'gabier', 'etrave', 'etrave_as', 'gabier_as', 'musaraigne_as', 'braisier', 'ventouse', 'taupe'], equips: ['turbine', 'surpresseur', 'plaque', 'graisse', 'double'] },
  cordon: { part: 0.35, name: 'Cordon', dit: 'Avance groupée et protège ses blessés.', contre: 'Visez le protecteur, ou frappez toute la zone.', pilotes: ['odile', 'yelda', 'judith', 'ruben', 'octave', 'brume', 'emile', 'leopold'], machines: ['cabestan', 'paravent', 'semeuse', 'etambot', 'etambot_as', 'cabestan_as', 'vieillereine_as', 'alambic', 'horloge', 'psyche', 'pilon'], equips: ['double', 'condensateur', 'plaque', 'reserve'] },
};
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
// Règle de chaque lieu : elle touche les deux équipes, et s'annonce toujours avant de frapper (« stepLieu » dans engine.js)
const LIEUX = {
  quai: { name: 'Grue au travail', text: 'La grue pose des conteneurs en plein combat. Un cercle rouge marque l’endroit avant l’arrivée.' },
  noeud: { name: 'Coupures de courant', text: 'Toutes les 24 s, le courant saute pendant 6 s : toutes les portées raccourcissent d’un tiers.' },
  fosse: { name: 'Presse', text: 'La presse s’abat sur un cercle marqué au sol. Sortez-en, ou attirez-y quelqu’un.' },
  anneau: { name: 'Débris à la dérive', text: 'Deux débris traversent le terrain. Ils arrêtent les tirs : avancez à leur abri.' },
  glace: { name: 'Glace fragile', text: 'La glace cède sous une machine restée 6 s au même endroit.' },
  serre: { name: 'Hautes herbes', text: 'Une machine dans les plantes ne peut pas être visée. Si elle tire, les plantes sont fauchées et repoussent en 12 s.' },
};
const COST_LIMIT = 1000, AID_LIMIT = 1800, AID_SLOTS = 3, PULL_COST = 100, PULL10_COST = 900, MAX_LEVEL = 5;
if (typeof module !== 'undefined') module.exports = { LIEUX, STYLES, CAPS, DONS, DON_FORT, DON_CADENCE, donText, SIGNE, CRIS, VERSION, MODELES, ESC_NEED, BOOSTS, AID_LIMIT, AID_SLOTS, RARITIES, WEAPONS, TERRAINS, MACHINES, PILOTS, EQUIPS, SUPPORTS, CARDS, BY_ID, MAPS, COST_LIMIT, PULL_COST, PULL10_COST, MAX_LEVEL };
