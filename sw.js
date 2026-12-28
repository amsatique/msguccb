'use strict';
// Réseau d'abord (mises à jour immédiates), cache hors ligne.
const CACHE = 'rupture-30';
const FILES = ['./', 'index.html', 'styles.css', 'data.js', 'engine.js', 'gacha.js', 'campaign.js', 'season.js', 'grade.js', 'tuto.js', 'art.js', 'view3d.js', 'lieux.js', ...['ville', 'asphalte', 'quai', 'sol-quai', 'fosse', 'sol-fosse', 'anneau', 'sol-anneau', 'caisse-panneau', 'caisse-interieur', 'caisse-couvercle'].map(n => `decors/${n}.webp`), ...['anselme', 'brume', 'celeste', 'hermance', 'ismene', 'ivo', 'maud', 'nadja', 'odile', 'ruben', 'sorel', 'tiburce', 'yelda', 'zephyrin'].map(n => `pilotes/${n}.webp`), 'vendor/three.module.js', 'vendor/three.core.js', 'sound.js', 'duel.js', 'battle.js', 'banc.js', 'app.js', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-512.png', ...['bricole', 'palan', 'chalumeau', 'pelle', 'cabestan', 'musaraigne', 'crecelle', 'longuevue', 'etambot', 'noctuelle', 'pilon', 'grandecrecelle', 'vieillereine', 'braisier', 'vigie', 'soute', 'gabier', 'semeuse', 'fanal', 'etrave', 'bourdon', 'mole'].flatMap(id => [id, id + '-b']).flatMap(id => ['.bin', '.webp', '-n.webp'].map(f => 'modeles/' + id + f))];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('rupture-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (!r.ok) throw new Error(r.status); const c = r.clone(); e.waitUntil(caches.open(CACHE).then(h => h.put(e.request, c))); return r; }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
