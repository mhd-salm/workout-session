// Keeps the log in step between devices through Supabase, once cloud-config.js is filled in.
import { useCallback, useEffect, useRef, useState } from 'react'
import { SUPABASE_KEY, SUPABASE_URL } from './cloud-config.js'
import { blank, checkData, mergeBackup, sessionDone, stable } from './store.js'

export const cloudReady = !!(SUPABASE_URL && SUPABASE_KEY)
let client
const connect = () => (client ??= import('@supabase/supabase-js').then(({ createClient }) => createClient(SUPABASE_URL, SUPABASE_KEY)).catch((e) => { client = null; throw e })) // so the next try downloads it again
// Whose log this device holds, so signing in to another account never mixes the two unasked.
const OWNER = 'gym.account'
const owner = (id) => { try { if (id) localStorage.setItem(OWNER, id); return localStorage.getItem(OWNER) } catch { return null } }

// Fetches the saved log, combines it with this device's, and stores the result if it changed anything.
export async function syncOnce(db, userId, getData, setData) {
  const { data: row, error } = await db.from('gym_logs').select('data').eq('user_id', userId).maybeSingle()
  if (error) throw error
  // Throws on anything unreadable, so a damaged copy is never merged or overwritten.
  const theirs = row && checkData(row.data)
  const ours = getData(), merged = theirs ? mergeBackup(ours, theirs) : ours
  if (theirs && stable(merged) !== stable(ours)) setData((d) => mergeBackup(d, theirs))
  if (!theirs || stable(merged) !== stable(theirs)) {
    const { error: failed } = await db.from('gym_logs').upsert({ user_id: userId, data: merged, updated_at: new Date().toISOString() })
    if (failed) throw failed
  }
}

export function useCloud(data, setData) {
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState(''), [other, setOther] = useState(false)
  const latest = useRef(data), busy = useRef(false), again = useRef(false)
  latest.current = data
  const id = user?.id

  useEffect(() => {
    if (!cloudReady) return
    let stop, closed = false
    connect().then((db) => {
      if (closed) return
      const { data: watch } = db.auth.onAuthStateChange((_, session) => setUser(session?.user ?? null))
      stop = () => watch.subscription.unsubscribe()
    }).catch(() => setStatus('Could not reach the cloud. Your log is safe on this device.'))
    return () => { closed = true; stop?.() }
  }, [])

  const sync = useCallback(async () => {
    if (!id) return
    const was = owner(), log = latest.current
    if (was && was !== id && Object.values(log.sessions).some((s) => sessionDone(s))) { setOther(true); setStatus('Waiting for your choice.'); return }
    setOther(false)
    if (busy.current) { again.current = true; return }
    busy.current = true
    try {
      do {
        again.current = false
        setStatus('Syncing…')
        await syncOnce(await connect(), id, () => latest.current, setData)
      } while (again.current)
      owner(id)
      setStatus('Synced')
    } catch {
      setStatus('Could not sync. Your log is safe on this device and will sync later.')
    } finally { busy.current = false }
  }, [id, setData])

  // Soon after each change, and whenever the app comes back into view.
  useEffect(() => { const timer = setTimeout(sync, 1200); return () => clearTimeout(timer) }, [data, sync])
  useEffect(() => {
    const back = () => { if (!document.hidden) sync() }
    document.addEventListener('visibilitychange', back)
    window.addEventListener('online', back)
    return () => { document.removeEventListener('visibilitychange', back); window.removeEventListener('online', back) }
  }, [sync])

  return {
    email: user?.email, status, sync, other: other && !!user,
    choose: (keep) => { owner(id); setOther(false); if (keep) sync(); else setData(blank()) },
    signIn: async (email) => {
      const { error } = await (await connect()).auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } })
      if (error) throw error
    },
    signOut: async () => { await (await connect()).auth.signOut({ scope: 'local' }); setStatus('') },
  }
}
