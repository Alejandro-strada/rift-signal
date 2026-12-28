import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import * as T from 'three'
import { weapons } from './loadout'

// Each variant uses the same rig sockets and centerline in model space.
export function attachments(parent: T.Group, optic: T.Group) {
  const steel = new T.MeshStandardMaterial({
    color: 0x34383a,
    metalness: 0.72,
    roughness: 0.39,
  })
  const grip = new T.MeshStandardMaterial({
    color: 0x17191b,
    metalness: 0.28,
    roughness: 0.63,
  })
  const brass = new T.MeshStandardMaterial({
    color: 0xc0935d,
    metalness: 0.7,
    roughness: 0.34,
  })
  const azure = new T.MeshStandardMaterial({
    color: 0x42a6bf,
    metalness: 0.62,
    roughness: 0.32,
  })
  const reflex = new T.Group(),
    scope = new T.Group()
  parent.add(reflex, scope)
  const box = (
    group: T.Group,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) => {
    const piece = new T.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.004), m)
    piece.position.set(x, y, z)
    group.add(piece)
  }
  function ring(
    group: T.Group,
    m: T.Material,
    y: number,
    z: number,
    r: number,
    width: number,
  ) {
    const edge = new T.Mesh(new T.TorusGeometry(r, width, 8, 48), m)
    edge.position.set(0, y, z)
    group.add(edge)
  }
  const center = 0.28
  box(reflex, steel, 0, 0.212, 0.115, 0.123, 0.049, 0.127)
  box(reflex, azure, 0, 0.224, 0.181, 0.096, 0.007, 0.006)
  ring(reflex, grip, center, 0.115, 0.056, 0.009)
  ring(reflex, steel, center, 0.133, 0.056, 0.006)
  ring(reflex, azure, center, 0.128, 0.056, 0.005)
  for (const side of [-1, 1]) {
    const screw = new T.Mesh(
      new T.CylinderGeometry(0.008, 0.008, 0.005, 8),
      grip,
    )
    screw.rotation.x = Math.PI / 2
    screw.position.set(side * 0.042, 0.207, 0.18)
    reflex.add(screw)
    box(reflex, steel, side * 0.042, 0.207, 0.183, 0.01, 0.0015, 0.001)
    box(reflex, grip, side * 0.054, 0.25, 0.125, 0.019, 0.06, 0.062)
    box(reflex, azure, side * 0.056, 0.14, -0.32, 0.021, 0.04, 0.28)
  }
  for (const z of [-0.01, 0.14]) {
    box(scope, grip, 0, 0.206, z, 0.105, 0.059, 0.053)
    ring(scope, steel, center, z, 0.073, 0.011)
  }
  const tube = new T.Mesh(
    new T.CylinderGeometry(0.072, 0.072, 0.35, 48, 1, true),
    steel,
  )
  tube.material.side = T.DoubleSide
  tube.rotation.x = Math.PI / 2
  tube.position.set(0, center, 0.085)
  scope.add(tube)
  for (let i = 0; i < 8; i++)
    ring(scope, i === 6 ? brass : grip, center, 0.196 + i * 0.009, 0.074, 0.007)
  for (let i = 0; i < 3; i++)
    ring(scope, steel, center, -0.09 + i * 0.013, 0.075, 0.009)
  const turret = new T.Mesh(
    new T.CylinderGeometry(0.043, 0.046, 0.053, 24),
    grip,
  )
  turret.position.set(0, 0.369, 0.069)
  scope.add(turret)
  box(scope, brass, 0, 0.371, 0.113, 0.006, 0.022, 0.003)
  const barrel = new T.Mesh(
    new T.CylinderGeometry(0.042, 0.042, 0.315, 32),
    steel,
  )
  barrel.rotation.x = Math.PI / 2
  barrel.position.set(0, 0.11, -0.93)
  scope.add(barrel)
  for (let i = 0; i < 4; i++)
    ring(scope, i === 3 ? brass : grip, 0.11, -0.84 - i * 0.024, 0.043, 0.004)
  const receiver = parent.getObjectByName('Body') as T.Mesh<
    T.BufferGeometry,
    T.MeshStandardMaterial
  >
  const finish = receiver.material.clone()
  receiver.material = finish
  return (index: number) => {
    optic.visible = index === 0
    reflex.visible = index === 1
    scope.visible = index === 2
    finish.color
      .setHex(weapons[index].finish)
      .multiplyScalar(index === 0 ? 1.13 : 1.62)
    const muzzle = parent.getObjectByName('MuzzleSocket')
    if (muzzle) muzzle.position.z = index === 2 ? -1.088 : -0.84
  }
}
