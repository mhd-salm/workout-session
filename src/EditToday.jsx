// Adds, moves or leaves out exercises for one day. The workout in Plan stays as it is.
import { useFirst } from './focus'
import { countDone } from './store'

export default function EditToday({ workout, session, lib, patch, onClose }) {
  const box = useFirst()
  const slots = workout.exercises.map((ex) => ex.slot), changed = session?.added?.length || session?.out?.length || session?.order?.length
  const move = (i, by) => { const order = [...slots]; [order[i], order[i + by]] = [order[i + by], order[i]]; patch((s) => ({ ...s, order })) }
  const remove = (ex) => patch((s) => (ex.added ? { ...s, added: s.added.filter((id) => id !== ex.slot) } : { ...s, out: [...(s.out ?? []), ex.slot] }))
  const add = (id) => patch((s) => (s.out?.includes(id) ? { ...s, out: s.out.filter((x) => x !== id) } : { ...s, added: [...(s.added ?? []), id], order: [...slots, id] }))
  const here = workout.exercises.map((ex) => ex.id)
  return (
    <section ref={box} className="panel editor today-list">
      <h2 tabIndex={-1}>Change this day only</h2>
      <p>Your plan stays the same.</p>
      <ol>
        {workout.exercises.map((ex, i) => (
          <li key={ex.id}>
            <div><b>{ex.name}</b></div>
            <button aria-label={`Move ${ex.name} up`} disabled={!i} onClick={() => move(i, -1)}>↑</button>
            <button aria-label={`Move ${ex.name} down`} disabled={i === slots.length - 1} onClick={() => move(i, 1)}>↓</button>
            <button aria-label={`Leave out ${ex.name}`} disabled={countDone(session?.sets[ex.id]) > 0} onClick={() => remove(ex)}>✕</button>
          </li>
        ))}
      </ol>
      <label className="field">Add an exercise
        <select value="" onChange={(e) => add(e.target.value)}><option value="" disabled>Choose…</option>{lib.possible.filter((ex) => !here.includes(ex.id)).map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}</select>
      </label>
      <div className="pair">
        <button className="log" onClick={onClose}>Done</button>
        <button className="plain" disabled={!changed} onClick={() => patch((s) => ({ ...s, added: [], out: [], order: [] }))}>Back to the plan</button>
      </div>
    </section>
  )
}
