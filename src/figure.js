// Draws the jointed body from poses.js with three.js.
import * as THREE from 'three'
import { LEN, POSES, solve } from './poses'

const { Vector3: V, Color, Matrix4, Quaternion } = THREE
const SKIN = new Color('#d9b79b'), SHIRT = new Color('#8fa79b'), SHORTS = new Color('#2b4438')
const HAIR = new Color('#3a2c25'), SHOE = new Color('#f4f7f5'), ACTIVE = new Color('#e8541f')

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
// front is +X and the sides are ±Z. paint(y, facing, side) returns the colour.
function bodyPart(rows, paint) {
  const N = 40, M = 32, pos = [], col = [], idx = []
  const y0 = rows[0][0], y1 = rows.at(-1)[0]
  for (let i = 0; i <= N; i++) {
    // Rings bunch up at both ends so the caps look round.
    const s = 0.5 - 0.5 * Math.cos((Math.PI * i) / N)
    const y = y0 + (y1 - y0) * s
    const [w, f, b] = curve(rows, y)
    for (let j = 0; j <= M; j++) {
      const a = (j / M) * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a)
      pos.push(cx * Math.max(0, cx > 0 ? f : b), y, cz * Math.max(0, w))
      const c = paint(y, cx, cz)
      col.push(c.r, c.g, c.b)
      if (i < N && j < M) { const q = i * (M + 1) + j; idx.push(q, q + M + 1, q + 1, q + 1, q + M + 1, q + M + 2) }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export function createFigure(canvas, id) {
  const def = POSES[id]
  const on = (m) => (def.muscles.includes(m) ? 1 : 0)
  const paintWith = (base, ...areas) => (y, f, s) => {
    const c = base(y, f, s).clone()
    for (const [amount, area] of areas) if (amount) c.lerp(ACTIVE, 0.9 * amount * area(y, f, s))
    return c
  }

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(24, 1, 10, 3000)
  scene.add(new THREE.HemisphereLight('#ffffff', '#9fb3a8', 2.1))
  const sun = new THREE.DirectionalLight('#ffffff', 2.4)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -150, right: 150, top: 150, bottom: -150, near: 10, far: 700 })
  sun.shadow.bias = -0.0005
  sun.shadow.normalBias = 1
  scene.add(sun, sun.target)

  const body = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 })
  const solid = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...more })
  const add = (geometry, material = body) => {
    const m = new THREE.Mesh(geometry, material)
    m.castShadow = m.receiveShadow = true
    m.matrixAutoUpdate = false
    scene.add(m)
    return m
  }
  const ball = (r, color) => bodyPart(
    [[-r, 0, 0, 0], ...[-0.92, -0.7, -0.38, 0, 0.38, 0.7, 0.92].map((k) => { const q = r * Math.sqrt(1 - k * k); return [k * r, q, q, q] }), [r, 0, 0, 0]], () => color)

  const torso = add(bodyPart(
    [[-13, 0, 0, 0], [-11, 9, 6, 7], [-6, 14.5, 9, 11.5], [1, 16.5, 9.5, 11.5], [9, 15, 9, 9], [18, 13.8, 8.8, 8.3], [28, 15.8, 10.5, 10], [37, 17.6, 12, 11.2], [45, 18, 10.2, 10.6], [51, 16, 7.4, 8.6], [55.5, 9.5, 5.6, 6.4], [59, 5, 4, 5], [61, 0, 0, 0]],
    paintWith((y) => (y < 9 ? SHORTS : SHIRT),
      [on('chest'), (y, f, s) => band(33, 46, y, 2.5) * smooth(0.25, 0.5, f) * (0.35 + 0.65 * smooth(0.02, 0.16, Math.abs(s)))],
      [on('abs'), (y, f, s) => band(4, 31, y, 2) * smooth(0.7, 0.85, f) * (0.45 + 0.55 * smooth(0.01, 0.07, Math.abs(s))) * (0.6 + 0.4 * smooth(0, 1.2, Math.abs(((y + 3) % 7) - 3.5)))],
      [on('obliques'), (y, f, s) => band(8, 28, y, 3) * smooth(0.6, 0.85, Math.abs(s))],
      [on('back'), (y, f, s) => band(17, 47, y, 4) * smooth(0.05, 0.35, -f) * (0.35 + 0.65 * smooth(0.04, 0.2, Math.abs(s)))],
      [on('rearShoulders'), (y, f) => band(38, 50, y, 2.5) * smooth(0.2, 0.5, -f)],
      [on('glutes'), (y, f, s) => band(-10, 7, y, 2.5) * smooth(0.15, 0.45, -f) * (0.3 + 0.7 * smooth(0.02, 0.14, Math.abs(s)))])))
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
  const neck = add(bodyPart([[-5, 0, 0, 0], [-4, 6, 5, 6], [2, 5.4, 5, 5.6], [10, 5.2, 4.8, 5.4], [13, 0, 0, 0]], () => SKIN))
  const head = add(bodyPart(
    [[-3, 0, 0, 0], [-2, 3, 6.5, 1], [1, 5.4, 8.6, 4], [5, 6.6, 9, 7.6], [10, 7.4, 9, 9.6], [15, 7.4, 8.8, 9.8], [19, 5.8, 6.6, 7.6], [21.2, 2.8, 3, 3.6], [22, 0, 0, 0]],
    (y, f) => (y > 17 - 9 * smooth(0.3, -0.3, f) - 0.001 && (f < 0.35 || y > 16.5) ? HAIR : SKIN)))
  const nose = add(ball(1.5, SKIN))
  const ears = [add(ball(1.9, SKIN)), add(ball(1.9, SKIN))]

  const limbs = {}
  for (const s of ['R', 'L']) {
    const delt = Math.max(on('shoulders'), on('rearShoulders'))
    const onlyRear = on('rearShoulders') && !on('shoulders')
    const working = def.weight === 'right' && s === 'L' ? 0 : 1
    limbs[s] = {
      upperArm: add(bodyPart(
        [[-7, 0, 0, 0], [-5.5, 4, 4, 4], [-1, 6.6, 6.6, 6.6], [5, 6.2, 6, 6], [12, 4.9, 5.4, 5.6], [19, 4.4, 5.1, 4.9], [26, 3.7, 3.7, 3.9], [31, 3, 3.2, 3.2], [33.5, 0, 0, 0]],
        paintWith((y) => (y < 14 ? SHIRT : SKIN),
          [delt * working, (y, f) => (1 - smooth(7, 11, y)) * (onlyRear ? smooth(-0.1, 0.4, -f) : 1)],
          [on('biceps') * working, (y, f) => band(10, 26, y, 2) * smooth(0.05, 0.4, f)],
          [on('triceps') * working, (y, f) => band(8, 26, y, 2) * smooth(-0.05, 0.3, -f)]))),
      forearm: add(bodyPart(
        [[-3.5, 0, 0, 0], [-2, 3, 3, 3], [2, 4, 4, 3.8], [7, 4.3, 4.2, 3.9], [15, 3.4, 3.2, 3.1], [23, 2.6, 2.3, 2.3], [27, 2.4, 2.1, 2.1], [29, 0, 0, 0]],
        paintWith(() => SKIN, [on('forearms'), (y) => band(1, 15, y, 2)]))),
      hand: add(bodyPart([[-2, 0, 0, 0], [-0.5, 2.6, 2, 2], [4, 4, 2.8, 2.8], [8, 4.2, 3.1, 3.1], [10.5, 3, 2.2, 2.2], [11.5, 0, 0, 0]], () => SKIN)),
      palm: add(bodyPart([[-3, 0, 0, 0], [-1.5, 2.6, 1.8, 1.8], [4, 4.3, 1.5, 1.5], [10, 4.2, 1.1, 1.1], [16, 2.6, 0.8, 0.8], [17.5, 0, 0, 0]], () => SKIN)),
      thigh: add(bodyPart(
        [[-7, 0, 0, 0], [-5, 5.5, 5.5, 6], [0, 8.6, 8.4, 9.2], [8, 8.8, 9, 9], [18, 7.7, 8.6, 8], [30, 6.2, 6.8, 6.2], [39, 5.4, 5.8, 5.2], [44, 4.9, 5.4, 4.6], [47.5, 0, 0, 0]],
        paintWith((y) => (y < 23 ? SHORTS : SKIN),
          [on('quads'), (y, f) => band(4, 37, y, 3) * smooth(0, 0.4, f)],
          [on('hamstrings'), (y, f) => band(5, 37, y, 3) * smooth(0, 0.4, -f)],
          [on('innerThighs'), (y, f, z) => band(1, 26, y, 3) * smooth(0.45, 0.75, s === 'R' ? -z : z)]))),
      shin: add(bodyPart(
        [[-5, 0, 0, 0], [-3, 4, 4, 3.6], [2, 4.9, 4.7, 4.8], [10, 5.1, 4.1, 6.9], [17, 4.7, 3.8, 6.6], [27, 3.6, 3.3, 4.1], [37, 2.9, 2.9, 3.1], [43, 3, 3, 3.2], [46, 0, 0, 0]],
        paintWith(() => SKIN, [on('calves'), (y, f) => band(4, 25, y, 2.5) * smooth(0, 0.4, -f)]))),
      foot: add(bodyPart(
        [[-7, 0, 0, 0], [-6, 3, 4.6, 3.2], [-2, 3.9, 6.6, 3.6], [3, 4, 5.8, 3.6], [9, 4.6, 3.2, 3.6], [15, 4.5, 1.6, 3.5], [19, 3, 0.6, 3.1], [21, 0, 0, 0]], () => SHOE)),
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
  for (let i = 0; i <= 8; i++) {
    const p = solve(id, i / 8)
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

  const m = new Matrix4(), q = new Quaternion(), UP = new V(0, 1, 0)
  // Point a part's length along `dir` with its front towards `front`.
  const place = (mesh, origin, dir, front) => {
    const y = dir.clone().normalize()
    const x = front.clone().addScaledVector(y, -front.dot(y))
    if (x.lengthSq() < 1e-6) x.set(y.y, -y.x, 0)
    x.normalize()
    mesh.matrix.makeBasis(x, y, x.clone().cross(y)).setPosition(origin)
    mesh.matrixWorldNeedsUpdate = true
  }

  return {
    draw(t, yaw, mirrored = false) {
      const p = solve(id, t, mirrored)
      bendTorso(p.bend)
      place(torso, p.hip, p.up, p.front)
      place(neck, p.neck, p.head.up, p.front)
      const h = p.head, side = h.front.clone().cross(h.up)
      const onHead = (f, u, r) => h.base.clone().addScaledVector(h.front, f).addScaledVector(h.up, u).addScaledVector(side, r)
      place(head, h.base, h.up, h.front)
      place(nose, onHead(9.2, 8, 0), h.up, h.front)
      ears.forEach((ear, i) => place(ear, onHead(-0.5, 9, i ? -7.2 : 7.2), h.up, h.front))
      for (const s of ['R', 'L']) {
        const a = p.arms[s], l = p.legs[s], g = limbs[s]
        place(g.upperArm, a.shoulder, a.elbow.clone().sub(a.shoulder), a.front)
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
      p.weights.forEach((w, i) => {
        q.setFromUnitVectors(UP, w.axis)
        m.makeRotationFromQuaternion(q).setPosition(w.at)
        dumbbells[i].forEach((part) => { part.matrix.copy(m); part.matrixWorldNeedsUpdate = true })
      })

      const { clientWidth: w, clientHeight: hgt } = canvas
      if (!w || !hgt) return
      renderer.setSize(w, hgt, false)
      camera.aspect = w / hgt
      const a = (yaw * Math.PI) / 180, lift = 0.2
      const wide = Math.abs(Math.cos(a)) * size.x + Math.abs(Math.sin(a)) * size.z
      const deep = Math.abs(Math.sin(a)) * size.x + Math.abs(Math.cos(a)) * size.z
      const tan = Math.tan((camera.fov * Math.PI) / 360)
      const dist = Math.max((size.y + deep * lift) / 2 / tan, wide / 2 / (tan * camera.aspect)) + deep / 2
      camera.position.set(centre.x + Math.sin(a) * dist * Math.cos(lift), centre.y + dist * Math.sin(lift), centre.z + Math.cos(a) * dist * Math.cos(lift))
      camera.lookAt(centre)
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
