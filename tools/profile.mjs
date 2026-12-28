import { chromium } from '@playwright/test'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
  })
  await page.goto(process.env.URL || 'http://localhost:4173/')
  for (const preset of [3, 0, 1, 2, 4]) {
    await page.click('#settings')
    await page.locator('select').first().selectOption('0')
    await page.locator('select').nth(1).selectOption(String(preset))
    await page.click('dialog button')
    await page.click(process.env.ASSAULT ? '#slice' : '#start')
    await page.waitForTimeout(1500)
    const result = await page.evaluate(async () => {
      const c = document.querySelector('canvas'),
        gl = c.getContext('webgl2')
      const ext = gl.getExtension('WEBGL_debug_renderer_info')
      const frames = []
      let start = performance.now(),
        last = start
      while (last - start < 6000) {
        const time = await new Promise(requestAnimationFrame)
        if (time > last) frames.push(time - last)
        last = time
      }
      frames.sort((a, b) => a - b)
      return {
        gpu: ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
        fps: (1000 * frames.length) / (last - start),
        p95: frames[Math.floor(0.95 * frames.length)],
        buffer: [c.width, c.height],
        heap: performance.memory?.usedJSHeapSize,
      }
    })
    console.log(preset, result)
    if (
      process.env.FPS_GATE &&
      (result.fps < Number(process.env.FPS_GATE) || result.p95 > 33.4)
    ) {
      console.error('Frame budget missed on preset', preset)
      process.exitCode = 1
    }
    await page.keyboard.press('p')
    await page.getByText('Main menu', { exact: true }).click()
  }
} finally {
  await browser.close()
}
