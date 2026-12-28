'use strict';
// Écran de Rupture : le combat est figé, l'attaquant puis le défenseur engagent leurs Soutiens.
const Duel = (() => {
  const $ = q => document.querySelector(q), pc = v => Math.round(v * 100) + '\u00a0%';
  let mode = null, s, u, e, op, picked;
  const pts = n => `${n}\u00a0point${n > 1 ? 's' : ''}`;
  // Celui qui choisit, et les points qu'il lui reste une fois tout payé
  const who = () => (mode === 'def' ? e : u), left = () => who().tp - (mode === 'def' ? 0 : u.m.ops[op].tp) - picked.length * Engine.STR_TP;
  const est = () => (mode === 'def' ? Engine.estimate(s, u, e, s.duel.i, s.duel.off, picked) : Engine.estimate(s, u, e, op, picked));
  function chips() {
    const w = who(), def = mode === 'def'; if (!w.strs.length) return '<p class="dim">Aucun Soutien dans l’escorte de cette machine.</p>';
    return w.strs.map((q, i) => { const on = picked.includes(q), ok = on || (q.cd <= 0 && left() >= Engine.STR_TP && !(!def && u.m.ops[op].boost));
      return `<button class="chip${on ? ' on' : ''}" data-q="${i}" aria-pressed="${on}" ${ok ? '' : 'disabled'}>${Art.card(q.c)}<strong>${prenom(q.c)}</strong><span>${def ? `−${pc(q.def)} de dégâts` : `+${pc(q.off)} de dégâts`}</span><small>${q.cd > 0 ? `De retour dans ${Math.ceil(q.cd)}\u00a0s` : s.lvl[w.team] >= ESC_NEED ? q.c.esc.name : pts(Engine.STR_TP)}</small></button>`; }).join('');
  }
  const side = (w, cls, title, body) => `<section class="${cls}"><h3>${title}</h3><div class="mach">${Art.card(w.m)}<p><strong>${w.m.name}</strong>${w.p.name}</p></div>${body}</section>`;
  function draw() {
    const box = $('#duel'), def = mode === 'def', o = def ? s.duel.op : u.m.ops[op], q = !o.boost && est(), foe = !def && !o.boost && Math.min(Engine.readyStr(e).length, Math.floor(e.tp));
    const hull = q && `<div class="hull"><i><u style="width:${e.hp / e.maxhp * 100}%"></u><s style="width:${Math.min(e.hp, q.dmg) / e.maxhp * 100}%;left:${Math.max(0, e.hp - q.dmg) / e.maxhp * 100}%"></s></i><small>Coque ${Math.ceil(e.hp)}</small></div>`;
    const engaged = def ? s.duel.off.map(k => prenom(k.c)).join(', ') : '';
    box.innerHTML = `<div class="duel ${mode}" role="dialog" aria-label="${def ? 'Défense' : 'Rupture'}">
      ${def ? '' : `<div class="ops">${u.m.ops.map((k, i) => `<button data-op="${i}" class="${i === op ? 'on' : ''}" ${Engine.canOp(s, u, i) ? '' : 'disabled'}><b>${k.label}</b><small>${s.lvl[u.team] < k.need ? `Cadence ${k.need}` : pts(k.tp)}</small></button>`).join('')}</div>`}
      ${side(u, u.team ? 'foe' : 'me', def ? 'Rupture adverse' : o.boost ? 'Réglage' : 'Vos Soutiens', o.boost ? '' : def ? `<p>${engaged ? `Avec ${engaged}` : 'Sans Soutien'}</p>` : `<div class="chips">${chips()}</div>`)}
      <div class="mid"><h2>${o.name}</h2>${q ? `<b class="dmg">${q.dmg}</b><small>dégâts</small><b class="acc">${pc(q.acc)}</b><small>de précision${q.allies ? `, ${q.allies} en appui` : ''}</small>${o.x > 1 && !Engine.suited(u.m, u.p) ? `<small>Pilote peu adapté : −${pc(1 - Engine.MISFIT)}</small>` : ''}` : `<p>${o.desc} pendant ${Engine.BOOST_TIME}\u00a0s</p>`}</div>
      ${o.boost ? '<section></section>' : side(e, e.team ? 'foe' : 'me', def ? 'Vos Soutiens' : 'Cible', hull + (def ? `<div class="chips">${chips()}</div>` : `<p>${foe ? `Peut se défendre avec ${foe} Soutien${foe > 1 ? 's' : ''}` : 'Aucun Soutien pour se défendre'}</p>`))}
      <footer><span>Il vous restera ${dec(Math.max(0, left()))} point${left() >= 2 ? 's' : ''}</span>${def ? '' : '<button data-no>Annuler</button>'}<button class="main big" data-ok>${def ? (picked.length ? 'Défendre' : 'Encaisser') : o.boost ? 'Activer' : 'Lancer'}</button></footer></div>`;
    box.querySelectorAll('[data-op]').forEach(b => (b.onclick = () => { op = +b.dataset.op; picked = []; Sound.tap(); draw(); }));
    box.querySelectorAll('[data-q]').forEach(b => (b.onclick = () => { const k = who().strs[b.dataset.q]; picked = picked.includes(k) ? picked.filter(x => x !== k) : [...picked, k]; Sound.tap(); draw(); }));
    box.querySelector('[data-no]')?.addEventListener('click', close);
    box.querySelector('[data-ok]').onclick = () => { const l = picked, m = mode; close(); if (m === 'def') Engine.defend(s, l); else Engine.rupture(s, u, op, l); };
  }
  function open(m) { mode = m; picked = []; $('#duel').hidden = false; $('#units').inert = true; draw(); }
  function close() { if (!mode) return; mode = null; $('#duel').hidden = true; $('#duel').innerHTML = ''; $('#units').inert = false; }
  return {
    attack(state, unit) { const i = unit.m.ops.findIndex((_, k) => Engine.canOp(state, unit, k)); if (i < 0 || mode) return false; s = state; u = unit; e = u.lockOn; op = i; open('off'); return true; },
    // Appelé à chaque image : ouvre la défense quand le moteur attend le joueur, ferme si le duel a disparu
    tick(state) { if (mode === 'def' && !state.duel?.wait) close(); if (!mode && state.duel?.wait) { s = state; u = s.duel.u; e = s.duel.e; open('def'); Sound.wind(); } },
    close, get on() { return !!mode; },
  };
})();
