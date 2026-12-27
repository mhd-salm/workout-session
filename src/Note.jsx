import { useEffect, useRef, useState } from 'react'

// A small text box that saves itself shortly after typing stops, and when it is left.
export default function Note({ label, value = '', placeholder, save }) {
  const [draft, setDraft] = useState(null) // null when nothing is waiting to be saved
  const store = useRef()
  store.current = () => { if (draft !== null) { if (draft !== value) save(draft); setDraft(null) } }
  useEffect(() => { const t = setTimeout(() => store.current(), 700); return () => clearTimeout(t) }, [draft])
  useEffect(() => {
    const now = () => store.current()
    addEventListener('pagehide', now)
    return () => { removeEventListener('pagehide', now); now() }
  }, [])
  return (
    <label className="field note-box">{label}
      <textarea rows={2} maxLength={500} placeholder={placeholder} value={draft ?? value} onChange={(e) => setDraft(e.target.value)} onBlur={() => store.current()} />
    </label>
  )
}
