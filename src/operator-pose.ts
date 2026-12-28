import type { Enemy } from './types'

// The simulation anchor stays at the helmet. Offsets run along local +Z.
export function operatorPose(d: Enemy) {
  const crouch = d.crouchBlend ?? 0,
    slide = d.slideBlend ?? 0,
    prone = d.proneBlend ?? 0
  const tilt = 0.1 + 0.29 * crouch - 0.61 * slide + 1.35 * prone
  const hipY = 0.825 - 0.5 * crouch - 0.59 * slide - 0.65 * prone
  const hipZ = -0.27 * crouch + 0.34 * slide - 0.74 * prone
  return { tilt, hipY, hipZ, prone, slide, crouch }
}

// [vertical center, horizontal radius, vertical radius, longitudinal offset]
export function operatorZones(d: Enemy) {
  const { hipY, hipZ, slide, prone } = operatorPose(d)
  const low = slide + prone
  return [
    [d.y, 0.17, 0.19, 0],
    [(d.y + hipY) / 2, 0.29, 0.19 + 0.26 * (d.y - hipY), hipZ * 0.5],
    [hipY + 0.03, 0.25, 0.2, hipZ],
    [
      hipY * 0.6 + 0.04,
      0.24,
      0.13 + 0.22 * hipY,
      hipZ + 0.26 * (slide - prone),
    ],
    [
      hipY * 0.24 + 0.07,
      0.21,
      0.13 + 0.17 * hipY,
      hipZ + 0.55 * (slide - prone),
    ],
    [hipY * 0.1 + 0.09, 0.18, 0.13, hipZ + 0.72 * (slide - prone)],
  ].slice(0, low > 0.3 ? 6 : 5)
}
