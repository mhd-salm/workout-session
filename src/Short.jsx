import { useEffect, useRef, useState } from 'react'
import { Warm, useAwake, useLeave } from './Guide'
import { SHORT, balanceLevel, minutesOfShort } from './quick'
import { speak } from './sound'
import { dateKey, fromKey, weekOf } from './store'

// The list of short sessions.
export function Shorts({ data, today, start, open }) {
  const done = data.short[today] ?? {}, level = balanceLevel(data.short), older = data.plan?.age === 'over64'
  const balanced = weekOf(fromKey(today)).filter((d) => data.short[dateKey(d)]?.balance).length
  return (
    <details className="panel shorts" open={open}>
      <summary><h2>Short sessions</h2></summary>
      {SHORT.map((s) => (
        <button key={s.id} className="option" onClick={() => start(s.id)}>
          <b>{done[s.id] ? '✓ ' : ''}{s.name}, {minutesOfShort(s.steps(level))} min</b>
          <span>{s.id === 'balance' && older ? `Aim for 3 days a week. ${balanced} so far this week.` : s.what}</span>
        </button>
      ))}
    </details>
  )
}

// One short session, full screen. `save` is only called when it was done to the end.
export default function Short({ id, data, voice, save, onClose }) {
  const box = useRef(null), kind = SHORT.find((s) => s.id === id), [steps] = useState(() => kind.steps(balanceLevel(data.short))), [done, setDone] = useState(false)
  useAwake()
  useLeave(box, onClose)
  useEffect(() => () => speak(''), [])
  useEffect(() => { if (done) box.current.querySelector('h2')?.focus() }, [done])
  return (
    <dialog className="guide" ref={box} aria-label={kind.name} onCancel={(e) => { e.preventDefault(); onClose() }}>
      <div className="guide-top"><span>{kind.name}</span><button aria-label="Leave this session" onClick={onClose}>✕</button></div>
      {!done ? <Warm title={kind.name} quit="Stop here" steps={steps} say={(t) => { if (voice) speak(t) }} onDone={(all) => { if (all) { save({ [id]: 1 }); setDone(true) } else onClose() }} /> : (
        <div className="guide-end">
          <h2 tabIndex={-1}>{kind.name} done</h2>
          {id === 'balance' ? (
            <>
              <p>How steady were you? Your answer sets how hard the next one is.</p>
              <button className="log" onClick={() => { save({ steady: 1 }); onClose() }}>Steady</button>
              <button className="plain" onClick={() => { save({ steady: -1 }); onClose() }}>I needed the wall a lot</button>
              <button className="plain" onClick={onClose}>In between</button>
            </>
          ) : <button className="log" onClick={onClose}>Finish</button>}
        </div>
      )}
    </dialog>
  )
}
