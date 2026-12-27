import type { EventFX, State } from './types'

function createMix() {
  const ctx = new AudioContext({ latencyHint: 'interactive' })
  const master = ctx.createGain()
  master.gain.value = 0
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -10
  limiter.knee.value = 6
  limiter.attack.value = 0.003
  limiter.release.value = 0.16
  limiter.connect(master).connect(ctx.destination)
  const effects = ctx.createGain()
  effects.connect(limiter)
  // A short filtered canyon reflection shared by all nearby sources.
  const delay = ctx.createDelay()
  delay.delayTime.value = 0.173
  const wall = ctx.createBiquadFilter()
  wall.frequency.value = 1500
  const echo = ctx.createGain()
  echo.gain.value = 0.17
  effects.connect(delay).connect(wall).connect(echo).connect(limiter)
  echo.connect(delay)

  const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1

  // Slow gusts on opposite sides of the canyon drift out of phase.
  for (const side of [-1, 1]) {
    const wind = ctx.createBufferSource()
    wind.buffer = noise
    wind.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 340 + side * 120
    filter.Q.value = 0.82
    const gust = ctx.createOscillator()
    gust.frequency.value = 0.078 + side * 0.019
    const depth = ctx.createGain()
    depth.gain.value = 150
    gust.connect(depth).connect(filter.frequency)
    const level = ctx.createGain()
    level.gain.value = 0.135
    const pan = ctx.createStereoPanner()
    pan.pan.value = 0.72 * side
    wind.connect(filter).connect(level).connect(pan).connect(limiter)
    gust.start()
    wind.start(0, side + 1)
  }
  return { ctx, master, noise, effects }
}

let mix: ReturnType<typeof createMix> | undefined
let muted = true
export function audio(volume: number) {
  muted = volume <= 0
  if (!mix && muted) return
  if (!mix) {
    if (!window.AudioContext) return
    try {
      mix = createMix()
    } catch {
      return
    }
  }
  const { ctx, master } = mix
  if (!muted && ctx.state !== 'running') void ctx.resume().catch(() => {})
  master.gain.setTargetAtTime(
    0.72 * Math.min(1, Math.max(0, volume)) ** 2,
    ctx.currentTime,
    0.015,
  )
}

export function sound(e: EventFX, p: State['player']) {
  if (!mix || muted) return
  const { ctx, noise, effects } = mix
  const start = ctx.currentTime
  const pan = ctx.createStereoPanner()
  const dx = e.pos.x - p.x,
    dz = e.pos.z - p.z
  const distance = Math.hypot(dx, dz)
  const spatial = e.kind === 'impact' || e.kind === 'enemy' || e.kind === 'kill'
  const falloff = spatial ? 1 / (1 + 0.056 * distance) : 1
  pan.pan.value = spatial
    ? (0.88 * (dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw))) /
      Math.max(distance, 1)
    : 0
  pan.connect(effects)
  const pitch = 0.94 + Math.random() * 0.12

  function envelope(t: number, duration: number, level: number) {
    const output = ctx.createGain()
    output.gain.setValueAtTime(0, t)
    output.gain.linearRampToValueAtTime(level * falloff, t + 0.003)
    output.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    output.connect(pan)
    return output
  }
  function tone(
    from: number,
    to: number,
    len: number,
    volume: number,
    delay = 0,
    wave: OscillatorType = 'sine',
  ) {
    const t = start + delay
    const osc = ctx.createOscillator()
    osc.type = wave
    osc.frequency.setValueAtTime(from, t)
    osc.frequency.exponentialRampToValueAtTime(to, t + len * 0.55)
    osc.connect(envelope(t, len, volume))
    osc.start(t)
    osc.stop(t + len)
  }
  function burst(hz: number, len: number, volume: number, delay = 0) {
    const t = start + delay
    const source = ctx.createBufferSource()
    source.buffer = noise
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = hz * pitch
    filter.Q.value = 0.65
    source.connect(filter).connect(envelope(t, len, volume))
    source.start(t, Math.random() * 2, len)
  }

  switch (e.kind) {
    case 'fire':
      burst(2600, 0.084, 0.75)
      burst(370, 0.34, 0.98)
      tone(235 * pitch, 47, 0.26, 0.55)
      tone(1570 * pitch, 245, 0.095, 0.145, 0.006, 'triangle')
      burst(4500, 0.04, 0.18, 0.064)
      break
    case 'enemy':
      tone(1100 * pitch, 106, 0.39, 0.39, 0, 'triangle')
      burst(1350, 0.29, 0.45)
      break
    case 'kill':
      burst(570, 0.74, 1.18)
      tone(185, 34, 0.54, 0.67)
      tone(1340, 480, 0.17, 0.23, 0.03, 'triangle')
      break
    case 'hit':
      tone(1690, 1240, 0.09, 0.12, 0.02)
      burst(4400, 0.065, 0.28, 0.02)
      break
    case 'damage':
      tone(124, 39, 0.47, 0.58)
      burst(920, 0.3, 0.65)
      break
    case 'reload':
      for (const t of [0, 0.22, 0.82, 1.12]) {
        burst(1900, 0.14, 0.48, t)
        tone(470 * pitch, 88, 0.094, 0.18, t + 0.027, 'triangle')
      }
      tone(240, 730, 0.4, 0.069, 0.88)
      break
    case 'impact':
      burst(3600, 0.13, 0.26, 0.035)
      break
    case 'use':
      ;[330, 494, 659, 988].forEach((hz, i) =>
        tone(hz, hz, 0.74, 0.16, i * 0.101),
      )
      break
    case 'step':
    case 'jump':
    case 'land':
      const weight = e.kind === 'land' ? 1 : 0.48
      burst(220, 0.31, 0.81 * weight)
      burst(2300, 0.24, 0.19 * weight, 0.043)
      tone(117 * pitch, 51, 0.17, 0.23 * weight)
  }
}
