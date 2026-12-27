import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
const root = process.env.URL || 'http://localhost:4173/'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage()
  await p.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      return kind === 'webgl2' ? null : original.call(this, kind, ...args)
    }
  })
  await p.goto(root)
  await p.getByText(/requires WebGL 2/).waitFor()
  await p.close()
  const page = await browser.newPage()
  await page.addInitScript(() => {
    localStorage.riftOptions = JSON.stringify({
      difficulty: 9,
      volume: 'bad',
      quality: 1,
    })
    const pad = {
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
    }
    navigator.getGamepads = () => [pad]
  })
  await page.goto(root)
  await page.click('#settings')
  assert.equal(await page.locator('select').first().inputValue(), '1')
  assert.equal(await page.locator('input').first().inputValue(), '65')
  await page.click('dialog button')
  await page.waitForSelector('#start:enabled')
  const press = (i, value) =>
    page.evaluate(
      ([i, v]) => {
        navigator.getGamepads()[0].buttons[i].pressed = v
      },
      [i, value],
    )
  await press(9, true)
  await page.waitForSelector('#hud')
  await press(9, false)
  const dist = await page.locator('#goal').innerText()
  await page.evaluate(() => {
    navigator.getGamepads()[0].axes = [0, -1, 0.3, 0]
  })
  await press(7, true)
  await page.waitForTimeout(750)
  assert.notEqual(dist, await page.locator('#goal').innerText())
  assert.doesNotMatch(await page.locator('#compass').innerText(), /^N\s+0°/)
  assert.doesNotMatch(await page.locator('#ammo').innerText(), /24\s*\/ 24/)
  await press(9, true)
  await page.getByText('Paused', { exact: true }).waitFor()
  console.log(
    'Compatibility dialog, preference recovery and simulated controller pass',
  )
} finally {
  await browser.close()
}
