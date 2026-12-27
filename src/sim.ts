import { blocks, goals } from './map'
import type { Input, State, EventFX, Vec, Drone } from './types'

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
const solids = [
  ...blocks,
  ...goals.slice(0, 2).map((g) => ({ ...g, w: 1, d: 1, h: 1.8 })),
]
const clamp = (v: number, limit: number) => Math.max(-limit, Math.min(limit, v))
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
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
    if (enter < limit && enter <= Math.min(x + w, z + d, y + h)) limit = enter
  }
  return limit
}

// One shared visibility graph around raised obstacles. All pairs are precomputed
// so a moving target only requires fresh links at the two ends of the route.
const free = (a: Point, b: Point) =>
  cast({ x: a.x, y: 2.42, z: a.z }, b.x - a.x, 0, b.z - a.z, 1, 0.76) === 1
const corners = solids
  .filter((b) => b.h >= 1.64)
  .flatMap((b) =>
    [-1, 1].flatMap((i) =>
      [-1, 1].map((j) => ({
        x: b.x + i * (b.w / 2 + 0.85),
        z: b.z + j * (b.d / 2 + 0.85),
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
      if (
        cast({ x: c.x, y: 2.42, z: c.z }, b.x - c.x, -0.77, b.z - c.z, 1) === 1
      )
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

type Bot = Drone & {
  delay: number
  pathTime: number
  target: Point
  lock?: Point
}
function wave(stage: number, difficulty: number): Bot[] {
  return waves[stage].map(([x, z], i) => ({
    x,
    y: 2.42,
    z,
    id: stage * 10 + i,
    hp: [3, 4, 5][difficulty],
    delay: 1.85 + i * 0.48,
    pathTime: 0,
    target: { x, z },
  }))
}
function start(difficulty: number, stage: number) {
  const spawn = stage
    ? { ...goals[stage - 1], z: goals[stage - 1].z + 1.5 }
    : { x: 0, z: 26 }
  return {
    difficulty,
    stage,
    time: 0,
    kills: waves.slice(0, stage).reduce((sum, w) => sum + w.length, 0),
    player: {
      ...spawn,
      y: 1.65,
      yaw: 0,
      pitch: 0,
      hp: 100,
      ammo: 24,
      reload: 0,
      sprinting: false,
      diving: false,
    },
    status: 'playing' as State['status'],
    drones: wave(stage, difficulty),
    events: [] as EventFX[],
    feet: 0,
    vy: 0,
    eye: 1.65,
    vx: 0,
    vz: 0,
    walk: 0,
    jumping: false,
    crouching: false,
    diveTime: 0,
    diveX: 0,
    diveZ: 0,
    trigger: 0,
    regen: 0,
  }
}
type Game = ReturnType<typeof start>
export function create(difficulty: number): State {
  return start(difficulty, 0)
}
export function retry(state: State): State {
  const next = start((state as Game).difficulty, state.stage)
  next.time = state.time
  return next
}
function emit(
  s: Game,
  kind: EventFX['kind'],
  { x, y, z }: Vec,
  critical?: boolean,
) {
  s.events.push({
    kind,
    pos: { x, y, z },
    ...(critical === undefined ? {} : { critical }),
  })
}

function locomotion(s: Game, input: Input, dt: number) {
  const p = s.player
  const motion = Math.hypot(input.right, input.forward)
  const momentum = Math.hypot(s.vx, s.vz)
  // A fresh crouch press during an actual sprint initiates a short movement
  // animation. The same collision step is used throughout, with no teleport.
  if (
    p.sprinting &&
    !s.crouching &&
    input.crouch &&
    !input.jump &&
    s.vy === 0 &&
    momentum > 4.6
  ) {
    s.diveTime = 0.48
    s.diveX = s.vx / momentum
    s.diveZ = s.vz / momentum
    s.vy = 2.4
  }
  s.crouching = input.crouch
  p.diving = s.diveTime > 0
  p.sprinting =
    !p.diving &&
    input.sprint &&
    !input.crouch &&
    !input.fire &&
    !input.aim &&
    motion > 0.15
  const speed = input.crouch ? 2.2 : input.aim ? 2.9 : p.sprinting ? 7.7 : 4.6
  const m = speed / Math.max(1, motion)
  const c = Math.cos(p.yaw),
    sn = Math.sin(p.yaw)
  const accel = 1 - Math.exp(-dt * (s.vy ? 8 : 26))
  if (p.diving) {
    const glide = 4.6 + 3.1 * (s.diveTime / 0.48)
    s.vx = s.diveX * glide
    s.vz = s.diveZ * glide
    s.diveTime = Math.max(0, s.diveTime - dt)
  } else {
    s.vx += ((c * input.right - sn * input.forward) * m - s.vx) * accel
    s.vz += ((-sn * input.right - c * input.forward) * m - s.vz) * accel
  }
  if (!p.diving && input.jump && !s.jumping && s.vy === 0) {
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
    if (s.walk > 1.8) {
      emit(s, 'step', p)
      s.walk = 0
    }
  }
  const eyeTarget = p.diving ? 0.78 : input.crouch ? 1 : 1.65
  s.eye += (eyeTarget - s.eye) * (1 - Math.exp(-dt * 20))
  p.y = s.feet + s.eye
}
function rifle(s: Game, input: Input, dt: number) {
  const p = s.player
  s.trigger = Math.max(0, s.trigger - dt)
  if (p.sprinting || p.diving) {
    p.reload = 0
    return
  }
  if (p.reload > 0) {
    p.reload = Math.max(0, p.reload - dt)
    if (!p.reload) p.ammo = 24
    return
  }
  if (!p.ammo || (input.reload && p.ammo < 24)) {
    p.reload = 1.35
    emit(s, 'reload', p)
    return
  }
  if (!input.fire || s.trigger > 1e-7) return
  s.trigger = 0.1
  p.ammo--
  emit(s, 'fire', p)
  const x = -Math.sin(p.yaw) * Math.cos(p.pitch),
    z = -Math.cos(p.yaw) * Math.cos(p.pitch),
    y = Math.sin(p.pitch)
  let reach = cast(
    p,
    x,
    y,
    z,
    Math.min(
      y < 0 ? -p.y / y : 80,
      (16 - Math.sign(x) * p.x) / (Math.abs(x) || 1e-9),
      (30 - Math.sign(z) * p.z) / (Math.abs(z) || 1e-9),
    ),
  )
  let hit: Bot | undefined
  let critical = false
  for (const d of s.drones) {
    const u = d.x - p.x,
      v = d.y - p.y,
      w = d.z - p.z
    const dot = u * x + v * y + w * z
    const disc = 0.8 ** 2 - (u * u + v * v + w * w - dot * dot)
    if (disc < 0 || dot < 0) continue
    const t = dot - Math.sqrt(disc)
    if (t < reach) {
      hit = d
      // A precise hit on the fictional glowing drone core is feedback-only.
      // Keep the same difficulty-dependent hit count for every normal drone.
      critical = disc >= 0.8 ** 2 - 0.24 ** 2
      reach = t
    }
  }
  if (hit) {
    if (--hit.hp <= 0) {
      s.kills++
      s.drones.splice(s.drones.indexOf(hit), 1)
      emit(s, 'kill', hit, critical)
    } else emit(s, 'hit', hit, critical)
  } else if (reach < 80)
    emit(s, 'impact', {
      x: p.x + x * reach,
      y: p.y + y * reach,
      z: p.z + z * reach,
    })
}

function attack(s: Game, d: Bot, dt: number) {
  const p = s.player
  const range = distance(p, d)
  const sees = range < 24 && cast(d, p.x - d.x, p.y - d.y, p.z - d.z, 1) === 1
  const phase = s.time * 1.5 + d.id
  d.y = 2.42 + 0.15 * Math.sin(phase * 1.6)
  d.pathTime -= dt
  if (d.pathTime <= 0 || distance(d.target, d) < 0.09) {
    d.target = route(d, p)
    d.pathTime = 0.28
  }
  const target = sees && range < 11 ? p : d.target
  const dist = distance(target, d) || 1
  const dx = (target.x - d.x) / dist,
    dz = (target.z - d.z) / dist
  const speed = 2.35 + s.difficulty * 0.45 + s.stage * 0.2
  const forward = !sees || range > 11 ? speed : clamp(range - 8, speed)
  const strafe = sees ? Math.cos(phase) * 1.35 : 0
  let vx = dx * forward - dz * strafe,
    vz = dz * forward + dx * strafe
  for (const other of s.drones) {
    if (other === d) continue
    const r = distance(other, d)
    if (r < 2.5 && r > 0) {
      const push = ((2.5 - r) * 3) / r
      vx += (d.x - other.x) * push
      vz += (d.z - other.z) * push
    }
  }
  move(d, vx * dt, vz * dt, 1.64, 0.78)
  if (!sees || cast(d, p.x - d.x, p.y - d.y, p.z - d.z, 1) < 1) {
    d.delay = Math.max(0.7, d.delay - dt)
    d.lock = undefined
    return
  }
  d.delay -= dt
  if (d.delay < 0.24 && !d.lock) d.lock = { x: p.x, z: p.z }
  if (d.delay <= 0) {
    s.events.push({
      kind: 'enemy',
      pos: { x: d.x, y: d.y, z: d.z },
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

export function step(state: State, input: Input, dt: number) {
  const s = state as Game
  s.events.length = 0
  if (s.status !== 'playing') return
  s.time += dt
  locomotion(s, input, dt)
  rifle(s, input, dt)
  for (const d of s.drones) {
    attack(s, d, dt)
    if (s.player.hp === 0) {
      s.status = 'dead'
      return
    }
  }
  s.regen -= dt
  if (s.regen <= 0) s.player.hp = Math.min(100, s.player.hp + dt * 12)
  if (
    !s.drones.length &&
    input.use &&
    distance(s.player, goals[s.stage]) <= 2.7
  ) {
    emit(s, 'use', s.player)
    if (s.stage === goals.length - 1) {
      s.status = 'won'
      return
    }
    s.drones = wave(++s.stage, s.difficulty)
    s.player.hp = 100
    s.player.ammo = 24
    s.player.reload = 0
  }
}
