import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { FORMS } from './forms'
import { DAYS, LOADS, WORKOUTS, findExercise, findWorkout, workoutForDay } from './plan'
import { countDone, dateKey, exportData, fromKey, lastTime, mergeBackup, readBackup, sessionDone, useStore, weekOf, weekday } from './store'

// The 3D figure is a big download, so it only loads when an exercise is opened.
const Demo = lazy(() => import('./Demo'))

const longDate = (d) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
const unitOf = (ex) => (ex.unit === 'sec' ? 'sec' : 'reps')
const target = (ex) =>
  `${ex.sets} sets of ${ex.reps[0]} to ${ex.reps[1]} ${unitOf(ex)}${ex.side ? ' each side' : ''}`

export default function App() {
  const [data, setData, saveFailed] = useStore()
  const [tab, setTab] = useState('workout')
  const [timer, setTimer] = useState(null)

  return (
    <div className="app">
      <nav className="tabs" aria-label="Main">
        {[['workout', 'Workout'], ['plan', 'Plan'], ['history', 'History']].map(([id, label]) => (
          <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>{label}</button>
        ))}
      </nav>
      {saveFailed && <p className="warning" role="alert">This browser is blocking storage, so your sets will not be saved.</p>}
      <main>
        {tab === 'workout' && <Workout data={data} setData={setData} startRest={(s) => { unlockSound(); setTimer({ end: Date.now() + s * 1000 }) }} />}
        {tab === 'plan' && <Plan data={data} setData={setData} />}
        {tab === 'history' && <History data={data} setData={setData} />}
      </main>
      {timer && <RestTimer key={timer.end} end={timer.end} onExtend={() => setTimer({ end: Math.max(timer.end, Date.now()) + 30000 })} onClose={() => setTimer(null)} />}
    </div>
  )
}

function useToday() {
  const [today, setToday] = useState(() => dateKey(new Date()))
  useEffect(() => {
    const check = () => setToday(dateKey(new Date()))
    const id = setInterval(check, 30000)
    document.addEventListener('visibilitychange', check)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', check) }
  }, [])
  return today
}

function Workout({ data, setData, startRest }) {
  const today = useToday()
  const [picked, setPicked] = useState(null)
  const selected = picked ?? today
  const date = fromKey(selected)
  const isFuture = selected > today

  const idFor = (key) => data.sessions[key]?.workoutId ?? workoutForDay(weekday(fromKey(key)), data.restDays) ?? 'rest'
  const workoutId = idFor(selected)
  const workout = findWorkout(workoutId)
  const session = data.sessions[selected]

  const patchSession = (fn) => setData((d) => {
    const current = d.sessions[selected] ?? { workoutId, sets: {} }
    return { ...d, sessions: { ...d.sessions, [selected]: fn(current) } }
  })
  const setReps = (exId, index, reps) => patchSession((s) => {
    const sets = Array.from({ length: findExercise(exId).sets }, (_, i) => s.sets[exId]?.[i] ?? null)
    sets[index] = reps
    return { ...s, sets: { ...s.sets, [exId]: sets } }
  })

  const total = workout?.exercises.reduce((n, ex) => n + ex.sets, 0) ?? 0
  const done = workout?.exercises.reduce((n, ex) => n + countDone(session?.sets[ex.id]), 0) ?? 0

  return (
    <div className="columns">
      <div className="side">
      <div className="week" role="group" aria-label="Choose a day">
        {weekOf(fromKey(today)).map((d, i) => {
          const key = dateKey(d)
          const rest = idFor(key) === 'rest'
          return (
            <button key={key} aria-pressed={key === selected} aria-current={key === today ? 'date' : undefined}
              aria-label={`${longDate(d)}, ${rest ? 'rest day' : findWorkout(idFor(key)).name}`}
              onClick={() => setPicked(key === today ? null : key)}>
              <span>{DAYS[i].slice(0, 3)}</span>
              <b>{d.getDate()}</b>
              <i className={sessionDone(data.sessions[key]) ? 'mark logged' : rest ? 'mark' : 'mark due'} />
            </button>
          )
        })}
      </div>

      <header className="day">
        <p>{selected === today ? `Today, ${longDate(date)}` : longDate(date)}</p>
        <h1>{workout ? workout.name : 'Rest day'}</h1>
        <p>{workout ? workout.focus : 'Walk, stretch, sleep well. Your muscles grow today.'}</p>
        {!isFuture && (
          <label className="swap">
            Change workout
            <select value={workoutId} onChange={(e) => patchSession((s) => ({ ...s, workoutId: e.target.value }))}>
              {WORKOUTS.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              <option value="rest">Rest day</option>
            </select>
          </label>
        )}
      </header>

      {workout && (isFuture ? <p className="note">Preview. You can log this on the day.</p> : (
        <div className="progress">
          <progress max={total} value={done} aria-label="Sets done" />
          <span>{done === total ? 'All done. Good work.' : `${done} of ${total} sets`}</span>
        </div>
      ))}
      </div>

      {workout && (
        <div>
          <WarmUp key={`${selected}-${workoutId}-warmup`} steps={workout.warmup} done={!!session?.warmedUp} started={done > 0} readOnly={isFuture}
            onDone={(warmedUp) => patchSession((s) => ({ ...s, warmedUp }))} />
          <ExerciseList key={`${selected}-${workoutId}`} workout={workout} session={session}
            sessions={data.sessions} dayKey={selected} readOnly={isFuture}
            setReps={setReps} startRest={startRest} />
        </div>
      )}
    </div>
  )
}

function WarmUp({ steps, done, started, readOnly, onDone }) {
  const [open, setOpen] = useState(!done && !started)
  const [shown, setShown] = useState(steps[0].id)
  return (
    <section className={done ? 'exercise warmup complete' : 'exercise warmup'}>
      <h2>
        <button aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="name">Warm-up</span>
          <span className="load">About 5 min</span>
          <span className="target">{steps.length} easy moves before you lift</span>
          <span className="count">{done ? '✓ Done' : ''}</span>
        </button>
      </h2>
      {open && (
        <div className="detail">
          <ul>
            {steps.map((step) => (
              <li key={step.id}>
                <button aria-expanded={shown === step.id} onClick={() => setShown(shown === step.id ? null : step.id)}>
                  <span>{step.name}</span><b>{step.amount}</b>
                </button>
                {shown === step.id && (
                  <div className="move">
                    <Suspense fallback={<div className="demo-loading">Loading the 3D figure…</div>}><Demo id={step.id} name={step.name} /></Suspense>
                    <p>{step.tip}</p>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {!readOnly && (
            <button className="log" onClick={() => { onDone(!done); setOpen(done) }}>{done ? 'Undo' : 'Warm-up done'}</button>
          )}
        </div>
      )}
    </section>
  )
}

function ExerciseList({ workout, session, sessions, dayKey, readOnly, setReps, startRest }) {
  const isDone = (ex) => countDone(session?.sets[ex.id]) >= ex.sets
  const [open, setOpen] = useState(() => workout.exercises.find((ex) => !isDone(ex))?.id ?? null)

  const log = (ex, index, reps) => {
    const wasLogged = session?.sets[ex.id]?.[index] != null
    setReps(ex.id, index, reps)
    if (reps == null || wasLogged) return
    const finished = countDone(session?.sets[ex.id]) + 1 >= ex.sets
    const next = workout.exercises.find((x) => x.id !== ex.id && !isDone(x))
    if (finished) setOpen(next?.id ?? null)
    if (!finished || next) startRest(ex.rest)
  }

  return (
    <ol className="exercises">
      {workout.exercises.map((ex) => (
        <Exercise key={ex.id} ex={ex} sets={session?.sets[ex.id]} last={lastTime(sessions, ex.id, dayKey)}
          open={open === ex.id} onToggle={() => setOpen(open === ex.id ? null : ex.id)}
          readOnly={readOnly} log={(i, reps) => log(ex, i, reps)} />
      ))}
    </ol>
  )
}

function Exercise({ ex, sets, last, open, onToggle, readOnly, log }) {
  const done = countDone(sets)
  const maxedOut = last && last.sets.length >= ex.sets && last.sets.every((r) => r != null && r >= ex.reps[1])
  return (
    <li className={done >= ex.sets ? 'exercise complete' : 'exercise'}>
      <h2>
        <button aria-expanded={open} onClick={onToggle}>
          <span className="name">{ex.name}</span>
          <span className="load">{LOADS[ex.load]}</span>
          <span className="target">{target(ex)}</span>
          <span className="count">{done}/{ex.sets}</span>
        </button>
      </h2>
      {open && (
        <div className="detail">
          <Suspense fallback={<div className="demo-loading">Loading the 3D figure…</div>}><Demo id={ex.id} name={ex.name} avoid={FORMS[ex.id][2]} /></Suspense>
          {last && <p className="last">Last time: {last.sets.map((r) => r ?? '–').join(', ')} {unitOf(ex)}</p>}
          <p className={maxedOut ? 'harder now' : 'harder'}>
            <b>{maxedOut ? 'Time to make it harder:' : `When every set reaches ${ex.reps[1]}:`}</b> {ex.harder}
          </p>
          {!readOnly && Array.from({ length: ex.sets }, (_, i) => (
            <SetRow key={i} index={i} ex={ex} logged={sets?.[i] ?? null}
              suggested={last?.sets[i] ?? ex.reps[0]} log={(reps) => log(i, reps)} />
          ))}
          <dl className="form">
            {['Set up', 'Move', 'Avoid'].map((label, i) => <div key={label}><dt>{label}</dt><dd>{FORMS[ex.id][i]}</dd></div>)}
          </dl>
        </div>
      )}
    </li>
  )
}

function SetRow({ index, ex, logged, suggested, log }) {
  const [draft, setDraft] = useState(suggested)
  const value = logged ?? draft
  const step = ex.unit === 'sec' ? 5 : 1
  const change = (by) => {
    const next = Math.max(1, value + by)
    setDraft(next)
    if (logged != null) log(next)
  }
  const label = `set ${index + 1}`
  return (
    <div className={logged != null ? 'set done' : 'set'}>
      <span>Set {index + 1}</span>
      <div className="stepper">
        <button aria-label={`Fewer ${unitOf(ex)}, ${label}`} onClick={() => change(-step)}>−</button>
        <output><b>{value}</b> {unitOf(ex)}</output>
        <button aria-label={`More ${unitOf(ex)}, ${label}`} onClick={() => change(step)}>+</button>
      </div>
      <button className="log" aria-pressed={logged != null} aria-label={`Done, ${label}`} onClick={() => log(logged != null ? null : value)}>
        {logged != null ? '✓ Done' : 'Done'}
      </button>
    </div>
  )
}

function RestTimer({ end, onExtend, onClose }) {
  const [now, setNow] = useState(Date.now)
  const alerted = useRef(false)
  const left = Math.max(0, Math.ceil((end - now) / 1000))

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [])
  useEffect(() => {
    if (left > 0 || alerted.current) return
    alerted.current = true
    navigator.vibrate?.([200, 100, 200])
    beep()
  }, [left])

  return (
    <aside className="timer" aria-label="Rest timer">
      <b>{left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Go'}</b>
      <span role="status">{left ? 'Rest' : 'Next set'}</span>
      <button onClick={onExtend}>+30 sec</button>
      <button onClick={onClose}>{left ? 'Skip' : 'Close'}</button>
    </aside>
  )
}

// Phones only play sound once a tap has started it, so the Done button calls this.
let ctx
function unlockSound() {
  try {
    ctx ??= new AudioContext()
    ctx.resume()
  } catch { /* sound is optional */ }
}

function beep() {
  if (!ctx) return
  try {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    gain.gain.value = 0.15
    osc.frequency.value = 880
    osc.connect(gain).connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.35)
  } catch { /* sound is optional */ }
}

function Plan({ data, setData }) {
  const { restDays } = data
  // Always two rest days: picking a new one replaces the one chosen longest ago.
  const chooseRest = (day) => {
    if (!restDays.includes(day)) setData((d) => ({ ...d, restDays: [d.restDays[1], day] }))
  }
  return (
    <>
      <header className="day">
        <h1>Your week</h1>
        <p>Five workouts, two rest days. Tap a day to make it a rest day instead.</p>
      </header>
      <div className="restdays" role="group" aria-label="Rest days">
        {DAYS.map((name, i) => (
          <button key={name} aria-pressed={restDays.includes(i)} aria-label={name} onClick={() => chooseRest(i)}>
            {name.slice(0, 3)}<span>{restDays.includes(i) ? 'Rest' : 'Train'}</span>
          </button>
        ))}
      </div>
      <div className="plandays">
      {DAYS.map((name, i) => {
        const w = findWorkout(workoutForDay(i, restDays))
        return (
          <section className="planday" key={name}>
            <h2>{name} <span>{w ? w.name : 'Rest'}</span></h2>
            {w && (
              <ul>
                <li><b>Warm-up</b><span>{w.warmup.length} easy moves, about 5 min</span></li>
                {w.exercises.map((ex) => (
                  <li key={ex.id}><b>{ex.name}</b><span>{target(ex)}, {LOADS[ex.load].toLowerCase()}</span></li>
                ))}
              </ul>
            )}
          </section>
        )
      })}
      </div>
    </>
  )
}

function History({ data, setData }) {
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
  const keys = Object.keys(sessions).filter((k) => sessionDone(sessions[k]) > 0).sort().reverse()
  return (
    <>
      <header className="day">
        <h1>History</h1>
        <p>{keys.length ? `${keys.length} workout${keys.length === 1 ? '' : 's'} logged` : 'Nothing here yet. Mark a set as done and it will show up.'}</p>
        <div className="backup">
          {keys.length > 0 && <button onClick={() => exportData(data)}>Export backup</button>}
          <label>Restore backup<input type="file" accept=".json,application/json" onChange={restore} /></label>
        </div>
        <p role="status">{message}</p>
      </header>
      {keys.map((key) => {
        const s = sessions[key]
        return (
          <details className="past" key={key}>
            <summary>
              <b>{findWorkout(s.workoutId)?.name ?? 'Extra work'}</b>
              <span>{longDate(fromKey(key))}</span>
              <span>{sessionDone(s)} {sessionDone(s) === 1 ? 'set' : 'sets'}</span>
            </summary>
            <ul>
              {Object.entries(s.sets).filter(([id, sets]) => findExercise(id) && countDone(sets)).map(([id, sets]) => (
                <li key={id}><b>{findExercise(id).name}</b><span>{sets.map((r) => r ?? '–').join(', ')} {unitOf(findExercise(id))}</span></li>
              ))}
            </ul>
          </details>
        )
      })}
    </>
  )
}
