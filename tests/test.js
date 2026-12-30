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
// Carte de sortie : toutes les raretés, garanties du tirage intactes
for (const win of [false, true]) { const v = G.fresh(), k = [0, 0, 0, 0], x = E.rng(4); for (let i = 0; i < 20000; i++) k[D.BY_ID[G.sortie(v, x, win).id].r]++; G.SORTIE[+win].forEach((p, i) => assert(Math.abs(k[i] / 20000 - p) < .015, 'taux de sortie')); assert.equal(v.pityP + v.pityR, 0); }
// Radio : quatre répliques par pilote ; la musique coupée le reste après un import
{ const R = new Function(fs.readFileSync(path.join(__dirname, '../radio.js'), 'utf8').split('const Radio')[0] + 'return REPLIQUES')(); assert.deepEqual(Object.keys(R).sort(), D.PILOTS.map(p => p.id).sort()); assert(Object.values(R).every(l => l.length === 4 && l.every(q => q.length > 3 && q.length < 60))); assert.equal(G.sanitize({ ...G.fresh(), zik: false }).zik, false); assert.equal(G.sanitize({ ...G.fresh(), zik: undefined }).zik, true); }
// Bélier de siège : ouvre toutes les machines adverses, jamais les siennes
{ const b = E.create({ decks: [G.fresh().deck, E.enemyDeck(5, E.rng(3))], seed: 2, supports: [['belier', null], []] }); b.lvl[0] = 1; assert(!E.support(b, 0, 0)); b.lvl[0] = 2; assert(E.support(b, 0, 0)); assert(b.units.every(u => (u.open > 0) === !!u.team)); assert(!E.support(b, 0, 0)); }
// Import hostile
assert.equal(G.sanitize({ v: 2 }), null); assert(!('view' in G.sanitize({ v: 1, view: '2d' })));
// Anciennes parties : rien n'est perdu, la Dépanneuse est ajoutée
const old = G.fresh(); old.scrap = 777; old.owned.vieillereine = 2; delete old.support; delete old.stars; delete old.owned.depanneuse;
const up = G.sanitize(JSON.parse(JSON.stringify(old))); assert.equal(up.scrap, 777); assert.equal(up.owned.vieillereine, 2); assert.equal(up.owned.depanneuse, 1); assert.deepEqual(up.deck, old.deck);
assert.deepEqual(G.sanitize({ ...G.fresh(), support: ['odile', '__proto__'], stars: [9, 'x'] }).support, [null, null]);
const bad = G.sanitize({ v: 1, scrap: 'x', owned: { bricole: 99 }, deck: [['__proto__', 'odile', 'plaque'], 0, null] });
assert.equal(bad.owned.bricole, 5); assert.equal(bad.deck[0][0], null);
for (let k = 1; k <= 10; k++) for (let i = 0; i < 30; i++) assert.equal(E.deckError(E.enemyDeck(k, E.rng(i * 31 + k))), null);
D.PILOTS.forEach(c => assert(fs.existsSync(`${__dirname}/../pilotes/${c.id}.webp`), 'portrait ' + c.id));
// Le service worker met en cache chaque fichier de la page
const dir = path.join(__dirname, '..'), sw = fs.readFileSync(dir + '/sw.js', 'utf8'), html = fs.readFileSync(dir + '/index.html', 'utf8');
for (const [, f] of html.matchAll(/(?:src|href)="([^"#]+)"/g)) { assert(sw.includes(`'${f}'`), f + ' absent de sw.js'); assert(fs.existsSync(dir + '/' + f), f); }
// Appuis : cadence exigée, un seul appel, chaque effet fonctionne
for (const c of D.SUPPORTS) {
  const s = E.create({ decks: [G.fresh().deck, G.fresh().deck], supports: [[c.id], []] }), [a, b] = [s.units[0], s.units[3]];
  assert.equal(E.support(s, 0, 0), false, 'cadence ' + c.id); s.lvl[0] = 5; a.hp = 100; b.lock = 1; a.target = b; if (c.effect === 'revive') a.dead = 5;
  const en = a.tp; assert(E.support(s, 0, 0), c.id); assert.equal(E.support(s, 0, 0), false); const pose = k => s.sol.some(q => q.k === k && q.team === 0);
  assert({ soin: a.hp > 100, energie: a.tp > en, nuage: pose('nuage'), filet: E.on(s, 1, 'slow'), murs: s.obs.filter(o => o.mur).length === 3, barrage: s.sol.filter(q => q.k === 'obus').length === 3, boulet: pose('boulet'), phares: E.on(s, 0, 'phares'), dock: pose('dock'), revive: a.dead < 1, lock: a.lock === 1, open: b.open > 0 && !a.open }[c.effect], c.id); assert(!c.force || c.force(c.val).length > 2);
}
// Règles des Appuis, une par une
{
  const banc = (id, f) => { const s = E.create({ decks: [G.fresh().deck, G.fresh().deck], supports: [[id], []], skill: [0, 0] }); s.lvl[0] = 5; s.units.forEach((u, i) => { u.ctrl = 0; u.hp = u.maxhp = 1e4; u.cool = 1e9; u.don = null; Object.assign(u, { x: u.team ? 900 : 200, y: 120 + 200 * u.i }); u.tx = u.x; u.ty = u.y; u.speed = 0; }); f?.(s, s.units); assert(E.support(s, 0, 0), id); return [s, ...s.units]; }, passe = (s, t) => { for (let i = 0; i < t * 30; i++) { E.step(s); s.fx.length = 0; } };
  { const [, a, b] = banc('depanneuse', (s, u) => { u[1].hp = 2000; u[1].open = 4; u[0].hp = 6000; }); assert(b.hp > 5000 && !b.open && a.hp === 6000, 'la plus abîmée'); }
  { const [, a, b] = banc('batterie', (s, u) => { u.forEach(q => (q.tp = 0)); u[1].tx += 200; }); assert(a.tp === 3 && b.tp === 1, 'à l’arrêt'); }
  { const [s, a,, , e] = banc('vapeur', (s, u) => { u[0].x = u[0].tx = 220; u[0].y = u[0].ty = 320; }); const q = s.sol[0]; assert(Math.hypot(a.x - q.x, a.y - q.y) < q.r); passe(s, .2); assert(a.cache > 0, 'invisible'); a.tirT = 1.3; passe(s, .3); assert.equal(a.cache, 0, 'vue après un tir'); passe(s, 10); assert(!s.sol.length && !a.cache); void e; }
  { const ecart = u => Math.abs(u[3].y - u[5].y); let d; const [, ...u] = banc('filet', (s, u) => { d = ecart(u); }); assert(ecart(u) < d - 100, 'regroupées'); }
  { const [s, a] = banc('blindage'); assert(E.blocked(s, s.units[3], a) && !E.blocked(s, a, s.units[3]), 'mur à sens unique'); passe(s, 9); assert(!s.obs.some(o => o.mur), 'mur retiré'); assert(!E.blocked(s, a, { x: a.x, y: a.y + 1 })); }
  { const [s,,,, e, f, g] = banc('barrage'); f.x = f.tx = 700; passe(s, 2); assert(e.hp < e.maxhp && f.hp === f.maxhp && g.hp < g.maxhp, 'qui bouge l’évite'); assert(s.appui[0].d > 0); }
  { const [s,,,, e, f] = banc('grue', (s, u) => { u[4].x = u[4].tx = 700; }); passe(s, 3.3); assert(e.hp < e.maxhp && f.hp === f.maxhp, 'boulet'); assert(!s.sol.length); }
  { const [s, a, , , e] = banc('projecteurs', (s, u) => { s.obs.push({ x: 550, y: 120, r: 60 }); u[3].cache = 5; }); assert(!E.blocked(s, a, e) && E.blocked(s, e, a), 'une seule équipe'); passe(s, 10); assert(E.blocked(s, a, e)); }
  { const [s, , b] = banc('dock', (s, u) => { u[1].hp = 1000; u[0].y = u[0].ty = 30; u[0].hp = 1000; }); passe(s, 5); assert(b.hp > 2500 && s.units[0].hp === 1000, 'dans la zone seulement'); }
  { const [s, a, b] = banc('remorqueur', (s, u) => { u[1].dead = 9; u[0].x = u[0].tx = 600; u[2].hp = 5000; }); passe(s, .2); assert(!b.dead && Math.hypot(a.x - b.x, a.y - b.y) < 90, 'à côté de la plus solide'); }
}
// Règles des lieux : chacune se déclenche, touche les deux équipes, et reste coupée à l'entraînement
{
  const lieu = (map, f) => { const s = E.create({ decks: [G.fresh().deck, G.fresh().deck], map, lieu: true, skill: [0, 0] }); s.units.forEach((u, i) => { u.ctrl = 0; u.hp = u.maxhp = 1e5; u.don = null; u.cool = 1e9; u.speed = 0; Object.assign(u, { x: u.team ? 1000 : 200, y: 120 + 200 * u.i }); u.tx = u.x; u.ty = u.y; }); f?.(s, s.units); return s; }, passe = (s, t) => { for (let i = 0; i < t * 30; i++) { E.step(s); s.units.forEach(u => (u.cool = 1e9)); } };
  for (const m of D.MAPS) assert(D.LIEUX[m.theme]?.text.length < 130, m.theme); assert.equal(E.create({ decks: [G.fresh().deck, G.fresh().deck], drill: true, lieu: true }).lieu, null);
  { const s = lieu(0), n = s.obs.length; passe(s, 16); assert.equal(s.obs.length, n + 1, 'conteneur posé'); assert(s.sol.some(q => q.k === 'caisson')); passe(s, 100); assert(s.obs.length <= n + 3, 'conteneurs repris'); }
  { const s = lieu(1), u = s.units[0]; const avant = u.nuit; passe(s, 16); assert(!avant && u.nuit > 0 && s.units[3].nuit > 0, 'coupure pour tous'); passe(s, 7); assert.equal(u.nuit, 0, 'courant revenu'); }
  { const s = lieu(2); passe(s, 60); assert(s.units.some(u => u.hp < u.maxhp), 'presse'); }
  { const s = lieu(3), q = s.sol.find(q => q.k === 'debris'), x = q.x; assert(s.obs.includes(q.o)); passe(s, 3); assert(q.x > x + 60 && q.o.x === q.x, 'dérive'); }
  { const s = lieu(4, (s, u) => { u[0].speed = 200; }), [a, b] = s.units; for (let i = 0; i < 300; i++) { a.tx = i % 60 < 30 ? 500 : 200; passe(s, 1 / 30); } assert(a.hp === a.maxhp && b.hp < b.maxhp && s.units[3].hp < 1e5, 'glace sous les immobiles'); }
  { const s = lieu(5, (s, u) => { u[0].x = u[0].tx = 290; u[0].y = u[0].ty = 470; }), a = s.units[0], q = s.sol.find(q => q.x === 290); passe(s, .3); assert(a.cache > 0 && !s.units[1].cache, 'cachée'); a.tirT = 1; passe(s, .2); assert(q.pousse > 11 && !a.cache, 'fauchée'); passe(s, 13); assert(a.cache > 0, 'repoussée'); }
}
// Quatre postures en cercle, diagonales neutres, postures absentes refusées
for (let i = 0; i < 4; i++) { assert(E.affinity(i, (i + 1) % 4) > 1 && E.affinity((i + 1) % 4, i) < 1); assert.equal(E.affinity(i, (i + 2) % 4), 1); assert.equal(E.affinity(i, i), 1); }
for (const m of D.MACHINES) assert(m.modes.length === 4 && m.modes.filter(Boolean).length >= 3 && (m.r < 2 || m.modes.every(Boolean)), m.id);
{ const s = E.create({ decks: [G.fresh().deck, G.fresh().deck] }), u = s.units[0]; assert.equal(E.setStance(u, 2), false, 'bricole sans Fracas'); assert(E.setStance(u, 3)); assert.equal(E.setStance(u, 0), false, 'délai'); }
// Manœuvres : cadence, points, réglage sans cible, majeure plus forte ; pilote automatique
for (const m of D.MACHINES) { assert(m.ops.length >= 2 && m.ops.length <= 3 && m.ops.every(o => o.tp >= 1 && o.tp <= E.TP_MAX - 2 && o.label.length < 9), m.id); if (m.r > 1) assert.equal(m.ops.length, 3); }
assert.equal(new Set(D.MACHINES.flatMap(m => m.ops.filter(o => !o.boost).map(o => o.name))).size, D.MACHINES.flatMap(m => m.ops.filter(o => !o.boost)).length, 'noms de Rupture uniques');
{
  const dk = [['pilon', 'gaspard', null], ...G.fresh().deck.slice(1)], s = E.create({ decks: [dk, dk] }), [u, , , e] = s.units; u.tp = 10;
  assert.equal(E.rupture(s, u, 1), false, 'cadence'); s.lvl[0] = 4; assert(E.rupture(s, u, 1)); assert(u.bstT > 0 && u.tp === 9 && !s.duel); assert.equal(E.canOp(s, u, 1), false, 'pas deux fois');
  u.tp = 10; assert.equal(E.canOp(s, u, 2), false, 'sans cible'); u.lock = 1; u.lockOn = e; const a = E.estimate(s, u, e, 0), b = E.estimate(s, u, e, 2); assert(b.dmg > a.dmg * 1.25 && b.acc < a.acc); assert(E.rupture(s, u, 2)); assert.equal(s.duel.i, 2); assert.equal(u.tp, 10 - u.m.ops[2].tp);
  assert.equal(E.autoLevel(0), 1); assert.equal(E.autoLevel(9999), 10); assert(E.autoSkill(10) < 1); assert.equal(G.sanitize({ v: 1, games: 30 }).auto, 30);
  for (const t of [0, 1, 2]) { const s = E.create({ decks: [dk, dk], seed: 5 }); s.tactic = t; s.units.forEach(q => (q.ctrl = 2)); while (s.over === null) { E.step(s); s.fx.length = 0; } }
}
// Compétences d'escorte : muettes avant la cadence 3, puis chacune a son effet
{
  const deck = G.fresh().deck, mk = (m, p) => { const s = E.create({ decks: [deck, deck], aids: [[[m, p]], []] }), [u, , , e] = s.units; Object.assign(u, { x: 300, y: 60, hp: 400, tp: 2, lock: 0 }); Object.assign(e, { x: 420, y: 60, lock: .9, tp: 0 }); return [s, u, e]; };
  for (const c of [...D.MACHINES, ...D.PILOTS]) assert(c.esc && c.esc.name.length < 15 && !/undefined|NaN/.test(c.esc.text), c.id);
  for (const [id, ok] of [['vieillereine', (s, u) => u.hp > 405], ['braisier', (s, u) => u.tp > 2 && s.units[1].tp > 2], ['pilon', (s, u, e) => e.brk?.[0] === 'speed'], ['noctuelle', (s, u, e) => e.brk?.[0] === 'lock' && e.lock < .3]]) for (const lv of [2, 3]) {
    const [s, u, e] = mk(id, 'maud'); s.lvl[0] = lv; s.drill = true; for (const q of [...s.units, ...s.aids]) q.power = 0; assert(E.callAid(s, u)); for (let i = 0; i < 15; i++) E.step(s); assert.equal(!!ok(s, u, e), lv === 3, id + ' cadence ' + lv);
  }
  const duo = (p, f) => { const [s, u, e] = mk('pelle', p); s.lvl[0] = 3; Object.assign(u, { lock: .3, lockOn: e, tp: 9 }); const a = E.estimate(s, u, e).acc, b = E.estimate(s, u, e, 0, u.strs).acc, xp = s.xp[0]; assert(E.rupture(s, u, 0, u.strs)); assert(f(s, u, b - a, xp), 'soutien ' + p); };
  duo('maud', (s, u) => u.hp > 400); duo('hermance', (s, u) => u.tp > 9 - u.m.ops[0].tp - E.STR_TP); duo('nadja', (s, u) => u.lock > .4); duo('ruben', (s, u, d, xp) => s.xp[0] > xp); duo('sorel', (s, u, d) => d > .1);
}
// Armes par posture, escorte à trois emplacements, consigne du Renfort, cible d'entraînement
for (const m of D.MACHINES) assert(m.arms.length === 4 && m.arms.every(w => D.WEAPONS[w]) && m.arms.some((w, i) => m.modes[i] && w !== m.weapon) && m.arms.some((w, i) => m.modes[i] && w === m.weapon), 'armes ' + m.id);
{
  const deck = G.fresh().deck, s = E.create({ decks: [deck, deck], aids: [[[['pelle', 'cabestan', 'crecelle'], ['maud', 'sorel']]], []], drill: true }), [u] = s.units, foe = s.units[3], x = foe.x;
  assert.equal(u.w.id, 'rivet'); const large = E.reach(u); assert(E.setStance(u, 1)); assert.equal(u.w.id, 'torche'); assert(E.reach(u) < large); s.lvl[0] = 2;
  const vus = []; for (let k = 0; k < 3; k++) { assert(E.callAid(s, u)); vus.push(u.tro.m.id); assert.equal(E.callAid(s, u), false, 'un seul à la fois'); if (!k) { assert(E.orderAid(s, u)); const p = [u.tro.x, u.tro.y]; for (let i = 0; i < 60; i++) E.step(s); assert.deepEqual([u.tro.x, u.tro.y], p, 'tient la position'); } for (let i = 0; i < 30 * 9.2; i++) E.step(s); }
  assert.deepEqual(vus, ['pelle', 'cabestan', 'crecelle']); assert.equal(E.orderAid(s, u), false); assert.equal(foe.x, x, 'cible immobile'); assert.equal(u.hp, u.maxhp);
  const e = foe; Object.assign(u, { lock: 1, lockOn: e, tp: 10 }); assert(E.rupture(s, u, 0, [u.strs[0]])); assert.deepEqual(E.readyStr(u).map(q => q.c.id), ['sorel'], 'l’autre reste disponible');
}
// Escouades : renfort, soutien, parade, percée, talents
{
  const deck = G.fresh().deck, s = E.create({ decks: [deck, deck], aids: [[['pelle', 'maud']], []] }), [u, , , e] = s.units;
  assert.equal(E.callAid(s, u), false, 'cadence exigée'); s.lvl[0] = 2; assert(E.callAid(s, u)); assert.equal(E.callAid(s, u), false, 'recharge');
  assert(!s.units.includes(u.tro) && !u.tro.dead); for (let i = 0; i < 30 * 10; i++) E.step(s); assert(u.tro.dead, 'le renfort repart'); assert.equal(s.count.renfort, 1);
  assert.equal(E.strike(s, u), false, 'percée sans visée'); u.dead = e.dead = 0; Object.assign(u, { x: 300, y: 60, a: 0, lock: 1, lockOn: e, tp: 0 }); Object.assign(e, { x: 420, y: 60, hp: e.maxhp }); const hp = e.hp; s.rand = () => .1; assert.equal(E.strike(s, u), false, 'percée sur cible fermée'); e.open = 5; assert(E.strike(s, u)); assert(e.hp < hp && !u.lock && e.brkT > 0, 'percée');
  const q = u.strs; Object.assign(u, { lock: .5, lockOn: e, tp: 10 }); const solo = E.estimate(s, u).dmg, duo = E.estimate(s, u, e, 0, q).dmg; assert(duo > solo * 1.15, 'soutien offensif'); assert(E.rupture(s, u, 0, q)); assert(q[0].cd > 0 && s.duel && u.tp === 10 - u.m.ops[0].tp - E.STR_TP); assert(E.estimate(s, u, e, 0, [], q).dmg < solo, 'soutien défensif');
}
// Ouverture : à chaque quart de coque, la visée repart de bas, puis l'état expire
{
  const deck = G.fresh().deck, s = E.create({ decks: [deck, deck], drill: true }), [u, , , e] = s.units; Object.assign(u, { x: 300, y: 100, tx: 300, ty: 100, a: 0, cool: 0 }); Object.assign(e, { x: 420, y: 100, tx: 420, ty: 100 }); s.rand = () => .1;
  e.hp = e.maxhp * .752; Object.assign(u, { lock: .9, lockOn: e }); for (let i = 0; i < 90 && !e.open; i++) E.step(s); assert(e.open > 0 && u.lock < .5, 'ouverte'); assert.equal(E.canStrike(u), false, 'visée à refaire');
  u.power = 0; for (let i = 0; i <= 30 * E.OPEN; i++) E.step(s); assert.equal(e.open, 0, 'se referme'); assert.equal(u.lock, 1); assert.equal(E.canStrike(u), false);
}
// Duel : tout est figé ; le joueur choisit sa défense, le pilote automatique et l'adversaire répondent seuls
{
  const deck = G.fresh().deck, mk = human => { const s = E.create({ decks: [deck, deck], aids: [[[['pelle'], ['maud', 'sorel']]], []], human }), [u, , , e] = s.units; u.power = 0; u.tp = 5; Object.assign(e, { lock: 1, lockOn: u, tp: 10 }); return [s, u, e]; };
  let [s, u, e] = mk(true); assert(E.rupture(s, e)); assert(s.duel.wait); const t = s.t, x = s.units.map(q => q.x); for (let i = 0; i < 300; i++) E.step(s); assert.equal(s.t, t); assert.deepEqual(s.units.map(q => q.x), x); assert(s.duel.wait, 'attend le joueur'); assert.equal(E.rupture(s, e), false, 'un duel à la fois');
  assert(E.defend(s, u.strs)); assert.equal(E.defend(s, []), false); assert.equal(u.tp, 3); assert.equal(s.count.parade, 1); for (let i = 0; i < 30 * E.WIND + 2; i++) E.step(s); assert.equal(s.duel, null); assert(s.t > t && s.fx.some(f => f.k === 'rupture')); assert(u.strs.every(q => q.cd > 0));
  [s, u, e] = mk(true); u.tp = 0; assert(E.rupture(s, e)); assert.equal(s.duel.wait, false, 'rien à choisir'); [s, u, e] = mk(true); u.ctrl = 2; E.rupture(s, e); assert.equal(s.duel.wait, false); [s, u, e] = mk(false); E.rupture(s, e); assert.equal(s.duel.wait, false);
  [s, u, e] = mk(true); u.tp = 1; E.rupture(s, e); E.defend(s, u.strs); assert.equal(u.tp, 0, 'seulement ce qui est payable'); assert.equal(s.duel.def.length, 1);
}
// Semi-auto : l'IA change de posture et lance les manœuvres, sans déplacer ni percer ; la priorité est respectée
{
  const dk = [['pilon', 'gaspard', null], ...G.fresh().deck.slice(1)], run = (pref, ctrl = 3) => { const s = E.create({ decks: [dk, dk], drill: true, seed: 3 }), [u, , , e] = s.units, seen = new Set(), st = new Set(); Object.assign(u, { x: 300, y: 100, tx: 300, ty: 100, ctrl, pref, power: 0 }); Object.assign(e, { x: 480, y: 100, tx: 480, ty: 100, maxhp: 1e7, hp: 1e7 }); s.lvl[0] = 4; for (let i = 0; i < 30 * 60; i++) { u.tp = 10; e.open = i > 1500 ? 5 : 0; E.step(s); st.add(u.stance); for (const f of s.fx) if ((f.k === 'wind' || f.k === 'boost') && f.u === u) seen.add(f.op.label); s.fx.length = 0; } return { seen: [...seen], st, u, s }; };
  const f = run(0); assert.deepEqual(f.seen, ['Frappe']); assert.deepEqual([...f.st], [3], "Garde bat l’Assaut d’en face"); assert(Math.hypot(f.u.x - 300, f.u.y - 100) < 1, 'le joueur déplace'); assert.equal(f.s.count.percee, 0, 'le joueur perce'); assert.deepEqual(run(2).seen, ['Majeure']); assert(run(1).seen.includes(D.BY_ID.pilon.ops[1].label)); assert.deepEqual(run(0, 1).seen, []);
}
// Majeure : pleine puissance avec l'arme favorite du pilote ou son duo
{ const dmg = (m, p) => { const s = E.create({ decks: [[[m, p, null]], [['cabestan', 'odile', null]]] }), [u, e] = s.units; u.burst = 100; u.power = 1; return E.estimate(s, u, e, 2).dmg / E.estimate(s, u, e, 0).dmg; }; assert(Math.abs(dmg('pilon', 'anselme') / dmg('pilon', 'odile') - 1 / E.MISFIT) < .02); assert(E.suited(D.BY_ID.cabestan_as, D.BY_ID.ruben)); }
assert.deepEqual(G.sanitize({ v: 1, ctrl: [3, 9, 'x'], pref: [2, -5] }).ctrl, [3, 3, 1]); assert.deepEqual(G.sanitize({ v: 1, pref: [2, -5] }).pref, [2, -1, -1]);
for (const p of D.PILOTS) assert.equal(D.MACHINES.filter(m => m.duo === p.id).length, D.PILOTS.indexOf(p) < 20 ? 1 : 0, 'une machine d’as pour ' + p.id);
for (const m of D.MACHINES.filter(m => m.r > 1)) assert(m.ops.length === 3 && m.ops.every(o => o.name), m.id);
// Cor d'appel : le Renfort reste plus longtemps
{
  const mk = q => E.create({ decks: [[['bricole', 'odile', q]], [['palan', 'tiburce', null]]], aids: [[[['pelle'], []]], []] });
  const left = q => { const s = mk(q); s.lvl[0] = 2; E.callAid(s, s.units[0]); return s.units[0].tro.left; }; assert(left('cor') > left(null) * (.99 + D.BY_ID.cor.v));
}
for (const p of D.PILOTS) assert(p.don && p.don.v > 0 && p.don.name && p.don.text && p.don.aide.length < 36 && !/undefined|NaN/.test(D.donText(p.don)), 'don ' + p.id);
assert.equal(new Set(D.PILOTS.map(p => p.don.k)).size, D.PILOTS.length, 'un don différent par pilote');
for (const m of D.MACHINES) if (m.model) assert(D.MODELES.includes(m.model) && D.BY_ID[m.duo].type === 'pilote', m.id);
assert(E.aidError(G.fresh().deck, [['bricole', null]]) && E.aidError(G.fresh().deck, [[['braisier', 'vieillereine', 'noctuelle_as'], []], [['crecelle_as', 'musaraigne_as'], []], []]) && !E.aidError(G.fresh().deck, [['pelle', 'maud']]));
for (let k = 1; k <= 10; k++) for (let i = 0; i < 20; i++) { const q = E.rng(i * 17 + k), d = E.enemyDeck(k, q); assert.equal(E.aidError(d, E.enemyAids(k, q, d)), null); }
// Caisses : taux des vedettes, garantie, comptoir, planche, ligue, contrats
// Alerte de la semaine : du lundi au dimanche, paliers donnés une seule fois, remise à zéro la semaine suivante
{ const A = require('../alerte.js'), lun = new Date(2026, 11, 28, 0, 5), dim = new Date(2027, 0, 3, 23, 50), apres = new Date(2027, 0, 4, 0, 5), v = G.fresh(); assert.equal(A.semaine(lun), A.semaine(dim)); assert.equal(A.semaine(apres), A.semaine(lun) + 1); assert.equal(A.reste(lun), 7); assert.equal(A.reste(dim), 1);
  A.etat(v, lun); const sc = v.scrap, faux = (hp, over) => ({ over, units: [{ boss: true, maxhp: 20000, hp, dead: over === 0 }] }); let b = A.bilan(v, faux(7000, 1)); assert.equal(b.n, 13000); assert.equal(b.lots.length, 2); assert.equal(v.scrap, sc + 200); assert.equal(v.jetons, 10); b = A.bilan(v, faux(0, 0)); assert.equal(b.n, 25000); assert.equal(v.alerte.palier, 3); A.etat(v, lun); assert.equal(v.alerte.dmg, 38000); assert.deepEqual(G.sanitize(JSON.parse(JSON.stringify(v))).alerte, v.alerte);
  A.etat(v, apres); assert.equal(v.alerte.dmg, 0); A.etat(v, lun); assert.equal(v.alerte.w, A.semaine(apres), 'reculer la date ne rouvre rien');
  for (let w = 0; w < 35; w++) { const a = A.info(w), c = A.setup(a, G.fresh()); assert(D.BY_ID[a.id] && D.BY_ID[a.pilote] && D.BY_ID[a.eq] && a.dit); assert.deepEqual(A.refus(a, G.fresh().deck), []); assert(E.create({ decks: [G.fresh().deck, c.foe], levels: [{}, c.foeLevels], map: c.map, goal: c.goal, gauge: c.gauge, boost: c.boost, supports: [c.sup, c.foeSup], aids: [c.aid, []], tp: c.tp, theme: c.theme }).units[3].boss); }
  assert.equal(A.refus({ regle: 'leger' }, [['mole', 'odile', null]]).length, 1); }
const S = require('../season.js');
{
  const f = S.info(0).feat, q = E.rng(4), g = G.fresh(); let rel = 0, v = 0, miss = 0;
  for (let i = 0; i < 30000; i++) { const c = D.BY_ID[G.roll(g, q, 'saison', f).id]; if (c.r === 3) { rel++; if (f.includes(c.id)) { v++; miss = 0; } else assert(++miss < 2, 'vedette garantie'); } }
  assert(v / rel > .62 && v / rel < .71, 'vedettes ' + v / rel); for (let i = 0; i < 500; i++) assert.equal(D.BY_ID[G.roll(g, q, 'machine').id].type, 'machine');
  const b = G.fresh(); b.jetons = 220; assert.equal(G.buy(b, 'braisier').level, 1); assert.equal(b.jetons, 0); assert.equal(G.buy(b, 'braisier'), null); b.bons[1] = 1; assert.equal(G.buy(b, 'braisier', true).level, 2); assert.equal(G.buy(b, 'bricole', true), null);
  const p = G.fresh(); p.grat = 13; const all = [...Array(12)].map((_, i) => S.scratch(p, i)).sort(); assert.deepEqual(all, [...S.LOTS(0)].sort()); assert.equal(p.sheet.n, 1); assert.equal(p.bons[0], 1);
  for (let n = 0; n < 24; n++) { const z = S.info(n); assert(z.feat.length >= 2 && z.feat.every(id => D.BY_ID[id]) && D.BY_ID[z.feat[0]].r === 3); }
  const day = new Date(2027, 1, 14); for (const pts of [0, 300, 900, 2000]) for (const o of S.opponents(2, day, pts, 1)) { assert.equal(E.deckError(o.deck), null); assert.equal(E.aidError(o.deck, o.aid), null); assert(o.name && o.skill <= 1); }
  assert.equal(S.score(125, false, { lose: 14 }), 120); const w = G.fresh(); w.season = { n: 0, pts: 500, games: 4 }; const x = S.roll(w, day); assert.equal(x.c.name, 'Second'); assert.equal(w.season.pts, 200); assert.equal(w.bons[0], 1); assert.equal(S.roll(w, day), null);
  const j = S.today(w, day); assert.equal(j.length, 3); assert.equal(S.progress(w, day, Object.fromEntries(j.map(a => [a.key, 99]))).length, 3); assert.equal(S.progress(w, day, { [j[0].key]: 9 }).length, 0);
  const t = G.sanitize(JSON.parse(JSON.stringify({ ...G.fresh(), aid: [['bricole', 'x'], ['__proto__'], 3], sheet: { open: [99, 1, 1] }, bons: 'x', season: null }))); const vide = [[null, null, null], [null, null, null]]; assert.deepEqual(t.aid, [vide, vide, vide]);
  const v20 = G.fresh(); v20.owned.pelle = v20.owned.maud = 1; v20.aid = [['pelle', 'maud'], [null, null], [null, null]]; assert.deepEqual(G.sanitize(JSON.parse(JSON.stringify(v20))).aid[0], [['pelle', null, null], ['maud', null, null]], 'escorte des anciennes parties'); assert.deepEqual(t.sheet.open, [1]); assert.deepEqual(t.bons, [0, 0]);
}
// Score et grades : promotion, protection des débuts, rétrogradation, Ligue exigée, sauvegardes d'avant
const GR = require('../grade.js');
{
  const w = { over: 0 }, l = { over: 1 }, a = G.fresh(); let n = 0; while (a.rank === 1) { GR.apply(a, w, 'A', false); assert(++n < 5); } assert.equal(a.jetons, 10); assert.equal(a.top, 2);
  Object.assign(a, { rank: 3, exp: 0 }); assert.equal(GR.apply(a, l, 'D').to, 3, 'protégé'); assert.equal(a.exp, 0);
  Object.assign(a, { rank: 5, top: 5, exp: 5 }); assert.equal(GR.apply(a, l, 'D').to, 5); assert.equal(a.exp, 0); assert.match(GR.state(a), /redescendre/); const d = GR.apply(a, l, 'D'); assert.deepEqual([d.from, d.to], [5, 4]); assert(a.exp > 0);
  const j = a.jetons; a.exp = GR.need(4) - 1; assert.equal(GR.apply(a, w, 'S').to, 5); assert.equal(a.jetons, j, 'pas de prime deux fois');
  Object.assign(a, { rank: 6, exp: GR.need(6) - 1 }); assert(GR.apply(a, w, 'S', false).wait); assert.equal(a.rank, 6); assert.equal(GR.apply(a, w, 'D', true).to, 7);
  Object.assign(a, { rank: 10, exp: GR.need(10) }); assert.equal(GR.apply(a, w, 'S', true).to, 10); assert.equal(a.exp, GR.need(10)); assert.equal(GR.apply(a, { over: -1 }, 'C').gain, 0);
  const o = G.fresh(); o.rank = 7; delete o.exp; delete o.top; const m = G.sanitize(JSON.parse(JSON.stringify(o))); assert.deepEqual([m.rank, m.top, m.exp], [7, 7, 40]);
  const s = play({ decks: [G.fresh().deck, E.enemyDeck(2, E.rng(3))], seed: 4 }), q = GR.score(s); assert(q.total > 0 && q.total === q.lines.reduce((t, x) => t + x[1], 0) && q.lines.every(x => Number.isInteger(x[1])) && s.tally.first >= 0);
}
const { MISSIONS, CHAPTERS, PER, Campaign } = require('../campaign.js'); assert.equal(MISSIONS.length, CHAPTERS.length * PER); assert.equal(G.sanitize({ v: 1, stars: Array(55).fill(7) }).stars.length, MISSIONS.length);
// Chaque machine d'as a sa mise en scène de Rupture, et aucune n'est identique
{ const as = D.MACHINES.filter(m => m.duo).map(m => m.id); assert.deepEqual(Object.keys(D.SIGNE).sort(), as.sort()); assert.equal(new Set(Object.values(D.SIGNE).map(q => q[0] + q[2])).size, as.length); assert.equal(new Set(Object.values(D.SIGNE).map(q => q[1])).size, as.length); }
// Difficile : plus dur que la mission d'origine, étoiles gardées à part et seulement pour les missions réussies
for (let i = 0; i < MISSIONS.length; i++) { const f = c => E.create({ decks: [Campaign.team(i, G.fresh().deck), c.foe], levels: [{}, c.foeLevels], map: c.map, goal: c.goal, boost: c.boost, dur: c.dur }).units.filter(u => u.team), a = f(Campaign.setup(i)), b = f(Campaign.setup(i, true)); assert(b.every((u, j) => u.maxhp * u.power > a[j].maxhp * a[j].power), 'difficile ' + (i + 1)); }
assert.deepEqual(G.sanitize({ v: 1, stars: [7, 0, 1], dur: [7, 7, 3, 7] }).dur, [7, 0, 3, 0]); assert.deepEqual(G.sanitize({ v: 1 }).dur, []);
for (const m of MISSIONS) { assert((m.aid || []).length <= m.foe.length && !E.aidError([], m.aid || [])); (m.aid || []).flat(2).forEach(id => assert(D.BY_ID[id], id)); }
// Troisième étoile au défi, duel à une unité, points et obstacles de la mission
{ const i = MISSIONS.findIndex(m => m.defi && m.defi[0] === 'percee'), s = { over: 0, gauge: [9, 0], max: [10, 1], tally: { percee: 1 } }; assert.deepEqual(Campaign.stars(i, s), [true, true, false]); s.tally.percee = 2; assert(Campaign.stars(i, s)[2]);
  const d = MISSIONS.findIndex(m => m.goal === 'duel'); assert.equal(Campaign.team(d, [1, 2, 3]).length, 1); const p = Campaign.setup(MISSIONS.findIndex(m => m.tp)), t = E.create({ decks: [G.fresh().deck, p.foe], tp: p.tp, obs: [[1, 2, 3]] }); assert.deepEqual([t.units[0].tp, t.units[3].tp, t.obs.length], [...p.tp, 1]);
  for (const m of MISSIONS) for (const [x, y, r] of m.obs || []) assert([150, 320, 490].every(q => Math.hypot(x - 90, y - q) > r + 40 && Math.hypot(x - 1110, y - q) > r + 40), 'départ dégagé ' + m.name); }
for (const m of MISSIONS) { assert(m.foe.every(s => s[0] && s[1])); [...m.foe.flat(), ...m.sup, m.who].forEach(id => assert(!id || D.BY_ID[id], id)); }
{ const c = Campaign.setup(2), s = E.create({ decks: [G.fresh().deck, c.foe], goal: 'hold', time: .1, gauge: c.gauge }); while (s.over === null) E.step(s); assert.equal(s.over, 0, 'tenir'); }
for (const f of new Function(sw.match(/const FILES = .*;/)[0] + 'return FILES')()) assert(f === './' || fs.existsSync(dir + '/' + f), 'sw.js : ' + f + ' absent');
assert(sw.includes(`'rupture-${D.VERSION.n}'`), 'VERSION (data.js) et CACHE (sw.js) doivent avoir le même numéro');
for (const m of D.MACHINES) assert(fs.existsSync(`${dir}/machines/${m.id}.webp`) && sw.includes(`'${m.id}'`), 'illustration ' + m.id);
for (const c of [...D.EQUIPS, ...D.SUPPORTS]) assert(fs.existsSync(`${dir}/cartes/${c.id}.webp`) && sw.includes(`'${c.id}'`), 'carte ' + c.id);
for (const id of ['ar-rivet', 'ar-harpon', 'ar-torche', 'ar-mortier', 'ob-convoi', 'ob-ravitaillement']) for (const e of ['.bin', '.webp', '-n.webp']) assert(fs.existsSync(`${dir}/objets/${id}${e}`) && sw.includes(`'${id}'`), id + e);
for (let i = 1; i <= 50; i++) assert(fs.existsSync(`${dir}/missions/${String(i).padStart(2, '0')}.webp`), 'affiche ' + i);
for (const id of D.MODELES) { assert(D.BY_ID[id], id); assert(sw.includes(`'${id}'`), id + ' absent de sw.js'); for (const e of ['.bin', '.webp', '-n.webp', '-b.bin', '-b.webp', '-b-n.webp', '-h.bin', '-h.webp', '-h-n.webp', '-h-m.webp']) assert(fs.existsSync(`${dir}/modeles/${id}${e}`), id + e); }
D.PILOTS.forEach(p => assert(D.CRIS[p.id].length === 2, 'répliques ' + p.id));
// Équipes gardées : bascule, relecture, et force qui suit niveau et équipement
{ const o = G.fresh(); G.equipe(o, 1); assert.deepEqual(o.deck, G.fresh().deck); o.deck[0][0] = null; G.equipe(o, 0); assert.equal(o.deck[0][0], 'bricole'); assert.equal(o.equipes[1].deck[0][0], null);
  const m = G.sanitize(JSON.parse(JSON.stringify({ ...o, equipes: [{ deck: 3 }, { deck: [['mole', 'odile', null], ['palan', 'odile', '__proto__'], null], aid: 4 }, 'x'] }))); assert.equal(m.equipes[0], null); assert.equal(m.equipes[1].deck[0][0], null, 'carte non possédée'); assert.equal(m.equipes[1].deck[0][1], 'odile'); assert.equal(m.equipes[2], null); assert.equal(G.sanitize({ v: 1, equipe: 9 }).equipe, 3);
  const f = G.force(o, ['bricole', 'odile', null]); o.owned.bricole = 4; assert(G.force(o, ['bricole', 'odile', null]) > f && G.force(o, ['bricole', 'odile', 'plaque']) > f && G.force(o, [null, 'odile', null]) === 0); }
// Dons : chaque règle fait bien ce que dit la carte
{
  const duel = (p, n = 1, m = 'bricole') => { const s = E.create({ decks: [[[m, p, null], ['palan', 'odile', null]].slice(0, n), [['cabestan', 'tiburce', null], ['pelle', 'yelda', null]]], drill: true, seed: 5 }), u = s.units.filter(a => !a.team), e = s.units.filter(a => a.team); s.units.forEach((a, i) => { a.ctrl = 0; a.power = 0; }); const met = (a, x, y, dir = 0) => Object.assign(a, { x, y, tx: x, ty: y, a: dir, ta: dir }); met(u[0], 300, 300); if (u[1]) met(u[1], 300, 420); met(e[0], 900, 300, Math.PI); met(e[1], 1100, 600, Math.PI); return { s, u, e, met, va: t => { for (let i = 0; i < t * 30; i++) E.step(s); } }; };
  { const { u, e, met, va } = duel('fulbert'); u[0].power = 1; met(e[0], 420, 300, Math.PI); e[0].hp = e[0].maxhp; e[0].lock = .9; u[0].tx = 500; va(1.2); assert(e[0].hp < e[0].maxhp && e[0].x > 440 && u[0].donT > 0, 'épaule'); }
  { const { s, u, e, met, va } = duel('colombe'); u[0].tx = 460; va(2.5); assert(s.sol.some(q => q.k === 'mine'), 'mine posée'); const q = s.sol[0]; met(u[0], 100, 100); met(e[0], q.x, q.y); va(1); assert(e[0].hp < e[0].maxhp && e[0].brkT > 0, 'mine sautée'); }
  { const { s, u, met, va } = duel('barnabe'); u[0].hp = 200; s.sol.push({ k: 'epave', id: 1, x: 300, y: 300, t: 5 }); va(.1); assert(u[0].hp > 200 && !s.sol.length, 'épave'); }
  { const perte = y => { const { s, u, e, met } = duel('judith', 2); met(u[1], 300, y); met(e[0], 450, y, Math.PI); e[0].power = 1; e[0].stance = 0; e[0].cool = 0; s.drill = false; s.rand = () => .5; const a = u[1].hp; for (let i = 0; i < 90 && u[1].hp === a; i++) E.step(s); return [a - u[1].hp, u[0].maxhp - u[0].hp]; }, [p1, j1] = perte(400), [p2, j2] = perte(600); assert(p1 > 0 && p2 > p1 && j1 > 0 && j2 === 0, 'rempart ' + [p1, j1, p2, j2]); }
  { const f = p => { const { s, u, e, met } = duel(p); met(e[0], 420, 300, Math.PI); Object.assign(u[0], { lock: 1, lockOn: e[0], tp: 10, power: 1 }); const d = E.estimate(s, u[0]).dmg; assert(E.rupture(s, u[0], 0)); assert.equal(E.estimate(s, u[0], e[0]).dmg, d, 'le duel garde la mise'); return [u[0].tp, d]; }, [t, d] = f('basile'), [t0, d0] = f('odile'); assert(t < 1 && t0 > 4 && d > d0 * 1.5, 'tapis'); }
  { const { u } = duel('mirabelle'); const i = u[0].m.modes.findIndex((v, j) => v && j !== u[0].stance); assert(E.setStance(u[0], i) && u[0].stanceCd < .5 && u[0].donC > 0, 'volte'); }
  { const s = E.create({ decks: [[['bricole', 'achille', null]], [['palan', 'odile', null]]], aids: [[[['pelle'], []]], []] }), v = E.create({ decks: [[['bricole', 'odile', null]], [['palan', 'achille', null]]], aids: [[[['pelle'], []]], []] }); assert(E.callAid(s, s.units[0]) && !E.callAid(v, v.units[0]) && s.units[0].tro.left > 12, 'meute'); }
  { const { s, u, e, met } = duel('oriane'); u[0].power = 1; const d = a => { met(e[0], 420, 300, a); return E.estimate(s, u[0], e[0]).dmg; }; assert(d(0) > d(Math.PI) * 1.5, 'dos'); }
  { const { u, va } = duel('casimir'); const r = E.reach(u[0]); va(1.6); assert(E.reach(u[0]) > r * 1.2, 'affût'); u[0].tx = 340; va(.2); assert.equal(E.reach(u[0]), r); }
  { const { s, u, e, met, va } = duel('wanda', 2); met(e[0], 420, 300, Math.PI); u[1].power = 1; const a = E.estimate(s, u[1], e[0]).dmg; Object.assign(u[0], { lock: .8, lockOn: e[0] }); va(.05); assert(E.estimate(s, u[1], e[0]).dmg > a * 1.15, 'désignée'); }
  { const { s, u, e, met } = duel('lazare'); s.drill = false; met(e[0], 420, 300, Math.PI); e[0].power = 1; u[0].hp = 1; for (let i = 0; i < 300 && !u[0].dead; i++) E.step(s); assert(u[0].dead > 0 && u[0].dead < 4 && e[0].hp < e[0].maxhp && e[0].open > 0, 'revenant'); }
  const tir = (s, u, e) => { s.drill = false; s.rand = () => .5; u.power = 1; u.cool = 0; Object.assign(u, { target: e }); const h = e.hp; for (let i = 0; i < 60 && e.hp === h; i++) E.step(s); return h - e.hp; };
  { const perte = st => { const { s, u, e, met, va } = duel('odile', 2); const j = u[1]; met(j, 300, 420); u[0].stance = 0; j.stance = st; met(e[0], 440, 420, Math.PI); va(.1); u[0].hp = 1e6; const h = j.hp; e[0].stance = st; tir(s, e[0], j); return h - j.hp; }; assert(perte(0) < perte(3) / .78 * .95, 'unisson'); }
  { const { u, e, met, va } = duel('tiburce', 1, 'palan'); met(u[0], 200, 300); met(e[0], 480, 300, Math.PI); Object.assign(u[0], { lock: .9, lockOn: e[0] }); e[0].tx = 480; e[0].speed = 0; va(2); assert(e[0].x < 450, 'câble'); }
  { const { u, met, va } = duel('yelda', 2); met(u[1], 300, 355); u[1].hp = 100; va(.1); assert(u[1].hp > 160 && u[0].donT > 0, 'livraison'); }
  { const { s, u, e, met } = duel('anselme'); met(e[0], 420, 300, Math.PI); met(e[1], 430, 370, Math.PI); tir(s, u[0], e[0]); assert(e[1].hp < e[1].maxhp, 'éclats'); }
  { const { s, u, e, met } = duel('ismene'); met(e[0], 420, 300, 0); e[0].lock = .8; e[0].lockOn = u[0]; s.fx.length = 0; tir(s, u[0], e[0]); assert(e[0].lock < .76, 'sabotage'); }
  { const f = p => { const { u, e, met, va } = duel(p); met(e[0], 420, 300, Math.PI); va(1); return e[0].lock; }; assert(f('gaspard') < f('tiburce') * .75, 'brouilleur'); }
  { const f = p => { const { s, u, e, met } = duel(p); s.obs = [{ x: 380, y: 300, r: 30 }]; met(e[0], 460, 300, Math.PI); return E.inZone(s, u[0], e[0]); }; assert(f('sorel') && !f('tiburce'), 'ricochet'); }
  { const { s, u, e, met } = duel('maud'); met(e[0], 420, 300, Math.PI); e[0].hp = e[0].maxhp = 1e6; tir(s, u[0], e[0]); tir(s, u[0], e[0]); assert(u[0].donC === 2 && u[0].donE === e[0], 'acharnement'); }
  { const { u, va } = duel('ruben'); u[0].hp = 300; va(3); assert.equal(u[0].hp, 300); va(2); assert(u[0].hp > 320, 'convalescence'); }
  { const { s, u, e, met, va } = duel('nadja'); u[0].power = 1; const a = E.estimate(s, u[0], e[0]).dmg; u[0].tx = 700; va(1.5); assert(E.estimate(s, u[0], e[0]).dmg > a * 1.15, 'élan'); }
  { const { s, u, met, va } = duel('octave', 2); u[1].dead = 5; u[1].hp = 0; s.sol.push({ k: 'blesse', id: 1, u: u[1], team: 0, x: 320, y: 300, t: 5 }); va(.1); assert(!u[1].dead && u[1].hp > 300 && Math.abs(u[1].x - 320) < 40, 'brancard'); }
  { const { s, u, e, met } = duel('perle'); u[0].power = 1; met(e[0], 420, 300, Math.PI); Object.assign(e[0], { open: 5, tp: 5 }); Object.assign(u[0], { lock: 1, lockOn: e[0], tp: 0 }); s.rand = () => .1; assert(E.strike(s, u[0])); assert(Math.abs(e[0].tp - 5 + u[0].donV) < 1e-9 && Math.abs(u[0].tp - u[0].donV) < 1e-9, 'vol'); }
  { const f = p => { const { s, u, e, met } = duel(p); met(e[0], 420, 300, Math.PI); return [tir(s, u[0], e[0]), u[0].cool]; }, [d, c] = f('celeste'), [d0, c0] = f('tiburce'); assert(d > d0 * 1.7 && c > c0 * 1.8, 'une balle'); }
  { const { s, u, e, met, va } = duel('ivo'); met(e[0], 420, 300, Math.PI); va(1); assert(e[0].lockOn === u[0]); u[0].hp = u[0].maxhp * .76; tir(s, e[0], u[0]); assert(u[0].cache > 0 && !e[0].lockOn, 'disparition'); }
  { const { s, u, e } = duel('hermance'); Object.assign(u[0], { tp: 1, lock: 1, lockOn: e[0] }); const h = u[0].hp; assert(E.canOp(s, u[0], 0) && E.rupture(s, u[0], 0) && u[0].hp < h && u[0].tp === 0, 'à crédit'); const v = duel('odile'); Object.assign(v.u[0], { tp: 1, lock: 1, lockOn: v.e[0] }); assert(!E.canOp(v.s, v.u[0], 0)); }
  { const { s, va } = duel('leopold'); va(1); assert(s.sol.some(q => q.k === 'chantier'), 'chantier'); va(11); assert(!s.sol.length); }
  { const { s, u, e, met } = duel('isaure'); u[0].power = 1; met(e[0], 420, 300, Math.PI); const a = E.estimate(s, u[0], e[0]).dmg; met(e[0], 600, 300, Math.PI); assert(a > E.estimate(s, u[0], e[0]).dmg * 1.3, 'abordage'); }
  { const { s, u, e, met } = duel('brume', 2); met(e[0], 440, 420, Math.PI); u[1].hp = 1; e[0].target = u[1]; tir(s, e[0], u[1]); assert(!u[1].dead && u[1].hp > 50 && u[0].donT > 0, 'sauvetage'); }
  { const f = k => { const { s, u, e, met } = duel('zephyrin'); met(e[0], 420, 300, Math.PI); u[0].hp *= k; tir(s, u[0], e[0]); return u[0].cool; }; assert(f(.1) < f(1) * .7, 'alarme'); }
  { const { s, u, e, met } = duel('solene'); met(e[0], 420, 300, Math.PI); e[0].hp = e[0].maxhp * .07; u[0].tp = 0; tir(s, u[0], e[0]); assert(e[0].dead > 0 && u[0].tp >= 1, 'achève'); }
  { const { u, e, met, va } = duel('sidonie'); va(2.6); assert(E.pret(u[0], 'embuscade')); met(e[0], 460, 300, 0); va(.2); assert(u[0].lock >= .85 && u[0].donT > 4, 'embuscade'); }
  // Pilotes de la version 51
  { let bas = 0, haut = 0; for (let i = 0; i < 40; i++) { const { s, u, e, met } = duel('marius'); met(e[0], 420, 300, Math.PI); s.drill = false; s.rand = E.rng(i + 1); Object.assign(u[0], { power: 1, cool: 0, target: e[0] }); const h = e[0].hp; for (let k = 0; k < 60 && e[0].hp === h; k++) E.step(s); const d = h - e[0].hp; if (!i) bas = haut = d; bas = Math.min(bas, d); haut = Math.max(haut, d); } assert(haut > bas * 2.5, `pile ou face ${bas} ${haut}`); }
  { const p = x => { const { s, u, e, met, va } = duel('firmin'); s.obs = [{ x: 300, y: 360, r: 30 }]; met(u[0], x, 300 - (x - 300)); met(e[0], x + 130, u[0].y, Math.PI); va(.1); return tir(s, e[0], u[0]); }; const colle = p(300), loin = p(420); assert(colle > 0 && colle < loin * .85, `adossé ${colle} ${loin}`); }
  { const { s, u, e, met, va } = duel('gustave'); met(e[0], 420, 300, Math.PI); const a = tir(s, u[0], e[0]); s.drill = true; u[0].power = 0; va(26); assert(u[0].donC > E.DEPART); met(u[0], 300, 300); met(e[0], 420, 300, Math.PI); e[0].hp = e[0].maxhp; e[0].brkT = 0; const b = tir(s, u[0], e[0]); assert(a > b * 1.2, `départ ${a} ${b}`); }
  { const { s, u, e } = duel('agathe'); u[0].tp = 1; e[0].tp = 10; e[0].lockOn = u[0]; e[0].lock = 1; assert(E.rupture(s, e[0]) && u[0].tp === 1 + u[0].donV, 'péage'); }
  { const { u, met, va } = duel('zelie'); u[0].tp = 1; va(.1); assert.equal(u[0].tp, 1); met(u[0], 100, 300); va(.1); met(u[0], 800, 300); va(.1); assert.equal(u[0].tp, 2); met(u[0], 100, 300); va(.1); assert.equal(u[0].tp, 2, 'secteur déjà vu'); }
  { const { u, met, va } = duel('philippine', 2); met(u[1], 300, 440); va(.1); assert(!u[0].donC); met(u[1], 900, 600); va(.1); assert(u[0].donC, 'seule'); }
  { const p = n => { const { s, u, e, met } = duel('gontran'); met(e[0], 420, 300, Math.PI); u[0].tp = n; return tir(s, e[0], u[0]); }; assert(p(8) < p(0) * .7, 'bas de laine'); }
  { const { u, e, met, va } = duel('cyprien', 1, 'braisier'); met(e[0], 420, 300, Math.PI); for (const st of [2, 0]) { e[0].stance = st; va(2); assert(E.affinity(u[0].stance, st) >= 1 && (E.affinity(u[0].stance, st) > 1 || !u[0].m.modes[(st + 3) % 4]), 'caméléon ' + st); } }
  { const { s, u, e, met, va } = duel('mahaut', 2); va(.1); const c = u[0].donE; assert(e.includes(c)); u.forEach(a => { a.tp = 1; }); met(c, 420, 300, Math.PI); c.hp = 1; tir(s, u[0], c); assert(c.dead && u[0].tp >= 1 + u[0].donV && u[1].tp >= 1 + u[0].donV, 'prime'); va(.1); assert(u[0].donE && u[0].donE !== c); }
  { const { s, u, e, met } = duel('wilfrid'); met(e[0], 420, 285, Math.PI); met(e[1], 430, 340, Math.PI); const h = e[1].hp; tir(s, u[0], e[0]); assert(e[1].hp < h, 'deux fronts'); }
  { const { u, e, met, va } = duel('blandine', 2); met(e[0], 420, 300, Math.PI); met(u[1], 420, 420, -Math.PI / 2); u.forEach(a => { a.lockOn = e[0]; a.lock = .5; }); va(.1); assert(u[0].donC, 'feux croisés'); met(u[1], 290, 360, 0); va(.1); assert(!u[0].donC); }
  { const { u, met, va } = duel('emile', 2); met(u[1], 300, 420); u[1].hp = 100; const a = u[0].hp; va(2); assert(u[0].hp < a && u[1].hp - 100 > (a - u[0].hp) * 1.4, 'vases'); }
  { const { s, u, e, met } = duel('jocaste', 2); met(e[0], 440, 420, Math.PI); u[1].hp = 1; tir(s, e[0], u[1]); assert(u[1].dead && u[0].donT > 11, 'vengeance'); }
  { const p = x => { const { s, u, e, met } = duel('anatole', 1, 'longuevue'); met(e[0], x, 300, Math.PI); return tir(s, u[0], e[0]); }; assert(p(620) > p(420) * 1.14, 'horizon'); }
  { const { u, e, met, va } = duel('noemie'); met(e[0], 420, 300, Math.PI); va(.5); assert.equal(u[0].don, e[0].p.don.k, 'imitation'); assert(Math.abs(u[0].donV - e[0].p.don.v * u[0].p.don.v) < 1e-9); }
  { const { s, u, e, met, va } = duel('ombeline'); met(e[0], 420, 300, Math.PI); u[0].lockOn = e[0]; u[0].lock = .8; e[0].tp = 5; va(1); assert(e[0].tu && e[0].tp < 5 && !E.readyStr(e[0]).length, 'bâillon'); u[0].dead = 9; va(.1); assert(!e[0].tu); }
  { const { s, u, e, met } = duel('thibault'); met(e[0], 420, 300, Math.PI); e[0].tp = 10; e[0].power = u[0].power = 1; e[0].lockOn = u[0]; e[0].lock = 1; s.rand = () => .2; E.rupture(s, e[0]); for (let i = 0; i < 90 && !u[0].donC; i++) E.step(s); assert(u[0].donC && !u[0].dead); u[0].tp = 0; u[0].lockOn = e[0]; u[0].lock = 1; assert(E.canOp(s, u[0], 0) && E.rupture(s, u[0]) && u[0].tp === 0 && !u[0].donC, 'rendu'); }
  { const { s, u, va } = duel('ysee'); va(1); assert(u[0].donC && E.haute(s)); va(8); assert(!u[0].donC && !E.haute(s), 'marée'); }
  { const { s, u, e, met } = duel('constantin'); met(e[0], 420, 300, Math.PI); u[0].tp = 10; u[0].power = 1; u[0].lockOn = e[0]; u[0].lock = 1; s.rand = () => .2; E.rupture(s, u[0]); for (let i = 0; i < 90 && !s.echos.length; i++) E.step(s); assert(s.echos.length); u[0].power = 0; const h = e[0].hp; for (let i = 0; i < 200; i++) E.step(s); assert(e[0].hp < h && !s.echos.length, 'écho'); }
  { const { u, va } = duel('aliette', 2); va(.1); assert.equal(u[0].donC, 0); u[1].dead = 9; va(.1); assert.equal(u[0].donC, 1, 'dernier carré'); }
}
// Capacités des machines d'as
{
  const as = D.MACHINES.filter(m => m.cap && m.duo), neuves = D.MACHINES.filter(m => m.cap && !m.duo); assert.equal(as.length, 20); assert.equal(neuves.length, 11); assert.equal(new Set([...as, ...neuves].map(m => m.cap.k)).size, 31); assert(as.every(m => m.duo && m.cap.name && m.cap.text && m.cap.tp > 0 && m.cap.cd > 0)); assert.equal(new Set(as.map(m => m.cap.k)).size, 20); assert.equal(new Set(as.map(m => m.cap.name)).size, 20);
  const cap = (m, suite, ami) => { const s = E.create({ decks: [[[m, 'tiburce', null], ...(ami ? [['palan', 'gaspard', null]] : [])], [['cabestan', 'ismene', null], ['pelle', 'yelda', null]]], drill: true, seed: 5 }), u = s.units.filter(a => !a.team), e = s.units.filter(a => a.team), met = (a, x, y, dir = 0) => Object.assign(a, { x, y, tx: x, ty: y, a: dir, ta: dir }); s.units.forEach(a => { a.ctrl = 0; a.tp = 10; }); met(u[0], 300, 300); if (u[1]) met(u[1], 300, 500); met(e[0], 460, 300, Math.PI); met(e[1], 1100, 600, Math.PI); e.forEach(q => { q.lock = .8; q.lockOn = u[0]; }); const h = e[0].hp; assert(E.useCap(s, u[0]), 'capacité ' + m); assert(!E.useCap(s, u[0]) && (!u[0].m.cap.tp || u[0].tp < 10), 'recharge ' + m); suite({ s, u, e, h, met, va: t => { for (let i = 0; i < t * 30; i++) E.step(s); } }); };
  cap('bricole_as', ({ u, e }) => assert(u[0].x > 500 && e[0].lock === 0));
  cap('palan_as', ({ s, e, va }) => { e[0].tx = 700; va(1); const v = e[0].x - 460; assert(v > 0 && v < e[0].speed * .6 && s.sol[0].k === 'piege'); });
  cap('chalumeau_as', ({ u, va }) => { u[0].tx = 600; va(1); assert.equal(Math.round(u[0].x), 300); va(5); assert(u[0].x > 320); });
  cap('cabestan_as', ({ s, u, e, met, va }) => { met(u[1], 360, 300); e[0].lockOn = u[1]; va(.2); assert(e[0].lockOn === u[0], 'provoque'); }, true);
  cap('longuevue_as', ({ e, h }) => assert(e[0].hp < h));
  cap('musaraigne_as', ({ u, e }) => assert(u[0].x > 520 && E.dosTourne(u[0], e[0]) > 2.5));
  cap('noctuelle_as', ({ s, u, va }) => { s.obs = [{ x: 380, y: 300, r: 40 }]; u[0].tx = 420; u[0].ty = 200; u[0].tx = 380; u[0].ty = 300; va(1); assert(Math.hypot(u[0].x - 380, u[0].y - 300) < 40); va(6); assert(Math.hypot(u[0].x - 380, u[0].y - 300) > 60); });
  cap('crecelle_as', ({ u, va }) => assert(u[0].capT > 0));
  cap('pelle_as', ({ e, h, va }) => { va(1); assert(e[0].brkT === 0); const a = e[0].hp; va(.8); assert(e[0].hp < a); });
  cap('etambot_as', ({ s, u, met, va }) => { u[0].hp = 300; const q = s.sol[0]; met(u[0], q.x, q.y); va(.1); assert(u[0].hp > 400 && !s.sol.length); });
  cap('pilon_as', ({ e, va }) => { e[0].tx = 700; va(1); assert(e[0].x === 460 && e[0].lock === 0); });
  cap('grandecrecelle_as', ({ s, u, e, met }) => { met(e[0], 160, 300); assert(E.inZone(s, u[0], e[0])); });
  cap('vieillereine_as', ({ u }) => assert(u[0].y === 500 && u[1].y === 300), true);
  cap('braisier_as', ({ s, u, e, h, met, va }) => { u[0].tx = 420; va(1.5); assert(s.sol.some(q => q.k === 'feu')); const q = s.sol[0]; met(u[0], 100, 100); met(e[0], q.x, q.y); const a = e[0].hp; va(1); assert(e[0].hp < a); });
  cap('vigie_as', ({ e }) => assert(e.every(q => q.scan > 0)));
  cap('soute_as', ({ s, u, e, va }) => { u[0].power = 0; const a = e[0].hp; va(2); assert(e[0].hp < a); va(12); assert(!s.sol.length); });
  cap('gabier_as', ({ u, e }) => assert(e[0].x < 400));
  cap('etrave_as', ({ u, e, h }) => assert(e[0].hp < h && u[0].x > 520));
  { const s = E.create({ decks: [[['fanal_as', 'solene', null]], [['cabestan', 'ismene', null]]], drill: true }), r = E.reach(s.units[1]); s.units[0].tp = 5; assert(E.useCap(s, s.units[0]) && E.reach(s.units[1]) < r * .65, 'noir'); }
  cap('bourdon_as', ({ e, h }) => assert(e[0].x > 580 && e[0].hp < h));
  // Machines bâties autour de leur capacité
  const frappe = (s, u, e, dx) => { s.drill = false; s.rand = () => .5; Object.assign(u, { power: 1, target: e, cool: 0, a: dx }); const h = e.hp; for (let i = 0; i < 90 && e.hp === h; i++) E.step(s); return h - e.hp; };
  { const essai = dir => { let p; cap('paravent', ({ s, u, e }) => { u[0].power = 0; u[0].a = u[0].ta = dir; p = frappe(s, e[0], u[0], Math.PI); }); return p; }, face = essai(0), dos = essai(Math.PI); assert(face > 0 && dos > face * 3, `paravent ${face} ${dos}`); }
  cap('taupe', ({ s, u, e, h, va }) => { s.obs = [{ x: 380, y: 300, r: 40 }]; u[0].tx = 440; va(.2); assert(!e[0].target && e[0].lockOn !== u[0], 'introuvable'); va(1); assert(u[0].x > 380 && e[0].hp === h); va(2.2); assert(e[0].hp < h && !u[0].cache, 'sortie'); });
  cap('passerelle', ({ s, u, e, va }) => { assert(E.blocked(s, u[0], e[0])); va(10.5); assert(!E.blocked(s, u[0], e[0]) && !s.sol.length); });
  cap('aimant', ({ u, e }) => assert(e[0].x < 390 && e[1].x === 1100));
  cap('psyche', ({ s, u, e }) => { u[0].power = 0; e[0].hp = e[0].maxhp; const p = frappe(s, e[0], u[0], Math.PI); assert(p > 0 && Math.abs(e[0].maxhp - e[0].hp - p * u[0].m.cap.v / (1 - u[0].m.cap.v)) < 1, 'miroir'); });
  cap('ruche', ({ s, u, e, h, va }) => { u[0].power = 1; s.drill = true; u[0].cool = 99; s.obs = [{ x: 380, y: 300, r: 40 }]; va(2); assert(e[0].hp < h); });
  cap('ventouse', ({ s, u, e, met }) => { met(e[0], 380, 300, Math.PI); u[0].hp = 300; e[0].power = 0; const p = frappe(s, u[0], e[0], 0); assert(p > 0 && u[0].hp > 300 + p * .5, 'aspire'); });
  { const s = E.create({ decks: [[['diapason', 'anselme', null]], [['braisier', 'maud', null]]], drill: true }), [u, e] = s.units; Object.assign(e, { x: 400 }); u.tp = 10; assert(E.affinity(u.stance, e.stance) <= 1 && E.useCap(s, u) && E.affinity(u.stance, e.stance) > 1 && !E.setStance(e, 0), 'accorde'); }
  cap('soufflet', ({ u }) => assert(u[0].hp < u[0].maxhp * .8 && u[1].tp > 10 - .01), true);
  // Mise en demeure : les points gardés se paient, les points dépensés non
  { const mk = tp => { const s = E.create({ decks: [[['huissier', 'tiburce', null]], [['cabestan', 'ismene', null]]], drill: true }), [u, e] = s.units; u.ctrl = 0; Object.assign(u, { x: 300, y: 100, tx: 300, ty: 100, tp: 5, power: u.power }); Object.assign(e, { x: 500, y: 100, tx: 500, ty: 100, tp, lock: 0 }); assert(E.useCap(s, u)); assert(e.du > 0, 'facturée'); u.x = u.tx = 60; e.x = e.tx = 1100; u.y = u.ty = 600; for (let k = 0; k < 30 * 5 + 2 && e.du; k++) { e.tp = tp; E.step(s); } assert(!e.du, 'échue'); return e.maxhp - e.hp; }; const riche = mk(8), pauvre = mk(0); assert(riche > 150, `huit points gardés coûtent ${riche}`); assert.equal(pauvre, 0, 'rien à saisir'); }
  { const s = E.create({ decks: [[['metronome', 'tiburce', null]], [['cabestan', 'ismene', null]]], drill: true }), [u] = s.units; u.ctrl = 0; for (let i = 0; i < 180; i++) E.step(s); const x = u.x; u.tx = 500; for (let i = 0; i < 60; i++) E.step(s); u.hp = 50; u.tp = 10; assert(u.x > x + 50 && E.useCap(s, u)); assert(u.x === x && u.hp === u.maxhp, 'retour'); }
}
// Entraînement : la cible ne tire que si on le demande, revient vite, et rien ne met fin au combat
for (const c of ['fixe', 'mobile', 'riposte']) {
  const s = E.create({ decks: [[['braisier', 'odile', null]], [['cabestan', 'ismene', null]]], essai: { cible: c, cadence: 3 }, time: 86400, seed: 2 }), [u, e] = s.units, y = new Set(); u.ctrl = 2; assert(s.lvl[0] >= 3 && u.tal);
  for (let i = 0; i < 3600; i++) { E.step(s); y.add(Math.round(e.y / 100)); s.fx.length = 0; }
  assert.equal(s.over, null); assert.deepEqual(s.gauge, s.max); assert(s.losses[1] > 1 && u.deal > 1000); if (c !== 'riposte') assert(!e.deal && !e.don); assert.equal(y.size > 2, c !== 'fixe', c);
}
// Bilan de fin de combat : les totaux concordent, et chaque part revient à la bonne carte
{
  const face = [['cabestan', 'ismene', null]], duo = (a, b = face) => { const s = E.create({ decks: [a, b], drill: true, seed: 3 }), u = s.units[0], e = s.units.find(q => q.team); s.obs = []; Object.assign(u, { x: 300, y: 300, tx: 300, ty: 300, a: 0, ta: 0 }); Object.assign(e, { x: 380, y: 300, tx: 380, ty: 300, hp: 1e6, maxhp: 1e6, a: Math.PI, ta: Math.PI }); return { s, u, e, va: n => { for (let i = 0; i < n * 60; i++) { E.step(s); s.fx.length = 0; } } }; };
  { const { u, e, va } = duo([['braisier', 'philippine', null]]); u.cool = 0; va(8); const v = u.donV; assert(u.deal > 0 && Math.abs(u.bil.don.d - u.deal * v / (1 + v)) < 1, 'part du don'); assert(Math.abs(e.bil.pris - u.deal) < 1e-6, 'infligés = encaissés'); }
  { const { s, u, e } = duo([['psyche', 'odile', null]]); e.don = null; u.tp = 10; assert(E.useCap(s, u)); assert.equal(u.bil.cap.n, 1); }
  { const { s, u, e, va } = duo([['braisier', 'thibault', null]]); u.don = null; s.lvl[0] = 5; s.sup[0] = [{ c: D.BY_ID.barrage, lv: 1, used: false }]; u.cool = 1e9; s.units.forEach(q => { q.ctrl = 0; q.speed = 0; q.cool = 1e9; }); assert(E.support(s, 0, 0)); for (let i = 0; i < 60; i++) E.step(s); assert(s.appui[0].d > 0 && !u.deal && e.bil.pris === s.appui[0].d, 'appui compté à part'); }
  for (let k = 0; k < 6; k++) { const r = E.rng(k), s = E.create({ decks: [E.enemyDeck(9, r), E.enemyDeck(9, r)], seed: k }); s.units.forEach(u => (u.ctrl = 2)); while (s.over === null) { E.step(s); s.fx.length = 0; } for (const t of [0, 1]) { const f = (l, g) => l.reduce((n, u) => n + g(u), 0), a = s.units.filter(u => u.team === t), b = s.units.filter(u => u.team !== t); assert(Math.abs(f(a, u => u.deal || 0) + s.appui[t].d - f(b, u => u.bil.pris)) < .01); assert.equal(f(b, u => u.bil.morts), s.losses[1 - t]); for (const u of a) for (const l of [u.bil.don, u.bil.cap, u.bil.aid]) assert(Object.values(l).every(Number.isFinite)); } }
}
// Équipements : chacun change une règle, et aucune règle n'existe en double
{
  assert.equal(new Set(D.EQUIPS.map(c => c.regle)).size, D.EQUIPS.length); for (const c of D.EQUIPS) assert(c.regle && c.aide && !/NaN|undefined/.test(c.force(c.v)), c.id);
  const vus = new Set(), eq = (id, f, m = 'braisier') => { vus.add(id); const s = E.create({ decks: [[[m, 'odile', id], ['pilon', 'anselme', null]], [['cabestan', 'ismene', null], ['palan', 'maud', null]]], drill: true, seed: 5 }), [u, ami, e, e2] = s.units; s.obs = []; s.units.forEach(q => { q.don = null; q.ctrl = 0; }); const met = (q, x, y, a = 0) => Object.assign(q, { x, y, tx: x, ty: y, a, ta: a }); met(u, 300, 300); met(ami, 200, 560); met(e, 390, 300, Math.PI); met(e2, 1100, 560, Math.PI);
    // Une Percée : coup unique et connu, pour frapper sans hasard de tir
    const perce = (a, b) => { a.lock = 1; a.lockOn = b; b.open = 9; for (let i = 0; i < 40; i++) { const h = b.hp, n = b.bil.eq.n; a.lock = 1; a.lockOn = b; b.open = 9; if (E.strike(s, a) && (b.hp !== h || b.bil.eq.ev || b.bil.eq.n !== n)) return h - b.hp; } assert.fail('jamais touché'); };
    f({ s, u, ami, e, e2, met, perce, va: n => { for (let i = 0; i < n * 30; i++) { E.step(s); s.fx.length = 0; } } }); };
  eq('plaque', ({ u, e, perce }) => { const a = perce(e, u), b = perce(e, u); assert(u.bil.eq.ev > 80 && a < b && !u.eqC, 'plaque'); });
  eq('double', ({ u, e, perce }) => { const b = u.bouc; assert(b > 50); const p = perce(e, u); assert(u.bouc < b && p < b && u.bil.eq.ev > 0, 'double'); });
  eq('graisse', ({ u, e, perce, va, met }) => { u.hp = u.maxhp * .76; perce(e, u); assert(u.eqT > 0); met(u, 300, 100); u.tx = 900; u.brkT = 0; va(1); assert(u.x - 300 > u.speed * 1.3, 'glisse'); });
  eq('lunette', ({ u, e, met, va }) => { u.lock = .8; u.lockOn = e; met(e, 1100, 100); va(1); assert(u.lock > .6, 'lunette'); });
  eq('condensateur', ({ u, e, perce }) => { u.tp = 1; perce(e, u); assert(u.tp > 1 && u.bil.eq.tp > 0); });
  eq('gyro', ({ u, e, perce }) => { perce(u, e); assert.equal(u.lock, u.eqV); });
  eq('coin', ({ u, e, perce }) => { perce(u, e); assert(e.open >= u.eqV); });
  eq('reserve', ({ u, e, perce }) => { u.hp = 5; perce(e, u); assert(!u.dead && u.sauf && u.hp > u.maxhp * (u.eqV - .03)); u.hp = 5; perce(e, u); assert(u.dead, 'une seule fois'); });
  eq('jonction', ({ s, u, ami, e }) => { u.tp = 9; ami.tp = 2; u.lock = 1; u.lockOn = e; assert(E.rupture(s, u, 0)); assert(ami.tp > 2.9); });
  eq('volet', ({ s, u, va }) => { u.open = 9; va(.1); assert(u.open > 8); s.obs = [{ x: 300, y: 380, r: 40 }]; va(.1); assert.equal(u.open, 0); });
  eq('oeil', ({ s, u, e, met, va }) => { s.obs = [{ x: 380, y: 300, r: 30 }]; met(e, 460, 300, Math.PI); va(1.5); assert(!u.target && u.lockOn === e && u.lock > .2, 'œil'); });
  eq('surpresseur', ({ u, e, va }) => { e.hp = e.maxhp = 1e6; va(6); assert(u.eqC > .3 && u.bil.eq.d > 0); });
  eq('turbine', ({ u, met, va }) => { met(u, 300, 100); u.tx = 900; va(1); assert(u.eqC > .6); u.tx = u.x; va(.1); assert.equal(u.eqC, 0); });
  eq('ressort', ({ e, va }) => { e.hp = e.maxhp = 1e6; e.tx = 900; e.speed = 0; const x = e.x; va(3); assert(e.x > x + 8); });
  eq('plomb', ({ u, e, va }) => { e.hp = e.maxhp = 1e6; e.stance = 1; va(20); assert(u.bil.eq.d > 0, 'plomb'); });
  { vus.add('cor'); const s = E.create({ decks: [[['braisier', 'odile', 'cor']], [['cabestan', 'ismene', null]]], aids: [[[['pelle'], []]], [[[], []]]], drill: true }), [u, e] = s.units; s.lvl[0] = 3; e.lock = .9; e.lockOn = u; assert(E.callAid(s, u)); assert.equal(e.lock, 0); }
  assert.equal(vus.size, D.EQUIPS.length, 'chaque équipement a son test');
}
// Stratégies adverses : cartes existantes, équipes légales et reconnaissables, comportement propre
{
  const S = require('../season.js'), day = new Date(2027, 1, 14); for (const k in D.STYLES) { const q = D.STYLES[k]; assert(q.name && q.dit && q.contre); for (const [t, l] of [['pilote', q.pilotes], ['machine', q.machines], ['equipement', q.equips]]) for (const id of l) assert.equal(D.BY_ID[id]?.type, t, id);
    let n = 0; for (let g = 1; g <= 10; g++) for (let i = 0; i < 10; i++) { const d = E.enemyDeck(g, E.rng(i * 31 + g), k); assert.equal(E.deckError(d), null); n += d.filter(u => q.pilotes.includes(u[1])).length; } assert(n > 120, `${k} reconnaissable ${n}`); }
  const vu = {}; for (let j = 0; j < 30; j++) for (const o of S.opponents(2, day, j * 60, j)) { assert(D.STYLES[o.style]); assert.equal(vu[o.name] ??= o.style, o.style, 'un équipage, une stratégie'); } assert(new Set(Object.values(vu)).size === 6);
  // Distance moyenne à l'adversaire le plus proche, face à une équipe immobile
  const loin = style => { let d = 0, n = 0; for (let k = 0; k < 4; k++) { const s = E.create({ decks: [[['cabestan', 'ismene', null], ['pilon', 'anselme', null], ['palan', 'maud', null]], [['bricole', 'hermance', null], ['crecelle', 'yelda', null], ['vigie', 'perle', null]]], seed: k, style, skill: [1, 1] }); s.units.forEach(u => { u.don = null; if (!u.team) u.ctrl = 0; }); for (let i = 0; i < 900 && s.over === null; i++) { E.step(s); s.fx.length = 0; if (i > 200) for (const u of s.units.slice(3)) if (!u.dead) { d += Math.min(900, ...s.units.slice(0, 3).filter(q => !q.dead).map(q => Math.hypot(q.x - u.x, q.y - u.y))); n++; } } } return d / n; };
  const a = loin('abordage'), b = loin(null), c = loin('siege'), d = loin('embuscade'); assert(a < b - 25 && b < c - 25 && c < d - 100, `abordage ${a}, sans ${b}, siège ${c}, embuscade ${d}`);
}
// Récits : capitaines, dialogues et journal
{
  const R = require('../recits.js'), S = require('../season.js'), day = new Date(2027, 1, 14); assert.equal(R.EQUIPAGES.length, S.rivals(0, day).length); assert.equal(new Set(R.EQUIPAGES.map(e => e.chef)).size, 15, 'un capitaine chacun');
  for (const e of R.EQUIPAGES) assert(D.BY_ID[e.chef]?.type === 'pilote' && e.devise && e.mots.length === 5 && e.mots.every(m => m.length < 80), e.chef);
  for (const [a, b, m, x, y] of R.LIENS) assert(D.BY_ID[a]?.type === 'pilote' && D.BY_ID[b]?.type === 'pilote' && a !== b && [1, 2, 3].includes(m) && x.length < 80 && y.length < 80, a + b);
  assert.equal(R.pique(0, null), R.EQUIPAGES[0].mots[0]); assert.equal(R.pique(0, [1, 0, 1]), R.EQUIPAGES[0].mots[1]); assert.equal(R.pique(0, [1, 1, 2]), R.EQUIPAGES[0].mots[2]);
  let vus = 0; for (let j = 0; j < 30; j++) for (const o of S.opponents(2, day, j * 60, j)) { assert.equal(E.deckError(o.deck), null); if (o.deck[0][1] === o.chef) vus++; } assert(vus > 60, 'capitaines à bord ' + vus);
  const lignes = new Set(); for (let k = 0; k < 30; k++) { const r = E.rng(k + 5), s = play({ decks: [E.enemyDeck(8, r), E.enemyDeck(8, r)], seed: k }), t = R.journal(s, k); assert(t && !/%|undefined|NaN/.test(t), t); lignes.add(t); } assert(lignes.size > 10, 'journal varié ' + lignes.size);
  assert.deepEqual(G.sanitize({ ...G.fresh(), memo: [null, [1, 'x', 9]] }).memo, [null, [1, 0, 2]]);
}
{ // Dossiers : chaque pilote et chaque machine a ses deux pages, chaque lieu ses rumeurs
  const F = require('../dossiers.js'), ids = D.CARDS.filter(c => ['pilote', 'machine'].includes(c.type)).map(c => c.id); assert.deepEqual(Object.keys(F.DOSSIERS).sort(), [...ids].sort());
  const tout = [...Object.values(F.DOSSIERS), ...Object.values(F.RUMEURS)].flat(); assert.equal(new Set(tout).size, tout.length, 'aucun doublon'); for (const [id, l] of Object.entries(F.DOSSIERS)) assert(l.length === 2 && l.every(t => t.length > 20 && t.length < 170), id);
  for (const m of D.MAPS) assert(F.RUMEURS[m.theme].length >= 6 && F.RUMEURS[m.theme].every(t => t.length < 100), m.theme);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(n => [F.pages('odile', n).length, F.suite('odile', n)]), [[0, 2], [0, 2], [1, 4], [1, 4], [2, null], [2, null]]); assert.deepEqual([F.pages('plaque', 5), F.suite('plaque', 1)], [[], null]);
}
console.log('Tests OK');
