'use strict';
// Deux thèmes originaux, écrits en notes ci-dessous. Chacun est calculé une seule fois, hors temps réel,
// puis joué en boucle : aucune note à fabriquer pendant le combat, donc aucun coût par image.
const Musique = (() => {
  const TAUX = 32000, hz = m => 440 * 2 ** ((m - 69) / 12);
  // Accords par mesure [basse, notes tenues]
  const Dm = [38, [62, 65, 69]], Bb = [34, [62, 65, 70]], C = [36, [60, 64, 67]], F = [41, [60, 65, 69]], Gm = [43, [62, 67, 70]], A = [33, [61, 64, 69]];
  // Chant du combat : par mesure, [départ, durée, note] en doubles croches
  const CHANT = [
    [[0, 6, 69], [6, 2, 67], [8, 8, 65]], [[0, 4, 62], [4, 4, 65], [8, 8, 69]], [[0, 6, 70], [6, 2, 69], [8, 8, 65]], [[0, 6, 67], [6, 2, 69], [8, 8, 72]],
    [[0, 12, 74], [12, 4, 72]], [[0, 6, 72], [6, 2, 70], [8, 8, 69]], [[0, 6, 70], [6, 2, 69], [8, 8, 67]], [[0, 8, 64], [8, 8, 69]],
    [[0, 4, 70], [4, 4, 74], [8, 8, 77]], [[0, 6, 76], [6, 2, 74], [8, 8, 72]], [[0, 12, 74], [12, 2, 72], [14, 2, 74]], [[0, 16, 69]],
    [[0, 4, 67], [4, 4, 70], [8, 8, 74]], [[0, 6, 77], [6, 2, 74], [8, 8, 70]], [[0, 8, 73], [8, 8, 76]], [[0, 12, 69], [12, 4, 73]],
  ];
  const THEMES = {
    menu: { bpm: 72, acc: [Dm, Bb, F, C, Dm, Gm, Bb, A] },
    combat: { bpm: 138, acc: [Dm, Dm, Bb, C, Dm, F, Gm, A, Bb, C, Dm, Dm, Gm, Bb, A, A] },
  };
  async function calcule(nom, chant) {
    const T = THEMES[nom], pas = 15 / T.bpm, long = T.acc.length * 16 * pas, queue = 2, ctx = new OfflineAudioContext(1, Math.ceil((long + queue) * TAUX), TAUX);
    const bruit = ctx.createBuffer(1, TAUX, TAUX), d = bruit.getChannelData(0); let x = 7; for (let i = 0; i < d.length; i++) { x = (x * 48271) % 2147483647; d[i] = x / 1073741823 - 1; }
    const env = (src, t, dur, v, att, rel) => { const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + att); g.gain.setValueAtTime(v, Math.max(t + att, t + dur - rel)); g.gain.linearRampToValueAtTime(0, t + dur + rel); src.connect(g); g.connect(ctx.destination); };
    const voix = (m, t, dur, v, { type = 'sawtooth', f = 900, f2 = f, att = .02, rel = .06, det = 0, q = .7 } = {}) => { const k = ctx.createBiquadFilter(); k.type = 'lowpass'; k.Q.value = q; k.frequency.setValueAtTime(f2, t); k.frequency.linearRampToValueAtTime(f, t + Math.min(.12, dur)); for (const c of det ? [-det, det] : [0]) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = hz(m); o.detune.value = c; o.connect(k); o.start(t); o.stop(t + dur + rel + .02); } env(k, t, dur, v, att, rel); };
    const frappe = (t, dur, v, type, f) => { const s = ctx.createBufferSource(), k = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = bruit; k.type = type; k.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + dur); s.connect(k).connect(g).connect(ctx.destination); s.start(t, (t * 7) % .5); s.stop(t + dur + .01); };
    const caisse = (t, v) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + .16); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + .26); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + .28); };
    T.acc.forEach(([basse, notes], b) => {
      const t = b * 16 * pas, a = i => t + i * pas, nappe = notes.map(n => n - 12);
      if (nom === 'menu') {
        nappe.forEach(n => voix(n, t, 16 * pas, .045, { f: 700, f2: 380, att: .5, rel: .5, det: 6 })); voix(basse, t, 15 * pas, .16, { type: 'triangle', f: 400, att: .08, rel: .3 });
        [0, 3, 6, 10, 12].forEach((i, j) => voix(notes[(j + b) % 3] + 12, a(i), .5, .035, { type: 'triangle', f: 2600, att: .005, rel: .45 }));
      } else if (!chant) {
        for (let i = 0; i < 16; i += 2) voix(basse + (i % 8 === 6 ? 12 : 0), a(i), pas * 1.5, .15, { f: 420, f2: 900, att: .005, rel: .03, q: 2 });
        nappe.forEach(n => voix(n, t, 16 * pas, .032, { f: 800, att: .08, rel: .12, det: 7 }));
        [0, 6, 8].forEach(i => caisse(a(i), .5)); if (b % 4 === 3) caisse(a(14), .4);
        [4, 12].forEach(i => { frappe(a(i), .16, .22, 'bandpass', 1900); voix(50, a(i), .04, .1, { type: 'triangle', f: 900, att: .002, rel: .04 }); }); [7, 10, 15].forEach(i => frappe(a(i), .06, .06, 'bandpass', 2300)); if (b % 8 === 7) for (let i = 12; i < 16; i++) frappe(a(i), .09, .08 + (i - 12) * .04, 'bandpass', 2000);
        for (let i = 0; i < 16; i += 2) frappe(a(i), .035, i % 4 ? .05 : .03, 'highpass', 7000); if (b % 8 === 0) frappe(t, 1.3, .14, 'highpass', 4200);
      } else {
        for (const [i, n, m] of CHANT[b]) { voix(m, a(i), n * pas * .92, .085, { f: 2100, f2: 700, att: .025, rel: .07, det: 9 }); voix(m - 12, a(i), n * pas * .92, .05, { f: 1300, f2: 500, att: .03, rel: .07 }); }
        for (let i = 0; i < 16; i++) voix(notes[[0, 1, 2, 1][i % 4]] + 12, a(i), pas * .6, .018, { type: 'square', f: 2400, att: .004, rel: .03 });
      }
    });
    const r = (await ctx.startRendering()).getChannelData(0), n = Math.round(long * TAUX), l = r.slice(0, n); for (let i = n; i < r.length; i++) l[i - n] += r[i]; return l; // la résonance de la fin revient au début : boucle sans coupure
  }
  let ac = null, sortie = null, muet = false, voulu = null, joue = null, force = 0; const prets = {};
  const charge = nom => (prets[nom] ||= Promise.all(nom === 'combat' ? [calcule(nom), calcule(nom, true)] : [calcule(nom)]));
  const glisse = (g, v, s) => { const t = ac.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(v, t, s); };
  function eteint() { if (!joue) return; const j = joue; joue = null; glisse(j.g.gain, 0, .25); j.src.forEach(s => s.stop(ac.currentTime + 1.5)); }
  async function lance() {
    if (!ac || muet || !voulu) return eteint(); if (joue?.nom === voulu) return; const nom = voulu; let l; try { l = await charge(nom); } catch { return; }
    if (nom !== voulu || muet || joue?.nom === nom) return; eteint();
    const g = ac.createGain(); g.gain.value = 0; g.connect(sortie); const t = ac.currentTime + .05, niv = [], src = l.map((d, i) => { const b = ac.createBuffer(1, d.length, TAUX); b.copyToChannel(d, 0); const s = ac.createBufferSource(), v = ac.createGain(); s.buffer = b; s.loop = true; v.gain.value = i ? force : 1; s.connect(v).connect(g); s.start(t); niv.push(v); return s; });
    joue = { nom, g, src, niv }; glisse(g.gain, 1, nom === 'combat' ? .15 : .8);
    if (nom === 'menu') setTimeout(() => { if (!muet) charge('combat').catch(() => {}); }, 2500); // prêt avant le premier combat
  }
  return {
    branche(c, vers) { if (ac) return; ac = c; sortie = c.createGain(); sortie.gain.value = .5; sortie.connect(vers); lance(); },
    va(nom) { voulu = nom; force = 0; if (joue?.niv[1]) glisse(joue.niv[1].gain, 0, .3); lance(); }, coupe(m) { if (m !== muet) { muet = m; lance(); } },
    // Le chant entre quand le combat se tend
    tension(v) { if (v === force) return; force = v; if (joue?.niv[1]) glisse(joue.niv[1].gain, v, .8); },
    // La musique s'efface sous les grosses attaques
    baisse(d) { if (!ac || !joue) return; const g = sortie.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(.16, t, .06); g.setTargetAtTime(.5, t + d, .35); },
    calcule, get etat() { return joue ? { nom: joue.nom, force } : null; },
  };
})();
