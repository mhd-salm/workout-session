// Installing the app, and working without internet. The worker itself is written by vite.config.js.
import { useSyncExternalStore } from 'react'

let prompt = null, installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
let state = { ask: null, installed }
const listeners = new Set()
const update = () => {
  state = { installed, ask: prompt && (() => { prompt.prompt(); prompt = null; update() }) }
  listeners.forEach((f) => f())
}
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; update() })
addEventListener('appinstalled', () => { installed = true; prompt = null; update() })

export const useInstall = () => useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f) }, () => state)

if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => { /* still works online */ }))
