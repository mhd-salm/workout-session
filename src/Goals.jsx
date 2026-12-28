import { useState } from 'react'
import { MOST, PARTS, problem, progressOf } from './targets'
import { heavier, lighter } from './plan'
import { measuresAt } from './shape'
import { useFirst, useReturn } from './focus'
import { change, fromKey } from './store'

const shortDate = (key) => fromKey(key).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

export default function Goals({ data, setData, lib, today }) {
  const [adding, setAdding] = useState(false), all = data.goals.map((g) => progressOf(g, data, lib)), active = all.filter((p) => !p.reached).length
  const opener = useReturn(adding)
  const set = (fn) => change(setData)((d) => ({ goals: fn(d.goals) }))
  return (
    <section className="panel">
      <h2>Your goals</h2>
      {!all.length && !adding && <p>Pick something to work towards, like 20 push-ups in one set.</p>}
      {all.length > 0 && (
        <ul className="goals">
          {all.map((p) => (
            <li key={p.goal.id}>
              <b>{p.name}</b>
              <button className="plain" aria-label={`Remove goal, ${p.name}`} onClick={() => { if (confirm(`Remove the goal "${p.name}"?`)) set((g) => g.filter((x) => x.id !== p.goal.id)) }}>Remove</button>
              {p.reached ? <span><b>✓ Reached</b> on {shortDate(p.reached)}. Time for the next one.</span> : <><progress max="1" value={p.share} aria-label={p.name} /><span>{p.now}</span></>}
            </li>
          ))}
        </ul>
      )}
      {adding ? <Add data={data} lib={lib} today={today} close={() => setAdding(false)} add={(g) => { set((all) => [...all, g]); setAdding(false) }} />
        : active < MOST ? <button ref={opener} className={all.length ? 'plain' : 'log'} onClick={() => setAdding(true)}>Add a goal</button> : <small>Five at a time is plenty. Remove one to add another.</small>}
    </section>
  )
}

function Add({ data, lib, today, add, close }) {
  const [kind, setKind] = useState('lift'), [id, setId] = useState(lib.possible[0].id), [part, setPart] = useState('weight'), [aim, setAim] = useState(''), [wrong, setWrong] = useState(null)
  const ex = lib.exercise(id), [kg, setKg] = useState(null), weight = kg ?? ex.kg, up = heavier(weight, data.owned), down = lighter(weight, data.owned)
  const pick = (fn) => (e) => { fn(e.target.value); setKg(null); setAim(''); setWrong(null) }
  const box = useFirst()
  const save = (e) => {
    e.preventDefault()
    const goal = { id: `goal-${Date.now().toString(36)}`, kind, aim: Number(aim), made: today, ...(kind === 'lift' ? { ex: id, kg: ex.load === 'body' ? 0 : weight } : { part, from: measuresAt(data.body)[part] ?? 0 }) }
    const why = problem(goal, data, lib)
    if (why) setWrong(why); else add(goal)
  }
  return (
    <form ref={box} className="tests" onSubmit={save} noValidate>
      <div className="pair" role="group" aria-label="Kind of goal">
        {[['lift', 'An exercise'], ['body', 'My body']].map(([k, label]) => <button type="button" key={k} className="plain" aria-pressed={kind === k} onClick={() => { setKind(k); setAim(''); setWrong(null) }}>{label}</button>)}
      </div>
      {kind === 'lift' ? (
        <>
          <label className="field">Exercise<select value={id} onChange={pick(setId)}>{lib.possible.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
          {ex.load !== 'body' && (
            <div className="stepper">
              <button type="button" aria-label="Less weight" disabled={!down} onClick={() => setKg(down)}>−</button>
              <output><b>{weight}</b> kg{ex.load === 'pair' ? ' each' : ''}</output>
              <button type="button" aria-label="More weight" disabled={!up} onClick={() => setKg(up)}>+</button>
            </div>
          )}
        </>
      ) : <label className="field">Measurement<select value={part} onChange={pick(setPart)}>{Object.entries(PARTS).map(([p, [name]]) => <option key={p} value={p}>{name}</option>)}</select></label>}
      <label className="field">{kind === 'lift' ? `Aim for, ${ex.unit === 'sec' ? 'seconds' : 'reps'} in one set${ex.side ? ', each side' : ''}` : `Aim for, ${PARTS[part][1]}`}
        <input type="number" inputMode="decimal" min="1" step={kind === 'lift' ? 1 : 0.1} value={aim} onChange={(e) => { setAim(e.target.value); setWrong(null) }} />
      </label>
      {wrong && <p className="mistake" role="alert">{wrong}</p>}
      <div className="pair"><button className="log">Save goal</button><button type="button" className="plain" onClick={close}>Cancel</button></div>
    </form>
  )
}
