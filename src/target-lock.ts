import { Vector3, type PerspectiveCamera } from 'three'
import { hasLineOfSight } from './sim'
import type { Enemy } from './types'

const projected = new Vector3()
const target = new Vector3()

// Project through the rendered camera so the marker tracks recoil. The returned
// NDC point is shared scratch space and must be consumed before the next frame.
export function findLock(enemies: Enemy[], camera: PerspectiveCamera) {
  // 6.6% of frame height leaves room for a 3.9% diamond radius inside the lens.
  let radius = 0.132
  let found = false
  for (const enemy of enemies) {
    projected.copy(enemy).project(camera)
    if (projected.z < -1 || projected.z > 1) continue
    const r = Math.hypot(projected.x * camera.aspect, projected.y)
    if (r > radius || !hasLineOfSight(camera.position, enemy)) continue
    if (found && r === radius && projected.z >= target.z) continue
    target.copy(projected)
    radius = r
    found = true
  }
  return found ? target : null
}
