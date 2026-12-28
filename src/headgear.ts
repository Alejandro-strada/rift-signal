import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Dimensions in the sentry head bone's local frame. Share meshes across squads.
export function headgear() {
  const frame = new T.MeshStandardMaterial({ color: 0x191d20, roughness: 0.55 })
  const metal = new T.MeshStandardMaterial({
    color: 0x545457,
    roughness: 0.35,
    metalness: 0.72,
  })
  const lens = new T.MeshStandardMaterial({
    color: 0x337c9c,
    roughness: 0.13,
    metalness: 0.84,
    envMapIntensity: 2,
  })
  const sand = new T.MeshStandardMaterial({ color: 0x957553, roughness: 0.84 })
  const helmet = new T.Group(),
    visor = new T.Group()
  function mount(
    group: T.Group,
    shape: T.BufferGeometry,
    m: T.Material,
    x: number,
    y: number,
    z: number,
  ) {
    const part = new T.Mesh(shape, m)
    part.position.set(x, y, z)
    group.add(part)
    return part
  }
  for (const [r, y, m] of [
    [0.037, 0.11, frame],
    [0.029, 0.11, lens],
  ] as const) {
    const glass = mount(
      visor,
      new T.SphereGeometry(1, 32, 16),
      m,
      0,
      y,
      m === frame ? 0.074 : 0.083,
    )
    glass.scale.set(0.099, r, 0.072)
  }
  const dome = mount(
    helmet,
    new T.SphereGeometry(1, 36, 16, 0, Math.PI * 2, 0, 1.62),
    sand,
    0,
    0.148,
    0,
  )
  dome.scale.set(0.135, 0.13, 0.165)
  const rim = mount(
    helmet,
    new T.TorusGeometry(0.135, 0.007, 6, 40),
    frame,
    0,
    0.144,
    0,
  )
  rim.rotation.x = Math.PI / 2
  rim.scale.y = 1.22
  for (const side of [-1, 1]) {
    mount(
      visor,
      new RoundedBoxGeometry(0.018, 0.04, 0.09, 2, 0.006),
      frame,
      side * 0.088,
      0.112,
      0.039,
    )
    mount(
      helmet,
      new RoundedBoxGeometry(0.023, 0.034, 0.15, 2, 0.009),
      frame,
      side * 0.118,
      0.173,
      0.01,
    )
    for (let i = -1; i <= 1; i++)
      mount(
        helmet,
        new T.CylinderGeometry(0.006, 0.006, 0.006, 8),
        metal,
        side * 0.13,
        0.173,
        0.01 + i * 0.043,
      ).rotation.z = Math.PI / 2
  }
  mount(
    helmet,
    new RoundedBoxGeometry(0.062, 0.062, 0.023, 2, 0.006),
    frame,
    0,
    0.196,
    0.15,
  ).rotation.x = -0.38
  mount(
    helmet,
    new RoundedBoxGeometry(0.034, 0.03, 0.023, 2, 0.004),
    metal,
    0,
    0.19,
    0.164,
  ).rotation.x = -0.38
  return { helmet, visor }
}
