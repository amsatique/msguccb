'use strict';
// Tirage et collection. Monnaie de jeu uniquement : aucun achat possible.
(function (root) {
  const D = typeof module !== 'undefined' ? require('./data.js') : { RARITIES, CARDS, BY_ID, MAX_LEVEL };
  const PITY_PROTO = 10, PITY_RELIC = 50, FOIL = .08, PRICE = [12, 30, 90, 220], DUP = [2, 5, 15, 40];
  const fresh = () => ({ v: 1, scrap: 1000, owned: { bricole: 1, palan: 1, chalumeau: 1, odile: 1, tiburce: 1, yelda: 1, depanneuse: 1 }, support: ['depanneuse', null], stars: [], aid: [0, 1, 2].map(() => [[null, null, null], [null, null, null]]), tuto: false, sol: '', foil: {}, auto: 0, exp: 0, top: 1, best: 0, jetons: 0, bons: [0, 0], feat: false, grat: 3, sheet: { n: 0, seed: Math.floor(Math.random() * 2 ** 31), open: [] }, season: { n: 0, pts: 0, games: 0 }, jobs: { day: 0, prog: [0, 0, 0] }, deck: [['bricole', 'odile', null], ['palan', 'tiburce', null], ['chalumeau', 'yelda', null]], ctrl: [1, 1, 1], pref: [-1, -1, -1], pityP: 0, pityR: 0, rank: 1, wins: 0, games: 0, mute: false, view: '3d', fps: true, help: false });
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
  // Une sauvegarde importée est relue champ par champ.
  function sanitize(o) {
    const f = fresh(); if (!o || typeof o !== 'object' || o.v !== 1) return null;
    const int = (v, d, a, b) => (Number.isInteger(v) ? Math.max(a, Math.min(b, v)) : d);
    f.scrap = int(o.scrap, 0, 0, 1e9); f.pityP = int(o.pityP, 0, 0, 9); f.pityR = int(o.pityR, 0, 0, 49);
    f.rank = int(o.rank, 1, 1, 10); f.exp = int(o.exp, f.rank > 1 ? 40 : 0, 0, 240); f.top = int(o.top, f.rank, f.rank, 10); f.best = int(o.best, 0, 0, 1e6); f.wins = int(o.wins, 0, 0, 1e9); f.games = int(o.games, 0, 0, 1e9); f.auto = int(o.auto, f.games, 0, 1e6); f.mute = !!o.mute; f.fps = o.fps !== false; f.view = o.view === '2d' ? '2d' : '3d'; f.help = !!o.help;
    for (const c of D.CARDS) { const n = int(o.owned && o.owned[c.id], 0, 0, D.MAX_LEVEL); if (n) f.owned[c.id] = n; else delete f.owned[c.id]; }
    // Parties d'avant les appuis : la Dépanneuse de départ est offerte.
    if (!Array.isArray(o.support)) f.owned.depanneuse ??= 1;
    else { const l = [0, 1].map(i => { const c = typeof o.support[i] === 'string' && Object.hasOwn(D.BY_ID, o.support[i]) ? D.BY_ID[o.support[i]] : null; return c && c.type === 'appui' && f.owned[c.id] ? c.id : null; }); if (l[1] === l[0]) l[1] = null; f.support = l; }
    f.stars = Array.isArray(o.stars) ? o.stars.slice(0, 20).map(n => int(n, 0, 0, 7)) : [];
    const types = ['machine', 'pilote', 'equipement'];
    if (Array.isArray(o.deck) && o.deck.length === 3) f.deck = o.deck.map(s => types.map((t, i) => { const c = Array.isArray(s) && typeof s[i] === 'string' && Object.hasOwn(D.BY_ID, s[i]) ? D.BY_ID[s[i]] : null; return c && c.type === t && f.owned[c.id] ? c.id : null; }));
    const own = (id, t) => (typeof id === 'string' && Object.hasOwn(D.BY_ID, id) && D.BY_ID[id].type === t && f.owned[id] ? id : null), seen = new Set(f.deck.flat());
    const once = id => { if (!id || seen.has(id)) return null; seen.add(id); return id; };
    f.aid = [0, 1, 2].map(i => { const a = Array.isArray(o.aid) && Array.isArray(o.aid[i]) ? o.aid[i] : []; return ['machine', 'pilote'].map((t, k) => { const l = [].concat(a[k] ?? []); return [0, 1, 2].map(j => once(own(l[j], t))); }); }); // avant la version 21 : une seule carte par emplacement
    f.ctrl = [0, 1, 2].map(i => int(o.ctrl?.[i], 1, 0, 3)); f.pref = [0, 1, 2].map(i => int(o.pref?.[i], -1, -1, 2));
    f.tuto = !!o.tuto; f.sol = ['sol', 'vide', 'quai', 'noeud', 'fosse', 'anneau'].includes(o.sol) ? o.sol : '';
    for (const c of D.CARDS) if (o.foil && o.foil[c.id] && f.owned[c.id]) f.foil[c.id] = 1;
    f.jetons = int(o.jetons, 0, 0, 1e6); f.bons = [0, 1].map(i => int(Array.isArray(o.bons) ? o.bons[i] : 0, 0, 0, 999)); f.feat = !!o.feat; f.grat = int(o.grat, 3, 0, 999);
    const q = o.sheet || {}; f.sheet = { n: int(q.n, 0, 0, 1e6), seed: int(q.seed, f.sheet.seed, 0, 2 ** 31), open: Array.isArray(q.open) ? [...new Set(q.open.filter(v => Number.isInteger(v) && v >= 0 && v < 12))].slice(0, 11) : [] };
    const z = o.season || {}; f.season = { n: int(z.n, 0, 0, 1e5), pts: int(z.pts, 0, 0, 1e5), games: int(z.games, 0, 0, 1e6) };
    const b = o.jobs || {}; f.jobs = { day: int(b.day, 0, 0, 1e7), prog: [0, 1, 2].map(i => int(Array.isArray(b.prog) ? b.prog[i] : 0, 0, 0, 99)) };
    return f;
  }
  const api = { fresh, roll, add, buy, pool, sanitize, FOIL, PRICE, DUP, PITY_PROTO, PITY_RELIC };
  if (typeof module !== 'undefined') module.exports = api; else root.Gacha = api;
})(typeof window !== 'undefined' ? window : globalThis);
