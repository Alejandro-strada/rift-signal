import { expect, test } from 'vitest'
import { equip, weapons } from './loadout'
import { createMatch, retry, step } from './sim'
import type { Input, State } from './types'

function advance(s: State, ticks: number, input: Partial<Input> = {}) {
  const cmd: Input = {
    forward: 0,
    right: 0,
    jump: false,
    crouch: false,
    sprint: false,
    aim: false,
    fire: false,
    reload: false,
    use: false,
    ...input,
  }
  for (let i = 0; i < ticks; i++) step(s, cmd, 1 / 90)
}
test.each([0, 1, 2])(
  'loadout %i controls cadence, reload and rematch',
  (index) => {
    const s = equip(createMatch(1), index, 2 - index)
    const weapon = weapons[index]
    advance(s, 45, { fire: true })
    expect(s.player.ammo).toBe(weapon.mag - [5, 8, 1][index])
    advance(s, 1)
    advance(s, 1, { fire: true })
    if (index === 2) expect(s.player.ammo).toBe(10)
    advance(s, 1, { reload: true })
    expect(s.player.reload).toBeCloseTo(weapon.reload)
    advance(s, Math.floor(weapon.reload * 90) - 1)
    expect(s.player.ammo).toBeLessThan(weapon.mag)
    advance(s, 3)
    expect(s.player.ammo).toBe(weapon.mag)
    expect(retry(s).player).toMatchObject({
      weapon: index,
      operator: 2 - index,
      ammo: weapon.mag,
    })
  },
)
