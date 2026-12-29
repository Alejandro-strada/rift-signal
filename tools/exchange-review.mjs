// Visual review on the dev server. Timed screenshots are intentionally separate
// from the frame pacing run since reading back the framebuffer can stall the GPU.
import { chromium, webkit } from '@playwright/test'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const base = process.env.URL ?? 'http://127.0.0.1:5173/'
const out = join('test-results/exchange', process.argv[2] ?? 'review')
const width = +(process.env.WIDTH || 1920)
const height = +(process.env.HEIGHT || 1080)
const quality = +(process.env.QUALITY || 3)
const browser = process.env.WEBKIT
  ? await webkit.launch()
  : await chromium.launch({ channel: 'chrome' })
mkdirSync(out, { recursive: true })
try {
  const page = await browser.newPage({
    viewport: { width, height },
    reducedMotion: process.env.REDUCED ? 'reduce' : 'no-preference',
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  const snap = (name) => page.screenshot({ path: join(out, name + '.png') })
  const wait = (ms) => page.waitForTimeout(ms)
  await page.goto(new URL('?pilot', base).href)
  await page.click('#settings')
  await page.locator('select').nth(1).selectOption(String(quality))
  await page.click('dialog button')
  await page.click('#arena', { timeout: 60000 })
  await page.waitForSelector('#hud', { state: 'visible' })
  await wait(900)
  await snap('spawn')
  await page.keyboard.down('w')
  await wait(1470)
  await page.keyboard.up('w')
  await snap('approach')
  await page.mouse.down({ button: 'right' })
  await wait(325)
  await snap('sight')
  await page.mouse.down()
  await wait(360)
  await page.mouse.up()
  await page.mouse.up({ button: 'right' })
  await wait(230)
  await page.keyboard.press('r', {delay: 90})
  await wait(320)
  await snap('reload')
  await wait(1100)
  const report = await page.evaluate(() => {
    const s = window.pilot?.state()
    const canvas = document.querySelector('#screen')
    return {
      size: [canvas.width, canvas.height],
      quality: JSON.parse(localStorage.riftOptions).quality,
      weapon: document.querySelector('#weapon').textContent,
      z: s?.player.z, score: s?.match, ammo: s?.player.ammo,
      seconds: s?.time, metrics: window.pilot?.rendererMetrics(),
    }
  })
  if (report.score) {
    assert.ok(report.z < 23)
    assert.equal(report.ammo, 24)
    // Move just the inspection camera between lanes after the normal input run.
    for (const [name, x, z, yaw, pitch] of [
      ['freight', -1.4, 23.25, -0.67, -0.14],
      ['lane', -11.6, 19, -0.38, 0.04],
      ['crossing', 2.2, 5.5, 0.44, 0.21],
      ['reverse', 8.2, -20, 2.73, 0.04],
    ]) {
      await page.evaluate(({x,z,yaw,pitch}) => {
        Object.assign(window.pilot.state().player, {x,z})
        window.pilot.drive({},yaw,pitch)
      }, { x,z,yaw,pitch })
      await wait(230)
      await snap(name)
    }
  }
  console.log(report)
  writeFileSync(join(out, 'review.json'), JSON.stringify({ report, errors }, null, 2))
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
