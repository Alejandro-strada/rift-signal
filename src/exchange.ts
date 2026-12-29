import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { exchange } from './map'
import { streetLight, skyline } from './exchange-light'
import { cladding, rainDeck, type Surfaces } from './exchange-surfaces'
import type { ExchangeAssets } from './models'

function graphic(
  width: number,
  height: number,
  paint: (c: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d')!)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return new T.MeshBasicMaterial({ map: tex, toneMapped: false })
}

export function prismExchange(
  floor: Surfaces,
  surfaces: ExchangeAssets,
  glow: T.Texture,
  smoke: T.Texture,
) {
  const scene = new T.Scene()
  const key = streetLight(scene,surfaces.sky,surfaces.panorama)
  const draw = rainDeck(scene, floor, surfaces)
  const cyan = 0x62d2ea,
    pink = 0xf7664b,
    amber = 0xfdbb63,
    ink = 0x252b2d,
    steel = 0x6b7271,
    silver = 0xaba89e
  let seed = 842
  const rand = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  type Part = [number, number, number, number, number, number, number, number]
  const metal: Part[] = [],
    crates: number[] = [],
    precast: Part[] = [],
    panels: Part[] = [],
    lights: Part[] = [],
    rounded: Part[] = [],
    glass: Part[] = [],
    towers: Part[] = [],
    far: Part[] = []
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    group = metal,
    angle = 0,
  ) {
    group.push([x, y, z, w, h, d, color, angle])
  }
  function batch(
    parts: Part[],
    material: T.Material,
    geometry: T.BufferGeometry = new T.BoxGeometry(),
  ) {
    const mesh = new T.InstancedMesh(geometry, material, parts.length)
    const dummy = new T.Object3D(),
      color = new T.Color()
    parts.forEach(([x, y, z, w, h, d, c, angle], i) => {
      dummy.position.set(x, y, z)
      dummy.rotation.z = angle
      dummy.scale.set(w, h, d)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      mesh.setColorAt(i, color.setHex(c))
    })
    mesh.castShadow = parts === rounded || parts === metal || parts === precast || parts === panels
    mesh.receiveShadow = mesh.castShadow || parts === glass
    scene.add(mesh)
    return mesh
  }
  const plane = new T.PlaneGeometry()
  function sign(
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    side: number,
  ) {
    const mesh = new T.Mesh(plane, mat)
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, 1)
    mesh.rotation.y = side > 0 ? 0 : Math.PI
    scene.add(mesh)
    return mesh
  }
  const halos = new Map<number, T.SpriteMaterial>()
  function halo(x: number, y: number, z: number, size: number, color: number) {
    if (!halos.has(color))
      halos.set(
        color,
        new T.SpriteMaterial({
          map: glow,
          color,
          blending: T.AdditiveBlending,
          transparent: true,
          depthWrite: false,
          opacity: 0.68,
        }),
      )
    const sprite = new T.Sprite(halos.get(color))
    sprite.position.set(x, y, z)
    sprite.scale.set(size, size * 0.67, 1)
    scene.add(sprite)
  }
  const labels = [0, 1].map((i) =>
    graphic(1024, 256, (c) => {
      c.fillStyle = '#101822'
      c.fillRect(0, 0, 1024, 256)
      c.fillStyle = i ? '#ff9761' : '#66faff'
      c.fillRect(0, 0, 12, 256)
      c.font = '900 188px sans-serif'
      c.fillText(i ? '01' : '02', 38, 195)
      c.fillStyle = '#e6f4f6'
      c.font = 'bold 92px sans-serif'
      c.fillText(i ? 'EAST' : 'WEST', 318, 124)
      c.font = 'bold 30px monospace'
      c.fillText('PRISM  /  TRANSIT HALL', 324, 192)
      c.lineWidth = 17
      c.strokeStyle = i ? '#ff9761' : '#66faff'
      for (let j = 0; j < 2; j++) {
        c.beginPath()
        c.moveTo(820 + j * 63, 64)
        c.lineTo(879 + j * 63, 126)
        c.lineTo(820 + j * 63, 188)
        c.stroke()
      }
      for (let y = 0; y < 256; y += 4) {
        c.fillStyle = '#07122044'
        c.fillRect(0, y, 1024, 1)
      }
    }),
  )
  const stencils = ['PX–407','HL–028','PX–713','TX–119'].map((serial) => {
    const label = graphic(512, 192, (c) => {
    c.fillStyle = '#1f262c'
    c.fillRect(0, 0, 512, 192)
    c.fillStyle = '#dedbd0'
    c.font = 'bold 77px monospace'
    c.fillText(serial, 22, 90)
    c.font = 'bold 23px monospace'
    c.fillText('TRANSIT   /   FREIGHT', 24, 136)
    for (let i = 0; i < 38; i++) c.fillRect(343 + 4 * i, 34, rand() * 3, 100)
    c.fillStyle = '#f3ac39'
    c.fillRect(24, 155, 470, 10)
    for (let i = 0; i < 1300; i++) {
      c.fillStyle = '#141b22aa'
      c.fillRect(rand() * 512, rand() * 192, rand() * 6, rand() * 3)
    }
    })
    return new T.MeshStandardMaterial({map: label.map, roughness: .72})
  })
  const service = graphic(512, 768, (c) => {
    c.fillStyle = '#172029'
    c.fillRect(0, 0, 512, 768)
    c.fillStyle = '#39454d'
    c.fillRect(8, 8, 496, 752)
    c.fillStyle = '#1a2125'
    c.fillRect(25, 25, 462, 718)
    for (let i = 0; i < 25; i++) {
      c.fillStyle = '#485158'
      c.fillRect(43, 46 + 11 * i, 425, 6)
      c.fillStyle = '#879093'
      c.fillRect(43, 46 + 11 * i, 425, 1)
    }
    c.fillStyle = '#e9af54'
    c.fillRect(43, 350, 425, 50)
    c.fillStyle = '#11181c'
    c.font = 'bold 34px monospace'
    c.fillText('⚠  HIGH VOLTAGE', 69, 386)
    c.fillStyle = '#bbc6ce'
    c.font = 'bold 109px monospace'
    c.fillText('07', 43, 536)
    c.font = '23px monospace'
    c.fillText('GRID  /  ACCESS', 46, 583)
    for (let k = 0; k < 4; k++) {
      c.fillStyle = k < 3 ? '#56ffe0' : '#ec5f33'
      c.fillRect(415, 454 + 34 * k, 28, 12)
    }
    c.fillStyle = '#080f13'
    c.fillRect(42, 624, 425, 93)
    c.fillStyle = '#576369'
    c.fillRect(52, 665, 406, 8)
  })
  const poster = graphic(512, 1024, (c) => {
    const grad = c.createLinearGradient(0, 0, 440, 1024)
    grad.addColorStop(0, '#142343')
    grad.addColorStop(0.52, '#d23c50')
    grad.addColorStop(1, '#ffac57')
    c.fillStyle = grad
    c.fillRect(0, 0, 512, 1024)
    c.fillStyle = '#ffdd9a'
    c.beginPath()
    c.arc(256, 440, 171, 0, Math.PI * 2)
    c.fill()
    for (let i = 0; i < 18; i++) {
      c.fillStyle = '#c5374b'
      c.fillRect(0, 445 + i * 10, 512, 1 + i * 0.39)
    }
    for (let j = 0; j < 4; j++) {
      c.fillStyle = ['#8e3455', '#582443', '#331d39', '#161830'][j]
      c.beginPath()
      c.moveTo(0, 1024)
      for (let x = 0; x < 520; x += 4)
        c.lineTo(
          x,
          515 + j * 61 + 69 * Math.sin(x * 0.012 + j * 2) + 14 * rand(),
        )
      c.lineTo(512, 1024)
      c.fill()
    }
    c.fillStyle = '#fff4da'
    c.font = '900 102px sans-serif'
    c.fillText('SOLAR', 38, 147)
    c.font = 'bold 26px monospace'
    c.fillText('O R B I T A L    L I N E', 45, 201)
    c.font = 'bold 39px monospace'
    c.fillText('PX    /    24:07', 43, 950)
    for (let i = 0; i < 1024; i += 5) {
      c.fillStyle = '#13203536'
      c.fillRect(0, i, 512, 1)
    }
  })

  for (const [index, { x, z, w, d, h }] of exchange.entries()) {
    const c = z < 0 ? pink : cyan
    const big = h > 3
    box(x, h / 2, z, w - 0.04, h, d - 0.04, ink, rounded)
    box(x, 0.12, z, w + 0.05, 0.24, d + 0.05, steel, rounded)
    if (!big) {
      const paint = (h > 2
        ? [0x487079,0x937755,0xa9452b,0x537070]
        : [0x8d583b,0xc08337,0x87856a,0xa64429])[index%4]
      const start = panels.length
      box(x, h * 0.5, z, w - 0.02, h - 0.26, d, paint, panels)
      box(x, h - 0.085, z, w + 0.04, 0.17, d + 0.04, steel, rounded)
      for (let i = 0; i < 5; i++)
        box(x, h + 0.007, z + (i - 2) * d * 0.16, w - 0.36, 0.016, 0.055, ink)
      for (const side of [-1, 1]) {
        const face = z + (side * d) / 2
        for (const k of [-1, 1]) {
          const end = x + k * (w / 2 - 0.13)
          box(end, h * 0.5, z, 0.23, h + 0.02, d + 0.08, steel, rounded)
          for (const y of [0.27, h - 0.24])
            box(end, y, face + side * 0.043, 0.16, 0.104, 0.026, ink)
          box(
            end,
            h * 0.54,
            face + side * 0.045,
            0.039,
            h * 0.14,
            0.024,
            c,
            lights,
          )
          box(
            x + (k * w) / 2,
            h * 0.5,
            z + side * d * 0.32,
            0.06,
            h - 0.07,
            0.18,
            ink,
          )
        }
        const count = Math.floor((w - 0.5) / 0.24)
        for (let i = 0; i < count; i++) {
          const u = x + (i - (count - 1) * 0.5) * 0.24
          box(u, h * 0.5, face, 0.128, h - 0.315, 0.073, paint, panels)
        }
        box(x, 0.21, face + side * 0.03, w - 0.46, 0.073, 0.06, ink)
        box(x, h - 0.17, face + side * 0.034, w - 0.47, 0.058, 0.04, silver)
        // Recessed latch plates and zinc lock bars catch the setting sun.
        for (const k of [-1, 1]) {
          const a = x + k * (w / 2 - 0.325)
          box(
            a,
            h * 0.52,
            face + side * 0.068,
            0.048,
            h * 0.8,
            0.056,
            silver,
            rounded,
          )
          for (const y of [0.24, h - 0.22, h*.43]) {
            box(a, y, face + side * 0.071, 0.122, 0.085, 0.076, steel, rounded)
            box(a, y, face + side * 0.108, 0.046, 0.032, 0.026, silver)
          }
          box(a-k*.13,h*.43,face+side*.105,.255,.039,.035,silver,rounded)
          box(a-k*.23,h*.43,face+side*.108,.095,.058,.039,ink,rounded)
        }
        const badge = x - side * w * .265
        const plate = sign(stencils[index%4], badge, h * 0.54, face + side * 0.049, Math.min(.79,w*.18), Math.min(.30,w*.068), side)
        plate.receiveShadow = true
        for (let k = 0; k < 5; k++)
          box(
            x + side * (w / 2 - 0.47 - k * 0.11),
            0.34,
            face + side * 0.055,
            0.068,
            0.17,
            0.023,
            k % 2 ? ink : 0xffbb33,
            metal,
            -0.36,
          )
        box(x + (side * w) / 2, h * 0.55, z, 0.06, h * 0.48, d * 0.5, ink)
        for (let i = 0; i < 5; i++)
          box(
            x + side * (w / 2 + 0.04),
            h * (0.39 + i * 0.08),
            z,
            0.052,
            0.035,
            d * 0.45,
            steel,
          )
      }
      for (let j = start; j < panels.length; j++) crates.push(x,1/w,1/h,index%4)
      continue
    }
    // Glass concourse, recessed service shutters and a louvered mechanical story.
    for (const side of [-1, 1]) {
      const wall = x + side * (w / 2 + 0.095)
      for (const u of [-0.29, 0.21]) {
        const panel = sign(service, wall, 1.38, z + u * d, 0.76, 1.14, 1)
        panel.rotation.y = (side * Math.PI) / 2
        for (const k of [-1, 1]) {
          box(
            wall,
            0.53,
            z + u * d + 0.22 * k,
            0.057,
            0.62,
            0.057,
            steel,
            rounded,
          )
          box(wall, 0.42, z + u * d + 0.22 * k, 0.066, 0.054, 0.07, silver)
        }
      }
      // Slatted strip windows and a service chase along each side.
      for (let i = 0; i < 4; i++) {
        box(
          wall,
          2.17 + i * 0.065,
          z,
          0.072,
          0.032,
          d - 0.14,
          i === 2 ? steel : ink,
        )
      }
      for (let i = 0; i < 3; i++) {
        box(
          wall,
          1.28,
          z + d * 0.4 - i * 0.12,
          0.094,
          2.38,
          0.079,
          i === 1 ? 0xae6a35 : steel,
          rounded,
        )
      }
      for (const y of [0.49, 1.99])
        box(
          wall + 0.041 * side,
          y,
          z + d * 0.4 - 0.12,
          0.06,
          0.047,
          0.45,
          silver,
        )
    }
    box(x, h - 0.16, z, w + 0.5, 0.32, d + 0.5, 0xd8d5c9, precast)
    box(x, 2.64, z, w + 0.44, 0.27, d + 0.44, steel)
    box(x, 2.48, z, w + 0.46, 0.046, d + 0.46, c, lights)
    for (const side of [-1, 1]) {
      const face = z + (side * d) / 2
      box(x, 1.31, face, w - 0.44, 2.22, 0.04, steel)
      for (let k = 0; k < 18; k++)
        box(
          x,
          0.34 + k * 0.117,
          face + side * 0.037,
          w - 0.56,
          0.031,
          0.055,
          ink,
        )
      for (const k of [-1, 1]) {
        box(x + k * (w / 2 - 0.12), h / 2, face, 0.24, h, 0.15, 0xf9f1dd, precast)
        box(
          x + k * (w / 2 - 0.42),
          1.36,
          face + side * 0.084,
          0.06,
          1.88,
          0.05,
          amber,
          lights,
        )
      }
      for (const k of [-1, 1]) {
        box(
          x + k * (w / 2 - 0.49),
          0.23,
          face + side * 0.07,
          0.6,
          0.33,
          0.095,
          steel,
          rounded,
        )
        for (let j = 0; j < 4; j++)
          box(
            x + k * (w / 2 - 0.68 + 0.132 * j),
            0.23,
            face + side * 0.121,
            0.064,
            0.21,
            0.021,
            0xecad49,
            metal,
            -0.44,
          )
      }
      box(x, h * 0.5 + 1.2, face, w - 0.54, h - 2.81, 0.055, 0x62839b, glass)
      box(
        x + (side * w) / 2,
        h * 0.5 + 1.2,
        z,
        0.05,
        h - 2.81,
        d - 0.3,
        0x486981,
        glass,
      )
      for (let j = 0; j < 9; j++) {
        const u = z + d * (j / 8 - 0.5)
        box(x + (side * w) / 2, h / 2, u, 0.14, h, 0.107, silver)
        if (j === 8) continue
        box(
          x + (side * w) / 2,
          1.4,
          u + d / 16,
          0.05,
          2.05,
          d / 8 - 0.08,
          j % 3 ? 0xd2d0c9 : 0xaaa69e,
          precast,
        )
        if (j % 3 === 1)
          box(
            x + side * (w / 2 + 0.037),
            1.41,
            u + d / 16,
            0.03,
            1.94,
            0.034,
            c,
            lights,
          )
      }
      for (let k = 1; k < 6; k++)
        box(x + w * (k / 6 - 0.5), h / 2 + 1.24, face, 0.06, h - 2.6, 0.09, ink)
      if (h > 4) {
        sign(
          labels[Number(x > 0)],
          x,
          3.29,
          face + side * 0.082,
          3.92,
          0.98,
          side,
        )
        box(x, 3.81, face + side * 0.08, 4.12, 0.044, 0.15, 0xffedbc, lights)
        for (let k = 0; k < 3; k++) {
          const u = x + side * (w * 0.5 - 0.35 - 0.12 * k)
          box(u, h + 0.66, z, 0.048, 1.32, 0.048, steel)
        }
      }
      if (h > 5)
        for (let j = 0; j < 9; j++)
          box(
            x,
            4.22 + j * 0.16,
            face + side * 0.052,
            w - 0.58,
            0.066,
            0.12,
            steel,
          )
      halo(x + side * (w / 2 - 0.4), 2.41, face + side * 0.21, 1.42, c)
      box(x + side * 0.86, h + 0.48, z, 1.42, 0.86, 2.1, steel, rounded)
      for (let k = 0; k < 5; k++)
        box(
          x + side * 0.86,
          h + 0.21 + k * 0.13,
          z + 1.06,
          1.21,
          0.069,
          0.035,
          ink,
        )
    }
  }
  // A backlit office atlas keeps the skyline to one instanced draw.
  const shafts = new T.Group()
  const shaftGeo = new T.CylinderGeometry(0.58, 2.24, 6.85, 24, 1, true)
  const shaftMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 v;varying vec3 N,V;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        v=uv;N=normalMatrix*normal;V=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `varying vec2 v; varying vec3 N,V;
      void main(){
        float falloff=pow(v.y,3.)*pow(max(dot(normalize(N),normalize(V)),0.),2.);
        gl_FragColor=vec4(1.,.78,.5,falloff*.19);
      }`,
  })
  scene.add(shafts)
  const windows = graphic(512, 1024, (g) => {
    g.fillStyle = '#101925'
    g.fillRect(0, 0, 512, 1024)
    for (let j = 0; j < 48; j++) {
      const occupied = rand()
      for (let i = 0; i < 16; i++) {
        const lit = rand() * occupied > 0.56
        g.fillStyle = lit ? (rand() < 0.51 ? '#ffbf80' : '#a3cce0') : '#354459'
        g.globalAlpha = 0.28 + rand() * 0.68
        g.fillRect(i * 32 + 2, j * 21 + 2, 28, 14)
        g.fillStyle = '#121b26'
        g.fillRect(i * 32 + 2, j * 21 + 10, 28, 6)
        if (rand() < 0.55) g.fillRect(i * 32 + 16, j * 21, 2, 19)
      }
    }
  })
  for (const side of [-1, 1]) {
    const tint = side < 0 ? pink : cyan
    box(16.25 * side, 1, 0, 0.5, 2, 61, 0xdcd9cb, precast)
    box(16.25 * side, 2, 0, 0.56, 0.055, 61, tint, lights)
    box(0, 2.5, 30.25 * side, 32, 5, 0.5, ink)
    for (let j = -7; j <= 7; j++) {
      box(16.05 * side, 1, j * 4, 0.25, 2.14, 0.27, silver)
      box(j * 2, 2.4, 30.04 * side, 1.93, 4.78, 0.17, 0xd1cebf, precast)
      box(j * 2, 4.65, 29.94 * side, 1.86, 0.08, 0.045, tint, lights)
    }
    // Framed rail decks, overhead signal lamps and tension wires.
    const z = side * 6
    for (const k of [-1, 1]) {
      box(0, 7.8, z + k * 0.71, 36, 0.48, 0.27, ink)
      box(0, 7.77, z + k * 0.856, 36, 0.045, 0.04, tint, lights)
      box(0, 8.49, z + k * 0.77, 36, 0.043, 0.04, silver)
      box(k * 17, 3.9, z, 1.45, 7.8, 1.45, steel)
      for (let i = -11; i <= 11; i++)
        box(i * 1.5, 8.2, z + k * 0.77, 0.05, 0.65, 0.047, silver)
    }
    for (let i = -17; i <= 17; i++) box(i, 7.88, z, 0.12, 0.2, 1.44, steel)
    for (const x of [-12, -4, 4, 12]) {
      box(x, 7.58, z, 1.6, 0.14, 1.55, steel)
      box(x, 7.49, z, 1.24, 0.06, 1.16, 0xffdd95, lights)
      halo(x, 7.39, z, 2.35, amber)
      const shaft = new T.Mesh(shaftGeo, shaftMat)
      shaft.position.set(x, 4.06, z)
      shafts.add(shaft)
    }
    for (let line = 0; line < 3; line++) {
      const sag = (u: number) => 7.3 + line * 0.28 - (1 - u * u) * 1.84
      for (let i = -12; i < 12; i++) {
        const y = sag(i / 12),
          dy = sag((i + 1) / 12) - y
        box(
          i * 1.5 + 0.75,
          y + dy / 2,
          side * (13 + line * 0.26),
          Math.hypot(1.5, dy) + 0.01,
          0.027,
          0.027,
          ink,
          far,
          Math.atan2(dy, 1.5),
        )
      }
    }
    for (let i = -6; i <= 6; i++) {
      for (const outer of [false, true]) {
        const x = outer ? side * (30 + rand() * 12) : i * 9
        const z = outer ? i * 8 : side * (39 + rand() * 13)
        const h = outer
          ? 13 + rand() * 44
          : Math.abs(i) < 3
            ? 6 + rand() * 9
            : 17 + rand() * 36
        const w = 6 + rand() * 3.8
        const style = Math.abs(i + (outer ? 2 : 0) + (side > 0 ? 1 : 0)) % 4
        box(
          x,
          h / 2,
          z,
          w,
          h,
          6,
          [0xa6c4da, 0xffe4ca, 0xcbcfe3, 0x8d9eac][style],
          towers,
        )
        if (style === 0) {
          box(x, h + 2, z, w * 0.65, 4, 4.5, 0x3a5060, far)
          box(x, h + 4.1, z, w * 0.68, 0.12, 4.58, amber, lights)
        } else if (style === 1) {
          for (let j = -2; j <= 2; j++)
            box(x + j * w * 0.19, h * 0.5, z, 0.16, h, 6.12, 0x334453, far)
        } else if (style === 2) {
          for (let y = 3; y < h; y += 4.2)
            box(x, y, z, w + 0.28, 0.37, 6.26, 0x202c37, far)
        } else {
          box(x + 0.26 * w, h * 0.5, z, w * 0.24, h, 6.11, 0x1a2430, far)
          box(x + 0.26 * w, h * 0.8, z, 0.045, h * 0.4, 6.14, tint, lights)
        }
        box(x, h + 0.4, z, w * 0.84, 0.88, 5.1, steel, far)
        for (let j = 0; j < 4; j++) {
          const a = x + (rand() - 0.5) * w * 0.7,
            r = rand() * 4 + 0.4
          box(a, h + r / 2, z, 0.086, r, 0.086, ink, far)
          box(a, h + r, z, 0.13, 0.15, 0.13, pink, lights)
        }
        box(x - w * 0.39, h * 0.5, z - 3.04 * side, 0.23, h, 0.12, steel, far)
        if (i % 3 === 0)
          box(
            x + w * 0.41,
            h * 0.7,
            z - 3.06 * side,
            0.075,
            h * 0.54,
            0.075,
            tint,
            lights,
          )
      }
    }
    for (let i = -3; i <= 3; i++) {
      const x = i * 10 + 2,
        h = 16 + 23 * Math.abs(Math.sin(i * 2.83 + side))
      box(x, h / 2, side * 72, 8.1, h, 8, 0xabbdce, towers)
      box(x, h + 1, side * 72, 7, 2, 5, steel, far)
      for (let n = 0; n < 3; n++) {
        const mast = 2 + Math.abs(Math.sin(i * 2 + n * 8)) * 5
        box(x + n * 0.7, h + mast / 2, side * 72, 0.15, mast, 0.15, ink, far)
        box(x + n * 0.7, h + mast, side * 72, 0.32, 0.26, 0.32, pink, lights)
      }
    }
    for (const k of [-1, 1]) {
      const x = k * 14.3,
        z = side * 32
      box(x, 7.8, z, 3.5, 5.7, 0.31, ink, far)
      sign(poster, x, 7.8, z - side * 0.17, 3.18, 5.46, -side)
      box(x, 3.5, z, 0.28, 7, 0.27, steel, far)
    }
  }
  batch(towers, skyline(windows.map!))
  batch(far, new T.MeshStandardMaterial({ roughness: 0.8 }))
  const frame = cladding({map:floor.steel, normalMap:floor.steelNormal, arm:floor.steelArm}, 'frame')
  const bevel = new RoundedBoxGeometry(1, 1, 1, 1, 0.029)
  batch(metal, frame)
  batch(rounded, frame, bevel)
  batch(precast, cladding(surfaces.concrete,'precast'))
  const flutes = new RoundedBoxGeometry(1, 1, 1, 1, 0.075)
  flutes.setAttribute('crate',new T.InstancedBufferAttribute(new Float32Array(crates),4))
  batch(panels, cladding(surfaces.cargo,'paint'), flutes)
  const panes = new T.MeshStandardMaterial({
    metalness: 0.71,
    roughness: 0.24,
    envMapIntensity: 1.4,
  })
  panes.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 locationWS;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
    #include <project_vertex>
    locationWS=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;`,
      )
    shader.fragmentShader =
      'varying vec3 locationWS;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
    vec2 office=vec2(locationWS.x+locationWS.z,locationWS.y);
    float bay=fract(sin(floor(office.x)*18.52)*133.9);
    float blinds=smoothstep(.56,.72,fract(office.y*9.));
    float lamp=smoothstep(.42,.485,fract(office.y*.61))*(1.-smoothstep(.50,.54,fract(office.y*.61)));
    outgoingLight*=.52+.23*bay;
    outgoingLight+=vec3(.98,.54,.22)*step(.53,bay)*(.065+.046*blinds+lamp*.42);
    #include <opaque_fragment>`,
      )
  }
  batch(glass, panes)
  batch(lights, new T.MeshBasicMaterial({ toneMapped: false }))
  const core = new T.Mesh(
    new T.OctahedronGeometry(1.49),
    new T.MeshStandardMaterial({
      color: 0x5385a2,
      metalness: 0.89,
      roughness: 0.11,
      flatShading: true,
      envMapIntensity: 2.8,
    }),
  )
  core.position.y = 4.7
  scene.add(core)
  core.add(
    new T.LineSegments(
      new T.EdgesGeometry(core.geometry),
      new T.LineBasicMaterial({ color: 0xc0faff, toneMapped: false }),
    ),
  )
  for (const dir of [-1, 1]) {
    const ring = new T.Mesh(
      new T.TorusGeometry(2.11, 0.047, 10, 92),
      new T.MeshBasicMaterial({
        color: dir > 0 ? cyan : pink,
        toneMapped: false,
      }),
    )
    ring.rotation.x = 1.57 + dir * 0.48
    core.add(ring)
    const brace = new T.Mesh(
      new T.TorusGeometry(2.22, 0.061, 10, 92),
      new T.MeshStandardMaterial({
        color: 0x748897,
        roughness: 0.28,
        metalness: 0.73,
      }),
    )
    ring.add(brace)
  }
  // Nested light rails trace the edges of the magnetic suspension frame.
  const edges = new T.EdgesGeometry(core.geometry)
  for (const side of [-1, 1]) {
    const wire = new T.LineSegments(
      edges,
      new T.LineBasicMaterial({
        color: side < 0 ? cyan : pink,
        toneMapped: false,
      }),
    )
    wire.scale.setScalar(1.08)
    wire.rotation.y = side * 0.065
    core.add(wire)
    halo(0, 4.7 + 1.48 * side, 0, 2.1, side > 0 ? cyan : pink)
  }
  const vents: Array<{ puff: T.Sprite; x: number; z: number; phase: number }> =
    []
  for (const side of [-1, 1])
    for (const k of [-1, 1]) {
      const x = k * 10.45,
        z = side * 9.2
      for (let i = 0; i < 3; i++) {
        const puff = new T.Sprite(
          new T.SpriteMaterial({
            map: smoke,
            transparent: true,
            opacity: 0.25,
            depthWrite: false,
            color: 0xb8d9ee,
          }),
        )
        scene.add(puff)
        vents.push({ puff, x, z, phase: i / 3 + (k + side) * 0.11 + 1 })
      }
    }
  const beacon = new T.PointLight(0x53ddff, 26, 7)
  beacon.position.set(0, 3.28, 0)
  scene.add(beacon)
  let quality = -1
  return {
    scene,
    render(
      gl: T.WebGLRenderer,
      cam: T.PerspectiveCamera,
      q: number,
      time: number,
      reduced: boolean,
    ) {
      if (q !== quality) {
        key.castShadow = q > 0
        key.shadow.radius = [1,1.35,2.15,3.1][q]
        const size = [512, 1024, 2048, 3072][q]
        if (key.shadow.mapSize.x !== size) {
          key.shadow.mapSize.set(size, size)
          key.shadow.map?.dispose()
          key.shadow.map = null
          key.shadow.needsUpdate = true
        }
        beacon.intensity = q ? 26 : 0
        shafts.visible = q >= 2
        quality = q
      }
      for (const { puff, x, z, phase } of vents) {
        puff.visible = q >= 2 && !reduced
        if (!puff.visible) continue
        const f = (time * 0.37 + phase) % 1
        puff.position.set(x + f * 0.52, 0.1 + f * 1.6, z + 0.23 * f)
        puff.material.opacity = 0.29 * Math.sin(f * Math.PI)
        puff.material.rotation = f * 1.73 + phase
        puff.scale.setScalar(0.8 + f * 2.35)
      }
      core.rotation.y = reduced ? 0.32 : time * 0.38
      draw(gl, cam, q)
    },
  }
}
