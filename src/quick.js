// Short guided sessions that need nothing but some floor: for a rest day, a busy day, or on top of a workout.
import { MOVES, REST_DAY } from './plan.js'

const step = (id, amount, name, tip) => ({ id, amount, name: name ?? MOVES[id][0], tip: tip ?? MOVES[id][1] })
// From steadiest to hardest. Each good day moves one up, and needing the wall moves one down.
const STANDS = [
  ['feetTogether', 'Feet together', 'Stand tall with your feet touching. Keep one hand just above the wall or worktop.'],
  ['tandem', 'Heel to toe', 'Put one foot straight in front of the other, heel touching toes. Look ahead, not down.'],
  ['oneLeg', 'Stand on one leg', 'Lift one foot a little. Stay tall, with a hand ready to touch the wall.'],
  ['oneLeg', 'One leg, turning your head', 'Stand on one leg and slowly look left, then right. Keep a hand ready to touch the wall.'],
]
export const balanceLevel = (short) => Object.keys(short).sort().reduce((n, k) => Math.max(0, Math.min(STANDS.length - 1, n + (short[k].balance ? short[k].steady ?? 0 : 0))), 0)
const balance = (level) => {
  const [id, name, tip] = STANDS[level], stand = { ...step(id, level ? '30 sec each side' : '30 sec', name, tip), sides: level > 0 }
  const chair = step('easySquat', '8, fast up', 'Chair stands', 'Use a firm chair against a wall. Stand up as fast as you safely can, then sit down slowly over 3 seconds.')
  return [step('march', '60 sec', 'March beside a wall'), stand, chair, { ...stand }, { ...chair }, step('ankleRock', '10 each side')]
}

export const SHORT = [
  { id: 'boost', name: '5-minute boost', what: 'Gets you moving. Short bursts still help your fitness.', steps: () => [
    step('march', '45 sec'), step('easySquat', '45 sec', 'Squats', 'Arms out in front, heels down. Go at a pace you can keep.'), step('wallPushUp', '45 sec'),
    step('hipHinge', '45 sec'), step('gluteBridge', '45 sec'), step('march', '45 sec', 'Fast march', 'Knees high and arms pumping.')] },
  { id: 'mobility', name: 'Loosen up', what: 'Moves every big joint gently.', steps: () => [
    step('catCow', '10 slow'), step('armCircles', '10 forward, 10 back'), step('bladeSqueeze', '15'), step('hipCircles', '10 each way'), step('legSwing', '10 each leg'), step('ankleRock', '10 each side'), step('hipHinge', '10 slow')] },
  { id: 'stretch', name: 'Stretch', what: 'Seven gentle stretches for your whole body.', steps: () => REST_DAY },
  { id: 'balance', name: 'Balance', what: 'Steadier on your feet. It lowers the risk of falls, most of all after 65.', steps: balance },
]
export const minutesOfShort = (steps) => Math.max(1, Math.round(steps.reduce((n, s) => n + (s.amount.includes(' sec') ? parseInt(s.amount) * (s.sides ? 2 : 1) : 35) + 10, 0) / 60))
