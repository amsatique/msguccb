'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const D = require('../data.js'), E = require('../engine.js'), G = require('../gacha.js');
const play = (o) => { const s = E.create(o); s.units.forEach(u => (u.ctrl = 2)); while (s.over === null) { E.step(s); s.fx.length = 0; } return s; };
assert.equal(new Set(D.CARDS.map(c => c.id)).size, D.CARDS.length);
assert(Math.abs(D.RARITIES.reduce((n, r) => n + r.rate, 0) - 1) < 1e-9);
assert.equal(E.deckError(G.fresh().deck), null);
// Déterminisme
const o = { decks: [G.fresh().deck, E.enemyDeck(5, E.rng(3))], map: 1, seed: 9 };
assert.deepEqual(play(o).gauge, play(o).gauge);
// Garanties et taux du tirage
const s = G.fresh(), r = E.rng(1), n = [0, 0, 0, 0]; let p = 0, q = 0;
for (let i = 0; i < 20000; i++) { const c = D.BY_ID[G.roll(s, r).id]; n[c.r]++; p = c.r >= 2 ? 0 : p + 1; q = c.r === 3 ? 0 : q + 1; assert(p < 10 && q < 50); }
console.log('Tirages observés (garanties comprises) :', n.map(x => (x / 200).toFixed(1) + ' %').join(' / '));
// Import hostile
assert.equal(G.sanitize({ v: 2 }), null);
const bad = G.sanitize({ v: 1, scrap: 'x', owned: { bricole: 99 }, deck: [['__proto__', 'odile', 'plaque'], 0, null] });
assert.equal(bad.owned.bricole, 5); assert.equal(bad.deck[0][0], null);
for (let k = 1; k <= 10; k++) for (let i = 0; i < 30; i++) assert.equal(E.deckError(E.enemyDeck(k, E.rng(i * 31 + k))), null);
// Le service worker met en cache chaque fichier de la page
const dir = path.join(__dirname, '..'), sw = fs.readFileSync(dir + '/sw.js', 'utf8'), html = fs.readFileSync(dir + '/index.html', 'utf8');
for (const [, f] of html.matchAll(/(?:src|href)="([^"#]+)"/g)) { assert(sw.includes(`'${f}'`), f + ' absent de sw.js'); assert(fs.existsSync(dir + '/' + f), f); }
console.log('Tests OK');
