// Timing for every move: how fast it goes, when to breathe.
//
//   first   whether the rep starts by lifting or lowering
//   lift, lower   seconds for each half; top is the pause at the finish, rest the pause at the start
//   say     what to tell the person during the lift, the lower and the pause
//   swing   continuous back and forth, seconds for a full cycle
//   loop    continuous circle, seconds per turn
//   hold    a still position; relax for a stretch, balance for standing steady
const PRESS = { first: 'lift', lift: 0.8, lower: 1.9, top: 0.5, rest: 0.45, say: ['Press up', 'Lower slowly', 'Hold'] }
const PUSH = { first: 'lower', lift: 0.75, lower: 1.8, top: 0.35, rest: 0.5, say: ['Push up', 'Lower slowly', 'Hold'] }
const ROW = { first: 'lift', lift: 0.75, lower: 1.7, top: 0.7, rest: 0.45, say: ['Pull', 'Lower slowly', 'Squeeze'] }
const CURL = { first: 'lift', lift: 0.8, lower: 2.1, top: 0.45, rest: 0.45, say: ['Curl up', 'Lower slowly', 'Squeeze'] }
const SQUAT = { first: 'lower', lift: 0.9, lower: 1.8, top: 0.4, rest: 0.55, say: ['Stand up', 'Lower slowly', 'Hold'] }
const BRIDGE = { first: 'lift', lift: 0.75, lower: 1.7, top: 1, rest: 0.45, say: ['Push your hips up', 'Lower slowly', 'Squeeze'] }
const STRETCH = { hold: true, relax: true }
const STEADY = { hold: true, balance: true }

export const MOTION = {
  floorPress: PRESS, squeezePress: PRESS, shoulderPress: PRESS, easyFloorPress: PRESS, easyPress: PRESS,
  pushUp: PUSH, closePushUp: PUSH, wallPushUp: { ...PUSH, lower: 1.6 },
  kneePushUp: PUSH,
  overheadExtension: { ...PUSH, lower: 1.9, say: ['Straighten your arms', 'Lower slowly', 'Stretch'] },
  pullover: { ...PUSH, lift: 1.1, lower: 2.1, top: 0.5, say: ['Pull back', 'Reach back slowly', 'Stretch'] },
  oneArmRow: ROW, bentRow: ROW, easyRow: ROW,
  reverseFly: { ...ROW, top: 1, say: ['Lift', 'Lower slowly', 'Squeeze'] },
  lateralRaise: { ...ROW, lift: 0.9, lower: 2.1, top: 0.6, say: ['Raise to the sides', 'Lower slowly', 'Hold'] },
  curl: CURL, hammerCurl: CURL,
  gobletSquat: SQUAT, frontSquat: { ...SQUAT, lower: 3, top: 1 }, sumoSquat: { ...SQUAT, lower: 3, top: 2 }, easySquat: SQUAT, splitSquat: SQUAT, easySplitSquat: SQUAT,
  reverseLunge: { ...SQUAT, lift: 1.15, lower: 1.8, say: ['Drive up', 'Step back and lower', 'Hold'] },
  rdl: { ...SQUAT, lift: 1, lower: 2, say: ['Hips forward', 'Push your hips back', 'Stretch'] },
  hipHinge: { ...SQUAT, lift: 1.1, lower: 1.7, say: ['Stand tall', 'Push your hips back', 'Stretch'] },
  hipThrust: BRIDGE, gluteBridge: BRIDGE,
  calfRaise: { ...BRIDGE, lift: 0.65, lower: 2, say: ['Rise', 'Lower slowly', 'Hold high'] },
  deadBug: { first: 'lower', lift: 1.5, lower: 2.4, top: 0.4, rest: 0.3, say: ['Come back', 'Reach away slowly', 'Hold'] },
  bladeSqueeze: { first: 'lift', lift: 0.9, lower: 1.2, top: 1, rest: 0.25, say: ['Squeeze back', 'Release', 'Hold'] },
  catCow: { first: 'lower', lift: 2.2, lower: 2.2, top: 0.4, rest: 0.4, say: ['Round up', 'Let it dip', 'Hold'] },
  ankleRock: { first: 'lower', lift: 1.1, lower: 1.4, top: 0.5, rest: 0.2, say: ['Ease back', 'Knee over toes', 'Stretch'] },
  march: { first: 'lift', lift: 0.68, lower: 0.72, top: 0.04, rest: 0.04 },
  legSwing: { swing: 2 }, feetTogether: STEADY, tandem: STEADY, oneLeg: STEADY,
  widePushUp: PUSH, pikePushUp: PUSH,
  plankReach: { first: 'lift', lift: 1.1, lower: 1.3, top: 0.6, rest: 0.4, say: ['Reach forward', 'Return slowly', 'Hold still'] },
  mountainClimber: { first: 'lift', lift: 0.85, lower: 0.85, top: 0.05, rest: 0.1 },
  superman: { ...ROW, lift: 0.9, top: 1.2, say: ['Lift', 'Lower slowly', 'Hold'] },
  proneRow: { ...ROW, lift: 1, lower: 1.6, top: 0.8, say: ['Pull your elbows down', 'Reach forward slowly', 'Squeeze'] },
  snowAngel: { first: 'lift', lift: 1.8, lower: 1.8, top: 0.4, rest: 0.4, say: ['Sweep to your hips', 'Sweep back overhead', 'Squeeze'] },
  doorRow: { ...ROW, lift: 0.9, lower: 2, say: ['Pull your chest in', 'Lean back slowly', 'Squeeze'] },
  handCurl: { ...CURL, lift: 1.8, lower: 2.4, say: ['Curl up, pushing down', 'Lower, still pushing', 'Squeeze'] },
  birdDog: { first: 'lift', lift: 1.2, lower: 1.5, top: 1, rest: 0.4, say: ['Reach out', 'Return slowly', 'Hold still'] },
  bodySquat: SQUAT, bodySplit: SQUAT, bodyLunge: { ...SQUAT, lift: 1.15, lower: 3, top: 2, say: ['Drive up', 'Step back and lower', 'Hold'] },
  oneLegHinge: { ...SQUAT, lift: 1.1, lower: 2, say: ['Hips forward', 'Push your hips back', 'Stretch'] },
  bodyCalf: { ...BRIDGE, lift: 0.65, lower: 2, say: ['Rise', 'Lower slowly', 'Hold high'] },
  crunch: { ...BRIDGE, lift: 0.9, lower: 1.9, top: 0.7, say: ['Curl up', 'Lower slowly', 'Squeeze'] },
  longCrunch: { ...BRIDGE, lift: 1, lower: 3, top: 1, say: ['Curl up', 'Lower slowly', 'Squeeze'] },
  weightCrunch: { ...BRIDGE, lift: 1, lower: 3, top: 1, say: ['Curl up', 'Lower slowly', 'Squeeze'] },
  weightCalf: { ...BRIDGE, lift: 0.65, lower: 2, say: ['Rise', 'Lower slowly', 'Hold high'] },
  reverseCrunch: { ...BRIDGE, lift: 1, lower: 2.2, top: 0.5, say: ['Curl your hips up', 'Lower slowly', 'Squeeze'] },
  slideCurl: { ...BRIDGE, lift: 1.2, lower: 2.4, top: 0.5, say: ['Pull your heels in', 'Slide out slowly', 'Hips high'] },
  sideLunge: { ...SQUAT, lift: 1, lower: 1.8, say: ['Push back up', 'Sit to the side', 'Hold'] },
  bodyBridge: BRIDGE, wallSit: { hold: true },
  armCircles: { loop: 2.8 }, hipCircles: { loop: 3 },
  chestStretch: STRETCH, crossArm: STRETCH, childPose: STRETCH, calfStretch: STRETCH, hipFlexor: STRETCH, toeReach: STRETCH, kneeHug: STRETCH,
  plank: { hold: true }, sidePlank: { hold: true }, bodyMap: { hold: true },
}

const clamp = (x) => Math.min(1, Math.max(0, x))
export const soft = (x) => { const c = clamp(x); return c * c * (3 - 2 * c) }
// A lift: drives hard off the bottom, then eases into the top.
const drive = (x) => { const c = clamp(x) ** 0.88; return c * c * c * (c * (c * 6 - 15) + 10) }
// A controlled lower: one even speed, with a clean start and a clean stop.
const steady = (x) => {
  const c = clamp(x), r = 0.18
  return (c < r ? (c * c) / (2 * r) : c < 1 - r ? c - r / 2 : 1 - r - (1 - c) ** 2 / (2 * r)) / (1 - r)
}

export const repLength = (id) => {
  const m = MOTION[id]
  return m.loop ?? m.swing ?? (m.hold ? 4 : m.rest + m.lift + m.lower + m.top)
}
// Whether the move has a start and a finish, rather than going round or holding still.
export const hasReps = (id) => 'first' in MOTION[id]
// The moment in a rep when the finish position is held.
export const finishTime = (id) => { const m = MOTION[id]; return m.rest / 2 + (m.first === 'lift' ? m.lift : m.lower) + m.top / 2 }

function position(m, s) {
  if (m.loop) return s / m.loop
  if (m.swing) return 0.5 - 0.5 * Math.cos((2 * Math.PI * s) / m.swing)
  if (m.hold) return 0
  const [out, back] = m.first === 'lift' ? [drive, steady] : [steady, drive]
  const [go, ret] = m.first === 'lift' ? [m.lift, m.lower] : [m.lower, m.lift]
  const s1 = m.rest / 2, s2 = s1 + go, s3 = s2 + m.top
  return s < s1 ? 0 : s < s2 ? out((s - s1) / go) : s < s3 ? 1 : 1 - back((s - s3) / ret)
}

// The state of a rep after `s` seconds.
//   t       how far between start (0) and finish (1)
//   speed   how fast t is changing, per second
//   breath  how full the lungs are, from 0 to 1
export function motionAt(id, s) {
  const m = MOTION[id], length = repLength(id)
  const t = position(m, s)
  const speed = m.loop ? 0 : (position(m, Math.min(length, s + 0.02)) - position(m, Math.max(0, s - 0.02))) / 0.04
  if (m.loop || m.swing || m.hold) {
    const wave = 0.5 - 0.5 * Math.cos((2 * Math.PI * s) / length)
    return { t, speed, breath: wave, phase: '', cue: m.balance ? 'Stand tall, keep breathing' : m.relax ? (s < length / 2 ? 'Breathe in' : 'Breathe out, relax') : m.hold ? (s < length / 2 ? 'Breathe in, stay tight' : 'Breathe out, stay tight') : '' }
  }
  // Breathe in on the way down and out on the way up.
  const breath = m.first === 'lift' ? 1 - t : t
  const s1 = m.rest / 2, s2 = s1 + (m.first === 'lift' ? m.lift : m.lower), s3 = s2 + m.top
  const phase = s < s1 || s > length - s1 ? 'start' : s >= s2 && s < s3 ? 'finish' : 'moving'
  const cue = !m.say ? '' : phase === 'start' ? 'Get set' : phase === 'finish' ? m.say[2]
    : (s < s2) === (m.first === 'lift') ? `${m.say[0]}, breathe out` : `${m.say[1]}, breathe in`
  return { t, speed, breath, phase, cue }
}
