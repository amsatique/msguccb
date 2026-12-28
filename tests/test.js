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
assert.equal(G.sanitize({ v: 2 }), null); assert.equal(G.sanitize({ v: 1 }).view, '3d');
// Anciennes parties : rien n'est perdu, la Dépanneuse est ajoutée
const old = G.fresh(); old.scrap = 777; old.owned.vieillereine = 2; delete old.support; delete old.stars; delete old.owned.depanneuse;
const up = G.sanitize(JSON.parse(JSON.stringify(old))); assert.equal(up.scrap, 777); assert.equal(up.owned.vieillereine, 2); assert.equal(up.owned.depanneuse, 1); assert.deepEqual(up.deck, old.deck);
assert.deepEqual(G.sanitize({ ...G.fresh(), support: ['odile', '__proto__'], stars: [9, 'x'] }).support, [null, null]);
const bad = G.sanitize({ v: 1, scrap: 'x', owned: { bricole: 99 }, deck: [['__proto__', 'odile', 'plaque'], 0, null] });
assert.equal(bad.owned.bricole, 5); assert.equal(bad.deck[0][0], null);
for (let k = 1; k <= 10; k++) for (let i = 0; i < 30; i++) assert.equal(E.deckError(E.enemyDeck(k, E.rng(i * 31 + k))), null);
const PR = require('../portraits.js'); D.PILOTS.forEach(c => assert(PR.draw(c.id).length > 800 && !/undefined|NaN/.test(PR.draw(c.id)), 'portrait ' + c.id));
// Le service worker met en cache chaque fichier de la page
const dir = path.join(__dirname, '..'), sw = fs.readFileSync(dir + '/sw.js', 'utf8'), html = fs.readFileSync(dir + '/index.html', 'utf8');
for (const [, f] of html.matchAll(/(?:src|href)="([^"#]+)"/g)) { assert(sw.includes(`'${f}'`), f + ' absent de sw.js'); assert(fs.existsSync(dir + '/' + f), f); }
// Appuis : cadence exigée, un seul appel, chaque effet fonctionne
for (const c of D.SUPPORTS) {
  const s = E.create({ decks: [G.fresh().deck, G.fresh().deck], supports: [[c.id], []] }), [a, b] = [s.units[0], s.units[3]];
  assert.equal(E.support(s, 0, 0), false, 'cadence ' + c.id); s.lvl[0] = 5; a.hp = 100; b.lock = 1; a.target = b; if (c.effect === 'revive') a.dead = 5;
  const en = a.en, hp = b.hp; assert(E.support(s, 0, 0), c.id); assert.equal(E.support(s, 0, 0), false);
  assert({ heal: a.hp > 100, energy: a.en > en, smoke: b.lock === 0 && E.on(s, 1, 'smoke'), slow: E.on(s, 1, 'slow'), shield: E.on(s, 0, 'shield'), strike: b.hp < hp, revive: a.dead < 1, lock: a.lock === 1 }[c.effect], c.id);
}
const { MISSIONS, Campaign } = require('../campaign.js'); assert.equal(MISSIONS.length, 10);
for (const m of MISSIONS) { assert(m.foe.every(s => s[0] && s[1])); [...m.foe.flat(), ...m.sup, m.who].forEach(id => assert(!id || D.BY_ID[id], id)); }
{ const c = Campaign.setup(2), s = E.create({ decks: [G.fresh().deck, c.foe], goal: 'hold', time: .1, gauge: c.gauge }); while (s.over === null) E.step(s); assert.equal(s.over, 0, 'tenir'); }
assert(sw.includes(`'rupture-${D.VERSION.n}'`), 'VERSION (data.js) et CACHE (sw.js) doivent avoir le même numéro');
for (const id of D.MODELES) { assert(D.BY_ID[id], id); assert(sw.includes(`'${id}'`), id + ' absent de sw.js'); for (const e of ['bin', 'webp', 'b.bin', 'b.webp'].map(e => e.replace(/^b\./, '-b.'))) assert(fs.existsSync(`${dir}/modeles/${id}${e[0] === '-' ? '' : '.'}${e}`), id + '.' + e); }
console.log('Tests OK');
