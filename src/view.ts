import * as T from 'three'
import { models } from './models'
import { world } from './world'
import { blocks, goals } from './map'
import type { State, EventFX, Input } from './types'

const V = T.Vector3
const glow = (color: number) =>
  new T.MeshBasicMaterial({ color, toneMapped: false })
function terminals(scene: T.Scene) {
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
    return mat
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
  const update = world(scene, blocks),
    relays = terminals(scene)
  const { gun, drone } = await load
  const bots = Array.from({ length: 5 }, () => {
    const m = drone.clone()
    scene.add(m)
    return m
  })
  // Sliding shutters cover the illuminated capacitor bars as each bank discharges.
  const shutter = new T.InstancedMesh(
    new T.BoxGeometry(0.0117, 0.017, 0.004),
    glow(0x283236),
    6,
  )
  const plate = new T.Object3D()
  for (let i = 0; i < 6; i++) {
    plate.position.set(0.218 - i * 0.011, -0.114, -0.332)
    plate.rotation.x = -0.56
    plate.updateMatrix()
    shutter.setMatrixAt(i, plate.matrix)
  }
  shutter.frustumCulled = false
  gun.add(shutter)
  const lens = bots.map(
    (b) => b.children.find((c) => c instanceof T.Sprite) as T.Sprite,
  )
  const pulse = new T.Sprite(lens[0].material.clone())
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
    glow(0xff4524),
  )
  ray.material.transparent = true
  ray.material.opacity = 0.68
  scene.add(ray)
  let next = 0,
    beam = 0,
    kick = 0,
    ads = 0,
    stride = 0,
    moving = 0,
    q = -1,
    w = 0,
    h = 0,
    scale = 1
  const up = new V(0, 1, 0)
  function event(e: EventFX, p: State['player']) {
    if (e.kind === 'fire') kick = 1
    if (e.kind === 'hit') {
      flinch = 0.16
      hurtAt.copy(e.pos)
    }
    if (e.kind === 'kill') {
      burst = 1
      pulse.position.copy(e.pos)
      for (const bit of bits) {
        bit.p.copy(e.pos)
        bit.v.randomDirection().multiplyScalar(2 + Math.random() * 4)
        bit.v.y += 1
      }
    }
    if (e.kind === 'enemy') {
      const a = new V().copy(e.pos),
        b = new V().copy(e.end ?? p)
      ray.position.lerpVectors(a, b, 0.5)
      ray.scale.y = a.distanceTo(b)
      ray.quaternion.setFromUnitVectors(up, b.sub(a).normalize())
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
    }
    update(t, q)
    relays.forEach((m, i) =>
      m.color.set(i < s.stage ? 0x42ffd2 : i === s.stage ? 0xffcb33 : 0x706052),
    )
    bots.forEach((m, i) => {
      const d = s.drones[i]
      m.visible = !!d
      if (d) {
        m.position.copy(d)
        lens[i].scale.setScalar(d.lock ? 2.3 : 1.13)
        const recoil =
          m.position.distanceToSquared(hurtAt) < 0.7 ? flinch * 2 : 0
        m.rotation.set(
          recoil + 0.04 * Math.sin(t * 4 + i),
          Math.atan2(p.x - d.x, p.z - d.z),
          Math.sin(t * 3 + i) * 0.105,
          'YXZ',
        )
      }
    })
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
    debris.instanceMatrix.needsUpdate = true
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
    sparks.instanceMatrix.needsUpdate = true
    ray.visible = beam > 0
    beam -= dt
    const reload = Math.sin((Math.PI * p.reload) / 1.35)
    ads += ((input.aim && !p.reload ? 1 : 0) - ads) * (1 - Math.exp(-dt * 18))
    moving +=
      (Math.min(1, Math.hypot(input.forward, input.right)) - moving) *
      (1 - Math.exp(-dt * 10))
    stride += dt * (input.sprint ? 13 : 8)
    const sway = (reduced ? 0 : 1) * (1 - ads)
    const bob = Math.sin(stride * 2) * moving * 0.009 * sway
    cam.position.set(p.x, p.y + bob, p.z)
    cam.rotation.set(p.pitch, p.yaw, 0, 'YXZ')
    cam.fov =
      70 - ads * 24 + (input.sprint && !input.fire ? moving * sway * 4 : 0)
    cam.updateProjectionMatrix()
    gun.position.set(
      -0.19 * ads + 0.014 * Math.sin(stride) * moving * sway,
      0.079 * ads + 0.08 * reload + bob + 0.003 * Math.sin(t * 2) * sway,
      -0.04 * ads + kick * 0.048,
    )
    gun.rotation.set(
      0.047 * kick * (1 - ads) - reload * 0.1,
      -0.16 * reload,
      -0.27 * reload,
    )
    flash.intensity = q && kick > 0.52 ? 3 : 0
    flare.visible = kick > 0.52
    flare.rotation.z = t * 70
    kick *= Math.exp(-dt * 24)
    gl.clear()
    gl.render(scene, cam)
    gl.clearDepth()
    gl.render(hands, fp)
    return cam.fov
  }
  return {
    render,
    event,
    reset() {
      burst = flinch = beam = kick = ads = moving = 0
      pool.forEach((a) => (a.life = 0))
    },
  }
}
