// Compare low-frequency structure across equivalent captures. Leaves pixel-level review to the visual audit.
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage()
  const references = {
    previous: 'spawn',
    overhaul: 'overhaul-spawn',
    infantry: 'infantry-spawn',
  }
  const reference = process.env.REFERENCE || 'infantry'
  assert.ok(Object.hasOwn(references, reference), 'Unknown spawn reference')
  for (const label of ['home', 'spawn']) {
    const sources = [
      `tests/reference/${label === 'spawn' ? references[reference] : label}.webp`,
      'test-results/chrome-' + label + '.png',
    ].map(
      (f) =>
        'data:image/' +
        f.split('.').at(-1) +
        ';base64,' +
        readFileSync(f).toString('base64'),
    )
    const score = await p.evaluate(async (urls) => {
      const ctx = document.createElement('canvas').getContext('2d')
      ctx.canvas.width = 96
      ctx.canvas.height = 60
      ctx.imageSmoothingQuality = 'high'
      const [a, b] = await Promise.all(
        urls.map(async (url) => {
          const img = new Image()
          img.src = url
          await img.decode()
          ctx.drawImage(img, 0, 0, 96, 60)
          return ctx.getImageData(0, 0, 96, 60).data
        }),
      )
      let total = 0
      for (let i = 0; i < a.length; i++) total += Math.abs(a[i] - b[i])
      return total / (a.length * 0.75)
    }, sources)
    console.log(label, 'mean RGB difference', score)
    assert.ok(score < 10, label + ' diverges from the approved composition')
  }
} finally {
  await browser.close()
}
