import { useState } from 'react'
import { minutesSpent, setsText, share, summary } from './share'
import { trainedDays } from './stats'
import { countDone, dateKey, emptied, fromKey, sessionDone, weekday } from './store'

const longDate = (d) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', ...(d.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) })

export default function History({ data, setData, lib, openDay }) {
  const { sessions } = data
  const [message, setMessage] = useState('')
  const remove = (key) => {
    if (!confirm(`Delete everything logged on ${longDate(fromKey(key))}? This cannot be undone.`)) return
    setData((d) => ({ ...d, sessions: { ...d.sessions, [key]: emptied(d.sessions[key]) } }))
    setMessage('Workout deleted.')
  }
  const keys = trainedDays(data).toReversed(), [shown, setShown] = useState(20)
  return (
    <>
      <header className="day">
        <h1>History</h1>
        <p>{keys.length ? `${keys.length} workout${keys.length === 1 ? '' : 's'} logged` : 'Nothing here yet. Mark a set as done and it will show up.'}</p>
        <p role="status">{message}</p>
      </header>
      <Month trained={new Set(keys)} openDay={openDay} />
      {keys.slice(0, shown).map((key) => <Past key={key} day={key} data={data} lib={lib} openDay={openDay} remove={remove} />)}
      {keys.length > shown && <button className="plain more" onClick={() => setShown(shown + 40)}>Show older workouts</button>}
    </>
  )
}

function Past({ day, data, lib, openDay, remove }) {
  const [told, setTold] = useState('')
  const s = data.sessions[day], min = minutesSpent(s)
  return (
    <details className="past">
      <summary>
        <b>{lib.workout(s.workoutId)?.name ?? 'Extra work'}</b>
        <span>{longDate(fromKey(day))}</span>
        <span>{sessionDone(s)} {sessionDone(s) === 1 ? 'set' : 'sets'}{min > 0 && `, about ${min} min`}</span>
      </summary>
      <ul>
        {Object.entries(s.sets).filter(([id, sets]) => lib.exercise(id) && countDone(sets)).map(([id]) => {
          const ex = lib.exercise(id)
          return <li key={id}><b>{ex.name}</b><span>{setsText(s, ex)}</span></li>
        })}
      </ul>
      {s.note && <p className="said">{s.note}</p>}
      <div className="past-tools">
        <button className="plain" onClick={() => openDay(day)}>Change</button>
        <button className="plain" onClick={async () => setTold(await share(summary(data, lib, day)))}>Share</button>
        <button className="plain" onClick={() => remove(day)}>Delete</button>
      </div>
      <p role="status">{told}</p>
    </details>
  )
}

// One month at a time. Any day up to today opens, to look back or to add a workout that was not logged.
function Month({ trained, openDay }) {
  const now = new Date(), today = dateKey(now), [back, setBack] = useState(0)
  const first = new Date(now.getFullYear(), now.getMonth() - back, 1), length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  const days = Array.from({ length }, (_, i) => dateKey(new Date(first.getFullYear(), first.getMonth(), i + 1))), count = days.filter((k) => trained.has(k)).length
  return (
    <section className="panel month">
      <div className="pager">
        <button className="plain" aria-label="Month before" onClick={() => setBack(back + 1)}>←</button>
        <h2 aria-live="polite">{first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h2>
        <button className="plain" aria-label="Month after" disabled={back === 0} onClick={() => setBack(back - 1)}>→</button>
      </div>
      <div className="days">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d}>{d}</span>)}
        {days.map((k, i) => <button key={k} style={i ? undefined : { gridColumnStart: weekday(first) + 1 }} disabled={k > today} className={trained.has(k) ? 'on' : undefined} aria-current={k === today ? 'date' : undefined}
          aria-label={`${longDate(fromKey(k))}${trained.has(k) ? ', trained' : ''}`} onClick={() => openDay(k)}>{i + 1}</button>)}
      </div>
      <p>{count} {count === 1 ? 'workout' : 'workouts'} this month. Tap a day to look back, or to add one you forgot to log.</p>
    </section>
  )
}
