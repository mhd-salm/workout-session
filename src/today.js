// One day's workout: the plan, with that day's swaps, time limit and logged sets on top.
import { adapt } from './adapt.js'
import { DEFAULT_KG } from './plan.js'
import { repLength } from './motion.js'
import { countDone } from './store.js'
import { musclesOf, peakOf } from './tension.js'

export const TIMES = [15, 30, 45]
const WARMUP = 5 * 60, QUICK_WARMUP = 3 * 60

// Roughly how long one set takes in seconds, resting included. It ignores the weight, so changing that never reshuffles a short workout.
const setTime = (ex) => ((ex.usual[0] + ex.usual[1]) / 2) * (ex.unit === 'sec' ? 1 : ex.figure ? repLength(ex.figure) : 3.5) * (ex.side ? 2 : 1) + ex.rest
const timeOf = (exercises) => exercises.reduce((n, ex) => n + ex.sets * setTime(ex), 0)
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

// `past` is { sessions, day }: with it, sets and reps follow from the workouts before that day.
export function dayWorkout(lib, session, workoutId, past) {
  const planned = lib.workout(workoutId)
  if (!planned) return null
  const logged = (id) => session?.sets[id]
  // The weight used that day decides its sets and reps. Logs from before weights were saved were all the default.
  const get = (id, place) => {
    const ex = lib.exercise(id, session?.kg?.[id] ?? (countDone(logged(id)) ? DEFAULT_KG : undefined), place)
    return ex && past ? adapt(ex, past.sessions, past.day) : ex
  }
  const whole = { ...planned, exercises: planned.exercises.map((ex, i) => ({ ...get(ex.id, i), slot: ex.id })) }
  const w = session?.minutes ? shorten(whole, session.minutes) : whole
  const exercises = whole.exercises.flatMap((ex) => {
    const kept = w.exercises.find((x) => x.id === ex.id), to = session?.swap?.[ex.id], other = to && get(to), before = countDone(logged(ex.id))
    // Anything already done stays in view, even when the short version leaves it out.
    if (!kept && !before && !countDone(logged(to))) return []
    const own = kept ?? { ...ex, sets: Math.max(1, before), fullSets: Math.max(1, before) }
    if (!other) return [own]
    // The swap takes over the sets that are left.
    const sets = Math.max(1, own.sets - before)
    return [{ ...other, slot: ex.id, insteadOf: own.name, sets, fullSets: sets }]
  }).filter((ex, i, all) => all.findIndex((x) => x.id === ex.id) === i) // the same exercise only once
  // `taken` is everything planned or shown, which a swap should not offer again.
  return { ...w, full: minutesOf(whole), taken: [...new Set([...whole.exercises, ...exercises].map((ex) => ex.id))], exercises: exercises.map((ex) => ({ ...ex, sets: Math.max(ex.sets, (logged(ex.id) ?? []).findLastIndex((r) => r != null) + 1) })) }
}
