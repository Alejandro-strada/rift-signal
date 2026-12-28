import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import {
  DataTexture,
  WebGLRenderer,
  EquirectangularReflectionMapping,
  SRGBColorSpace,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  RepeatWrapping,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'

/** Shared linear albedo and height detail. UVs span one tile per twelve centimetres. */
function finishTile(woven: boolean) {
  const size = 256
  const data = new Uint8Array(size * size * 4)
  let seed = 183
  const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const index = (y * size + x) * 4
      const fiber = woven && ((x + y) % 5 < 2 || (x - y + size) % 6 < 2)
      const shade = (fiber ? 105 : 208) + random() * 45
      data.fill(shade, index, index + 3)
      data[index + 3] = 255
    }
  }
  if (!woven) {
    for (let i = 0; i < 310; i++) {
      const x = random() * size
      const y = random() * size
      const slope = random() * 2 - 1
      const width = 1 + random() ** 6 * 27
      for (let j = 0; j < width; j++) {
        const k =
          ((Math.floor(y + slope * j) & 255) * size +
            (Math.floor(x + j) & 255)) *
          4
        data.fill(65 + random() * 147, k, k + 3)
      }
    }
  }
  const tile = new DataTexture(data, size, size)
  tile.magFilter = LinearFilter
  tile.minFilter = LinearMipmapLinearFilter
  tile.generateMipmaps = true
  tile.wrapS = tile.wrapT = RepeatWrapping
  tile.needsUpdate = true
  return tile
}

async function concrete(gl: WebGLRenderer) {
  const loader = new KTX2Loader().detectSupport(gl)
  try {
    const [
      diffuse,
      normalMap,
      arm,
      steel,
      steelNormal,
      steelArm,
      sky,
      rock,
      rockNormal,
    ] = await Promise.all(
      [
        'diff',
        'nor_gl',
        'arm',
        'yard-diff',
        'yard-nor_gl',
        'yard-arm',
        'yard-sky',
        'rock-diff',
        'rock-nor_gl',
      ].map((key) => loader.loadAsync('./textures/' + key + '.ktx2')),
    )
    for (const texture of [
      diffuse,
      normalMap,
      arm,
      steel,
      steelNormal,
      steelArm,
      sky,
      rock,
      rockNormal,
    ]) {
      texture.wrapS = texture.wrapT = RepeatWrapping
      texture.repeat.set(8, 15)
    }
    rock.repeat.set(1, 1)
    rockNormal.repeat.set(1, 1)
    diffuse.colorSpace = SRGBColorSpace
    rock.colorSpace = steel.colorSpace = sky.colorSpace = SRGBColorSpace
    return {
      diffuse,
      normalMap,
      arm,
      steel,
      steelNormal,
      steelArm,
      sky,
      rock,
      rockNormal,
    }
  } finally {
    loader.dispose()
  }
}
export async function models(gl: WebGLRenderer) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const [weapon, station, patrol, environment, floor, sentry, carbine, sight] =
    await Promise.all([
      loader.loadAsync('./models/pulse.glb'),
      loader.loadAsync('./models/station.glb'),
      loader.loadAsync('./models/patrol.glb'),
      new HDRLoader().loadAsync('./textures/sunset.hdr'),
      concrete(gl),
      loader.loadAsync('./models/sentry.glb'),
      loader.loadAsync('./models/vx24.glb'),
      loader.loadAsync('./models/holo.glb'),
    ])
  environment.mapping = EquirectangularReflectionMapping
  const paint = finishTile(false)
  const fabric = finishTile(true)
  weapon.scene.traverse((child) => {
    if (!(child instanceof Mesh) || child.material.emissive.getHex()) return
    const material = child.material
    const woven =
      material.name === 'Ballistic weave' || material.name === 'Wrist binding'
    material.map = material.bumpMap = woven ? fabric : paint
    material.bumpScale = woven ? 0.0004 : 0.00015
  })
  return {
    gun: weapon.scene,
    carbine: carbine.scene,
    sight: sight.scene,
    station: station.scene,
    rig: patrol.scene,
    sentry,
    environment,
    floor,
  }
}
