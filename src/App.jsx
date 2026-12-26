import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Cardio, EasyWeek, Missed, Protein, Sore } from './Cards'
import { CheckIn } from './PersonalPlan'
import { FEELS, aimFor, aimText, pastOf } from './adapt'
import { cloudReady, useCloud } from './cloud'
import { stageOn } from './coach'
import { FORMS } from './forms'
import Guide from './Guide'
import { DAYS, DEFAULT_KG, library, loadText } from './plan'
import { minutesSaved, pairUp } from './pairs'
import Plan, { target } from './PlanScreen'
import Progress from './Progress'
import Rate from './Rate'
import Settings from './Settings'
import { Shape, measuresAt, shapeOf } from './shape'
import { beep, speak, unlockSound } from './sound'
import { advice } from './stats'
import { change, countDone, dateKey, exportData, fromKey, lastTime, mergeBackup, readBackup, sessionDone, useStore, weekOf, weekday } from './store'
import Swap, { Offer } from './Swap'
import { TIMES, dayWorkout } from './today'

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// The 3D figure is a big download, so it only loads when an exercise is opened.
const Demo = lazy(() => import('./Demo'))

const longDate = (d) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
const unitOf = (ex) => (ex.unit === 'sec' ? 'sec' : 'reps')

// Drawn as lines on a 24 by 24 grid. Shown when the menu sits at the bottom of a phone.
const TABS = [
  ['workout', 'Workout', 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12'],
  ['progress', 'Progress', 'M4 20h16M7 16v-4M12 16V5M17 16V9'],
  ['plan', 'Plan', 'M5 6h14v14H5zM5 10h14M9 3v4M15 3v4'],
  ['history', 'History', 'M12 4a8 8 0 1 1 0 16a8 8 0 0 1 0-16M12 8v4l3 2'],
  ['settings', 'Settings', 'M4 7h8M18 7h2M4 17h2M12 17h8M15 4a3 3 0 1 1 0 6a3 3 0 0 1 0-6M9 14a3 3 0 1 1 0 6a3 3 0 0 1 0-6'],
]

export default function App() {
  const [data, setData, saveFailed] = useStore()
  const [tab, setTab] = useState('workout')
  const [timer, setTimer] = useState(null)
  const lib = useMemo(() => library(data, stageOn(data.plan, dateKey(new Date()))), [data])
  const cloud = useCloud(data, setData)
  // Each screen starts at its top.
  useLayoutEffect(() => { scrollTo(0, 0) }, [tab])
  const shape = useMemo(() => shapeOf(measuresAt(data.body)), [data.body])
  useLayoutEffect(() => { window.paint({ colour: data.colour, mode: data.mode }) }, [data.colour, data.mode])

  return (
    <div className="app">
      <nav className="tabs" aria-label="Main">
        {TABS.map(([id, label, icon]) => (
          <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => (tab === id ? scrollTo(0, 0) : setTab(id))}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icon} /></svg><span>{label}</span>
          </button>
        ))}
      </nav>
      {saveFailed && <p className="warning" role="alert">This browser is blocking storage, so your sets will not be saved.</p>}
      <main key={tab}>
        {tab === 'workout' && <Shape value={shape}><Workout data={data} setData={setData} openPlan={() => setTab('progress')} stopTimer={() => setTimer(null)} startRest={(s) => { unlockSound(); setTimer({ end: Date.now() + s * 1000 }) }}
          startWork={(s, name) => { unlockSound(); beep(880, 0.5); setTimer({ end: Date.now() + s * 1000, name }) }} /></Shape>}
        {tab === 'progress' && <Progress data={data} setData={setData} lib={lib} />}
        {tab === 'plan' && <Plan data={data} setData={setData} lib={lib} />}
        {tab === 'history' && <History data={data} setData={setData} lib={lib} cloud={cloud} />}
        {tab === 'settings' && <Settings data={data} setData={setData} lib={lib} />}
      </main>
      {timer && <Timer key={timer.end} end={timer.end} name={timer.name} onExtend={() => setTimer({ end: Math.max(timer.end, Date.now()) + 30000 })} onClose={() => setTimer(null)} />}
    </div>
  )
}

// `hold` keeps the same day, so a guided workout past midnight stays in one piece.
function useToday(hold) {
  const [today, setToday] = useState(() => dateKey(new Date()))
  useEffect(() => {
    if (hold) return
    const check = () => setToday(dateKey(new Date()))
    check()
    const id = setInterval(check, 30000)
    document.addEventListener('visibilitychange', check)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', check) }
  }, [hold])
  return today
}

function Workout({ data, setData, openPlan, stopTimer, startRest, startWork }) {
  const [guiding, setGuiding] = useState(false)
  const today = useToday(guiding)
  const [picked, setPicked] = useState(null)
  const selected = picked ?? today
  const date = fromKey(selected)
  // Sets follow the stage of the plan on the day shown.
  const lib = useMemo(() => library(data, stageOn(data.plan, selected)), [data, selected])
  const isFuture = selected > today

  const idFor = (key) => data.sessions[key]?.workoutId ?? lib.week[weekday(fromKey(key))]
  const workoutId = idFor(selected)
  const session = data.sessions[selected]
  const past = useMemo(() => pastOf(data), [data])
  const workout = useMemo(() => dayWorkout(lib, session, workoutId, { ...past, day: selected }), [lib, session, workoutId, past, selected])
  const canPair = workout ? pairUp(workout.exercises) : {}, pairs = data.pairs ? canPair : {}, saved = workout ? minutesSaved(workout.exercises, canPair) : 0
  const onDay = (id) => workout.exercises.find((ex) => ex.id === id)

  const patchSession = (fn) => setData((d) => {
    const current = d.sessions[selected] ?? { workoutId, sets: {} }
    return { ...d, sessions: { ...d.sessions, [selected]: { ...fn(current), at: Date.now() } } }
  })
  const setReps = (exId, index, reps) => patchSession((s) => {
    const sets = Array.from({ length: onDay(exId).sets }, (_, i) => s.sets[exId]?.[i] ?? null)
    sets[index] = reps
    return { ...s, sets: { ...s.sets, [exId]: sets }, kg: { ...s.kg, [exId]: s.kg?.[exId] ?? onDay(exId).kg } }
  })
  // Today's weight is also the one to start with next time.
  const setKg = (exId, kg) => {
    if (selected === today) change(setData)((d) => ({ kg: { ...d.kg, [exId]: kg } }))
    patchSession((s) => ({ ...s, kg: { ...s.kg, [exId]: kg } }))
  }
  const addSet = (ex, sets) => change(setData)((d) => ({ moreSets: { ...d.moreSets, [ex.id]: { kg: ex.kg, sets } } }))
  // Another exercise in place of a planned one, or null to go back. `always` changes the workout itself.
  const swap = (ex, to, always) => {
    if (always) change(setData)((d) => {
      const w = lib.workout(workoutId)
      return { workouts: { ...d.workouts, [workoutId]: { name: w.name, ...d.workouts[workoutId], items: w.exercises.map((x) => (x.id === ex.slot ? to : x.id)) } } }
    })
    patchSession((s) => { const { [ex.slot]: _, ...others } = s.swap ?? {}; const keep = to ?? (ex.calm ? ex.slot : null); return { ...s, swap: keep && !always ? { ...others, [ex.slot]: keep } : others } })
  }
  const setRate = (rate) => patchSession((s) => ({ ...s, rate }))
  const setFeel = (exId, feel) => patchSession((s) => ({ ...s, feel: { ...s.feel, [exId]: feel } }))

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
              aria-label={`${longDate(d)}, ${rest ? 'rest day' : lib.workout(idFor(key))?.name}`}
              onClick={() => setPicked(key === today ? null : key)}>
              <span>{DAYS[i].slice(0, 3)}</span>
              <b>{d.getDate()}</b>
              <i className={sessionDone(data.sessions[key]) ? 'mark logged' : rest ? 'mark' : 'mark due'} />
            </button>
          )
        })}
      </div>

      <header className={workout ? 'hero' : 'hero rest'}>
        <div className="hero-top">
          <div>
            <p>{selected === today ? `Today, ${longDate(date)}` : longDate(date)}</p>
            <h1>{workout ? workout.name : 'Rest day'}</h1>
            <p>{workout ? workout.focus : 'Walk, stretch, sleep well. Your muscles grow today.'}</p>
          </div>
          {workout && !isFuture && total > 0 && <Ring done={done} total={total} />}
        </div>
        {workout && (isFuture ? <p>Preview. You can log this on the day.</p>
          : total === 0 ? <p>{workout.calmed ? 'Everything here loads your sore joint. Pick another workout, or rest.' : 'No exercises yet. Add some in Plan.'}</p>
            : done === total ? <p><b>All done. Good work.</b></p> : (
              <>
                {workout.full > TIMES[0] && (
                  <div className="times" role="group" aria-label="Time you have">
                    {[[null, `Full, ${workout.full} min`], ...TIMES.filter((t) => t < workout.full).map((t) => [t, `${t} min`])].map(([t, label]) => (
                      <button key={label} aria-pressed={(session?.minutes ?? null) === t} onClick={() => patchSession((s) => ({ ...s, minutes: t }))}>{label}</button>
                    ))}
                  </div>
                )}
                {saved > 0 && (
                  <button className="pairs" role="switch" aria-checked={data.pairs} onClick={() => change(setData)((d) => ({ pairs: !d.pairs }))}>
                    <span><b>Pair exercises, save about {saved} min</b> Alternate two that use different muscles.</span><i />
                  </button>
                )}
                <button className="go" onClick={() => { unlockSound(); stopTimer(); if (data.voice) speak('Let\'s go'); setGuiding(true) }}>{done > 0 ? 'Continue workout' : 'Start workout'}</button>
              </>
            ))}
      </header>
      {!isFuture && (
        <label className="swap">
          Change workout
          <select value={workoutId} onChange={(e) => patchSession((s) => ({ ...s, workoutId: e.target.value }))}>
            {lib.workouts.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            {workout && !lib.workouts.some((w) => w.id === workoutId) && <option value={workoutId}>{workout.name} (as logged)</option>}
            <option value="rest">Rest day</option>
          </select>
        </label>
      )}
      {workout && !isFuture && done > 0 && (done >= total / 2 || session.rate) && <Rate workout={workout} session={session} past={past} dayKey={selected} lib={lib} setRate={setRate} />}
      {done === 0 && workout?.exercises.some((ex) => ex.aim || ex.eased) && <p className="note">{workout.exercises.some((ex) => ex.back) ? 'Welcome back. Today starts lighter after your time off, then builds back up.' : 'Set from how your last workouts went.'}</p>}
      {guiding && workout && <Guide pairs={pairs} workout={workout} session={session} past={past} dayKey={selected} lib={lib} voice={data.voice} onClose={() => setGuiding(false)}
        actions={{ setReps, setKg, setFeel, setRate, addSet, swap, warmedUp: (warmedUp) => patchSession((s) => ({ ...s, warmedUp })), cooled: () => patchSession((s) => ({ ...s, cooled: true })), setVoice: (voice) => change(setData)(() => ({ voice })) }} />}
      {selected === today && <>
        <Missed data={data} setData={setData} lib={lib} today={today} />
        <EasyWeek data={data} setData={setData} today={today} />
        {workout && <Sore data={data} setData={setData} today={today} calmed={workout.calmed} />}
        {!workout && <><Cardio data={data} setData={setData} today={today} /><Protein data={data} setData={setData} today={today} /></>}
      </>}
      {!workout && <CheckIn data={data} setData={setData} today={today} openPlan={openPlan} />}
      </div>

      {workout && (
        <div>
          <WarmUp startWork={startWork} key={`${selected}-${workoutId}-warmup`} steps={workout.warmup} done={!!session?.warmedUp} started={done > 0} readOnly={isFuture}
            onDone={(warmedUp) => patchSession((s) => ({ ...s, warmedUp }))} />
          <ExerciseList startWork={startWork} key={`${selected}-${workoutId}`} workout={workout} session={session}
            sessions={past.sessions} dayKey={selected} readOnly={isFuture}
            lib={lib} swap={swap} setReps={setReps} addSet={addSet} setKg={setKg} setFeel={setFeel} startRest={startRest} />
          <WarmUp cool startWork={startWork} key={`${selected}-${workoutId}-cool`} steps={workout.cool} done={!!session?.cooled} readOnly={isFuture}
            onDone={(cooled) => patchSession((s) => ({ ...s, cooled }))} />
          {selected === today && <Cardio data={data} setData={setData} today={today} />}
          {selected === today && <Protein data={data} setData={setData} today={today} />}
          <CheckIn data={data} setData={setData} today={today} openPlan={openPlan} />
        </div>
      )}
    </div>
  )
}

// How much of the workout is done.
function Ring({ done, total }) {
  return (
    <div className="ring" role="progressbar" aria-label="Sets done" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
      <svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="35" /><circle cx="40" cy="40" r="35" pathLength="1" strokeDasharray="1 1" strokeDashoffset={1 - done / total} opacity={done ? 1 : 0} /></svg>
      <span><b>{done}</b>of {total} sets</span>
    </div>
  )
}

// The moves before a workout, or with `cool` the stretches after it.
function WarmUp({ steps, done, started, readOnly, onDone, startWork, cool }) {
  const [open, setOpen] = useState(!done && !started && !cool)
  const [shown, setShown] = useState(steps[0].id)
  return (
    <section className={done ? 'exercise warmup complete' : 'exercise warmup'}>
      <h2>
        <button aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="badge" aria-hidden="true">{done ? '✓' : ''}</span>
          <span className="name">{cool ? 'Cool-down' : 'Warm-up'}</span>
          <span className="load">About {cool ? Math.round(steps.reduce((n, s) => n + (s.seconds + 10) * (s.sides ? 2 : 1), 0) / 60) : steps.length < 5 ? 3 : 5} min</span>
          <span className="target">{cool ? `${steps.length} gentle stretches, if you like` : `${steps.length} easy moves before you lift`}</span>
          <span className="count">{done ? 'Done' : ''}</span>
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
                    {!readOnly && step.amount.includes(' sec') && <button className="start" onClick={() => startWork(parseInt(step.amount), step.name)}>Start {step.amount}</button>}
                  </div>
                )}
              </li>
            ))}
          </ul>
          {!readOnly && (
            <button className="log" onClick={() => { onDone(!done); setOpen(done) }}>{done ? 'Undo' : cool ? 'Cool-down done' : 'Warm-up done'}</button>
          )}
        </div>
      )}
    </section>
  )
}

function ExerciseList({ workout, session, sessions, dayKey, readOnly, lib, swap, setReps, addSet, setKg, setFeel, startRest, startWork }) {
  const isDone = (ex) => countDone(session?.sets[ex.id]) >= ex.sets
  const [open, show] = useState(() => workout.exercises.find((ex) => !isDone(ex))?.id ?? null)
  // Closing a long exercise above moves the page, so bring the newly opened one back into view.
  const list = useRef(null), before = useRef(null)
  const setOpen = (id) => { before.current = rowOf(id)?.getBoundingClientRect().top ?? null; show(id) }
  const rowOf = (id) => list.current.children[workout.exercises.findIndex((ex) => ex.id === id)]
  useLayoutEffect(() => {
    const row = rowOf(open), was = before.current
    before.current = null
    if (!row || was === null) return
    // First keep the row where it was on the screen, then glide to it if that is out of view.
    scrollBy({ top: row.getBoundingClientRect().top - was, behavior: 'instant' })
    if (was < 0 || was > innerHeight * 0.4) row.scrollIntoView({ behavior: calm() ? 'instant' : 'smooth' })
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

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
    <ol className="exercises" ref={list}>
      {workout.exercises.map((ex, i) => (
        <Exercise key={ex.id} number={i + 1} startWork={startWork} ex={ex} addSet={(n) => addSet(ex, n)} feel={session?.feel?.[ex.id]} setKg={(kg) => setKg(ex.id, kg)} setFeel={(f) => setFeel(ex.id, f)} sets={session?.sets[ex.id]} last={lastTime(sessions, ex.id, dayKey)}
          open={open === ex.id} onToggle={() => setOpen(open === ex.id ? null : ex.id)}
          readOnly={readOnly} log={(i, reps) => log(ex, i, reps)}
          offer={(level) => <Offer ex={ex} lib={lib} level={level} taken={workout.taken} sore={workout.sore} swap={(from, to, always) => { swap(from, to, always); setOpen(to) }} />}
          swapper={!readOnly && !ex.extra && <Swap ex={ex} lib={lib} taken={workout.taken} sore={workout.sore} swap={(from, to, always) => { swap(from, to, always); setOpen(to ?? from.slot) }} />} />
      ))}
    </ol>
  )
}

function Exercise({ number, ex, sets, last, feel, open, onToggle, readOnly, log, addSet, setKg, setFeel, startWork, swapper, offer }) {
  const done = countDone(sets), weighted = ex.load !== 'body'
  const tip = advice(ex, last), form = FORMS[ex.figure]
  return (
    <li className={done >= ex.sets ? 'exercise complete' : 'exercise'}>
      <h2>
        <button aria-expanded={open} onClick={onToggle}>
          <span className="badge" aria-hidden="true">{done >= ex.sets ? '✓' : number}</span>
          <span className="name">{ex.name}</span>
          <span className="load">{loadText(ex)}</span>
          <span className="target">{ex.aim ? aimText(ex) : target(ex)}</span>
          <span className="count">{done}/{ex.sets}</span>
        </button>
      </h2>
      {open && (
        <div className="detail">
          {ex.figure && <Suspense fallback={<div className="demo-loading">Loading the 3D figure…</div>}><Demo key={ex.figure} id={ex.figure} name={ex.name} avoid={form[2]} /></Suspense>}
          {last && <p className="last">Last time: {last.sets.map((r) => r ?? '–').join(', ')} {unitOf(ex)}{weighted && ` with ${loadText({ ...ex, kg: last.kg })}`}</p>}
          {tip && (
            <div className="harder now">
              <p>{tip.text}{tip.harder && ` ${ex.harder}`}</p>
              {tip.sets && !readOnly && <button onClick={() => addSet(tip.sets)}>Do {tip.sets} sets</button>}
              {tip.level && !readOnly && done === 0 && offer(tip.level)}
              {tip.kg && !readOnly && ex.kg !== tip.kg && <button onClick={() => setKg(tip.kg)}>Use {tip.kg} kg</button>}
            </div>
          )}
          {!tip?.harder && <p className="harder"><b>{weighted ? 'No heavier weight?' : `When every set reaches ${ex.reps[1]}:`}</b> {ex.harder}</p>}
          {weighted && !readOnly && <Weight ex={ex} setKg={setKg} />}
          {!readOnly && Array.from({ length: ex.sets }, (_, i) => (
            <SetRow key={`${i}-${ex.kg}`} index={i} ex={ex} startWork={ex.unit === 'sec' && i === Array.from({ length: ex.sets }, (_, n) => sets?.[n] ?? null).indexOf(null) ? startWork : null} logged={sets?.[i] ?? null}
              suggested={aimFor(ex, i)} log={(reps) => log(i, reps)} />
          ))}
          {!readOnly && done > 0 && (
            <div className="feel" role="group" aria-label="How did it feel?">
              <span>How did it feel?</span>
              {FEELS.map(([id, label]) => <button key={id} aria-pressed={feel === id} onClick={() => setFeel(feel === id ? 'right' : id)}>{label}</button>)}
            </div>
          )}
          {form && (
            <dl className="form">
              {['Set up', 'Move', 'Avoid'].map((label, i) => <div key={label}><dt>{label}</dt><dd>{form[i]}</dd></div>)}
            </dl>
          )}
          {swapper}
        </div>
      )}
    </li>
  )
}

function Weight({ ex, setKg }) {
  return (
    <div className="set weight">
      <span>Weight</span>
      <div className="stepper">
        <button aria-label={`Less weight, ${ex.name}`} disabled={!ex.down} onClick={() => setKg(ex.down)}>−</button>
        <output><b>{ex.kg}</b> kg{ex.load === 'pair' ? ' each' : ''}</output>
        <button aria-label={`More weight, ${ex.name}`} disabled={!ex.up} onClick={() => setKg(ex.up)}>+</button>
      </div>
    </div>
  )
}

function SetRow({ index, ex, logged, suggested, log, startWork }) {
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
      {startWork && <button className="start" onClick={() => startWork(value, ex.name)}>Start {value} sec{ex.side ? ', each side' : ''}</button>}
    </div>
  )
}

// Counts down a rest, or a timed step when it has a name.
function Timer({ end, name, onExtend, onClose }) {
  const [now, setNow] = useState(Date.now)
  const alerted = useRef(false)
  const left = Math.max(0, Math.ceil((end - now) / 1000))

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [])
  useEffect(() => {
    if (name && left > 0 && left <= 5) beep(660, 0.12)
    if (left > 0 || alerted.current) return
    alerted.current = true
    navigator.vibrate?.([200, 100, 200])
    if (!name) beep()
  }, [left, name])
  // A timed step outlasts most phones' screen timeout, which would silence the countdown.
  useEffect(() => {
    if (!name) return
    const lock = navigator.wakeLock?.request('screen').catch(() => null)
    return () => { lock?.then((l) => l?.release()) }
  }, [name])

  return (
    <aside className="timer" aria-label={name ? 'Step timer' : 'Rest timer'}>
      <b>{left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : name ? 'Done' : 'Go'}</b>
      <span role="status">{name ?? (left ? 'Rest' : 'Next set')}</span>
      {!name && <button onClick={onExtend}>+30 sec</button>}
      <button onClick={onClose}>{!left ? 'Close' : name ? 'Stop' : 'Skip'}</button>
    </aside>
  )
}

function History({ data, setData, lib, cloud }) {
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
  const keys = Object.keys(sessions).filter((k) => sessionDone(sessions[k]) > 0).sort().reverse(), [shown, setShown] = useState(20)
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
      {cloudReady && <Account cloud={cloud} />}
      {keys.slice(0, shown).map((key) => {
        const s = sessions[key]
        return (
          <details className="past" key={key}>
            <summary>
              <b>{lib.workout(s.workoutId)?.name ?? 'Extra work'}</b>
              <span>{longDate(fromKey(key))}</span>
              <span>{sessionDone(s)} {sessionDone(s) === 1 ? 'set' : 'sets'}</span>
            </summary>
            <ul>
              {Object.entries(s.sets).filter(([id, sets]) => lib.exercise(id) && countDone(sets)).map(([id, sets]) => {
                const ex = lib.exercise(id)
                return <li key={id}><b>{ex.name}</b><span>{sets.map((r) => r ?? '–').join(', ')} {unitOf(ex)}{ex.load !== 'body' && ` with ${loadText({ ...ex, kg: s.kg?.[id] ?? DEFAULT_KG })}`}</span></li>
              })}
            </ul>
          </details>
        )
      })}
      {keys.length > shown && <button className="plain more" onClick={() => setShown(shown + 40)}>Show older workouts</button>}
    </>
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
