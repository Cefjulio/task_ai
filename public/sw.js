/*
 * Makes the installed app open fast and keeps it from showing a blank page when the phone is offline.
 * It only ever touches this site's own files. Your data comes from Supabase, which it never intercepts.
 * Bump VERSION to throw away everything cached by an older copy of this file.
 */
const VERSION = 'v1';
const PAGE_CACHE = `page-${VERSION}`;
const ASSET_CACHE = `assets-${VERSION}`;
const MAX_ASSETS = 60; // each deploy adds new file names, so old ones are dropped
const SLOW_NETWORK_MS = 3000;

const SCOPE = new URL(self.registration.scope).pathname; // e.g. /task_ai/

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        for (const name of await caches.keys()) {
            if (name !== PAGE_CACHE && name !== ASSET_CACHE) await caches.delete(name);
        }
        await self.clients.claim();
    })());
});

// Opening the app: take the fresh page if the network answers quickly, otherwise the last one we saw
const openPage = async request => {
    const cache = await caches.open(PAGE_CACHE);
    const key = self.registration.scope; // every ?view=… variant is the same single-page app
    const fresh = fetch(request).then(response => {
        if (response.ok) cache.put(key, response.clone());
        return response;
    });
    const cached = await cache.match(key);
    if (!cached) return fresh;
    return Promise.race([
        fresh.catch(() => cached),
        new Promise(resolve => setTimeout(() => resolve(cached), SLOW_NETWORK_MS)),
    ]);
};

// Built files have a fingerprint in their name, so a cached copy is never out of date
const builtFile = async request => {
    const cache = await caches.open(ASSET_CACHE);
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) {
        await cache.put(request, response.clone());
        const keys = await cache.keys();
        for (const old of keys.slice(0, Math.max(0, keys.length - MAX_ASSETS))) await cache.delete(old);
    }
    return response;
};

self.addEventListener('fetch', event => {
    const { request } = event;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    if (request.mode === 'navigate') event.respondWith(openPage(request));
    else if (url.pathname.startsWith(`${SCOPE}assets/`)) event.respondWith(builtFile(request));
});
