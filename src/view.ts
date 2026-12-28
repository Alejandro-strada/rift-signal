import { rifle } from './rifle'
import { sentries } from './sentry'
import { finish } from './finish'
import { infantry } from './infantry'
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
function glowMap(smoke = false, burst = false) {
  const size = burst ? 96 : 32
  const rgba = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = ((x + 0.5) / size) * 2 - 1
      const dy = ((y + 0.5) / size) * 2 - 1
      const r = Math.hypot(dx, dy)
      const organic = smoke
        ? 0.83 + 0.17 * Math.sin(dx * 16 + dy * 9) * Math.sin(dy * 15 - dx * 8)
        : 1
      const angle = Math.atan2(dy, dx)
      const radius = burst
        ? 0.24 +
          0.58 * Math.abs(Math.sin(angle * 3)) ** 8 +
          0.16 * Math.cos(angle * 7)
        : 1
      const a = Math.round(
        255 *
          Math.max(0, 1 - r / radius) ** (burst ? 0.6 : smoke ? 1.65 : 2.5) *
          organic,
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
  return goals.map(({ x, z }, i) => {
    const mat = glow(0xffba36)
    const ring = mat.clone()
    ring.transparent = true
    ring.opacity = i === 2 ? 1 : 0.48
    ring.depthWrite = false
    scene.traverse((mesh) => {
      if (!(mesh instanceof T.Mesh)) return
      if (mesh.material.name === 'Zone' + i) mesh.material = ring
      if (mesh.material.name === 'Beacon' + i) mesh.material = mat
    })
    const halo = lightHalo(map, 0xffba36, 0.55)
    halo.position.set(x, i === 2 ? 0.22 : 1.45, z)
    halo.scale.setScalar(i === 2 ? 1.8 : 1.15)
    scene.add(halo)
    return { mat, halo, ring }
  })
}
export async function view(canvas: HTMLCanvasElement) {
  const gl = new T.WebGLRenderer({
    canvas,
    antialias: !matchMedia('(pointer:coarse)').matches,
    powerPreference: 'high-performance',
  })
  gl.autoClear = false
  const grade = finish(gl)
  gl.toneMapping = T.ACESFilmicToneMapping
  gl.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene(),
    hands = new T.Scene(),
    cam = new T.PerspectiveCamera(70, 1, 0.06, 180),
    fp = new T.PerspectiveCamera(70, 1, 0.01, 5)
  const load = models(gl)
  const glowTexture = glowMap()
  const smokeTexture = glowMap(true)
  const assets = await load
  const { gun, rig, environment } = assets
  hands.environment = environment
  hands.environmentIntensity = 0.32
  const support = gun.getObjectByName('Support')!
  const magazine = gun.getObjectByName('Magazine')!
  const yard = world(scene, blocks, assets),
    relays = terminals(scene, glowTexture)

  const motion = viewMotion()
  const vx = rifle(assets.carbine, assets.sight)
  hands.add(vx.root)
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
  const campaign = infantry(scene, glowTexture, rig)
  const assault = sentries(scene, assets.sentry, gun, glowTexture)
  let soldiers = campaign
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
  const sun = new T.DirectionalLight(0xdaf4ff, 2.05)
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
  hands.add(gun, sun, new T.HemisphereLight(0xb9e6ff, 0x756557, 1.05))
  const sparks = new T.InstancedMesh(
    new T.BoxGeometry(0.036, 0.036, 0.115),
    glow(0xffffff),
    180,
  )
  sparks.frustumCulled = false
  scene.add(sparks)
  const brass = new T.MeshStandardMaterial({
    color: 0xebae58,
    roughness: 0.31,
    metalness: 0.74,
  })
  const shell = new T.CylinderGeometry(0.007, 0.008, 0.038, 10)
  const cases = Array.from({ length: 8 }, () => {
    const mesh = new T.Mesh(shell, brass)
    mesh.visible = false
    hands.add(mesh)
    return { mesh, velocity: new V(), age: 1 }
  })
  let caseIndex = 0
  const pool = Array.from({ length: 180 }, () => ({
    color: new T.Color(),
    v: new V(),
    p: new V(),
    life: 0,
  }))
  const dummy = new T.Object3D()
  // Reuse one short-lived light for the latest hostile shot. The soft halo
  // affects only the emitter, avoiding full-frame bloom across the HUD.
  const fireLight = new T.PointLight(0xff852b, 0, 3.7)
  const fireHalo = lightHalo(glowTexture, 0xff6218, 0.86)
  const burst = lightHalo(glowMap(false, true), 0xffecad, 1)
  const ignition = lightHalo(burst.material.map!, 0xffe19d, 0.95)
  flash.add(ignition)
  const hotSmoke = new T.Color(0xff822c)
  fireHalo.visible = burst.visible = false
  scene.add(fireLight, fireHalo, burst)
  // Independent banks prevent simultaneous hostile fire from erasing player shots.
  const traceGeometry = new T.CylinderGeometry(0.43, 1, 1, 6)
  const traces = Array.from({ length: 8 }, (_, index) => {
    const hostile = index >= 4
    const node = new T.Group()
    const core = new T.MeshBasicMaterial({
      color: hostile ? 0xfff5c3 : 0xb6fff3,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    })
    const mist = new T.MeshBasicMaterial({
      color: hostile ? 0xff660e : 0x3debdc,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    })
    const solid = new T.Mesh(traceGeometry, core)
    const soft = new T.Mesh(traceGeometry, mist)
    solid.scale.set(0.009, 1, 0.009)
    soft.scale.set(0.029, 1, 0.029)
    if (hostile) {
      solid.scale.set(0.012, 1, 0.012)
      soft.scale.set(0.034, 1, 0.034)
    }
    node.add(soft, solid)
    node.visible = false
    scene.add(node)
    return {
      hostile,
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
    return { sprite, age: 0, lifetime: 0, drift: new V(), muzzle: false }
  })
  let traceIndex = 0,
    enemyTraceIndex = 0,
    smokeIndex = 0,
    pending = false
  const shotOrigin = new V(),
    shotEye = new V(),
    fallback = new V(),
    shotHeading = new V()
  const shotEuler = new T.Euler(),
    shotRotation = new T.Quaternion()
  const enemyStart = new V()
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
    const trace = traces[traceIndex++ % 4]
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
      const casing = cases[caseIndex++ % cases.length]
      casing.age = 0
      casing.mesh.scale.setScalar(vx.root.visible ? 0.61 : 1)
      casing.mesh.rotation.set(0, 0, 1.6)
      casing.mesh.position.set(0.25, -0.17, -0.43)
      if (vx.root.visible) vx.port.getWorldPosition(casing.mesh.position)
      else gun.localToWorld(casing.mesh.position)
      casing.velocity.set(
        1.45 + Math.random() * 0.45,
        1.1 + Math.random() * 0.4,
        0.12,
      )
      const gas = smoke[smokeIndex++ % smoke.length]
      gas.muzzle = true
      gas.age = 0
      gas.lifetime = 0.28
      gas.sprite.position.copy(e.pos)
      gas.drift.set(0.07, 0.38, 0)
      shotEye.copy(e.pos)
      shotEuler.set(p.pitch, p.yaw, 0, 'YXZ')
      shotRotation.setFromEuler(shotEuler)
      shotHeading.set(0, 0, -1).applyQuaternion(shotRotation)
      // Convert the current visible first-person emitter pose into scene coordinates.
      // The trace is cosmetic; the simulator still decides every virtual hit.
      flash.getWorldPosition(shotOrigin)
      const perspective =
        Math.tan((cam.fov * Math.PI) / 360) / Math.tan((fp.fov * Math.PI) / 360)
      shotOrigin.x *= perspective
      shotOrigin.y *= perspective
      shotOrigin.applyQuaternion(shotRotation).add(shotEye)
      gas.sprite.position.copy(shotOrigin).addScaledVector(shotHeading, 0.55)
      fallback.copy(shotEye).addScaledVector(shotHeading, 14)
      pending = true
      if (e.end) finishTrace(e.end)
    }
    if (e.kind === 'hit' || e.kind === 'kill' || e.kind === 'impact')
      finishTrace(e.pos)
    soldiers.event(e)
    if (e.surface === 'concrete') {
      const dust = smoke[smokeIndex++ % smoke.length]
      dust.age = 0
      dust.muzzle = false
      dust.lifetime = 0.53
      dust.sprite.position.copy(e.pos)
      dust.drift.set(0.12, 0.78, -0.04)
    }
    if (e.kind === 'kill') {
      for (let i = 0; i < 2; i++) {
        const puff = smoke[smokeIndex++ % smoke.length]
        puff.muzzle = false
        puff.age = 0
        puff.lifetime = 0.72 + Math.random() * 0.38
        puff.sprite.position.set(e.pos.x, 0.09, e.pos.z)
        puff.sprite.position.x += (Math.random() - 0.5) * 0.35
        puff.sprite.position.z += (Math.random() - 0.5) * 0.35
        puff.drift.set(
          (Math.random() - 0.5) * 0.7,
          0.45 + Math.random() * 0.5,
          (Math.random() - 0.5) * 0.7,
        )
      }
    }
    if (e.kind === 'enemy') {
      enemyStart.copy(e.pos)
      soldiers.muzzle(e.enemyId, enemyStart)
      fireLight.position.copy(enemyStart)
      fireHalo.position.copy(enemyStart)
      burst.position.copy(enemyStart)
      burst.material.rotation = Math.random() * Math.PI
      const trace = traces[4 + (enemyTraceIndex++ % 4)]
      trace.from.copy(enemyStart)
      trace.direction.subVectors(e.end ?? p, enemyStart)
      // Stop short of the camera to avoid a full-screen near-plane flare.
      trace.length = trace.direction.length() - 0.85
      trace.direction.normalize()
      trace.node.quaternion.setFromUnitVectors(up, trace.direction)
      trace.age = 0
      trace.active = trace.length > 0.15
      for (const side of [-1, 1]) {
        const puff = smoke[smokeIndex++ % smoke.length]
        puff.muzzle = true
        puff.age = 0
        puff.lifetime = 0.52 + side * 0.08
        puff.sprite.position
          .copy(enemyStart)
          .addScaledVector(trace.direction, 0.12)
        puff.sprite.position.x += side * 0.206
        puff.sprite.position.y += 0.09
        puff.drift.set(side * 0.39, 0.61, 0.12)
      }
      beam = 0.105
    }
    if (['kill', 'hit', 'impact'].includes(e.kind)) {
      const boom = e.kind === 'kill'
      for (let i = 0; i < (boom ? 5 : 3) * (q + 1); i++) {
        const s = pool[next++ % pool.length]
        s.color.setHex(
          e.surface === 'concrete'
            ? 0xb7aaa0
            : e.surface === 'metal'
              ? 0xffdb8a
              : 0xffaa53,
        )
        s.p.copy(e.pos)
        s.v.randomDirection().multiplyScalar(Math.random() * 7 + 2)
        if (e.surface === 'concrete') {
          s.v.multiplyScalar(0.55)
          s.v.y = Math.abs(s.v.y)
        }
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
    yard.update(t, q, s.stage)
    yard.setMode(!!s.assault, q)
    relays.forEach(({ mat, halo, ring }, i) => {
      const active = i === s.stage
      const complete = i < s.stage
      const color = complete ? 0x42ffd2 : active ? 0xffcb33 : 0x706052
      mat.color.setHex(color)
      ring.color.copy(mat.color)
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
    soldiers = s.assault ? assault : campaign
    soldiers.update(s, dt, reduced)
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
        sparks.setColorAt(sparks.count, a.color)
        sparks.setMatrixAt(sparks.count++, dummy.matrix)
      }
    if (sparks.count) {
      sparks.instanceMatrix.needsUpdate = true
      sparks.instanceColor!.needsUpdate = true
    }
    for (const casing of cases) {
      casing.age += dt
      const { mesh, velocity } = casing
      mesh.visible = !reduced && casing.age < 0.42
      if (!mesh.visible) continue
      velocity.y -= 9.81 * dt
      mesh.position.addScaledVector(velocity, dt)
      mesh.rotation.x += dt * 19
      mesh.rotation.z += dt * 11
    }
    if (pending) finishTrace(fallback)
    for (const trace of traces) {
      trace.node.visible = trace.active
      if (!trace.active) continue
      const life = 0.105
      const phase = trace.age / life
      const head = reduced
        ? trace.length
        : Math.min(trace.length, (phase + 0.3) * trace.length)
      const tail = Math.max(0, head - (reduced ? 2 : trace.hostile ? 4.8 : 6))
      trace.node.position
        .copy(trace.from)
        .addScaledVector(trace.direction, (head + tail) * 0.5)
      trace.node.scale.y = Math.max(0.02, head - tail)
      trace.core.opacity = (1 - phase) * (reduced ? 0.45 : 0.92)
      trace.mist.opacity =
        (1 - phase) * (reduced ? 0.09 : trace.hostile ? 0.55 : 0.3)
      trace.age += dt
      if (trace.age >= life) trace.active = false
    }
    const heat = Math.max(0, beam / 0.105)
    for (const puff of smoke) {
      const active = puff.age < puff.lifetime
      puff.sprite.visible = active && !reduced
      if (!active) continue
      const phase = puff.age / puff.lifetime
      puff.sprite.position.addScaledVector(puff.drift, dt)
      puff.sprite.scale.setScalar(
        puff.muzzle ? 0.72 + phase * 1.1 : 0.65 + phase * 1.9,
      )
      const warmth =
        heat / (1 + puff.sprite.position.distanceToSquared(enemyStart) * 4)
      puff.sprite.material.color.setHex(0x99a4ae).lerp(hotSmoke, warmth)
      puff.sprite.material.opacity =
        Math.min(1, phase * 12 + warmth) *
        (1 - phase) ** 1.4 *
        (puff.muzzle ? 0.89 : 0.45)
      puff.age += dt
    }
    fireLight.intensity = reduced || !q ? 0 : 10 * heat
    burst.visible = fireHalo.visible = heat > 0 && !reduced
    burst.scale.setScalar(0.44 + 0.42 * heat)
    burst.material.opacity = Math.min(1, heat * 1.8)
    fireHalo.scale.setScalar(0.8 + heat * 0.9)
    fireHalo.material.opacity = heat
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
    vx.root.visible = !!s.assault
    gun.visible = !s.assault
    if (s.assault) {
      vx.update(m, p.reload, t, reduced)
      if (flash.parent !== vx.muzzle) {
        vx.muzzle.add(flash)
        flash.position.setScalar(0)
        flash.scale.setScalar(2)
      }
    } else {
      if (flash.parent !== gun) {
        gun.add(flash)
        flash.position.set(0.19, -0.186, -0.98)
        flash.scale.setScalar(1)
      }
      const lowered = 0.14 * m.sprint + 0.22 * m.dive
      const hip = 1 - m.ads
      gun.position.set(
        0.029 * hip - 0.19 * m.ads + m.bobX + m.swayX + 0.05 * m.sprint,
        -0.081 * hip +
          0.051 * m.ads +
          0.08 * reload +
          m.bobY +
          m.swayY +
          breath -
          lowered,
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
      const phase = 1 - p.reload / 1.35
      const grasp = Math.min(1, phase * 4, (1 - phase) * 5)
      const pull = Math.sin(
        Math.PI * Math.max(0, Math.min(1, (phase - 0.25) / 0.55)),
      )
      magazine.position.set(-0.045 * pull, -0.24 * pull, 0.045 * pull)
      support.position.copy(magazine.position)
      support.position.y -= 0.116 * grasp
      support.position.z += 0.079 * grasp
      support.position.x += 0.036 * grasp
      reticle.visible = m.ads > 0.72
      const sightFade = Math.min(1, Math.max(0, (m.ads - 0.72) / 0.28))
      dot.opacity = sightFade
      opticHalo.material.opacity = sightFade * 0.65
    }
    flash.intensity = q && m.flash && !reduced ? (s.assault ? 1.12 : 2.6) : 0
    ignition.visible = !!s.assault && m.flash
    ignition.material.rotation = reduced ? 0 : t * 70
    ignition.scale.setScalar(reduced ? 0.08 : 0.21)
    flare.visible = !s.assault && m.flash
    flare.scale.setScalar(reduced ? 0.4 : 0.82)
    flare.rotation.z = reduced ? 0 : t * 70
    flashHalo.visible = m.flash && !reduced
    yard.draw(gl, cam)
    gl.clearDepth()
    gl.render(hands, fp)
    if (q >= 2 && !reduced) grade()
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
      campaign.reset()
      assault.reset()
      cases.forEach((c) => {
        c.age = 1
        c.mesh.visible = false
      })
      beam = 0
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
