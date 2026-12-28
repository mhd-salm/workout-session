// Goals people set for themselves. Progress is worked out from the log, so correcting an old entry keeps it right.
//   { id, kind: 'lift', ex, kg, aim, made }    reps or seconds in one set, with at least that weight
//   { id, kind: 'body', part, from, aim, made } a measurement, from where it was
import { loadText } from './plan.js'
import { historyOf } from './stats.js'
import { measuresAt } from './shape.js'

export const MOST = 5 // goals at a time
export const PARTS = { weight: ['Body weight', 'kg'], waist: ['Waist', 'cm'], chest: ['Chest', 'cm'], arm: ['Upper arm', 'cm'], thigh: ['Thigh', 'cm'] }
const tidy = (n) => n.toLocaleString('en-GB', { maximumFractionDigits: 1 })

// One goal with its name, how far it is (0 to 1), what to say, and the day it was reached.
export function progressOf(goal, data, lib) {
  if (goal.kind === 'lift') {
    const ex = lib.exercise(goal.ex)
    if (!ex) return { goal, name: 'An exercise you removed', share: 0, now: 'This goal can no longer be reached.', reached: null }
    const unit = ex.unit === 'sec' ? 'sec' : 'reps', all = historyOf(data, ex).map((d) => ({ key: d.key, best: Math.max(0, ...d.sets.filter((x) => ex.load === 'body' || x.kg >= goal.kg).map((x) => x.reps)) })).filter((d) => d.best)
    const best = Math.max(0, ...all.map((d) => d.best)), reached = all.find((d) => d.best >= goal.aim)?.key ?? null
    if (ex.gone && !reached) return { goal, name: `${ex.name}, deleted`, share: 0, now: 'You deleted this exercise, so remove this goal.', reached }
    return { goal, name: `${ex.name}: ${goal.aim} ${unit}${ex.load === 'body' ? '' : ` with ${loadText({ ...ex, kg: goal.kg })}`}`, share: Math.min(1, best / goal.aim), now: best ? `Best so far: ${best} ${unit}` : ex.load === 'body' ? 'Not done yet' : 'Not lifted that weight yet', reached }
  }
  const [name, unit] = PARTS[goal.part], down = goal.aim < goal.from, there = (v) => (down ? v <= goal.aim : v >= goal.aim)
  const days = Object.keys(data.body).filter((k) => k >= goal.made && data.body[k][goal.part]).sort(), now = measuresAt(data.body)[goal.part] ?? goal.from
  return { goal, name: `${name}: ${tidy(goal.aim)} ${unit}`, share: Math.max(0, Math.min(1, (now - goal.from) / (goal.aim - goal.from))), now: `Now ${tidy(now)} ${unit}, started at ${tidy(goal.from)}`, reached: days.find((k) => there(data.body[k][goal.part])) ?? null }
}

// Why a new goal cannot be used, or null when it is fine.
export function problem(goal, data, lib) {
  if (!Number.isFinite(goal.aim) || goal.aim <= 0) return 'Fill in a number to aim for.'
  if (goal.kind === 'lift') return !Number.isInteger(goal.aim) || goal.aim > 600 ? 'Use a whole number, up to 600.' : progressOf(goal, data, lib).reached ? 'You have already done that. Aim a little higher.' : null
  if (goal.part === 'weight' || goal.part === 'waist') {
    if (data.plan?.age === 'under18') return 'Weight and waist goals are made for adults. Pick a strength goal instead.'
    const { height } = measuresAt(data.body)
    if (!height) return 'Add your height under Your body first, so the goal can be checked.'
    // Below a BMI of 18.5, or a waist far under half the height, is not something to aim for.
    const least = goal.part === 'weight' ? Math.ceil(18.5 * (height / 100) ** 2) : Math.ceil(height * 0.4)
    if (goal.aim < least && goal.aim < goal.from) return `That is lower than is healthy for your height. Aim for ${least} ${PARTS[goal.part][1]} or more.`
  }
  if (!goal.from) return 'Save this measurement under Your body first.'
  if (goal.aim > 300) return 'That number looks too high.'
  return goal.aim === goal.from ? 'That is where you are now.' : null
}

export const goalsReached = (data, lib, day) => data.goals.map((g) => progressOf(g, data, lib)).filter((p) => p.reached === day).map((p) => p.name)
