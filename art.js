'use strict';
// Illustrations des cartes : machines rendues en 3D, portraits dans pilotes/, équipements et appuis dans cartes/.
const Art = (() => {
  const INK = '#18211e', cache = {};
  function svg(body, bg) { return `<svg viewBox="0 0 200 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="200" height="150" fill="${bg}"/>${body}</svg>`; }
  const image = p => `<img src="${p.type === 'pilote' ? 'pilotes' : 'cartes'}/${p.id}.webp" alt="" draggable="false" decoding="async">`;
  let shots = null;
  const card = c => c.type === 'machine' ? (shots ? `<img src="${shots[c.id]}" alt="" draggable="false">` : svg('', '#33413d')) : (cache[c.id] ??= image(c));
  return { card, INK, use: s => { shots = s; } };
})();
