'use strict';
// Illustrations des cartes : machines rendues en 3D, portraits dans pilotes/, équipements et appuis dessinés ici.
const Art = (() => {
  const INK = '#18211e', cache = {};
  const seedOf = s => [...s].reduce((n, c) => (n * 33 + c.charCodeAt(0)) >>> 0, 7);
  function svg(body, bg) { return `<svg viewBox="0 0 200 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="200" height="150" fill="${bg}"/>${body}</svg>`; }
  const pilot = p => `<img src="pilotes/${p.id}.webp" alt="" draggable="false" decoding="async">`;
  const ICON = {
    hp: '<path d="M55 38h90v52l-45 32l-45-32z"/><path d="M75 58h50M75 78h50" stroke-width="7"/>', speed: '<circle cx="100" cy="78" r="38"/><path d="M100 78l22-22M40 60h22M32 80h22" stroke-width="7"/>',
    range: '<circle cx="100" cy="76" r="40"/><path d="M100 22v34M100 96v34M46 76h34M120 76h34" stroke-width="6"/>', power: '<path d="M112 24L64 86h30l-8 42l50-64h-32z"/>',
    start: '<path d="M58 46h84v66H58z"/><path d="M76 46V30M124 46V30M100 62v34M83 79h34" stroke-width="8"/>', breach: '<path d="M74 28h52l-26 96z"/><path d="M52 46l14 14M148 46l-14 14" stroke-width="7"/>', shut: '<path d="M52 34h96v84H52z"/><path d="M52 55h96M52 76h96M52 97h96" stroke-width="7"/>', call: '<path d="M52 66h22l52-30v80l-52-30H52z"/><path d="M140 56q14 20 0 40" fill="none" stroke-width="8"/>',
    lock: '<circle cx="100" cy="76" r="44"/><ellipse cx="100" cy="76" rx="16" ry="44" fill="none"/><path d="M56 76h88"/>', energy: '<path d="M66 40h68v78H66zM86 28h28v12H86z"/><path d="M80 98h40M80 82h40" stroke-width="8"/>',
  };
  const equip = e => svg(`<g fill="hsl(${seedOf(e.id) % 360} 38% 56%)" stroke="${INK}" stroke-width="5" stroke-linejoin="round">${ICON[e.mod]}</g>`, `hsl(${seedOf(e.id) % 360} 14% 76%)`);
  // Appuis : un porteur sur rails et son emblème
  const EMB = { heal: '<path d="M90 26h20v18h18v20h-18v18H90V64H72V44h18z"/>', energy: '<path d="M106 20L76 58h20l-6 30l34-42h-20z"/>', smoke: '<circle cx="78" cy="62" r="17"/><circle cx="104" cy="46" r="23"/><circle cx="130" cy="62" r="16"/>', slow: '<path d="M64 32h72M64 52h72M64 72h72M72 24v58M100 24v58M128 24v58" fill="none"/>', shield: '<path d="M68 26h64v28q0 24-32 36q-32-12-32-36z"/>', strike: '<path d="M70 28l12 36M100 20l0 48M130 28l-12 36" stroke-width="10"/><path d="M62 84h76" />', revive: '<path d="M100 86V34M78 54l22-24l22 24" fill="none" stroke-width="12"/>', lock: '<circle cx="100" cy="54" r="30"/><circle cx="100" cy="54" r="12"/>' };
  const supp = c => { const h = seedOf(c.id) % 360; return svg(`<path d="M0 134h200v16H0z" fill="hsl(${h} 16% 26%)"/><path d="M30 122V98h112l0-14h18l14 20v18z" fill="hsl(${h} 44% 42%)" stroke="${INK}" stroke-width="4"/><g fill="${INK}"><circle cx="52" cy="126" r="11"/><circle cx="92" cy="126" r="11"/><circle cx="152" cy="126" r="11"/></g><g fill="hsl(${h} 58% 60%)" stroke="${INK}" stroke-width="5" stroke-linejoin="round">${EMB[c.effect]}</g>`, `hsl(${h} 20% 78%)`); };
  let shots = null;
  const card = c => c.type === 'machine' ? (shots ? `<img src="${shots[c.id]}" alt="" draggable="false">` : svg('', '#33413d')) : (cache[c.id] ??= c.type === 'pilote' ? pilot(c) : c.type === 'appui' ? supp(c) : equip(c));
  return { card, INK, use: s => { shots = s; } };
})();
