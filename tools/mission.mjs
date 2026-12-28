/**
 * Run against the local Vite development server with node tools/mission.mjs.
 * Read telemetry and submit ordinary controls. Never modify simulation state.
 */
import assert from 'node:assert/strict'
import { chromium, firefox, webkit } from '@playwright/test'
import { mkdtempSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const paths = [
  [
    [-1, 11],
    [-6, 11.5],
  ],
  [
    [-7.5, 10],
    [-6, 0.6],
    [1, -2],
    [6, -3],
    [6, -11.5],
  ],
  [
    [7.3, -13],
    [6, -23],
    [0, -27],
  ],
]
const assault = process.env.ASSAULT === '1'
const engine = process.argv[2] || 'chromium'
const env = { ...process.env }
if (engine === 'firefox' && process.platform === 'darwin') {
  env.HOME = env.CFFIXED_USER_HOME = mkdtempSync(join(tmpdir(), 'rift-'))
  mkdirSync(join(env.HOME, 'Library/Application Support/Firefox/Profiles'), {
    recursive: true,
  })
}
const browser = await { chromium, firefox, webkit }[engine].launch({
  env,
  channel: process.env.CHROME ? 'chrome' : undefined,
})
const page = await browser.newPage({
  viewport: assault
    ? { width: 1920, height: 1080 }
    : { width: 1280, height: 720 },
})
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
const capture = (label) =>
  page.screenshot({
    path: join(
      process.env.MISSION_DIR || tmpdir(),
      'mission-' + label + '.png',
    ),
  })

try {
  const origin = process.env.URL || 'http://localhost:5173'
  await page.goto(origin + '/?pilot')
  assert.equal(new URL(page.url()).origin, origin)
  if (assault) {
    await page.click('#settings')
    await page.locator('select').nth(1).selectOption('3')
    await page.click('dialog button')
  }
  await page.locator(assault ? '#slice' : '#start').click()
  await page.waitForFunction(() => window.pilot?.state()?.status === 'playing')
  await capture('start')
  if (assault)
    await page.evaluate(() => {
      window.samples = []
      const tick = (t) => {
        window.samples.push(t)
        if (window.pilot.state().status === 'playing')
          requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
  for (const [stage, path] of paths.entries()) {
    const report = await page.evaluate(
      async ({ stage, path }) => {
        const pilot = window.pilot
        const frame = () =>
          new Promise((resolve) => requestAnimationFrame(resolve))
        const begin = performance.now()
        const check = () => {
          const s = pilot.state()
          if (
            s.status !== 'playing' ||
            s.stage !== stage ||
            performance.now() - begin > 90000
          ) {
            throw Error(
              'Unexpected state or stalled stage ' +
                JSON.stringify({
                  stage: s.stage,
                  status: s.status,
                  player: s.player,
                  remaining: s.enemies.length,
                }),
            )
          }
          return s
        }
        // Rotate targets periodically so enemies in cover can approach.
        while (check().enemies.length) {
          const { enemies, time, player: p } = check()
          const d = enemies[Math.floor(time * 2) % enemies.length]
          const yaw = Math.atan2(p.x - d.x, p.z - d.z)
          const pitch = Math.atan2(d.y - p.y, Math.hypot(p.x - d.x, p.z - d.z))
          pilot.drive({ fire: true, aim: stage === 0 }, yaw, pitch)
          await frame()
        }
        for (const [x, z] of path) {
          let yaw
          while (true) {
            const p = check().player
            const range = Math.hypot(p.x - x, p.z - z)
            yaw = Math.atan2(p.x - x, p.z - z)
            if (range < 0.24) break
            pilot.drive(
              { forward: Math.min(1, range * 2), sprint: range > 2 },
              yaw,
              0,
            )
            await frame()
          }
          pilot.drive({}, yaw, 0)
          const until = check().time + 0.2
          while (check().time < until) await frame()
        }
        pilot.drive({}, 0, -0.22)
        await frame()
        await frame()
        const { kills, time, player } = check()
        return { stage, kills, time, hp: player.hp }
      },
      { stage, path },
    )
    console.log(engine, report)
    assert.equal(report.kills, [3, 11, 20][stage])
    await capture('stage-' + stage)
    await page.evaluate(() => window.pilot.drive({ use: true }, 0, 0))
    if (stage < 2) {
      await page.waitForFunction(() => window.pilot.state().relayActive)
      await capture('defense-' + stage)
      const defense = await page.evaluate(async (i) => {
        const pilot = window.pilot
        const frame = () =>
          new Promise((resolve) => requestAnimationFrame(resolve))
        const end = performance.now() + 95000
        let sawReinforcements = false,
          pulse = false
        while (pilot.state().stage === i && pilot.state().status !== 'won') {
          const s = pilot.state(),
            p = s.player
          if (s.status !== 'playing' || performance.now() > end) {
            throw Error(
              'Relay defense failed: ' +
                JSON.stringify({
                  stage: s.stage,
                  hp: p.hp,
                  enemies: s.enemies.length,
                  time: s.relayTime,
                }),
            )
          }
          const d = s.enemies[Math.floor(s.time * 2) % s.enemies.length]
          if (d) {
            sawReinforcements = true
            const launchPulse =
              s.streakReady && Math.hypot(d.x - p.x, d.z - p.z) < 10
            pulse ||= launchPulse
            pilot.drive(
              { fire: true, aim: true, pulse: launchPulse },
              Math.atan2(p.x - d.x, p.z - d.z),
              Math.atan2(d.y - p.y, Math.hypot(d.x - p.x, d.z - p.z)),
            )
          } else pilot.drive({}, p.yaw, p.pitch)
          await frame()
        }
        const s = pilot.state()
        pilot.drive({}, s.player.yaw, s.player.pitch)
        return {
          stage: s.stage,
          kills: s.kills,
          sawReinforcements,
          pulse,
          status: s.status,
        }
      }, stage)
      assert.equal(defense.stage, assault ? 0 : stage + 1)
      assert.equal(defense.kills, [7, 15][stage])
      assert.ok(defense.sawReinforcements)
      console.log(engine, 'Relay restoration', defense)
      if (assault) {
        assert.equal(defense.status, 'won')
        break
      }
    } else
      await page.waitForFunction(
        () => window.pilot.state().status === 'won',
        null,
        { timeout: 5000 },
      )
  }
  if (assault)
    console.log(
      await page.evaluate(() => {
        const canvas = document.querySelector('canvas')
        const frames = window.samples
        const intervals = frames
          .slice(1)
          .map((t, i) => t - frames[i])
          .sort((a, b) => a - b)
        const seconds = (frames.at(-1) - frames[0]) / 1000
        return {
          seconds,
          buffer: [canvas.width, canvas.height],
          fps: intervals.length / seconds,
          p95: intervals[Math.floor(intervals.length * 0.95)],
          over33: intervals.filter((t) => t > 33.4).length,
        }
      }),
    )
  await capture('won')
  assert.deepEqual(errors, [])
  console.log(engine, 'Mission completed')
} catch (error) {
  console.error('Browser errors', errors)
  await capture('failed').catch(() => {})
  throw error
} finally {
  await browser.close()
}
