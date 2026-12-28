import { useMemo, useState } from 'react'
import { GROUPS, buildWorkout, readyGroups } from './mix'
import { useFirst } from './focus'
import { library } from './plan'

// Pick muscles and minutes, and get a workout for today.
export default function Builder({ data, lib, today, use, onClose }) {
  const ready = useMemo(() => readyGroups(data, lib), [data, lib])
  const [groups, setGroups] = useState(() => (ready.length ? ready : GROUPS.map(([id]) => id)).slice(0, 3)), [minutes, setMinutes] = useState(30), [mix, setMix] = useState(0), [keep, setKeep] = useState(false)
  const ids = useMemo(() => buildWorkout(data, library(data), groups, minutes, today, mix), [data, groups, minutes, today, mix])
  const box = useFirst()
  const names = GROUPS.filter(([id]) => groups.includes(id)).map(([, name]) => name.toLowerCase())
  const name = groups.length === GROUPS.length ? 'Whole body mix' : names.join(', ').replace(/, ([^,]*)$/, ' and $1').replace(/^./, (c) => c.toUpperCase())
  return (
    <section ref={box} className="panel builder">
      <h2 tabIndex={-1}>Build a workout</h2>
      <h3>What to train</h3>
      <div className="joints" role="group" aria-label="What to train">
        {GROUPS.map(([id, label]) => <button key={id} className="plain" aria-pressed={groups.includes(id)} onClick={() => setGroups(groups.includes(id) ? groups.filter((g) => g !== id) : [...groups, id])}>{label}{!ready.includes(id) && <small>still resting</small>}</button>)}
      </div>
      <h3>How long</h3>
      <div className="feel" role="group" aria-label="How long">{[15, 30, 45].map((n) => <button key={n} aria-pressed={minutes === n} onClick={() => setMinutes(n)}>{n} min</button>)}</div>
      {ids.length ? <><h3>{name}</h3><ol className="built" role="status">{ids.map((id) => <li key={id}>{lib.exercise(id).name}</li>)}</ol></> : <p role="status">{groups.length ? 'Nothing fits. Pick more muscles or more time.' : 'Pick at least one.'}</p>}
      {ids.length > 0 && <>
        <label className="check"><input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} /> Keep it in my workouts too</label>
        <button className="log" onClick={() => use({ name: name.slice(0, 40), items: ids, warm: groups.every((g) => g === 'legs' || g === 'core') ? 'legs' : 'push' }, keep)}>Use this today</button>
        <button className="plain" onClick={() => setMix(mix + 1)}>Show me another mix</button>
      </>}
      <button className="plain" onClick={onClose}>Close</button>
    </section>
  )
}
