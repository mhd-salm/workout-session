// Draws the jointed body from poses.js with three.js.
import * as THREE from 'three'
import { soft } from './motion'
import { HELPERS, LEN, MISTAKES, POSES, solve } from './poses'

const { Vector3: V, Color, Matrix4, Quaternion } = THREE
const SKIN = new Color('#d9b79b'), SHORTS = new Color('#2b4438')
const HAIR = new Color('#3a2c25'), SHOE = new Color('#f4f7f5'), ACTIVE = new Color('#e8541f'), HELPER = new Color('#f0a93b')
const MUSCLE = new Color('#b9745a'), SHADE = new Color('#8f5a45')

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const band = (a, b, x, soft) => smooth(a - soft, a + soft, x) * (1 - smooth(b - soft, b + soft, x))

function curve(points, x) {
  let i = 0
  while (i < points.length - 2 && x > points[i + 1][0]) i++
  const p = (n) => points[Math.min(points.length - 1, Math.max(0, n))]
  const [a, b] = [p(i), p(i + 1)], [z, c] = [p(i - 1), p(i + 2)]
  const t = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0])))
  return [1, 2, 3].map((k) => 0.5 * (2 * a[k] + (b[k] - z[k]) * t + (2 * z[k] - 5 * a[k] + 4 * b[k] - c[k]) * t * t + (3 * a[k] - z[k] - 3 * b[k] + c[k]) * t ** 3))
}

// A rounded body part along local +Y. Rows are [y, half width, front depth, back depth];
// front is +X and the sides are ±Z. paint(y, facing, side) returns the colour and
// how much this spot belongs to a main or helping muscle, and how far it bulges.
function bodyPart(rows, paint, N = 48, M = 40) {
  const pos = [], col = [], work = [], idx = []
  const y0 = rows[0][0], y1 = rows.at(-1)[0]
  for (let i = 0; i <= N; i++) {
    // Rings bunch up at both ends so the caps look round.
    const s = 0.5 - 0.5 * Math.cos((Math.PI * i) / N)
    const y = y0 + (y1 - y0) * s
    const [w, f, b] = curve(rows, y)
    for (let j = 0; j <= M; j++) {
      const a = (j / M) * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a)
      const { color: c, main = 0, helper = 0, relief = 0 } = paint(y, cx, cz)
      const x = cx * Math.max(0, cx > 0 ? f : b), z = cz * Math.max(0, w), r = Math.hypot(x, z)
      const out = r > 0.5 ? 1 + relief / r : 1
      pos.push(x * out, y, z * out)
      work.push(main, helper)
      col.push(c.r, c.g, c.b)
      if (i < N && j < M) { const q = i * (M + 1) + j; idx.push(q, q + M + 1, q + 1, q + 1, q + M + 1, q + M + 2) }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setAttribute('work', new THREE.Float32BufferAttribute(work, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  // Join the shading where the surface wraps round to itself.
  const n = g.attributes.normal
  for (let i = 0; i <= N; i++) {
    const a = i * (M + 1), b = a + M
    const v = new V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize()
    n.setXYZ(a, v.x, v.y, v.z)
    n.setXYZ(b, v.x, v.y, v.z)
  }
  return g
}

export function createFigure(canvas, id) {
  const def = POSES[id]
  const helpers = HELPERS[id] ?? []
  // Every muscle is shaped into the body. Each entry is [name, bulge in cm, area].
  // Areas run from 0 (outside the muscle) to 1 (its middle). `rest` keeps a limb neutral.
  const paintWith = (base, muscles, rest = false) => (y, f, s) => {
    let main = 0, helper = 0, relief = 0, belly = 0, edge = 0
    for (const [name, bulge, area] of muscles) {
      const amount = Math.min(1, Math.max(0, area(y, f, s)))
      relief += bulge * amount
      belly = Math.max(belly, amount)
      edge = Math.max(edge, 4 * amount * (1 - amount) * Math.min(1, bulge))
      if (!rest && def.muscles.includes(name)) main = Math.max(main, amount)
      else if (!rest && helpers.includes(name)) helper = Math.max(helper, amount)
    }
    const skin = base(y, f, s)
    const color = skin === SKIN ? skin.clone().lerp(MUSCLE, 0.38 * belly).lerp(SHADE, 0.32 * edge) : skin
    return { color, main, helper: helper * (1 - main), relief }
  }

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(24, 1, 10, 3000)
  scene.add(new THREE.HemisphereLight('#ffffff', '#9fb3a8', 2.1))
  const sun = new THREE.DirectionalLight('#ffffff', 2)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -150, right: 150, top: 150, bottom: -150, near: 10, far: 700 })
  sun.shadow.bias = -0.0005
  sun.shadow.normalBias = 1
  scene.add(sun, sun.target)

  // A soft light that follows the camera, so no side is ever in the dark.
  const fill = new THREE.DirectionalLight('#ffffff', 1.1)
  scene.add(fill, fill.target)

  const body = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 })
  // Working muscles brighten with effort, so it is blended while drawing.
  const effortNow = { value: 0.8 }
  body.onBeforeCompile = (shader) => {
    shader.uniforms.effort = effortNow
    shader.uniforms.activeColor = { value: ACTIVE }
    shader.uniforms.helperColor = { value: HELPER }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 work;\nvarying vec2 vWork;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWork = work;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float effort;\nuniform vec3 activeColor;\nuniform vec3 helperColor;\nvarying vec2 vWork;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, helperColor, smoothstep(0.1, 0.75, vWork.y) * (0.4 + 0.35 * effort));\ndiffuseColor.rgb = mix(diffuseColor.rgb, activeColor, smoothstep(0.08, 0.7, vWork.x) * effort);')
  }
  const solid = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...more })
  const add = (geometry, material = body) => {
    const m = new THREE.Mesh(geometry, material)
    m.castShadow = m.receiveShadow = true
    m.matrixAutoUpdate = false
    scene.add(m)
    return m
  }
  const ball = (r, color) => bodyPart(
    [[-r, 0, 0, 0], ...[-0.92, -0.7, -0.38, 0, 0.38, 0.7, 0.92].map((k) => { const q = r * Math.sqrt(1 - k * k); return [k * r, q, q, q] }), [r, 0, 0, 0]], () => ({ color }))

  const torso = add(bodyPart(
    [[-13, 0, 0, 0], [-11, 9, 6, 7], [-6, 14.5, 9, 11.5], [1, 16.5, 9.5, 11.5], [9, 15, 9, 9], [18, 13.8, 8.8, 8.3], [28, 15.8, 10.5, 10], [37, 17.6, 12, 11.2], [45, 18, 10.2, 10.6], [50.5, 17.2, 7.6, 8.8], [54.5, 12, 6, 7], [58.5, 6.6, 4.6, 5.6], [61.5, 0, 0, 0]],
    paintWith((y) => (y < 7 ? SHORTS : SKIN), [
      // Chest: two slabs with a groove between them and a firm lower edge.
      ['chest', 1.5, (y, f, s) => smooth(33, 36.5, y) * (1 - smooth(43, 49, y)) * smooth(0.12, 0.42, f) * smooth(0.02, 0.17, Math.abs(s))],
      // Abs: two columns of blocks.
      ['abs', 0.9, (y, f, s) => band(7, 32.5, y, 1) * smooth(0.8, 0.9, f) * smooth(0.02, 0.12, Math.abs(s)) * (0.35 + 0.65 * smooth(0, 1.3, Math.abs((((y - 7) % 6.4) + 6.4) % 6.4 - 3.2) < 1.9 ? 1.3 : 0))],
      ['obliques', 0.8, (y, f, s) => band(9, 29, y, 2.5) * band(0.05, 0.72, f, 0.1) * smooth(0.5, 0.7, Math.abs(s)) * (0.72 + 0.28 * Math.cos((y + f * 9) * 1.5))],
      // Back: wide lats, a diamond of upper back above them, two cords beside the spine.
      ['back', 1.3, (y, f, s) => smooth(14, 24, y) * (1 - smooth(38, 43, y)) * smooth(0, 0.25, -f) * smooth(0.25, 0.45, Math.abs(s) + (y - 20) * 0.008)],
      ['traps', 1, (y, f, s) => smooth(24, 37, y) * (1 - smooth(54, 58, y)) * smooth(0.35, 0.6, -f) * smooth(0.02, 0.1, Math.abs(s)) * (1 - smooth(0.1, 0.24, Math.abs(s) - 0.028 * (y - 26)))],
      ['lowerBack', 0.9, (y, f, s) => band(8, 25, y, 2.5) * smooth(0.7, 0.88, -f) * smooth(0.03, 0.12, Math.abs(s)) * (1 - smooth(0.32, 0.48, Math.abs(s)))],
      ['rearShoulders', 0.6, (y, f, s) => band(41, 49, y, 2) * smooth(0.1, 0.35, -f) * smooth(0.62, 0.82, Math.abs(s))],
      ['glutes', 1.6, (y, f, s) => band(-9, 5, y, 3) * smooth(0.1, 0.45, -f) * smooth(0.03, 0.22, Math.abs(s))],
    ]), 96, 96))
  // Rounds (negative) or arches (positive) the back between the hips and shoulders.
  const straight = torso.geometry.attributes.position.array.slice()
  let bent = 0
  const bendTorso = (amount) => {
    if (amount === bent) return
    bent = amount
    const { position } = torso.geometry.attributes
    for (let i = 0; i < straight.length; i += 3) {
      const s = straight[i + 1] / LEN.torso, c = Math.min(1, Math.max(0, s))
      position.array[i] = straight[i] + 4 * amount * (c * (1 - c) + (1 - 2 * c) * (s - c))
    }
    position.needsUpdate = true
  }
  const neck = add(bodyPart([[-5, 0, 0, 0], [-4, 6, 5, 6], [2, 5.4, 5, 5.6], [10, 5.2, 4.8, 5.4], [13, 0, 0, 0]], () => ({ color: SKIN })))
  const head = add(bodyPart(
    [[-3, 0, 0, 0], [-2, 3, 6.5, 1], [1, 5.4, 8.6, 4], [5, 6.6, 9, 7.6], [10, 7.4, 9, 9.6], [15, 7.4, 8.8, 9.8], [19, 5.8, 6.6, 7.6], [21.2, 2.8, 3, 3.6], [22, 0, 0, 0]],
    (y, f) => ({ color: y > 17 - 9 * smooth(0.3, -0.3, f) - 0.001 && (f < 0.35 || y > 16.5) ? HAIR : SKIN })))
  const nose = add(ball(1.5, SKIN))
  const ears = [add(ball(1.9, SKIN)), add(ball(1.9, SKIN))]

  const limbs = {}
  for (const s of ['R', 'L']) {
    // In a one-arm lift the other arm only supports.
    const rest = def.weight === 'right' && s === 'L'
    const inner = (z) => (s === 'R' ? -z : z)
    limbs[s] = {
      upperArm: add(bodyPart(
        [[-4.6, 0, 0, 0], [-3.6, 3.4, 3.4, 3.4], [0, 5.9, 5.9, 5.9], [5, 5.9, 5.7, 5.7], [12, 4.6, 5, 5.2], [19, 4.2, 4.7, 4.6], [26, 3.6, 3.6, 3.8], [31, 3, 3.2, 3.2], [33.5, 0, 0, 0]],
        paintWith(() => SKIN, [
          ['shoulders', 0.8, (y, f, z) => (1 - smooth(7 + 5 * smooth(0, 1, -inner(z)), 12 + 3 * smooth(0, 1, -inner(z)), y)) * smooth(-4.5, -0.5, y) * smooth(-0.55, -0.2, f)],
          ['rearShoulders', 0.8, (y, f) => (1 - smooth(7, 12, y)) * smooth(-4.5, -0.5, y) * smooth(0.15, 0.5, -f)],
          ['biceps', 1.1, (y, f) => band(11.5, 26, y, 3) * smooth(0.12, 0.6, f)],
          ['triceps', 1, (y, f, z) => band(9, 25, y, 3) * smooth(0.05, 0.45, -f) * (0.7 + 0.3 * smooth(0.05, 0.25, Math.abs(z)))],
        ], rest))),
      forearm: add(bodyPart(
        [[-3.5, 0, 0, 0], [-2, 3, 3, 3], [2, 3.8, 3.8, 3.6], [7, 4, 3.9, 3.7], [15, 3.3, 3.1, 3], [23, 2.6, 2.3, 2.3], [27, 2.4, 2.1, 2.1], [29, 0, 0, 0]],
        paintWith(() => SKIN, [['forearms', 0.6, (y, f, z) => band(1, 15, y, 2.5) * (0.6 + 0.4 * smooth(0.15, 0.5, Math.abs(z)))]], rest))),
      hand: add(bodyPart([[-2, 0, 0, 0], [-0.5, 2.6, 2, 2], [4, 4, 2.8, 2.8], [8, 4.2, 3.1, 3.1], [10.5, 3, 2.2, 2.2], [11.5, 0, 0, 0]], () => ({ color: SKIN }))),
      palm: add(bodyPart([[-3, 0, 0, 0], [-1.5, 2.6, 1.8, 1.8], [4, 4.3, 1.5, 1.5], [10, 4.2, 1.1, 1.1], [16, 2.6, 0.8, 0.8], [17.5, 0, 0, 0]], () => ({ color: SKIN }))),
      thigh: add(bodyPart(
        [[-7, 0, 0, 0], [-5, 5.5, 5.5, 6], [0, 8.4, 8.2, 9], [8, 8.4, 8.6, 8.6], [18, 7.3, 8.1, 7.6], [30, 5.9, 6.4, 6], [39, 5.2, 5.6, 5], [44, 4.8, 5.2, 4.6], [47.5, 0, 0, 0]],
        paintWith((y) => (y < 17 ? SHORTS : SKIN), [
          // Three heads at the front, with teardrops above the knee.
          ['quads', 1, (y, f, z) => band(4, 37, y, 3) * smooth(0.05, 0.4, f) * (0.62 + 0.38 * smooth(0.03, 0.16, Math.abs(Math.abs(z) - 0.42)))],
          ['hamstrings', 0.9, (y, f, z) => band(6, 36, y, 3.5) * smooth(0.1, 0.45, -f) * (0.6 + 0.4 * smooth(0.02, 0.18, Math.abs(z)))],
          ['innerThighs', 0.7, (y, f, z) => band(1, 25, y, 4) * smooth(0.6, 0.85, inner(z))],
        ]), 64, 56)),
      shin: add(bodyPart(
        [[-5, 0, 0, 0], [-3, 4, 4, 3.6], [2, 4.7, 4.6, 4.5], [10, 4.7, 4, 6.2], [17, 4.4, 3.7, 6], [27, 3.5, 3.3, 4], [37, 2.9, 2.9, 3.1], [43, 3, 3, 3.2], [46, 0, 0, 0]],
        paintWith(() => SKIN, [
          ['calves', 1, (y, f, z) => smooth(2, 7, y) * (1 - smooth(18 + 3 * smooth(0, 0.6, inner(z)), 25, y)) * smooth(0.05, 0.4, -f) * (0.55 + 0.45 * smooth(0.02, 0.18, Math.abs(z)))],
          ['shins', 0.4, (y, f, z) => band(5, 27, y, 4) * smooth(0.3, 0.7, f) * smooth(0, 0.3, -inner(z))],
        ]))),
      foot: add(bodyPart(
        [[-7, 0, 0, 0], [-6, 3, 4.6, 3.2], [-2, 3.9, 6.6, 3.6], [3, 4, 5.8, 3.6], [9, 4.6, 3.2, 3.6], [15, 4.5, 1.6, 3.5], [19, 3, 0.6, 3.1], [21, 0, 0, 0]], () => ({ color: SHOE }))),
    }
  }

  const iron = solid('#1d2a24', { metalness: 0.3, roughness: 0.45 })
  const steel = solid('#c3ccc7', { metalness: 0.7, roughness: 0.35 })
  const greenPlate = solid('#0f8f55', { roughness: 0.5 })
  const pieces = (list) => list.map(([g, m]) => add(g, m))
  const cylinder = (r, h, y) => new THREE.CylinderGeometry(r, r, h, 40).translate(0, y, 0)
  const first = solve(id, 0)
  const dumbbells = first.weights.map(() => pieces([
    [cylinder(1.5, 27, 0), steel],
    [cylinder(8, 3, 8), greenPlate], [cylinder(8, 3, -8), greenPlate],
    [cylinder(6.5, 2.4, 10.8), iron], [cylinder(6.5, 2.4, -10.8), iron],
  ]))

  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)
  if (def.chair) {
    const [x, side] = def.chair
    const wood = solid('#b08a5e'), back = x + side * 20
    const cz = id === 'oneArmRow' ? -18 : 9
    pieces([[box(42, 4, 40, x, 43, cz), wood], [box(3, 40, 40, back, 65, cz), wood],
      ...[-18, 18].flatMap((dx) => [-17, 17].map((dz) => [box(3.5, 41, 3.5, x + dx, 20.5, cz + dz), wood]))])
  }
  if (def.wall) {
    // One-sided, so it never blocks the view from behind.
    const plane = new THREE.PlaneGeometry(130, 190)
    if (def.wall.x) plane.rotateY(-Math.PI / 2)
    plane.translate(def.wall.x ?? 0, 95, def.wall.z ?? 0)
    add(plane, solid('#d5ded9', { roughness: 0.95 })).castShadow = false
  }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.22 }))
  ground.position.y = -1.2
  ground.receiveShadow = true
  scene.add(ground)

  // Frame everything the movement passes through, from any side.
  const box3 = new THREE.Box3()
  for (let i = 0; i <= (MISTAKES[id] ? 17 : 8); i++) {
    const p = solve(id, (i % 9) / 8, { wrong: i > 8 ? 1 : 0 })
    box3.expandByPoint(p.head.base.clone().addScaledVector(p.head.up, 21))
    for (const s of ['R', 'L']) {
      const { arms, legs } = p
      for (const q of [arms[s].elbow, arms[s].grip, legs[s].knee, legs[s].ankle.clone().addScaledVector(legs[s].toe, 17)]) box3.expandByPoint(q)
    }
    p.weights.forEach((w) => box3.expandByPoint(w.at))
  }
  if (def.chair) box3.expandByPoint(new V(def.chair[0] + def.chair[1] * 20, 84, 0))
  box3.min.y = 0
  const centre = box3.getCenter(new V()), size = box3.getSize(new V()).addScalar(16)
  if (first.mat) pieces([[box(size.x + 6, 1.2, 74, centre.x, -0.6, 0), solid('#b9cdc2', { roughness: 0.95 })]])
  sun.position.set(centre.x + 130, 320, 190)
  sun.target.position.copy(centre)

  // Red spots that show where a mistake goes wrong. Drawn over the body so they are never hidden.
  const markers = (MISTAKES[id]?.mark ?? []).map((spot) => {
    const parts = [[8, 0.28], [4.5, 0.75]].map(([r, opacity]) => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), new THREE.MeshBasicMaterial({ color: '#d3161b', transparent: true, depthTest: false, opacity }))
      mesh.renderOrder = 5
      mesh.userData.opacity = opacity
      scene.add(mesh)
      return mesh
    })
    return { spot, parts }
  })

  const m = new Matrix4(), q = new Quaternion(), UP = new V(0, 1, 0)
  // Point a part's length along `dir` with its front towards `front`.
  // `thick` swells it without changing its length.
  const place = (mesh, origin, dir, front, thick = 1) => {
    const y = dir.clone().normalize()
    const x = front.clone().addScaledVector(y, -front.dot(y))
    if (x.lengthSq() < 1e-6) x.set(y.y, -y.x, 0)
    x.normalize()
    mesh.matrix.makeBasis(x.clone().multiplyScalar(thick), y, x.clone().cross(y).multiplyScalar(thick)).setPosition(origin)
    mesh.matrixWorldNeedsUpdate = true
  }

  return {
    // view: { yaw, pitch } in degrees and zoom; pulse 0 to 1 makes the red spots throb.
    draw(t, { yaw, pitch, zoom }, { breath = 0.5, effort = 0.8, pulse = 0, ...pose } = {}) {
      const p = solve(id, t, pose)
      effortNow.value = 0.95 * effort
      bendTorso(p.bend)
      place(torso, p.hip, p.up, p.front, 0.985 + 0.035 * breath)
      place(neck, p.neck, p.head.up, p.front)
      const h = p.head, side = h.front.clone().cross(h.up)
      const onHead = (f, u, r) => h.base.clone().addScaledVector(h.front, f).addScaledVector(h.up, u).addScaledVector(side, r)
      place(head, h.base, h.up, h.front)
      place(nose, onHead(9.2, 8, 0), h.up, h.front)
      ears.forEach((ear, i) => place(ear, onHead(-0.5, 9, i ? -7.2 : 7.2), h.up, h.front))
      for (const s of ['R', 'L']) {
        const a = p.arms[s], l = p.legs[s], g = limbs[s]
        // Upper arms bunch up as the elbow bends.
        const upper = a.elbow.clone().sub(a.shoulder), fore = a.wrist.clone().sub(a.elbow)
        place(g.upperArm, a.shoulder, upper, a.front, 1 + 0.09 * soft(upper.angleTo(fore) / 2.4))
        place(g.forearm, a.elbow, a.wrist.clone().sub(a.elbow), a.front)
        g.hand.visible = !a.palm
        g.palm.visible = !!a.palm
        if (a.palm) place(g.palm, a.wrist.clone().addScaledVector(a.palm, -2.4), a.handDir, a.palm)
        else place(g.hand, a.wrist, a.handDir, a.axis.clone().cross(a.handDir))
        place(g.thigh, l.hip, l.knee.clone().sub(l.hip), l.front)
        place(g.shin, l.knee, l.ankle.clone().sub(l.knee), l.shinFront)
        // The top of the foot faces the shin, but a foot flat on the floor stays level.
        const toe = l.toe.clone().normalize()
        const flat = Math.abs(toe.y) < 0.01 && Math.abs(toe.x) > 0.5
        const top = flat ? UP.clone() : l.knee.clone().sub(l.ankle)
        top.addScaledVector(toe, -top.dot(toe)).normalize()
        place(g.foot, l.ankle.clone().addScaledVector(top, -4.4), toe, top)
      }
      for (const { spot, parts } of markers) {
        for (const mesh of parts) {
          mesh.visible = pose.wrong > 0.02
          mesh.position.copy(p.spots[spot])
          mesh.scale.setScalar(0.9 + 0.25 * pulse)
          mesh.material.opacity = mesh.userData.opacity * pose.wrong
        }
      }
      p.weights.forEach((w, i) => {
        q.setFromUnitVectors(UP, w.axis)
        m.makeRotationFromQuaternion(q).setPosition(w.at)
        dumbbells[i].forEach((part) => { part.matrix.copy(m); part.matrixWorldNeedsUpdate = true })
      })

      const { clientWidth: w, clientHeight: hgt } = canvas
      if (!w || !hgt) return
      renderer.setSize(w, hgt, false)
      camera.aspect = w / hgt
      const a = (yaw * Math.PI) / 180, lift = (pitch * Math.PI) / 180
      const wide = Math.abs(Math.cos(a)) * size.x + Math.abs(Math.sin(a)) * size.z
      const deep = Math.abs(Math.sin(a)) * size.x + Math.abs(Math.cos(a)) * size.z
      const tan = Math.tan((camera.fov * Math.PI) / 360)
      const dist = (Math.max((size.y * Math.cos(lift) + deep * Math.sin(lift)) / 2 / tan, wide / 2 / (tan * camera.aspect)) + (deep * Math.cos(lift) + size.y * Math.sin(lift)) / 2) / zoom
      camera.position.set(centre.x + Math.sin(a) * dist * Math.cos(lift), centre.y + dist * Math.sin(lift), centre.z + Math.cos(a) * dist * Math.cos(lift))
      camera.lookAt(centre)
      fill.position.copy(camera.position)
      fill.target.position.copy(centre)
      camera.updateProjectionMatrix()
      renderer.render(scene, camera)
    },
    dispose() {
      scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose() })
      sun.shadow.map?.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
