// Pairs exercises that use different muscles, so one rests while the other works. Done in turn they take
// less time for about the same results (Zhang, 2025). Pairs that share a hard-working muscle are left alone.
import { musclesOf, peakOf } from './tension.js'

export const CHANGE = 15, REST = 60 // seconds to move to the other exercise, and to rest after both
const SMALL = ['traps', 'forearms'] // help in nearly everything

const clash = (a, b) => musclesOf(a).some((m) => !SMALL.includes(m) && peakOf(a, m) >= 0.8 && peakOf(b, m) >= 0.6)
const fits = (a, b) => !!a.figure && !!b.figure && !clash(a.figure, b.figure) && !clash(b.figure, a.figure)

// { slot: slot of its partner }, both ways. The big lifts come first and take the smallest move that fits.
export function pairUp(exercises) {
  const free = exercises.filter((ex) => !ex.extra), out = {}
  for (const a of free) {
    if (out[a.slot]) continue
    const b = free.findLast((x) => x !== a && !out[x.slot] && fits(a, x))
    if (b) { out[a.slot] = b.slot; out[b.slot] = a.slot }
  }
  return out
}

// Which exercise comes next: the first unfinished one, or its partner when that has had fewer sets.
export function nextUp(exercises, pairs, open, doneOf) {
  const first = exercises.find(open), other = first && exercises.find((x) => x.slot === pairs[first.slot])
  return other && open(other) && doneOf(other) < doneOf(first) ? other : first
}

// Seconds to rest between a set of one exercise and a set of the next.
export function restBetween(exercises, pairs, from, to) {
  if (!to || pairs[from.slot] !== to.slot) return from.rest
  return exercises.indexOf(from) < exercises.indexOf(to) ? CHANGE : REST
}

export function minutesSaved(exercises, pairs) {
  return Math.round(exercises.reduce((n, a, i) => {
    const b = exercises.findIndex((x) => x.slot === pairs[a.slot])
    return b > i ? n + Math.min(a.sets, exercises[b].sets) * (a.rest + exercises[b].rest - CHANGE - REST) : n
  }, 0) / 60)
}
