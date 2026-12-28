import { equip, weaponOf } from './loadout'
import { operatorZones } from './operator-pose'
import { blocks, goals, exchange } from './map'
import type { Input, State, EventFX, Vec, Enemy } from './types'

type Point = { x: number; z: number }
const waves = [
  [
    [0, 13],
    [-7.5, 10],
    [6, 7],
  ],
  [
    [-5.5, -1],
    [3, -4],
    [6, -10],
    [-3, -10],
  ],
  [
    [6, -18],
    [-2, -18],
    [-6, -21],
    [1, -26],
    [6, -27],
  ],
]
// Each relay has two scripted arcade waves, with at most four live defenders.
const defenses = [
  [
    [
      [0, 13],
      [-7.5, 16],
    ],
    [
      [6, 7],
      [2, 10],
    ],
  ],
  [
    [
      [6, -6],
      [-3, -10],
    ],
    [
      [6, -18],
      [-2, -18],
    ],
  ],
]
const relayDuration = 16
const pulseDuration = 3
const streakThreshold = 5
const checkpointKills = (stage: number) =>
  waves
    .slice(0, stage)
    .reduce((sum, w, i) => sum + w.length + defenses[i].flat().length, 0)
const stationBlocks = [
  ...blocks,
  ...goals.slice(0, 2).map((g) => ({ ...g, w: 1, d: 1, h: 1.8 })),
]
const clamp = (v: number, limit: number) => Math.max(-limit, Math.min(limit, v))
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
function navigation(solids: typeof blocks) {
  function move(p: Point, dx: number, dz: number, feet: number, r: number) {
    p.x = clamp(p.x + dx, 16 - r)
    p.z = clamp(p.z + dz, 30 - r)
    for (const b of solids) {
      if (feet >= b.h) continue
      const x = p.x - b.x,
        z = p.z - b.z
      const ox = x - clamp(x, b.w / 2),
        oz = z - clamp(z, b.d / 2)
      const l = ox * ox + oz * oz
      if (l > 0 && l < r * r) {
        const k = r / Math.sqrt(l) - 1
        p.x += k * ox
        p.z += k * oz
      }
    }
  }

  // Slab intersections. Direction may be a unit ray or the full displacement of a segment.
  function cast(
    p: Vec,
    dx: number,
    dy: number,
    dz: number,
    limit: number,
    pad = 0,
    normal?: Vec,
  ) {
    const ix = 1 / (dx || 1e-10),
      iy = 1 / (dy || 1e-10),
      iz = 1 / (dz || 1e-10)
    for (const b of solids) {
      const x = (b.x - p.x) * ix,
        w = (b.w / 2 + pad) * Math.abs(ix)
      const z = (b.z - p.z) * iz,
        d = (b.d / 2 + pad) * Math.abs(iz)
      const y = (b.h / 2 - p.y) * iy,
        h = (b.h / 2 + pad) * Math.abs(iy)
      const enter = Math.max(0, x - w, z - d, y - h)
      if (enter < limit && enter <= Math.min(x + w, z + d, y + h)) {
        limit = enter
        if (normal) {
          normal.x = normal.y = normal.z = 0
          if (enter === x - w) normal.x = -Math.sign(dx)
          else if (enter === z - d) normal.z = -Math.sign(dz)
          else normal.y = -Math.sign(dy)
        }
      }
    }
    return limit
  }

  function hasLineOfSight(from: Vec, to: Vec) {
    return cast(from, to.x - from.x, to.y - from.y, to.z - from.z, 1) === 1
  }

  // One shared visibility graph around ground obstacles. All pairs are precomputed
  // so a moving target only requires fresh links at the two ends of the route.
  const free = (a: Point, b: Point) =>
    cast({ x: a.x, y: 0.5, z: a.z }, b.x - a.x, 0, b.z - a.z, 1, 0.36) === 1
  const corners = solids
    .flatMap((b) =>
      [-1, 1].flatMap((i) =>
        [-1, 1].map((j) => ({
          x: b.x + i * (b.w / 2 + 0.46),
          z: b.z + j * (b.d / 2 + 0.46),
        })),
      ),
    )
    .filter((c) => Math.abs(c.x) < 15.25 && Math.abs(c.z) < 29.25 && free(c, c))
  const costs = corners.map((a) =>
    corners.map((b) => (free(a, b) ? distance(a, b) : Infinity)),
  )
  for (const [i, via] of costs.entries())
    for (const row of costs) {
      for (let j = 0; j < row.length; j++)
        row[j] = Math.min(row[j], row[i] + via[j])
    }
  function route(a: Point, b: Point) {
    if (free(a, b)) return b
    let best = Infinity,
      result = b
    const ends = corners.map((c) => (free(b, c) ? distance(b, c) : Infinity))
    // A player hugging a wall may be inside the navigation clearance margin.
    if (!ends.some(Number.isFinite))
      corners.forEach((c, i) => {
        if (cast({ x: c.x, y: 0.5, z: c.z }, b.x - c.x, 0, b.z - c.z, 1) === 1)
          ends[i] = distance(b, c)
      })
    corners.forEach((c, i) => {
      const start = distance(a, c)
      if (start < 0.12 || !free(a, c)) return
      for (let j = 0; j < ends.length; j++) {
        const length = start + costs[i][j] + ends[j]
        if (length < best) {
          best = length
          result = c
        }
      }
    })
    return result
  }

  return { move, cast, route, hasLineOfSight, solids, free }
}
const station = navigation(stationBlocks)
const arena = navigation(exchange)
const { move, route, hasLineOfSight } = station
export { hasLineOfSight }
export const arenaSight = arena.hasLineOfSight

type Bot = Enemy & {
  brain?: Brain
  opponentId?: number
  cycle?: number

  delay: number
  pathTime: number
  target: Point
  lock?: Point
}
function spawnBot(
  x: number,
  z: number,
  id: number,
  difficulty: number,
  kind: Enemy['kind'] = 'standard',
  delay = 1.85,
): Bot {
  const hp =
    [3, 4, 5][difficulty] + (kind === 'scout' ? -1 : kind === 'heavy' ? 2 : 0)
  return {
    x,
    y: 1.65,
    z,
    id,
    hp,
    kind,
    stunned: 0,
    delay,
    pathTime: 0,
    target: { x, z },
  }
}
function wave(stage: number, difficulty: number): Bot[] {
  return waves[stage].map(([x, z], i) =>
    spawnBot(x, z, stage * 10 + i, difficulty, 'standard', 1.85 + i * 0.48),
  )
}
function reinforcement(s: Game, index: number) {
  const positions = defenses[s.stage][index]
  const kinds = ['scout', 'heavy'] as const
  s.enemies.push(
    ...positions.map(([x, z], i) =>
      spawnBot(
        x,
        z,
        100 + s.stage * 10 + index * 2 + i,
        s.difficulty,
        s.assault ? 'standard' : kinds[(index + i) % 2],
        2.4 + i * 0.48,
      ),
    ),
  )
}
function start(difficulty: number, stage: number, checkpointCharge = 0) {
  const spawn = stage
    ? { ...goals[stage - 1], z: goals[stage - 1].z + 1.5 }
    : { x: 0, z: 26 }
  return {
    difficulty,
    match: undefined as State['match'],
    waiting: [] as { id: number; at: number }[],
    stage,
    time: 0,
    assault: false,
    kills: checkpointKills(stage),
    relayActive: false,
    relayTime: 0,
    relayDuration,
    defenseIndex: 0,
    streakReady: checkpointCharge >= streakThreshold,
    streakCharge: checkpointCharge,
    checkpointCharge,
    pulseTime: 0,
    pulseHeld: false,
    player: {
      ...spawn,
      weapon: 0,
      operator: 0,
      y: 1.65,
      yaw: 0,
      pitch: 0,
      hp: 100,
      ammo: 24,
      reload: 0,
      sprinting: false,
      stance: 'stand' as State['player']['stance'],
      diving: false,
    },
    status: 'playing' as State['status'],
    enemies: wave(stage, difficulty),
    events: [] as EventFX[],
    feet: 0,
    vy: 0,
    eye: 1.65,
    vx: 0,
    vz: 0,
    walk: 0,
    jumping: false,
    crouching: false,
    slideCooldown: 0,
    diveTime: 0,
    diveX: 0,
    diveZ: 0,
    trigger: 0,
    fireHeld: false,
    regen: 0,
  }
}
type Game = ReturnType<typeof start>
export function create(difficulty: number, assault = false): State {
  return { ...start(difficulty, 0), assault }
}
export function retry(state: State): State {
  const game = state as Game
  if (game.match)
    return equip(
      createMatch(game.difficulty),
      game.player.weapon,
      game.player.operator,
    )
  const next = start(game.difficulty, state.stage, game.checkpointCharge)
  next.assault = game.assault
  next.time = state.time
  return equip(next, game.player.weapon, game.player.operator)
}
function emit(
  s: Game,
  kind: EventFX['kind'],
  { x, y, z }: Vec,
  critical?: boolean,
  enemyId?: number,
) {
  s.events.push({
    kind,
    pos: { x, y, z },
    ...(enemyId === undefined ? {} : { enemyId }),
    ...(critical === undefined ? {} : { critical }),
  })
}

function locomotion(s: Game, input: Input, dt: number) {
  const p = s.player
  const motion = Math.hypot(input.right, input.forward)
  const momentum = Math.hypot(s.vx, s.vz)
  const { move, solids } = s.match ? arena : station
  s.slideCooldown = Math.max(0, s.slideCooldown - dt)
  if (input.prone) s.diveTime = 0
  if (
    p.sprinting &&
    !s.slideCooldown &&
    !input.prone &&
    !s.crouching &&
    input.crouch &&
    !input.jump &&
    s.vy === 0 &&
    momentum > 4.6
  ) {
    s.diveTime = 0.48
    s.diveX = s.vx / momentum
    s.diveZ = s.vz / momentum
    s.slideCooldown = 1.05
    emit(s, 'slide', p)
  }
  s.crouching = input.crouch
  p.diving = s.diveTime > 0
  p.stance = p.diving
    ? 'slide'
    : input.prone
      ? 'prone'
      : input.crouch
        ? 'crouch'
        : 'stand'
  p.sprinting =
    !input.prone &&
    !p.diving &&
    input.sprint &&
    !input.crouch &&
    !input.fire &&
    !input.aim &&
    motion > 0.15
  const speed = input.prone
    ? 1.15
    : input.crouch
      ? 2.2
      : input.aim
        ? 2.9
        : p.sprinting
          ? 7.7
          : 4.6
  const m = speed / Math.max(1, motion)
  const c = Math.cos(p.yaw),
    sn = Math.sin(p.yaw)
  const accel = 1 - Math.exp(-dt * (s.vy ? 8 : 26))
  if (p.diving) {
    const glide = 2.2 + 7.5 * (s.diveTime / 0.48)
    s.vx = s.diveX * glide
    s.vz = s.diveZ * glide
    s.diveTime = Math.max(0, s.diveTime - dt)
  } else {
    s.vx += ((c * input.right - sn * input.forward) * m - s.vx) * accel
    s.vz += ((-sn * input.right - c * input.forward) * m - s.vz) * accel
  }
  if (!input.prone && !p.diving && input.jump && !s.jumping && s.vy === 0) {
    s.vy = 7.7
    emit(s, 'jump', p)
  }
  s.jumping = input.jump
  const x = p.x,
    z = p.z
  move(p, s.vx * dt, s.vz * dt, s.feet, 0.38)
  let floor = 0
  for (const b of solids)
    if (
      s.feet >= b.h &&
      Math.abs(p.x - b.x) < b.w / 2 + 0.37 &&
      Math.abs(p.z - b.z) < b.d / 2 + 0.37
    )
      floor = Math.max(floor, b.h)
  s.vy -= 19 * dt
  s.feet += s.vy * dt
  if (s.feet <= floor) {
    if (s.vy < -3) emit(s, 'land', p)
    s.feet = floor
    s.vy = 0
    s.walk += Math.hypot(x - p.x, z - p.z)
    if (!p.diving && !input.prone && s.walk > 1.8) {
      emit(s, 'step', p)
      s.walk = 0
    }
  }
  const eyeTarget = input.prone
    ? 0.43
    : p.diving
      ? 0.68
      : input.crouch
        ? 1
        : 1.65
  s.eye += (eyeTarget - s.eye) * (1 - Math.exp(-dt * 20))
  p.y = s.feet + s.eye
}
// Eye height is the shared anchor for perception, aiming and the helmet.
const bodyZones = [
  [0, 0.155, 0.19],
  [0.45, 0.29, 0.405],
  [1.16, 0.225, 0.49],
] as const

function rifle(s: Game, input: Input, dt: number) {
  const p = s.player
  const weapon = weaponOf(p)
  const pressed = input.fire && !s.fireHeld
  s.fireHeld = input.fire
  s.trigger = Math.max(0, s.trigger - dt)
  if (p.sprinting || p.diving) {
    p.reload = 0
    return
  }
  if (p.reload > 0) {
    p.reload = Math.max(0, p.reload - dt)
    if (!p.reload) p.ammo = weapon.mag
    return
  }
  if (!p.ammo || (input.reload && p.ammo < weapon.mag)) {
    p.reload = weapon.reload
    emit(s, 'reload', p)
    return
  }
  if (!input.fire || (p.weapon === 2 && !pressed) || s.trigger > 1e-7) return
  s.trigger = weapon.interval
  p.ammo--
  emit(s, 'fire', p)
  const x = -Math.sin(p.yaw) * Math.cos(p.pitch),
    z = -Math.cos(p.yaw) * Math.cos(p.pitch),
    y = Math.sin(p.pitch)
  const normal = { x: 0, y: 0, z: 0 }
  let reach = (s.match ? arena : station).cast(
    p,
    x,
    y,
    z,
    Math.min(
      y < 0 ? -p.y / y : 80,
      (16 - Math.sign(x) * p.x) / (Math.abs(x) || 1e-9),
      (30 - Math.sign(z) * p.z) / (Math.abs(z) || 1e-9),
    ),
    0,
    normal,
  )
  let hit: Bot | undefined
  let critical = false
  for (const d of s.enemies) {
    if (d.ally) continue
    // Intersect a helmet, torso and lower body in local ellipsoid space.
    // The same ray parameter lets solid cover win over every body zone.
    const zones = s.match
      ? operatorZones(d)
      : bodyZones.map(([drop, w, h]) => [d.y - drop, w, h, 0])
    const yaw = d.facing ?? 0
    for (const [center, width, height, offset] of zones) {
      const u = d.x + offset * Math.sin(yaw) - p.x,
        v = center - p.y,
        w = d.z + offset * Math.cos(yaw) - p.z
      const scale = (width / height) ** 2
      const a = x * x + y * y * scale + z * z
      const dot = u * x + v * y * scale + w * z
      const disc =
        dot * dot - a * (u * u + v * v * scale + w * w - width * width)
      if (disc < 0 || dot < 0) continue
      const t = Math.max(0, (dot - Math.sqrt(disc)) / a)
      if (t < reach) {
        hit = d
        critical = center === d.y
        reach = t
      }
    }
  }
  if (hit) {
    const contact = {
      x: p.x + x * reach,
      y: p.y + y * reach,
      z: p.z + z * reach,
    }
    if (hit.brain) underFire(hit, p, s.time)
    hit.hp = Math.round((hit.hp - weapon.damage) * 10) / 10
    if (hit.hp <= 0) {
      s.kills++
      s.streakCharge = Math.min(streakThreshold, s.streakCharge + 1)
      s.streakReady = s.streakCharge === streakThreshold
      if (s.match) down(s, hit)
      else s.enemies.splice(s.enemies.indexOf(hit), 1)
      emit(s, 'kill', contact, critical, hit.id)
    } else emit(s, 'hit', contact, critical, hit.id)
  } else if (reach < 80) {
    const pos = {
      x: p.x + x * reach,
      y: p.y + y * reach,
      z: p.z + z * reach,
    }
    if (pos.y < 0.001) normal.y = 1
    // The invisible movement boundary has no material to strike.
    if (!normal.x && !normal.y && !normal.z) return
    s.events.push({
      kind: 'impact',
      normal,
      pos,
      surface: pos.y < 0.001 ? 'concrete' : 'metal',
    })
  }
}

function attack(s: Game, d: Bot, dt: number) {
  const p = s.player
  if (d.stunned && d.stunned > 0) {
    d.stunned = Math.max(0, d.stunned - dt)
    d.lock = undefined
    d.delay = Math.max(1, d.delay)
    return
  }
  const range = distance(p, d)
  const sees = range < 24 && hasLineOfSight(d, p)
  const phase = s.time * 1.5 + d.id
  d.pathTime -= dt
  if (d.pathTime <= 0 || distance(d.target, d) < 0.09) {
    d.target = route(d, p)
    d.pathTime = 0.28
  }
  const target = sees && range < 11 ? p : d.target
  const dist = distance(target, d) || 1
  const dx = (target.x - d.x) / dist,
    dz = (target.z - d.z) / dist
  const speed =
    (2.35 + s.difficulty * 0.45 + s.stage * 0.2) *
    (d.kind === 'scout' ? 1.3 : d.kind === 'heavy' ? 0.68 : 1)
  const forward = !sees || range > 11 ? speed : clamp(range - 8, speed)
  const strafe = sees ? Math.cos(phase) * 1.35 : 0
  let vx = dx * forward - dz * strafe,
    vz = dz * forward + dx * strafe
  for (const other of s.enemies) {
    if (other === d) continue
    const r = distance(other, d)
    if (r < 2.5 && r > 0) {
      const push = ((2.5 - r) * 3) / r
      vx += (d.x - other.x) * push
      vz += (d.z - other.z) * push
    }
  }
  move(d, vx * dt, vz * dt, 0, 0.34)
  if (!sees || !hasLineOfSight(d, p)) {
    d.delay = Math.max(0.7, d.delay - dt)
    d.lock = undefined
    return
  }
  d.delay -= dt
  if (d.delay < 0.24 && !d.lock) d.lock = { x: p.x, z: p.z }
  if (d.delay <= 0) {
    s.events.push({
      kind: 'enemy',
      enemyId: d.id,
      pos: { x: d.x, y: d.y - 0.16, z: d.z },
      end: { ...(d.lock ?? p), y: p.y - 0.34 },
    })
    if (d.lock && distance(p, d.lock) < [0.72, 0.96, 1.28][s.difficulty]) {
      p.hp = Math.max(0, p.hp - [5, 9, 14][s.difficulty])
      emit(s, 'damage', d)
      s.regen = 4
    }
    d.lock = undefined
    d.delay = [2.85, 2.25, 1.75][s.difficulty] + 0.34 * Math.sin(phase)
  }
}

function pulse(s: Game, input: Input, dt: number) {
  s.pulseTime = Math.max(0, s.pulseTime - dt)
  const pressed = !!input.pulse && !s.pulseHeld
  s.pulseHeld = !!input.pulse
  if (!pressed || !s.streakReady) return
  s.streakCharge = 0
  s.streakReady = false
  s.pulseTime = pulseDuration
  emit(s, 'pulse', s.player)
  for (const enemy of s.enemies) {
    if (!enemy.ally && distance(enemy, s.player) <= 14) {
      enemy.stunned = pulseDuration
      enemy.lock = undefined
    }
  }
}

function objective(s: Game, input: Input, dt: number) {
  if (s.relayActive) {
    s.relayTime = Math.max(0, s.relayTime - dt)
    if (s.defenseIndex === 1 && s.relayTime <= s.relayDuration / 2) {
      reinforcement(s, 1)
      s.defenseIndex = 2
    }
    if (s.relayTime > 1e-7 || s.enemies.length) return
    s.relayTime = 0
    s.relayActive = false
    s.defenseIndex = 0
    s.checkpointCharge = s.streakCharge
    emit(s, 'use', s.player)
    if (s.assault) {
      s.status = 'won'
      return
    }
    s.enemies = wave(++s.stage, s.difficulty)
    s.player.hp = 100
    s.player.ammo = weaponOf(s.player).mag
    s.player.reload = 0
    return
  }
  if (
    s.enemies.length ||
    !input.use ||
    distance(s.player, goals[s.stage]) > 2.7
  )
    return
  if (s.stage === goals.length - 1) {
    emit(s, 'use', s.player)
    s.status = 'won'
    return
  }
  s.relayActive = true
  s.relayTime = s.relayDuration
  s.defenseIndex = 1
  reinforcement(s, 0)
  emit(s, 'relay-start', s.player)
}

export function step(state: State, input: Input, dt: number) {
  const s = state as Game
  s.events.length = 0
  if (s.status !== 'playing') return
  s.time += dt
  if (s.match) {
    matchStep(s, input, dt)
    return
  }
  locomotion(s, input, dt)
  if (s.assault) s.player.z = Math.max(6.4, s.player.z)
  rifle(s, input, dt)
  pulse(s, input, dt)
  for (const d of s.enemies) {
    attack(s, d, dt)
    if (s.assault) d.z = Math.max(6.4, d.z)
    if (s.player.hp === 0) {
      s.status = 'dead'
      return
    }
  }
  s.regen -= dt
  if (s.regen <= 0) s.player.hp = Math.min(100, s.player.hp + dt * 12)
  objective(s, input, dt)
}

const lanes = [-13, -8, -3, 3, 8, 13]
function operator(id: number): Bot {
  const ally = id < 6
  const side = ally ? 1 : -1
  const x = lanes[id % 6] * side
  return {
    ...spawnBot(x, 26 * side, id, 1, 'standard', 0.55),
    ally,
    stance: 'stand',
    brain: makeBrain(id),
    facing: ally ? Math.PI : 0,
  }
}
export function createMatch(difficulty: number): State {
  const s = start(difficulty, 0)
  s.match = { blue: 0, red: 0, limit: 30, respawn: 0, deaths: 0 }
  s.player.x = -2.6
  s.enemies = Array.from({ length: 12 }, (_, i) => operator(i)).filter(
    (b) => b.id !== 2,
  )
  return s
}

function down(s: Game, victim: Bot | State['player']) {
  const m = s.match!
  if ('id' in victim) {
    s.enemies.splice(s.enemies.indexOf(victim), 1)
    s.waiting.push({ id: victim.id, at: s.time + 2.6 })
    if (victim.ally) m.red++
    else m.blue++
  } else {
    m.red++
    m.deaths++
    m.respawn = 2.6
    s.streakCharge = 0
    s.streakReady = false
  }
  if (m.blue >= m.limit) s.status = 'won'
  if (m.red >= m.limit) s.status = 'dead'
}

// Pick a clear spawn away from sight lines and occupied pads.
function safePad(s: Game, ally: boolean) {
  let best = -Infinity,
    x = 0
  const z = ally ? 27 : -27
  for (const pad of [0, ...lanes]) {
    const point = { x: pad, y: 1.65, z }
    let score = 60
    for (const other of [...s.enemies, s.player]) {
      if (!other.hp) continue
      const d = distance(other, point)
      const friendly = ('ally' in other ? other.ally : true) === ally
      score = Math.min(
        score,
        friendly ? d * 6 : d - (arenaSight(other, point) ? 15 : 0),
      )
    }
    if (score > best) {
      best = score
      x = pad
    }
  }
  return { x, z }
}

type Rival = Bot | State['player']
type Brain = ReturnType<typeof makeBrain>
function makeBrain(id: number) {
  return {
    velocity: { x: 0, z: 0 },
    slide: { x: 0, z: 0 },
    slideUntil: 0,
    nextSlide: 0,
    duckUntil: 0,
    proneUntil: 0,
    nextDrop: 0,
    hurtUntil: 0,
    magazine: 24,
    recoverAt: 0,
    lockY: 0,
    strafe: 0,
    changeAt: 0,
    memory: undefined as Point | undefined,
    forgetAt: 0,
    cover: undefined as Point | undefined,
    leaveAt: 0,
    nextCover: 0,
    routeIndex: 0,
    lane: lanes[id % 6] * (id < 6 ? 1 : -1),
    // Each operator has an independent stream for reproducible fixed-step matches.
    seed: (id + 1) * 317,
  }
}
function roll(b: Brain) {
  b.seed = (Math.imul(1664525, b.seed) + 1013904223) >>> 0
  return b.seed / 4294967296
}
function remember(b: Brain, point: Point, until: number) {
  b.memory = { x: point.x, z: point.z }
  b.forgetAt = until
}
function underFire(d: Bot, source: Point, time: number) {
  const b = d.brain!
  b.hurtUntil = time + 0.92
  b.recoverAt = time + 4
  remember(b, source, time + 1.7)
  d.pathTime = 0
}

function heading(d: Bot, p: Point) {
  return Math.atan2(p.x - d.x, p.z - d.z)
}
function turn(angle: number) {
  return Math.atan2(Math.sin(angle), Math.cos(angle))
}
function patrolPoint(d: Bot, b: Brain) {
  const side = d.ally ? 1 : -1
  const wide = Math.abs(b.lane) > 6
  const x = wide
    ? Math.sign(b.lane) * (Math.abs(b.lane) > 10 ? 14.7 : 10.7)
    : b.lane
  const route = [
    { x, z: side * 6 },
    { x: wide ? Math.sign(x) * 9.5 : x, z: -side * 5 },
    { x: wide ? x : Math.sign(x) * 3, z: -side * 17 },
    { x: -Math.sign(x) * 3, z: -side * 6 },
  ]
  if (distance(d, route[b.routeIndex]) < 1.1) {
    b.routeIndex = (b.routeIndex + 1) % route.length
    if (!b.routeIndex) b.lane *= -1
  }
  return route[b.routeIndex]
}

// Prefer a nearby, reachable blind spot on the far face of a barrier.
function escapePoint(s: Game, d: Bot, threat: Vec) {
  let best = 6.5,
    result: Point | undefined
  for (const wall of exchange) {
    if (distance(wall, d) > 9) continue
    for (const axis of ['x', 'z'] as const) {
      const edge = axis === 'x' ? wall.w : wall.d
      const point = {
        x: wall.x + clamp(d.x - wall.x, wall.w * 0.4),
        z: wall.z + clamp(d.z - wall.z, wall.d * 0.4),
      }
      point[axis] =
        wall[axis] + Math.sign(wall[axis] - threat[axis]) * (edge / 2 + 0.58)
      const length = distance(d, point)
      if (
        length >= best ||
        Math.abs(point.x) > 15.5 ||
        !arena.free(d, point) ||
        arenaSight({ ...point, y: 0.94 }, threat)
      )
        continue
      if (
        s.enemies.some(
          (other) =>
            other !== d && other.ally === d.ally && distance(other, point) < 1,
        )
      )
        continue
      best = length
      result = point
    }
  }
  return result
}

function decide(s: Game, d: Bot, b: Brain, current?: Rival) {
  const now = s.time
  d.pathTime = 0.13 + roll(b) * 0.12
  const candidates: Rival[] = s.enemies.filter((o) => o.ally !== d.ally)
  if (!d.ally && s.player.hp) candidates.push(s.player)
  let seen: Rival | undefined,
    best = Infinity
  for (const target of candidates) {
    const range = distance(d, target)
    if (range > 28) continue
    const angle = Math.abs(turn(heading(d, target) - d.facing!))
    if (range > 3 && angle > 1.35 && target !== current) continue
    const cost = range + angle * 4 - (target === current ? 5 : 0)
    if (cost < best && arenaSight(d, target)) {
      best = cost
      seen = target
    }
  }
  if (seen !== current) {
    d.lock = undefined
    d.delay = Math.max(d.delay, 0.23 + roll(b) * 0.23)
  }
  d.opponentId = seen ? ('id' in seen ? seen.id : -1) : undefined
  if (seen) remember(b, seen, now + 1.65)
  else if (now > b.forgetAt || (b.memory && distance(d, b.memory) < 1))
    b.memory = undefined
  if (now > b.leaveAt) b.cover = undefined
  if (!d.reloading && (b.magazine === 0 || (!seen && b.magazine < 10))) {
    d.reloading = 1.35
    d.lock = undefined
  }
  if (seen && now > b.nextCover && (b.hurtUntil > now || d.reloading)) {
    b.nextCover = now + 2.6
    b.cover = escapePoint(s, d, seen)
    if (b.cover) {
      b.leaveAt = now + 1.25 + distance(b.cover, d) / 5
      b.proneUntil = 0
    }
  }
  if (now > b.changeAt) {
    b.changeAt = now + 0.38 + roll(b) * 0.72
    b.strafe =
      roll(b) < 0.2 ? 0 : (roll(b) < 0.5 ? -1 : 1) * (1.35 + roll(b) * 1.4)
  }
  if (seen && !b.cover && now > b.nextDrop && now > b.slideUntil + 0.35) {
    const range = distance(seen, d)
    const yaw = heading(d, seen)
    const rear = { x: d.x - 1.6 * Math.sin(yaw), z: d.z - 1.6 * Math.cos(yaw) }
    const anchor = d.id % 3 === 1
    if (
      range > 10 &&
      Math.abs(rear.x) < 15.6 &&
      Math.abs(rear.z) < 29.6 &&
      arena.free(d, rear) &&
      arenaSight({ ...d, y: 0.43 }, seen) &&
      roll(b) < (anchor ? 0.8 : 0.24)
    ) {
      b.proneUntil = now + 1.2 + roll(b) * 1.25
      b.nextDrop = now + 4.4
    } else if (range > 4 && (b.hurtUntil > now || roll(b) < 0.42)) {
      b.duckUntil = now + 0.48 + roll(b) * 0.64
      b.nextDrop = now + 2
    }
  }
  const destination = b.cover ?? b.memory ?? patrolPoint(d, b)
  d.target = arena.route(d, destination)
  // Cut across open ground with momentum, or slide into a chosen refuge.
  const speed = Math.hypot(b.velocity.x, b.velocity.z)
  const dir = { x: b.velocity.x / (speed || 1), z: b.velocity.z / (speed || 1) }
  const runout = { x: d.x + dir.x * 2.9, z: d.z + dir.z * 2.9 }
  const crossing =
    Math.abs(Math.abs(d.z) - 6) < 1.9 ||
    (Math.abs(d.z) > 17 && Math.abs(d.z) < 21)
  if (
    speed > 4.65 &&
    now > b.nextSlide &&
    d.stance === 'stand' &&
    !d.reloading &&
    (b.cover || seen || (crossing && roll(b) < 0.36)) &&
    (!b.cover || distance(b.cover, d) > 2.45) &&
    arena.free(d, runout) &&
    Math.abs(runout.x) < 15.6 &&
    Math.abs(runout.z) < 29.6
  ) {
    b.slide = dir
    b.slideUntil = now + 0.48
    b.nextSlide = now + 3.6 + roll(b) * 2
    b.duckUntil = now + 0.82
    b.proneUntil = 0
    emit(s, 'slide', d, undefined, d.id)
  }
  return seen
}

function posture(d: Bot, b: Brain, now: number, dt: number) {
  const tucked = b.cover && distance(d, b.cover) < 0.8
  d.stance =
    now < b.slideUntil
      ? 'slide'
      : now < b.proneUntil
        ? 'prone'
        : tucked || now < b.duckUntil || (d.reloading && !b.cover)
          ? 'crouch'
          : 'stand'
  const k = 1 - Math.exp(-dt * (d.stance === 'prone' ? 9 : 16))
  const blend = (value = 0, on: boolean) => value + (Number(on) - value) * k
  d.crouchBlend = blend(d.crouchBlend, d.stance === 'crouch')
  d.proneBlend = blend(d.proneBlend, d.stance === 'prone')
  d.slideBlend = blend(d.slideBlend, d.stance === 'slide')
  d.y = 1.65 - 0.65 * d.crouchBlend - 1.22 * d.proneBlend - 0.97 * d.slideBlend
}

function skirmish(s: Game, d: Bot, dt: number) {
  const b = d.brain!,
    now = s.time
  if (d.stunned) {
    d.stunned = Math.max(0, d.stunned - dt)
    d.lock = undefined
    d.delay = 0.5
    b.velocity = { x: 0, z: 0 }
    b.slideUntil = 0
    posture(d, b, now, dt)
    return
  }
  if (d.reloading) {
    d.reloading = Math.max(0, d.reloading - dt)
    if (!d.reloading) b.magazine = 24
  }
  if (b.recoverAt && now > b.recoverAt && d.hp < 4) {
    d.hp = Math.min(4, d.hp + 1)
    b.recoverAt = now + 0.35
  }
  d.pathTime -= dt
  let enemy: Rival | undefined =
    d.opponentId === -1
      ? s.player
      : s.enemies.find((o) => o.id === d.opponentId)
  if (d.pathTime <= 0 || (d.opponentId !== undefined && !enemy?.hp))
    enemy = decide(s, d, b, enemy)
  if (enemy && distance(d, enemy) < 6) b.proneUntil = 0
  posture(d, b, now, dt)
  const visible = enemy && arenaSight(d, enemy) ? enemy : undefined
  const sliding = d.stance === 'slide'
  const aim = visible ?? b.memory ?? d.target
  const delta = turn(heading(d, aim) - d.facing!)
  d.facing = d.facing! + clamp(delta, dt * (d.stance === 'prone' ? 3 : 8))
  d.aimPitch = visible ? Math.atan2(d.y - visible.y, distance(d, visible)) : 0
  const duel = visible && !b.cover
  const goal = duel ? visible : d.target
  const range = distance(goal, d) || 0.001
  const dx = (goal.x - d.x) / range,
    dz = (goal.z - d.z) / range
  const preferred = [6, 13, 9][d.id % 3]
  const pace = duel ? clamp(range - preferred, 3) : Math.min(6.2, range * 6)
  const strafe = duel ? b.strafe : 0
  let vx = dx * pace - dz * strafe,
    vz = dz * pace + dx * strafe
  for (const other of [...s.enemies, s.player]) {
    if (other === d || !other.hp) continue
    const r = distance(other, d)
    if (r < 1.55 && r > 0) {
      const repel = ((1.55 - r) * 4) / r
      vx += (d.x - other.x) * repel
      vz += (d.z - other.z) * repel
    }
  }
  const speed = d.stance === 'prone' ? 0.24 : d.stance === 'crouch' ? 2.2 : 6.2
  const scale = Math.min(1, speed / (Math.hypot(vx, vz) || 1))
  const accel = 1 - Math.exp(-dt * 15)
  if (sliding) {
    const glide = 2.2 + (7.5 * (b.slideUntil - now)) / 0.48
    b.velocity = { x: b.slide.x * glide, z: b.slide.z * glide }
  } else {
    b.velocity.x += (vx * scale - b.velocity.x) * accel
    b.velocity.z += (vz * scale - b.velocity.z) * accel
  }
  const x = d.x,
    z = d.z
  arena.move(d, b.velocity.x * dt, b.velocity.z * dt, 0, 0.34)
  const actualSpeed = distance({ x, z }, d) / dt
  if (actualSpeed < 0.5 && speed > 1 && Math.hypot(vx, vz) > 3 && !duel) {
    b.slideUntil = 0
    b.velocity = { x: 0, z: 0 }
  }
  d.delay -= dt
  if (
    !enemy ||
    !visible ||
    sliding ||
    d.reloading ||
    Math.abs(delta) > 0.17 ||
    !arenaSight(d, enemy)
  ) {
    d.lock = undefined
    d.delay = Math.max(d.delay, 0.22)
    return
  }
  if (!d.lock && d.delay < 0.15) {
    d.lock = { x: enemy.x, z: enemy.z }
    b.lockY = enemy.y
  }
  if (d.delay > 0) return
  const lock = d.lock ?? enemy
  d.lock = undefined
  const cycle = (d.cycle = (d.cycle ?? 0) + 1)
  d.delay = cycle % 3 === 0 ? 0.48 + roll(b) * 0.38 : 0.15 + roll(b) * 0.06
  const playerTarget = !('id' in enemy)
  const accuracy =
    (playerTarget ? [0.42, 0.58, 0.74][s.difficulty] : 0.57) +
    0.15 * d.proneBlend! +
    0.08 * d.crouchBlend! -
    0.035 * actualSpeed -
    0.012 * Math.max(0, distance(d, enemy) - 11)
  const hit =
    distance(enemy, lock) < 0.85 &&
    Math.abs(b.lockY - enemy.y) < 0.49 &&
    roll(b) < accuracy
  const miss = hit ? 0 : roll(b) < 0.5 ? -0.85 : 0.85
  const end = {
    x: lock.x + miss * Math.cos(d.facing),
    y: b.lockY - 0.12,
    z: lock.z - miss * Math.sin(d.facing),
  }
  const pos = { x: d.x, y: d.y - 0.13, z: d.z }
  if (!arenaSight(pos, end)) return
  b.magazine--
  if (!b.magazine) {
    d.reloading = 1.35
    b.cover = undefined
    d.pathTime = 0
  }
  s.events.push({ kind: 'enemy', enemyId: d.id, pos, end })
  if (!hit) return
  if (!('id' in enemy)) {
    enemy.hp = Math.max(0, enemy.hp - [9, 14, 19][s.difficulty])
    emit(s, 'damage', d)
    s.regen = 4
  } else {
    enemy.hp = Math.max(0, enemy.hp - 1)
    underFire(enemy, d, now)
  }
  if (!enemy.hp) down(s, enemy)
}

function matchStep(s: Game, input: Input, dt: number) {
  const m = s.match!
  for (const slot of s.waiting) {
    if (s.time < slot.at) continue
    const bot = operator(slot.id)
    // A new life can take a different opening lane and burst sequence.
    const brain = bot.brain!
    brain.seed += Math.floor(s.time * 90)
    if (roll(brain) < 0.42) brain.lane *= -1
    Object.assign(bot, safePad(s, !!bot.ally))
    s.enemies.push(bot)
  }
  s.waiting = s.waiting.filter((slot) => slot.at > s.time)
  if (m.respawn > 0) {
    m.respawn = Math.max(0, m.respawn - dt)
    if (!m.respawn) {
      const fresh = start(s.difficulty, 0)
      equip(fresh, s.player.weapon, s.player.operator)
      Object.assign(fresh.player, safePad(s, true))
      Object.assign(s, fresh, {
        match: m,
        enemies: s.enemies,
        waiting: s.waiting,
        time: s.time,
        kills: s.kills,
      })
    }
  } else {
    locomotion(s, input, dt)
    rifle(s, input, dt)
    pulse(s, input, dt)
    s.regen -= dt
    if (s.regen <= 0) s.player.hp = Math.min(100, s.player.hp + dt * 12)
  }
  for (const d of [...s.enemies]) {
    if (s.status !== 'playing') break
    if (d.hp) skirmish(s, d, dt)
  }

  // Gunfire reveals a short-lived area of interest, never a live target.
  for (const e of s.events) {
    if (e.kind !== 'fire' && e.kind !== 'enemy') continue
    const friendly = e.kind === 'fire' || e.enemyId! < 6
    for (const d of s.enemies) {
      const b = d.brain!
      if (
        d.ally === friendly ||
        d.opponentId !== undefined ||
        b.hurtUntil > s.time ||
        distance(d, e.pos) > 16
      )
        continue
      remember(
        b,
        { x: Math.round(e.pos.x / 2) * 2, z: Math.round(e.pos.z / 2) * 2 },
        s.time + 1.1,
      )
    }
  }
}
