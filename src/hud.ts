import { weaponOf, operators } from './loadout'
import { goals, blocks, exchange } from './map'
import type { EventFX, State } from './types'
import { $, options } from './input'
import { Vector3, type PerspectiveCamera } from 'three'
import { findLock } from './target-lock'

const contact = new Vector3()
function updateLock(s: State, cam: PerspectiveCamera, ads: boolean) {
  const el = $('target-lock')
  const point = ads && findLock(s.enemies, cam, !!s.match)
  el.hidden = !point
  if (point)
    el.style.transform = `translate(-50%, -50%) translate(${(point.x * innerWidth) / 2}px, ${(-point.y * innerHeight) / 2}px) rotate(45deg)`
}

export type HitKind = 'hit' | 'critical' | 'kill' | 'critical-kill'
const ctx = $<HTMLCanvasElement>('radar').getContext('2d')!
const TARGET_NAMES = ['Relay A', 'Relay B', 'Extraction']
const TARGET_MARKS = ['A', 'B', 'X']
const SENSOR_RANGE = 22
const CONTACT_DURATION = 2.4
const COLOR = {
  active: '#ff921f',
  upcoming: '#65def9',
  complete: '#8ce1c1',
  contact: '#ff5158',
  ink: '#071218',
}
type Contact = { x: number; z: number; expires: number }
const contacts: Contact[] = []
let lastDamage: Contact | null = null
let radarStage = -1
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))

export function resetHudFeedback() {
  contacts.length = 0
  lastDamage = null
  radarStage = -1
}

// Only show recent enemy fire events, not the live position of every enemy.
// Coordinates are snapshots in world space and expire in simulation time.
export function noteHudEvent(e: EventFX, s: State) {
  if (e.kind === 'damage') {
    lastDamage = { x: e.pos.x, z: e.pos.z, expires: s.time + 0.78 }
  }
  if (
    e.kind !== 'enemy' ||
    (s.match && (e.enemyId ?? 6) < 6) ||
    Math.hypot(e.pos.x - s.player.x, e.pos.z - s.player.z) > SENSOR_RANGE
  )
    return
  const existing = contacts.find(
    (d) => Math.hypot(d.x - e.pos.x, d.z - e.pos.z) < 2,
  )
  if (existing)
    Object.assign(existing, {
      x: e.pos.x,
      z: e.pos.z,
      expires: s.time + CONTACT_DURATION,
    })
  else {
    if (contacts.length >= 16) contacts.shift()
    contacts.push({
      x: e.pos.x,
      z: e.pos.z,
      expires: s.time + CONTACT_DURATION,
    })
  }
}

function html(id: string, v: string) {
  const el = $(id)
  if (el.dataset.last !== v) {
    el.innerHTML = v
    el.dataset.last = v
  }
}

function drawRadar(s: State) {
  const p = s.player
  if (s.stage !== radarStage) {
    if (radarStage >= 0) contacts.length = 0
    radarStage = s.stage
  }
  for (let i = contacts.length - 1; i >= 0; i--) {
    if (contacts[i].expires <= s.time) contacts.splice(i, 1)
  }
  const r = 112,
    scale = 98 / SENSOR_RANGE,
    c = Math.cos(p.yaw),
    sn = Math.sin(p.yaw)
  const local = (x: number, z: number) => ({
    x: (c * (x - p.x) - sn * (z - p.z)) * scale,
    y: (sn * (x - p.x) + c * (z - p.z)) * scale,
  })
  ctx.clearRect(0, 0, 228, 228)
  ctx.save()
  ctx.translate(114, 114)
  ctx.beginPath()
  ctx.rect(-r, -r, 2 * r, 2 * r)
  ctx.fillStyle = '#0a111cd1'
  ctx.fill()
  ctx.strokeStyle = '#bbecf888'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.clip()

  // A fixed grid keeps heading changes readable behind rotating building outlines.
  ctx.lineWidth = 1
  ctx.strokeStyle = '#7db9c520'
  ctx.beginPath()
  for (let i = -84; i <= 84; i += 28) {
    ctx.moveTo(-r, i)
    ctx.lineTo(r, i)
    ctx.moveTo(i, -r)
    ctx.lineTo(i, r)
  }
  ctx.stroke()
  ctx.save()
  ctx.rotate(p.yaw)
  ctx.fillStyle = '#acbcc87a'
  ctx.strokeStyle = '#ddf7f9e0'
  ctx.lineWidth = 2.1
  for (const b of s.match ? exchange : blocks) {
    const left = (b.x - p.x - b.w / 2) * scale,
      top = (b.z - p.z - b.d / 2) * scale
    ctx.globalAlpha = b.h < 2 ? 0.68 : 1
    ctx.fillRect(left, top, b.w * scale, b.d * scale)
    ctx.strokeRect(left, top, b.w * scale, b.d * scale)
  }
  ctx.globalAlpha = 1
  ctx.strokeStyle = '#c6e1eea8'
  ctx.strokeRect(
    (-16 - p.x) * scale,
    (-30 - p.z) * scale,
    32 * scale,
    60 * scale,
  )
  ctx.restore()
  const view = ctx.createLinearGradient(0, 0, 0, -72)
  view.addColorStop(0, '#00d8ff55')
  view.addColorStop(1, '#00d8ff00')
  ctx.fillStyle = view
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(-72, -72)
  ctx.lineTo(72, -72)
  ctx.fill()

  // All mission points stay identifiable, including points outside the current range.
  // Stagger clamped markers so distant objectives on the same bearing remain legible.
  const placed: { x: number; y: number }[] = []
  for (const ally of s.enemies) {
    if (!ally.ally) continue
    const m = local(ally.x, ally.z)
    ctx.fillStyle = '#42ffff'
    ctx.fillRect(m.x - 4, m.y - 4, 8, 8)
  }
  const markerOrder = s.match
    ? []
    : [
        s.stage,
        ...goals.map((_, i) => i).filter((i) => !s.assault && i !== s.stage),
      ]
  markerOrder.forEach((i) => {
    const goal = goals[i]
    const m = local(goal.x, goal.z),
      length = Math.hypot(m.x, m.y),
      edge = i === s.stage ? 94 : 86,
      color =
        i === s.stage
          ? COLOR.active
          : i < s.stage
            ? COLOR.complete
            : COLOR.upcoming
    let radius = Math.max(31, Math.min(length, edge))
    let x = length ? (m.x / length) * radius : 0,
      y = length ? (m.y / length) * radius : -radius
    // Preserve bearing near the player and draw a leader to the true location.
    if (length < radius) {
      ctx.strokeStyle = color
      ctx.lineWidth = 1.8
      ctx.beginPath()
      ctx.moveTo(m.x, m.y)
      ctx.lineTo(x, y)
      ctx.stroke()
    }
    if (length > edge && i !== s.stage) {
      while (
        radius > 30 &&
        placed.some((p) => Math.hypot(p.x - x, p.y - y) < 28)
      ) {
        radius -= 8
        x = (m.x / length) * radius
        y = (m.y / length) * radius
      }
    }
    placed.push({ x, y })
    ctx.save()
    ctx.translate(x, y)
    ctx.fillStyle = i === s.stage ? color : COLOR.ink
    ctx.strokeStyle = color
    ctx.lineWidth = i === s.stage ? 2.5 : 1.5
    ctx.beginPath()
    ctx.moveTo(0, -13)
    ctx.lineTo(13, 0)
    ctx.lineTo(0, 13)
    ctx.lineTo(-13, 0)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = i === s.stage ? COLOR.ink : color
    ctx.font = 'bold 16px Barlow Condensed, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(TARGET_MARKS[i], 0, 0.5)
    ctx.restore()
  })
  for (const d of contacts) {
    const m = local(d.x, d.z)
    if (Math.hypot(m.x, m.y) > 98) continue
    ctx.globalAlpha = Math.min(1, (d.expires - s.time) / 0.55)
    ctx.fillStyle = COLOR.contact
    ctx.beginPath()
    ctx.arc(m.x, m.y, 6, 0, 2 * Math.PI)
    ctx.fill()
    ctx.strokeStyle = '#071218'
    ctx.lineWidth = 2.5
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  ctx.restore()
  // Fixed local-up player marker, distinct from every sensor contact.
  ctx.save()
  ctx.translate(114, 114)
  ctx.fillStyle = '#e4fcff'
  ctx.strokeStyle = '#00d8ff'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(0, -12)
  ctx.lineTo(8, 9)
  ctx.lineTo(0, 5)
  ctx.lineTo(-8, 9)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

export function hud(
  s: State,
  camera: PerspectiveCamera,
  hit: number,
  hitKind: HitKind,
  hurt: number,
  checkpoint: number,
) {
  const fov = camera.fov
  const weapon = weaponOf(s.player)
  updateLock(s, camera, Math.abs(fov - weapon.zoom) < 0.001)
  const p = s.player,
    g = goals[s.stage],
    dx = g.x - p.x,
    dz = g.z - p.z,
    dist = Math.hypot(dx, dz),
    n = s.enemies.length
  const c = Math.cos(p.yaw),
    sn = Math.sin(p.yaw)
  const bearing = (x: number, z: number) =>
    Math.atan2(c * x - sn * z, -sn * x - c * z)
  const a = bearing(dx, dz)
  const target = TARGET_NAMES[s.stage]
  const hp = Math.ceil(p.hp)
  html(
    'health',
    '<small>' +
      operators[p.operator ?? 0].name.toUpperCase() +
      '</small><strong>' +
      hp +
      '</strong><span class="vital-state">' +
      (hp < 36 ? 'CRITICAL' : hp < 100 ? 'DAMAGED' : 'STABLE') +
      '</span>',
  )
  $('health').dataset.level =
    hp < 36 ? 'critical' : hp < 100 ? 'hurt' : 'stable'
  html(
    'ammo-info',
    '<small>' +
      weapon.name +
      ' <span>' +
      (p.weapon === 2 ? 'SEMI-AUTO' : 'FULL-AUTO') +
      '</span></small><strong>' +
      String(p.ammo).padStart(2, '0') +
      '</strong> <b aria-label="Unlimited reserve">/ ∞</b>',
  )
  $('ammo').dataset.level = p.ammo < 6 ? 'low' : 'ready'
  const pulse = $('pulse-status')
  const active = s.pulseTime > 0
  $('charge').style.setProperty(
    '--charge',
    (s.streakReady ? 100 : s.streakCharge * 20) + '%',
  )
  pulse.dataset.state = s.streakReady ? 'ready' : active ? 'active' : 'charging'
  const touchControls = document.body.classList.contains('touch')
  html(
    'pulse-value',
    s.streakReady
      ? touchControls
        ? 'TAP · READY'
        : 'Q / LB · READY'
      : active
        ? Math.ceil(s.pulseTime) + ' S ACTIVE'
        : s.streakCharge + ' / 5',
  )
  const pulseButton = document.querySelector<HTMLButtonElement>(
    '[data-action="pulse"]',
  )!
  const enabled = String(!s.streakReady)
  if (pulseButton.getAttribute('aria-disabled') !== enabled)
    pulseButton.setAttribute('aria-disabled', enabled)
  if (pulseButton.dataset.state !== pulse.dataset.state)
    pulseButton.dataset.state = pulse.dataset.state
  const buttonLabel =
    active && !s.streakReady ? Math.ceil(s.pulseTime) + ' S' : 'EMP'
  if (pulseButton.textContent !== buttonLabel)
    pulseButton.textContent = buttonLabel

  html(
    'objective-info',
    s.match
      ? `<small>PRISM EXCHANGE · 6V6</small><strong><b style="color:#64ffff">BLUE ${s.match.blue}</b> / <b style="color:#ff809e">RED ${s.match.red}</b></strong><span class="objective-detail">First to ${s.match.limit} · ${s.kills} K / ${s.match.deaths} D</span>`
      : (s.assault
          ? '<small>RELAY ASSAULT / 01</small><strong>'
          : '<small>SECTOR 0' + (s.stage + 1) + ' / 03</small><strong>') +
          target +
          '</strong><span class="objective-detail">' +
          (n
            ? n + (n === 1 ? ' enemy remaining' : ' enemies remaining')
            : s.stage < 2
              ? s.relayActive
                ? 'Defend the relay'
                : 'Activate relay'
              : 'Enter extraction zone') +
          '</span>',
  )
  const relay = $('relay-progress')
  relay.hidden = !s.relayActive
  if (s.relayActive) {
    const percentage =
      clamp01(1 - s.relayTime / Math.max(s.relayDuration, 1)) * 100
    html('relay-status', s.relayTime > 0 ? 'RESTORING' : 'CLEAR ENEMIES')
    html(
      'relay-countdown',
      s.relayTime > 0 ? Math.ceil(s.relayTime) + ' S' : '100%',
    )
    const track = $('relay-track')
    track.setAttribute('aria-valuenow', String(Math.round(percentage)))
    ;(track.firstElementChild as HTMLElement).style.width = percentage + '%'
  }
  html(
    'notice',
    s.match?.respawn
      ? 'RESPAWN · ' + Math.ceil(s.match.respawn)
      : p.reload
        ? 'RELOADING'
        : p.stance && p.stance !== 'stand'
          ? p.stance.toUpperCase()
          : s.match
            ? ''
            : !n && !s.relayActive && dist <= 2.7
              ? (document.body.classList.contains('touch') ? 'USE' : '[ E ]') +
                (s.stage === 2 ? ' EXTRACT' : ' ACTIVATE RELAY')
              : s.assault && p.z < 6.85
                ? 'SECTOR LIMIT'
                : checkpoint > 0
                  ? 'CHECKPOINT SAVED'
                  : '',
  )
  html(
    'compass',
    ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][
      ((Math.round((-p.yaw * 4) / Math.PI) % 8) + 8) % 8
    ] +
      ' ' +
      (((Math.round((-p.yaw * 180) / Math.PI) % 360) + 360) % 360) +
      '°',
  )
  // An actual damage event gives immediate feedback; sustained red intensity follows hp.
  const severity = Math.pow(clamp01((100 - p.hp) / 100), 1.55) * 0.86
  $('shade').style.opacity = String(Math.max(hurt * 0.82, severity))
  const arc = $('damage-direction')
  if (lastDamage && lastDamage.expires > s.time) {
    const angle =
      (bearing(lastDamage.x - p.x, lastDamage.z - p.z) * 180) / Math.PI
    arc.style.opacity = String(clamp01((lastDamage.expires - s.time) / 0.3))
    arc.style.transform = `translate(-50%, -50%) rotate(${angle}deg)`
  } else arc.style.opacity = '0'
  const marker = $('hit')
  marker.dataset.kind = hitKind
  marker.style.opacity = String(Math.min(1, hit * 2.6))
  marker.style.setProperty(
    '--hit-scale',
    String(options.reduced ? 1 : 1 + Math.max(0, (hit - 0.72) * 1.15)),
  )
  html(
    'hit-label',
    hitKind === 'critical-kill'
      ? 'CRITICAL · ENEMY DOWN'
      : hitKind === 'kill'
        ? 'ENEMY DOWN'
        : hitKind === 'critical'
          ? 'CRITICAL'
          : '',
  )
  $('reticle').style.opacity = String(Math.max(0, Math.min(1, (fov - 59) / 7)))
  $('goal').hidden = !!s.match
  if (s.match) {
    drawRadar(s)
    return
  }
  const f = (innerHeight * 0.5) / Math.tan((fov * Math.PI) / 360)
  // Anchor the pointer to the relay cap or extraction pad in world space.
  contact.set(g.x, s.stage === 2 ? 0.34 : 1.78, g.z).project(camera)
  const side = contact.z > 1 || Math.abs(contact.x) > 0.84
  const x = side
    ? Math.sign(a || 1) * innerWidth * 0.42
    : contact.x * innerWidth * 0.5
  $('goal').style.opacity = n ? '.94' : '1'
  $('goal').style.left = innerWidth / 2 + x + 'px'
  const clearance = Math.max(20, Math.min(34, innerHeight * 0.033)) * 0.5 + 20
  let top = side
    ? innerHeight * 0.46
    : Math.min(
        innerHeight * 0.78,
        Math.max(
          innerHeight * 0.18,
          (1 - contact.y) * innerHeight * 0.5 - clearance,
        ),
      )
  // Lift the label above an enemy crossing its bearing, retaining horizontal guidance.
  if (!side) {
    for (const enemy of s.enemies) {
      contact.copy(enemy).project(camera)
      if (contact.z < -1 || contact.z > 1) continue
      const radius = (0.36 * f) / Math.max(1, camera.position.distanceTo(enemy))
      const y = ((1 - contact.y) * innerHeight) / 2
      if (
        Math.abs((contact.x * innerWidth) / 2 - x) < radius + 40 &&
        Math.abs(top - y) < radius + 24
      )
        top = Math.max(innerHeight * 0.23, y - radius - 24)
    }
  }
  $('goal').style.top = top + 'px'
  $('goal').dataset.side = side ? (a < 0 ? 'left' : 'right') : ''
  html(
    'goal',
    dist < 2.7
      ? ''
      : '<span>' + TARGET_MARKS[s.stage] + '</span> ' + dist.toFixed(1) + 'm',
  )
  drawRadar(s)
}
