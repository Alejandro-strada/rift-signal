// Convert the 4K Radiance panorama to a compact log-encoded display texture.
// The 1K .hdr remains the linear source for specular and diffuse lighting.
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { FloatType } from 'three'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const bytes = readFileSync(process.argv[2])
const { width, height, data } = new HDRLoader().setDataType(FloatType).parse(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
)
const rgb = Buffer.alloc(width * height * 3)
for (let i = 0; i < width * height; i++) {
  for (let k = 0; k < 3; k++) {
    const sample = Math.log2(1 + 4 * data[i * 4 + k]) / 7
    rgb[i * 3 + k] = Math.min(255, Math.round(sample * 255))
  }
}
const ppm = Buffer.concat([Buffer.from(`P6\n${width} ${height}\n255\n`), rgb])
execFileSync('cwebp', [
  '-quiet', '-q', '93', '-m', '5', '-o',
  'public/textures/exchange/sky.webp', '--', '-',
], { input: ppm })
