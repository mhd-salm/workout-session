// The 3D person: one skinned mesh, bent by the joints that poses.js works out.
import * as THREE from 'three'
import { forgetBody, startBody } from './download'
import { LEN } from './poses'
import { PARTS } from './shape'
import { unpack } from './unpack'

const { Vector3: V, Matrix4, Quaternion } = THREE
const between = (x, low, high) => Math.min(high, Math.max(low, x))

let loading
export function loadBody() {
  loading ??= (async () => {
    const res = await startBody()
    if (!res.ok) throw new Error('body file missing')
    const data = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), bytes = new Uint8Array(data)
    const length = new DataView(data).getUint32(0, true)
    const head = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, length)))
    let at = 4 + length
    const take = (Type, count, step) => { const a = unpack(bytes, at, Type, count, step); at += a.byteLength; return a }
    const n = head.count
    const part = { skinIndex: take(Uint8Array, n * 4, 4), skinWeight: take(Uint8Array, n * 4, 4), normal: take(Int8Array, n * 4, 4), look: take(Uint8Array, n * 4, 4) }
    const faces = take(head.wide ? Uint32Array : Uint16Array, head.index, 3)
    const position = Float32Array.from(take(Int16Array, n * 3, 3), (x) => x / head.scale)
    return { ...head, ...part, position, faces }
  })()
  loading.catch(() => { loading = undefined; forgetBody() })
  return loading
}

// Turns a frame's length (y) and front (x) into a rotation.
const turn = (along, front) => {
  const y = along.clone().normalize(), x = front.clone().addScaledVector(y, -front.dot(y))
  if (x.lengthSq() < 1e-6) x.set(y.y, -y.x, 0)
  x.normalize()
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, x.clone().cross(y)))
}
// Which way a joint faces. A bent elbow or knee shows it; a straight one falls back on `guess`.
const facing = (upper, lower, guess, sign) => {
  const flat = (v) => v.clone().addScaledVector(upper, -v.dot(upper))
  const bend = flat(lower), size = bend.length()
  const t = between((size - 0.12) / 0.3, 0, 1), g = flat(guess)
  if (g.lengthSq() < 1e-6) return bend.multiplyScalar(sign)
  return g.normalize().multiplyScalar(1 - t).addScaledVector(bend.multiplyScalar(sign / Math.max(size, 1e-6)), t).normalize()
}
const half = (a, b, t = 0.5) => a.clone().slerp(b, t)

// How far each finger joint curls, in degrees: [knuckle, middle, tip], and the thumb.
const HANDS = {
  grip: { finger: [62, 78, 42], thumb: [38, 26, 34] },
  fist: { finger: [66, 82, 48], thumb: [44, 34, 44] },
  rest: { finger: [16, 20, 12], thumb: [8, 6, 6] },
  cup: { finger: [18, 34, 26], thumb: [10, 6, 10] },
  spread: { finger: [2, 12, 10], thumb: [-4, 0, 0] },
  press: { finger: [-8, -2, 2], thumb: [-14, -6, 0] },
  flat: { finger: [-8, -6, -6], thumb: [-10, -4, 0] },
}

export function createRig(body, handShape) {
  const J = Object.fromEntries(Object.entries(body.joints).map(([k, v]) => [k, new V(...v)]))
  const bones = Object.fromEntries(body.bones.map((name) => {
    const b = new THREE.Bone()
    b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false
    return [name, b]
  }))
  const skeleton = new THREE.Skeleton(Object.values(bones), Object.values(bones).map(() => new Matrix4()))
  const root = new V(J.hipR.x - 1, J.hipR.y, 0), stretch = LEN.torso / (J.shoulderR.y - J.hipR.y)
  const X = new V(1, 0, 0), Y = new V(0, 1, 0)
  const height = (name) => (J[name].y - J.hipR.y) / (J.shoulderR.y - J.hipR.y)

  const rest = {}
  for (const [s, side] of [['R', 1], ['L', -1]]) {
    const u = J['elbow' + s].clone().sub(J['shoulder' + s]), f = J['wrist' + s].clone().sub(J['elbow' + s])
    const crease = f.clone().addScaledVector(u, -f.dot(u) / u.lengthSq()).normalize()
    const foreFront = crease.clone().applyQuaternion(new Quaternion().setFromUnitVectors(u.clone().normalize(), f.clone().normalize()))
    const d = J['f31' + s].clone().sub(J['wrist' + s]).normalize()
    const thumbSide = J['f21' + s].clone().sub(J['f51' + s])
    thumbSide.addScaledVector(d, -thumbSide.dot(d)).normalize()
    const n = thumbSide.clone().cross(d).multiplyScalar(side)
    const thigh = J['knee' + s].clone().sub(J['hip' + s]), shin = J['ankle' + s].clone().sub(J['knee' + s])
    const foot = J['toe' + s].clone().sub(J['ankle' + s]).setY(0)
    const clav = J['meet' + s].clone().sub(J['clav' + s])
    const ankle = J['ankle' + s].clone().setY(body.floor + 8)
    shin.copy(ankle).sub(J['knee' + s])
    rest[s] = {
      up: { q: turn(u, crease), len: u.length() }, fore: { q: turn(f, foreFront), len: f.length() },
      hand: { q: turn(d, n) }, clav: { q: turn(clav, X), len: clav.length() },
      // The axis the shoulder blade turns about when the arm goes up.
      blade: new V(-0.804 * side, 0.194 * side, 0.562),
      thigh: { q: turn(thigh, X), len: thigh.length() }, shin: { q: turn(shin, X), len: shin.length() }, foot: { q: turn(foot, Y) }, ankle,
    }
    // Fingers keep one shape through the whole exercise.
    const shape = HANDS[handShape[s]], curl = d.clone().cross(n).normalize()
    for (let i = 1; i <= 5; i++) {
      let m = new Matrix4()
      const line = J[`f${i}4${s}`].clone().sub(J[`f${i}1${s}`]).normalize()
      const axis = i === 1 ? line.clone().cross(n).normalize() : curl
      for (let k = 1; k <= 3; k++) {
        const at = J[`f${i}${k}${s}`], angle = ((i === 1 ? shape.thumb : shape.finger)[k - 1] * Math.PI) / 180
        m = m.clone().multiply(new Matrix4().makeTranslation(at).multiply(new Matrix4().makeRotationAxis(axis, angle)).multiply(new Matrix4().makeTranslation(at.clone().negate())))
        rest[s][`f${i}${k}`] = m
      }
    }
  }

  // Moves a bone from its rest place to `to`, turned by `q`. Scales along and around `frame`.
  const set = (name, from, to, q, frame = new Quaternion(), long = 1, front = 1, side = front) => {
    const m = bones[name].matrixWorld
    m.makeTranslation(to).multiply(new Matrix4().makeRotationFromQuaternion(q.clone().multiply(frame)))
      .multiply(new Matrix4().makeScale(front, long, side)).multiply(new Matrix4().makeRotationFromQuaternion(frame.clone().invert()))
      .multiply(new Matrix4().makeTranslation(from.clone().negate()))
    return m
  }

  // p comes from solve(). Call before drawing.
  const pose = (p, breath = 0.5) => {
    // The spine follows a smooth curve, rounded or arched by `bend`.
    const torso = turn(p.up, p.front)
    const spine = (name, c, strength = 1, wide = 1) => {
      const lean = Math.atan((4 * p.bend * (1 - 2 * c) * strength) / LEN.torso)
      const up = p.up.clone().multiplyScalar(Math.cos(lean)).addScaledVector(p.front, Math.sin(lean))
      const q = turn(up, p.front.clone().multiplyScalar(Math.cos(lean)).addScaledVector(p.up, -Math.sin(lean)))
      const at = p.hip.clone().addScaledVector(p.up, LEN.torso * c).addScaledVector(p.front, 4 * p.bend * c * (1 - c))
      set(name, root.clone().addScaledVector(Y, (LEN.torso * c) / stretch), at, q, undefined, stretch, wide)
      return q
    }
    const pelvis = spine('pelvis', 0, 0.45)
    const wide = { spine3: 0.992 + 0.016 * breath, spine4: 0.985 + 0.032 * breath }
    let chest
    for (const name of ['spine1', 'spine2', 'spine3', 'spine4', 'spine5']) chest = spine(name, height(name), 1, wide[name])
    const headQ = turn(p.head.up, p.head.front)
    let below = bones.spine5.matrixWorld
    for (const [name, t] of [['neck1', 0.35], ['neck2', 0.7], ['head', 1]]) below = set(name, J[name], J[name].clone().applyMatrix4(below), half(chest, headQ, t))

    for (const s of ['R', 'L']) {
      const a = p.arms[s], l = p.legs[s], r = rest[s]
      const u = a.elbow.clone().sub(a.shoulder), f = a.wrist.clone().sub(a.elbow)
      const uDir = u.clone().normalize(), fDir = f.clone().normalize()
      const crease = facing(uDir, fDir, a.front, 1)
      const upper = turn(u, crease).multiply(r.up.q.clone().invert())
      // A raised arm turns the shoulder blade up, and the collarbone follows it.
      const raised = uDir.angleTo(p.up.clone().negate()) * 57.3
      const blade = chest.clone().multiply(new Quaternion().setFromAxisAngle(r.blade, between((raised - 30) * 0.3, 0, 40) / 57.3))
      const bladeM = set('scap' + s, J['shoulder' + s], a.shoulder, blade)
      const from = J['clav' + s].clone().applyMatrix4(bones.spine5.matrixWorld)
      const clavLine = J['meet' + s].clone().applyMatrix4(bladeM).sub(from)
      const swing = new Quaternion().setFromUnitVectors(J['meet' + s].clone().sub(J['clav' + s]).normalize().applyQuaternion(chest), clavLine.clone().normalize())
      set('clav' + s, J['clav' + s], from, swing.multiply(chest), r.clav.q, clavLine.length() / r.clav.len)
      // Soft tissue near a joint turns in stages.
      const long = u.length() / r.up.len
      set('armA' + s, J['shoulder' + s], a.shoulder, half(blade, upper, 1 / 3), r.up.q, long)
      set('armB' + s, J['shoulder' + s], a.shoulder, half(blade, upper, 2 / 3), r.up.q, long)
      set('arm' + s, J['shoulder' + s], a.shoulder, upper, r.up.q, long)
      const front = crease.clone().applyQuaternion(new Quaternion().setFromUnitVectors(uDir, fDir))
      const fore = turn(f, front).multiply(r.fore.q.clone().invert()), hand = turn(a.handDir, a.face).multiply(r.hand.q.clone().invert())
      // The forearm twists along its length to bring the palm round. It rests palm forwards, so it only turns inwards.
      const turned = hand.clone().multiply(fore.clone().invert())
      const middle = s === 'R' ? -Math.PI / 2 : Math.PI / 2
      const twist = 2 * Math.atan2(new V(turned.x, turned.y, turned.z).dot(fDir), turned.w) - middle
      const angle = Math.atan2(Math.sin(twist), Math.cos(twist)) + middle
      const foreLong = f.length() / r.fore.len
      ;['fore', 'twist1', 'twist2', 'twist3'].forEach((name, k) => set(name + s, J['elbow' + s], a.elbow, new Quaternion().setFromAxisAngle(fDir, (angle * k) / 3).multiply(fore), r.fore.q, foreLong))
      set('elbow' + s, J['elbow' + s], a.elbow, half(upper, fore))
      const handM = set('hand' + s, J['wrist' + s], a.wrist, hand)
      for (let i = 1; i <= 5; i++) for (let k = 1; k <= 3; k++) bones[`f${i}${k}${s}`].matrixWorld.multiplyMatrices(handM, r[`f${i}${k}`])

      const t = l.knee.clone().sub(l.hip), c = l.ankle.clone().sub(l.knee), tDir = t.clone().normalize(), cDir = c.clone().normalize()
      const kneecap = facing(tDir, cDir, l.front, -1)
      const thigh = turn(t, kneecap).multiply(r.thigh.q.clone().invert())
      const kneeFront = kneecap.clone().applyQuaternion(new Quaternion().setFromUnitVectors(tDir, cDir))
      const shin = turn(c, kneeFront).multiply(r.shin.q.clone().invert())
      const thighLong = t.length() / r.thigh.len
      set('thighA' + s, J['hip' + s], l.hip, half(pelvis, thigh, 1 / 3), r.thigh.q, thighLong)
      set('thighB' + s, J['hip' + s], l.hip, half(pelvis, thigh, 2 / 3), r.thigh.q, thighLong)
      set('thigh' + s, J['hip' + s], l.hip, thigh, r.thigh.q, thighLong)
      set('knee' + s, J['knee' + s], l.knee, half(thigh, shin))
      set('shin' + s, J['knee' + s], l.knee, shin, r.shin.q, c.length() / r.shin.len)

      // The top of the foot faces the shin, but a foot flat on the floor stays level.
      const toe = l.toe.clone().normalize(), level = Math.abs(toe.y) < 0.01 && Math.abs(toe.x) > 0.5
      const top = level ? Y.clone() : cDir.clone().negate()
      const foot = turn(toe, top).multiply(r.foot.q.clone().invert())
      const footM = set('foot' + s, r.ankle, l.ankle, foot)
      const toes = l.toes === l.toe ? foot : turn(l.toes, Y).multiply(r.foot.q.clone().invert())
      set('toe' + s, J['toe' + s], J['toe' + s].clone().applyMatrix4(footM), toes)
    }
  }
  return { skeleton, bones, joints: J, pose }
}

// How each spot moves when a part gets thicker. Worked out once, then only added up.
let spread
function spreadOf(body) {
  if (spread) return spread
  const J = Object.fromEntries(Object.entries(body.joints).map(([k, v]) => [k, new V(...v)])), n = body.count
  const ease = (a, b, x) => { const t = between((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
  const kinds = body.bones.map((b) => (/^(arm|armA|armB|elbow)[RL]$/.test(b) ? 'arm' : /^(fore|twist\d)/.test(b) ? 'forearm' : /^thigh/.test(b) ? 'thigh' : /^(knee|shin)/.test(b) ? 'calf' : /^neck/.test(b) ? 'neck' : /^(pelvis|spine|scap|clav)/.test(b) ? 'trunk' : ''))
  const lines = { arm: ['shoulder', 'elbow'], forearm: ['elbow', 'wrist'], thigh: ['hip', 'knee'], calf: ['knee', 'ankle'] }
  const out = Object.fromEntries([...PARTS, 'belly'].map((k) => [k, new Float32Array(n * 3)]))
  const p = new V(), d = new V(), line = new V(), low = J.hipR.y, tall = J.shoulderR.y - low, middle = J.spine3.x + 1
  for (let i = 0; i < n; i++) {
    const add = (part, w, x, y, z) => { const a = out[part], o = i * 3; a[o] += w * x; a[o + 1] += w * y; a[o + 2] += w * z }
    p.fromArray(body.position, i * 3)
    for (let k = 0; k < 4; k++) {
      const w = body.skinWeight[i * 4 + k] / 255, bone = body.bones[body.skinIndex[i * 4 + k]], kind = kinds[body.skinIndex[i * 4 + k]]
      if (!w || !kind) continue
      if (lines[kind]) {
        const s = bone.at(-1), a = J[lines[kind][0] + s]
        line.copy(J[lines[kind][1] + s]).sub(a)
        const h = d.copy(p).sub(a).dot(line) / line.lengthSq()
        d.addScaledVector(line, -h).multiplyScalar(0.3 + 0.85 * Math.sin(Math.PI * between(h, 0, 1)))
        add(kind, w, d.x, d.y, d.z)
      } else if (kind === 'neck') add('neck', w, p.x - J.neck1.x, 0, p.z)
      else {
        // The trunk grows mostly forwards, so the back still touches the floor or the wall.
        const h = (p.y - low) / tall, x = (p.x - middle) * (p.x > middle ? 1.25 : 0.45), z = p.z * 0.8
        const chest = ease(0.45, 0.68, h) * (1 - ease(0.9, 1.06, h)), waist = ease(-0.02, 0.2, h) * (1 - ease(0.45, 0.68, h)), hips = 1 - ease(-0.02, 0.2, h)
        add('chest', w * chest, x, 0, z); add('waist', w * waist, x, 0, z); add('hips', w * hips, x, 0, z)
        if (p.x > middle) add('belly', w * ease(-0.12, 0.14, h) * (1 - ease(0.3, 0.72, h)), 0.75 * (p.x - middle), 0, 0)
      }
    }
  }
  spread = out
  return out
}
// The body's shape for one person, written into `to`.
export function shapeBody(body, shape, to) {
  to.set(body.position)
  if (!shape) return
  const s = spreadOf(body), by = { ...shape, belly: 1 + Math.max(0, shape.waist - 1) }
  for (const part in s) { const k = by[part] - 1, a = s[part]; if (k) for (let i = 0; i < to.length; i++) to[i] += k * a[i] }
}

// Where every spot of the body ends up, for the checks.
export function skinAt(body, bones, position = body.position) {
  const n = body.count, out = new Float32Array(n * 3), M = body.bones.map((b) => bones[b].matrixWorld.elements)
  for (let i = 0; i < n; i++) {
    const [x, y, z] = position.subarray(i * 3, i * 3 + 3)
    for (let k = 0; k < 4; k++) {
      const w = body.skinWeight[i * 4 + k] / 255, m = M[body.skinIndex[i * 4 + k]]
      if (w) for (let r = 0; r < 3; r++) out[i * 3 + r] += w * (m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r])
    }
  }
  return out
}
