import { useState } from 'react'
import Library from './Library'
import { DAYS, EXERCISE_IDS, WARM_CHOICES, WEEKS, library, loadText, matching } from './plan'
import { downloadReminders } from './reminders'
import { change } from './store'

const newId = (kind) => `${kind}-${Date.now().toString(36)}`
export const target = (ex) => `${ex.sets} sets of ${ex.reps[0]} to ${ex.reps[1]} ${ex.unit === 'sec' ? 'sec' : 'reps'}${ex.side ? ' each side' : ''}`

export default function Plan({ data, setData, lib }) {
  const set = change(setData), [looking, setLooking] = useState(false)
  const look = (on) => { setLooking(on); scrollTo(0, 0) }
  const setWorkout = (id, patch) => set((d) => {
    const w = lib.workout(id)
    return { workouts: { ...d.workouts, [id]: { name: w.name, items: w.exercises.map((ex) => ex.id), ...d.workouts[id], ...patch } } }
  })
  const rest = lib.week.filter((id) => id === 'rest').length
  const addWorkout = () => set((d) => ({ workouts: { ...d.workouts, [newId('workout')]: { name: 'My workout', items: [], warm: 'push' } } }))
  if (looking) return <Library data={data} setData={setData} lib={lib} addTo={(id, items) => setWorkout(id, { items })} onClose={() => look(false)} />
  return (
    <>
      <header className="day">
        <h1>Your plan</h1>
        <p>Pick a workout for each day, change what is in it, or build your own.</p>
        <button className="log browse" onClick={() => look(true)}>Browse all exercises</button>
      </header>
      <div className="panels">
        <section className="panel">
          <h2>Your week</h2>
          <p>How many days can you train? Pick one to start from, then change any day.</p>
          <div className="starts" role="group" aria-label="Training days a week">
            {WEEKS.map(([days, , ids]) => <button key={days} className="plain" aria-pressed={ids.every((id, i) => matching(id, data.equipment) === lib.week[i])} onClick={() => set(() => ({ week: ids }))}>{days} days</button>)}
          </div>
          {WEEKS.map(([days, what, ids]) => ids.every((id, i) => matching(id, data.equipment) === lib.week[i]) && <p key={days}><b>{what}.</b></p>)}
          {DAYS.map((day, i) => (
            <label className="field row" key={day}>{day}
              <select value={lib.week[i]} onChange={(e) => set(() => ({ week: lib.week.map((id, k) => (k === i ? e.target.value : id)) }))}>
                {lib.workouts.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                <option value="rest">Rest day</option>
              </select>
            </label>
          ))}
          <p role="status">{rest === 0 ? 'No rest days. Muscles grow while you rest, so keep at least one.' : `${7 - rest} training ${7 - rest === 1 ? 'day' : 'days'}, ${rest} rest ${rest === 1 ? 'day' : 'days'}.`}</p>
          <div className="remind">
            <label className="field">Remind me at
              <input type="time" value={data.remindAt} onChange={(e) => { const v = e.target.value; if (v) set(() => ({ remindAt: v })) }} />
            </label>
            <button className="log" disabled={rest === 7} onClick={() => downloadReminders(lib, data.remindAt)}>Add to my calendar</button>
          </div>
          <small>This downloads a calendar file. Open it and your calendar app will remind you on every training day. If you change your week, delete the old events and add it again.</small>
        </section>

        <section className="panel">
          <h2>Workouts</h2>
          {lib.workouts.map((w) => <WorkoutEditor key={w.id} w={w} lib={lib} setWorkout={setWorkout}
            warm={data.workouts[w.id]?.warm ?? 'push'} reset={() => set((d) => { const { [w.id]: _, ...workouts } = d.workouts; return { workouts } })} />)}
          <button className="plain" onClick={addWorkout}>+ New workout</button>
        </section>

        <Exercises data={data} set={set} lib={lib} />
      </div>
    </>
  )
}

function WorkoutEditor({ w, lib, setWorkout, warm, reset }) {
  const ids = w.exercises.map((ex) => ex.id)
  const save = (items) => setWorkout(w.id, { items })
  const move = (i, by) => { const next = [...ids]; [next[i], next[i + by]] = [next[i + by], next[i]]; save(next) }
  return (
    <details className="editor">
      <summary><b>{w.name}</b><span>{ids.length} {ids.length === 1 ? 'exercise' : 'exercises'}</span></summary>
      {w.own && (
        <div className="pair">
          <label className="field">Name<input value={w.name} maxLength={40} onChange={(e) => setWorkout(w.id, { name: e.target.value })} /></label>
          <label className="field">Warm-up<select value={warm} onChange={(e) => setWorkout(w.id, { warm: e.target.value })}>{WARM_CHOICES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        </div>
      )}
      <ol>
        {w.exercises.map((ex, i) => (
          <li key={ex.id}>
            <div><b>{ex.name}</b><span>{target(ex)}, {loadText(ex).toLowerCase()}</span></div>
            <button aria-label={`Move ${ex.name} up`} disabled={!i} onClick={() => move(i, -1)}>↑</button>
            <button aria-label={`Move ${ex.name} down`} disabled={i === ids.length - 1} onClick={() => move(i, 1)}>↓</button>
            <button aria-label={`Remove ${ex.name}`} onClick={() => save(ids.filter((id) => id !== ex.id))}>✕</button>
          </li>
        ))}
      </ol>
      <label className="field">Add an exercise
        <select value="" onChange={(e) => save([...ids, e.target.value])}>
          <option value="" disabled>Choose…</option>
          {lib.possible.filter((ex) => !ids.includes(ex.id)).map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
        </select>
      </label>
      {w.own ? <button className="plain" onClick={() => { if (confirm(`Delete ${w.name}? Your logged workouts stay.`)) setWorkout(w.id, { gone: true }) }}>Delete workout</button>
        : w.changed && <button className="plain" onClick={reset}>Back to the original</button>}
    </details>
  )
}

const BLANK = { name: '', figure: '', load: 'pair', unit: 'reps', sets: 3, low: 8, high: 15, rest: 60, side: false }

function Exercises({ data, set, lib }) {
  const [form, setForm] = useState(null)
  const own = lib.exercises.filter((ex) => ex.own)
  const field = (name) => ({ value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) })
  const save = (e) => {
    e.preventDefault()
    const id = form.id ?? newId('own'), low = Math.min(+form.low, +form.high), high = Math.max(+form.low, +form.high)
    set((d) => ({ custom: { ...d.custom, [id]: { name: form.name.trim(), figure: form.figure || null, load: form.load, unit: form.unit, side: form.side, sets: +form.sets, reps: [low, high], rest: +form.rest, harder: 'Lower each rep more slowly, or add a set.', madeFor: form.id ? lib.exercise(form.id).kg : d.dumbbell } }, moreSets: Object.fromEntries(Object.entries(d.moreSets).filter(([k]) => k !== id)) }))
    setForm(null)
  }
  const number = (name, label, min, max) => <label className="field">{label}<input type="number" inputMode="numeric" required min={min} max={max} step="1" {...field(name)} /></label>
  return (
    <section className="panel">
      <h2>Your own exercises</h2>
      {!own.length && !form && <p>Add any exercise you do. Then add it to a workout above.</p>}
      <ul className="own">
        {own.map((ex) => (
          <li key={ex.id}><div><b>{ex.name}</b><span>{target(ex)}, {loadText(ex).toLowerCase()}</span></div>
            <button onClick={() => setForm({ ...BLANK, ...data.custom[ex.id], id: ex.id, figure: ex.figure ?? '', sets: library(data).exercise(ex.id).sets, /* without the fewer sets of a plan's first weeks */ low: ex.reps[0], high: ex.reps[1] })}>Edit</button>
            <button onClick={() => { if (confirm(`Delete ${ex.name}? Sets you logged stay in your history.`)) set((d) => ({ custom: { ...d.custom, [ex.id]: { ...d.custom[ex.id], gone: true } } })) }}>Delete</button></li>
        ))}
      </ul>
      {!form ? <button className="plain" onClick={() => setForm(BLANK)}>+ New exercise</button> : (
        <form className="pair" onSubmit={save}>
          <label className="field wide">Name<input required pattern=".*\S.*" maxLength={40} autoFocus {...field('name')} /></label>
          <label className="field wide">Show the 3D figure for
            <select {...field('figure')}><option value="">No figure</option>{EXERCISE_IDS.map((id) => <option key={id} value={id}>{lib.exercise(id).name}</option>)}</select>
          </label>
          <label className="field">Weight<select {...field('load')}><option value="pair">Two dumbbells</option><option value="single">One dumbbell</option><option value="body">No weight</option></select></label>
          <label className="field">Count<select {...field('unit')}><option value="reps">Reps</option><option value="sec">Seconds</option></select></label>
          {number('low', 'From', 1, 600)}{number('high', 'To', 1, 600)}
          {number('sets', 'Sets', 1, 10)}{number('rest', 'Rest, seconds', 0, 600)}
          <label className="check wide"><input type="checkbox" checked={form.side} onChange={(e) => setForm({ ...form, side: e.target.checked })} /> Each side separately</label>
          <button className="log">Save exercise</button>
          <button type="button" className="plain" onClick={() => setForm(null)}>Cancel</button>
        </form>
      )}
    </section>
  )
}
