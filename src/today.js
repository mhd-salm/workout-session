// One day's workout: the plan, with that day's swaps, time limit and logged sets on top.
import { adapt, daysBetween, lightOn } from './adapt.js'
import { DEFAULT_KG, matching } from './plan.js'
import { repLength } from './motion.js'
import { countDone, dateKey, fromKey, sessionDone, weekOf, weekday } from './store.js'
import { loadsAny, swapsFor } from './swaps.js'
import { musclesOf, peakOf } from './tension.js'

export const TIMES = [15, 30, 45]
const WARMUP = 5 * 60, QUICK_WARMUP = 3 * 60

// Roughly how long one set takes in seconds, resting included. It ignores the weight, so changing that never reshuffles a short workout.
const setTime = (ex) => ((ex.usual[0] + ex.usual[1]) / 2) * (ex.unit === 'sec' ? 1 : ex.figure ? repLength(ex.figure) : 3.5) * (ex.side ? 2 : 1) + ex.rest
export const timeOf = (exercises) => exercises.reduce((n, ex) => n + ex.sets * setTime(ex), 0)
export const minutesOf = (w) => Math.round((timeOf(w.exercises) + (w.warmup.length < 5 ? QUICK_WARMUP : WARMUP)) / 60)

// Fits a workout into some minutes: two sets of the exercises that together reach the most muscles, then more sets while there is time.
// It does not look at what is logged, so the choice stays the same all through the workout.
export function shorten(w, minutes) {
  if (minutesOf(w) <= minutes) return w
  const quick = minutes <= 15, budget = minutes * 60 - (quick ? QUICK_WARMUP : WARMUP)
  const sets = new Map(), covered = {}
  const time = () => timeOf(w.exercises.filter((ex) => sets.has(ex.id)).map((ex) => ({ ...ex, sets: sets.get(ex.id) })))
  const take = (ex) => { sets.set(ex.id, Math.min(2, ex.sets)); for (const m of musclesOf(ex.figure)) covered[m] = Math.max(covered[m] ?? 0, peakOf(ex.figure, m)) }
  const gain = (ex) => musclesOf(ex.figure).reduce((n, m) => n + Math.max(0, peakOf(ex.figure, m) - (covered[m] ?? 0)), 0)
  if (w.exercises.length) take(w.exercises[0])
  for (const left = w.exercises.filter((ex) => !sets.has(ex.id)); left.length;) {
    const next = left.reduce((a, b) => (gain(b) > gain(a) ? b : a))
    left.splice(left.indexOf(next), 1)
    if (time() + Math.min(2, next.sets) * setTime(next) <= budget) take(next)
  }
  for (let more = true; more;) {
    more = false
    for (const ex of w.exercises) if (sets.has(ex.id) && sets.get(ex.id) < ex.sets && time() + setTime(ex) <= budget) { sets.set(ex.id, sets.get(ex.id) + 1); more = true }
  }
  return {
    ...w, warmup: quick ? [w.warmup[0], w.warmup[1], w.warmup.at(-1)] : w.warmup,
    // `fullSets` follows, so a short day never asks for an extra set.
    exercises: w.exercises.filter((ex) => sets.has(ex.id)).map((ex) => ({ ...ex, sets: sets.get(ex.id), fullSets: sets.get(ex.id) })),
  }
}

// `past` is `pastOf` in adapt.js plus the day: with it, sets and reps follow from the workouts before that day.
export function dayWorkout(lib, session, workoutId, past) {
  const planned = lib.workout(workoutId)
  if (!planned) return null
  const logged = (id) => session?.sets[id]
  // A tired day is a small easy week of its own.
  const now = past && session?.tired ? { ...past, easyFrom: [...past.easyFrom, past.day] } : past
  // The weight used that day decides its sets and reps. Logs from before weights were saved were all the default.
  const get = (id, place) => {
    const ex = lib.exercise(id, session?.kg?.[id] ?? (countDone(logged(id)) ? DEFAULT_KG : undefined), place)
    if (!ex) return ex
    // What was logged that day keeps the version it was done in.
    if (countDone(logged(id))) ex.tough = !!session.tough?.[id]
    return past ? adapt(ex, now, past.day) : ex
  }
  const whole = { ...planned, exercises: planned.exercises.map((ex, i) => ({ ...get(ex.id, i), slot: ex.id })) }
  const w = session?.minutes ? shorten(whole, session.minutes) : whole
  // Moves that load a sore joint make way for a gentler one, or are left out when there is none.
  const sore = past ? Object.keys(past.sore ?? {}).filter((j) => past.sore[j] <= past.day) : [], used = whole.exercises.map((ex) => ex.id)
  const gentle = new Map(whole.exercises.filter((ex) => !session?.swap?.[ex.id] && loadsAny(ex.figure, sore)).map((ex) => {
    const to = swapsFor(lib, ex, 'hurts', used, sore)[0]?.id ?? null
    if (to) used.push(to)
    return [ex.id, to]
  }))
  const exercises = whole.exercises.flatMap((ex) => {
    const kept = w.exercises.find((x) => x.id === ex.id), before = countDone(logged(ex.id)), calm = gentle.has(ex.id)
    // A swap to itself means the planned exercise was asked for, sore or not.
    const picked = session?.swap?.[ex.id] ?? gentle.get(ex.id), to = picked === ex.id ? null : picked, other = to && get(to)
    if (calm && (before >= ex.sets || (!to && before))) return [{ ...ex, sets: before, fullSets: before }]
    if (calm && !to) return []
    // Anything already done stays in view, even when the short version leaves it out.
    if (!kept && !before && !countDone(logged(to))) return []
    const own = kept ?? { ...ex, sets: Math.max(1, before), fullSets: Math.max(1, before) }
    if (!other) return [own]
    // The swap takes over the sets that are left.
    const sets = Math.max(1, own.sets - before)
    return [{ ...other, slot: ex.id, insteadOf: own.name, calm, sets, fullSets: sets }]
  }).filter((ex, i, all) => all.findIndex((x) => x.id === ex.id) === i) // the same exercise only once
  // Added for this day only.
  for (const id of session?.added ?? []) if (!exercises.some((x) => x.id === id)) { const ex = get(id); if (ex && !ex.gone) exercises.push({ ...ex, slot: id, added: true }) }
  // Sets logged today for something no longer planned, after a change to the plan or the workout, stay in view.
  for (const id of Object.keys(session?.sets ?? {})) if (countDone(logged(id)) && !exercises.some((x) => x.id === id)) { const ex = get(id); if (ex) exercises.push({ ...ex, slot: id, extra: true, sets: countDone(logged(id)), fullSets: countDone(logged(id)) }) }
  // Taken out, or moved, for this day only.
  const shown = exercises.filter((ex) => countDone(logged(ex.id)) || !session?.out?.includes(ex.slot)), place = (ex) => { const i = session?.order?.indexOf(ex.slot) ?? -1; return i < 0 ? 99 : i }
  if (session?.order) shown.sort((a, b) => place(a) - place(b))
  // `taken` is everything planned or shown, which a swap should not offer again.
  return { ...w, sore, calmed: gentle.size, full: minutesOf(whole), taken: [...new Set([...whole.exercises, ...exercises].map((ex) => ex.id))], exercises: shown.map((ex) => ({ ...ex, sets: Math.max(ex.sets, (logged(ex.id) ?? []).findLastIndex((r) => r != null) + 1) })) }
}

// The oldest workout skipped in the last six days, as { key, id }, or null. Doing it on another day counts, so
// moving one along makes the next one come up tomorrow. A day marked as a rest day was not missed.
export function missedDay(data, lib, today) {
  const trained = Object.keys(data.sessions).filter((k) => sessionDone(data.sessions[k])).sort(), last = trained.findLast((k) => k < today)
  if (!last || sessionDone(data.sessions[today]) || daysBetween(last, today) >= 14) return null
  const d = fromKey(today), days = Array.from({ length: 6 }, (_, i) => dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 6 + i)))
  const done = days.filter((k) => sessionDone(data.sessions[k])).map((k) => matching(data.sessions[k].workoutId, data.equipment))
  for (const key of days) {
    const id = lib.week[weekday(fromKey(key))], at = done.indexOf(id)
    if (key < trained[0] || id === 'rest' || data.sessions[key]?.workoutId === 'rest') continue
    if (at < 0) return id === (data.sessions[today]?.workoutId ?? lib.week[weekday(d)]) ? null : { key, id }
    done.splice(at, 1)
  }
  return null
}

// Whether an easy week is worth offering: six steady weeks in a row, or four when most workouts feel hard.
export function easyWeekDue(data, today) {
  if (lightOn(data.easyFrom, today) || (data.easyAsked && daysBetween(data.easyAsked, today) < 14)) return 0
  const trained = Object.keys(data.sessions).filter((k) => k < today && sessionDone(data.sessions[k])).sort(), logged = new Set(trained), d = fromKey(today)
  let weeks = 0
  for (let back = 1; ; back++) {
    const week = weekOf(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 7 * back)).map(dateKey)
    if (week.filter((k) => logged.has(k)).length < 3 || week.some((k) => lightOn(data.easyFrom, k))) break
    weeks++
  }
  const rated = trained.map((k) => data.sessions[k].rate).filter(Boolean).slice(-5)
  return weeks >= 6 || (weeks >= 4 && rated.filter((r) => r === 'hard').length >= 3) ? weeks : 0
}
