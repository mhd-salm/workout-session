import { useEffect, useState } from 'react'
import { AGAIN, KINDS, TESTS, checkDue, lastCheck, resultsOf } from './fitness'
import { Hold } from './Guide'
import LineChart from './Chart'
import { unlockSound } from './sound'
import { useFirst, useReturn } from './focus'
import { fromKey } from './store'

const shortDate = (key) => fromKey(key).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

// Counts up until it is stopped.
function Stopwatch({ onStop }) {
  const [from] = useState(Date.now), [now, setNow] = useState(from), sec = Math.floor((now - from) / 1000)
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 200); return () => clearInterval(id) }, [])
  return <><p className="count-big" role="timer"><b>{Math.floor(sec / 60)}:{String(sec % 60).padStart(2, '0')}</b><span>Hold</span></p><button type="button" className="log" onClick={() => onStop(Math.max(1, sec))}>Stop</button></>
}

export default function Checks({ data, setData, today }) {
  const last = lastCheck(data.checks), due = checkDue(data.checks, today), [open, setOpen] = useState(false), [shown, setShown] = useState('push')
  const opener = useReturn(open)
  const points = resultsOf(data.checks, shown), test = TESTS.find((t) => t.id === shown)
  return (
    <section className="panel">
      <h2>Fitness check</h2>
      <p>{!last ? 'Three quick tests, about 10 minutes. Repeat them every six weeks to see how much stronger you are.' : due ? <><b>Time to repeat it.</b> Your last check was on {shortDate(last)}.</> : `Last check on ${shortDate(last)}. Repeat it after ${AGAIN / 7} weeks.`}</p>
      {last && !open && (
        <>
          <ul className="changes">
            {TESTS.map((t) => {
              const all = resultsOf(data.checks, t.id), now = all.at(-1), by = now && now.value - all[0].value
              return now && <li key={t.id}><span>{t.short ?? t.name}</span><b>{now.value} {t.unit}</b><small>{all.length === 1 ? 'First result' : by === 0 ? `Same as ${shortDate(all[0].key)}` : `${by > 0 ? '+' : '−'}${Math.abs(by)} since ${shortDate(all[0].key)}`}</small></li>
            })}
          </ul>
          {TESTS.some((t) => resultsOf(data.checks, t.id).length > 1) && (
            <>
              <label className="field">Show<select value={shown} onChange={(e) => setShown(e.target.value)}>{TESTS.map((t) => <option key={t.id} value={t.id}>{t.short ?? t.name}</option>)}</select></label>
              {points.length ? <LineChart points={points} unit={test.unit} title={test.name} /> : <p>Nothing saved for this yet.</p>}
            </>
          )}
        </>
      )}
      {open ? <Form data={data} setData={setData} today={today} close={() => setOpen(false)} /> : <button ref={opener} className={!last || due ? 'log' : 'plain'} onClick={() => setOpen(true)}>{last === today ? 'Change today\'s check' : 'Start a check'}</button>}
    </section>
  )
}

function Form({ data, setData, today, close }) {
  const before = data.checks[data.checks[today] ? today : lastCheck(data.checks)], was = data.checks[today]
  const [kind, setKind] = useState(before?.kind ?? 'full')
  const [got, setGot] = useState(() => Object.fromEntries(TESTS.map((t) => [t.id, was?.[t.id] ? String(was[t.id]) : ''])))
  const [timing, setTiming] = useState(null)
  const [day] = useState(today) // stays on the day it was started
  const value = (t) => Math.min(t.max, Math.max(0, Math.round(Number(got[t.id])) || 0))
  const put = (id, v) => setGot((g) => ({ ...g, [id]: String(v) }))
  const box = useFirst('button, input')
  const save = (e) => {
    e.preventDefault()
    const entry = Object.fromEntries(TESTS.map((t) => [t.id, value(t)]))
    if (!Object.values(entry).some(Boolean)) return
    setData((d) => ({ ...d, checks: { ...d.checks, [day]: { ...entry, kind, at: Date.now() } } }))
    close()
  }
  return (
    <form ref={box} className="tests" onSubmit={save}>
      <p className="mistake">Stop if you feel chest pain, dizzy or unwell. Ask a doctor first if you have a heart condition or have been told to avoid hard exercise.</p>
      <p>Warm up for a few minutes first, and rest 2 minutes between tests. Skip any that hurts.</p>
      {TESTS.map((t) => (
        <fieldset key={t.id}>
          <legend>{t.name}</legend>
          <p>{t.how}</p>
          {t.id === 'push' && <div className="feel" role="group" aria-label="Kind of push-up">{KINDS.map(([id, label]) => <button type="button" key={id} aria-pressed={kind === id} onClick={() => setKind(id)}>{label}</button>)}</div>}
          {timing === t.id && t.id === 'stand' && <Hold seconds={30} sides={false} onDone={() => setTiming(null)} onStop={() => setTiming(null)} />}
          {timing === t.id && t.id === 'hold' && <Stopwatch onStop={(sec) => { put('hold', sec); setTiming(null) }} />}
          <div className="pair">
            <label className="field">{t.unit === 'sec' ? 'Seconds' : 'How many'}<input type="number" inputMode="numeric" min="0" max={t.max} step="1" value={got[t.id]} onChange={(e) => put(t.id, e.target.value)} /></label>
            {t.id !== 'push' && timing !== t.id && <button type="button" className="plain" onClick={() => { unlockSound(); setTiming(t.id) }}>{t.id === 'stand' ? 'Start 30 sec' : 'Start timer'}</button>}
          </div>
        </fieldset>
      ))}
      <div className="pair">
        <button className="log" disabled={!TESTS.some(value)}>Save check</button>
        <button type="button" className="plain" onClick={close}>Cancel</button>
      </div>
      {was && <button type="button" className="plain" onClick={() => { setData((d) => ({ ...d, checks: { ...d.checks, [day]: { push: 0, stand: 0, hold: 0, kind, at: Date.now() } } })); close() }}>Delete today's check</button>}
    </form>
  )
}
