// Works out progress from the saved log.
import { pastOf } from './adapt.js'
import { countDone, dateKey, fromKey, lastTime, sessionDone, weekOf, weekday } from './store.js'
import { DEFAULT_KG } from './plan.js'
import { NAMES, musclesOf, peakOf } from './tension.js'

// Days with something logged, oldest first. Kept per log, because one screen asks for it many times.
const known = new WeakMap()
const days = ({ sessions }) => {
  if (!known.has(sessions)) known.set(sessions, Object.keys(sessions).filter((k) => sessionDone(sessions[k]) > 0).sort())
  return known.get(sessions)
}
const kgFor = (s, ex) => (ex.load === 'body' ? 0 : s.kg?.[ex.id] ?? DEFAULT_KG)

// Kilos lifted in one exercise on one day: both dumbbells, and both sides, count.
const lifted = (s, ex) => ex.unit === 'sec' ? 0 : s.sets[ex.id].reduce((n, r) => n + (r ?? 0), 0) * kgFor(s, ex) * (ex.load === 'pair' ? 2 : 1) * (ex.side ? 2 : 1)

export function volume(data, lib, key) {
  const s = data.sessions[key]
  return Object.keys(s.sets).reduce((n, id) => { const ex = lib.exercise(id); return ex && countDone(s.sets[id]) ? n + lifted(s, ex) : n }, 0)
}

// Every day an exercise was done, oldest first.
export function historyOf(data, ex) {
  return days(data).filter((k) => countDone(data.sessions[k].sets[ex.id])).map((key) => {
    const s = data.sessions[key], sets = s.sets[ex.id].filter((r) => r != null)
    return { key, kg: kgFor(s, ex), best: Math.max(...sets), total: sets.reduce((a, b) => a + b, 0), lifted: lifted(s, ex) }
  })
}

export function records(data, ex) {
  const all = historyOf(data, ex)
  if (!all.length) return null
  const heaviest = Math.max(...all.map((d) => d.kg)), top = all.filter((d) => d.kg === heaviest)
  const best = top.reduce((a, b) => (b.best > a.best ? b : a))
  return { heaviest, best, most: all.reduce((a, b) => ((ex.load === 'body' ? b.total > a.total : b.lifted > a.lifted) ? b : a)) }
}

// Weeks in a row with at least one workout. This week only counts once it has one.
export function streak(data, today = new Date()) {
  const trained = new Set(days(data).map((k) => dateKey(weekOf(fromKey(k))[0])))
  const monday = weekOf(today)[0]
  if (!trained.has(dateKey(monday))) monday.setDate(monday.getDate() - 7)
  let weeks = 0
  while (trained.has(dateKey(monday))) { weeks++; monday.setDate(monday.getDate() - 7) }
  return weeks
}

// Sets each muscle has had in the last seven days. A muscle that only helps counts for part of a set.
export function weekMuscles(data, lib, today = new Date()) {
  return musclesBetween(data, lib, dateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6)), dateKey(today))
}
function musclesBetween(data, lib, from, to) {
  const out = {}
  for (const key of days(data)) if (key >= from && key <= to) for (const [id, sets] of Object.entries(data.sessions[key].sets)) {
    const figure = lib.exercise(id)?.figure
    for (const m of musclesOf(figure)) { const share = peakOf(figure, m); if (share >= 0.4) out[m] = (out[m] ?? 0) + countDone(sets) * share }
  }
  return out
}

// What to say or offer next time, or null when nothing stands out. Sets build back up before the weight rises.
// `level` asks for an easier ('hard') or harder ('easy') exercise to be offered, as the reasons in swaps.js.
export function advice(ex, last) {
  if (!last) return null
  if (ex.light) return { text: 'Taking it easy. Stop each set well before it gets hard.' }
  if (ex.back) return ex.back >= 56 && ex.load !== 'body' && ex.down && last.kg === ex.kg ? { kg: ex.down, text: `It has been ${Math.floor(ex.back / 7)} weeks. Start with ${ex.down} kg and build back up.` } : { text: `It has been ${Math.floor(ex.back / 7)} weeks, so start lighter and build back up.` }
  const weighted = ex.load !== 'body', up = ex.up, down = ex.down
  // Reps at another weight say nothing about this one.
  if (weighted && last.kg !== ex.kg) return null
  const felt = last.feel === 'easy' ? { text: 'It felt easy last time, so aim a bit higher.' }
    : last.feel !== 'hard' ? null : ex.eased === 'hard' ? { text: 'It has felt hard, so there are fewer sets for now.', ...(!weighted && { level: 'hard' }) } : { text: 'It felt hard last time, so aim a bit lower.' }
  if (last.sets.length < ex.sets || last.sets.some((r) => r == null)) return felt
  if (weighted && ex.sets < ex.fullSets && last.feel !== 'hard' && last.sets.every((r) => r >= ex.reps[0])) return { sets: ex.sets + 1, text: `${ex.kg} kg is going well. Ready for one more set?` }
  if (last.sets.every((r) => r >= ex.reps[1])) {
    if (last.feel === 'hard') return { text: 'You reached the top of the range, but it felt hard. Do the same once more before going further.' }
    return weighted && up ? { kg: up, text: `You reached ${ex.reps[1]} on every set. Go up to ${up} kg${ex.sure ? '' : ' if you have it'}.` } : { text: 'Time to make it harder.', harder: true, level: 'easy' }
  }
  if (weighted && down && last.feel !== 'easy' && last.sets.every((r) => r < ex.reps[0])) return { kg: down, text: `Every set was under ${ex.reps[0]}. Drop to ${down} kg and build back up.` }
  if (!weighted && last.feel === 'hard' && last.sets.every((r) => r < ex.reps[0])) return { text: `Every set was under ${ex.reps[0]} and it felt hard. An easier version will help you build up.`, level: 'hard' }
  return felt
}

const better = (a, b) => (b.kg - a.kg || b.best - a.best) > 0, top = (list) => list.reduce((a, b) => (better(a, b) ? b : a))
// Exercises that went better on one day than on any day before it.
export function newBests(sessions, exercises, day) {
  return exercises.flatMap((ex) => {
    const all = historyOf({ sessions }, ex), old = all.filter((d) => d.key < day), now = all.find((d) => d.key === day)
    return old.length && now && better(top(old), now) ? [{ ex, from: top(old), to: now }] : []
  })
}
// Cardio from Monday to that day, in brisk minutes. Hard minutes count double, as in the WHO guideline.
export const CARDIO_AIM = 150
export function cardioWeek(data, day) {
  const week = weekOf(fromKey(day)).map(dateKey)
  return { minutes: Object.entries(data.cardio).reduce((n, [k, c]) => (week.includes(k) && k <= day ? n + c.brisk + 2 * c.hard : n), 0) }
}

// One week, Monday to Sunday: what was done, which exercises beat every earlier day, and what to aim for.
export function weekReport(data, lib, day) {
  const week = weekOf(day).map(dateKey), before = weekOf(new Date(day.getFullYear(), day.getMonth(), day.getDate() - 7)).map(dateKey)
  const trained = days(data), did = (keys) => trained.filter((k) => keys.includes(k)), sum = (keys, fn) => did(keys).reduce((n, k) => n + fn(k), 0)
  const planned = week.filter((k) => (data.sessions[k]?.workoutId ?? lib.week[weekday(fromKey(k))]) !== 'rest').length
  const ids = [...new Set(did(week).flatMap((k) => Object.keys(data.sessions[k].sets).filter((id) => countDone(data.sessions[k].sets[id]))))]
  const exercises = ids.map((id) => lib.exercise(id)).filter(Boolean)
  const stronger = exercises.flatMap((ex) => {
    const all = historyOf(data, ex).filter((d) => d.key <= week[6]), old = all.filter((d) => d.key < week[0]), now = all.filter((d) => d.key >= week[0])
    if (!old.length || !now.length) return []
    const from = top(old), to = top(now)
    return better(from, to) ? [{ ex, from, to }] : []
  })
  const muscles = musclesBetween(data, lib, week[0], week[6])
  const low = Object.keys(NAMES).map((m) => ({ m, sets: Math.round(muscles[m] ?? 0) })).filter((x) => x.sets < 10).sort((a, b) => a.sets - b.sets)
  const usual = pastOf(data).sessions
  // Changes worth making first, then plain encouragement to add reps.
  const aims = exercises.map((ex) => ({ ex, tip: advice(ex, lastTime(usual, ex.id, '9999')) })).filter((x) => x.tip).sort((a, b) => !!(b.tip.kg || b.tip.sets || b.tip.harder) - !!(a.tip.kg || a.tip.sets || a.tip.harder)).slice(0, 3)
  return { from: week[0], to: week[6], cardio: cardioWeek(data, week[6]).minutes, done: did(week).length, planned: Math.max(planned, did(week).length), sets: sum(week, (k) => sessionDone(data.sessions[k])), kg: sum(week, (k) => volume(data, lib, k)), kgBefore: sum(before, (k) => volume(data, lib, k)), stronger, low, aims }
}
export { days as trainedDays }
