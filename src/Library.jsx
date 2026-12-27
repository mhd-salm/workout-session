import { Suspense, lazy, useMemo, useState } from 'react'
import { FORMS } from './forms'
import Note from './Note'
import { loadText } from './plan'
import { records } from './stats'
import { change } from './store'
import { mainMuscles } from './swaps'
import { NAMES } from './tension'

const Demo = lazy(() => import('./Demo'))

// Every exercise in the app, to look up, learn, or add to a workout.
export default function Library({ data, setData, lib, addTo, onClose }) {
  const [text, setText] = useState(''), [muscle, setMuscle] = useState(''), [open, setOpen] = useState(null)
  const all = useMemo(() => lib.exercises.map((ex) => ({ ex, muscles: ex.figure ? mainMuscles(ex.figure) : [], ready: lib.possible.some((x) => x.id === ex.id) }))
    .sort((a, b) => b.ready - a.ready || a.ex.name.localeCompare(b.ex.name)), [lib])
  const words = text.toLowerCase().split(/[\s-]+/).filter(Boolean)
  const shown = all.filter(({ ex, muscles }) => (!muscle || muscles.includes(muscle)) && words.every((w) => `${ex.name} ${muscles.map((m) => NAMES[m]).join(' ')}`.toLowerCase().includes(w)))
  return (
    <>
      <header className="day">
        <button className="plain" onClick={onClose}>← Back to your plan</button>
        <h1>Exercises</h1>
        <p>See how to do each one, and add it to a workout.</p>
      </header>
      <div className="find">
        <label className="field">Search<input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Push-up, row, squat…" /></label>
        <label className="field">Main muscle
          <select value={muscle} onChange={(e) => setMuscle(e.target.value)}><option value="">Any</option>{Object.entries(NAMES).map(([m, name]) => <option key={m} value={m}>{name}</option>)}</select>
        </label>
      </div>
      <p className="note" role="status">{shown.length ? `${shown.length} ${shown.length === 1 ? 'exercise' : 'exercises'}` : 'Nothing matches. Try another word or muscle.'}</p>
      <ul className="exercises">
        {shown.map(({ ex, muscles, ready }) => (
          <li className="exercise lookup" key={ex.id}>
            <h2>
              <button aria-expanded={open === ex.id} onClick={() => setOpen(open === ex.id ? null : ex.id)}>
                <span className="name">{ex.name}</span>
                <span className="load">{ready ? loadText(ex) : 'Needs dumbbells'}</span>
                <span className="target">{muscles.map((m) => NAMES[m]).join(', ') || 'Your own exercise'}</span>
              </button>
            </h2>
            {open === ex.id && <Entry ex={ex} data={data} setData={setData} lib={lib} addTo={addTo} />}
          </li>
        ))}
      </ul>
    </>
  )
}

function Entry({ ex, data, setData, lib, addTo }) {
  const [added, setAdded] = useState('')
  const form = FORMS[ex.figure], best = records(data, ex), free = lib.workouts.filter((w) => !w.exercises.some((x) => x.id === ex.id))
  return (
    <div className="detail">
      {ex.figure && <Suspense fallback={<div className="demo-loading">Loading the 3D figure…</div>}><Demo id={ex.figure} name={ex.name} avoid={form?.[2]} /></Suspense>}
      {best && <p className="last">Your best: {best.best.best} {ex.unit === 'sec' ? 'sec' : 'reps'}{ex.load !== 'body' && ` with ${loadText({ ...ex, kg: best.heaviest })}`}</p>}
      {form && <dl className="form">{['Set up', 'Move', 'Avoid'].map((label, i) => <div key={label}><dt>{label}</dt><dd>{form[i]}</dd></div>)}</dl>}
      <p className="harder"><b>To make it harder:</b> {ex.harder}</p>
      <Note label="Your note" placeholder="For example: feet against the sofa" value={data.notes[ex.id]} save={(note) => change(setData)((d) => ({ notes: { ...d.notes, [ex.id]: note } }))} />
      <label className="field">Add to a workout
        <select value="" onChange={(e) => { const w = lib.workout(e.target.value); addTo(w.id, [...w.exercises.map((x) => x.id), ex.id]); setAdded(`Added to ${w.name}.`) }}>
          <option value="" disabled>Choose…</option>
          {free.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
      </label>
      <p role="status">{added}</p>
    </div>
  )
}
