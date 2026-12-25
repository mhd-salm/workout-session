// Draws the person from body.js, their equipment and the room with three.js.
import * as THREE from 'three'
import { correction, createRig, loadBody } from './body'
import { MISTAKES, POSES, solve } from './poses'
import { LEAD, musclesOf } from './tension'

const { Vector3: V, Color, Matrix4, Quaternion } = THREE

// Skin, hair, brows, lips, shorts and shoes are coloured by where they sit on the body.
const LOOK = /* glsl */`
  vec3 q = vRest;
  float grain = sin(q.x * 9.1 + q.y * 13.7) * sin(q.y * 11.3 - q.z * 12.9) * sin(q.z * 8.7 + q.x * 6.1);
  float fine = sin(q.x * 31.0 + q.z * 17.0) * sin(q.y * 27.0 + q.z * 23.0);
  vec3 tone = vec3(0.56, 0.325, 0.22);
  float crease = clamp((vLook.y - 0.5) * 2.0, -1.0, 1.0);
  tone *= 1.0 - 0.48 * smoothstep(0.03, 0.6, crease) + 0.2 * smoothstep(0.02, 0.5, -crease);
  tone = mix(tone, tone * vec3(1.05, 0.86, 0.82), 0.5 + 0.5 * grain * 0.5);
  float rough = 0.52 + 0.05 * grain;
  // Head
  vec3 h = q - eye;
  float side = abs(q.z);
  if (vLook.x < 0.5 && h.y > -14.0) {
    float line = mix(-4.2, 5.3, smoothstep(-13.5, -2.5, h.x)) + 1.1 * smoothstep(3.5, 6.5, side) * smoothstep(-9.0, -3.0, h.x);
    float ear = smoothstep(7.35, 7.7, side) * (1.0 - smoothstep(1.4, 2.4, h.y));
    float hair = smoothstep(line - 0.35, line + 0.35, h.y + 0.25 * fine) * (1.0 - ear);
    float brow = smoothstep(0.0, 0.3, 0.55 - abs(h.y - 1.8 - 0.35 * sin(clamp((side - 1.6) / 4.0, 0.0, 1.0) * 3.0) + 0.0)) * smoothstep(1.2, 1.7, side) * (1.0 - smoothstep(4.6, 5.4, side)) * step(-2.0, h.x);
    float stubble = smoothstep(-3.6, -6.0, h.y) * smoothstep(-8.0, -5.0, h.x) * (1.0 - smoothstep(-11.0, -12.5, h.y)) * step(-13.0, h.y);
    float lips = smoothstep(1.0, 0.75, length(vec2((side) / 2.5, (h.y + lipY) / 0.85))) * step(0.0, h.x);
    tone = mix(tone, vec3(0.20, 0.125, 0.09), 0.22 * stubble * (1.0 - lips));
    tone = mix(tone, vec3(0.50, 0.20, 0.16), 0.55 * lips);
    tone = mix(tone, vec3(0.035, 0.022, 0.016) * (1.0 + 0.5 * fine), max(hair * 0.96, brow * 0.85));
    rough = mix(rough, 0.85, hair);
  }
  if (vLook.x > 0.5 && vLook.x < 1.5) {
    float seam = smoothstep(0.35, 0.15, abs(q.y - hem.x - 1.6)) + smoothstep(hem.y - 3.4, hem.y - 3.1, q.y);
    float stripe = smoothstep(0.9, 0.7, abs(q.x - 0.8)) * step(12.0, side);
    tone = mix(vec3(0.030, 0.062, 0.050), vec3(0.018, 0.038, 0.031), clamp(seam, 0.0, 1.0));
    tone = mix(tone, vec3(0.06, 0.40, 0.24), stripe);
    rough = 0.88;
  } else if (vLook.x > 1.5) {
    float sole = 1.0 - smoothstep(hem.z + 1.9, hem.z + 2.1, q.y);
    float sock = smoothstep(hem.z + 7.4, hem.z + 7.6, q.y);
    float lace = smoothstep(0.1, 0.3, sin(q.x * 4.2)) * smoothstep(1.7, 1.4, abs(side - 19.3)) * smoothstep(5.0, 6.0, q.x) * (1.0 - smoothstep(12.5, 13.2, q.x)) * step(hem.z + 4.0, q.y);
    tone = mix(vec3(0.045, 0.055, 0.052), vec3(0.72, 0.75, 0.73), max(max(sole, sock), lace));
    rough = 0.8;
  }
  diffuseColor.rgb = tone;
  // Live tension: pale yellow is light work, orange is working, deep red is the hardest.
  // Crisp edges with a thin dark outline, so each muscle reads as its own shape.
  float heat = vHeat.y / max(vHeat.z, 0.001);
  float cover = smoothstep(0.26, 0.40, vHeat.x) * smoothstep(0.0, 0.3, heat);
  float rim = smoothstep(0.14, 0.28, vHeat.x) * (1.0 - smoothstep(0.34, 0.5, vHeat.x)) * smoothstep(0.0, 0.3, heat);
  vec3 hot = mix(vec3(0.93, 0.66, 0.16), vec3(0.93, 0.33, 0.03), smoothstep(0.25, 0.6, heat));
  hot = mix(hot, vec3(0.80, 0.025, 0.015), smoothstep(0.55, 0.95, heat));
  float depth = 1.0 - 0.62 * smoothstep(0.02, 0.5, crease) + 0.15 * smoothstep(0.02, 0.5, -crease);
  float cloth = step(0.5, vLook.x) * 0.35;
  diffuseColor.rgb = mix(diffuseColor.rgb, hot * depth, cover * (0.55 + 0.45 * smoothstep(0.1, 0.6, heat)) * (1.0 - cloth));
  diffuseColor.rgb *= 1.0 - 0.3 * rim * (1.0 - cloth);
`

// Each spot belongs to up to two muscles. A muscle also swells a little as it tightens.
const TENSE = /* glsl */`#include <begin_vertex>
  int m1 = int(muscle.x + 0.5), m2 = int(muscle.z + 0.5);
  bool leads = position.z * leadSide >= 0.0;
  vec2 share = muscle.yw / 255.0;
  vec2 pull = leads ? vec2(lead[m1], lead[m2]) : vec2(other[m1], other[m2]);
  share *= step(0.001, pull);
  vHeat = vec3(max(share.x, share.y), dot(share, pull), share.x + share.y);
  transformed += objectNormal * 0.5 * dot(share, pull * pull) * step(look.x, 0.001);
  vLook = vec2(look.x * 255.0, look.y);
  vRest = position;
`

export async function createFigure(canvas, id, changed) {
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
  const eyeAt = person.joints.eyeR
  const bodyMaterial = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide })
  bodyMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      lead, other, leadSide, eye: { value: new V(eyeAt[0], eyeAt[1], 0) },
      hem: { value: new V(-13, 17.5, person.floor) }, lipY: { value: 6.6 },
    })
    shader.vertexShader = shader.vertexShader
      
.replace('#include <common>', `#include <common>\nattribute vec4 muscle;\nattribute vec2 look;\nuniform float lead[${person.muscles.length}];\nuniform float other[${person.muscles.length}];\nuniform float leadSide;\nvarying vec3 vHeat;\nvarying vec2 vLook;\nvarying vec3 vRest;`)
      .replace('#include <begin_vertex>', TENSE)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float lipY;\nuniform vec3 eye;\nuniform vec3 hem;\nvarying vec3 vHeat;\nvarying vec2 vLook;\nvarying vec3 vRest;')
      .replace('#include <color_fragment>', LOOK)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += hot * cover * (1.0 - cloth) * 0.28 * smoothstep(0.55, 1.0, heat);')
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
  const count = person.count, muscle = person.muscle.slice()
  if (idle) for (let i = 0; i < count; i++) if (person.position[i * 3 + 2] < -17) muscle.fill(0, i * 4, i * 4 + 4)
  const attribute = (name, array, size, normalized) => skin.setAttribute(name, new THREE.BufferAttribute(array, size, normalized))
  attribute('position', person.position, 3)
  attribute('normal', person.normal, 3)
  attribute('skinIndex', person.skinIndex, 4)
  attribute('skinWeight', person.skinWeight, 4, true)
  attribute('look', person.look, 2, true)
  attribute('muscle', muscle, 4)
  skin.setIndex(new THREE.BufferAttribute(person.faces, 1))
  // Skin corrections at a few moments of the movement, blended in between.
  const steps = def.hold ? [0] : def.loop ? [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1] : [0, 0.25, 0.5, 0.75, 1]
  const sets = (MISTAKES[id] ? [0, 1] : [0]).flatMap((wrong) => (def.alternate ? [false, true] : [false]).map((mirrored) => ({ wrong, mirrored })))
  const blank = new Float32Array(count * 3)
  for (const kind of ['position', 'normal']) skin.morphAttributes[kind] = sets.flatMap(() => steps.map(() => new THREE.BufferAttribute(blank, 3)))
  let closed = false
  const prepare = async (wrong) => {
    const made = []
    for (const [n, set] of sets.entries()) {
      if (set.wrong !== wrong) continue
      for (const [k, t] of steps.entries()) {
        rig.pose(solve(id, t, set))
        made.push([n * steps.length + k, correction(person, rig.bones)])
        // Let the page breathe, so opening an exercise never freezes it.
        await new Promise((done) => setTimeout(done))
        if (closed) return
      }
    }
    for (const [at, fix] of made) for (const kind of ['position', 'normal']) skin.morphAttributes[kind][at] = new THREE.BufferAttribute(fix[kind], 3)
    // Sends the new offsets to the graphics card with the next picture.
    skin.dispose()
  }
  await prepare(0)
  // The mistake is prepared the first time it is shown.
  let mistake
  skin.morphTargetsRelative = true
  const figure = new THREE.SkinnedMesh(skin, bodyMaterial)
  const blend = (t, wrong, mirrored) => {
    const at = Math.min(1, Math.max(0, t)) * (steps.length - 1)
    sets.forEach((set, i) => steps.forEach((_, k) => {
      const share = !!mirrored === set.mirrored ? (set.wrong ? wrong : 1 - wrong) : 0
      figure.morphTargetInfluences[i * steps.length + k] = share * (steps.length === 1 ? 1 : Math.max(0, 1 - Math.abs(at - k)))
    }))
  }
  figure.castShadow = figure.receiveShadow = true
  figure.frustumCulled = false
  figure.bindMode = THREE.DetachedBindMode
  figure.bind(rig.skeleton, new Matrix4())
  scene.add(figure)

  const eyeball = new THREE.MeshStandardMaterial({ roughness: 0.18 })
  eyeball.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vEye;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEye = normalize(position);')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vEye;')
      .replace('#include <color_fragment>', 'float r = vEye.x > 0.0 ? length(vEye.yz) : 1.0;\ndiffuseColor.rgb = mix(vec3(0.01), mix(vec3(0.075, 0.034, 0.018), vec3(0.5, 0.46, 0.43), smoothstep(0.50, 0.58, r)), smoothstep(0.2, 0.25, r));\ndiffuseColor.rgb *= 1.0 - 0.6 * smoothstep(0.05, 0.5, vEye.y);')
  }
  const eyes = ['eyeR', 'eyeL'].map((name) => [rig.joints[name], add(new THREE.SphereGeometry(1.4, 28, 20), eyeball)])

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

  return {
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
      if (pose.wrong > 0) mistake ??= prepare(1).then(() => { if (!closed) changed?.() })
      rig.pose(p, breath)
      blend(t, pose.wrong ?? 0, pose.mirrored)
      for (const [at, eye] of eyes) {
        eye.matrix.copy(rig.bones.head.matrixWorld).multiply(m.makeTranslation(at))
        eye.matrixWorldNeedsUpdate = true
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
      edge.position.set(2 * centre.x - camera.position.x, centre.y + 260, 2 * centre.z - camera.position.z)
      edge.target.position.copy(centre)
      camera.updateProjectionMatrix()
      renderer.render(scene, camera)
    },
    // Resolves when the mistake's skin is ready too.
    ready: () => (mistake ??= prepare(1).then(() => { if (!closed) changed?.() })),
    dispose() {
      closed = true
      scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose() })
      sun.shadow.map?.dispose()
      rig.skeleton.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
