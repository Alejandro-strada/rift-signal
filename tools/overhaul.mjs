// Browser-rendered regression for original camera and movement game feel.
// Run against the Vite development server; pilot only supplies normal inputs.
import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
const out = process.env.OVERHAUL_DIR || 'test-results/overhaul'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto('http://127.0.0.1:5173/?pilot')
  await page.locator('#start').click()
  await page.waitForSelector('#objective:not(:empty)')
  const shoot = (label) => page.screenshot({ path: join(out, `${label}.png`) })
  const drive = (input) =>
    page.evaluate((i) => {
      const { player: p } = window.pilot.state()
      window.pilot.drive(i, p.yaw, p.pitch)
    }, input)
  await shoot('hip')
  await drive({ aim: true })
  await page.waitForFunction(
    () => Number(document.querySelector('#reticle').style.opacity) < 0.1,
  )
  await page.waitForTimeout(200)
  await shoot('ads')
  await drive({ forward: 1, sprint: true })
  await page.waitForFunction(() => window.pilot.state().player.sprinting)
  await page.waitForTimeout(300)
  await shoot('sprint')
  await drive({ forward: 1, sprint: true, crouch: true })
  await page.waitForFunction(() => window.pilot.state().player.diving)
  await shoot('dive')
  await drive({})
  await page.waitForFunction(() => !window.pilot.state().player.diving)
  const result = await page.evaluate(async () => {
    const pilot = window.pilot
    const end = performance.now() + 8000
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
    const marker = document.querySelector('#hit')
    let hit = false,
      kill = false,
      critical = false
    while (performance.now() < end) {
      const { player: p, enemies } = pilot.state()
      if (!enemies.length) break
      const d = enemies[0]
      pilot.drive(
        { aim: true, fire: true },
        Math.atan2(p.x - d.x, p.z - d.z),
        Math.atan2(d.y - p.y, Math.hypot(p.x - d.x, p.z - d.z)),
      )
      await frame()
      if (Number(marker.style.opacity) > 0.5) {
        hit = true
        critical ||= marker.dataset.kind.includes('critical')
        kill ||= marker.dataset.kind.includes('kill')
        if (kill && critical) break
      }
    }
    const p = pilot.state().player
    pilot.drive({}, p.yaw, p.pitch)
    return { hit, kill, critical, hp: p.hp, kills: pilot.state().kills }
  })
  assert.ok(
    result.hit && result.kill && result.critical,
    JSON.stringify(result),
  )
  await shoot('confirmed')
  assert.deepEqual(errors, [])
  console.log(
    'Overhaul camera, sprint, dive and hit/critical/kill browser checks passed',
    result,
  )
} finally {
  await browser.close()
}
