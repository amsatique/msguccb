'use strict';
const Sound = (() => {
  let ac, muted = false, last = 0;
  const wake = () => { try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume().catch(() => {}); } catch { /* audio indisponible */ } };
  addEventListener('pointerup', wake);
  function tone(f, f2, d, type = 'square', v = .05, at = 0) {
    if (muted || !ac || ac.state !== 'running') return;
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
  }
  return {
    mute: m => { muted = m; },
    shot() { const n = performance.now(); if (n - last > 70) { last = n; tone(240, 90, .06, 'square', .022); } },
    boom() { tone(130, 30, .6, 'sawtooth', .11); }, wind() { tone(180, 720, .9, 'triangle', .07); }, rupture() { tone(90, 32, .5, 'sawtooth', .13); tone(900, 120, .3, 'square', .05); },
    tap() { tone(420, 520, .05, 'triangle', .05); }, card(r) { for (let i = 0; i <= r + 1; i++) tone(330 * 1.26 ** i, 335 * 1.26 ** i, .22, 'triangle', .07, i * .09); },
  };
})();
