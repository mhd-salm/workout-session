// Sets the next workout from the ones before it. Needs nothing but the logged sets and how they felt.
//
// Reps:   easy asks for a few more, just right for one more, hard for a few less. No answer counts as just right.
// Sets:   one fewer after feeling hard twice in a row, back again after one easy or two just right.
// Weight, or a harder or easier version, is only ever offered, see `advice` in stats.js.
// It is all worked out from the log each time, so changing an old answer changes what follows.
import { countDone, fromKey, lastTime } from './store.js'

export const FEELS = [['easy', 'Easy'], ['right', 'Just right'], ['hard', 'Hard']]
const FRESH = 21 // days for which the last answer still says something about exercises not done yet

const feelOf = (session, id) => session.feel?.[id] ?? session.rate

// The goal for one set, from the reps or seconds done last time.
function goal(done, [low, high], feel, timed) {
  if (done >= high) return high
  if (feel === 'hard') return Math.min(done, Math.max(timed ? 10 : Math.ceil(low / 2), done - (timed ? 5 : Math.max(1, Math.round(done * 0.1)))))
  return Math.min(high, done + (feel === 'easy' ? (timed ? 10 : 3) : timed ? 5 : 1))
}

// How many sets to leave out for now.
function setsOff(sessions, id, before) {
  let off = 0, hard = 0, fine = 0
  for (const key of Object.keys(sessions).filter((k) => k < before && countDone(sessions[k].sets[id])).sort()) {
    const feel = feelOf(sessions[key], id)
    if (feel === 'hard') { fine = 0; if (++hard === 2) { off = Math.min(2, off + 1); hard = 0 } }
    else { hard = 0; if (feel === 'easy' || ++fine === 2) { off = Math.max(0, off - 1); fine = 0 } }
  }
  return off
}

// An exercise with `aim`, the goal for each set, and with fewer sets when it has been too much.
export function adapt(ex, sessions, day) {
  const last = lastTime(sessions, ex.id, day), timed = ex.unit === 'sec', least = Math.min(2, ex.sets)
  const fit = (sets) => (sets < ex.sets ? { ...ex, sets, fullSets: sets, eased: true } : ex)
  if (!last) {
    // Never done, so go by how the last workout felt.
    const key = Object.keys(sessions).filter((k) => k < day && sessions[k].rate && Object.values(sessions[k].sets).some(countDone)).sort().pop()
    const rate = key && (day.length < 10 || fromKey(day) - fromKey(key) <= FRESH * 864e5) ? sessions[key].rate : null
    if (rate === 'hard') return fit(Math.max(least, ex.sets - 1))
    if (rate !== 'easy') return ex
    const more = ex.reps[0] + (ex.reps[1] - ex.reps[0]) / 4
    return { ...ex, aim: Array(ex.sets).fill(timed ? Math.round(more / 5) * 5 : Math.round(more)) }
  }
  const next = fit(Math.max(least, ex.sets - setsOff(sessions, ex.id, day)))
  // Reps at another weight say nothing about this one.
  if (ex.load !== 'body' && last.kg !== ex.kg) return next
  const lowest = Math.min(...last.sets.filter((r) => r != null))
  return { ...next, aim: Array.from({ length: next.sets }, (_, i) => goal(last.sets[i] ?? lowest, ex.reps, last.feel, timed)) }
}

export const aimFor = (ex, i) => ex.aim?.[i] ?? ex.aim?.at(-1) ?? ex.reps[0]
export function aimText(ex) {
  const all = Array.from({ length: ex.sets }, (_, i) => aimFor(ex, i))
  return `${ex.sets} sets, aim for ${all.every((n) => n === all[0]) ? all[0] : all.join(', ')} ${ex.unit === 'sec' ? 'sec' : 'reps'}${ex.side ? ' each side' : ''}`
}
