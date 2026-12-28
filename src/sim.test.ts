import { brassTiming } from './ballistics-fx'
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
  s.enemies.splice(1)
  Object.assign(s.enemies[0], { x: 0, y: 1.65, z: 0 })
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
  s.enemies = []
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
  expect(s.relayActive).toBe(false)
  s.enemies = []
  advance(s, {})
  expect(s.relayActive).toBe(false)
  Object.assign(s.player, { x: 0, z: 26 })
  advance(s, { use: true })
  expect(s.relayActive).toBe(false)
  Object.assign(s.player, { x: -6, z: 11.5 })
  advance(s, { use: true })
  expect(s.stage).toBe(0)
  expect(s.relayActive).toBe(true)
  expect(s.relayTime).toBe(16)
  expect(s.enemies).toHaveLength(2)
  expect(s.events.some((e) => e.kind === 'relay-start')).toBe(true)
  expect(s.enemies.map((d) => [d.kind, d.hp])).toEqual([
    ['scout', 2],
    ['heavy', 5],
  ])
  s.enemies = []
  advance(s, {}, 481)
  expect(s.relayActive).toBe(true)
  expect(s.enemies).toHaveLength(2)
  expect(s.enemies.map((d) => d.kind)).toEqual(['heavy', 'scout'])
  // A completed timer alone cannot advance the stage; live defenders must clear.
  advance(s, {}, 480)
  expect(s.relayTime).toBe(0)
  expect(s.stage).toBe(0)
  expect(s.relayActive).toBe(true)
  s.enemies = []
  advance(s, {})
  expect(s.stage).toBe(1)
  expect(s.relayActive).toBe(false)
  expect(s.events.some((e) => e.kind === 'use')).toBe(true)
  const t = retry(s)
  expect(t.stage).toBe(1)
  expect(t.enemies.length).toBe(4)
  expect(t.player.hp).toBe(100)
  expect(t.kills).toBe(7)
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
  const act = (i: number) => {
    const d = s.enemies[Math.floor(i / 30) % s.enemies.length]
    if (!d) {
      advance(s, {})
      return
    }
    p.yaw = Math.atan2(p.x - d.x, p.z - d.z)
    p.pitch = Math.atan2(d.y - p.y, Math.hypot(d.x - p.x, d.z - p.z))
    advance(s, { fire: true, pulse: s.streakReady })
  }
  for (const [stage, path] of paths.entries()) {
    for (let i = 0; i < 1500 && s.enemies.length && s.status === 'playing'; i++)
      act(i)
    expect(s.enemies.length, 'clear stage ' + stage).toBe(0)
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
    if (stage < 2) {
      expect(s.relayActive).toBe(true)
      for (
        let i = 0;
        i < 3000 && s.relayActive && s.status === 'playing';
        i++
      ) {
        expect(s.enemies.length).toBeLessThanOrEqual(5)
        act(i)
      }
      expect(s.stage, 'completed restoration ' + stage).toBe(stage + 1)
      expect(s.status).toBe('playing')
      expect(s.kills).toBe([7, 15][stage])
    }
  }
  expect(s.status).toBe('won')
  expect(s.kills).toBe(20)
})
test('jump onto low cover and fall back to the ground', () => {
  const s = create(1)
  s.enemies = []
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
  s.enemies.splice(1)
  t.enemies.splice(1)
  advance(s, {}, 97)
  advance(t, {}, 97)
  advance(s, { right: 1, sprint: true }, 20)
  advance(t, {}, 20)
  expect(s.player.hp).toBe(100)
  expect(t.player.hp).toBeLessThan(100)
  t.enemies = []
  advance(t, {}, 310)
  expect(t.player.hp).toBe(100)
})
test('an oblique shot only hits the first target', () => {
  const s = create(1)
  s.enemies.splice(2)
  Object.assign(s.enemies[0], { x: -1, y: 2.65, z: 24 })
  Object.assign(s.enemies[1], { x: -2, y: 3.65, z: 22 })
  s.player.yaw = Math.atan2(1, 2)
  s.player.pitch = Math.atan2(1, Math.sqrt(5))
  advance(s, { fire: true })
  expect(s.enemies[0].hp).toBe(3)
  expect(s.enemies[1].hp).toBe(4)
  expect(s.events.map((e) => e.kind)).toEqual(['fire', 'hit'])
})

test('sprint posture only applies while moving and cancels virtual reload', () => {
  const s = create(1)
  s.enemies = []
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
  s.enemies = []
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

test('helmet hits signal precision without changing normal hit count', () => {
  function fireAtHelmet(difficulty: number) {
    const s = create(difficulty)
    s.enemies.splice(1)
    const hitEvents = []
    for (let n = 0; n < 140 && s.enemies.length; n++) {
      const d = s.enemies[0],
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
    const events = fireAtHelmet(difficulty)
    expect(events).toHaveLength(3 + difficulty)
    expect(events.every((e) => e.critical)).toBe(true)
    expect(events.at(-1)?.kind).toBe('kill')
  }
  const s = create(1)
  s.enemies.splice(1)
  Object.assign(s.enemies[0], { x: 0.18, y: 1.65, z: 23 })
  s.player.pitch = Math.atan2(-0.4, 3)
  advance(s, { fire: true })
  expect(s.events.find((e) => e.kind === 'hit')?.critical).toBe(false)
})

test('pulse is earned by five defeats and stuns only nearby enemies', () => {
  const s = create(0)
  // Keep a template standard enemy, then exercise the ordinary damage/defeat event
  // five times without skipping the ability charge logic.
  const template = { ...s.enemies[0] }
  s.enemies = []
  for (let i = 0; i < 5; i++) {
    s.enemies.push({ ...template, id: i, hp: 1, x: 0, z: 23, y: 1.65 })
    advance(s, { fire: true })
    expect(s.kills).toBe(i + 1)
    expect(s.streakReady).toBe(i === 4)
    advance(s, {}, 8)
  }
  s.enemies.push({ ...template, id: 10, x: 2, z: 20, y: 2.42 })
  s.enemies.push({ ...template, id: 11, x: 0, z: -10, y: 2.42 })
  const near = s.enemies[0],
    far = s.enemies[1]
  advance(s, { pulse: true })
  expect(s.streakReady).toBe(false)
  expect(s.pulseTime).toBe(3)
  expect(s.events.some((e) => e.kind === 'pulse')).toBe(true)
  expect(near.stunned).toBeGreaterThan(2.9)
  expect(far.stunned).toBe(0)
  const pos = { x: near.x, z: near.z }
  advance(s, { pulse: true }, 120)
  expect({ x: near.x, z: near.z }).toEqual(pos)
  expect(s.pulseTime).toBeLessThan(1.1)
  advance(s, { pulse: true }, 70)
  expect(near.stunned).toBe(0)
  expect(s.pulseTime).toBe(0)
  expect({ x: near.x, z: near.z }).not.toEqual(pos)
})

test('retry resets unfinished restoration and keeps checkpoint progress', () => {
  const s = create(0)
  Object.assign(s.player, { x: -6, z: 11.5 })
  s.enemies = []
  advance(s, { use: true })
  s.enemies = []
  advance(s, {}, 481)
  expect(s.relayTime).toBeLessThan(8)
  const before = retry(s)
  expect(before.stage).toBe(0)
  expect(before.relayActive).toBe(false)
  expect(before.relayTime).toBe(0)
  expect(before.enemies).toHaveLength(3)
  s.enemies = []
  advance(s, {}, 481)
  expect(s.stage).toBe(1)
  const checkpoint = retry(s)
  expect(checkpoint.stage).toBe(1)
  expect(checkpoint.kills).toBe(7)
  expect(checkpoint.relayTime).toBe(0)
  expect(checkpoint.enemies).toHaveLength(4)
})

test('checkpoint restores the earned pulse charge without carrying an active effect', () => {
  const s = create(0)
  function clearWave() {
    for (let shot = 0; shot < 10 && s.enemies.length; shot++) {
      Object.assign(s.enemies[0], {
        x: s.player.x,
        y: s.player.y,
        z: s.player.z - 2,
        hp: 1,
      })
      s.player.yaw = s.player.pitch = 0
      advance(s, { fire: true })
      advance(s, {}, 8)
    }
  }
  clearWave()
  expect(s.kills).toBe(3)
  expect(s.streakReady).toBe(false)
  Object.assign(s.player, { x: -4.5, z: 10 })
  advance(s, { use: true })
  clearWave()
  expect(s.streakReady).toBe(true)
  while (!s.enemies.length) advance(s, {})
  clearWave()
  while (s.relayActive) advance(s, {})
  expect(s.stage).toBe(1)
  expect(s.kills).toBe(7)
  advance(s, { pulse: true })
  expect(s.streakReady).toBe(false)
  expect(s.pulseTime).toBe(3)
  const checkpoint = retry(s)
  expect(checkpoint.stage).toBe(1)
  expect(checkpoint.kills).toBe(7)
  expect(checkpoint.streakReady).toBe(true)
  expect(checkpoint.pulseTime).toBe(0)
  expect(checkpoint.enemies.every((d) => !d.stunned)).toBe(true)
})

test('holding pulse while earning charge cannot activate it without a fresh press', () => {
  const s = create(0)
  const template = { ...s.enemies[0] }
  s.enemies = []
  advance(s, { pulse: true })
  for (let i = 0; i < 5; i++) {
    s.enemies.push({ ...template, id: i, hp: 1, x: 0, z: 23, y: 1.65 })
    advance(s, { fire: true, pulse: true })
    expect(s.events.some((e) => e.kind === 'pulse')).toBe(false)
    advance(s, { pulse: true }, 8)
  }
  expect(s.kills).toBe(5)
  expect(s.streakReady).toBe(true)
  expect(s.pulseTime).toBe(0)
  advance(s, { pulse: false })
  advance(s, { pulse: true })
  expect(s.streakReady).toBe(false)
  expect(s.events.some((e) => e.kind === 'pulse')).toBe(true)
  advance(s, { pulse: true })
  expect(s.events.some((e) => e.kind === 'pulse')).toBe(false)
})

test('infantry walk around low crates at constant eye height', () => {
  const s = create(0)
  s.enemies.splice(1)
  const enemy = s.enemies[0]
  Object.assign(enemy, { x: -5, z: 15 })
  Object.assign(s.player, { x: -5, z: 28 })
  for (let i = 0; i < 300; i++) {
    advance(s, {})
    expect(enemy.y).toBe(1.65)
    const dx = Math.max(0, Math.abs(enemy.x + 5) - 1.5)
    const dz = Math.max(0, Math.abs(enemy.z - 18) - 1)
    expect(Math.hypot(dx, dz)).toBeGreaterThanOrEqual(0.339)
  }
  expect(enemy.z).toBeGreaterThan(19)
})

test('helmet, vest and leg impacts respect the visible silhouette and low cover', () => {
  function shoot(height: number, offset = 0, cover = false) {
    const s = create(1)
    s.enemies.splice(1)
    const x = cover ? -5 : 0
    Object.assign(s.enemies[0], { x: x + offset, z: 16 })
    Object.assign(s.player, { x, z: 22, pitch: Math.atan2(height - 1.65, 6) })
    advance(s, { fire: true })
    return s.events.find((e) => e.kind === 'hit')
  }
  expect(shoot(1.65, 0, true)?.critical).toBe(true)
  expect(shoot(1.2)?.critical).toBe(false)
  expect(shoot(0.5)?.pos.y).toBeLessThan(0.6)
  expect(shoot(0.5, 0, true)).toBeUndefined()
  expect(shoot(1.65, 0.4)).toBeUndefined()
  expect(shoot(2.1)).toBeUndefined()
})

test('Relay Assault keeps one class, survives retry and ends at the first relay', () => {
  const s = retry(create(0, true))
  expect(s.assault).toBe(true)
  expect(s.enemies.every((e) => e.kind === 'standard')).toBe(true)
  s.enemies = []
  Object.assign(s.player, { x: -6, z: 11.5 })
  advance(s, { use: true })
  for (let wave = 0; wave < 2; wave++) {
    expect(s.enemies.map((e) => e.kind)).toEqual(['standard', 'standard'])
    s.enemies = []
    advance(s, {}, 481)
  }
  expect(s.status).toBe('won')
  expect(s.stage).toBe(0)
})
test('impact events distinguish concrete from metal cover', () => {
  for (const [pitch, surface] of [
    [-1, 'concrete'],
    [0, 'metal'],
  ] as const) {
    const s = create(0)
    s.enemies = []
    s.player.pitch = pitch
    advance(s, { fire: true })
    expect(s.events.find((e) => e.kind === 'impact')?.surface).toBe(surface)
  }
})

test('impact normals face the shooter and open sky emits no metal hit', () => {
  for (const [yaw, pitch, expected] of [
    [0, 0, { x: 0, y: 0, z: 1 }],
    [0, -1, { x: 0, y: 1, z: 0 }],
    [-1, 0, { x: -1, y: 0, z: 0 }],
    [0, 1, undefined],
  ] as const) {
    const s = create(1, true)
    s.enemies = []
    Object.assign(s.player, { yaw, pitch })
    advance(s, { fire: true })
    expect(s.events.find((e) => e.kind === 'impact')?.normal).toEqual(expected)
  }
})

test('brass reaches the floor sooner from crouch and loses energy on each bounce', () => {
  const standing = brassTiming(1.65)
  expect(brassTiming(1).first).toBeLessThan(standing.first)
  expect(standing.second).toBeGreaterThan(standing.first)
  expect(standing.rest).toBeGreaterThan(standing.second)
  expect(standing.rest - standing.second).toBeLessThan(
    standing.second - standing.first,
  )
})
