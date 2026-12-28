// Cosmetic motion only. The renderer and audio scheduler share the same clock
// for free fall, two rebounds and the final slide on the apron.
export function brassTiming(eyeHeight: number) {
  const lift = 1.52,
    gravity = 9.81
  const speed = Math.sqrt(
    lift * lift + 2 * gravity * Math.max(0.02, eyeHeight - 0.17),
  )
  const first = (lift + speed) / gravity
  const second = first + (2 * speed * 0.31) / gravity
  return {
    lift,
    gravity,
    speed,
    first,
    second,
    rest: second + (2 * speed * 0.11) / gravity,
  }
}
