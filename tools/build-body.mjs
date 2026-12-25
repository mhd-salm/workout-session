// Builds src/body.bin, the 3D person used by figure.js, from the human-muscle-rig release (CC BY 4.0).
//   node tools/build-body.mjs <folder with human-muscle-rig.glb, .lite.glb and .json> [seen.json]
// Files are from github.com/robin38n/human-muscle-rig (release 1.1.1), see src/body-licence.txt.
// seen.json lists the triangles that can ever be seen, so the deep ones can be left out.
// Axes match poses.js: x forwards, y up, z to the person's right. Units are centimetres.
import fs from 'node:fs'
import { gzipSync } from 'node:zlib'

const dir = process.argv[2] + '/', seen = process.argv[3] && new Set(JSON.parse(fs.readFileSync(process.argv[3])))
const meta = JSON.parse(fs.readFileSync(dir + 'human-muscle-rig.json'))
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const turn = ([x, y, z]) => [z * 100, y * 100, -x * 100]

// ---- Muscles: each structure of the model joins one of the app's muscle groups
const NAMES = ['none', 'chest', 'abs', 'obliques', 'back', 'traps', 'lowerBack', 'rearShoulders', 'glutes', 'shoulders', 'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'innerThighs', 'calves', 'shins']
const GROUP = { chest: 'chest', abs: 'abs', obliques: 'obliques', lats: 'back', upper_back: 'back', traps: 'traps', lower_back: 'lowerBack', glutes: 'glutes', biceps: 'biceps', triceps: 'triceps', forearm_flexors: 'forearms', forearm_extensors: 'forearms', quads: 'quads', hamstrings: 'hamstrings', adductors: 'innerThighs', calves: 'calves', shins: 'shins', rotator_cuff: 'rearShoulders' }
const EXACT = { deltoid_anterior: 'shoulders', deltoid_lateral: 'shoulders', deltoid_posterior: 'rearShoulders', thoracolumbar_fascia: 'lowerBack' }
const cells = new Map()
for (const s of meta.structures) cells.set(s.cell, { ...s, muscle: EXACT[s.base] ?? GROUP[s.group] ?? 'none' })
for (const p of meta.patches) cells.set(p.cell, meta.structures.map((s) => cells.get(s.cell)).find((s) => s.id === p.covering))

// ---- Skeleton: short names, with the twist of the forearm spread along its length
const FINGERS = { thumb: 1, index: 2, middle: 3, ring: 4, little: 5 }
const short = (n) => {
  const m = n.match(/^(.*?)(?:_([rl]))?$/), base = m[1], s = (m[2] ?? '').toUpperCase()
  if (base === 'root') return 'pelvis'
  const spine = base.match(/^(spine|neck)_0(\d)$/), finger = base.match(/^(thumb|index|middle|ring|little)_0(\d)$/)
  if (spine) return spine[1] + spine[2]
  if (finger) return `f${FINGERS[finger[1]]}${finger[2]}${s}`
  return ({ clavicle: 'clav', scapula: 'scap', upper_arm: 'arm', upper_arm_ease1: 'armA', upper_arm_ease2: 'armB', forearm: 'fore', forearm_ease1: 'elbow', radius: 'fore', radius_ease1: 'fore', radius_ease2: 'fore', thigh_ease1: 'thighA', thigh_ease2: 'thighB', shin_ease1: 'knee', toes: 'toe' }[base] ?? base) + s
}
const place = Object.fromEntries(meta.joints.map((j) => [j.name, turn(j.position)]))
const at = {}
for (const [s, q] of [['R', 'r'], ['L', 'l']]) {
  for (const [name, joint] of Object.entries({ clav: 'clavicle', scap: 'scapula', shoulder: 'upper_arm', elbow: 'forearm', wrist: 'hand', hip: 'thigh', knee: 'shin', ankle: 'foot', toe: 'toes' })) at[name + s] = place[`${joint}_${q}`]
  for (const [f, i] of Object.entries(FINGERS)) for (let k = 1; k <= 3; k++) at[`f${i}${k}${s}`] = place[`${f}_0${k}_${q}`]
}
const meet = turn(meta.drivers.follow[0].point)
at.meetR = meet; at.meetL = [meet[0], meet[1], -meet[2]]
for (let k = 1; k <= 5; k++) at['spine' + k] = place['spine_0' + k]
at.neck1 = place.neck_01; at.neck2 = place.neck_02; at.head = place.head

// ---- Shape
function load(file, keep) {
  const b = fs.readFileSync(dir + file), l = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + l)), bin = b.subarray(28 + l)
  const accessor = (i) => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView], size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type]
    const [bytes, get] = { 5121: [1, 'readUInt8'], 5123: [2, 'readUInt16LE'], 5125: [4, 'readUInt32LE'], 5126: [4, 'readFloatLE'] }[a.componentType]
    const start = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), stride = v.byteStride ?? bytes * size
    return Array.from({ length: a.count }, (_, n) => Array.from({ length: size }, (_, k) => bin[get](start + n * stride + k * bytes)))
  }
  const joints = j.skins[0].joints.map((n) => short(j.nodes[n].name)), out = []
  for (const mesh of j.meshes) for (const p of mesh.primitives) {
    const [pos, normal, uv, ji, jw] = ['POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0'].map((k) => accessor(p.attributes[k])), index = accessor(p.indices).flat()
    const verts = pos.map((v, i) => {
      const w = {}
      jw[i].forEach((x, k) => { if (x > 0) { const n = joints[ji[i][k]]; w[n] = (w[n] ?? 0) + x } })
      return { p: turn(v), n: turn(normal[i]).map((x) => x / 100), w, shade: uv[i][1], cell: Math.floor(uv[i][0] * meta.palette.cells) }
    })
    for (let i = 0; i < index.length; i += 3) { const t = [0, 1, 2].map((k) => verts[index[i + k]]); if (keep(t, cells.get(t[0].cell))) out.push(t) }
  }
  return out
}
const share = (v, test) => Object.entries(v.w).reduce((s, [k, x]) => s + (test.test(k) ? x : 0), 0)
const END = /^(hand|f\d\d|foot|toe)/
let tris = [
  ...load('human-muscle-rig.glb', (t, s) => s && !['hand', 'foot', 'hand_muscles', 'foot_muscles'].includes(s.group) && !/retinaculum|plantar/.test(s.base) && !t.every((v) => share(v, END) > 0.75)),
  ...load('human-muscle-rig.lite.glb', (t) => t[0].cell >= 485 && t[0].cell <= 488),
]
if (seen) tris = tris.filter((_, i) => seen.has(i))
const verts = [...new Set(tris.flat())]

// Fingertips, for the line of the last joint.
for (const s of ['R', 'L']) for (let f = 1; f <= 5; f++) {
  const from = at[`f${f}3${s}`], line = from.map((x, k) => x - at[`f${f}2${s}`][k])
  let best = -1
  for (const v of verts) if ((v.w[`f${f}3${s}`] ?? 0) > 0.6) { const d = v.p.reduce((a, x, k) => a + (x - from[k]) * line[k], 0); if (d > best) { best = d; at[`f${f}4${s}`] = v.p.slice() } }
}

// A stronger build: limbs, neck and fingers are thicker around their bones, less so at the joints.
const thicker = (v, a, b, amount, how) => {
  const line = b.map((x, k) => x - a[k]), l2 = line.reduce((q, x) => q + x * x, 0), h = v.p.reduce((q, x, k) => q + (x - a[k]) * line[k], 0) / l2
  return v.p.map((x, k) => (x - a[k] - line[k] * h) * amount * how(h))
}
const belly = (h) => 0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, Math.max(0, h)))
const grown = new Map()
for (const v of verts) {
  const add = [0, 0, 0], push = (w, d) => d.forEach((x, k) => { add[k] += w * x })
  for (const s of ['R', 'L']) {
    const of = (test) => Object.entries(v.w).reduce((q, [k, x]) => q + (k.endsWith(s) && test.test(k) ? x : 0), 0)
    const arm = of(/^(arm|armB)[RL]$/), fore = of(/^(fore|elbow)[RL]$/), thigh = of(/^(thigh|thighB)[RL]$/), shin = of(/^(shin|knee)[RL]$/)
    if (arm) push(arm, thicker(v, at['shoulder' + s], at['elbow' + s], 0.24, belly))
    if (fore) push(fore, thicker(v, at['elbow' + s], at['wrist' + s], 0.2, belly))
    if (thigh) push(thigh, thicker(v, at['hip' + s], at['knee' + s], 0.12, belly))
    if (shin) push(shin, thicker(v, at['knee' + s], at['ankle' + s], 0.14, belly))
    for (let f = 1; f <= 5; f++) for (let k = 1; k <= 3; k++) { const w = v.w[`f${f}${k}${s}`]; if (w) push(w, thicker(v, at[`f${f}${k}${s}`], at[`f${f}${k + 1}${s}`], 0.28, () => 1)) }
  }
  const neck = (v.w.neck1 ?? 0) + (v.w.neck2 ?? 0)
  if (neck) push(neck, thicker(v, at.neck1, at.head, 0.14, () => 1))
  grown.set(v, add)
}
for (const [v, add] of grown) v.p = v.p.map((x, k) => x + add[k])

// The forearm's own twist, a third at a time from elbow to wrist.
for (const v of verts) for (const s of ['R', 'L']) {
  const w = v.w['fore' + s]
  if (!w) continue
  const a = at['elbow' + s], line = at['wrist' + s].map((x, k) => x - a[k]), h = v.p.reduce((q, x, k) => q + (x - a[k]) * line[k], 0) / line.reduce((q, x) => q + x * x, 0)
  const t = Math.min(2.999, 3 * Math.min(1, Math.max(0, (h - 0.08) / 0.84))), k = Math.floor(t), name = (n) => (n ? 'twist' + n : 'fore') + s
  delete v.w['fore' + s]
  v.w[name(k)] = w * (1 - t + k); v.w[name(k + 1)] = w * (t - k)
}

// Broader shoulders and hips, to the widths poses.js uses. Limbs move out whole, the trunk widens.
const SHOULDER = 18, HIP = 10, widenTop = SHOULDER / at.shoulderR[2], widenHip = HIP / at.hipR[2]
const trunk = (p) => p[2] * ((widenHip + (widenTop - widenHip) * smooth(at.hipR[1] + 5, at.shoulderR[1] - 8, p[1])) * (1 - smooth(133, 142, p[1])) + smooth(133, 142, p[1]))
const out = { arm: SHOULDER - at.shoulderR[2], leg: HIP - at.hipR[2] }
const kind = (b) => (/^(arm|elbow|fore|twist|hand|f\d)/.test(b) ? 'arm' : /^(thigh|knee|shin|foot|toe)/.test(b) ? 'leg' : '')
const wide = (p, w) => {
  let z = 0
  for (const [b, x] of Object.entries(w)) { const k = kind(b); z += x * (k ? p[2] + (b.endsWith('L') ? -1 : 1) * out[k] : trunk(p)) }
  return [p[0], p[1], z]
}
for (const v of verts) { const total = Object.values(v.w).reduce((a, x) => a + x, 0); for (const k in v.w) v.w[k] /= total; v.p = wide(v.p, v.w) }
const owner = { shoulder: 'arm', elbow: 'arm', wrist: 'arm', hip: 'thigh', knee: 'thigh', ankle: 'thigh', toe: 'thigh' }
for (const n in at) { const s = n.at(-1), base = n.slice(0, -1); at[n] = wide(at[n], { [/^f\d\d/.test(n) ? 'arm' + s : owner[base] ? owner[base] + s : 'spine3']: 1 }) }

const FLOOR = Math.min(...verts.map((v) => v.p[1]))

// ---- Write the file
const bones = ['pelvis', 'spine1', 'spine2', 'spine3', 'spine4', 'spine5', 'neck1', 'neck2', 'head']
for (const s of ['R', 'L']) bones.push(...['clav', 'scap', 'arm', 'armA', 'armB', 'elbow', 'fore', 'twist1', 'twist2', 'twist3', 'hand', 'thigh', 'thighA', 'thighB', 'knee', 'shin', 'foot', 'toe'].map((b) => b + s), ...[1, 2, 3, 4, 5].flatMap((f) => [1, 2, 3].map((k) => `f${f}${k}${s}`)))
const n = verts.length, scale = 150, order = new Map(verts.map((v, i) => [v, i])), Index = n > 65535 ? Uint32Array : Uint16Array
const pos = new Int16Array(n * 3), normal = new Int8Array(n * 4), skinIndex = new Uint8Array(n * 4), skinWeight = new Uint8Array(n * 4), look = new Uint8Array(n * 4)
const PART = { muscles: 0, bones: 1, connective: 2, shell: 3 }
verts.forEach((v, i) => {
  v.p.forEach((x, k) => { pos[i * 3 + k] = Math.round(x * scale); normal[i * 4 + k] = Math.round(v.n[k] * 127) })
  const top = Object.entries(v.w).filter(([, x]) => x > 0).sort((a, b) => b[1] - a[1]).slice(0, 4), total = top.reduce((s, [, x]) => s + x, 0)
  let left = 255
  top.forEach(([b, x], k) => { const id = bones.indexOf(b); if (id < 0) throw Error(b); skinIndex[i * 4 + k] = id; const q = Math.min(left, Math.round((x / total) * 255)); skinWeight[i * 4 + k] = q; left -= q })
  skinWeight[i * 4] += left
  const s = cells.get(v.cell)
  look[i * 4] = NAMES.indexOf(s.muscle); look[i * 4 + 1] = PART[s.layer]; look[i * 4 + 2] = Math.round(v.shade * 255)
})
const index = new Index(tris.flat().map((v) => order.get(v)))
let header = JSON.stringify({ count: n, index: index.length, wide: Index === Uint32Array, scale, bones, muscles: NAMES, joints: Object.fromEntries(Object.entries(at).map(([k, v]) => [k, v.map((x) => +x.toFixed(2))])), floor: +FLOOR.toFixed(2) })
header += ' '.repeat((4 - (Buffer.byteLength(header) % 4)) % 4)
const size = Buffer.alloc(4); size.writeUInt32LE(header.length)
const bytes = (a) => Buffer.from(a.buffer)
const file = gzipSync(Buffer.concat([size, Buffer.from(header), bytes(skinIndex), bytes(skinWeight), bytes(normal), bytes(look), bytes(index), bytes(pos)]), { level: 9 })
fs.writeFileSync('src/body.bin', file)
console.log({ vertices: n, triangles: tris.length, kb: Math.round(file.length / 1024), floor: FLOOR, muscles: NAMES.map((m, k) => m + ':' + verts.filter((_, i) => look[i * 4] === k).length).join(' ') })
console.log(Object.entries(at).filter(([k]) => /R$/.test(k) && !/^f/.test(k)).map(([k, v]) => k + ' ' + v.map((x) => x.toFixed(1))).join(' | '))
