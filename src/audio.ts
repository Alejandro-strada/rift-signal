import { weaponOf } from './loadout'
import { brassTiming } from './ballistics-fx'
import type { EventFX, State } from './types'

const clip = (n: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, n))
const MAX_VOICES = 24

// All sounds and the adaptive score are original procedural synthesis. The score
// stays non-melodic: a low machinery hum, beating texture and gated pulse.
type Voice = {
  kind: EventFX['kind']
  start: number
  end: number
  priority: number
  output: GainNode
  brass?: StereoPannerNode
  pan: StereoPannerNode
  sources: AudioScheduledSourceNode[]
  pending: number
  cancelled: boolean
}
export function buildAudioMix<T extends BaseAudioContext>(ctx: T) {
  const master = ctx.createGain()
  master.gain.value = 0
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -12
  limiter.knee.value = 8
  limiter.ratio.value = 8
  limiter.attack.value = 0.003
  limiter.release.value = 0.15
  limiter.connect(master).connect(ctx.destination)
  const effects = ctx.createGain()
  effects.gain.value = 0.86
  effects.connect(limiter)
  // One shared stereo response for the yard. Discrete wall returns give way
  // to increasingly diffuse, high-frequency-damped reflections off the cliffs.
  const response = ctx.createBuffer(
    2,
    Math.ceil(ctx.sampleRate * 0.94),
    ctx.sampleRate,
  )
  for (let side = 0; side < 2; side++) {
    const channel = response.getChannelData(side)
    const taps = side
      ? [0.032, 0.071, 0.109, 0.187]
      : [0.047, 0.062, 0.137, 0.211]
    taps.forEach((t, i) => {
      channel[Math.round(t * ctx.sampleRate)] = [0.24, -0.17, 0.105, 0.067][i]
    })
    let memory = 0
    for (let i = 0; i < channel.length; i++) {
      const t = i / ctx.sampleRate
      if (t < 0.052) continue
      memory = 0.76 * memory + 0.24 * (2 * Math.random() - 1)
      channel[i] +=
        memory *
        0.022 *
        Math.exp(-4.8 * (t - 0.052)) *
        Math.min(1, (t - 0.052) * 32)
    }
  }
  const yard = ctx.createConvolver()
  yard.normalize = false
  yard.buffer = response
  const wall = ctx.createBiquadFilter()
  wall.frequency.value = 3700
  yard.connect(wall).connect(limiter)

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
    level.gain.value = 0.075
    const pan = ctx.createStereoPanner()
    pan.pan.value = 0.72 * side
    wind.connect(filter).connect(level).connect(pan).connect(limiter)
    gust.start()
    wind.start(0, side + 1)
  }

  const duck = ctx.createGain()
  duck.connect(limiter)
  const bed = ctx.createGain()
  bed.gain.value = 0
  bed.connect(duck)
  for (const [wave, hz, level] of [
    ['sine', 48.7, 0.56],
    ['triangle', 73.6, 0.23],
    ['sine', 97.8, 0.14],
  ] as const) {
    const osc = ctx.createOscillator()
    osc.type = wave
    osc.frequency.value = hz
    const gain = ctx.createGain()
    gain.gain.value = level
    osc.connect(gain).connect(bed)
    osc.start()
  }
  // The continually running clock shapes a soft pulse with no timer or new nodes
  // per beat. Threat and sector alter layers without replacing the sound graph.
  const clock = ctx.createOscillator()
  clock.frequency.value = 1.15
  const gateShape = ctx.createWaveShaper()
  const curve = new Float32Array(257)
  for (let i = 0; i < curve.length; i++)
    curve[i] = Math.max(0, i / 128 - 1) ** 6
  gateShape.curve = curve
  const gate = ctx.createGain()
  gate.gain.value = 0
  clock.connect(gateShape).connect(gate.gain)
  const rhythm = ctx.createGain()
  rhythm.gain.value = 0
  gate.connect(rhythm).connect(duck)
  const pulse = ctx.createOscillator()
  pulse.type = 'triangle'
  pulse.frequency.value = 64.1
  pulse.connect(gate)
  const metal = ctx.createBufferSource()
  metal.buffer = noise
  metal.loop = true
  const toneColor = ctx.createBiquadFilter()
  toneColor.type = 'bandpass'
  toneColor.frequency.value = 410
  toneColor.Q.value = 1.8
  const texture = ctx.createGain()
  texture.gain.value = 0
  metal.connect(toneColor).connect(texture).connect(gate)
  metal.start(0, 1.25)
  pulse.start()
  clock.start()

  return {
    ctx,
    master,
    noise,
    effects,
    yard,
    duck,
    bed,
    clock,
    pulse,
    rhythm,
    texture,
    toneColor,
    voices: new Set<Voice>(),
    stage: -1,
    threat: -1,
  }
}
type Mix = ReturnType<typeof buildAudioMix<BaseAudioContext>>

function disposeVoice(m: Mix, v: Voice) {
  v.output.disconnect()
  v.pan.disconnect()
  v.brass?.disconnect()
  m.voices.delete(v)
}
function cancelVoice(v: Voice, now: number) {
  if (v.cancelled) return
  v.cancelled = true
  v.end = now
  v.output.gain.cancelScheduledValues(now)
  v.output.gain.setTargetAtTime(0, now, 0.003)
  for (const source of v.sources) {
    try {
      source.stop(now + 0.015)
    } catch {}
  }
}

export function setTension(
  m: Mix,
  stage: number,
  threat: number,
  now = m.ctx.currentTime,
) {
  stage = clip(Math.floor(stage), 0, 2)
  threat = clip(Math.floor(threat), 0, 8)
  if (m.stage === stage && m.threat === threat) return
  m.stage = stage
  m.threat = threat
  const danger = Math.min(1, threat / 4)
  m.bed.gain.setTargetAtTime(0.05 + stage * 0.009 + danger * 0.017, now, 0.7)
  m.rhythm.gain.setTargetAtTime(0.015 + stage * 0.022 + danger * 0.03, now, 0.5)
  m.texture.gain.setTargetAtTime(0.1 + stage * 0.09 + danger * 0.06, now, 0.7)
  m.clock.frequency.setTargetAtTime(
    [1.15, 1.52, 1.93][stage] + danger * 0.12,
    now,
    0.8,
  )
  m.pulse.frequency.setTargetAtTime([64.1, 60.4, 67.7][stage], now, 0.8)
  m.toneColor.frequency.setTargetAtTime(410 + stage * 250, now, 0.55)
}

let mix: ReturnType<typeof buildAudioMix<AudioContext>> | undefined
let muted = true
let suspendTimer: ReturnType<typeof setTimeout> | undefined
export function audio(volume: number) {
  volume = clip(Number.isFinite(volume) ? volume : 0, 0, 1)
  muted = volume <= 0
  clearTimeout(suspendTimer)
  if (!mix && muted) return
  if (!mix) {
    if (!window.AudioContext) return
    try {
      mix = buildAudioMix(new AudioContext({ latencyHint: 'interactive' }))
    } catch {
      return
    }
  }
  const { ctx, master } = mix
  if (!muted && ctx.state !== 'running') void ctx.resume().catch(() => {})
  master.gain.setTargetAtTime(0.72 * volume ** 2, ctx.currentTime, 0.015)
  if (muted) {
    for (const voice of mix.voices) cancelVoice(voice, ctx.currentTime)
    suspendTimer = setTimeout(() => {
      if (muted && ctx.state === 'running') {
        void ctx
          .suspend()
          .then(() => {
            if (!muted && ctx.state !== 'running')
              void ctx.resume().catch(() => {})
          })
          .catch(() => {})
      }
    }, 120)
  }
}

export function music(stage: number, threat: number, reloadRemaining?: number) {
  if (!mix || muted) return
  setTension(mix, stage, threat)
  if (reloadRemaining === 0) {
    for (const voice of mix.voices) {
      if (voice.kind === 'reload') cancelVoice(voice, mix.ctx.currentTime)
    }
  }
}

function priority(kind: EventFX['kind']) {
  if (['kill', 'damage', 'use', 'relay-start', 'pulse'].includes(kind)) return 3
  if (kind === 'fire' || kind === 'hit' || kind === 'reload') return 2
  if (kind === 'enemy' || kind === 'impact' || kind === 'land') return 1
  return 0
}

export function scheduleEffect(
  m: Mix,
  e: EventFX,
  p: State['player'],
  start = m.ctx.currentTime,
) {
  const { ctx, noise, effects } = m
  const active = [...m.voices].filter((v) => v.end > start)
  if (active.length >= MAX_VOICES) {
    const weakest = active.sort(
      (a, b) => a.priority - b.priority || a.start - b.start,
    )[0]
    if (weakest.priority >= priority(e.kind)) return
    cancelVoice(weakest, start)
  }

  const pan = ctx.createStereoPanner()
  const dx = e.pos.x - p.x,
    dz = e.pos.z - p.z
  const distance = Math.hypot(dx, dz)
  const spatial =
    (e.kind === 'slide' && e.enemyId !== undefined) ||
    e.kind === 'impact' ||
    e.kind === 'enemy' ||
    e.kind === 'kill'
  const strength = e.kind === 'kill' ? 0.4 : 1
  const falloff = spatial ? 1 / (1 + 0.06 * strength * distance) : 1
  pan.pan.value = spatial
    ? (0.88 * strength * (dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw))) /
      Math.max(distance, 1)
    : 0
  const output = ctx.createGain()
  output.connect(pan).connect(effects)
  if (e.kind === 'fire' || e.kind === 'enemy' || e.kind === 'impact')
    pan.connect(m.yard)
  const voice: Voice = {
    kind: e.kind,
    start,
    end: start,
    priority: priority(e.kind),
    output,
    pan,
    sources: [],
    pending: 0,
    cancelled: false,
  }
  m.voices.add(voice)
  const pitch =
    (0.94 + Math.random() * 0.12) *
    (e.kind === 'fire' ? [1, 1.15, 0.81][p.weapon ?? 0] : 1)

  let destination: AudioNode = output
  function envelope(t: number, duration: number, level: number) {
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(level * falloff, t + 0.003)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    gain.connect(destination)
    return gain
  }
  function track(
    source: AudioScheduledSourceNode,
    chain: AudioNode[],
    end: number,
  ) {
    voice.sources.push(source)
    voice.pending++
    voice.end = Math.max(voice.end, end)
    source.onended = () => {
      source.disconnect()
      for (const node of chain) node.disconnect()
      if (--voice.pending === 0) disposeVoice(m, voice)
    }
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
    const gain = envelope(t, len, volume)
    osc.connect(gain)
    track(osc, [gain], t + len)
    osc.start(t)
    osc.stop(t + len)
  }
  function burst(hz: number, len: number, volume: number, delay = 0, q = 0.65) {
    const t = start + delay
    const source = ctx.createBufferSource()
    source.buffer = noise
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = hz * pitch
    filter.Q.value = q
    const gain = envelope(t, len, volume)
    source.connect(filter).connect(gain)
    track(source, [filter, gain], t + len)
    source.start(t, Math.random() * 2, len)
  }
  if (
    ['fire', 'hit', 'kill', 'damage', 'use', 'relay-start', 'pulse'].includes(
      e.kind,
    )
  ) {
    // Reserve the most important part of the mix for game feedback.
    m.duck.gain.cancelScheduledValues(start)
    m.duck.gain.setTargetAtTime(e.kind === 'fire' ? 0.52 : 0.34, start, 0.012)
    m.duck.gain.setTargetAtTime(1, start + 0.14, 0.24)
  }

  switch (e.kind) {
    case 'fire': {
      // Pressure transient, midrange body, barrel report and bolt return.
      burst(4900, 0.042, 0.72, 0, 0.39)
      burst(1250, 0.14, 0.64, 0.001, 0.54)
      burst(310, 0.31, 1.05, 0.004, 0.62)
      tone(172 * pitch, 49, 0.225, 0.52, 0.002)
      burst(680, 0.38, 0.28, 0.029, 0.7)
      burst(3850, 0.031, 0.21, 0.038, 2.6)
      burst(1740, 0.051, 0.16, 0.066, 1.8)
      // The brass has its own right-biased image but shares voice cancellation.
      const clink = ctx.createStereoPanner()
      voice.brass = clink
      clink.pan.value = 0.6 + Math.random() * 0.26
      clink.connect(output)
      destination = clink
      const { first, second, rest } = brassTiming(e.pos.y)
      for (const [delay, gain] of [
        [first, 1],
        [second, 0.59],
        [rest, 0.29],
      ]) {
        burst(5300, 0.036, 0.102 * gain, delay, 1.9)
        tone(3710 * pitch, 3630 * pitch, 0.126, 0.042 * gain, delay)
        tone(6130 * pitch, 6070 * pitch, 0.077, 0.022 * gain, delay + 0.001)
      }
      break
    }
    case 'enemy': {
      const lag = distance / 343
      const near = e.end ? Math.hypot(e.end.x - p.x, e.end.z - p.z) : Infinity
      if (near < 1.75) burst(5500, 0.052, 0.36, 0, 0.68)
      burst(2350, 0.084, 0.41, lag)
      tone(158 * pitch, 58, 0.16, 0.28, lag)
      burst(420, 0.29, 0.56, lag, 0.48)
      burst(810, 0.39, 0.24, lag + 0.031)
      break
    }
    case 'kill':
      // Short gear impact followed by the confirmation cue.
      burst(520, 0.18, 0.36)
      tone(130 * pitch, 50, 0.19, 0.24)
      tone(1190, 460, 0.12, 0.22, 0.018, 'triangle')
      tone(960, 1470, 0.12, 0.14, 0.092, 'triangle')
      if (e.critical) tone(2090, 1580, 0.13, 0.15, 0.024)
      break
    case 'hit':
      // Immediate dry, legible tick; critical feedback is a paired higher pulse.
      tone(
        e.critical ? 2160 : 1690,
        e.critical ? 1830 : 1140,
        0.072,
        0.16,
        0,
        'triangle',
      )
      burst(3900, 0.057, 0.21, 0, 1.2)
      if (e.critical) tone(2860, 2110, 0.08, 0.15, 0.055)
      break
    case 'damage':
      tone(124, 39, 0.47, 0.5)
      burst(920, 0.3, 0.53)
      break
    case 'reload': {
      const duration = weaponOf(p).reload
      for (const t of [0, 0.23 * duration, 0.68 * duration, 0.83 * duration]) {
        burst(1900, 0.115, 0.42, t)
        tone(470 * pitch, 88, 0.094, 0.16, t + 0.027, 'triangle')
      }
      tone(240, 730, 0.35, 0.066, 0.68 * duration)
      break
    }
    case 'impact': {
      const delay = 0.006 + Math.hypot(distance, e.pos.y - p.y) / 343
      if (e.surface === 'concrete') {
        burst(520, 0.165, 0.62, delay, 0.68)
        burst(2750, 0.11, 0.41, delay + 0.002)
        for (let i = 0; i < 4; i++)
          burst(
            1900 + Math.random() * 3300,
            0.061,
            0.16 / (1 + i * 0.36),
            delay + 0.046 + i * 0.046 + Math.random() * 0.024,
            2,
          )
      } else {
        burst(3500, 0.086, 0.53, delay, 1.25)
        burst(790, 0.152, 0.39, delay, 0.78)
        tone(923 * pitch, 896 * pitch, 0.29, 0.093, delay)
        tone(2640 * pitch, 2580 * pitch, 0.36, 0.057, delay + 0.001)
        tone(4260 * pitch, 3910 * pitch, 0.157, 0.045, delay + 0.003)
      }
      break
    }
    case 'relay-start':
      // A short activation tone, different from the completion cue below.
      burst(1600, 0.1, 0.17, 0, 1.8)
      tone(480, 590, 0.13, 0.13, 0.022, 'triangle')
      tone(650, 760, 0.19, 0.15, 0.17, 'triangle')
      break
    case 'pulse':
      // Stylized electronic ability: rising charge, momentary wash, fading ring.
      tone(120, 335, 0.24, 0.25, 0, 'triangle')
      burst(1900, 0.23, 0.21, 0.08, 1.25)
      tone(310, 51, 0.58, 0.49, 0.12)
      tone(1300, 640, 0.41, 0.13, 0.14, 'triangle')
      burst(430, 0.58, 0.37, 0.14, 0.9)
      break
    case 'use':
      // Relay transmission chirp with radio-style synthetic static; no voice/sample.
      for (const t of [0, 0.09, 0.36]) burst(1400, 0.105, 0.19, t, 1.4)
      tone(810, 920, 0.15, 0.16, 0.07, 'triangle')
      tone(1170, 1040, 0.22, 0.14, 0.24, 'triangle')
      tone(290, 190, 0.4, 0.15, 0.38, 'sine')
      break
    case 'slide':
      burst(470, 0.53, 0.39)
      burst(1850, 0.38, 0.14, 0.045)
      tone(102, 45, 0.24, 0.14)
      break
    case 'step':
    case 'jump':
    case 'land': {
      const weight = e.kind === 'land' ? 1 : 0.48
      burst(220, 0.27, 0.67 * weight)
      burst(2300, 0.19, 0.17 * weight, 0.043)
      tone(117 * pitch, 51, 0.15, 0.19 * weight)
      break
    }
  }
  if (voice.pending === 0) disposeVoice(m, voice)
}

export function sound(e: EventFX, p: State['player']) {
  if (mix && !muted) scheduleEffect(mix, e, p)
}
