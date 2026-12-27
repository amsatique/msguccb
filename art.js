'use strict';
// Dessin procédural original : engins de chantier à pattes et portraits d'équipage.
const Art = (() => {
  const INK = '#18211e', cache = {};
  const seedOf = s => [...s].reduce((n, c) => (n * 33 + c.charCodeAt(0)) >>> 0, 7);
  function svg(body, bg) { return `<svg viewBox="0 0 200 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="200" height="150" fill="${bg}"/>${body}</svg>`; }
  function hull(l, w, h) {
    const x = 92, y = 82;
    if (l.hull === 'round') return `<ellipse cx="${x}" cy="${y}" rx="${w / 2}" ry="${h / 2}"/>`;
    const p = l.hull === 'wedge' ? [[-.5, .35], [-.42, -.5], [.12, -.5], [.62, .2], [.45, .5], [-.35, .5]]
      : l.hull === 'tall' ? [[-.4, .5], [-.5, -.1], [-.2, -.5], [.42, -.5], [.5, .1], [.3, .5]]
      : [[-.5, .5], [-.5, -.5], [.3, -.5], [.5, -.15], [.5, .5]];
    return `<polygon points="${p.map(([a, b]) => `${x + a * w},${y + b * h}`).join(' ')}"/>`;
  }
  function machine(m) {
    const l = m.look, w = l.w * 170, h = l.h * 150, c = `hsl(${l.hue} 52% 52%)`, d = `hsl(${l.hue} 40% 34%)`, n = l.legs, base = 82 + h * .38;
    let s = `<path d="M0 134h200v16H0z" fill="hsl(${l.hue} 16% 26%)"/>`;
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0 : i / (n - 1) - .5, x = 92 + t * w * .8, k = x + t * 36 + (i % 2 ? 7 : -7), f = x + t * 58;
      s += `<path d="M${x} ${base}L${k} ${(base + 128) / 2 - 7}L${f} 134" fill="none" stroke="${i % 2 ? d : INK}" stroke-width="${n > 4 ? 6 : 9}" stroke-linejoin="round"/><path d="M${f - 9} 135h18" stroke="${INK}" stroke-width="5"/>`;
    }
    const bx = 92 + w * .22, by = 82 - h * .38, ex = bx + l.boom * 118, ey = by - (m.weapon === 'mortier' ? 34 : m.weapon === 'torche' ? -12 : 10);
    s += `<path d="M${92 - w * .3} ${by}L${92 - w * .42} ${by - 24}L${bx} ${by}" fill="none" stroke="${INK}" stroke-width="3"/>`;
    s += `<g fill="${c}" stroke="${INK}" stroke-width="3.5">${hull(l, w, h)}</g>`;
    s += `<path d="M${92 - w * .3} ${82 + h * .1}h${w * .34}v${h * .22}h-${w * .34}z" fill="${d}"/><path d="M${92 - w * .24} ${82 - h * .2}h${w * .2}" stroke="#f2ead6" stroke-width="5"/>`;
    s += `<path d="M${bx} ${by + 6}L${ex} ${ey}" stroke="${INK}" stroke-width="13"/><path d="M${bx} ${by + 6}L${ex} ${ey}" stroke="${d}" stroke-width="7"/>`;
    s += { rivet: `<path d="M${ex - 4} ${ey - 9}h24v5h-24zM${ex - 4} ${ey + 2}h24v5h-24z" fill="${INK}"/>`, harpon: `<path d="M${ex} ${ey}h34m-12 -8l12 8l-12 8" fill="none" stroke="${INK}" stroke-width="4"/>`, torche: `<path d="M${ex} ${ey - 7}l26 7l-26 7z" fill="#ffd27a" stroke="${INK}" stroke-width="2"/>`, mortier: `<circle cx="${ex}" cy="${ey}" r="12" fill="${INK}"/><circle cx="${ex + 2}" cy="${ey - 2}" r="6" fill="#f2ead6"/>` }[m.weapon];
    s += `<circle cx="${92 + w * .28}" cy="${82 + h * .02}" r="7" fill="#f2ead6" stroke="${INK}" stroke-width="3"/>`;
    return svg(s, `hsl(${l.hue} 22% 74%)`);
  }
  function pilot(p) {
    const q = seedOf(p.id), hue = q % 360, skin = ['#8a5a3c', '#c98f66', '#e2b48c', '#6b4430', '#d9a27a'][q % 5], hair = ['#2a2320', '#7a3e22', '#b9b3a6', '#4a3a5a', '#a8762c'][(q >> 3) % 5], k = (q >> 6) % 4;
    let s = `<path d="M38 150q4-44 62-44t62 44z" fill="hsl(${hue} 34% 38%)" stroke="${INK}" stroke-width="3"/><path d="M88 96h24v18l-12 10l-12-10z" fill="${skin}"/>`;
    s += k === 0 ? `<path d="M62 100q-10-66 38-68t38 68z" fill="${hair}"/>` : k === 1 ? `<circle cx="100" cy="28" r="14" fill="${hair}"/>` : '';
    s += `<path d="M72 58q0-26 28-26t28 26v14q0 32-28 34q-28-2-28-34z" fill="${skin}" stroke="${INK}" stroke-width="3"/>`;
    s += k === 2 ? `<path d="M66 58q2-34 34-34t34 34z" fill="hsl(${hue} 50% 48%)" stroke="${INK}" stroke-width="3"/><path d="M62 58h78" stroke="${INK}" stroke-width="6"/>` : k === 3 ? `<path d="M70 58q4-32 30-32t30 32l-16-14l-14 8l-14-8z" fill="${hair}"/>` : `<path d="M70 60q2-32 34-30q26 4 26 30q-20-4-30-16q-10 14-30 16z" fill="${hair}"/>`;
    s += (q >> 9) % 3 === 0 ? `<path d="M78 66h18v12H78zM104 66h18v12h-18zM96 71h8" fill="#f2ead6" stroke="${INK}" stroke-width="3"/>` : `<path d="M82 71h10M108 71h10" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`;
    s += `<path d="M92 92q8 ${(q >> 11) % 2 ? 6 : 0} 16 0" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
    return svg(s, `hsl(${(hue + 150) % 360} 24% 72%)`);
  }
  const ICON = {
    hp: '<path d="M55 38h90v52l-45 32l-45-32z"/><path d="M75 58h50M75 78h50" stroke-width="7"/>', speed: '<circle cx="100" cy="78" r="38"/><path d="M100 78l22-22M40 60h22M32 80h22" stroke-width="7"/>',
    range: '<circle cx="100" cy="76" r="40"/><path d="M100 22v34M100 96v34M46 76h34M120 76h34" stroke-width="6"/>', power: '<path d="M112 24L64 86h30l-8 42l50-64h-32z"/>',
    lock: '<circle cx="100" cy="76" r="44"/><ellipse cx="100" cy="76" rx="16" ry="44" fill="none"/><path d="M56 76h88"/>', energy: '<path d="M66 40h68v78H66zM86 28h28v12H86z"/><path d="M80 98h40M80 82h40" stroke-width="8"/>',
  };
  const equip = e => svg(`<g fill="hsl(${seedOf(e.id) % 360} 38% 56%)" stroke="${INK}" stroke-width="5" stroke-linejoin="round">${ICON[e.mod]}</g>`, `hsl(${seedOf(e.id) % 360} 14% 76%)`);
  // Appuis : un porteur sur rails et son emblème
  const EMB = { heal: '<path d="M90 26h20v18h18v20h-18v18H90V64H72V44h18z"/>', energy: '<path d="M106 20L76 58h20l-6 30l34-42h-20z"/>', smoke: '<circle cx="78" cy="62" r="17"/><circle cx="104" cy="46" r="23"/><circle cx="130" cy="62" r="16"/>', slow: '<path d="M64 32h72M64 52h72M64 72h72M72 24v58M100 24v58M128 24v58" fill="none"/>', shield: '<path d="M68 26h64v28q0 24-32 36q-32-12-32-36z"/>', strike: '<path d="M70 28l12 36M100 20l0 48M130 28l-12 36" stroke-width="10"/><path d="M62 84h76" />', revive: '<path d="M100 86V34M78 54l22-24l22 24" fill="none" stroke-width="12"/>', lock: '<circle cx="100" cy="54" r="30"/><circle cx="100" cy="54" r="12"/>' };
  const supp = c => { const h = seedOf(c.id) % 360; return svg(`<path d="M0 134h200v16H0z" fill="hsl(${h} 16% 26%)"/><path d="M30 122V98h112l0-14h18l14 20v18z" fill="hsl(${h} 44% 42%)" stroke="${INK}" stroke-width="4"/><g fill="${INK}"><circle cx="52" cy="126" r="11"/><circle cx="92" cy="126" r="11"/><circle cx="152" cy="126" r="11"/></g><g fill="hsl(${h} 58% 60%)" stroke="${INK}" stroke-width="5" stroke-linejoin="round">${EMB[c.effect]}</g>`, `hsl(${h} 20% 78%)`); };
  let shots = null;
  const card = c => c.type === 'machine' && shots && shots[c.id] ? `<img src="${shots[c.id]}" alt="" draggable="false">` : (cache[c.id] ??= c.type === 'machine' ? machine(c) : c.type === 'pilote' ? pilot(c) : c.type === 'appui' ? supp(c) : equip(c));
  // Vue de dessus, sur le terrain
  function top(g, u, color, r) {
    const l = u.m.look; g.strokeStyle = INK; g.lineWidth = r * .2;
    for (let i = 0; i < l.legs; i++) { const side = i % 2 ? 1 : -1, x = (Math.floor(i / 2) - (Math.ceil(l.legs / 2) - 1) / 2) * r * .75; g.beginPath(); g.moveTo(x, side * r * .4); g.lineTo(x * 1.35, side * r * 1.05); g.stroke(); }
    g.beginPath(); g.moveTo(0, 0); g.lineTo(r * (1 + l.boom), r * .3); g.lineWidth = r * .32; g.stroke();
    g.beginPath(); if (l.hull === 'round') g.ellipse(0, 0, r * .85, r * .72, 0, 0, 7); else if (l.hull === 'wedge') { g.moveTo(r, 0); g.lineTo(-r * .6, r * .7); g.lineTo(-r * .8, -r * .55); g.closePath(); } else g.rect(-r * .75, -r * .62, r * 1.5, r * 1.24);
    g.fillStyle = color; g.fill(); g.lineWidth = r * .12; g.stroke();
    g.beginPath(); g.arc(r * .3, -r * .1, r * .24, 0, 7); g.fillStyle = '#f2ead6'; g.fill(); g.stroke();
  }
  return { card, top, INK, use: s => { shots = s; } };
})();
