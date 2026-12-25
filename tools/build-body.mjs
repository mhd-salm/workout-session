// Builds src/body.bin, the 3D person used by figure.js, from MakeHuman's CC0 assets.
//   node tools/build-body.mjs <folder with base.obj, weights.json, skeleton.json, male.target, muscle.target>
// Files are from github.com/makehumancommunity/makehuman (makehuman/data), see src/body-licence.txt.
// Axes match poses.js: x forwards, y up, z to the person's right. Units are centimetres.
import fs from 'node:fs'
import { gzipSync } from 'node:zlib'

const dir = process.argv[2] + '/'
const read = (f) => fs.readFileSync(dir + f, 'utf8').split('\n')
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const band = (a, b, x, s) => smooth(a - s, a + s, x) * (1 - smooth(b - s, b + s, x))
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const addTo = (a, b, k) => a.map((v, i) => v + b[i] * k), unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l) }
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const perp = (v, axis) => unit(addTo(v, axis, -dot(v, axis)))

// ---- Shape
const raw = [], groups = {}
let group = ''
for (const l of read('base.obj')) {
  const p = l.trim().split(/\s+/)
  if (p[0] === 'v') raw.push(p.slice(1, 4).map(Number))
  else if (p[0] === 'g') group = p[1]
  else if (p[0] === 'f') (groups[group] ??= []).push(p.slice(1).map((s) => parseInt(s) - 1))
}
for (const f of ['male.target', 'muscle.target']) for (const l of read(f)) {
  if (!l || l[0] === '#') continue
  const [i, ...d] = l.trim().split(/\s+/).map(Number)
  raw[i] = addTo(raw[i], d, 1)
}
let P = raw.map(([x, y, z]) => [z * 10, y * 10, -x * 10])
const skeleton = JSON.parse(fs.readFileSync(dir + 'skeleton.json')), weightFile = JSON.parse(fs.readFileSync(dir + 'weights.json')).weights
const joint = (n) => { const a = skeleton.joints[n]; return [0, 1, 2].map((k) => a.reduce((s, i) => s + P[i][k], 0) / a.length) }

// ---- Skeleton: MakeHuman's 163 bones folded into the ones the poses move.
const target = (n) => {
  const m = n.match(/^(.*)\.([LR])$/), base = m?.[1] ?? n, s = m?.[2] ?? ''
  if (base === 'root' || base === 'pelvis') return 'pelvis'
  if (/^spine0/.test(base)) return base
  if (base === 'breast') return 'spine02'
  if (/^neck/.test(base)) return 'neck'
  if (base === 'clavicle') return 'clav' + s
  if (base === 'shoulder01') return 'sho' + s
  const direct = { upperarm01: 'upA', upperarm02: 'upB', lowerarm01: 'foA', lowerarm02: 'foB', wrist: 'hand', upperleg01: 'hip', upperleg02: 'thigh', lowerleg01: 'shin', lowerleg02: 'shin', foot: 'foot' }[base]
  if (direct) return direct + s
  if (/^metacarpal/.test(base)) return 'hand' + s
  const f = base.match(/^finger(\d)-(\d)$/)
  if (f) return `f${f[1]}${f[2]}${s}`
  if (/^toe/.test(base)) return 'toe' + s
  return 'head'
}
const W = P.map(() => ({}))
for (const [bone, list] of Object.entries(weightFile)) for (const [i, w] of list) W[i][target(bone)] = (W[i][target(bone)] ?? 0) + w

const at = {}
for (const s of ['R', 'L']) {
  Object.assign(at, {
    ['clav' + s]: joint(`clavicle.${s}____head`), ['shoulder' + s]: joint(`upperarm01.${s}____head`), ['elbow' + s]: joint(`lowerarm01.${s}____head`), ['wrist' + s]: joint(`wrist.${s}____head`),
    ['hip' + s]: joint(`upperleg01.${s}____head`), ['knee' + s]: joint(`lowerleg01.${s}____head`), ['ankle' + s]: joint(`foot.${s}____head`), ['toe' + s]: joint(`toe2-1.${s}____head`), ['eye' + s]: joint(`eye.${s}____head`),
  })
  for (let f = 1; f <= 5; f++) for (let k = 1; k <= 3; k++) at[`f${f}${k}${s}`] = joint(`finger${f}-${k}.${s}____head`)
  for (let f = 1; f <= 5; f++) at[`f${f}4${s}`] = joint(`finger${f}-3.${s}____tail`)
}
at.neck = joint('neck01____head'); at.head = joint('head____head')

// ---- Mesh pieces: 0 skin, 1 shorts, 2 shoes
const fan = (faces) => faces.flatMap((f) => (f.length === 4 ? [[f[0], f[1], f[2]], [f[0], f[2], f[3]]] : [f]))
function normals(pos, tris) {
  const n = pos.map(() => [0, 0, 0])
  for (const [a, b, c] of tris) { const x = cross(sub(pos[b], pos[a]), sub(pos[c], pos[a])); for (const i of [a, b, c]) n[i] = addTo(n[i], x, 1) }
  return n.map(unit)
}
const neighbours = (count, tris) => { const s = Array.from({ length: count }, () => new Set()); for (const [a, b, c] of tris) { s[a].add(b).add(c); s[b].add(a).add(c); s[c].add(a).add(b) } return s }
const blur = (vals, near, times) => { for (let k = 0; k < times; k++) vals = vals.map((v, i) => { if (!near[i].size) return v; const m = v.map(() => 0); for (const j of near[i]) vals[j].forEach((x, q) => { m[q] += x }); return v.map((x, q) => 0.5 * x + 0.5 * m[q] / near[i].size) }); return vals }

let bodyTris = fan(groups.body)
// Extra detail where the muscles are: split those triangles in four, keeping the surface round.
{
  const N = normals(P, bodyTris), mids = new Map()
  const plain = W.map((w) => Object.entries(w).reduce((s, [k, v]) => s + (/^(f\d|hand|foot|toe|head|neck)/.test(k) ? v : 0), 0) < 0.3)
  const middle = (a, b) => {
    if (!plain[a] || !plain[b]) return -1
    const key = Math.min(a, b) + ',' + Math.max(a, b)
    if (!mids.has(key)) {
      const m = P[a].map((v, k) => (v + P[b][k]) / 2), w = {}
      let p = m
      for (const q of [a, b]) { p = addTo(p, N[q], -0.3 * dot(sub(m, P[q]), N[q])); for (const k in W[q]) w[k] = (w[k] ?? 0) + W[q][k] / 2 }
      mids.set(key, P.length); P.push(p); W.push(w)
    }
    return mids.get(key)
  }
  bodyTris = bodyTris.flatMap(([a, b, c]) => {
    const x = middle(a, b), y = middle(b, c), z = middle(c, a), n = (x >= 0) + (y >= 0) + (z >= 0)
    if (!n) return [[a, b, c]]
    if (n === 3) return [[a, x, z], [x, b, y], [z, y, c], [x, y, z]]
    return x >= 0 ? [[a, x, c], [x, b, c]] : y >= 0 ? [[a, b, y], [a, y, c]] : [[a, b, z], [z, b, c]]
  })
}
const inBody = [...new Set(bodyTris.flat())]
const near = neighbours(P.length, bodyTris)
// Sharpen the muscle relief. The face, hands and feet stay as they are.
const flatP = blur(P, near, 26)
P = P.map((p, i) => {
  const w = W[i], keep = (w.head ?? 0) + (w.neck ?? 0) + Object.entries(w).reduce((s, [k, v]) => s + (/^(f\d|hand|foot|toe)/.test(k) ? v : 0), 0)
  return addTo(p, sub(p, flatP[i]), 1.1 * (1 - smooth(0, 0.6, keep)))
})
let N = normals(P, bodyTris)
const cavityOf = () => blur(P.map((p, i) => {
  if (!near[i].size) return [0]
  let m = [0, 0, 0], e = 0
  for (const j of near[i]) { m = addTo(m, P[j], 1 / near[i].size); e += Math.hypot(...sub(P[j], p)) / near[i].size }
  return [dot(N[i], sub(m, p)) / (e || 1)]
}), near, 2).map(([v]) => v)

// ---- Muscles, found from where each spot sits around its bone
const NAMES = ['none', 'chest', 'abs', 'obliques', 'back', 'traps', 'lowerBack', 'rearShoulders', 'glutes', 'shoulders', 'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'innerThighs', 'calves', 'shins']
const HIPY = at.hipR[1], UP = (at.shoulderR[1] - HIPY) / 49
const sum = (w, ...ks) => ks.reduce((s, k) => s + (w[k] ?? 0) + (w[k + 'R'] ?? 0) + (w[k + 'L'] ?? 0), 0)
const torsoW = (w) => sum(w, 'pelvis', 'spine01', 'spine02', 'spine03', 'spine04', 'spine05', 'clav', 'sho', 'hip')
const widths = []
for (const i of inBody) if (torsoW(W[i]) > 0.8) { const b = Math.round((P[i][1] - HIPY) / UP / 2); widths[b + 20] = Math.max(widths[b + 20] ?? 0, Math.abs(P[i][2])) }
function around(p, a, b, front, length) {
  const y = unit(sub(b, a)), x = perp(front, y), z = cross(x, y), r = sub(p, a), h = dot(r, y), out = addTo(r, y, -h), l = Math.hypot(...out) || 1
  return [h * length / Math.hypot(...sub(b, a)), dot(out, x) / l, dot(out, z) / l, l]
}
function muscles(i) {
  const p = P[i], n = N[i], w = W[i], found = {}
  let height = 0
  // `shape` carves grooves inside a muscle; `bulge` is how far it stands out, in centimetres.
  const put = (name, v, bulge = 0.5, shape = 1) => { if (v > 0.02) { v = Math.min(1, v); found[name] = Math.max(found[name] ?? 0, v); height += 1.4 * bulge * v * shape } }
  const tw = smooth(0.35, 0.8, torsoW(w))
  if (tw > 0) {
    const y = (p[1] - HIPY) / UP, half = Math.min(19, widths[Math.round(y / 2) + 20] ?? 17)
    const s = Math.min(1, Math.abs(p[2]) / half), f = Math.sign(n[0]) * Math.sqrt(1 - s * s), face = n[0]
    put('chest', tw * smooth(29.5, 32.5, y + 1.5 * s) * (1 - smooth(45, 49, y)) * smooth(0.05, 0.4, face + 0.2 * (1 - s)) * smooth(0.01, 0.06, s), 0.8)
    put('abs', tw * smooth(6, 10, y) * (1 - smooth(27, 32, y + 0.07 * p[2] ** 2)) * smooth(0.25, 0.55, face) * (1 - smooth(3.6, 6.4, Math.abs(p[2]) - 0.11 * y)) * smooth(0.1, 0.5, Math.abs(p[2])), 0.95, y > 11 ? smooth(0.1, 1.3, Math.abs(((y - 11.3 + 63) % 6.3) - 0) < 3.15 ? (y - 11.3 + 63) % 6.3 : 6.3 - ((y - 11.3 + 63) % 6.3)) * smooth(0.1, 1.2, Math.abs(p[2])) : 0.6)
    put('obliques', tw * band(9.5, 29, y, 2.5) * smooth(-0.35, 0, face) * smooth(7.6, 9.2, Math.abs(p[2])), 0.6, 0.6 + 0.4 * Math.cos((y + 9 * n[0]) * 1.3))
    put('back', tw * smooth(12, 21, y - 6 * (s - 0.5)) * (1 - smooth(36, 42, y)) * smooth(-0.12, 0.15, -face) * smooth(0.12, 0.3, s + (y - 22) * 0.012), 0.9)
    put('traps', tw * smooth(24, 34, y) * (1 - smooth(56, 62, y)) * smooth(-0.15, 0.2, -face + 0.02 * (y - 44)) * (1 - smooth(-0.6, 1.2, Math.abs(p[2]) - 1.5 - 0.42 * (y - 26))), 0.7, smooth(0.1, 1.2, Math.abs(p[2])))
    put('lowerBack', tw * band(4, 24, y, 2.5) * smooth(0.3, 0.65, -face) * smooth(0.2, 1, Math.abs(p[2])) * (1 - smooth(5, 7, Math.abs(p[2]))), 0.8, smooth(0.2, 1.4, Math.abs(p[2])))
    put('glutes', tw * band(-11, 6, y, 2.5) * smooth(-0.05, 0.35, -face) * smooth(0.2, 1.2, Math.abs(p[2])))
  }
  const S = p[2] > 0 ? 'R' : 'L', out = p[2] > 0 ? 1 : -1, lateral = [0, 0, out]
  const arm = sum(w, 'upA', 'upB'), fo = sum(w, 'foA', 'foB'), leg = sum(w, 'thigh', 'hip'), low = sum(w, 'shin')
  {
    const u = unit(sub(at['elbow' + S], at['shoulder' + S])), crease = perp(sub(at['wrist' + S], at['elbow' + S]), u)
    const [y, , , r] = around(p, at['shoulder' + S], at['elbow' + S], crease, 29)
    const by = (d) => dot(n, d), cap = smooth(-5.5, -2, y) * smooth(0.25, 0.6, arm + (w['sho' + S] ?? 0)) * (r < 13 ? 1 : 0) * smooth(0.12, 0.45, by(perp(lateral, u)) + 0.5 * Math.abs(n[0]) - 0.05 * Math.max(0, 1 - arm) * 6)
    const v = 1 - smooth(9, 16, y + 6 * Math.abs(n[0]) ** 1.5)
    put('shoulders', cap * v * smooth(-0.55, -0.25, n[0]), 0.7)
    put('rearShoulders', cap * v * smooth(0.25, 0.55, -n[0]))
    if (arm > 0.2) {
      const q = around(p, at['shoulder' + S], at['elbow' + S], crease, 29), a = smooth(0.4, 0.8, arm)
      {
        // Spindle shapes: narrow at both ends, widest in the middle.
        const mid = Math.max(0, 1 - ((y - 18) / 10.5) ** 2), far = Math.max(0, 1 - ((y - 15) / 12.5) ** 2)
        put('biceps', a * smooth(0, 0.3, mid) * smooth(0, 0.3, q[1] - 0.95 + 0.95 * Math.sqrt(mid)), 1)
        put('triceps', a * smooth(0, 0.3, far) * smooth(0, 0.3, -q[1] - 0.95 + 0.98 * Math.sqrt(far)), 1, 0.7 + 0.3 * smooth(0.05, 0.3, Math.abs(q[2])))
      }
    }
    if (fo > 0.3) put('forearms', smooth(0.5, 1, fo) * (1 - smooth(10, 19, around(p, at['elbow' + S], at['wrist' + S], crease, 25)[0])))
  }
  if (leg > 0.2) {
    const [y, f, z] = around(p, at['hip' + S], at['knee' + S], [1, 0, 0], 42), a = smooth(0.3, 0.7, leg)
    put('quads', a * smooth(1, 9, y) * (1 - smooth(33, 40, y + 4 * Math.abs(z))) * smooth(-0.05, 0.35, f + 0.25 * z * out), 1, 0.45 + 0.55 * smooth(0.02, 0.2, Math.abs(Math.abs(z) - 0.4)))
    put('hamstrings', a * smooth(7, 14, y) * (1 - smooth(32, 41, y - 4 * Math.abs(z))) * smooth(0.05, 0.4, -f), 0.8, 0.5 + 0.5 * smooth(0.02, 0.22, Math.abs(z)))
    put('innerThighs', a * band(4, 27, y, 4) * smooth(0.5, 0.8, -z * out))
  }
  if (low > 0.3) {
    const [y, f, z] = around(p, at['knee' + S], at['ankle' + S], [1, 0, 0], 42), a = smooth(0.4, 0.8, low)
    put('calves', a * smooth(1, 5, y) * (1 - smooth(20, 27, y - 3 * -z * out)) * smooth(-0.1, 0.3, -f), 1, 0.45 + 0.55 * smooth(0.02, 0.25, Math.abs(z)))
    put('shins', a * band(4, 28, y, 4) * smooth(0.3, 0.7, f) * smooth(-0.1, 0.3, z * out))
  }
  return { list: Object.entries(found).sort((a, b) => b[1] - a[1]).slice(0, 2), height }
}
const zones = P.map(() => ({ list: [], height: 0 }))
for (const i of inBody) zones[i] = muscles(i)
const rise = blur(zones.map((z) => [z.height]), near, 1)
P = P.map((p, i) => addTo(p, N[i], near[i].size ? rise[i][0] : 0))
N = normals(P, bodyTris)
const cavity = cavityOf()

// ---- Collect vertices of every piece
const verts = [], tris = []
function piece(part, faces, shape, planes = []) {
  const map = new Map()
  const vertex = (i) => {
    if (!map.has(i)) { map.set(i, verts.length); verts.push({ part, p: shape(i), w: W[i], cavity: part ? 0 : cavity[i] ?? 0, m: part === 2 ? [] : near[i].size ? zones[i].list : muscles(i).list }) }
    return map.get(i)
  }
  const cuts = new Map()
  let polys = faces.map((f) => f.map(vertex))
  // Cut straight hems through the triangles.
  for (const [normal, d] of planes) {
    const side = (v) => dot(verts[v].p, normal) - d
    polys = polys.flatMap((poly) => {
      const next = []
      poly.forEach((a, k) => {
        const b = poly[(k + 1) % poly.length], x = side(a), y = side(b)
        if (x >= 0) next.push(a)
        if ((x >= 0) !== (y >= 0)) {
          const key = [d, Math.min(a, b), Math.max(a, b)].join()
          if (!cuts.has(key)) {
            const t = x / (x - y), A = verts[a], B = verts[b], w = {}
            for (const [q, k] of [[A.w, 1 - t], [B.w, t]]) for (const n in q) w[n] = (w[n] ?? 0) + q[n] * k
            cuts.set(key, verts.length); verts.push({ part, p: A.p.map((v, j) => v + (B.p[j] - v) * t), w, cavity: 0, m: t < 0.5 ? A.m : B.m })
          }
          next.push(cuts.get(key))
        }
      })
      return next.length >= 3 ? [next] : []
    })
  }
  for (const f of polys) for (let k = 1; k < f.length - 1; k++) tris.push([f[0], f[k], f[k + 1]])
}
const tights = fan(groups['helper-tights']), tN = normals(P, tights)
const bare = new Set(tights.flat().filter((i) => !Object.keys(W[i]).length))
if (bare.size) for (const i of bare) { let best = 1e9, j = 0; for (const k of inBody) { const d = Math.hypot(...sub(P[i], P[k])); if (d < best) { best = d; j = k } } W[i] = W[j] }
N.length = P.length; for (const i of new Set(tights.flat())) {
  N[i] = tN[i]
  // Keep the clothes outside the sculpted body.
  if (P[i][1] < 25) {
    const close = inBody.filter((k) => Math.abs(P[k][1] - P[i][1]) < 3 && Math.hypot(...sub(P[k], P[i])) < 3)
    let push = 0
    // They also follow the same bones as the skin under them.
    if (P[i][1] > -40) {
      const w = {}
      for (const [k, d] of close.map((k) => [k, Math.hypot(...sub(P[k], P[i]))]).sort((a, b) => a[1] - b[1]).slice(0, 5)) for (const b in W[k]) if (!/^(up|fo|hand|f\d)/.test(b)) w[b] = (w[b] ?? 0) + W[k][b] / (d + 0.2)
      if (Object.keys(w).length) W[i] = w
    }
    for (const k of close) if (dot(N[k], N[i]) > 0.4) push = Math.max(push, dot(sub(P[k], P[i]), N[i]) + 0.25)
    P[i] = addTo(P[i], N[i], push)
  }
}

const WAIST = 17.5, HEM = -13, SHOE = -73.5, FLOOR = Math.min(...inBody.map((i) => P[i][1]))
const hidden = (i) => { const p = P[i], arm = sum(W[i], 'upA', 'upB', 'foA', 'foB', 'hand') + Object.keys(W[i]).some((k) => /^f\d/.test(k)); return !arm && ((p[1] < WAIST - 0.8 && p[1] > HEM + 1) || p[1] < SHOE - 1.5) }
piece(0, bodyTris.filter((f) => !f.every(hidden)), (i) => P[i])
const legsOnly = (f) => f.every((i) => sum(W[i], 'upA', 'upB', 'foA', 'foB', 'hand') < 0.1)
piece(1, tights.filter((f) => legsOnly(f) && f.some((i) => P[i][1] < WAIST + 6 && P[i][1] > HEM - 8)), (i) => addTo(P[i], N[i], 0.55 + 0.75 * (1 - smooth(HEM, 4, P[i][1])) + 0.35 * smooth(8, 16, P[i][1])), [[[0, 1, 0], HEM], [[0, -1, 0], -WAIST]])
piece(2, tights.filter((f) => f.some((i) => P[i][1] < SHOE + 5)), (i) => { const p = addTo(P[i], N[i], 0.75); if (p[1] < FLOOR + 1.4) p[1] = FLOOR - 0.6; return p }, [[[0, -1, 0], -SHOE]])

// ---- Bones each spot follows. Extra half-way joints keep bent elbows and knees full.
const between = [['upB', 'foA', 'elbow'], ['thigh', 'shin', 'knee'], ['shin', 'foot', 'ankle']]
const bones = ['pelvis', 'spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck', 'head']
for (const s of ['R', 'L']) bones.push(...['clav', 'sho', 'upA', 'upB', 'elbow', 'foA', 'foB', 'hand', 'hip', 'thigh', 'knee', 'shin', 'ankle', 'foot', 'toe'].map((b) => b + s), ...[1, 2, 3, 4, 5].flatMap((f) => [1, 2, 3].map((k) => `f${f}${k}${s}`)))
const used = new Map(), keep = []
for (const t of tris) for (const v of t) if (!used.has(v)) { used.set(v, keep.length); keep.push(verts[v]) }
const n = keep.length
const pos = new Int16Array(n * 3), skinIndex = new Uint8Array(n * 4), skinWeight = new Uint8Array(n * 4), muscle = new Uint8Array(n * 4), look = new Uint8Array(n * 2)
keep.forEach((v, i) => {
  v.p.forEach((x, k) => { pos[i * 3 + k] = Math.round(x * 300) })
  const w = { ...v.w }
  for (const s of ['R', 'L']) for (const [a, b, mid] of between) { const m = Math.min(w[a + s] ?? 0, w[b + s] ?? 0); if (m > 0) { w[mid + s] = 2 * m; w[a + s] -= m; w[b + s] -= m } }
  const top = Object.entries(w).filter(([, x]) => x > 0).sort((a, b) => b[1] - a[1]).slice(0, 4), total = top.reduce((s, [, x]) => s + x, 0)
  let left = 255
  top.forEach(([b, x], k) => { const id = bones.indexOf(b); if (id < 0) throw Error(b); skinIndex[i * 4 + k] = id; const q = Math.min(left, Math.round((x / total) * 255)); skinWeight[i * 4 + k] = q; left -= q })
  skinWeight[i * 4] += left
  v.m.forEach(([name, a], k) => { muscle[i * 4 + k * 2] = NAMES.indexOf(name); muscle[i * 4 + k * 2 + 1] = Math.round(a * 255) })
  look[i * 2] = v.part; look[i * 2 + 1] = Math.round(Math.min(255, Math.max(0, 128 + v.cavity * 620)))
})
const index = new Uint16Array(tris.flat().map((v) => used.get(v)))
const round = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.map((x) => +x.toFixed(2))]))
let header = JSON.stringify({ count: n, index: index.length, scale: 300, bones, muscles: NAMES, joints: round(at), floor: +(FLOOR - 0.6).toFixed(2) })
header += ' '.repeat((4 - (Buffer.byteLength(header) % 4)) % 4)
const size = Buffer.alloc(4); size.writeUInt32LE(header.length)
const bytes = (a) => Buffer.from(a.buffer)
const file = gzipSync(Buffer.concat([size, Buffer.from(header), bytes(skinIndex), bytes(skinWeight), bytes(muscle), bytes(look), bytes(pos), bytes(index)]), { level: 9 })
fs.writeFileSync('src/body.bin', file)
console.log({ vertices: n, triangles: tris.length, kb: Math.round(file.length / 1024), helperVertsWithoutWeights: bare.size, floor: FLOOR })
