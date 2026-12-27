import { expect, test } from 'vitest'
import { create, retry, step } from './sim'
import { goals } from './map'
import type { Input, State } from './types'

const idle: Input = {
  forward: 0,
  right: 0,
  sprint: false,
  crouch: false,
  jump: false,
  fire: false,
  reload: false,
  aim: false,
  use: false,
}
function advance(s: State, input: Partial<Input>, frames = 1) {
  for (let n = 0; n < frames; n++) step(s, { ...idle, ...input }, 1 / 60)
}

test('sprint, crouch, jump and settle', () => {
  const a = create(1),
    b = create(1)
  advance(a, { forward: 1, sprint: true }, 30)
  advance(b, { forward: 1, crouch: true }, 30)
  expect(a.player.z).toBeLessThan(b.player.z - 1)
  expect(b.player.y).toBeLessThan(1.2)
  advance(a, { jump: true }, 20)
  expect(a.player.y).toBeGreaterThan(2.5)
  advance(a, {}, 60)
  expect(a.player.y).toBeCloseTo(1.65)
})
test('solid walls block movement and shots in both directions', () => {
  const s = create(1)
  s.drones.splice(1)
  Object.assign(s.drones[0], { x: 0, y: 1.65, z: 0 })
  s.player.z = 7
  advance(s, { forward: 1, fire: true }, 45)
  expect(s.player.z).toBeGreaterThan(6.3)
  expect(s.kills).toBe(0)
  expect(s.player.hp).toBe(100)
  advance(s, {}, 600)
  expect(s.player.hp).toBeLessThan(100)
})
test('empty magazine forces reload', () => {
  const s = create(0)
  s.drones = []
  advance(s, { fire: true }, 145)
  expect(s.player.ammo).toBe(0)
  expect(s.player.reload).toBeGreaterThan(0)
  advance(s, {}, 90)
  expect(s.player.ammo).toBe(24)
})
test('difficulty increases incoming damage and idle player can die', () => {
  const s = create(2),
    t = create(0)
  advance(s, {}, 360)
  advance(t, {}, 360)
  expect(s.player.hp).toBeLessThan(t.player.hp)
  advance(s, {}, 1200)
  expect(s.status).toBe('dead')
  expect(retry(s).player.hp).toBe(100)
})

test('relay requires clearance, proximity and explicit interaction', () => {
  const s = create(0)
  Object.assign(s.player, { x: -6, z: 11.5 })
  advance(s, { use: true })
  expect(s.stage).toBe(0)
  s.drones = []
  advance(s, {})
  expect(s.stage).toBe(0)
  advance(s, { use: true })
  expect(s.stage).toBe(1)
  const t = retry(s)
  expect(t.stage).toBe(1)
  expect(t.drones.length).toBe(4)
  expect(t.player.hp).toBe(100)
})

const paths = [
  [
    [-1, 11],
    [-6, 11.5],
  ],
  [
    [-7.5, 10],
    [-6, 0.6],
    [1, -2],
    [6, -3],
    [6, -11.5],
  ],
  [
    [7.3, -13],
    [6, -23],
    [0, -27],
  ],
]
test('complete all waves and extract using only player commands and camera input', () => {
  const s = create(1)
  const p = s.player
  for (const [stage, path] of paths.entries()) {
    for (
      let i = 0;
      i < 1500 && s.drones.length && s.status === 'playing';
      i++
    ) {
      const d = s.drones[Math.floor(i / 30) % s.drones.length]
      p.yaw = Math.atan2(p.x - d.x, p.z - d.z)
      p.pitch = Math.atan2(d.y - p.y, Math.hypot(d.x - p.x, d.z - p.z))
      advance(s, { fire: true })
    }
    expect(s.drones.length, 'clear stage ' + stage).toBe(0)
    expect(s.status).toBe('playing')
    advance(s, { use: true })
    expect(s.stage).toBe(stage)
    for (const [x, z] of path) {
      p.yaw = Math.atan2(p.x - x, p.z - z)
      for (let n = 0; n < 300 && Math.hypot(x - p.x, z - p.z) > 0.22; n++)
        advance(s, { forward: 1 })
      advance(s, {}, 12)
    }
    expect(
      Math.hypot(p.x - goals[stage].x, p.z - goals[stage].z),
      'reach stage ' + stage,
    ).toBeLessThan(2.7)
    advance(s, { use: true })
  }
  expect(s.status).toBe('won')
  expect(s.kills).toBe(12)
})
test('jump onto low cover and fall back to the ground', () => {
  const s = create(1)
  s.drones = []
  Object.assign(s.player, { x: -5, z: 20.5 })
  advance(s, { forward: 1, jump: true }, 34)
  advance(s, {}, 30)
  expect(s.player.y).toBeCloseTo(2.9)
  advance(s, { forward: 1 }, 60)
  expect(s.player.y).toBeCloseTo(1.65)
})
test('sprinting can dodge a locked shot and health regenerates after combat', () => {
  const s = create(1),
    t = create(1)
  s.drones.splice(1)
  t.drones.splice(1)
  advance(s, {}, 97)
  advance(t, {}, 97)
  advance(s, { right: 1, sprint: true }, 20)
  advance(t, {}, 20)
  expect(s.player.hp).toBe(100)
  expect(t.player.hp).toBeLessThan(100)
  t.drones = []
  advance(t, {}, 310)
  expect(t.player.hp).toBe(100)
})
test('an oblique shot only hits the first target', () => {
  const s = create(1)
  s.drones.splice(2)
  Object.assign(s.drones[0], { x: -1, y: 2.65, z: 24 })
  Object.assign(s.drones[1], { x: -2, y: 3.65, z: 22 })
  s.player.yaw = Math.atan2(1, 2)
  s.player.pitch = Math.atan2(1, Math.sqrt(5))
  advance(s, { fire: true })
  expect(s.drones[0].hp).toBe(3)
  expect(s.drones[1].hp).toBe(4)
  expect(s.events.map((e) => e.kind)).toEqual(['fire', 'hit'])
})

test('sprint posture only applies while moving and cancels virtual reload', () => {
  const s = create(1)
  s.drones = []
  advance(s, { sprint: true })
  expect(s.player.sprinting).toBe(false)
  advance(s, { fire: true })
  expect(s.player.ammo).toBe(23)
  advance(s, { reload: true })
  expect(s.player.reload).toBeGreaterThan(0)
  advance(s, { forward: 1, sprint: true, reload: true }, 10)
  expect(s.player.sprinting).toBe(true)
  expect(s.player.reload).toBe(0)
  expect(s.player.ammo).toBe(23)
  advance(s, { forward: 1, sprint: true, aim: true })
  expect(s.player.sprinting).toBe(false)
  advance(s, { reload: true }, 90)
  expect(s.player.ammo).toBe(24)
})

test('sprint to crouch triggers a bounded dive using normal collision', () => {
  const s = create(1)
  s.drones = []
  Object.assign(s.player, { x: 0, z: 8.5 })
  advance(s, { forward: 1, sprint: true }, 12)
  expect(s.player.sprinting).toBe(true)
  advance(s, { forward: 1, sprint: true, crouch: true })
  expect(s.player.diving).toBe(true)
  expect(s.player.sprinting).toBe(false)
  advance(s, { forward: 1, crouch: true, fire: true }, 15)
  expect(s.player.diving).toBe(true)
  expect(s.player.ammo).toBe(24)
  expect(s.player.y).toBeLessThan(1.2)
  expect(s.player.z).toBeGreaterThanOrEqual(6.37)
  advance(s, { forward: 1, crouch: true }, 90)
  expect(s.player.diving).toBe(false)
  expect(s.player.z).toBeGreaterThanOrEqual(6.37)
  expect(s.player.y).toBeCloseTo(1)
})

test('drone core hits signal precision without changing normal hit count', () => {
  function fireAtCore(difficulty: number) {
    const s = create(difficulty)
    s.drones.splice(1)
    const hitEvents = []
    for (let n = 0; n < 140 && s.drones.length; n++) {
      const d = s.drones[0],
        p = s.player
      p.yaw = Math.atan2(p.x - d.x, p.z - d.z)
      p.pitch = Math.atan2(d.y - p.y, Math.hypot(d.x - p.x, d.z - p.z))
      advance(s, { fire: true })
      hitEvents.push(
        ...s.events.filter((e) => e.kind === 'hit' || e.kind === 'kill'),
      )
    }
    return hitEvents
  }
  for (const difficulty of [0, 1, 2]) {
    const events = fireAtCore(difficulty)
    expect(events).toHaveLength(3 + difficulty)
    expect(events.every((e) => e.critical)).toBe(true)
    expect(events.at(-1)?.kind).toBe('kill')
  }
  const s = create(1)
  s.drones.splice(1)
  Object.assign(s.drones[0], { x: 0.45, y: 1.65, z: 23 })
  advance(s, { fire: true })
  expect(s.events.find((e) => e.kind === 'hit')?.critical).toBe(false)
})
