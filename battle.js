'use strict';
// Terrain, commandes tactiles et tableau de bord du combat.
const Battle = (() => {
  const $ = id => document.getElementById(id), COL = ['#f0b429', '#b8477f'], CTRL = ['Manuel', 'Visée auto', 'Tout auto', 'Semi-auto'], ORDER = [1, 3, 0, 2], GRAB = 58;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let s, cv, g, k = 1, ox = 0, oy = 0, sel = 0, touches = new Map(), parts = [], shake = 0, gel = 0, paused = false, guide = null, raf = 0, prev = 0, acc = 0, done, note = null, H = [], SUP = [], v3 = null, cine = 0, perf = null;
  const handle = u => ({ x: u.tx + Math.cos(u.ta) * GRAB / Math.min(1, k * 1.1), y: u.ty + Math.sin(u.ta) * GRAB / Math.min(1, k * 1.1) });
  const inView = (x, y, h = 0) => v3 ? v3.project(x, y, h) : { x: ox + x * k, y: oy + y * k };
  const mine = () => s.units.filter(u => u.team === 0);
  function start(opts, onEnd) {
    s = Engine.create({ human: true, ...opts }); mine().forEach((u, i) => { u.ctrl = opts.ctrl?.[i] ?? 1; u.pref = opts.pref?.[i] ?? -1; }); done = onEnd; parts = []; touches.clear(); sel = 0; Duel.close(); note = { t: 2.5, text: opts.title || s.map.name + ' · ' + TERRAINS[s.map.terrain] }; paused = false; shake = acc = cine = gel = 0; finCoupe(); perf = { n: 0, t: 0, frames: 0, time: 0, low: Infinity, worst: 0, during: '', rup: '', until: 0 }; prev = 0;
    $('battle').hidden = false; document.body.classList.add('fighting'); cv = $('field'); g = cv.getContext('2d'); build(); v3 = opts.view !== '2d' && window.View3D && View3D.start($('gl'), s, Engine) ? View3D : null; if (v3) v3.handle = handle; $('gl').hidden = !v3; $('fps').hidden = opts.fps === false; $('fps').textContent = '… FPS'; resize(); if (v3) v3.warm(); guide?.stop(); guide = opts.guide || null; guide?.start(s); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  }
  function stop() { cancelAnimationFrame(raf); s = null; finCoupe(); Duel.close(); guide?.stop(); guide = null; if (v3) v3.stop(); $('battle').hidden = true; document.body.classList.remove('fighting'); }
  function resize() {
    if (!s) return; const b = cv.getBoundingClientRect(), d = Math.min(v3 ? (v3.best === 1 ? 1.25 : 1.5) : 2, devicePixelRatio || 1); cv.width = b.width * d; cv.height = b.height * d;
    k = Math.min(b.width / Engine.W, b.height / Engine.H); ox = (b.width - Engine.W * k) / 2; oy = (b.height - Engine.H * k) / 2; cv._d = d; if (v3) k = v3.resize(b.width, b.height);
  }
  function build() {
    $('hud').innerHTML = `<div class="g me"><b>Vous</b><i><u></u></i><span></span></div><time></time><div class="g foe"><span></span><i><u></u></i><b>Adverse</b></div><button id="tac" hidden><small>Tactique</small><b></b></button><button id="pause">Pause</button>`;
    $('tac').onclick = () => { s.tactic = (s.tactic + 1) % 3; Sound.tap(); note = { t: 1.4, text: 'Tactique : ' + Engine.TACTICS[s.tactic], team: 0 }; };
    $('pause').onclick = () => pause();
    $('units').innerHTML = mine().map((u, i) => `<article data-u="${i}" class="r${u.m.r}"><button class="pic" aria-label="Sélectionner ${u.m.name}">${Art.card(u.m)}<strong>${u.m.name}</strong><small></small></button>
      <div class="gauges"><label>Coque<i><u class="hp"></u></i></label><label>Visée<i><u class="lk"></u></i></label><label>Points<i class="pip"><u class="en"></u><s style="left:${u.m.ops[0].tp * 10}%"></s></i></label></div>
      <div class="st" role="group" aria-label="Posture">${Engine.STANCES.map((n, j) => `<button data-st="${j}">${n}</button>`).join('')}</div>
      <button class="ct"></button><div class="act"><button class="sa">Percée</button><button class="go">${u.m.rupture}</button><button class="tr"></button></div><em></em></article>`).join('') + (s.sup[0].length ? `<aside aria-label="Appuis">${s.sup[0].map((q, i) => `<button data-sup="${i}"><strong>${q.c.name}</strong><small></small></button>`).join('')}</aside>` : '');
    $('units').classList.toggle('sup', !!s.sup[0].length);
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
      return { a, change: 0, hp: q('.hp'), lk: q('.lk'), en: q('.en'), ct: q('.ct'), wp: q('.pic small'), go: q('.go'), sa: q('.sa'), tr: q('.tr'), act: q('.act'), em: q('em'), st: a.querySelectorAll('[data-st]') };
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
    s.gauge.forEach((v, i) => { set(us[i], 'w', v / s.max[i]); set(sp[i], 'text', s.goal === 'hold' && i ? 'Tenez' : String(v)); });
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
      if (e.sa.disabled === sa) e.sa.disabled = !sa;
      if (e.tr.disabled === tr) e.tr.disabled = !tr; set(e.tr, 'cls', here ? 'tr ici' : 'tr'); set(e.tr, 'text', !u.tro ? 'Sans renfort' : here ? `${u.tro.post ? 'Tient' : 'Suit'} · ${Math.ceil(u.tro.left)}\u00a0s` : !ready ? `Renfort ${Math.ceil(Math.min(...u.tros.map(a => a.cd)))}\u00a0s` : s.lvl[0] < 2 ? 'Cadence 2' : ready > 1 ? `Renfort ×\u00a0${ready}` : 'Renfort');
      const vise = u.open > 0 && s.units.some(q => q.team && !q.dead && q.lockOn === u && q.lock > .1), manque = Math.ceil(u.m.ops[0].tp - u.tp);
      // Un seul gros bouton : la meilleure action du moment. Les autres restent à côté, en petit, quand elles servent
      const gros = u.ctrl > 1 ? (sa ? 'sa' : 'go') : sa ? 'sa' : f >= 0 ? 'go' : tr && !here ? 'tr' : 'go'; if (e.gros !== gros) { if (e.vif) e.change = performance.now(); e.gros = gros; e.act.className = 'act a-' + gros; } e.vif = gros === 'sa' || (gros === 'tr' ? tr : can);
      if (e.mal !== !!mal) { e.mal = !!mal; e.a.classList.toggle('menace', e.mal); }
      set(e.em, 'cls', vise || mal ? 'alerte' : ''); set(e.em, 'text', u.dead ? `Retour dans ${Math.ceil(u.dead)} s` : u.wind ? 'Rupture en cours' : mal ? `Rupture adverse${mal.t >= 1 ? ` dans ${Math.ceil(mal.t)}\u00a0s` : ' imminente'} : écartez-vous` : vise ? 'Exposée et visée : éloignez-vous ou cachez-vous' : sa ? `Percée possible encore ${Math.ceil(cible.open)}\u00a0s` : cible ? 'Cible ouverte : remplissez la visée' : u.lock < .3 ? 'Gardez une cible dans la zone' : manque > 0 ? `Rupture : encore ${manque} point${manque > 1 ? 's' : ''}` : u.lock > .95 ? 'Visée pleine : lancez la Rupture' : 'Rupture prête, plus précise visée pleine');
    });
  }
  function pause() {
    if (!s || paused || s.over !== null) return; paused = true; const d = $('dlg');
    d.innerHTML = '<h2>Pause</h2><p>Glissez une carte pour déplacer l’unité, tournez sa poignée pour l’orienter.</p><div class="row"><button class="main" value="1">Reprendre</button><button value="2">Abandonner</button></div>';
    d.onclose = null; const [a, b] = d.querySelectorAll('button'); const resume = () => { paused = false; prev = 0; };
    a.onclick = () => d.close(); b.onclick = () => { d.onclose = null; d.close(); s.over = 1; paused = false; };
    d.onclose = resume; d.showModal();
  }
  // --- Tactile : chaque doigt pilote une unité ---
  const pt = e => { const b = cv.getBoundingClientRect(); if (v3) return v3.pick(e.clientX - b.left, e.clientY - b.top); return { x: (e.clientX - b.left - ox) / k, y: (e.clientY - b.top - oy) / k }; };
  function down(e) {
    if (!s || paused || cine > 0 || Duel.on) return; const p = pt(e), box = cv.getBoundingClientRect(), far = (x, y, h) => { const q = inView(x, y, h); return Math.hypot(e.clientX - box.left - q.x, e.clientY - box.top - q.y) / k; }, rad = Math.max(40, 30 / k), us = mine().filter(u => !u.dead); let best = null;
    for (const u of us) {
      const h = handle(u), a = Math.hypot(p.x - h.x, p.y - h.y), body = v3 ? Math.min(far(u.x, u.y, 0), far(u.x, u.y, 40)) : Math.hypot(p.x - u.x, p.y - u.y), tile = Math.hypot(p.x - u.tx, p.y - u.ty), b = Math.min(tile, body), ref = body < tile ? u : { x: u.tx, y: u.ty };
      if (u.ctrl === 0 && a < rad * .8 && (!best || a < best.d)) best = { u, d: a, mode: 'turn' };
      if (b < rad && (!best || b < best.d)) best = { u, d: b, mode: 'move', dx: v3 ? ref.x - p.x : 0, dy: v3 ? ref.y - p.y : 0 };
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
  let coupeT = 0; const finCoupe = () => { coupeT = 0; $('coupe').hidden = true; };
  function coupe(f) {
    const c = $('coupe'), p = f.u.p; coupeT = 1.6; c.className = f.u.team ? 'foe' : 'me'; const aide = (l, t) => (l.length ? `<span class="aide">${l.map(q => Art.card(q)).join('')}<small>${t} ${l.map(prenom).join(', ')}</small></span>` : '');
    c.innerHTML = `<figure>${Art.card(p)}</figure><div><small>${p.name}</small><q>${CRIS[p.id][f.op.x > 1 ? 1 : 0]}</q><b>${f.op.name}</b></div>${aide(f.off, 'avec')}${aide(f.def, 'défense :')}`; c.hidden = false; Sound.cri();
  }
  const up = e => touches.delete(e.pointerId);
  function fx() {
    for (const f of s.fx) {
      if (v3) { v3.event(f); if (f.k === 'wind' && !calm.matches) { v3.focus(f.u, f.e); cine = 1.7; touches.clear(); } }
      if (f.k === 'shot') { Sound.shot(f.w); parts.push({ k: 'line', x: f.x, y: f.y, ex: f.ex, ey: f.ey, w: f.w, hit: f.hit, t: .16, d: .16 }); if (f.hit) parts.push({ k: 'num', x: f.ex, y: f.ey - 30, text: f.crit ? f.dmg + ' !' : f.dmg, big: f.crit || f.aff > 1, t: .7, d: .7 }); else if (f.dodge) parts.push({ k: 'num', x: f.ex, y: f.ey - 30, text: 'Esquive', t: .6, d: .6 }); }
      else if (f.k === 'wind') { Sound.wind(); perf.rup = f.op.name; perf.until = performance.now() + 4000; coupe(f); }
      else if (f.k === 'rupture') { Sound.rupture(f.u.w.id); shake = 11; gel = .1; parts.push({ k: 'beam', x: f.u.x, y: f.u.y, ex: f.e.x, ey: f.e.y, team: f.u.team, t: .5, d: .5 }, { k: 'num', x: f.e.x, y: f.e.y - 44, text: f.dmg || 'Manqué', big: 2, t: 1.2, d: 1.2 }); }
      else if (f.k === 'percee') { Sound.wind(); shake = 5; parts.push({ k: 'beam', x: f.u.x, y: f.u.y, ex: f.e.x, ey: f.e.y, team: f.u.team, t: .28, d: .28 }, { k: 'num', x: f.e.x, y: f.e.y - 40, text: f.dmg || 'Manqué', big: 1, t: 1, d: 1 }); }
      else if (f.k === 'aid') { Sound.card(f.u.m.r); note = { t: 1.4, text: `Renfort : ${f.u.m.name}` + (f.u.esc ? ` · ${f.u.esc.name}` : ''), team: f.u.team }; }
      else if (f.k === 'open') { if (f.u.team) Sound.tap(); parts.push({ k: 'num', x: f.u.x, y: f.u.y - 60, text: f.u.team ? 'Ouverte !' : 'Exposée !', big: 1, t: 1.3, d: 1.3 }); }
      else if (f.k === 'boost') { Sound.card(1); parts.push({ k: 'num', x: f.u.x, y: f.u.y - 50, text: f.op.name, big: 1, t: 1.2, d: 1.2 }); }
      else if (f.k === 'esc') parts.push({ k: 'num', esc: f.u, x: f.u.x, y: f.u.y - 78 - 34 * parts.filter(p => p.esc === f.u).length, text: f.text, big: 1, t: 1.4, d: 1.4 });
      else if (f.k === 'evade') parts.push({ k: 'num', x: f.e.x, y: f.e.y - 40, text: 'Esquivé', big: 2, t: 1.2, d: 1.2 });
      else if (f.k === 'boom') { Sound.boom(); shake = 14; gel = Math.max(gel, .14); parts.push({ k: 'ring', x: f.x, y: f.y, t: .7, d: .7 }); note = { t: 1.6, text: `${f.e.m.name} détruite · −${f.e.cost}`, team: f.u.team }; }
      else if (f.k === 'support') { Sound.card(f.c.r + 1); note = { t: 1.8, text: f.c.name, team: f.team }; }
      else if (f.k === 'strike') { shake = 7; parts.push({ k: 'ring', x: f.e.x, y: f.e.y, t: .5, d: .5 }, { k: 'num', x: f.e.x, y: f.e.y - 40, text: f.dmg, big: 1, t: 1, d: 1 }); }
      else if (f.k === 'level' && f.team === 0) note = { t: f.got.length ? 2.2 : 1.4, text: `Cadence ${f.lvl}` + (f.got.length ? ` · talent : ${f.got.map(u => prenom(u.p)).join(', ')}` : ' : 2 points pour toute l’équipe'), team: 0 };
    }
    s.fx.length = 0;
  }
  // Le moteur avance par pas de 1/30 s : on affiche une position intermédiaire à chaque image,
  // sinon tout saccade. Les vraies positions sont remises juste après le dessin.
  function glide() {
    const q = Math.min(1, acc / Engine.DT), all = [...s.units, ...s.aids], real = all.map(u => [u, u.x, u.y, u.a]);
    for (const u of all) if (u.lx !== undefined && !u.dead && Math.hypot(u.x - u.lx, u.y - u.ly) < 60) { const da = Math.atan2(Math.sin(u.a - u.la), Math.cos(u.a - u.la)); u.x = u.lx + (u.x - u.lx) * q; u.y = u.ly + (u.y - u.ly) * q; u.a = u.la + da * q; }
    return real;
  }
  // Fluidité réelle, mesurée par tranche d'une seconde (hors pause)
  const scale = () => (v3 ? v3.pr : cv._d).toFixed(2).replace(/\.?0+$/, '').replace('.', ',');
  function measure(ms) {
    if (paused || ms <= 0) return; if (perf.time && ms > perf.worst) { perf.worst = ms; perf.during = performance.now() < perf.until ? perf.rup : ''; } perf.n++; perf.t += ms; perf.sec = Math.max(perf.sec || 0, ms); if (ms > 34) perf.jerk = (perf.jerk || 0) + 1; if (perf.t < 1000) return;
    const f = perf.n * 1000 / perf.t; perf.frames += perf.n; perf.time += perf.t; perf.low = Math.min(perf.low, f); perf.n = perf.t = 0; const top = Math.round(perf.sec); perf.sec = 0;
    $('fps').textContent = `${Math.round(f)} FPS · pire image ${top} ms · ${v3 ? '3D' : '2D'} ×${scale()}`;
  }
  const report = () => perf.time ? `${Math.round(perf.frames * 1000 / perf.time)} FPS en moyenne, ${Math.round(perf.low)} au plus bas | définition ${v3 ? '3D' : '2D'} ×${scale()} | ${perf.jerk || 0} à-coups | pire image ${Math.round(perf.worst)} ms${perf.during ? ` (${perf.during})` : ''}` : '';
  function loop(now) {
    if (!s) return; raf = requestAnimationFrame(loop); if (!prev) prev = now; measure(now - prev); const dt = Math.min(.1, (now - prev) / 1000); prev = now;
    if (!paused) {
      cine = Math.max(0, cine - dt); if (coupeT && (coupeT -= dt) <= 0) finCoupe(); if (gel > 0 && !calm.matches) gel -= dt; else if (!Duel.on) acc += dt; while (acc >= Engine.DT) { for (const l of [s.units, s.aids]) for (const u of l) { u.lx = u.x; u.ly = u.y; u.la = u.a; } Engine.step(s); acc -= Engine.DT; }
      guide?.tick(s); vitesses(gel > 0 || Duel.on ? 0 : dt); if (s.duel?.wait && !Duel.on) touches.clear(); Duel.tick(s); fx(); if (!cine) parts = parts.filter(p => (p.t -= dt) > 0); shake = Math.max(0, shake - dt * 30); if (note && (note.t -= dt) <= 0) note = null;
    }
    const real = glide(); if (v3) draw3(dt); else draw(); real.forEach(([u, x, y, a]) => { u.x = x; u.y = y; u.a = a; }); hud();
    if (s.over !== null && !paused) { const r = s; r.perf = report(); cancelAnimationFrame(raf); s = null; finCoupe(); Duel.close(); guide?.stop(); guide = null; setTimeout(() => { if (v3) v3.stop(); $('battle').hidden = true; document.body.classList.remove('fighting'); done(r); }, 900); }
  }
  function zone(u, color, a) {
    const r = Engine.reach(u); g.save(); g.translate(u.x, u.y); g.rotate(u.a); g.globalAlpha = a; g.fillStyle = color; g.beginPath();
    if (u.w.shape === 'lane') g.rect(0, -u.w.width, r, u.w.width * 2); else { g.moveTo(0, 0); g.arc(0, 0, r, -u.w.half, u.w.half); g.closePath(); }
    g.fill(); g.globalAlpha = Math.min(1, a * 3); g.strokeStyle = color; g.lineWidth = 1.5; g.stroke(); g.restore();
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
  // Calque 2D posé sur la vue 3D : coques, postures, visée et chiffres
  function draw3(dt) {
    v3.render(sel, paused ? 0 : dt, calm.matches ? 0 : shake, !paused); const d = cv._d; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.textAlign = 'center'; g.lineJoin = 'round';
    if (!cine) for (const u of s.units) {
      if (u.dead) continue; const p = inView(u.x, u.y, 0), w = Math.max(46, 62 * k), y = p.y + 34 * k;
      g.fillStyle = Art.INK; g.fillRect(p.x - w / 2 - 1.5, y, w + 3, 9); g.fillStyle = u.team ? '#ee8fbd' : COL[0]; g.fillRect(p.x - w / 2, y + 1.5, w * u.hp / u.maxhp, 6);
      g.font = '700 14px system-ui'; g.strokeStyle = Art.INK; g.lineWidth = 4; if (u.open > 0) { const q = inView(u.x, u.y, 34); mark(u, q.x, q.y, 54 * k); g.lineWidth = 4; g.strokeStyle = Art.INK; } g.fillStyle = '#fff'; const st = [u.open > 0 && (u.team ? 'ouverte' : 'exposée'), u.bstT > 0 && BOOSTS[u.bst].label, u.brkT > 0 && u.brk[2], Engine.on(s, u.team, 'shield') && 'blindée', Engine.on(s, u.team, 'slow') && 'ralentie', Engine.on(s, u.team, 'smoke') && 'aveuglée'].filter(Boolean), tx = Engine.STANCES[u.stance] + (st.length ? ' · ' + st.join(', ') : ''); g.strokeText(tx, p.x, y + 24); g.fillText(tx, p.x, y + 24);
      if (u.lock > .02 && u.lockOn && !u.lockOn.dead) { const q = inView(u.lockOn.x, u.lockOn.y, 34); g.beginPath(); g.arc(q.x, q.y, (40 + u.team * 8) * k, -1.57, -1.57 + 6.283 * u.lock); g.strokeStyle = Art.INK; g.lineWidth = 7; g.stroke(); g.strokeStyle = u.lock >= 1 ? '#fff' : u.team ? '#ee8fbd' : COL[0]; g.lineWidth = 4; g.stroke(); }
      if (u.wind && u.windOn) { const a = inView(u.x, u.y, 30), b = inView(u.windOn.x, u.windOn.y, 30); g.strokeStyle = u.team ? '#ee8fbd' : COL[0]; g.lineWidth = 3 + 6 * (1 - u.wind / Engine.WIND); g.setLineDash([14, 9]); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.setLineDash([]); }
    }
    if (!cine) for (const u of s.units) if (!u.dead) { const p = inView(u.x, u.y, 112 * (u.taille || 1)); if (u.team) atout(u, p.x, p.y - 8); else alerte(u, p.x, p.y - 26); }
    if (!cine) for (const a of s.aids) if (!a.dead) { const p = inView(a.x, a.y, 0); g.font = '700 14px system-ui'; g.strokeStyle = Art.INK; g.lineWidth = 4; g.fillStyle = a.team ? '#ee8fbd' : COL[0]; const t = a.post ? 'Renfort, tient' : 'Renfort'; g.strokeText(t, p.x, p.y + 38 * k); g.fillText(t, p.x, p.y + 38 * k); }
    if (!cine) for (const p of parts) if (p.k === 'num') { const a = p.t / p.d, q = inView(p.x, p.y + 30, 80); g.globalAlpha = Math.min(1, a * 1.6); g.fillStyle = '#fff'; g.strokeStyle = Art.INK; g.lineWidth = 5; g.font = `800 ${p.big === 2 ? 34 : p.big ? 23 : 17}px system-ui`; const y = q.y - 28 * (1 - a); g.strokeText(p.text, q.x, y); g.fillText(p.text, q.x, y); g.globalAlpha = 1; }
    if (note) { const W = cv.width / d; g.font = '800 24px system-ui'; const w = g.measureText(note.text).width + 40; g.fillStyle = Art.INK; g.fillRect((W - w) / 2, 10, w, 42); g.fillStyle = note.team === undefined ? '#f7f1e0' : note.team ? '#ee8fbd' : COL[0]; g.fillText(note.text, W / 2, 39); }
  }
  function draw() {
    const d = cv._d, sol = s.map.terrain === 'sol'; g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = sol ? '#6d7f6c' : '#4f6a70'; g.fillRect(0, 0, cv.width, cv.height);
    const q = calm.matches ? 0 : shake; g.translate(ox + (Math.random() - .5) * q, oy + (Math.random() - .5) * q); g.scale(k, k);
    g.strokeStyle = sol ? '#7c8f79' : '#5e7b81'; g.lineWidth = 2; g.beginPath(); for (let i = -4; i < 12; i++) { g.moveTo(i * 150, 0); g.lineTo(i * 150 + 420, 640); } g.stroke(); g.strokeStyle = '#18211e55'; g.strokeRect(0, 0, 1200, 640);
    g.strokeStyle = '#18211e88'; g.lineWidth = 3; g.beginPath(); s.obs.forEach((o, i) => { const n = s.obs[(i + 1) % s.obs.length]; g.moveTo(o.x, o.y); g.quadraticCurveTo((o.x + n.x) / 2, (o.y + n.y) / 2 + 26, n.x, n.y); }); g.stroke();
    for (const o of s.obs) { g.fillStyle = '#2b3733'; g.beginPath(); g.arc(o.x, o.y, o.r, 0, 7); g.fill(); g.strokeStyle = '#a7b09a'; g.lineWidth = 4; g.beginPath(); g.arc(o.x, o.y, o.r * .7, 0, 7); g.moveTo(o.x - o.r * .45, o.y); g.lineTo(o.x + o.r * .45, o.y); g.moveTo(o.x, o.y - o.r * .45); g.lineTo(o.x, o.y + o.r * .45); g.stroke(); }
    for (const a of s.aids) if (!a.dead) { g.save(); g.translate(a.x, a.y); g.rotate(a.a); g.globalAlpha = .8; Art.top(g, a, COL[a.team], Engine.R * .85); g.restore(); }
    const live = s.units.filter(u => !u.dead);
    for (const u of live) if (u.team === 0) zone(u, COL[0], u.i === sel ? .2 : .08); else if (u.target || u.wind) zone(u, COL[1], u.wind ? .32 : .1);
    for (const u of live) if (u.team === 0) {
      g.strokeStyle = COL[0]; g.lineWidth = 2; if (Math.hypot(u.tx - u.x, u.ty - u.y) > 12) { g.setLineDash([7, 7]); g.beginPath(); g.moveTo(u.x, u.y); g.lineTo(u.tx, u.ty); g.stroke(); g.setLineDash([]); }
      g.save(); g.translate(u.tx, u.ty); g.rotate(u.ta); g.globalAlpha = u.i === sel ? 1 : .55; g.lineWidth = 3; g.strokeRect(-36, -28, 72, 56); g.restore();
      if (u.ctrl === 0) { const h = handle(u); g.fillStyle = COL[0]; g.strokeStyle = Art.INK; g.beginPath(); g.arc(h.x, h.y, 13, 0, 7); g.fill(); g.stroke(); }
    }
    for (const u of live) {
      g.save(); g.translate(u.x, u.y); g.rotate(u.a); Art.top(g, u, COL[u.team], Engine.R * (u.taille || 1)); g.restore();
      if (Engine.on(s, u.team, 'shield')) { g.strokeStyle = '#fff6dc'; g.lineWidth = 4; g.strokeRect(u.x - 40, u.y - 40, 80, 80); }
      if (Engine.on(s, u.team, 'slow')) { g.strokeStyle = '#18211e'; g.lineWidth = 3; g.beginPath(); for (let q = -30; q <= 30; q += 15) { g.moveTo(u.x + q, u.y - 30); g.lineTo(u.x + q, u.y + 30); g.moveTo(u.x - 30, u.y + q); g.lineTo(u.x + 30, u.y + q); } g.stroke(); }
      if (Engine.on(s, u.team, 'smoke')) { g.fillStyle = '#e8eadfaa'; for (let q = 0; q < 3; q++) { g.beginPath(); g.arc(u.x - 20 + q * 20, u.y - 26 - (q % 2) * 10, 17, 0, 7); g.fill(); } }
      g.fillStyle = Art.INK; g.fillRect(u.x - 28, u.y + 34, 56, 8); g.fillStyle = COL[u.team]; g.fillRect(u.x - 27, u.y + 35, 54 * u.hp / u.maxhp, 6);
      g.fillStyle = '#f7f1e0'; g.font = '700 15px system-ui'; g.textAlign = 'center'; if (u.open > 0) mark(u, u.x, u.y, 50); g.fillText(Engine.STANCES[u.stance] + (u.open > 0 ? (u.team ? ' · ouverte' : ' · exposée') : '') + (u.bstT > 0 ? ' · ' + BOOSTS[u.bst].label : '') + (u.brkT > 0 ? ' · ' + u.brk[2] : ''), u.x, u.y + 58);
      if (u.lock > .02 && u.lockOn && !u.lockOn.dead) { const e = u.lockOn, r = 34 + u.team * 7; g.strokeStyle = u.lock >= 1 ? '#fff' : COL[u.team]; g.lineWidth = 4; g.beginPath(); g.arc(e.x, e.y, r, -1.57, -1.57 + 6.283 * u.lock); g.stroke(); }
      if (u.wind && u.windOn) { const e = u.windOn; g.strokeStyle = COL[u.team]; g.lineWidth = 3 + 9 * (1 - u.wind / Engine.WIND); g.setLineDash([16, 10]); g.beginPath(); g.moveTo(u.x, u.y); g.lineTo(e.x, e.y); g.stroke(); g.setLineDash([]); }
    }
    for (const p of parts) {
      const a = p.t / p.d; g.globalAlpha = Math.min(1, a * 1.6);
      if (p.k === 'line') { const c = 1 - a, off = p.hit ? 0 : 26, ex = p.ex + off, ey = p.ey - off; g.strokeStyle = p.w === 'torche' ? '#ffd27a' : '#fff6dc'; g.lineWidth = p.w === 'torche' ? 9 : p.w === 'mortier' ? 8 : 4; const f = t => { const x = p.x + (ex - p.x) * t, y = p.y + (ey - p.y) * t; return [x, p.w === 'mortier' ? y - Math.sin(t * 3.14) * 70 : y]; }; g.beginPath(); g.moveTo(...f(Math.max(0, c - .3))); g.lineTo(...f(Math.min(1, c + .1))); g.stroke(); }
      else if (p.k === 'beam') { g.strokeStyle = '#fff6dc'; g.lineWidth = 34 * a; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.ex, p.ey); g.stroke(); g.strokeStyle = COL[p.team]; g.lineWidth = 14 * a; g.stroke(); }
      else if (p.k === 'ring') { g.strokeStyle = '#fff6dc'; g.lineWidth = 16 * a; g.beginPath(); g.arc(p.x, p.y, 20 + 90 * (1 - a), 0, 7); g.stroke(); }
      else { g.fillStyle = p.big ? '#fff' : '#f7e6bd'; g.strokeStyle = Art.INK; g.lineWidth = 4; g.font = `800 ${p.big === 2 ? 34 : p.big ? 23 : 17}px system-ui`; g.textAlign = 'center'; const y = p.y - 30 * (1 - a); g.strokeText(p.text, p.x, y); g.fillText(p.text, p.x, y); }
      g.globalAlpha = 1;
    }
    for (const u of s.units) if (!u.dead) { if (u.team) atout(u, u.x, u.y - 58); else alerte(u, u.x, u.y - 66); }
    if (note) { g.font = '800 26px system-ui'; g.textAlign = 'center'; const w = g.measureText(note.text).width + 44; g.fillStyle = Art.INK; g.fillRect(600 - w / 2, 14, w, 44); g.fillStyle = note.team === undefined ? '#f7f1e0' : note.team ? '#ee8fbd' : COL[0]; g.fillText(note.text, 600, 45); }
  }
  const f = $('field'); f.addEventListener('pointerdown', down); f.addEventListener('pointermove', move); f.addEventListener('pointerup', up); f.addEventListener('pointercancel', up);
  addEventListener('resize', resize); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  return { start, stop, CTRL, ORDER, prefName, nextPref, get state() { return s; } };
})();
