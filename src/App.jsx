import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { CheckDue, Cardio, EasyWeek, Missed, Protein, Sore } from './Cards'
import { CheckIn } from './PersonalPlan'
import { earnedOn } from './badges'
import { FEELS, aimFor, aimText, effort, lightOn, pastOf } from './adapt'
import { useCloud } from './cloud'
import { stageOn } from './coach'
import { Demo } from './Figures'
import { FORMS } from './forms'
import { goalsReached } from './targets'
import Builder from './Builder'
import EditToday from './EditToday'
import { useReturn } from './focus'
import Guide, { useAwake } from './Guide'
import History from './History'
import Intervals from './Intervals'
import Note from './Note'
import { DAYS, library, loadText } from './plan'
import { minutesSaved, pairUp } from './pairs'
import Plan, { target } from './PlanScreen'
import Progress from './Progress'
import Rate from './Rate'
import Settings from './Settings'
import { Shape, measuresAt, shapeOf } from './shape'
import { picture, summary } from './share'
import Short, { Shorts } from './Short'
import { beep, loud, mute, speak, unlockSound } from './sound'
import { advice, trainedDays } from './stats'
import { addCardio, change, countDone, dateKey, fromKey, kgAt, lastTime, sessionDone, useStore, weekOf, weekday } from './store'
import Stepper from './Stepper'
import Swap, { Offer } from './Swap'
import { TIMES, dayWorkout } from './today'
import { useToday } from './useToday'
import Welcome from './Welcome'

// Set by the shortcuts on the app's icon, see manifest.webmanifest.
const asked = new URLSearchParams(location.search).get('go')
if (asked) history.replaceState(null, '', location.pathname + location.hash)

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

const longDate = (d) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', ...(d.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) })
const PAUSE = 20 * 60 // seconds between two sets that no longer count as one workout
const PLAIN = { added: [], out: [], order: [] } // no changes for that day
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
  const [tab, setTab] = useState(asked === 'progress' ? asked : 'workout')
  const [part, setPart] = useState('overview') // of Progress
  const [day, setDay] = useState(null) // a day opened from History
  const [timer, setTimer] = useState(null)
  const lib = useMemo(() => library(data, stageOn(data.plan, dateKey(new Date()))), [data])
  const cloud = useCloud(data, setData)
  // Each screen starts at its top.
  useLayoutEffect(() => { scrollTo(0, 0) }, [tab])
  const shape = useMemo(() => shapeOf(measuresAt(data.body)), [data.body])
  useLayoutEffect(() => { window.paint({ colour: data.colour, mode: data.mode }) }, [data.colour, data.mode])
  useLayoutEffect(() => mute(!data.sound), [data.sound])
  useEffect(() => loud(data.loud), [data.loud])
  // Asks the browser not to clear the log when space runs low. Some only agree once the app is used.
  const any = trainedDays(data).length > 0
  useEffect(() => { if (any) navigator.storage?.persist?.().catch(() => {}) }, [any])
  const openProgress = (where) => { setPart(where); setTab('progress') }

  return (
    <div className="app">
      <nav className="tabs" aria-label="Main">
        {TABS.map(([id, label, icon]) => (
          <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => { setDay(null); if (tab === id) scrollTo(0, 0); else setTab(id) }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icon} /></svg><span>{label}</span>
          </button>
        ))}
      </nav>
      {saveFailed && <p className="warning" role="alert">This browser is blocking storage, so your sets will not be saved.</p>}
      <main key={tab}>
        {tab === 'workout' && !any && !data.welcomed && !data.settingsAt && <Welcome data={data} setData={setData} />}
        {tab === 'workout' && <Shape value={shape}><Workout from={day} data={data} setData={setData} openPlan={() => openProgress('overview')} openChecks={() => openProgress('body')} stopTimer={() => setTimer(null)} startRest={(s) => { unlockSound(); setTimer({ end: Date.now() + s * 1000 }) }}
          startWork={(s, name) => { unlockSound(); beep(880, 0.5); setTimer({ end: Date.now() + s * 1000, name }) }} /></Shape>}
        {tab === 'progress' && <Progress data={data} setData={setData} lib={lib} part={part} setPart={setPart} />}
        {tab === 'plan' && <Plan data={data} setData={setData} lib={lib} />}
        {tab === 'history' && <History data={data} setData={setData} lib={lib} openDay={(key) => { setDay(key); setTab('workout') }} />}
        {tab === 'settings' && <Settings data={data} setData={setData} lib={lib} cloud={cloud} />}
      </main>
      {timer && <Timer key={timer.end} end={timer.end} name={timer.name} onExtend={() => setTimer({ end: Math.max(timer.end, Date.now()) + 30000 })} onClose={() => setTimer(null)} />}
    </div>
  )
}

function Workout({ from, data, setData, openPlan, openChecks, stopTimer, startRest, startWork }) {
  const [guiding, setGuiding] = useState(false), [cardio, setCardio] = useState(false), [short, setShort] = useState(null), [tool, setTool] = useState(null)
  const today = useToday(guiding || cardio || !!short)
  const editor = useReturn(tool === 'edit'), builder = useReturn(tool === 'build')
  const [picked, setPicked] = useState(from === today ? null : from)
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
  // Adds up the time between sets. Anything after a long pause, or on another day, starts again from a minute.
  const clocked = (s) => { if (selected !== today) return s; const now = Date.now(), since = (now - (s.last ?? 0)) / 1000; return { ...s, last: now, spent: Math.round((s.spent ?? 0) + (since < PAUSE ? Math.max(0, since) : 60)) } }
  const setReps = (exId, index, reps) => patchSession((was) => {
    const s = reps != null && was.sets[exId]?.[index] == null ? clocked(was) : was
    const sets = Array.from({ length: onDay(exId).sets }, (_, i) => s.sets[exId]?.[i] ?? null)
    sets[index] = reps
    const own = s.loads?.[exId], loads = own && { ...s.loads, [exId]: sets.map((r, i) => (r == null ? null : i === index ? own[i] ?? onDay(exId).kg : own[i] ?? null)) }
    return { ...s, sets: { ...s.sets, [exId]: sets }, ...(loads && { loads }), kg: { ...s.kg, [exId]: s.kg?.[exId] ?? onDay(exId).kg }, ...((onDay(exId).tough || s.tough) && { tough: { ...s.tough, [exId]: !!onDay(exId).tough } }) }
  })
  // Today's weight is also the one to start with next time, unless it is only a lighter last set. Sets already done keep theirs.
  const setKg = (exId, kg) => {
    const ex = onDay(exId), before = countDone(session?.sets[exId]), dropped = before > 0 && before >= ex.sets - 1 && kg < ex.kg
    if (selected === today && !dropped) change(setData)((d) => ({ kg: { ...d.kg, [exId]: kg } }))
    patchSession((s) => ({ ...s, kg: { ...s.kg, [exId]: kg }, ...(countDone(s.sets[exId]) && { loads: { ...s.loads, [exId]: s.sets[exId].map((r, i) => (r == null ? null : kgAt(s, exId, i))) } }) }))
  }
  const addSet = (ex, sets) => change(setData)((d) => ({ moreSets: { ...d.moreSets, [ex.id]: { kg: ex.kg, sets } } }))
  // The version of an exercise its `harder` line describes, or the usual one again.
  const setTough = (ex, on) => change(setData)((d) => { const { [ex.id]: _, ...others } = d.tougher; return { tougher: on ? { ...others, [ex.id]: ex.load === 'body' ? 0 : ex.kg } : others } })
  // A workout made for today. It is only listed with the others when it is to be kept.
  const useBuilt = (w, keep) => { const id = `mix-${Date.now().toString(36)}`; change(setData)((d) => ({ workouts: { ...d.workouts, [id]: { ...w, gone: !keep } }, sessions: { ...d.sessions, [today]: { sets: {}, ...d.sessions[today], workoutId: id, minutes: null, ...PLAIN, at: Date.now() } } })); setTool(null) }
  // Another exercise in place of a planned one, or null to go back. `always` changes the workout itself.
  const swap = (ex, to, always) => {
    if (always) change(setData)((d) => {
      const w = lib.workout(workoutId)
      return { workouts: { ...d.workouts, [workoutId]: { name: w.name, ...d.workouts[workoutId], items: w.exercises.map((x) => (x.id === ex.slot ? to : x.id)) } } }
    })
    patchSession((s) => { const { [ex.slot]: _, ...others } = s.swap ?? {}; const keep = to ?? (ex.calm ? ex.slot : null); return { ...s, swap: keep && !always ? { ...others, [ex.slot]: keep } : others } })
  }
  const setNote = (note) => patchSession((s) => ({ ...s, note }))
  const setExNote = (id, note) => change(setData)((d) => ({ notes: { ...d.notes, [id]: note } }))
  const setWarm = (warmedUp) => patchSession((s) => ({ ...(warmedUp ? clocked(s) : s), warmedUp }))
  const setCooled = (cooled) => patchSession((s) => ({ ...(cooled && sessionDone(s) ? clocked(s) : s), cooled }))
  const setRate = (rate) => patchSession((s) => ({ ...s, rate }))
  const setFeel = (exId, feel) => patchSession((s) => ({ ...s, feel: { ...s.feel, [exId]: feel } }))

  const total = workout?.exercises.reduce((n, ex) => n + ex.sets, 0) ?? 0
  const done = workout?.exercises.reduce((n, ex) => n + countDone(session?.sets[ex.id]), 0) ?? 0
  const earned = useMemo(() => (done ? earnedOn(data, lib, selected) : []), [data, lib, selected, done])
  const reached = useMemo(() => (done ? goalsReached(data, lib, selected) : []), [data, lib, selected, done])
  const rating = { earned, reached, setNote, text: () => summary(data, lib, selected), picture: () => picture(data, lib, selected) }
  const begin = () => { unlockSound(); stopTimer(); if (data.voice) speak('Let\'s go'); setGuiding(true) }
  useEffect(() => { if (asked === 'start' && !from && total > done) setGuiding(true) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const saveShort = (what) => setData((d) => ({ ...d, short: { ...d.short, [today]: { ...d.short[today], ...what, at: Date.now() } } }))
  const shorts = selected === today && <Shorts data={data} today={today} open={!workout} start={(id) => { unlockSound(); stopTimer(); setShort(id) }} />

  return (
    <div className="columns">
      <div className="side">
      <div className="week" role="group" aria-label="Choose a day">
        {weekOf(date).map((d, i) => {
          const key = dateKey(d)
          const rest = idFor(key) === 'rest'
          return (
            <button key={key} aria-pressed={key === selected} aria-current={key === today ? 'date' : undefined}
              aria-label={`${longDate(d)}, ${rest ? 'rest day' : lib.workout(idFor(key))?.name}`}
              onClick={() => { setPicked(key === today ? null : key); setTool(null) }}>
              <span>{DAYS[i].slice(0, 3)}</span>
              <b>{d.getDate()}</b>
              <i className={sessionDone(data.sessions[key]) ? 'mark logged' : rest ? 'mark' : 'mark due'} />
            </button>
          )
        })}
      </div>

      {!weekOf(fromKey(today)).some((d) => dateKey(d) === selected) && <button className="plain back" onClick={() => setPicked(null)}>Back to today</button>}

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
                    {[...TIMES.filter((t) => t < workout.full).map((t) => [t, `${t} min`]), [null, `Full, ${workout.full} min`]].map(([t, label]) => (
                      <button key={label} aria-pressed={(session?.minutes ?? null) === t} onClick={() => patchSession((s) => ({ ...s, minutes: t }))}>{label}</button>
                    ))}
                  </div>
                )}
                {selected === today && !lightOn(data.easyFrom, today) && (
                  <button className="pairs" role="switch" aria-checked={!!session?.tired} onClick={() => patchSession((s) => ({ ...s, tired: !s.tired, light: !s.tired }))}>
                    <span><b>Tired or slept badly? Take it easier</b> About half the sets. Your next workouts stay as planned.</span><i />
                  </button>
                )}
                {saved >= 3 && (
                  <button className="pairs" role="switch" aria-checked={data.pairs} onClick={() => change(setData)((d) => ({ pairs: !d.pairs }))}>
                    <span><b>Pair exercises, save about {saved} min</b> Alternate two that use different muscles.</span><i />
                  </button>
                )}
                <button className="go" onClick={begin}>{done > 0 ? 'Continue workout' : 'Start workout'}</button>
              </>
            ))}
      </header>
      {!isFuture && (
        <label className="swap">
          Change workout
          <select value={workoutId} onChange={(e) => patchSession((s) => ({ ...s, ...PLAIN, workoutId: e.target.value }))}>
            {lib.workouts.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            {workout && !lib.workouts.some((w) => w.id === workoutId) && <option value={workoutId}>{workout.name}</option>}
            <option value="rest">Rest day</option>
          </select>
        </label>
      )}
      {!isFuture && (
        <div className="tools">
          {workout && <button ref={editor} className="plain" aria-expanded={tool === 'edit'} onClick={() => setTool(tool === 'edit' ? null : 'edit')}>Change exercises</button>}
          {selected === today && <button ref={builder} className="plain" aria-expanded={tool === 'build'} onClick={() => setTool(tool === 'build' ? null : 'build')}>Build a workout</button>}
        </div>
      )}
      {tool === 'edit' && workout && !isFuture && <EditToday workout={workout} session={session} lib={lib} patch={patchSession} onClose={() => setTool(null)} />}
      {tool === 'build' && selected === today && <Builder data={data} lib={lib} today={today} use={useBuilt} onClose={() => setTool(null)} />}
      {workout && !isFuture && done > 0 && (done >= total / 2 || session.rate) && <Rate workout={workout} session={session} past={past} dayKey={selected} lib={lib} setRate={setRate} {...rating} />}
      {done === 0 && workout?.exercises.some((ex) => ex.aim || ex.eased) && <p className="note">{workout.exercises.some((ex) => ex.back) ? 'Welcome back. Today starts lighter after your time off, then builds back up.' : session?.tired ? 'An easier version for today.' : 'Set from how your last workouts went.'}</p>}
      {guiding && workout && <Guide pairs={pairs} workout={workout} session={session} past={past} dayKey={selected} lib={lib} voice={data.voice} notes={data.notes} rating={rating} onClose={() => setGuiding(false)}
        actions={{ setReps, setKg, setFeel, setRate, setTough, addSet, swap, setExNote, warmedUp: setWarm, cooled: () => setCooled(true), setVoice: (voice) => change(setData)(() => ({ voice })) }} />}
      {cardio && <Intervals sore={Object.keys(data.sore)} voice={data.voice} onClose={() => setCardio(false)} save={(m) => setData((d) => ({ ...d, cardio: { ...d.cardio, [today]: addCardio(d.cardio[today], m) } }))} />}
      {short && <Short id={short} data={data} voice={data.voice} save={saveShort} onClose={() => setShort(null)} />}
      {selected === today && <>
        <Missed data={data} setData={setData} lib={lib} today={today} />
        <EasyWeek data={data} setData={setData} today={today} />
        {workout && <Sore data={data} setData={setData} today={today} calmed={workout.calmed} />}
        {!workout && <><CheckDue data={data} today={today} openProgress={openChecks} /><Cardio start={() => { stopTimer(); setCardio(true) }} data={data} setData={setData} today={today} /><Protein data={data} setData={setData} today={today} /></>}
      </>}
      {!workout && <CheckIn data={data} setData={setData} today={today} openPlan={openPlan} />}
      </div>

      {workout && (
        <div>
          <WarmUp startWork={startWork} key={`${selected}-${workoutId}-warmup`} steps={workout.warmup} done={!!session?.warmedUp} readOnly={isFuture}
            onDone={setWarm} />
          <ExerciseList startWork={startWork} key={`${selected}-${workoutId}`} workout={workout} session={session}
            sessions={past.sessions} dayKey={selected} readOnly={isFuture}
            lib={lib} swap={swap} setTough={setTough} setReps={setReps} addSet={addSet} setKg={setKg} setFeel={setFeel} notes={data.notes} setExNote={setExNote} startRest={selected === today ? startRest : null} stopTimer={stopTimer} />
          <WarmUp cool startWork={startWork} key={`${selected}-${workoutId}-cool`} steps={workout.cool} done={!!session?.cooled} readOnly={isFuture}
            onDone={setCooled} />
          {shorts}
          {selected === today && <Cardio start={() => { stopTimer(); setCardio(true) }} data={data} setData={setData} today={today} />}
          {selected === today && <Protein data={data} setData={setData} today={today} />}
          <CheckIn data={data} setData={setData} today={today} openPlan={openPlan} />
        </div>
      )}
      {!workout && shorts && <div>{shorts}</div>}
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
function WarmUp({ steps, done, readOnly, onDone, startWork, cool }) {
  const name = cool ? 'Cool-down' : 'Warm-up', [open, setOpen] = useState(false)
  const [shown, setShown] = useState(steps[0].id)
  return (
    <section className={done ? 'exercise warmup complete' : 'exercise warmup'}>
      <h2>
        <button aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="badge" aria-hidden="true">{done ? '✓' : cool ? '↘' : '↗'}</span>
          <span className="name">{name}</span>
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
                    <Demo id={step.id} name={step.name} />
                    <p>{step.tip}</p>
                    {!readOnly && step.amount.includes(' sec') && <button className="start" onClick={() => startWork(parseInt(step.amount), step.name)}>Start {step.amount}</button>}
                  </div>
                )}
              </li>
            ))}
          </ul>
          {!readOnly && (
            <button className={done ? 'plain' : 'log'} onClick={() => { onDone(!done); setOpen(done) }}>{done ? 'Undo' : `${name} done`}</button>
          )}
        </div>
      )}
    </section>
  )
}

function ExerciseList({ workout, session, sessions, dayKey, readOnly, lib, swap, setTough, setReps, addSet, setKg, setFeel, notes, setExNote, startRest, stopTimer, startWork }) {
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
    if (!finished || next) startRest?.(ex.rest)
    else stopTimer()
  }

  return (
    <ol className="exercises" ref={list}>
      {workout.exercises.map((ex, i) => (
        <Exercise key={ex.id} number={i + 1} startWork={startWork} ex={ex} note={notes[ex.id]} setNote={(text) => setExNote(ex.id, text)} addSet={(n) => addSet(ex, n)} setTough={(on) => setTough(ex, on)} feel={session?.feel?.[ex.id]} setKg={(kg) => setKg(ex.id, kg)} setFeel={(f) => setFeel(ex.id, f)} sets={session?.sets[ex.id]} loads={session?.loads?.[ex.id]} last={lastTime(sessions, ex.id, dayKey)}
          open={open === ex.id} onToggle={() => setOpen(open === ex.id ? null : ex.id)}
          readOnly={readOnly} log={(i, reps) => log(ex, i, reps)}
          offer={(level) => <Offer ex={ex} lib={lib} level={level} taken={workout.taken} sore={workout.sore} swap={(from, to, always) => { swap(from, to, always); setOpen(to) }} />}
          swapper={!readOnly && !ex.extra && !ex.added && <Swap ex={ex} lib={lib} taken={workout.taken} sore={workout.sore} swap={(from, to, always) => { swap(from, to, always); setOpen(to ?? from.slot) }} />} />
      ))}
    </ol>
  )
}

function Exercise({ number, ex, sets, loads, last, feel, open, onToggle, readOnly, log, addSet, setTough, setKg, setFeel, startWork, swapper, offer, note, setNote }) {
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
          {last && <p className="last">Last time: {last.sets.map((r) => r ?? '–').join(', ')} {unitOf(ex)}{weighted && ` with ${loadText({ ...ex, kg: last.kg })}`}</p>}
          {tip && (
            <div className="harder now">
              <p>{tip.text}{tip.harder && ` ${ex.harder}`}</p>
              {tip.sets && !readOnly && <button onClick={() => addSet(tip.sets)}>Do {tip.sets} sets</button>}
              {tip.harder && !ex.tough && !readOnly && done === 0 && <button onClick={() => setTough(true)}>Do the harder version</button>}
              {tip.level && !readOnly && done === 0 && offer(tip.level)}
              {tip.kg && !readOnly && ex.kg !== tip.kg && <button onClick={() => setKg(tip.kg)}>Use {tip.kg} kg</button>}
            </div>
          )}
          {ex.tough && <div className="harder now"><p><b>Harder version:</b> {ex.harder}</p>{!readOnly && done === 0 && <button onClick={() => setTough(false)}>Back to the usual one</button>}</div>}
          {weighted && !readOnly && <Weight ex={ex} setKg={setKg} />}
          {weighted && !readOnly && done > 0 && done < ex.sets && <p className="hint">A new weight only changes the sets you have left.</p>}
          <p className="hint">{effort(ex)}</p>
          {!readOnly && Array.from({ length: ex.sets }, (_, i) => (
            <SetRow key={`${i}-${ex.kg}`} index={i} ex={ex} startWork={ex.unit === 'sec' && i === Array.from({ length: ex.sets }, (_, n) => sets?.[n] ?? null).indexOf(null) ? startWork : null} logged={sets?.[i] ?? null} kg={weighted && loads?.[i] != null && new Set(loads.filter((x) => x != null)).size + (loads.includes(ex.kg) ? 0 : 1) > 1 ? loads[i] : null}
              suggested={aimFor(ex, i)} log={(reps) => log(i, reps)} />
          ))}
          {!readOnly && done > 0 && (
            <div className="feel" role="group" aria-label="How did it feel?">
              <span>How did it feel?{ex.unit !== 'sec' && ' How many more good reps could you do?'}</span>
              {FEELS.map(([id, label, means]) => <button key={id} aria-pressed={feel === id} onClick={() => setFeel(feel === id ? 'right' : id)}>{label}{ex.unit !== 'sec' && <small>{means}</small>}</button>)}
            </div>
          )}
          {ex.figure && <Demo key={ex.figure} id={ex.figure} name={ex.name} avoid={form[2]} />}
          {form && (
            <dl className="form">
              {['Set up', 'Move', 'Avoid'].map((label, i) => <div key={label}><dt>{label}</dt><dd>{form[i]}</dd></div>)}
            </dl>
          )}
          {!tip?.harder && !ex.tough && <p className="harder"><b>{weighted ? 'No heavier weight?' : `When every set reaches ${ex.reps[1]}:`}</b> {ex.harder}</p>}
          <Note label="Your note for this exercise" placeholder="For example: feet against the sofa" value={note} save={setNote} />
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

function SetRow({ index, ex, kg, logged, suggested, log, startWork }) {
  const [draft, setDraft] = useState(null) // null until it is changed, so it follows a new goal
  const value = logged ?? draft ?? suggested
  const step = ex.unit === 'sec' ? 5 : 1
  const change = (next) => {
    setDraft(next)
    if (logged != null) log(next)
  }
  const label = `set ${index + 1}`
  return (
    <div className={logged != null ? 'set done' : 'set'}>
      <span>Set {index + 1}{kg !== null && <small> {kg} kg</small>}</span>
      <Stepper value={value} by={step} label={`${unitOf(ex)}, ${label}`} unit={unitOf(ex)} onChange={change} />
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
  // Both last longer than many phones' screen timeout, which would silence the end.
  useAwake(left > 0)

  return (
    <aside className="timer" aria-label={name ? 'Step timer' : 'Rest timer'}>
      <b>{left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : name ? 'Done' : 'Go'}</b>
      <span role="status">{name ?? (left ? 'Rest' : 'Next set')}</span>
      {!name && <button onClick={onExtend}>+30 sec</button>}
      <button onClick={onClose}>{!left ? 'Close' : name ? 'Stop' : 'Skip'}</button>
    </aside>
  )
}
