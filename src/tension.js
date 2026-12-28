// How hard each muscle works at the start, middle and finish of a move, from 0 to 1.
// These are estimates from how each lift loads the joints, not measurements of a real person.
// The first muscles in each list are the ones the exercise is for.
const LEVELS = {
  floorPress: { chest: [0.95, 0.8, 0.4], triceps: [0.45, 0.7, 0.8], shoulders: [0.65, 0.5, 0.3], abs: 0.2 },
  squeezePress: { chest: [0.95, 0.9, 0.85], triceps: [0.4, 0.65, 0.75], shoulders: [0.55, 0.45, 0.3] },
  pushUp: { chest: [0.35, 0.75, 1], triceps: [0.5, 0.8, 0.7], shoulders: [0.35, 0.55, 0.75], abs: 0.5, glutes: 0.3 },
  kneePushUp: { chest: [0.25, 0.6, 0.8], triceps: [0.35, 0.65, 0.6], shoulders: [0.25, 0.45, 0.6], abs: 0.35 },
  closePushUp: { triceps: [0.45, 0.85, 1], chest: [0.3, 0.6, 0.8], shoulders: [0.3, 0.5, 0.7], abs: 0.5 },
  shoulderPress: { shoulders: [0.7, 1, 0.6], triceps: [0.25, 0.65, 0.9], traps: [0.15, 0.4, 0.85], abs: [0.3, 0.4, 0.5] },
  overheadExtension: { triceps: [0.35, 0.85, 1], shoulders: 0.35, abs: 0.4 },
  oneArmRow: { back: [0.3, 0.75, 1], biceps: [0.25, 0.7, 0.65], rearShoulders: [0.2, 0.55, 0.9], traps: [0.15, 0.45, 0.85], forearms: 0.55, lowerBack: 0.35 },
  bentRow: { back: [0.3, 0.75, 1], biceps: [0.25, 0.7, 0.65], rearShoulders: [0.2, 0.55, 0.9], traps: [0.15, 0.45, 0.85], lowerBack: 0.65, forearms: 0.55, hamstrings: 0.4 },
  pullover: { back: [0.2, 0.7, 1], chest: [0.2, 0.6, 0.85], triceps: [0.15, 0.4, 0.6], abs: [0.2, 0.4, 0.65] },
  reverseFly: { rearShoulders: [0.1, 0.65, 1], traps: [0.1, 0.5, 0.9], back: [0.1, 0.35, 0.6], lowerBack: 0.45 },
  curl: { biceps: [0.2, 1, 0.65], forearms: [0.35, 0.7, 0.5], abs: 0.2 },
  lateralRaise: { shoulders: [0.15, 0.75, 1], traps: [0.1, 0.4, 0.7], rearShoulders: [0.1, 0.35, 0.5], forearms: 0.4, abs: 0.2 },
  hammerCurl: { biceps: [0.2, 0.9, 0.6], forearms: [0.4, 0.95, 0.65], abs: 0.2 },
  gobletSquat: { quads: [0.15, 0.7, 1], glutes: [0.1, 0.6, 1], hamstrings: [0.1, 0.3, 0.45], innerThighs: [0.1, 0.4, 0.65], abs: [0.35, 0.5, 0.6], lowerBack: [0.25, 0.4, 0.55] },
  sumoSquat: { glutes: [0.1, 0.65, 1], innerThighs: [0.15, 0.6, 0.95], quads: [0.15, 0.6, 0.9], hamstrings: [0.1, 0.35, 0.5], lowerBack: [0.25, 0.4, 0.5], forearms: 0.45 },
  rdl: { hamstrings: [0.1, 0.65, 1], glutes: [0.15, 0.6, 0.9], lowerBack: [0.25, 0.6, 0.85], back: [0.25, 0.4, 0.55], forearms: 0.6, traps: 0.35 },
  reverseLunge: { quads: [0.2, 0.7, 1], glutes: [0.15, 0.65, 0.95], hamstrings: [0.1, 0.4, 0.55], calves: [0.15, 0.35, 0.45], abs: 0.4, forearms: 0.5 },
  splitSquat: { quads: [0.35, 0.75, 1], glutes: [0.25, 0.7, 1], hamstrings: [0.15, 0.4, 0.6], innerThighs: [0.2, 0.4, 0.55], abs: 0.4, forearms: 0.5 },
  hipThrust: { glutes: [0.2, 0.7, 1], hamstrings: [0.3, 0.6, 0.7], abs: 0.35, lowerBack: [0.1, 0.3, 0.45] },
  calfRaise: { calves: [0.25, 0.7, 1], forearms: 0.5, abs: 0.25 },
  plank: { abs: 0.95, obliques: 0.7, shoulders: 0.55, glutes: 0.5, quads: 0.45 },
  sidePlank: { obliques: 1, abs: 0.65, shoulders: 0.6, glutes: 0.55 },
  deadBug: { abs: [0.45, 0.75, 1], obliques: [0.3, 0.55, 0.75], quads: [0.4, 0.4, 0.35] },

  widePushUp: { chest: [0.4, 0.8, 1], shoulders: [0.4, 0.6, 0.8], triceps: [0.4, 0.6, 0.55], abs: 0.5, glutes: 0.3 },
  pikePushUp: { shoulders: [0.6, 0.85, 1], triceps: [0.45, 0.75, 0.8], traps: [0.7, 0.45, 0.3], chest: [0.1, 0.25, 0.4], abs: 0.35 },
  plankReach: { abs: [0.6, 0.8, 0.95], shoulders: [0.5, 0.7, 0.85], obliques: [0.4, 0.7, 0.85], glutes: 0.45, lowerBack: 0.35 },
  mountainClimber: { abs: [0.6, 0.75, 0.95], quads: [0.4, 0.65, 0.75], shoulders: 0.6, obliques: [0.4, 0.55, 0.65], chest: 0.3 },
  superman: { lowerBack: [0.15, 0.65, 1], glutes: [0.15, 0.6, 0.85], hamstrings: [0.1, 0.45, 0.65], rearShoulders: [0.1, 0.35, 0.55], traps: [0.1, 0.35, 0.55] },
  proneRow: { back: [0.3, 0.6, 0.85], rearShoulders: [0.45, 0.7, 0.95], traps: [0.4, 0.65, 0.9], lowerBack: 0.6, glutes: 0.35 },
  snowAngel: { rearShoulders: [0.55, 0.85, 0.75], traps: [0.55, 0.7, 0.8], back: [0.35, 0.55, 0.75], lowerBack: 0.6, glutes: 0.35 },
  doorRow: { back: [0.4, 0.75, 0.95], biceps: [0.35, 0.65, 0.6], rearShoulders: [0.25, 0.55, 0.8], traps: [0.2, 0.5, 0.8], forearms: 0.6, abs: 0.3 },
  handCurl: { biceps: [0.6, 0.95, 0.8], forearms: 0.5, triceps: 0.3 },
  birdDog: { lowerBack: [0.2, 0.45, 0.65], glutes: [0.15, 0.55, 0.8], abs: [0.35, 0.55, 0.65], shoulders: [0.25, 0.4, 0.55], hamstrings: [0.1, 0.35, 0.5] },
  bodySquat: { quads: [0.1, 0.6, 0.85], glutes: [0.1, 0.5, 0.8], hamstrings: [0.05, 0.25, 0.35], innerThighs: [0.1, 0.3, 0.5], abs: 0.3 },
  bodyLunge: { quads: [0.15, 0.65, 0.9], glutes: [0.1, 0.6, 0.85], hamstrings: [0.1, 0.35, 0.5], calves: [0.15, 0.3, 0.4], abs: 0.35 },
  oneLegHinge: { hamstrings: [0.15, 0.6, 0.9], glutes: [0.25, 0.6, 0.9], lowerBack: [0.15, 0.4, 0.6], calves: 0.4, abs: 0.35 },
  bodyCalf: { calves: [0.35, 0.8, 1], glutes: 0.25, abs: 0.2 },
  wallSit: { quads: 0.95, glutes: 0.45, hamstrings: 0.3, innerThighs: 0.35, calves: 0.25 },
  bodySplit: { quads: [0.35, 0.7, 0.95], glutes: [0.25, 0.6, 0.9], hamstrings: [0.15, 0.35, 0.5], innerThighs: [0.2, 0.35, 0.45], abs: 0.35 },
  crunch: { abs: [0.3, 0.8, 1], obliques: [0.2, 0.45, 0.6] },
  longCrunch: { abs: [0.45, 0.9, 1], obliques: [0.25, 0.5, 0.65] },
  weightCrunch: { abs: [0.35, 0.9, 1], obliques: [0.2, 0.5, 0.65], forearms: 0.2 },
  frontSquat: { quads: [0.2, 0.75, 1], glutes: [0.1, 0.65, 1], hamstrings: [0.1, 0.3, 0.45], innerThighs: [0.1, 0.4, 0.65], abs: [0.4, 0.55, 0.65], lowerBack: [0.25, 0.4, 0.55], shoulders: 0.3 },
  weightCalf: { calves: [0.4, 0.85, 1], glutes: 0.3, abs: 0.25, forearms: 0.4 },
  reverseCrunch: { abs: [0.35, 0.8, 1], obliques: [0.25, 0.5, 0.65], quads: 0.3 },
  slideCurl: { hamstrings: [0.95, 1, 0.75], glutes: [0.45, 0.5, 0.65], calves: 0.4, lowerBack: 0.35 },
  sideLunge: { glutes: [0.1, 0.6, 0.9], innerThighs: [0.2, 0.6, 0.9], quads: [0.15, 0.6, 0.85], hamstrings: [0.1, 0.3, 0.4], abs: 0.3 },
  bodyBridge: { glutes: [0.2, 0.65, 0.95], hamstrings: [0.3, 0.55, 0.7], abs: 0.35, lowerBack: [0.1, 0.3, 0.4] },

  feetTogether: { calves: 0.3, abs: 0.2 }, tandem: { calves: 0.4, glutes: 0.3, abs: 0.3 }, oneLeg: { glutes: 0.5, calves: 0.5, quads: 0.3, abs: 0.35 },

  // Stretches: the muscles being lengthened, not worked.
  chestStretch: { chest: 0.5, shoulders: 0.4, biceps: 0.3 }, crossArm: { rearShoulders: 0.5, traps: 0.3 }, childPose: { back: 0.5, lowerBack: 0.35, glutes: 0.3 },
  calfStretch: { calves: 0.5 }, hipFlexor: { quads: 0.5 }, toeReach: { hamstrings: 0.5, lowerBack: 0.3, calves: 0.3 }, kneeHug: { glutes: 0.5, lowerBack: 0.4 },

  march: { quads: [0.2, 0.6, 0.8], abs: [0.2, 0.45, 0.6], shoulders: 0.25, calves: 0.4 },
  armCircles: { shoulders: 0.5, traps: 0.35, back: 0.25 },
  bladeSqueeze: { back: [0.1, 0.4, 0.7], rearShoulders: [0.1, 0.4, 0.65], traps: [0.15, 0.45, 0.7] },
  wallPushUp: { chest: [0.15, 0.4, 0.55], triceps: [0.2, 0.4, 0.45], shoulders: [0.15, 0.3, 0.4], abs: 0.25 },
  catCow: { abs: [0.5, 0.3, 0.1], lowerBack: [0.1, 0.25, 0.45], back: [0.35, 0.25, 0.15], obliques: 0.2 },
  hipHinge: { hamstrings: [0.1, 0.35, 0.55], glutes: [0.15, 0.35, 0.5], lowerBack: [0.15, 0.35, 0.5] },
  hipCircles: { glutes: 0.35, obliques: 0.4, abs: 0.3, lowerBack: 0.3 },
  legSwing: { hamstrings: [0.45, 0.2, 0.35], glutes: [0.5, 0.25, 0.2], quads: [0.15, 0.25, 0.5], abs: 0.3 },
  ankleRock: { calves: [0.2, 0.35, 0.5], quads: [0.2, 0.3, 0.45] },
  gluteBridge: { glutes: [0.15, 0.5, 0.75], hamstrings: [0.2, 0.4, 0.5], abs: 0.25, lowerBack: [0.1, 0.2, 0.3] },
  easyFloorPress: { chest: [0.5, 0.4, 0.25], triceps: [0.25, 0.4, 0.45], shoulders: 0.3 },
  easyRow: { back: [0.2, 0.4, 0.55], biceps: [0.15, 0.4, 0.4], rearShoulders: [0.1, 0.3, 0.5], traps: [0.1, 0.25, 0.45], lowerBack: 0.4 },
  easySquat: { quads: [0.1, 0.4, 0.6], glutes: [0.1, 0.35, 0.55], hamstrings: [0.05, 0.2, 0.3], abs: 0.25 },
  easyPress: { shoulders: [0.35, 0.55, 0.35], triceps: [0.15, 0.35, 0.5], traps: [0.1, 0.25, 0.45], abs: 0.25 },
  easySplitSquat: { quads: [0.25, 0.45, 0.65], glutes: [0.2, 0.4, 0.6], hamstrings: [0.1, 0.25, 0.35], abs: 0.25 },
}

// Moves where one side does most of the work: that side, and how much the other side still does.
export const LEAD = {
  oneArmRow: ['R', 0.3], handCurl: ['R', 0], reverseLunge: ['L', 0.35], splitSquat: ['L', 0.35], easySplitSquat: ['R', 0.45],
  hipThrust: ['L', 0.25], bodyBridge: ['L', 0.25], sideLunge: ['L', 0.45], bodyLunge: ['L', 0.35], bodySplit: ['L', 0.45], bodyCalf: ['L', 0.1], weightCalf: ['L', 0.1], oneLegHinge: ['L', 0.3], birdDog: ['L', 0.35], sidePlank: ['L', 0.35], march: ['R', 0.35], legSwing: ['R', 0.4], ankleRock: ['R', 0.4], crossArm: ['R', 0.1], calfStretch: ['L', 0.1], hipFlexor: ['R', 0.1],
}

export const NAMES = {
  chest: 'Chest', back: 'Upper back', traps: 'Traps', shoulders: 'Shoulders', rearShoulders: 'Rear shoulders', biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearms',
  abs: 'Abs', obliques: 'Side abs', lowerBack: 'Lower back', glutes: 'Glutes', quads: 'Front thighs', hamstrings: 'Hamstrings', innerThighs: 'Inner thighs', calves: 'Calves',
}

export const musclesOf = (id) => Object.keys(LEVELS[id] ?? {})
// The most a muscle works at any point in a move.
export const peakOf = (id, muscle) => { const v = LEVELS[id]?.[muscle] ?? 0; return Array.isArray(v) ? Math.max(...v) : v }

// Tension in every muscle at this moment. `m` comes from motionAt; `lifts` is whether the rep starts by lifting.
export function tensionAt(id, m, lifts, strain = 0) {
  const up = m.speed * (lifts ? 1 : -1)
  // Lifting is the hardest part, holding a little less, lowering least.
  const phase = m.phase ? 0.88 + 0.12 * Math.tanh(up * 2.5) : 1
  const out = {}
  for (const [muscle, v] of Object.entries(LEVELS[id])) {
    let level = v
    if (Array.isArray(v)) {
      const t = Math.min(1, Math.max(0, m.t)), [a, b, c] = v
      // A smooth curve through all three values.
      level = a * (1 - t) * (1 - 2 * t) + 4 * b * t * (1 - t) + c * t * (2 * t - 1)
    }
    out[muscle] = Math.min(1, Math.max(0.03, level * phase))
  }
  // An arched or rounded back moves the load onto the lower back.
  if (strain) out.lowerBack = Math.max(out.lowerBack ?? 0, strain * (0.6 + 0.4 * m.t))
  return out
}

// The same colours as on the figure, for bars and charts.
export function heatColour(v) {
  const stops = [[0, 246, 206, 92], [0.4, 240, 160, 50], [0.65, 232, 88, 30], [1, 200, 24, 20]]
  const k = Math.max(1, stops.findIndex(([at]) => v <= at)), [a, b] = [stops[k - 1], stops[k]], s = (Math.min(1, v) - a[0]) / (b[0] - a[0])
  return `rgb(${[1, 2, 3].map((c) => Math.round(a[c] + (b[c] - a[c]) * s)).join(' ')})`
}
