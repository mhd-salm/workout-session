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
      const crease = facing(uDir, fDir, a.front, 1)
      const swing = new Quaternion().setFromUnitVectors(r.up.dir.clone().applyQuaternion(torso), uDir).multiply(torso)
      const upper = turn(u, crease).multiply(r.up.q.clone().invert())
      // The shoulder cap turns less than the arm below it.
      const over = upper.clone().multiply(swing.clone().invert())
      const spin = 2 * Math.atan2(new V(over.x, over.y, over.z).dot(uDir), over.w)
      const upA = new Quaternion().setFromAxisAngle(uDir, -0.7 * Math.sin(spin)).multiply(upper), long = u.length() / r.up.len
      const flex = uDir.angleTo(fDir), bunch = 1 + 0.07 * between(flex / 2.4, 0, 1)
      set('sho' + s, J['shoulder' + s], a.shoulder, half(clav, upA, 0.45))
      set('upA' + s, J['shoulder' + s], a.shoulder, upA, r.up.q, long)
      set('upB' + s, J['shoulder' + s], a.shoulder, upper, r.up.q, long, bunch)
      const front = crease.clone().applyQuaternion(new Quaternion().setFromUnitVectors(uDir, fDir))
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
      const kneecap = facing(tDir, cDir, l.front, -1)
      const thigh = turn(t, kneecap).multiply(r.thigh.q.clone().invert())
      const kneeFront = kneecap.clone().applyQuaternion(new Quaternion().setFromUnitVectors(tDir, cDir))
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

// Bending skin with bones alone pinches shoulders, elbows and knees. For chosen moments of a
// movement this works out where the skin should be instead: smooth the bent body, then put the
// detail of the resting body back on top. The results are offsets to blend in while drawing.
let shared
function prepare(body) {
  if (shared) return shared
  const n = body.count, { faces } = body
  // Every edge as one number, sorted, so neighbours sit together. An edge with one face is a rim.
  const keys = new Float64Array(faces.length * 2)
  for (let i = 0; i < faces.length; i += 3) for (let k = 0; k < 3; k++) {
    const a = faces[i + k], b = faces[i + ((k + 1) % 3)]
    keys[(i + k) * 2] = a * n + b; keys[(i + k) * 2 + 1] = b * n + a
  }
  keys.sort()
  const all = new Uint32Array(n + 1), other = [], ring = new Uint8Array(n).fill(9)
  let v = 0
  for (let i = 0; i < keys.length; i++) {
    if (i && keys[i] === keys[i - 1]) continue
    const a = Math.floor(keys[i] / n)
    while (v <= a) all[v++] = other.length
    other.push(keys[i] - a * n)
    if (keys[i + 1] !== keys[i]) ring[a] = 0
  }
  while (v <= n) all[v++] = other.length
  for (let step = 1; step < 6; step++) for (let i = 0; i < n; i++) if (ring[i] === 9) for (let k = all[i]; k < all[i + 1]; k++) if (ring[other[k]] === step - 1) { ring[i] = step; break }
  const amount = new Float32Array(n), fixed = body.bones.map((b) => /^(hand|f\d|head|foot|toe|ankle)/.test(b))
  // Only skin shared between bones can pinch, plus a margin around it.
  let bends = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    const w = body.skinWeight, k = i * 4
    if (Math.max(w[k], w[k + 1], w[k + 2], w[k + 3]) < 246) bends[i] = 1
  }
  for (let step = 0; step < 4; step++) { const wider = bends.slice(); for (let i = 0; i < n; i++) if (bends[i]) for (let k = all[i]; k < all[i + 1]; k++) wider[other[k]] = 1; bends = wider }
  const calm = body.bones.map((b) => /^(pelvis|spine0[345])/.test(b))
  for (let i = 0; i < n; i++) {
    if (body.look[i * 2] || !bends[i]) continue
    let still = 0, core = 0
    for (let k = 0; k < 4; k++) { const w = body.skinWeight[i * 4 + k] / 255, b = body.skinIndex[i * 4 + k]; if (fixed[b]) still += w; if (calm[b]) core += w }
    amount[i] = (1 - between(still * 1.6, 0, 1)) * Math.min(1, ring[i] / 6) * between((1 - core) * 8, 0, 1)
  }
  const list = [], first = new Uint32Array(n + 1), links = []
  for (let i = 0; i < n; i++) { first[i] = links.length; if (amount[i] > 0) { list.push(i); for (let k = all[i]; k < all[i + 1]; k++) links.push(other[k]) } }
  first[n] = links.length
  const used = new Uint8Array(n)
  for (const i of list) used[i] = 1
  const around = []
  for (let i = 0; i < faces.length; i += 3) if (used[faces[i]] || used[faces[i + 1]] || used[faces[i + 2]]) around.push(faces[i], faces[i + 1], faces[i + 2])
  shared = { amount, list: Uint32Array.from(list), first, links: Uint32Array.from(links), around: Uint32Array.from(around) }
  shared.rest = detail(shared, body.position, smoothed(shared, body.position))
  return shared
}
function smoothed({ list, first, links }, from) {
  const p = Float32Array.from(from), q = new Float32Array(list.length * 3)
  for (let times = 0; times < 20; times++) {
    for (let a = 0; a < list.length; a++) {
      const i = list[a], start = first[i], end = first[i + 1]
      let x = 0, y = 0, z = 0
      for (let k = start; k < end; k++) { const j = links[k] * 3; x += p[j]; y += p[j + 1]; z += p[j + 2] }
      const w = 0.8 / (end - start)
      q[a * 3] = 0.2 * p[i * 3] + w * x; q[a * 3 + 1] = 0.2 * p[i * 3 + 1] + w * y; q[a * 3 + 2] = 0.2 * p[i * 3 + 2] + w * z
    }
    for (let a = 0; a < list.length; a++) { const i = list[a] * 3; p[i] = q[a * 3]; p[i + 1] = q[a * 3 + 1]; p[i + 2] = q[a * 3 + 2] }
  }
  return p
}
// Axes that ride on the smoothed surface: its normal and one edge.
function axes({ list, first, links, around }, p) {
  const n = new Float32Array(p.length), out = new Float32Array(list.length * 9)
  for (let k = 0; k < around.length; k += 3) {
    const a = around[k] * 3, b = around[k + 1] * 3, c = around[k + 2] * 3
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
    n[a] += x; n[a + 1] += y; n[a + 2] += z; n[b] += x; n[b + 1] += y; n[b + 2] += z; n[c] += x; n[c + 1] += y; n[c + 2] += z
  }
  for (let a = 0; a < list.length; a++) {
    const i = list[a] * 3, j = links[first[list[a]]] * 3
    let l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1
    const nx = n[i] / l, ny = n[i + 1] / l, nz = n[i + 2] / l
    let tx = p[j] - p[i], ty = p[j + 1] - p[i + 1], tz = p[j + 2] - p[i + 2]
    const d = tx * nx + ty * ny + tz * nz
    tx -= d * nx; ty -= d * ny; tz -= d * nz; l = Math.hypot(tx, ty, tz) || 1
    tx /= l; ty /= l; tz /= l
    const o = a * 9
    out[o] = nx; out[o + 1] = ny; out[o + 2] = nz; out[o + 3] = tx; out[o + 4] = ty; out[o + 5] = tz
    out[o + 6] = ny * tz - nz * ty; out[o + 7] = nz * tx - nx * tz; out[o + 8] = nx * ty - ny * tx
  }
  return out
}
function detail(s, p, smooth) {
  const f = axes(s, smooth), out = new Float32Array(s.list.length * 3)
  for (let a = 0; a < s.list.length; a++) for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) out[a * 3 + k] += (p[s.list[a] * 3 + c] - smooth[s.list[a] * 3 + c]) * f[a * 9 + k * 3 + c]
  return out
}
export function skinAt(body, bones, offsets) {
  const n = body.count, out = new Float32Array(n * 3), mats = new Float32Array(n * 9), M = body.bones.map((b) => bones[b].matrixWorld.elements)
  for (let i = 0; i < n; i++) {
    const x = body.position[i * 3] + (offsets?.[i * 3] ?? 0), y = body.position[i * 3 + 1] + (offsets?.[i * 3 + 1] ?? 0), z = body.position[i * 3 + 2] + (offsets?.[i * 3 + 2] ?? 0)
    for (let k = 0; k < 4; k++) {
      const w = body.skinWeight[i * 4 + k] / 255
      if (!w) continue
      const m = M[body.skinIndex[i * 4 + k]]
      for (let r = 0; r < 3; r++) {
        out[i * 3 + r] += w * (m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r])
        for (let c = 0; c < 3; c++) mats[i * 9 + r * 3 + c] += w * m[c * 4 + r]
      }
    }
  }
  return { out, mats }
}
export function correction(body, bones) {
  const s = prepare(body), { out, mats } = skinAt(body, bones), smooth = smoothed(s, out), f = axes(s, smooth)
  const n = body.count, position = new Float32Array(n * 3), normal = new Float32Array(n * 3)
  const d = [0, 0, 0]
  for (let a = 0; a < s.list.length; a++) {
    const i = s.list[a]
    for (let c = 0; c < 3; c++) {
      d[c] = smooth[i * 3 + c] - out[i * 3 + c]
      for (let k = 0; k < 3; k++) d[c] += s.rest[a * 3 + k] * f[a * 9 + k * 3 + c]
    }
    // Back through the bones, because the offset is added before they bend the body.
    const o = i * 9, m0 = mats[o], m1 = mats[o + 1], m2 = mats[o + 2], m3 = mats[o + 3], m4 = mats[o + 4], m5 = mats[o + 5], m6 = mats[o + 6], m7 = mats[o + 7], m8 = mats[o + 8]
    const c0 = m4 * m8 - m5 * m7, c1 = m5 * m6 - m3 * m8, c2 = m3 * m7 - m4 * m6, det = m0 * c0 + m1 * c1 + m2 * c2
    const w = s.amount[i] / Math.max(det, 0.12)
    const x = w * (c0 * d[0] + (m2 * m7 - m1 * m8) * d[1] + (m1 * m5 - m2 * m4) * d[2])
    const y = w * (c1 * d[0] + (m0 * m8 - m2 * m6) * d[1] + (m2 * m3 - m0 * m5) * d[2])
    const z = w * (c2 * d[0] + (m1 * m6 - m0 * m7) * d[1] + (m0 * m4 - m1 * m3) * d[2])
    const l = Math.hypot(x, y, z), cap = l > 7 ? 7 / l : 1
    position[i * 3] = x * cap; position[i * 3 + 1] = y * cap; position[i * 3 + 2] = z * cap
    for (let c = 0; c < 3; c++) out[i * 3 + c] += d[c] * s.amount[i] * cap
  }
  // The light has to follow the bent surface too, so work out which way it really faces.
  const real = new Float32Array(n * 3), { faces } = body
  for (let k = 0; k < faces.length; k += 3) {
    const a = faces[k] * 3, b = faces[k + 1] * 3, c = faces[k + 2] * 3
    const ux = out[b] - out[a], uy = out[b + 1] - out[a + 1], uz = out[b + 2] - out[a + 2], vx = out[c] - out[a], vy = out[c + 1] - out[a + 1], vz = out[c + 2] - out[a + 2]
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
    real[a] += x; real[a + 1] += y; real[a + 2] += z; real[b] += x; real[b + 1] += y; real[b + 2] += z; real[c] += x; real[c + 1] += y; real[c + 2] += z
  }
  for (let i = 0; i < n; i++) {
    const q = i * 3, o = i * 9, m0 = mats[o], m1 = mats[o + 1], m2 = mats[o + 2], m3 = mats[o + 3], m4 = mats[o + 4], m5 = mats[o + 5], m6 = mats[o + 6], m7 = mats[o + 7], m8 = mats[o + 8], x = real[q], y = real[q + 1], z = real[q + 2]
    const c0 = m4 * m8 - m5 * m7, c1 = m5 * m6 - m3 * m8, c2 = m3 * m7 - m4 * m6, sign = m0 * c0 + m1 * c1 + m2 * c2 < 0 ? -1 : 1
    const X = c0 * x + (m2 * m7 - m1 * m8) * y + (m1 * m5 - m2 * m4) * z, Y = c1 * x + (m0 * m8 - m2 * m6) * y + (m2 * m3 - m0 * m5) * z, Z = c2 * x + (m1 * m6 - m0 * m7) * y + (m0 * m4 - m1 * m3) * z
    const l = sign / (Math.hypot(X, Y, Z) || 1)
    normal[q] = X * l - body.normal[q]; normal[q + 1] = Y * l - body.normal[q + 1]; normal[q + 2] = Z * l - body.normal[q + 2]
  }
  return { position, normal }
}
