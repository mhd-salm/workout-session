// Start (a) and finish (b) positions for every exercise, in centimetres.
//
// World axes: x is the way the person faces when standing, y is up, z is their right.
// Limbs have fixed lengths, so joints are solved from where the hands and feet are.
// `loop` moves go round continuously instead of there and back.
// `order` gives a limb its own part of the movement, so a foot can land before the hips finish.
// `b` only lists what changes from `a`. For limbs, z always means "outwards".
//
//   hip      [x, y] of the middle of the hips
//   torso    angle of the spine: 90 upright, 0 face down, 180 lying on the back
//   line     straight-body positions on the toes: height of the shoulders
//   arm/leg  both sides; armR, armL, legR, legL override one side
//     at     wrist or ankle position    rel   the same, measured from the hips along the torso
//     drop   the wrist's position measured from the shoulder
//     ball   [x, z, heel lift, toes out] for a foot on the floor
//     u, f   or the angle of the upper and lower part: [angle, outwards]
//     toe    the angle the toes point, when the foot is off the floor
//     arc    how far the path curves away from a straight line
//     tuck   extra bend of the knee half way, so a swinging foot clears the floor
//     blade  shoulder blade movement: [forwards, up]
//     pole   the way the elbow or knee points
//     roll   how far the palm turns up from facing the body, in degrees
//     grip   how the hand is held: neutral (palms in), cross (palms down or away), down (the same, but open),
//            flat, wall, sideWall (resting on a surface), fist (empty)
import { Vector3 as V } from 'three'
import { soft } from './motion.js'

export const LEN = { torso: 49, upperArm: 27.5, forearm: 26.5, thigh: 42, shin: 42, palm: 8, grasp: 3 }
const SHOULDER = [1.5, 18]
const HIP = 10
const LEGS = LEN.thigh + LEN.shin

const stand = { hip: [0, 91.3], torso: 90, leg: { ball: [13, 11, 0, 8] } }
const supine = { hip: [0, 11], torso: 180, leg: { ball: [51, 12, 0, 0] }, mat: true }
const hang = { drop: [2, -51.5, 30.5], pole: [-1, 0, 0.2], grip: 'neutral' }
const hinge = { hip: [-22, 80], torso: 28, head: 12, leg: { ball: [13, 12, 0, 8] } }

const onHips = { rel: [3, 7, 19.5], pole: [-0.6, 0.2, 1], hand: 'front', grip: 'rest' }

export const POSES = {
  floorPress: { view: 35, weight: 'pair', muscles: ['chest', 'triceps', 'shoulders'],
    a: { ...supine, arm: { at: [-30, 30, 39], pole: [0.65, -0.3, 0.7], arc: [0, 0, 4], blade: [-2, 0], grip: 'cross' } },
    b: { arm: { at: [-47, 64, 19], blade: [1, 0] } } },
  squeezePress: { view: 35, weight: 'pair', muscles: ['chest', 'triceps'],
    a: { ...supine, arm: { at: [-39, 33, 11.4], pole: [0.7, 0, 1], hand: [0, 1, 0], blade: [-1, 0], grip: 'neutral' } },
    b: { arm: { at: [-46, 63.5, 11.4], blade: [3, 0] } } },
  pushUp: { view: 25, muscles: ['chest', 'triceps', 'shoulders'],
    a: { line: 55, lift: 70, mat: true, arm: { at: [127, 4, 25], pole: [-1, 0.3, 0.8], blade: [2, 0], grip: 'flat' } },
    b: { line: 17, arm: { blade: [-2, 0] } } },
  closePushUp: { view: 25, muscles: ['triceps', 'chest'],
    a: { line: 55, lift: 70, mat: true, arm: { at: [124, 4, 11], pole: [-1, 0.3, 0.15], blade: [2, 0], grip: 'flat' } },
    b: { line: 19, arm: { blade: [-2, 0] } } },
  shoulderPress: { view: 50, weight: 'pair', muscles: ['shoulders', 'triceps'],
    a: { ...stand, arm: { at: [9, 146, 27], pole: [0.35, -1, 0.35], hand: [0, 1, 0], arc: [0, 0, 5], blade: [0, 0], grip: 'cross' } },
    b: { arm: { at: [2, 197, 19], blade: [0, 3.5] } } },
  overheadExtension: { view: 20, weight: { shared: 'up' }, muscles: ['triceps'],
    a: { ...stand, arm: { u: [99, -8], f: [105, -25], grip: 'cross' } },
    b: { arm: { u: [95, -8], f: [210, -22] } } },

  oneArmRow: { view: 15, weight: 'right', chair: [58, 1], muscles: ['back', 'biceps'],
    a: { hip: [0, 84], torso: 15, head: 14, legR: { ball: [-8, 12, 0, 5] }, legL: { ball: [24, 12, 0, 5] },
      armL: { at: [52, 49.4, 18], pole: [-1, 0, 0.3], grip: 'flat' },
      armR: { at: [47, 44, 22], pole: [-1, 0.7, 0.1], arc: [2, -3, 3], blade: [3, 0], grip: 'neutral' } },
    b: { armR: { at: [20, 75, 30], blade: [-3, 0] } } },
  bentRow: { view: 25, weight: 'pair', muscles: ['back', 'biceps'],
    a: { ...hinge, arm: { at: [25, 50, 26], pole: [-1, 0.7, 0.2], arc: [3, -3, 3], blade: [2.5, 0], grip: 'neutral' } },
    b: { arm: { at: [-3, 81, 32], blade: [-3, 0] } } },
  pullover: { view: 15, weight: { shared: 'arm' }, muscles: ['back', 'chest'],
    a: { ...supine, arm: { u: [84, -8], f: [94, -25], blade: [0, 0], grip: 'cross' } },
    b: { arm: { u: [158, -8], f: [170, -25], blade: [0, 3] } } },
  reverseFly: { view: -50, muscles: ['rearShoulders', 'back'],
    a: { ...hinge, arm: { u: [-90, 3], f: [-86, 5], blade: [2.5, 0], grip: 'fist' } },
    b: { arm: { u: [-90, 86], f: [-80, 86], blade: [-2.5, 0] } } },
  curl: { view: 35, weight: 'pair', muscles: ['biceps'],
    a: { ...stand, arm: { u: [-90, 7], f: [-82, 10], roll: 0, grip: 'neutral' } },
    b: { arm: { u: [-88, 7], f: [55, 8], roll: 85 } } },
  hammerCurl: { view: 35, weight: 'pair', muscles: ['biceps', 'forearms'],
    a: { ...stand, arm: { u: [-90, 7], f: [-82, 10], grip: 'neutral' } },
    b: { arm: { u: [-88, 7], f: [52, 6] } } },

  gobletSquat: { view: 35, weight: { shared: 'torso', cup: true }, muscles: ['quads', 'glutes'],
    a: { ...stand, hip: [0, 90], leg: { ball: [13, 17, 0, 20], pole: [1, 0, 0.36] },
      arm: { rel: [22, 37, 5], pole: [-0.1, -1, 0.5], hand: 'torso', grip: 'cross' } },
    b: { hip: [-22, 43], torso: 66 } },
  sumoSquat: { view: 60, weight: { shared: 'up', sides: true }, muscles: ['glutes', 'quads', 'innerThighs'],
    a: { hip: [0, 86], torso: 88, leg: { ball: [10, 40, 0, 40], pole: [0.77, 0, 0.64] },
      arm: { at: [17, 86, 5], pole: [-1, 0, 0.4], grip: 'cross' } },
    b: { hip: [-13, 50], torso: 74, arm: { at: [11, 46, 5] } } },
  rdl: { view: -25, weight: 'pair', muscles: ['hamstrings', 'glutes'],
    a: { ...stand, arm: { drop: [21, -48.5, 18], pole: [-1, 0, 0.2], grip: 'cross' } },
    b: { hip: [-28, 80], torso: 24, head: 6, arm: { drop: [6, -52, 18] } } },
  reverseLunge: { view: 20, weight: 'pair', muscles: ['quads', 'glutes'],
    a: { ...stand, arm: hang, legL: { ball: [13, 10, 0, 0] }, legR: { ball: [13, 10, 0, 0] } },
    b: { hip: [-38, 51], torso: 86, legR: { ball: [-80, 10, 60, 0] } }, step: 7,
    order: { legR: [0, 0.86] } },
  splitSquat: { view: 20, weight: 'pair', chair: [-88, -1], muscles: ['quads', 'glutes'],
    a: { hip: [-20, 83], torso: 82, arm: hang, legL: { ball: [13, 10, 0, 0] },
      legR: { at: [-68, 51.5, 9], toe: -174, pole: [1, -0.6, 0] } },
    b: { hip: [-36, 51], torso: 78 } },
  hipThrust: { view: 15, weight: 'hip', muscles: ['glutes', 'hamstrings'],
    a: { ...supine, head: 0, legL: { ball: [49, 9, 0, 0] }, legR: { u: [48, 0], f: [44, 0] },
      arm: { rel: [20, 15, 17], pole: [-0.2, -0.2, 1], hand: [1, 0, -0.3], grip: 'fist' } },
    b: { hip: [-4.6, 31.7], torso: 205, head: -25, legR: { u: [24, 0], f: [22, 0] } } },
  calfRaise: { view: -50, weight: 'pair', muscles: ['calves'],
    a: { ...stand, arm: hang },
    b: { hip: [9.5, 100.6], leg: { ball: [13, 11, 45, 8] } } },

  plank: { view: 20, hold: true, muscles: ['abs', 'shoulders'],
    a: { line: 36, lift: 70, mat: true, arm: { u: [-90, 0], f: [0, -10], grip: 'fist' } }, b: {} },
  sidePlank: { view: 0, hold: true, muscles: ['obliques', 'abs'],
    a: { side: true, line: 54.5, mat: true,
      armL: { dir: [[0, -1, 0], [0, 0, 1]], front: [0, 0, 1], grip: 'fist' },
      armR: { rel: [4, 6, 20], pole: [0, 0.6, 1], grip: 'fist' } }, b: {} },
  deadBug: { view: 20, alternate: true, muscles: ['abs'],
    a: { ...supine, arm: { u: [88, 0], f: [90, 0], grip: 'fist' }, leg: { u: [90, 0], f: [2, 0] } },
    b: { armR: { u: [165, 0], f: [168, 0] }, legL: { u: [12, 0], f: [8, 0] } } },

  // Warm-up moves
  march: { view: 35, alternate: true, muscles: ['quads', 'abs'],
    a: { ...stand, hip: [0, 90], leg: { at: [0, 8, 11], toe: 0 }, arm: { u: [-88, 6], f: [-10, 0], grip: 'fist' } },
    b: { legR: { at: [40, 50, 10], toe: -18, arc: [-7, 2, 0] }, armR: { u: [-125, 6], f: [-35, 0] }, armL: { u: [-52, 6], f: [40, 0] } } },
  armCircles: { view: 35, loop: true, muscles: ['shoulders'],
    a: { ...stand, arm: { u: [-90, 14], f: [-88, 14], grip: 'fist' } }, b: { arm: { u: [270, 14], f: [272, 14] } } },
  bladeSqueeze: { view: -45, muscles: ['back', 'rearShoulders'],
    a: { ...stand, arm: { u: [-55, 8], f: [8, 2], blade: [3, 0], grip: 'fist' } }, b: { arm: { u: [-135, 18], f: [-8, 8], blade: [-4, -1] } } },
  wallPushUp: { view: -25, wall: { x: 73 }, muscles: ['chest', 'triceps'],
    a: { line: 137.6, lift: 0, arm: { at: [68, 128, 23], pole: [-0.2, -1, 0.7], blade: [1.5, 0], grip: 'wall' } }, b: { line: 127.5, arm: { blade: [-2, 0] } } },
  catCow: { view: 15, muscles: ['back', 'abs'],
    a: { hip: [0, 48.8], torso: 12, head: -35, bend: -8, mat: true, leg: { u: [-90, 0], f: [180, 0], toe: 188 },
      arm: { at: [49, 4, 18], pole: [-1, 0, 0.2], blade: [3.5, 0], grip: 'flat' } },
    b: { head: 28, bend: 5, arm: { blade: [0.5, 0] } } },
  hipHinge: { view: -20, muscles: ['hamstrings', 'glutes'],
    a: { ...stand, arm: onHips }, b: { hip: [-26, 81], torso: 35, head: 8 } },
  hipCircles: { view: 40, loop: true, orbit: 8, muscles: ['glutes', 'obliques'],
    a: { ...stand, hip: [0, 88], leg: { ball: [13, 17, 0, 8] }, arm: onHips }, b: {} },
  legSwing: { view: 20, wall: { z: -48 }, muscles: ['hamstrings', 'glutes', 'quads'],
    a: { ...stand, legL: { ball: [13, 10, 0, 0] }, legR: { u: [-115, 0], f: [-160, 0], toe: -70, tuck: 24 }, armR: onHips,
      armL: { at: [6, 124, 44], pole: [-0.5, -1, 0.3], grip: 'sideWall' } },
    b: { legR: { u: [-42, 0], f: [-70, 0], toe: 15 } } },
  ankleRock: { view: 15, muscles: ['calves'],
    a: { hip: [-20, 84], torso: 88, arm: onHips, legR: { ball: [13, 10, 0, 0] }, legL: { ball: [-45, 10, 25, 0] } },
    b: { hip: [2, 78], torso: 86, legL: { ball: [-45, 10, 45, 0] } } },
  gluteBridge: { view: 15, muscles: ['glutes', 'hamstrings'],
    a: { ...supine, head: 0, leg: { ball: [49, 11, 0, 0] }, arm: { u: [-7, 12], f: [-1, 8], grip: 'down' } },
    b: { hip: [-4.6, 31.7], torso: 205, head: -25 } },
  easyFloorPress: { view: 35, weight: 'across', muscles: ['chest', 'triceps'],
    a: { ...supine, arm: { at: [-37, 33, 15], pole: [0.7, 0, 1], hand: [0, 1, 0], grip: 'fist' } }, b: { arm: { at: [-46, 62, 15] } } },
  easyRow: { view: 25, weight: 'across', muscles: ['back', 'biceps'],
    a: { ...hinge, arm: { at: [21, 51, 15], pole: [-1, 0.7, 0.3], arc: [2, -3, 0], blade: [2, 0], grip: 'fist' } }, b: { arm: { at: [12, 74, 15], blade: [-3, 0] } } },
  easySquat: { view: 35, muscles: ['quads', 'glutes'],
    a: { ...stand, hip: [0, 90], leg: { ball: [13, 17, 0, 20], pole: [1, 0, 0.36] }, arm: { u: [-75, 0], f: [-70, 0], grip: 'fist' } },
    b: { hip: [-22, 43], torso: 64, arm: { u: [4, 0], f: [6, 0] } } },
  easyPress: { view: 40, weight: 'across', muscles: ['shoulders', 'triceps'],
    a: { ...stand, arm: { at: [22, 135, 15], arc: [4, 0, 0], pole: [0.1, -1, 0.5], hand: [0, 1, 0], grip: 'fist' } }, b: { arm: { at: [4, 193, 15], } } },
  easySplitSquat: { view: 20, muscles: ['quads', 'glutes'],
    a: { hip: [-29, 79], torso: 88, arm: onHips, legR: { ball: [13, 10, 0, 0] }, legL: { ball: [-80, 10, 60, 0] } },
    b: { hip: [-38, 51], torso: 86 } },
}

// The usual mistake for each main exercise, as changes to the positions above.
//   sag    how far the hips drop out of a straight-body line
//   mark   where the problem is, shown in red
const arched = { mark: ['lowerBack'] }
const rounded = { mark: ['back'] }
export const MISTAKES = {
  floorPress: { mark: ['elbowR', 'elbowL'], a: { arm: { at: [-49, 30, 46], pole: [0, -0.3, 1] } }, b: { arm: { at: [-49, 64, 20], pole: [0, -0.3, 1] } } },
  squeezePress: { mark: ['handR', 'handL'], a: { arm: { at: [-39, 33, 25] } }, b: { arm: { at: [-46, 63, 24] } } },
  pushUp: { mark: ['hips'], a: { sag: 12, head: -22, bend: 3 }, b: { line: 22, sag: 5, head: -22, bend: 3 } },
  closePushUp: { mark: ['elbowR', 'elbowL'], a: { arm: { pole: [-0.3, 0.3, 1] } }, b: { arm: { pole: [-0.3, 0.3, 1] } } },
  shoulderPress: { ...arched, a: { hip: [5, 91], torso: 98, bend: 4, arm: { at: [7, 146, 27] } }, b: { hip: [7, 90.8], torso: 106, bend: 6, arm: { at: [-6, 193, 19] } } },
  overheadExtension: { ...arched, a: { hip: [5, 91], torso: 99, bend: 4, arm: { u: [103, -8], f: [109, -25] } }, b: { hip: [7, 90.8], torso: 106, bend: 6, arm: { u: [107, -8], f: [224, -22] } } },
  oneArmRow: { mark: ['shoulderR', 'back'], a: { bend: -6 }, b: { bend: -7, armR: { at: [40, 79, 25], pole: [-0.6, 0.6, 0.6], blade: [-1, 6] } } },
  bentRow: { ...rounded, a: { torso: 32, bend: -9, head: -14, arm: { at: [25, 55, 26] } }, b: { torso: 48, bend: -7, head: -10, arm: { at: [-8, 93, 32] } } },
  pullover: { ...arched, a: { bend: 2 }, b: { bend: 9 } },
  reverseFly: { mark: ['shoulderR', 'shoulderL'], a: {}, b: { torso: 50, arm: { blade: [0, 6] } } },
  curl: { ...arched, a: { torso: 82, hip: [-3, 91], arm: { u: [-88, 12], f: [-82, 14] } }, b: { hip: [7, 90.8], torso: 105, bend: 5, arm: { u: [-62, 5], f: [62, 8] } } },
  hammerCurl: { ...arched, a: { torso: 82, hip: [-3, 91], arm: { u: [-88, 12], f: [-82, 14] } }, b: { hip: [7, 90.8], torso: 105, bend: 5, arm: { u: [-62, 7], f: [62, 6] } } },
  gobletSquat: { mark: ['kneeR', 'kneeL'], a: { leg: { pole: [1, 0, 0.1] } }, b: { torso: 50, bend: -6, leg: { ball: [13, 17, 22, 20], pole: [1, 0, -0.16] }, arm: { rel: [24, 46, 5] } } },
  sumoSquat: { mark: ['kneeR', 'kneeL'], a: { leg: { pole: [1, 0, 0.3] } }, b: { torso: 52, bend: -5, leg: { pole: [1, 0, -0.05] }, arm: { at: [25, 44, 5] } } },
  rdl: { ...rounded, a: { bend: -3 }, b: { bend: -11, head: -20, torso: 20 } },
  reverseLunge: { mark: ['kneeL'], a: {}, b: { torso: 66, legL: { pole: [1, 0, -0.4] } } },
  splitSquat: { mark: ['kneeL'], a: { legL: { ball: [-14, 10, 0, 0] }, hip: [-30, 84] }, b: { legL: { ball: [-14, 10, 28, 0] }, hip: [-40, 54], torso: 68 } },
  hipThrust: { ...arched, a: {}, b: { hip: [-5, 34], torso: 207.6, bend: 5, head: -46 } },
  calfRaise: { mark: ['kneeR', 'kneeL'], a: { hip: [-4, 86] }, b: { hip: [2, 87], leg: { ball: [13, 11, 16, 8] } } },
  plank: { mark: ['hips'], a: { sag: 11, head: -24, bend: 3 }, b: { sag: 11, head: -24, bend: 3 } },
  sidePlank: { mark: ['hips'], a: { sag: 17 }, b: { sag: 17 } },
  deadBug: { ...arched, a: { bend: 2 }, b: { bend: 10 } },
}

// Muscles that help or keep you steady, besides the main ones.
export const HELPERS = {
  floorPress: ['abs'], squeezePress: ['shoulders'], pushUp: ['abs', 'glutes'], closePushUp: ['shoulders', 'abs'],
  shoulderPress: ['traps', 'abs'], overheadExtension: ['abs', 'shoulders'],
  oneArmRow: ['rearShoulders', 'forearms', 'lowerBack', 'traps'], bentRow: ['rearShoulders', 'forearms', 'lowerBack', 'traps', 'hamstrings'],
  pullover: ['triceps', 'abs'], reverseFly: ['traps', 'lowerBack'], curl: ['forearms'], hammerCurl: ['abs'],
  gobletSquat: ['abs', 'lowerBack', 'hamstrings', 'innerThighs'], sumoSquat: ['hamstrings', 'lowerBack', 'forearms'], rdl: ['lowerBack', 'back', 'forearms', 'traps'],
  reverseLunge: ['hamstrings', 'calves', 'abs', 'forearms'], splitSquat: ['hamstrings', 'innerThighs', 'abs', 'forearms'],
  hipThrust: ['abs', 'lowerBack'], calfRaise: ['forearms', 'abs'], plank: ['glutes', 'quads', 'obliques'], sidePlank: ['shoulders', 'glutes'], deadBug: ['obliques', 'quads'],
  march: ['shoulders', 'calves'], armCircles: ['traps', 'back'], bladeSqueeze: ['traps'], wallPushUp: ['shoulders', 'abs'], catCow: ['lowerBack', 'obliques'],
  hipHinge: ['lowerBack'], hipCircles: ['abs', 'lowerBack'], legSwing: ['abs'], ankleRock: ['quads'], gluteBridge: ['abs', 'lowerBack'],
  easyFloorPress: ['shoulders'], easyRow: ['rearShoulders', 'traps', 'lowerBack'], easySquat: ['abs', 'hamstrings'], easyPress: ['traps', 'abs'], easySplitSquat: ['hamstrings', 'abs'],
}

const rad = (d) => (d * Math.PI) / 180
const polar = ([angle, out], side) => {
  const a = rad(angle), o = rad(out)
  return new V(Math.cos(a) * Math.cos(o), Math.sin(a) * Math.cos(o), Math.sin(o) * side)
}
const outward = ([x, y, z], side) => new V(x, y, z * side)
const perpendicular = (v, axis) => v.clone().addScaledVector(axis, -v.dot(axis)).normalize()

function mix(a, b, t) {
  if (b === undefined) return a
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * t
  if (Array.isArray(a) && Array.isArray(b)) return a.map((x, i) => mix(x, b[i], t))
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    return Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, mix(a[k] ?? b[k], b[k], t)]))
  }
  return a
}

// Two-bone solve: where does the elbow or knee sit so both bones keep their length?
function reach(root, target, l1, l2, pole) {
  const line = target.clone().sub(root)
  const wanted = line.length()
  const d = Math.min(Math.max(wanted, Math.abs(l1 - l2) + 0.1), l1 + l2 - 0.01)
  const dir = line.normalize()
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
  const bend = perpendicular(pole, dir)
  const mid = root.clone().addScaledVector(dir, along).addScaledVector(bend, Math.sqrt(Math.max(0, l1 * l1 - along * along)))
  return { mid, end: root.clone().addScaledVector(dir, d), miss: Math.abs(wanted - d) }
}

// Ankle position when the foot tips up over its toe joint: [back, height] from the ball of the foot.
const onBall = (lift) => [1.6 - 14.6 * Math.cos(lift) + 4.2 * Math.sin(lift), 3.8 + 14.6 * Math.sin(lift) + 4.2 * Math.cos(lift)]

const limb = (k, name, side) => {
  return k[name + side] ?? k[name]
}

// Lays changes over a position. 'arm' and 'leg' apply to both sides.
function layer(base, change) {
  const out = { ...base }
  for (const [key, value] of Object.entries(change)) {
    const parts = key === 'arm' || key === 'leg' ? [key + 'R', key + 'L'] : [key]
    for (const part of parts) out[part] = /^(arm|leg)/.test(part) ? { ...base[part], ...value } : value
  }
  return out
}

// Everything the figure needs to be drawn at time t (0 = start, 1 = finish).
//   wrong   0 for the correct form, 1 for the common mistake
//   sway    small balance shifts of the hips [x, z]
//   swing   how far hanging dumbbells trail behind the body
export function solve(id, t, { mirrored = false, sway = [0, 0], swing = 0, wrong = 0 } = {}) {
  const def = POSES[id]
  const expand = (k, start) => ({ ...(start && { sag: 0, bend: 0, head: 0 }), ...k, armR: limb(k, 'arm', 'R'), armL: limb(k, 'arm', 'L'), legR: limb(k, 'leg', 'R'), legL: limb(k, 'leg', 'L') })
  let a = expand(def.a, true), b = expand(def.b)
  if (wrong) {
    const slip = MISTAKES[id]
    for (const p of [a, b]) for (const q of ['legR', 'legL']) if (p[q]?.ball && !p[q].pole) p[q] = { ...p[q], pole: [1, def.a.torso === 180 ? 1 : 0, 0] }
    a = mix(a, layer(a, slip.a), wrong)
    b = mix(b, layer({ ...a, ...b }, slip.b), wrong)
  }
  const k = mix(a, b, t)
  for (const [part, [from, to]] of Object.entries(def.order ?? {})) k[part] = mix(a[part], b[part], soft((t - from) / (to - from)))
  const bow = Math.sin(Math.PI * t)
  for (const part of ['armR', 'armL', 'legR', 'legL']) {
    const { arc, at } = k[part] ?? {}
    if (k[part]?.tuck) k[part] = { ...k[part], f: [k[part].f[0] - k[part].tuck * bow, k[part].f[1]] }
    if (arc && at) k[part] = { ...k[part], at: at.map((x, i) => x + arc[i] * bow) }
  }
  if (mirrored) { [k.armR, k.armL] = [k.armL, k.armR]; [k.legR, k.legL] = [k.legL, k.legR] }

  let hip, up, front, legLine
  if (k.line) {
    // Feet on the floor at x = 0 with ankles, hips and shoulders in one straight line.
    const lift = rad(k.lift ?? 0)
    const ankle = k.side ? new V(0, 13, 0) : new V(...onBall(lift), 0)
    const lean = Math.asin((k.line - ankle.y) / (LEGS + LEN.torso))
    const legs = lean - Math.asin(k.sag / LEGS)
    legLine = new V(Math.cos(legs), Math.sin(legs), 0)
    const a = Math.asin((k.line - ankle.y - LEGS * legLine.y) / LEN.torso)
    up = new V(Math.cos(a), Math.sin(a), 0)
    front = k.side ? new V(0, 0, 1) : new V(Math.sin(a), -Math.cos(a), 0)
    hip = ankle.addScaledVector(legLine, LEGS)
  } else {
    const a = rad(k.torso)
    up = new V(Math.cos(a), Math.sin(a), 0)
    front = new V(Math.sin(a), -Math.cos(a), 0)
    hip = new V(k.hip[0] + sway[0], k.hip[1], sway[1])
    if (def.orbit) {
      // The hips draw a circle while the feet and shoulders stay put.
      const shoulders = hip.clone().addScaledVector(up, LEN.torso)
      hip.add(new V(Math.cos(2 * Math.PI * t), 0, Math.sin(2 * Math.PI * t)).multiplyScalar(def.orbit))
      up = shoulders.sub(hip).normalize()
      front = perpendicular(front, up)
    }
  }
  const right = front.clone().cross(up)
  const local = ([f, u, r], side = 1) => hip.clone().addScaledVector(front, f).addScaledVector(up, u).addScaledVector(right, r * side)
  const out = { hip, up, front, right, miss: 0, arms: {}, legs: {}, weights: [], mat: !!k.mat, bend: k.bend ?? 0 }

  const tilt = rad(k.head ?? 0)
  const headUp = up.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(front, -Math.sin(tilt))
  out.neck = local([0, 52, 0])
  out.head = { base: out.neck.clone().addScaledVector(headUp, 7), up: headUp, front: perpendicular(front, headUp) }

  for (const [name, side] of [['R', 1], ['L', -1]]) {
    const arm = k['arm' + name]
    const [forwards, raised] = arm.blade ?? [0, 0]
    const shoulder = local([SHOULDER[0] + forwards, LEN.torso + raised, SHOULDER[1]], side)
    let elbow, wrist, armFront
    if (arm.at || arm.rel || arm.drop) {
      const pole = outward(arm.pole, side)
      const goal = arm.at ? outward(arm.at, side) : arm.rel ? local(arm.rel, side)
        : new V(shoulder.x + arm.drop[0], shoulder.y + arm.drop[1], arm.drop[2] * side)
      if (def.a.arm === hang) goal.x += swing
      const s = reach(shoulder, goal, LEN.upperArm, LEN.forearm, pole)
      elbow = s.mid; wrist = s.end; armFront = pole.negate(); out.miss = Math.max(out.miss, s.miss)
    } else {
      const u = arm.dir ? new V(...arm.dir[0]) : polar(arm.u, side)
      const f = arm.dir ? new V(...arm.dir[1]) : polar(arm.f, side)
      elbow = shoulder.clone().addScaledVector(u, LEN.upperArm)
      wrist = elbow.clone().addScaledVector(f, LEN.forearm)
      armFront = arm.front ? new V(...arm.front) : new V(-Math.sin(rad(arm.u[0])), Math.cos(rad(arm.u[0])), 0)
    }
    const fore = wrist.clone().sub(elbow).normalize()
    // Direction pointing out of the surface an open hand is resting on.
    const palm = { flat: new V(0, 1, 0), wall: new V(-1, 0, 0), sideWall: new V(0, 0, -side) }[arm.grip]
    const handDir = arm.grip === 'flat' ? new V(1, 0, 0) : palm ? new V(0, 1, 0) : arm.hand === 'torso' ? up.clone() : arm.hand === 'front' ? front.clone().addScaledVector(up, -0.35).normalize() : arm.hand ? outward(arm.hand, side).normalize() : fore
    const z = new V(0, 0, 1)
    // The way the palm faces.
    const face = palm ? palm.clone().negate() : arm.grip === 'cross' || arm.grip === 'down' ? handDir.clone().cross(z).normalize()
      : perpendicular(new V(0, 0, -side), handDir)
    if (arm.roll) face.applyAxisAngle(handDir, -rad(arm.roll) * side)
    // The dumbbell's handle lies across the palm.
    const grip = wrist.clone().addScaledVector(handDir, LEN.palm).addScaledVector(face, LEN.grasp)
    out.arms[name] = { shoulder, elbow, wrist, handDir, face, grip, axis: handDir.clone().cross(face).multiplyScalar(side), hold: arm.grip, front: armFront }

    const leg = k['leg' + name]
    const hipJoint = local([0, 0, HIP], side)
    let knee, ankle, toe, toes, legFront
    if (legLine) {
      const d = legLine.clone().negate()
      if (k.side) d.addScaledVector(right, -side * 0.06).normalize()
      knee = hipJoint.clone().addScaledVector(d, LEN.thigh)
      ankle = knee.clone().addScaledVector(d, LEN.shin)
      toe = k.side ? front.clone() : polar([-k.lift, 0], 1)
      if (!k.side) toes = new V(1, 0, 0)
      legFront = k.side ? front.clone() : new V(legLine.y, -legLine.x, 0)
    } else if (leg.ball || leg.at) {
      const yaw = rad(leg.ball?.[3] ?? 0)
      let goal
      if (leg.ball) {
        const lift = rad(leg.ball[2])
        const fwd = new V(Math.cos(yaw), 0, Math.sin(yaw) * side)
        const y = def.step && name === (mirrored ? 'L' : 'R') ? Math.sin(Math.PI * Math.min(1, t / (def.order?.legR[1] ?? 1))) * def.step : 0
        goal = new V(leg.ball[0], y, leg.ball[1] * side)
          
          .addScaledVector(fwd, onBall(lift)[0]).add(new V(0, onBall(lift)[1], 0))
        toes = fwd.clone()
        toe = fwd.multiplyScalar(Math.cos(lift)).add(new V(0, -Math.sin(lift), 0))
      } else {
        goal = outward(leg.at, side)
        toe = polar([leg.toe, 0], 1)
      }
      legFront = outward(leg.pole ?? [1, def.a.torso === 180 ? 1 : 0, 0], side)
      const s = reach(hipJoint, goal, LEN.thigh, LEN.shin, legFront)
      knee = s.mid; ankle = s.end; out.miss = Math.max(out.miss, s.miss)
    } else {
      const f = polar(leg.f, side)
      knee = hipJoint.clone().addScaledVector(polar(leg.u, side), LEN.thigh)
      ankle = knee.clone().addScaledVector(f, LEN.shin)
      legFront = new V(-Math.sin(rad(leg.u[0])), Math.cos(rad(leg.u[0])), 0)
      toe = polar([leg.toe ?? leg.f[0] + 70, 0], 1)
    }
    out.legs[name] = { hip: hipJoint, knee, ankle, toe, toes: toes ?? toe, front: legFront }
  }

  const { R, L } = out.arms
  out.spots = {
    lowerBack: local([-9, 12, 0]), back: local([-10 + out.bend, 28, 0]), hips: local([4, 0, 0]),
    shoulderR: R.shoulder, shoulderL: L.shoulder, elbowR: R.elbow, elbowL: L.elbow, handR: R.grip, handL: L.grip,
    kneeR: out.legs.R.knee, kneeL: out.legs.L.knee,
  }
  const w = def.weight
  if (w === 'pair' || w === 'right') out.weights.push({ at: R.grip, axis: R.axis })
  if (w === 'pair') out.weights.push({ at: L.grip, axis: L.axis })
  if (w === 'across') {
    // One dumbbell held level, a hand on each end.
    out.weights.push({ at: R.grip.clone().add(L.grip).multiplyScalar(0.5), axis: R.grip.clone().sub(L.grip).normalize() })
  }
  if (w === 'hip') out.weights.push({ at: local([22 + Math.max(0, out.bend), 10, 0]), axis: right })
  if (w?.shared) {
    // Both hands cup the top end, so the dumbbell hangs from them.
    const hold = (a) => a.wrist.clone().addScaledVector(a.handDir, 7)
    const middle = hold(R).add(hold(L)).multiplyScalar(0.5)
    const axis = w.shared === 'up' ? new V(0, 1, 0) : w.shared === 'torso' ? up.clone()
      : middle.clone().sub(R.shoulder.clone().add(L.shoulder).multiplyScalar(0.5)).normalize()
    // Arms stay a little bent when the palms are pressed up against the plates.
    const at = middle.addScaledVector(axis, w.cup || w.sides ? -6 : -11.5)
    out.weights.push({ at, axis })
    for (const [arm, side] of [[R, 1], [L, -1]]) {
      // Palms press up under the top plates, or hold them from both sides.
      const wide = right.clone().multiplyScalar(side)
      const spot = at.clone()
      if (w.sides) { arm.handDir = axis.clone().negate(); arm.face = wide.clone().negate(); spot.addScaledVector(axis, 9).addScaledVector(wide, 8) }
      else {
        const back = right.clone().cross(axis).normalize()
        arm.handDir = w.cup ? wide.clone().multiplyScalar(0.45).addScaledVector(back, -0.4).addScaledVector(axis, 0.8).normalize() : back.addScaledVector(wide, -0.25).normalize()
        arm.face = w.cup ? perpendicular(wide.clone().multiplyScalar(-1).addScaledVector(axis, 0.5), arm.handDir) : axis.clone()
        spot.addScaledVector(axis, w.cup ? 8 : 6.4).addScaledVector(wide, w.cup ? 7.6 : 4.6)
      }
      arm.wrist = spot.addScaledVector(arm.handDir, -LEN.palm).addScaledVector(arm.face, 1.6 - LEN.grasp)
      const pole = w.cup || w.sides ? arm.elbow.clone().sub(arm.shoulder.clone().add(arm.wrist).multiplyScalar(0.5)).addScaledVector(arm.front, -2)
        : arm.front.clone().negate().addScaledVector(wide, 0.35)
      const s = reach(arm.shoulder, arm.wrist, LEN.upperArm, LEN.forearm, pole)
      Object.assign(arm, { elbow: s.mid, wrist: s.end, hold: w.sides || w.cup ? 'cup' : 'spread' })
      arm.front = pole.negate()
      out.miss = Math.max(out.miss, s.miss)
    }
  }
  return out
}
