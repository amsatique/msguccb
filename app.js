'use strict';
(() => {
  const $ = q => document.querySelector(q), KEY = 'ligne-de-rupture', scr = $('#screen'), dlg = $('#dlg'), TYPES = ['machine', 'pilote', 'equipement'], LABEL = { machine: 'Machine', pilote: 'Pilote', equipement: 'Équipement', appui: 'Appui' }, ALL = [...TYPES, 'appui'];
  const count = n => (n ? [1, 2, 4].filter(b => n & b).length : 0), stars = n => `<span class="stars" aria-label="${count(n)} étoiles sur 3">${[1, 2, 4].map(b => `<svg viewBox="0 0 20 20" class="${n & b ? 'got' : ''}"><path d="M10 1l2.7 6 6.3.7-4.7 4.3 1.3 6.300L10 15l-5.6 3.3 1.3-6.300L1 7.7 7.3 7z"/></svg>`).join('')}</span>`;
  const rand = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
  let save; try { save = Gacha.sanitize(JSON.parse(localStorage.getItem(KEY))); } catch { /* sauvegarde illisible */ } save ??= Gacha.fresh();
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { toast('Sauvegarde impossible sur cet appareil.'); } $('#scrap').textContent = `${save.scrap} ferraille`; Sound.mute(save.mute); };
  function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 2600); }
  const pct = v => '+' + Math.round(v * 100) + ' %';
  const line = c => c.type === 'machine' ? `${WEAPONS[c.weapon].name} · ${TERRAINS[c.terrain]}` : c.type === 'pilote' ? `${WEAPONS[c.fav].name} · ${SKILLS[c.skill]} ${pct(c.val)}` : c.type === 'appui' ? c.desc : `${MODS[c.mod]} ${pct(c.val)}`;
  const face = (c, lv, tag = 'button', extra = '') => `<${tag} class="card r${c.r}${lv ? '' : ' missing'}" data-id="${c.id}" ${extra}><span class="art">${Art.card(c)}</span><b>${c.name}</b><small>${lv ? line(c) : 'À découvrir'}</small><span class="foot"><i>${RARITIES[c.r].name}</i><i>${lv ? 'Niv. ' + lv : ''}</i><strong>${c.cost ?? ''}</strong></span></${tag}>`;
  function open(html) { dlg.onclose = null; dlg.innerHTML = html; dlg.querySelectorAll('[data-close]').forEach(b => (b.onclick = () => dlg.close())); if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
  function detail(c) {
    const lv = save.owned[c.id] || 0, row = (a, b) => `<dt>${a}</dt><dd>${b}</dd>`;
    const st = c.type === 'machine' ? row('Coque', Math.round(c.hp * 1.9)) + row('Vitesse', c.speed) + row('Rotation', c.turn) + row('Puissance', c.power.toFixed(2)) + row('Arme', `${WEAPONS[c.weapon].name}, portée ${WEAPONS[c.weapon].range}${WEAPONS[c.weapon].arc ? ', passe les obstacles' : ''}`) + row('Terrain', TERRAINS[c.terrain]) + row('Rupture', `${c.rupture}, ${c.burst} dégâts, ${c.energy} énergie`)
      : c.type === 'pilote' ? row('Précision', pct(c.aim)) + row('Esquive', pct(c.dodge)) + row('Arme favorite', WEAPONS[c.fav].name + ' (+12 % de dégâts)') + row(SKILLS[c.skill], pct(c.val)) : c.type === 'appui' ? row('Effet', c.desc) + row('Valeur', { heal: '28 % de la coque', energy: '30 énergie', slow: '−45 % de vitesse', shield: '−35 % de dégâts', strike: '190 dégâts' }[c.effect] || 'Immédiat') + (c.dur ? row('Durée', c.dur + ' s') : '') + row('Disponible', `Cadence ${c.need}, une fois par combat`) : row(MODS[c.mod], pct(c.val));
    open(`<div class="detail"><div>${c.type === 'machine' && lv && window.View3D ? `<canvas class="turn" aria-label="${c.name} en 3D, à tourner au doigt"></canvas>` : ''}${face(c, lv, 'div')}</div><div><h2>${c.name}</h2><p>${c.text}</p><dl>${c.cost ? row('Coût', c.cost) : ''}${st}</dl><p class="dim">${lv ? `Niveau ${lv} sur ${MAX_LEVEL}. Chaque doublon ajoute 3 %.` : 'Carte pas encore obtenue.'}</p><button class="main" data-close>Fermer</button></div></div>`);
    const cv = dlg.querySelector('.turn'); if (cv) { const end = View3D.preview(cv, c); if (end) dlg.onclose = end; else cv.remove(); }
  }
  const SCREENS = {
    camp() {
      const open9 = i => i === 0 || (save.stars[i - 1] & 1);
      scr.innerHTML = `<div class="head"><h1>Campagne</h1><span class="dim">${save.stars.reduce((n, s) => n + count(s), 0)} étoiles sur 30</span></div><ol class="missions">${MISSIONS.map((m, i) => `<li><button data-m="${i}" ${open9(i) ? '' : 'disabled'}><b>${i + 1}</b><span><strong>${m.name}</strong><small>${open9(i) ? GOALS[m.goal] : 'Réussissez la mission précédente'}</small></span>${stars(save.stars[i] || 0)}</button></li>`).join('')}</ol>`;
      $('.missions').onclick = e => { const b = e.target.closest('[data-m]'); if (b && !b.disabled) brief(+b.dataset.m); };
    },
    home() {
      const err = Engine.deckError(save.deck);
      scr.innerHTML = `<section class="home"><div class="lead"><h1>Trois machines.<br>Un câble à tenir.</h1><p>Glissez vos cartes sur le terrain, gardez l’ennemi dans votre zone de tir, puis déclenchez la Rupture.</p>
        <div class="row"><button class="main big" id="go">Partir en sortie</button><button class="big" id="camp">Campagne</button><button id="how">Comment jouer</button></div><p class="dim">Grade ${save.rank} sur 10 · ${save.wins} victoire${save.wins > 1 ? 's' : ''} en ${save.games} sortie${save.games > 1 ? 's' : ''}</p>${err ? `<p class="err">${err}</p>` : ''}</div>
        <div class="trio">${save.deck.map(s => (s[0] ? face(BY_ID[s[0]], save.owned[s[0]], 'button') : '')).join('')}</div></section>
        <footer><button id="mute">${save.mute ? 'Activer le son' : 'Couper le son'}</button><button id="view">${save.view === '3d' ? 'Passer en vue 2D' : 'Passer en vue 3D'}</button><button id="fpsb">${save.fps ? 'Masquer les FPS' : 'Afficher les FPS'}</button>${save.fps && save.view === '3d' ? '<button id="banc">Test de fluidité</button>' : ''}<button id="exp">Exporter la sauvegarde</button><button id="imp">Importer</button><input id="file" type="file" accept=".json,application/json" hidden><span id="version" class="dim">Version ${VERSION.n} · ${VERSION.date}</span></footer>`;
      $('#go').onclick = () => (err ? go('deck') : save.help ? sortie() : help(sortie)); $('#how').onclick = () => help(); $('#camp').onclick = () => go('camp');
      $('.trio').onclick = e => e.target.closest('.card') && go('deck');
      $('#mute').onclick = () => { save.mute = !save.mute; store(); go('home'); };
      $('#view').onclick = () => { save.view = save.view === '3d' ? '2d' : '3d'; store(); look(); go('home'); };
      $('#fpsb').onclick = () => { save.fps = !save.fps; store(); go('home'); };
      if ($('#banc')) $('#banc').onclick = () => { if (!window.View3D) return toast('La vue 3D se charge encore, réessayez dans un instant.'); Banc.run().then(l => { go('home'); open(`<h2>Test de fluidité</h2><p>Faites une capture de ce tableau.</p><dl>${l.map(q => `<dt>${q[0]}</dt><dd>${q[1]}</dd>`).join('')}</dl><div class="row"><button class="main" data-close>Fermer</button></div>`); }); };
      $('#exp').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(save)], { type: 'application/json' })); a.download = 'ligne-de-rupture.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
      $('#imp').onclick = () => $('#file').click();
      $('#file').onchange = async e => { let n = null; try { n = Gacha.sanitize(JSON.parse(await e.target.files[0].text())); } catch { /* fichier invalide */ } if (!n) return toast('Ce fichier n’est pas une sauvegarde valide.'); open('<h2>Remplacer votre partie ?</h2><p>La sauvegarde actuelle sera perdue.</p><div class="row"><button class="main" id="yes">Remplacer</button><button data-close>Annuler</button></div>'); $('#yes').onclick = () => { save = n; store(); dlg.close(); go('home'); }; };
    },
    deck() {
      const cost = Engine.deckCost(save.deck), err = Engine.deckError(save.deck);
      scr.innerHTML = `<div class="head"><h1>Hangar</h1><div class="cost ${cost > COST_LIMIT ? 'over' : ''}"><b>${cost}</b> / ${COST_LIMIT}<i><u style="transform:scaleX(${Math.min(1, cost / COST_LIMIT)})"></u></i></div></div>${err ? `<p class="err">${err}</p>` : ''}
        <div class="slots">${save.deck.map((s, i) => `<section><h2>Unité ${i + 1}<span>${Engine.slotCost(s)}</span></h2>${TYPES.map((t, j) => s[j] ? face(BY_ID[s[j]], save.owned[s[j]], 'button', `data-s="${i}" data-t="${j}"`) : `<button class="card empty" data-s="${i}" data-t="${j}">Ajouter : ${LABEL[t].toLowerCase()}</button>`).join('')}</section>`).join('')}</div><h2 class="sub">Appuis <small class="dim">un appel chacun par combat, sans coût</small></h2><div class="slots sups">${save.support.map((id, i) => id ? face(BY_ID[id], save.owned[id], 'button', `data-a="${i}"`) : `<button class="card empty" data-a="${i}">Ajouter : appui</button>`).join('')}</div>`;
      scr.onclick = e => { const b = e.target.closest('[data-s]'), a = e.target.closest('[data-a]'); if (b) choose(+b.dataset.s, +b.dataset.t); else if (a) chooseSup(+a.dataset.a); };
    },
    pull() {
      scr.innerHTML = `<div class="head"><h1>Tirage</h1></div><section class="pull"><div class="crate" aria-hidden="true"><i></i><i></i><i></i></div><div><p>Chaque caisse contient une carte. La ferraille se gagne en combat ; il n’y a rien à acheter.</p>
        <div class="row"><button class="main big" id="p10">Ouvrir 10 caisses · ${PULL10_COST}</button><button class="big" id="p1">Ouvrir 1 caisse · ${PULL_COST}</button></div>
        <table><caption>Chances par caisse</caption>${RARITIES.map(r => `<tr class="r${r.id}"><th>${r.name}</th><td>${Math.round(r.rate * 100)} %</td><td>${CARDS.filter(c => c.r === r.id).length} cartes</td></tr>`).join('')}</table>
        <p class="dim">Prototype ou mieux garanti d’ici ${Gacha.PITY_PROTO - save.pityP} caisse${Gacha.PITY_PROTO - save.pityP > 1 ? 's' : ''}, Relique d’ici ${Gacha.PITY_RELIC - save.pityR}. Un doublon améliore la carte ; au niveau ${MAX_LEVEL}, il redevient ferraille.</p></div></section>`;
      const p1 = $('#p1'), p10 = $('#p10'); p1.disabled = save.scrap < PULL_COST; p10.disabled = save.scrap < PULL10_COST; p1.onclick = () => pull(1, PULL_COST); p10.onclick = () => pull(10, PULL10_COST);
    },
    cards(type = 'machine') {
      const l = CARDS.filter(c => c.type === type), n = CARDS.filter(c => save.owned[c.id]).length;
      scr.innerHTML = `<div class="head"><h1>Collection</h1><span class="dim">${n} cartes sur ${CARDS.length}</span></div><div class="tabs">${ALL.map(t => `<button data-ty="${t}" aria-pressed="${t === type}">${LABEL[t]}s</button>`).join('')}</div><div class="grid">${l.map(c => face(c, save.owned[c.id])).join('')}</div>`;
      scr.querySelector('.tabs').onclick = e => e.target.dataset.ty && SCREENS.cards(e.target.dataset.ty); scr.querySelector('.grid').onclick = e => { const b = e.target.closest('.card'); if (b) detail(BY_ID[b.dataset.id]); };
    },
  };
  function choose(i, j) {
    const l = CARDS.filter(c => c.type === TYPES[j] && save.owned[c.id]).sort((a, b) => b.r - a.r || a.cost - b.cost), cur = save.deck[i][j], room = COST_LIMIT - Engine.deckCost(save.deck) + (cur ? BY_ID[cur].cost : 0);
    open(`<div class="head"><h2>${LABEL[TYPES[j]]}, unité ${i + 1}</h2><div class="row">${j === 2 && cur ? '<button id="rm">Retirer</button>' : ''}<button data-close>Fermer</button></div></div><p class="dim">${room} points disponibles. Choisir une carte déjà en service échange les deux.</p>${l.length ? `<div class="grid">${l.map(c => face(c, save.owned[c.id], 'button', c.id === cur ? 'aria-current="true"' : '')).join('')}</div>` : '<p>Aucun équipement pour l’instant. Le tirage en contient.</p>'}`);
    const put = id => { save.deck.forEach(s => { if (id && s[j] === id) s[j] = cur; }); save.deck[i][j] = id; store(); dlg.close(); go('deck'); };
    if ($('#rm')) $('#rm').onclick = () => put(null);
    const g = dlg.querySelector('.grid'); if (g) g.onclick = e => { const b = e.target.closest('.card'); if (b) put(b.dataset.id); };
  }
  function chooseSup(i) {
    const cur = save.support[i], l = CARDS.filter(c => c.type === 'appui' && save.owned[c.id]);
    open(`<div class="head"><h2>Appui ${i + 1}</h2><div class="row">${cur ? '<button id="rm">Retirer</button>' : ''}<button data-close>Fermer</button></div></div><div class="grid">${l.map(c => face(c, save.owned[c.id], 'button', c.id === cur ? 'aria-current="true"' : '')).join('')}</div>`);
    const put = id => { if (id && save.support[1 - i] === id) save.support[1 - i] = cur; save.support[i] = id; store(); dlg.close(); go('deck'); };
    if ($('#rm')) $('#rm').onclick = () => put(null);
    dlg.querySelector('.grid').onclick = e => { const b = e.target.closest('.card'); if (b) put(b.dataset.id); };
  }
  function brief(i) {
    const m = MISSIONS[i], p = BY_ID[m.who], got = save.stars[i] || 0, err = Engine.deckError(save.deck);
    open(`<div class="brief"><figure>${Art.card(p)}<figcaption>${p.name}</figcaption></figure><div><h2>${i + 1}. ${m.name}</h2><p class="say">${m.text}</p><p><b>${GOALS[m.goal]}</b> · ${MAPS[m.map].name}, ${TERRAINS[MAPS[m.map].terrain].toLowerCase()}</p><ul>${Campaign.starText(i).map((t, j) => `<li class="${got & (1 << j) ? 'got' : ''}">${t}</li>`).join('')}</ul>${err ? `<p class="err">${err}</p>` : ''}<div class="row"><button class="main big" id="fight" ${err ? 'disabled' : ''}>Lancer la mission</button><button id="hang">Hangar</button><button data-close>Fermer</button></div></div></div>`);
    $('#fight').onclick = () => { dlg.close(); if (save.help) mission(i); else help(() => mission(i)); }; $('#hang').onclick = () => { dlg.close(); go('deck'); };
  }
  function mission(i) {
    const c = Campaign.setup(i);
    Battle.start({ decks: [save.deck.map(s => [...s]), c.foe], levels: [{ ...save.owned }, c.foeLevels], map: c.map, seed: Math.floor(rand() * 2 ** 32), view: save.view, fps: save.fps, skill: [.6, c.foeSkill], time: c.time, gauge: c.gauge, goal: c.goal, boost: c.boost, supports: [[...save.support], c.foeSup], title: GOALS[c.goal] }, s => endMission(i, s));
  }
  function endMission(i, s) {
    const r = Campaign.stars(i, s), old = save.stars[i] || 0, now = r.reduce((n, b, j) => n | (b ? 1 << j : 0), old), win = r[0], fresh = count(now) - count(old), scrap = (win ? 120 : 80) + fresh * 150;
    while (save.stars.length < i) save.stars.push(0); save.stars[i] = now; save.games++; if (win) save.wins++; save.scrap += scrap;
    let gift = null; if (now === 7 && old !== 7) { const pool = CARDS.filter(c => c.r === (i === 9 ? 3 : i >= 4 ? 2 : 1)); gift = Gacha.add(save, pool[Math.floor(rand() * pool.length)].id); }
    store(); go('camp'); const next = win && i < 9;
    open(`<div class="${gift ? 'detail' : ''}">${gift ? face(BY_ID[gift.id], gift.level, 'div') : ''}<div><h2>${win ? (i === 9 ? 'La ligne est libre' : 'Mission réussie') : 'Mission échouée'}</h2>${win && i === 9 ? '<p class="say">Orvane coupe ses moteurs. Pour la première fois depuis trente ans, les lunes sont reliées sans rien devoir à personne.</p>' : ''}<ul class="done">${Campaign.starText(i).map((t, j) => `<li class="${r[j] ? 'got' : ''}">${t}</li>`).join('')}</ul><dl><dt>Ferraille</dt><dd>+${scrap}</dd>${gift ? `<dt>Trois étoiles</dt><dd>${BY_ID[gift.id].name}</dd>` : ''}${save.fps && s.perf ? `<dt>Fluidité</dt><dd>${s.perf}</dd>` : ''}</dl><div class="row">${next ? '<button class="main big" id="next">Mission suivante</button>' : ''}<button class="${next ? '' : 'main big'}" id="again">Rejouer</button><button data-close>Retour</button></div></div></div>`);
    $('#again').onclick = () => { dlg.close(); mission(i); }; if (next) $('#next').onclick = () => { dlg.close(); brief(i + 1); };
  }
  function pull(n, cost) {
    if (save.scrap < cost) return; save.scrap -= cost; const got = [...Array(n)].map(() => Gacha.roll(save, rand)); store();
    const then = () => go('pull'), rank = g => BY_ID[g.id].r * 4 + (BY_ID[g.id].type === 'machine' ? 2 : 0) + (g.isNew ? 1 : 0), best = got.reduce((b, g, i) => (rank(g) > rank(got[b]) ? i : b), 0);
    if (save.view !== '3d' || !window.View3D || matchMedia('(prefers-reduced-motion: reduce)').matches || !unbox(got, best, then)) reveal(got, then);
  }
  // La plus belle carte du tirage sort d'une caisse en 3D ; les autres suivent dans la grille
  function unbox(got, best, then) {
    const g = got[best], c = BY_ID[g.id], tone = ['#c3cfc6', '#6fd0b6', '#ff8a5c', '#ffd84f'][c.r], more = got.length > 1;
    open(`<div class="unbox r${c.r}"><canvas aria-label="Ouverture de la caisse"></canvas>${c.type === 'machine' ? '' : `<div class="pop" hidden>${face(c, g.level, 'div')}</div>`}<div class="cap" hidden><i>${RARITIES[c.r].name}${g.isNew ? ', nouvelle' : g.salvage ? '' : `, niveau ${g.level}`}</i><h2>${c.name}</h2><p>${line(c)}</p></div><button id="skip">Passer</button></div>`);
    const cap = dlg.querySelector('.cap'), pop = dlg.querySelector('.pop'), btn = $('#skip'); let done = false;
    const run = View3D.crate(dlg.querySelector('canvas'), c, tone, k => { if (k === 'land') Sound.boom(); else if (k === 'charge') Sound.wind(); else if (k === 'open') { Sound.rupture(); if (pop) pop.hidden = false; } else { done = true; Sound.card(c.r); cap.hidden = false; btn.textContent = more ? 'Voir les autres cartes' : 'Continuer'; btn.className = 'main'; } });
    if (!run) return false;
    dlg.onclose = () => { run.stop(); then(); };
    btn.onclick = () => { if (!done) return run.skip(); if (!more) return dlg.close(); run.stop(); reveal(got, then, best); };
    return true;
  }
  function reveal(got, then, first) {
    open(`<div class="head"><h2>${got.length > 1 ? 'Dix caisses' : 'Une caisse'}</h2><button class="main" id="all">Tout ouvrir</button></div><div class="grid reveal">${got.map((g, i) => { const c = BY_ID[g.id]; return `<button class="flip r${c.r}" data-i="${i}" aria-label="Ouvrir la caisse ${i + 1}"><span class="back"></span></button>`; }).join('')}</div>`);
    let left = got.length; const all = $('#all');
    const flip = b => { if (!b || b.dataset.open) return; b.dataset.open = 1; const g = got[b.dataset.i], c = BY_ID[g.id]; Sound.card(c.r); b.removeAttribute('aria-label'); b.innerHTML = face(c, g.level, 'span') + `<em>${g.isNew ? 'Nouvelle' : g.salvage ? `+${g.salvage} ferraille` : `Niveau ${g.level}`}</em>`; if (!--left) all.textContent = 'Continuer'; };
    dlg.querySelector('.reveal').onclick = e => flip(e.target.closest('.flip'));
    all.onclick = () => { if (!left) return dlg.close(); [...dlg.querySelectorAll('.flip:not([data-open])')].forEach((b, i) => setTimeout(() => flip(b), i * 110)); }; dlg.onclose = then; if (first !== undefined) flip(dlg.querySelectorAll('.flip')[first]);
  }
  function help(then) {
    open(`<h2>Comment jouer</h2><ol><li><b>Déplacez</b> chaque unité en glissant sa carte. Plusieurs doigts, plusieurs unités.</li><li><b>Visez</b> : le tir part seul quand un ennemi est dans la zone colorée. En mode Manuel, tournez la poignée ronde.</li><li><b>Postures</b> : Assaut bat Tir, Tir bat Garde, Garde bat Assaut.</li><li><b>Rupture</b> : gardez la même cible en zone pour remplir Visée. Avec assez d’énergie, touchez le bouton, lisez les chiffres, confirmez.</li><li><b>Appuis</b> : vos dégâts font monter la cadence de l’équipe, qui débloque un appel par carte.</li><li><b>Esquivez</b> une Rupture adverse en passant derrière un obstacle ou hors de portée.</li><li>Une machine détruite retire son <b>coût</b> à votre jauge, puis revient. La première jauge vide perd.</li></ol><button class="main big" data-close>${then ? 'Au combat' : 'Fermer'}</button>`);
    dlg.onclose = () => { save.help = true; store(); if (then) then(); };
  }
  function sortie() {
    const seed = Math.floor(rand() * 2 ** 32), r = Engine.rng(seed), foe = Engine.enemyDeck(save.rank, r), lv = Object.fromEntries(foe.flat().filter(Boolean).map(id => [id, 1 + Math.floor(save.rank / 3)]));
    const foeSup = save.rank < 3 ? [] : SUPPORTS.filter(c => c.r <= save.rank / 3).sort(() => r() - .5).slice(0, save.rank < 6 ? 1 : 2).map(c => c.id);
    Battle.start({ decks: [save.deck.map(s => [...s]), foe], levels: [{ ...save.owned }, lv], map: Math.floor(r() * MAPS.length), seed, view: save.view, fps: save.fps, skill: [.6, .1 + save.rank * .09], supports: [[...save.support], foeSup] }, end);
  }
  function end(s) {
    const win = s.over === 0, scrap = win ? 250 + save.rank * 15 : 120; save.games++; save.scrap += scrap; const up = win && save.rank < 10; if (win) save.wins++; if (up) save.rank++;
    const pool = CARDS.filter(c => c.r <= (win ? 1 : 0)), gift = Gacha.add(save, pool[Math.floor(rand() * pool.length)].id), c = BY_ID[gift.id]; store(); go('home');
    open(`<div class="detail">${face(c, gift.level, 'div')}<div><h2>${win ? 'Le câble tient' : s.over < 0 ? 'Égalité' : 'Repli général'}</h2><dl><dt>Votre jauge</dt><dd>${s.gauge[0]}</dd><dt>Jauge adverse</dt><dd>${s.gauge[1]}</dd><dt>Ferraille</dt><dd>+${scrap}</dd><dt>Carte de sortie</dt><dd>${c.name}${gift.isNew ? ', nouvelle' : ''}</dd>${up ? `<dt>Grade</dt><dd>${save.rank}</dd>` : ''}${save.fps && s.perf ? `<dt>Fluidité</dt><dd>${s.perf}</dd>` : ''}</dl><div class="row"><button class="main big" id="again">Rejouer</button><button data-close>Retour</button></div></div></div>`);
    $('#again').onclick = () => { dlg.close(); sortie(); };
  }
  let here = 'home', shots = null;
  // Les cartes suivent la vue choisie : rendus 3D ou dessins 2D
  function look() { if (window.View3D && save.view === '3d') shots ??= View3D.thumbs(MACHINES); Art.use(save.view === '3d' ? shots : null); }
  addEventListener('view3d', () => { look(); if (!dlg.open && !document.body.classList.contains('fighting')) go(here); });
  function go(n) { here = n; scr.onclick = null; document.querySelectorAll('[data-go]').forEach(b => (b.dataset.go === n ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'))); SCREENS[n](); scr.scrollTop = 0; }
  $('#bar').onclick = e => { const b = e.target.closest('[data-go]'); if (b) { Sound.tap(); go(b.dataset.go); } };
  store(); go('home'); if (window.View3D) { look(); go('home'); }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
