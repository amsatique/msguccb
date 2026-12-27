'use strict';
// Tirage et collection. Monnaie de jeu uniquement : aucun achat possible.
(function (root) {
  const D = typeof module !== 'undefined' ? require('./data.js') : { RARITIES, CARDS, BY_ID, MAX_LEVEL };
  const PITY_PROTO = 10, PITY_RELIC = 50;
  const fresh = () => ({ v: 1, scrap: 1000, owned: { bricole: 1, palan: 1, chalumeau: 1, odile: 1, tiburce: 1, yelda: 1, depanneuse: 1 }, support: ['depanneuse', null], stars: [], deck: [['bricole', 'odile', null], ['palan', 'tiburce', null], ['chalumeau', 'yelda', null]], pityP: 0, pityR: 0, rank: 1, wins: 0, games: 0, mute: false, view: '3d', fps: true, help: false });
  function roll(save, rand) {
    save.pityP++; save.pityR++;
    let r = 0, x = rand();
    for (const q of D.RARITIES) { if (x < q.rate) { r = q.id; break; } x -= q.rate; r = q.id; }
    if (save.pityR >= PITY_RELIC) r = 3; else if (save.pityP >= PITY_PROTO) r = Math.max(r, 2);
    if (r >= 2) save.pityP = 0; if (r === 3) save.pityR = 0;
    const pool = D.CARDS.filter(c => c.r === r), c = pool[Math.floor(rand() * pool.length)];
    return add(save, c.id);
  }
  function add(save, id) {
    const lv = save.owned[id] || 0, c = D.BY_ID[id];
    if (lv >= D.MAX_LEVEL) { const s = D.RARITIES[c.r].salvage; save.scrap += s; return { id, level: lv, salvage: s }; }
    save.owned[id] = lv + 1; return { id, level: lv + 1, isNew: lv === 0 };
  }
  // Une sauvegarde importée est relue champ par champ.
  function sanitize(o) {
    const f = fresh(); if (!o || typeof o !== 'object' || o.v !== 1) return null;
    const int = (v, d, a, b) => (Number.isInteger(v) ? Math.max(a, Math.min(b, v)) : d);
    f.scrap = int(o.scrap, 0, 0, 1e9); f.pityP = int(o.pityP, 0, 0, 9); f.pityR = int(o.pityR, 0, 0, 49);
    f.rank = int(o.rank, 1, 1, 10); f.wins = int(o.wins, 0, 0, 1e9); f.games = int(o.games, 0, 0, 1e9); f.mute = !!o.mute; f.fps = o.fps !== false; f.view = o.view === '2d' ? '2d' : '3d'; f.help = !!o.help;
    for (const c of D.CARDS) { const n = int(o.owned && o.owned[c.id], 0, 0, D.MAX_LEVEL); if (n) f.owned[c.id] = n; else delete f.owned[c.id]; }
    // Parties d'avant les appuis : la Dépanneuse de départ est offerte.
    if (!Array.isArray(o.support)) f.owned.depanneuse ??= 1;
    else { const l = [0, 1].map(i => { const c = typeof o.support[i] === 'string' && Object.hasOwn(D.BY_ID, o.support[i]) ? D.BY_ID[o.support[i]] : null; return c && c.type === 'appui' && f.owned[c.id] ? c.id : null; }); if (l[1] === l[0]) l[1] = null; f.support = l; }
    f.stars = Array.isArray(o.stars) ? o.stars.slice(0, 10).map(n => int(n, 0, 0, 7)) : [];
    const types = ['machine', 'pilote', 'equipement'];
    if (Array.isArray(o.deck) && o.deck.length === 3) f.deck = o.deck.map(s => types.map((t, i) => { const c = Array.isArray(s) && typeof s[i] === 'string' && Object.hasOwn(D.BY_ID, s[i]) ? D.BY_ID[s[i]] : null; return c && c.type === t && f.owned[c.id] ? c.id : null; }));
    return f;
  }
  const api = { fresh, roll, add, sanitize, PITY_PROTO, PITY_RELIC };
  if (typeof module !== 'undefined') module.exports = api; else root.Gacha = api;
})(typeof window !== 'undefined' ? window : globalThis);
