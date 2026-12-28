import { courtyard } from './courtyard'
import * as T from 'three'
import { goals } from './map'

type Assets = Awaited<ReturnType<typeof import('./models').models>>
type Block = { x: number; z: number; w: number; d: number; h: number }
const { sin, cos, PI } = Math
// Detail seeds are deliberately separate from the layout stream. Art changes
// must never move cover, terrain, signs or other deterministic geometry.
function seeded(seed: number) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
function canvas(w: number, h = w) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')!
}
function albedo(ctx: CanvasRenderingContext2D) {
  const map = new T.CanvasTexture(ctx.canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}

// Wind-scoured surfaces. A shared height field drives both grain and packed AO / roughness.
function patina(random: () => number, size = 512) {
  const height = new Float32Array(size * size)
  const wrap = (i: number) => (i + size) % size
  for (let scale = 2; scale <= size; scale *= 2) {
    const grid = Float32Array.from(
      { length: scale * scale },
      () => random() - 0.5,
    )
    for (let y = 0, k = 0; y < size; y++) {
      const v = (y * scale) / size,
        j = Math.floor(v),
        t = v - j
      for (let x = 0; x < size; x++, k++) {
        const u = (x * scale) / size,
          i = Math.floor(u),
          s = u - i
        const a = j * scale,
          b = ((j + 1) % scale) * scale,
          n = (i + 1) % scale
        height[k] +=
          ((grid[a + i] * (1 - s) + grid[a + n] * s) * (1 - t) +
            (grid[b + i] * (1 - s) + grid[b + n] * s) * t) *
          (scale === size ? 1.6 : 1)
      }
    }
  }
  const paint = canvas(size),
    normal = canvas(size),
    orm = canvas(size)
  const p = paint.createImageData(size, size),
    n = normal.createImageData(size, size),
    o = orm.createImageData(size, size)
  for (let i = 0; i < height.length; i++) {
    const x = i % size,
      y = i - x,
      f = height[i]
    const c = 224 + f * 28
    p.data.set([c, c, c, 255], i * 4)
    n.data.set(
      [
        128 + (f - height[y + wrap(x + 1)]) * 38,
        128 + (f - height[(i + size) % height.length]) * 38,
        245,
        255,
      ],
      i * 4,
    )
    o.data.set([242 + f * 24, 216 + f * 38, 0, 255], i * 4)
  }
  paint.putImageData(p, 0, 0)
  normal.putImageData(n, 0, 0)
  orm.putImageData(o, 0, 0)
  const map = albedo(paint),
    normalMap = new T.CanvasTexture(normal.canvas),
    aoMap = new T.CanvasTexture(orm.canvas)
  for (const m of [map, normalMap, aoMap]) m.wrapS = m.wrapT = T.RepeatWrapping
  return { map, normalMap, aoMap, roughnessMap: aoMap }
}

// Windblown dust collects along panel bases; streaks and abrasion lift exposed
// edges. The atlas is sampled by all cladding boxes, with one instanced draw.
function claddingMap(grain: ReturnType<typeof patina>) {
  const ctx = canvas(512),
    random = seeded(0x442a11)
  ctx.drawImage(grain.map.image, 0, 0, 512, 512)
  const wear = ctx.createLinearGradient(0, 0, 0, 512)
  wear.addColorStop(0, 'rgba(255,250,235,.18)')
  wear.addColorStop(0.13, 'rgba(30,40,43,.13)')
  wear.addColorStop(0.43, 'rgba(26,31,34,0)')
  wear.addColorStop(0.7, 'rgba(95,84,64,.06)')
  wear.addColorStop(1, 'rgba(87,66,43,.37)')
  ctx.fillStyle = wear
  ctx.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 95; i++) {
    const x = random() * 512,
      y = random() * 512,
      width = 0.5 + random() * 7,
      length = 5 + random() ** 2 * 135
    const runoff = ctx.createLinearGradient(0, y, 0, y + length)
    runoff.addColorStop(0, 'rgba(49,49,39,.22)')
    runoff.addColorStop(1, 'rgba(49,49,39,0)')
    ctx.fillStyle = runoff
    ctx.fillRect(x, y, width, length)
  }
  for (let i = 0; i < 260; i++) {
    const x = random() * 512,
      y = random() < 0.62 ? 435 + random() * 77 : random() * 512
    const width = 0.6 + random() ** 3 * 14,
      height = 0.6 + random() ** 3 * 6
    ctx.fillStyle = 'rgba(38,37,35,.25)'
    ctx.fillRect(x, y, width, height)
    ctx.fillStyle = 'rgba(255,243,208,.21)'
    ctx.fillRect(x, y + height, width, 0.75)
  }
  return albedo(ctx)
}

function ground(
  blocks: Block[],
  grain: ReturnType<typeof patina>,
  floor: Assets['floor'],
  slab: T.BufferGeometry,
  random: () => number,
) {
  const ctx = canvas(1024, 1920)
  ctx.scale(32, 32)
  ctx.translate(16, 30)
  ctx.fillStyle = '#778088'
  ctx.fillRect(-16, -30, 32, 60)
  ctx.globalCompositeOperation = 'multiply'
  for (const scale of [32, 16, 4]) {
    ctx.globalAlpha = 0.4
    for (let z = -30; z < 30; z += scale)
      for (let x = -16; x < 16; x += scale)
        ctx.drawImage(grain.map.image, x, z, scale, scale)
  }
  ctx.globalCompositeOperation = 'source-over'
  // Expansion joints and paired drainage slots in the concrete apron.
  for (let x = -16; x < 16; x += 2)
    for (let z = -30; z < 30; z += 3) {
      ctx.globalAlpha = 0.32
      ctx.fillStyle = '#10171f'
      ctx.fillRect(x, z, 0.023, 3)
      ctx.fillRect(x, z, 2, 0.026)
      ctx.fillStyle = '#ebf6ff'
      ctx.globalAlpha = 0.16
      ctx.fillRect(x + 0.025, z, 0.017, 3)
      ctx.fillRect(x, z + 0.029, 2, 0.017)
      if (x === -4 || x === 2) {
        ctx.fillStyle = '#17232e'
        ctx.globalAlpha = 0.68
        for (let i = 0; i < 14; i++)
          ctx.fillRect(
            x + (x < 0 ? 1.05 : 0.55),
            z + 0.2 + i * 0.08,
            0.4,
            0.046,
          )
      }
    }
  // Yellow and charcoal stripes mark loading thresholds. Dust and scratches
  // are applied afterwards so the stencil wears with the surrounding slab.
  for (const z of [17.5, 9.5, -4, -13.5, -23]) {
    ctx.save()
    ctx.translate(0, z)
    ctx.transform(1, 0, -0.48, 1, 0, 0)
    ctx.globalAlpha = 0.78
    for (let i = -9; i < 9; i++) {
      ctx.fillStyle = i % 2 ? '#edb53d' : '#161d21'
      ctx.fillRect(i * 0.28, 0, 0.28, 0.32)
    }
    ctx.restore()
  }
  // Baked wash and tracked-in dust: add no geometry, textures or per-frame work.
  const detail = seeded(0x7294a3)
  for (let i = 0; i < 88; i++) {
    const x = detail() * 32 - 16,
      z = detail() * 60 - 30
    const radius = 0.7 + detail() ** 2 * 4.2
    const wash = ctx.createRadialGradient(x, z, 0, x, z, radius)
    wash.addColorStop(
      0,
      i % 3 === 0 ? 'rgba(244,229,186,.27)' : 'rgba(91,65,43,.21)',
    )
    wash.addColorStop(1, 'rgba(103,79,54,0)')
    ctx.globalAlpha = 1
    ctx.fillStyle = wash
    ctx.fillRect(x - radius, z - radius, radius * 2, radius * 2)
  }
  // Worn utility corridor with an original, restrained chevron stencil.
  ctx.globalAlpha = 0.27
  ctx.strokeStyle = '#5f6257'
  ctx.lineWidth = 0.025
  ctx.beginPath()
  for (const x of [-2.7, 2.7]) {
    ctx.moveTo(x, -30)
    ctx.lineTo(x, 30)
  }
  for (let z = -27; z < 30; z += 6) {
    ctx.moveTo(-2.7, z)
    ctx.lineTo(2.7, z)
  }
  ctx.stroke()
  ctx.globalAlpha = 0.43
  ctx.strokeStyle = '#f1deb7'
  ctx.lineWidth = 0.09
  for (const z of [24, 6, -17]) {
    for (let i = 0; i < 2; i++) {
      ctx.beginPath()
      ctx.moveTo(-0.42, z + i * 0.43)
      ctx.lineTo(0, z - 0.32 + i * 0.43)
      ctx.lineTo(0.42, z + i * 0.43)
      ctx.stroke()
    }
  }
  for (let i = 0; i < 6500; i++) {
    ctx.fillStyle = random() < 0.6 ? '#754328' : '#ffeac2'
    ctx.globalAlpha = random() * 0.32
    ctx.fillRect(
      random() * 32 - 16,
      random() * 60 - 30,
      0.015 + random() ** 5 * 0.16,
      0.012 + random() ** 4 * 0.085,
    )
  }
  for (const side of [-1, 1]) {
    for (let z = -30; z < 30; z += 0.15) {
      ctx.globalAlpha = random() * 0.15
      ctx.fillStyle = '#4d2e23'
      ctx.fillRect(side * 1.15 + sin(z * 0.27) * 0.7, z, 0.38, 0.105)
    }
    for (let z = -30; z < 30; z += 2) {
      ctx.fillStyle = '#fff1cb'
      ctx.globalAlpha = 0.56
      ctx.fillRect(side * 2.55, z, 0.1, 1)
    }
  }
  ctx.globalAlpha = 1
  // Baked occlusion stays under cover even when shadow rendering is disabled.
  for (const { x, z, w, d } of blocks) {
    for (let i = 0; i < 27; i++) {
      const r = i * i * 0.002
      ctx.fillStyle = 'rgba(47,22,23,.041)'
      ctx.beginPath()
      ctx.roundRect(x - w / 2 - r, z - d / 2 - r, w + 2 * r, d + 2 * r, r)
      ctx.fill()
    }
  }
  const map = albedo(ctx)
  const { normalMap, arm: aoMap, diffuse } = floor
  // Static light spill is baked into a single emissive texture shared by all
  // quality levels. The dark center lane keeps reflected highlights legible.
  const spill = canvas(512, 960)
  spill.fillStyle = '#000'
  spill.fillRect(0, 0, 512, 960)
  spill.scale(16, 16)
  spill.translate(16, 30)
  function pool(x: number, z: number, w: number, d: number, tint: string) {
    spill.save()
    spill.translate(x, z)
    spill.scale(w, d)
    const light = spill.createRadialGradient(0, 0, 0, 0, 0, 1)
    light.addColorStop(0, tint)
    light.addColorStop(0.46, tint + '68')
    light.addColorStop(1, tint + '00')
    spill.fillStyle = light
    spill.fillRect(-1, -1, 2, 2)
    spill.restore()
  }
  for (const sign of [-1, 1])
    for (let z = -27; z <= 27; z += 6)
      pool(sign * 2.55, z + 0.5, 1.22, 2.18, '#d08a43')
  for (const { x, z, w, d, h } of blocks) {
    if (h <= 3) continue
    const sign = x < 0 ? 1 : -1
    pool(x + sign * (w / 2 + 0.32), z, 4.9, d * 0.7, '#5994b7')
  }
  for (const { x, z } of goals.slice(0, 2)) {
    pool(x, z, 4.3, 3.7, '#98b9c7')
    for (const sign of [-1, 1]) pool(x + sign * 2.25, z, 0.82, 3.1, '#db924b')
  }
  // Darken both indirect spill and diffuse light around the relay foot.
  for (const { x, z } of goals.slice(0, 2)) {
    for (const surface of [ctx, spill]) {
      const contact = surface.createRadialGradient(x, z, 0.48, x, z, 1.45)
      contact.addColorStop(0, 'rgba(3,8,12,.98)')
      contact.addColorStop(0.32, 'rgba(3,8,12,.62)')
      contact.addColorStop(1, 'rgba(3,8,12,0)')
      surface.fillStyle = contact
      surface.fillRect(x - 1.5, z - 1.5, 3, 3)
    }
  }
  const sand = new T.Mesh(
    slab,
    new T.MeshStandardMaterial({
      map,
      emissive: 0xffffff,
      emissiveMap: albedo(spill),
      emissiveIntensity: 0.56,
      roughness: 0.81,
      metalness: 0.19,
      normalMap,
      aoMap,
      roughnessMap: aoMap,
      normalScale: new T.Vector2(0.84, 0.84),
    }),
  )
  // Preserve station markings and painted contact shadows above tiled concrete.
  sand.material.onBeforeCompile = (shader) => {
    shader.uniforms.concrete = { value: diffuse }
    shader.fragmentShader =
      'uniform sampler2D concrete;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        '#include <map_fragment>\n diffuseColor.rgb *= 0.42 + 2.05 * texture2D(concrete, vAoMapUv).rgb;',
      )
  }
  sand.rotation.x = -PI / 2
  sand.receiveShadow = true
  return sand
}

function atmosphere(scene: T.Scene, random: () => number) {
  const sky = canvas(1024, 512),
    g = sky.createLinearGradient(0, 0, 0, 512)
  g.addColorStop(0, '#071023')
  g.addColorStop(0.34, '#1b3957')
  g.addColorStop(0.43, '#526e82')
  g.addColorStop(0.5, '#b69586')
  g.addColorStop(0.59, '#4a5567')
  g.addColorStop(1, '#182637')
  sky.fillStyle = g
  sky.fillRect(0, 0, 1024, 512)
  for (let i = 0; i < 130; i++) {
    const x = random() * 1024,
      y = 95 + random() * 140
    sky.fillStyle = 'rgba(180,210,238,0.023)'
    for (let j = 0; j < 9; j++) {
      sky.beginPath()
      sky.ellipse(
        x + random() * 90,
        y + random() * 8,
        random() * 48,
        random() * 3,
        0,
        0,
        PI * 2,
      )
      sky.fill()
    }
  }
  const sun = new T.DirectionalLight(0xffdab3, 2.2)
  sun.position.set(33, 21, -42)
  const dir = sun.position.clone().normalize()
  const x = 1024 * (0.5 + Math.atan2(dir.z, dir.x) / (2 * PI)),
    y = 512 * (0.5 - Math.asin(dir.y) / PI)
  const halo = sky.createRadialGradient(x, y, 0, x, y, 130)
  halo.addColorStop(0, 'white')
  halo.addColorStop(0.055, '#fff6df')
  halo.addColorStop(0.06, '#ffecaacf')
  halo.addColorStop(0.24, '#ffde956c')
  halo.addColorStop(1, '#ffde9500')
  sky.fillStyle = halo
  sky.fillRect(0, 0, 1024, 512)
  const env = albedo(sky)
  env.mapping = T.EquirectangularReflectionMapping
  scene.background = scene.environment = env
  scene.environmentIntensity = 0.42
  // Haze should separate distant cliffs rather than veil nearby targets.
  scene.fog = new T.FogExp2(0x586e82, 0.024)
  scene.add(sun, new T.HemisphereLight(0xb7dbff, 0x738298, 0.68))
  // Low cool fill keeps the front of patrols visible against shadowed steel.
  const fill = new T.DirectionalLight(0xbadfff, 0.72)
  fill.position.set(-15, 8, 32)
  scene.add(fill)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, {
    left: -35,
    right: 35,
    top: 32,
    bottom: -32,
    near: 1,
    far: 117,
  })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.00018
  sun.shadow.normalBias = 0.028
  sun.shadow.radius = 2
  return sun
}

export function world(
  scene: T.Scene,
  blocks: Block[],
  { station, floor, environment }: Assets,
) {
  const random = seeded(397)
  const sun = atmosphere(scene, random)
  scene.environment = environment
  const grain = patina(random)
  const slab = station.getObjectByName('Apron') as T.Mesh
  slab.removeFromParent()
  const sand = ground(blocks, grain, floor, slab.geometry, random)
  const bayLight = new T.PointLight(0xc6ebff, 0, 7)
  scene.add(bayLight)
  scene.add(sand)
  const paint = new T.MeshStandardMaterial({
    ...grain,
    roughness: 0.55,
    metalness: 0.36,
    normalScale: new T.Vector2(0.28, 0.28),
  })
  const cladding = new T.MeshStandardMaterial({
    ...grain,
    map: claddingMap(grain),
    roughness: 0.72,
    metalness: 0.21,
    normalScale: new T.Vector2(0.32, 0.32),
  })
  // Freight enamel with scraped edges, dark runoff and faded safety chevrons.
  const freight = canvas(512),
    wear = seeded(907)
  freight.drawImage(cladding.map!.image as HTMLCanvasElement, 0, 0)
  for (let k = 0; k < 1500; k++) {
    const u = wear() * 512,
      v = wear() < 0.65 ? 512 - wear() ** 2 * 150 : wear() * 512
    freight.fillStyle = wear() < 0.5 ? '#362922ad' : '#fff3c886'
    freight.fillRect(u, v, 1 + wear() * 5, 1 + wear() ** 4 * 36)
  }
  const cargo = cladding.clone()
  cargo.map = albedo(freight)
  cargo.emissiveMap = cargo.map
  cargo.emissive.setHex(0x35271c)
  const hazard = canvas(512, 96)
  hazard.fillStyle = '#252420'
  hazard.fillRect(0, 0, 512, 96)
  hazard.fillStyle = '#ffc446'
  hazard.transform(1, 0, -0.65, 1, 0, 0)
  for (let k = 0; k < 620; k += 98) hazard.fillRect(k, 0, 48, 96)
  for (let k = 0; k < 900; k++) {
    hazard.fillStyle = wear() < 0.65 ? '#322e24a0' : '#e1dbc576'
    hazard.fillRect(wear() * 585, wear() * 96, wear() * 8, wear() * 5)
  }
  const warning = paint.clone()
  warning.map = albedo(hazard)
  warning.emissiveMap = warning.map
  warning.emissive.setHex(0x988061)
  // Ceramic sun-control gradient and interior slats beneath the sky reflection.
  const pane = canvas(256)
  const film = pane.createLinearGradient(0, 0, 12, 256)
  film.addColorStop(0, '#162637')
  film.addColorStop(0.12, '#91afbc')
  film.addColorStop(0.7, '#3e6579')
  film.addColorStop(1, '#162633')
  pane.fillStyle = film
  pane.fillRect(0, 0, 256, 256)
  pane.fillStyle = 'rgba(6,17,28,.33)'
  for (let j = 0; j < 7; j++) pane.fillRect(0, 152 + j * 16, 256, 5)
  pane.fillStyle = 'rgba(205,239,255,.19)'
  pane.transform(1, 0, -0.45, 1, 0, 0)
  pane.fillRect(202, 0, 6, 256)
  pane.fillRect(214, 0, 48, 256)
  const glass = new T.MeshStandardMaterial({
    map: albedo(pane),
    roughness: 0.2,
    metalness: 0.5,
    envMapIntensity: 1.4,
  })
  const lamp = new T.MeshBasicMaterial({ toneMapped: false })
  const finishes: Record<string, T.Material> = {
    utility: paint,
    paint,
    cladding,
    cargo,
    warning,
    glass,
    lamp,
    canyon: new T.MeshStandardMaterial({
      ...grain,
      vertexColors: true,
      roughness: 1,
    }),
  }
  let pebbles: T.InstancedMesh | undefined
  station.traverse((m) => {
    if (!(m instanceof T.Mesh)) return
    m.material = finishes[m.material.name] ?? m.material
    if (m.material.name.startsWith('Relay')) {
      m.material.normalMap = grain.normalMap
      m.material.normalScale.set(0.3, 0.3)
      m.material.roughnessMap = grain.roughnessMap
    }
    m.castShadow = !!m.userData.casts
    m.receiveShadow = true
    if (m.userData.debris && m instanceof T.InstancedMesh) pebbles = m
  })
  scene.add(station)
  const motes = new T.BufferGeometry()
  const positions = Float32Array.from(
    { length: 1800 },
    (_, i) => (random() - 0.5) * [38, 9, 66][i % 3],
  )
  motes.setAttribute('position', new T.BufferAttribute(positions, 3))
  const dust = new T.Points(
    motes,
    new T.PointsMaterial({
      color: 0xffe5ae,
      size: 0.021,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  )
  scene.add(dust)
  const yard = courtyard(scene, sun, sand, finishes, floor)
  let previous = -1
  function update(time: number, quality: number, stage: number) {
    const bay = goals[stage]
    bayLight.position.set(bay.x, 3.34, bay.z + 0.6)
    bayLight.intensity = quality > 0 ? 21 : 0
    dust.position.set(
      sin(time * 0.24) * 3,
      3 + 0.4 * cos(time * 0.35),
      sin(time * 0.21) * 2,
    )
    if (previous === quality) return
    previous = quality
    if (pebbles) pebbles.count = [0, 480, 1150, 1750][quality]
    motes.setDrawRange(0, [0, 120, 350, 600][quality])
    sun.castShadow = quality > 0
    const size = [512, 1024, 2048, 4096][quality]
    if (sun.shadow.mapSize.x !== size) {
      sun.shadow.mapSize.set(size, size)
      sun.shadow.map?.dispose()
      sun.shadow.map = null
      sun.shadow.needsUpdate = true
    }
    for (const tex of Object.values(floor)) {
      tex.anisotropy = [1, 2, 4, 8][quality]
      tex.needsUpdate = true
    }
    sand.material.map!.anisotropy = [1, 2, 4, 8][quality]
    sand.material.map!.needsUpdate = true
    cladding.map!.anisotropy = [1, 2, 4, 8][quality]
    cladding.map!.needsUpdate = true
    scene.environmentIntensity = quality > 0 ? 0.22 : 0.18
  }
  return { ...yard, update }
}
