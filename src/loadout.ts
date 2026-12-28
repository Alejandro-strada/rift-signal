import type { State } from './types'

export const weapons = [
  {
    name: 'VX-24',
    type: 'Assault rifle',
    mag: 24,
    interval: 0.1,
    damage: 1,
    reload: 1.35,
    zoom: 54,
    ads: 0.185,
    recoil: 1,
    finish: 0xffffff,
  },
  {
    name: 'Kite-32',
    type: 'Rapid carbine',
    mag: 32,
    interval: 1 / 15,
    damage: 0.8,
    reload: 1.16,
    zoom: 58,
    ads: 0.14,
    recoil: 0.68,
    finish: 0x98d9e5,
  },
  {
    name: 'Atlas-12',
    type: 'Marksman rifle',
    mag: 12,
    interval: 1 / 3,
    damage: 2,
    reload: 1.68,
    zoom: 38,
    ads: 0.245,
    recoil: 1.52,
    finish: 0xffc68d,
  },
] as const
export const operators = [
  { name: 'Rook', kit: 'Field olive', color: 0xabb68a, gloves: 0xc1c59e },
  { name: 'Nyx', kit: 'Midnight blue', color: 0x587598, gloves: 0x759abd },
  { name: 'Flint', kit: 'Desert tan', color: 0xffbc84, gloves: 0xffbf88 },
] as const

export function equip(s: State, weapon = 0, operator = 0) {
  s.player.weapon = weapon
  s.player.operator = operator
  s.player.ammo = weapons[weapon].mag
  return s
}
export const weaponOf = (p: State['player']) => weapons[p.weapon ?? 0]
