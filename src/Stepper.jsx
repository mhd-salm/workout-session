import { useState } from 'react'

const MOST = 999
// A number with a button on each side. Tapping the number lets it be typed, and it counts as it is typed.
export default function Stepper({ value, by, unit, label, large, onChange }) {
  const [typed, setTyped] = useState(null) // what is in the box while typing, which may be empty for a moment
  const type = (text) => { setTyped(text); const n = Math.round(Number(text)); if (n >= 1) onChange(Math.min(n, MOST)) }
  return (
    <div className={large ? 'stepper large' : 'stepper'}>
      <button aria-label={`Fewer ${label}`} onClick={() => { setTyped(null); onChange(Math.max(1, value - by)) }}>−</button>
      <label><input type="number" inputMode="numeric" min="1" max={MOST} aria-label={label} value={typed ?? value} onFocus={(e) => e.target.select()} onChange={(e) => type(e.target.value)} onBlur={() => setTyped(null)} onKeyDown={(e) => { if (e.key === 'Enter') e.target.blur() }} /><span>{unit}</span></label>
      <button aria-label={`More ${label}`} onClick={() => { setTyped(null); onChange(Math.min(MOST, value + by)) }}>+</button>
    </div>
  )
}
