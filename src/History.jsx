import { useState } from 'react'
import { cloudReady } from './cloud'
import { DEFAULT_KG, loadText } from './plan'
import { minutesSpent, share, spreadsheet, summary } from './share'
import { trainedDays } from './stats'
import { countDone, dateKey, emptied, exportData, fromKey, mergeBackup, readBackup, saveFile, sessionDone, weekday } from './store'

const longDate = (d) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', ...(d.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) })

export default function History({ data, setData, lib, cloud, openDay }) {
  const { sessions } = data
  const [message, setMessage] = useState('')
  const restore = async (e) => {
    const input = e.target
    const file = input.files[0]
    if (!file) return
    try {
      const backup = readBackup(await file.text())
      setData((d) => mergeBackup(d, backup))
      setMessage('Backup added to your log.')
    } catch {
      setMessage('That file is not a gym backup. Nothing was changed.')
    }
    input.value = ''
  }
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
        <div className="backup">
          {keys.length > 0 && <button onClick={() => exportData(data)}>Export backup</button>}
          <label>Restore backup<input type="file" accept=".json,application/json" onChange={restore} /></label>
          {keys.length > 0 && <button className="second" onClick={() => saveFile(`workouts-${dateKey(new Date())}.csv`, spreadsheet(data, lib), 'text/csv')}>Save as spreadsheet</button>}
        </div>
        <p role="status">{message}</p>
      </header>
      <Month trained={new Set(keys)} openDay={openDay} />
      {cloudReady && <Account cloud={cloud} />}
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
        {Object.entries(s.sets).filter(([id, sets]) => lib.exercise(id) && countDone(sets)).map(([id, sets]) => {
          const ex = lib.exercise(id)
          return <li key={id}><b>{ex.name}</b><span>{sets.map((r) => r ?? '–').join(', ')} {ex.unit === 'sec' ? 'sec' : 'reps'}{ex.load !== 'body' && ` with ${loadText({ ...ex, kg: s.kg?.[id] ?? DEFAULT_KG })}`}</span></li>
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

// Signing in with an emailed link, so there is no password to keep.
function Account({ cloud }) {
  const [sent, setSent] = useState('')
  const send = async (e) => {
    e.preventDefault()
    const email = new FormData(e.target).get('email')
    setSent('Sending…')
    try { await cloud.signIn(email); setSent('Check your email and open the link on this device.') } catch { setSent('That did not work. Check the address, or try again in a few minutes.') }
  }
  return (
    <section className="panel account">
      <h2>Phone and computer</h2>
      {cloud.email ? (
        <>
          <p>Signed in as {cloud.email}. <span role="status">{cloud.status}</span></p>
          <div className="backup"><button onClick={cloud.sync}>Sync now</button><button onClick={cloud.signOut}>Sign out</button></div>
        </>
      ) : (
        <form onSubmit={send}>
          <p>Sign in on both to share one log. Photos are not included.</p>
          <label className="field">Email<input name="email" type="email" autoComplete="email" required /></label>
          <button className="log">Email me a link</button>
          <p role="status">{sent || cloud.status}</p>
        </form>
      )}
    </section>
  )
}
