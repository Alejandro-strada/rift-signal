import * as T from 'three'
import { goals } from './map'

type Block = { x: number; z: number; w: number; d: number; h: number }
const { sin, cos, PI } = Math
const steel = 0x303d49,
  black = 0x18212a,
  ivory = 0xe8dfcb,
  rust = 0xd0591a,
  silver = 0x8e948a
const V = T.Vector3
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
  const map = albedo(ctx),
    normalMap = grain.normalMap.clone(),
    aoMap = grain.aoMap.clone()
  normalMap.repeat.set(9, 17)
  aoMap.repeat.copy(normalMap.repeat)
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
  // Expand the floor's roughness range independently of wall materials.
  const rough = canvas(512)
  rough.drawImage(aoMap.image, 0, 0)
  const pixels = rough.getImageData(0, 0, 512, 512)
  for (let k = 1; k < pixels.data.length; k += 4)
    pixels.data[k] = 181 + (pixels.data[k] - 216) * 3.8
  rough.putImageData(pixels, 0, 0)
  const roughnessMap = aoMap.clone()
  roughnessMap.source = new T.Source(rough.canvas)
  roughnessMap.needsUpdate = true
  const sand = new T.Mesh(
    new T.PlaneGeometry(32, 60),
    new T.MeshStandardMaterial({
      map,
      emissive: 0xffffff,
      emissiveMap: albedo(spill),
      emissiveIntensity: 0.56,
      roughness: 0.58,
      metalness: 0.19,
      normalMap,
      aoMap,
      roughnessMap,
      normalScale: new T.Vector2(0.84, 0.84),
    }),
  )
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

export function world(scene: T.Scene, blocks: Block[]) {
  const random = seeded(397)
  const sun = atmosphere(scene, random)
  const grain = patina(random)
  const sand = ground(blocks, grain, random)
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
  const cube = new T.BoxGeometry(),
    tube = new T.CylinderGeometry(0.5, 0.5, 1, 6, 1, true)
  const chips = new T.OctahedronGeometry(0.5)
  let pebbles: T.InstancedMesh | undefined
  const batches = new Map<
    string,
    {
      geometry: T.BufferGeometry
      material: T.Material
      matrices: T.Matrix4[]
      colors: T.Color[]
    }
  >()
  const dummy = new T.Object3D(),
    up = new V(0, 1, 0)
  function add(
    geometry: T.BufferGeometry,
    material: T.Material,
    color: number,
  ) {
    const id = geometry.id + ':' + material.id
    if (!batches.has(id))
      batches.set(id, { geometry, material, matrices: [], colors: [] })
    const list = batches.get(id)!
    dummy.updateMatrix()
    list.matrices.push(dummy.matrix.clone())
    list.colors.push(new T.Color(color))
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
    m: T.Material = paint,
    angle = 0,
  ) {
    dummy.position.set(x, y, z)
    dummy.scale.set(w, h, d)
    dummy.rotation.set(0, angle, 0)
    add(cube, m, c)
  }
  function rod(a: T.Vector3, b: T.Vector3, width: number, c = steel) {
    dummy.position.lerpVectors(a, b, 0.5)
    dummy.scale.set(width, a.distanceTo(b), width)
    dummy.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize())
    add(tube, paint, c)
  }
  function wire(a: T.Vector3, b: T.Vector3, sag: number) {
    let prev = a
    for (let i = 1; i <= 14; i++) {
      const p = a.clone().lerp(b, i / 14)
      p.y -= sin((PI * i) / 14) * sag
      rod(prev, p, 0.047, black)
      prev = p
    }
  }
  function sign(
    x: number,
    y: number,
    z: number,
    w: number,
    index: number,
    angle: number,
  ) {
    const ctx = canvas(512, 256)
    ctx.fillStyle = '#1c303a'
    ctx.fillRect(0, 0, 512, 256)
    ctx.fillStyle = '#ff681f'
    ctx.fillRect(0, 0, 42, 256)
    ctx.fillStyle = '#fff5d5'
    ctx.font = '900 212px Arial'
    ctx.fillText(String(index + 1).padStart(2, '0'), 58, 204)
    ctx.font = 'bold 33px monospace'
    ctx.fillText(['COMMS', 'LAB', 'RELAY', 'POWER'][index % 4], 340, 91)
    ctx.fillText('// RF', 340, 133)
    ctx.fillRect(357, 176, 114, 17)
    for (let i = 0; i < 800; i++)
      ctx.clearRect(random() * 512, random() * 256, random() * 4, random() * 2)
    const map = albedo(ctx)
    map.anisotropy = 4
    const panel = new T.Mesh(
      new T.PlaneGeometry(w, w / 2),
      new T.MeshStandardMaterial({ map, alphaTest: 0.4 }),
    )
    panel.position.set(x, y, z)
    panel.rotation.y = angle
    panel.receiveShadow = true
    scene.add(panel)
  }

  for (const sign of [-1, 1])
    for (let z = -27; z <= 27; z += 6) {
      box(sign * 2.55, 0.009, z + 0.5, 0.16, 0.016, 1.28, black)
      box(sign * 2.55, 0.019, z + 0.5, 0.065, 0.008, 1, 0xffc879, lamp)
    }
  // Cantilevered relay bays leave the existing walking surfaces unobstructed.
  for (const { x, z } of goals.slice(0, 2)) {
    const sign = Math.sign(x)
    const center = x + sign * 1.05
    // Tie the roof into the outer wall without placing posts in walkable lanes.
    for (const side of [-1, 1]) {
      const anchor = x + sign * 4.18
      const end = z + side * 2.4
      box(anchor, 3.97, end, 0.34, 0.46, 0.52, silver)
      rod(
        new V(anchor, 4, end),
        new V(x - sign * 1.92, 3.59, end),
        0.13,
        silver,
      )
      rod(
        new V(anchor, 3.02, end),
        new V(x + sign * 2.36, 3.76, end),
        0.19,
        steel,
      )
      box(anchor, 3.53, end, 0.25, 1.08, 0.29, steel)
    }
    if (sign > 0) box(x + sign * 4.18, 3.76, z - 1, 0.33, 0.42, 8.5, steel)
    // Recessed control panels and bolted ribs share the station batches.
    for (let n = 0; n < 8; n++) {
      const a = (n * PI) / 4
      function panel(
        u: number,
        y: number,
        r: number,
        w: number,
        h: number,
        c: number,
        m: T.Material = paint,
      ) {
        box(
          x + sin(a) * r + cos(a) * u,
          y,
          z + cos(a) * r - sin(a) * u,
          w,
          h,
          0.036,
          c,
          m,
          a,
        )
      }
      panel(0.16, 0.66, 0.391, 0.052, 1.02, silver)
      panel(0, 0.73, 0.406, 0.25, 0.64, steel)
      panel(0, 0.82, 0.427, 0.219, 0.34, black)
      panel(0, 0.92, 0.45, 0.17, 0.036, 0x7fdeff, lamp)
      for (let j = 0; j < 4; j++) {
        panel(
          -0.025,
          0.85 - j * 0.044,
          0.45,
          0.07 + 0.06 * (j % 2),
          0.012,
          0x5fa3bc,
          lamp,
        )
        panel(0, 0.59 - j * 0.047, 0.43, 0.18, 0.022, silver)
      }
      panel(0, 0.22, 0.44, 0.225, 0.11, silver)
      panel(0, 0.226, 0.46, 0.11, 0.06, black)
    }
    box(center, 3.99, z, 6.5, 0.26, 5.6, steel)
    for (let i = -2; i <= 2; i++) {
      box(center, 3.81, z + i * 1.21, 6.42, 0.14, 0.18, black)
      box(center, 3.73, z + i * 1.21, 5.84, 0.028, 0.039, silver)
    }
    for (const dir of [-1, 1]) {
      box(x + dir * 2.25, 0.014, z, 0.175, 0.024, 4.75, black)
      for (let j = -1; j <= 1; j++)
        box(
          x + dir * 2.25,
          0.029,
          z + j * 1.55,
          0.057,
          0.013,
          1.21,
          0xffce7e,
          lamp,
        )
      box(x + dir * 1.55, 3.69, z, 0.4, 0.13, 4.6, steel)
      box(x + dir * 1.55, 3.61, z, 0.21, 0.032, 4.25, 0xcaf9ff, lamp)
      box(center, 3.82, z + dir * 2.76, 6.47, 0.34, 0.14, black)
      box(center, 3.84, z + dir * 2.84, 6.14, 0.048, 0.02, 0xff9a40, lamp)
    }
    box(x - sign * 2.16, 3.84, z, 0.17, 0.37, 5.61, steel)
    box(x - sign * 2.26, 3.83, z, 0.04, 0.058, 5.35, 0x7be7ff, lamp)
  }
  blocks.forEach(({ x, z, w, d, h }, i) => {
    const building = h > 3
    const base = building
      ? [0x8495a1, 0x5f7280, 0x89919a, 0x466078][i % 4]
      : [rust, 0x566975, 0x916338][i % 3]
    box(
      x,
      h / 2,
      z,
      w - 0.09,
      h - 0.08,
      d - 0.09,
      base,
      building ? cladding : cargo,
    )
    box(x, 0.16, z, w, 0.32, d, steel)
    box(x, h - 0.09, z, w + 0.045, 0.18, d + 0.045, steel)
    for (const s of [-1, 1]) {
      for (const t of [-1, 1])
        box(
          x + s * (w / 2 - 0.115),
          h / 2,
          z + t * (d / 2 - 0.115),
          0.26,
          h,
          0.26,
          steel,
        )
    }
    // Detail in local wall coordinates, mirrored on all four sides.
    for (let side = 0; side < 4; side++) {
      const a = (side * PI) / 2,
        len = side % 2 ? d : w,
        offset = (side % 2 ? w : d) / 2
      const face = (
        u: number,
        y: number,
        width: number,
        height: number,
        c: number,
        depth = 0.07,
        m: T.Material = paint,
      ) => {
        box(
          x + sin(a) * offset + cos(a) * u,
          y,
          z + cos(a) * offset - sin(a) * u,
          width,
          height,
          depth,
          c,
          m,
          a,
        )
      }
      if (building) {
        const trim = i % 3 === 1 ? steel : rust
        face(0, 0.25, len * 0.7, 0.045, 0x61deff, 0.13, lamp)
        face(0, h - 0.24, len - 0.42, 0.036, 0x80dffa, 0.19, lamp)
        face(0, 0.63, len - 0.28, 0.68, steel)
        if (h > 4) {
          const bays = Math.ceil(len / 1.9)
          const sill = h - 1.94
          for (let k = 1; k < bays; k++) {
            const u = len * (k / bays - 0.5)
            face(u, (sill + 1) / 2, 0.043, sill - 1, 0x62625e, 0.027)
            face(u + 0.041, (sill + 1) / 2, 0.037, sill - 1, ivory, 0.046)
            face(u, sill - 0.17, 0.135, 0.22, steel, 0.083)
            face(u, sill - 0.17, 0.062, 0.09, silver, 0.093)
          }
          if (h > 5) {
            // Raised horizontal joint and separate intake plenum on the tall labs.
            face(0, 2.95, len - 0.33, 0.068, steel, 0.075)
            face(0, 3.03, len - 0.33, 0.11, base, 0.152)
            face(-0.22 * len, 3.52, len * 0.39, 0.5, steel, 0.13)
            for (let k = 0; k < 4; k++)
              face(
                -0.22 * len,
                3.36 + 0.105 * k,
                len * 0.37,
                0.055,
                silver,
                0.22,
              )
            for (const u of [0, len * 0.43]) {
              face(u, (sill + 3.1) / 2, 0.12, sill - 3.1, steel, 0.2)
              face(u, (sill + 3.1) / 2, 0.067, sill - 3.1, trim, 0.223)
            }
          }
        }
        if (h >= 5 && i % 2 === 0) {
          face(0, h - 1.8, len, 0.28, trim, 0.12)
          face(0, h - 0.29, len, 0.25, trim, 0.13)
        }
        if (h > 4) {
          face(0, h - 1.01, len - 0.25, 1.1, black)
          const panes = Math.round((len - 0.7) / 1.19),
            width = (len - 0.7) / panes
          const tints = [0x86bbc5, 0x8eabb4, 0x6296a8, 0xa4c9ce, 0x799ba1]
          for (let k = 0; k < panes; k++) {
            const u = (k - (panes - 1) / 2) * width
            face(
              u,
              h - 1.01,
              width - 0.052,
              0.86,
              tints[(11 * k + side + 3 * i) % 5],
              0.085,
              glass,
            )
            face(u - width / 2, h - 1, 0.063, 1.16, steel, 0.153)
          }
          face(0, h - 0.42, len, 0.11, ivory, 0.52)
          face(0, h - 1.56, len, 0.086, steel, 0.33)
          face(0, h - 1.5, len, 0.045, silver, 0.36)
        } else {
          face(0, h - 0.53, len - 0.5, 0.31, steel)
          for (let k = 0; k < 8; k++)
            face(-len * 0.42 + k * 0.13, h - 0.53, 0.07, 0.3, ivory, 0.1)
        }
        if (
          side === (i % 2 === 0 ? 2 : 0) ||
          (i % 3 === 1 && side === (x < 0 ? 1 : 3))
        ) {
          face(-len * 0.24, 1.29, 1.73, 2.55, black, 0.105)
          face(-len * 0.24, 1.24, 1.55, 2.34, silver, 0.122)
          for (let k = -4; k <= 4; k++)
            face(-len * 0.24, 1.24 + k * 0.23, 1.55, 0.028, steel, 0.13)
          face(-len * 0.24, 2.51, 1.19, 0.075, 0xa9fcff, 0.145, lamp)
          face(-len * 0.24, 2.63, 2.01, 0.13, steel, 0.42)
          face(-len * 0.24 + 0.96, 1.39, 0.18, 0.32, black, 0.17)
          face(-len * 0.24 + 0.96, 1.47, 0.12, 0.06, 0xff6b39, 0.19, lamp)
        } else {
          const u = -len * 0.26
          face(u, 1.76, 1.26, 1.37, steel, 0.14)
          face(u, 1.81, 1.18, 0.99, black, 0.155)
          for (let k = 0; k < 7; k++)
            face(u, 1.37 + k * 0.137, 1.17, 0.072, silver, 0.21)
          for (const s of [-1, 1]) {
            const p = u + s * 0.45
            face(p, 0.57, 0.1, 1.14, steel, 0.17)
            face(p, 1.05, 0.15, 0.21, rust, 0.19)
          }
          face(u - 0.37, 1.18, 0.25, 0.04, 0xfa7f36, 0.18, lamp)
        }
        if (side === (i === 6 ? 0 : x < 0 ? 1 : 3)) {
          sign(
            x + sin(a) * (offset + 0.05) + cos(a) * len * 0.2,
            Math.min(1.94, h - 1.99),
            z + cos(a) * (offset + 0.05) - sin(a) * len * 0.2,
            Math.min(2.36, len * 0.37),
            i,
            a,
          )
        } else {
          const u = len * 0.28
          face(u, h * 0.5, 0.42, h, steel, 0.12)
          face(u, h * 0.5, 0.28, h, trim, 0.14)
          for (let k = 0; k < h; k++)
            face(u, 0.48 + k, 0.36, 0.072, black, 0.17)
          face(u + 0.4, 1.25, 0.37, 0.59, steel, 0.12)
          face(u + 0.4, 1.28, 0.24, 0.32, black, 0.15)
          face(u + 0.4, 1.4, 0.19, 0.053, 0xffbf68, 0.164, lamp)
        }
      } else {
        for (let u = -len / 2 + 0.3; u < len / 2 - 0.23; u += 0.23)
          face(u, h / 2, 0.077, h - 0.24, base, 0.07, cargo)
        for (const s of [-1, 1]) {
          const u = s * len * 0.3
          face(u, h / 2, 0.125, h, steel, 0.12)
          face(u, h / 2, 0.048, h - 0.09, 0xc5c0af, 0.16, cargo)
          for (const y of [0.16, h * 0.44, h - 0.15]) {
            face(u, y, 0.18, 0.09, silver, 0.18)
            face(u, y, 0.079, 0.058, black, 0.2)
          }
          face(u - s * 0.105, h * 0.44, 0.26, 0.038, ivory, 0.214)
          face(
            s * (len / 2 - 0.08),
            h / 2,
            0.024,
            h - 0.08,
            silver,
            0.043,
            cargo,
          )
        }
        face(0, h * 0.65, 1, 0.27, black, 0.12)
        face(0, h * 0.65, 0.92, 0.18, 0xffffff, 0.132, warning)
        face(0, 0.21, len - 0.16, 0.032, silver, 0.08, cargo)
      }
    }
    if (building) {
      if (i % 2 === 0) {
        // Two exhaust stacks fed by a common rooftop manifold.
        for (const s of [-1, 1]) {
          const px = x + s * 0.46
          rod(new V(px, h + 0.54, z), new V(px, h + 1.7, z), 0.44, steel)
          rod(new V(px, h + 1.5, z), new V(px, h + 1.67, z), 0.49, rust)
          box(px, h + 1.74, z, 0.53, 0.08, 0.53, black)
        }
      } else {
        box(x, h + 0.92, z, 2.34, 0.19, 1.87, steel)
      }
      box(x, h + 0.39, z, 2, 0.8, 1.65, silver)
      for (let k = 0; k < 5; k++)
        box(x, h + 0.15 + k * 0.13, z + 0.83, 1.7, 0.072, 0.07, black)
      for (const s of [-1, 1]) {
        const px = x + s * (w / 2 - 0.19)
        rod(new V(px, h, z - d / 2), new V(px, h, z + d / 2), 0.19, rust)
        rod(new V(px, h, z), new V(px, h + 2 + random() * 3, z), 0.069)
      }
    }
  })

  // Cast-in-place retaining walls with an expansion joint every four metres.
  for (let side = 0; side < 4; side++) {
    const a = (side * PI) / 2,
      len = side % 2 ? 60 : 32,
      r = side % 2 ? 16 : 30
    for (let u = -len / 2 + 2; u < len / 2; u += 4) {
      const x = sin(a) * (r + 0.21) + cos(a) * u,
        z = cos(a) * (r + 0.21) - sin(a) * u
      box(x, 1.08, z, 3.98, 2.16, 0.42, 0xbcad95, paint, a)
      box(x, 1.74, z, 3.98, 0.22, 0.45, rust, paint, a)
      box(x + cos(a) * 2, 1.14, z - sin(a) * 2, 0.12, 2.28, 0.57, steel)
      box(x, 2.24, z, 4, 0.16, 0.43, steel, paint, a)
    }
  }
  for (const z of [-20, 5, 20]) {
    for (let i = 0; i < 3; i++)
      wire(new V(-12, 9, z), new V(12, 9, z + i * 0.7), 2 + i * 0.55)
    for (const x of [-12, 12]) {
      rod(new V(x, 4, z), new V(x, 9.25, z), 0.16)
      box(x, 9, z + 0.7, 0.16, 0.15, 1.8, steel)
      box(x, 9.3, z, 0.22, 0.16, 0.22, rust)
    }
  }

  for (let i = 0; i < 1750; i++) {
    const x = random() * 32 - 16,
      z = random() * 60 - 30,
      r = 0.025 + random() ** 5 * 0.13
    dummy.position.set(x, 0, z)
    dummy.rotation.set(random(), random() * 6, random())
    dummy.scale.set(r, 0.52 * r, r * 0.8)
    add(chips, paint, [0xa97453, 0xb98e68, 0xdcb687][i % 3])
  }

  // Wind erosion is correlated down each buttress. Thin horizontal ledges
  // interrupt the vertical grooves and pick up the light at different heights.
  const cliffPositions: number[] = [],
    cliffColors: number[] = [],
    cliffUV: number[] = [],
    cliffIndices: number[] = []
  function mesa(x: number, z: number, r: number, h: number) {
    if (Math.hypot(x - 19, z - 2) < r + 6 || Math.hypot(x + 6, z + 35) < r + 8)
      h = Math.min(h, 10)
    const segments = 13,
      phase = random() * 6,
      base = new T.Color(
        [0xc06942, 0xb95835, 0xe48852, 0x98492e][Math.floor(random() * 4)],
      )
    const flutes = Array.from({ length: segments }, () => 0.8 + random() * 0.31)
    const layers = [
      0, 0.21, 0.25, 0.27, 0.34, 0.35, 0.39, 0.54, 0.56, 0.58, 0.76, 0.77, 0.81,
      0.88, 0.96, 0.98, 1,
    ]
    for (const [j, t] of layers.entries()) {
      const rock = [
        1.21, 1, 0.99, 0.86, 0.82, 0.84, 0.82, 0.72, 0.72, 0.61, 0.57, 0.56,
        0.5, 0.51, 0.45, 0.35, 0.01,
      ][j]
      const tint = [
        0.68, 0.92, 0.86, 0.92, 0.96, 1.06, 1, 0.8, 0.82, 1.17, 1, 0.72, 0.93,
        1, 1.14, 1, 1,
      ][j]
      for (let i = 0; i <= segments; i++) {
        const a = (2 * PI * i) / segments,
          f = i % segments
        const radius = rock * r * flutes[f] * (1 + 0.035 * sin(31 * t + f))
        const k = cliffPositions.length / 3
        cliffPositions.push(
          x + radius * cos(a),
          t * h - 1 + 0.54 * sin(a * 3 + phase) + sin(a + phase + t * 3),
          z + radius * sin(a),
        )
        cliffUV.push(i * 0.25, t * h * 0.12)
        const brightness = tint * (0.7 + flutes[f] * 0.28)
        cliffColors.push(
          brightness * base.r,
          brightness * base.g,
          brightness * base.b,
        )
        if (i && j)
          cliffIndices.push(
            k - segments - 2,
            k - 1,
            k,
            k - segments - 2,
            k,
            k - segments - 1,
          )
      }
    }
  }
  for (let i = 0; i < 74; i++) {
    const a = (2 * PI * i) / 74,
      r = 4 + random() * 9
    const x = sin(a) * (31 + r) + random() * 4,
      z = cos(a) * (45 + r) + random() * 4
    mesa(x, z, r, 7 + random() * 22 + sin(a * 6) * 4)
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 17; i++) {
      const r = 2 + random() * 5
      mesa(s * (17 + r * 1.5), i * 4 - 32, r, 4 + random() * 11)
      mesa(i * 3 - 24, s * (31 + r * 1.5), r, 5 + random() * 6)
    }
  const cliffs = new T.BufferGeometry()
  cliffs.setAttribute(
    'position',
    new T.Float32BufferAttribute(cliffPositions, 3),
  )
  cliffs.setAttribute('color', new T.Float32BufferAttribute(cliffColors, 3))
  cliffs.setAttribute('uv', new T.Float32BufferAttribute(cliffUV, 2))
  cliffs.setIndex(cliffIndices)
  cliffs.computeVertexNormals()
  const canyon = new T.Mesh(
    cliffs,
    new T.MeshStandardMaterial({ ...grain, vertexColors: true, roughness: 1 }),
  )
  scene.add(canyon)

  function tower(x: number, z: number, height: number) {
    const corner = (i: number, y: number) =>
      new V(
        x + cos((i * PI) / 2 + 0.785) * (2.5 - (y / height) * 1.75),
        y,
        z + sin((i * PI) / 2 + 0.785) * (2.5 - (y / height) * 1.75),
      )
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 9; j++) {
        const a = (j * height) / 9,
          b = ((j + 1) * height) / 9,
          c = j % 4 < 2 ? rust : ivory
        rod(corner(i, a), corner(i, b), 0.22, c)
        rod(corner(i, a), corner(i + 1, a), 0.1, c)
        rod(corner(i + (j % 2), a), corner(i + ((j + 1) % 2), b), 0.124, c)
      }
    }
    box(x, height, z, 2.8, 0.33, 2.8, black)
    rod(new V(x, height, z), new V(x, height + 4, z), 0.25, silver)
    box(x, height + 4, z, 0.33, 0.45, 0.33, 0xff3d19, lamp)
    for (const s of [-1, 1])
      wire(
        new V(x, height - 3, z),
        new V(
          x + (Math.abs(z) > 30 ? s * 10 : 0),
          0,
          z + (Math.abs(z) > 30 ? 0 : s * 10),
        ),
        0.5,
      )
  }
  tower(12, -33, 25)
  tower(-19, 10, 23)
  tower(21, 22, 18)
  tower(4, 34, 26)
  // Deep-space receiver. Parabolic reflector, triangular feed and a ribbed rim.
  function dish(center: T.Vector3, yaw: number, r: number) {
    const rotation = new T.Euler(-0.72, yaw, 0, 'YXZ')
    const point = (a: number, f: number, h: number) =>
      new V(cos(a) * f, sin(a) * f, h)
        .multiplyScalar(r)
        .applyEuler(rotation)
        .add(center)
    const pos: number[] = [],
      idx: number[] = [],
      colors: number[] = []
    for (let i = 0; i < 32; i++) {
      const a = (i * PI) / 16,
        b = ((i + 1) * PI) / 16
      const c = new T.Color(i % 8 === 0 ? 0xdddee0 : ivory)
      for (let j = 0; j <= 8; j++) {
        const f = j / 8,
          k = pos.length / 3
        pos.push(
          ...point(a, f, 0.36 * f * f).toArray(),
          ...point(b, f, 0.36 * f * f).toArray(),
        )
        colors.push(c.r, c.g, c.b, c.r, c.g, c.b)
        if (j) idx.push(k - 2, k, k + 1, k - 2, k + 1, k - 1)
      }
      rod(point(a, 1, 0.36), point(b, 1, 0.36), 0.15, i % 8 < 2 ? rust : steel)
      if (i % 2 === 0) {
        rod(point(a, 1, 0.36), point(a, 0.5, 0.09), 0.072, silver)
        rod(point(a, 0.5, 0.09), center, 0.072, silver)
        rod(point(a, 1, 0.36), point(a, 0.12, -0.24), 0.16, steel)
      }
      if (i % 8 === 0) rod(point(a, 0.92, 0.3), point(a, 0, 0.88), 0.12, rust)
    }
    rod(point(0, 0, 0.76), point(0, 0, 1), 0.66, steel)
    rod(new V(center.x, 0, center.z), center, 1.85, silver)
    for (const s of [-1, 1])
      rod(new V(center.x + s * 4.6, 0, center.z), center, 0.97, steel)
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    scene.add(
      new T.Mesh(
        g,
        new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true }),
      ),
    )
  }
  dish(new V(-6, 16, -35), 0.69, 8.4)
  dish(new V(19, 17, 2), -1.15, 6.2)
  dish(new V(-10, 12, 36), 2.43, 6)

  for (const { geometry, material, matrices, colors } of batches.values()) {
    const m = new T.InstancedMesh(geometry, material, matrices.length)
    matrices.forEach((matrix, i) => {
      m.setMatrixAt(i, matrix)
      m.setColorAt(i, colors[i])
    })
    m.castShadow =
      geometry !== chips && (material === paint || material === cladding)
    m.receiveShadow = true
    scene.add(m)
    if (geometry === chips) pebbles = m
  }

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
  let previous = -1
  return (time: number, quality: number, stage: number) => {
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
    sand.material.map!.anisotropy = [1, 2, 4, 8][quality]
    sand.material.map!.needsUpdate = true
    cladding.map!.anisotropy = [1, 2, 4, 8][quality]
    cladding.map!.needsUpdate = true
    scene.environmentIntensity = quality > 0 ? 0.42 : 0.32
  }
}
