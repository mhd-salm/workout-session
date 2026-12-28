// Milestones worked out from the log, so nothing extra is saved and editing an old workout keeps them right.
import { daysBetween } from './adapt.js'
import { trainedDays, volume } from './stats.js'
import { dateKey, fromKey, sessionDone, weekOf } from './store.js'

export const TRACKS = [
  ['workouts', 'Workouts', [1, 10, 25, 50, 100, 200, 365]],
  ['weeks', 'Weeks in a row', [2, 4, 8, 12, 26, 52]],
  ['sets', 'Sets', [50, 250, 500, 1000, 2500, 5000]],
  ['kg', 'Kilos lifted', [1000, 5000, 10000, 50000, 100000, 250000]],
]

function totals(data, lib, days) {
  const mondays = [...new Set(days.map((k) => dateKey(weekOf(fromKey(k))[0])))]
  let run = 0, weeks = 0
  mondays.forEach((m, i) => { run = i && daysBetween(mondays[i - 1], m) === 7 ? run + 1 : 1; weeks = Math.max(weeks, run) })
  return { workouts: days.length, weeks, sets: days.reduce((n, k) => n + sessionDone(data.sessions[k]), 0), kg: days.reduce((n, k) => n + volume(data, lib, k), 0) }
}

// Each track with how far it has come and the next step, if there is one. Kilos only show once some were lifted.
export function badges(data, lib) {
  const now = totals(data, lib, trainedDays(data))
  return TRACKS.filter(([id]) => id !== 'kg' || now.kg > 0).map(([id, name, steps]) => ({ id, name, steps, value: now[id], next: steps.find((s) => s > now[id]) ?? null }))
}

// Milestones reached by what was done on that day.
export function earnedOn(data, lib, day) {
  const days = trainedDays(data).filter((k) => k <= day) // what came later was not earned that day
  if (!days.includes(day)) return []
  const now = totals(data, lib, days), before = totals(data, lib, days.filter((k) => k !== day))
  return TRACKS.flatMap(([id, name, steps]) => { const step = steps.findLast((s) => s <= now[id] && s > before[id]); return step ? [id === 'workouts' && step === 1 ? 'First workout' : `${step.toLocaleString('en-GB')} ${name.toLowerCase()}`] : [] })
}
