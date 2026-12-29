import { prismExchange } from './exchange'
import { receiverLight } from './exchange-light'
import { residue } from './residue'
import { rifle } from './rifle'
import { sentries } from './sentry'
import { finish } from './finish'
import { studio } from './studio'
import * as T from 'three'
import { models, exchangeAssets, type ExchangeAssets } from './models'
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
  const size = burst || smoke ? 128 : 32
  const grids = smoke
    ? [5, 10, 20, 40, 80].map((w) => ({
        w,
        data: Float32Array.from({ length: w * w }, () => Math.random() - 0.5),
      }))
    : []
  function turbulence(x: number, y: number) {
    let sum = 0,
      weight = 1
    for (const { w, data } of grids) {
      const u = (x * (w - 1)) / size,
        v = (y * (w - 1)) / size,
        i = Math.floor(u),
        j = Math.floor(v),
        k = i + j * w
      const a = u - i,
        b = v - j
      sum +=
        weight *
        ((1 - b) * ((1 - a) * data[k] + a * data[k + 1]) +
          b * ((1 - a) * data[k + w] + a * data[k + w + 1]))
      weight *= 0.68
    }
    return sum
  }
  const rgba = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = ((x + 0.5) / size) * 2 - 1
      const dy = ((y + 0.5) / size) * 2 - 1
      const r = Math.hypot(dx, dy)
      const organic = smoke ? Math.max(0, 1 + 1.65 * turbulence(x, y)) : 1
      const angle = Math.atan2(dy, dx)
      const radius = burst
        ? 0.32 +
          0.58 *
            Math.abs(
              Math.sin(angle * 3 + 0.28 * Math.sin(24 * angle + r * 17)),
            ) **
              6 +
          0.16 * Math.cos(angle * 7)
        : 1
      const a = Math.round(
        255 *
          Math.max(0, 1 - r / radius) ** (burst ? 0.6 : smoke ? 1.65 : 2.5) *
          organic,
      )
      const i = (y * size + x) * 4
      rgba[i] = rgba[i + 1] = rgba[i + 2] = 255
      rgba[i + 3] = Math.min(255, a)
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
  const { environment } = assets
  hands.environment = environment
  hands.environmentIntensity = 0.32
  const yard = world(scene, blocks, assets),
    relays = terminals(scene, glowTexture)

  const motion = viewMotion()
  const vx = rifle(assets.carbine, assets.sight)
  hands.add(vx.root)
  const stationCount = scene.children.length
  let prism: ReturnType<typeof prismExchange> | undefined
  let surfaces: ExchangeAssets
  const soldiers = sentries(scene, assets.sentry, assets.carbine, glowTexture)
  const preview = studio(gl, assets, glowTexture)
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
  const sun = new T.DirectionalLight(0xdaf4ff, 2.05)
  sun.position.set(-3, 5, -2)
  hands.environment = scene.environment
  const flash = new T.PointLight(0xffae51, 0, 1.8)
  vx.muzzle.add(flash)
  flash.scale.setScalar(2)
  const flashHalo = lightHalo(glowTexture, 0xff9d42, 0.65)
  flashHalo.scale.setScalar(0.38)
  flash.add(flashHalo)
  const fill = new T.HemisphereLight(0xb9e6ff, 0x756557, 1.05)
  hands.add(sun, fill)
  const lightWeapon = receiverLight(hands, sun, fill)
  const sparks = new T.InstancedMesh(
    new T.BoxGeometry(0.036, 0.036, 0.115),
    glow(0xffffff),
    180,
  )
  sparks.frustumCulled = false
  scene.add(sparks)
  const debris = residue(scene, assets.station)
  const port = new V(),
    faceNormal = new V(),
    sparkTint = new T.Color()
  let ignitionAge = Infinity,
    size = 1
  const pool = Array.from({ length: 180 }, () => ({
    color: new T.Color(),
    v: new V(),
    p: new V(),
    life: 0,
    metal: false,
    chip: false,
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
  const smoke = Array.from({ length: 32 }, () => {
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
      ignitionAge = 0
      size = 0.8 + Math.random() * 0.42
      ignition.material.rotation = Math.random() * 6.28
      vx.port.getWorldPosition(port)
      const gas = smoke[smokeIndex++ % smoke.length]
      gas.muzzle = true
      gas.age = 0
      gas.lifetime = 0.38 + Math.random() * 0.18
      gas.sprite.position.copy(e.pos)
      gas.drift.set(0.16 + Math.random() * 0.21, 0.35 + Math.random() * 0.22, 0)
      shotEye.copy(e.pos)
      shotEuler.set(p.pitch, p.yaw, 0, 'YXZ')
      shotRotation.setFromEuler(shotEuler)
      shotHeading.set(0, 0, -1).applyQuaternion(shotRotation)
      // Convert the current visible first-person emitter pose into scene coordinates.
      // The trace is cosmetic; the simulator still decides every virtual hit.
      flash.getWorldPosition(shotOrigin)
      const perspective =
        Math.tan((cam.fov * Math.PI) / 360) / Math.tan((fp.fov * Math.PI) / 360)
      debris.eject(port, shotEye, shotRotation, perspective)
      shotOrigin.x *= perspective
      shotOrigin.y *= perspective
      shotOrigin.applyQuaternion(shotRotation).add(shotEye)
      gas.sprite.position.copy(shotOrigin).addScaledVector(shotHeading, 0.22)
      gas.drift.addScaledVector(shotHeading, 1.8)
      if (q >= 1) {
        const wisp = smoke[smokeIndex++ % smoke.length]
        wisp.age = 0
        wisp.muzzle = true
        wisp.lifetime = 0.34
        wisp.sprite.position.copy(gas.sprite.position)
        wisp.drift.set(-0.45, 0.55, 0).addScaledVector(shotHeading, 0.8)
      }
      fallback.copy(shotEye).addScaledVector(shotHeading, 14)
      pending = true
      if (e.end) finishTrace(e.end)
    }
    if (e.kind === 'hit' || e.kind === 'kill' || e.kind === 'impact')
      finishTrace(e.pos)
    soldiers.event(e)
    if (e.kind === 'impact' && e.normal) {
      const metal = e.surface === 'metal'
      faceNormal.copy(e.normal)
      debris.mark(e.pos, e.normal, metal, !inMatch)
      for (let i = 0; i < (metal ? 1 : Math.min(4, q + 2)); i++) {
        const dust = smoke[smokeIndex++ % smoke.length]
        dust.age = 0
        dust.muzzle = false
        dust.lifetime = metal ? 0.29 : 0.55 + Math.random() * 0.45
        dust.sprite.position.copy(e.pos).addScaledVector(faceNormal, 0.08)
        dust.drift
          .randomDirection()
          .multiplyScalar(0.72)
          .addScaledVector(faceNormal, metal ? 0.92 : 1.4)
      }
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
        s.metal = e.surface === 'metal'
        s.chip = e.surface === 'concrete'
        s.color.setHex(
          s.chip
            ? i % 2
              ? 0x6b6154
              : 0xb4a898
            : s.metal
              ? 0xffb33a
              : 0x857765,
        )
        s.p.copy(e.pos)
        s.v
          .randomDirection()
          .multiplyScalar(2 + Math.random() * (s.metal ? 8 : 3))
        if (e.normal) {
          if (s.v.dot(faceNormal) < 0) s.v.reflect(faceNormal)
          s.v.addScaledVector(faceNormal, 0.65)
          if (s.metal) s.p.addScaledVector(faceNormal, 0.065)
        } else s.v.multiplyScalar(0.44)
        s.life = (s.chip ? 0.4 : s.metal ? 0.21 : 0.1) * Math.random() + 0.065
      }
    }
  }
  const actors = scene.children.slice(stationCount)
  let inMatch = false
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
    if (inMatch !== !!s.match) {
      inMatch = !!s.match
      if (inMatch) {
        prism ??= prismExchange(assets.floor, surfaces, glowTexture, smokeTexture)
        prism.scene.add(...actors)
      } else scene.add(...actors)
    }
    if (!inMatch) yard.update(t, q, s.stage)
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
    sparks.count = 0
    for (const a of pool)
      if (a.life > 0) {
        a.life -= dt
        a.v.y -= dt * 12
        a.p.addScaledVector(a.v, dt)
        dummy.position.copy(a.p)
        if (a.p.y < 0.01) {
          a.life = 0
          continue
        }
        const fade = Math.min(1, a.life * 14)
        if (a.metal)
          dummy.scale.set(0.28 * fade, 0.28 * fade, fade * a.v.length() * 0.19)
        else dummy.scale.set(0.72 * fade, 0.57 * fade, 0.33 * fade)
        dummy.lookAt(a.p.x + a.v.x, a.p.y + a.v.y, a.p.z + a.v.z)
        dummy.updateMatrix()
        sparkTint.copy(a.color)
        if (a.metal) {
          sparkTint.g *= fade
          sparkTint.multiplyScalar(0.6 + fade * 4)
        }
        sparks.setColorAt(sparks.count, sparkTint)
        sparks.setMatrixAt(sparks.count++, dummy.matrix)
      }
    if (sparks.count) {
      sparks.instanceMatrix.needsUpdate = true
      sparks.instanceColor!.needsUpdate = true
    }
    debris.update(dt, reduced)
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
      if (!puff.age) puff.sprite.material.rotation = Math.random() * 6.28
      puff.sprite.material.rotation += dt * (puff.muzzle ? 0.68 : -0.52)
      puff.drift.multiplyScalar(Math.exp(-3.2 * dt))
      puff.drift.y += dt * 0.95
      puff.drift.x += dt * 0.45
      puff.sprite.position.addScaledVector(puff.drift, dt)
      puff.sprite.scale.setScalar(
        puff.muzzle
          ? 0.26 + Math.sqrt(phase) * 0.85
          : 0.24 + Math.sqrt(phase) * 1.44,
      )
      const warmth =
        heat / (1 + puff.sprite.position.distanceToSquared(enemyStart) * 4)
      puff.sprite.material.color
        .setHex(puff.muzzle ? 0xb4bfcc : 0xb6a690)
        .lerp(hotSmoke, warmth)
      puff.sprite.material.opacity =
        Math.min(1, phase * 12 + warmth) *
        (1 - phase) ** 1.4 *
        (puff.muzzle ? 0.275 : 0.69)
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
    cam.position.set(p.x, p.y + m.cameraBob, p.z)
    // Presentation-only impulse: input and simulation coordinates remain untouched.
    cam.rotation.set(p.pitch + m.cameraKick, p.yaw + m.cameraYaw, 0, 'YXZ')
    if (cam.fov !== m.fov) {
      cam.fov = m.fov
      cam.updateProjectionMatrix()
    }
    const fieldRifle = inMatch && !p.weapon
    lightWeapon(cam,fieldRifle ? surfaces.sky : null,dt)
    vx.setFieldLighting(fieldRifle)
    vx.update(m, p.reload, t, reduced, p.weapon, p.operator)
    const flame = Math.exp(-ignitionAge * 47)
    flash.intensity = q && m.flash && !reduced ? 1.7 * flame : 0
    ignition.visible = m.flash
    ignition.scale.setScalar(reduced ? 0.07 : (0.105 + 0.125 * flame) * size)
    ignition.material.opacity = reduced ? 0.32 : 0.32 + 0.68 * flame
    flashHalo.material.opacity = 0.72 * flame
    ignitionAge += dt
    flashHalo.visible = m.flash && !reduced
    if (inMatch) {
      gl.toneMappingExposure = .95
      prism!.render(gl, cam, q, t, reduced)
    } else yard.draw(gl, cam)
    gl.clearDepth()
    gl.render(hands, fp)
    gl.toneMappingExposure = 1
    if (q >= 2 && !reduced) grade()
    return cam
  }
  return {
    render,
    async loadExchange() {
      surfaces = await exchangeAssets(gl)
    },
    preview(weapon: number, operator: number, time: number) {
      q = -1
      preview(weapon, operator, time)
    },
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
      soldiers.reset()
      debris.reset()
      ignitionAge = Infinity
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
