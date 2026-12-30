'use strict';
(() => {
  const $ = q => document.querySelector(q), KEY = 'ligne-de-rupture', scr = $('#screen'), dlg = $('#dlg'), TYPES = ['machine', 'pilote', 'equipement'], LABEL = { machine: 'Machine', pilote: 'Pilote', equipement: 'Équipement', appui: 'Appui' }, ALL = [...TYPES, 'appui'];
  const count = n => (n ? [1, 2, 4].filter(b => n & b).length : 0), stars = n => `<span class="stars" aria-label="${count(n)} étoiles sur 3">${[1, 2, 4].map(b => `<svg viewBox="0 0 20 20" class="${n & b ? 'got' : ''}"><path d="M10 1l2.7 6 6.3.7-4.7 4.3 1.3 6.300L10 15l-5.6 3.3 1.3-6.300L1 7.7 7.3 7z"/></svg>`).join('')}</span>`;
  const rand = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
  let save; try { save = Gacha.sanitize(JSON.parse(localStorage.getItem(KEY))); } catch { /* sauvegarde illisible */ } save ??= Gacha.fresh();
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { toast('Sauvegarde impossible sur cet appareil.'); } $('#scrap').textContent = `${save.scrap} ferraille · ${save.jetons} jetons`; Sound.mute(save.mute); Musique.coupe(save.mute || !save.zik); };
  function toast(t) { document.querySelector('.toast')?.remove(); const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 2600); }
  const lvl = () => Engine.autoLevel(save.auto);
  const pct = v => '+' + Math.round(v * 100) + ' %';
  const line = c => c.type === 'machine' ? `${WEAPONS[c.weapon].name} · ${c.cap ? c.cap.name : TERRAINS[c.terrain]}` : c.type === 'pilote' ? `${WEAPONS[c.fav].name} · ${c.don.name}` : c.type === 'appui' ? c.desc : c.aide;
  const face = (c, lv, tag = 'button', extra = '', note = '') => `<${tag} class="card r${c.r}${lv ? '' : ' missing'}${lv && save.foil[c.id] ? ' foil' : ''}" data-id="${c.id}" ${extra}><span class="art">${Art.card(c)}</span><b>${c.name}</b><small>${lv ? note || line(c) : 'À découvrir'}</small><span class="foot"><i>${RARITIES[c.r].name}</i><i>${lv ? 'Niv. ' + lv : ''}</i><strong>${c.cost ?? ''}</strong></span></${tag}>`;
  // Chiffres du bilan : ils défilent jusqu'à leur valeur
  function defile() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; const l = [...dlg.querySelectorAll('.tally strong, .jauges strong')].map(e => [e, +e.textContent.replace(/\D/g, '')]).filter(q => q[1] > 9), t0 = performance.now();
    const pas = t => { const k = Math.min(1, (t - t0) / 700), q = 1 - (1 - k) ** 3; for (const [e, n] of l) if (e.isConnected) e.textContent = num(Math.round(n * q)); if (k < 1) requestAnimationFrame(pas); }; if (l.length) requestAnimationFrame(pas);
  }
  function open(html) { dlg.onclose = null; dlg.innerHTML = html; defile(); dlg.querySelectorAll('[data-close]').forEach(b => (b.onclick = () => dlg.close())); if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
  // Dossier d'un pilote ou d'une machine : une page de plus aux niveaux 2 et 4
  const dossier = (c, lv) => { const l = Dossiers.pages(c.id, lv), n = Dossiers.suite(c.id, lv); return !Dossiers.DOSSIERS[c.id] || !lv ? '' : `<section class="dossier"><h3>Dossier</h3>${l.map(t => `<p>${t}</p>`).join('')}${n ? `<p class="dim">${l.length ? 'La suite' : 'Première page'} au niveau ${n}.</p>` : ''}</section>`; };
  function detail(c) {
    const lv = save.owned[c.id] || 0, row = (a, b) => `<dt>${a}</dt><dd>${b}</dd>`;
    const st = c.type === 'machine' ? (c.cap ? row(`Capacité : ${c.cap.name}`, `${c.cap.text}.<br>${c.cap.tp ? `${c.cap.tp} point${c.cap.tp > 1 ? 's' : ''}` : 'Sans point tactique'}, recharge ${c.cap.cd} s`) : '') + row('Coque', Math.round(c.hp * 1.9)) + row('Vitesse', c.speed) + row('Rotation', c.turn) + row('Puissance', c.power.toFixed(2)) + row('Arme', `${WEAPONS[c.weapon].name}, portée ${WEAPONS[c.weapon].range}${WEAPONS[c.weapon].arc ? ', passe les obstacles' : ''}`) + row('Postures', c.modes.map((v, i) => (v ? `${Engine.STANCES[i]} : ${WEAPONS[c.arms[i]].name.toLowerCase()} ${Math.round(WEAPONS[c.arms[i]].range * v)}` : '')).filter(Boolean).join('<br>')) + row('Percée', `Rend la cible ${[...new Set(c.arms.filter((_, i) => c.modes[i]))].map(w => `${Engine.BREAK[w][2]} (${WEAPONS[w].name.toLowerCase()})`).join(' ou ')} pendant 8 s`) + row('Terrain', TERRAINS[c.terrain]) + c.ops.map((o, i) => row(o.boost ? 'Réglage' : i ? 'Rupture majeure' : 'Rupture', `${o.name}, ${o.boost ? o.desc + ` pendant ${Engine.BOOST_TIME} s` : Math.round(c.burst * Engine.IMPACT * o.x) + ' dégâts'}, ${o.tp} point${o.tp > 1 ? 's' : ''}${o.need > 1 ? `, cadence ${o.need}` : ''}${o.x > 1 ? `. Pilote ${WEAPONS[c.weapon].name}${c.duo ? ' ou du duo' : ''}, sinon −${Math.round((1 - Engine.MISFIT) * 100)} %` : ''}`)).join('') + (c.duo ? row('Duo', `${BY_ID[c.duo].name} : +8 % de dégâts, visée plus rapide`) : '') + row('En renfort', `${c.esc.name} : ${c.esc.text}, cadence ${ESC_NEED}`)
      : c.type === 'pilote' ? row(`Don : ${c.don.name}`, `${c.don.text}<br>${donText(c.don)}, ${Math.round((DON_FORT - 1) * 100)} % plus fort à la cadence ${DON_CADENCE}`) + row('Précision', pct(c.aim)) + row('Esquive', pct(c.dodge)) + row('Arme favorite', WEAPONS[c.fav].name + ' (+12 % de dégâts)') + (CARDS.some(m => m.duo === c.id) ? row('Duo', CARDS.filter(m => m.duo === c.id).map(m => m.name).join(', ')) : '') + row('En soutien', `${pct(.16 + .05 * c.r)} de dégâts en attaque, −${Math.round((.4 + .07 * c.r) * 100)} % en défense, 1 point`) + row('Avec lui', `${c.esc.name} : ${c.esc.text}, cadence ${ESC_NEED}`) : c.type === 'appui' ? row('Effet', c.desc) + (c.force ? row('Force', c.force(c.val * (1 + .03 * Math.max(0, lv - 1)))) : '') + (c.dur ? row('Durée', c.dur + ' s') : '') + row('Disponible', `Cadence ${c.need}, une fois par combat`) : row('Règle', c.regle) + row('Force', c.force(c.v * (1 + .03 * Math.max(0, lv - 1))));
    open(`<div class="detail"><div>${c.type === 'machine' && lv && window.View3D ? `<canvas class="turn" aria-label="${c.name} en 3D, à tourner au doigt"></canvas>` : ''}${Carte.a(c) ? `<button class="k-voir${lv ? '' : ' k-absente'}" id="voir">${Carte.html(c, { lv, foil: lv && save.foil[c.id] })}<span>${lv ? 'Voir la carte en grand' : 'Pas encore obtenue. Voir la carte en grand'}</span></button>` : face(c, lv, 'div')}${dossier(c, lv)}</div><div><h2>${c.name}</h2><p>${c.text}</p><dl>${c.cost ? row('Coût', c.cost) : ''}${st}</dl><p class="dim">${lv ? `Niveau ${lv} sur ${MAX_LEVEL}. Chaque doublon ajoute 3 %.` : 'Carte pas encore obtenue.'}${save.foil[c.id] ? ' Version brillante.' : ''}</p><div class="row"><button id="essai">Essayer</button><button class="main" data-close autofocus>Fermer</button></div></div></div>`);
    Carte.cale(dlg); if ($('#voir')) $('#voir').onclick = () => { dlg.onclose?.(); grande(c, lv); }; $('#essai').onclick = () => essayer(c); const cv = dlg.querySelector('.turn'); if (cv) View3D.besoin([c]).then(() => { if (!cv.isConnected || !dlg.open) return; const end = View3D.preview(cv, c); if (end) dlg.onclose = end; else cv.remove(); });
  }
  function grande(c, lv) { open(`<div class="k-plein">${Carte.html(c, { lv, foil: save.foil[c.id] })}<button class="main" id="fiche">Retour à la fiche</button></div>`); Carte.cale(dlg); $('#fiche').onclick = () => detail(c); }
  // Entraînement libre : n'importe quelle carte, même pas encore obtenue, contre une cible au choix
  const CIBLES = { fixe: 'Cible immobile', mobile: 'Cible mobile', riposte: 'Adversaire qui riposte', trois: 'Trois adversaires' };
  let banc = null; // dernier réglage de l'entraînement
  function essayer(c) {
    const libre = (l, f) => l.find(q => save.owned[q.id] && f(q)) || l.find(f), pour = m => (m.duo && BY_ID[m.duo]) || libre(PILOTS, p => p.fav === m.weapon) || PILOTS[0];
    if (!banc) { const m = BY_ID[save.deck[0][0]] || MACHINES[0]; banc = { machine: m.id, pilote: save.deck[0][1] || pour(m).id, equipement: '', appui: '', cible: 'fixe', amis: false, cadence: 1 }; }
    if (c) { banc[c.type] = c.id; if (c.type === 'machine') banc.pilote = pour(c).id; if (c.type === 'pilote') banc.machine = (CARDS.find(m => m.duo === c.id) || libre(MACHINES, m => m.weapon === c.fav) || MACHINES[0]).id; if (c.type === 'appui') banc.cadence = 3; }
    const noms = t => CARDS.filter(q => q.type === t).sort((a, b) => a.name.localeCompare(b.name, 'fr')), vide = { equipement: 'Aucun équipement', appui: 'Aucun appui' };
    const choix = (k, l) => `<div class="choix" role="group">${l.map(([v, t]) => `<button data-k="${k}" data-v="${v}" aria-pressed="${String(banc[k]) === String(v)}">${t}</button>`).join('')}</div>`;
    open(`<div class="head"><h2>Entraînement</h2><button data-close>Fermer</button></div><p>Toutes les cartes sont disponibles, même celles qui vous manquent. Rien n’est gagné ni perdu.</p><div class="essai4">${ALL.map(t => `<label class="${banc[t] ? 'r' + BY_ID[banc[t]].r : ''}"><span class="art">${banc[t] ? Art.card(BY_ID[banc[t]]) : ''}</span><small>${LABEL[t]}</small><select data-t="${t}">${vide[t] ? `<option value="">${vide[t]}</option>` : ''}${noms(t).map(q => `<option value="${q.id}" ${q.id === banc[t] ? 'selected' : ''}>${q.name}${save.owned[q.id] ? '' : ' (à découvrir)'}</option>`).join('')}</select></label>`).join('')}</div>
      ${[BY_ID[banc.machine].cap && `<b>${BY_ID[banc.machine].cap.name}</b> : ${BY_ID[banc.machine].cap.text}.`, `<b>${BY_ID[banc.pilote].don.name}</b> : ${BY_ID[banc.pilote].don.text}`].filter(Boolean).map(t => `<p class="regle">${t}</p>`).join('')}
      ${choix('cible', Object.entries(CIBLES))}${choix('amis', [[false, 'Machine seule'], [true, 'Avec deux équipières']])}${choix('cadence', [[1, 'Cadence 1'], [3, 'Cadence 3']])}
      <button class="main big" id="go">Commencer</button>`);
    dlg.querySelectorAll('select').forEach(q => (q.onchange = () => { banc[q.dataset.t] = q.value; essayer(); }));
    dlg.querySelectorAll('[data-k]').forEach(b => (b.onclick = () => { const v = b.dataset.v; banc[b.dataset.k] = v === 'true' ? true : v === 'false' ? false : +v || v; Sound.tap(); essayer(); }));
    $('#go').onclick = () => { dlg.close(); entraine(); };
  }
  function entraine() {
    const b = banc, m = BY_ID[b.machine], map = MAPS.findIndex(q => q.terrain === m.terrain), autres = [['bricole', 'odile'], ['palan', 'tiburce'], ['pelle', 'yelda'], ['cabestan', 'ismene'], ['chalumeau', 'gaspard'], ['crecelle', 'maud']].filter(q => q[0] !== b.machine && q[1] !== b.pilote);
    const amis = b.amis ? autres.slice(0, 2) : [], face3 = autres.slice(-3).slice(0, b.cible === 'trois' ? 3 : 1), pl = q => [...q, null];
    Battle.start({ decks: [[[b.machine, b.pilote, b.equipement || null], ...amis.map(pl)], face3.map(pl)], levels: [{ ...save.owned }, {}], map, seed: Math.floor(rand() * 2 ** 32), time: 86400, essai: { cible: b.cible === 'trois' ? 'riposte' : b.cible, cadence: b.cadence }, fps: save.fps, pilot: lvl(), ctrl: [save.ctrl[0] > 1 ? 1 : save.ctrl[0], 2, 2], skill: [Engine.autoSkill(lvl()), .45], supports: [[b.appui || null], []], title: 'Entraînement' }, s => { if (s.quit === 'encore') return entraine(); go('cards'); essayer(); });
  }
  const DUR_ETOILE = 4;
  let dur = false; // campagne en difficile
  let chap = null; // chapitre affiché ; par défaut, celui de la prochaine mission
  const vue = { type: 'machine', tri: 'rarete', eu: '', r: '', arme: '', terrain: '' }; // tri et filtres de la Collection
  const SCREENS = {
    camp() {
      const open9 = i => i === 0 || (save.stars[i - 1] & 1), todo = MISSIONS.findIndex((_, i) => !(save.stars[i] & 1)), c = chap ?? Math.floor(Math.max(0, todo < 0 ? MISSIONS.length - 1 : todo) / PER), from = c * PER, S = dur ? save.dur : save.stars, fini = save.stars.slice(from, from + PER).filter(n => n & 1).length === PER, ok = i => (dur ? fini : open9(i)), non = dur ? 'Terminez ce chapitre en normal' : 'Réussissez la mission précédente';
      scr.innerHTML = `<div class="head"><h1>Campagne</h1><span class="dim">${S.slice(from, from + PER).reduce((n, s) => n + count(s), 0)} étoiles sur ${PER * 3}</span></div><div class="tabs">${CHAPTERS.map((n, k) => `<button data-chap="${k}" aria-pressed="${k === c}">${k + 1}. ${n}</button>`).join('')}<button id="dur" aria-pressed="${dur}">Difficile</button></div>${dur ? `<p class="dim">Adversaires renforcés, cartes au niveau maximal. Chaque étoile rapporte ${DUR_ETOILE} jetons ; les trente étoiles d’un chapitre, un bon Relique.</p>` : ''}<ol class="missions ${dur ? 'dur' : ''}">${MISSIONS.slice(from, from + PER).map((m, j) => [m, from + j]).map(([m, i]) => `<li><button data-m="${i}" ${ok(i) ? '' : 'disabled'}><b>${i + 1}</b><span><strong>${m.name}</strong><small>${ok(i) ? GOALS[m.goal] : non}</small></span><img src="${affiche(i)}" alt="" loading="lazy" decoding="async">${stars(S[i] || 0)}</button></li>`).join('')}</ol>`;
      scr.querySelectorAll('[data-chap]').forEach(b => (b.onclick = () => { chap = +b.dataset.chap; go('camp'); }));
      $('#dur').onclick = () => { Sound.tap(); dur = !dur; chap = c; go('camp'); };
      $('.missions').onclick = e => { const b = e.target.closest('[data-m]'); if (b && !b.disabled) brief(+b.dataset.m); };
    },
    home() {
      const err = problem(), jobs = Season.today(save, new Date()), fait = jobs.filter(j => j.prog >= j.goal).length, equipe = save.deck.map(q => BY_ID[q[0]] || null), trois = !!window.View3D && View3D.pret(equipe); if (window.View3D && !trois && !attendu) { attendu = true; View3D.besoin(equipe).then(() => { if (here === 'home' && View3D.pret(equipe) && !document.body.classList.contains('fighting')) go('home'); attendu = false; }); }
      scr.innerHTML = `<section class="accueil ${trois ? 'salle' : ''}">${trois ? '<canvas id="salle" aria-label="Votre équipe dans le hangar, à tourner au doigt"></canvas>' : ''}
        <div class="haut">${rung()}<details class="jobs"><summary>Contrats du jour <b>${fait} / ${jobs.length}</b></summary><ul>${jobs.map(j => `<li class="${j.prog >= j.goal ? 'got' : ''}"><span>${j.text}</span><b>${j.prog} / ${j.goal}</b></li>`).join('')}</ul></details></div>
        ${trois ? `<div class="noms">${save.deck.map((q, i) => (q[0] ? `<button data-u="${i}"><b>${BY_ID[q[0]].name}</b><small>${q[1] ? BY_ID[q[1]].name : 'Sans pilote'}</small></button>` : '')).join('')}</div>` : `<div class="trio">${save.deck.map(q => (q[0] ? face(BY_ID[q[0]], save.owned[q[0]], 'button') : '')).join('')}</div>`}
        <div class="bas"><button id="reg">Réglages</button><p>Équipe ${save.equipe + 1} · Force <b>${num(total(save))}</b>${err ? `<span class="err">${err}</span>` : ''}</p><button class="main" id="combat">Combattre</button></div></section>`;
      $('#combat').onclick = () => { Sound.tap(); combattre(); }; $('#reg').onclick = reglages;
      if ($('.trio')) $('.trio').onclick = e => e.target.closest('.card') && go('deck');
      if (trois) {
        const noms = $('.noms'), at = i => { vise = [i, 0]; go('deck'); }; noms.onclick = e => { const b = e.target.closest('[data-u]'); if (b) at(+b.dataset.u); };
        fin = View3D.hangar($('#salle'), equipe, [0, 1, 2].map(i => noms.querySelector(`[data-u="${i}"]`)), at); if (!fin) { $('.accueil').classList.remove('salle'); $('#salle').remove(); }
      }
    },
    deck() {
      const err = problem(), cost = Engine.deckCost(save.deck), esc = Engine.aidCost(save.aid), tot = total(save), [vi, vj] = vise, vk = vj === 'a' ? 'appui' : KINDS[vj];
      const bar = (k, t, v, m) => `<div class="cost ${v > m ? 'over' : ''}" data-c="${k}">${t} <b>${v}</b> / ${m}<i><u style="transform:scaleX(${Math.min(1, v / m)})"></u></i></div>`;
      // Case : l'image de la carte et son nom, rien d'autre ; la fiche donne le détail
      const cell = (id, at, t, big) => { const c = id && BY_ID[id]; return `<button class="case ${c ? 'r' + c.r : 'vide'} ${big ? 'big' : ''}" ${at} aria-label="${c ? `${t} : ${c.name}` : `Ajouter : ${t.toLowerCase()}`}">${c ? `${Art.card(c)}<b>${c.name}</b>${c.cost ? `<i>${c.cost}</i>` : ''}` : `<span>${big ? t : '+'}</span>`}</button>`; };
      const de = (i, j, big) => cell(slot(i, j), `data-s="${i}" data-t="${j}" ${vi === i && vj === j ? 'aria-current="true"' : ''}`, PLACE[j], big);
      const drive = (q, i) => { const m = BY_ID[q[0]], p = BY_ID[q[1]], major = m?.ops.find(o => o.x > 1); if (!m) return ''; return `<div class="drive"><button data-ctrl="${i}"><small>Pilotage</small><b>${Battle.CTRL[save.ctrl[i]]}</b></button>${save.ctrl[i] > 1 ? `<button data-pref="${i}"><small>Priorité</small><b>${Battle.prefName(m, save.pref[i])}</b></button>` : ''}${major && p ? `<p class="${Engine.suited(m, p) ? 'good' : 'err'}">${major.name} : ${Engine.suited(m, p) ? 'pilote adapté' : `−${Math.round((1 - Engine.MISFIT) * 100)} % sans un pilote ${WEAPONS[m.weapon].name}`}</p>` : '<p>&nbsp;</p>'}</div>`; };
      const duo = q => q[0] && BY_ID[q[0]].duo && BY_ID[q[0]].duo === q[1], pris = new Set([...save.deck.flat(), ...save.aid.flat(2), ...save.support]);
      const l = CARDS.filter(c => c.type === vk && save.owned[c.id]).sort((a, b) => b.r - a.r || (a.cost || 0) - (b.cost || 0)), cur = vj === 'a' ? save.support[vi] : slot(vi, vj);
      scr.innerHTML = `<section class="atelier"><div class="head"><div class="tabs" role="group" aria-label="Équipes gardées">${[0, 1, 2, 3].map(n => `<button data-eq="${n}" aria-pressed="${n === save.equipe}">Équipe ${n + 1}</button>`).join('')}</div>${bar('u', 'Unités', cost, COST_LIMIT)}${bar('e', 'Escorte', esc, AID_LIMIT)}<div class="force">Force <b>${num(tot)}</b><em></em></div></div>
        <div class="accords">${Engine.ACCORDS.map(a => { const ok = Engine.accords(save.deck).includes(a); return `<span class="${ok ? '' : 'non'}" title="${a[1]}">${ok ? `${a[0]} : ${a[2]}` : a[1]}</span>`; }).join('')}</div>
        <div class="monte">${save.deck.map((q, i) => `<section data-i="${i}"><h2>Unité ${i + 1}${duo(q) ? '<em>Duo</em>' : ''}<span>${num(Gacha.force(save, q))}</span></h2><div class="trio3">${de(i, 0, 1)}${de(i, 1, 1)}${de(i, 2, 1)}</div><div class="trois"><small class="tag">Renforts</small>${[3, 4, 5].map(j => de(i, j)).join('')}</div><div class="trois"><small class="tag">Soutiens</small>${[6, 7, 8].map(j => de(i, j)).join('')}</div>${drive(q, i)}</section>`).join('')}
        <section class="appuis"><h2>Appuis</h2>${save.support.map((id, i) => cell(id, `data-a="${i}" ${vj === 'a' && vi === i ? 'aria-current="true"' : ''}`, 'Appui', 1)).join('')}<button id="auto">Escorte auto</button></section></div>
        ${err ? `<p class="err">${err}</p>` : ''}
        <div class="reserve"><div class="quoi"><strong>${vj === 'a' ? 'Appui' : PLACE[vj]}${vj === 'a' ? '' : `, unité ${vi + 1}`}</strong><span class="dim">${AIDE[vj === 'a' ? 3 : vj < 3 ? 0 : vj < 6 ? 1 : 2]}</span>${cur ? '<button id="fiche">Fiche</button>' : ''}${cur && (vj === 'a' || vj > 1) ? '<button id="rm">Retirer</button>' : ''}</div>
        <div class="bande">${l.map(c => face(c, save.owned[c.id], 'button', `${c.id === cur ? 'aria-current="true"' : ''} ${pris.has(c.id) ? 'data-pris' : ''}`, vj > 2 && c.esc ? `${c.esc.name} : ${c.esc.text}` : '')).join('') || '<p>Aucune carte de ce type pour l’instant. Le tirage en contient.</p>'}</div></div></section>`;
      const bande = scr.querySelector('.bande'); { const q = bande.querySelector('[aria-current]'); if (q) bande.scrollLeft = q.offsetLeft - bande.offsetLeft - 80; }
      bande.onscroll = () => { defil = [vk, bande.scrollLeft]; }; if (defil && defil[0] === vk) bande.scrollLeft = defil[1];
      const em = scr.querySelector('.force em'); if (avant !== null && avant !== tot) { em.textContent = `${tot > avant ? '+' : '−'}${num(Math.abs(tot - avant))}`; em.className = tot > avant ? 'good' : 'err'; } avant = tot;
      const again = () => { store(); encore(); };
      scr.querySelectorAll('[data-eq]').forEach(b => (b.onclick = () => { Sound.tap(); avant = null; const neuf = !save.equipes[b.dataset.eq] && +b.dataset.eq !== save.equipe; Gacha.equipe(save, +b.dataset.eq); again(); if (neuf) toast('Nouvelle équipe, copiée sur la précédente.'); }));
      scr.querySelectorAll('[data-ctrl]').forEach(b => (b.onclick = () => { const i = b.dataset.ctrl; save.ctrl[i] = Battle.ORDER[save.ctrl[i]]; again(); toast(DRIVE[save.ctrl[i]]); }));
      scr.querySelectorAll('[data-pref]').forEach(b => (b.onclick = () => { const i = b.dataset.pref; save.pref[i] = Battle.nextPref(BY_ID[save.deck[i][0]], save.pref[i]); again(); }));
      $('#auto').onclick = () => { escort(); again(); }; if ($('#fiche')) $('#fiche').onclick = () => detail(BY_ID[cur]); if ($('#rm')) $('#rm').onclick = () => pose(save, vise, null) || again();
      scr.onclick = e => { const b = e.target.closest('.case'), c = e.target.closest('.bande .card'); if (b) { Sound.tap(); vise = lieuDe(b); defil = null; encore(); } else if (c && c.dataset.id !== cur) { pose(save, vise, c.dataset.id); Sound.tap(); again(); } else if (c) detail(BY_ID[cur]); };
      glisse($('.atelier'), again);
    },
    ligue() {
      const now = new Date(), n = save.season.n, z = Season.info(n), pts = save.season.pts, k = Season.classOf(pts), c = Season.CLASSES[k], up = Season.CLASSES[k + 1], err = problem(), foes = Season.opponents(n, now, pts, save.season.games);
      const table = [...Season.rivals(n, now), { me: 1, name: 'Vous', pts }].sort((a, b) => b.pts - a.pts), end = new Date(now.getFullYear(), now.getMonth() + 1, 1), left = Math.ceil((end - now) / 864e5);
      scr.innerHTML = `<div class="head"><h1>Ligue</h1><span class="dim">Saison ${n + 1}, « ${z.name} » · encore ${left} jour${left > 1 ? 's' : ''}</span></div>${err ? `<p class="err">${err}</p>` : ''}
        <section class="ligue"><div><div class="cost">Classe <b>${c.name}</b><span class="dim">${pts} points${up ? `, ${up.name} à ${up.min}` : ', classe la plus haute'}</span><i><u style="transform:scaleX(${up ? (pts - c.min) / (up.min - c.min) : 1})"></u></i></div>
        <p>Cette saison, les armes de type <b>${WEAPONS[z.weapon].name}</b> font ${pct(z.val)} de dégâts dans les deux camps.</p>
        <div class="foes">${foes.map((o, i) => `<button data-o="${i}" ${err ? 'disabled' : ''}><span class="chef">${Art.card(BY_ID[o.chef])}</span><span class="who"><strong>${o.name}</strong><small>${o.label} · ${MAPS[o.map].name}</small></span><span class="team">${o.deck.map(s => `<span class="r${BY_ID[s[0]].r}">${Art.card(BY_ID[s[0]])}</span>`).join('')}</span><b>+${o.win}<small>−${o.lose}</small></b><span class="dit"><q>${Recits.pique(o.i, save.memo[o.i])}</q><small class="style"><b>${STYLES[o.style].name}.</b> ${STYLES[o.style].dit} ${STYLES[o.style].contre}</small></span></button>`).join('')}</div>
        <p class="dim">Les équipages rivaux sont fictifs et joués par l’IA. Une défaite ne fait jamais perdre une classe. En fin de saison : ${c.jet} jetons${c.bon2 ? ', un bon Prototype' : ''}${c.bon3 ? ', un bon Relique' : ''} pour votre classe actuelle.</p></div>
        <ol class="rank">${table.map((q, i) => `<li class="${q.me ? 'me' : ''}"><i>${i + 1}</i><span>${q.name}</span><b>${q.pts}</b></li>`).join('')}</ol></section>`;
      $('.foes').onclick = e => { const b = e.target.closest('[data-o]'); if (b && !b.disabled) { const o = foes[b.dataset.o]; if (save.help) ranked(o); else intro(() => ranked(o)); } };
    },
    // Alerte de la semaine : le géant, la règle, les paliers
    alerte() {
      const now = new Date(), a = Alerte.etat(save, now), q = save.alerte, m = BY_ID[a.id], non = Alerte.refus(a, save.deck), err = problem() || (non.length ? `Trop lourd cette semaine : ${non.join(', ')}.` : ''), P = Alerte.PALIERS, max = P.at(-1)[0], j = Alerte.reste(now); store(); window.View3D?.besoin([m]);
      scr.innerHTML = `<div class="head"><h1>Alerte de la semaine</h1><span class="dim">Encore ${j} jour${j > 1 ? 's' : ''}</span></div><section class="alerte"><div class="geant r${m.r}">${Art.card(m)}<h2>${m.name}</h2></div><div><p class="say">${a.text}</p><p><b>${a.name}.</b> ${a.dit}</p><p class="dim">${MAPS[a.map].name}, ${TERRAINS[MAPS[a.map].terrain].toLowerCase()}. Les dégâts s’additionnent toute la semaine, même quand vous perdez. Abattre le géant les augmente d’un quart.</p>
        <div class="cost">Dégâts <b>${num(q.dmg)}</b><i><u style="transform:scaleX(${Math.min(1, q.dmg / max)})"></u></i></div><ol class="paliers">${P.map(([n], i) => `<li class="${i < q.palier ? 'got' : ''}"><b>${num(n)}</b><span>${Alerte.lot(i)}</span></li>`).join('')}</ol>${q.best ? `<p class="dim">Votre meilleur combat : ${num(q.best)} dégâts.</p>` : ''}${err ? `<p class="err">${err}</p>` : ''}<div class="row"><button class="main big" id="fight" ${err ? 'disabled' : ''}>Combattre</button><button id="hang">Hangar</button></div></div></section>`;
      $('#hang').onclick = () => go('deck'); $('#fight').onclick = () => { if (save.help) alerte(); else intro(alerte); };
    },
    pull(tab = 'caisses') {
      const z = Season.info(save.season.n), names = z.feat.map(id => BY_ID[id].name), tabs = { caisses: 'Caisses', comptoir: 'Comptoir', planche: `Planche à gratter${save.grat ? ` (${save.grat})` : ''}` };
      const head = `<div class="head"><h1>Tirage</h1><div class="tabs">${Object.entries(tabs).map(([k, t]) => `<button data-tab="${k}" aria-pressed="${k === tab}">${t}</button>`).join('')}</div></div>`;
      const body = {
        caisses: () => {
          const left = (n, w) => `${w} d’ici ${n} caisse${n > 1 ? 's' : ''}`, box = (id, name, text, art) => `<section class="caisse"><div class="show" style="background-image:url(decors/tirage-${id}.webp)">${art}</div><h2>${name}</h2><p>${text}</p><div class="row"><button class="main" data-pull="10" data-box="${id}" ${save.scrap < PULL10_COST ? 'disabled' : ''}>10 caisses · ${PULL10_COST}</button><button data-pull="1" data-box="${id}" ${save.scrap < PULL_COST ? 'disabled' : ''}>1 caisse · ${PULL_COST}</button></div></section>`, three = l => l.map(id => `<span class="r${BY_ID[id].r}">${Art.card(BY_ID[id])}</span>`).join('');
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
    cards(type = vue.type) {
      if (type !== vue.type) Object.assign(vue, { type, arme: '', terrain: '' });
      const n = CARDS.filter(c => save.owned[c.id]).length, lv = c => save.owned[c.id] || 0, arme = c => c.weapon ?? c.fav, nom = (a, b) => a.name.localeCompare(b.name, 'fr');
      const TRI = { rarete: ['Rareté', (a, b) => b.r - a.r], cout: ['Coût', (a, b) => (b.cost || 0) - (a.cost || 0)], niveau: ['Niveau', (a, b) => lv(b) - lv(a)], nom: ['Nom', () => 0] };
      const l = CARDS.filter(c => c.type === type && (!vue.eu || (vue.eu === 'oui') === !!lv(c)) && (vue.r === '' || c.r === +vue.r) && (!vue.arme || arme(c) === vue.arme) && (!vue.terrain || c.terrain === vue.terrain)).sort((a, b) => TRI[vue.tri][1](a, b) || nom(a, b));
      const menu = (k, t, o) => `<label>${t}<select data-f="${k}">${o.map(([v, q]) => `<option value="${v}" ${String(vue[k]) === String(v) ? 'selected' : ''}>${q}</option>`).join('')}</select></label>`, tout = ['', 'Toutes'];
      scr.innerHTML = `<div class="head"><h1>Collection</h1><span class="dim">${n} cartes sur ${CARDS.length}</span><button id="libre">Entraînement</button></div><div class="tabs">${ALL.map(t => `<button data-ty="${t}" aria-pressed="${t === type}">${LABEL[t]}s</button>`).join('')}</div>
        <div class="filtres">${menu('tri', 'Trier par', Object.entries(TRI).filter(([k]) => k !== 'cout' || type !== 'appui').map(([k, q]) => [k, q[0]]))}${menu('eu', 'Cartes', [tout, ['oui', 'Obtenues'], ['non', 'À découvrir']])}${menu('r', 'Rareté', [tout, ...RARITIES.map(q => [q.id, q.name])])}${type === 'machine' || type === 'pilote' ? menu('arme', type === 'pilote' ? 'Arme favorite' : 'Arme', [tout, ...Object.values(WEAPONS).map(w => [w.id, w.name])]) : ''}${type === 'machine' ? menu('terrain', 'Terrain', [['', 'Tous'], ...Object.entries(TERRAINS)]) : ''}</div>
        <div class="grid">${l.map(c => (Carte.a(c) ? Carte.mini(c, save.owned[c.id], save.owned[c.id] && save.foil[c.id]) : face(c, save.owned[c.id]))).join('') || '<p>Aucune carte ne correspond à ces filtres.</p>'}</div>`;
      scr.querySelector('.tabs').onclick = e => e.target.dataset.ty && SCREENS.cards(e.target.dataset.ty); scr.querySelectorAll('[data-f]').forEach(q => (q.onchange = () => { vue[q.dataset.f] = q.value; SCREENS.cards(); })); $('#libre').onclick = () => essayer();
      scr.querySelector('.grid').onclick = e => { const b = e.target.closest('.card'); if (b) detail(BY_ID[b.dataset.id]); };
    },
  };
  const DRIVE = ['Vous déplacez, orientez et décidez de tout.', 'Vous déplacez et décidez, la machine s’oriente seule.', 'L’IA se bat seule, selon la tactique choisie en combat.', 'Vous déplacez et lancez les Percées, l’IA gère le reste.'];
  // Emplacements d'une unité : 0 à 2 dans l'équipe, 3 à 5 pour les Renforts, 6 à 8 pour les Soutiens
  const KINDS = [...TYPES, 'machine', 'machine', 'machine', 'pilote', 'pilote', 'pilote'], PLACE = ['Machine', 'Pilote', 'Équipement', 'Renfort', 'Renfort', 'Renfort', 'Soutien', 'Soutien', 'Soutien'];
  const slot = (i, j) => (j < 3 ? save.deck[i][j] : save.aid[i][j < 6 ? 0 : 1][j % 3]), setSlot = (i, j, id) => { if (j < 3) save.deck[i][j] = id; else save.aid[i][j < 6 ? 0 : 1][j % 3] = id; };
  const problem = () => Engine.deckError(save.deck) || Engine.aidError(save.deck, save.aid);
  const AIDE = ['Tirez une carte vers le haut jusqu’à une unité, ou touchez-la.', 'Machines que vous appelez en combat, une à la fois et dans l’ordre.', 'Pilotes à engager sur l’écran de Rupture, un point tactique chacun.', 'Un appel chacun par combat, sans coût.'];
  // Hangar : case visée [unité, emplacement] (ou [n, 'a'] pour un appui), position de la réserve, force affichée avant le changement
  let vise = [0, 0], defil = null, avant = null, fin = null;
  const lieuDe = b => (b.dataset.a !== undefined ? [+b.dataset.a, 'a'] : [+b.dataset.s, +b.dataset.t]), total = q => q.deck.reduce((n, d) => n + Gacha.force(q, d), 0), encore = () => { const y = scr.scrollTop; go('deck'); scr.scrollTop = y; };
  // Pose une carte dans une case ; déjà en service ailleurs, elle échange sa place avec celle qui s'y trouvait
  function pose(q, [i, j], id) {
    if (j === 'a') { const o = q.support[i]; if (id && q.support[1 - i] === id) q.support[1 - i] = o; q.support[i] = id; return; }
    const lit = (a, b) => (b < 3 ? q.deck[a][b] : q.aid[a][b < 6 ? 0 : 1][b % 3]), met = (a, b, v) => { if (b < 3) q.deck[a][b] = v; else q.aid[a][b < 6 ? 0 : 1][b % 3] = v; }, o = lit(i, j);
    if (id) for (let a = 0; a < 3; a++) KINDS.forEach((t, b) => { if (t === KINDS[j] && (a !== i || b !== j) && lit(a, b) === id) met(a, b, o); }); met(i, j, id);
  }
  // Glisser au doigt : vers le haut depuis la réserve (le geste horizontal la fait défiler), dans tous les sens depuis une case.
  // Au-dessus d'une case qui convient, la force et les coûts affichent déjà le résultat.
  function glisse(box, again) {
    let d = null; const cible = e => document.elementFromPoint(e.clientX, e.clientY), type = p => (p[1] === 'a' ? 'appui' : KINDS[p[1]]);
    const montre = () => { const em = scr.querySelector('.force em'); if (!d.sur) { em.textContent = ''; scr.querySelectorAll('[data-c]').forEach(q => q.classList.toggle('over', +q.querySelector('b').textContent > (q.dataset.c === 'u' ? COST_LIMIT : AID_LIMIT))); return; } const q = JSON.parse(JSON.stringify({ deck: save.deck, aid: save.aid, support: save.support })); q.owned = save.owned; pose(q, lieuDe(d.sur), d.id); const n = total(q) - total(save); em.textContent = n ? `${n > 0 ? '+' : '−'}${num(Math.abs(n))}` : 'inchangée'; em.className = n > 0 ? 'good' : n < 0 ? 'err' : 'dim'; for (const [k, v, m] of [['u', Engine.deckCost(q.deck), COST_LIMIT], ['e', Engine.aidCost(q.aid), AID_LIMIT]]) box.querySelector(`[data-c="${k}"]`).classList.toggle('over', v > m); };
    const lache = () => { if (!d) return; d.ghost?.remove(); d.sur?.classList.remove('sur'); box.classList.remove('tire'); box.querySelectorAll('.ok').forEach(b => b.classList.remove('ok')); d = null; };
    box.onpointerdown = e => { if (d || !e.isPrimary) return; const c = e.target.closest('.bande .card'), b = e.target.closest('.case:not(.vide)'); if (!c && !b) return; const p = b && lieuDe(b), id = c ? c.dataset.id : p[1] === 'a' ? save.support[p[0]] : slot(...p); d = { id, p, x: e.clientX, y: e.clientY, el: c || b, n: e.pointerId }; };
    box.onpointermove = e => {
      if (!d || e.pointerId !== d.n) return; const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!d.ghost) { if (d.p ? Math.hypot(dx, dy) < 9 : dy > -9 || -dy < Math.abs(dx) * .35) return; const c = BY_ID[d.id], g = d.ghost = document.createElement('div'); g.className = `case big tenue r${c.r}`; g.innerHTML = `${Art.card(c)}<b>${c.name}</b>`; document.body.append(g); try { box.setPointerCapture(e.pointerId); } catch { /* doigt déjà levé */ } box.classList.add('tire'); box.querySelectorAll('.case').forEach(b => b.classList.toggle('ok', type(lieuDe(b)) === c.type)); }
      d.ghost.style.transform = `translate(${e.clientX}px,${e.clientY}px) translate(-50%,-62%)`; const q = cible(e)?.closest('.case'), sur = q && q.classList.contains('ok') ? q : null; if (sur !== d.sur) { d.sur?.classList.remove('sur'); sur?.classList.add('sur'); d.sur = sur; montre(); }
    };
    box.onpointerup = e => { if (!d || e.pointerId !== d.n) return; if (!d.ghost) return lache(); const { sur, p, id } = d, hors = p && (p[1] === 'a' || p[1] > 1) && cible(e)?.closest('.reserve'); lache(); if (sur) { vise = lieuDe(sur); pose(save, vise, id); Sound.tap(); again(); } else if (hors) { vise = p; pose(save, p, null); again(); } else montreRien(); };
    const montreRien = () => { const em = scr.querySelector('.force em'); if (em) em.textContent = ''; encore(); };
    box.onpointercancel = lache;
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
  // Un seul bouton pour se battre : trois façons, la suite de la campagne en tête
  function combattre() {
    const err = problem(), k = MISSIONS.findIndex((_, i) => !(save.stars[i] & 1)), m = MISSIONS[k], c = Season.CLASSES[Season.classOf(save.season.pts)], al = Alerte.etat(save, new Date());
    open(`<div class="head"><h2>Combattre</h2><button data-close>Fermer</button></div>${err ? `<p class="err">${err}</p>` : ''}<div class="modes"><button class="main" id="camp"><strong>Campagne</strong><span>${m ? `Mission ${k + 1}, ${m.name}` : 'Toutes les missions sont réussies'}</span></button><button id="lig"><strong>Ligue</strong><span>${c.name}, ${save.season.pts} points</span></button><button id="ale"><strong>Alerte</strong><span>${BY_ID[al.id].name}, ${al.name.toLowerCase()} · palier ${save.alerte.palier} sur ${Alerte.PALIERS.length}</span></button><button id="go"><strong>Sortie libre</strong><span>Contre l’IA, sur le terrain de votre choix</span></button></div><button id="how">Comment jouer</button>`);
    $('#camp').onclick = () => { dlg.close(); dur = false; go('camp'); if (m) { chap = Math.floor(k / PER); go('camp'); brief(k); } }; $('#lig').onclick = () => { dlg.close(); go('ligue'); }; $('#ale').onclick = () => { dlg.close(); go('alerte'); };
    $('#go').onclick = () => { if (err) { dlg.close(); go('deck'); } else if (save.help) field(); else intro(field); }; $('#how').onclick = () => help();
  }
  function reglages() {
    const li = (t, id, b) => `<li><span>${t}</span><button id="${id}">${b}</button></li>`;
    open(`<div class="head"><h2>Réglages</h2><button data-close>Fermer</button></div><ul class="reglages">${li('Son', 'mute', save.mute ? 'Activer' : 'Couper')}${save.mute ? '' : li('Musique', 'zik', save.zik ? 'Couper' : 'Activer')}${li('Images par seconde', 'fpsb', save.fps ? 'Masquer' : 'Afficher')}${save.fps ? li('Fluidité de cet appareil', 'banc', 'Tester') : ''}${li('Règles du jeu', 'how', 'Comment jouer')}${li('Sauvegarde', 'exp', 'Exporter')}${li('Remplacer par un fichier', 'imp', 'Importer')}</ul><input id="file" type="file" accept=".json,application/json" hidden><p class="dim">${save.wins} victoire${save.wins > 1 ? 's' : ''} en ${save.games} sortie${save.games > 1 ? 's' : ''} · Pilote automatique niveau ${lvl()} sur 10${save.best ? ` · Record ${num(save.best)}` : ''}<br><span id="version">Version ${VERSION.n} · ${VERSION.date}</span></p>`);
    const re = () => { store(); go('home'); reglages(); };
    $('#mute').onclick = () => { save.mute = !save.mute; re(); }; if ($('#zik')) $('#zik').onclick = () => { save.zik = !save.zik; re(); }; $('#fpsb').onclick = () => { save.fps = !save.fps; re(); }; $('#how').onclick = () => help();
    if ($('#banc')) $('#banc').onclick = () => { if (!window.View3D) return toast('La vue 3D se charge encore, réessayez dans un instant.'); dlg.close(); quitte(); Banc.run().then(l => { go('home'); open(`<h2>Test de fluidité</h2><p>Faites une capture de ce tableau.</p><dl>${l.map(q => `<dt>${q[0]}</dt><dd>${q[1]}</dd>`).join('')}</dl><div class="row"><button class="main" data-close>Fermer</button></div>`); }); };
    $('#exp').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(save)], { type: 'application/json' })); a.download = 'ligne-de-rupture.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
    $('#imp').onclick = () => $('#file').click();
    $('#file').onchange = async e => { let n = null; try { n = Gacha.sanitize(JSON.parse(await e.target.files[0].text())); } catch { /* fichier invalide */ } if (!n) return toast('Ce fichier n’est pas une sauvegarde valide.'); open('<h2>Remplacer votre partie ?</h2><p>La sauvegarde actuelle sera perdue.</p><div class="row"><button class="main" id="yes">Remplacer</button><button data-close>Annuler</button></div>'); $('#yes').onclick = () => { save = n; store(); dlg.close(); go('home'); }; };
  }
  // Le hangar 3D s'arrête dès qu'on quitte l'accueil, combat compris
  function quitte() { fin?.(); fin = null; }
  { const f = Battle.start; Battle.start = (...a) => { quitte(); return f.apply(Battle, a); }; }
  const affiche = i => `missions/${String(i + 1).padStart(2, '0')}.webp`;
  function brief(i) {
    const m = MISSIONS[i], p = BY_ID[m.who], got = (dur ? save.dur : save.stars)[i] || 0, err = problem();
    window.View3D?.besoin([...save.deck, ...m.foe].map(q => BY_ID[q[0]])); // les machines arrivent pendant la lecture
    open(`<div class="affiche"><img src="${affiche(i)}" alt=""><h2>${i + 1}. ${m.name}${dur ? ' · Difficile' : ''}</h2></div><div class="brief"><figure>${Art.card(p)}<figcaption>${p.name}</figcaption></figure><div><p class="say">${m.text}</p><p><b>${GOALS[m.goal]}</b> · ${m.lieu || MAPS[m.map].name}, ${TERRAINS[MAPS[m.map].terrain].toLowerCase()}</p>${m.style ? `<p class="dim"><b>${STYLES[m.style].name}</b> : ${STYLES[m.style].dit} ${STYLES[m.style].contre}</p>` : ''}<ul>${Campaign.starText(i, dur).map((t, j) => `<li class="${got & (1 << j) ? 'got' : ''}">${t}</li>`).join('')}</ul>${err ? `<p class="err">${err}</p>` : ''}<div class="row"><button class="main big" id="fight" ${err ? 'disabled' : ''}>Lancer la mission</button><button id="hang">Hangar</button><button data-close>Fermer</button></div></div></div>`);
    $('#fight').onclick = () => { dlg.close(); if (save.help) mission(i); else intro(() => mission(i)); }; $('#hang').onclick = () => { dlg.close(); go('deck'); };
  }
  function mission(i) {
    const c = Campaign.setup(i, dur), D = dur;
    Battle.start({ decks: [Campaign.team(i, save.deck.map(s => [...s])), c.foe], levels: [{ ...save.owned }, c.foeLevels], map: c.map, obs: c.obs, tp: c.tp, dur: c.dur, style: c.style, seed: Math.floor(rand() * 2 ** 32), fps: save.fps, pilot: lvl(), ctrl: [...save.ctrl], pref: [...save.pref], skill: [Engine.autoSkill(lvl()), c.foeSkill], time: c.time, gauge: c.gauge, goal: c.goal, boost: c.boost, supports: [[...save.support], c.foeSup], aids: [Campaign.team(i, save.aid.map(s => [...s])), c.foeAid], title: GOALS[c.goal] }, s => (D ? endDur(i, s) : endMission(i, s)));
  }
  // Mission difficile : jetons par étoile nouvelle, bon Relique quand un chapitre en a trente
  function endDur(i, s) {
    const r = Campaign.stars(i, s, true), old = save.dur[i] || 0, now = r.reduce((n, b, j) => n | (b ? 1 << j : 0), old), win = r[0], fresh = count(now) - count(old), scrap = (win ? 200 : 60), k = Math.floor(i / PER), plein = () => save.dur.slice(k * PER, k * PER + PER).filter(n => n === 7).length === PER, avant = plein();
    while (save.dur.length < i) save.dur.push(0); save.dur[i] = now; save.scrap += scrap; save.jetons += fresh * DUR_ETOILE; const bon = !avant && plein(); if (bon) save.bons[1]++; const extra = payout(s, win), carte = butin(s, win), note = tally(s); store(); chap = k; dur = true; go('camp');
    livre(carte, `<h2>${win ? 'Mission difficile réussie' : 'Mission échouée'}</h2>${bon ? `<p class="say">Trente étoiles en difficile : « ${CHAPTERS[k]} » n’a plus rien à vous apprendre.</p>` : ''}<ul class="done">${Campaign.starText(i, true).map((t, j) => `<li class="${r[j] ? 'got' : ''}">${t}</li>`).join('')}</ul>${note.html}<dl><dt>Ferraille</dt><dd>+${scrap + note.scrap}</dd>${fresh ? `<dt>Étoiles</dt><dd>+${fresh * DUR_ETOILE} jetons</dd>` : ''}${bon ? '<dt>Chapitre complet</dt><dd>Un bon Relique</dd>' : ''}${extra}${save.fps && s.perf ? `<dt>Fluidité</dt><dd>${s.perf}</dd>` : ''}</dl><div class="row"><button class="main big" id="again">Rejouer</button><button data-close>Retour</button></div>`);
    $('#again').onclick = () => { dlg.close(); mission(i); };
  }
  function endMission(i, s) {
    const r = Campaign.stars(i, s), old = save.stars[i] || 0, now = r.reduce((n, b, j) => n | (b ? 1 << j : 0), old), win = r[0], fresh = count(now) - count(old), scrap = (win ? 60 : 30) + fresh * 150;
    while (save.stars.length < i) save.stars.push(0); save.stars[i] = now; save.scrap += scrap; const extra = payout(s, win), carte = butin(s, win), note = tally(s);
    let gift = null; if (now === 7 && old !== 7) { const pool = CARDS.filter(c => c.r === (MISSIONS[i].fin ? 3 : i >= 4 ? 2 : 1)); gift = Gacha.add(save, pool[Math.floor(rand() * pool.length)].id); }
    store(); chap = Math.floor(i / PER); go('camp'); const next = win && i < MISSIONS.length - 1, mot = win && MISSIONS[i].fin;
    livre(gift ? [...carte, gift] : carte, `<h2>${win ? (mot ? mot[0] : 'Mission réussie') : 'Mission échouée'}</h2>${mot ? `<p class="say">${mot[1]}</p>` : ''}<ul class="done">${Campaign.starText(i).map((t, j) => `<li class="${r[j] ? 'got' : ''}">${t}</li>`).join('')}</ul>${note.html}<dl><dt>Ferraille</dt><dd>+${scrap + note.scrap}</dd>${gift ? '<dt>Trois étoiles</dt><dd>Une seconde carte</dd>' : ''}${extra}${save.fps && s.perf ? `<dt>Fluidité</dt><dd>${s.perf}</dd>` : ''}</dl><div class="row">${next ? `<button class="main big" id="next">${mot ? `Chapitre ${Math.floor(i / PER) + 2}` : 'Mission suivante'}</button>` : ''}<button class="${next ? '' : 'main big'}" id="again">Rejouer</button><button data-close>Retour</button></div>`);
    $('#again').onclick = () => { dlg.close(); mission(i); }; if (next) $('#next').onclick = () => { dlg.close(); chap = Math.floor((i + 1) / PER); go('camp'); brief(i + 1); };
  }
  const num = n => n.toLocaleString('fr-FR');
  // Échelon : grade, barre d'expérience, promotion ou rétrogradation à portée
  function rung() { const n = Grade.need(save.rank), t = Grade.state(save); return `<div class="rung"><strong>${Grade.name(save.rank)}</strong><span>grade ${save.rank} sur 10</span><i role="img" aria-label="${save.exp} sur ${n}"><u style="width:${Math.min(100, save.exp / n * 100)}%"></u></i>${t ? `<em>${t}</em>` : ''}</div>`; }
  // Score noté. mode : 'sortie' ou 'ligue' comptent pour le grade et le record, pas la campagne
  // Bilan : ce que chaque machine a fait, et ce que son pilote, sa capacité et ses Renforts y ont ajouté
  function apport(l) {
    const v = k => Math.round(l[k] || 0), dix = k => Math.round((l[k] || 0) * 10) / 10, pl = (n, t) => `${num(n)} ${t}${Math.abs(n) >= 2 ? 's' : ''}`, out = [];
    if (v('d')) out.push(`${v('d') > 0 ? '+' : '−'}${num(Math.abs(v('d')))} dégâts`); if (v('ev')) out.push(`${num(v('ev'))} dégâts évités`); if (v('pv') > 0) out.push(`${num(v('pv'))} de coque rendue`);
    if (dix('tp')) out.push(pl(dix('tp'), 'point') + (dix('tp') < 2 ? ' gagné' : ' gagnés')); if (dix('ot')) out.push(pl(dix('ot'), 'point') + (dix('ot') < 2 ? ' retiré' : ' retirés')); if (v('s')) out.push(`actif ${v('s')} s`); if (l.n) out.push(`${num(l.n)} fois`);
    return out.join(', ');
  }
  function rapport(s) {
    const us = s.units.filter(u => !u.team), pts = u => (u.deal || 0) + u.kills * 300, roi = [...us].sort((a, b) => pts(b) - pts(a))[0], a = s.appui[0], max = Math.max(1, ...us.map(u => Math.max(u.deal || 0, u.bil.pris)));
    const barre = (t, n, c) => `<div class="${c}"><span>${t}</span><i><b style="width:${(n / max * 100).toFixed(1)}%"></b></i><strong>${num(Math.round(n))}</strong></div>`, ligne = (t, l, vide) => `<li><span>${t}</span><span>${apport(l) || vide}</span></li>`;
    return `<section class="bilan"><p class="journal">${Recits.journal(s, Math.floor(s.t * 30))}</p><h3>Bilan des machines</h3>${us.map(u => `<article${u === roi && pts(u) ? ' class="roi"' : ''}><span class="vue">${Art.card(u.m)}</span><header><strong>${u.m.name}, ${u.p.name}</strong>${u === roi && pts(u) && us.length > 1 ? '<em>Meilleure machine</em>' : ''}<small>${u.kills ? `${u.kills} destruction${u.kills > 1 ? 's' : ''}` : 'Aucune destruction'}, ${u.bil.morts ? `détruite ${u.bil.morts > 1 ? u.bil.morts : 'une'} fois` : 'jamais détruite'}</small></header><div class="jauges">${barre('Infligés', u.deal || 0, 'inf')}${barre('Encaissés', u.bil.pris, 'enc')}</div><ul>${ligne(u.p.don.name, u.bil.don, 'Sans effet mesuré')}${u.m.cap ? ligne(u.m.cap.name, u.bil.cap, 'Non utilisée') : ''}${u.e ? ligne(u.e.name, u.bil.eq, 'N’a pas servi') : ''}${u.bil.aid.d ? ligne('Renforts', u.bil.aid, '') : ''}</ul></article>`).join('')}${a.d ? `<p>Appuis : ${num(Math.round(a.d))} dégâts${a.k ? `, ${a.k} destruction${a.k > 1 ? 's' : ''}` : ''}.</p>` : ''}</section>`;
  }
  function tally(s, mode, k) {
    const q = Grade.score(s), rec = !!mode && q.total > save.best, g = mode ? Grade.apply(save, s, q.note, mode === 'ligue', k) : null, scrap = Grade.SCRAP[q.note]; if (rec) save.best = q.total; save.scrap += scrap;
    const say = !g ? '' : g.to > g.from ? `<p class="say up">Promotion : vous voilà ${Grade.name(g.to)}.${g.reward ? ` +${g.reward} jetons` : ''}</p>` : g.to < g.from ? `<p class="say down">Rétrogradation : vous redevenez ${Grade.name(g.to)}.</p>` : g.wait ? '<p class="say">Barre pleine. Gagnez un combat de Ligue pour être promu.</p>' : '';
    return { scrap, html: `<section class="tally"><b class="n${q.note}" aria-label="Note ${q.note}">${q.note}</b><div><strong>${num(q.total)}</strong>${rec ? '<em>Nouveau record</em>' : mode ? `<small>Record ${num(save.best)}</small>` : ''}</div><ul>${q.lines.map(([t, n]) => `<li><span>${t}</span><span>${num(n)}</span></li>`).join('')}</ul></section>${say}${g ? rung().replace('</strong>', `</strong><b>${g.gain > 0 ? '+' : g.gain < 0 ? '−' : ''}${g.gain ? Math.abs(g.gain) + ' exp.' : ''}</b>`) : ''}${rapport(s)}` };
  }
  // Commun à tous les combats : cases à gratter et contrats
  function payout(s, win) {
    save.games++; const was = lvl(); if (s.units.some(u => !u.team && u.ctrl)) save.auto++; if (win) save.wins++; save.grat += win ? 2 : 1;
    const ok = Season.progress(save, new Date(), { ...s.count, kill: s.losses[1], win: win ? 1 : 0, games: 1 });
    return `<dt>À gratter</dt><dd>+${win ? 2 : 1} case${win ? 's' : ''}</dd>` + (lvl() > was ? `<dt>Pilote automatique</dt><dd>Niveau ${lvl()} sur 10</dd>` : '') + ok.map(j => `<dt>Contrat rempli</dt><dd>${j.text} : +${Season.JOB_PAY.jet} jetons, +${Season.JOB_PAY.scrap} ferraille</dd>`).join('');
  }
  // Distributeur : la carte sort face cachée de la borne, on la retourne du doigt. Elle est déjà dans la collection
  const fente = l => `<div class="fente"><div class="bouche" aria-hidden="true"></div>${l.map((g, i) => `<button class="flip r${BY_ID[g.id].r}" style="--i:${i}" data-i="${i}" aria-label="Retourner la carte"><span class="back"></span></button>`).join('')}<p>${l.length > 1 ? 'Touchez vos cartes' : 'Touchez votre carte'}</p></div>`;
  const butin = (s, win) => (s.quit ? [] : [Gacha.sortie(save, rand, win)]); // un abandon ne donne pas de carte
  function livre(l, html) {
    if (!l.length) return open(`<div>${html}</div>`);
    open(`<div class="detail">${fente(l)}<div>${html}</div></div>`); Sound.distribue(); const box = dlg.querySelector('.fente'); let left = l.length;
    box.onclick = e => { const b = e.target.closest('.flip'); if (!b || b.dataset.open) return; retourne(b, l[b.dataset.i]); if (!--left) box.querySelector('p').textContent = 'Dans votre collection'; };
  }
  function retourne(b, g) { const c = BY_ID[g.id]; b.dataset.open = 1; Sound.card(c.r); b.removeAttribute('aria-label'); b.innerHTML = face(c, g.level, 'span') + `<em>${g.isNew ? 'Nouvelle' : g.salvage ? `+${g.salvage} ferraille, +${g.jet} jetons` : `Niveau ${g.level}`}${g.foil ? ' · Brillante' : ''}</em>`; }
  function ranked(o) {
    const z = Season.info(save.season.n), old = save.season.pts, seasonN = save.season.n;
    Battle.start({ decks: [save.deck.map(s => [...s]), o.deck], levels: [{ ...save.owned }, o.levels], map: o.map, seed: Math.floor(rand() * 2 ** 32), fps: save.fps, pilot: lvl(), ctrl: [...save.ctrl], pref: [...save.pref], skill: [Engine.autoSkill(lvl()), o.skill], supports: [[...save.support], o.sup], aids: [save.aid.map(s => [...s]), o.aid], theme: { weapon: z.weapon, val: z.val }, style: o.style, mot: [o.chef, Recits.pique(o.i, save.memo[o.i])], title: `${o.name} · ${STYLES[o.style].name}` }, s => {
      const win = s.over === 0, scrap = win ? 180 + o.rank * 15 : 50; if (save.season.n === seasonN) { save.season.pts = Season.score(old, win, o); save.season.games++; } save.scrap += scrap;
      if (!s.quit) { while (save.memo.length < o.i) save.memo.push(null); const m = save.memo[o.i] ||= [0, 0, 0]; if (win) { m[0]++; m[2] = 1; } else if (s.over === 1) { m[1]++; m[2] = 2; } } const m = save.memo[o.i];
      const now = save.season.pts, up = Season.classOf(now) > Season.classOf(old), extra = payout(s, win), carte = butin(s, win), note = tally(s, 'ligue', { Prudent: .8, Risqué: 1.3 }[o.label] || 1); store(); go('ligue');
      livre(carte, `<h2>${win ? `Victoire contre ${o.name}` : s.over < 0 ? 'Égalité' : `${o.name} l’emporte`}</h2>${s.quit || s.over < 0 ? '' : `<div class="adieu">${Art.card(BY_ID[o.chef])}<div><small>${BY_ID[o.chef].name}, ${o.name}. « ${Recits.EQUIPAGES[o.i].devise} »</small><q>${Recits.adieu(o.i, win)}</q>${m[0] + m[1] > 1 ? `<small>Entre vous : ${m[0]} victoire${m[0] > 1 ? 's' : ''}, ${m[1]} défaite${m[1] > 1 ? 's' : ''}</small>` : ''}</div></div>`}${up ? `<p class="say">Vous passez ${Season.CLASSES[Season.classOf(now)].name}.</p>` : ''}${note.html}<dl><dt>Points de Ligue</dt><dd>${old} → ${now}</dd><dt>Ferraille</dt><dd>+${scrap + note.scrap}</dd>${extra}${save.fps && s.perf ? `<dt>Fluidité</dt><dd>${s.perf}</dd>` : ''}</dl><div class="row"><button class="main big" data-close>Adversaire suivant</button><button id="grat">Gratter (${save.grat})</button></div>`);
      $('#grat').onclick = () => { dlg.close(); go('pull'); SCREENS.pull('planche'); };
    });
  }
  function alerte() {
    const a = Alerte.etat(save, new Date()), c = Alerte.setup(a, save), w = save.alerte.w;
    Battle.start({ decks: [save.deck.map(s => [...s]), c.foe], levels: [{ ...save.owned }, c.foeLevels], map: c.map, seed: Math.floor(rand() * 2 ** 32), fps: save.fps, pilot: lvl(), ctrl: [...save.ctrl], pref: [...save.pref], skill: [Engine.autoSkill(lvl()), c.skill], time: c.time, gauge: c.gauge, goal: c.goal, boost: c.boost, supports: [c.sup, c.foeSup], aids: [c.aid, [[], [], []]], tp: c.tp, theme: c.theme, title: `Alerte · ${a.name}` }, s => {
      const win = s.over === 0, scrap = win ? 160 : 60, b = save.alerte.w === w ? Alerte.bilan(save, s) : { n: 0, lots: [] }; save.scrap += scrap; const extra = payout(s, win), carte = butin(s, win), note = tally(s); store(); go('alerte');
      livre(carte, `<h2>${win ? `${BY_ID[a.id].name} est à terre` : 'Le géant tient encore'}</h2><p class="say">${num(b.n)} dégâts${b.rec ? ', votre meilleur combat de la semaine' : ''}.</p>${note.html}<dl>${b.lots.map(t => `<dt>Palier franchi</dt><dd>${t}</dd>`).join('')}<dt>Total de la semaine</dt><dd>${num(save.alerte.dmg)}</dd><dt>Ferraille</dt><dd>+${scrap + note.scrap}</dd>${extra}${save.fps && s.perf ? `<dt>Fluidité</dt><dd>${s.perf}</dd>` : ''}</dl><div class="row"><button class="main big" id="again">Y retourner</button><button data-close>Retour</button></div>`);
      $('#again').onclick = () => { dlg.close(); alerte(); };
    });
  }
  function pull(n, cost, box = 'ligne') {
    if (save.scrap < cost) return; save.scrap -= cost; const got = [...Array(n)].map(() => Gacha.roll(save, rand, box, Season.info(save.season.n).feat)); store();
    const then = () => go('pull'), rank = g => BY_ID[g.id].r * 4 + (BY_ID[g.id].type === 'machine' ? 2 : 0) + (g.isNew ? 1 : 0) + (g.foil ? .5 : 0), best = got.reduce((b, g, i) => (rank(g) > rank(got[b]) ? i : b), 0);
    if (!window.View3D || matchMedia('(prefers-reduced-motion: reduce)').matches || !View3D.ok) return reveal(got, then);
    const c = BY_ID[got[best].id]; (c.type === 'machine' ? View3D.besoin([c]) : Promise.resolve()).then(() => { if (!unbox(got, best, then)) reveal(got, then); });
  }
  // La plus belle carte du tirage sort d'une caisse en 3D ; les autres suivent dans la grille
  function unbox(got, best, then) {
    const g = got[best], c = BY_ID[g.id], tone = ['#c3cfc6', '#6fd0b6', '#ff8a5c', '#ffd84f'][c.r], more = got.length > 1, mac = c.type === 'machine', pleine = Carte.a(c) ? Carte.html(c, { lv: g.level, foil: g.foil }) : '';
    open(`<div class="unbox r${c.r}"><canvas aria-label="Ouverture de la caisse"></canvas>${mac && !pleine ? '' : `<div class="pop${pleine ? mac ? ' k-cote' : ' k-pop' : ''}" hidden>${pleine || face(c, g.level, 'div')}</div>`}<div class="cap" hidden><i>${RARITIES[c.r].name}${g.isNew ? ', nouvelle' : g.salvage ? '' : `, niveau ${g.level}`}${g.foil ? ', brillante' : ''}</i><h2>${c.name}</h2><p>${line(c)}</p>${!g.salvage && Dossiers.DOSSIERS[c.id] && Dossiers.PAGES.includes(g.level) ? '<p class="page">Nouvelle page dans son dossier</p>' : ''}</div><button id="skip">Passer</button></div>`);
    const cap = dlg.querySelector('.cap'), pop = dlg.querySelector('.pop'), btn = $('#skip'); let done = false; Carte.cale(dlg);
    const run = View3D.crate(dlg.querySelector('canvas'), c, tone, (k, n) => { if (k === 'land') Sound.boom(); else if (k === 'charge') Sound.wind(); else if (k === 'cran') Sound.cran(n); else if (k === 'pas' || k === 'pan') Sound.step(1); else if (k === 'open') { Sound.rupture(); if (pop && !mac) pop.hidden = false; } else { done = true; Sound.card(c.r); cap.hidden = false; if (pop) pop.hidden = false; btn.textContent = more ? 'Voir les autres cartes' : 'Continuer'; btn.className = 'main'; } });
    if (!run) return false;
    dlg.onclose = () => { run.stop(); then(); };
    btn.onclick = () => { if (!done) return run.skip(); if (!more) return dlg.close(); run.stop(); reveal(got, then, best); };
    return true;
  }
  function reveal(got, then, first) {
    open(`<div class="head"><h2>${got.length > 1 ? 'Dix caisses' : 'Une caisse'}</h2><button class="main" id="all">Tout ouvrir</button></div><div class="grid reveal">${got.map((g, i) => { const c = BY_ID[g.id]; return `<button class="flip r${c.r}" data-i="${i}" aria-label="Ouvrir la caisse ${i + 1}"><span class="back"></span></button>`; }).join('')}</div>`);
    let left = got.length; const all = $('#all');
    const flip = b => { if (!b || b.dataset.open) return; retourne(b, got[b.dataset.i]); if (!--left) all.textContent = 'Continuer'; };
    dlg.querySelector('.reveal').onclick = e => flip(e.target.closest('.flip'));
    all.onclick = () => { if (!left) return dlg.close(); [...dlg.querySelectorAll('.flip:not([data-open])')].forEach((b, i) => setTimeout(() => flip(b), i * 110)); }; dlg.onclose = then; if (first !== undefined) flip(dlg.querySelectorAll('.flip')[first]);
  }
  function help(then) {
    open(`<h2>Comment jouer</h2><ol><li><b>Déplacez</b> chaque unité en glissant sa carte. Plusieurs doigts, plusieurs unités.</li><li><b>Visez</b> : le tir part seul quand un ennemi est dans la zone colorée. En mode Manuel, tournez la poignée ronde.</li><li><b>Postures</b> : Assaut bat Éclair, Éclair bat Fracas, Fracas bat Garde, Garde bat Assaut. Assaut touche mieux, Éclair esquive, Fracas frappe fort mais lentement, Garde encaisse. Un trait vert signale celle qui a l’avantage sur votre cible. Certaines changent aussi d’arme, donc de zone de tir.</li><li><b>Objectifs</b> : certains combats se gagnent aussi autrement. <b>Zone</b> et <b>convoi</b> : soyez plus nombreux que l’adversaire dans le cercle. <b>Capsules</b> : passez dessus, chacune donne 2 points et répare un peu la coque. Vider la jauge adverse suffit toujours.</li><li><b>Accords d’équipe</b> : certaines compositions donnent un bonus à toute l’équipe. Le Hangar les affiche au-dessus des unités.</li><li><b>Percée</b> : une machine qui perd un quart de sa coque s’ouvre pendant ${Engine.OPEN} secondes, avec des équerres autour d’elle. Remplissez Visée sur elle, puis touchez Percée avant qu’elle ne se referme. C’est gratuit, cela affaiblit la cible et fait vite monter la cadence. Si c’est votre machine qui est exposée, éloignez-la ou passez derrière un obstacle.</li><li><b>Rupture</b> : la grosse attaque, payée en <b>points tactiques</b>. Chaque machine commence avec 2 points et en gagne environ 2 à chaque niveau de cadence, 10 au plus. Touchez le bouton : le combat s’arrête, vous lisez les dégâts et la précision, puis vous engagez jusqu’à trois Soutiens. Visée pleine, elle touche mieux. Le même écran propose les autres manœuvres : une <b>Majeure</b>, plus forte et plus chère, qui perd 20 % si le pilote ne préfère pas l’arme de la machine, ou un <b>réglage</b> qui renforce votre machine sans avoir besoin de cible. La cadence les débloque.</li><li><b>Pilotage</b> : Manuel, Visée auto (la machine s’oriente et appelle son renfort), <b>Semi-auto</b> (vous déplacez et lancez les Percées, l’IA gère postures, Ruptures et renforts) ou Tout auto. Il se règle au hangar et se change en combat. Quand l’IA lance les Ruptures, le bouton Rupture choisit celle qui passe en premier. Le pilote automatique progresse à chaque combat où il sert, et suit la tactique choisie en haut de l’écran.</li><li><b>Renfort</b> : à partir de la cadence 2, appelez une autre machine pendant neuf secondes, jusqu’à trois à tour de rôle. Touchez le bouton pendant sa présence : il vous suit, ou tient la position et porte 15 % plus loin. À partir de la cadence ${ESC_NEED}, il apporte sa compétence : réparation, énergie, protection, brouillage… Le Soutien a la sienne aussi, quand vous l’engagez.</li><li><b>Défense</b> : visé par une Rupture, vous pouvez engager vos Soutiens pour réduire les dégâts et la précision. Gardez un point ou deux pour cela. En Tout auto, la machine s’en charge.</li><li><b>Appuis</b> : vos dégâts font monter la cadence de l’équipe, qui débloque un appel par carte et renforce le don des pilotes.</li><li>Une machine détruite retire son <b>coût</b> à votre jauge, puis revient. La première jauge vide perd.</li><li><b>Grade</b> : chaque combat est noté de D à S. Une victoire rapporte de l’expérience de grade, d’autant plus que la note est bonne. À partir du grade ${Grade.SAFE + 1}, une défaite peut vous faire redescendre. À partir du grade ${Grade.DUEL}, on n’est promu qu’en Ligue. La campagne est notée mais ne compte pas pour le grade.</li></ol><button class="main big" data-close>${then ? 'Au combat' : 'Fermer'}</button>${then ? '' : ' <button id="tuto">Tutoriel jouable</button>'}`); if (!then) $('#tuto').onclick = tuto;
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
    Tuto.run(ok => { const first = ok && !save.tuto; if (first) { save.tuto = true; save.jetons += 10; } store(); go('home'); open(ok ? `<h2>Vous connaissez l’essentiel</h2><p>${first ? 'Vous gagnez 10 jetons. ' : ''}La campagne est le meilleur endroit pour continuer. Les règles complètes restent dans « Comment jouer ».</p><div class="row"><button class="main big" id="camp1">Campagne</button><button data-close>Fermer</button></div>` : '<h2>Tutoriel interrompu</h2><p>Vous pouvez le reprendre depuis « Comment jouer ».</p><button class="main big" data-close>Fermer</button>'); if (ok) $('#camp1').onclick = () => { dlg.close(); go('camp'); }; });
  }
  // Choix du terrain avant une sortie : au sol ou dans le vide
  function field() {
    const fit = t => save.deck.filter(d => BY_ID[d[0]].terrain === t).length, opt = (k, name, text) => `<button data-f="${k}" ${save.sol === k ? 'aria-current="true"' : ''}><strong>${name}</strong><small>${text}</small></button>`;
    open(`<div class="head"><h2>Où partir ?</h2><button data-close>Fermer</button></div><p>Une machine hors de son terrain est plus lente et moins précise.</p><div class="lieu">${MAPS.map(m => opt(m.theme, m.name, `${TERRAINS[m.terrain]} : ${fit(m.terrain)} de vos machines sur 3 adaptée${fit(m.terrain) > 1 ? 's' : ''}. ${LIEUX[m.theme].text}`)).join('')}${opt('', 'Au hasard', 'Un terrain tiré au sort')}</div>`);
    dlg.querySelector('.lieu').onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; save.sol = b.dataset.f; store(); dlg.close(); sortie(); };
  }
  function sortie() {
    const seed = Math.floor(rand() * 2 ** 32), r = Engine.rng(seed), style = Object.keys(STYLES)[Math.floor(r() * 6)], foe = Engine.enemyDeck(save.rank, r, style), aid = Engine.enemyAids(save.rank, r, foe), lv = Object.fromEntries([...foe.flat(), ...aid.flat(2)].filter(Boolean).map(id => [id, 1 + Math.floor(save.rank / 3)]));
    const foeSup = save.rank < 3 ? [] : SUPPORTS.filter(c => c.r <= save.rank / 3).sort(() => r() - .5).slice(0, save.rank < 6 ? 1 : 2).map(c => c.id);
    Battle.start({ decks: [save.deck.map(s => [...s]), foe], levels: [{ ...save.owned }, lv], map: pickMap(r), seed, ...(save.games % 2 ? (g => ({ goal: g, gauge: g === 'ravit' ? undefined : [2600, 2600], title: `${GOALS[g]} · ${STYLES[style].name}` }))(['zone', 'convoi', 'ravit'][Math.floor(r() * 3)]) : { title: `${STYLES[style].name} · ${STYLES[style].dit}` }), style, fps: save.fps, pilot: lvl(), ctrl: [...save.ctrl], pref: [...save.pref], skill: [Engine.autoSkill(lvl()), .1 + save.rank * .09], supports: [[...save.support], foeSup], aids: [save.aid.map(s => [...s]), aid] }, end);
  }
  function end(s) {
    const win = s.over === 0, scrap = win ? 200 + save.rank * 15 : 90; save.scrap += scrap; const extra = payout(s, win), note = tally(s, 'sortie');
    const carte = butin(s, win); store(); go('home');
    livre(carte, `<h2>${win ? 'Le câble tient' : s.over < 0 ? 'Égalité' : 'Repli général'}</h2>${note.html}<dl><dt>Ferraille</dt><dd>+${scrap + note.scrap}</dd>${extra}${save.fps && s.perf ? `<dt>Fluidité</dt><dd>${s.perf}</dd>` : ''}</dl><div class="row"><button class="main big" id="again">Rejouer</button><button data-close>Retour</button></div>`);
    $('#again').onclick = () => { dlg.close(); sortie(); };
  }
  let here = 'home', attendu = false;
  addEventListener('view3d', () => { if (!dlg.open && !document.body.classList.contains('fighting')) go(here); });
  function go(n) { quitte(); Musique.va('menu'); here = n; scr.className = 's-' + n; scr.onclick = null; document.querySelectorAll('[data-go]').forEach(b => (b.dataset.go === n ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'))); SCREENS[n](); scr.scrollTop = 0; scr.style.animation = 'none'; void scr.offsetWidth; scr.style.animation = ''; }
  $('#bar').onclick = e => { const b = e.target.closest('[data-go]'); if (b) { Sound.tap(); go(b.dataset.go); } };
  // Changement de saison : au lancement et au retour dans le jeu
  function season() { const q = Season.roll(save, new Date()); store(); if (q) open(`<h2>Fin de la saison ${q.old + 1}</h2><p class="say">Vous terminez ${q.c.name}.</p><dl><dt>Jetons</dt><dd>+${q.c.jet}</dd>${q.c.bon2 ? '<dt>Bon</dt><dd>Prototype au choix</dd>' : ''}${q.c.bon3 ? '<dt>Bon</dt><dd>Relique au choix</dd>' : ''}</dl><p>La saison « ${Season.info(save.season.n).name} » commence. Vous gardez 40 % de vos points.</p><button class="main big" data-close>Continuer</button>`); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !dlg.open && !document.body.classList.contains('fighting')) { season(); if (!dlg.open && here !== 'cards' && here !== 'pull') go(here); } });
  store(); go('home'); season(); if (window.View3D) go('home');
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
