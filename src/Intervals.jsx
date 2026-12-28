import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Count, Figure, useAwake, useLeave, useTitle } from './Guide'
import { LEVELS, lengthOf, minutesFor, stepsOf } from './bursts'
import { speak, unlockSound } from './sound'

// Guided cardio, full screen. `save` gets the minutes once, however it is left.
export default function Intervals({ sore, voice, save, onClose }) {
  const box = useRef(null), saved = useRef(false), spent = useRef({})
  const [level, setLevel] = useState(LEVELS[0])
  const [at, setAt] = useState(-1) // -1 before the start
  const [clock, setClock] = useState({}) // { end } while running, { left } in seconds while paused
  const steps = stepsOf(level, sore), step = steps[at], next = steps[at + 1], over = at >= steps.length
  const got = minutesFor(spent.current)

  const go = (to) => { setAt(to); if (steps[to]) setClock({ end: Date.now() + steps[to].seconds * 1000 }) }
  // Counts the part of this step that was done.
  const count = () => {
    if (!step) return
    const left = clock.left ?? Math.max(0, (clock.end - Date.now()) / 1000)
    spent.current = { ...spent.current, [step.kind]: (spent.current[step.kind] ?? 0) + Math.max(0, step.seconds - left) }
  }
  const store = () => {
    const now = minutesFor(spent.current)
    if (!saved.current && now.hard > 0) { saved.current = true; save(now) }
  }
  const finish = () => { count(); store(); setAt(steps.length) }
  const forward = () => { if (at + 1 >= steps.length) finish(); else { count(); go(at + 1) } }
  const leave = () => { if (!over) { count(); store() } onClose() }
  useAwake()
  useLeave(box, leave)
  useTitle(box, at)

  const line = !voice || at < 0 ? '' : over ? 'Done. Good work.' : step.kind === 'work' ? `Go. ${step.name}.` : `${step.name}.${next?.kind === 'work' ? ` Next, ${next.name}.` : ''}`
  useEffect(() => { if (line) speak(line) }, [at, line])
  useEffect(() => () => speak(''), [])

  return createPortal(
    <dialog className="guide" ref={box} aria-label="Guided cardio" onCancel={(e) => { e.preventDefault(); leave() }}>
      <div className="guide-top">
        <progress max={steps.length} value={Math.max(0, at)} aria-label="Steps done" />
        <button aria-label="Leave the guided cardio" onClick={leave}>✕</button>
      </div>
      {at < 0 ? (
        <div className="guide-end">
          <h2 tabIndex={-1}>Short cardio</h2>
          <p>Short hard bursts with an easy march between them. No equipment and no jumping.</p>
          <div className="feel" role="group" aria-label="How hard">{LEVELS.map((l) => <button key={l.id} aria-pressed={l === level} onClick={() => setLevel(l)}>{l.name}</button>)}</div>
          <p>{lengthOf(level)} minutes: {level.rounds} bursts of {level.work} seconds, with {level.easy} seconds easy between them.</p>
          <p>In a burst you should only manage a few words. Start with Gentle if you are new to this, and move up when it feels fine.</p>
          <p className="mistake">Stop if you feel chest pain, dizzy or unwell. Ask a doctor first if you have a heart condition or have been told to avoid hard exercise.</p>
          <button className="log" onClick={() => { unlockSound(); go(0) }}>Start</button>
        </div>
      ) : over ? (
        <div className="guide-end">
          <h2 tabIndex={-1}>{(spent.current.cool ?? 0) > 0 ? 'Cardio done' : 'That is it for today'}</h2>
          <p role="status">{saved.current ? `Added to your cardio: ${got.hard} hard ${got.hard === 1 ? 'minute' : 'minutes'}, which count double. The easy marches are for getting your breath back.` : 'Too short to add to your cardio this time.'}</p>
          <button className="log" onClick={onClose}>Finish</button>
        </div>
      ) : (
        <>
          <header>
            <p>{step.kind === 'work' ? `Burst ${step.round} of ${level.rounds}` : next?.kind === 'work' ? `Next: ${next.name.toLowerCase()}` : 'Nearly there'}</p>
            <h2 tabIndex={-1}>{step.name}</h2>
          </header>
          <Figure key={step.figure} id={step.figure} name={step.name} />
          <div className="guide-foot">
            {clock.end ? <Count key={`${at}-${clock.end}`} end={clock.end} label={step.kind === 'work' ? 'Go hard' : 'Easy'} ticks onEnd={forward} />
              : <p className="count-big"><b>{Math.floor(clock.left / 60)}:{String(Math.ceil(clock.left) % 60).padStart(2, '0')}</b><span>Paused</span></p>}
            <p>{step.tip}</p>
            <div className="pair">
              <button className="plain" onClick={() => setClock(clock.end ? { left: Math.max(1, Math.ceil((clock.end - Date.now()) / 1000)) } : { end: Date.now() + clock.left * 1000 })}>{clock.end ? 'Pause' : 'Carry on'}</button>
              <button className="plain" onClick={forward}>Skip this</button>
            </div>
            <button className="plain" onClick={finish}>Stop here</button>
          </div>
        </>
      )}
    </dialog>, document.body)
}
