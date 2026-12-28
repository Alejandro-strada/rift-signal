import * as T from 'three'
import { goals } from '../src/map'

type Block = { x: number; z: number; w: number; d: number; h: number }
const { sin, cos, PI } = Math
const steel = 0x303d49,
  black = 0x18212a,
  ivory = 0xe8dfcb,
  rust = 0xd0591a,
  silver = 0x8e948a
const V = T.Vector3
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

export function station(blocks: Block[]) {
  const scene = new T.Group()
  const random = seeded(397)
  const [paint, cladding, cargo, warning, glass, lamp] = [
    'paint',
    'cladding',
    'cargo',
    'warning',
    'glass',
    'lamp',
  ].map((name) => new T.MeshStandardMaterial({ name }))
  const cube = new T.BoxGeometry(),
    tube = new T.CylinderGeometry(0.5, 0.5, 1, 6, 1, true)
  const chips = new T.OctahedronGeometry(0.5)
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
    // Recessed access panel, cable ribs and status lights on the console.
    for (const side of [-1, 1]) {
      box(x, 0.78, z + side * 0.419, 0.49, 0.48, 0.043, steel)
      box(x, 0.78, z + side * 0.447, 0.42, 0.352, 0.021, black)
      for (let row = 0; row < 6; row++) {
        box(
          x - 0.045,
          0.65 + row * 0.05,
          z + side * 0.464,
          0.23,
          0.016,
          0.012,
          silver,
        )
        box(
          x + 0.141,
          0.65 + row * 0.05,
          z + side * 0.464,
          0.043,
          0.016,
          0.012,
          row < 4 ? 0x81d9f8 : 0xff9923,
          lamp,
        )
      }
      for (const edge of [-1, 1]) {
        box(x + edge * 0.294, 0.61, z + side * 0.28, 0.055, 0.88, 0.056, black)
        for (const y of [0.25, 0.49, 0.73, 0.97])
          box(x + edge * 0.294, y, z + side * 0.28, 0.072, 0.045, 0.075, silver)
      }
    }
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
    new T.MeshStandardMaterial({
      name: 'canyon',
      vertexColors: true,
      roughness: 1,
    }),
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

  // Rooftop mechanical decks, safety rails, pipe runs and service ladders.
  // Keep the existing collision envelopes clear, including the route behind Relay A.
  const utility = new T.MeshStandardMaterial({ name: 'utility' })
  const pipe = new T.CylinderGeometry(0.5, 0.5, 1, 16)
  const line = (a: T.Vector3, b: T.Vector3, width: number, color: number) => {
    dummy.position.lerpVectors(a, b, 0.5)
    dummy.scale.set(width, a.distanceTo(b), width)
    dummy.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize())
    add(pipe, utility, color)
  }
  // Tie-down points, lid rails and metal corner caps on the two foreground crates.
  for (const i of [2, 3]) {
    const { x, z, w, d, h } = blocks[i]
    const tin = 0x8a8880
    for (let j = 0; j < 9; j++)
      box(
        x + (w * (j - 4)) / 10,
        h + 0.016,
        z,
        0.059,
        0.036,
        d - 0.16,
        steel,
        utility,
      )
    for (const side of [-1, 1]) {
      const front = z + side * (d / 2 + 0.048)
      for (const edge of [-1, 1]) {
        const end = x + edge * (w / 2 - 0.13)
        for (const y of [0.09, h - 0.09]) {
          box(end, y, front, 0.215, 0.156, 0.045, tin, utility)
          box(end, y, front + side * 0.025, 0.104, 0.071, 0.008, black, utility)
        }
      }
      for (const edge of [-1, 1]) {
        for (let j = 0; j < 5; j++)
          box(
            x + edge * (w * 0.5 - 0.18),
            h - 0.22 - j * 0.032,
            front,
            0.128,
            0.016,
            0.022,
            black,
            utility,
          )
      }
      const mark = canvas(384, 128)
      mark.fillStyle = '#2b3236'
      mark.fillRect(0, 0, 384, 128)
      mark.fillStyle = '#e4ddc4'
      mark.font = 'bold 50px monospace'
      mark.fillText(i === 2 ? 'KS  014-6' : 'KS  027-2', 22, 58)
      mark.font = '25px monospace'
      mark.fillText('STATION LOGISTICS', 22, 101)
      for (let k = 0; k < 14; k++)
        mark.fillRect(300 + k * 4, 23, k % 3 === 0 ? 3 : 1, 74)
      const tag = new T.Mesh(
        new T.PlaneGeometry(0.47, 0.155),
        new T.MeshStandardMaterial({ map: albedo(mark), roughness: 0.65 }),
      )
      tag.rotation.y = side === 1 ? 0 : PI
      tag.position.set(x, h * 0.65 - 0.262, front + side * 0.004)
      tag.userData.utility = true
      scene.add(tag)
    }
  }
  for (const i of [0, 1, 4, 5, 6]) {
    const { x, z, w, d, h } = blocks[i]
    const side = -Math.sign(x)
    const zinc = 0x85857c,
      ochre = 0xd99b39
    const deck = (u: number, y: number, v: number) =>
      new V(x + u * side, h + y, z + v)
    const unit = (
      u: number,
      y: number,
      v: number,
      a: number,
      b: number,
      c: number,
      tint: number,
    ) => {
      box(x + u * side, h + y, z + v, a, b, c, tint, utility)
    }
    const rail = w / 2 - 0.24
    for (const height of [0.51, 0.99]) {
      line(
        deck(rail, height, -d * 0.44),
        deck(rail, height, d * 0.44),
        0.045,
        ochre,
      )
      line(
        deck(rail, height, d * 0.44),
        deck(-rail, height, d * 0.44),
        0.045,
        ochre,
      )
    }
    for (let j = 0; j <= 4; j++) {
      const v = d * 0.44 * (j * 0.5 - 1)
      line(deck(rail, 0, v), deck(rail, 1.01, v), 0.049, zinc)
      line(
        deck(rail * (j * 0.5 - 1), 0, d * 0.44),
        deck(rail * (j * 0.5 - 1), 1.01, d * 0.44),
        0.049,
        zinc,
      )
    }
    unit(0.18, 0.46, 0.1, 2.1, 0.92, 1.42, 0x878d89)
    unit(0.18, 0.94, 0.1, 2.18, 0.09, 1.48, silver)
    for (const sign of [-1, 1]) {
      unit(0.18 + sign * 0.5, 0.5, 0.82, 0.88, 0.72, 0.035, black)
      for (let j = 0; j < 9; j++)
        unit(
          0.18 + sign * 0.5,
          0.21 + j * 0.075,
          0.85,
          0.82,
          0.024,
          0.066,
          zinc,
        )
    }
    const u = w * 0.5 + 0.109
    for (const [offset, color] of [
      [-0.24, steel],
      [0.02, rust],
      [0.23, zinc],
    ]) {
      const v = -d * 0.37 + offset
      line(deck(u, -h + 0.15, v), deck(u, 0.49, v), 0.118, color)
      line(deck(u, 0.49, v), deck(0.4, 0.49, v), 0.118, color)
      for (let j = 0.35; j < h; j += 1.31) {
        line(deck(u, -h + j, v), deck(u, -h + j + 0.093, v), 0.155, black)
        unit(u - 0.07, -h + j, v, 0.14, 0.069, 0.17, zinc)
      }
    }
    if (i === 6) continue
    const v = d * 0.5 + 0.124
    for (const post of [-0.28, 0.28]) {
      line(deck(post, -h + 0.24, v), deck(post, 0.78, v), 0.055, zinc)
      line(deck(post, 0.78, v), deck(post, 0.78, v - 0.45), 0.055, zinc)
    }
    for (let j = 0.32; j < h; j += 0.303)
      line(deck(-0.28, -h + j, v), deck(0.28, -h + j, v), 0.033, zinc)
    if (i === 0 || i === 5) {
      for (const u of [-1.5, -0.36]) {
        const v = -d * 0.26
        line(deck(u, 0, v), deck(u, 1.86, v), 0.93, 0xada798)
        for (const height of [0.17, 0.78, 1.53, 1.86])
          line(deck(u, height, v), deck(u, height + 0.077, v), 0.976, steel)
        line(deck(u, 1.86, v), deck(u, 2.1, v), 0.15, rust)
      }
    }
  }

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
    m.userData = {
      casts: m.castShadow || material === utility,
      debris: geometry === chips,
      utility: material === utility,
    }
  }

  const metal = new T.MeshStandardMaterial({
    name: 'RelaySteel',
    color: 0x232d32,
    metalness: 0.62,
    roughness: 0.33,
  })
  const enamel = new T.MeshStandardMaterial({
    name: 'RelayEnamel',
    color: 0xf15a13,
  })
  goals.forEach(({ x, z }, i) => {
    const mat = new T.MeshBasicMaterial({ name: 'Beacon' + i, color: 0xffba36 })
    function part(geo: T.BufferGeometry, m: T.Material, y: number) {
      const mesh = new T.Mesh(geo, m)
      mesh.position.set(x, y, z)
      scene.add(mesh)
      mesh.userData.casts = m === metal || m === enamel
      mesh.receiveShadow = true
      return mesh
    }
    const ring = mat.clone()
    ring.name = 'Zone' + i
    ring.transparent = true
    ring.opacity = i === 2 ? 1 : 0.48
    ring.depthWrite = false
    part(new T.RingGeometry(2.505, 2.55, 64), ring, 0.022).rotation.x =
      -Math.PI / 2
    if (i === 2) {
      part(new T.RingGeometry(1.3, 1.34, 64), mat, 0.024).rotation.x =
        -Math.PI / 2
      for (let n = 0; n < 8; n++) {
        const post = part(
          new T.CylinderGeometry(0.09, 0.12, 0.28, 8),
          metal,
          0.14,
        )
        post.position.x += Math.sin((n * Math.PI) / 4) * 2.5
        post.position.z += Math.cos((n * Math.PI) / 4) * 2.5
        part(
          new T.CylinderGeometry(0.08, 0.08, 0.07, 8),
          mat,
          0.31,
        ).position.set(post.position.x, 0.31, post.position.z)
      }
    } else {
      for (const [r, h, y, m] of [
        [0.51, 0.024, 1.57, mat],
        [0.52, 0.08, 1.12, metal],
        [0.448, 0.04, 0.93, metal],
        [0.65, 0.16, 0.08, metal],
        [0.42, 1.5, 0.85, enamel],
        [0.49, 0.44, 1.35, metal],
        [0.495, 0.057, 1.35, mat],
        [0.5, 0.1, 1.65, metal],
        [0.29, 0.046, 1.74, mat],
      ] as const)
        part(new T.CylinderGeometry(r, r, h, 8), m, y)
      for (const sign of [-1, 1])
        part(new T.BoxGeometry(0.12, 1.65, 0.32), metal, 0.89).position.x +=
          sign * 0.45
    }
  })

  const slab = new T.Mesh(new T.PlaneGeometry(32, 60))
  slab.name = 'Apron'
  scene.add(slab)
  return scene
}
