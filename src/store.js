import { useEffect, useState } from 'react'
import { DEFAULT_KG, DEFAULT_REST, EQUIPMENT, EXERCISE_IDS, PRESETS, STAGE_IDS } from './plan.js'

const KEY = 'gym.v1'
// What the person can change about the programme. The newest of each wins.
const SETTINGS = { restDays: DEFAULT_REST, week: null, equipment: 'dumbbells', dumbbell: DEFAULT_KG, kg: {}, moreSets: {}, custom: {}, workouts: {}, remindAt: '18:00', plan: null, owned: [], sore: {}, easyFrom: [], easyAsked: null, voice: false, pairs: false, colour: 'blue', mode: 'auto', notes: {}, restLength: 1, sound: true, goals: [], tougher: {}, welcomed: false, loud: false }
export const COLOURS = [['blue', 'Blue'], ['green', 'Green'], ['violet', 'Violet'], ['rose', 'Rose']]
export const RESTS = [[0.7, 'Shorter'], [1, 'Normal'], [1.4, 'Longer']]
export const MODES = [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']]
const EMPTY = { ...SETTINGS, settingsAt: 0, stamps: null, sessions: {}, body: {}, protein: {}, cardio: {}, checks: {}, short: {} }

// sessions: { 'YYYY-MM-DD': { workoutId, warmedUp, at, sets: { exerciseId: [reps | null, ...] }, kg: { exerciseId: kg }, swap: { plannedId: exerciseId }, minutes: 15 | 30 | 45, feel: { exerciseId: 'easy' | 'right' | 'hard' }, rate: the same for the whole workout, cooled, light: true when done in an easy week that was ended early or on a `tired` day, tired: true for an easier version, note, spent: seconds, last: when a set was last logged, cleared: when it was deleted, loads: { exerciseId: [kg | null, ...] } when the weight changed between sets } }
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
// tougher:  { exerciseId: kg }, exercises now done in the version `harder` describes, at that weight (0 without weights)
// short:    { 'YYYY-MM-DD': { at, boost, mobility, stretch, balance: 1, steady: 1 | -1 } }, short sessions done, see quick.js
// loud:     whether beeps ignore the silent switch of an iPhone
// welcomed: whether the first questions were answered or skipped
// A session can also hold what was changed for that day only: added: [exerciseId], out: [slot], order: [slot]; and tough: { exerciseId: true }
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
// Fills in what an older copy does not have. A setting it never knew counts as never changed.
const filled = (saved) => ({ ...EMPTY, ...saved, ...(!saved.stamps && saved.settingsAt > 0 && { stamps: Object.fromEntries(Object.keys(SETTINGS).map((k) => [k, k in saved ? saved.settingsAt : 0])) }) })
export const blank = () => ({ ...EMPTY })

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY))
    return saved ? filled(saved) : EMPTY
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
// The weight of one set. `loads` is only there when the weight changed between sets.
export const kgAt = (s, id, i) => s.loads?.[id]?.[i] ?? s.kg?.[id] ?? DEFAULT_KG
// The sets at the weight used for most of them, the heavier one when it is a tie. A lighter last set is left out.
function mainSets(s, id) {
  const sets = s.sets[id], at = new Map()
  sets.forEach((r, i) => { if (r != null) { const kg = kgAt(s, id, i); at.set(kg, [...(at.get(kg) ?? []), r]) } })
  if (at.size < 2) return { kg: at.keys().next().value, sets }
  const [kg, most] = [...at].reduce((a, b) => (b[1].length > a[1].length || (b[1].length === a[1].length && b[0] > a[0]) ? b : a))
  return { kg, sets: most }
}

export function lastTime(sessions, exerciseId, beforeKey) {
  const key = Object.keys(sessions)
    .filter((k) => k < beforeKey && countDone(sessions[k].sets[exerciseId]) > 0)
    .sort()
    .pop()
  if (!key) return null
  const { feel, rate } = sessions[key]
  return { key, ...mainSets(sessions[key], exerciseId), tough: !!sessions[key].tough?.[exerciseId], feel: feel?.[exerciseId] ?? rate }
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
export const emptied = (s) => ({ workoutId: s.workoutId, sets: Object.fromEntries(Object.keys(s.sets).map((id) => [id, []])), warmedUp: false, cleared: Date.now(), tired: false, light: false, at: Date.now() })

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
    each(s.swap ?? {}, (x) => typeof x === 'string') && [undefined, null, 15, 30, 45].includes(s.minutes) && [undefined, null, 'easy', 'right', 'hard'].includes(s.rate) && each(s.feel ?? {}, (f) => typeof f === 'string') && typeof (s.note ?? '') === 'string' && typeof (s.tired ?? false) === 'boolean' && each(s.loads ?? {}, (l) => Array.isArray(l) && l.every((x) => x === null || Number.isFinite(x))) && ['added', 'out', 'order'].every((k) => s[k] == null || (Array.isArray(s[k]) && s[k].every((x) => typeof x === 'string'))) && isObject(s.tough ?? {}) && Number.isFinite(s.spent ?? 0) && Number.isFinite(s.last ?? 0) && each(s.sets, (sets) => Array.isArray(sets) && sets.every((r) => r === null || Number.isFinite(r)))))
  // Older backups have none of these.
  const d = filled(b)
  need(d.week === null || (Array.isArray(d.week) && d.week.length === 7 && d.week.every((x) => typeof x === 'string')))
  const weight = (x) => Number.isFinite(x) && x > 0 && x <= 200
  need(Object.hasOwn(EQUIPMENT, d.equipment) && PRESETS.includes(d.dumbbell) && each(d.kg, weight) && each(d.moreSets, (m) => isObject(m) && weight(m.kg) && Number.isInteger(m.sets) && m.sets > 0))
  const day = (x) => typeof x === 'string' && DAY.test(x)
  need(Array.isArray(d.owned) && d.owned.every((kg, i) => PRESETS.includes(kg) && (i === 0 || kg > d.owned[i - 1])) && each(d.sore, day) && Array.isArray(d.easyFrom) && d.easyFrom.every(day) && (d.easyAsked === null || day(d.easyAsked)) && typeof d.voice === 'boolean' && typeof d.pairs === 'boolean' && typeof d.sound === 'boolean' && RESTS.some(([x]) => x === d.restLength) && each(d.notes, (x) => typeof x === 'string') && COLOURS.some(([id]) => id === d.colour) && MODES.some(([id]) => id === d.mode) && (d.stamps === null || numbers(d.stamps)))
  need(Object.keys(d.protein).every(day) && each(d.protein, (p) => isObject(p) && Number.isFinite(p.at) && typeof p.ok === 'boolean'))
  need(Object.keys(d.cardio).every(day) && each(d.cardio, (c) => numbers(c) && c.brisk >= 0 && c.hard >= 0))
  need(Object.keys(d.checks).every(day) && each(d.checks, (c) => isObject(c) && KINDS.includes(c.kind) && [c.at, c.push, c.stand, c.hold].every((n) => Number.isFinite(n) && n >= 0)))
  need(Object.keys(d.short).every(day) && each(d.short, numbers) && numbers(d.tougher) && typeof d.welcomed === 'boolean' && typeof d.loud === 'boolean')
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

// One day of cardio is totals plus what was added when: `b` for brisk or `h` for hard, then the time, like b1790000000000: 10.
// Two devices can then both add on the same day. Older versions only read and write the totals.
const PART = /^[bh]\d+$/
const partsOf = (c) => {
  const parts = Object.entries(c ?? {}).filter(([k]) => PART.test(k)), sum = (x) => parts.reduce((n, [k, v]) => (k[0] === x ? n + v : n), 0)
  return parts.length && sum('b') === c.brisk && sum('h') === c.hard ? parts : null
}
const cardioDay = (parts, at, cleared) => ({ at, ...(cleared && { cleared }), brisk: 0, hard: 0, ...Object.fromEntries(parts), ...parts.reduce((t, [k, v]) => ({ ...t, [k[0] === 'b' ? 'brisk' : 'hard']: t[k[0] === 'b' ? 'brisk' : 'hard'] + v }), { brisk: 0, hard: 0 }) })
export function addCardio(c, { brisk = 0, hard = 0 }, now = Date.now()) {
  const before = partsOf(c) ?? [['b', c?.brisk], ['h', c?.hard]].filter(([, v]) => v > 0).map(([k, v]) => [k + (c.at ?? 0), v])
  return cardioDay([...before, ...[['b', brisk], ['h', hard]].filter(([, v]) => v > 0).map(([k, v]) => [k + now, v])], now, c?.cleared)
}
export const clearCardio = (now = Date.now()) => ({ at: now, cleared: now, brisk: 0, hard: 0 })
function mergeCardio(a, b) {
  const pa = partsOf(a) ?? (a.cleared ? [] : null), pb = partsOf(b) ?? (b.cleared ? [] : null)
  if (!pa || !pb) return (b.at ?? 0) > (a.at ?? 0) ? b : a
  const cleared = Math.max(a.cleared ?? 0, b.cleared ?? 0)
  return cardioDay(Object.entries(Object.fromEntries([...pa, ...pb])).filter(([k]) => +k.slice(1) > cleared).sort(([x], [y]) => (x < y ? -1 : 1)), Math.max(a.at ?? 0, b.at ?? 0), cleared)
}

// Combines two logs without losing anything. For the same exercise on the same day the later
// change wins; logs from before changes were stamped fall back on the one with more sets done.
export function mergeBackup(ours, theirs) {
  const sessions = { ...ours.sessions }
  for (const [key, b] of Object.entries(theirs.sessions)) {
    const a = sessions[key]
    if (!a || same(a, b)) { sessions[key] = a ?? b; continue }
    const [first, last] = (b.at ?? 0) > (a.at ?? 0) ? [a, b] : [b, a]
    // Deleted since the other copy was last changed, so nothing of that one comes back.
    if (last.cleared === true || last.cleared > (first.at ?? 0)) { sessions[key] = last; continue }
    const sets = { ...first.sets, ...last.sets }, loads = { ...first.loads }
    for (const id in last.sets) { if (last.loads?.[id]) loads[id] = last.loads[id]; else delete loads[id] }
    if (!first.at && !last.cleared) for (const id in first.sets) if (countDone(first.sets[id]) > countDone(sets[id])) { sets[id] = first.sets[id]; if (first.loads?.[id]) loads[id] = first.loads[id] }
    const main = sessionDone(last) === 0 && !last.at ? first : last
    sessions[key] = { ...first, ...main, warmedUp: !!(last.at ? last.warmedUp ?? first.warmedUp : a.warmedUp || b.warmedUp), sets, ...(Object.keys(loads).length ? { loads } : { loads: undefined }), kg: { ...first.kg, ...last.kg }, feel: { ...first.feel, ...last.feel }, ...((first.tough || last.tough) && { tough: { ...first.tough, ...last.tough } }) }
  }
  const body = { ...ours.body }
  for (const [key, b] of Object.entries(theirs.body)) { const a = body[key]; body[key] = !a ? b : (b.at ?? 0) > (a.at ?? 0) ? { ...a, ...b } : { ...b, ...a } } // each measurement on its own
  const protein = { ...ours.protein }
  for (const [key, p] of Object.entries(theirs.protein ?? {})) if (!protein[key] || p.at > protein[key].at) protein[key] = p
  const cardio = { ...ours.cardio }
  for (const [key, c] of Object.entries(theirs.cardio ?? {})) cardio[key] = cardio[key] ? mergeCardio(cardio[key], c) : c
  const checks = { ...ours.checks }
  for (const [key, c] of Object.entries(theirs.checks ?? {})) if (!checks[key] || c.at > checks[key].at) checks[key] = c
  const short = { ...ours.short }
  for (const [key, c] of Object.entries(theirs.short ?? {})) { const a = short[key]; short[key] = !a ? c : c.at > a.at ? { ...a, ...c } : { ...c, ...a } }
  const fresh = !ours.settingsAt && Object.values(ours.sessions).every((s) => sessionDone(s) === 0)
  const keys = Object.keys(SETTINGS), from = (k) => (fresh || stampOf(theirs, k) > stampOf(ours, k) ? theirs : ours)
  return {
    ...ours, ...Object.fromEntries(keys.map((k) => [k, from(k)[k] ?? SETTINGS[k]])), sessions, body, protein, cardio, checks, short,
    settingsAt: fresh ? theirs.settingsAt : Math.max(ours.settingsAt, theirs.settingsAt),
    stamps: ours.stamps || theirs.stamps ? Object.fromEntries(keys.map((k) => [k, stampOf(from(k), k)])) : null,
  }
}
