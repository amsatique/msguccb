'use strict';
(() => {
  const $ = q => document.querySelector(q), KEY = 'ligne-de-rupture', scr = $('#screen'), dlg = $('#dlg'), TYPES = ['machine', 'pilote', 'equipement'], LABEL = { machine: 'Machine', pilote: 'Pilote', equipement: 'Équipement', appui: 'Appui' }, ALL = [...TYPES, 'appui'];
  const count = n => (n ? [1, 2, 4].filter(b => n & b).length : 0), stars = n => `<span class="stars" aria-label="${count(n)} étoiles sur 3">${[1, 2, 4].map(b => `<svg viewBox="0 0 20 20" class="${n & b ? 'got' : ''}"><path d="M10 1l2.7 6 6.3.7-4.7 4.3 1.3 6.300L10 15l-5.6 3.3 1.3-6.300L1 7.7 7.3 7z"/></svg>`).join('')}</span>`;
  const rand = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
  let save; try { save = Gacha.sanitize(JSON.parse(localStorage.getItem(KEY))); } catch { /* sauvegarde illisible */ } save ??= Gacha.fresh();
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { toast('Sauvegarde impossible sur cet appareil.'); } $('#scrap').textContent = `${save.scrap} ferraille · ${save.jetons} jetons`; Sound.mute(save.mute); };
  function toast(t) { document.querySelector('.toast')?.remove(); const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 2600); }
  const lvl = () => Engine.autoLevel(save.auto);
  const pct = v => '+' + Math.round(v * 100) + ' %';
  const line = c => c.type === 'machine' ? `${WEAPONS[c.weapon].name} · ${TERRAINS[c.terrain]}` : c.type === 'pilote' ? `${WEAPONS[c.fav].name} · ${SKILLS[c.skill]} ${pct(c.val)}` : c.type === 'appui' ? c.desc : `${MODS[c.mod]} ${modText(c)}`;
  const face = (c, lv, tag = 'button', extra = '', note = '') => `<${tag} class="card r${c.r}${lv ? '' : ' missing'}${lv && save.foil[c.id] ? ' foil' : ''}" data-id="${c.id}" ${extra}><span class="art">${Art.card(c)}</span><b>${c.name}</b><small>${lv ? note || line(c) : 'À découvrir'}</small><span class="foot"><i>${RARITIES[c.r].name}</i><i>${lv ? 'Niv. ' + lv : ''}</i><strong>${c.cost ?? ''}</strong></span></${tag}>`;
  function open(html) { dlg.onclose = null; dlg.innerHTML = html; dlg.querySelectorAll('[data-close]').forEach(b => (b.onclick = () => dlg.close())); if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
  function detail(c) {
    const lv = save.owned[c.id] || 0, row = (a, b) => `<dt>${a}</dt><dd>${b}</dd>`;
    const st = c.type === 'machine' ? row('Coque', Math.round(c.hp * 1.9)) + row('Vitesse', c.speed) + row('Rotation', c.turn) + row('Puissance', c.power.toFixed(2)) + row('Arme', `${WEAPONS[c.weapon].name}, portée ${WEAPONS[c.weapon].range}${WEAPONS[c.weapon].arc ? ', passe les obstacles' : ''}`) + row('Postures', c.modes.map((v, i) => (v ? `${Engine.STANCES[i]} : ${WEAPONS[c.arms[i]].name.toLowerCase()} ${Math.round(WEAPONS[c.arms[i]].range * v)}` : '')).filter(Boolean).join('<br>')) + row('Percée', `Rend la cible ${[...new Set(c.arms.filter((_, i) => c.modes[i]))].map(w => `${Engine.BREAK[w][2]} (${WEAPONS[w].name.toLowerCase()})`).join(' ou ')} pendant 8 s`) + row('Terrain', TERRAINS[c.terrain]) + c.ops.map((o, i) => row(o.boost ? 'Réglage' : i ? 'Rupture majeure' : 'Rupture', `${o.name}, ${o.boost ? o.desc + ` pendant ${Engine.BOOST_TIME} s` : Math.round(c.burst * Engine.IMPACT * o.x) + ' dégâts'}, ${o.tp} point${o.tp > 1 ? 's' : ''}${o.need > 1 ? `, cadence ${o.need}` : ''}${o.x > 1 ? `. Pilote ${WEAPONS[c.weapon].name}${c.duo ? ' ou du duo' : ''}, sinon −${Math.round((1 - Engine.MISFIT) * 100)} %` : ''}`)).join('') + (c.duo ? row('Duo', `${BY_ID[c.duo].name} : +8 % de dégâts, visée plus rapide`) : '') + row('En renfort', `${c.esc.name} : ${c.esc.text}, cadence ${ESC_NEED}`)
      : c.type === 'pilote' ? row('Précision', pct(c.aim)) + row('Esquive', pct(c.dodge)) + row('Arme favorite', WEAPONS[c.fav].name + ' (+12 % de dégâts)') + row(SKILLS[c.skill], pct(c.val)) + row('Talent', `${SKILLS[TALENTS[c.id][0]]} ${pct(TALENTS[c.id][1])}, à la cadence ${TALENTS[c.id][2]}`) + row('Duo', CARDS.filter(m => m.duo === c.id).map(m => m.name).join(', ')) + row('En soutien', `${pct(.16 + .05 * c.r)} de dégâts en attaque, −${Math.round((.4 + .07 * c.r) * 100)} % en défense, 1 point`) + row('Avec lui', `${c.esc.name} : ${c.esc.text}, cadence ${ESC_NEED}`) : c.type === 'appui' ? row('Effet', c.desc) + row('Valeur', { heal: '28 % de la coque', energy: '2 points tactiques', slow: '−45 % de vitesse', shield: '−35 % de dégâts', strike: '190 dégâts' }[c.effect] || 'Immédiat') + (c.dur ? row('Durée', c.dur + ' s') : '') + row('Disponible', `Cadence ${c.need}, une fois par combat`) : row(MODS[c.mod], modText(c));
    open(`<div class="detail"><div>${c.type === 'machine' && lv && window.View3D ? `<canvas class="turn" aria-label="${c.name} en 3D, à tourner au doigt"></canvas>` : ''}${face(c, lv, 'div')}</div><div><h2>${c.name}</h2><p>${c.text}</p><dl>${c.cost ? row('Coût', c.cost) : ''}${st}</dl><p class="dim">${lv ? `Niveau ${lv} sur ${MAX_LEVEL}. Chaque doublon ajoute 3 %.` : 'Carte pas encore obtenue.'}${save.foil[c.id] ? ' Version brillante.' : ''}</p><button class="main" data-close>Fermer</button></div></div>`);
    const cv = dlg.querySelector('.turn'); if (cv) { const end = View3D.preview(cv, c); if (end) dlg.onclose = end; else cv.remove(); }
  }
  let chap = null; // chapitre affiché ; par défaut, celui de la prochaine mission
  const SCREENS = {
    camp() {
      const open9 = i => i === 0 || (save.stars[i - 1] & 1), todo = MISSIONS.findIndex((_, i) => !(save.stars[i] & 1)), c = chap ?? Math.floor(Math.max(0, todo) / PER), from = c * PER;
      scr.innerHTML = `<div class="head"><h1>Campagne</h1><span class="dim">${save.stars.slice(from, from + PER).reduce((n, s) => n + count(s), 0)} étoiles sur ${PER * 3}</span></div><div class="tabs">${CHAPTERS.map((n, k) => `<button data-chap="${k}" aria-pressed="${k === c}">${k + 1}. ${n}</button>`).join('')}</div><ol class="missions">${MISSIONS.slice(from, from + PER).map((m, j) => [m, from + j]).map(([m, i]) => `<li><button data-m="${i}" ${open9(i) ? '' : 'disabled'}><b>${i + 1}</b><span><strong>${m.name}</strong><small>${open9(i) ? GOALS[m.goal] : 'Réussissez la mission précédente'}</small></span>${stars(save.stars[i] || 0)}</button></li>`).join('')}</ol>`;
      scr.querySelectorAll('[data-chap]').forEach(b => (b.onclick = () => { chap = +b.dataset.chap; go('camp'); }));
      $('.missions').onclick = e => { const b = e.target.closest('[data-m]'); if (b && !b.disabled) brief(+b.dataset.m); };
    },
    home() {
      const err = problem(), jobs = Season.today(save, new Date());
      scr.innerHTML = `<section class="home"><div class="lead"><h1>Trois machines.<br>Un câble à tenir.</h1><p>Glissez vos cartes sur le terrain, gardez l’ennemi dans votre zone de tir, puis déclenchez la Rupture.</p>
        <div class="row"><button class="main big" id="lig">Ligue</button><button class="big" id="go">Partir en sortie</button><button class="big" id="camp">Campagne</button><button id="how">Comment jouer</button></div>${rung()}<p class="dim">${save.wins} victoire${save.wins > 1 ? 's' : ''} en ${save.games} sortie${save.games > 1 ? 's' : ''} · Pilote automatique niveau ${lvl()} sur 10${save.best ? ` · Record ${num(save.best)}` : ''}</p>${err ? `<p class="err">${err}</p>` : ''}<section class="jobs"><h2>Contrats du jour <small class="dim">${Season.JOB_PAY.jet} jetons et ${Season.JOB_PAY.scrap} ferraille chacun</small></h2><ul>${jobs.map(j => `<li class="${j.prog >= j.goal ? 'got' : ''}"><span>${j.text}</span><b>${j.prog} / ${j.goal}</b></li>`).join('')}</ul></section></div>
        <div class="trio">${save.deck.map(s => (s[0] ? face(BY_ID[s[0]], save.owned[s[0]], 'button') : '')).join('')}</div></section>
        <footer><button id="mute">${save.mute ? 'Activer le son' : 'Couper le son'}</button><button id="view">${save.view === '3d' ? 'Passer en vue 2D' : 'Passer en vue 3D'}</button>${save.view === '3d' && window.View3D ? `<button id="style">${View3D.reel ? 'Style dessiné' : 'Style réaliste'}</button>` : ''}<button id="fpsb">${save.fps ? 'Masquer les FPS' : 'Afficher les FPS'}</button>${save.fps && save.view === '3d' ? '<button id="banc">Test de fluidité</button>' : ''}<button id="exp">Exporter la sauvegarde</button><button id="imp">Importer</button><input id="file" type="file" accept=".json,application/json" hidden><span id="version" class="dim">Version ${VERSION.n} · ${VERSION.date}</span></footer>`;
      $('#go').onclick = () => (err ? go('deck') : save.help ? field() : intro(field)); $('#how').onclick = () => help(); $('#camp').onclick = () => go('camp'); $('#lig').onclick = () => go('ligue');
      $('.trio').onclick = e => e.target.closest('.card') && go('deck');
      $('#mute').onclick = () => { save.mute = !save.mute; store(); go('home'); };
      $('#view').onclick = () => { save.view = save.view === '3d' ? '2d' : '3d'; store(); look(); go('home'); };
      if ($('#style')) $('#style').onclick = () => View3D.style();
      $('#fpsb').onclick = () => { save.fps = !save.fps; store(); go('home'); };
      if ($('#banc')) $('#banc').onclick = () => { if (!window.View3D) return toast('La vue 3D se charge encore, réessayez dans un instant.'); Banc.run().then(l => { go('home'); open(`<h2>Test de fluidité</h2><p>Faites une capture de ce tableau.</p><dl>${l.map(q => `<dt>${q[0]}</dt><dd>${q[1]}</dd>`).join('')}</dl><div class="row"><button class="main" data-close>Fermer</button></div>`); }); };
      $('#exp').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(save)], { type: 'application/json' })); a.download = 'ligne-de-rupture.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
      $('#imp').onclick = () => $('#file').click();
      $('#file').onchange = async e => { let n = null; try { n = Gacha.sanitize(JSON.parse(await e.target.files[0].text())); } catch { /* fichier invalide */ } if (!n) return toast('Ce fichier n’est pas une sauvegarde valide.'); open('<h2>Remplacer votre partie ?</h2><p>La sauvegarde actuelle sera perdue.</p><div class="row"><button class="main" id="yes">Remplacer</button><button data-close>Annuler</button></div>'); $('#yes').onclick = () => { save = n; store(); dlg.close(); go('home'); }; };
    },
    deck() {
      const cost = Engine.deckCost(save.deck), esc = Engine.aidCost(save.aid), err = problem(), bar = (t, v, m) => `<div class="cost ${v > m ? 'over' : ''}">${t} <b>${v}</b> / ${m}<i><u style="transform:scaleX(${Math.min(1, v / m)})"></u></i></div>`;
      const cell = (i, j) => { const id = slot(i, j), at = `data-s="${i}" data-t="${j}"`, t = PLACE[j].toLowerCase(); return id ? face(BY_ID[id], save.owned[id], 'button', at, j > 2 ? BY_ID[id].esc.name : '') : `<button class="card empty" ${at} ${j > 2 ? `aria-label="Ajouter : ${t}"` : ''}>${j > 2 ? '+' : `Ajouter : ${t}`}</button>`; };
      const three = (i, j, t) => `<div class="trois"><small class="tag">${t}</small><div>${[0, 1, 2].map(k => cell(i, j + k)).join('')}</div></div>`;
      // Pilotage de départ, manœuvre prioritaire de l'IA, et accord entre le pilote et l'arme de la Majeure
      const drive = (s, i) => { const m = BY_ID[s[0]], p = BY_ID[s[1]], major = m?.ops.find(o => o.x > 1); if (!m) return ''; return `<div class="drive"><button data-ctrl="${i}"><small>Pilotage</small><b>${Battle.CTRL[save.ctrl[i]]}</b></button>${save.ctrl[i] > 1 ? `<button data-pref="${i}"><small>Priorité</small><b>${Battle.prefName(m, save.pref[i])}</b></button>` : ''}<p>${DRIVE[save.ctrl[i]]}</p>${major && p ? `<p class="${Engine.suited(m, p) ? 'good' : 'err'}">${major.name} : ${Engine.suited(m, p) ? 'pilote adapté' : `−${Math.round((1 - Engine.MISFIT) * 100)} % sans un pilote ${WEAPONS[m.weapon].name}`}</p>` : ''}</div>`; };
      const duo = s => s[0] && BY_ID[s[0]].duo && BY_ID[s[0]].duo === s[1];
      scr.innerHTML = `<div class="head"><h1>Hangar</h1><div class="row">${bar('Unités', cost, COST_LIMIT)}${bar('Escorte', esc, AID_LIMIT)}<button id="auto">Composer l’escorte</button></div></div>${err ? `<p class="err">${err}</p>` : ''}
        <p class="dim">Les Renforts sont des machines que vous appelez en combat, une à la fois et dans l’ordre. Les Soutiens sont des pilotes que vous engagez sur l’écran de Rupture, en attaque ou en défense, pour un point tactique chacun. À partir de la cadence ${ESC_NEED}, chacun ajoute sa compétence. L’escorte est facultative.</p>
        <div class="slots">${save.deck.map((s, i) => `<section><h2>Unité ${i + 1}${duo(s) ? '<em>Duo</em>' : ''}<span>${Engine.slotCost(s)}</span></h2>${[0, 1, 2].map(j => `<div class="${j ? '' : 'wide'}">${cell(i, j)}</div>`).join('')}${three(i, 3, 'Renforts')}${three(i, 6, 'Soutiens')}${drive(s, i)}</section>`).join('')}</div><h2 class="sub">Appuis <small class="dim">un appel chacun par combat, sans coût</small></h2><div class="slots sups">${save.support.map((id, i) => id ? face(BY_ID[id], save.owned[id], 'button', `data-a="${i}"`) : `<button class="card empty" data-a="${i}">Ajouter : appui</button>`).join('')}</div>`;
      scr.querySelectorAll('[data-ctrl]').forEach(b => (b.onclick = () => { const i = b.dataset.ctrl; save.ctrl[i] = Battle.ORDER[save.ctrl[i]]; again(); }));
      scr.querySelectorAll('[data-pref]').forEach(b => (b.onclick = () => { const i = b.dataset.pref; save.pref[i] = Battle.nextPref(BY_ID[save.deck[i][0]], save.pref[i]); again(); }));
      const again = () => { const y = scr.scrollTop; store(); go('deck'); scr.scrollTop = y; };
      scr.onclick = e => { const b = e.target.closest('[data-s]'), a = e.target.closest('[data-a]'); if (b) choose(+b.dataset.s, +b.dataset.t); else if (a) chooseSup(+a.dataset.a); };
      $('#auto').onclick = () => { escort(); store(); go('deck'); };
    },
    ligue() {
      const now = new Date(), n = save.season.n, z = Season.info(n), pts = save.season.pts, k = Season.classOf(pts), c = Season.CLASSES[k], up = Season.CLASSES[k + 1], err = problem(), foes = Season.opponents(n, now, pts, save.season.games);
      const table = [...Season.rivals(n, now), { me: 1, name: 'Vous', pts }].sort((a, b) => b.pts - a.pts), end = new Date(now.getFullYear(), now.getMonth() + 1, 1), left = Math.ceil((end - now) / 864e5);
      scr.innerHTML = `<div class="head"><h1>Ligue</h1><span class="dim">Saison ${n + 1}, « ${z.name} » · encore ${left} jour${left > 1 ? 's' : ''}</span></div>${err ? `<p class="err">${err}</p>` : ''}
        <section class="ligue"><div><div class="cost">Classe <b>${c.name}</b><span class="dim">${pts} points${up ? `, ${up.name} à ${up.min}` : ', classe la plus haute'}</span><i><u style="transform:scaleX(${up ? (pts - c.min) / (up.min - c.min) : 1})"></u></i></div>
        <p>Cette saison, les armes de type <b>${WEAPONS[z.weapon].name}</b> font ${pct(z.val)} de dégâts dans les deux camps.</p>
        <div class="foes">${foes.map((o, i) => `<button data-o="${i}" ${err ? 'disabled' : ''}><span class="who"><strong>${o.name}</strong><small>${o.label} · ${MAPS[o.map].name}</small></span><span class="team">${o.deck.map(s => `<span class="r${BY_ID[s[0]].r}">${Art.card(BY_ID[s[0]])}</span>`).join('')}</span><b>+${o.win}<small>−${o.lose}</small></b></button>`).join('')}</div>
        <p class="dim">Les équipages rivaux sont fictifs et joués par l’IA. Une défaite ne fait jamais perdre une classe. En fin de saison : ${c.jet} jetons${c.bon2 ? ', un bon Prototype' : ''}${c.bon3 ? ', un bon Relique' : ''} pour votre classe actuelle.</p></div>
        <ol class="rank">${table.map((q, i) => `<li class="${q.me ? 'me' : ''}"><i>${i + 1}</i><span>${q.name}</span><b>${q.pts}</b></li>`).join('')}</ol></section>`;
      $('.foes').onclick = e => { const b = e.target.closest('[data-o]'); if (b && !b.disabled) { const o = foes[b.dataset.o]; if (save.help) ranked(o); else intro(() => ranked(o)); } };
    },
    pull(tab = 'caisses') {
      const z = Season.info(save.season.n), names = z.feat.map(id => BY_ID[id].name), tabs = { caisses: 'Caisses', comptoir: 'Comptoir', planche: `Planche à gratter${save.grat ? ` (${save.grat})` : ''}` };
      const head = `<div class="head"><h1>Tirage</h1><div class="tabs">${Object.entries(tabs).map(([k, t]) => `<button data-tab="${k}" aria-pressed="${k === tab}">${t}</button>`).join('')}</div></div>`;
      const body = {
        caisses: () => {
          const left = (n, w) => `${w} d’ici ${n} caisse${n > 1 ? 's' : ''}`, box = (id, name, text, art) => `<section class="caisse"><div class="show">${art}</div><h2>${name}</h2><p>${text}</p><div class="row"><button class="main" data-pull="10" data-box="${id}" ${save.scrap < PULL10_COST ? 'disabled' : ''}>10 caisses · ${PULL10_COST}</button><button data-pull="1" data-box="${id}" ${save.scrap < PULL_COST ? 'disabled' : ''}>1 caisse · ${PULL_COST}</button></div></section>`, three = l => l.map(id => `<span class="r${BY_ID[id].r}">${Art.card(BY_ID[id])}</span>`).join('');
          return `<div class="caisses">${box('saison', `Vedettes : ${z.name}`, `${names.join(', ')}. À rareté égale, une chance sur deux d’obtenir une vedette.${save.feat ? ' <b>Votre prochaine Relique ici sera la vedette.</b>' : ''}`, three(z.feat))}${box('ligne', 'Caisse de la Ligne', `Toutes les cartes : machines, pilotes, équipements et appuis.`, three(['brume', 'signal', 'oeil']))}${box('machine', 'Caisse de chantier', 'Uniquement des machines, dont les versions d’as.', three(['pilon', 'braisier', 'noctuelle_as']))}</div>
          <section class="odds"><table><caption>Chances par caisse, identiques partout</caption>${RARITIES.map(q => `<tr class="r${q.id}"><th>${q.name}</th><td>${Math.round(q.rate * 100)} %</td><td>${CARDS.filter(c => c.r === q.id).length} cartes</td></tr>`).join('')}</table>
          <div><p><b>${left(Gacha.PITY_PROTO - save.pityP, 'Prototype ou mieux garanti')}, ${left(Gacha.PITY_RELIC - save.pityR, 'Relique')}.</b> Ces garanties sont communes aux trois caisses.</p><p>Chaque caisse donne aussi 1 jeton pour le comptoir. ${Math.round(Gacha.FOIL * 100)} % des cartes sortent en version brillante, un effet purement visuel.</p><p class="dim">Un doublon améliore la carte ; au niveau ${MAX_LEVEL}, il redevient ferraille et jetons. Tout se gagne en jouant, il n’y a rien à acheter.</p></div></section>`;
        },
        comptoir: () => `<p>Échangez vos jetons contre la carte de votre choix, ou utilisez un bon. Une carte déjà possédée monte d’un niveau.</p><p class="dim">${save.jetons} jetons · ${save.bons[0]} bon${save.bons[0] > 1 ? 's' : ''} Prototype · ${save.bons[1]} bon${save.bons[1] > 1 ? 's' : ''} Relique. Prix : ${RARITIES.map(q => `${q.name} ${Gacha.PRICE[q.id]}`).join(', ')}.</p><div class="grid">${[...CARDS].sort((a, b) => b.r - a.r).map(c => face(c, save.owned[c.id])).join('')}</div>`,
        planche: () => { const l = Season.sheet(save), rest = l.filter((_, i) => !save.sheet.open.includes(i)), sum = Object.keys(Season.LOT).map(k => [k, rest.filter(q => q === k).length]).filter(q => q[1]); return `<section class="planche"><div class="cases">${l.map((k, i) => save.sheet.open.includes(i) ? `<span class="${k}">${Season.LOT[k]}</span>` : `<button data-c="${i}" aria-label="Case ${i + 1}" ${save.grat ? '' : 'disabled'}></button>`).join('')}</div><div><h2>Planche ${save.sheet.n + 1}</h2><p>${save.grat ? `Vous pouvez gratter ${save.grat} case${save.grat > 1 ? 's' : ''}.` : 'Terminez un combat pour gratter une case, gagnez-le pour en gratter deux.'}</p><p>Encore à trouver :</p><ul>${sum.map(([k, n]) => `<li>${n} × ${Season.LOT[k]}</li>`).join('')}</ul><p class="dim">Tous les lots de la planche finissent par sortir. Une planche sur quatre contient un bon Relique à la place du bon Prototype.</p></div></section>`; },
      }[tab]();
      scr.innerHTML = head + body;
      scr.onclick = e => {
        const t = e.target.closest('[data-tab]'), p = e.target.closest('[data-pull]'), c = e.target.closest('[data-c]'), k = tab === 'comptoir' && e.target.closest('.card');
        if (t) SCREENS.pull(t.dataset.tab); else if (p) pull(+p.dataset.pull, p.dataset.pull === '10' ? PULL10_COST : PULL_COST, p.dataset.box); else if (k) trade(BY_ID[k.dataset.id]);
        else if (c) { const g = Season.scratch(save, +c.dataset.c); if (g) { Sound.card(g === 'bon3' ? 3 : g === 'bon2' ? 2 : 0); store(); toast(`Gagné : ${Season.LOT[g]}`); SCREENS.pull('planche'); } }
      };
    },
    cards(type = 'machine') {
      const l = CARDS.filter(c => c.type === type), n = CARDS.filter(c => save.owned[c.id]).length;
      scr.innerHTML = `<div class="head"><h1>Collection</h1><span class="dim">${n} cartes sur ${CARDS.length}</span></div><div class="tabs">${ALL.map(t => `<button data-ty="${t}" aria-pressed="${t === type}">${LABEL[t]}s</button>`).join('')}</div><div class="grid">${l.map(c => face(c, save.owned[c.id])).join('')}</div>`;
      scr.querySelector('.tabs').onclick = e => e.target.dataset.ty && SCREENS.cards(e.target.dataset.ty); scr.querySelector('.grid').onclick = e => { const b = e.target.closest('.card'); if (b) detail(BY_ID[b.dataset.id]); };
    },
  };
  const DRIVE = ['Vous déplacez, orientez et décidez de tout.', 'Vous déplacez et décidez, la machine s’oriente seule.', 'L’IA se bat seule, selon la tactique choisie en combat.', 'Vous déplacez et lancez les Percées, l’IA gère le reste.'];
  // Emplacements d'une unité : 0 à 2 dans l'équipe, 3 à 5 pour les Renforts, 6 à 8 pour les Soutiens
  const KINDS = [...TYPES, 'machine', 'machine', 'machine', 'pilote', 'pilote', 'pilote'], PLACE = ['Machine', 'Pilote', 'Équipement', 'Renfort', 'Renfort', 'Renfort', 'Soutien', 'Soutien', 'Soutien'];
  const slot = (i, j) => (j < 3 ? save.deck[i][j] : save.aid[i][j < 6 ? 0 : 1][j % 3]), setSlot = (i, j, id) => { if (j < 3) save.deck[i][j] = id; else save.aid[i][j < 6 ? 0 : 1][j % 3] = id; };
  const problem = () => Engine.deckError(save.deck) || Engine.aidError(save.deck, save.aid);
  function choose(i, j) {
    const l = CARDS.filter(c => c.type === KINDS[j] && save.owned[c.id]).sort((a, b) => b.r - a.r || a.cost - b.cost), cur = slot(i, j), room = (j < 3 ? COST_LIMIT - Engine.deckCost(save.deck) : AID_LIMIT - Engine.aidCost(save.aid)) + (cur ? BY_ID[cur].cost : 0);
    open(`<div class="head"><h2>${PLACE[j]}, unité ${i + 1}</h2><div class="row">${j >= 2 && cur ? '<button id="rm">Retirer</button>' : ''}<button data-close>Fermer</button></div></div><p class="dim">${room} points disponibles. Choisir une carte déjà en service échange les deux.</p>${l.length ? `<div class="grid">${l.map(c => face(c, save.owned[c.id], 'button', c.id === cur ? 'aria-current="true"' : '', j > 2 ? `${c.esc.name} : ${c.esc.text}` : '')).join('')}</div>` : '<p>Aucun équipement pour l’instant. Le tirage en contient.</p>'}`);
    const put = id => { if (id) for (let a = 0; a < 3; a++) KINDS.forEach((t, b) => { if (t === KINDS[j] && (a !== i || b !== j) && slot(a, b) === id) setSlot(a, b, cur); }); setSlot(i, j, id); store(); dlg.close(); go('deck'); };
    if ($('#rm')) $('#rm').onclick = () => put(null);
    const g = dlg.querySelector('.grid'); if (g) g.onclick = e => { const b = e.target.closest('.card'); if (b) put(b.dataset.id); };
  }
  // Escorte automatique : les meilleurs soutiens libres, puis les renforts les plus chers qui tiennent dans le budget
  function escort() {
    const used = new Set(save.deck.flat()), free = t => CARDS.filter(c => c.type === t && save.owned[c.id] && !used.has(c.id)).sort((a, b) => b.cost - a.cost); let left = AID_LIMIT;
    save.aid = [0, 1, 2].map(() => [[null, null, null], [null, null, null]]);
    const put = (i, k, j, cap) => { const l = free(k ? 'pilote' : 'machine'), c = l.find(c => c.cost <= cap) || l.reverse().find(c => c.cost <= left); if (c) { save.aid[i][k][j] = c.id; used.add(c.id); left -= c.cost; } };
    // Un Soutien et un Renfort solides par machine, puis le reste du budget
    for (const j of [0, 1, 2]) { for (const i of [0, 1, 2]) put(i, 1, j, left * .1); for (const i of [0, 1, 2]) put(i, 0, j, left * [.42, .6, 1][j] / (3 - i)); }
  }
  function trade(c) {
    const lv = save.owned[c.id] || 0, max = lv >= MAX_LEVEL, price = Gacha.PRICE[c.r], bon = c.r >= 2 ? save.bons[c.r - 2] : 0;
    open(`<div class="detail"><div>${face(c, lv || 1, 'div')}</div><div><h2>${c.name}</h2><p>${c.text}</p><p>${lv ? `Vous l’avez au niveau ${lv} sur ${MAX_LEVEL}.` : 'Vous ne l’avez pas encore.'}</p><div class="row"><button class="main" id="buy" ${max || save.jetons < price ? 'disabled' : ''}>${price} jetons</button>${c.r >= 2 ? `<button id="bon" ${max || !bon ? 'disabled' : ''}>Un bon ${RARITIES[c.r].name} (${bon})</button>` : ''}<button id="see">Voir la fiche</button><button data-close>Fermer</button></div></div></div>`);
    const done = b => { const g = Gacha.buy(save, c.id, b); if (!g) return; Sound.card(c.r); store(); dlg.close(); SCREENS.pull('comptoir'); toast(`${c.name} : ${g.isNew ? 'nouvelle carte' : 'niveau ' + g.level}`); };
    $('#buy').onclick = () => done(false); if ($('#bon')) $('#bon').onclick = () => done(true); $('#see').onclick = () => detail(c);
  }
  function chooseSup(i) {
    const cur = save.support[i], l = CARDS.filter(c => c.type === 'appui' && save.owned[c.id]);
    open(`<div class="head"><h2>Appui ${i + 1}</h2><div class="row">${cur ? '<button id="rm">Retirer</button>' : ''}<button data-close>Fermer</button></div></div><div class="grid">${l.map(c => face(c, save.owned[c.id], 'button', c.id === cur ? 'aria-current="true"' : '')).join('')}</div>`);
    const put = id => { if (id && save.support[1 - i] === id) save.support[1 - i] = cur; save.support[i] = id; store(); dlg.close(); go('deck'); };
    if ($('#rm')) $('#rm').onclick = () => put(null);
    dlg.querySelector('.grid').onclick = e => { const b = e.target.closest('.card'); if (b) put(b.dataset.id); };
  }
  function brief(i) {
    const m = MISSIONS[i], p = BY_ID[m.who], got = save.stars[i] || 0, err = problem();
    open(`<div class="brief"><figure>${Art.card(p)}<figcaption>${p.name}</figcaption></figure><div><h2>${i + 1}. ${m.name}</h2><p class="say">${m.text}</p><p><b>${GOALS[m.goal]}</b> · ${m.lieu || MAPS[m.map].name}, ${TERRAINS[MAPS[m.map].terrain].toLowerCase()}</p><ul>${Campaign.starText(i).map((t, j) => `<li class="${got & (1 << j) ? 'got' : ''}">${t}</li>`).join('')}</ul>${err ? `<p class="err">${err}</p>` : ''}<div class="row"><button class="main big" id="fight" ${err ? 'disabled' : ''}>Lancer la mission</button><button id="hang">Hangar</button><button data-close>Fermer</button></div></div></div>`);
    $('#fight').onclick = () => { dlg.close(); if (save.help) mission(i); else intro(() => mission(i)); }; $('#hang').onclick = () => { dlg.close(); go('deck'); };
  }
  function mission(i) {
    const c = Campaign.setup(i);
    Battle.start({ decks: [Campaign.team(i, save.deck.map(s => [...s])), c.foe], levels: [{ ...save.owned }, c.foeLevels], map: c.map, obs: c.obs, tp: c.tp, seed: Math.floor(rand() * 2 ** 32), view: save.view, fps: save.fps, pilot: lvl(), ctrl: [...save.ctrl], pref: [...save.pref], skill: [Engine.autoSkill(lvl()), c.foeSkill], time: c.time, gauge: c.gauge, goal: c.goal, boost: c.boost, supports: [[...save.support], c.foeSup], aids: [Campaign.team(i, save.aid.map(s => [...s])), c.foeAid], title: GOALS[c.goal] }, s => endMission(i, s));
  }
  function endMission(i, s) {
    const r = Campaign.stars(i, s), old = save.stars[i] || 0, now = r.reduce((n, b, j) => n | (b ? 1 << j : 0), old), win = r[0], fresh = count(now) - count(old), scrap = (win ? 120 : 80) + fresh * 150;
    while (save.stars.length < i) save.stars.push(0); save.stars[i] = now; save.scrap += scrap; const extra = payout(s, win), note = tally(s);
    let gift = null; if (now === 7 && old !== 7) { const pool = CARDS.filter(c => c.r === (MISSIONS[i].fin ? 3 : i >= 4 ? 2 : 1)); gift = Gacha.add(save, pool[Math.floor(rand() * pool.length)].id); }
    store(); chap = Math.floor(i / PER); go('camp'); const next = win && i < MISSIONS.length - 1, fin = win && MISSIONS[i].fin;
    open(`<div class="${gift ? 'detail' : ''}">${gift ? face(BY_ID[gift.id], gift.level, 'div') : ''}<div><h2>${win ? (fin ? fin[0] : 'Mission réussie') : 'Mission échouée'}</h2>${fin ? `<p class="say">${fin[1]}</p>` : ''}<ul class="done">${Campaign.starText(i).map((t, j) => `<li class="${r[j] ? 'got' : ''}">${t}</li>`).join('')}</ul>${note.html}<dl><dt>Ferraille</dt><dd>+${scrap + note.scrap}</dd>${gift ? `<dt>Trois étoiles</dt><dd>${BY_ID[gift.id].name}</dd>` : ''}${extra}${save.fps && s.perf ? `<dt>Fluidité</dt><dd>${s.perf}</dd>` : ''}</dl><div class="row">${next ? `<button class="main big" id="next">${fin ? `Chapitre ${Math.floor(i / PER) + 2}` : 'Mission suivante'}</button>` : ''}<button class="${next ? '' : 'main big'}" id="again">Rejouer</button><button data-close>Retour</button></div></div></div>`);
    $('#again').onclick = () => { dlg.close(); mission(i); }; if (next) $('#next').onclick = () => { dlg.close(); chap = Math.floor((i + 1) / PER); go('camp'); brief(i + 1); };
  }
  const num = n => n.toLocaleString('fr-FR');
  // Échelon : grade, barre d'expérience, promotion ou rétrogradation à portée
  function rung() { const n = Grade.need(save.rank), t = Grade.state(save); return `<div class="rung"><strong>${Grade.name(save.rank)}</strong><span>grade ${save.rank} sur 10</span><i role="img" aria-label="${save.exp} sur ${n}"><u style="width:${Math.min(100, save.exp / n * 100)}%"></u></i>${t ? `<em>${t}</em>` : ''}</div>`; }
  // Score noté. mode : 'sortie' ou 'ligue' comptent pour le grade et le record, pas la campagne
  function tally(s, mode, k) {
    const q = Grade.score(s), rec = !!mode && q.total > save.best, g = mode ? Grade.apply(save, s, q.note, mode === 'ligue', k) : null, scrap = Grade.SCRAP[q.note]; if (rec) save.best = q.total; save.scrap += scrap;
    const say = !g ? '' : g.to > g.from ? `<p class="say up">Promotion : vous voilà ${Grade.name(g.to)}.${g.reward ? ` +${g.reward} jetons` : ''}</p>` : g.to < g.from ? `<p class="say down">Rétrogradation : vous redevenez ${Grade.name(g.to)}.</p>` : g.wait ? '<p class="say">Barre pleine. Gagnez un combat de Ligue pour être promu.</p>' : '';
    return { scrap, html: `<section class="tally"><b class="n${q.note}" aria-label="Note ${q.note}">${q.note}</b><div><strong>${num(q.total)}</strong>${rec ? '<em>Nouveau record</em>' : mode ? `<small>Record ${num(save.best)}</small>` : ''}</div><ul>${q.lines.map(([t, n]) => `<li><span>${t}</span><span>${num(n)}</span></li>`).join('')}</ul></section>${say}${g ? rung().replace('</strong>', `</strong><b>${g.gain > 0 ? '+' : g.gain < 0 ? '−' : ''}${g.gain ? Math.abs(g.gain) + ' exp.' : ''}</b>`) : ''}` };
  }
  // Commun à tous les combats : cases à gratter et contrats
  function payout(s, win) {
    save.games++; const was = lvl(); if (s.units.some(u => !u.team && u.ctrl)) save.auto++; if (win) save.wins++; save.grat += win ? 2 : 1;
    const ok = Season.progress(save, new Date(), { ...s.count, kill: s.losses[1], win: win ? 1 : 0, games: 1 });
    return `<dt>À gratter</dt><dd>+${win ? 2 : 1} case${win ? 's' : ''}</dd>` + (lvl() > was ? `<dt>Pilote automatique</dt><dd>Niveau ${lvl()} sur 10</dd>` : '') + ok.map(j => `<dt>Contrat rempli</dt><dd>${j.text} : +${Season.JOB_PAY.jet} jetons, +${Season.JOB_PAY.scrap} ferraille</dd>`).join('');
  }
  function ranked(o) {
    const z = Season.info(save.season.n), old = save.season.pts, seasonN = save.season.n;
    Battle.start({ decks: [save.deck.map(s => [...s]), o.deck], levels: [{ ...save.owned }, o.levels], map: o.map, seed: Math.floor(rand() * 2 ** 32), view: save.view, fps: save.fps, pilot: lvl(), ctrl: [...save.ctrl], pref: [...save.pref], skill: [Engine.autoSkill(lvl()), o.skill], supports: [[...save.support], o.sup], aids: [save.aid.map(s => [...s]), o.aid], theme: { weapon: z.weapon, val: z.val }, title: `Ligue · ${o.name}` }, s => {
      const win = s.over === 0, scrap = win ? 280 + o.rank * 15 : 130; if (save.season.n === seasonN) { save.season.pts = Season.score(old, win, o); save.season.games++; } save.scrap += scrap;
      const now = save.season.pts, up = Season.classOf(now) > Season.classOf(old), extra = payout(s, win), note = tally(s, 'ligue', { Prudent: .8, Risqué: 1.3 }[o.label] || 1); store(); go('ligue');
      open(`<div><h2>${win ? `Victoire contre ${o.name}` : s.over < 0 ? 'Égalité' : `${o.name} l’emporte`}</h2>${up ? `<p class="say">Vous passez ${Season.CLASSES[Season.classOf(now)].name}.</p>` : ''}${note.html}<dl><dt>Points de Ligue</dt><dd>${old} → ${now}</dd><dt>Ferraille</dt><dd>+${scrap + note.scrap}</dd>${extra}${save.fps && s.perf ? `<dt>Fluidité</dt><dd>${s.perf}</dd>` : ''}</dl><div class="row"><button class="main big" data-close>Adversaire suivant</button><button id="grat">Gratter (${save.grat})</button></div></div>`);
      $('#grat').onclick = () => { dlg.close(); go('pull'); SCREENS.pull('planche'); };
    });
  }
  function pull(n, cost, box = 'ligne') {
    if (save.scrap < cost) return; save.scrap -= cost; const got = [...Array(n)].map(() => Gacha.roll(save, rand, box, Season.info(save.season.n).feat)); store();
    const then = () => go('pull'), rank = g => BY_ID[g.id].r * 4 + (BY_ID[g.id].type === 'machine' ? 2 : 0) + (g.isNew ? 1 : 0) + (g.foil ? .5 : 0), best = got.reduce((b, g, i) => (rank(g) > rank(got[b]) ? i : b), 0);
    if (save.view !== '3d' || !window.View3D || matchMedia('(prefers-reduced-motion: reduce)').matches || !unbox(got, best, then)) reveal(got, then);
  }
  // La plus belle carte du tirage sort d'une caisse en 3D ; les autres suivent dans la grille
  function unbox(got, best, then) {
    const g = got[best], c = BY_ID[g.id], tone = ['#c3cfc6', '#6fd0b6', '#ff8a5c', '#ffd84f'][c.r], more = got.length > 1;
    open(`<div class="unbox r${c.r}"><canvas aria-label="Ouverture de la caisse"></canvas>${c.type === 'machine' ? '' : `<div class="pop" hidden>${face(c, g.level, 'div')}</div>`}<div class="cap" hidden><i>${RARITIES[c.r].name}${g.isNew ? ', nouvelle' : g.salvage ? '' : `, niveau ${g.level}`}${g.foil ? ', brillante' : ''}</i><h2>${c.name}</h2><p>${line(c)}</p></div><button id="skip">Passer</button></div>`);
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
    const flip = b => { if (!b || b.dataset.open) return; b.dataset.open = 1; const g = got[b.dataset.i], c = BY_ID[g.id]; Sound.card(c.r); b.removeAttribute('aria-label'); b.innerHTML = face(c, g.level, 'span') + `<em>${g.isNew ? 'Nouvelle' : g.salvage ? `+${g.salvage} ferraille, +${g.jet} jetons` : `Niveau ${g.level}`}${g.foil ? ' · Brillante' : ''}</em>`; if (!--left) all.textContent = 'Continuer'; };
    dlg.querySelector('.reveal').onclick = e => flip(e.target.closest('.flip'));
    all.onclick = () => { if (!left) return dlg.close(); [...dlg.querySelectorAll('.flip:not([data-open])')].forEach((b, i) => setTimeout(() => flip(b), i * 110)); }; dlg.onclose = then; if (first !== undefined) flip(dlg.querySelectorAll('.flip')[first]);
  }
  function help(then) {
    open(`<h2>Comment jouer</h2><ol><li><b>Déplacez</b> chaque unité en glissant sa carte. Plusieurs doigts, plusieurs unités.</li><li><b>Visez</b> : le tir part seul quand un ennemi est dans la zone colorée. En mode Manuel, tournez la poignée ronde.</li><li><b>Postures</b> : Assaut bat Éclair, Éclair bat Fracas, Fracas bat Garde, Garde bat Assaut. Assaut touche mieux, Éclair esquive, Fracas frappe fort mais lentement, Garde encaisse. Un trait vert signale celle qui a l’avantage sur votre cible. Certaines changent aussi d’arme, donc de zone de tir.</li><li><b>Percée</b> : une machine qui perd un quart de sa coque s’ouvre pendant ${Engine.OPEN} secondes, avec des équerres autour d’elle. Remplissez Visée sur elle, puis touchez Percée avant qu’elle ne se referme. C’est gratuit, cela affaiblit la cible et fait vite monter la cadence. Si c’est votre machine qui est exposée, éloignez-la ou passez derrière un obstacle.</li><li><b>Rupture</b> : la grosse attaque, payée en <b>points tactiques</b>. Chaque machine commence avec 2 points et en gagne environ 2 à chaque niveau de cadence, 10 au plus. Touchez le bouton : le combat s’arrête, vous lisez les dégâts et la précision, puis vous engagez jusqu’à trois Soutiens. Visée pleine, elle touche mieux. Le même écran propose les autres manœuvres : une <b>Majeure</b>, plus forte et plus chère, qui perd 20 % si le pilote ne préfère pas l’arme de la machine, ou un <b>réglage</b> qui renforce votre machine sans avoir besoin de cible. La cadence les débloque.</li><li><b>Pilotage</b> : Manuel, Visée auto (la machine s’oriente et appelle son renfort), <b>Semi-auto</b> (vous déplacez et lancez les Percées, l’IA gère postures, Ruptures et renforts) ou Tout auto. Il se règle au hangar et se change en combat. Quand l’IA lance les Ruptures, le bouton Rupture choisit celle qui passe en premier. Le pilote automatique progresse à chaque combat où il sert, et suit la tactique choisie en haut de l’écran.</li><li><b>Renfort</b> : à partir de la cadence 2, appelez une autre machine pendant neuf secondes, jusqu’à trois à tour de rôle. Touchez le bouton pendant sa présence : il vous suit, ou tient la position et porte 15 % plus loin. À partir de la cadence ${ESC_NEED}, il apporte sa compétence : réparation, énergie, protection, brouillage… Le Soutien a la sienne aussi, quand vous l’engagez.</li><li><b>Défense</b> : visé par une Rupture, vous pouvez engager vos Soutiens pour réduire les dégâts et la précision. Gardez un point ou deux pour cela. En Tout auto, la machine s’en charge.</li><li><b>Appuis</b> : vos dégâts font monter la cadence de l’équipe, qui débloque un appel par carte et réveille le talent des pilotes.</li><li>Une machine détruite retire son <b>coût</b> à votre jauge, puis revient. La première jauge vide perd.</li><li><b>Grade</b> : chaque combat est noté de D à S. Une victoire rapporte de l’expérience de grade, d’autant plus que la note est bonne. À partir du grade ${Grade.SAFE + 1}, une défaite peut vous faire redescendre. À partir du grade ${Grade.DUEL}, on n’est promu qu’en Ligue. La campagne est notée mais ne compte pas pour le grade.</li></ol><button class="main big" data-close>${then ? 'Au combat' : 'Fermer'}</button>${then ? '' : ' <button id="tuto">Tutoriel jouable</button>'}`); if (!then) $('#tuto').onclick = tuto;
    dlg.onclose = () => { save.help = true; store(); if (then) then(); };
  }
  const pickMap = r => { const l = MAPS.map((m, i) => i).filter(i => !save.sol || [MAPS[i].terrain, MAPS[i].theme].includes(save.sol)); return l[Math.floor(r() * l.length)]; };
  // Première partie : apprendre en jouant, lire les règles ou se lancer
  function intro(then) {
    open('<h2>Première partie ?</h2><p>Le tutoriel dure deux à trois minutes et rapporte 10 jetons.</p><div class="row"><button class="main big" id="tuto">Jouer le tutoriel</button><button id="read">Lire les règles</button><button id="now">Aller au combat</button></div>');
    $('#tuto').onclick = tuto; $('#read').onclick = () => help(then); $('#now').onclick = () => { save.help = true; store(); dlg.close(); then(); };
  }
  function tuto() {
    dlg.onclose = null; dlg.close(); save.help = true; store();
    Tuto.run(save.view, ok => { const first = ok && !save.tuto; if (first) { save.tuto = true; save.jetons += 10; } store(); go('home'); open(ok ? `<h2>Vous connaissez l’essentiel</h2><p>${first ? 'Vous gagnez 10 jetons. ' : ''}La campagne est le meilleur endroit pour continuer. Les règles complètes restent dans « Comment jouer ».</p><div class="row"><button class="main big" id="camp1">Campagne</button><button data-close>Fermer</button></div>` : '<h2>Tutoriel interrompu</h2><p>Vous pouvez le reprendre depuis « Comment jouer ».</p><button class="main big" data-close>Fermer</button>'); if (ok) $('#camp1').onclick = () => { dlg.close(); go('camp'); }; });
  }
  // Choix du terrain avant une sortie : au sol ou dans le vide
  function field() {
    const fit = t => save.deck.filter(d => BY_ID[d[0]].terrain === t).length, opt = (k, name, text) => `<button data-f="${k}" ${save.sol === k ? 'aria-current="true"' : ''}><strong>${name}</strong><small>${text}</small></button>`;
    open(`<div class="head"><h2>Où partir ?</h2><button data-close>Fermer</button></div><p>Une machine hors de son terrain est plus lente et moins précise.</p><div class="lieu">${MAPS.map(m => opt(m.theme, m.name, `${TERRAINS[m.terrain]} : ${fit(m.terrain)} de vos machines sur 3 adaptée${fit(m.terrain) > 1 ? 's' : ''}`)).join('')}${opt('', 'Au hasard', 'Un des quatre terrains')}</div>`);
    dlg.querySelector('.lieu').onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; save.sol = b.dataset.f; store(); dlg.close(); sortie(); };
  }
  function sortie() {
    const seed = Math.floor(rand() * 2 ** 32), r = Engine.rng(seed), foe = Engine.enemyDeck(save.rank, r), aid = Engine.enemyAids(save.rank, r, foe), lv = Object.fromEntries([...foe.flat(), ...aid.flat(2)].filter(Boolean).map(id => [id, 1 + Math.floor(save.rank / 3)]));
    const foeSup = save.rank < 3 ? [] : SUPPORTS.filter(c => c.r <= save.rank / 3).sort(() => r() - .5).slice(0, save.rank < 6 ? 1 : 2).map(c => c.id);
    Battle.start({ decks: [save.deck.map(s => [...s]), foe], levels: [{ ...save.owned }, lv], map: pickMap(r), seed, view: save.view, fps: save.fps, pilot: lvl(), ctrl: [...save.ctrl], pref: [...save.pref], skill: [Engine.autoSkill(lvl()), .1 + save.rank * .09], supports: [[...save.support], foeSup], aids: [save.aid.map(s => [...s]), aid] }, end);
  }
  function end(s) {
    const win = s.over === 0, scrap = win ? 250 + save.rank * 15 : 120; save.scrap += scrap; const extra = payout(s, win), note = tally(s, 'sortie');
    const pool = CARDS.filter(c => c.r <= (win ? 1 : 0)), gift = Gacha.add(save, pool[Math.floor(rand() * pool.length)].id), c = BY_ID[gift.id]; store(); go('home');
    open(`<div class="detail">${face(c, gift.level, 'div')}<div><h2>${win ? 'Le câble tient' : s.over < 0 ? 'Égalité' : 'Repli général'}</h2>${note.html}<dl><dt>Ferraille</dt><dd>+${scrap + note.scrap}</dd><dt>Carte de sortie</dt><dd>${c.name}${gift.isNew ? ', nouvelle' : ''}</dd>${extra}${save.fps && s.perf ? `<dt>Fluidité</dt><dd>${s.perf}</dd>` : ''}</dl><div class="row"><button class="main big" id="again">Rejouer</button><button data-close>Retour</button></div></div></div>`);
    $('#again').onclick = () => { dlg.close(); sortie(); };
  }
  let here = 'home', shots = null;
  // Les cartes suivent la vue choisie : rendus 3D ou dessins 2D
  function look() { if (window.View3D && save.view === '3d') shots ??= View3D.thumbs(MACHINES); Art.use(save.view === '3d' ? shots : null); }
  addEventListener('view3d', () => { look(); if (!dlg.open && !document.body.classList.contains('fighting')) go(here); });
  function go(n) { here = n; scr.onclick = null; document.querySelectorAll('[data-go]').forEach(b => (b.dataset.go === n ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'))); SCREENS[n](); scr.scrollTop = 0; }
  $('#bar').onclick = e => { const b = e.target.closest('[data-go]'); if (b) { Sound.tap(); go(b.dataset.go); } };
  // Changement de saison : au lancement et au retour dans le jeu
  function season() { const q = Season.roll(save, new Date()); store(); if (q) open(`<h2>Fin de la saison ${q.old + 1}</h2><p class="say">Vous terminez ${q.c.name}.</p><dl><dt>Jetons</dt><dd>+${q.c.jet}</dd>${q.c.bon2 ? '<dt>Bon</dt><dd>Prototype au choix</dd>' : ''}${q.c.bon3 ? '<dt>Bon</dt><dd>Relique au choix</dd>' : ''}</dl><p>La saison « ${Season.info(save.season.n).name} » commence. Vous gardez 40 % de vos points.</p><button class="main big" data-close>Continuer</button>`); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !dlg.open && !document.body.classList.contains('fighting')) { season(); if (!dlg.open && here !== 'cards' && here !== 'pull') go(here); } });
  store(); go('home'); season(); if (window.View3D) { look(); go('home'); }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
