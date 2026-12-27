// Development-only resource-count regression; uses ordinary controls/pilot.
import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto('http://127.0.0.1:5173/?pilot')
  await page.locator('#start').click()
  const results = []
  for (let round = 0; round < 6; round++) {
    await page.evaluate(async () => {
      const pilot = window.pilot
      const until = performance.now() + 1200
      while (performance.now() < until) {
        const { player: p, enemies } = pilot.state()
        const d = enemies[0]
        if (d)
          pilot.drive(
            { aim: true, fire: true },
            Math.atan2(p.x - d.x, p.z - d.z),
            Math.atan2(d.y - p.y, Math.hypot(d.x - p.x, d.z - p.z)),
          )
        await new Promise(requestAnimationFrame)
      }
      const p = pilot.state().player
      pilot.drive({}, p.yaw, p.pitch)
    })
    await page.waitForTimeout(500)
    const m = await page.evaluate(() => window.pilot.rendererMetrics())
    assert.ok(m && m.geometries > 0 && m.materials > 0)
    results.push(m)
    if (round < 5) {
      await page.keyboard.press('p')
      await page.getByText('Restart', { exact: true }).click()
    }
  }
  assert.deepEqual(errors, [])
  for (const m of results.slice(2))
    for (const key of ['geometries', 'textures', 'materials', 'programs'])
      assert.equal(
        m[key],
        results[1][key],
        `${key}: ${JSON.stringify(results)}`,
      )
  console.log(
    'Repeated gameplay/restart resource counts:',
    JSON.stringify(results),
  )
} finally {
  await browser.close()
}
