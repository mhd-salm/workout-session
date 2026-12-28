import { useMemo, useState } from 'react'
import { coach } from './coach'
import { loadText } from './plan'
import { CARDIO_AIM, trainedDays, weekAim, weekReport } from './stats'
import { dateKey, fromKey, weekOf } from './store'
import { NAMES } from './tension'

const shortDate = (key) => fromKey(key).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const amount = (n) => Math.round(n).toLocaleString('en-GB')
export const result = (ex, d) => `${d.best} ${ex.unit === 'sec' ? 'sec' : 'reps'}${ex.load === 'body' ? '' : ` with ${loadText({ ...ex, kg: d.kg })}`}`

export default function WeekReport({ data, lib, first }) {
  const now = new Date(), thisWeek = dateKey(weekOf(now)[0]), days = trainedDays(data)
  // Early in the week, last week is the more useful one.
  const [back, setBack] = useState(() => (days.some((k) => k >= thisWeek) || days.length === 0 ? 0 : 1))
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7 * back), monday = dateKey(weekOf(day)[0])
  const r = useMemo(() => weekReport(data, lib, fromKey(monday)), [data, lib, monday])
  const aim = coach(data, dateKey(now))?.walk ?? CARDIO_AIM
  const change = r.kgBefore > 0 && back > 0 ? Math.round((r.kg / r.kgBefore - 1) * 100) : null
  return (
    <section className="panel">
      <h2>{back === 0 ? 'This week so far' : back === 1 ? 'Last week' : 'Your week'}</h2>
      <div className="pager">
        <button className="plain" aria-label="Week before" disabled={monday <= first} onClick={() => setBack(back + 1)}>←</button>
        <span>{shortDate(r.from)} to {shortDate(r.to)}</span>
        <button className="plain" aria-label="Week after" disabled={back === 0} onClick={() => setBack(back - 1)}>→</button>
      </div>
      <dl className="tiles small">
        <div><dt>Workouts</dt><dd>{r.done} <small>of {r.planned}</small></dd></div>
        <div><dt>Sets</dt><dd>{r.sets}</dd></div>
        <div><dt>Lifted</dt><dd>{amount(r.kg)} <small>kg{change !== null && change !== 0 ? `, ${change > 0 ? '+' : '−'}${Math.abs(change)}%` : ''}</small></dd></div>
        <div><dt>Cardio</dt><dd>{r.cardio} <small>of {aim} min</small></dd></div>
      </dl>
      {r.done === 0 ? <p>No workouts logged this week.</p> : (
        <>
          <h3>New bests</h3>
          {r.stronger.length ? <ul className="wins">{r.stronger.map(({ ex, from, to }) => <li key={ex.id}><b>{ex.name}</b><span>{result(ex, to)}, up from {result(ex, from)}</span></li>)}</ul> : <p>None this week. Matching your last numbers still counts.</p>}
          <h3>{back === 0 ? 'Still to train' : 'Needs more work'}</h3>
          <p>{r.low.length ? `${r.low.slice(0, 4).map((x) => `${NAMES[x.m]} (${x.sets})`).join(', ')}. ${weekAim(data) === 10 ? 'About 10 sets a week builds a muscle best' : `About ${weekAim(data)} sets a week keeps a muscle in shape, and 10 builds it best`}.` : `Every muscle had ${weekAim(data)} sets or more.`}</p>
          {r.aims.length > 0 && back < 2 && <><h3>Aim for next</h3><ul className="wins">{r.aims.map(({ ex, tip }) => <li key={ex.id}><b>{ex.name}</b><span>{tip.text}{tip.harder && ` ${ex.harder}`}</span></li>)}</ul></>}
        </>
      )}
    </section>
  )
}
