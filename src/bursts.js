// Short guided cardio: a hard burst, an easy march, and again.
// The full level has the timing of an 11 minute no-equipment session tested on inactive adults (Archila and others, 2021).
// That one had burpees and jumps. These moves keep a foot or both hands down, so they are quieter and kinder to knees.
import { loadsAny } from './swaps.js'

export const LEVELS = [
  { id: 'gentle', name: 'Gentle', work: 20, easy: 60, rounds: 6 },
  { id: 'medium', name: 'Medium', work: 40, easy: 60, rounds: 6 },
  { id: 'full', name: 'Full', work: 60, easy: 60, rounds: 5 },
]
const FAST = { figure: 'march', name: 'Fast march', tip: 'Knees high, arms pumping. As fast as you can stay in control.' }
const MOVES = [
  { figure: 'mountainClimber', name: 'Mountain climbers', tip: 'Hands under your shoulders, hips low. Drive one knee in, then the other, faster than the figure.' },
  FAST,
  { figure: 'bodyLunge', name: 'Step-back lunges', tip: 'Swap legs every time. Keep moving, but touch down softly.' },
  FAST,
  { figure: 'bodySquat', name: 'Quick squats', tip: 'Go faster than the figure, with your heels down.' },
]
const EASY = { figure: 'march', name: 'Easy march', tip: 'Slow right down and get your breath back.' }

// Every step in order. A move that loads a sore joint becomes a fast march.
export function stepsOf(level, sore = []) {
  const steps = [{ ...EASY, name: 'Warm up: march', tip: 'Start slowly, then a little faster.', kind: 'warm', seconds: 60 }]
  for (let i = 0; i < level.rounds; i++) {
    const move = MOVES[i % MOVES.length]
    if (i) steps.push({ ...EASY, kind: 'easy', seconds: level.easy })
    steps.push({ ...(loadsAny(move.figure, sore) ? FAST : move), kind: 'work', seconds: level.work, round: i + 1 })
  }
  return [...steps, { ...EASY, name: 'Cool down: march', tip: 'Slower and slower. Breathe out fully.', kind: 'cool', seconds: 60 }]
}
export const lengthOf = (level) => Math.round(stepsOf(level).reduce((n, s) => n + s.seconds, 0) / 60)

// Whole minutes for the cardio log. The bursts are hard and the marches between them brisk; warming up and cooling down do not count.
export const minutesFor = ({ work = 0, easy = 0 }) => ({ hard: Math.round(work / 60), brisk: Math.round(easy / 60) })
