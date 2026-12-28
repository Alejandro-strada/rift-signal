import './style.css'
import { view } from './view'
import { controls, $, options as o, save, touch } from './input'
import { hud, noteHudEvent, resetHudFeedback, type HitKind } from './hud'
import { create, retry, step } from './sim'
import { audio, sound, music } from './audio'
import type { Input } from './types'

const canvas = $<HTMLCanvasElement>('screen'),
  panel = $<HTMLDialogElement>('panel'),
  start = $<HTMLButtonElement>('start')
let state = create(o.difficulty),
  playing = false,
  paused = false,
  renderer: Awaited<ReturnType<typeof view>>
let hit = 0,
  hitKind: HitKind = 'hit',
  hurt = 0,
  checkpoint = 0,
  bank = 0,
  last = 0,
  auto = touch ? 1 : 2,
  res = 1,
  sample = 0,
  frames = 0
const input = controls(() => playing, pause)
let pilot: Partial<Input> | undefined
if (import.meta.env.DEV && location.search.includes('pilot')) {
  Object.assign(window, {
    pilot: {
      state: () => state,
      rendererMetrics: () => renderer?.debugMetrics?.(),
      drive: (i: Partial<Input>, yaw: number, pitch: number) => {
        pilot = i
        Object.assign(state.player, { yaw, pitch })
      },
    },
  })
}
type Actions = Record<string, () => void>
let back = () => panel.close()
function modal(
  title: string,
  content: string,
  actions: Actions,
  escape: () => void,
) {
  back = escape
  panel.innerHTML = '<h2>' + title + '</h2>' + content + '<nav></nav>'
  Object.entries(actions).forEach(([label, fn], i) => {
    const b = document.createElement('button')
    b.textContent = label
    b.onclick = fn
    if (i === 0) b.className = 'primary'
    panel.querySelector('nav')!.append(b)
  })
  if (!panel.open) panel.showModal()
  panel.scrollTop = 0
}
let pauseTime = -Infinity
panel.oncancel = (e) => {
  e.preventDefault()
  // Escape can both release pointer lock and cancel the newly opened dialog.
  if (performance.now() - pauseTime > 400) back()
}
function menu() {
  paused = false
  panel.close()
  $('home').hidden = false
  $('hud').hidden = true
}
let assault = false
function play(mode: 'new' | 'resume' | 'retry') {
  if (mode !== 'resume') {
    state = mode === 'new' ? create(o.difficulty, assault) : retry(state)
    hit = hurt = checkpoint = 0
    hitKind = 'hit'
    renderer.reset()
    resetHudFeedback()
  }
  bank = 0
  last = performance.now()
  playing = true
  paused = false
  panel.close()
  $('home').hidden = true
  $('hud').hidden = false
  input.clear()
  input.lock()
  audio(o.volume / 100)
}
function stop() {
  playing = false
  input.clear()
  document.exitPointerLock?.()
  audio(0)
}
function pause() {
  if (!playing) return
  stop()
  pauseTime = performance.now()
  paused = true
  pauseMenu()
}
function pauseMenu() {
  const resume = () => play('resume')
  modal(
    'Paused',
    '<p>Kestrel Station &nbsp; / &nbsp; Sector 0' + (state.stage + 1) + '</p>',
    {
      Resume: resume,
      Settings: settings,
      Controls: guide,
      Restart: () => play('new'),
      'Main menu': menu,
    },
    resume,
  )
}
function close() {
  if (paused) pauseMenu()
  else panel.close()
}
function guide() {
  modal(
    'Controls',
    '<dl>' +
      [
        ['Move', o.left ? 'I J K L' : 'W A S D'],
        ['Look / fire / aim', 'Mouse / LMB / RMB'],
        ['Sprint / crouch', 'Shift / C'],
        ['Jump / reload', 'Space / R'],
        ['Use relay / extract', 'E'],
        ['EMP pulse', 'Q · after 5 enemies'],
        ['Pause', 'Esc / P'],
        [
          'Gamepad',
          'Sticks · RT fire · LT aim · A jump · B crouch · X reload · Y use · L3 sprint · LB EMP · Start pause',
        ],
        [
          'Touch',
          'Left pad to move, drag right to aim. Push pad fully to sprint. Tap EMP when ready.',
        ],
      ]
        .map(([a, b]) => '<dt>' + a + '</dt><dd>' + b + '</dd>')
        .join('') +
      '</dl><p>Red radar contacts indicate recent enemy fire, not live tracking. Follow amber objective markers. Clear each sector, activate the relay, and defend it through restoration. Five enemy defeats charge a short EMP pulse. Take cover for four seconds to recover.</p>',
    { Back: close },
    close,
  )
}
function settings() {
  const fields: [keyof typeof o, string, string[] | number[] | null][] = [
    ['difficulty', 'Difficulty', ['Recruit', 'Standard', 'Veteran']],
    ['quality', 'Graphics', ['Auto', 'Low', 'Medium', 'High', 'Ultra']],
    ['volume', 'Master volume', [0, 100]],
    ['sensitivity', 'Aim sensitivity', [15, 220]],
    ['left', 'Use IJKL movement', null],
    ['invert', 'Invert vertical look', null],
    ['reduced', 'Reduce camera motion', null],
    ['contrast', 'High contrast HUD', null],
  ]
  modal(
    'Settings',
    fields
      .map(([id, label, values]) => {
        const value = o[id]
        let field = '<input type="checkbox" ' + (value ? 'checked' : '') + '>'
        if (values)
          field =
            typeof values[0] === 'string'
              ? '<select ' +
                (paused && id === 'difficulty' ? 'disabled' : '') +
                '>' +
                values
                  .map(
                    (v, i) =>
                      '<option value="' +
                      i +
                      '" ' +
                      (i === value ? 'selected' : '') +
                      '>' +
                      v +
                      '</option>',
                  )
                  .join('') +
                '</select>'
              : '<input type="range" min="' +
                values[0] +
                '" max="' +
                values[1] +
                '" value="' +
                value +
                '">'
        return '<label>' + label + field + '</label>'
      })
      .join(''),
    { Done: close },
    close,
  )
  panel.querySelectorAll<HTMLInputElement>('input,select').forEach(
    (el, i) =>
      (el.oninput = () => {
        const key = fields[i][0]
        Object.assign(o, {
          [key]: el.type === 'checkbox' ? el.checked : +el.value,
        })
        save()
        if (key === 'quality') {
          sample = frames = 0
          res = 1
        }
      }),
  )
}
$('settings').onclick = settings
$('controls').onclick = guide
$('pause').onclick = pause
function finish() {
  stop()
  const won = state.status === 'won'
  modal(
    won ? 'Signal restored' : 'Signal lost',
    '<p>' +
      (won
        ? state.assault
          ? 'First relay secured. Assault complete.'
          : 'Both relays online. Extraction complete.'
        : 'Your checkpoint is secure.') +
      '<br>' +
      state.kills +
      ' enemies down &nbsp; / &nbsp; ' +
      Math.floor(state.time) +
      ' seconds</p>',
    won
      ? { 'Play again': () => play('new'), 'Main menu': menu }
      : {
          'Retry checkpoint': () => play('retry'),
          Restart: () => play('new'),
          'Main menu': menu,
        },
    menu,
  )
}
function frame(now: number) {
  input.menuPad()
  if (playing) {
    const elapsed = Math.max(0, (now - last) / 1000),
      dt = Math.min(0.1, elapsed)
    last = now
    if (!o.quality) {
      sample += elapsed
      frames++
      if (sample > 2) {
        const fps = frames / sample
        if (fps < 48) {
          if (res > 0.8) res -= 0.12
          else if (auto > 0) {
            auto--
            res = 1
          }
        }
        if (fps > 57 && res < 1) res = Math.min(1, res + 0.06)
        frames = sample = 0
      }
    }
    const cmd = Object.assign(input.poll(state.player, dt), pilot)
    bank += dt
    hit = Math.max(
      0,
      hit -
        dt /
          (hitKind.includes('kill')
            ? 0.32
            : hitKind === 'critical'
              ? 0.24
              : 0.19),
    )
    hurt = Math.max(0, hurt - dt * 2)
    checkpoint -= dt
    while (bank >= 1 / 90) {
      step(state, cmd, 1 / 90)
      bank -= 1 / 90
      for (const e of state.events) {
        renderer.event(e, state.player)
        sound(e, state.player)
        noteHudEvent(e, state)
        if (e.kind === 'damage') hurt = 0.93
        if (e.kind === 'kill' || e.kind === 'hit') {
          // Give defeat confirmation time to read even if the player immediately
          // hits another enemy. All events remain cosmetic and time based.
          if (e.kind === 'kill' || !hitKind.includes('kill') || hit < 0.35) {
            hitKind =
              e.kind === 'kill'
                ? e.critical
                  ? 'critical-kill'
                  : 'kill'
                : e.critical
                  ? 'critical'
                  : 'hit'
            hit = 1
          }
        }
        if (e.kind === 'use') checkpoint = 2
      }
    }
    const camera = renderer.render(
      state,
      cmd,
      dt,
      o.quality ? o.quality - 1 : auto,
      o.reduced,
      o.quality ? 1 : res,
    )
    hud(state, camera, hit, hitKind, hurt, checkpoint)
    music(state.stage, state.enemies.length, state.player.reload)
    if (state.status !== 'playing') finish()
  }
  requestAnimationFrame(frame)
}
function error(reason: string) {
  if (playing) stop()
  modal(
    'Unable to start',
    '<p>' + reason + '</p>',
    { Reload: () => location.reload() },
    menu,
  )
}
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  error('Graphics context lost. Reload to restore the station.')
})
if (
  !canvas.getContext('webgl2', {
    antialias: !touch,
    powerPreference: 'high-performance',
  })
)
  error(
    'Rift Signal requires WebGL 2. Enable hardware acceleration or use a compatible device.',
  )
else
  view(canvas)
    .then((v) => {
      renderer = v
      renderer.render(
        state,
        input.poll(state.player, 0),
        0,
        o.quality ? o.quality - 1 : auto,
        o.reduced,
        1,
      )
      start.textContent = 'Start mission'
      start.disabled = false
      start.onclick = () => {
        assault = false
        play('new')
      }
      const slice = $<HTMLButtonElement>('slice')
      slice.disabled = false
      slice.onclick = () => {
        assault = true
        play('new')
      }
      requestAnimationFrame(frame)
    })
    .catch((e) => {
      console.error(e)
      error('The station could not load. Check your connection and reload.')
    })
