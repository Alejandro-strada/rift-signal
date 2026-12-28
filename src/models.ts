import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import {
  WebGLRenderer,
  EquirectangularReflectionMapping,
  SRGBColorSpace,
  RepeatWrapping,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'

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
  const [station, environment, floor, sentry, carbine, sight] =
    await Promise.all([
      loader.loadAsync('./models/station.glb'),
      new HDRLoader().loadAsync('./textures/sunset.hdr'),
      concrete(gl),
      loader.loadAsync('./models/sentry.glb'),
      loader.loadAsync('./models/vx24.glb'),
      loader.loadAsync('./models/holo.glb'),
    ])
  environment.mapping = EquirectangularReflectionMapping
  return {
    carbine: carbine.scene,
    sight: sight.scene,
    station: station.scene,
    sentry,
    environment,
    floor,
  }
}
