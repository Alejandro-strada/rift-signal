import { equip, operators, weapons } from './loadout'
import './style.css'
import './armory.css'

import { view } from './view'
import { controls, $, options as o, save, touch } from './input'
import { hud, noteHudEvent, resetHudFeedback, type HitKind } from './hud'
import { createMatch, create, retry, step } from './sim'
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
let weapon = 0,
  operator = 0
try {
  const saved = JSON.parse(localStorage.riftLoadout || '{}')
  if (Number.isInteger(saved.weapon) && weapons[saved.weapon])
    weapon = saved.weapon
  if (Number.isInteger(saved.operator) && operators[saved.operator])
    operator = saved.operator
} catch {}
let previewTime = -Infinity
function describe() {
  const gun = weapons[weapon]
  $('agent').textContent = operators[operator].name
  $('kit').textContent = operators[operator].kit
  $('weapon').textContent = gun.name
  $('spec').textContent =
    gun.type +
    ' · ' +
    gun.mag +
    ' rounds · ' +
    (weapon === 2 ? 'Semi-auto' : Math.round(60 / gun.interval) + ' RPM')
  previewTime = -Infinity
}
describe()
document
  .querySelectorAll<HTMLButtonElement>('[data-cycle]')
  .forEach((button) => {
    button.onclick = () => {
      const dir = Number(button.dataset.cycle)
      if (Math.abs(dir) === 1)
        operator = (operator + dir + operators.length) % operators.length
      else weapon = (weapon + Math.sign(dir) + weapons.length) % weapons.length
      describe()
      try {
        localStorage.riftLoadout = JSON.stringify({ weapon, operator })
      } catch {}
    }
  })
let team = false
let assault = false
function play(mode: 'new' | 'resume' | 'retry') {
  if (mode !== 'resume') {
    state =
      mode === 'new'
        ? team
          ? createMatch(o.difficulty)
          : create(o.difficulty, assault)
        : retry(state)
    if (mode === 'new') equip(state, weapon, operator)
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
    state.match
      ? '<p>Prism Exchange · Team Deathmatch · 6v6</p>'
      : '<p>Kestrel Station &nbsp; / &nbsp; Sector 0' +
          (state.stage + 1) +
          '</p>',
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
        ['Slide / prone', 'C while sprinting / hold Z'],
        ['Jump / reload', 'Space / R'],
        ['Use relay / extract', 'E'],
        ['EMP pulse', 'Q · after 5 enemies'],
        ['Pause', 'Esc / P'],
        [
          'Gamepad',
          'Sticks · RT fire · LT aim · A jump · B crouch or slide · R3 prone · X reload · Y use · L3 sprint · LB EMP · Start pause',
        ],
        [
          'Touch',
          'Left pad to move, drag right to aim. Push pad fully to sprint. Tap EMP when ready.',
        ],
      ]
        .map(([a, b]) => '<dt>' + a + '</dt><dd>' + b + '</dd>')
        .join('') +
      '</dl><p>Prism Exchange · You and five cyan-marked bots face six opponents. First team to 30 wins. Sprint and press crouch to slide.</p><p>Red radar contacts indicate recent enemy fire, not live tracking. Follow amber objective markers. Clear each sector, activate the relay, and defend it through restoration. Five enemy defeats charge a short EMP pulse. Take cover for four seconds to recover.</p>',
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
  if (state.match) {
    const { blue, red, deaths } = state.match
    modal(
      blue > red ? 'Victory' : 'Defeat',
      `<p>Prism Exchange · Blue ${blue} / Red ${red}<br>${state.kills} kills · ${deaths} deaths</p>`,
      { 'Play again': () => play('new'), 'Main menu': menu },
      menu,
    )
    return
  }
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
  if (!$('home').hidden && now - previewTime > 32) {
    previewTime = now
    renderer.preview(weapon, operator, o.reduced ? 0 : now / 1000)
  }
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
      $('loading').hidden = true
      start.disabled = false
      start.onclick = () => {
        team = false
        assault = false
        play('new')
      }
      const arena = $<HTMLButtonElement>('arena')
      const label = arena.querySelector('small')!
      const description = label.textContent
      label.textContent = 'Loading arena…'
      v.loadExchange().then(() => {
        label.textContent = description
        arena.disabled = false
      }).catch((reason) => {
        console.error(reason)
        label.textContent = 'Missing assets · Reload to retry'
      })
      arena.onclick = () => {
        assault = false
        team = true
        play('new')
      }
      const slice = $<HTMLButtonElement>('slice')
      slice.disabled = false
      slice.onclick = () => {
        team = false
        assault = true
        play('new')
      }
      requestAnimationFrame(frame)
    })
    .catch((e) => {
      console.error(e)
      error('The station could not load. Check your connection and reload.')
    })
