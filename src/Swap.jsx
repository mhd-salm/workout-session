import { useState } from 'react'
import { loadText } from './plan'
import { REASONS, mainMuscles, swapsFor } from './swaps'
import { NAMES } from './tension'

// One tap to move to a harder or easier version for good.
export function Offer({ ex, lib, level, taken, sore, swap }) {
  // Something standing in for today only is not worth changing the plan for.
  const [to] = ex.insteadOf || ex.extra || ex.added ? [] : swapsFor(lib, ex, level, taken, sore)
  return to ? <button onClick={() => swap(ex, to.id, true)}>Switch to {to.name.toLowerCase()}</button> : null
}

// Offers another exercise for the same muscles, for today or for good.
export default function Swap({ ex, lib, taken, sore, swap }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState(null)
  const [always, setAlways] = useState(false)
  const options = reason ? swapsFor(lib, ex, reason, taken, sore) : []
  return (
    <div className="swapper">
      <div className="pair">
        <button className="plain" aria-expanded={open} onClick={() => { setOpen(!open); setReason(null) }}>Swap exercise</button>
        {ex.insteadOf && <button className="plain" onClick={() => swap(ex, null)}>Back to {ex.insteadOf.toLowerCase()}</button>}
      </div>
      {open && (
        <>
          <div className="demo-form" role="group" aria-label="Why swap it?">
            {REASONS.map(([id, label]) => <button key={id} className="plain" aria-pressed={reason === id} onClick={() => setReason(id)}>{label}</button>)}
          </div>
          {reason === 'hurts' && <p className="mistake">Stop this exercise for today. If the pain is sharp, or is still there in a few days, see a doctor. Only do the swap if it feels fine.</p>}
          {reason === 'hard' && ex.load !== 'body' && ex.down && <p>Try {ex.down} kg first. A lighter weight often fixes it.</p>}
          {reason === 'easy' && ex.load !== 'body' && ex.up && <p>Try {ex.up} kg first{ex.sure ? '' : ' if you have it'}.</p>}
          {reason && options.length === 0 && <p>{reason === 'hard' ? 'There is nothing easier for this with your equipment. Do fewer reps, or rest longer between sets.' : reason === 'easy' ? `There is nothing harder for this with your equipment. ${ex.harder}` : 'There is no good swap for this. Skip it today.'}</p>}
          {options.map((x) => (
            <button key={x.id} className="option" onClick={() => { swap(ex, x.id, always); setOpen(false) }}>
              <b>{x.name}</b><span>{loadText(x)}. {mainMuscles(x.figure).map((m) => NAMES[m]).join(', ')}</span>
            </button>
          ))}
          {options.length > 0 && <label className="check"><input type="checkbox" checked={always} onChange={(e) => setAlways(e.target.checked)} /> Use it every time from now on</label>}
        </>
      )}
    </div>
  )
}
