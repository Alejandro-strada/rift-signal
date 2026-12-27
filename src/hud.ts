import { goals, blocks } from './map'
import type { State } from './types'
import { $, options, touch } from './input'
export type HitKind = 'hit' | 'critical' | 'kill' | 'critical-kill'
const ctx = $<HTMLCanvasElement>('radar').getContext('2d')!
function html(id: string, v: string) {
  const el = $(id)
  if (el.dataset.last !== v) {
    el.innerHTML = v
    el.dataset.last = v
  }
}
export function hud(
  s: State,
  fov: number,
  hit: number,
  hitKind: HitKind,
  hurt: number,
  checkpoint: number,
) {
  const p = s.player,
    g = goals[s.stage],
    dx = g.x - p.x,
    dz = g.z - p.z,
    dist = Math.hypot(dx, dz),
    n = s.drones.length
  const c = Math.cos(p.yaw),
    sn = Math.sin(p.yaw)
  const a = Math.atan2(c * dx - sn * dz, -sn * dx - c * dz)
  const target = ['Relay A', 'Relay B', 'Extraction'][s.stage]
  html('health', '<small>VITALS</small><b>+</b> ' + Math.ceil(p.hp))
  html(
    'ammo',
    '<small>VX-24 &nbsp; / &nbsp; AUTO</small>' +
      String(p.ammo).padStart(2, '0') +
      ' <b>/ 24</b>',
  )
  html(
    'objective',
    '<small>0' +
      (s.stage + 1) +
      ' / 03 &nbsp; ' +
      target.toUpperCase() +
      '</small>' +
      (n
        ? 'Eliminate drones  ·  ' + n
        : s.stage < 2
          ? 'Activate relay'
          : 'Enter extraction zone'),
  )
  html(
    'notice',
    p.reload
      ? 'RELOADING'
      : !n && dist <= 2.7
        ? (touch ? 'USE' : '[ E ]') +
          (s.stage === 2 ? ' EXTRACT' : ' ACTIVATE RELAY')
        : checkpoint > 0
          ? 'CHECKPOINT SAVED'
          : '',
  )
  html(
    'compass',
    ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][
      ((Math.round((-p.yaw * 4) / Math.PI) % 8) + 8) % 8
    ] +
      ' &nbsp; ' +
      (((Math.round((-p.yaw * 180) / Math.PI) % 360) + 360) % 360) +
      '°',
  )
  $('shade').style.opacity = String(Math.max(hurt, (35 - p.hp) / 60))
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
      ? 'CRITICAL · DRONE DOWN'
      : hitKind === 'kill'
        ? 'DRONE DOWN'
        : hitKind === 'critical'
          ? 'CRITICAL'
          : '',
  )
  // In ADS the centered 3D sight takes over; never hide the hit confirmation.
  $('reticle').style.opacity = String(Math.max(0, Math.min(1, (fov - 59) / 7)))
  const f = (innerHeight * 0.5) / Math.tan((fov * Math.PI) / 360)
  const side = Math.abs(a) > Math.PI / 2
  const x = side
    ? Math.sign(a) * innerWidth * 0.42
    : Math.max(-innerWidth * 0.42, Math.min(innerWidth * 0.42, f * Math.tan(a)))
  $('goal').style.opacity = n ? '.52' : '1'
  $('goal').style.left = innerWidth / 2 + x + 'px'
  $('goal').style.top =
    (side
      ? innerHeight * 0.46
      : Math.min(
          innerHeight * 0.78,
          Math.max(
            innerHeight * 0.23,
            innerHeight / 2 +
              f *
                Math.tan(
                  Math.max(
                    -1,
                    Math.min(1, p.pitch - Math.atan2(2.8 - p.y, dist)),
                  ),
                ),
          ),
        )) + 'px'
  html(
    'goal',
    dist < 2.7
      ? ''
      : (side ? (a < 0 ? '◀ ' : '▶ ') : '') + Math.round(dist) + ' m',
  )
  ctx.clearRect(0, 0, 228, 228)
  ctx.save()
  ctx.translate(114, 114)
  ctx.beginPath()
  ctx.arc(0, 0, 110, 0, 7)
  ctx.fillStyle = '#08161cbd'
  ctx.fill()
  ctx.strokeStyle = '#fff9'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.clip()
  ctx.rotate(p.yaw)
  ctx.fillStyle = '#fff3'
  for (const b of blocks)
    ctx.fillRect(
      (b.x - p.x - b.w / 2) * 5,
      (b.z - p.z - b.d / 2) * 5,
      b.w * 5,
      b.d * 5,
    )
  for (const d of [...s.drones, g]) {
    const x = d.x - p.x,
      z = d.z - p.z,
      k = Math.min(5, 98 / Math.hypot(x, z))
    ctx.fillStyle = d === g ? '#ffdb58' : '#ff594b'
    ctx.beginPath()
    ctx.arc(x * k, z * k, 7, 0, 7)
    ctx.fill()
  }
  ctx.restore()
  ctx.fillStyle = 'white'
  ctx.beginPath()
  ctx.moveTo(114, 100)
  ctx.lineTo(104, 125)
  ctx.lineTo(124, 125)
  ctx.fill()
}
