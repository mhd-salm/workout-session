import { useEffect, useRef, useState } from 'react'
import { FEELS, aimFor, effort } from './adapt'
import { Demo } from './Figures'
import { FORMS } from './forms'
import { loadText } from './plan'
import { beep, speak, unlockSound } from './sound'
import { advice } from './stats'
import { minutesSpent } from './share'
import { countDone, lastTime } from './store'
import { nextUp, restBetween } from './pairs'
import Note from './Note'
import Rate from './Rate'
import Stepper from './Stepper'
import Swap, { Offer } from './Swap'

export const Figure = (props) => <Demo brief {...props} />
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const READY = 5 // seconds to get into position

// Seconds left until `end`, calling `onEnd` once when it gets there.
function useCountdown(end, onEnd, ticks) {
  const [now, setNow] = useState(Date.now)
  const finish = useRef(onEnd)
  finish.current = onEnd
  const left = Math.max(0, Math.ceil((end - now) / 1000))
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(id)
  }, [])
  useEffect(() => {
    if (left > 0) { if (ticks && left <= 5) beep(660, 0.12); return }
    // A background tab may arrive here late, which is fine.
    navigator.vibrate?.([200, 100, 200])
    beep()
    finish.current()
  }, [left, ticks])
  return left
}

export function Count({ end, label, ticks, onEnd }) {
  const left = useCountdown(end, onEnd, ticks)
  return <p className="count-big" role="timer" aria-label={`${label}, ${left} seconds left`}><b>{clock(left)}</b><span>{label}</span></p>
}

// A timed hold: get ready, hold, then the other side when there is one.
export function Hold({ seconds, sides, onDone, onStop, say }) {
  const parts = sides ? [['Get ready', READY], ['Hold, first side', seconds], ['Switch sides', READY], ['Hold, second side', seconds]] : [['Get ready', READY], ['Go', seconds]]
  const [at, setAt] = useState(0)
  const [end, setEnd] = useState(() => Date.now() + parts[0][1] * 1000)
  const next = () => { if (at + 1 === parts.length) return onDone(); setEnd(Date.now() + parts[at + 1][1] * 1000); setAt(at + 1) }
  useEffect(() => { say?.(parts[at][0].replace(', first side', '').replace(', second side', '')) }, [at]) // eslint-disable-line react-hooks/exhaustive-deps
  return <><Count key={at} end={end} label={parts[at][0]} ticks={at % 2 === 1} onEnd={next} /><button type="button" className="plain" onClick={onStop}>Stop</button></>
}

export function useAwake(on = true) {
  useEffect(() => {
    if (!on) return
    let lock, closed = false
    const ask = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then((l) => { if (closed) l.release(); else lock = l }, () => {}) }
    ask()
    document.addEventListener('visibilitychange', ask)
    return () => { closed = true; document.removeEventListener('visibilitychange', ask); lock?.release() }
  }, [on])
}

// Moves the focus to the title when the step changes, so a screen reader reads out what is next.
export function useTitle(box, step) {
  const was = useRef(step)
  useEffect(() => { if (was.current !== step) box.current?.querySelector('h2')?.focus({ preventScroll: true }); was.current = step }, [step]) // eslint-disable-line react-hooks/exhaustive-deps
}

// Opens a full-screen dialog. The phone's back button leaves it instead of the app.
export function useLeave(box, onLeave) {
  const close = useRef(onLeave)
  close.current = onLeave
  useEffect(() => {
    const dialog = box.current, leave = () => close.current()
    dialog.showModal()
    dialog.querySelector('h2')?.focus() // instead of the first button
    history.pushState({ guide: true }, '')
    addEventListener('popstate', leave)
    return () => { removeEventListener('popstate', leave); dialog.close(); if (history.state?.guide) history.back() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
}

// A list of moves, one at a time: the warm-up, the cool-down, or a short session. `onDone` gets whether it was done to the end.
export function Warm({ steps, onDone, cool, say, title = cool ? 'Cool-down' : 'Warm-up', quit = cool ? 'Finish stretching' : 'Skip warm-up' }) {
  const top = useRef(null)
  const [at, setAt] = useState(0)
  const [holding, setHolding] = useState(false)
  const step = steps[at], timed = step.amount.includes(' sec')
  useEffect(() => { say(`${step.name}. ${step.amount.replace(' sec', ' seconds')}`) }, [at]) // eslint-disable-line react-hooks/exhaustive-deps
  const next = () => { setHolding(false); if (at + 1 === steps.length) onDone(true); else setAt(at + 1) }
  useTitle(top, at)
  return (
    <>
      <header ref={top}><p>{title}, {at + 1} of {steps.length}</p><h2 tabIndex={-1}>{step.name}</h2></header>
      <Figure key={step.id} id={step.id} name={step.name} />
      <div className="guide-foot">
        {holding ? <Hold key={at} say={say} seconds={parseInt(step.amount)} sides={step.sides} onDone={next} onStop={() => setHolding(false)} /> : (
          <>
            <p className="big">{step.amount}</p>
            <p>{step.tip}</p>
            {timed ? <button className="log" onClick={() => { unlockSound(); setHolding(true) }}>Start {step.amount}</button> : <button className="log" onClick={next}>Done</button>}
            <div className="row">
              {at > 0 && <button className="plain" onClick={() => setAt(at - 1)}>Back</button>}
              {timed && <button className="plain" onClick={next}>Skip this</button>}
              <button className="plain" onClick={() => onDone(false)}>{quit}</button>
            </div>
          </>
        )}
      </div>
    </>
  )
}

function Work({ ex, index, say, last, log, setKg, setTough, addSet, skip, swapper, offer, note, setNote }) {
  const suggested = aimFor(ex, index)
  const [value, setValue] = useState(suggested)
  const [holding, setHolding] = useState(false)
  const timed = ex.unit === 'sec', unit = timed ? 'sec' : 'reps', by = timed ? 5 : 1, tip = advice(ex, last), form = FORMS[ex.figure]
  if (holding) return <Hold say={say} seconds={value} sides={ex.side} onDone={() => log(value)} onStop={() => setHolding(false)} />
  return (
    <>
      {index === 0 && tip && (
        <div className="harder now">
          <p>{tip.text}{tip.harder && ` ${ex.harder}`}</p>
          {tip.sets && <button onClick={() => addSet(ex, tip.sets)}>Do {tip.sets} sets</button>}
          {tip.harder && !ex.tough && <button onClick={() => setTough(ex, true)}>Do the harder version</button>}
          {tip.level && offer(tip.level)}
          {tip.kg && ex.kg !== tip.kg && <button onClick={() => setKg(ex.id, tip.kg)}>Use {tip.kg} kg</button>}
        </div>
      )}
      {ex.tough && <p><b>Harder version:</b> {ex.harder}</p>}
      <Stepper large value={value} by={by} label={unit} unit={`${unit}${ex.side ? ' each side' : ''}`} onChange={setValue} />
      <p className="hint">{ex.aim ? `Aim for ${suggested}.` : `Aim for ${ex.reps[0]} to ${ex.reps[1]}.`}{last && ` Last time: ${last.sets.map((r) => r ?? '–').join(', ')}.`} {effort(ex)}</p>
      {note && <p className="said">{note}</p>}
      {timed
        ? <><button className="log" onClick={() => { unlockSound(); setHolding(true) }}>Start {value} sec</button><button className="plain" onClick={() => log(value)}>I did it without the timer</button></>
        : <button className="log" onClick={() => { unlockSound(); log(value) }}>Done</button>}
      <details>
        <summary>How to do it, notes and swaps</summary>
        {form && <dl className="form">{['Set up', 'Move', 'Avoid'].map((label, i) => <div key={label}><dt>{label}</dt><dd>{form[i]}</dd></div>)}</dl>}
        {ex.tough && index === 0 && <button className="plain" onClick={() => setTough(ex, false)}>Back to the usual version</button>}
        {!ex.added && swapper}
        <Note label="Your note for this exercise" placeholder="For example: feet against the sofa" value={note} save={setNote} />
        <button className="plain" onClick={skip}>Skip this exercise</button>
      </details>
    </>
  )
}

// The whole workout, one step at a time. Everything is saved as it happens, so it can be left and continued.
export default function Guide({ workout, pairs, session, past, dayKey, lib, voice, notes, rating, actions, onClose }) {
  const { setReps, setKg, setFeel, setRate, setTough, addSet, swap, warmedUp, cooled, setVoice, setExNote } = actions, say = (text) => { if (voice) speak(text) }
  const box = useRef(null)
  const doneOf = (ex) => countDone(session?.sets[ex.id])
  const [warm, setWarm] = useState(() => !session?.warmedUp && !workout.exercises.some((ex) => doneOf(ex) > 0))
  const [rest, setRest] = useState(null) // { end, after }, where after is an exercise just finished
  const [cooling, setCooling] = useState(false)
  const [skipped, setSkipped] = useState([])
  const [weighing, setWeighing] = useState(false)
  useAwake()

  useLeave(box, onClose)

  const open = (ex) => !skipped.includes(ex.slot) && doneOf(ex) < ex.sets
  const ex = nextUp(workout.exercises, pairs, open, doneOf), partner = ex && workout.exercises.find((x) => x.slot === pairs[ex.slot] && open(x))
  const index = ex ? Array.from({ length: ex.sets }, (_, i) => session?.sets[ex.id]?.[i] ?? null).indexOf(null) : 0
  const total = workout.exercises.reduce((n, x) => n + x.sets, 0), done = workout.exercises.reduce((n, x) => n + doneOf(x), 0)
  const log = (value) => {
    const last = doneOf(ex) + 1 >= ex.sets, more = !last || workout.exercises.some((x) => x.id !== ex.id && open(x))
    setReps(ex.id, index, value)
    // What follows once this set counts.
    const plus = (x) => doneOf(x) + (x === ex), next = nextUp(workout.exercises, pairs, (x) => open(x) && plus(x) < x.sets, plus)
    const logged = { ex, index, value }
    setRest(more ? { logged, end: Date.now() + restBetween(workout.exercises, pairs, ex, next) * 1000, after: last ? ex : null, moved: next !== ex } : { logged, end: 0, after: ex })
  }
  const after = rest?.after
  useTitle(box, `${ex?.id} ${index} ${!!rest} ${warm} ${cooling}`)
  // What the voice says, once each time it changes. The steps of a warm-up or a hold say their own.
  const line = warm || cooling ? '' : !ex ? 'Workout done. Good work.' : rest ? (after || rest.moved ? `Rest. Next, ${ex.name}.` : 'Rest.')
    : `${index === 0 || partner ? `${ex.name}. ` : ''}${ex.sets > 1 && index === ex.sets - 1 ? 'Last set.' : `Set ${index + 1} of ${ex.sets}.`} ${aimFor(ex, index)} ${ex.unit === 'sec' ? 'seconds' : 'reps'}${ex.side ? ' each side' : ''}.`
  useEffect(() => { if (voice && line) speak(line) }, [voice, line])
  useEffect(() => () => speak(''), [])
  const feel = after && (
    <div className="feel" role="group" aria-label={`How did ${after.name} feel?`}>
      <span>How did {after.name.toLowerCase()} feel?{after.unit !== 'sec' && ' How many more good reps could you do?'}</span>
      {FEELS.map(([id, label, means]) => <button key={id} aria-pressed={session?.feel?.[after.id] === id} onClick={() => setFeel(after.id, id)}>{label}{after.unit !== 'sec' && <small>{means}</small>}</button>)}
    </div>
  )
  const oops = rest?.logged && (
    <div className="row today">
      <p role="status">Logged {rest.logged.value} {rest.logged.ex.unit === 'sec' ? 'sec' : 'reps'}.</p>
      <button className="plain" onClick={() => { setReps(rest.logged.ex.id, rest.logged.index, null); setRest(null) }}>Undo</button>
    </div>
  )

  return (
    <dialog className="guide" ref={box} aria-label="Guided workout" onCancel={(e) => { e.preventDefault(); onClose() }}>
      <div className="guide-top">
        <progress max={total || 1} value={done} aria-label="Sets done" />
        <span>{done}/{total}</span>
        <button className="voice" aria-pressed={voice} onClick={() => { if (voice) speak(''); else speak('Voice on'); setVoice(!voice) }}>Voice {voice ? 'on' : 'off'}</button>
        <button aria-label="Leave the guided workout" onClick={onClose}>✕</button>
      </div>
      {cooling ? <Warm key="cool" cool say={say} steps={workout.cool} onDone={() => { cooled(); setCooling(false) }} /> : warm ? <Warm say={say} steps={workout.warmup} onDone={() => { warmedUp(true); setWarm(false) }} /> : !ex ? (
        <div className="guide-end">
          <h2 tabIndex={-1}>{done === total ? 'Workout done' : 'That is it for today'}</h2>
          <p>{done} {done === 1 ? 'set' : 'sets'} logged{minutesSpent(session) > 0 && `, about ${minutesSpent(session)} min`}.</p>
          {oops}
          {done > 0 && <Rate workout={workout} session={session} past={past} dayKey={dayKey} lib={lib} setRate={setRate} {...rating} />}
          {skipped.length > 0 && done < total && <button className="plain" onClick={() => setSkipped([])}>Go back to what I skipped</button>}
          {done > 0 && (session?.cooled ? <p>✓ Stretches done</p> : <button className="plain" onClick={() => { unlockSound(); setCooling(true) }}>Stretch for a few minutes</button>)}
          <button className="log" onClick={onClose}>Finish</button>
        </div>
      ) : (
        <>
          <header>
            <p>{rest ? (after || rest.moved ? `Next: ${ex.name.toLowerCase()}, set ${index + 1} of ${ex.sets}` : `Next: set ${index + 1} of ${ex.sets}`) : `Set ${index + 1} of ${ex.sets}`}</p>
            <h2 tabIndex={-1}>{ex.name}</h2>
            {ex.load === 'body' ? !partner && <p>No weight</p> : <button className="weigh" aria-expanded={weighing} aria-label={`${loadText(ex)}, change the weight`} onClick={() => setWeighing(!weighing)}>{loadText(ex)}</button>}
            {partner && <p>Paired with {partner.name.toLowerCase()}</p>}
            {weighing && ex.load !== 'body' && (
              <div className="stepper">
                <button aria-label="Less weight" disabled={!ex.down} onClick={() => setKg(ex.id, ex.down)}>−</button>
                <output><b>{ex.kg}</b> kg{ex.load === 'pair' ? ' each' : ''}</output>
                <button aria-label="More weight" disabled={!ex.up} onClick={() => setKg(ex.id, ex.up)}>+</button>
              </div>
            )}
          </header>
          {ex.figure ? <Figure key={ex.figure} id={ex.figure} name={ex.name} /> : <div />}
          <div className="guide-foot">
            {rest ? (
              <>
                <Count key={rest.end} end={rest.end} label="Rest" onEnd={() => setRest(null)} />
                {oops}
                {feel}
                <div className="pair">
                  <button className="plain" onClick={() => setRest({ ...rest, end: Math.max(rest.end, Date.now()) + 30000 })}>+30 sec</button>
                  <button className="log" onClick={() => setRest(null)}>Skip rest</button>
                </div>
              </>
            ) : (
              <Work say={say} key={`${ex.id}-${index}-${ex.kg}`} ex={ex} index={index} last={lastTime(past.sessions, ex.id, dayKey)} log={log} setKg={setKg} setTough={setTough} addSet={addSet}
                note={notes[ex.id]} setNote={(text) => setExNote(ex.id, text)}
                skip={() => setSkipped([...skipped, ex.slot])}
                offer={(level) => <Offer ex={ex} lib={lib} level={level} taken={workout.taken} sore={workout.sore} swap={swap} />}
                swapper={<Swap key={ex.id} ex={ex} lib={lib} taken={workout.taken} sore={workout.sore} swap={swap} />} />
            )}
          </div>
        </>
      )}
    </dialog>
  )
}
