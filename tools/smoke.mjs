import { chromium, webkit, firefox } from '@playwright/test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const dir = 'test-results'
mkdirSync(dir, { recursive: true })
const name = process.argv[2] || 'chromium',
  mobile = name === 'touch'
const env = { ...process.env }
if (name === 'firefox' && process.platform === 'darwin') {
  env.HOME = env.CFFIXED_USER_HOME = mkdtempSync(join(tmpdir(), 'rift-'))
  mkdirSync(join(env.HOME, 'Library/Application Support/Firefox/Profiles'), {
    recursive: true,
  })
}
const browser = await {
  chromium,
  webkit,
  firefox,
  chrome: chromium,
  touch: webkit,
}[name].launch({ env, channel: name === 'chrome' ? 'chrome' : undefined })
try {
  const p = await browser.newPage({
    viewport: mobile
      ? { width: 844, height: 390 }
      : { width: 1440, height: 900 },
    hasTouch: mobile,
    isMobile: mobile,
  })
  const errors = []
  p.setDefaultTimeout(12000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  const snap = (label) =>
    p.screenshot({ path: dir + '/' + name + '-' + label + '.png' })
  await p.goto(process.env.URL || 'http://localhost:4173/')
  await p.waitForFunction(
    () =>
      !document.querySelector('#start').disabled ||
      document.querySelector('dialog').open,
  )
  await p.evaluate(() => document.fonts.ready)
  await snap('home')
  assert.equal(
    await p.locator('dialog').isVisible(),
    false,
    await p.locator('dialog').textContent(),
  )
  await p.click('#controls')
  await p.click('dialog button')
  await p.click('#settings')
  await p.locator('select').nth(1).selectOption('3')
  await p.locator('input').first().fill('25')
  await p.click('dialog button')
  await p.reload()
  await p.click('#settings')
  assert.equal(await p.locator('select').nth(1).inputValue(), '3')
  assert.equal(await p.locator('input').first().inputValue(), '25')
  await p.click('dialog button')
  await p.click('#start')
  await p.waitForSelector('#objective:not(:empty)')
  await snap('spawn')
  const before = await p.locator('#goal').textContent()
  if (mobile) {
    await p.tap('[data-action=jump]')
    await p.tap('#pause')
  } else {
    await p.keyboard.down('w')
    await p.waitForTimeout(700)
    await p.keyboard.up('w')
    assert.notEqual(before, await p.locator('#goal').textContent())
    await p.mouse.move(720, 450)
    await p.mouse.down({ button: 'right' })
    await p.mouse.down()
    await p.waitForTimeout(320)
    await p.mouse.up()
    await p.mouse.up({ button: 'right' })
    assert.ok(!(await p.locator('#ammo').textContent()).includes('24 / 24'))
    await p.keyboard.press('Escape')
  }
  await p.waitForSelector('dialog[open]')
  await snap('pause')
  for (const value of ['1', '2', '4', '0']) {
    await p.getByText('Settings', { exact: true }).last().click()
    await p.locator('select').nth(1).selectOption(value)
    await p.click('dialog button')
    await p.click('dialog .primary')
    await p.waitForTimeout(350)
    if (mobile) await p.tap('#pause')
    else await p.keyboard.press('p')
  }
  await p.getByText('Restart', { exact: true }).click()
  await p.waitForSelector('#hud')
  assert.deepEqual(errors, [])
  console.log(name, browser.version(), 'pass')
} finally {
  await browser.close()
}
