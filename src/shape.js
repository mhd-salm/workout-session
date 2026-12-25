import { createContext } from 'react'

// Turns saved body measurements into how thick each part of the 3D figure is.
// 1 is the figure as it was made. It stands for this person:
const TYPICAL = { height: 175, weight: 72, chest: 97, waist: 81, arm: 32, thigh: 55 }
export const PARTS = ['chest', 'waist', 'hips', 'arm', 'forearm', 'thigh', 'calf', 'neck']
// Real changes are small, so the figure shows them somewhat larger than life.
const BOOST = 1.5
// The person's own shape, for every figure in the app.
export const Shape = createContext(null)
const within = (x, low, high) => Math.min(high, Math.max(low, x))

// Every measurement as it was on one day. Before the first time one was taken, that first value counts.
export function measuresAt(body, day = '9999') {
  const found = {}
  for (const key of Object.keys(body).sort()) for (const m in TYPICAL) if (body[key][m] > 0 && (key <= day || !found[m])) found[m] = body[key][m]
  return found
}

// Anything not measured is estimated from the weight, or left as it is.
export function shapeOf(m) {
  if (!Object.keys(m).some((k) => k !== 'height')) return null
  const tall = (m.height ?? TYPICAL.height) / TYPICAL.height
  const heavy = m.weight ? m.weight / TYPICAL.weight / tall ** 2 : 1
  const girth = (part, power) => (m[part] ? m[part] / TYPICAL[part] / tall : heavy ** power)
  const chest = girth('chest', 0.45), waist = girth('waist', 0.7), arm = girth('arm', 0.5), thigh = girth('thigh', 0.45)
  const real = { chest, waist, hips: (waist + 2 * thigh) / 3, arm, forearm: 1 + (arm - 1) * 0.6, thigh, calf: 1 + (thigh - 1) * 0.7, neck: 1 + (heavy ** 0.4 + chest - 2) * 0.4 }
  return Object.fromEntries(PARTS.map((p) => [p, within(1 + (real[p] - 1) * BOOST, 0.72, 1.6)]))
}
