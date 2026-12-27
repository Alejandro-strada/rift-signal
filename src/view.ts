import * as T from 'three'
import { models } from './models'
import { world } from './world'
import { blocks, goals } from './map'
import type { State, EventFX, Input } from './types'
import { viewMotion } from './view-motion'

const V = T.Vector3
const glow = (color: number) =>
  new T.MeshBasicMaterial({ color, toneMapped: false })
// Soft emission from local, depth-tested sprites keeps the glow bounded to
// actual emitters without an additional render target / full screen blur.
function glowMap(smoke = false) {
  const size = 32
  const rgba = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = ((x + 0.5) / size) * 2 - 1
      const dy = ((y + 0.5) / size) * 2 - 1
      const r = Math.hypot(dx, dy)
      const organic = smoke
        ? 0.83 + 0.17 * Math.sin(dx * 16 + dy * 9) * Math.sin(dy * 15 - dx * 8)
        : 1
      const a = Math.round(
        255 * Math.max(0, 1 - r) ** (smoke ? 1.65 : 2.5) * organic,
      )
      const i = (y * size + x) * 4
      rgba[i] = rgba[i + 1] = rgba[i + 2] = 255
      rgba[i + 3] = a
    }
  }
  const map = new T.DataTexture(rgba, size, size)
  map.minFilter = map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}
function lightHalo(map: T.Texture, color: number, opacity: number) {
  return new T.Sprite(
    new T.SpriteMaterial({
      map,
      color,
      opacity,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  )
}
function terminals(scene: T.Scene, map: T.Texture) {
  const metal = new T.MeshStandardMaterial({
    color: 0x232d32,
    metalness: 0.62,
    roughness: 0.33,
  })
  const enamel = new T.MeshStandardMaterial({ color: 0xf15a13 })
  return goals.map(({ x, z }, i) => {
    const mat = glow(0xffba36)
    function part(geo: T.BufferGeometry, m: T.Material, y: number) {
      const mesh = new T.Mesh(geo, m)
      mesh.position.set(x, y, z)
      scene.add(mesh)
      mesh.castShadow = true
      mesh.receiveShadow = true
      return mesh
    }
    part(new T.RingGeometry(2.46, 2.55, 64), mat, 0.022).rotation.x =
      -Math.PI / 2
    if (i === 2) {
      part(new T.RingGeometry(1.3, 1.34, 64), mat, 0.024).rotation.x =
        -Math.PI / 2
      for (let n = 0; n < 8; n++) {
        const post = part(
          new T.CylinderGeometry(0.09, 0.12, 0.28, 8),
          metal,
          0.14,
        )
        post.position.x += Math.sin((n * Math.PI) / 4) * 2.5
        post.position.z += Math.cos((n * Math.PI) / 4) * 2.5
        part(
          new T.CylinderGeometry(0.08, 0.08, 0.07, 8),
          mat,
          0.31,
        ).position.set(post.position.x, 0.31, post.position.z)
      }
    } else {
      for (const [r, h, y, m] of [
        [0.65, 0.16, 0.08, metal],
        [0.42, 1.5, 0.85, enamel],
        [0.49, 0.44, 1.35, metal],
        [0.495, 0.13, 1.35, mat],
        [0.5, 0.1, 1.65, metal],
        [0.29, 0.08, 1.74, mat],
      ] as const)
        part(new T.CylinderGeometry(r, r, h, 8), m, y)
      for (const sign of [-1, 1])
        part(new T.BoxGeometry(0.12, 1.65, 0.32), metal, 0.89).position.x +=
          sign * 0.45
    }
    const halo = lightHalo(map, 0xffba36, 0.55)
    halo.position.set(x, i === 2 ? 0.22 : 1.45, z)
    halo.scale.setScalar(i === 2 ? 1.8 : 1.15)
    scene.add(halo)
    return { mat, halo }
  })
}
export async function view(canvas: HTMLCanvasElement) {
  const gl = new T.WebGLRenderer({
    canvas,
    antialias: !matchMedia('(pointer:coarse)').matches,
    powerPreference: 'high-performance',
  })
  gl.autoClear = false
  gl.toneMapping = T.ACESFilmicToneMapping
  gl.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene(),
    hands = new T.Scene(),
    cam = new T.PerspectiveCamera(70, 1, 0.06, 180),
    fp = new T.PerspectiveCamera(70, 1, 0.01, 5)
  const load = models()
  const glowTexture = glowMap()
  const smokeTexture = glowMap(true)
  const update = world(scene, blocks),
    relays = terminals(scene, glowTexture)
  const { gun, drone } = await load
  const motion = viewMotion()
  // Original fictional optical frame already exists in pulse.glb. The red dot is
  // drawn inside its unobstructed center and never changes the simulation ray.
  const reticle = new T.Group()
  reticle.position.set(0.19, -0.051, -0.286)
  const dot = new T.MeshBasicMaterial({
    color: 0xff1429,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  })
  reticle.add(new T.Mesh(new T.CircleGeometry(0.0021, 24), dot))
  const opticHalo = lightHalo(glowTexture, 0xff542b, 0.6)
  opticHalo.position.z = -0.0001
  opticHalo.scale.setScalar(0.013)
  reticle.add(opticHalo)
  reticle.visible = false
  gun.add(reticle)
  // The shared original drone and its central virtual hit volume remain the
  // same size. Variant identifiers are small add-on forms inside that volume.
  const scoutFin = new T.ConeGeometry(0.13, 0.35, 3)
  const scoutTrim = new T.MeshStandardMaterial({
    color: 0x7aa8bb,
    metalness: 0.47,
    roughness: 0.41,
  })
  const heavyPlate = new T.BoxGeometry(0.49, 0.18, 0.32)
  const heavySide = new T.BoxGeometry(0.22, 0.16, 0.32)
  const heavyTrim = new T.MeshStandardMaterial({
    color: 0xc8a464,
    metalness: 0.52,
    roughness: 0.42,
  })
  const stunGeometry = new T.TorusGeometry(0.4, 0.016, 5, 24)
  const stunMaterial = glow(0x73fff5)
  const bots = Array.from({ length: 5 }, () => {
    const node = drone.clone()
    // A GLTF clone shares materials. Clone its paint accents once per slot,
    // so a variant cannot recolor another drone (or the source model).
    const accent = new Map<T.MeshStandardMaterial, T.MeshStandardMaterial>()
    node.traverse((part) => {
      if (
        part instanceof T.Mesh &&
        part.material instanceof T.MeshStandardMaterial &&
        part.material.name === 'Rescue'
      ) {
        const original = part.material
        if (!accent.has(original)) accent.set(original, original.clone())
        part.material = accent.get(original)!
      }
    })
    const scout = new T.Group(),
      heavy = new T.Group()
    for (const sign of [-1, 1]) {
      const fin = new T.Mesh(scoutFin, scoutTrim)
      fin.position.set(sign * 0.38, 0.37, -0.08)
      fin.rotation.z = -sign * 0.33
      scout.add(fin)
      const side = new T.Mesh(heavySide, heavyTrim)
      side.position.set(sign * 0.43, 0.29, 0.08)
      heavy.add(side)
    }
    const plate = new T.Mesh(heavyPlate, heavyTrim)
    plate.position.set(0, 0.43, -0.02)
    heavy.add(plate)
    for (const part of [...scout.children, ...heavy.children]) {
      if (part instanceof T.Mesh) part.castShadow = part.receiveShadow = true
    }
    scout.visible = heavy.visible = false
    const lens = node.children.find((c) => c instanceof T.Sprite) as T.Sprite
    lens.material = lens.material.clone()
    const stun = new T.Mesh(stunGeometry, stunMaterial)
    stun.position.z = 0.45
    stun.visible = false
    const stunGlow = lightHalo(glowTexture, 0x58ffe9, 0.65)
    stunGlow.position.z = 0.46
    stunGlow.scale.setScalar(1.05)
    stunGlow.visible = false
    node.add(scout, heavy, stun, stunGlow)
    scene.add(node)
    return { node, lens, scout, heavy, stun, stunGlow, accent, kind: '' }
  })
  const pulseRingMaterial = new T.MeshBasicMaterial({
    color: 0x70fff0,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
  })
  const pulseRing = new T.Mesh(
    new T.RingGeometry(0.965, 1, 72),
    pulseRingMaterial,
  )
  pulseRing.rotation.x = -Math.PI / 2
  pulseRing.visible = false
  scene.add(pulseRing)
  let pulseAge = Infinity
  // Sliding shutters cover the illuminated capacitor bars as each bank discharges.
  const shutter = new T.InstancedMesh(
    new T.BoxGeometry(0.008, 0.008, 0.004),
    glow(0x283236),
    6,
  )
  const plate = new T.Object3D()
  for (let i = 0; i < 6; i++) {
    plate.position.set(0.21 - i * 0.008, -0.122, -0.212)
    plate.rotation.x = -0.384
    plate.updateMatrix()
    shutter.setMatrixAt(i, plate.matrix)
  }
  shutter.frustumCulled = false
  gun.add(shutter)
  const pulse = new T.Sprite(bots[0].lens.material.clone())
  pulse.visible = false
  scene.add(pulse)
  const debris = new T.InstancedMesh(
    new T.DodecahedronGeometry(0.12),
    new T.MeshStandardMaterial({ color: 0x4a3930 }),
    18,
  )
  debris.frustumCulled = false
  scene.add(debris)
  const bits = Array.from({ length: 18 }, () => ({ v: new V(), p: new V() }))
  const hurtAt = new V()
  let burst = 0,
    flinch = 0
  const sun = new T.DirectionalLight(0xffecd1, 2.7)
  sun.position.set(-3, 5, -2)
  hands.environment = scene.environment
  const flash = new T.PointLight(0xffae51, 0, 1.8)
  flash.position.set(0.19, -0.186, -0.98)
  gun.add(flash)
  const flare = new T.Mesh(new T.OctahedronGeometry(0.074), glow(0xffe297))
  flash.add(flare)
  const flashHalo = lightHalo(glowTexture, 0xff9d42, 0.65)
  flashHalo.scale.setScalar(0.38)
  flash.add(flashHalo)
  hands.add(gun, sun, new T.HemisphereLight(0xfff8ed, 0xc38765, 1.35))
  const sparks = new T.InstancedMesh(
    new T.BoxGeometry(0.036, 0.036, 0.115),
    glow(0xffc260),
    180,
  )
  sparks.frustumCulled = false
  scene.add(sparks)
  const pool = Array.from({ length: 180 }, () => ({
    v: new V(),
    p: new V(),
    life: 0,
  }))
  const dummy = new T.Object3D()
  const ray = new T.Mesh(
    new T.CylinderGeometry(0.005, 0.005, 1, 6),
    glow(0xff1429),
  )
  ray.material.transparent = true
  ray.material.opacity = 0.68
  ray.material.depthWrite = false
  scene.add(ray)
  // Four bounded tracer slots, two nested meshes each. They are only drawn for
  // a few frames and keep a compact luminous tail along the virtual shot path.
  const traceGeometry = new T.CylinderGeometry(1, 1, 1, 6)
  const traces = Array.from({ length: 4 }, () => {
    const node = new T.Group()
    const core = new T.MeshBasicMaterial({
      color: 0xb6fff3,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    })
    const mist = new T.MeshBasicMaterial({
      color: 0x3debdc,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    })
    const solid = new T.Mesh(traceGeometry, core)
    const soft = new T.Mesh(traceGeometry, mist)
    solid.scale.set(0.009, 1, 0.009)
    soft.scale.set(0.029, 1, 0.029)
    node.add(soft, solid)
    node.visible = false
    scene.add(node)
    return {
      node,
      core,
      mist,
      from: new V(),
      to: new V(),
      direction: new V(),
      length: 0,
      age: 0,
      active: false,
    }
  })
  const smoke = Array.from({ length: 12 }, () => {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: smokeTexture,
        color: 0x69645f,
        transparent: true,
        depthWrite: false,
        opacity: 0,
      }),
    )
    sprite.visible = false
    scene.add(sprite)
    return { sprite, age: 0, lifetime: 0, drift: new V() }
  })
  let traceIndex = 0,
    smokeIndex = 0,
    pending = false
  const shotOrigin = new V(),
    shotEye = new V(),
    fallback = new V(),
    shotHeading = new V()
  const shotEuler = new T.Euler(),
    shotRotation = new T.Quaternion()
  const enemyStart = new V(),
    enemyEnd = new V()
  let next = 0,
    beam = 0,
    q = -1,
    w = 0,
    h = 0,
    scale = 1
  const up = new V(0, 1, 0)
  function finishTrace(end: { x: number; y: number; z: number }) {
    if (!pending) return
    pending = false
    // Close hits should never show a streak beyond the visible impact.
    const eyeDistance = shotEye.distanceTo(end)
    if (eyeDistance < 0.42) return
    const trace = traces[traceIndex++ % traces.length]
    trace.active = trace.node.visible = false
    trace.from.copy(shotOrigin)
    if (eyeDistance < 1.25) trace.from.lerp(shotEye, 1 - eyeDistance / 1.25)
    trace.to.copy(end)
    trace.direction.subVectors(trace.to, trace.from)
    trace.length = trace.direction.length()
    if (trace.length < 0.15 || trace.direction.dot(shotHeading) <= 0) return
    trace.direction.divideScalar(trace.length)
    trace.node.quaternion.setFromUnitVectors(up, trace.direction)
    trace.age = 0
    trace.active = true
  }
  function event(e: EventFX, p: State['player']) {
    if (e.kind === 'pulse') {
      pulseRing.position.set(e.pos.x, 0.045, e.pos.z)
      pulseAge = 0
    }
    if (e.kind === 'fire') {
      if (pending) finishTrace(fallback)
      motion.fire()
      shotEye.copy(e.pos)
      shotEuler.set(p.pitch, p.yaw, 0, 'YXZ')
      shotRotation.setFromEuler(shotEuler)
      shotHeading.set(0, 0, -1).applyQuaternion(shotRotation)
      // Convert the current visible first-person emitter pose into scene coordinates.
      // The trace is cosmetic; the simulator still decides every virtual hit.
      shotOrigin.copy(flash.position)
      gun.localToWorld(shotOrigin)
      const perspective =
        Math.tan((cam.fov * Math.PI) / 360) / Math.tan((fp.fov * Math.PI) / 360)
      shotOrigin.x *= perspective
      shotOrigin.y *= perspective
      shotOrigin.applyQuaternion(shotRotation).add(shotEye)
      fallback.copy(shotEye).addScaledVector(shotHeading, 14)
      pending = true
      if (e.end) finishTrace(e.end)
    }
    if (e.kind === 'hit' || e.kind === 'kill' || e.kind === 'impact')
      finishTrace(e.pos)
    if (e.kind === 'hit') {
      flinch = 0.16
      hurtAt.copy(e.pos)
    }
    if (e.kind === 'kill') {
      burst = 1
      pulse.position.copy(e.pos)
      for (let i = 0; i < 3 + Math.max(0, q); i++) {
        const puff = smoke[smokeIndex++ % smoke.length]
        puff.age = 0
        puff.lifetime = 0.72 + Math.random() * 0.38
        puff.sprite.position.copy(e.pos)
        puff.sprite.position.x += (Math.random() - 0.5) * 0.35
        puff.sprite.position.z += (Math.random() - 0.5) * 0.35
        puff.drift.set(
          (Math.random() - 0.5) * 0.7,
          0.45 + Math.random() * 0.5,
          (Math.random() - 0.5) * 0.7,
        )
      }
      for (const bit of bits) {
        bit.p.copy(e.pos)
        bit.v.randomDirection().multiplyScalar(2 + Math.random() * 4)
        bit.v.y += 1
      }
    }
    if (e.kind === 'enemy') {
      enemyStart.copy(e.pos)
      enemyEnd.copy(e.end ?? p)
      ray.position.lerpVectors(enemyStart, enemyEnd, 0.5)
      ray.scale.y = enemyStart.distanceTo(enemyEnd)
      ray.quaternion.setFromUnitVectors(
        up,
        enemyEnd.sub(enemyStart).normalize(),
      )
      beam = 0.075
    }
    if (['kill', 'hit', 'impact'].includes(e.kind)) {
      const boom = e.kind === 'kill'
      for (let i = 0; i < (boom ? 18 : 3) * (q + 1); i++) {
        const s = pool[next++ % pool.length]
        s.p.copy(e.pos)
        s.v.randomDirection().multiplyScalar(Math.random() * 7 + 2)
        s.life = (boom ? 0.55 : 0.18) * Math.random() + 0.07
      }
    }
  }
  function render(
    s: State,
    input: Input,
    dt: number,
    quality: number,
    reduced: boolean,
    res: number,
  ) {
    const p = s.player,
      t = s.time
    if (
      q !== quality ||
      w !== innerWidth ||
      h !== innerHeight ||
      scale !== res
    ) {
      q = quality
      scale = res
      w = innerWidth
      h = innerHeight
      gl.shadowMap.enabled = q > 0
      gl.setPixelRatio(
        Math.min(devicePixelRatio, [1, 1, 1.25, 1.6][q]) *
          [0.68, 0.85, 1, 1][q] *
          res,
      )
      gl.setSize(w, h, false)
      cam.aspect = fp.aspect = w / h
      cam.far = [120, 145, 175, 190][q]
      fp.updateProjectionMatrix()
      cam.updateProjectionMatrix()
    }
    update(t, q)
    relays.forEach(({ mat, halo }, i) => {
      const active = i === s.stage
      const complete = i < s.stage
      const color = complete ? 0x42ffd2 : active ? 0xffcb33 : 0x706052
      mat.color.setHex(color)
      halo.material.color.copy(mat.color)
      halo.visible = active || complete
      const restoring = active && s.relayActive
      halo.material.opacity = restoring
        ? reduced
          ? 0.68
          : 0.68 + 0.12 * Math.sin(t * 4)
        : active
          ? 0.58
          : 0.28
    })
    bots.forEach((bot, i) => {
      const d = s.drones[i],
        m = bot.node
      m.visible = !!d
      if (d) {
        m.position.copy(d)
        const kind = d.kind ?? 'standard'
        if (bot.kind !== kind) {
          bot.kind = kind
          bot.scout.visible = kind === 'scout'
          bot.heavy.visible = kind === 'heavy'
          const paint =
            kind === 'scout' ? 0x6d9dae : kind === 'heavy' ? 0xc9a25a : 0xed5114
          for (const material of bot.accent.values())
            material.color.setHex(paint)
        }
        const stunned = (d.stunned ?? 0) > 0
        bot.lens.visible = !stunned
        bot.lens.scale.setScalar(d.lock ? 2.3 : 1.13)
        bot.stun.visible = bot.stunGlow.visible = stunned
        bot.stunGlow.material.opacity = reduced
          ? 0.5
          : 0.5 + 0.12 * Math.sin(t * 8 + i)
        const recoil =
          m.position.distanceToSquared(hurtAt) < 0.7 ? flinch * 2 : 0
        m.rotation.set(
          recoil + (stunned ? 0 : 0.04 * Math.sin(t * 4 + i)),
          Math.atan2(p.x - d.x, p.z - d.z),
          stunned
            ? 0
            : Math.sin(t * 3 + i) *
                (kind === 'scout' ? 0.15 : kind === 'heavy' ? 0.06 : 0.105),
          'YXZ',
        )
      }
    })
    pulseRing.visible = pulseAge < 0.8
    if (pulseRing.visible) {
      const phase = Math.min(1, pulseAge / 0.58)
      pulseRing.scale.setScalar(
        reduced ? 14 : 0.8 + 13.2 * (1 - (1 - phase) ** 2),
      )
      pulseRingMaterial.opacity =
        Math.max(0, 1 - pulseAge / 0.8) * (reduced ? 0.25 : 0.62)
      pulseAge += dt
    }
    shutter.count =
      6 - Math.ceil(p.reload ? 6 * (1 - p.reload / 1.35) : p.ammo / 4)
    flinch = Math.max(0, flinch - dt)
    burst = Math.max(0, burst - dt)
    pulse.visible = burst > 0.68
    pulse.scale.setScalar(2 + (1 - burst) * 14)
    pulse.material.opacity = Math.max(0, (burst - 0.68) * 3)
    debris.count = 0
    if (burst > 0)
      for (const bit of bits) {
        bit.v.y -= dt * 17
        bit.p.addScaledVector(bit.v, dt)
        if (bit.p.y < 0.06) {
          bit.p.y = 0.06
          bit.v.y *= -0.36
          bit.v.multiplyScalar(0.7)
        }
        dummy.position.copy(bit.p)
        dummy.rotation.set(bit.v.x + burst * 8, bit.v.z + burst * 11, burst * 4)
        dummy.scale.set(1, 0.43, 1.6).multiplyScalar(Math.min(1, burst * 4))
        dummy.updateMatrix()
        debris.setMatrixAt(debris.count++, dummy.matrix)
      }
    if (debris.count) debris.instanceMatrix.needsUpdate = true
    sparks.count = 0
    for (const a of pool)
      if (a.life > 0) {
        a.life -= dt
        a.v.y -= dt * 12
        a.p.addScaledVector(a.v, dt)
        dummy.position.copy(a.p)
        dummy.scale.setScalar(Math.min(1, a.life * 9))
        dummy.lookAt(a.p.x + a.v.x, a.p.y + a.v.y, a.p.z + a.v.z)
        dummy.updateMatrix()
        sparks.setMatrixAt(sparks.count++, dummy.matrix)
      }
    if (sparks.count) sparks.instanceMatrix.needsUpdate = true
    if (pending) finishTrace(fallback)
    for (const trace of traces) {
      trace.node.visible = trace.active
      if (!trace.active) continue
      const life = 0.105
      const phase = trace.age / life
      const head = reduced
        ? trace.length
        : Math.min(trace.length, (phase + 0.3) * trace.length)
      const tail = Math.max(0, head - Math.min(trace.length, reduced ? 2 : 6))
      trace.node.position
        .copy(trace.from)
        .addScaledVector(trace.direction, (head + tail) * 0.5)
      trace.node.scale.y = Math.max(0.02, head - tail)
      trace.core.opacity = (1 - phase) * (reduced ? 0.45 : 0.92)
      trace.mist.opacity = (1 - phase) * (reduced ? 0.09 : 0.3)
      trace.age += dt
      if (trace.age >= life) trace.active = false
    }
    for (const puff of smoke) {
      const active = puff.age < puff.lifetime
      puff.sprite.visible = active && !reduced
      if (!active) continue
      const phase = puff.age / puff.lifetime
      puff.sprite.position.addScaledVector(puff.drift, dt)
      puff.sprite.scale.setScalar(0.65 + 1.9 * phase)
      puff.sprite.material.opacity =
        Math.min(1, phase * 6) * (1 - phase) ** 1.4 * 0.45
      puff.age += dt
    }
    ray.visible = beam > 0
    beam -= dt
    const m = motion.update(p, input, dt, reduced)
    const reload = Math.sin((Math.PI * p.reload) / 1.35)
    const breath = reduced
      ? 0
      : 0.002 * Math.sin(t * 2) * (1 - m.ads) * (1 - m.sprint)
    cam.position.set(p.x, p.y + m.cameraBob, p.z)
    // Presentation-only impulse: input and simulation coordinates remain untouched.
    cam.rotation.set(p.pitch + m.cameraKick, p.yaw + m.cameraYaw, 0, 'YXZ')
    if (cam.fov !== m.fov) {
      cam.fov = m.fov
      cam.updateProjectionMatrix()
    }
    const lowered = 0.14 * m.sprint + 0.22 * m.dive
    const hip = 1 - m.ads
    gun.position.set(
      0.029 * hip - 0.19 * m.ads + m.bobX + m.swayX + 0.05 * m.sprint,
      -0.081 * hip + 0.051 * m.ads + 0.08 * reload + m.bobY + m.swayY + breath - lowered,
      -0.155 * hip - 0.04 * m.ads + m.kick * 0.028 + 0.045 * m.sprint,
    )
    gun.rotation.set(
      (0.221 + 0.036 * m.kick) * hip -
        reload * 0.1 +
        0.13 * m.sprint +
        0.16 * m.dive +
        m.swayY,
      0.117 * hip - 0.16 * reload - m.swayX - 0.13 * m.sprint,
      -0.27 * reload + 0.15 * m.sprint + 0.21 * m.dive,
    )
    reticle.visible = m.ads > 0.72
    const sightFade = Math.min(1, Math.max(0, (m.ads - 0.72) / 0.28))
    dot.opacity = sightFade
    opticHalo.material.opacity = sightFade * 0.65
    flash.intensity = q && m.flash && !reduced ? 2.6 : 0
    flare.visible = m.flash
    flare.scale.setScalar(reduced ? 0.4 : 0.82)
    flare.rotation.z = reduced ? 0 : t * 70
    flashHalo.visible = m.flash && !reduced
    gl.clear()
    gl.render(scene, cam)
    gl.clearDepth()
    gl.render(hands, fp)
    return cam
  }
  return {
    render,
    event,
    ...(import.meta.env.DEV
      ? {
          debugMetrics() {
            const materials = new Set<T.Material>()
            for (const root of [scene, hands])
              root.traverse((object) => {
                if ('material' in object) {
                  const material = (object as T.Mesh).material
                  for (const item of Array.isArray(material)
                    ? material
                    : [material])
                    materials.add(item)
                }
              })
            return {
              ...gl.info.memory,
              materials: materials.size,
              programs: gl.info.programs?.length ?? 0,
            }
          },
        }
      : {}),
    reset() {
      burst = flinch = beam = 0
      motion.reset()
      pulseAge = Infinity
      pulseRing.visible = false
      pending = false
      for (const trace of traces) trace.active = trace.node.visible = false
      for (const puff of smoke) {
        puff.lifetime = 0
        puff.sprite.visible = false
      }
      pool.forEach((a) => (a.life = 0))
    },
  }
}
