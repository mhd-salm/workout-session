// Puts together a workout for some muscles and an amount of time.
import { daysBetween } from './adapt.js'
import { historyOf, rested } from './stats.js'
import { loadsAny, mainMuscles } from './swaps.js'
import { musclesOf, peakOf } from './tension.js'
import { timeOf } from './today.js'

export const GROUPS = [
  ['chest', 'Chest', ['chest']],
  ['back', 'Back', ['back', 'traps']],
  ['shoulders', 'Shoulders', ['shoulders', 'rearShoulders']],
  ['arms', 'Arms', ['biceps', 'triceps', 'forearms']],
  ['legs', 'Legs', ['quads', 'hamstrings', 'glutes', 'innerThighs', 'calves']],
  ['core', 'Core', ['abs', 'obliques', 'lowerBack']],
]
const WARMUP = 5 * 60

// The groups whose muscles are all rested.
export function readyGroups(data, lib) {
  const now = rested(data, lib)
  return GROUPS.filter(([, , muscles]) => muscles.every((m) => (now[m] ?? 'ready') === 'ready')).map(([id]) => id)
}

// Exercise ids, taking turns between the groups. Each turn takes the exercise that adds most to the group's muscles not worked
// yet, and prefers one that is mostly about that group and was not done lately. `mix` gives another selection each time it goes up.
export function buildWorkout(data, lib, groups, minutes, today, mix = 0) {
  const sore = Object.keys(data.sore), budget = minutes * 60 - WARMUP, wanted = GROUPS.filter(([id]) => groups.includes(id))
  const fits = lib.possible.filter((ex) => ex.figure && !ex.gone && !loadsAny(ex.figure, sore))
  const recent = new Set(fits.filter((ex) => { const last = historyOf(data, ex).at(-1)?.key; return last && daysBetween(last, today) <= 3 }).map((ex) => ex.id))
  const seen = {}
  let out = []
  for (let round = 0; round <= mix % 4; round++) {
    out = []
    const covered = {}, full = new Set()
    while (full.size < wanted.length && out.length < 9) for (const [id, , muscles] of wanted) {
      if (full.has(id)) continue
      const score = (ex) => {
        const all = musclesOf(ex.figure), load = (list) => list.reduce((n, m) => n + peakOf(ex.figure, m), 0), inside = all.filter((m) => muscles.includes(m))
        const gain = inside.reduce((n, m) => n + Math.max(0, peakOf(ex.figure, m) - (covered[m] ?? 0)), 0)
        return 2 * gain + 1.5 * (load(inside) / load(all)) + (ex.load === 'body' ? 0 : 0.3) - (recent.has(ex.id) ? 0.5 : 0) - 1.5 * (seen[ex.id] ?? 0)
      }
      const [best] = fits.filter((ex) => !out.includes(ex) && mainMuscles(ex.figure).some((m) => muscles.includes(m)) && timeOf([...out, ex]) <= budget).sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id))
      if (!best) { full.add(id); continue }
      out.push(best)
      // Half counts as covered, so a second exercise for the same muscle comes after the muscles without any.
      for (const m of musclesOf(best.figure)) covered[m] = (covered[m] ?? 0) + peakOf(best.figure, m) * 0.7
      if (out.length === 9) break
    }
    for (const ex of out) seen[ex.id] = (seen[ex.id] ?? 0) + 1
  }
  return out.map((ex) => ex.id)
}
