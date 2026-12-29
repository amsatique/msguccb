'use strict';
// Tirage et collection. Monnaie de jeu uniquement : aucun achat possible.
(function (root) {
  const D = typeof module !== 'undefined' ? require('./data.js') : { RARITIES, CARDS, BY_ID, MAX_LEVEL };
  const PITY_PROTO = 10, PITY_RELIC = 50, FOIL = .08, PRICE = [12, 30, 90, 220], DUP = [2, 5, 15, 40];
  const fresh = () => ({ v: 1, scrap: 1000, owned: { bricole: 1, palan: 1, chalumeau: 1, odile: 1, tiburce: 1, yelda: 1, depanneuse: 1 }, support: ['depanneuse', null], stars: [], dur: [], memo: [], aid: [0, 1, 2].map(() => [[null, null, null], [null, null, null]]), tuto: false, sol: '', foil: {}, auto: 0, exp: 0, top: 1, best: 0, jetons: 0, bons: [0, 0], feat: false, grat: 3, sheet: { n: 0, seed: Math.floor(Math.random() * 2 ** 31), open: [] }, season: { n: 0, pts: 0, games: 0 }, jobs: { day: 0, prog: [0, 0, 0] }, alerte: { w: 0, dmg: 0, palier: 0, best: 0 }, deck: [['bricole', 'odile', null], ['palan', 'tiburce', null], ['chalumeau', 'yelda', null]], equipe: 0, equipes: [null, null, null, null], ctrl: [1, 1, 1], pref: [-1, -1, -1], pityP: 0, pityR: 0, rank: 1, wins: 0, games: 0, mute: false, zik: true, fps: true, help: false });
  // Trois caisses : 'ligne' (toutes les cartes), 'machine' (machines seules), 'saison' (vedettes : une chance sur deux
  // à rareté égale ; une Relique hors vedette garantit que la suivante le sera). Les garanties sont communes.
  function pool(caisse, r) { return D.CARDS.filter(c => c.r === r && (caisse !== 'machine' || c.type === 'machine')); }
  function roll(save, rand, caisse = 'ligne', feat = []) {
    save.pityP++; save.pityR++;
    let r = 0, x = rand();
    for (const q of D.RARITIES) { if (x < q.rate) { r = q.id; break; } x -= q.rate; r = q.id; }
    if (save.pityR >= PITY_RELIC) r = 3; else if (save.pityP >= PITY_PROTO) r = Math.max(r, 2);
    if (r >= 2) save.pityP = 0; if (r === 3) save.pityR = 0;
    let l = pool(caisse, r);
    if (caisse === 'saison' && r >= 2) {
      const v = l.filter(c => feat.includes(c.id)), hit = v.length && ((r === 3 && save.feat) || rand() < .5);
      if (r === 3) save.feat = !hit; if (hit) l = v; else l = l.filter(c => !feat.includes(c.id));
    }
    const c = l[Math.floor(rand() * l.length)], got = add(save, c.id); save.jetons++;
    if (rand() < FOIL && !save.foil[c.id]) { save.foil[c.id] = 1; got.foil = true; } return got;
  }
  // Carte de sortie : la borne en donne une après chaque combat, perdu ou gagné. Hors garanties et sans jeton
  const SORTIE = [[.78, .18, .035, .005], [.62, .28, .08, .02]];
  function sortie(save, rand, win) {
    let r = 0, x = rand(); const p = SORTIE[win ? 1 : 0]; while (r < 3 && x >= p[r]) x -= p[r++];
    const l = pool('ligne', r), got = add(save, l[Math.floor(rand() * l.length)].id);
    if (rand() < FOIL && !save.foil[got.id]) { save.foil[got.id] = 1; got.foil = true; } return got;
  }
  function add(save, id) {
    const lv = save.owned[id] || 0, c = D.BY_ID[id];
    if (lv >= D.MAX_LEVEL) { const s = D.RARITIES[c.r].salvage; save.scrap += s; save.jetons += DUP[c.r]; return { id, level: lv, salvage: s, jet: DUP[c.r] }; }
    save.owned[id] = lv + 1; return { id, level: lv + 1, isNew: lv === 0 };
  }
  // Comptoir : n'importe quelle carte contre des jetons, ou contre un bon de sa rareté
  function buy(save, id, bon = false) {
    const c = D.BY_ID[id]; if (!c || (save.owned[id] || 0) >= D.MAX_LEVEL) return null;
    if (bon) { if (c.r < 2 || save.bons[c.r - 2] < 1) return null; save.bons[c.r - 2]--; } else { if (save.jetons < PRICE[c.r]) return null; save.jetons -= PRICE[c.r]; }
    return add(save, id);
  }
  // Équipe relue carte par carte : seules restent les cartes possédées, du bon type et sans doublon
  function relit(o, f) {
    const own = (id, t) => (typeof id === 'string' && Object.hasOwn(D.BY_ID, id) && D.BY_ID[id].type === t && f.owned[id] ? id : null), int = (v, d, a, b) => (Number.isInteger(v) ? Math.max(a, Math.min(b, v)) : d), q = {};
    q.support = Array.isArray(o.support) ? [0, 1].map(i => own(o.support[i], 'appui')) : f.support; if (q.support[1] === q.support[0]) q.support = [q.support[0], null];
    q.deck = Array.isArray(o.deck) && o.deck.length === 3 ? o.deck.map(s => ['machine', 'pilote', 'equipement'].map((t, i) => own(Array.isArray(s) ? s[i] : null, t))) : f.deck;
    const seen = new Set(q.deck.flat()), once = id => { if (!id || seen.has(id)) return null; seen.add(id); return id; };
    q.aid = [0, 1, 2].map(i => { const a = Array.isArray(o.aid) && Array.isArray(o.aid[i]) ? o.aid[i] : []; return ['machine', 'pilote'].map((t, k) => { const l = [].concat(a[k] ?? []); return [0, 1, 2].map(j => once(own(l[j], t))); }); }); // avant la version 21 : une seule carte par emplacement
    q.ctrl = [0, 1, 2].map(i => int(o.ctrl?.[i], 1, 0, 3)); q.pref = [0, 1, 2].map(i => int(o.pref?.[i], -1, -1, 2)); return q;
  }
  // Quatre équipes gardées : celle en service vit dans la sauvegarde, les autres attendent dans `equipes`
  const CLES = ['deck', 'aid', 'support', 'ctrl', 'pref'];
  function equipe(save, n) {
    if (n === save.equipe) return; const copie = q => JSON.parse(JSON.stringify(Object.fromEntries(CLES.map(k => [k, q[k]])))); save.equipes[save.equipe] = copie(save);
    if (save.equipes[n]) Object.assign(save, copie(save.equipes[n])); save.equipe = n; save.equipes[n] = null;
  }
  // Force d'une unité, pour comparer deux montages d'un coup d'œil : elle suit les mêmes bonus que le combat
  function force(save, s) {
    const m = D.BY_ID[s[0]], p = D.BY_ID[s[1]], e = D.BY_ID[s[2]]; if (!m) return 0; const niv = c => 1 + .03 * ((save.owned[c.id] || 1) - 1);
    let k = Math.sqrt(m.hp * m.power * 100) * (1 + m.burst / 4000) * niv(m); if (p) k *= (1 + (p.aim + p.dodge) * .5 + (.22 + .05 * p.r) * .4 + (p.fav === m.weapon ? .12 : 0) + (m.duo === p.id ? .08 : 0)) * niv(p); if (e) k *= 1 + .03 * (e.r + 1) + .02 * (niv(e) - 1); return Math.round(k);
  }
  // Une sauvegarde importée est relue champ par champ.
  function sanitize(o) {
    const f = fresh(); if (!o || typeof o !== 'object' || o.v !== 1) return null;
    const int = (v, d, a, b) => (Number.isInteger(v) ? Math.max(a, Math.min(b, v)) : d);
    f.scrap = int(o.scrap, 0, 0, 1e9); f.pityP = int(o.pityP, 0, 0, 9); f.pityR = int(o.pityR, 0, 0, 49);
    f.rank = int(o.rank, 1, 1, 10); f.exp = int(o.exp, f.rank > 1 ? 40 : 0, 0, 240); f.top = int(o.top, f.rank, f.rank, 10); f.best = int(o.best, 0, 0, 1e6); f.wins = int(o.wins, 0, 0, 1e9); f.games = int(o.games, 0, 0, 1e9); f.auto = int(o.auto, f.games, 0, 1e6); f.mute = !!o.mute; f.zik = o.zik !== false; f.fps = o.fps !== false; f.help = !!o.help;
    for (const c of D.CARDS) { const n = int(o.owned && o.owned[c.id], 0, 0, D.MAX_LEVEL); if (n) f.owned[c.id] = n; else delete f.owned[c.id]; }
    if (!Array.isArray(o.support)) f.owned.depanneuse ??= 1; // parties d'avant les appuis : la Dépanneuse de départ est offerte
    Object.assign(f, relit(o, f)); f.equipe = int(o.equipe, 0, 0, 3); f.equipes = [0, 1, 2, 3].map(i => { const q = Array.isArray(o.equipes) && i !== f.equipe ? o.equipes[i] : null; return q && typeof q === 'object' && Array.isArray(q.deck) ? relit(q, { ...f, support: [null, null] }) : null; });
    f.stars = Array.isArray(o.stars) ? o.stars.slice(0, 50).map(n => int(n, 0, 0, 7)) : [];
    f.dur = Array.isArray(o.dur) ? o.dur.slice(0, 50).map((n, i) => (f.stars[i] & 1 ? int(n, 0, 0, 7) : 0)) : [];
    f.tuto = !!o.tuto; f.sol = ['sol', 'vide', 'quai', 'noeud', 'fosse', 'anneau', 'glace', 'serre'].includes(o.sol) ? o.sol : '';
    for (const c of D.CARDS) if (o.foil && o.foil[c.id] && f.owned[c.id]) f.foil[c.id] = 1;
    f.jetons = int(o.jetons, 0, 0, 1e6); f.bons = [0, 1].map(i => int(Array.isArray(o.bons) ? o.bons[i] : 0, 0, 0, 999)); f.feat = !!o.feat; f.grat = int(o.grat, 3, 0, 999);
    const q = o.sheet || {}; f.sheet = { n: int(q.n, 0, 0, 1e6), seed: int(q.seed, f.sheet.seed, 0, 2 ** 31), open: Array.isArray(q.open) ? [...new Set(q.open.filter(v => Number.isInteger(v) && v >= 0 && v < 12))].slice(0, 11) : [] };
    const z = o.season || {}; f.season = { n: int(z.n, 0, 0, 1e5), pts: int(z.pts, 0, 0, 1e5), games: int(z.games, 0, 0, 1e6) };
    // Souvenirs des équipages de Ligue : victoires, défaites, dernier résultat (1 gagné, 2 perdu)
    f.memo = Array.isArray(o.memo) ? o.memo.slice(0, 15).map(m => (Array.isArray(m) ? [int(m[0], 0, 0, 9999), int(m[1], 0, 0, 9999), int(m[2], 0, 0, 2)] : null)) : [];
    const al = o.alerte || {}; f.alerte = { w: int(al.w, 0, 0, 1e6), dmg: int(al.dmg, 0, 0, 1e7), palier: int(al.palier, 0, 0, 5), best: int(al.best, 0, 0, 1e6) };
    const b = o.jobs || {}; f.jobs = { day: int(b.day, 0, 0, 1e7), prog: [0, 1, 2].map(i => int(Array.isArray(b.prog) ? b.prog[i] : 0, 0, 0, 99)) };
    return f;
  }
  const api = { equipe, force, fresh, roll, sortie, SORTIE, add, buy, pool, sanitize, FOIL, PRICE, DUP, PITY_PROTO, PITY_RELIC };
  if (typeof module !== 'undefined') module.exports = api; else root.Gacha = api;
})(typeof window !== 'undefined' ? window : globalThis);
