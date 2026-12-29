'use strict';
// Sons construits à la volée : notes pour l'interface, bruit filtré pour les pas, les tirs et les explosions.
const Sound = (() => {
  let ac, out, bruit, muted = false, last = 0, pas = 0;
  const wake = () => { try {
    if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createDynamicsCompressor(); out.threshold.value = -16; out.ratio.value = 8; out.connect(ac.destination); Musique.branche(ac, ac.destination);
      bruit = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = bruit.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    if (ac.state !== 'running') ac.resume().catch(() => {});
  } catch { /* audio indisponible */ } };
  addEventListener('pointerup', wake);
  document.addEventListener('visibilitychange', () => { if (ac) (document.hidden ? ac.suspend() : ac.resume()).catch(() => {}); });
  const pret = () => !muted && ac && ac.state === 'running';
  function fin(src, v, t, d, w) { const g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + (w || .004)); g.gain.exponentialRampToValueAtTime(.0001, t + d); src.connect(g).connect(out); }
  function tone(f, f2, d, type = 'square', v = .05, at = 0) {
    if (!pret()) return; const t = ac.currentTime + at, o = ac.createOscillator();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + d); fin(o, v, t, d); o.start(t); o.stop(t + d + .02);
  }
  // Souffle : bruit blanc dont le filtre glisse de f à f2
  function souffle(f, f2, d, v, at = 0, type = 'lowpass', q = .8, w) {
    if (!pret()) return; const t = ac.currentTime + at, s = ac.createBufferSource(), k = ac.createBiquadFilter();
    s.buffer = bruit; s.loop = true; k.type = type; k.Q.value = q; k.frequency.setValueAtTime(f, t); k.frequency.exponentialRampToValueAtTime(f2, t + d); s.connect(k); fin(k, v, t, d, w); s.start(t, Math.random()); s.stop(t + d + .02);
  }
  const TIR = {
    rivet() { souffle(2600, 500, .08, .1); tone(210, 70, .06, 'square', .03); },
    harpon() { souffle(5200, 700, .16, .12, 0, 'bandpass', 1.4); tone(150, 45, .16, 'sawtooth', .05); },
    torche() { souffle(900, 1500, .3, .07, 0, 'bandpass', .7, .05); },
    mortier() { tone(120, 38, .26, 'sine', .2); souffle(800, 120, .2, .12); },
  };
  const boom = (v = 1) => { tone(95, 24, .9, 'sine', .42 * v); souffle(1800, 90, 1.3, .4 * v); souffle(4200, 900, .16, .16 * v); };
  return {
    mute: m => { muted = m; }, boom,
    // Choc sur la tôle : partiels désaccordés, comme une plaque frappée
    tole(v = 1) { [410, 673, 1130, 1790].forEach((f, i) => tone(f, f * .985, .34 - i * .06, 'triangle', .05 * v / (1 + i * .5))); souffle(3600, 900, .07, .12 * v); },
    // Rupture adverse : deux coups de corne
    alarme() { [0, .26].forEach(t => { tone(392, 370, .2, 'sawtooth', .05, t); tone(277, 262, .2, 'sawtooth', .05, t); }); },
    radio() { souffle(2600, 1800, .07, .05, 0, 'bandpass', 3); tone(1250, 1250, .05, 'square', .012, .05); },
    distribue() { souffle(500, 1600, .75, .07, .25, 'bandpass', 1.6, .1); tone(120, 90, .7, 'sawtooth', .02, .25); tone(190, 70, .1, 'square', .05, 1.2); },
    fin(win) { (win ? [[62, 0, .2], [65, .2, .2], [69, .4, .2], [74, .6, 1]] : [[62, 0, .4], [58, .4, .4], [57, .8, 1.1]]).forEach(([m, t, d]) => [0, -12, win ? 7 : 3].forEach((k, i) => tone(440 * 2 ** ((m + k - 69) / 12), 440 * 2 ** ((m + k - 69) / 12), d + .15, 'sawtooth', i ? .02 : .04, t))); },
    shot(w) { const n = performance.now(); if (n - last > 70) { last = n; (TIR[w] || TIR.rivet)(); } },
    // Pas d'une machine : m va de 0 (légère) à 1 (très lourde)
    step(m) { const n = performance.now(); if (n - pas < 120) return; pas = n; tone(74 - 26 * m, 30, .16 + .1 * m, 'sine', .07 + .1 * m); souffle(420, 110, .12, .035 + .04 * m); },
    wind() { tone(110, 520, 1.1, 'sawtooth', .035); souffle(300, 3200, 1.2, .06, 0, 'bandpass', 2.5, .6); },
    cri() { tone(900, 1500, .07, 'square', .02); souffle(3000, 6000, .16, .07, 0, 'highpass'); },
    rupture(w) { for (let i = 0; i < (w === 'rivet' ? 7 : w === 'mortier' ? 4 : 1); i++) souffle(3200, 300, .2, .16, i * (w === 'rivet' ? .05 : .1)); if (w === 'torche') souffle(700, 2400, .8, .26, 0, 'bandpass', .6, .08); if (w === 'harpon') tone(1200, 60, .35, 'sawtooth', .07); boom(.8); },
    // Verrou de caisse : de plus en plus aigu à chaque cran de rareté
    cran(n) { souffle(2400, 260, .22, .2); tone(150, 60, .14, 'square', .06); tone(330 * 1.33 ** n, 336 * 1.33 ** n, .5, 'triangle', .09, .05); },
    tap() { tone(420, 520, .05, 'triangle', .05); }, card(r) { for (let i = 0; i <= r + 1; i++) tone(330 * 1.26 ** i, 335 * 1.26 ** i, .22, 'triangle', .07, i * .09); },
  };
})();
