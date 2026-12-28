import * as T from 'three'
import { exchange } from './map'

export type Surfaces = Awaited<
  ReturnType<typeof import('./models').models>
>['floor']

// World coordinates keep wear and rain streaks at the same scale on every panel.
export function enamel(floor: Surfaces) {
  const mat = new T.MeshStandardMaterial({ metalness: 0.37, roughness: 0.46 })
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      steel: { value: floor.steel },
      arm: { value: floor.steelArm },
      dents: { value: floor.steelNormal },
    })
    shader.vertexShader =
      'varying vec3 world,axis; varying vec2 edgeUV;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
    #include <project_vertex>
    world=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
    axis=abs(inverseTransformDirection(transformedNormal,viewMatrix));
    edgeUV=uv;`,
      )
    shader.fragmentShader =
      'varying vec3 world,axis; varying vec2 edgeUV; uniform sampler2D steel,arm,dents;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
    #include <color_fragment>
    vec2 plate=(axis.y>.65?world.xz:vec2(axis.x>.65?world.z:world.x,-world.y))*.32;
    vec3 wear=texture2D(steel,plate).rgb;
    float drip=texture2D(steel,plate*vec2(3.,.24)).r;
    float rim=smoothstep(.475,.499,max(abs(edgeUV.x-.5),abs(edgeUV.y-.5)));
    float dirt=1.-smoothstep(.0,.72,world.y);
    diffuseColor.rgb*=clamp(wear*4.2+.48,.42,1.65)*(.8+min(.45,drip*2.));
    diffuseColor.rgb*=1.-dirt*.57;
    diffuseColor.rgb+=rim*min(.11,wear.r*.72);`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
    #include <roughnessmap_fragment>
    roughnessFactor=.17+.52*texture2D(arm,plate).g+.14*dirt;`,
        )
        .replace(
          '#include <opaque_fragment>',
          `
    // Bake the linear falloff of eave lights into adjacent metal, including shutters.
    vec2 hall=abs(world.xz)-vec2(7.,12.);
    float onHall=1.-smoothstep(.05,.28,max(abs(hall.x)-2.5,abs(hall.y)-4.));
    vec3 strip=world.z<0.?vec3(1.,.035,.09):vec3(.015,.74,1.);
    float spill=exp(-abs(world.y-2.48)*5.2)*onHall;
    outgoingLight+=strip*spill*(.22+.37*diffuseColor.rgb);
    #include <opaque_fragment>`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
    #include <normal_fragment_maps>
    normal=normalize(normal+vec3((texture2D(dents,plate).xy-.5)*.58,0.));`,
        )
  }
  return mat
}

function markings() {
  const canvas = document.createElement('canvas')
  const resolution = matchMedia('(pointer:coarse)').matches ? 32 : 64
  canvas.width = 32 * resolution
  canvas.height = 60 * resolution
  const c = canvas.getContext('2d')!
  c.translate(canvas.width / 2, canvas.height / 2)
  c.scale(resolution, resolution)
  c.fillStyle = '#737983'
  c.fillRect(-16, -30, 32, 60)
  for (let x = -16; x < 16; x += 2)
    for (let z = -30; z < 30; z += 3) {
      c.fillStyle = '#242931'
      c.fillRect(x, z, 2, 0.022)
      c.fillRect(x, z, 0.019, 3)
      c.fillStyle = '#a5aab4'
      c.fillRect(x, z + 0.023, 2, 0.012)
      c.fillStyle = '#363a41'
      for (const dx of [0.09, 1.91])
        for (const dz of [0.09, 2.91]) c.fillRect(x + dx, z + dz, 0.032, 0.032)
    }
  for (const sign of [-1, 1]) {
    c.save()
    if (sign < 0) c.rotate(Math.PI)
    for (const x of [-10.45, -3.87, 3.87, 10.45]) {
      c.fillStyle = '#292c34'
      c.fillRect(x - 0.15, 0, 0.3, 30)
      c.fillStyle = '#59606a'
      for (let z = 0; z < 30; z += 0.085) c.fillRect(x - 0.104, z, 0.208, 0.034)
      c.fillStyle = '#edc272'
      c.fillRect(x + 0.21, 0, 0.064, 30)
      for (let z = 0; z < 30; z += 0.75) c.fillRect(x + 0.33, z, 0.04, 0.45)
    }
    c.fillStyle = '#dadcd3'
    for (let i = -4; i <= 4; i++) c.fillRect(i * 0.75, 5, 0.42, 1.55)
    for (const z of [23, 13]) {
      c.fillRect(-2.76, z, 0.28, 1.08)
      c.beginPath()
      c.moveTo(-3.14, z + 0.08)
      c.lineTo(-2.62, z - 0.82)
      c.lineTo(-2.1, z + 0.08)
      c.fill()
      c.font = 'bold .53px sans-serif'
      c.fillText('PX  /  07', -2.1, z + 0.85)
    }
    // Embedded lane studs and the reflective perimeter of the loading apron.
    for (const x of [-15.35, 15.35]) {
      c.fillStyle = '#ebac40'
      c.fillRect(x, 0, 0.065, 30)
      for (let i = 0; i < 30; i += 0.5) {
        c.fillStyle = '#d59839'
        c.fillRect(x + 0.08, i, 0.16, 0.23)
      }
    }
    c.restore()
  }
  for (const { x, z, w, d } of exchange) {
    c.shadowColor = '#080b12'
    c.shadowBlur = resolution * 0.7
    c.fillStyle = '#101319'
    c.fillRect(x - w / 2, z - d / 2, w, d)
    c.shadowBlur = resolution * 0.19
    c.fillRect(x - w / 2, z - d / 2, w, d)
    c.shadowBlur = 0
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return map
}

export function rainDeck(scene: T.Scene, floor: Surfaces) {
  const target = new T.WebGLRenderTarget(512, 320, {
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  })
  const camera = new T.PerspectiveCamera(),
    mirror = new T.Matrix4(),
    reflect = { value: 0 }
  const material = new T.MeshStandardMaterial({
    map: markings(),
    normalMap: floor.normalMap,
    normalScale: new T.Vector2(0.42, 0.42),
    roughnessMap: floor.arm,
    metalness: 0.12,
  })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      mirror: { value: mirror },
      reflection: { value: target.texture },
      reflectDeck: reflect,
      stone: { value: floor.diffuse },
    })
    shader.vertexShader =
      'uniform mat4 mirror;varying vec4 projected;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
    #include <project_vertex>
    projected=mirror*modelMatrix*vec4(transformed,1.);`,
      )
    shader.fragmentShader =
      'uniform sampler2D stone,reflection;uniform float reflectDeck;varying vec4 projected;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
     #include <map_fragment>
     vec2 tile=vNormalMapUv;
     vec3 grain=texture2D(stone,tile).rgb;
     float wetness=texture2D(stone,tile*.52).r+.45*texture2D(stone,tile*1.85).g;
     float pool=1.-smoothstep(.175,.275,wetness);
     diffuseColor.rgb*=clamp(grain*4.,.23,1.8)*(1.-pool*.51);`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
     #include <roughnessmap_fragment>
     roughnessFactor=mix(.56,.17,pool);`,
        )
        .replace(
          '#include <opaque_fragment>',
          `
     if(reflectDeck>.5){
       vec2 uv=projected.xy/projected.w*.5+.5;
       vec2 ripple=texture2D(normalMap,tile).xy-.5;
       uv+=ripple*mix(.13,.022,pool);
       vec3 reflected=textureLod(reflection,clamp(uv,.002,.998),mix(3.3,.65,pool)).rgb;
       float grazing=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),2.);
       outgoingLight=mix(outgoingLight,reflected,(.11+.51*pool)*(.42+grazing));
     }
     #include <opaque_fragment>`,
        )
  }
  const deck = new T.Mesh(new T.PlaneGeometry(32, 60), material)
  deck.rotation.x = -Math.PI / 2
  deck.receiveShadow = true
  scene.add(deck)
  return (gl: T.WebGLRenderer, cam: T.PerspectiveCamera, q: number) => {
    reflect.value = q >= 2 ? 1 : 0
    if (reflect.value) {
      const width = q === 3 ? 832 : 512
      target.setSize(width, Math.round(width / cam.aspect))
      camera.copy(cam)
      camera.position.y *= -1
      camera.rotation.x *= -1
      camera.rotation.z *= -1
      camera.updateMatrixWorld()
      mirror.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      )
      deck.visible = false
      gl.setRenderTarget(target)
      gl.clear()
      gl.render(scene, camera)
      gl.setRenderTarget(null)
      deck.visible = true
      gl.shadowMap.autoUpdate = false
    }
    gl.clear()
    gl.render(scene, cam)
    gl.shadowMap.autoUpdate = true
  }
}
