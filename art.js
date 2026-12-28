'use strict';
// Illustrations des cartes : machines dans machines/, portraits dans pilotes/, équipements et appuis dans cartes/.
const Art = (() => {
  const INK = '#18211e', cache = {};
  const image = p => `<img src="${p.type === 'machine' ? 'machines' : p.type === 'pilote' ? 'pilotes' : 'cartes'}/${p.id}.webp" alt="" draggable="false" decoding="async">`;
  const card = c => (cache[c.id] ??= image(c));
  return { card, INK };
})();
