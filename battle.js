'use strict';
// Terrain, commandes tactiles et tableau de bord du combat.
const Battle = (() => {
  const $ = id => document.getElementById(id), COL = ['#f0b429', '#b8477f'], CTRL = ['Manuel', 'Visée auto', 'Tout auto', 'Semi-auto'], ORDER = [1, 3, 0, 2], GRAB = 58;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let s, cv, g, k = 1, sel = 0, touches = new Map(), parts = [], shake = 0, gel = 0, paused = false, guide = null, raf = 0, prev = 0, acc = 0, done, note = null, H = [], SUP = [], v3 = null, cine = 0, perf = null;
  const handle = u => ({ x: u.tx + Math.cos(u.ta) * GRAB / Math.min(1, k * 1.1), y: u.ty + Math.sin(u.ta) * GRAB / Math.min(1, k * 1.1) });
  const inView = (x, y, h = 0) => v3.project(x, y, h);
  const mine = () => s.units.filter(u => u.team === 0);
  let tour = 0, bruit = 0;
  // Rumeur du lieu : sur l'écran de chargement s'il y en a un, puis quelques secondes au bas du terrain
  const attend = map => { $('attente').querySelector('q').textContent = Dossiers.rumeur(MAPS[map || 0].theme); $('attente').hidden = false; };
  function rumeur() { const b = $('rumeur'), q = $('attente').querySelector('q'); clearTimeout(bruit); b.hidden = !!(s.drill || s.essai || guide); if (b.hidden) return; const l = s.lieu && LIEUX[s.lieu], t = q.textContent || Dossiers.rumeur(s.map.theme); b.innerHTML = l ? `<b>${l.name}</b> ${l.text}<i></i>` : '<i></i>'; b.lastChild.textContent = t; q.textContent = ''; bruit = setTimeout(() => { b.hidden = true; }, 6000); }
  function start(opts, onEnd, essai) {
    // Premier lancement : les machines finissent d'arriver, le combat part juste après
    if (!window.View3D) { attend(opts.map); addEventListener('view3d', () => { $('attente').hidden = true; start(opts, onEnd); }, { once: true }); return; }
    const l = [opts.decks, opts.aids || []].flat(9).map(id => BY_ID[id]).filter(c => c?.type === 'machine');
    if (!essai && !View3D.pret(l)) { const n = ++tour; attend(opts.map); View3D.besoin(l).then(() => { if (n === tour) { $('attente').hidden = true; start(opts, onEnd, true); } }); return; } View3D.besoin(l);
    bande = []; clip = null; vus = 0; s = Engine.create({ human: true, lieu: true, ...opts }); mine().forEach((u, i) => { u.ctrl = opts.ctrl?.[i] ?? 1; u.pref = opts.pref?.[i] ?? -1; }); done = onEnd; parts = []; touches.clear(); sel = 0; Duel.close(); note = { t: 2.5, text: opts.title || s.map.name + ' · ' + TERRAINS[s.map.terrain] }; paused = false; shake = acc = cine = gel = 0; finCoupe(); perf = { n: 0, t: 0, frames: 0, time: 0, low: Infinity, worst: 0, during: '', rup: '', until: 0 }; prev = 0;
    $('battle').hidden = false; document.body.classList.add('fighting'); Musique.va('combat'); Radio.debut(s, !!opts.guide || !!opts.drill, opts.mot); cv = $('field'); g = cv.getContext('2d'); 
    if (!View3D.start($('gl'), s, Engine)) { s = null; $('battle').hidden = true; document.body.classList.remove('fighting'); const d = $('dlg'); d.innerHTML = '<h2>Affichage 3D indisponible</h2><p>Ce navigateur n’a pas pu ouvrir la vue du combat. Fermez les autres onglets, puis rechargez la page.</p><button class="main big">Fermer</button>'; d.onclose = null; d.querySelector('button').onclick = () => d.close(); d.showModal(); return; }
    v3 = View3D; v3.handle = handle; build(); $('fps').hidden = opts.fps === false; $('fps').textContent = '… FPS'; resize(); v3.warm(); guide?.stop(); guide = opts.guide || null; guide?.start(s); rumeur(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  }
  function stop() { cancelAnimationFrame(raf); Radio.tait(); Musique.va('menu'); s = null; finCoupe(); Duel.close(); guide?.stop(); guide = null; v3?.stop(); $('battle').hidden = true; document.body.classList.remove('fighting'); }
  function resize() {
    if (!s) return; const b = cv.getBoundingClientRect(), d = Math.min(v3.best === 1 ? 1.25 : 1.5, devicePixelRatio || 1); cv.width = b.width * d; cv.height = b.height * d;
    cv._d = d; k = v3.resize(b.width, b.height);
  }
  function build() {
    $('hud').innerHTML = `<div class="g me"><b>Vous</b><i><u></u></i><span></span></div><time></time><div class="g foe"><span></span><i><u></u></i><b>Adverse</b></div><button id="tac" hidden><small>Tactique</small><b></b></button><button id="pause">Pause</button>`;
    if (s.essai) { $('hud').classList.add('essai'); $('pause').insertAdjacentHTML('beforebegin', '<output id="mesure"></output><button id="encore">Recommencer</button>'); $('encore').onclick = () => { if (s && s.over === null) { s.over = 1; s.quit = 'encore'; } }; } else $('hud').classList.remove('essai');
    $('tac').onclick = () => { s.tactic = (s.tactic + 1) % 3; Sound.tap(); note = { t: 1.4, text: 'Tactique : ' + Engine.TACTICS[s.tactic], team: 0 }; };
    $('pause').onclick = () => pause();
    $('units').innerHTML = mine().map((u, i) => `<article data-u="${i}" class="r${u.m.r}"><button class="pic" aria-label="Sélectionner ${u.m.name}">${Art.card(u.m)}<strong>${u.m.name}</strong><small></small></button>
      <div class="gauges"><label>Coque<i><u class="hp"></u></i></label><label>Visée<i><u class="lk"></u></i></label><label>Points<i class="pip"><u class="en"></u><s style="left:${u.m.ops[0].tp * 10}%"></s></i></label></div>
      <div class="st" role="group" aria-label="Posture">${Engine.STANCES.map((n, j) => `<button data-st="${j}">${n}</button>`).join('')}</div>
      <button class="ct"></button><div class="act"><button class="sa">Percée</button><button class="go">${u.m.rupture}</button><button class="tr"></button>${u.m.cap ? `<button class="cp" aria-label="Capacité : ${u.m.cap.name}"><b>${u.m.cap.name}</b><small></small></button>` : ''}</div><em></em></article>`).join('') + (s.sup[0].length ? `<aside aria-label="Appuis">${s.sup[0].map((q, i) => `<button data-sup="${i}"><strong>${q.c.name}</strong><small></small></button>`).join('')}</aside>` : '');
    $('units').classList.toggle('sup', !!s.sup[0].length); { const o = s.obj, b = $('but'); b.hidden = !o; b.innerHTML = o ? `<b>${{ zone: 'Tenez la zone', convoi: 'Escortez le convoi', ravit: 'Ramassez les capsules' }[o.k]}</b><i><u></u></i>${o.k === 'convoi' ? '' : '<i class="foe"><u></u></i>'}<small></small>` : ''; }
    SUP = [...$('units').querySelectorAll('[data-sup]')]; SUP.forEach((b, i) => (b.onclick = () => Engine.support(s, 0, i)));
    H = mine().map((u, i) => {
      const a = $('units').children[i], q = c => a.querySelector(c);
      q('.pic').onclick = () => { sel = i; Sound.tap(); };
      a.querySelectorAll('[data-st]').forEach(b => (b.onclick = () => { sel = i; if (Engine.setStance(u, +b.dataset.st)) Sound.tap(); }));
      q('.ct').onclick = () => { u.ctrl = ORDER[u.ctrl]; u.tx = u.x; u.ty = u.y; Sound.tap(); };
      // Le gros bouton vient de changer sous le doigt : on ignore l'appui
      const sur = f => () => { sel = i; if (performance.now() - H[i].change > 260) f(); };
      q('.sa').onclick = sur(() => Engine.strike(s, u));
      q('.tr').onclick = sur(() => { if (u.tro && !u.tro.dead) { if (Engine.orderAid(s, u)) Sound.tap(); } else Engine.callAid(s, u); });
      q('.go').onclick = sur(() => { if (u.ctrl > 1) { u.pref = nextPref(u.m, u.pref); Sound.tap(); } else if (Duel.attack(s, u)) { touches.clear(); Sound.tap(); } });
      if (u.m.cap) q('.cp').onclick = () => { sel = i; if (Engine.useCap(s, u)) Sound.card(2); };
      return { cp: q('.cp'), a, change: 0, hp: q('.hp'), lk: q('.lk'), en: q('.en'), ct: q('.ct'), wp: q('.pic small'), go: q('.go'), sa: q('.sa'), tr: q('.tr'), act: q('.act'), em: q('em'), st: a.querySelectorAll('[data-st]') };
    });
  }
  // Pilotages 2 et 3 : l'IA lance les manœuvres, le joueur choisit seulement laquelle passe en premier
  const prefName = (m, p) => m.ops[p]?.label || 'libre', nextPref = (m, p) => (p + 1 < m.ops.length ? p + 1 : -1);
  // Rupture adverse en préparation : qui vise cette machine avec assez de points, et dans combien de temps le coup peut partir
  const SEUIL = .75, danger = u => { let r = null; if (!u.dead) for (const q of s.units) if (q.team !== u.team && !q.dead && !q.wind && q.lockOn === u && q.lock > .3 && Engine.canOp(s, q, 0) && !(s.drill && q.team)) { const t = Math.max(0, (SEUIL - q.lock) / Math.max(.05, q.vite || .24)); if (!r || t < r.t) r = { q, t }; } return r; };
  // Vitesse de visée réelle de chaque adversaire, lissée
  function vitesses(dt) { if (dt > 0) for (const q of s.units) { const v = (q.lock - (q.lk0 ?? q.lock)) / dt; q.lk0 = q.lock; if (v > 0) q.vite = (q.vite || .24) * .9 + Math.min(1, v) * .1; } }
  // Manœuvre proposée d'abord : la première utilisable
  const first = u => u.m.ops.findIndex((_, i) => Engine.canOp(s, u, i));
  const set = (el, p, v) => { if (el['_' + p] !== v) { el['_' + p] = v; if (p === 'w') el.style.transform = `scaleX(${v})`; else if (p === 'text') el.textContent = v; else if (p === 'dis') el.disabled = v; else el.className = v; } };
  function hud() {
    const h = $('hud'), us = h.querySelectorAll('u'), sp = h.querySelectorAll('span'), left = Math.max(0, Math.ceil(s.time - s.t));
    if (s.essai) { const d = mine()[0].deal || 0, m = s.releve ||= []; if (!m.length || s.t - m.at(-1)[0] >= .5) { m.push([s.t, d]); if (m.length > 21) m.shift(); } const [t0, d0] = m[0]; set($('mesure'), 'text', `${mine()[0].m.name} : ${Math.round(d)} dégâts, ${Math.round((d - d0) / Math.max(1, s.t - t0))} par seconde`); }
    s.gauge.forEach((v, i) => { set(us[i], 'w', v / s.max[i]); set(sp[i], 'text', s.goal === 'hold' && i ? 'Tenez' : String(v)); });
    if (s.obj) { const o = s.obj, b = $('but'), us = b.querySelectorAll('u'); us.forEach((q, i) => set(q, 'w', Math.min(1, o.p[i] / o.need).toFixed(3))); set(b.querySelector('small'), 'text', o.k === 'ravit' ? `${o.p[0]} contre ${o.p[1]}, il en faut ${o.need}` : o.who === 0 ? 'Vous avancez' : o.who === 1 ? (o.k === 'convoi' ? 'Repoussé' : 'L’adversaire avance') : o.who === 2 ? 'Disputé : il faut être plus nombreux' : 'Personne : placez une machine dans le cercle'); }
    if (s.goal === 'boss') set(us[1], 'w', (s.units[3].hp / s.units[3].maxhp).toFixed(3));
    SUP.forEach((b, i) => { const q = s.sup[0][i], can = Engine.canSupport(s, 0, i); if (b.disabled === can) b.disabled = !can; set(b.lastChild, 'text', q.used ? 'Utilisé' : s.lvl[0] < q.c.need ? `Cadence ${s.lvl[0]} sur ${q.c.need}` : can ? 'Appeler' : 'Pas encore utile'); });
    set(h.querySelector('time'), 'text', `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
    const auto = mine().some(u => u.ctrl > 1); if ($('tac').hidden === auto) $('tac').hidden = !auto; set($('tac').lastChild, 'text', Engine.TACTICS[s.tactic]);
    mine().forEach((u, i) => {
      const e = H[i], f = first(u), can = f >= 0, cible = u.lockOn && !u.lockOn.dead && u.lockOn.open > 0 ? u.lockOn : null;
      set(e.hp, 'w', (u.hp / u.maxhp).toFixed(3)); set(e.lk, 'w', u.lock.toFixed(2)); set(e.en, 'w', (u.tp / Engine.TP_MAX).toFixed(2)); set(e.ct, 'text', CTRL[u.ctrl]); set(e.wp, 'text', u.w.name);
      e.st.forEach((b, j) => { set(b, 'dis', !u.m.modes[j]); set(b, 'cls', (j === u.stance ? 'on' : '') + (u.target && u.m.modes[j] && Engine.affinity(j, u.target.stance) > 1 ? ' adv' : '')); });
      set(e.a, 'cls', `r${u.m.r}${sel === i ? ' sel' : ''}${u.dead ? ' dead' : ''}${e.mal ? ' menace' : ''}`); if (e.go.disabled === (can || u.ctrl > 1)) e.go.disabled = !(can || u.ctrl > 1);
      const o = u.m.ops[Math.max(0, f)], sa = Engine.canStrike(u), here = u.tro && !u.tro.dead, tr = here || Engine.canAid(s, u), ready = u.tros.filter(a => a.cd <= 0).length, mal = danger(u);
      const ia = u.ctrl > 1; set(e.go, 'cls', ia ? 'go pref' : f === 0 ? `go pret${u.lock > .95 ? ' plein' : ''}` : 'go'); set(e.go, 'text', ia ? `Priorité : ${prefName(u.m, u.pref)}` : o.name);
      if (e.cp) { const ok = Engine.canCap(s, u), c = u.m.cap; set(e.cp, 'cls', `cp${ok ? ' ok' : ''}${u.capD > 0 ? ' en' : ''}`); if (e.cp.getAttribute('aria-disabled') !== String(!ok)) e.cp.setAttribute('aria-disabled', !ok); set(e.cp.lastChild, 'text', u.capD > 0 ? `Encore ${Math.ceil(u.capD)}\u00a0s` : u.capT > 0 ? `${Math.ceil(u.capT)}\u00a0s` : u.tp < c.tp || ok ? (c.tp ? `${c.tp} point${c.tp > 1 ? 's' : ''}` : 'Gratuit') : 'Trop loin'); }
      if (e.sa.disabled === sa) e.sa.disabled = !sa;
      if (e.tr.disabled === tr) e.tr.disabled = !tr; set(e.tr, 'cls', here ? 'tr ici' : 'tr'); set(e.tr, 'text', !u.tro ? 'Sans renfort' : here ? `${u.tro.post ? 'Tient' : 'Suit'} · ${Math.ceil(u.tro.left)}\u00a0s` : !ready ? `Renfort ${Math.ceil(Math.min(...u.tros.map(a => a.cd)))}\u00a0s` : s.lvl[0] < (u.don === 'meute' ? 1 : 2) ? 'Cadence 2' : ready > 1 ? `Renfort ×\u00a0${ready}` : 'Renfort');
      const vise = u.open > 0 && s.units.some(q => q.team && !q.dead && q.lockOn === u && q.lock > .1), manque = Math.ceil(u.m.ops[0].tp - u.tp);
      // Un seul gros bouton : la meilleure action du moment. Les autres restent à côté, en petit, quand elles servent
      const gros = u.ctrl > 1 ? (sa ? 'sa' : 'go') : sa ? 'sa' : f >= 0 ? 'go' : tr && !here ? 'tr' : 'go'; if (e.gros !== gros) { if (e.vif) e.change = performance.now(); e.gros = gros; e.act.className = 'act a-' + gros; } e.vif = gros === 'sa' || (gros === 'tr' ? tr : can);
      if (e.mal !== !!mal) { e.mal = !!mal; e.a.classList.toggle('menace', e.mal); }
      set(e.em, 'cls', vise || mal ? 'alerte' : ''); set(e.em, 'text', u.dead ? `Retour dans ${Math.ceil(u.dead)} s` : u.wind ? 'Rupture en cours' : mal ? `Rupture adverse${mal.t >= 1 ? ` dans ${Math.ceil(mal.t)}\u00a0s` : ' imminente'} : écartez-vous` : vise ? 'Exposée et visée : éloignez-vous ou cachez-vous' : sa ? `Percée possible encore ${Math.ceil(cible.open)}\u00a0s` : cible ? 'Cible ouverte : remplissez la visée' : u.lock < .3 ? `${u.p.don.name} : ${u.p.don.aide.charAt(0).toLowerCase()}${u.p.don.aide.slice(1)}` : manque > 0 ? `Rupture : encore ${manque} point${manque > 1 ? 's' : ''}` : u.lock > .95 ? 'Visée pleine : lancez la Rupture' : 'Rupture prête, plus précise visée pleine');
    });
  }
  // --- Ralenti de fin : les dernières secondes sont gardées en permanence, la meilleure action du joueur est mise de côté ---
  const N = 9; let bande = [], clip = null, vus = 0;
  const acteurs = e => [...e.units, ...e.aids];
  function photo(e) {
    const l = acteurs(e), p = new Float32Array(l.length * N + 2); l.forEach((u, i) => p.set([u.x, u.y, u.a, u.dead, u.hp, u.wind || 0, u.tx, u.ty, u.ta], i * N)); if (e.obj) { p[l.length * N] = e.obj.x; p[l.length * N + 1] = e.obj.y; }
    bande.push({ p, f: [] }); if (bande.length > 170) bande.shift(); if (clip && clip.ap > 0) { clip.l.push(bande.at(-1)); clip.ap--; } range(e);
  }
  // Événements pas encore rangés : ceux du moteur et ceux lancés du doigt entre deux pas
  function range(e) {
    const f = e.fx.slice(vus); vus = e.fx.length; if (!f.length || !bande.length) return; bande.at(-1).f.push(...f);
    let best = null, val = 0; const mort = f.filter(q => q.k === 'boom' && q.u && q.u.team === 0);
    for (const q of f) { if (q.k === 'wind') q.u.manoeuvre = q.op.name; if ((q.k === 'rupture' || q.k === 'percee') && q.dmg && q.u.team === 0 && e.units.includes(q.u) && q.dmg > val) { best = q; val = q.dmg; } }
    const m = mort.find(q => e.units.includes(q.u)); if (!best && m) { best = m; val = 60; } if (best) { val += mort.length * 260; if (!clip || val >= clip.val) { const q = mort.find(w => w.e === best.e); clip = { val, u: best.u, e: best.e, k: best.k, dmg: best.dmg, mort: !!q, nom: best.k === 'rupture' ? best.u.manoeuvre : best.k === 'percee' ? 'Percée' : 'Coup décisif', av: Math.min(bande.length - 1, best.k === 'rupture' ? Math.round((Engine.WIND + .25) / Engine.DT) : 34), l: null, ap: 40 }; clip.l = bande.slice(-clip.av - 1); } }
  }
  // Fin gagnée : pose de victoire avant le ralenti ; un doigt suffit pour passer
  function salut(r, suite) {
    const l = r.units.filter(u => !u.team && !u.dead).sort((a, b) => (b.deal || 0) - (a.deal || 0)), D = 1.7; if (!l.length) return setTimeout(suite, 900); let t = 0, last = 0, id = 0, fini = false;
    const b = $('film'), stop = () => { if (fini) return; fini = true; cancelAnimationFrame(id); b.hidden = true; b.onclick = null; document.body.classList.remove('cinema'); v3.film = false; v3.fete = null; suite(); };
    b.innerHTML = `<div><small>Victoire</small><b>${l[0].m.name}</b><span>${l[0].p.name}</span></div><em>Touchez pour passer</em>`; b.hidden = false; b.onclick = stop; document.body.classList.add('cinema'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); v3.salue(l[0], D);
    const pas = now => { id = requestAnimationFrame(pas); const dt = last ? Math.min(.1, (now - last) / 1000) : 0; last = now; v3.render(-1, dt, 0, true); if ((t += dt) >= D) stop(); }; id = requestAnimationFrame(pas);
  }
  // Rejoue la séquence au ralenti : l'attaquant d'abord, la cible à l'impact ; un doigt suffit pour passer
  function film(e, fin) {
    const c = clip, l = acteurs(e), avant = l.map(u => [u.x, u.y, u.a, u.dead, u.hp, u.wind, u.tx, u.ty, u.ta]), but = e.obj && [e.obj.x, e.obj.y], b = $('film'), total = c.av + 42; let t = 0, der = -1, last = 0, id = 0;
    const met = (u, q) => { [u.x, u.y, u.a, u.dead, u.hp, u.wind, u.tx, u.ty, u.ta] = q; };
    const stop = () => { cancelAnimationFrame(id); b.hidden = true; b.onclick = null; document.body.classList.remove('cinema'); v3.film = false; l.forEach((u, i) => met(u, avant[i])); if (but) [e.obj.x, e.obj.y] = but; fin(); };
    const pose = x => { const i = Math.min(c.l.length - 1, Math.floor(x)), A = c.l[i].p, B = c.l[Math.min(c.l.length - 1, i + 1)].p, q = Math.min(1, x - i); l.forEach((u, j) => { const o = j * N, v = Array.from(A.subarray(o, o + N)); if (!A[o + 3] && !B[o + 3] && Math.hypot(B[o] - A[o], B[o + 1] - A[o + 1]) < 60) { v[0] += (B[o] - A[o]) * q; v[1] += (B[o + 1] - A[o + 1]) * q; v[2] += Math.atan2(Math.sin(B[o + 2] - A[o + 2]), Math.cos(B[o + 2] - A[o + 2])) * q; } met(u, v); }); if (but) { const o = l.length * N; e.obj.x = A[o]; e.obj.y = A[o + 1]; } };
    b.innerHTML = `<div><small>Votre meilleure action</small><b>${c.nom}</b><span>${c.u.m.name}, ${c.u.p.name}${c.dmg ? ` · ${c.dmg} dégâts` : ''}${c.mort ? ` · ${c.e.m.name} détruite` : ''}</span></div><em>Touchez pour passer</em>`; b.hidden = false; b.onclick = stop; document.body.classList.add('cinema');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); pose(0); v3.rejoue(c.u, c.e, total * Engine.DT + 1);
    const pas = now => {
      id = requestAnimationFrame(pas); const dt = last ? Math.min(.1, (now - last) / 1000) * .5 : 0; last = now; t += dt / Engine.DT; pose(t);
      for (let i = der + 1; i <= Math.min(t, c.l.length - 1); i++) { der = i; for (const f of c.l[i].f) { v3.event(f); if (f.k === 'shot') Sound.shot(f.w); else if (f.k === 'rupture') Sound.rupture(f.u.w.id); else if (f.k === 'boom') Sound.boom(); else if (f.k === 'wind' || f.k === 'percee') Sound.wind(); } if (i === c.av) v3.impact(c.e, c.u); }
      v3.render(-1, dt, 0, true); if (t >= total) stop();
    };
    id = requestAnimationFrame(pas); return stop;
  }
  function pause() {
    if (!s || paused || s.over !== null) return; paused = true; const d = $('dlg');
    d.innerHTML = '<h2>Pause</h2><p>Glissez une carte pour déplacer l’unité, tournez sa poignée pour l’orienter.</p><div class="row"><button class="main" value="1">Reprendre</button><button value="2">' + (s.essai ? 'Quitter l’entraînement' : 'Abandonner') + '</button></div>';
    d.onclose = null; const [a, b] = d.querySelectorAll('button'); const resume = () => { paused = false; prev = 0; };
    a.onclick = () => d.close(); b.onclick = () => { d.onclose = null; d.close(); s.over = 1; s.quit = true; paused = false; };
    d.onclose = resume; d.showModal();
  }
  // --- Tactile : chaque doigt pilote une unité ---
  const pt = e => { const b = cv.getBoundingClientRect(); return v3.pick(e.clientX - b.left, e.clientY - b.top); };
  function down(e) {
    if (!s || paused || cine > 0 || Duel.on) return; const p = pt(e), box = cv.getBoundingClientRect(), far = (x, y, h) => { const q = inView(x, y, h); return Math.hypot(e.clientX - box.left - q.x, e.clientY - box.top - q.y) / k; }, rad = Math.max(40, 30 / k), us = mine().filter(u => !u.dead); let best = null;
    for (const u of us) {
      const h = handle(u), a = Math.hypot(p.x - h.x, p.y - h.y), body = Math.min(far(u.x, u.y, 0), far(u.x, u.y, 40)), tile = Math.hypot(p.x - u.tx, p.y - u.ty), b = Math.min(tile, body), ref = body < tile ? u : { x: u.tx, y: u.ty };
      if (u.ctrl === 0 && a < rad * .8 && (!best || a < best.d)) best = { u, d: a, mode: 'turn' };
      if (b < rad && (!best || b < best.d)) best = { u, d: b, mode: 'move', dx: ref.x - p.x, dy: ref.y - p.y };
    }
    if (!best) { const u = mine()[sel]; if (u.dead) return; best = { u, mode: 'move' }; }
    if (best.u.ctrl === 2) best.u.ctrl = 1;
    sel = best.u.i; touches.set(e.pointerId, best); cv.setPointerCapture(e.pointerId); move(e);
  }
  function move(e) {
    const t = touches.get(e.pointerId); if (!t || !s || cine > 0 || Duel.on) return; const p = pt(e), u = t.u; if (t.mode === 'move') { p.x += t.dx || 0; p.y += t.dy || 0; } if (u.dead) { touches.delete(e.pointerId); return; }
    if (t.mode === 'turn') u.ta = Math.atan2(p.y - u.ty, p.x - u.tx);
    else { u.tx = Math.max(26, Math.min(Engine.W - 26, p.x)); u.ty = Math.max(26, Math.min(Engine.H - 26, p.y)); for (const o of s.obs) { const d = Math.hypot(u.tx - o.x, u.ty - o.y) || 1, m = o.r + 26; if (d < m) { u.tx = o.x + (u.tx - o.x) / d * m; u.ty = o.y + (u.ty - o.y) / d * m; } } }
  }
  // Bandeau de Rupture : le pilote, sa réplique et ses Soutiens, le temps de la charge
  // Machine d'as menée par son pilote : le portrait prend toute la hauteur
  const duo = u => !!SIGNE[u.m.id] && u.m.duo === u.p.id;
  let coupeT = 0; const finCoupe = () => { coupeT = 0; $('coupe').hidden = true; };
  function coupe(f) {
    const c = $('coupe'), p = f.u.p; coupeT = 1.6; c.className = (f.u.team ? 'foe' : 'me') + (duo(f.u) ? ' grand' : ''); const aide = (l, t) => (l.length ? `<span class="aide">${l.map(q => Art.card(q)).join('')}<small>${t} ${l.map(prenom).join(', ')}</small></span>` : '');
    c.innerHTML = `<figure>${Art.card(p)}</figure><div><small>${p.name}</small><q>${CRIS[p.id][f.op.x > 1 ? 1 : 0]}</q><b>${f.op.name}</b></div>${aide(f.off, 'avec')}${aide(f.def, 'défense :')}`; c.hidden = false; Sound.cri();
  }
  const up = e => touches.delete(e.pointerId);
  function fx() {
    range(s); vus = 0;
    for (const f of s.fx) {
      Radio.dit(f); v3.event(f); if (f.k === 'wind' && !calm.matches) { v3.focus(f.u, f.e, duo(f.u) ? (f.u.team ? -1 : 1) : 0); cine = 1.7; touches.clear(); }
      if (f.k === 'shot') { Sound.shot(f.w); if (f.hit && f.crit) Sound.tole(.6); if (f.hit) parts.push({ x: f.ex, y: f.ey - 30, text: f.crit ? f.dmg + ' !' : f.dmg, big: f.crit || f.aff > 1, t: .7, d: .7 }); else if (f.dodge) parts.push({ x: f.ex, y: f.ey - 30, text: 'Esquive', t: .6, d: .6 }); }
      else if (f.k === 'wind') { Sound.wind(); if (f.u.team) Sound.alarme(); Musique.baisse(3); perf.rup = f.op.name; perf.until = performance.now() + 4000; coupe(f); }
      else if (f.k === 'rupture') { Sound.rupture(f.u.w.id); shake = 11; gel = .1; if (SIGNE[f.u.m.id] && !calm.matches) { gel = 1.15; cine = 1.4; v3.impact(f.e, f.u); if (v3.cine) Object.assign(v3.cine, { t: .4, d: 1.8 }); } parts.push({ x: f.e.x, y: f.e.y - 44, text: f.dmg || 'Manqué', big: 2, t: 1.2, d: 1.2 }); }
      else if (f.k === 'percee') { Sound.wind(); if (f.dmg) Sound.tole(); shake = 5; parts.push({ x: f.e.x, y: f.e.y - 40, text: f.dmg || 'Manqué', big: 1, t: 1, d: 1 }); }
      else if (f.k === 'aid') { Sound.card(f.u.m.r); note = { t: 1.4, text: `Renfort : ${f.u.m.name}` + (f.u.esc ? ` · ${f.u.esc.name}` : ''), team: f.u.team }; }
      else if (f.k === 'open') { if (f.u.team) Sound.tap(); parts.push({ x: f.u.x, y: f.u.y - 60, text: f.u.team ? 'Ouverte !' : 'Exposée !', big: 1, t: 1.3, d: 1.3 }); }
      else if (f.k === 'boost') { Sound.card(1); parts.push({ x: f.u.x, y: f.u.y - 50, text: f.op.name, big: 1, t: 1.2, d: 1.2 }); }
      else if (f.k === 'esc') parts.push({ esc: f.u, x: f.u.x, y: f.u.y - 78 - 34 * parts.filter(p => p.esc === f.u).length, text: f.text, big: 1, t: 1.4, d: 1.4 });
      else if (f.k === 'don') { if (!f.u.team) Sound.tap(); if (f.fort) parts.push({ x: f.u.x, y: f.u.y - 60, text: f.u.p.don.name, big: 1, t: 1.1, d: 1.1 }); }
      else if (f.k === 'coup') { Sound.tole(.8); shake = Math.max(shake, 5); parts.push({ x: f.e.x, y: f.e.y - 40, text: f.dmg, big: 1, t: 1, d: 1 }); }
      else if (f.k === 'cap') { Sound.card(1); parts.push({ x: f.u.x, y: f.u.y - 62, text: f.c.name, big: 1, t: 1.2, d: 1.2 }); if (f.c.k === 'secousse' || f.c.k === 'onde') { shake = 12; Sound.boom(); } }
      else if (f.k === 'chute') { Sound.boom(); shake = 10; } else if (f.k === 'trait') Sound.wind(); else if (f.k === 'echo') { Sound.boom(); shake = 8; parts.push({ x: f.e.x, y: f.e.y - 62, text: 'Écho', big: 1, t: 1, d: 1 }); } else if (f.k === 'sortie') { Sound.boom(); shake = 10; } else if (f.k === 'dard') Sound.shot('rivet'); else if (f.k === 'tourelle') Sound.shot('rivet');
      else if (f.k === 'eclat') parts.push({ x: f.e.x, y: f.e.y - 30, text: f.dmg, t: .6, d: .6 });
      else if (f.k === 'mine') Sound.boom(); else if (f.k === 'souffle') { Sound.boom(); shake = 16; parts.push({ x: f.x, y: f.y - 70, text: 'Revenant', big: 2, t: 1.3, d: 1.3 }); }
      else if (f.k === 'epave') { Sound.card(f.u.team ? 0 : 1); parts.push({ x: f.x, y: f.y - 40, text: f.text || 'Récupération', big: 1, t: 1.2, d: 1.2 }); }
      else if (f.k === 'evade') parts.push({ x: f.e.x, y: f.e.y - 40, text: 'Esquivé', big: 2, t: 1.2, d: 1.2 });
      else if (f.k === 'boom') { Sound.boom(); shake = 14; gel = Math.max(gel, .14); note = { t: 1.6, text: `${f.e.m.name} détruite · −${f.e.cost}`, team: f.u.team }; }
      else if (f.k === 'ravit') { Sound.card(f.u.team ? 0 : 1); parts.push({ x: f.x, y: f.y - 40, text: f.u.team ? 'Capsule perdue' : '+2 points, coque réparée', big: 1, t: 1.3, d: 1.3 }); }
      else if (f.k === 'lieu') { note = { t: 1.6, text: f.text }; Sound.step(1); }
      else if (f.k === 'craque') { if (!f.u.team) note = { t: 1.4, text: `La glace craque sous ${f.u.m.name}` }; Sound.step(1); }
      else if (f.k === 'support') { Sound.card(f.c.r + 1); note = { t: 1.8, text: f.c.name, team: f.team }; }
      else if (f.k === 'strike') { shake = 7; parts.push({ x: f.e.x, y: f.e.y - 40, text: f.dmg, big: 1, t: 1, d: 1 }); }
      else if (f.k === 'level' && f.team === 0) note = { t: f.got.length ? 2.2 : 1.4, text: `Cadence ${f.lvl}` + (f.got.length ? ` · don renforcé : ${f.got.map(u => prenom(u.p)).join(', ')}` : ' : 2 points pour toute l’équipe'), team: 0 };
    }
    s.fx.length = 0; Musique.tension(Math.max(...s.lvl) >= 3 || s.gauge.some((v, i) => v < s.max[i] * .5) || s.time - s.t < 60 ? 1 : 0);
  }
  // Le moteur avance par pas de 1/30 s : on affiche une position intermédiaire à chaque image,
  // sinon tout saccade. Les vraies positions sont remises juste après le dessin.
  function glide() {
    const q = Math.min(1, acc / Engine.DT), all = [...s.units, ...s.aids], real = all.map(u => [u, u.x, u.y, u.a]);
    for (const u of all) if (u.lx !== undefined && !u.dead && Math.hypot(u.x - u.lx, u.y - u.ly) < 60) { const da = Math.atan2(Math.sin(u.a - u.la), Math.cos(u.a - u.la)); u.x = u.lx + (u.x - u.lx) * q; u.y = u.ly + (u.y - u.ly) * q; u.a = u.la + da * q; }
    return real;
  }
  // Fluidité réelle, mesurée par tranche d'une seconde (hors pause)
  const scale = () => v3.pr.toFixed(2).replace(/\.?0+$/, '').replace('.', ',');
  function measure(ms) {
    if (paused || ms <= 0) return; if (perf.time && ms > perf.worst) { perf.worst = ms; perf.during = performance.now() < perf.until ? perf.rup : ''; } perf.n++; perf.t += ms; perf.sec = Math.max(perf.sec || 0, ms); if (ms > 34) perf.jerk = (perf.jerk || 0) + 1; if (perf.t < 1000) return;
    const f = perf.n * 1000 / perf.t; perf.frames += perf.n; perf.time += perf.t; perf.low = Math.min(perf.low, f); perf.n = perf.t = 0; const top = Math.round(perf.sec); perf.sec = 0;
    $('fps').textContent = `${Math.round(f)} FPS · pire image ${top} ms · 3D ×${scale()}`;
  }
  const report = () => perf.time ? `${Math.round(perf.frames * 1000 / perf.time)} FPS en moyenne, ${Math.round(perf.low)} au plus bas | définition 3D ×${scale()} | ${perf.jerk || 0} à-coups | pire image ${Math.round(perf.worst)} ms${perf.during ? ` (${perf.during})` : ''}` : '';
  function loop(now) {
    if (!s) return; raf = requestAnimationFrame(loop); if (!prev) prev = now; measure(now - prev); const dt = Math.min(.1, (now - prev) / 1000); prev = now;
    if (!paused) {
      cine = Math.max(0, cine - dt); if (coupeT && (coupeT -= dt) <= 0) finCoupe(); if (gel > 0 && !calm.matches) gel -= dt; else if (!Duel.on) acc += dt; while (acc >= Engine.DT) { for (const l of [s.units, s.aids]) for (const u of l) { u.lx = u.x; u.ly = u.y; u.la = u.a; } Engine.step(s); photo(s); acc -= Engine.DT; }
      guide?.tick(s); vitesses(gel > 0 || Duel.on ? 0 : dt); if (s.duel?.wait && !Duel.on) touches.clear(); Duel.tick(s); fx(); if (!cine) parts = parts.filter(p => (p.t -= dt) > 0); shake = Math.max(0, shake - dt * 30); if (note && (note.t -= dt) <= 0) note = null;
    }
    const real = glide(); draw(dt); real.forEach(([u, x, y, a]) => { u.x = x; u.y = y; u.a = a; }); hud();
    if (s.over !== null && !paused) { const r = s; r.perf = report(); Radio.tait(); Musique.va(null); if (!r.drill && !r.quit) Sound.fin(r.over === 0); cancelAnimationFrame(raf); s = null; finCoupe(); Duel.close(); guide?.stop(); guide = null; const fini = () => { v3.stop(); $('battle').hidden = true; document.body.classList.remove('fighting'); done(r); }; const suite = () => { if (clip && !r.drill && !r.essai && !calm.matches) film(r, fini); else fini(); }; if (r.over === 0 && !r.drill && !r.essai && !r.quit && !calm.matches) salut(r, suite); else setTimeout(suite, r.essai ? 60 : 900); }
  }
  // Machine ouverte : quatre équerres, verte à prendre, rouge à protéger
  function mark(u, x, y, r) {
    g.strokeStyle = Art.INK; for (const w of [7, 4]) { g.lineWidth = w; g.beginPath(); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(x + a * r, y + b * r * .5); g.lineTo(x + a * r, y + b * r); g.lineTo(x + a * r * .5, y + b * r); } g.stroke(); g.strokeStyle = u.team ? '#7fe0a8' : '#ff8a70'; }
  }
  // Avantage de posture sur chaque adversaire, pour la machine choisie : chevrons verts vers le haut, rouges vers le bas
  function atout(e, x, y) {
    const u = mine()[sel]; if (!u || u.dead || e.dead) return; const v = Engine.affinity(u.stance, e.stance); if (v === 1) return; const up = v > 1 ? -1 : 1;
    for (const [w, c] of [[9, Art.INK], [5, v > 1 ? '#7fe0a8' : '#ff8a70']]) { g.lineWidth = w; g.strokeStyle = c; g.lineCap = 'round'; g.beginPath(); for (const d of [0, 9]) { g.moveTo(x - 11, y + d - up * 4); g.lineTo(x, y + d + up * 4); g.lineTo(x + 11, y + d - up * 4); } g.stroke(); } g.lineCap = 'butt';
  }
  // Panneau d'alerte au-dessus d'une machine visée : triangle, et secondes avant que le coup puisse partir
  function alerte(u, x, y) {
    const m = danger(u); if (!m) return; const t = m.t >= 1 ? Math.ceil(m.t) + '\u00a0s' : '!', w = 62, bat = calm.matches ? 1 : .75 + .25 * Math.sin(performance.now() / (m.t < 1 ? 60 : 130));
    g.globalAlpha = bat; g.fillStyle = Art.INK; g.fillRect(x - w / 2 - 3, y - 17, w + 6, 34); g.fillStyle = '#ff6a4d'; g.fillRect(x - w / 2, y - 14, w, 28); g.fillStyle = Art.INK; g.beginPath(); g.moveTo(x - 25, y + 9); g.lineTo(x - 14, y - 10); g.lineTo(x - 3, y + 9); g.fill(); g.font = '800 18px system-ui'; g.textAlign = 'left'; g.fillText(t, x + 1, y + 7); g.textAlign = 'center'; g.globalAlpha = 1;
  }
  // Dons des pilotes : ce qui est actif, en un mot, et repères au sol (mines, épaves, rayon du Rempart, charge en cours)
  // Équipements : ce qui est actif, en un mot
  const etatEq = u => ({ plaque: () => u.eqC && 'plaque en place', double: () => u.bouc > 0 && `blindage ${Math.ceil(u.bouc)}`, graisse: () => u.eqT > 0 && 'glisse', surpresseur: () => u.eqC > .4 && `chaleur ${Math.round(u.eqC * 100)}\u00a0%`, turbine: () => u.eqC > .6 && 'insaisissable', volet: () => u.open > 0 && 'vite, un obstacle', oeil: () => u.lockOn && u.lockOn !== u.target && 'vise à travers', reserve: () => !u.sauf && u.hp < u.maxhp * .4 && 'réserve prête' }[u.eq]?.());
  const etatDon = u => ({ affut: () => Engine.pret(u, 'affut') && 'à l’affût', embuscade: () => (u.donT > 0 ? 'embuscade' : Engine.pret(u, 'embuscade') && 'cachée'), volte: () => u.donC > 0 && 'volte-face', epaule: () => u.donT <= 0 && 'épaule prête', rempart: () => u.donC > 0 && 'rempart', tapis: () => u.tp >= 8 && 'tapis prêt', dos: () => u.target && Engine.dosTourne(u, u.target) > 1.9 && 'dans le dos', cable: () => u.donC > 0 && 'câble tendu', livraison: () => u.donT <= 0 && 'livraison prête', ricochet: () => u.mur && 'ricochet', acharne: () => u.donC > 1 && u.donE === u.target && `acharnée ×\u00a0${u.donC}`, repos: () => u.donC > 3.5 && u.hp < u.maxhp && 'se répare', elan: () => u.donC > .7 && 'élan', abordage: () => u.target && Math.hypot(u.target.x - u.x, u.target.y - u.y) < Engine.BORD && 'abordage', sauve: () => u.donT <= 0 && 'veille', alarme: () => u.hp < u.maxhp * .6 && 'alarme', dette: () => u.tp < u.m.ops[0].tp && Engine.canOp(s, u, 0) && 'à crédit',
    adosse: () => u.donC && 'adossé', depart: () => u.donC < Engine.DEPART && `plein gaz ${Math.ceil(Engine.DEPART - u.donC)}\u00a0s`, solitaire: () => u.donC && 'seule en lice', coussin: () => u.tp >= 5 && 'bas de laine', croise: () => u.donC && 'feux croisés', venge: () => u.donT > 0 && `vengeance ${Math.ceil(u.donT)}\u00a0s`, horizon: () => u.target && Math.hypot(u.target.x - u.x, u.target.y - u.y) > 260 && 'bonne distance', cameleon: () => u.target && Engine.affinity(u.stance, u.target.stance) > 1 && 'avantage', vases: () => u.donE && 'partage', contre: () => u.donC && 'Rupture gratuite', maree: () => (u.donC ? 'marée haute' : 'marée basse'), dernier: () => u.donC && (u.donC === 1 ? 'dernier carré' : 'tient bon') }[u.don]?.() || (u.cache > 0 && 'invisible') || (u.uni && 'unisson') || (u.brouille && 'brouillée') || (u.marque && 'désignée') || (u.tu && 'bâillonnée') || (s.units.some(a => a.don === 'contrat' && a.donE === u && !a.dead) && 'mise à prix'));
  function rond(x, y, r, c, w, q = 1, tirets) {
    g.beginPath(); for (let i = 0, n = Math.ceil(36 * q); i <= n; i++) { const a = -1.57 + 6.283 * q * i / n, p = inView(x + Math.cos(a) * r, y + Math.sin(a) * r, 2); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); } if (tirets) g.setLineDash([8, 8]); g.strokeStyle = Art.INK; g.lineWidth = w + 3; if (!tirets) g.stroke(); g.strokeStyle = c; g.lineWidth = w; g.stroke(); g.setLineDash([]);
  }
  function auSol() {
    for (const q of s.sol) {
      if (q.k === 'feu' || q.k === 'tourelle' || q.k === 'caisse' || q.k === 'mur' || q.k === 'debris' || q.k === 'caisson' || q.k === 'buisson') continue; if (q.k === 'nuage' || q.k === 'dock') { rond(q.x, q.y, q.r, q.k === 'dock' ? '#8dffb0' : q.team ? '#ee8fbd' : COL[0], 3, Math.min(1, q.t / (q.k === 'dock' ? 12 : 9))); continue; } if (q.k === 'boulet') { for (const y of [40, 180, 320, 460, 600]) if (y > q.y) rond(q.x, y, q.r, '#ff6a4d', 3, 1, true); continue; } if (q.k === 'piege' || q.k === 'obus') { const c = q.team ? '#ee8fbd' : COL[0]; rond(q.x, q.y, q.r, q.k === 'obus' ? '#ff6a4d' : c, q.k === 'obus' ? 5 : 3, 1, q.k === 'piege'); if (q.k === 'obus') rond(q.x, q.y, Math.max(6, q.r * (1 - q.t / (q.d || 1.6))), '#ffd23f', 3); continue; }
      if (q.k === 'chantier') { rond(q.x, q.y, Engine.ABRI, q.team ? '#ee8fbd' : COL[0], 4); continue; } if (q.k === 'blesse' && q.team) continue;
      const p = inView(q.x, q.y, 2), c = q.k === 'blesse' ? '#8dffb0' : q.k === 'epave' ? '#ffd23f' : q.team ? '#ee8fbd' : COL[0]; if (q.k === 'epave' && q.t < 3 && !calm.matches && q.t * 5 % 1 < .4) continue; rond(q.x, q.y, q.k === 'mine' ? 17 : 26, c, 3);
      g.fillStyle = c; g.strokeStyle = Art.INK; g.lineWidth = 3; g.beginPath(); if (q.k === 'mine') { const r = 6 * k + 2; g.moveTo(p.x, p.y - r); g.lineTo(p.x + r, p.y); g.lineTo(p.x, p.y + r); g.lineTo(p.x - r, p.y); } else { const r = 7 * k + 3; g.rect(p.x - r, p.y - r * .35, r * 2, r * .7); g.rect(p.x - r * .35, p.y - r, r * .7, r * 2); } g.closePath(); g.stroke(); g.fill();
    }
    if (s.lieu === 'glace') for (const u of s.units) if (!u.dead && u.gel > 2) rond(u.x, u.y, 46, u.gel > Engine.AVIS ? '#ff6a4d' : '#bfe8ff', u.gel > Engine.AVIS ? 5 : 3, Math.min(1, u.gel / Engine.POIDS));
    for (const u of s.units) if (!u.dead) { const ray = !u.team && u.i === sel && { brouille: Engine.BROUILLE, sauve: Engine.SAUVE, abordage: Engine.BORD }[u.don]; if (ray) rond(u.x, u.y, ray, COL[0], 2, 1, true); if (u.don === 'rempart') rond(u.x, u.y, Engine.GARDE, u.team ? '#ee8fbd' : COL[0], u.donC > 0 ? 4 : 2, 1, true); const m = Engine.CHARGE[u.don]; if (m && u.donC > .1 && !(u.don === 'embuscade' && u.donT > 0)) rond(u.x, u.y, 40, '#ffd23f', 3, Math.min(1, u.donC / m)); }
  }
  // Calque 2D posé sur la vue 3D : coques, postures, visée et chiffres
  function draw(dt) {
    v3.render(sel, paused ? 0 : dt, calm.matches ? 0 : shake, !paused); const d = cv._d; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.textAlign = 'center'; g.lineJoin = 'round';
    if (!cine) auSol();
    if (!cine) for (const u of s.units) {
      if (u.dead) continue; const p = inView(u.x, u.y, 0), w = Math.max(46, 62 * k), y = p.y + 34 * k;
      g.fillStyle = Art.INK; g.fillRect(p.x - w / 2 - 1.5, y, w + 3, 9); g.fillStyle = u.team ? '#ee8fbd' : COL[0]; g.fillRect(p.x - w / 2, y + 1.5, w * u.hp / u.maxhp, 6);
      g.font = '700 14px system-ui'; g.strokeStyle = Art.INK; g.lineWidth = 4; if (u.open > 0) { const q = inView(u.x, u.y, 34); mark(u, q.x, q.y, 54 * k); g.lineWidth = 4; g.strokeStyle = Art.INK; } g.fillStyle = '#fff'; const st = [u.sonne > 0 && 'assommée', u.capD > 0 && u.m.cap.name.toLowerCase(), u.nuit > 0 && 'dans le noir', u.scan > 0 && 'repérée', u.du > 0 && `à payer ${Math.ceil(u.du)} s`, etatDon(u), etatEq(u), u.open > 0 && (u.team ? 'ouverte' : 'exposée'), u.bstT > 0 && BOOSTS[u.bst].label, u.brkT > 0 && u.brk[2], Engine.on(s, u.team, 'shield') && 'blindée', Engine.on(s, u.team, 'slow') && 'ralentie', Engine.on(s, u.team, 'smoke') && 'aveuglée'].filter(Boolean), tx = Engine.STANCES[u.stance] + (st.length ? ' · ' + st.join(', ') : ''); g.strokeText(tx, p.x, y + 24); g.fillText(tx, p.x, y + 24);
      if (u.lock > .02 && u.lockOn && !u.lockOn.dead) { const q = inView(u.lockOn.x, u.lockOn.y, 34); g.beginPath(); g.arc(q.x, q.y, (40 + u.team * 8) * k, -1.57, -1.57 + 6.283 * u.lock); g.strokeStyle = Art.INK; g.lineWidth = 7; g.stroke(); g.strokeStyle = u.lock >= 1 ? '#fff' : u.team ? '#ee8fbd' : COL[0]; g.lineWidth = 4; g.stroke(); }
      if (u.wind && u.windOn) { const a = inView(u.x, u.y, 30), b = inView(u.windOn.x, u.windOn.y, 30); g.strokeStyle = u.team ? '#ee8fbd' : COL[0]; g.lineWidth = 3 + 6 * (1 - u.wind / Engine.WIND); g.setLineDash([14, 9]); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.setLineDash([]); }
    }
    if (!cine) for (const u of s.units) if (!u.dead) { const p = inView(u.x, u.y, 112 * (u.taille || 1)); if (u.team) atout(u, p.x, p.y - 8); else alerte(u, p.x, p.y - 26); }
    if (!cine) for (const a of s.aids) if (!a.dead) { const p = inView(a.x, a.y, 0); g.font = '700 14px system-ui'; g.strokeStyle = Art.INK; g.lineWidth = 4; g.fillStyle = a.team ? '#ee8fbd' : COL[0]; const t = a.post ? 'Renfort, tient' : 'Renfort'; g.strokeText(t, p.x, p.y + 38 * k); g.fillText(t, p.x, p.y + 38 * k); }
    if (!cine) for (const p of parts) { const a = p.t / p.d, q = inView(p.x, p.y + 30, 80); g.globalAlpha = Math.min(1, a * 1.6); g.fillStyle = '#fff'; g.strokeStyle = Art.INK; g.lineWidth = 5; g.font = `800 ${p.big === 2 ? 34 : p.big ? 23 : 17}px system-ui`; const y = q.y - 28 * (1 - a); g.strokeText(p.text, q.x, y); g.fillText(p.text, q.x, y); g.globalAlpha = 1; }
    if (note) { const W = cv.width / d; g.font = '800 24px system-ui'; const w = g.measureText(note.text).width + 40; g.fillStyle = Art.INK; g.fillRect((W - w) / 2, 10, w, 42); g.fillStyle = note.team === undefined ? '#f7f1e0' : note.team ? '#ee8fbd' : COL[0]; g.fillText(note.text, W / 2, 39); }
  }
  const f = $('field'); f.addEventListener('pointerdown', down); f.addEventListener('pointermove', move); f.addEventListener('pointerup', up); f.addEventListener('pointercancel', up);
  addEventListener('resize', resize); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  return { start, stop, CTRL, ORDER, prefName, nextPref, get state() { return s; } };
})();
