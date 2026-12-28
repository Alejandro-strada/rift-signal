import type { Input, State } from './types'
export const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T
export const touch = matchMedia('(pointer:coarse)').matches
export const options = {
  quality: 0,
  difficulty: 1,
  volume: 65,
  sensitivity: 100,
  invert: false,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  left: false,
  contrast: false,
}
try {
  const stored = JSON.parse(localStorage.riftOptions || '{}')
  const bounds = {
    difficulty: [0, 2],
    quality: [0, 4],
    volume: [0, 100],
    sensitivity: [15, 220],
  }
  for (const key of Object.keys(options) as (keyof typeof options)[]) {
    const value = stored[key]
    if (key in bounds) {
      const [lo, hi] = bounds[key as keyof typeof bounds]
      if (!Number.isInteger(value) || value < lo || value > hi) continue
    } else if (typeof value !== 'boolean') continue
    Object.assign(options, { [key]: value })
  }
} catch {}
function controller() {
  try {
    return navigator.getGamepads?.().find(Boolean)
  } catch {
    return undefined
  }
}
export function save() {
  document.body.classList.toggle('contrast', options.contrast)
  try {
    localStorage.riftOptions = JSON.stringify(options)
  } catch {}
}
save()
export function controls(active: () => boolean, pause: () => void) {
  const keys = new Set<string>(),
    buttons = new Map<number, string>()
  let mx = 0,
    my = 0,
    stickX = 0,
    stickY = 0,
    look = -1,
    lx = 0,
    ly = 0,
    padPause = false,
    fireGrace = 0,
    pulseGrace = 0
  const canvas = $('screen')
  if (touch) document.body.classList.add('touch')
  function clear() {
    keys.clear()
    buttons.clear()
    mx = my = stickX = stickY = fireGrace = pulseGrace = 0
    look = -1
    $('stick').firstElementChild!.removeAttribute('style')
  }
  function lock() {
    if (
      !document.body.classList.contains('touch') &&
      !document.pointerLockElement
    )
      try {
        canvas.requestPointerLock?.()?.catch(() => {})
      } catch {}
  }
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && active()) pause()
  })
  window.addEventListener('blur', () => {
    if (active()) pause()
  })
  document.addEventListener('keydown', (e) => {
    if (!active()) return
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault()
      pause()
      return
    }
    e.preventDefault()
    keys.add(e.code)
    if (e.code === 'KeyQ' && !e.repeat) pulseGrace = 0.12
  })
  document.addEventListener('keyup', (e) => keys.delete(e.code))
  canvas.oncontextmenu = (e) => e.preventDefault()

  canvas.onmousedown = (e) => {
    if (active() && !document.body.classList.contains('touch')) {
      lock()
      if (e.button === 0) fireGrace = 0.035
      keys.add('Mouse' + e.button)
    }
  }
  window.addEventListener('mouseup', (e) => keys.delete('Mouse' + e.button))
  window.addEventListener('mousemove', (e) => {
    if (active() && !document.body.classList.contains('touch')) {
      mx += e.movementX
      my += e.movementY
    }
  })
  document
    .querySelectorAll<HTMLElement>('[data-action],#stick,#screen')
    .forEach((el) => {
      el.onpointerdown = (e) => {
        if (!active() || el.getAttribute('aria-disabled') === 'true') return
        if (el.dataset.action === 'pulse') pulseGrace = 0.12
        if (e.pointerType === 'mouse' && el === canvas) {
          document.body.classList.remove('touch')
          return
        }
        if (e.pointerType === 'touch') document.body.classList.add('touch')
        el.setPointerCapture(e.pointerId)
        if (el === canvas) {
          look = e.pointerId
          lx = e.clientX
          ly = e.clientY
        } else {
          if (el.dataset.action === 'fire') fireGrace = 0.035
          buttons.set(e.pointerId, el.dataset.action || 'stick')
        }
      }
      el.onpointermove = (e) => {
        if (e.pointerId === look) {
          mx += (e.clientX - lx) * 2
          my += (e.clientY - ly) * 2
          lx = e.clientX
          ly = e.clientY
        }
        if (buttons.get(e.pointerId) === 'stick') {
          const r = el.getBoundingClientRect(),
            dx = e.clientX - r.left - r.width / 2,
            dy = e.clientY - r.top - r.height / 2,
            k = Math.max(36, Math.hypot(dx, dy))
          stickX = dx / k
          stickY = dy / k
          $('stick').firstElementChild!.setAttribute(
            'style',
            'transform:translate(' + stickX * 31 + 'px,' + stickY * 31 + 'px)',
          )
        }
      }
      el.onlostpointercapture = (e) => {
        if (e.pointerId === look) look = -1
        if (buttons.get(e.pointerId) === 'stick') {
          stickX = stickY = 0
          $('stick').firstElementChild!.removeAttribute('style')
        }
        buttons.delete(e.pointerId)
      }
    })
  function poll(p: State['player'], dt: number): Input {
    const pad = controller()
    const axis = (n: number) => {
      const v = pad?.axes[n] || 0
      return Math.abs(v) < 0.15 ? 0 : v
    }
    const held = (code: string, a: string, n: number) =>
      keys.has(code) ||
      Array.from(buttons.values()).includes(a) ||
      !!pad?.buttons[n]?.pressed
    const aim = held('Mouse2', 'aim', 6)
    const k = options.sensitivity * 0.01 * (aim ? 0.53 : 1)
    p.yaw -= (mx * 0.002 + axis(2) * dt * 3.2) * k
    p.pitch = Math.max(
      -1.5,
      Math.min(
        1.5,
        p.pitch -
          (my * 0.002 + axis(3) * dt * 2.6) * k * (options.invert ? -1 : 1),
      ),
    )
    mx = my = 0
    // Keep brief taps long enough to reach the fixed-rate simulation, even
    // when the render loop is faster than the physics step.
    const fire = fireGrace > 0 || held('Mouse0', 'fire', 7)
    fireGrace = Math.max(0, fireGrace - dt)
    const pulse = pulseGrace > 0 || held('KeyQ', 'pulse', 4)
    pulseGrace = Math.max(0, pulseGrace - dt)
    const key = (a: string, b: string) =>
      +keys.has('Key' + (options.left ? b : a))
    return {
      forward: key('W', 'I') - key('S', 'K') - stickY - axis(1),
      right: key('D', 'L') - key('A', 'J') + stickX + axis(0),
      jump: held('Space', 'jump', 0),
      sprint:
        held('ShiftLeft', 'sprint', 10) ||
        keys.has('ShiftRight') ||
        stickY < -0.9,
      prone: held('KeyZ', 'prone', 11),
      crouch: held('KeyC', 'crouch', 1) || keys.has('ControlLeft'),
      fire,
      aim,
      reload: held('KeyR', 'reload', 2),
      use: held('KeyE', 'use', 3),
      pulse,
    }
  }
  function menuPad() {
    const pad = controller()
    const pressed = !!pad?.buttons[9]?.pressed
    if (pressed && !padPause) {
      if (active()) pause()
      else
        document
          .querySelector<HTMLButtonElement>(
            'dialog[open] .primary,main:not([hidden]) #start',
          )
          ?.click()
    }
    padPause = pressed
  }
  return { poll, lock, clear, menuPad }
}
