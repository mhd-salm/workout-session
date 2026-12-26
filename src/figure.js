// Draws the person from body.js, their equipment and the room with three.js.
import * as THREE from 'three'
import { createRig, loadBody, shapeBody } from './body'
import { MISTAKES, POSES, solve } from './poses'
import { LEAD, musclesOf } from './tension'

const { Vector3: V, Color, Matrix4, Quaternion } = THREE

// Muscles are grey until they work. Tendons, bones and the plain head, hands and feet are a little lighter.
const LOOK = /* glsl */`
  vec3 tone = vPart < 0.5 ? vec3(0.345, 0.372, 0.363) : vPart < 2.5 ? vec3(0.50, 0.53, 0.515) : vec3(0.385, 0.413, 0.403);
  float rough = 0.58;
  // Live tension: yellow is light work, orange is working, deep red is the hardest.
  float cover = smoothstep(0.0, 0.25, vHeat);
  vec3 hot = mix(vec3(0.93, 0.62, 0.12), vec3(0.93, 0.29, 0.02), smoothstep(0.25, 0.6, vHeat));
  hot = mix(hot, vec3(0.78, 0.02, 0.012), smoothstep(0.55, 0.95, vHeat));
  // The model carries its own shading: dark lines where two muscles meet.
  diffuseColor.rgb = mix(tone, hot, cover) * mix(0.30, 1.0, vShade);
`

// A muscle swells a little as it tightens.
const TENSE = /* glsl */`#include <begin_vertex>
  int own = int(look.x + 0.5);
  vHeat = position.z * leadSide >= 0.0 ? lead[own] : other[own];
  transformed += objectNormal * 0.35 * vHeat * vHeat;
  vPart = look.y;
  vShade = look.z / 255.0;
`

export async function createFigure(canvas, id, shape) {
  const person = await loadBody()
  const def = POSES[id]

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.toneMapping = THREE.NeutralToneMapping
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(24, 1, 10, 3000)
  scene.add(new THREE.HemisphereLight('#ffffff', '#a8988b', 1.15))
  const sun = new THREE.DirectionalLight('#fff4e6', 3.3)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -150, right: 150, top: 150, bottom: -150, near: 10, far: 700 })
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.9
  scene.add(sun, sun.target)
  // One soft light follows the camera, so no side is ever in the dark; another edges the body from behind.
  const fill = new THREE.DirectionalLight('#ffffff', 0.9), edge = new THREE.DirectionalLight('#dcebff', 2)
  scene.add(fill, fill.target, edge, edge.target)

  // Tension per muscle, on the leading side and the other one. Set on every frame.
  const lead = { value: new Float32Array(person.muscles.length) }, other = { value: new Float32Array(person.muscles.length) }
  const leadSide = { value: 1 }
  const bodyMaterial = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide })
  bodyMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { lead, other, leadSide })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 look;\nuniform float lead[${person.muscles.length}];\nuniform float other[${person.muscles.length}];\nuniform float leadSide;\nvarying float vHeat;\nvarying float vPart;\nvarying float vShade;`)
      .replace('#include <begin_vertex>', TENSE)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vHeat;\nvarying float vPart;\nvarying float vShade;')
      .replace('#include <color_fragment>', LOOK)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += hot * cover * vShade * 0.22 * smoothstep(0.5, 1.0, vHeat);')
  }
  const solid = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...more })
  const add = (geometry, material) => {
    const m = new THREE.Mesh(geometry, material)
    m.castShadow = m.receiveShadow = true
    m.matrixAutoUpdate = false
    scene.add(m)
    return m
  }

  // In a one-arm lift the other arm only supports, so its muscles stay neutral.
  const idle = def.weight === 'right' ? 'L' : ''
  const holding = (s) => solve(id, 0).arms[s].hold
  const shapeOf = (s) => {
    const hold = holding(s)
    if (['flat', 'wall', 'sideWall', 'down'].includes(hold)) return 'flat'
    if (['cup', 'spread', 'rest'].includes(hold)) return hold
    if (def.weight === 'across' || def.weight === 'hip') return 'press'
    return def.weight ? 'grip' : hold === 'fist' && !def.hold ? 'rest' : 'fist'
  }
  const rig = createRig(person, { R: shapeOf('R'), L: shapeOf('L') })
  const skin = new THREE.BufferGeometry()
  const look = person.look.slice()
  if (idle) for (let i = 0; i < person.count; i++) if (person.position[i * 3 + 2] < -17) look[i * 4] = 0
  const attribute = (name, array, size, normalized) => skin.setAttribute(name, new THREE.BufferAttribute(array, size, normalized))
  const position = new Float32Array(person.position.length)
  shapeBody(person, shape, position)
  attribute('position', position, 3)
  attribute('normal', person.normal, 4, true)
  attribute('skinIndex', person.skinIndex, 4)
  attribute('skinWeight', person.skinWeight, 4, true)
  attribute('look', look, 4)
  skin.setIndex(new THREE.BufferAttribute(person.faces, 1))
  const figure = new THREE.SkinnedMesh(skin, bodyMaterial)
  figure.castShadow = figure.receiveShadow = true
  figure.frustumCulled = false
  figure.bindMode = THREE.DetachedBindMode
  figure.bind(rig.skeleton, new Matrix4())
  scene.add(figure)

  const iron = solid('#1d2a24', { metalness: 0.3, roughness: 0.45 })
  const steel = solid('#c3ccc7', { metalness: 0.7, roughness: 0.35 })
  const greenPlate = solid(getComputedStyle(canvas).getPropertyValue('--fill').trim() || '#0f8f55', { roughness: 0.5 })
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
  if (def.frame) {
    // The end of a wall, seen as part of a doorway.
    const { x, half } = def.frame, wall = new THREE.MeshLambertMaterial({ color: '#c9d2cc', emissive: '#c9d2cc', emissiveIntensity: 0.22 })
    pieces([[box(52, 200, 2 * half - 1.6, x + 28, 100, 0), wall], [box(4, 200, 2 * half, x + 1, 100, 0), solid('#b08a5e')]])
  }
  if (def.wall) {
    // One-sided, so it never blocks the view from behind.
    const plane = new THREE.PlaneGeometry(130, 190)
    if (def.wall.x) plane.rotateY(def.wall.x > 0 ? -Math.PI / 2 : Math.PI / 2)
    plane.translate(def.wall.x ?? 0, 95, def.wall.z ?? 0)
    add(plane, new THREE.MeshLambertMaterial({ color: '#c9d2cc', emissive: '#c9d2cc', emissiveIntensity: 0.22 })).castShadow = false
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
  let width = 0, height = 0
  // Prepares the drawing off to the side, so opening an exercise does not freeze the page.
  await renderer.compileAsync(scene, camera)

  return {
    // Fewer dots, for a device that cannot keep up.
    ease() { renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25)); width = 0 },
    // Gives the figure someone else's measurements, or the same person's from another day.
    reshape(next) { shapeBody(person, next, position); skin.attributes.position.needsUpdate = true },
    // view: { yaw, pitch } in degrees and zoom; pulse 0 to 1 makes the red spots throb.
    draw(t, { yaw, pitch, zoom }, { breath = 0.5, tension, pulse = 0, ...pose } = {}) {
      const p = solve(id, t, pose)
      const [side, share] = LEAD[id] ?? ['R', 1]
      leadSide.value = (side === 'R') === !pose.mirrored ? 1 : -1
      person.muscles.forEach((name, i) => {
        const pull = tension?.[name] ?? (tension || !musclesOf(id).includes(name) ? 0 : 0.7)
        lead.value[i] = pull
        other.value[i] = pull * share
      })
      rig.pose(p, breath)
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
      // Setting the size throws the picture away, so only when it changed.
      if (w !== width || hgt !== height) renderer.setSize(width = w, height = hgt, false)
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
      edge.position.set(2 * centre.x - camera.position.x, centre.y + 260, 2 * centre.z - camera.position.z)
      edge.target.position.copy(centre)
      camera.updateProjectionMatrix()
      renderer.render(scene, camera)
    },
    dispose() {
      scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose() })
      sun.shadow.map?.dispose()
      rig.skeleton.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
