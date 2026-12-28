// Sets the next workout from the ones before it. Needs nothing but the logged sets and how they felt.
//
// Reps:   easy asks for a few more, just right for one more, hard for a few less. No answer counts as just right.
// Sets:   one fewer after feeling hard twice in a row, back again after one easy or two just right.
// Weight, or a harder or easier version, is only ever offered, see `advice` in stats.js.
// Breaks: after two weeks or more without training it starts lighter, and lighter still after four or eight.
// It is all worked out from the log each time, so changing an old answer changes what follows.
import { bigStep } from './plan.js'
import { countDone, lastTime } from './store.js'

// Each answer with what it means: how many more good reps there were.
export const FEELS = [['easy', 'Easy', '4 or more left'], ['right', 'Just right', '1 to 3 left'], ['hard', 'Hard', 'None left']]
// How hard a set should be. Stopping a little early builds about as much as going all the way, and is easier to recover from.
export const effort = (ex) => (ex.light ? 'Stop each set well before it gets hard.' : ex.unit === 'sec' ? 'Stop when your form slips.' : `Stop when you could still do about ${ex.left ?? 2} more good reps.`)
const FRESH = 21 // days for which the last answer still says something about exercises not done yet

const feelOf = (session, id) => session.feel?.[id] ?? session.rate

// The goal for one set, from the reps or seconds done last time.
function goal(done, [low, high], feel, timed) {
  if (done >= high) return high
  if (feel === 'hard') return Math.min(done, Math.max(timed ? 10 : Math.ceil(low / 2), done - (timed ? 5 : Math.max(1, Math.round(done * 0.1)))))
  return Math.min(high, done + (feel === 'easy' ? (timed ? 10 : 3) : timed ? 5 : 1))
}

// Both read as UTC, where every day is 24 hours long.
export const daysBetween = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5
export const lightOn = (easyFrom, day) => easyFrom.some((from) => day >= from && daysBetween(from, day) < 7)

// What `adapt` goes by. Easy weeks are left out of the log, so the numbers pick up where they were.
export function pastOf({ sessions, easyFrom = [], sore = {} }) {
  const kept = Object.entries(sessions).filter(([k, s]) => !s.light && !lightOn(easyFrom, k))
  return { sessions: Object.fromEntries(kept), trained: Object.keys(sessions).filter((k) => Object.values(sessions[k].sets).some(countDone)).sort(), easyFrom, sore }
}
// Stops an easy week early. What was done in it stays marked, so it never lowers later goals.
export function endEasy({ sessions, easyFrom }, today) {
  const from = easyFrom.findLast((f) => lightOn([f], today))
  const marked = Object.entries(sessions).map(([k, s]) => [k, k <= today && lightOn([from], k) && Object.values(s.sets).some(countDone) ? { ...s, light: true, at: Date.now() } : s])
  return { easyFrom: easyFrom.filter((f) => f !== from), easyAsked: today, sessions: Object.fromEntries(marked) }
}
const BREAK = 14, LONG = 28 // days without any workout
// The longest stretch without training between two days.
function gap(trained, from, to) {
  if (daysBetween(from, to) < BREAK) return 0 // too close together to hold a break
  const days = [from, ...trained.filter((k) => k > from && k < to), to]
  return Math.max(...days.slice(1).map((k, i) => daysBetween(days[i], k)))
}

// How many sets to leave out for now, and why.
function setsOff({ sessions, trained }, id, before) {
  let off = 0, hard = 0, fine = 0, why, prev
  const rested = (key) => { const days = prev ? gap(trained, prev, key) : 0; if (days >= BREAK) { off = Math.max(off, days >= LONG ? 2 : 1); why = 'break'; hard = fine = 0 } }
  for (const key of Object.keys(sessions).filter((k) => k < before && countDone(sessions[k].sets[id])).sort()) {
    rested(key)
    prev = key
    const feel = feelOf(sessions[key], id)
    if (feel === 'hard') { fine = 0; if (++hard === 2) { off = Math.min(2, off + 1); hard = 0; why = 'hard' } }
    else { hard = 0; if (feel === 'easy' || ++fine === 2) { off = Math.max(0, off - 1); fine = 0 } }
  }
  rested(before)
  return [off, why]
}

// An exercise with `aim`, the goal for each set, and with fewer sets when it has been too much.
//   eased  why there are fewer sets: 'hard' or 'break'
//   back   days off, on the first time after a break
//   light  true in an easy week: half the sets, and no pushing
export function adapt(ex, past, day) {
  const { sessions, trained, easyFrom } = past, last = lastTime(sessions, ex.id, day), timed = ex.unit === 'sec', least = Math.min(2, ex.sets), light = lightOn(easyFrom, day)
  const fit = (off, eased) => {
    const sets = light ? Math.max(least, Math.ceil(ex.sets / 2)) : Math.max(least, ex.sets - off)
    return { ...ex, ...(sets < ex.sets && { sets, fullSets: sets, eased }), ...(light && { light }) }
  }
  if (!last) {
    const before = trained.findLast((k) => k < day)
    if (light || (before && daysBetween(before, day) >= BREAK)) return fit(1, 'break')
    // Never done, so go by how the last workout felt.
    const key = Object.keys(sessions).filter((k) => k < day && sessions[k].rate && Object.values(sessions[k].sets).some(countDone)).sort().pop()
    const rate = key && !(daysBetween(key, day) > FRESH) ? sessions[key].rate : null
    if (rate === 'hard') return fit(1, 'hard')
    if (rate !== 'easy') return ex
    const more = ex.reps[0] + (ex.reps[1] - ex.reps[0]) / 4
    return { ...ex, aim: Array(ex.sets).fill(timed ? Math.round(more / 5) * 5 : Math.round(more)) }
  }
  const away = gap(trained, last.key, day), next = { ...fit(...setsOff(past, ex.id, day)), ...(away >= BREAK && { back: away }) }
  // Reps at another weight, or of another version, say nothing about this one. A big step up starts with two sets.
  if (ex.load !== 'body' && last.kg !== ex.kg) return bigStep(last.kg, ex.kg) ? { ...next, sets: Math.min(2, next.sets) } : next
  if (!!ex.tough !== !!last.tough) return next
  const lowest = Math.min(...last.sets.filter((r) => r != null)), share = away >= 56 ? 0.6 : away >= LONG ? 0.75 : away >= BREAK ? 0.9 : light ? 0.8 : 0
  const less = (n) => Math.min(ex.reps[1], timed ? Math.max(5, Math.round((n * share) / 5) * 5) : Math.max(1, Math.round(n * share)))
  return { ...next, aim: Array.from({ length: next.sets }, (_, i) => { const n = last.sets[i] ?? lowest; return share ? less(n) : goal(n, ex.reps, last.feel, timed) }) }
}

export const aimFor = (ex, i) => ex.aim?.[i] ?? ex.aim?.at(-1) ?? ex.reps[0]
export function aimText(ex) {
  const all = Array.from({ length: ex.sets }, (_, i) => aimFor(ex, i))
  return `${ex.sets} sets, aim for ${all.every((n) => n === all[0]) ? all[0] : all.join(', ')} ${ex.unit === 'sec' ? 'sec' : 'reps'}${ex.side ? ' each side' : ''}`
}
