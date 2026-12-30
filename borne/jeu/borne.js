'use strict';
// Relie la borne au jeu, sans le modifier : les cartes posées pilotent les machines, les touches lancent les actions.
// À charger après battle.js. Essai : ouvrir le jeu, puis coller ce fichier dans la console du navigateur.
(function (root) {
  // numéro de carte -> place dans l'équipe : dans l'ordre où les cartes sont posées, tant qu'on n'a pas la table des cartes
  const place = new Map(); let ws, etat = {}, active = 0; const repos = new Map(); // active : machine de la dernière carte bougée
  function cartes(l) {
    const s = root.Battle?.state ?? Battle.state; if (!s || s.over !== null) { place.clear(); return; }
    const miens = s.units.filter(u => !u.team);
    for (const id of Object.keys(l)) if (!place.has(id)) { const libre = miens.findIndex((_, i) => ![...place.values()].includes(i)); if (libre >= 0) place.set(id, libre); }
    for (const [id, [x, y, a]] of Object.entries(l)) {
      const u = miens[place.get(id)]; if (!u || u.dead) continue;
      const r0 = repos.get(id); if (!r0 || Math.hypot(x - r0[0], y - r0[1]) > 12 || Math.abs(Math.atan2(Math.sin(a - r0[2]), Math.cos(a - r0[2]))) > .2) { repos.set(id, [x, y, a]); active = place.get(id); }
      const m = Engine.R || 26;
      u.ctrl = 0; u.tx = Math.max(m, Math.min(Engine.W - m, x)); u.ty = Math.max(m, Math.min(Engine.H - m, y)); u.ta = a;
      for (const o of s.obs) { const d = Math.hypot(u.tx - o.x, u.ty - o.y) || 1, r = o.r + m; if (d < r) { u.tx = o.x + (u.tx - o.x) / d * r; u.ty = o.y + (u.ty - o.y) / d * r; } }
    }
  }
  // Touches : 0 à 2 ACTION, 3 et 4 Appuis, 5 pause, 6 valider, puis pour la machine active : 7 à 10 postures, 11 capacité, 12 Renfort
  function touche(n, bas) {
    const s = Battle.state; if (!bas || !s || s.over !== null) return; if (n === 5) return document.querySelector('#pause')?.click();
    if (n === 3 || n === 4) return Engine.support(s, 0, n - 3);
    const u = s.units.filter(q => !q.team)[n < 3 ? n : active]; if (!u || n === 6) return;
    if (n < 3) { active = n; if (Engine.canStrike(u)) Engine.strike(s, u); else if (Engine.canOp(s, u, 0)) Engine.rupture(s, u, 0); } else if (n < 11) Engine.setStance(u, n - 7); else if (n === 11) Engine.useCap(s, u); else Engine.callAid(s, u);
  }
  // Voyant d'action : blanc = Percée prête, orange = Rupture prête, bleu = machine active ; les six touches partagées montrent l'état de la machine active
  function voyants() {
    const s = Battle.state, l = []; if (ws?.readyState !== 1 || !s) return;
    const l0 = s.units.filter(u => !u.team), u = l0[active];
    l0.forEach((u, i) => l.push([i, ...(Engine.canStrike(u) ? [255, 255, 255] : Engine.canOp(s, u, 0) ? [255, 120, 0] : i === active ? [0, 60, 120] : [8, 8, 8])]));
    if (u) { for (let k = 0; k < 4; k++) l.push([7 + k, ...(u.stance === k ? [0, 160, 200] : u.m.modes[k] ? [6, 10, 12] : [0, 0, 0])]); l.push([11, ...(Engine.canCap(s, u) ? [160, 60, 255] : [0, 0, 0])], [12, ...(Engine.canAid(s, u) ? [0, 200, 80] : [0, 0, 0])]); }
    const neuf = l.filter(([n, ...c]) => etat[n] !== c.join()); neuf.forEach(([n, ...c]) => (etat[n] = c.join())); if (neuf.length) ws.send(JSON.stringify({ voyants: neuf }));
  }
  function relie(url = 'ws://127.0.0.1:8765') { ws = new WebSocket(url); ws.onmessage = e => { const m = JSON.parse(e.data); if (m.cartes) cartes(m.cartes); (m.touches || []).forEach(t => touche(...t)); }; ws.onopen = () => { etat = {}; }; ws.onclose = () => setTimeout(relie, 2000, url); }
  setInterval(voyants, 100); relie(); root.Borne = { cartes, touche, place, active: () => active };
})(window);
