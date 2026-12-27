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
const engine = process.argv[2] || 'chromium'
const env = { ...process.env }
if (engine === 'firefox' && process.platform === 'darwin') {
  env.HOME = env.CFFIXED_USER_HOME = mkdtempSync(join(tmpdir(), 'rift-'))
  mkdirSync(join(env.HOME, 'Library/Application Support/Firefox/Profiles'), {
    recursive: true,
  })
}
const browser = await { chromium, firefox, webkit }[engine].launch({ env })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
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
  const origin = 'http://localhost:5173'
  await page.goto(origin + '/?pilot')
  assert.equal(new URL(page.url()).origin, origin)
  await page.locator('#start').click()
  await page.waitForFunction(() => window.pilot?.state()?.status === 'playing')
  await capture('start')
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
                  remaining: s.drones.length,
                }),
            )
          }
          return s
        }
        // Rotate targets periodically so enemies in cover can approach.
        while (check().drones.length) {
          const { drones, time, player: p } = check()
          const d = drones[Math.floor(time * 2) % drones.length]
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
    assert.equal(report.kills, [3, 7, 12][stage])
    await capture('stage-' + stage)
    await page.evaluate(() => window.pilot.drive({ use: true }, 0, 0))
    await page.waitForFunction(
      (i) => {
        const s = window.pilot.state()
        return i === 2 ? s.status === 'won' : s.stage === i + 1
      },
      stage,
      { timeout: 5000 },
    )
  }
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
