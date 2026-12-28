import { useEffect, useMemo, useState } from 'react'
import LineChart from './Chart'
import Checks from './Checks'
import Goals from './Goals'
import { BodyMap } from './Figures'
import { useToday } from './useToday'
import { CoachPanel } from './PersonalPlan'
import { loadText } from './plan'
import { addPhoto, listPhotos, removePhoto } from './photos'
import { badges } from './badges'
import { BEST, ENOUGH, historyOf, ownVolume, records, rested, streak, trainedDays, volume, weekMuscles } from './stats'
import { measuresAt, shapeOf } from './shape'
import { dateKey, fromKey, weekOf } from './store'
import WeekReport from './WeekReport'
import { NAMES, heatColour } from './tension'

const shortDate = (key) => fromKey(key).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const amount = (n) => n.toLocaleString('en-GB', { maximumFractionDigits: 1 })
const PARTS = [['overview', 'Overview'], ['muscles', 'Muscles'], ['body', 'Body']]

export default function Progress({ data, setData, lib, part, setPart }) {
  const today = useToday(), all = trainedDays(data)
  const now = new Date(), monthAgo = dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29)), recent = all.filter((k) => k >= monthAgo && k <= today)
  const weeks = streak(data), own = recent.reduce((n, k) => n + ownVolume(data, lib, k), 0)
  return (
    <>
      <header className="day">
        <h1>Your progress</h1>
        <p>{all.length ? 'What you have done, and what needs more work.' : 'Log your first workout and this page fills up.'}</p>
      </header>
      <div className="demo-form parts" role="group" aria-label="What to show">{PARTS.map(([id, name]) => <button key={id} className="plain" aria-pressed={part === id} onClick={() => setPart(id)}>{name}</button>)}</div>
      {part === 'overview' && <><dl className="tiles">
        <div><dt>In a row</dt><dd>{weeks} <small>{weeks === 1 ? 'week' : 'weeks'}</small></dd></div>
        <div><dt>Last 30 days</dt><dd>{recent.length} <small>{recent.length === 1 ? 'workout' : 'workouts'}</small></dd></div>
        <div><dt>30-day total</dt><dd>{amount(recent.reduce((n, k) => n + volume(data, lib, k), 0))} <small>kg</small></dd></div>
      </dl>
      {own > 0 && <p className="note">Plus about {amount(own)} kg of your own body weight, from push-ups, squats and the like. An estimate.</p>}</>}
      <div className="panels" key={part}>
        {part === 'overview' && <>
        {all.length > 0 && <WeekReport data={data} lib={lib} first={all[0]} />}
        <Goals data={data} setData={setData} lib={lib} today={today} />
        <CoachPanel data={data} setData={setData} today={today} />
        <Lifts data={data} lib={lib} />
        {all.length > 0 && <Badges data={data} lib={lib} />}
        <Calendar trained={new Set(all)} today={today} />
        </>}
        {part === 'muscles' && (all.length ? <WeekMap data={data} lib={lib} /> : <section className="panel"><h2>Muscles this week</h2><p>Log a workout and a body map shows what you trained and what still needs rest.</p></section>)}
        {part === 'body' && <>
        <Body data={data} setData={setData} today={today} />
        <Checks data={data} setData={setData} today={today} />
        <Photos />
        </>}
      </div>
    </>
  )
}

function WeekMap({ data, lib }) {
  const sets = useMemo(() => weekMuscles(data, lib), [data, lib])
  const heat = useMemo(() => Object.fromEntries(Object.keys(NAMES).map((m) => [m, Math.min(1, (sets[m] ?? 0) / BEST)])), [sets])
  const shape = useMemo(() => shapeOf(measuresAt(data.body)), [data.body])
  const state = useMemo(() => rested(data, lib), [data, lib]), of = (x) => Object.keys(NAMES).filter((m) => state[m] === x).map((m) => NAMES[m].toLowerCase()).join(', ')
  return (
    <section className="panel">
      <h2>Muscles this week</h2>
      <p>Sets in the last 7 days. About {ENOUGH} keep a muscle in shape, and {BEST} or more build it best.</p>
      <BodyMap heat={heat} shape={shape} label="Body map of the muscles you trained this week. The list below has the same information." />
      <ul className="tension">
        {Object.entries(NAMES).map(([m, name]) => (
          <li key={m} title={`${name}: about ${Math.round(sets[m] ?? 0)} sets`}>
            <span>{name}</span><i><i style={{ scale: `${heat[m]} 1`, background: heatColour(heat[m]) }} /></i><em>{Math.round(sets[m] ?? 0)}</em>
          </li>
        ))}
      </ul>
      <h3>Rested or not</h3>
      <p>{of('resting') && <><b>Still resting:</b> {of('resting')}. </>}{of('nearly') && <><b>Nearly ready:</b> {of('nearly')}. </>}{of('resting') || of('nearly') ? 'Everything else is ready to train.' : 'Everything is ready to train.'}</p>
      <small>Based on how many sets you did and how long ago. How you feel matters more.</small>
      <small>Helping muscles count as part of a set, so these are estimates.</small>
    </section>
  )
}

function Badges({ data, lib }) {
  const tracks = useMemo(() => badges(data, lib), [data, lib]), short = (n) => (n >= 1000 ? `${n / 1000}k` : n)
  return (
    <section className="panel">
      <h2>Badges</h2>
      {tracks.map((t) => (
        <div className="track" key={t.id}>
          <p><b>{t.name}</b> {t.next ? `${amount(Math.round(t.value))} of ${amount(t.next)} for the next` : 'Every badge earned'}</p>
          <ul>{t.steps.filter((s) => s <= t.value || s === t.next).map((s) => <li key={s} className={s <= t.value ? 'won' : undefined}><span aria-hidden="true">{s <= t.value ? '✓ ' : ''}{short(s)}</span><span className="unseen">{amount(s)}, {s <= t.value ? 'earned' : 'not yet'}</span></li>)}</ul>
        </div>
      ))}
      <small>Weeks in a row shows your best run so far.</small>
    </section>
  )
}

function Lifts({ data, lib }) {
  const done = lib.exercises.filter((ex) => historyOf(data, ex).length)
  const [picked, setPicked] = useState(null)
  const ex = done.find((x) => x.id === picked) ?? done[0]
  if (!ex) return <section className="panel"><h2>Exercise progress</h2><p>Records and charts appear after your first logged set.</p></section>
  const best = records(data, ex), unit = ex.unit === 'sec' ? 'sec' : 'reps', weighted = ex.load !== 'body' && ex.unit !== 'sec'
  const points = historyOf(data, ex).map((d) => ({ key: d.key, value: weighted ? d.lifted : d.total }))
  return (
    <section className="panel">
      <h2>Exercise progress</h2>
      <label className="field">Exercise
        <select value={ex.id} onChange={(e) => setPicked(e.target.value)}>{done.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
      </label>
      <dl className="tiles small">
        {ex.load !== 'body' && <div><dt>Heaviest</dt><dd>{loadText({ ...ex, kg: best.heaviest })}</dd></div>}
        <div><dt>Best set{ex.load !== 'body' ? ' at that weight' : ''}</dt><dd>{best.best.best} <small>{unit}, {shortDate(best.best.key)}</small></dd></div>
        <div><dt>Best day</dt><dd>{amount(weighted ? best.most.lifted : best.most.total)} <small>{weighted ? 'kg' : unit}, {shortDate(best.most.key)}</small></dd></div>
      </dl>
      <LineChart points={points} unit={weighted ? 'kg' : unit} title={weighted ? 'Total weight lifted each day' : `Total ${unit} each day`} />
    </section>
  )
}

const MEASURES = { height: ['Height', 'cm', 250], weight: ['Body weight', 'kg', 300], waist: ['Waist', 'cm', 250], chest: ['Chest', 'cm', 250], arm: ['Upper arm', 'cm', 100], thigh: ['Thigh', 'cm', 150] }

function Body({ data, setData, today }) {
  const [shown, setShown] = useState('weight')
  const [picked, setPicked] = useState(null)
  const save = (e) => {
    e.preventDefault()
    const form = new FormData(e.target), entry = {}
    for (const m in MEASURES) { const v = parseFloat(form.get(m)); if (v > 0) entry[m] = v }
    if (!Object.keys(entry).length) return
    setData((d) => ({ ...d, body: { ...d.body, [today]: { ...d.body[today], ...entry, at: Date.now() } } }))
    const first = Object.keys(entry).find((m) => m !== 'height')
    if (first) setShown(first)
    setPicked(null)
    e.target.reset()
  }
  const keys = Object.keys(data.body).sort()
  const latest = (m) => data.body[keys.findLast((k) => data.body[k][m])]?.[m]
  const at = Math.min(picked ?? keys.length - 1, keys.length - 1), day = keys[at]
  const now = useMemo(() => measuresAt(data.body, day), [data.body, day]), shape = useMemo(() => shapeOf(now), [now])
  const changes = Object.entries(MEASURES).filter(([m]) => m !== 'height' && now[m]).map(([m, [name, unit]]) => {
    const since = keys.find((k) => data.body[k][m])
    return { m, name, unit, value: now[m], by: since < day ? now[m] - data.body[since][m] : null, since }
  })
  const points = keys.filter((k) => data.body[k][shown]).map((key) => ({ key, value: data.body[key][shown] }))
  return (
    <section className="panel">
      <h2>Your body</h2>
      <p>{shape ? 'The figure takes your shape here and in every exercise. Changes are drawn a little larger than life, so you can see them.' : 'Add your measurements and the figure takes your shape, here and in every exercise.'}</p>
      <BodyMap shape={shape} label={`Figure in your shape${day ? ` on ${shortDate(day)}` : ''}. The numbers below have the same information.`} />
      {keys.length > 1 && (
        <label className="field through">{shortDate(day)}{at === keys.length - 1 ? ', latest' : at === 0 ? ', first' : ''}
          <input type="range" min="0" max={keys.length - 1} value={at} aria-valuetext={shortDate(day)} onChange={(e) => setPicked(+e.target.value)} />
          <span><small>First</small><small>Latest</small></span>
        </label>
      )}
      {changes.length > 0 && (
        <ul className="changes">
          {changes.map((c) => <li key={c.m}><span>{c.name}</span><b>{amount(c.value)} {c.unit}</b><small>{c.by === null ? 'First entry' : c.by === 0 ? `Same as ${shortDate(c.since)}` : `${c.by > 0 ? '+' : '−'}${amount(Math.abs(c.by))} ${c.unit} since ${shortDate(c.since)}`}</small></li>)}
        </ul>
      )}
      <form className="measures" onSubmit={save}>
        {Object.entries(MEASURES).map(([m, [name, unit, max]]) => (
          <label className="field" key={m}>{name}, {unit}
            <input name={m} type="number" inputMode="decimal" step="0.1" min="1" max={max} placeholder={latest(m) ?? ''} />
          </label>
        ))}
        <button className="log">Save today</button>
      </form>
      {keys.length > 0 && (
        <>
          <label className="field">Show
            <select value={shown} onChange={(e) => setShown(e.target.value)}>{Object.entries(MEASURES).filter(([m]) => m !== 'height').map(([m, [name]]) => <option key={m} value={m}>{name}</option>)}</select>
          </label>
          {points.length ? <LineChart points={points} unit={MEASURES[shown][1]} title={MEASURES[shown][0]} fit /> : <p>Nothing saved for this yet.</p>}
        </>
      )}
    </section>
  )
}

function Calendar({ trained, today }) {
  const monday = weekOf(fromKey(today))[0]
  const weeks = Array.from({ length: 12 }, (_, i) => weekOf(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - 7 * (11 - i))).map(dateKey))
  const count = weeks.flat().filter((k) => trained.has(k)).length
  return (
    <section className="panel">
      <h2>Last 12 weeks</h2>
      <div className="calendar" role="img" aria-label={`${count} training days in the last 12 weeks`}>
        <div>{['Mon', '', 'Wed', '', 'Fri', '', 'Sun'].map((d, i) => <span key={i}>{d}</span>)}</div>
        {weeks.map((week) => <div key={week[0]}>{week.map((k) => <i key={k} title={`${shortDate(k)}${trained.has(k) ? ', trained' : ''}`} className={`${trained.has(k) ? 'on' : ''}${k > today ? ' later' : ''}${k === today ? ' now' : ''}`} />)}</div>)}
      </div>
      <p>{count} training {count === 1 ? 'day' : 'days'}, from {shortDate(weeks[0][0])} to today.</p>
    </section>
  )
}

function Photos() {
  const [photos, setPhotos] = useState([])
  const [failed, setFailed] = useState(false)
  const load = () => listPhotos().then((all) => setPhotos(all.map((p) => ({ at: p.at, url: URL.createObjectURL(p.blob) }))), () => setFailed(true))
  useEffect(() => { load() }, [])
  useEffect(() => () => photos.forEach((p) => URL.revokeObjectURL(p.url)), [photos])
  const day = (at) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  return (
    <section className="panel">
      <h2>Progress photos</h2>
      <p>Photos stay on this device. They are not synced or put in backups.</p>
      <div className="backup">
        <label>Add a photo<input type="file" accept="image/*" onChange={async (e) => {
          const input = e.target, file = input.files[0]
          if (!file) return
          try { await addPhoto(file); setFailed(false); await load() } catch { setFailed(true) }
          input.value = ''
        }} /></label>
      </div>
      {failed && <p role="alert">That did not work. This browser may be blocking storage, or the file is not a photo.</p>}
      <ul className="photos">
        {photos.map((p) => (
          <li key={p.at}><img src={p.url} alt={`Progress photo from ${day(p.at)}`} /><span>{day(p.at)}</span>
            <button onClick={async () => { if (confirm('Delete this photo? This cannot be undone.')) { await removePhoto(p.at); load() } }}>Delete</button></li>
        ))}
      </ul>
    </section>
  )
}
