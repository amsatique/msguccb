'use strict';
// Moteur de combat : pas fixe, graine fixe, aucune dépendance à l'affichage.
(function (root) {
  const D = typeof module !== 'undefined' ? require('./data.js') : { STYLES, WEAPONS, BY_ID, MAPS, MACHINES, PILOTS, EQUIPS, COST_LIMIT, AID_LIMIT, DON_FORT, DON_CADENCE, BOOSTS, ESC_NEED, AID_SLOTS };
  const W = 1200, H = 640, DT = 1 / 30, TIME = 180, GAUGE = 1500, RESPAWN = 7, WIND = 1.4, OPEN = 9, TP_MAX = 10, TP_START = 2, TP_LEVEL = 2, STR_TP = 1, IMPACT = 2.3, AID_TIME = 9, AID_CD = 40, AID_POWER = 0.55, LEASH = 170, STR_CD = 20, R = 24, GARDE = 190, SOUFFLE = 200, BROUILLE = 230, SAUVE = 300, BORD = 175, ABRI = 95, ECLATS = 100, CREDIT = 3;
  // Chacune bat la suivante, la dernière bat la première ; en face-à-face diagonal, aucune n'a l'avantage.
  // Assaut touche mieux, Éclair esquive, Fracas frappe fort et peut faire un coup critique mais ralentit, Garde encaisse.
  const STANCES = ['Assaut', 'Éclair', 'Fracas', 'Garde'], AIM = 0.12, DODGE = 0.17, CRUSH = 1.13, CRIT = 0.12, SLOW = 0.78, GUARD = 0.78;
  // Une Percée réussie affaiblit la cible quelques secondes, selon l'arme
  const BREAK = { rivet: ['aim', 0.15, 'imprécise'], harpon: ['speed', 0.35, 'entravée'], torche: ['armor', 0.18, 'fissurée'], mortier: ['lock', 0.45, 'sonnée'] }, BREAK_TIME = 8, BOOST_TIME = 10;
  // Pilotage automatique : il progresse à l'usage (niveaux 1 à 10) et suit la tactique choisie
  const TACTICS = ['Attaque', 'Équilibre', 'Prudence'], MISFIT = 0.8, autoLevel = n => Math.min(10, 1 + Math.floor(Math.sqrt(n))), autoSkill = lv => 0.5 + 0.045 * (lv - 1);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const norm = a => Math.atan2(Math.sin(a), Math.cos(a));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function rng(seed) { let t = seed >>> 0; return () => { t = (t + 0x6D2B79F5) | 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }
  const slotCost = s => s.reduce((n, id) => n + (id ? D.BY_ID[id].cost : 0), 0);
  const deckCost = d => d.reduce((n, s) => n + slotCost(s), 0);
  function deckError(deck) {
    const ids = deck.flat().filter(Boolean);
    if (deck.length !== 3 || deck.some(s => !s[0] || !s[1])) return 'Chaque unité a besoin d’une machine et d’un pilote.';
    if (new Set(ids).size !== ids.length) return 'Une carte ne peut servir qu’une fois.';
    if (deckCost(deck) > D.COST_LIMIT) return `Coût trop élevé : ${deckCost(deck)} sur ${D.COST_LIMIT}.`;
    return null;
  }
  // Escorte : par machine, un Renfort (carte machine) et un Soutien (carte pilote), avec leur propre budget
  const aidCost = a => a.flat(2).reduce((n, id) => n + (id ? D.BY_ID[id].cost : 0), 0);
  function aidError(deck, aid) {
    const ids = [...deck.flat(), ...aid.flat(2)].filter(Boolean);
    if (new Set(ids).size !== ids.length) return 'Une carte ne peut servir qu’une fois, escorte comprise.';
    if (aidCost(aid) > D.AID_LIMIT) return `Escorte trop chère : ${aidCost(aid)} sur ${D.AID_LIMIT}.`;
    return null;
  }
  function makeUnit(slot, team, i, levels, terrain) {
    const [m, p, e] = slot.map(id => D.BY_ID[id]);
    const lv = id => 1 + 0.03 * ((levels[id] || 1) - 1);
    const stance = Math.max(0, m.modes.findIndex(v => v > 0)), w = D.WEAPONS[m.arms[stance]], fit = m.terrain === terrain;
    const hp = Math.round(m.hp * 1.9 * lv(m.id));
    return { team, i, m, p, e, w, fit, cost: slotCost(slot), maxhp: hp, hp,
      speed: m.speed * (fit ? 1 : 0.85), turn: m.turn,
      power: m.power * lv(m.id) * (m.duo === p.id ? 1.08 : 1), rmod: 1, eq: e ? e.id : null, eqV: e ? e.v * lv(e.id) : 0, eqT: 0, eqC: 0, bouc: 0, sauf: false, theme: null,
      aim: p.aim - (fit ? 0 : 0.06), dodge: p.dodge, armor: 1, lockRate: (m.duo === p.id ? 1.1 : 1) / 4.2, duo: m.duo === p.id,
      tpRate: 1, burst: m.burst * lv(m.id),
      don: p.don.k, donV: p.don.v * lv(p.id), donT: 0, donC: 0, donE: null, visites: [], tu: false, marque: 0, uni: 0, brouille: 0, mur: false, cache: 0, capT: 0, capD: 0, pas: [], pasT: 0, dard: 0, scan: 0, nuit: 0, sonne: 0, du: 0,
      ctrl: 1, pref: -1, stance, stanceCd: 0, brk: null, brkT: 0, bst: null, bstT: 0, windOp: 0, esc: null, cool: 0.5, lock: 0, lockOn: null, open: 0, seuil: 1, tro: null, tros: [], strs: [], post: false, cd: 0, tal: false, tp: TP_START, wind: 0, windOn: null, dead: 0, target: null, think: 0, kills: 0, bil: { pris: 0, morts: 0, don: {}, cap: {}, eq: {}, aid: {} } };
  }
  function place(u) {
    u.x = u.tx = u.team ? W - 90 : 90; u.y = u.ty = u.solo ? H / 2 : 150 + u.i * 170; u.a = u.ta = u.team ? Math.PI : 0;
    u.eqT = u.eqC = 0; u.bouc = u.eq === 'double' ? u.eqV * u.maxhp * (u.boss ? 0.35 : 1) : 0; if (u.eq === 'plaque') u.eqC = 1; // équipement remis en état
  }
  // Bonus d'équipe : trois machines qui vont ensemble. Renvoie les bonus actifs, pour le combat et pour le hangar
  const ACCORDS = [
    ['Arsenal complet', 'Trois armes différentes', '+6 % de visée', l => new Set(l.map(q => q.m.weapon)).size === 3, u => { u.lockRate *= 1.06; }],
    ['Batterie', 'Trois fois la même arme', '+7 % de dégâts', l => new Set(l.map(q => q.m.weapon)).size === 1, u => { u.power *= 1.07; }],
    ['Terrain d’élection', 'Trois machines du même terrain', '+7 % de vitesse', l => new Set(l.map(q => q.m.terrain)).size === 1, u => { u.speed *= 1.07; }],
    ['Vieux complices', 'Deux duos ou plus', '+8 % de points tactiques', l => l.filter(q => q.p && q.m.duo === q.p.id).length > 1, u => { u.tpRate *= 1.08; }],
    ['Débrouille', 'Équipe à 850 ou moins', '+8 % de coque', l => l.reduce((n, q) => n + q.m.cost + (q.p?.cost || 0) + (q.e?.cost || 0), 0) <= 850, u => { u.hp = u.maxhp = Math.round(u.maxhp * 1.08); }],
  ];
  const accords = d => { const l = d.map(q => ({ m: D.BY_ID[q[0]], p: D.BY_ID[q[1]], e: D.BY_ID[q[2]] })); return l.length === 3 && l.every(q => q.m) ? ACCORDS.filter(a => a[3](l)) : []; };
  // Objectifs : zone à tenir, convoi à escorter, ravitaillement à ramasser. Placés loin des obstacles
  const BUTS = { zone: 32, convoi: 1, ravit: 6 }, libre = (s, x, y, r) => s.obs.every(o => Math.hypot(o.x - x, o.y - y) > o.r + r);
  function objectif(s) {
    const k = s.goal; if (!BUTS[k]) return null; const o = { k, need: BUTS[k], p: [0, 0], r: 115, x: W / 2, y: H / 2, who: -1, l: [], next: 2 };
    if (k === 'zone') { let best = 1e9; for (let x = 420; x <= 780; x += 20) for (let y = 160; y <= 480; y += 20) { const d = Math.hypot((x - 600) * 4, y - 320); if (d < best && libre(s, x, y, 34)) { best = d; o.x = x; o.y = y; } } }
    if (k === 'convoi') { let best = -1; for (let y = 110; y <= 530; y += 10) { const m = Math.min(90, ...s.obs.map(q => Math.abs(q.y - y) - q.r)) - Math.abs(y - 320) * .05; if (m > best) { best = m; o.y = y; } } o.x = 110; o.r = 135; }
    return o;
  }
  function stepBut(s) {
    const o = s.obj; if (!o) return; const live = s.units.filter(u => !u.dead), dans = t => live.filter(u => u.team === t && dist(u, o) < o.r).length;
    if (o.k === 'ravit') {
      if ((o.next -= DT) <= 0 && o.l.length < 2) { o.next = 7; for (let i = 0; i < 40; i++) { const x = 300 + s.rand() * 600, y = 90 + s.rand() * 460; if (libre(s, x, y, 40) && live.every(u => Math.hypot(u.x - x, u.y - y) > 110)) { o.l.push({ x, y, id: o.n = (o.n || 0) + 1 }); s.fx.push({ k: 'largage', x, y, id: o.n }); break; } } }
      o.l = o.l.filter(q => { const u = live.find(u => dist(u, q) < 48); if (!u) return true; o.p[u.team]++; addTp(u, 2); u.hp = Math.min(u.maxhp, u.hp + u.maxhp * .12); s.fx.push({ k: 'ravit', u, x: q.x, y: q.y, id: q.id, n: o.p[u.team] }); return false; });
    } else {
      const a = dans(0), b = dans(1), who = a > b ? 0 : b > a ? 1 : a ? 2 : -1; if (who !== o.who) { o.who = who; s.fx.push({ k: 'zone', who }); }
      if (o.k === 'zone') { if (who === 0 || who === 1) o.p[who] += DT; } else { if (who === 0) o.x += 62 * (1 + .25 * (a - b - 1)) * DT; else if (who === 1) o.x = Math.max(110, o.x - 6 * DT); o.p[0] = (o.x - 110) / 980; }
    }
    if (o.p[0] >= o.need) s.over = 0; else if (o.p[1] >= o.need) s.over = 1;
  }
  // Où une machine pilotée par l'IA doit aller pour l'objectif : deux sur trois s'en occupent, la troisième se bat librement
  function poste(s, u) {
    const o = s.obj; if (!o || u.boss) return null;
    if (o.k === 'ravit') { const q = [...o.l].sort((a, b) => dist(u, a) - dist(u, b))[0]; return q && s.units.every(a => a === u || a.dead || a.team !== u.team || dist(a, q) >= dist(u, q)) ? q : null; }
    const t = s.units.filter(a => a.team === u.team && !a.dead).sort((a, b) => dist(a, o) - dist(b, o)); if (t.indexOf(u) > (o.who === 1 - u.team ? 2 : 1)) return null; const a = u.i * 2.1 + u.team; return { x: o.x + Math.cos(a) * o.r * .55, y: o.y + Math.sin(a) * o.r * .55 };
  }
  // Entraînement : la cible se tient au milieu du terrain, une autre ligne pour chacune
  function cible(s, u) { u.x = u.tx = W * .5; u.y = u.ty = u.solo ? 226 : 150 + u.i * 170; }
  function create({ decks, levels = [{}, {}], map = 0, seed = 1, skill = [1, 1], time = TIME, gauge = [GAUGE, GAUGE], goal = 'gauge', boost = null, supports = [[], []], aids = [[], []], theme = null, pilot = 1, drill = false, human = false, obs = null, tp = null, dur = null, essai = null, style = null, lieu = false }) {
    const mp = D.MAPS[map];
    const s = { t: 0, time, map: mp, obs: (drill ? [] : obs || mp.obs).map(([x, y, r]) => ({ x, y, r })), rand: rng(seed), skill, goal, pilot, drill, human, essai, style: [null, style], duel: null, tactic: 1, max: [...gauge], gauge: [...gauge], losses: [0, 0], autoSup: [false, true], status: [{}, {}], sup: supports.map((l, t) => l.filter(Boolean).map(id => ({ c: D.BY_ID[id], lv: 1 + 0.03 * ((levels[t][id] || 1) - 1), used: false }))), xp: [0, 0], lvl: [1, 1], units: [], aids: [], sol: [], echos: [], appui: [{ d: 0, k: 0 }, { d: 0, k: 0 }], tally: { first: -1, op: 0, one: 0, percee: 0 }, count: { percee: 0, rupture: 0, renfort: 0, parade: 0 }, fx: [], over: null };
    decks.forEach((d, team) => d.forEach((slot, i) => { const u = makeUnit(slot, team, i, levels[team], mp.terrain); u.solo = d.length === 1; if (tp) u.tp += tp[team] - TP_START; if (team === 1 && boost) { u.hp = u.maxhp = Math.round(u.maxhp * boost.hp); u.power *= boost.power; u.boss = true; if (u.don !== 'balle') u.donV /= 2; u.taille = boost.taille || 1.45; } if (team === 1 && dur) { u.hp = u.maxhp = Math.round(u.maxhp * dur.hp); u.power *= dur.power; } place(u); s.units.push(u);
      // Jusqu'à trois Renforts et trois Soutiens, appelés dans l'ordre du hangar
      const [ts, ps] = (aids[team][i] || []).map(v => [].concat(v ?? []).filter(Boolean));
      (ts || []).forEach((t, k) => { const a = makeUnit([t, slot[1], null], team, i, levels[team], mp.terrain); Object.assign(a, { aid: true, don: null, i: 10 + i + 3 * k, owner: u, dead: 1, left: 0, power: a.power * AID_POWER }); place(a); u.tros.push(a); s.aids.push(a); });
      u.tro = u.tros[0] || null;
      (ps || []).forEach(p => { const c = D.BY_ID[p], l = 1 + 0.03 * ((levels[team][p] || 1) - 1); u.strs.push({ c, cd: 0, off: (0.16 + 0.05 * c.r) * l, def: Math.min(0.75, (0.4 + 0.07 * c.r) * l) }); });
      if (theme) for (const a of [u, ...u.tros]) a.theme = theme;
    }));
    decks.forEach((d, team) => accords(d).forEach(a => s.units.forEach(u => { if (u.team === team && !u.boss) a[4](u); })));
    // Entraînement libre : cadence choisie, cibles sans don tant qu'elles ne ripostent pas
    if (essai) { while (s.lvl[0] < essai.cadence) gain(s, 0, 500 * s.lvl[0]); for (const u of s.units) if (u.team && essai.cible !== 'riposte') { u.don = null; cible(s, u); } }
    s.obj = drill || essai ? null : objectif(s); s.lieu = lieu && !drill && !essai ? mp.theme : null; poseLieu(s); return s;
  }
  // Projecteurs du port : pour cette équipe, plus d'obstacle ni de disparition (sauf sous terre)
  const invisible = (s, u, e) => e.cache > 0 && (enCap(e, 'terrier') || !(s.status[u.team]?.phares > 0));
  function blocked(s, a, b) {
    if (s.status[a.team]?.phares > 0) return false;
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1;
    return s.obs.some(o => { if (o.pour === a.team && a.team !== undefined) return false; const k = clamp(((o.x - a.x) * dx + (o.y - a.y) * dy) / l2, 0, 1); return Math.hypot(a.x + k * dx - o.x, a.y + k * dy - o.y) < o.r - 3; });
  }
  // Dons des pilotes. donT : attente avant de resservir ; donC : charge (secondes passées à remplir la condition) ou effet en cours
  const CHARGE = { affut: 1.5, embuscade: 2.5 }, pret = (u, k) => u.don === k && u.donC >= CHARGE[k];
  const dosTourne = (u, e) => Math.abs(norm(Math.atan2(u.y - e.y, u.x - e.x) - e.a));
  const enCap = (u, k) => u.capD > 0 && u.m.cap.k === k;
  // Vingt pilotes de la version 51 : ce que leur règle change aux dégâts infligés, puis subis
  const DEPART = 25, haute = s => Math.floor(s.t / 8) % 2 === 0, tombes = (s, u) => { const l = s.units.filter(a => a.team === u.team && a !== u); return l.length ? l.filter(a => a.dead).length / l.length : 0; };
  const donPlus = { solitaire: u => (u.donC ? u.donV : 0), depart: u => (u.donC < DEPART ? u.donV : 0), cameleon: (u, e) => (affinity(u.stance, e.stance) > 1 ? u.donV : 0), croise: u => (u.donC ? u.donV : 0), venge: u => (u.donT > 0 ? u.donV : 0), horizon: (u, e) => { const d = dist(u, e); return d < 150 ? -0.15 : u.donV * clamp((d - 150) / 200, 0, 1); }, maree: u => (u.donC ? u.donV : 0), dernier: u => u.donV * u.donC };
  const donMoins = { adosse: e => (e.donC ? e.donV : 0), coussin: e => e.donV * e.tp, maree: e => (e.donC ? 0 : e.donV), dernier: e => 0.4 * e.donC };
  const donMult = (u, e) => (donPlus[u.don] ? 1 + donPlus[u.don](u, e) : 1) * (e.scan > 0 ? 1 + e.scanV : 1) * (e.marque && u.don !== 'pointeur' ? 1 + e.marque : 1) * (u.don === 'dos' ? (dosTourne(u, e) > 1.9 ? 1 + u.donV : dosTourne(u, e) < 1.05 ? 0.9 : 1) : u.don === 'elan' ? 1 + u.donV * u.donC : u.don === 'abordage' ? (dist(u, e) < BORD ? 1 + u.donV : 0.92) : u.don === 'acharne' ? (u.donE === e ? 1 + u.donV * u.donC : 1) : u.don === 'ricochet' ? (u.mur ? 1 + u.donV : 1) : pret(u, 'affut') ? 1 + u.donV : u.don === 'embuscade' && u.donT > 0 ? 1 + u.donV : 1);
  // Points misés par « Tapis » : tout ce qui reste une fois la manœuvre et les Soutiens payés
  const mise = (u, op, n) => (u.don === 'tapis' && !op.boost ? Math.max(0, Math.floor(u.tp - op.tp - n * STR_TP)) : 0);
  const reachAt = (u, i) => D.WEAPONS[u.m.arms[i]].range * u.rmod * u.m.modes[i], reach = u => reachAt(u, u.stance) * (u.post ? 1.15 : 1) * (pret(u, 'affut') ? 1.22 : 1) * (u.nuit > 0 ? 1 - u.nuitV : 1);
  // Puissance de l'arme en main : arme favorite du pilote, arme de la saison
  const might = u => u.power * (u.p.fav === u.w.id ? 1.12 : 1) * (u.theme && u.theme.weapon === u.w.id ? 1 + u.theme.val : 1);
  const broken = (u, k) => (u.brkT > 0 && u.brk[0] === k ? u.brk[1] : 0);
  // Compétences d'escorte : celle du Renfort présent, celle du Soutien qui intervient
  const aidSkill = (u, k) => (u.tro && !u.tro.dead && u.tro.esc && u.tro.esc.k === k ? u.tro.esc.val : 0);
  const addTp = (u, v) => { if (u.tu) return 0; const a = u.tp; u.tp = Math.min(TP_MAX, u.tp + v); return u.tp - a; };
  // Bilan de fin de combat : ce que chaque don, capacité ou Renfort a apporté. Ne change rien au combat.
  // d : dégâts ajoutés, ev : évités, pv : coque rendue, tp : points gagnés, ot : points retirés, s : secondes d'effet, n : fois
  const note = (u, src, k, v = 1) => { const l = u.bil[src]; l[k] = (l[k] || 0) + v; };
  const rend = (a, v, u, src) => { const h = a.hp; a.hp = Math.min(a.maxhp, a.hp + v); note(u, src, 'pv', a.hp - h); };
  // Part d'un coup due à chacun : ce qu'il aurait perdu sans ce multiplicateur. x : multiplicateurs propres à ce coup
  const APPUI = [], DU = { cap: 'cap', reflet: 'cap', don: 'don', souffle: 'don' };
  function parts(u, e, x = 1) {
    const scan = e.scan > 0 ? 1 + e.scanV : 1, vu = e.marque && u.don !== 'pointeur' ? 1 + e.marque : 1, m = donMult(u, e) / scan / vu * x, l = u.aid ? [[u.owner, 'aid', 1]] : [];
    if (Math.abs(m - 1) > 1e-9) l.push([u, 'don', 1 - 1 / m]); if (scan > 1) l.push([e.scanU, 'cap', 1 - 1 / scan]); if (vu > 1) l.push([e.marqueU, 'don', 1 - 1 / vu]); return l;
  }
  // Soutiens disponibles : reposés, et payables avec les points restants une fois `left` réservés
  const readyStr = (u, left = 0) => (u.dead || u.tu || u.tp - left < STR_TP ? [] : u.strs.filter(q => q.cd <= 0));
  const strAcc = (s, u, q) => (q && s.lvl[u.team] >= D.ESC_NEED && q.c.esc.k === 'precision' ? q.c.esc.val : 0);
  function strSkill(s, u, q) {
    if (s.lvl[u.team] < D.ESC_NEED) return; const { k, val, name } = q.c.esc;
    if (k === 'soin') u.hp = Math.min(u.maxhp, u.hp + (u.boss ? 0.35 : 1) * val * u.maxhp); else if (k === 'energie') addTp(u, val);
    else if (k === 'visee') u.lock = u.lockOn ? Math.min(1, u.lock + val) : 0; else if (k === 'cadence') gain(s, u.team, val);
    s.fx.push({ k: 'esc', u, text: name });
  }
  const boosted = (u, k) => (u.bstT > 0 && u.bst === k ? D.BOOSTS[k].val : 0), elude = e => e.dodge + (boosted(e, 'speed') ? 0.08 : 0) + (enCap(e, 'vol') ? e.m.cap.v : 0) + (e.eq === 'turbine' && e.eqC > 0.6 ? e.eqV : 0);
  const sure = u => u.aim + (boosted(u, 'lock') ? 0.06 : 0) + (u.stance === 0 ? AIM : 0) - broken(u, 'aim');
  function inZone(s, u, e) {
    const d = dist(u, e); if (d > reach(u) + R * 0.5) return false; if (enCap(u, 'tournante')) return u.w.arc || u.don === 'ricochet' || !blocked(s, u, e);
    const da = norm(Math.atan2(e.y - u.y, e.x - u.x) - u.a);
    if (u.w.shape === 'lane') { if (Math.abs(da) > 1.4 || Math.abs(Math.sin(da) * d) > u.w.width + R * 0.4) return false; }
    else if (Math.abs(da) > u.w.half) return false;
    return u.w.arc || u.don === 'ricochet' || !blocked(s, u, e);
  }
  const foes = (s, u) => s.units.filter(e => e.team !== u.team && !e.dead);
  const nearest = (s, u) => foes(s, u).sort((a, b) => dist(u, a) - dist(u, b))[0];
  const affinity = (a, b) => ((a + 1) % 4 === b ? 1.3 : (b + 1) % 4 === a ? 0.77 : 1);
  function dmgMult(u, e) {
    return might(u) * affinity(u.stance, e.stance) * e.armor * (u.stance === 2 ? CRUSH : 1) * (e.stance === 3 ? GUARD : 1) * (1 + broken(e, 'armor')) * (1 + boosted(u, 'power')) * (1 - boosted(e, 'armor')) * donMult(u, e);
  }
  // Visée remplie : Rupture plus précise. off et def : Soutiens engagés par l'attaquant et par le défenseur
  function estimate(s, u, e = u.lockOn, i = 0, off = [], def = []) {
    if (!e) return null; const op = u.m.ops[i], lock = s.duel && s.duel.u === u ? s.duel.lock : u.lock, sum = (l, f) => l.reduce((n, q) => n + f(q), 0), plus = s.duel && s.duel.u === u ? s.duel.mise : mise(u, op, off.length);
    const allies = s.units.filter(a => a.team === u.team && a !== u && !a.dead && inZone(s, a, e)).length;
    return { dmg: Math.round(u.burst * IMPACT * force(u, op) * (1 + plus * (u.don === 'tapis' ? u.donV : 0)) * (u.don === 'contre' && (u.donC || s.duel?.contre) ? 1 + u.donV : 1) * dmgMult(u, e) / might(u) * (1 + 0.2 * allies) * (1 + sum(off, q => q.off)) * def.reduce((n, q) => n * (1 - q.def), 1)),
      acc: clamp(0.70 + op.acc + 0.16 * lock + sum(off, q => q.off * 0.2 + strAcc(s, u, q)) - sum(def, q => 0.05 + strAcc(s, e, q)) + sure(u) - elude(e) + 0.05 * allies, 0.2, 0.99), allies };
  }
  // Percée : la cible doit être ouverte et la visée pleine. Rupture : payée en points tactiques, dès que la cible est accrochée.
  // Une Majeure demande un pilote qui préfère l'arme de la machine, ou celui de son duo ; sinon elle perd 20 %
  const suited = (m, p) => p.fav === m.weapon || m.duo === p.id, force = (u, op) => op.x * (op.x > 1 && !suited(u.m, u.p) ? MISFIT : 1);
  const canStrike = u => !u.dead && !u.wind && u.lock >= 1 && !!u.lockOn && !u.lockOn.dead && u.lockOn.open > 0;
  // Manœuvre i : frappe (il faut une cible accrochée) ou réglage (immédiat, sans cible)
  // Rupture à crédit (« Hors tolérance ») : jusqu'à trois points manquants, tant que la coque peut les payer
  const credit = (u, op) => (u.don === 'contre' && u.donC && !op.boost ? op.tp : u.don === 'dette' && !op.boost && u.hp > u.maxhp * (CREDIT * u.donV + 0.05) ? CREDIT : 0);
  function canOp(s, u, i) {
    const op = u.m.ops[i]; if (!op || u.dead || s.duel || s.lvl[u.team] < op.need || u.tp + credit(u, op) < op.tp) return false;
    return op.boost ? u.bstT <= 0 : u.lock >= 0.3 && !!u.lockOn && !u.lockOn.dead;
  }
  // Une machine s'ouvre à chaque quart de coque perdu : la visée adverse repart de bas, il lui reste quelques secondes pour se cacher
  function expose(s, e) {
    const pas = e.boss ? 0.125 : 0.25, n = Math.ceil(e.hp / e.maxhp / pas) * pas; if (n >= e.seuil) return;
    e.seuil = n; e.open = OPEN; if (e.eq === 'graisse') { e.eqT = 4; note(e, 'eq', 'n'); s.fx.push({ k: 'esc', u: e, text: 'Glisse' }); } if (e.don === 'fumee' && e.donT <= 0) { e.donT = 14; e.cache = e.donV; note(e, 'don', 'n'); s.fx.push({ k: 'don', u: e, fort: true }); for (const u of s.units) if (u.lockOn === e) { u.lock = 0; u.lockOn = u.target = null; } } for (const u of s.units) if (u.lockOn === e) u.lock = Math.min(u.lock, 0.35); s.fx.push({ k: 'open', u: e });
  }
  // Coup qui n'aurait pas pu partir sans « Ricochet »
  const mur = (s, u, e) => (u.don === 'ricochet' && !u.w.arc && blocked(s, u, e) ? Infinity : 1);
  // « Gyroscope de quai » : ce qui reste de la visée après une attaque
  const garde = u => { if (u.eq !== 'gyro') return 0; note(u, 'eq', 'n'); return Math.min(0.9, u.eqV); };
  function strike(s, u) {
    if (s.duel || !canStrike(u)) return false;
    const e = u.lockOn; u.lock = garde(u); e.open = 0; if (!u.team) s.count.percee++;
    if (invisible(s, u, e) || dist(u, e) > reach(u) * 1.15 || (!u.w.arc && u.don !== 'ricochet' && blocked(s, u, e))) { s.fx.push({ k: 'evade', u, e }); return true; }
    const dmg = s.rand() < clamp(0.95 + sure(u) - elude(e), 0.5, 0.99) ? u.burst * 0.5 * dmgMult(u, e) / might(u) : 0;
    if (dmg) { e.brk = BREAK[u.w.id]; e.brkT = BREAK_TIME; if (u.don === 'vol') { const v = Math.min(u.donV, e.tp); e.tp -= v; note(u, 'don', 'tp', addTp(u, v)); s.fx.push({ k: 'don', u, fort: true }); } }
    s.fx.push({ k: 'percee', u, e, dmg: Math.round(dmg) }); if (dmg) { if (!u.team) s.tally.percee++; hurt(s, u, e, dmg, undefined, parts(u, e, mur(s, u, e))); gain(s, u.team, dmg * 1.5); if (u.eq === 'coin' && !e.dead) { e.open = Math.max(e.open, u.eqV); note(u, 'eq', 'n'); s.fx.push({ k: 'esc', u: e, text: 'Coincée' }); } } return true;
  }
  // Soutiens payables parmi ceux demandés, en gardant `left` points
  const pay = (u, list, left = 0) => { const ok = readyStr(u, left); return list.filter(q => ok.includes(q)).slice(0, Math.floor(u.tp - left)); };
  const engage = (s, u, list) => list.forEach(q => { u.tp -= STR_TP; q.cd = STR_CD; strSkill(s, u, q); });
  // Rupture : le combat se fige, l'attaquant engage ses Soutiens, puis le défenseur les siens, puis le coup part
  function rupture(s, u, i = 0, off = []) {
    if (!canOp(s, u, i)) return false; const op = u.m.ops[i];
    if (op.boost) { u.tp -= op.tp; u.bst = op.boost; u.bstT = BOOST_TIME; s.fx.push({ k: 'boost', u, op }); return true; }
    const e = u.lockOn, contre = u.don === 'contre' && u.donC > 0, l = pay(u, off, contre ? 0 : op.tp); if (!contre) u.tp -= op.tp; else { u.donC = 0; note(u, 'don', 'tp', op.tp); s.fx.push({ k: 'don', u, fort: true }); } peage(s, u); const dette = u.tp < 0; if (dette) { u.hp = Math.max(1, u.hp + u.tp * u.donV * u.maxhp * (u.boss ? 0.35 : 1)); u.tp = 0; s.fx.push({ k: 'don', u, fort: true }); } s.duel = { u, e, i, op, off: l, def: [], lock: u.lock, wait: false, mise: 0, contre, dette }; u.lock = garde(u); if (u.eq === 'jonction') s.units.forEach(a => { if (a.team === u.team && a !== u && !a.dead) { note(u, 'eq', 'tp', addTp(a, u.eqV)); s.fx.push({ k: 'esc', u: a, text: 'Jonction' }); } }); engage(s, u, l);
    const m = u.don === 'tapis' ? Math.floor(u.tp) : 0; if (m) { s.duel.mise = m; u.tp -= m; s.fx.push({ k: 'esc', u, text: `Tapis : ${m} point${m > 1 ? 's' : ''}` }); }
    if (!u.team) s.count.rupture++;
    if (s.human && !e.team && e.ctrl !== 2 && readyStr(e).length) { s.duel.wait = true; return true; }
    defend(s, choice(s, e, estimate(s, u, e, i, l))); return true;
  }
  // Réponse du défenseur, puis départ du coup
  function defend(s, def = []) {
    const d = s.duel; if (!d || d.u.wind) return false; d.def = pay(d.e, def); d.wait = false; engage(s, d.e, d.def); if (d.def.length && !d.e.team) s.count.parade++;
    d.u.wind = WIND; d.u.windOn = d.e; s.fx.push({ k: 'wind', u: d.u, e: d.e, op: d.op, off: d.off.map(q => q.c), def: d.def.map(q => q.c) }); return true;
  }
  // Défense automatique : un Soutien si le coup est lourd, un second s'il reste mortel
  function choice(s, e, est) {
    const out = [], sk = s.skill[e.team]; let dmg = est.dmg * est.acc;
    for (const q of readyStr(e).sort((a, b) => b.def - a.def)) if (dmg > e.maxhp * (out.length ? 1 : 0.12) || dmg > e.hp) { if (s.rand() < 0.15 + sk * 0.75) { out.push(q); dmg *= 1 - q.def; } }
    return out;
  }
  // Capacités des machines d'as (CAPS dans data.js) : payées en points, puis en recharge
  const capCible = (s, u) => (u.lockOn && !u.lockOn.dead ? u.lockOn : nearest(s, u)), AVEC_CIBLE = { piege: 520, saut: 460, obus: 520, grappin: 380, facture: 480 };
  function canCap(s, u) {
    const c = u.m.cap; if (!c || u.dead || u.tu || u.aid || s.duel || s.over !== null || u.capT > 0 || u.capD > 0 || u.tp < c.tp || u.sonne > 0) return false;
    if (AVEC_CIBLE[c.k]) { const e = capCible(s, u); return !!e && dist(u, e) < AVEC_CIBLE[c.k]; }
    if (c.k === 'souffle' && u.hp < u.maxhp * (c.v + 0.08)) return false; if (c.k === 'retour' && u.pas.length < 2) return false;
    return !['relais', 'souffle'].includes(c.k) || s.units.some(a => a.team === u.team && a !== u && !a.dead);
  }
  // Déplacement immédiat, hors des obstacles et du bord
  function jette(s, u, x, y, suit) { for (const o of s.obs) { const l = Math.hypot(x - o.x, y - o.y) || 1, m = o.r + R + 2; if (l < m) { x = o.x + (x - o.x) / l * m; y = o.y + (y - o.y) / l * m; } } u.x = clamp(x, R, W - R); u.y = clamp(y, R, H - R); if (suit) { u.tx = u.x; u.ty = u.y; } }
  const auSol = (s, u, q) => s.sol.push({ id: s.nsol = (s.nsol || 0) + 1, u, team: u.team, x: u.x, y: u.y, ...q });
  const loin = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy); };
  const coup = (s, u, e, d) => { d *= u.power * e.armor * (e.stance === 3 ? GUARD : 1) / 1.3; s.fx.push({ k: 'coup', u, e, dmg: Math.round(d) }); hurt(s, u, e, d, 'cap'); };
  // Péage : ce que dépense un adversaire profite à la péagère
  const peage = (s, u) => foes(s, u).forEach(a => { if (a.don === 'peage') { note(a, 'don', 'tp', addTp(a, a.donV)); s.fx.push({ k: 'don', u: a, fort: true }); } });
  function useCap(s, u) {
    if (!canCap(s, u)) return false; const c = u.m.cap, k = c.k, e = capCible(s, u), l = foes(s, u), de = { x: u.x, y: u.y }; u.tp -= c.tp; u.capT = c.cd; note(u, 'cap', 'n'); if (!u.team) s.count.cap = (s.count.cap || 0) + 1;
    if (['forcage', 'provoque', 'vol', 'tournante', 'trainee', 'paravent', 'terrier', 'miroir', 'essaim', 'aspire'].includes(k)) { u.capD = c.dur; u.capP = de; }
    if (k === 'bond' || k === 'charge') {
      const but = Math.hypot(u.tx - u.x, u.ty - u.y), a = but > 30 ? Math.atan2(u.ty - u.y, u.tx - u.x) : k === 'charge' && e ? Math.atan2(e.y - u.y, e.x - u.x) : u.a, d = k === 'bond' ? c.v : 290; jette(s, u, u.x + Math.cos(a) * d, u.y + Math.sin(a) * d, but < d + 30);
      for (const q of l) if (loin(q, de, u) < 62) { if (k === 'charge') coup(s, u, q, c.v); if (!q.dead) q.lock = 0; }
    } else if (k === 'piege') auSol(s, u, { k: 'piege', x: e.x, y: e.y, r: 115, v: c.v, t: c.dur });
    else if (k === 'perce') { const a = u.a, b = { x: u.x + Math.cos(a) * 760, y: u.y + Math.sin(a) * 760 }; s.fx.push({ k: 'trait', u, x: b.x, y: b.y }); for (const q of l) if (loin(q, u, b) < 36) coup(s, u, q, c.v); }
    else if (k === 'saut') { jette(s, u, e.x - Math.cos(e.a) * c.v, e.y - Math.sin(e.a) * c.v, true); u.a = u.ta = Math.atan2(e.y - u.y, e.x - u.x); e.lock = 0; }
    else if (k === 'ralliement') s.units.forEach(a => { if (a.team === u.team && !a.dead && a.lockOn) a.lock = Math.min(1, a.lock + c.v); });
    else if (k === 'obus') auSol(s, u, { k: 'obus', x: e.x, y: e.y, r: 105, v: c.v, t: c.dur });
    else if (k === 'caisse') auSol(s, u, { k: 'caisse', x: clamp(u.x - Math.cos(u.a) * 60, 40, W - 40), y: clamp(u.y - Math.sin(u.a) * 60, 40, H - 40), v: c.v, t: c.dur });
    else if (k === 'secousse') l.forEach(q => { if (dist(q, u) < c.v) { q.sonne = c.dur * (q.boss ? 0.4 : 1); q.lock = 0; } });
    else if (k === 'relais') { const a = s.units.filter(a => a.team === u.team && a !== u && !a.dead).sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0]; Object.assign(u, { x: a.x, y: a.y, tx: a.x, ty: a.y }); Object.assign(a, { ...de, tx: de.x, ty: de.y }); rend(a, c.v * a.maxhp, u, 'cap'); s.fx.push({ k: 'esc', u: a, text: 'Relevée' }); }
    else if (k === 'balise') l.forEach(q => { q.scan = c.dur; q.scanV = c.v; q.scanU = u; });
    else if (k === 'tourelle') auSol(s, u, { k: 'tourelle', x: clamp(u.x + Math.cos(u.a) * 50, 40, W - 40), y: clamp(u.y + Math.sin(u.a) * 50, 40, H - 40), v: c.v, t: c.dur, cool: 0.5, a: u.a });
    else if (k === 'grappin') { if (!e.boss) { const a = Math.atan2(e.y - u.y, e.x - u.x); jette(s, e, u.x + Math.cos(a) * c.v, u.y + Math.sin(a) * c.v, true); } e.lock = 0; s.fx.push({ k: 'trait', u, x: e.x, y: e.y }); }
    else if (k === 'noir') l.forEach(q => { q.nuit = c.dur; q.nuitV = c.v * (q.boss ? 0.5 : 1); });
    else if (k === 'onde') l.forEach(q => { const d = dist(q, u); if (d < 240) { const a = Math.atan2(q.y - u.y, q.x - u.x); if (!q.boss) jette(s, q, q.x + Math.cos(a) * c.dur, q.y + Math.sin(a) * c.dur, true); q.lock *= 0.4; coup(s, u, q, c.v); } });
    else if (k === 'terrier') { u.lock = 0; l.forEach(q => { if (q.lockOn === u) { q.lock = 0; q.lockOn = null; } }); }
    else if (k === 'mur') { const d = R + c.v + 10, o = { x: clamp(u.x + Math.cos(u.a) * d, 60, W - 60), y: clamp(u.y + Math.sin(u.a) * d, 60, H - 60), r: c.v, mur: true }; s.obs.push(o); auSol(s, u, { k: 'mur', x: o.x, y: o.y, a: u.a, r: c.v, t: c.dur, o }); }
    else if (k === 'aimant') l.forEach(q => { const d = dist(q, u); if (d < 330 && d > 85 && !q.boss) { const a = Math.atan2(u.y - q.y, u.x - q.x), m = Math.min(c.v, d - 85); jette(s, q, q.x + Math.cos(a) * m, q.y + Math.sin(a) * m, true); } if (d < 330) q.lock *= 0.5; });
    else if (k === 'accorde') l.forEach(q => { if (dist(q, u) > c.v) return; const st = pire(u, q); q.stanceCd = 0; setStance(q, st); q.stanceCd = c.dur * (q.boss ? 0.5 : 1); s.fx.push({ k: 'esc', u: q, text: 'Au pas' }); });
    else if (k === 'facture') { e.du = c.dur; e.duV = c.v; e.duU = u; s.fx.push({ k: 'trait', u, x: e.x, y: e.y }); s.fx.push({ k: 'esc', u: e, text: 'À payer' }); }
    else if (k === 'souffle') { u.hp -= c.v * u.maxhp; s.units.forEach(a => { if (a.team === u.team && a !== u && !a.dead) { note(u, 'cap', 'tp', addTp(a, c.dur)); s.fx.push({ k: 'esc', u: a, text: '+2 points' }); } }); }
    else if (k === 'retour') { const p = u.pas[0]; u.x = u.tx = p.x; u.y = u.ty = p.y; note(u, 'cap', 'pv', Math.max(0, p.hp - u.hp)); u.hp = Math.max(u.hp, p.hp); u.pas = []; l.forEach(q => { if (q.lockOn === u) q.lock *= 0.3; }); }
    peage(s, u); s.fx.push({ k: 'cap', u, c, de }); return true;
  }
  // Effets qui durent : essaim, sortie de terre, mémoire du Métronome
  function stepCap(s, u) {
    const c = u.m.cap; if (!c || u.aid) return; if (c.k === 'retour' && (u.pasT -= DT) <= 0) { u.pasT = 0.5; u.pas.push({ x: u.x, y: u.y, hp: u.hp }); if (u.pas.length > c.v * 2) u.pas.shift(); }
    if (u.capD <= 0) return; u.capD = Math.max(0, u.capD - DT);
    if (c.k === 'essaim' && (u.dard -= DT) <= 0) { u.dard = 0.5; const e = nearest(s, u); if (e && dist(u, e) < 400) { s.fx.push({ k: 'dard', u, e }); coup(s, u, e, c.v); } }
    if (c.k === 'terrier') { u.cache = 0.1; u.lock = 0; if (!u.capD) { u.cache = 0; for (const o of s.obs) if (dist(u, o) < o.r + R) jette(s, u, u.x, u.y); s.fx.push({ k: 'sortie', u, x: u.x, y: u.y, r: 130 }); for (const q of foes(s, u)) if (dist(q, u) < 130) { coup(s, u, q, c.v); q.lock = 0; } } }
  }
  // Posture la plus faible de l'adversaire face à celle de la machine
  const pire = (u, q) => [0, 1, 2, 3].filter(i => q.m.modes[i]).sort((a, b) => affinity(u.stance, b) - affinity(u.stance, a))[0];
  // Quand l'IA s'en sert : seulement si l'effet a des chances de porter
  function capUtile(s, u, e) {
    const k = u.m.cap.k, d = dist(u, e), pres = r => foes(s, u).filter(q => dist(q, u) < r).length, amis = s.units.filter(a => a.team === u.team && !a.dead);
    return { bond: () => d > reach(u) * 1.2 && d > 260, piege: () => d < 420, forcage: () => !!u.target && u.hp > u.maxhp * 0.35, provoque: () => pres(330) > 1 && u.hp > u.maxhp * 0.4, perce: () => foes(s, u).some(q => loin(q, u, { x: u.x + Math.cos(u.a) * 700, y: u.y + Math.sin(u.a) * 700 }) < 26), saut: () => d > 130 && u.hp > u.maxhp * 0.3, vol: () => !u.target || blocked(s, u, e), ralliement: () => amis.filter(a => a.target && a.lock < 0.6).length > 1, obus: () => d < 460, caisse: () => amis.some(a => a.hp < a.maxhp * 0.65), secousse: () => pres(200) > 0, tournante: () => pres(reach(u)) > 1, relais: () => amis.some(a => a !== u && a.hp < a.maxhp * 0.4) && u.hp > u.maxhp * 0.5, trainee: () => d < 240, balise: () => amis.filter(a => a.target).length > 1, tourelle: () => d < 330, grappin: () => d > 150 && u.hp > u.maxhp * 0.35, charge: () => d < 270, paravent: () => !!e.target && e.target === u && dosTourne(e, u) < 1, terrier: () => (d > 190 && d < 420) || u.open > 0, mur: () => !!e.target && e.target === u && !e.w.arc && u.w.arc && d > 150, aimant: () => pres(330) > 1 || (pres(330) > 0 && d > 200), miroir: () => foes(s, u).some(q => q.target === u), essaim: () => d < 380, aspire: () => !!u.target && u.hp < u.maxhp * 0.75, accorde: () => foes(s, u).some(q => dist(q, u) < 400 && affinity(u.stance, pire(u, q)) > affinity(u.stance, q.stance)), souffle: () => u.hp > u.maxhp * 0.6 && amis.some(a => a !== u && a.tp < 5), retour: () => u.pas[0].hp - u.hp > u.maxhp * 0.25, noir: () => pres(480) > 1, facture: () => d < 480 && e.tp >= 3, onde: () => pres(190) > 0 }[k]();
  }
  const nextAid = u => u.tros.find(a => a.cd <= 0);
  const canAid = (s, u) => !!u.tro && !u.dead && !!u.tro.dead && !!nextAid(u) && s.lvl[u.team] >= (u.don === 'meute' ? 1 : 2) && s.over === null;
  function callAid(s, u) {
    if (!canAid(s, u)) return false;
    const a = u.tro = nextAid(u); if (u.don === 'meute') note(u, 'don', 'n'); Object.assign(a, { dead: 0, cd: AID_CD / (u.don === 'meute' ? 1 + u.donV : 1), post: false, left: AID_TIME * (u.eq === 'cor' ? 1 + u.eqV : 1) * (u.don === 'meute' ? 1 + u.donV : 1), cool: 0.6, x: clamp(u.x - Math.cos(u.a) * 60, R, W - R), y: clamp(u.y - Math.sin(u.a) * 60 + 30, R, H - R), a: u.a, ta: u.a, stance: a.m.modes[u.stance] ? u.stance : a.m.modes.findIndex(v => v > 0), target: null }); a.w = D.WEAPONS[a.m.arms[a.stance]];
    a.lx = a.tx = a.x; a.ly = a.ty = a.y; a.la = a.a; if (!u.team) s.count.renfort++; s.fx.push({ k: 'aid', u: a }, { k: 'spawn', u: a });
    if (u.eq === 'cor') { note(u, 'eq', 'n'); foes(s, u).forEach(q => { if (q.lockOn === u) { q.lock = 0; s.fx.push({ k: 'esc', u: q, text: 'Distraite' }); } }); }
    a.esc = s.lvl[u.team] >= D.ESC_NEED ? a.m.esc : null;
    if (a.esc) {
      const { k, val, name } = a.esc, e = nearest(s, u); s.fx.push({ k: 'esc', u, text: name });
      if (k === 'energie') s.units.forEach(q => { if (q.team === u.team && !q.dead) addTp(q, val); });
      else if (e && (k === 'grappin' || k === 'brouillage')) { e.brk = BREAK[k === 'grappin' ? 'harpon' : 'mortier']; e.brkT = val; if (k === 'brouillage' ) e.lock = 0; }
    }
    return true;
  }
  // Consigne du Renfort présent : suivre sa machine, ou tenir la position (portée +15 %)
  function orderAid(s, u) { const a = u.tro; if (!a || a.dead) return false; a.post = !a.post; s.fx.push({ k: 'order', u, a }); return true; }
  function setStance(u, st) { if (u.stance === st || !u.m.modes[st] || u.stanceCd > 0) return false; u.stance = st; u.w = D.WEAPONS[u.m.arms[st]]; u.stanceCd = u.don === 'volte' ? 0.3 : 1.5; u.cool = Math.max(u.cool, 0.4); if (u.don === 'volte' && u.donT <= 0) u.donC = 1; return true; }
  const on = (s, team, k) => (s.status[team][k] || 0) > 0;
  const canSupport = (s, team, i) => { const q = s.sup[team][i]; return !!q && !q.used && s.over === null && s.lvl[team] >= q.c.need && s.units.some(u => u.team === team && (q.c.effect === 'revive' ? u.dead : !u.dead)); };
  function support(s, team, i) {
    if (!canSupport(s, team, i)) return false;
    const q = s.sup[team][i], c = q.c, v = c.val * q.lv, us = s.units.filter(u => u.team === team), live = us.filter(u => !u.dead), foe = s.units.filter(u => u.team !== team && !u.dead);
    q.used = true; s.fx.push({ k: 'support', team, c });
    const milieu = l => ({ x: l.reduce((n, u) => n + u.x, 0) / l.length, y: l.reduce((n, u) => n + u.y, 0) / l.length }), pose = o => s.sol.push({ id: s.nsol = (s.nsol || 0) + 1, u: live[0] || us[0], team, app: true, ...o });
    if (c.effect === 'soin') { const u = [...live].sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0]; u.hp = Math.min(u.maxhp, u.hp + (u.boss ? 0.35 : 1) * v * u.maxhp); u.open = u.brkT = u.sonne = u.nuit = u.scan = u.du = 0; s.fx.push({ k: 'esc', u, text: 'Réparée' }); }
    else if (c.effect === 'energie') live.forEach(u => { const n = Math.hypot(u.tx - u.x, u.ty - u.y) < 8 ? v : 1; addTp(u, n); s.fx.push({ k: 'esc', u, text: n > 1 ? `+${Math.round(n)} points` : '+1 point' }); });
    else if (c.effect === 'nuage') { const p = milieu(live); pose({ k: 'nuage', ...p, r: v, t: c.dur }); foe.forEach(e => { if (e.lockOn && dist(e.lockOn, p) < v) e.lock = 0; }); }
    else if (c.effect === 'filet') { const p = milieu(foe); foe.forEach(e => { const d = dist(e, p); if (d > 60 && !e.boss) { const m = Math.min(v, d - 45); jette(s, e, e.x + (p.x - e.x) / d * m, e.y + (p.y - e.y) / d * m, true); } if (!e.boss) e.lock = 0; }); s.status[1 - team].slow = c.dur; s.status[1 - team].slowBy = 0.45; s.fx.push({ k: 'filet', ...p, l: foe }); }
    else if (c.effect === 'murs') live.forEach(u => { const e = nearest(s, u); if (!e) return; const a = Math.atan2(e.y - u.y, e.x - u.x), d = R + c.val + 12, o = { x: clamp(u.x + Math.cos(a) * d, 50, W - 50), y: clamp(u.y + Math.sin(a) * d, 50, H - 50), r: c.val, mur: true, pour: team }; s.obs.push(o); pose({ k: 'mur', x: o.x, y: o.y, a, r: o.r, t: c.dur * q.lv, o }); });
    else if (c.effect === 'barrage') foe.forEach(e => pose({ k: 'obus', x: e.x, y: e.y, r: 95, v, t: 1.6 }));
    else if (c.effect === 'boulet') { const x = [...foe].sort((a, b) => foe.filter(e => Math.abs(e.x - b.x) < 60).length - foe.filter(e => Math.abs(e.x - a.x) < 60).length)[0].x; pose({ k: 'boulet', x: clamp(x, 60, W - 60), y: -220, r: 62, v, t: c.dur, pris: [] }); }
    else if (c.effect === 'phares') s.status[team].phares = c.dur * q.lv;
    else if (c.effect === 'dock') pose({ k: 'dock', ...milieu(live), r: 165, v, t: c.dur });
    else if (c.effect === 'revive') us.forEach(u => { if (u.dead) { u.dead = 0.01; u.rappel = true; } });
    else if (c.effect === 'open') foe.forEach(e => { e.open = Math.max(e.open, v); s.fx.push({ k: 'open', u: e }); }), live.forEach(u => { if (u.target) { u.lockOn = u.target; u.lock = Math.max(u.lock, 0.67); } });
    else if (c.effect === 'lock') live.forEach(u => { if (u.target) { u.lockOn = u.target; u.lock = 1; } });
    return true;
  }
  function autoSupport(s, team) {
    const us = s.units.filter(u => u.team === team), live = us.filter(u => !u.dead), hp = live.reduce((n, u) => n + u.hp / u.maxhp, 0) / (live.length || 1);
    s.sup[team].forEach((q, i) => {
      const foe = foes(s, { team }), want = { soin: live.some(u => u.hp < u.maxhp * .45), energie: live.some(u => Math.hypot(u.tx - u.x, u.ty - u.y) < 8), nuage: foe.some(e => e.lock > .6), filet: foe.length > 1, murs: hp < .7, barrage: foe.length > 1, phares: live.some(u => foe.some(e => dist(u, e) < reach(u) && (e.cache > 0 || !u.w.arc && blocked(s, u, e)))), dock: hp < .7, revive: us.length - live.length >= 1, open: live.filter(u => u.target).length > 1, lock: live.some(u => u.target && (u.target.open > 0 || u.tp >= u.m.ops[0].tp)) }[q.c.effect] ?? true;
      if (want && s.rand() < 0.25 * s.skill[team]) support(s, team, i);
    });
  }
  // Cadence : les dégâts la font monter ; chaque niveau donne des points tactiques et réveille des talents
  function gain(s, team, v) {
    s.xp[team] += v; if (s.xp[team] < 500 * s.lvl[team]) return;
    s.xp[team] -= 500 * s.lvl[team]; s.lvl[team]++;
    const got = [];
    s.units.forEach(a => {
      if (a.team !== team) return; addTp(a, TP_LEVEL * a.tpRate); if (!a.tal && s.lvl[team] >= D.DON_CADENCE) { a.tal = true; got.push(a); a.donV *= D.DON_FORT; }
    });
    s.fx.push({ k: 'level', team, lvl: s.lvl[team], got });
  }
  const GROS = 80; // dégâts à partir desquels un coup arrache la « Plaque soudée »
  function hurt(s, u, e, dmg, src, part = DU[src] ? [[u, DU[src], 1]] : []) {
    if (e.dead) return; if (s.tally.first < 0) s.tally.first = u.team; const full = e.hp > e.maxhp * 0.9;
    dmg *= 1 - aidSkill(e, 'abri');
    // Rempart : la machine protectrice prend sa part, réduite d'un tiers
    if (src !== 'lien' && e.don !== 'rempart') { const g = s.units.find(a => a.don === 'rempart' && a.team === e.team && !a.dead && dist(a, e) < GARDE); if (g) { const v = Math.min(0.7, g.donV); note(g, 'don', 'ev', dmg * v * 0.33); hurt(s, u, g, dmg * v * 0.67, 'lien', part); dmg *= 1 - v; g.donC = 0.4; } }
    if (on(s, e.team, 'shield')) dmg *= 1 - s.status[e.team].shieldBy;
    if (enCap(e, 'terrier')) { note(e, 'cap', 'ev', dmg); return; }
    if (enCap(e, 'provoque')) { note(e, 'cap', 'ev', dmg * e.m.cap.v); dmg *= 1 - e.m.cap.v; }
    if (enCap(e, 'paravent') && dosTourne(u, e) < 1.1) { note(e, 'cap', 'ev', dmg * e.m.cap.v); dmg *= 1 - e.m.cap.v; s.fx.push({ k: 'pare', u: e }); }
    if (enCap(e, 'miroir') && src !== 'reflet' && src !== 'lien') { const v = dmg * e.m.cap.v; dmg -= v; note(e, 'cap', 'ev', v); if (!u.dead) { const q = u.owner || u; s.fx.push({ k: 'coup', e: q, dmg: Math.round(v) }); hurt(s, e, q, v, 'reflet'); } }
    if (donMoins[e.don]) { const v = Math.min(0.6, donMoins[e.don](e)); note(e, 'don', 'ev', dmg * v); dmg *= 1 - v; }
    if (e.uni) { const v = Math.min(0.5, e.uni); note(e.uniU, 'don', 'ev', dmg * v); dmg *= 1 - v; }
    { const q = s.sol.find(q => q.k === 'chantier' && q.team === e.team && dist(q, e) < ABRI); if (q) { const v = Math.min(0.6, q.v); note(q.u, 'don', 'ev', dmg * v); dmg *= 1 - v; } }
    if (e.don === 'repos') e.donC = 0;
    if (e.eq === 'plaque' && e.eqC && dmg > GROS) { const v = Math.min(dmg, e.eqV); e.eqC = 0; dmg -= v; note(e, 'eq', 'ev', v); s.fx.push({ k: 'esc', u: e, text: 'Plaque arrachée' }); if (dmg <= 0) return; }
    if (e.bouc > 0) { const v = Math.min(dmg, e.bouc); e.bouc -= v; dmg -= v; note(e, 'eq', 'ev', v); if (e.bouc <= 0) s.fx.push({ k: 'esc', u: e, text: 'Blindage tombé' }); if (dmg <= 0) return; }
    const brut = dmg;
    if (u.don === 'finit' && !e.boss && e.hp - dmg > 0 && e.hp - dmg < u.donV * e.maxhp) { dmg = e.hp; s.fx.push({ k: 'don', u, fort: true }); }
    if (e.hp - dmg <= 0 && !e.boss) { const g = s.units.find(a => a.don === 'sauve' && a !== e && a.team === e.team && !a.dead && a.donT <= 0 && dist(a, e) < SAUVE); if (g) { g.donT = 25; const reste = Math.min(1, g.donV) * e.maxhp; e.hp = Math.max(e.hp, reste); dmg = e.hp - reste; note(g, 'don', 'n'); s.fx.push({ k: 'don', u: g, fort: true }, { k: 'esc', u: e, text: 'Sauvée' }); } }
    if (e.hp - dmg <= 0 && e.eq === 'reserve' && !e.sauf && !e.boss) { e.sauf = true; const reste = e.eqV * e.maxhp; e.hp = Math.max(e.hp, reste); dmg = e.hp - reste; note(e, 'eq', 'n'); note(e, 'eq', 'tp', addTp(e, 3)); s.fx.push({ k: 'esc', u: e, text: 'Cœur de réserve' }); }
    if (enCap(u, 'aspire') && src !== 'reflet') rend(u, (u.boss ? 0.35 : 1) * u.m.cap.v * Math.min(dmg, e.hp), u, 'cap');
    const pose = Math.min(dmg, e.hp), appui = part === APPUI; e.bil.pris += pose; if (appui) s.appui[u.team].d += pose; else u.deal = (u.deal || 0) + pose;
    for (const [q, k, f] of part) note(q, k, 'd', Math.min(brut, pose) * f); if (dmg > brut) note(u, 'don', 'd', pose - brut); e.hp -= dmg;
    if (e.eq === 'condensateur' && e.hp > 0) note(e, 'eq', 'tp', addTp(e, e.eqV * pose / e.maxhp));
    gain(s, u.team, dmg);
    if (e.hp <= 0 && !e.dead) {
      e.hp = 0; e.dead = RESPAWN; e.brkT = e.bstT = 0; e.lock = e.open = e.wind = 0; e.lockOn = e.target = null; e.bil.morts++; if (appui) s.appui[u.team].k++; else u.kills++; if (!u.team) { if (src === 'op') s.tally.op++; if (full) s.tally.one++; } s.losses[e.team]++;
      for (const a of s.units) if (a !== e && !a.dead) { if (a.team === e.team && a.don === 'venge') { a.donT = 12; s.fx.push({ k: 'don', u: a, fort: true }); } if (a.team !== e.team && a.don === 'contrat' && a.donE === e) { a.donE = null; s.units.forEach(q => { if (q.team === a.team && !q.dead) note(a, 'don', 'tp', addTp(q, a.donV)); }); s.fx.push({ k: 'esc', u: a, text: 'Prime touchée' }); } }
      if (!s.essai) s.gauge[e.team] = Math.max(0, s.gauge[e.team] - e.cost); else if (e.team) e.dead = 2; s.fx.push({ k: 'boom', x: e.x, y: e.y, e, u });
      if (s.units.some(a => a.don === 'epaves')) s.sol.push({ k: 'epave', id: s.nsol = (s.nsol || 0) + 1, x: e.x, y: e.y, t: 14 });
      if (u.don === 'finit') note(u, 'don', 'tp', addTp(u, 1)); if (s.units.some(a => a.don === 'brancard' && a !== e && a.team === e.team)) s.sol.push({ k: 'blesse', id: s.nsol = (s.nsol || 0) + 1, u: e, team: e.team, x: e.x, y: e.y, t: RESPAWN });
      e.donC = 0; e.pas = []; e.cache = e.capD = e.scan = e.nuit = e.sonne = e.du = 0; if (e.don === 'revenant') { e.dead = RESPAWN / 2; note(e, 'don', 'n'); s.fx.push({ k: 'souffle', u: e, x: e.x, y: e.y, r: SOUFFLE }); for (const a of foes(s, e)) if (dist(a, e) < SOUFFLE) { s.fx.push({ k: 'coup', e: a, dmg: Math.round(e.donV) }); hurt(s, e, a, e.donV, 'souffle'); if (!a.dead) { a.open = Math.max(a.open, 5); s.fx.push({ k: 'open', u: a }); } } }
    } else expose(s, e);
  }
  // Équipements : ce qui se passe à chaque pas. eqT : durée restante ; eqC : chaleur, secondes de course ou plaque en place
  function stepEq(s, u, v) {
    u.eqT = Math.max(0, u.eqT - DT);
    if (u.eq === 'turbine') { u.eqC = v > 0.35 ? u.eqC + DT : 0; if (u.eqC > 0.6) note(u, 'eq', 's', DT); }
    else if (u.eq === 'surpresseur' && !u.target) u.eqC = Math.max(0, u.eqC - DT / 3);
    else if (u.eq === 'volet' && u.open > 0 && s.obs.some(o => dist(u, o) < o.r + R + u.eqV)) { u.open = 0; note(u, 'eq', 'n'); s.fx.push({ k: 'esc', u, text: 'Refermée' }); }
  }
  // Dons : ce qui se passe à chaque pas. v : distance parcourue pendant ce pas
  function stepDon(s, u, v) {
    // Imitation : le don du pilote visé remplace le sien
    if (u.p.don.k === 'mime') { const e = u.lockOn, d = e && !e.dead && !e.aid && e.p.don; if (d && d.k !== 'mime' && u.don !== d.k) { Object.assign(u, { don: d.k, donV: d.v * u.p.don.v * (u.tal ? D.DON_FORT : 1), donC: 0, donT: 0, donE: null, visites: [] }); s.fx.push({ k: 'esc', u, text: d.name }); } }
    const k = u.don; if (!k) return; u.donT = Math.max(0, u.donT - DT); const proches = r => s.units.filter(a => a.team === u.team && a !== u && !a.dead && dist(a, u) < r);
    if (k === 'adosse') u.donC = +s.obs.some(o => dist(u, o) < o.r + R + 22);
    else if (k === 'depart') u.donC += DT;
    else if (k === 'solitaire') u.donC = +!proches(210).length;
    else if (k === 'maree') { const a = u.donC; u.donC = +haute(s); if (a !== u.donC && s.t > 1) s.fx.push({ k: 'don', u, fort: true }); }
    else if (k === 'dernier') { const a = u.donC; u.donC = tombes(s, u); if (u.donC > a) s.fx.push({ k: 'don', u, fort: true }); }
    else if (k === 'croise') { const e = u.lockOn, vers = a => Math.atan2(a.y - e.y, a.x - e.x); u.donC = +(!!e && !e.dead && s.units.some(a => a.team === u.team && a !== u && !a.dead && a.lockOn === e && Math.abs(norm(vers(a) - vers(u))) > 0.9)); }
    else if (k === 'arpent') { const c = Math.min(3, Math.floor(u.x / W * 4)) + 4 * Math.min(2, Math.floor(u.y / H * 3)), l = u.visites; if (!l.includes(c)) { if (l.length) { note(u, 'don', 'tp', addTp(u, u.donV)); s.fx.push({ k: 'don', u }); } l.push(c); if (l.length > 5) l.shift(); } }
    else if (k === 'contrat') { if (!u.donE || u.donE.dead) { const l = foes(s, u); u.donE = l[Math.floor(s.rand() * l.length)] || null; } }
    else if (k === 'cameleon') { const e = u.lockOn; if (e && !e.dead && u.donT <= 0) { const b = [0, 1, 2, 3].filter(i => u.m.modes[i]).sort((a, b) => affinity(b, e.stance) - affinity(a, e.stance))[0]; if (affinity(b, e.stance) > affinity(u.stance, e.stance)) { u.stanceCd = 0; if (setStance(u, b)) { u.donT = 1.5; s.fx.push({ k: 'don', u }); } } } }
    else if (k === 'vases') { const a = proches(300).sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0]; u.donE = null; if (a) { const h = u.hp / u.maxhp - a.hp / a.maxhp, [de, vers] = h > 0 ? [u, a] : [a, u]; if (Math.abs(h) > 0.08) { const q = Math.min(u.donV * de.maxhp * DT, de.hp - 1); if (q > 0) { de.hp -= q; rend(vers, 1.5 * q, u, 'don'); note(u, 'don', 'pv', -q); u.donE = a; } } } }
    else if (k === 'affut') { const a = u.donC; u.donC = v > 0.35 ? 0 : a + DT; if (a < CHARGE.affut && u.donC >= CHARGE.affut) s.fx.push({ k: 'don', u }); }
    else if (k === 'embuscade') { const vu = foes(s, u).some(e => inZone(s, e, u)), a = u.donC; if (a < CHARGE.embuscade) { u.donC = vu ? 0 : a + DT; if (u.donC >= CHARGE.embuscade) s.fx.push({ k: 'don', u }); } else if (u.target && !on(s, u.team, 'smoke')) { u.lockOn = u.target; u.lock = Math.max(u.lock, 0.85); u.donC = 0; u.donT = 5; s.fx.push({ k: 'don', u, fort: true }); } }
    else if (k === 'epaule' && u.donT <= 0) {
      const e = foes(s, u).find(e => dist(u, e) < R * 2 + 6); if (!e || v < 0.8) return; const a = Math.atan2(e.y - u.y, e.x - u.x); if (Math.abs(norm(Math.atan2(u.ty - u.y, u.tx - u.x) - a)) > 1.3) return;
      u.donT = 2.5; if (!e.boss) { e.x = clamp(e.x + Math.cos(a) * 62, R, W - R); e.y = clamp(e.y + Math.sin(a) * 62, R, H - R); } e.lock = 0; const d = u.donV * u.power * e.armor * (e.stance === 3 ? GUARD : 1); s.fx.push({ k: 'coup', e, u, dmg: Math.round(d) }); hurt(s, u, e, d, 'don');
    }
    else if (k === 'mines') { u.donC += v; if (u.donC > 95 && u.donT <= 0) { u.donC = 0; u.donT = 5; const l = s.sol.filter(q => q.u === u); if (l.length > 2) l[0].t = 0; s.sol.push({ k: 'mine', id: s.nsol = (s.nsol || 0) + 1, u, team: u.team, x: u.x, y: u.y, t: 45, arme: 0.8 }); } }
    else if (k === 'elan') u.donC += (clamp(v / DT / 85, 0, 1) - u.donC) * 0.12;
    else if (k === 'livraison' && u.donT <= 0) { const a = s.units.find(a => a !== u && a.team === u.team && !a.dead && a.hp < a.maxhp * 0.95 && dist(a, u) < 66); if (a) { u.donT = 8; rend(a, u.donV * a.maxhp, u, 'don'); s.fx.push({ k: 'don', u, fort: true }, { k: 'esc', u: a, text: 'Réparée' }); } }
    else if (k === 'cable') { const e = u.lockOn; u.donC = 0; if (e && !e.dead && !e.boss && u.lock > 0.5 && dist(u, e) > 120) { const a = Math.atan2(u.y - e.y, u.x - e.x); e.x += Math.cos(a) * u.donV * DT; e.y += Math.sin(a) * u.donV * DT; u.donC = 1; note(u, 'don', 's', DT); } }
    else if (k === 'repos') { u.donC += DT; if (u.donC > 3.5) rend(u, (u.boss ? 0.15 : 1) * u.donV * u.maxhp * DT, u, 'don'); }
    else if (k === 'chantier') { u.donC = v > 0.35 ? 0 : u.donC + DT; if (u.donC > 0.8 && u.donT <= 0 && foes(s, u).some(e => dist(u, e) < 620)) { u.donT = 14; s.sol.push({ k: 'chantier', id: s.nsol = (s.nsol || 0) + 1, u, team: u.team, v: u.donV, x: u.x, y: u.y, t: 10 }); s.fx.push({ k: 'don', u, fort: true }); } }
    else if (k === 'rempart') u.donC = Math.max(0, u.donC - DT);
  }
  // Coup d'un Appui : compté à part dans le bilan
  const tape = (s, q, e) => { s.fx.push({ k: 'strike', e, dmg: Math.round(q.v), sol: true }); hurt(s, q.team < 0 ? s.units.find(a => a.team !== e.team) : q.u, e, q.v, undefined, APPUI); };
  // Règles des lieux (LIEUX dans data.js). team -1 : personne ne les commande, tout le monde les subit
  const HERBES = [[600, 320], [290, 470], [910, 170]], POIDS = 6, AVIS = 4, decide = (s, o) => { s.nsol = (s.nsol || 0) + 1; s.sol.push({ id: s.nsol, u: s.units[0], team: -1, app: true, ...o }); };
  function poseLieu(s) {
    s.lieuT = 12; s.panne = 0;
    if (s.lieu === 'anneau') for (const [x, y, vx] of [[260, 150, 30], [940, 490, -30]]) { const o = { x, y, r: 34, vx }; s.obs.push(o); decide(s, { k: 'debris', x, y, r: o.r, o, t: 1e9 }); }
    else if (s.lieu === 'serre') for (const [x, y] of HERBES) decide(s, { k: 'buisson', x, y, r: 66, t: 1e9, pousse: 0 });
  }
  function stepLieu(s) {
    const k = s.lieu, vivantes = s.units.filter(u => !u.dead); if (!k) return;
    if (k === 'glace') for (const u of vivantes) {
      const v = Math.hypot(u.x - (u.gx ?? u.x), u.y - (u.gy ?? u.y)) / DT, a = u.gel || 0; u.gx = u.x; u.gy = u.y; u.gel = v > 20 || enCap(u, 'vol') ? Math.max(0, a - 3 * DT) : a + DT; if (a < AVIS && u.gel >= AVIS) s.fx.push({ k: 'craque', u });
      if (u.gel >= POIDS) { u.gel = 0; u.lock = 0; s.fx.push({ k: 'glace', u, x: u.x, y: u.y }); tape(s, { team: -1, v: u.boss ? 200 : 130 }, u); if (s.over !== null) return; }
    } else if (k === 'anneau') for (const q of s.sol) { if (q.k !== 'debris') continue; const o = q.o; o.x += o.vx * DT; if (o.x > W + 90) o.x = -90; if (o.x < -90) o.x = W + 90; q.x = o.x; }
    if (s.panne > 0) { s.panne -= DT; for (const u of vivantes) if (u.nuit <= 0.1) { u.nuit = 0.1; u.nuitV = 0.33; } }
    if ((s.lieuT -= DT) > 0 || !vivantes.length) return;
    if (k === 'noeud') { if (s.avis) { s.avis = false; s.panne = 6; s.lieuT = 21; s.fx.push({ k: 'lieu', text: 'Coupure de courant', panne: true }); } else { s.avis = true; s.lieuT = 3; s.fx.push({ k: 'lieu', text: 'Le courant faiblit…' }); } }
    else if (k === 'fosse') { s.lieuT = 11; const u = vivantes[Math.floor(s.rand() * vivantes.length)]; decide(s, { k: 'obus', lieu: 'presse', x: clamp(u.x + (s.rand() - 0.5) * 120, 90, W - 90), y: clamp(u.y + (s.rand() - 0.5) * 120, 90, H - 90), r: 100, v: 230, t: 2.6, d: 2.6 }); s.fx.push({ k: 'lieu', text: 'La presse descend' }); }
    else if (k === 'quai') {
      s.lieuT = 15; const loinDe = (x, y) => s.obs.every(o => Math.hypot(o.x - x, o.y - y) > o.r + 95) && s.sol.every(q => q.k !== 'obus' || dist(q, { x, y }) > 120) && (!s.obj || s.goal !== 'zone' || Math.hypot(s.obj.x - x, s.obj.y - y) > 170) && (s.goal !== 'convoi' || Math.abs(s.obj.y - y) > 110);
      for (let i = 0; i < 40; i++) { const x = 230 + s.rand() * (W - 460), y = 100 + s.rand() * (H - 200); if (loinDe(x, y)) { decide(s, { k: 'obus', lieu: 'grue', x, y, r: 60, v: 150, t: 3, d: 3 }); s.fx.push({ k: 'lieu', text: 'La grue descend un conteneur' }); break; } }
    }
  }
  // Mines et épaves posées au sol
  function stepSol(s) {
    if (!s.sol.length) return;
    const l = s.sol, n = l.length, reste = l.filter(q => {
      if ((q.t -= DT) <= 0) { if (q.o) s.obs = s.obs.filter(o => o !== q.o); if (q.k === 'obus') { s.fx.push({ k: 'chute', x: q.x, y: q.y, r: q.r }); for (const e of s.units) if (e.team !== q.team && !e.dead && dist(e, q) < q.r) { if (q.app) tape(s, q, e); else coup(s, q.u, e, q.v); } if (q.lieu === 'grue') { const o = { x: q.x, y: q.y, r: 36 }; s.obs.push(o); decide(s, { k: 'caisson', x: q.x, y: q.y, r: 36, o, t: 32 }); } } return false; }
      if (q.k === 'mur' || q.k === 'debris' || q.k === 'caisson') return true;
      if (q.k === 'buisson') { q.pousse = Math.max(0, q.pousse - DT); if (!q.pousse) for (const a of s.units) if (!a.dead && dist(a, q) < q.r) { if (a.tirT > 0) { q.pousse = 12; s.fx.push({ k: 'fauche', x: q.x, y: q.y }); break; } a.cache = Math.max(a.cache, 0.1); } return true; }
      if (q.k === 'nuage') { for (const a of s.units) if (a.team === q.team && !a.dead && !(a.tirT > 0.8) && dist(a, q) < q.r) a.cache = Math.max(a.cache, 0.1); return true; }
      if (q.k === 'dock') { for (const a of s.units) if (a.team === q.team && !a.dead && dist(a, q) < q.r) a.hp = Math.min(a.maxhp, a.hp + (a.boss ? 0.35 : 1) * q.v * a.maxhp * DT); return true; }
      if (q.k === 'boulet') { q.y += 330 * DT; for (const e of s.units) if (e.team !== q.team && !e.dead && !q.pris.includes(e) && dist(e, q) < q.r) { q.pris.push(e); tape(s, q, e); e.lock = 0; if (!e.dead) e.sonne = Math.max(e.sonne, e.boss ? 0.6 : 2); } return true; }
      if (q.k === 'obus' || q.k === 'chantier') return true;
      if (q.k === 'blesse') { const e = q.u; if (!e.dead) return false; const o = s.units.find(a => a.don === 'brancard' && a !== e && a.team === q.team && !a.dead && dist(a, q) < 56); if (!o) return true; place(e); Object.assign(e, { dead: 0, hp: Math.min(1, o.donV) * e.maxhp, x: q.x, y: q.y, tx: q.x, ty: q.y }); e.seuil = Math.ceil(e.hp / e.maxhp * 4) / 4; note(o, 'don', 'n'); note(o, 'don', 'pv', e.hp); s.fx.push({ k: 'spawn', u: e }, { k: 'don', u: o, fort: true }, { k: 'esc', u: e, text: 'Relevée' }); return false; }
      if (q.k === 'piege') return true;
      if (q.k === 'caisse') { const a = s.units.find(a => a.team === q.team && !a.dead && a.hp < a.maxhp * 0.92 && dist(a, q) < 48); if (!a) return true; rend(a, (a.boss ? 0.35 : 1) * q.v * a.maxhp, q.u, 'cap'); s.fx.push({ k: 'epave', u: a, x: q.x, y: q.y, text: 'Réparée' }); return false; }
      if (q.k === 'feu') { for (const e of s.units) if (e.team !== q.team && !e.dead && dist(e, q) < 34 && !(e.feu > s.t)) { e.feu = s.t + 0.5; s.fx.push({ k: 'eclat', e, dmg: q.v / 2 | 0 }); hurt(s, q.u, e, q.v / 2, 'cap'); } return true; }
      if (q.k === 'tourelle') { if ((q.cool -= DT) <= 0) { const e = s.units.filter(e => e.team !== q.team && !e.dead && !e.cache && dist(e, q) < 270 && !blocked(s, q, e)).sort((a, b) => dist(a, q) - dist(b, q))[0]; if (e) { q.cool = 0.7; q.a = Math.atan2(e.y - q.y, e.x - q.x); s.fx.push({ k: 'tourelle', id: q.id, x: q.x, y: q.y, e, dmg: q.v }); hurt(s, q.u, e, q.v * e.armor, 'cap'); } } return true; }
      if (q.k === 'epave') { const u = s.units.find(u => u.don === 'epaves' && !u.dead && dist(u, q) < 52); if (!u) return true; rend(u, (u.boss ? 0.35 : 1) * u.donV * u.maxhp, u, 'don'); if (u.lockOn) u.lock = Math.min(1, u.lock + 0.33); s.fx.push({ k: 'epave', u, x: q.x, y: q.y }); return false; }
      if ((q.arme -= DT) > 0) return true; const e = s.units.find(e => e.team !== q.team && !e.dead && dist(e, q) < 44); if (!e) return true;
      e.brk = BREAK.harpon; e.brkT = Math.max(e.brkT, 3); s.fx.push({ k: 'mine', x: q.x, y: q.y }, { k: 'coup', e, dmg: Math.round(q.u.donV) }); q.t = 0; hurt(s, q.u, e, q.u.donV, 'don'); return false;
    }); s.sol = reste.concat(l.slice(n)); // ce qui a été posé pendant le tri (épave, conteneur) est gardé
  }
  // Où l'IA se place pour tirer parti du don de son pilote
  function placeDon(s, u, e, sk) {
    if (s.rand() > 0.35 + sk * 0.6) return null; const amis = s.units.filter(a => a.team === u.team && a !== u && !a.dead), autour = (q, r, c) => ({ x: q.x + Math.cos(c) * r, y: q.y + Math.sin(c) * r }), cap = Math.atan2(u.y - e.y, u.x - e.x);
    if (u.don === 'livraison' && u.donT <= 0.5) { const a = amis.filter(a => a.hp < a.maxhp * 0.8 && dist(a, u) < 420).sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0]; if (a) return a; }
    if (u.don === 'brancard') { const q = s.sol.find(q => q.k === 'blesse' && q.team === u.team && dist(u, q) < u.speed * q.t); if (q) return q; }
    if (u.don === 'adosse' && s.obs.length && !u.donC) { const o = [...s.obs].sort((a, b) => dist(u, a) + dist(e, a) - dist(u, b) - dist(e, b))[0], a = Math.atan2(u.y - o.y, u.x - o.x); return autour(o, o.r + R + 8, a + 0.5); }
    if (u.don === 'horizon') return autour(e, reach(u) * 0.93, cap);
    if (u.don === 'vases') { const a = amis[0]; if (a && !amis.some(a => dist(a, u) < 260)) return a; }
    if (u.don === 'croise') { const a = amis.find(a => a.lockOn === e); if (a && !u.donC) return autour(e, reach(u) * 0.75, Math.atan2(a.y - e.y, a.x - e.x) + (u.i % 2 ? 1.3 : -1.3)); }
    if (u.don === 'abordage' && u.hp > u.maxhp * 0.3) return autour(e, 125, cap);
    if (u.don === 'elan') return autour(e, reach(u) * 0.7, cap + (u.i % 2 ? 1 : -1) * 0.9);
    if (u.don === 'repos' && u.hp < u.maxhp * 0.45 && !u.open) return autour(e, reach(e) * 1.35, cap);
    if (u.don === 'sauve') { const a = amis.sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0]; if (a && dist(a, u) > SAUVE * 0.8) return a; }
    if (u.don === 'finit') { const a = foes(s, u).find(a => !a.boss && a.hp < a.maxhp * 0.3 && dist(a, u) < 520); if (a) return autour(a, reach(u) * 0.7, Math.atan2(u.y - a.y, u.x - a.x)); }
    if (u.don === 'epaule' && u.donT < 0.6 && u.hp > u.maxhp * 0.3) return { x: e.x, y: e.y };
    if (u.don === 'epaves') { const q = s.sol.filter(q => q.k === 'epave').sort((a, b) => dist(u, a) - dist(u, b))[0]; if (q && dist(u, q) < u.speed * q.t && dist(u, q) < 460) return q; }
    if (u.don === 'rempart' && u.hp > u.maxhp * 0.25) { const a = amis.sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0]; if (a && dist(a, u) > GARDE * 0.6) return { x: a.x + (e.x - a.x) * 0.18, y: a.y + (e.y - a.y) * 0.18 }; }
    // Contourner n'a de sens que si la cible regarde quelqu'un d'autre
    if (u.don === 'dos' && e.target && e.target !== u && dosTourne(u, e) < 1.9) { const r = reach(u) * 0.62, c = Math.atan2(u.y - e.y, u.x - e.x), q = c + (norm(e.a + Math.PI - c) > 0 ? 1 : -1) * 0.9; return { x: e.x + Math.cos(q) * r, y: e.y + Math.sin(q) * r }; }
    if (u.don === 'chantier' && u.donT <= 0 && u.target) return { x: u.x, y: u.y };
    if (u.don === 'affut' && u.target && u.hp > u.maxhp * 0.2 && !u.open) return { x: u.x, y: u.y };
    if (u.don === 'embuscade' && u.donT <= 0 && u.donC < CHARGE.embuscade && s.obs.length && !u.target) { const o = [...s.obs].sort((a, b) => dist(u, a) - dist(u, b))[0], a = Math.atan2(o.y - e.y, o.x - e.x); return { x: o.x + Math.cos(a) * (o.r + R + 6), y: o.y + Math.sin(a) * (o.r + R + 6) }; }
    if (u.don === 'revenant' && u.hp < u.maxhp * 0.35) return { x: e.x, y: e.y };
    return null;
  }
  function resolve(s) {
    const { u, e, i, off, def } = s.duel, est = estimate(s, u, e, i, off, def), q = s.duel, part = parts(u, e, q.dette ? Infinity : (u.don === 'tapis' ? 1 + q.mise * u.donV : 1) * (q.contre ? 1 + u.donV : 1)); s.duel = null; const debout = !e.dead; u.windOn = null; u.wind = 0;
    let total = 0; for (let k = 0; k < 5; k++) if (s.rand() < est.acc) total += est.dmg / 5;
    s.fx.push({ k: 'rupture', u, e, dmg: Math.round(total), off: off.length }); if (total) hurt(s, u, e, total, 'op', part);
    if (total && debout && !e.dead) { if (e.don === 'contre') { e.donC = 1; s.fx.push({ k: 'don', u: e, fort: true }); } if (u.don === 'echo') s.echos.push({ u, e, t: 3, v: total * Math.min(1, u.donV) }); }
  }
  // Stratégies adverses : qui viser…
  function styleCible(s, u, st) {
    const l = foes(s, u), amis = s.units.filter(a => a.team === u.team && !a.dead), tri = f => l.sort((a, b) => f(a) - f(b))[0];
    if (st === 'meute') return tri(e => amis.reduce((n, a) => n + dist(a, e), 0) / amis.length + 260 * e.hp / e.maxhp);
    if (st === 'pillards') return tri(e => dist(u, e) - 28 * e.tp);
    if (st === 'cordon') { const f = [...amis].sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0]; return tri(e => dist(f, e) + 0.5 * dist(u, e)); }
    return null;
  }
  // … et où se tenir. want : distance de tir habituelle
  function styleBut(s, u, e, st, want) {
    const cap = Math.atan2(u.y - e.y, u.x - e.x), autour = (r, c) => ({ x: e.x + Math.cos(c) * r, y: e.y + Math.sin(c) * r }), amis = s.units.filter(a => a.team === u.team && a !== u && !a.dead);
    // Embuscade : à couvert tant que rien n'approche, sauf si elle perd ou si le temps presse
    if (st === 'embuscade' && dist(u, e) > reach(u) * 1.05 && s.gauge[u.team] >= s.gauge[1 - u.team] && s.t < 40 && s.obs.length) { const o = [...s.obs].sort((a, b) => dist(u, a) - dist(u, b))[u.i % Math.min(2, s.obs.length)], c = Math.atan2(o.y - e.y, o.x - e.x); return { x: o.x + Math.cos(c) * (o.r + R + 8), y: o.y + Math.sin(c) * (o.r + R + 8) }; }
    if (st === 'siege') return autour(reach(u) * 0.92, cap + (u.i - 1) * 0.2);
    if (st === 'meute') return autour(want, cap + (u.i - 1) * 0.35);
    if (st === 'abordage') return autour(Math.min(want, reach(u) * 0.5, 130), cap);
    if (st === 'cordon' && amis.length) {
      if (u.hp < u.maxhp * 0.35) { const g = [...amis].sort((a, b) => b.hp - a.hp)[0], c = Math.atan2(g.y - e.y, g.x - e.x); return { x: g.x + Math.cos(c) * 85, y: g.y + Math.sin(c) * 85 }; }
      const x = amis.reduce((n, a) => n + a.x, 0) / amis.length, y = amis.reduce((n, a) => n + a.y, 0) / amis.length; if (Math.hypot(u.x - x, u.y - y) > 190) return { x, y };
    }
    return null;
  }
  // Pilotage automatique : adversaire, et unités du joueur en mode Auto.
  function ai(s, u) {
    if (s.drill && u.team) return; // cible d'entraînement
    if (s.essai && u.team && s.essai.cible !== 'riposte') { if (s.essai.cible === 'mobile') { const c = Math.sin(s.t * .45 + u.i * 2) > 0; u.ty = c ? 110 : H - 110; u.ta = c ? -Math.PI / 2 : Math.PI / 2; } return; }
    const sk = s.skill[u.team], tac = u.team ? 1 : s.tactic, st = s.style[u.team]; u.think -= DT;
    // Ouverte et prise pour cible : se mettre à couvert le temps que ça passe
    const danger = u.open > 0 ? s.units.find(e => e.lockOn === u && e.team !== u.team && !e.dead && e.lock > 0.3) : null;
    // Attaque : la plus abîmée des cibles proches ; sinon la plus proche
    const prey = s.units.find(a => a.team !== u.team && !a.dead && a.open > 1.5 && dist(u, a) < reach(u) * 1.3), e = prey && sk > 0.3 ? prey : st && styleCible(s, u, st) || (tac ? nearest(s, u) : foes(s, u).sort((a, b) => dist(u, a) + 260 * a.hp / a.maxhp - dist(u, b) - 260 * b.hp / b.maxhp)[0]); if (!e) return;
    u.ta = Math.atan2(e.y - u.y, e.x - u.x);
    // Obus ou boulet qui arrive : une seule chance de le voir venir, selon l'adresse
    const m = s.sol.find(q => q.team !== u.team && (q.k === 'obus' ? dist(q, u) < q.r + 12 : q.k === 'boulet' && q.y < u.y && Math.abs(q.x - u.x) < q.r + 12));
    if (m && u.vuM !== m.id) { u.vuM = m.id; if (s.rand() < sk * 0.75) { const a = m.k === 'boulet' ? (u.x < m.x ? Math.PI : 0) : dist(m, u) > 5 ? Math.atan2(u.y - m.y, u.x - m.x) : u.a + Math.PI / 2; u.tx = clamp(m.x + Math.cos(a) * (m.r + 40), 40, W - 40); u.ty = clamp((m.k === 'boulet' ? u.y : m.y) + Math.sin(a) * (m.r + 40), 40, H - 40); u.think = 1.2; } }
    // Glace qui craque : se décaler avant qu'elle cède
    if (u.gel > AVIS && u.vuG !== s.t - s.t % 3) { u.vuG = s.t - s.t % 3; if (s.rand() < 0.35 + sk * 0.6) { const a = Math.atan2(u.y - e.y, u.x - e.x) + (s.rand() < 0.5 ? 1.5 : -1.5); u.tx = clamp(u.x + Math.cos(a) * 95, 40, W - 40); u.ty = clamp(u.y + Math.sin(a) * 95, 40, H - 40); u.think = 1; } }
    if (u.think > 0) return;
    u.think = 0.35 + (1 - sk) * 1.1 + s.rand() * 0.3;
    const abri = s.sol.find(q => q.team === u.team && (q.k === 'dock' && u.hp < u.maxhp * 0.75 || q.k === 'nuage' && u.hp < u.maxhp * 0.45) && dist(q, u) < 380) || u.hp < u.maxhp * 0.5 && s.lieu === 'serre' && s.sol.find(q => q.k === 'buisson' && !q.pousse && dist(q, u) < 300); if (abri && s.rand() < 0.3 + sk * 0.6) { const a = u.i * 2.1; u.think = 0.9; u.tx = abri.x + Math.cos(a) * 45; u.ty = abri.y + Math.sin(a) * 45; return manage(s, u, e, sk, tac); }
    if ((danger && !danger.w.arc || u.open > 0 && u.eq === 'volet') && s.obs.length && s.rand() < sk * (u.eq === 'volet' ? 0.9 : 0.5)) {
      const o = [...s.obs].sort((a, b) => dist(u, a) - dist(u, b))[0], q = danger || e, a = Math.atan2(o.y - q.y, o.x - q.x);
      u.tx = o.x + Math.cos(a) * (o.r + R + 6); u.ty = o.y + Math.sin(a) * (o.r + R + 6); u.think = 0.9; return;
    }
    const want = reach(u) * (u.hp < u.maxhp * [0.15, 0.3, 0.6][tac] ? 0.95 : [0.6, 0.72, 0.86][tac]), back = Math.atan2(u.y - e.y, u.x - e.x) + (s.rand() - 0.5) * 1.1;
    u.tx = clamp(e.x + Math.cos(back) * want, 40, W - 40); u.ty = clamp(e.y + Math.sin(back) * want, 40, H - 40);
    if (!u.w.arc && blocked(s, u, e)) { u.tx = e.x; u.ty = e.y; }
    const but = poste(s, u) || placeDon(s, u, e, sk) || st && styleBut(s, u, e, st, want); if (but) { u.tx = clamp(but.x, 40, W - 40); u.ty = clamp(but.y, 40, H - 40); }
    manage(s, u, e, sk, tac);
  }
  // Posture, Renfort, Percée et manœuvres. En Semi-auto (ctrl 3), c'est tout ce que fait l'IA : le joueur garde le déplacement et la Percée
  function manage(s, u, e, sk, tac) {
    if (u.don === 'unisson' && !u.uni && s.rand() < 0.4) { const a = s.units.find(a => a.team === u.team && a !== u && !a.dead && u.m.modes[a.stance]); if (a) setStance(u, a.stance); }
    else if (u.don === 'volte' && u.donT <= 0 && !u.donC && u.target && s.rand() < 0.3 + sk * 0.6) { const l = u.m.modes.map((v, i) => (v && i !== u.stance && dist(u, e) < reachAt(u, i) ? affinity(i, e.stance) + s.rand() * 0.1 : 0)), i = l.indexOf(Math.max(...l)); if (l[i]) setStance(u, i); }
    else if (s.rand() < 0.15 + sk * 0.35) {
      // La posture qui bat celle d'en face si la machine l'a ; sinon la meilleure des autres, Garde si elle est mal en point
      const l = u.m.modes.map((v, i) => (v ? affinity(i, e.stance) + (i === 3 && u.hp < u.maxhp * [0.15, 0.35, 0.7][tac] ? 0.25 : 0) - (dist(u, e) > reachAt(u, i) * 1.3 ? 0.15 : 0) + s.rand() * 0.2 : 0)); setStance(u, l.indexOf(Math.max(...l)));
    }
    if (u.target && canAid(s, u) && s.rand() < 0.1 + sk * 0.3 && callAid(s, u) && dist(u, e) < reach(u.tro) && s.rand() < 0.4) orderAid(s, u);
    const ops = u.m.ops, up = ops.findIndex(o => o.boost), big = ops.findIndex(o => o.x > 1), known = big > 0 && s.lvl[u.team] >= ops[big].need;
    if (u.m.cap && canCap(s, u) && capUtile(s, u, e) && s.rand() < sk * 0.55) { useCap(s, u); if (s.over !== null) return; }
    if (u.don === 'tapis' && u.tp < u.m.ops[0].tp + 1 && !canStrike(u)) return; // il garde ses points pour tout miser d'un coup
    const pille = s.style[u.team] === 'pillards' && !u.du && u.tp < 3.5 && !(known && canOp(s, u, big)); // ils gardent leurs points pour une Rupture majeure ou bien soutenue
    if (canStrike(u)) { if (u.ctrl !== 3 && s.rand() < 0.4 + sk * 0.55) strike(s, u); return; }
    // Manœuvre prioritaire choisie par le joueur : les points lui sont réservés tant qu'elle est débloquée
    const pref = ops[u.pref], first = !u.team && pref && s.lvl[0] >= pref.need, locked = u.lock > (u.du > 0 ? 0.4 : [0.55, 0.75, 0.9][tac]); // facturée, elle dépense plus tôt
    if (first && pref.boost && canOp(s, u, u.pref) && dist(u, e) < reach(u) * 1.3) { rupture(s, u, u.pref); return; }
    if (first && !pref.boost) { if (canOp(s, u, u.pref) && locked && s.rand() < 0.3 + sk * 0.5) launch(s, u, u.pref, sk); return; }
    if (up > 0 && canOp(s, u, up) && u.tp >= ops[0].tp + 1 && dist(u, e) < reach(u) * 1.3 && s.rand() < sk * 0.2) rupture(s, u, up);
    else if (!pille && canOp(s, u, 0) && locked && s.rand() < (0.3 + sk * 0.5) * (known && !canOp(s, u, big) ? 1 - sk * 0.5 : 1)) launch(s, u, known && canOp(s, u, big) ? big : 0, sk);
  }
  // Frappe lancée par l'IA, avec un ou deux Soutiens s'il reste des points
  function launch(s, u, i, sk) {
    const ops = u.m.ops, spare = Math.floor(u.tp - ops[i].tp), n = u.don === 'tapis' ? 0 : s.rand() < sk ? Math.min(spare, s.rand() < 0.35 ? 2 : 1) : 0;
    rupture(s, u, i, readyStr(u, ops[i].tp).sort((a, b) => b.off - a.off).slice(0, n));
  }
  // Renfort : suit la cible de sa machine, tire de lui-même, repart au bout de quelques secondes. Il ne peut pas être visé.
  // Un tir, pour une machine ou un renfort (from : qui en tire l'énergie)
  function shoot(s, u, e, from) {
    u.cool = u.w.cd * (0.92 + s.rand() * 0.16) * (u.don === 'balle' ? 2 : 1) / (enCap(u, 'forcage') ? u.m.cap.v : 1) / (u.don === 'alarme' ? 1 + u.donV * (1 - u.hp / u.maxhp) : 1);
    u.tirT = 1.3; const chaud = u.eq === 'surpresseur' ? 1 + u.eqV * u.eqC : 1; if (chaud > 1) u.cool /= chaud;
    if (u.eq === 'surpresseur') { u.eqC += u.cool / 8; if (u.eqC >= 1) { u.eqC = 0; u.cool = 2.5; s.fx.push({ k: 'esc', u, text: 'Surchauffe' }); } }
    const volte = u.don === 'volte' && u.donC > 0; if (volte) { u.donC = 0; u.donT = 5; s.fx.push({ k: 'don', u, fort: true }); }
    let redresse = false; const aimed = volte || s.rand() < clamp(0.8 + sure(u) - elude(e), 0.3, 0.98), dodge = aimed && !volte && e.stance === 1 && s.rand() < DODGE && !(redresse = u.eq === 'plomb' && s.rand() < u.eqV), hit = aimed && !dodge, crit = hit && u.stance === 2 && s.rand() < CRIT; let pile = 1;
    const dmg = hit ? (u.w.dmg + (volte ? u.donV : 0)) * dmgMult(u, e) * (0.9 + s.rand() * 0.2) * (crit ? 1.7 : 1) * (u.don === 'balle' ? u.donV : 1) * (pile = u.don === 'pari' ? (s.rand() < 0.5 ? 1 + u.donV : 0.4) : 1) : 0;
    s.fx.push({ k: 'shot', u, e, w: u.w.id, x: u.x, y: u.y, ex: e.x, ey: e.y, hit, dodge, crit, dmg: Math.round(dmg), aff: affinity(u.stance, e.stance) }); if (!hit) return;
    const plus = mur(s, u, e) * pile * (volte ? 1 + u.donV / u.w.dmg : 1) * (u.don === 'balle' ? u.donV / 2 : u.don === 'alarme' ? 1 + u.donV * (1 - u.hp / u.maxhp) : 1), part = parts(u, e, plus); if (enCap(u, 'forcage')) part.push([u, 'cap', 1 - 1 / u.m.cap.v]);
    if (redresse) part.push([u, 'eq', 1]); else if (chaud > 1) part.push([u, 'eq', 1 - 1 / chaud]);
    if (u.eq === 'ressort' && !e.boss) { const a = Math.atan2(e.y - u.y, e.x - u.x), v = u.eqV * u.w.cd / 0.62; e.x = clamp(e.x + Math.cos(a) * v, R, W - R); e.y = clamp(e.y + Math.sin(a) * v, R, H - R); note(u, 'eq', 'n'); }
    if (u.don === 'acharne') { u.donC = u.donE === e ? Math.min(8, u.donC + 1) : 1; u.donE = e; } else if (u.don === 'sabotage') { if (e.lock > 0) note(u, 'don', 'n'); e.lock = Math.max(0, e.lock - u.donV * (e.boss ? 0.4 : 1) * u.w.cd / 0.62); }
    hurt(s, from, e, dmg, undefined, part);
    if (u.don === 'deux') { const a = foes(s, u).find(a => a !== e && !a.cache && inZone(s, u, a)); if (a) { const v = dmg * Math.min(1, u.donV); s.fx.push({ k: 'shot', u, e: a, w: u.w.id, x: u.x, y: u.y, ex: a.x, ey: a.y, hit: true, dodge: false, crit: false, dmg: Math.round(v), aff: 1 }); hurt(s, from, a, v, undefined, [[u, 'don', 1]]); } }
    if (u.don === 'eclats') for (const a of foes(s, u)) if (a !== e && dist(a, e) < ECLATS) { s.fx.push({ k: 'eclat', e: a, dmg: Math.round(dmg * u.donV) }); hurt(s, from, a, dmg * u.donV, undefined, [[u, 'don', 1]]); }
  }
  function stepAid(s, a) {
    a.left -= DT; const o = a.owner, e = o.lockOn && !o.lockOn.dead ? o.lockOn : nearest(s, a);
    if (a.left <= 0 || s.over !== null) { a.dead = 1; s.fx.push({ k: 'leave', u: a }); return; }
    if (!e) return; const d = dist(a, e), dir = Math.atan2(e.y - a.y, e.x - a.x), away = dist(a, o); let far = d - reach(a) * 0.7;
    if (a.post) far = 0;
    else if (away > LEASH && !o.dead) { const back = Math.atan2(o.y - a.y, o.x - a.x), v = a.speed * 1.35 * DT; a.x = clamp(a.x + Math.cos(back) * v, R, W - R); a.y = clamp(a.y + Math.sin(back) * v, R, H - R); }
    else if (far > 12 && away > LEASH - 14 && d > dist(o, e)) far = 0;
    else if (Math.abs(far) > 12 || (!a.w.arc && blocked(s, a, e))) { const v = a.speed * 1.35 * DT * (far < -12 ? -0.6 : 1), side = !a.w.arc && blocked(s, a, e) ? 0.9 : 0; a.x = clamp(a.x + Math.cos(dir + side) * v, R, W - R); a.y = clamp(a.y + Math.sin(dir + side) * v, R, H - R); }
    for (const q of s.obs) { const l = dist(a, q) || 1, m = q.r + R; if (l < m) { a.x = q.x + (a.x - q.x) / l * m; a.y = q.y + (a.y - q.y) / l * m; } }
    a.a = norm(a.a + clamp(norm(dir - a.a), -a.turn * 1.4 * DT, a.turn * 1.4 * DT)); a.cool -= DT; a.target = inZone(s, a, e) ? e : null;
    if (a.target && a.cool <= 0) shoot(s, a, e, o);
  }
  function step(s) {
    if (s.over !== null) return;
    // Duel en cours : tout le reste est figé
    if (s.duel) { const d = s.duel; if (!d.wait && (d.u.wind -= DT) <= 0) resolve(s); return; }
    s.t += DT;
    for (const q of s.status) for (const k of ['smoke', 'slow', 'shield', 'phares']) if (q[k] > 0) q[k] -= DT;
    if (Math.floor(s.t) !== Math.floor(s.t - DT)) for (const t of [0, 1]) if (s.autoSup[t]) autoSupport(s, t);
    for (const u of s.units) {
      for (const l of [u.tros, u.strs]) for (const q of l) q.cd = Math.max(0, q.cd - DT); u.open = Math.max(0, u.open - DT); u.brkT = Math.max(0, u.brkT - DT); u.bstT = Math.max(0, u.bstT - DT);
      if (u.dead) { u.dead -= DT; if (u.dead <= 0) { u.dead = 0; u.hp = u.maxhp; u.seuil = 1; place(u); if (u.rappel) { u.rappel = false; addTp(u, 3); const a = s.units.filter(a => a.team === u.team && a !== u && !a.dead).sort((a, b) => b.hp / b.maxhp - a.hp / a.maxhp)[0]; if (a) jette(s, u, a.x + (u.i - a.i) * 14, a.y + (u.i > a.i ? 60 : -60), true); } if (s.essai && u.team && s.essai.cible !== 'riposte') cible(s, u); s.fx.push({ k: 'spawn', u }); } continue; }
      u.tirT = Math.max(0, (u.tirT || 0) - DT); u.stanceCd = Math.max(0, u.stanceCd - DT); u.capT = Math.max(0, u.capT - DT); stepCap(s, u); if (s.over !== null) return; u.scan = Math.max(0, u.scan - DT); u.nuit = Math.max(0, u.nuit - DT);
      // Mise en demeure échue : les points gardés se paient en coque
      if (u.du > 0 && (u.du -= DT) <= 0) { u.du = 0; const n = Math.floor(u.tp); if (n < 1) s.fx.push({ k: 'esc', u, text: 'Rien à saisir' }); else { s.fx.push({ k: 'esc', u, text: `${n} point${n > 1 ? 's' : ''} : payé` }); coup(s, u.duU, u, u.duV * n); if (s.over !== null) return; if (u.dead) continue; } }
      if (u.sonne > 0) { u.sonne -= DT; u.lock = 0; continue; }
      const vole = enCap(u, 'vol') || enCap(u, 'terrier'), piege = s.sol.find(q => q.k === 'piege' && q.team !== u.team && dist(q, u) < q.r); if (enCap(u, 'trainee') && Math.hypot(u.x - u.capP.x, u.y - u.capP.y) > 34) { u.capP = { x: u.x, y: u.y }; auSol(s, u, { k: 'feu', v: u.m.cap.v, t: 6 }); }
      if (u.team === 1 || u.ctrl === 2) ai(s, u);
      else if (u.ctrl === 3) { const e = u.lockOn && !u.lockOn.dead ? u.lockOn : nearest(s, u); if (e) { u.ta = Math.atan2(e.y - u.y, e.x - u.x); if ((u.think -= DT) <= 0) { const sk = s.skill[0]; u.think = 0.35 + (1 - sk) * 1.1 + s.rand() * 0.3; manage(s, u, e, sk, s.tactic); if (s.duel) return; } } }
      else if (u.ctrl === 1) { const e = nearest(s, u); if (e) u.ta = Math.atan2(e.y - u.y, e.x - u.x); if (u.target && canAid(s, u) && s.rand() < 0.02 * s.skill[u.team]) callAid(s, u); }
      const d = Math.hypot(u.tx - u.x, u.ty - u.y), x0 = u.x, y0 = u.y;
      if (d > 2 && !enCap(u, 'forcage')) {
        const v = Math.min(d, u.speed * (vole ? 1.45 : 1) * (u.bouc > 0 ? 0.85 : u.eq === 'graisse' && u.eqT > 0 ? 1 + u.eqV : 1) * (piege ? 1 - piege.v * (u.boss ? 0.5 : 1) : 1) * (u.stance === 2 ? SLOW : 1) * (1 - broken(u, 'speed')) * (u.don === 'depart' && u.donC < DEPART ? 1.2 : u.don === 'venge' && u.donT > 0 ? 1.25 : 1) * (1 + boosted(u, 'speed')) * (on(s, u.team, 'slow') ? 1 - s.status[u.team].slowBy : 1) * DT);
        let a = Math.atan2(u.ty - u.y, u.tx - u.x);
        if (!vole) for (const o of s.obs) { // contournement
          const od = dist(u, o), oa = norm(Math.atan2(o.y - u.y, o.x - u.x) - a);
          if (od < o.r + R + 14 && Math.abs(oa) < 1.35 && d > od - o.r) a += (oa > 0 ? -1 : 1) * (1.45 - Math.abs(oa));
        }
        u.x += Math.cos(a) * v; u.y += Math.sin(a) * v;
      }
      for (const o of s.units) if (o !== u && !o.dead) { const q = dist(u, o); if (q < R * 2 && q > 0) { u.x += (u.x - o.x) / q * (R * 2 - q) * 0.3; u.y += (u.y - o.y) / q * (R * 2 - q) * 0.3; } }
      if (!vole) for (const o of s.obs) { if (dist(u, o) < 1) u.x -= 1; const q = dist(u, o) || 1, m = o.r + R; if (q < m) { u.x = o.x + (u.x - o.x) / q * m; u.y = o.y + (u.y - o.y) / q * m; } }
      u.x = clamp(u.x, R, W - R); u.y = clamp(u.y, R, H - R);
      u.a = norm(u.a + clamp(norm(u.ta - u.a), -u.turn * DT, u.turn * DT));
      stepEq(s, u, Math.hypot(u.x - x0, u.y - y0)); stepDon(s, u, Math.hypot(u.x - x0, u.y - y0)); if (s.over !== null) return;
      u.hp = Math.min(u.maxhp, u.hp + (u.boss ? 0.35 : 1) * aidSkill(u, 'soin') * u.maxhp / AID_TIME * DT);
    }
    stepSol(s); if (s.over !== null) return; stepLieu(s); if (s.over !== null) return;
    s.echos = s.echos.filter(q => { if ((q.t -= DT) > 0) return !q.e.dead; if (!q.e.dead) { s.fx.push({ k: 'echo', u: q.u, e: q.e }, { k: 'coup', e: q.e, dmg: Math.round(q.v) }); hurt(s, q.u, q.e, q.v, 'don'); } return false; }); if (s.over !== null) return;
    // Auras : unisson, brouillage ; et cibles vues à travers un obstacle
    for (const u of s.units) { u.uni = u.brouille = 0; u.cache = Math.max(0, u.cache - DT); if (u.don === 'ricochet') u.mur = !!u.target && !u.w.arc && blocked(s, u, u.target); }
    for (const u of s.units) if (!u.dead) { if (u.don === 'unisson') { const l = s.units.filter(a => a.team === u.team && !a.dead && a.stance === u.stance); if (l.length > 1) l.forEach(a => { a.uni = u.donV; a.uniU = u; }); } else if (u.don === 'brouille') { let gene = false; foes(s, u).forEach(e => { if (dist(u, e) < BROUILLE) { e.brouille = Math.min(0.7, u.donV); gene = true; } }); if (gene) note(u, 'don', 's', DT); } }
    for (const e of s.units) { const w = s.units.find(a => a.don === 'pointeur' && a.team !== e.team && !a.dead && a.lockOn === e && a.lock > 0.3); e.marque = w ? w.donV : 0; e.marqueU = w; }
    for (const e of s.units) { const w = s.units.find(a => a.don === 'baillon' && a.team !== e.team && !a.dead && a.lockOn === e && a.lock > 0.5); e.tu = !!w; if (w) { const a = e.tp; e.tp = Math.max(0, e.tp - w.donV * (e.boss ? 0.4 : 1) * DT); note(w, 'don', 'ot', a - e.tp); note(w, 'don', 's', DT); } }
    for (const u of s.units) {
      if (u.dead) continue;
      const vis = foes(s, u).filter(e => !invisible(s, u, e) && inZone(s, u, e));
      u.target = vis.includes(u.lockOn) ? u.lockOn : vis.sort((a, b) => dist(u, a) - dist(u, b))[0] || null;
      { const t = vis.find(e => enCap(e, 'provoque') && dist(u, e) < 330); if (t && t !== u.lockOn) { u.lockOn = u.target = t; u.lock = 0; } else if (t) u.target = t; }
      if (u.target && u.target !== u.lockOn && (u.lock <= 0.05 || !u.lockOn || u.lockOn.dead)) { u.lockOn = u.target; u.lock = 0; }
      // « Œil d’Orvane » : la visée monte aussi sur une cible hors de portée ou derrière un obstacle
      let loinV = false; if (u.eq === 'oeil' && !(u.target && u.target === u.lockOn)) { const voit = e => e && !e.dead && !e.cache && dist(u, e) < reach(u) * (1 + u.eqV); if (!u.lockOn && !u.target) { const e = nearest(s, u); if (voit(e)) { u.lockOn = e; u.lock = 0; } } if (loinV = voit(u.lockOn)) note(u, 'eq', 's', DT); }
      if ((loinV || u.target && u.target === u.lockOn) && u.sonne <= 0 && !on(s, u.team, 'smoke')) u.lock = Math.min(1, u.lock + u.lockRate * (1 - u.brouille) * (1 - broken(u, 'lock')) * (1 + boosted(u, 'lock')) * (1 + aidSkill(u, 'reperage')) * (1 + (u.don !== 'pointeur' && u.lockOn.marque) + (pret(u, 'affut') ? u.donV : 0)) * (!u.team && u.ctrl ? 1 + 0.01 * (s.pilot - 1) : 1) * DT);
      else { { const v = u.eq === 'lunette' && u.lock > 0 ? Math.min(0.95, u.eqV) : 0; if (v) note(u, 'eq', 's', DT); u.lock = Math.max(0, u.lock - 0.3 * (1 - v) * DT); } if (!u.lock) u.lockOn = null; }
      u.cool -= DT;
      if (s.duel) break; if (u.sonne > 0) continue;
      if (u.target && u.cool <= 0 && !enCap(u, 'terrier') && !(u.team && (s.drill || s.essai && s.essai.cible !== 'riposte'))) shoot(s, u, u.target, u);
    }
    if (!s.duel) for (const a of s.aids) if (!a.dead) stepAid(s, a);
    stepBut(s); if (s.over !== null) return;
    if (s.essai) { for (const u of s.units) if (!u.team && !u.dead) addTp(u, .7 * DT); return; }
    const [a, b] = s.gauge;
    if (!a || !b) s.over = a ? 0 : b ? 1 : -1;
    else if (s.t >= s.time) s.over = s.goal === 'hold' ? 0 : s.goal === 'boss' || s.goal === 'convoi' ? 1 : s.obj && s.obj.p[0] !== s.obj.p[1] ? (s.obj.p[0] > s.obj.p[1] ? 0 : 1) : a === b ? -1 : a > b ? 0 : 1;
  }
  // Deck adverse légal selon le grade (1 à 10).
  // style : une carte sur deux à trois sur quatre (« part ») vient des préférées de cette stratégie
  function enemyDeck(rank, rand, style, chef) {
    const maxR = rank < 2 ? 0 : rank < 4 ? 1 : rank < 7 ? 2 : 3, cap = Math.min(D.COST_LIMIT, 720 + rank * 32);
    const pref = style && D.STYLES[style], gout = pref && new Set([...pref.pilotes, ...pref.machines, ...pref.equips]), pool = l => l.filter(c => c.r <= maxR), pick = l => l[Math.floor(rand() * l.length)];
    let best = null; if (chef && D.BY_ID[chef].r > maxR) chef = null; // le capitaine monte à bord dès que le grade le permet
    for (let k = 0; k < 300; k++) {
      const used = new Set(chef ? [chef] : []), one = l => { const q = pool(l).filter(c => !used.has(c.id)), g = gout && rand() < (pref.part || 0.75) ? q.filter(c => gout.has(c.id)) : [], c = pick(g.length ? g : q); used.add(c.id); return c.id; };
      const d = [0, 1, 2].map(i => [one(D.MACHINES), !i && chef || one(D.PILOTS), rand() < rank / 8 ? one(D.EQUIPS) : null]);
      if (deckCost(d) <= cap && (!best || deckCost(d) > deckCost(best))) { best = d; if (deckCost(d) > cap - 50) break; }
    }
    return best || [['bricole', 'odile', null], ['palan', 'tiburce', null], ['chalumeau', 'yelda', null]];
  }
  // Escorte adverse légale : aucune avant le grade 3, puis une, deux et trois machines escortées
  // Au grade 6 chaque escorte double, au grade 9 elle est complète
  function enemyAids(rank, rand, deck) {
    const used = new Set(deck.flat()), maxR = rank < 4 ? 1 : rank < 7 ? 2 : 3, n = rank < 3 ? 0 : Math.min(deck.length, Math.floor(rank / 3)), k = rank < 6 ? 1 : rank < 9 ? 2 : 3;
    let left = rank < 6 ? 800 * (0.7 + rank * 0.03) : D.AID_LIMIT * (0.4 + rank * 0.06), todo = n * k; const out = deck.map(() => [[], []]);
    const one = (l, cap) => { const q = l.filter(c => c.r <= maxR && c.cost <= cap && !used.has(c.id)), c = q[Math.floor(rand() * q.length)]; if (!c) return; used.add(c.id); left -= c.cost; return c.id; };
    for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const share = left / todo--, p = one(D.PILOTS, Math.min(100, share)), m = one(D.MACHINES, Math.min(left, Math.max(share, 240) - 30)); if (m) out[i][0].push(m); if (p) out[i][1].push(p); }
    return out;
  }
  const api = { blocked, AVIS, POIDS, haute, DEPART, stepCap, canCap, useCap, enCap, GARDE, BROUILLE, SAUVE, BORD, ABRI, pret, CHARGE, dosTourne, ACCORDS, accords, BUTS, W, H, DT, R, GAUGE, WIND, STANCES, rng, create, step, inZone, reach, estimate, rupture, defend, canStrike, strike, readyStr, STR_TP, TP_MAX, IMPACT, OPEN, canAid, callAid, orderAid, nextAid, reachAt, aidCost, aidError, enemyAids, canSupport, support, on, setStance, slotCost, deckCost, deckError, enemyDeck, affinity, blocked, BREAK, BOOST_TIME, canOp, suited, MISFIT, TACTICS, autoLevel, autoSkill };
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
