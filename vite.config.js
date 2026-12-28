import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Writes sw.js, which keeps a copy of every built file so the app opens without internet.
// The page itself comes from the internet when it can, so updates arrive on the next visit. A new worker waits
// until the old pages are closed, because an open page may still need files from its own version.
const worker = (files, version) => `const CACHE = 'gym-${version}', FILES = ${JSON.stringify(files)}
// The name of a built file changes with what is in it, so one with the same name is copied from the last version instead of downloaded again.
const add = async (c, f) => {
  const built = f.startsWith('assets/'), old = built && await caches.match(f, { ignoreVary: true }), res = old || await fetch(new Request(f, built ? {} : { cache: 'reload' }))
  if (!res.ok) throw new Error(f)
  await c.put(f, res)
}
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => Promise.all(FILES.map((f) => add(c, f))))))
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith('gym-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())))
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return
  const saved = (what) => caches.open(CACHE).then((c) => c.match(what, { ignoreVary: true }))
  if (e.request.mode === 'navigate') {
    // On a very slow connection, open the saved copy after 4 seconds.
    const live = fetch(e.request), slow = new Promise((ok) => setTimeout(ok, 4000)).then(() => saved('./'))
    e.respondWith(Promise.race([live, slow.then((r) => r ?? live)]).catch(async () => (await saved('./')) ?? Response.error()))
  } else e.respondWith(saved(e.request).then((r) => r ?? fetch(e.request)))
})
`
const offline = {
  name: 'offline', apply: 'build', enforce: 'post',
  generateBundle(_, bundle) {
    // Every browser that has workers reads woff2, so the older font files are left out.
    const built = Object.keys(bundle).filter((f) => f !== 'index.html' && !f.endsWith('.woff')).sort(), extra = readdirSync('public').sort()
    const hash = createHash('sha256').update(built.join())
    for (const f of ['index.html', ...extra.map((x) => 'public/' + x)]) hash.update(readFileSync(f))
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: worker(['./', ...extra, ...built], hash.digest('hex').slice(0, 10)) })
  },
}

// Relative paths, so the app works at any address, including a GitHub Pages subfolder.
export default defineConfig({ base: './', plugins: [react(), offline] })
