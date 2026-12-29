import * as T from 'three'
import { exchange } from './map'
import type { ExchangeAssets } from './models'

export type Surfaces = Awaited<
  ReturnType<typeof import('./models').models>
>['floor']

// The same stencil crosses the recesses and raised flutes of each container.
// Four rows share a single sampler, including the stencilled weight limits.
function freightInk() {
  const sheet = document.createElement('canvas')
  sheet.width = 1024
  sheet.height = 2048
  const c = sheet.getContext('2d')!
  for (const [i, name] of ['NORTHLINE', 'SABLE', 'RELAY', 'ORBITAL'].entries()) {
    c.save()
    c.translate(0, i * 512)
    c.fillStyle = 'white'
    c.font = '900 italic 96px sans-serif'
    c.fillText(name, 466, 268, 398)
    c.font = 'bold 22px monospace'
    c.fillText(['EXCHANGE GROUP', 'INTERMODAL', 'RAIL SYSTEMS', 'TRANSIT'][i], 473, 309)
    c.fillRect(470, 155, 385, 6)
    for(let k = 0; k < 3; k++) {
      c.beginPath()
      const x = 366 + k*32
      c.moveTo(x, 268)
      c.lineTo(x+35, 192)
      c.lineTo(x+60, 192)
      c.lineTo(x+25, 268)
      c.fill()
    }
    c.font = 'bold 17px monospace'
    c.fillText('MAX. GROSS    28 200 KG', 145, 160)
    c.fillText('TARE          02 350 KG', 145, 182)
    for (const x of [143, 743]) {
      c.fillRect(x,82,115,9)
      c.fillRect(x,96,115,3)
    }
    c.restore()
  }
  const texture = new T.CanvasTexture(sheet)
  texture.anisotropy = 4
  return texture
}

// Scaled instances share world-space grain. Build the tangent frame from the
// projected coordinates so the direction of dents stays put while turning.
export function cladding(
  surface: ExchangeAssets['cargo'],
  kind: 'precast' | 'paint' | 'frame',
) {
  const { map, normalMap, arm } = surface
  const mat = new T.MeshStandardMaterial({
    map, normalMap, roughnessMap: arm,

  })
  mat.defines = { ...mat.defines, [kind.toUpperCase()]: 1 }
  const ink = kind === 'paint' ? freightInk() : null
  mat.onBeforeCompile = (shader) => {
    if (ink) shader.uniforms.freightInk = {value:ink}
    shader.vertexShader =
      (ink ? 'attribute vec4 crate; varying vec2 inkUv;\n' : '') +
      'varying vec3 world, axis; varying vec2 edgeUV;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
    #include <project_vertex>
    world = (modelMatrix * instanceMatrix * vec4(transformed,1.)).xyz;
    axis = inverseTransformDirection(transformedNormal,viewMatrix);
    edgeUV = uv;
    #ifdef PAINT
      inkUv = vec2(.5+sign(axis.z)*(world.x-crate.x)*crate.y,
        (3.-crate.w+clamp(world.y*crate.z,.01,.99))*.25);
    #endif`,
      )
    shader.fragmentShader =
      (ink ? 'uniform sampler2D freightInk; varying vec2 inkUv;\n' : '') +
      'varying vec3 world, axis; varying vec2 edgeUV;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
    vec3 a = abs(axis);
    vec2 plane = a.y > max(a.x,a.z) ? world.xz : vec2(a.x > a.z ? world.z : world.x, world.y);
    #ifdef PRECAST
      vec2 plate = plane / 4.;
    #else
      vec2 plate = plane / 2.65;
    #endif
    vec3 albedo = texture2D(map,plate).rgb;
    vec3 packedSurface = texture2D(roughnessMap,plate).rgb;
    float edge = max(abs(edgeUV.x-.5),abs(edgeUV.y-.5));
    float scuff = smoothstep(.481,.5,edge);
    float dirt = 1.-smoothstep(.0,.64,world.y);
    float rust = smoothstep(.085,.22, albedo.r-albedo.b);
    `,
        )
        .replace(
          '#include <color_fragment>',
          `
    #include <color_fragment>
    #ifdef PRECAST
      diffuseColor.rgb *= albedo * vec3(1.42,1.51,1.65);
    #else
      float streak = texture2D(map,plate*vec2(2.7,.19)).g;
      float wear = clamp((albedo.g * 5.4 + .24)*(.8+streak*1.6),.22,1.8);
      diffuseColor.rgb *= wear;
      #ifdef PAINT
        diffuseColor.rgb = mix(diffuseColor.rgb, albedo * vec3(.89,.58,.37),rust*.71);
        float print = texture2D(freightInk,inkUv).a * smoothstep(.3,.9,a.z);
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.66,.64,.51),print*(.91-.78*rust)*smoothstep(.026,.12,albedo.g));
        diffuseColor.rgb *= .62+.38*smoothstep(.0,.98,a.z);
      #endif
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.32,.30,.28),scuff*min(.62,albedo.g*2.1));
    #endif
    diffuseColor.rgb *= 1.-dirt*.46;`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
    #ifdef PRECAST
      float roughnessFactor = .42+.53*packedSurface.g;
    #else
      float roughnessFactor = clamp(.13+.55*packedSurface.g+.11*dirt-.13*scuff,.26,.92);
    #endif`,
        )
        .replace(
          '#include <metalnessmap_fragment>',
          `
    #ifdef PRECAST
      float metalnessFactor = 0.;
    #elif defined(PAINT)
      float metalnessFactor = (.05+.41*scuff)*(1.-rust);
    #else
      float metalnessFactor = .32+.34*packedSurface.b+.14*scuff;
    #endif`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
    vec3 n = texture2D(normalMap,plate).xyz*2.-1.;
    n.xy *= .83;
    normal = normalize(getTangentFrame(-vViewPosition, normal, plate) * n);`,
        )
        .replace(
          '#include <aomap_fragment>',
          `
    reflectedLight.indirectDiffuse *= mix(.35,1.,packedSurface.r);
    reflectedLight.indirectSpecular *= packedSurface.r;`,
        )
        .replace(
          '#include <opaque_fragment>',
          `
    vec2 hall=abs(world.xz)-vec2(7.,12.);
    float onHall=1.-smoothstep(.05,.28,max(abs(hall.x)-2.5,abs(hall.y)-4.));
    vec3 strip=world.z<0.?vec3(1.,.08,.045):vec3(.13,.61,.86);
    float spill=exp(-abs(world.y-2.48)*6.8)*onHall;
    outgoingLight+=strip*spill*(.085+.48*diffuseColor.rgb);
    #include <opaque_fragment>`,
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
  c.fillStyle = '#898785'
  c.fillRect(-16, -30, 32, 60)
  for (const x of [-10,-8,-6,4,6,8])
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
    // Faded wheel paths on the approach and coarse, diagonal no-parking paint.
    for (const x of [-13,-1.6,1.6,13]) {
      for (const side of [-1,1]) {
        const u = x+side*.91
        const rut = c.createLinearGradient(u-.24,0,u+.24,0)
        rut.addColorStop(0,'#17161800')
        rut.addColorStop(.51,'#1716184d')
        rut.addColorStop(1,'#17161800')
        c.fillStyle=rut
        c.fillRect(u-.24,0,.48,30)
      }
    }
    c.fillStyle='#e7b458'
    for (const x of [-9.85,4.5]) {
      for (const z of [6.4,16.5]) {
        c.fillRect(x,z,4.85,.072)
        c.save()
        c.transform(1,0,.42,1,x,z)
        for(let j=0;j<9;j++) c.fillRect(j*.56,0,.17,1.05)
        c.restore()
      }
    }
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

export function rainDeck(scene: T.Scene, floor: Surfaces, { asphalt }: ExchangeAssets) {
  const target = new T.WebGLRenderTarget(512, 320, {
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  })
  const camera = new T.PerspectiveCamera(),
    mirror = new T.Matrix4(),
    reflect = { value: 0 }
  asphalt.normalMap.repeat.set(8,15)
  const material = new T.MeshStandardMaterial({
    map: markings(),
    normalMap: asphalt.normalMap,
    roughnessMap: asphalt.arm,
    metalness: 0,
  })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      mirror: { value: mirror },
      reflection: { value: target.texture },
      reflectDeck: reflect,
      stone: { value: floor.diffuse },
      slabNormal: { value: floor.normalMap },
      asphalt: { value: asphalt.map },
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
      'uniform sampler2D stone,asphalt,reflection,slabNormal;uniform float reflectDeck;varying vec4 projected;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
     #include <map_fragment>
     vec2 tile=vNormalMapUv;
     float street=abs(vMapUv.x-.5)*32.;
     float road=1.-smoothstep(3.72,3.81,street)+smoothstep(10.5,10.6,street);
     vec3 chips=texture2D(asphalt,tile).rgb;
     vec3 slab=texture2D(stone,tile).rgb;
     vec3 surface=texture2D(roughnessMap,tile).rgb;
     // Puddles grow in broad depressions, independently of the aggregate.
     float height=texture2D(stone,tile*.36).r+.32*texture2D(stone,tile.yx*.93).g;
     float pool=(1.-smoothstep(.176,.247,height))*(.84+.16*surface.r);
     float paint=smoothstep(.26,.47,diffuseColor.r);
     float abrasion=(1.-smoothstep(.045,.155,chips.g))*.66;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19),paint*abrasion);
     vec3 grain=mix(slab*3.7+vec3(.13),chips*4.65+vec3(.055),road);
     diffuseColor.rgb*=clamp(grain,.12,1.62)*(1.-pool*.46);
     diffuseColor.rgb*=.78+.22*clamp(height*4.,0.,1.);`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
     float roughnessFactor=mix(.27+surface.g*.56-.12*paint,.145,pool);`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
     vec3 pebble = mix(texture2D(slabNormal,tile).xyz,texture2D(normalMap,tile).xyz,road)*2.-1.;
     pebble.xy*=mix(.29,.48,road)*(1.-.91*pool);
     normal = normalize(tbn * pebble);`,
        )
        .replace(
          '#include <aomap_fragment>',
          `
     reflectedLight.indirectDiffuse *= mix(.55,1.,surface.r);`,
        )
        .replace(
          '#include <opaque_fragment>',
          `
     if(reflectDeck>.5){
       vec2 uv=projected.xy/projected.w*.5+.5;
       uv+=pebble.xy*.062;
       vec3 reflected=textureLod(reflection,clamp(uv,.002,.998),mix(3.45,.37,pool)).rgb;
       float grazing=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
     outgoingLight=mix(outgoingLight,reflected,(.065+.70*pool)*(.4+.6*grazing));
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
