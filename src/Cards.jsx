import { useState } from 'react'
import Intervals from './Intervals'
import { daysBetween, endEasy, lightOn } from './adapt'
import { coach, proteinFor } from './coach'
import { checkDue } from './fitness'
import { DAYS } from './plan'
import { change, dateKey, fromKey, weekday } from './store'
import { CARDIO_AIM, cardioWeek } from './stats'
import { JOINTS } from './swaps'
import { easyWeekDue, missedDay } from './today'

// The small cards beside today's workout. Each shows only when it has something to say.

// A skipped workout, to do today instead or let go.
export function Missed({ data, setData, lib, today }) {
  const missed = missedDay(data, lib, today)
  if (!missed) return null
  const name = lib.workout(missed.id).name, planned = lib.workout(data.sessions[today]?.workoutId ?? lib.week[weekday(fromKey(today))])
  const mark = (key, workoutId) => setData((d) => ({ ...d, sessions: { ...d.sessions, [key]: { sets: {}, ...d.sessions[key], workoutId, at: Date.now() } } }))
  return (
    <section className="panel checkin">
      <p><b>You missed {name.toLowerCase()} on {DAYS[weekday(fromKey(missed.key))]}.</b> {planned ? `Do it today, and ${planned.name.toLowerCase()} moves to your next day.` : 'You could do it today instead of resting.'}</p>
      <div className="pair">
        <button className="log" onClick={() => mark(today, missed.id)}>Do it today</button>
        <button className="plain" onClick={() => mark(missed.key, 'rest')}>Skip it</button>
      </div>
    </section>
  )
}

export function EasyWeek({ data, setData, today }) {
  const set = change(setData), weeks = easyWeekDue(data, today)
  if (lightOn(data.easyFrom, today)) {
    const from = data.easyFrom.findLast((f) => f <= today), left = 7 - daysBetween(from, today)
    return (
      <section className="panel checkin">
        <p><b>Easy week, {left} {left === 1 ? 'day' : 'days'} left.</b> About half the sets and fewer reps. Your usual numbers come back after it.</p>
        <button className="plain" onClick={() => set((d) => endEasy(d, today))}>End it now</button>
      </section>
    )
  }
  if (!weeks) return null
  return (
    <section className="panel checkin">
      <p><b>{weeks} weeks of steady training. Well done.</b> An easy week with about half the sets lets you recover before you push on.</p>
      <div className="pair">
        <button className="log" onClick={() => set((d) => ({ easyFrom: [...d.easyFrom, today] }))}>Start easy week</button>
        <button className="plain" onClick={() => set(() => ({ easyAsked: today }))}>Not now</button>
      </div>
    </section>
  )
}

export function Sore({ data, setData, today, calmed }) {
  const sore = Object.keys(data.sore), [open, setOpen] = useState(false)
  const names = JOINTS.filter(([id]) => sore.includes(id)).map(([, name]) => name.toLowerCase())
  const toggle = (id) => change(setData)((d) => { const { [id]: since, ...rest } = d.sore; return { sore: since ? rest : { ...rest, [id]: today } } })
  const long = sore.some((id) => daysBetween(data.sore[id], today) >= 14)
  return (
    <section className="panel checkin">
      <button className="stage-line" aria-expanded={open} onClick={() => setOpen(!open)}>
        <b>{names.length ? `Sore: ${names.join(', ')}` : 'Something sore?'}</b>
        <span>{names.length ? (calmed ? `${calmed} ${calmed === 1 ? 'exercise' : 'exercises'} swapped or left out. Tap when it feels better.` : 'Nothing in this workout loads it much. Tap when it feels better.') : 'Mark a joint and the app picks gentler exercises.'}</span>
      </button>
      {open && (
        <>
          <div className="joints" role="group" aria-label="Sore joints">{JOINTS.map(([id, name]) => <button key={id} className="plain" aria-pressed={sore.includes(id)} onClick={() => toggle(id)}>{name}</button>)}</div>
          <p>Tap a joint again to clear it. Stop any exercise that hurts. See a doctor if the pain is sharp, the joint is swollen, or it is not better in two weeks.</p>
        </>
      )}
      {long && <p className="mistake">This has been sore for two weeks or more. Please have it checked by a doctor or physiotherapist.</p>}
    </section>
  )
}

export function Protein({ data, setData, today }) {
  const ok = data.protein[today]?.ok, grams = proteinFor(data, today), d = fromKey(today)
  const week = Array.from({ length: 7 }, (_, i) => dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - i))).filter((k) => data.protein[k]?.ok).length
  const answer = (x) => setData((s) => ({ ...s, protein: { ...s.protein, [today]: { at: Date.now(), ok: x } } }))
  return (
    <section className="panel checkin">
      <p><b>Enough protein today?</b> {grams ? `Aim for ${grams[0]} to ${grams[1]} g.` : 'Have a palm-sized portion of meat, fish, eggs, tofu, beans or yoghurt at each meal.'}{week > 0 && ` ${week} of the last 7 days so far.`}</p>
      <div className="pair" role="group" aria-label="Enough protein today?">
        <button className="plain" aria-pressed={ok === true} onClick={() => answer(true)}>Yes</button>
        <button className="plain" aria-pressed={ok === false} onClick={() => answer(false)}>Not yet</button>
      </div>
    </section>
  )
}

// Minutes of walking, cycling and so on, added a tap at a time.
export function Cardio({ data, setData, today, stopTimer }) {
  const [kind, setKind] = useState('brisk'), [guided, setGuided] = useState(null) // the day it was started
  const { minutes } = cardioWeek(data, today), aim = coach(data, today)?.walk ?? CARDIO_AIM, now = data.cardio[today] ?? { brisk: 0, hard: 0 }, done = now.brisk + now.hard
  const save = (fn, day = today) => setData((d) => { const { brisk, hard } = d.cardio[day] ?? { brisk: 0, hard: 0 }; return { ...d, cardio: { ...d.cardio, [day]: { ...fn({ brisk, hard }), at: Date.now() } } } })
  return (
    <section className="panel checkin">
      <p><b>Cardio this week</b> {minutes >= aim ? 'Goal reached. Well done.' : 'Walking, cycling, stairs: it all counts, and it does not stop your muscles growing.'}</p>
      <div className="progress"><progress max={aim} value={Math.min(minutes, aim)} aria-label="Cardio minutes this week" /><span>{minutes} of {aim} min</span></div>
      <button className="plain" onClick={() => { stopTimer(); setGuided(today) }}>Guided cardio at home, about 10 min</button>
      {guided && <Intervals sore={Object.keys(data.sore)} voice={data.voice} onClose={() => setGuided(null)} save={(m) => save((c) => ({ brisk: Math.min(600, c.brisk + m.brisk), hard: Math.min(600, c.hard + m.hard) }), guided)} />}
      <p>Or add what you did:</p>
      <div className="pair" role="group" aria-label="How hard was it?">
        <button className="plain" aria-pressed={kind === 'brisk'} onClick={() => setKind('brisk')}>Brisk</button>
        <button className="plain" aria-pressed={kind === 'hard'} onClick={() => setKind('hard')}>Hard</button>
      </div>
      <small>{kind === 'brisk' ? 'Brisk: you can talk, but not sing.' : 'Hard: you can only say a few words. These minutes count double.'}</small>
      <div className="feel">{[10, 20, 30].map((n) => <button key={n} aria-label={`Add ${n} minutes`} onClick={() => save((c) => ({ ...c, [kind]: Math.min(600, c[kind] + n) }))}>+{n} min</button>)}</div>
      {done > 0 && <div className="row today"><p role="status">Today: {[now.brisk && `${now.brisk} min brisk`, now.hard && `${now.hard} min hard`].filter(Boolean).join(', ')}.</p><button className="plain" onClick={() => save(() => ({ brisk: 0, hard: 0 }))}>Clear today</button></div>}
    </section>
  )
}

// On a rest day, once six weeks have passed since the last fitness check.
export function CheckDue({ data, today, openProgress }) {
  if (!checkDue(data.checks, today)) return null
  return (
    <section className="panel checkin">
      <p><b>Time for your fitness check.</b> It has been six weeks or more. See how much stronger you are.</p>
      <button className="log" onClick={openProgress}>Open Progress</button>
    </section>
  )
}
