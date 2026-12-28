import { useState } from 'react'
import { FEELS, adapt, aimText } from './adapt'
import Note from './Note'
import { share } from './share'
import { advice, newBests } from './stats'
import { countDone, lastTime } from './store'
import { result } from './WeekReport'

const LATER = '9999' // after every logged day
const WHY = {
  easy: 'Got it. Your next workouts ask for more.',
  right: 'Got it. Your next workouts go up in small steps.',
  hard: 'Got it. Your next workouts ease off a little.',
}

// Asks how the whole workout felt, then shows what that changes.
export default function Rate({ workout, session, past, dayKey, lib, setRate, setNote, earned, reached, text, picture }) {
  const rate = session?.rate, [told, setTold] = useState('')
  // An easy week or a tired day does not count towards later goals.
  const light = workout.exercises.some((ex) => ex.light)
  const next = !rate || light ? [] : workout.exercises.filter((ex) => countDone(session.sets[ex.id])).map((x) => {
    const ex = adapt(lib.exercise(x.id, undefined, workout.exercises.indexOf(x)), past, LATER), tip = advice(ex, lastTime(past.sessions, ex.id, LATER))
    return { ex, more: tip?.kg ? ` Try ${tip.kg} kg${ex.sure ? '' : ' if you have it'}.` : tip?.harder ? ' Ready for a harder version.' : tip?.level === 'hard' ? ' An easier version is on offer.' : '' }
  })
  const bests = light ? [] : newBests(past.sessions, workout.exercises, dayKey)
  return (
    <section className="rate">
      {bests.length > 0 && <div className="bests"><b>{bests.length === 1 ? 'New best today' : `${bests.length} new bests today`}</b><ul className="wins">{bests.map(({ ex, from, to }) => <li key={ex.id}><b>{ex.name}</b><span>{result(ex, to)}, up from {result(ex, from)}</span></li>)}</ul></div>}
      {earned.length > 0 && <div className="bests"><b>{earned.length === 1 ? 'New badge' : 'New badges'}</b><p>{earned.join(', ')}</p></div>}
      {reached.length > 0 && <div className="bests"><b>{reached.length === 1 ? 'Goal reached' : 'Goals reached'}</b><p>{reached.join(', ')}</p></div>}
      <div className="feel" role="group" aria-label="How was the whole workout?">
        <span><b>How was the whole workout?</b></span>
        {FEELS.map(([id, label]) => <button key={id} aria-pressed={rate === id} onClick={() => setRate(id)}>{label}</button>)}
      </div>
      <p role="status">{light ? 'This is an easier workout, so your usual goals stay as they were.' : rate ? WHY[rate] : 'Your next workouts change to match your answer.'}</p>
      {next.length > 0 && (
        <details>
          <summary>See what is next</summary>
          <ul className="wins">{next.map(({ ex, more }) => <li key={ex.id}><b>{ex.name}</b><span>{aimText(ex)}.{more}</span></li>)}</ul>
          {Object.keys(session.feel ?? {}).length > 0 && <p>Exercises you rated on their own follow that answer instead.</p>}
        </details>
      )}
      <Note label="Note about this workout" placeholder="Slept badly, felt strong, short on time…" value={session?.note} save={setNote} />
      <div className="pair">
        <button className="plain" onClick={async () => setTold(await share(text()))}>Share as text</button>
        <button className="plain" onClick={async () => setTold(await picture())}>Share a picture</button>
      </div>
      {told && <p role="status">{told}</p>}
    </section>
  )
}
