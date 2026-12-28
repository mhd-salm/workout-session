// A short fitness check, repeated every six weeks and compared only with their own earlier results.
import { daysBetween } from './adapt.js'

export const AGAIN = 42 // days
export const KINDS = [['full', 'Full'], ['knee', 'On my knees'], ['wall', 'Against a wall']]
export const TESTS = [
  { id: 'push', name: 'Push-ups', unit: 'reps', max: 200, how: 'As many good push-ups as you can without stopping. Stop when your form slips. Use the same kind each time, or the numbers cannot be compared.' },
  { id: 'stand', name: 'Chair stands in 30 seconds', short: 'Chair stands', unit: 'reps', max: 100, how: 'Put a firm chair against a wall. Sit in the middle with your arms crossed on your chest, stand up fully, sit back down, and repeat. Count each time you stand.' },
  { id: 'hold', name: 'Plank', unit: 'sec', max: 600, how: 'Elbows under your shoulders and one straight line from head to heels. Stop when your hips drop.' },
]

// Results of one test, oldest first. Push-ups only compare with the same kind as the latest.
export function resultsOf(checks, id) {
  const all = Object.keys(checks).sort().filter((k) => checks[k][id] > 0), kind = checks[all.at(-1)]?.kind
  return all.filter((k) => id !== 'push' || checks[k].kind === kind).map((key) => ({ key, value: checks[key][id] }))
}
export const lastCheck = (checks) => Object.keys(checks).filter((k) => TESTS.some((t) => checks[k][t.id] > 0)).sort().at(-1) ?? null
export const checkDue = (checks, today) => { const last = lastCheck(checks); return !!last && daysBetween(last, today) >= AGAIN }
