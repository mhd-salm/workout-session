// Start (a) and finish (b) positions for every exercise, in centimetres.
//
// World axes: x is the way the person faces when standing, y is up, z is their right.
// Limbs have fixed lengths, so joints are solved from where the hands and feet are.
// `loop` moves go round continuously instead of there and back.
// `order` gives a limb its own part of the movement, so a foot can land before the hips finish.
// `b` only lists what changes from `a`. For limbs, z always means "outwards".
//
//   hip      [x, y] of the middle of the hips, and z when they move sideways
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

const onHips = { rel: [2.5, 16, 20], pole: [-0.6, 0.2, 1], hand: 'waist', grip: 'rest' }

export const POSES = {
  floorPress: { view: 35, weight: 'pair',
    a: { ...supine, arm: { at: [-30, 30, 39], pole: [0.65, -0.3, 0.7], arc: [0, 0, 4], blade: [-2, 0], grip: 'cross' } },
    b: { arm: { at: [-47, 64, 19], blade: [1, 0] } } },
  squeezePress: { view: 35, weight: 'pair',
    a: { ...supine, arm: { at: [-39, 33, 11.4], pole: [0.7, 0, 1], hand: [0, 1, 0], blade: [-1, 0], grip: 'neutral' } },
    b: { arm: { at: [-46, 63.5, 11.4], blade: [3, 0] } } },
  pushUp: { view: 25,
    a: { line: 55, lift: 70, mat: true, arm: { at: [127, 4, 25], pole: [-1, 0.3, 0.8], blade: [2, 0], grip: 'flat' } },
    b: { line: 17, arm: { blade: [-2, 0] } } },
  kneePushUp: { view: 25,
    a: { hip: [35.4, 29.5], torso: 32, mat: true, leg: { u: [212, 3], f: [163, 0], toe: 172 }, arm: { at: [84, 4, 25], pole: [-1, 0.3, 0.8], blade: [2, 0], grip: 'flat' } },
    b: { hip: [41.4, 13], torso: 9, leg: { u: [189, 3], f: [150, 0], toe: 160 }, arm: { blade: [-2, 0] } } },
  closePushUp: { view: 25,
    a: { line: 55, lift: 70, mat: true, arm: { at: [124, 4, 11], pole: [-1, 0.3, 0.15], blade: [2, 0], grip: 'flat' } },
    b: { line: 21.5, arm: { blade: [-2, 0] } } },
  shoulderPress: { view: 50, weight: 'pair',
    a: { ...stand, arm: { at: [9, 146, 27], pole: [0.35, -1, 0.35], hand: [0, 1, 0], arc: [0, 0, 5], blade: [0, 0], grip: 'cross' } },
    b: { arm: { at: [2, 197, 19], blade: [0, 3.5] } } },
  overheadExtension: { view: 20, weight: { shared: 'up' },
    a: { ...stand, arm: { u: [99, -8], f: [105, -25], grip: 'cross' } },
    b: { arm: { u: [95, -8], f: [210, -22] } } },

  oneArmRow: { view: 15, weight: 'right', chair: [58, 1],
    a: { hip: [0, 84], torso: 15, head: 14, legR: { ball: [-8, 12, 0, 5] }, legL: { ball: [24, 12, 0, 5] },
      armL: { at: [52, 50.3, 18], pole: [-1, 0, 0.3], grip: 'flat' },
      armR: { at: [47, 44, 22], pole: [-1, 0.7, 0.1], arc: [2, -3, 3], blade: [3, 0], grip: 'neutral' } },
    b: { armR: { at: [20, 75, 30], blade: [-3, 0] } } },
  bentRow: { view: 25, weight: 'pair',
    a: { ...hinge, arm: { at: [25, 50, 26], pole: [-1, 0.7, 0.2], arc: [3, -3, 3], blade: [2.5, 0], grip: 'neutral' } },
    b: { arm: { at: [-3, 81, 32], blade: [-3, 0] } } },
  pullover: { view: 15, weight: { shared: 'arm' },
    a: { ...supine, arm: { u: [84, -8], f: [94, -25], blade: [0, 0], grip: 'cross' } },
    b: { arm: { u: [158, -8], f: [170, -25], blade: [0, 3] } } },
  reverseFly: { view: -50,
    a: { ...hinge, arm: { u: [-90, 3], f: [-86, 5], blade: [2.5, 0], grip: 'fist' } },
    b: { arm: { u: [-90, 86], f: [-80, 86], blade: [-2.5, 0] } } },
  curl: { view: 35, weight: 'pair',
    a: { ...stand, arm: { u: [-90, 10], f: [-82, 16], roll: 0, grip: 'neutral' } },
    b: { arm: { u: [-88, 7], f: [55, 8], roll: 85 } } },
  lateralRaise: { view: 60, weight: 'pair',
    a: { ...stand, arm: { u: [-88, 10], f: [-78, 14], grip: 'neutral' } },
    b: { arm: { u: [-76, 80], f: [-50, 76], blade: [0, 1.5] } } },
  hammerCurl: { view: 35, weight: 'pair',
    a: { ...stand, arm: { u: [-90, 10], f: [-82, 16], grip: 'neutral' } },
    b: { arm: { u: [-88, 7], f: [52, 6] } } },

  gobletSquat: { view: 35, weight: { shared: 'torso', cup: true },
    a: { ...stand, hip: [0, 90], leg: { ball: [13, 17, 0, 20], pole: [1, 0, 0.36] },
      arm: { rel: [23, 37, 5], pole: [-0.1, -1, 0.5], hand: 'torso', grip: 'cross' } },
    b: { hip: [-22, 43], torso: 66 } },
  sumoSquat: { view: 60, weight: { shared: 'up', sides: true },
    a: { hip: [0, 86], torso: 88, leg: { ball: [10, 40, 0, 40], pole: [0.77, 0, 0.64] },
      arm: { at: [17, 86, 5], pole: [-1, 0, 0.4], grip: 'cross' } },
    b: { hip: [-13, 50], torso: 74, arm: { at: [13, 47, 4] } } },
  rdl: { view: -25, weight: 'pair',
    a: { ...stand, arm: { drop: [21, -48.5, 18], pole: [-1, 0, 0.2], grip: 'cross' } },
    b: { hip: [-28, 80], torso: 24, head: 6, arm: { drop: [6, -52, 18] } } },
  reverseLunge: { view: 20, weight: 'pair',
    a: { ...stand, arm: hang, legL: { ball: [13, 10, 0, 0] }, legR: { ball: [13, 10, 0, 0] } },
    b: { hip: [-38, 51], torso: 86, legR: { ball: [-80, 10, 60, 0] } }, step: 7,
    order: { legR: [0, 0.86] } },
  splitSquat: { view: 20, weight: 'pair', chair: [-88, -1],
    a: { hip: [-20, 83], torso: 82, arm: hang, legL: { ball: [13, 10, 0, 0] },
      legR: { at: [-66.5, 52.3, 9], toe: -174, pole: [1, -0.6, 0] } },
    b: { hip: [-36, 51], torso: 78 } },
  hipThrust: { view: 15, weight: 'hip',
    a: { ...supine, head: 0, legL: { ball: [49, 9, 0, 0] }, legR: { u: [48, 0], f: [44, 0] },
      arm: { rel: [21.5, 15, 17], pole: [-0.2, -0.2, 1], hand: [1, 0, -0.3], grip: 'fist' } },
    b: { hip: [-4.6, 31.7], torso: 205, head: -36, legR: { u: [24, 0], f: [22, 0] } } },
  calfRaise: { view: -50, weight: 'pair',
    a: { ...stand, arm: hang },
    b: { hip: [9.5, 100.6], leg: { ball: [13, 11, 45, 8] } } },

  plank: { view: 20, hold: true,
    a: { line: 36, lift: 70, mat: true, arm: { u: [-90, 0], f: [0, -10], grip: 'fist' } }, b: {} },
  sidePlank: { view: 0, hold: true,
    a: { side: true, line: 54.5, mat: true,
      armL: { dir: [[0, -1, 0], [0, 0, 1]], front: [0, 0, 1], grip: 'fist' },
      armR: { rel: [4, 6, 25], pole: [0, 0.6, 1], grip: 'fist' } }, b: {} },
  deadBug: { view: 20, alternate: true,
    a: { ...supine, arm: { u: [88, 0], f: [90, 0], grip: 'fist' }, leg: { u: [90, 0], f: [2, 0] } },
    b: { armR: { u: [165, 0], f: [168, 0] }, legL: { u: [12, 0], f: [8, 0] } } },

  // Warm-up moves
  march: { view: 35, alternate: true,
    a: { ...stand, hip: [0, 90], leg: { at: [0, 8, 11], toe: 0 }, arm: { u: [-88, 6], f: [-10, 0], grip: 'fist' } },
    b: { legR: { at: [40, 50, 10], toe: -18, arc: [-7, 2, 0] }, armR: { u: [-125, 10], f: [-28, 12] }, armL: { u: [-52, 6], f: [40, 0] } } },
  armCircles: { view: 35, loop: true,
    a: { ...stand, arm: { u: [-90, 14], f: [-88, 14], grip: 'fist' } }, b: { arm: { u: [270, 14], f: [272, 14] } } },
  bladeSqueeze: { view: -45,
    a: { ...stand, arm: { u: [-55, 8], f: [8, 2], blade: [3, 0], grip: 'fist' } }, b: { arm: { u: [-135, 18], f: [-8, 8], blade: [-4, -1] } } },
  wallPushUp: { view: -25, wall: { x: 73 },
    a: { line: 137.6, lift: 0, arm: { at: [68, 128, 23], pole: [-0.2, -1, 0.7], blade: [1.5, 0], grip: 'wall' } }, b: { line: 127.5, arm: { blade: [-2, 0] } } },
  catCow: { view: 15,
    a: { hip: [0, 48.8], torso: 12, head: -35, bend: -8, mat: true, leg: { u: [-90, 0], f: [180, 0], toe: 188 },
      arm: { at: [49, 4, 18], pole: [-1, 0, 0.2], blade: [3.5, 0], grip: 'flat' } },
    b: { head: 28, bend: 5, arm: { blade: [0.5, 0] } } },
  hipHinge: { view: -20,
    a: { ...stand, arm: onHips }, b: { hip: [-26, 81], torso: 35, head: 8 } },
  hipCircles: { view: 40, loop: true, orbit: 8,
    a: { ...stand, hip: [0, 88], leg: { ball: [13, 17, 0, 8] }, arm: onHips }, b: {} },
  legSwing: { view: 20, wall: { z: -48 },
    a: { ...stand, legL: { ball: [13, 10, 0, 0] }, legR: { u: [-115, 0], f: [-160, 0], toe: -70, tuck: 24 }, armR: onHips,
      armL: { at: [6, 124, 44], pole: [-0.5, -1, 0.3], grip: 'sideWall' } },
    b: { legR: { u: [-42, 0], f: [-70, 0], toe: 15 } } },
  // Balance, beside a wall
  feetTogether: { view: 35, hold: true, wall: { z: -48 },
    a: { ...stand, hip: [0, 91], leg: { ball: [13, 5, 0, 0] }, armR: onHips, armL: { at: [6, 124, 44], pole: [-0.5, -1, 0.3], grip: 'sideWall' } }, b: {} },
  tandem: { view: 20, hold: true, wall: { z: -48 },
    a: { ...stand, hip: [0, 89], legR: { ball: [27, 1, 0, 0] }, legL: { ball: [-1, 1, 0, 0] }, armR: onHips, armL: { at: [6, 124, 44], pole: [-0.5, -1, 0.3], grip: 'sideWall' } }, b: {} },
  oneLeg: { view: 30, hold: true, wall: { z: -48 },
    a: { ...stand, hip: [0, 91], legL: { ball: [13, 7, 0, 0] }, legR: { at: [14, 32, 10], toe: -25 }, armR: onHips, armL: { at: [6, 124, 44], pole: [-0.5, -1, 0.3], grip: 'sideWall' } }, b: {} },
  ankleRock: { view: 15,
    a: { hip: [-20, 84], torso: 88, arm: onHips, legR: { ball: [13, 10, 0, 0] }, legL: { ball: [-45, 10, 25, 0] } },
    b: { hip: [2, 78], torso: 86, legL: { ball: [-45, 10, 45, 0] } } },
  gluteBridge: { view: 15,
    a: { ...supine, head: 0, leg: { ball: [49, 11, 0, 0] }, arm: { u: [-7, 12], f: [-1, 8], grip: 'down' } },
    b: { hip: [-4.6, 31.7], torso: 205, head: -36 } },
  easyFloorPress: { view: 35, weight: 'across',
    a: { ...supine, arm: { at: [-37, 33, 15], pole: [0.7, 0, 1], hand: [0, 1, 0], grip: 'fist' } }, b: { arm: { at: [-46, 62, 15] } } },
  easyRow: { view: 25, weight: 'across',
    a: { ...hinge, arm: { at: [21, 51, 15], pole: [-1, 0.7, 0.3], arc: [2, -3, 0], blade: [2, 0], grip: 'fist' } }, b: { arm: { at: [12, 74, 15], blade: [-3, 0] } } },
  easySquat: { view: 35,
    a: { ...stand, hip: [0, 90], leg: { ball: [13, 17, 0, 20], pole: [1, 0, 0.36] }, arm: { u: [-80, 9], f: [-72, 9], grip: 'fist' } },
    b: { hip: [-22, 43], torso: 64, arm: { u: [4, 0], f: [6, 0] } } },
  easyPress: { view: 40, weight: 'across',
    a: { ...stand, arm: { at: [22, 135, 15], arc: [4, 0, 0], pole: [0.1, -1, 0.5], hand: [0, 1, 0], grip: 'fist' } }, b: { arm: { at: [4, 193, 15], } } },
  easySplitSquat: { view: 20,
    a: { hip: [-29, 79], torso: 88, arm: onHips, legR: { ball: [13, 10, 0, 0] }, legL: { ball: [-80, 10, 60, 0] } },
    b: { hip: [-38, 51], torso: 86 } },

  // Moves that need no equipment
  widePushUp: { view: 25,
    a: { line: 51, lift: 70, mat: true, arm: { at: [126, 4, 40], pole: [-0.5, 0.3, 1], blade: [2, 0], grip: 'flat' } },
    b: { line: 18, arm: { blade: [-2, 0] } } },
  pikePushUp: { view: 20,
    a: { hip: [0, 82], torso: -50, mat: true, leg: { ball: [-48, 12, 50, 0] }, arm: { at: [64, 4, 24], pole: [-0.5, 0.3, 0.9], blade: [0, 2], grip: 'flat' } },
    b: { hip: [5, 77], torso: -57, head: 22, arm: { blade: [0, -1] } } },
  plankReach: { view: 30, alternate: true,
    a: { line: 55, lift: 70, mat: true, arm: { at: [127, 4, 22], pole: [-1, 0.3, 0.5], blade: [2, 0], grip: 'flat' } },
    b: { armR: { at: [178, 62, 20], arc: [0, 6, 6], blade: [0, 2] } } },
  mountainClimber: { view: 15, alternate: true,
    a: { line: 55, sag: -8, lift: 70, mat: true, arm: { at: [127, 4, 22], pole: [-1, 0.3, 0.5], blade: [2, 0], grip: 'flat' },
      legR: { u: [201.2, 0], f: [201.2, 0], toe: 290, tuck: 48 } },
    b: { legR: { u: [326, 6], f: [186, 0], toe: 272 } } },
  superman: { view: 20,
    a: { hip: [0, 16], torso: 0, head: 14, mat: true, leg: { u: [182, 3], f: [184, 3], toe: 196 }, arm: { u: [-4, 8], f: [-8, 4], grip: 'down' } },
    b: { hip: [0, 18], torso: 13, head: 14, bend: 6, leg: { u: [168, 3], f: [166, 3], toe: 184 }, arm: { u: [16, 8], f: [17, 4] } } },
  proneRow: { view: 40,
    a: { hip: [0, 16], torso: 9, head: 8, bend: 4, mat: true, leg: { u: [182, 4], f: [184, 4], toe: 196 }, arm: { u: [8, 12], f: [5, 6], grip: 'down' } },
    b: { torso: 11, bend: 3, arm: { u: [2, 128], f: [6, 22], blade: [-3, -2] } } },
  snowAngel: { view: 45,
    a: { hip: [0, 16], torso: 9, head: 8, bend: 4, mat: true, leg: { u: [182, 4], f: [184, 4], toe: 196 }, arm: { u: [8, 14], f: [6, 8], grip: 'down' } },
    b: { torso: 11, arm: { u: [2, 158], f: [2, 164], blade: [-3, -2] } } },
  // Leans back from the end of a wall, a hand on each side of the door frame.
  doorRow: { view: 25, frame: { x: 26, half: 5 },
    a: { hip: [-6.6, 84.6], torso: 111, leg: { ball: [38, 13, 0, 4] }, arm: { at: [19, 121, 7.8], hand: [1, 0, 0], pole: [-0.6, -0.5, 0.7], blade: [3, 0], grip: 'cup' } },
    b: { hip: [11.6, 88.4], torso: 98, arm: { blade: [-3, 0] } } },
  handCurl: { view: 40,
    a: { ...stand, armR: { u: [-86, 4], f: [-20, -20], roll: 85, grip: 'fist' }, armL: { at: [23.8, 111, -4.1], hand: [0.5, 0, -0.85], pole: [-0.3, -1, 0.6], grip: 'down' } },
    b: { armR: { u: [-84, 4], f: [52, -24] }, armL: { at: [15.5, 137.5, -1] } } },
  birdDog: { view: 20, alternate: true,
    a: { hip: [0, 48.8], torso: 12, mat: true, leg: { u: [-90, 0], f: [-180, 0], toe: -172 },
      arm: { at: [49, 4, 18], pole: [-1, 0, 0.2], blade: [1.5, 0], grip: 'flat' } },
    b: { armR: { at: [101, 62, 18], arc: [6, 4, 4], blade: [0, 2] }, legL: { u: [-184, 0], f: [-186, 0], toe: -130 } } },

  bodySquat: { view: 35,
    a: { ...stand, hip: [0, 90], leg: { ball: [13, 17, 0, 20], pole: [1, 0, 0.36] }, arm: { u: [-80, 9], f: [-72, 9], grip: 'fist' } },
    b: { hip: [-22, 43], torso: 64, arm: { u: [4, 0], f: [6, 0] } } },
  bodyLunge: { view: 20,
    a: { ...stand, arm: onHips, legL: { ball: [13, 10, 0, 0] }, legR: { ball: [13, 10, 0, 0] } },
    b: { hip: [-38, 51], torso: 86, legR: { ball: [-80, 10, 60, 0] } }, step: 7, order: { legR: [0, 0.86] } },
  oneLegHinge: { view: -20,
    a: { ...stand, legL: { ball: [13, 5, 0, 0] }, legR: { u: [-92, 0], f: [-138, 0], toe: -42 }, arm: { u: [-88, 8], f: [-82, 10], grip: 'fist' } },
    b: { hip: [-17, 84], torso: 14, head: 6, legR: { u: [-170, 0], f: [-174, 0], toe: -100 }, arm: { u: [-88, 6], f: [-84, 6] } } },
  bodyCalf: { view: -40, wall: { z: -48 },
    a: { ...stand, legL: { ball: [13, 6, 0, 0] }, legR: { u: [-84, 0], f: [-160, 0], toe: -90 }, armR: onHips,
      armL: { at: [6, 132, 44], pole: [-0.5, -1, 0.3], grip: 'sideWall' } },
    b: { hip: [9.5, 100.6], legL: { ball: [13, 6, 45, 0] } } },
  wallSit: { view: 30, hold: true, wall: { x: -13 },
    a: { hip: [0, 48], torso: 90, leg: { ball: [54, 12, 0, 5] }, arm: { u: [-96, 8], f: [-12, 0], grip: 'down' } }, b: {} },
  bodySplit: { view: 20,
    a: { hip: [-29, 79], torso: 88, arm: onHips, legL: { ball: [13, 10, 0, 0] }, legR: { ball: [-80, 10, 60, 0] } },
    b: { hip: [-38, 51], torso: 86 } },
  bodyBridge: { view: 15,
    a: { ...supine, head: 0, legL: { ball: [49, 9, 0, 0] }, legR: { u: [48, 0], f: [44, 0] }, arm: { u: [-7, 12], f: [-1, 8], grip: 'down' } },
    b: { hip: [-4.6, 31.7], torso: 205, head: -36, legR: { u: [24, 0], f: [22, 0] } } },

  crunch: { view: 20,
    a: { ...supine, leg: { ball: [45, 11, 0, 0] }, arm: { u: [27, 8], f: [33, 2], grip: 'fist' } },
    b: { torso: 158, bend: -11, head: 14, arm: { u: [19, 6], f: [33, 0] } } },
  longCrunch: { view: 20,
    a: { ...supine, leg: { ball: [45, 11, 0, 0] }, arm: { u: [165, 5], f: [170, 0], grip: 'fist' } },
    b: { torso: 158, bend: -11, head: 14, arm: { u: [147, 5], f: [152, 0] } } },
  weightCrunch: { view: 20, weight: 'across',
    a: { ...supine, leg: { ball: [45, 11, 0, 0] }, arm: { rel: [16, 34, 14], pole: [0.7, 0, 1], hand: 'waist', grip: 'fist' } },
    b: { torso: 158, bend: -11, head: 14 } },
  frontSquat: { view: 35, weight: 'pair',
    a: { ...stand, hip: [0, 90], leg: { ball: [13, 17, 0, 20], pole: [1, 0, 0.36] },
      arm: { rel: [22, 43, 21], pole: [0.3, -1, 0.3], hand: 'torso', grip: 'neutral' } },
    b: { hip: [-22, 43], torso: 66 } },
  weightCalf: { view: -40, weight: 'right', wall: { z: -48 },
    a: { ...stand, legL: { ball: [13, 6, 0, 0] }, legR: { u: [-84, 0], f: [-160, 0], toe: -90 }, armR: hang,
      armL: { at: [6, 132, 44], pole: [-0.5, -1, 0.3], grip: 'sideWall' } },
    b: { hip: [9.5, 100.6], legL: { ball: [13, 6, 45, 0] } } },
  reverseCrunch: { view: 20,
    a: { ...supine, leg: { u: [92, 2], f: [8, 0] }, arm: { u: [-7, 14], f: [-1, 10], grip: 'down' } },
    b: { hip: [-6, 26], torso: 196.5, bend: -5, head: -23, leg: { u: [134, 3], f: [42, 0] } } },
  slideCurl: { view: 15,
    a: { hip: [-1, 17], torso: 188, head: -12, leg: { at: [79, 8, 11], pole: [1, 1, 0], toe: 78 }, arm: { u: [-7, 14], f: [-1, 10], grip: 'down' } },
    b: { hip: [-4.6, 31.7], torso: 205, head: -36, leg: { at: [38, 8, 11], toe: 58 } } },
  sideLunge: { view: 65,
    a: { hip: [0, 80, 0], torso: 88, leg: { ball: [13, 52, 0, 10], pole: [1, 0, 0.25] }, arm: { u: [-60, 2], f: [40, -34], grip: 'fist' } },
    b: { hip: [-13, 51, -28], torso: 62, arm: { u: [-34, 2], f: [44, -34] } } },

  // Stretches
  chestStretch: { view: 150, hold: true, a: { ...stand, bend: 4, arm: { at: [-24, 97, 5], pole: [-0.4, 0, 1], grip: 'fist' } }, b: {} },
  crossArm: { view: 40, hold: true,
    a: { ...stand, armR: { at: [33, 139, -20], pole: [1, -0.3, 0.4], grip: 'fist' }, armL: { at: [29, 121, -2], hand: [0, 1, 0], pole: [0, -1, 0.5], grip: 'fist' } }, b: {} },
  childPose: { view: 20, hold: true,
    a: { hip: [0, 23], torso: -6, head: -4, bend: -5, mat: true, leg: { u: [-23, 24], f: [180, -20], toe: 188 }, arm: { at: [92, 4, 20], pole: [-0.4, 1, 0.5], grip: 'flat' } }, b: {} },
  calfStretch: { view: -25, hold: true, wall: { x: 52 },
    a: { hip: [-14, 78.5], torso: 80, legR: { ball: [13, 10, 0, 0] }, legL: { ball: [-45, 10, 0, 0] }, arm: { at: [47, 128, 20], pole: [-0.2, -1, 0.5], grip: 'wall' } }, b: {} },
  hipFlexor: { view: 20, hold: true,
    a: { hip: [6, 47.5], torso: 92, arm: onHips, mat: true, legL: { ball: [50, 10, 0, 0] }, legR: { u: [-102, 0], f: [180, 0], toe: 188 } }, b: {} },
  toeReach: { view: 20, hold: true,
    a: { hip: [0, 11], torso: 52, bend: -8, head: 10, mat: true, leg: { u: [-3, 4], f: [-1, 0], toe: 82 }, arm: { at: [65, 19, 12], pole: [0, 0.4, 1], grip: 'down' } }, b: {} },
  kneeHug: { view: 20, hold: true,
    a: { ...supine, leg: { u: [132, 5], f: [20, 0] }, arm: { at: [-15, 54, 19], pole: [0.2, 0, 1], hand: [0.4, 0.5, -1], grip: 'fist' } }, b: {} },

  // Stands still for the weekly body map.
  bodyMap: { view: 60, hold: true, a: { ...stand, arm: { u: [-88, 16], f: [-84, 16], grip: 'fist' } }, b: {} },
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
  overheadExtension: { ...arched, a: { hip: [5, 91], torso: 99, bend: 4, arm: { u: [103, -8], f: [113, -25] } }, b: { hip: [7, 90.8], torso: 106, bend: 6, arm: { u: [107, -8], f: [219, -22] } } },
  oneArmRow: { mark: ['shoulderR', 'back'], a: { bend: -6 }, b: { bend: -7, armR: { at: [40, 79, 25], pole: [-0.6, 0.6, 0.6], blade: [-1, 6] } } },
  bentRow: { ...rounded, a: { torso: 32, bend: -9, head: -14, arm: { at: [25, 55, 26] } }, b: { torso: 48, bend: -7, head: -10, arm: { at: [-8, 93, 32] } } },
  pullover: { ...arched, a: { bend: 2 }, b: { bend: 9 } },
  reverseFly: { mark: ['shoulderR', 'shoulderL'], a: {}, b: { torso: 50, arm: { blade: [0, 6] } } },
  curl: { ...arched, a: { torso: 82, hip: [-3, 91], arm: { u: [-88, 12], f: [-82, 14] } }, b: { hip: [7, 90.8], torso: 105, bend: 5, arm: { u: [-62, 5], f: [62, 8] } } },
  lateralRaise: { mark: ['shoulderR', 'shoulderL'], a: {}, b: { hip: [4, 91], torso: 98, bend: 3, arm: { u: [-76, 88], f: [-50, 86], blade: [0, 4] } } },
  hammerCurl: { ...arched, a: { torso: 82, hip: [-3, 91], arm: { u: [-88, 12], f: [-82, 14] } }, b: { hip: [7, 90.8], torso: 105, bend: 5, arm: { u: [-62, 7], f: [62, 6] } } },
  kneePushUp: { mark: ['hips'], a: { hip: [27, 38], torso: 16, head: -10, leg: { u: [235, 3] } }, b: { hip: [30, 32], torso: -8, head: -10, leg: { u: [221, 3] } } },
  gobletSquat: { mark: ['kneeR', 'kneeL'], a: { leg: { pole: [1, 0, 0.1] } }, b: { torso: 50, bend: -6, leg: { ball: [13, 17, 22, 20], pole: [1, 0, -0.16] }, arm: { rel: [26.5, 47.5, 5] } } },
  sumoSquat: { mark: ['kneeR', 'kneeL'], a: { leg: { pole: [1, 0, 0.3] }, arm: { at: [18.5, 86, 5] } }, b: { torso: 52, bend: -5, leg: { pole: [1, 0, 0.1] }, arm: { at: [27, 44, 4] } } },
  rdl: { ...rounded, a: { bend: -3 }, b: { bend: -11, head: -20, torso: 20 } },
  reverseLunge: { mark: ['kneeL'], a: {}, b: { torso: 66, legL: { pole: [1, 0, -0.4] } } },
  splitSquat: { mark: ['kneeL'], a: { legL: { ball: [-14, 10, 0, 0] }, hip: [-30, 84] }, b: { legL: { ball: [-14, 10, 28, 0] }, hip: [-40, 54], torso: 68 } },
  hipThrust: { ...arched, a: {}, b: { hip: [-5, 34], torso: 207.6, bend: 5, head: -46, arm: { rel: [25.6, 15, 17] } } },
  calfRaise: { mark: ['kneeR', 'kneeL'], a: { hip: [-4, 86] }, b: { hip: [2, 87], leg: { ball: [13, 11, 16, 8] } } },
  plank: { mark: ['hips'], a: { sag: 11, head: -24, bend: 3 }, b: { sag: 11, head: -24, bend: 3 } },
  sidePlank: { mark: ['hips'], a: { sag: 17 }, b: { sag: 17 } },
  deadBug: { ...arched, a: { bend: 2 }, b: { bend: 10 } },

  widePushUp: { mark: ['hips'], a: { sag: 12, head: -22, bend: 3 }, b: { line: 23, sag: 5, head: -22, bend: 3 } },
  pikePushUp: { mark: ['hips'], a: { hip: [4, 66], torso: -28, leg: { ball: [-58, 12, 50, 0] } }, b: { hip: [10, 57], torso: -33, head: 16 } },
  plankReach: { mark: ['hips'], a: { sag: 11, head: -22, bend: 3 }, b: { sag: 13, head: -22, bend: 4 } },
  mountainClimber: { mark: ['hips'], a: { sag: -18 }, b: { sag: -26 } },
  superman: { mark: ['neck'], a: { head: 20 }, b: { head: 52 } },
  proneRow: { mark: ['neck'], a: { head: 30 }, b: { head: 52 } },
  snowAngel: { mark: ['handR', 'handL'], a: { torso: 2, bend: 0, arm: { u: [2, 14], f: [-3, 8] } }, b: { torso: 2, bend: 0, arm: { u: [-2, 158], f: [-6, 164], blade: [0, 0] } } },
  doorRow: { mark: ['hips'], a: { hip: [-13, 82], torso: 105 }, b: { hip: [2, 84], torso: 82 } },
  handCurl: { ...arched, a: { torso: 84, hip: [-2, 91] }, b: { hip: [2, 90.9], torso: 97, bend: 3 } },
  birdDog: { ...arched, a: { bend: 3 }, b: { bend: 9, head: 24, legL: { u: [-206, 0], f: [-214, 0], toe: -150 } } },
  bodySquat: { mark: ['kneeR', 'kneeL'], a: { leg: { pole: [1, 0, 0.1] } }, b: { torso: 50, bend: -6, leg: { ball: [13, 17, 22, 20], pole: [1, 0, -0.16] } } },
  bodyLunge: { mark: ['kneeL'], a: {}, b: { torso: 66, legL: { pole: [1, 0, -0.4] } } },
  oneLegHinge: { ...rounded, a: { bend: -3 }, b: { bend: -11, head: -20, torso: 16 } },
  bodyCalf: { mark: ['kneeL'], a: { hip: [-4, 86] }, b: { hip: [2, 87], legL: { ball: [13, 6, 16, 0] } } },
  wallSit: { mark: ['kneeR', 'kneeL'], a: { hip: [0, 66], leg: { ball: [34, 12, 0, 5] } }, b: { hip: [0, 66], leg: { ball: [34, 12, 0, 5] } } },
  bodySplit: { mark: ['kneeL'], a: {}, b: { torso: 66, legL: { pole: [1, 0, -0.4] } } },
  crunch: { mark: ['neck'], a: { head: 8 }, b: { torso: 168, bend: -4, head: 48 } },
  longCrunch: { mark: ['neck'], a: { head: 8 }, b: { torso: 168, bend: -4, head: 48 } },
  weightCrunch: { mark: ['neck'], a: { head: 8 }, b: { torso: 168, bend: -4, head: 40 } },
  frontSquat: { mark: ['kneeR', 'kneeL'], a: { leg: { pole: [1, 0, 0.1] } }, b: { torso: 50, bend: -6, leg: { ball: [13, 17, 22, 20], pole: [1, 0, -0.16] } } },
  weightCalf: { mark: ['kneeL'], a: { hip: [-4, 86] }, b: { hip: [2, 87], legL: { ball: [13, 6, 16, 0] } } },
  reverseCrunch: { ...arched, a: { bend: 8, leg: { u: [60, 2], f: [-6, 0] } }, b: { hip: [0, 12], torso: 180, bend: 5, head: 0, leg: { u: [112, 3], f: [20, 0] } } },
  slideCurl: { mark: ['hips'], a: { hip: [-1, 11.5], torso: 181, head: 0 }, b: { hip: [2, 14], torso: 184, head: -6 } },
  sideLunge: { mark: ['kneeL'], a: {}, b: { torso: 48, bend: -7, legL: { pole: [1, 0, -0.45] } } },
  bodyBridge: { ...arched, a: {}, b: { hip: [-5, 34], torso: 207.6, bend: 5, head: -46 } },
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
    hip = new V(k.hip[0] + sway[0], k.hip[1], (k.hip[2] ?? 0) + sway[1])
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
    const handDir = arm.grip === 'flat' ? new V(1, 0, 0) : palm ? new V(0, 1, 0) : arm.hand === 'torso' ? up.clone() : arm.hand === 'waist' ? front.clone().addScaledVector(up, 0.12).normalize() : arm.hand ? outward(arm.hand, side).normalize() : fore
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
    // In a straight-body position a leg with its own angles is the one being driven forward.
    if (legLine && !leg?.u) {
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
      if (legLine) toes = new V(1, 0, 0).lerp(toe, soft(t * 5)).normalize()
    }
    out.legs[name] = { hip: hipJoint, knee, ankle, toe, toes: toes ?? toe, front: legFront }
  }

  const { R, L } = out.arms
  out.spots = {
    neck: local([-6, 55, 0]), lowerBack: local([-9, 12, 0]), back: local([-10 + out.bend, 28, 0]), hips: local([4, 0, 0]),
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
  if (w === 'hip') out.weights.push({ at: local([22.8 + Math.max(0, out.bend), 10, 0]), axis: right })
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
