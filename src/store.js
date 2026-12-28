import { useEffect, useState } from 'react'
import { DEFAULT_KG, DEFAULT_REST, EQUIPMENT, EXERCISE_IDS, PRESETS, STAGE_IDS } from './plan.js'

const KEY = 'gym.v1'
// What the person can change about the programme. The newest of each wins.
const SETTINGS = { restDays: DEFAULT_REST, week: null, equipment: 'dumbbells', dumbbell: DEFAULT_KG, kg: {}, moreSets: {}, custom: {}, workouts: {}, remindAt: '18:00', plan: null, owned: [], sore: {}, easyFrom: [], easyAsked: null, voice: false, pairs: false, colour: 'blue', mode: 'auto', notes: {}, restLength: 1, sound: true, goals: [] }
export const COLOURS = [['blue', 'Blue'], ['green', 'Green'], ['violet', 'Violet'], ['rose', 'Rose']]
export const RESTS = [[0.7, 'Shorter'], [1, 'Normal'], [1.4, 'Longer']]
export const MODES = [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']]
const EMPTY = { ...SETTINGS, settingsAt: 0, stamps: null, sessions: {}, body: {}, protein: {}, cardio: {}, checks: {} }

// sessions: { 'YYYY-MM-DD': { workoutId, warmedUp, at, sets: { exerciseId: [reps | null, ...] }, kg: { exerciseId: kg }, swap: { plannedId: exerciseId }, minutes: 15 | 30 | 45, feel: { exerciseId: 'easy' | 'right' | 'hard' }, rate: the same for the whole workout, cooled, light: true when done in an easy week that was ended early or on a `tired` day, tired: true for an easier version, note, spent: seconds, last: when a set was last logged, cleared: true once deleted } }
// body:     { 'YYYY-MM-DD': { at, height, weight, waist, chest, arm, thigh } }
// week:     seven workout ids or 'rest', Monday first; null follows restDays
// equipment: 'dumbbells' or 'none', which decides the ready-made workouts
// dumbbell: kilograms of one dumbbell; `kg` holds exercises that use a different one
// moreSets: { exerciseId: { kg, sets } }, sets added back since moving to that weight
// custom:   { id: { name, figure, load, unit, side, sets, reps, rest, harder, madeFor, gone } }, madeFor being the weight its sets and reps suit
// owned:    the dumbbell weights they have, lightest first; empty means not told
// sore:     { joint: 'YYYY-MM-DD' }, a sore joint from swaps.js and since when
// easyFrom: first days of easy weeks, seven days each; easyAsked is when one was last turned down
// voice:    whether the guided workout talks
// protein:  { 'YYYY-MM-DD': { at, ok } }, whether that day had enough
// cardio:   { 'YYYY-MM-DD': { at, brisk, hard } }, minutes that day
// checks:   { 'YYYY-MM-DD': { at, push, kind, stand, hold } }, a fitness check, 0 for a test left out, see fitness.js
// goals:    see targets.js
// colour, mode: how the app looks, applied by `paint` in index.html
// pairs:    whether the guided workout alternates between two exercises, see pairs.js
// notes:    { exerciseId: text }, their own reminder for an exercise
// restLength: what every rest is multiplied by; sound: whether timers beep
// workouts: { id: { name, items: [exerciseId], warm, gone } }, changes to built-in ones or new ones
// plan:     null, or { age: 'under18' | 'adult' | 'over64', lower, goal, stages: [{ id, from, weight }] }, the personal plan in coach.js
// `at`, `settingsAt` and `stamps` (one time per setting, null before the first change) say when something was last changed, so two devices can be combined.

// Changes to settings go through here, so they are stamped.
export const change = (setData) => (fn) => setData((d) => {
  const next = fn(d), now = Date.now()
  return { ...d, ...next, settingsAt: now, stamps: Object.fromEntries(Object.keys(SETTINGS).map((k) => [k, k in next ? now : stampOf(d, k)])) }
})
// A copy from before a setting existed has stamps without it, and must not win with an empty value.
const stampOf = (d, key) => (d.stamps ? d.stamps[key] : d.settingsAt) ?? 0

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY))
    return saved ? { ...EMPTY, ...saved } : EMPTY
  } catch {
    return EMPTY
  }
}

export function useStore() {
  const [data, setData] = useState(load)
  const [saveFailed, setSaveFailed] = useState(false)
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(data))
      setSaveFailed(false)
    } catch {
      setSaveFailed(true)
    }
  }, [data])
  // Another tab saved something. Without this, the next change here would write over it.
  useEffect(() => {
    const other = (e) => { if (e.key === KEY && e.newValue) setData(load()) }
    addEventListener('storage', other)
    return () => removeEventListener('storage', other)
  }, [])
  return [data, setData, saveFailed]
}

// Local calendar date, not UTC, so a late-night workout lands on the right day.
export const dateKey = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const fromKey = (key) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const weekday = (d) => (d.getDay() + 6) % 7

export function weekOf(d) {
  return Array.from({ length: 7 }, (_, i) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate() - weekday(d) + i))
}

export const countDone = (sets) => (sets ?? []).filter((r) => r != null).length
export const sessionDone = (session) =>
  Object.values(session?.sets ?? {}).reduce((n, sets) => n + countDone(sets), 0)

// Most recent earlier session that includes this exercise.
export function lastTime(sessions, exerciseId, beforeKey) {
  const key = Object.keys(sessions)
    .filter((k) => k < beforeKey && countDone(sessions[k].sets[exerciseId]) > 0)
    .sort()
    .pop()
  if (!key) return null
  const { sets, kg, feel, rate } = sessions[key]
  return { key, sets: sets[exerciseId], kg: kg?.[exerciseId] ?? DEFAULT_KG, feel: feel?.[exerciseId] ?? rate }
}

// Downloads everything the app has saved as one JSON file.
export function exportData(data) {
  saveFile(`gym-backup-${dateKey(new Date())}.json`, JSON.stringify(data, null, 2), 'application/json')
}
export function saveFile(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type })), link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// A day with its workout deleted. The empty lists tell other devices to delete it too.
export const emptied = (s) => ({ workoutId: s.workoutId, sets: Object.fromEntries(Object.keys(s.sets).map((id) => [id, []])), warmedUp: false, cleared: true, tired: false, light: false, at: Date.now() })

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x)

const KINDS = ['full', 'knee', 'wall'], MEASURED = ['weight', 'waist', 'chest', 'arm', 'thigh']
const DAY = /^\d{4}-\d{2}-\d{2}$/
const numbers = (o) => isObject(o) && Object.values(o).every(Number.isFinite)
const each = (o, ok) => isObject(o) && Object.values(o).every(ok)

// Checks saved data from a file or another device, throwing if it is not ours.
export function checkData(b) {
  const need = (ok) => { if (!ok) throw new Error('Not a gym backup') }
  need(isObject(b) && isObject(b.sessions))
  need(Array.isArray(b.restDays) && b.restDays.length === 2 && new Set(b.restDays).size === 2 && b.restDays.every((d) => Number.isInteger(d) && d >= 0 && d <= 6))
  need(Object.entries(b.sessions).every(([key, s]) => DAY.test(key) && typeof s?.workoutId === 'string' && numbers(s.kg ?? {}) &&
    each(s.swap ?? {}, (x) => typeof x === 'string') && [undefined, null, 15, 30, 45].includes(s.minutes) && [undefined, null, 'easy', 'right', 'hard'].includes(s.rate) && each(s.feel ?? {}, (f) => typeof f === 'string') && typeof (s.note ?? '') === 'string' && typeof (s.tired ?? false) === 'boolean' && Number.isFinite(s.spent ?? 0) && Number.isFinite(s.last ?? 0) && each(s.sets, (sets) => Array.isArray(sets) && sets.every((r) => r === null || Number.isFinite(r)))))
  // Older backups have none of these.
  const d = { ...EMPTY, ...b }
  need(d.week === null || (Array.isArray(d.week) && d.week.length === 7 && d.week.every((x) => typeof x === 'string')))
  const weight = (x) => Number.isFinite(x) && x > 0 && x <= 200
  need(Object.hasOwn(EQUIPMENT, d.equipment) && PRESETS.includes(d.dumbbell) && each(d.kg, weight) && each(d.moreSets, (m) => isObject(m) && weight(m.kg) && Number.isInteger(m.sets) && m.sets > 0))
  const day = (x) => typeof x === 'string' && DAY.test(x)
  need(Array.isArray(d.owned) && d.owned.every((kg, i) => PRESETS.includes(kg) && (i === 0 || kg > d.owned[i - 1])) && each(d.sore, day) && Array.isArray(d.easyFrom) && d.easyFrom.every(day) && (d.easyAsked === null || day(d.easyAsked)) && typeof d.voice === 'boolean' && typeof d.pairs === 'boolean' && typeof d.sound === 'boolean' && RESTS.some(([x]) => x === d.restLength) && each(d.notes, (x) => typeof x === 'string') && COLOURS.some(([id]) => id === d.colour) && MODES.some(([id]) => id === d.mode) && (d.stamps === null || numbers(d.stamps)))
  need(Object.keys(d.protein).every(day) && each(d.protein, (p) => isObject(p) && Number.isFinite(p.at) && typeof p.ok === 'boolean'))
  need(Object.keys(d.cardio).every(day) && each(d.cardio, (c) => numbers(c) && c.brisk >= 0 && c.hard >= 0))
  need(Object.keys(d.checks).every(day) && each(d.checks, (c) => isObject(c) && KINDS.includes(c.kind) && [c.at, c.push, c.stand, c.hold].every((n) => Number.isFinite(n) && n >= 0)))
  need(Array.isArray(d.goals) && d.goals.every((g) => isObject(g) && typeof g.id === 'string' && day(g.made) && Number.isFinite(g.aim) && g.aim > 0 &&
    (g.kind === 'lift' ? typeof g.ex === 'string' && Number.isFinite(g.kg) && g.kg >= 0 : g.kind === 'body' && MEASURED.includes(g.part) && Number.isFinite(g.from) && g.from > 0)))
  need(Number.isFinite(d.settingsAt) && /^\d{2}:\d{2}$/.test(d.remindAt))
  need(Object.keys(d.body).every((k) => DAY.test(k)) && each(d.body, numbers))
  need(each(d.custom, (x) => isObject(x) && typeof x.name === 'string' && ['pair', 'single', 'body'].includes(x.load) && (x.figure == null || EXERCISE_IDS.includes(x.figure)) &&
    Number.isInteger(x.sets) && x.sets > 0 && x.sets <= 10 && Array.isArray(x.reps) && x.reps.length === 2 && x.reps.every(Number.isFinite) && Number.isFinite(x.rest) && (x.madeFor == null || weight(x.madeFor))))
  need(each(d.workouts, (w) => isObject(w) && typeof w.name === 'string' && Array.isArray(w.items) && w.items.every((x) => typeof x === 'string') && (w.warm == null || ['push', 'legs'].includes(w.warm))))
  need(d.plan === null || (isObject(d.plan) && ['under18', 'adult', 'over64'].includes(d.plan.age) && typeof d.plan.lower === 'boolean' && ['auto', 'lose', 'build', 'steady'].includes(d.plan.goal) &&
    Array.isArray(d.plan.stages) && d.plan.stages.length > 0 && d.plan.stages.every((s) => isObject(s) && STAGE_IDS.includes(s.id) && DAY.test(s.from) && Number.isFinite(s.weight) && s.weight > 0)))
  return Object.fromEntries(Object.keys(EMPTY).map((k) => [k, d[k]]))
}
export const readBackup = (text) => checkData(JSON.parse(text))

// Key order does not matter: the database returns keys in its own.
export const stable = (x) => JSON.stringify(x, (_, v) => (isObject(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v))
const same = (a, b) => stable(a) === stable(b)

// Combines two logs without losing anything. For the same exercise on the same day the later
// change wins; logs from before changes were stamped fall back on the one with more sets done.
export function mergeBackup(ours, theirs) {
  const sessions = { ...ours.sessions }
  for (const [key, b] of Object.entries(theirs.sessions)) {
    const a = sessions[key]
    if (!a || same(a, b)) { sessions[key] = a ?? b; continue }
    const [first, last] = (b.at ?? 0) > (a.at ?? 0) ? [a, b] : [b, a]
    const sets = { ...first.sets, ...last.sets }
    if (!first.at && !last.cleared) for (const id in first.sets) if (countDone(first.sets[id]) > countDone(sets[id])) sets[id] = first.sets[id]
    const main = sessionDone(last) === 0 && !last.at ? first : last
    sessions[key] = { ...first, ...main, warmedUp: !!(a.warmedUp || b.warmedUp), sets, kg: { ...first.kg, ...last.kg }, feel: { ...first.feel, ...last.feel } }
  }
  const body = { ...ours.body }
  for (const [key, b] of Object.entries(theirs.body)) if (!body[key] || b.at > body[key].at) body[key] = b
  const protein = { ...ours.protein }
  for (const [key, p] of Object.entries(theirs.protein ?? {})) if (!protein[key] || p.at > protein[key].at) protein[key] = p
  const cardio = { ...ours.cardio }
  for (const [key, c] of Object.entries(theirs.cardio ?? {})) if (!cardio[key] || c.at > cardio[key].at) cardio[key] = c
  const checks = { ...ours.checks }
  for (const [key, c] of Object.entries(theirs.checks ?? {})) if (!checks[key] || c.at > checks[key].at) checks[key] = c
  const fresh = !ours.settingsAt && Object.values(ours.sessions).every((s) => sessionDone(s) === 0)
  const keys = Object.keys(SETTINGS), from = (k) => (fresh || stampOf(theirs, k) > stampOf(ours, k) ? theirs : ours)
  return {
    ...ours, ...Object.fromEntries(keys.map((k) => [k, from(k)[k] ?? SETTINGS[k]])), sessions, body, protein, cardio, checks,
    settingsAt: fresh ? theirs.settingsAt : Math.max(ours.settingsAt, theirs.settingsAt),
    stamps: ours.stamps || theirs.stamps ? Object.fromEntries(keys.map((k) => [k, stampOf(from(k), k)])) : null,
  }
}
