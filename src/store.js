import { useEffect, useState } from 'react'
import { DEFAULT_REST } from './plan.js'

const KEY = 'gym.v1'
const EMPTY = { restDays: DEFAULT_REST, sessions: {} }

// sessions: { 'YYYY-MM-DD': { workoutId, warmedUp, sets: { exerciseId: [reps | null, ...] } } }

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
  return key ? { key, sets: sessions[key].sets[exerciseId] } : null
}

// Downloads everything the app has saved as one JSON file.
export function exportData(data) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `gym-backup-${dateKey(new Date())}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x)

// Parses a backup file, throwing if it is not one of ours.
export function readBackup(text) {
  const b = JSON.parse(text)
  const restOk = Array.isArray(b?.restDays) && new Set(b.restDays).size === 2 && b.restDays.length === 2 &&
    b.restDays.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)
  const sessionsOk = isObject(b?.sessions) && Object.entries(b.sessions).every(([key, s]) =>
    /^\d{4}-\d{2}-\d{2}$/.test(key) && typeof s?.workoutId === 'string' && isObject(s.sets) &&
    Object.values(s.sets).every((sets) => Array.isArray(sets) && sets.every((r) => r === null || Number.isFinite(r))))
  if (!restOk || !sessionsOk) throw new Error('Not a gym backup')
  return { restDays: b.restDays, sessions: b.sessions }
}

// Adds a backup to this device's log without removing anything. If both have the
// same exercise on the same day, the one with more sets done wins.
export function mergeBackup(current, backup) {
  const sessions = { ...current.sessions }
  for (const [key, theirs] of Object.entries(backup.sessions)) {
    const ours = sessions[key]
    if (!ours || sessionDone(ours) === 0) { sessions[key] = theirs; continue }
    const sets = { ...ours.sets }
    for (const [id, reps] of Object.entries(theirs.sets)) {
      if (countDone(reps) > countDone(sets[id])) sets[id] = reps
    }
    sessions[key] = { ...ours, warmedUp: ours.warmedUp || theirs.warmedUp, sets }
  }
  const isFresh = Object.values(current.sessions).every((s) => sessionDone(s) === 0)
  return { restDays: isFresh ? backup.restDays : current.restDays, sessions }
}
