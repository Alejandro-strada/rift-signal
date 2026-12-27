import { expect, test } from 'vitest'
import { PerspectiveCamera } from 'three'
import { findLock } from './target-lock'

function cameraAt(x: number, z: number, aspect = 16 / 9) {
  const camera = new PerspectiveCamera(54, aspect, 0.06, 180)
  camera.position.set(x, 1.65, z)
  camera.updateMatrixWorld()
  return camera
}
const enemy = (x: number, z: number, y = 1.65) => ({ x, y, z, hp: 3, id: 1 })

test('the lens rejects targets behind the camera, buildings and terminals', () => {
  expect(findLock([enemy(0, 29)], cameraAt(0, 26))).toBeNull()
  expect(findLock([enemy(0, 0)], cameraAt(0, 12))).toBeNull()
  expect(findLock([enemy(-6, 8)], cameraAt(-6, 14))).toBeNull()
})

test('the nearest mark to the dot wins and stays inside the lens across aspect ratios', () => {
  for (const aspect of [16 / 9, 9 / 16]) {
    const cam = cameraAt(0, 26, aspect)
    expect(findLock([enemy(1, 16)], cam)).toBeNull()
    expect(findLock([enemy(0, 16, 2.5)], cam)).toBeNull()
    const point = findLock([enemy(0.4, 16), enemy(-0.1, 16)], cam)
    expect(point!.x * aspect).toBeCloseTo(-0.0196, 4)
    expect(point!.y).toBeCloseTo(0)
    expect(findLock([], cam)).toBeNull()
  }
})
