'use strict';
// Carte complète, pleine illustration, au format d'une vraie carte (63 x 88). Sert au jeu et à l'impression (borne/cartes/complete.cjs).
// NUM : cartes qui ont leur illustration en portrait (completes/<id>.webp) et leur numéro, le même que dans borne/cartes/numeros.json
const Carte = (() => {
  const NUM = { vieillereine: 12, braisier: 13, mole: 21, standard: 22, horloge: 28, comete: 32, soufflet: 41, metronome: 42, musaraigne_as: 48, noctuelle_as: 49, crecelle_as: 50, pilon_as: 53, grandecrecelle_as: 54, vieillereine_as: 55, braisier_as: 56, etrave_as: 60, fanal_as: 61, bourdon_as: 62, brume: 80, zephyrin: 81, solene: 82, lazare: 93, sidonie: 94, constantin: 113, aliette: 114, huissier: 115 };
  const HAUT = { metronome: -75, lazare: -50 }; // image remontée quand la tête passe sous le titre
  const pts = n => `${n} pt${n > 1 ? 's' : ''}`, P = v => Math.round(v * 100) + '\u00a0%', maj = t => t[0].toUpperCase() + t.slice(1) + (/[.!]$/.test(t) ? '' : '.');
  const ligne = (e, n, t, d) => `<p><em>${e}</em><b>${n}</b>${t ? ` <i>${t}</i>` : ''}<s>${d}</s></p>`;
  function regles(c) {
    if (c.type === 'pilote') return ligne('Don', c.don.name, '', `${c.don.text} <i>${maj(donText(c.don))}</i>`) + ligne('En soutien', '', '1 pt', `+${P(.16 + .05 * c.r)} de dégâts en attaque, −${P(.4 + .07 * c.r)} subis en défense.`) + ligne('En équipe', c.esc.name, 'cadence ' + ESC_NEED, maj(c.esc.text));
    return (c.cap ? ligne('Capacité', c.cap.name, c.cap.tp ? pts(c.cap.tp) : 'gratuit', maj(c.cap.text)) : '')
      + c.ops.map((o, i) => ligne(o.boost ? 'Réglage' : i ? 'Majeure' : 'Rupture', o.name, pts(o.tp) + (o.need > 1 ? ' · cadence ' + o.need : ''), o.boost ? `${o.desc[0].toUpperCase() + o.desc.slice(1)} pendant ${Engine.BOOST_TIME} s.` : `${Math.round(c.burst * Engine.IMPACT * o.x)} dégâts.${o.x > 1 ? ` Sans pilote ${WEAPONS[c.weapon].name}${c.duo ? ' ou du duo' : ''} : −${P(1 - Engine.MISFIT)}.` : ''}`)).join('')
      + ligne('En renfort', c.esc.name, 'cadence ' + ESC_NEED, maj(c.esc.text));
  }
  function html(c, { lv = 0, foil = false, sample = false, art = `completes/${c.id}.webp` } = {}) {
    const pil = c.type === 'pilote', duo = pil ? CARDS.filter(m => m.duo === c.id).map(m => m.name).join(', ') : '', q = (n, t) => `<div><b>${n}</b>${t}</div>`;
    const cases = pil ? `<span><small>Arme favorite</small>${WEAPONS[c.fav].name} (+12 %)</span>${duo ? `<span class="k-duo"><small>Duo</small>${duo}</span>` : ''}` : c.modes.map((v, i) => (v ? `<span><small>${Engine.STANCES[i]}</small>${WEAPONS[c.arms[i]].name}</span>` : '')).join('');
    return `<div class="complete r${c.r}${foil ? ' foil' : ''}"><div class="cc"><div class="k-art" style="background-image:url(${art});background-position:50% ${HAUT[c.id] || 0}px"></div><div class="k-voile"></div><div class="k-bord"></div><div class="k-cout"><b>${c.cost}</b><small>COÛT</small></div><div class="k-ref"><u>${RARITIES[c.r].name}</u>LR-${String(NUM[c.id]).padStart(3, '0')}${lv ? ` · Niv. ${lv}` : ''}</div>
      <div class="k-bas"><strong>${c.name}</strong><div class="k-sous">${pil ? 'Pilote' : `Machine · ${TERRAINS[c.terrain]}${c.duo ? ' · Duo ' + BY_ID[c.duo].name : ''}`}</div><div class="k-reg">${regles(c)}</div><div class="k-post">${cases}</div><div class="k-pied"><q>${c.text}</q>${pil ? q('+' + P(c.aim), 'Précision') + q('+' + P(c.dodge), 'Esquive') : q(Math.round(c.hp * 1.9), 'Coque') + q(c.speed, 'Vitesse') + q(c.power.toFixed(2).replace('.', ','), 'Puissance')}</div></div>
      ${sample ? '<svg viewBox="0 0 630 880"><text x="315" y="440" dominant-baseline="central" text-anchor="middle" textLength="850" lengthAdjust="spacingAndGlyphs" transform="rotate(-54.4 315 440)">SAMPLE</text></svg>' : ''}</div></div>`;
  }
  // Les cotes intérieures sont celles d'une carte de 630 x 880 : on règle le corps des textes une fois, puis tout est mis à l'échelle
  function regle(k) {
    const q = x => k.querySelector(x), nom = q('.k-bas strong'), reg = q('.k-reg'), bas = q('.k-bas');
    for (let t = 52; nom.scrollWidth > 570 && t > 30; t--) nom.style.fontSize = t + 'px';
    // la description se met à droite du nom si elle y tient, sinon dessous ; trop de règles : corps réduit
    const range = () => reg.querySelectorAll('s').forEach(e => { e.className = ''; const p = e.parentNode; if (p.offsetHeight > 32 || e.offsetTop - p.offsetTop > 8) e.className = 'b'; }); range();
    for (let t = 18.5; bas.offsetHeight > 390 && t >= 16; t -= .5) { reg.style.fontSize = t + 'px'; range(); }
    k.style.setProperty('--h', 853 - bas.offsetHeight + 'px');
  }
  function cale(boite) {
    for (const e of boite.querySelectorAll('.complete')) { const k = e.firstElementChild; let fait = false; new ResizeObserver(() => { const w = e.clientWidth; if (!w) return; if (!fait) { fait = true; regle(k); } k.style.transform = `scale(${w / 630})`; }).observe(e); }
  }
  return { NUM, a: c => c.id in NUM, html, cale };
})();
if (typeof module !== 'undefined') module.exports = Carte;
