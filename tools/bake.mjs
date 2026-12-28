// With Vite running, pass its local URL as the first argument.
import { chromium } from '@playwright/test'
import { writeFileSync } from 'node:fs'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  await page.route('**/bake.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<title>Bake</title>' }),
  )
  await page.goto(new URL('/bake.html', process.argv[2]).href)
  for (const name of process.argv.includes('--station')
    ? ['station']
    : process.argv.includes('--patrol')
      ? ['patrol']
      : ['station', 'patrol']) {
    const data = await page.evaluate(async (name) => {
      const { blocks } = await import('/src/map.ts')
      const { GLTFExporter } =
        await import('/node_modules/three/examples/jsm/exporters/GLTFExporter.js')
      const model = (await import('/tools/' + name + '.ts'))[name](blocks)
      const buffer = await new GLTFExporter().parseAsync(model, {
        binary: true,
      })
      return await new Promise((resolve) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result.split(',')[1])
        reader.readAsDataURL(new Blob([buffer]))
      })
    }, name)
    writeFileSync('public/models/' + name + '.glb', Buffer.from(data, 'base64'))
  }
} finally {
  await browser.close()
}
