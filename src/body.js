// The 3D person: one skinned mesh, bent by the joints that poses.js works out.
import * as THREE from 'three'
import file from './body.bin?url'
import { LEN } from './poses'

const { Vector3: V, Matrix4, Quaternion } = THREE
const between = (x, low, high) => Math.min(high, Math.max(low, x))

let loading
export function loadBody() {
  loading ??= (async () => {
    const res = await fetch(file)
    if (!res.ok) throw new Error('body file missing')
    const data = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    const length = new DataView(data).getUint32(0, true)
    const head = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, length)))
    let at = 4 + length
    const take = (Type, count) => { const a = new Type(data, at, count); at += a.byteLength; return a }
    const n = head.count
    const part = { skinIndex: take(Uint8Array, n * 4), skinWeight: take(Uint8Array, n * 4), muscle: take(Uint8Array, n * 4), look: take(Uint8Array, n * 2) }
    const position = Float32Array.from(take(Int16Array, n * 3), (x) => x / head.scale)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(position, 3))
    g.setIndex(new THREE.BufferAttribute(take(Uint16Array, head.index), 1))
    g.computeVertexNormals()
    return { ...head, ...part, position, normal: g.attributes.normal.array, faces: g.index.array }
  })()
  loading.catch(() => { loading = undefined })
  return loading
}

// Turns a frame's length (y) and front (x) into a rotation.
const turn = (along, front) => {
  const y = along.clone().normalize(), x = front.clone().addScaledVector(y, -front.dot(y))
  if (x.lengthSq() < 1e-6) x.set(y.y, -y.x, 0)
  x.normalize()
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, x.clone().cross(y)))
}
const half = (a, b, t = 0.5) => a.clone().slerp(b, t)

// How far each finger joint curls, in degrees: [knuckle, middle, tip], and the thumb.
const HANDS = {
  grip: { finger: [62, 78, 42], thumb: [38, 26, 34] },
  fist: { finger: [66, 82, 48], thumb: [44, 34, 44] },
  rest: { finger: [16, 20, 12], thumb: [8, 6, 6] },
  cup: { finger: [18, 34, 26], thumb: [10, 6, 10] },
  spread: { finger: [2, 12, 10], thumb: [-4, 0, 0] },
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
  const root = new V(J.hipR.x, J.hipR.y, 0), stretch = LEN.torso / (J.shoulderR.y - J.hipR.y)
  const X = new V(1, 0, 0), Y = new V(0, 1, 0)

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
    const clav = J['shoulder' + s].clone().sub(J['clav' + s])
    rest[s] = {
      up: { q: turn(u, crease), dir: u.clone().normalize(), len: u.length() }, fore: { q: turn(f, foreFront), len: f.length() },
      hand: { q: turn(d, n) }, clav: { q: turn(clav, X), len: clav.length() },
      thigh: { q: turn(thigh, X), len: thigh.length() }, shin: { q: turn(shin, X), len: shin.length() }, foot: { q: turn(foot, Y) },
      ankle: J['ankle' + s].clone().setY(body.floor + 8),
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
    spine('spine05', 0.12, 0.8); spine('spine04', 0.28)
    spine('spine03', 0.44, 1, 0.992 + 0.016 * breath); spine('spine02', 0.64, 1, 0.985 + 0.032 * breath)
    const chest = spine('spine01', 0.88)
    const headQ = turn(p.head.up, p.head.front)
    const neckAt = J.neck.clone().applyMatrix4(bones.spine01.matrixWorld)
    const neck = set('neck', J.neck, neckAt, half(chest, headQ))
    set('head', J.head, J.head.clone().applyMatrix4(neck), headQ)

    for (const s of ['R', 'L']) {
      const a = p.arms[s], l = p.legs[s], r = rest[s]
      // Shoulder: the collarbone lifts, and the twist of the arm spreads out over the shoulder.
      const from = J['clav' + s].clone().applyMatrix4(bones.spine01.matrixWorld)
      const clavLine = a.shoulder.clone().sub(from)
      const clav = turn(clavLine, p.front).multiply(r.clav.q.clone().invert())
      set('clav' + s, J['clav' + s], from, clav, r.clav.q, clavLine.length() / r.clav.len)
      const u = a.elbow.clone().sub(a.shoulder), f = a.wrist.clone().sub(a.elbow)
      const uDir = u.clone().normalize(), fDir = f.clone().normalize()
      const swing = new Quaternion().setFromUnitVectors(r.up.dir.clone().applyQuaternion(torso), uDir).multiply(torso)
      const upper = turn(u, a.front).multiply(r.up.q.clone().invert())
      const upA = half(swing, upper), long = u.length() / r.up.len
      const flex = uDir.angleTo(fDir), bunch = 1 + 0.07 * between(flex / 2.4, 0, 1)
      set('sho' + s, J['shoulder' + s], a.shoulder, half(clav, upA, 0.45))
      set('upA' + s, J['shoulder' + s], a.shoulder, upA, r.up.q, long)
      set('upB' + s, J['shoulder' + s], a.shoulder, upper, r.up.q, long, bunch)
      const front = a.front.clone().addScaledVector(uDir, -a.front.dot(uDir)).normalize().applyQuaternion(new Quaternion().setFromUnitVectors(uDir, fDir))
      const fore = turn(f, front).multiply(r.fore.q.clone().invert()), hand = turn(a.handDir, a.face).multiply(r.hand.q.clone().invert())
      // The forearm twists along its length to bring the palm round.
      const turned = hand.clone().multiply(fore.clone().invert())
      const twist = 2 * Math.atan2(new V(turned.x, turned.y, turned.z).dot(fDir), turned.w)
      const angle = Math.atan2(Math.sin(twist), Math.cos(twist))
      const twisted = (k) => new Quaternion().setFromAxisAngle(fDir, angle * k).multiply(fore)
      const foreLong = f.length() / r.fore.len
      const foA = twisted(0.25)
      set('foA' + s, J['elbow' + s], a.elbow, foA, r.fore.q, foreLong)
      set('foB' + s, J['elbow' + s], a.elbow, twisted(0.75), r.fore.q, foreLong)
      set('elbow' + s, J['elbow' + s], a.elbow, half(upper, foA), r.up.q, 1, 1 + 0.16 * between((flex - 0.6) / 1.6, 0, 1), 1)
      const handM = set('hand' + s, J['wrist' + s], a.wrist, hand)
      for (let i = 1; i <= 5; i++) for (let k = 1; k <= 3; k++) bones[`f${i}${k}${s}`].matrixWorld.multiplyMatrices(handM, r[`f${i}${k}`])

      const t = l.knee.clone().sub(l.hip), c = l.ankle.clone().sub(l.knee), tDir = t.clone().normalize(), cDir = c.clone().normalize()
      const thigh = turn(t, l.front).multiply(r.thigh.q.clone().invert())
      const kneeFront = l.front.clone().addScaledVector(tDir, -l.front.dot(tDir)).normalize().applyQuaternion(new Quaternion().setFromUnitVectors(tDir, cDir))
      const shin = turn(c, kneeFront).multiply(r.shin.q.clone().invert())
      set('hip' + s, J['hip' + s], l.hip, half(pelvis, thigh))
      set('thigh' + s, J['hip' + s], l.hip, thigh, r.thigh.q, t.length() / r.thigh.len)
      set('knee' + s, J['knee' + s], l.knee, half(thigh, shin), r.thigh.q, 1, 1 + 0.2 * between(tDir.angleTo(cDir) / 2.2, 0, 1), 1)
      set('shin' + s, J['knee' + s], l.knee, shin, r.shin.q, c.length() / r.shin.len)

      // The top of the foot faces the shin, but a foot flat on the floor stays level.
      const toe = l.toe.clone().normalize(), level = Math.abs(toe.y) < 0.01 && Math.abs(toe.x) > 0.5
      const top = level ? Y.clone() : cDir.clone().negate()
      const foot = turn(toe, top).multiply(r.foot.q.clone().invert())
      const footM = set('foot' + s, r.ankle, l.ankle, foot)
      set('ankle' + s, r.ankle, l.ankle, half(shin, foot))
      const toes = l.toes === l.toe ? foot : turn(l.toes, Y).multiply(r.foot.q.clone().invert())
      set('toe' + s, J['toe' + s], J['toe' + s].clone().applyMatrix4(footM), toes)
    }
  }
  return { skeleton, bones, joints: J, pose }
}
