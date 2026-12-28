import * as T from 'three'
import { brassTiming } from './ballistics-fx'
import type { Vec } from './types'

// The ring, shoulder and recessed mouth share a single revolved brass profile.
export function residue(scene: T.Scene, station: T.Object3D) {
  const profile = [
    [0, -20],
    [6, -20],
    [6, -18],
    [5, -18],
    [5, -17],
    [6, -16],
    [5.4, 12],
    [3.5, 16],
    [3.5, 21],
    [2.8, 21],
    [2.8, 14],
    [0, 14],
  ]
  const shells = new T.InstancedMesh(
    new T.LatheGeometry(
      profile.map(([x, y]) => new T.Vector2(x * 0.001, y * 0.001)),
      14,
    ),
    new T.MeshStandardMaterial({
      color: 0xf9be65,
      metalness: 0.79,
      roughness: 0.28,
    }),
    40,
  )
  const pool = Array.from({ length: shells.instanceMatrix.count }, () => ({
    age: Infinity,
    origin: new T.Vector3(),
    velocity: new T.Vector3(),
    timing: brassTiming(1.65),
    spin: 0,
  }))
  const dummy = new T.Object3D()
  let next = 0,
    stamp = 0
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(48, 48, 0, 48, 48, 46)
  for (const [offset, color] of [
    [0, '#080706'],
    [0.25, '#191515'],
    [0.32, '#aba598'],
    [0.4, '#403930bd'],
    [1, '#33292100'],
  ] as const)
    gradient.addColorStop(offset, color)
  ctx.fillStyle = gradient
  for (let i = 0; i < 80; i++) {
    const a = (i * Math.PI) / 40,
      r = 32 + Math.random() * 15
    ctx.lineTo(48 + Math.cos(a) * r, 48 + Math.sin(a) * r)
  }
  ctx.fill()
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  const marks = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    }),
    64,
  )
  shells.frustumCulled = marks.frustumCulled = false
  shells.count = marks.count = 0
  scene.add(shells, marks)
  const ray = new T.Raycaster(),
    forward = new T.Vector3(0, 0, 1)
  const n = new T.Vector3()
  function mark(pos: Vec, normal: Vec, metal: boolean, stationSurface = true) {
    n.copy(normal)
    dummy.position.copy(pos)
    if (metal && stationSurface) {
      // Resolve raised cladding and recessed panels within the collision slab.
      ray.ray.origin.copy(pos).addScaledVector(n, 0.22)
      ray.ray.direction.copy(n).negate()
      ray.far = 0.44
      const face = ray.intersectObject(station, true)[0]
      if (!face) return
      dummy.position.copy(face.point)
    }
    dummy.position.addScaledVector(n, 0.002)
    dummy.quaternion.setFromUnitVectors(forward, n)
    dummy.rotateZ(Math.random() * 6.28)
    dummy.scale.setScalar(
      (metal ? 0.114 : 0.195) * (0.84 + Math.random() * 0.32),
    )
    dummy.updateMatrix()
    const i = stamp++ % marks.instanceMatrix.count
    marks.setMatrixAt(i, dummy.matrix)
    marks.count = Math.min(stamp, marks.instanceMatrix.count)
    marks.instanceMatrix.needsUpdate = true
  }
  function eject(
    port: T.Vector3,
    eye: Vec,
    rotation: T.Quaternion,
    perspective: number,
  ) {
    const b = pool[next++ % pool.length]
    b.age = 0
    b.origin.copy(port)
    b.origin.x *= perspective
    b.origin.y *= perspective
    b.origin.applyQuaternion(rotation).add(eye)
    b.velocity
      .set(1.78 + Math.random() * 0.48, 0, -0.58 - Math.random() * 0.34)
      .applyQuaternion(rotation)
    b.velocity.y = 0
    b.spin = 19 + Math.random() * 19
    b.timing = brassTiming(eye.y)
  }
  function update(dt: number, reduced: boolean) {
    shells.count = 0
    for (const b of pool) {
      const t = b.age
      if (t >= 5) continue
      b.age += dt
      if (reduced) continue
      const { first, second, rest, speed, gravity } = b.timing
      const travel =
        Math.min(t, first) +
        0.54 * Math.max(0, Math.min(t, second) - first) +
        0.26 * Math.max(0, Math.min(t, rest + 0.12) - second)
      dummy.position.copy(b.origin).addScaledVector(b.velocity, travel)
      const elapsed = t < first ? t : t < second ? t - first : t - second
      const vy =
        t < first
          ? 0.5 * gravity * first - (b.origin.y - 0.006) / first
          : speed * (t < second ? 0.31 : 0.11)
      const height = t < first ? b.origin.y - 0.006 : 0
      dummy.position.y =
        0.006 +
        (t < rest
          ? Math.max(0, height + elapsed * (vy - 0.5 * gravity * elapsed))
          : 0)
      dummy.rotation.set(
        0,
        b.spin + travel * 6,
        Math.PI / 2 +
          Math.sin(t * b.spin) * Math.min(1, Math.max(0, rest - t) * 5),
        'YXZ',
      )
      dummy.scale.setScalar(Math.min(1, (5 - t) * 4))
      dummy.updateMatrix()
      shells.setMatrixAt(shells.count++, dummy.matrix)
    }
    if (shells.count) shells.instanceMatrix.needsUpdate = true
  }
  return {
    eject,
    mark,
    update,
    reset() {
      for (const b of pool) b.age = Infinity
      stamp = marks.count = shells.count = 0
    },
  }
}
