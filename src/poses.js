// Start (a) and finish (b) positions for every exercise, in centimetres.
//
// World axes: x is the way the person faces when standing, y is up, z is their right.
// Limbs have fixed lengths, so joints are solved from where the hands and feet are.
// `loop` moves go round continuously instead of there and back.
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
//     pole   the way the elbow or knee points
import { Vector3 as V } from 'three'

export const LEN = { torso: 49, upperArm: 29, forearm: 25, thigh: 42, shin: 42, hand: 7 }
const SHOULDER = 18
const HIP = 9
const LEGS = LEN.thigh + LEN.shin

const stand = { hip: [0, 91.3], torso: 90, leg: { ball: [13, 11, 0, 8] } }
const supine = { hip: [0, 11], torso: 180, leg: { ball: [51, 12, 0, 0] }, mat: true }
const hang = { rel: [2, -4, 23], pole: [-1, 0, 0.2], grip: 'neutral' }
const hinge = { hip: [-22, 80], torso: 28, head: 12, leg: { ball: [13, 12, 0, 8] } }

const onHips = { rel: [4, 6, 17], pole: [-0.6, 0.2, 1], grip: 'fist' }

export const POSES = {
  floorPress: { view: 35, weight: 'pair', muscles: ['chest', 'triceps', 'shoulders'],
    a: { ...supine, arm: { at: [-30, 30, 39], pole: [0.65, -0.3, 0.7], grip: 'cross' } },
    b: { arm: { at: [-47, 64, 19] } } },
  squeezePress: { view: 35, weight: 'pair', muscles: ['chest', 'triceps'],
    a: { ...supine, arm: { at: [-39, 33, 8.6], pole: [0.7, 0, 1], hand: [0, 1, 0], grip: 'neutral' } },
    b: { arm: { at: [-46, 62, 8.6] } } },
  pushUp: { view: 25, muscles: ['chest', 'triceps', 'shoulders'],
    a: { line: 55, lift: 70, mat: true, arm: { at: [127, 4, 25], pole: [-1, 0.3, 0.8], grip: 'flat' } },
    b: { line: 17 } },
  closePushUp: { view: 25, muscles: ['triceps', 'chest'],
    a: { line: 55, lift: 70, mat: true, arm: { at: [124, 4, 11], pole: [-1, 0.3, 0.15], grip: 'flat' } },
    b: { line: 19 } },
  shoulderPress: { view: 50, weight: 'pair', muscles: ['shoulders', 'triceps'],
    a: { ...stand, arm: { at: [9, 146, 27], pole: [0.35, -1, 0.35], hand: [0, 1, 0], grip: 'cross' } },
    b: { arm: { at: [2, 194, 19] } } },
  overheadExtension: { view: 20, weight: { shared: 'up' }, muscles: ['triceps'],
    a: { ...stand, arm: { u: [84, -8], f: [92, -25], grip: 'cross' } },
    b: { arm: { u: [82, -8], f: [218, -25] } } },

  oneArmRow: { view: 15, weight: 'right', chair: [58, 1], muscles: ['back', 'biceps'],
    a: { hip: [0, 84], torso: 15, head: 14, legR: { ball: [-8, 12, 0, 5] }, legL: { ball: [24, 12, 0, 5] },
      armL: { at: [52, 48.5, 18], pole: [-1, 0, 0.3], grip: 'flat' },
      armR: { at: [47, 44, 18], pole: [-1, 0.7, 0.1], grip: 'neutral' } },
    b: { armR: { at: [21, 74, 20] } } },
  bentRow: { view: 25, weight: 'pair', muscles: ['back', 'biceps'],
    a: { ...hinge, arm: { at: [21, 51, 20], pole: [-1, 0.7, 0.2], grip: 'neutral' } },
    b: { arm: { at: [-3, 80, 23] } } },
  pullover: { view: 15, weight: { shared: 'arm' }, muscles: ['back', 'chest'],
    a: { ...supine, arm: { u: [84, -8], f: [94, -25], grip: 'cross' } },
    b: { arm: { u: [158, -8], f: [168, -25] } } },
  reverseFly: { view: -50, muscles: ['rearShoulders', 'back'],
    a: { ...hinge, arm: { u: [-90, 3], f: [-88, 3], grip: 'fist' } },
    b: { arm: { u: [-90, 86], f: [-80, 88] } } },
  curl: { view: 35, weight: 'pair', muscles: ['biceps'],
    a: { ...stand, arm: { u: [-90, 5], f: [-82, 8], grip: 'cross' } },
    b: { arm: { u: [-88, 5], f: [55, 8] } } },
  hammerCurl: { view: 35, weight: 'pair', muscles: ['biceps', 'forearms'],
    a: { ...stand, arm: { u: [-90, 7], f: [-82, 10], grip: 'neutral' } },
    b: { arm: { u: [-88, 7], f: [52, 6] } } },

  gobletSquat: { view: 35, weight: { shared: 'torso' }, muscles: ['quads', 'glutes'],
    a: { ...stand, hip: [0, 90], leg: { ball: [13, 17, 0, 20], pole: [1, 0, 0.36] },
      arm: { rel: [16, 37, 5], pole: [-0.1, -1, 0.5], hand: 'torso', grip: 'cross' } },
    b: { hip: [-22, 43], torso: 66 } },
  sumoSquat: { view: 60, weight: { shared: 'up' }, muscles: ['glutes', 'quads', 'innerThighs'],
    a: { hip: [0, 86], torso: 88, leg: { ball: [10, 40, 0, 40], pole: [0.77, 0, 0.64] },
      arm: { at: [7, 85, 5], pole: [-1, 0, 0.4], grip: 'cross' } },
    b: { hip: [-13, 50], torso: 74, arm: { at: [7, 46, 5] } } },
  rdl: { view: -25, weight: 'pair', muscles: ['hamstrings', 'glutes'],
    a: { ...stand, arm: { drop: [11, -51, 17], pole: [-1, 0, 0.2], grip: 'cross' } },
    b: { hip: [-28, 80], torso: 24, head: 6, arm: { drop: [1, -52, 17] } } },
  reverseLunge: { view: 20, weight: 'pair', muscles: ['quads', 'glutes'],
    a: { ...stand, arm: hang, legL: { ball: [13, 10, 0, 0] }, legR: { ball: [13, 10, 0, 0] } },
    b: { hip: [-38, 51], torso: 86, legR: { ball: [-80, 10, 60, 0] } }, step: 9 },
  splitSquat: { view: 20, weight: 'pair', chair: [-88, -1], muscles: ['quads', 'glutes'],
    a: { hip: [-20, 83], torso: 82, arm: hang, legL: { ball: [13, 10, 0, 0] },
      legR: { at: [-76, 51, 9], toe: -172, pole: [1, -0.6, 0] } },
    b: { hip: [-36, 51], torso: 78 } },
  hipThrust: { view: 15, weight: 'hip', muscles: ['glutes', 'hamstrings'],
    a: { ...supine, head: 0, legL: { ball: [49, 9, 0, 0] }, legR: { u: [48, 0], f: [44, 0] },
      arm: { rel: [15, 9, 15], pole: [-0.2, -0.2, 1], hand: [1, 0, -0.3], grip: 'fist' } },
    b: { hip: [-4.6, 31.7], torso: 205, head: -25, legR: { u: [24, 0], f: [22, 0] } } },
  calfRaise: { view: -50, weight: 'pair', muscles: ['calves'],
    a: { ...stand, arm: hang },
    b: { hip: [9.5, 98.4], leg: { ball: [13, 11, 45, 8] } } },

  plank: { view: 20, hold: true, muscles: ['abs', 'shoulders'],
    a: { line: 34, lift: 70, mat: true, arm: { u: [-90, 0], f: [0, -10], grip: 'fist' } }, b: {} },
  sidePlank: { view: 0, hold: true, muscles: ['obliques', 'abs'],
    a: { side: true, line: 51, mat: true,
      armL: { dir: [[0, -1, 0], [0, 0, 1]], front: [0, 0, 1], grip: 'fist' },
      armR: { rel: [5, 3, 16.5], pole: [0, 0.6, 1], grip: 'fist' } }, b: {} },
  deadBug: { view: 20, alternate: true, muscles: ['abs'],
    a: { ...supine, arm: { u: [88, 0], f: [90, 0], grip: 'fist' }, leg: { u: [90, 0], f: [2, 0] } },
    b: { armR: { u: [165, 0], f: [168, 0] }, legL: { u: [12, 0], f: [8, 0] } } },

  // Warm-up moves
  march: { view: 35, alternate: true, muscles: ['quads', 'abs'],
    a: { ...stand, leg: { at: [0, 8, 11], toe: 0 }, arm: { u: [-88, 6], f: [-10, 0], grip: 'fist' } },
    b: { legR: { at: [40, 50, 10], toe: -8 }, armR: { u: [-125, 6], f: [-35, 0] }, armL: { u: [-52, 6], f: [40, 0] } } },
  armCircles: { view: 35, loop: true, muscles: ['shoulders'],
    a: { ...stand, arm: { u: [-90, 14], f: [-88, 14], grip: 'fist' } }, b: { arm: { u: [270, 14], f: [272, 14] } } },
  bladeSqueeze: { view: -45, muscles: ['back', 'rearShoulders'],
    a: { ...stand, arm: { u: [-55, 8], f: [8, 2], grip: 'fist' } }, b: { arm: { u: [-135, 18], f: [-8, 8] } } },
  wallPushUp: { view: -25, wall: { x: 73 }, muscles: ['chest', 'triceps'],
    a: { line: 137.6, lift: 0, arm: { at: [69, 128, 23], pole: [-0.2, -1, 0.7], grip: 'wall' } }, b: { line: 127.5 } },
  catCow: { view: 15, muscles: ['back', 'abs'],
    a: { hip: [0, 47], torso: 12, head: -35, bend: -8, mat: true, leg: { u: [-90, 0], f: [180, 0], toe: 188 },
      arm: { at: [49, 4, 18], pole: [-1, 0, 0.2], grip: 'flat' } },
    b: { head: 28, bend: 5 } },
  hipHinge: { view: -20, muscles: ['hamstrings', 'glutes'],
    a: { ...stand, arm: onHips }, b: { hip: [-26, 81], torso: 35, head: 8 } },
  hipCircles: { view: 40, loop: true, orbit: 8, muscles: ['glutes', 'obliques'],
    a: { ...stand, hip: [0, 88], leg: { ball: [13, 17, 0, 8] }, arm: onHips }, b: {} },
  legSwing: { view: 20, wall: { z: -48 }, muscles: ['hamstrings', 'glutes', 'quads'],
    a: { ...stand, legL: { ball: [13, 10, 0, 0] }, legR: { u: [-115, 0], f: [-160, 0], toe: -70 }, armR: onHips,
      armL: { at: [6, 124, 44], pole: [-0.5, -1, 0.3], grip: 'sideWall' } },
    b: { legR: { u: [-42, 0], f: [-70, 0], toe: 15 } } },
  ankleRock: { view: 15, muscles: ['calves'],
    a: { hip: [-20, 84], torso: 88, arm: onHips, legR: { ball: [13, 10, 0, 0] }, legL: { ball: [-45, 10, 25, 0] } },
    b: { hip: [2, 78], torso: 86, legL: { ball: [-45, 10, 45, 0] } } },
  gluteBridge: { view: 15, muscles: ['glutes', 'hamstrings'],
    a: { ...supine, head: 0, leg: { ball: [49, 11, 0, 0] }, arm: { u: [-8, 10], f: [-7, 6], grip: 'fist' } },
    b: { hip: [-4.6, 31.7], torso: 205, head: -25 } },
  easyFloorPress: { view: 35, weight: 'across', muscles: ['chest', 'triceps'],
    a: { ...supine, arm: { at: [-37, 33, 15], pole: [0.7, 0, 1], hand: [0, 1, 0], grip: 'fist' } }, b: { arm: { at: [-46, 62, 15] } } },
  easyRow: { view: 25, weight: 'across', muscles: ['back', 'biceps'],
    a: { ...hinge, arm: { at: [21, 51, 15], pole: [-1, 0.7, 0.3], grip: 'fist' } }, b: { arm: { at: [1, 78, 15] } } },
  easySquat: { view: 35, muscles: ['quads', 'glutes'],
    a: { ...stand, hip: [0, 90], leg: { ball: [13, 17, 0, 20], pole: [1, 0, 0.36] }, arm: { u: [-75, 0], f: [-70, 0], grip: 'fist' } },
    b: { hip: [-22, 43], torso: 64, arm: { u: [4, 0], f: [6, 0] } } },
  easyPress: { view: 40, weight: 'across', muscles: ['shoulders', 'triceps'],
    a: { ...stand, arm: { at: [19, 136, 15], pole: [0.1, -1, 0.5], hand: [0, 1, 0], grip: 'fist' } }, b: { arm: { at: [4, 193, 15] } } },
  easySplitSquat: { view: 20, muscles: ['quads', 'glutes'],
    a: { hip: [-29, 79], torso: 88, arm: onHips, legR: { ball: [13, 10, 0, 0] }, legL: { ball: [-80, 10, 60, 0] } },
    b: { hip: [-38, 51], torso: 86 } },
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

const limb = (k, name, side) => {
  return k[name + side] ?? k[name]
}

// Everything the figure needs to be drawn at time t (0 = start, 1 = finish).
export function solve(id, t, mirrored = false) {
  const def = POSES[id]
  const expand = (k) => ({ ...k, armR: limb(k, 'arm', 'R'), armL: limb(k, 'arm', 'L'), legR: limb(k, 'leg', 'R'), legL: limb(k, 'leg', 'L') })
  const k = mix(expand(def.a), expand(def.b), t)
  if (mirrored) { [k.armR, k.armL] = [k.armL, k.armR]; [k.legR, k.legL] = [k.legL, k.legR] }

  let hip, up, front, straightLegs = false
  if (k.line) {
    // Feet on the floor at x = 0 with ankles, hips and shoulders in one straight line.
    const lift = rad(k.lift ?? 0)
    const ankle = k.side ? new V(0, 9, 0) : new V(-13 * Math.cos(lift) + 8 * Math.sin(lift), 13 * Math.sin(lift) + 8 * Math.cos(lift), 0)
    const a = Math.asin((k.line - ankle.y) / (LEGS + LEN.torso))
    up = new V(Math.cos(a), Math.sin(a), 0)
    front = k.side ? new V(0, 0, 1) : new V(Math.sin(a), -Math.cos(a), 0)
    hip = ankle.addScaledVector(up, LEGS)
    straightLegs = true
  } else {
    const a = rad(k.torso)
    up = new V(Math.cos(a), Math.sin(a), 0)
    front = new V(Math.sin(a), -Math.cos(a), 0)
    hip = new V(k.hip[0], k.hip[1], 0)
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
    const shoulder = local([0, LEN.torso, SHOULDER], side)
    let elbow, wrist, armFront
    if (arm.at || arm.rel || arm.drop) {
      const pole = outward(arm.pole, side)
      const s = reach(shoulder, arm.at ? outward(arm.at, side) : arm.rel ? local(arm.rel, side) : new V(shoulder.x + arm.drop[0], shoulder.y + arm.drop[1], arm.drop[2] * side), LEN.upperArm, LEN.forearm, pole)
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
    const handDir = arm.grip === 'flat' ? new V(1, 0, 0) : palm ? new V(0, 1, 0) : arm.hand === 'torso' ? up.clone() : arm.hand ? outward(arm.hand, side).normalize() : fore
    const grip = wrist.clone().addScaledVector(handDir, LEN.hand)
    const z = new V(0, 0, 1)
    const axis = arm.grip === 'neutral' ? z.cross(handDir).normalize() : perpendicular(z, handDir)
    out.arms[name] = { shoulder, elbow, wrist, handDir, grip, axis, palm, front: armFront }

    const leg = k['leg' + name]
    const hipJoint = local([0, 0, HIP], side)
    let knee, ankle, toe, legFront, shinFront
    if (straightLegs) {
      const d = k.side ? up.clone().negate().addScaledVector(right, -side * 0.06).normalize() : up.clone().negate()
      knee = hipJoint.clone().addScaledVector(d, LEN.thigh)
      ankle = knee.clone().addScaledVector(d, LEN.shin)
      toe = k.side ? front.clone() : polar([-k.lift, 0], 1)
      legFront = front.clone()
    } else if (leg.ball || leg.at) {
      const yaw = rad(leg.ball?.[3] ?? 0)
      let goal
      if (leg.ball) {
        const lift = rad(leg.ball[2])
        const fwd = new V(Math.cos(yaw), 0, Math.sin(yaw) * side)
        const y = def.step && name === (mirrored ? 'L' : 'R') ? Math.sin(Math.PI * t) * def.step : 0
        goal = new V(leg.ball[0], y, leg.ball[1] * side)
          .addScaledVector(fwd, -13 * Math.cos(lift) + 8 * Math.sin(lift))
          .add(new V(0, 13 * Math.sin(lift) + 8 * Math.cos(lift), 0))
        toe = fwd.multiplyScalar(Math.cos(lift)).add(new V(0, -Math.sin(lift), 0))
      } else {
        goal = outward(leg.at, side)
        toe = polar([leg.toe, 0], 1)
      }
      legFront = leg.pole ? outward(leg.pole, side) : new V(1, def.a.torso === 180 ? 1 : 0, 0)
      const s = reach(hipJoint, goal, LEN.thigh, LEN.shin, legFront)
      knee = s.mid; ankle = s.end; out.miss = Math.max(out.miss, s.miss)
    } else {
      const f = polar(leg.f, side)
      knee = hipJoint.clone().addScaledVector(polar(leg.u, side), LEN.thigh)
      ankle = knee.clone().addScaledVector(f, LEN.shin)
      legFront = new V(-Math.sin(rad(leg.u[0])), Math.cos(rad(leg.u[0])), 0)
      shinFront = new V(-Math.sin(rad(leg.f[0])), Math.cos(rad(leg.f[0])), 0)
      toe = polar([leg.toe ?? leg.f[0] + 70, 0], 1)
    }
    out.legs[name] = { hip: hipJoint, knee, ankle, toe, front: legFront, shinFront: shinFront ?? legFront }
  }

  const { R, L } = out.arms
  const w = def.weight
  if (w === 'pair' || w === 'right') out.weights.push({ at: R.grip, axis: R.axis })
  if (w === 'pair') out.weights.push({ at: L.grip, axis: L.axis })
  if (w === 'across') {
    // One dumbbell held level, a hand on each end.
    out.weights.push({ at: R.grip.clone().add(L.grip).multiplyScalar(0.5), axis: R.grip.clone().sub(L.grip).normalize() })
  }
  if (w === 'hip') out.weights.push({ at: local([18, 3, 0]), axis: right })
  if (w?.shared) {
    // Both hands cup the top end, so the dumbbell hangs from them.
    const middle = R.grip.clone().add(L.grip).multiplyScalar(0.5)
    const axis = w.shared === 'up' ? new V(0, 1, 0) : w.shared === 'torso' ? up.clone()
      : middle.clone().sub(R.shoulder.clone().add(L.shoulder).multiplyScalar(0.5)).normalize()
    out.weights.push({ at: middle.addScaledVector(axis, -6), axis })
  }
  return out
}
