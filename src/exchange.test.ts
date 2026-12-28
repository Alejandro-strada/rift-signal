import { expect, test } from 'vitest'
import { createMatch, step, retry, arenaSight } from './sim'
import type { Input, State } from './types'
const idle: Input = {
  forward: 0,
  right: 0,
  jump: false,
  crouch: false,
  sprint: false,
  aim: false,
  fire: false,
  reload: false,
  use: false,
}
function tick(s: State, cmd: Partial<Input> = {}, n = 1) {
  for (let i = 0; i < n; i++) step(s, { ...idle, ...cmd }, 1 / 90)
}

test('two squads fight to the limit and can rematch', () => {
  const s = createMatch(1)
  expect(s.enemies.filter((b) => b.ally)).toHaveLength(5)
  expect(s.enemies.filter((b) => !b.ally)).toHaveLength(6)
  const m = s.match!
  for (let i = 0; i < 90 * 180 && s.status === 'playing'; i++) {
    tick(s)
  }
  expect(Math.max(m.blue, m.red)).toBe(30)
  expect(Math.min(m.blue, m.red)).toBeGreaterThan(0)
  expect(s.status).toBe(m.blue === 30 ? 'won' : 'dead')
  expect(retry(s).match).toMatchObject({ red: 0, blue: 0, deaths: 0 })
})
test('ally-safe fire and replacement of defeated operators', () => {
  const s = createMatch(1)
  const friend = s.enemies[0],
    foe = s.enemies[5]
  s.enemies = [friend, foe]
  Object.assign(s.player, { x: -11, z: 27 })
  Object.assign(friend, { x: -11, z: 25 })
  Object.assign(foe, { x: -11, z: 23, hp: 1 })
  tick(s, { fire: true })
  expect(friend.hp).toBe(4)
  expect(s.match?.blue).toBe(1)
  expect(s.kills).toBe(1)
  tick(s, {}, 236)
  expect(s.enemies.map((b) => b.id)).toContain(foe.id)
})
test('low cover conceals crouched and prone players, and prone prevents jumps and sprint', () => {
  const s = createMatch(1)
  s.enemies = []
  Object.assign(s.player, { x: -6, z: 23 })
  const spot = { x: -6, y: 1.65, z: 17 }
  expect(arenaSight(s.player, spot)).toBe(true)
  tick(s, { crouch: true }, 30)
  expect(arenaSight(s.player, spot)).toBe(false)
  tick(s, { prone: true, jump: true, sprint: true, right: 1 }, 45)
  expect(s.player.y).toBeCloseTo(0.43)
  expect(s.player.sprinting).toBe(false)
  expect(s.player.x).toBeCloseTo(-5.46, 1)
  tick(s, {}, 40)
  expect(s.player.y).toBeCloseTo(1.65)
})
test('a sprint slide decelerates on the ground and cannot be chained immediately', () => {
  const s = createMatch(1)
  s.enemies = []
  Object.assign(s.player, { x: -11, z: 27 })
  tick(s, { forward: 1, sprint: true }, 28)
  tick(s, { forward: 1, crouch: true })
  expect(s.events.some((e) => e.kind === 'slide')).toBe(true)
  const start = s.player.z
  tick(s, {}, 12)
  const midway = s.player.z
  tick(s, {}, 12)
  expect(start - midway).toBeGreaterThan(midway - s.player.z)
  expect(s.player.y).toBeCloseTo(0.68)
  tick(s, { forward: 1, sprint: true }, 28)
  tick(s, { crouch: true })
  expect(s.player.stance).toBe('crouch')
})

test('respawn resets movement, ammo and health but preserves the score', () => {
  const s = createMatch(1)
  s.enemies = s.enemies.filter((b) => !b.ally)
  Object.assign(s.player, { x: 0, z: -24, hp: 1, ammo: 7 })
  tick(s, { prone: true }, 120)
  expect(s.match?.respawn).toBeGreaterThan(0)
  expect(s.match?.red).toBe(1)
  tick(s, {}, 255)
  expect(s.player.hp).toBe(100)
  expect(s.player.ammo).toBe(24)
  expect(s.player.z).toBe(27)
  expect(s.match?.deaths).toBe(1)
})

test('both teams use grounded stances and respect slide and reload lockouts', () => {
  const s = createMatch(1)
  const actions = [new Set<string>(), new Set<string>()]
  let blockedShots = 0,
    reloads = 0
  for (let i = 0; i < 90 * 100 && s.status === 'playing'; i++) {
    tick(s)
    for (const b of s.enemies) {
      actions[Number(b.ally)].add(b.stance!)
      if (b.reloading) reloads++
      // The last shot starts a fresh 1.35-second reload on that same tick.
      if (b.stance === 'slide' || (b.reloading && b.reloading < 1.35)) {
        if (s.events.some((e) => e.kind === 'enemy' && e.enemyId === b.id))
          blockedShots++
      }
      if ((b.proneBlend ?? 0) > 0.96 && b.y > 0.49)
        throw Error('Prone helmet too high')
    }
  }
  for (const team of actions)
    expect([...team].sort()).toEqual(['crouch', 'prone', 'slide', 'stand'])
  expect(blockedShots).toBe(0)
  expect(reloads).toBeGreaterThan(0)
})

test('a silent player hidden behind a solid building does not influence the patrol route', () => {
  const trace = (x: number) => {
    const s = createMatch(1)
    const bot = s.enemies.find((b) => !b.ally)!
    s.enemies = [bot]
    Object.assign(bot, { x: 7, z: 6, facing: 0 })
    Object.assign(s.player, { x, z: 18 })
    expect(arenaSight(bot, s.player)).toBe(false)
    tick(s, {}, 40)
    return [bot.x, bot.z, bot.facing]
  }
  expect(trace(6)).toEqual(trace(8))
})

test('prone hit zones extend behind the helmet and leave standing-height shots clear', () => {
  const shot = (pitch: number) => {
    const s = createMatch(1)
    const bot = s.enemies.find((b) => !b.ally)!
    s.enemies = [bot]
    Object.assign(bot, {
      x: -10,
      z: 24,
      y: 0.43,
      facing: Math.PI / 2,
      stance: 'prone',
      proneBlend: 1,
    })
    Object.assign(s.player, { x: -11.25, z: 28, pitch })
    tick(s, { fire: true })
    return bot.hp
  }
  expect(shot(0)).toBe(4)
  expect(shot(Math.atan2(0.13 - 1.65, 4))).toBe(3)
})
