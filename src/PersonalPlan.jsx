import { useState } from 'react'
import { GOALS, SOURCES, STAGES, changesSince, coach, nextStage, startPlan, verdict } from './coach'
import { measuresAt } from './shape'
import { cardioWeek } from './stats'
import { change, fromKey } from './store'

const shortDate = (key) => fromKey(key).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const amount = (n) => n.toLocaleString('en-GB', { maximumFractionDigits: 1 })
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
const WORDS = { weight: ['kg', 'lighter', 'heavier', ''], waist: ['cm', 'smaller', 'bigger', 'waist '], chest: ['cm', 'smaller', 'bigger', 'chest '], arm: ['cm', 'smaller', 'bigger', 'upper arm '], thigh: ['cm', 'smaller', 'bigger', 'thigh '] }
const say = ({ m, by }) => { const [unit, down, up, part] = WORDS[m]; return by === 0 ? `${part || 'weight '}the same` : `${part}${amount(Math.abs(by))} ${unit} ${by < 0 ? down : up}` }
const TAPE = { waist: 'Waist', chest: 'Chest', arm: 'Upper arm', thigh: 'Thigh' }
const numbersIn = (form, names) => Object.fromEntries(names.map((n) => [n, parseFloat(new FormData(form).get(n))]).filter(([, v]) => v > 0))
const saveBody = (setData, day, entry) => setData((d) => ({ ...d, body: { ...d.body, [day]: { ...d.body[day], ...entry, at: Date.now() } } }))

const Num = ({ name, label, max, min = 1, ...rest }) => (
  <label className="field">{label}<input name={name} type="number" inputMode="decimal" step="0.1" min={min} max={max} {...rest} /></label>
)

function NextStage({ c, data, setData }) {
  if (!c.ready) return null
  return (
    <div className="ready">
      <p><b>You are ready for the next step: {STAGES[c.ready].name.toLowerCase()}.</b> {STAGES[c.ready].why}</p>
      <button className="log" onClick={() => change(setData)((d) => ({ plan: nextStage(d, c.ready) }))}>Start this step</button>
    </div>
  )
}

// On the workout page: where you are in the plan, and a reminder when new measurements are due.
export function CheckIn({ data, setData, today, openPlan }) {
  const [later, setLater] = useState(false)
  const [saved, setSaved] = useState(null)
  const c = coach(data, today)
  if (!c) return null
  const save = (e) => {
    e.preventDefault()
    const entry = numbersIn(e.target, ['weight', ...Object.keys(TAPE)])
    if (!entry.weight) return
    saveBody(setData, today, entry)
    setSaved({ trained: c.trainedSince })
  }
  const changes = saved ? changesSince(data.body, today) : []
  return (
    <section className="panel checkin" aria-live="polite">
      {saved ? (
        <>
          <h2>{changes.some((x) => x.by !== 0) ? 'You have changed' : 'Saved'}</h2>
          {[...new Set(changes.map((x) => x.since))].map((since) => <p key={since}><b>{changes.filter((x) => x.since === since).map(say).join(', ').replace(/^./, (l) => l.toUpperCase())}</b> since {shortDate(since)}.</p>)}
          {saved.trained > 0 && <p>You did {count(saved.trained, 'workout')} since your last weigh-in.</p>}
          <p>{c.advice}</p>
          <button className="plain" onClick={() => setSaved(null)}>Close</button>
        </>
      ) : c.due && !later ? (
        <>
          <h2>{c.tapeDue ? 'Time to measure again' : 'Time to weigh in'}</h2>
          <p>{c.trainedSince ? `You have done ${count(c.trainedSince, 'workout')} since your last weigh-in ${count(c.sinceWeighed, 'day')} ago. See what changed.` : `Your last weigh-in was ${count(c.sinceWeighed, 'day')} ago.`} Mornings before eating are best.</p>
          <form className="measures" onSubmit={save}>
            <Num name="weight" label="Weight, kg" min={25} max={400} required placeholder={c.weight} />
            {c.tapeDue && Object.entries(TAPE).map(([m, name]) => <Num key={m} name={m} label={`${name}, cm`} max={300} placeholder="Optional" />)}
            <div className="pair wide">
              <button className="log">Save</button>
              <button type="button" className="plain" onClick={() => setLater(true)}>Not now</button>
            </div>
          </form>
        </>
      ) : (
        <button className="stage-line" onClick={openPlan}><span>Your plan, week {c.week}</span><b>{c.name}</b></button>
      )}
      <NextStage c={c} data={data} setData={setData} />
    </section>
  )
}

function Setup({ data, setData, today, onDone }) {
  const m = measuresAt(data.body), p = data.plan
  const submit = (e) => {
    e.preventDefault()
    const f = new FormData(e.target), typed = numbersIn(e.target, ['height', 'weight', 'waist'])
    // Numbers already saved are only stamped again when they were changed.
    const entry = Object.fromEntries(Object.entries(typed).filter(([k, v]) => v !== m[k]))
    change(setData)((d) => {
      const body = Object.keys(entry).length ? { ...d.body, [today]: { ...d.body[today], ...entry, at: Date.now() } } : d.body
      return { body, plan: startPlan({ ...d, body }, { age: f.get('age'), lower: f.get('lower') === 'on', goal: f.get('goal') }, today) }
    })
    onDone()
  }
  return (
    <form className="measures" onSubmit={submit}>
      <Num name="height" label="Height, cm" min={100} max={250} required defaultValue={m.height} />
      <Num name="weight" label="Weight, kg" min={25} max={400} required defaultValue={m.weight} />
      <Num name="waist" label="Waist, cm (optional)" min={40} max={300} defaultValue={m.waist} />
      <label className="field">Age<select name="age" defaultValue={p?.age ?? 'adult'}><option value="under18">Under 18</option><option value="adult">18 to 64</option><option value="over64">65 or over</option></select></label>
      <label className="field wide">Main goal<select name="goal" defaultValue={p?.goal ?? 'auto'}>{Object.entries(GOALS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      <label className="check wide"><input type="checkbox" name="lower" defaultChecked={p?.lower} /> <span>My family background is Asian, Middle Eastern, Black African or African-Caribbean <small>(optional, because health risks start at a lower weight)</small></span></label>
      <p className="wide"><small>Measure your waist halfway between your lowest rib and the top of your hip bone, after breathing out. If you are pregnant, have a health condition, take regular medicine or have had an eating disorder, talk to a doctor before following a weight plan.</small></p>
      <button className="log">{p ? 'Update my plan' : 'Make my plan'}</button>
      {onDone.cancel && <button type="button" className="plain" onClick={onDone.cancel}>Cancel</button>}
    </form>
  )
}

export function CoachPanel({ data, setData, today }) {
  const [editing, setEditing] = useState(false)
  const c = coach(data, today)
  const done = Object.assign(() => setEditing(false), { cancel: editing ? () => setEditing(false) : null })
  if (!c || editing) return (
    <section className="panel">
      <h2>{editing && c ? 'Change your plan' : 'Your personal plan'}</h2>
      {!editing && <p>Optional. Your workouts already progress from what you log and how it felt. Add your height and weight, and you get a step-by-step plan that changes as your weight does.</p>}
      {editing ? <Setup data={data} setData={setData} today={today} onDone={done} /> : <button className="log" onClick={() => setEditing(true)}>Set up my plan</button>}
    </section>
  )
  const a = c.a
  return (
    <section className="panel coach">
      <h2>Your plan</h2>
      <p>{verdict(a)}{a.adult && ` A healthy range for you is about ${amount(a.range[0])} to ${amount(a.range[1])} kg.`}</p>
      {a.ask && <p className="harder now">Please talk to a doctor before you start changing your weight. They can check what is safe for you.</p>}
      <ol className="path">
        {c.path.map((s, i) => <li key={i} className={s.state} aria-current={s.state === 'now' ? 'step' : undefined}><b>{STAGES[s.id].name}</b><span>{s.state === 'now' ? `Week ${c.week}, ${count(c.done, 'workout')} done` : s.state === 'done' ? 'Done' : 'Later'}</span></li>)}
      </ol>
      <p>{c.why}</p>
      <NextStage c={c} data={data} setData={setData} />
      {a.adult && (
        <dl className="tiles small">
          <div><dt>Weight now</dt><dd>{amount(c.weight)} <small>kg</small></dd></div>
          {c.milestone && <div><dt>Next target</dt><dd>{amount(c.milestone)} <small>kg{c.weeksLeft ? `, about ${count(c.weeksLeft, 'week')}` : ''}</small></dd></div>}
          <div><dt>Pace a week</dt><dd>{c.rate === null ? '–' : `${c.rate > 0 ? '+' : c.rate < 0 ? '−' : ''}${amount(Math.abs(c.rate * c.weight / 100))}`} <small>{c.rate === null ? 'needs 2 weeks' : 'kg'}</small></dd></div>
        </dl>
      )}
      <p className="harder now">{c.advice}</p>
      <dl className="form">
        <div><dt>Train</dt><dd>{c.stage === 'start' ? '2 sets of each exercise. Move on after 2 weeks and 6 workouts.' : c.stage === 'build' ? 'All your usual sets, plus one more on the first two exercises from week 3.' : 'All your usual sets. When every set reaches the top of its reps, go heavier or harder.'}</dd></div>
        <div><dt>Move</dt><dd>Brisk walking or other cardio, {c.walk} minutes this week. You have done {cardioWeek(data, today).minutes}.</dd></div>
        {data.plan.age === 'over64' && <div><dt>Balance</dt><dd>On 3 days a week, stand on one leg beside a wall or worktop for up to 30 seconds, 3 times each side. It helps prevent falls.</dd></div>}
        {c.food && <div><dt>Eat</dt><dd>{c.food}</dd></div>}
      </dl>
      <details><summary>Where this comes from</summary>
        <p>General advice for healthy adults, not medical care. It uses your weight for your height, which cannot tell muscle from fat, so your waist is checked too.</p>
        <ul>{SOURCES.map(([name, url]) => <li key={url}><a href={url} target="_blank" rel="noreferrer">{name}</a></li>)}</ul>
      </details>
      <div className="pair">
        <button className="plain" onClick={() => setEditing(true)}>Change my plan</button>
        <button className="plain" onClick={() => change(setData)(() => ({ plan: null }))}>Stop the plan</button>
      </div>
    </section>
  )
}
