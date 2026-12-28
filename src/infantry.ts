import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Enemy, EventFX, State } from './types'

const V = T.Vector3
const silverPlate = 0xa7a99d,
  cloth = 0x555341,
  armor = 0x32393a,
  rubber = 0x1c2022,
  webbing = 0x82735a
const colors = { standard: 0xe75021, scout: 0x68bad0, heavy: 0xffad30 }

// Bake small uniform details into one shared mesh per moving segment.
function tailor(material: T.Material) {
  const parts: T.BufferGeometry[] = []
  function add(
    g: T.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
  ) {
    const c = new T.Color(color)
    const data = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < data.length; i += 3) c.toArray(data, i)
    g.setAttribute('color', new T.BufferAttribute(data, 3))
    parts.push(g.translate(x, y, z))
  }
  function oval(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    add(new T.SphereGeometry(1, 14, 10).scale(w, h, d), c, x, y, z)
  }
  function box(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    add(new T.BoxGeometry(w, h, d), c, x, y, z)
  }
  function link(c: number, a: number[], b: number[], r: number, end = r) {
    const start = new V(...a),
      delta = new V(...b).sub(start)
    const mid = start.addScaledVector(delta, 0.5)
    const g = new T.CylinderGeometry(end, r, delta.length(), 12)
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(new V(0, 1, 0), delta.normalize()),
    )
    add(g, c, mid.x, mid.y, mid.z)
  }
  // Vary the cross-section along a garment instead of joining rigid shells.
  function garment(
    c: number,
    x: number,
    z: number,
    depth: number,
    profile: number[][],
  ) {
    const points = profile.map(([y, r]) => new T.Vector2(r, y))
    add(new T.LatheGeometry(points, 18).scale(1, 1, depth), c, x, 0, z)
  }
  function finish() {
    const mesh = new T.Mesh(mergeGeometries(parts), material)
    mesh.castShadow = mesh.receiveShadow = true
    parts.length = 0
    return mesh
  }
  return { oval, box, link, garment, finish }
}

function uniform(kind: NonNullable<Enemy['kind']>, material: T.Material) {
  const { oval, box, link, garment, finish } = tailor(material)
  const trim = colors[kind],
    heavy = kind === 'heavy'
  const fabric = kind === 'scout' ? 0x53666c : heavy ? 0x49443e : 0x68695e
  const rig = heavy ? 0xb38b54 : 0x726c52
  // Torso origin is at the hips. Local +Z is the direction of fire.
  oval(fabric, 0, 0.24, 0, 0.216, 0.345, 0.148)
  oval(armor, 0, 0.32, 0, heavy ? 0.276 : 0.238, 0.249, 0.177)
  box(rubber, 0, 0.3, -0.155, 0.31, 0.38, 0.14)
  box(webbing, 0, 0.27, -0.226, 0.27, 0.19, 0.045)
  box(armor, 0, 0.285, 0.143, 0.34, 0.25, 0.081)
  for (let row = 0; row < 4; row++)
    box(rig, 0, 0.29 + row * 0.042, 0.19, 0.329, 0.032, 0.025)
  box(rubber, 0.076, 0.375, 0.209, 0.113, 0.082, 0.025)
  box(silverPlate, 0.076, 0.375, 0.223, 0.087, 0.046, 0.01)
  box(fabric, 0.205, 0.057, 0.107, 0.127, 0.165, 0.115)
  box(rig, 0.205, 0.1, 0.17, 0.131, 0.061, 0.023)
  box(rubber, 0.205, 0.069, 0.186, 0.029, 0.067, 0.013)
  box(armor, -0.194, 0.122, 0.142, 0.09, 0.168, 0.067)
  for (let i = 0; i < 5; i++)
    box(webbing, -0.194, 0.125 + 0.014 * i, 0.18, 0.068, 0.006, 0.012)
  link(rubber, [-0.22, 0.168, 0.15], [-0.231, 0.39, 0.103], 0.008)
  garment(rig, 0, 0.022, 1, [
    [0.458, 0.08],
    [0.49, 0.171],
    [0.527, 0.183],
    [0.545, 0.156],
    [0.58, 0.17],
    [0.615, 0.118],
    [0.618, 0],
  ])
  oval(rubber, 0, 0.027, 0, 0.221, 0.077, 0.161)
  for (const side of [-1, 1]) {
    box(webbing, side * 0.138, 0.375, 0.138, 0.057, 0.228, 0.063)
    box(rubber, side * 0.211, 0.06, 0, 0.08, 0.15, 0.14)
    for (let i = 0; i < 2; i++) {
      const x = side * (0.046 + 0.09 * i)
      box(fabric, x, 0.185, 0.184, 0.081, 0.147, 0.058)
      box(webbing, x, 0.221, 0.216, 0.075, 0.036, 0.012)
    }
    oval(fabric, side * 0.224, 0.423, 0, 0.104, 0.122, 0.118)
    const shoulder = side * (heavy ? 0.252 : 0.228)
    const shell = heavy || (kind === 'standard' && side === -1)
    if (shell) {
      garment(armor, shoulder, 0, 1.18, [
        [0.306, 0.078],
        [0.322, 0.113],
        [0.415, 0.109],
        [0.491, 0.095],
        [0.527, 0.056],
        [0.536, 0],
      ])
      garment(rig, shoulder, 0, 1.2, [
        [0.32, 0.114],
        [0.336, 0.116],
      ])
      box(rubber, shoulder, 0.406, 0.128, 0.094, 0.074, 0.017)
      box(
        heavy ? 0x9c4729 : 0x6d7266,
        shoulder,
        0.407,
        0.14,
        0.078,
        0.054,
        0.01,
      )
      link(
        silverPlate,
        [shoulder - 0.017, 0.39, 0.148],
        [shoulder + 0.013, 0.422, 0.148],
        0.006,
      )
    } else {
      link(
        webbing,
        [shoulder, 0.412, 0.015],
        [shoulder, 0.372, 0.04],
        0.102,
        0.099,
      )
    }
    link(rig, [side * 0.108, 0.44, 0.177], [side * 0.155, 0.533, 0.079], 0.031)
    for (let j = 0; j < 2; j++) {
      const u = side * (0.046 + j * 0.09)
      box(rubber, u, 0.159, 0.217, 0.034, 0.081, 0.014)
      box(silverPlate, u, 0.169, 0.226, 0.027, 0.022, 0.008)
    }
    if (heavy) box(armor, side * 0.23, 0.23, 0.035, 0.095, 0.245, 0.162)
  }
  // A recessed face mask under a folded hood, or a reinforced helmet and visor.
  oval(rubber, 0, 0.679, 0.064, 0.122, 0.155, 0.133)
  if (heavy) {
    garment(armor, 0, 0.04, 1.11, [
      [0.706, 0.122],
      [0.753, 0.158],
      [0.797, 0.15],
      [0.846, 0.124],
      [0.88, 0.079],
      [0.892, 0],
    ])
    garment(webbing, 0, 0.04, 1.12, [
      [0.744, 0.158],
      [0.76, 0.161],
      [0.771, 0.157],
    ])
    box(rubber, 0, 0.807, 0.201, 0.056, 0.104, 0.041)
    box(rig, 0, 0.812, 0.226, 0.036, 0.071, 0.012)
    for (const side of [-1, 1]) {
      oval(armor, side * 0.13, 0.693, 0.055, 0.041, 0.079, 0.069)
      link(
        rubber,
        [side * 0.124, 0.698, 0.088],
        [side * 0.062, 0.59, 0.167],
        0.017,
      )
    }
    oval(0x71563d, 0, 0.688, 0.128, 0.12, 0.086, 0.09)
    oval(0xc4975e, 0, 0.719, 0.146, 0.111, 0.024, 0.078)
  } else {
    garment(fabric, 0, 0.014, 1.05, [
      [0.497, 0.108],
      [0.54, 0.183],
      [0.57, 0.168],
      [0.601, 0.18],
      [0.66, 0.161],
      [0.75, 0.153],
      [0.825, 0.13],
      [0.87, 0.085],
      [0.884, 0],
    ])
    oval(rubber, 0, 0.69, 0.118, 0.143, 0.146, 0.096)
    oval(armor, 0, 0.648, 0.167, 0.089, 0.083, 0.065)
    oval(0x4c5356, 0, 0.723, 0.162, 0.115, 0.046, 0.065)
    for (const side of [-1, 1]) {
      link(fabric, [0, 0.817, 0.17], [side * 0.102, 0.793, 0.172], 0.025)
      link(
        fabric,
        [side * 0.102, 0.793, 0.172],
        [side * 0.142, 0.659, 0.151],
        0.025,
        0.021,
      )
      link(
        fabric,
        [side * 0.142, 0.659, 0.151],
        [side * 0.064, 0.568, 0.165],
        0.021,
        0.034,
      )
      for (let j = 0; j < 3; j++)
        box(rubber, side * 0.046, 0.632 + j * 0.014, 0.223, 0.046, 0.006, 0.009)
    }
  }
  link(armor, [-0.062, 0.716, 0.19], [-0.062, 0.716, 0.236], 0.034)
  box(trim, 0.145, 0.46, 0.167, 0.037, 0.027, 0.016)
  if (kind === 'scout')
    link(rubber, [0.18, 0.39, -0.2], [0.19, 0.86, -0.24], 0.009)
  if (heavy) {
    for (const side of [-1, 1]) {
      link(rig, [side * 0.05, 0.871, 0.11], [side * 0.093, 0.765, 0.17], 0.011)
      link(
        silverPlate,
        [side * 0.029, 0.753, 0.212],
        [side * 0.128, 0.742, 0.132],
        0.008,
      )
      box(webbing, side * 0.11, 0.641, 0.154, 0.029, 0.073, 0.021)
    }
    link(armor, [0.138, 0.779, 0.033], [0.138, 0.779, 0.181], 0.031)
    link(silverPlate, [0.138, 0.779, 0.181], [0.138, 0.779, 0.192], 0.021)
    link(rubber, [0.19, 0.305, -0.18], [0.24, 0.871, -0.228], 0.009)
  } else {
    for (const side of [-1, 1]) {
      link(
        webbing,
        [side * 0.025, 0.8, 0.194],
        [side * 0.125, 0.767, 0.176],
        0.007,
      )
      link(
        0x75797a,
        [side * 0.012, 0.726, 0.226],
        [side * 0.096, 0.743, 0.198],
        0.008,
      )
      link(
        armor,
        [side * 0.048, 0.519, 0.178],
        [side * 0.157, 0.574, 0.128],
        0.017,
      )
    }
    if (kind === 'scout') {
      // A high radio pack, whip and asymmetric hood tail distinguish runners.
      box(fabric, 0.22, 0.375, -0.17, 0.164, 0.384, 0.184)
      link(rubber, [0.26, 0.455, -0.18], [0.351, 0.915, -0.22], 0.009)
      link(webbing, [0.26, 0.455, -0.18], [0.294, 0.632, -0.196], 0.021)
      link(fabric, [-0.09, 0.547, -0.084], [-0.32, 0.262, -0.265], 0.076, 0.02)
    }
  }
  link(
    kind === 'scout' ? 0xb9a484 : webbing,
    [0.148, 0.491, 0.18],
    [-0.176, 0.143, 0.238],
    0.025,
  )
  link(rubber, [0.078, 0.418, 0.208], [0.002, 0.333, 0.222], 0.032)
  box(rig, -0.146, 0.146, 0.227, 0.117, 0.125, 0.055)
  box(webbing, -0.146, 0.182, 0.261, 0.122, 0.047, 0.021)
  box(armor, -0.147, 0.15, 0.275, 0.031, 0.047, 0.012)
  link(silverPlate, [0.141, 0.499, 0.196], [-0.184, 0.15, 0.253], 0.005)
  box(0xc8bba1, 0.046, 0.374, 0.249, 0.052, 0.041, 0.012)
  box(armor, 0.046, 0.374, 0.257, 0.033, 0.022, 0.006)
  oval(rig, 0.15, 0.213, 0.222, 0.046, 0.026, 0.012)
  if (heavy) {
    for (const side of [-1, 1]) {
      link(0xd0b385, [0, 0.741, 0.225], [side * 0.102, 0.731, 0.185], 0.007)
      link(webbing, [0, 0.632, 0.204], [side * 0.086, 0.652, 0.186], 0.009)
      for (let j = 0; j < 3; j++)
        box(
          0xc2ac88,
          side * 0.096,
          0.31 + 0.044 * j,
          0.207,
          0.117,
          0.007,
          0.008,
        )
    }
  }
  const body = finish()
  // Rotate the complete grip and weapon about the shoulder at low ready.
  for (const side of [-1, 1]) {
    const elbow = [
      side * (side < 0 ? 0.259 : 0.228),
      side < 0 ? 0.185 : 0.173,
      side < 0 ? 0.115 : 0.239,
    ]
    const hand = [side < 0 ? -0.103 : -0.061, 0.401, side < 0 ? 0.24 : 0.516]
    const start = [side * 0.23, 0.432, 0]
    link(fabric, start, elbow, 0.083, 0.066)
    link(fabric, elbow, hand, 0.074, 0.048)
    const at = (t: number) => elbow.map((v, j) => v + (hand[j] - v) * t)
    for (const t of [0.05, 0.16, 0.31, 0.55, 0.64])
      link(
        t === 0.31 ? rig : fabric,
        at(t),
        at(t + 0.08),
        0.083 - t * 0.034,
        0.071 - t * 0.031,
      )
    link(armor, at(0.69), at(0.82), 0.065, 0.058)
    link(webbing, at(0.76), at(0.8), 0.066)
    oval(fabric, elbow[0], elbow[1], elbow[2], 0.069, 0.071, 0.07)
    oval(
      armor,
      elbow[0] + side * 0.024,
      elbow[1] - 0.029,
      elbow[2],
      0.058,
      0.05,
      0.061,
    )
    oval(rubber, hand[0], hand[1], hand[2], 0.058, 0.056, 0.068)
  }
  // Stock, stepped receiver and a raised optic with a recessed front lens.
  const gunmetal = 0x646f73,
    edge = 0xb5b5a5
  box(armor, -0.103, 0.465, 0.078, 0.062, 0.124, 0.068)
  link(gunmetal, [-0.103, 0.49, 0.08], [-0.103, 0.49, 0.207], 0.032)
  link(armor, [-0.103, 0.426, 0.09], [-0.103, 0.461, 0.208], 0.016)
  box(armor, -0.103, 0.479, 0.287, 0.086, 0.105, 0.205)
  box(gunmetal, -0.103, 0.514, 0.287, 0.091, 0.034, 0.212)
  box(rubber, -0.103, 0.377, 0.354, 0.058, 0.155, 0.076)
  box(gunmetal, -0.103, 0.413, 0.354, 0.063, 0.036, 0.082)
  box(armor, -0.103, 0.543, 0.248, 0.079, 0.035, 0.102)
  link(gunmetal, [-0.103, 0.584, 0.194], [-0.103, 0.584, 0.297], 0.044)
  link(edge, [-0.103, 0.584, 0.296], [-0.103, 0.584, 0.308], 0.046)
  link(rubber, [-0.103, 0.584, 0.307], [-0.103, 0.584, 0.312], 0.036)
  link(0x538da0, [-0.103, 0.584, 0.311], [-0.103, 0.584, 0.314], 0.026)
  // Give the fore-end a narrow waist and expose its ribs above the top plane.
  link(rubber, [-0.103, 0.48, 0.373], [-0.103, 0.48, 0.668], 0.048, 0.038)
  for (const side of [-1, 1]) {
    box(gunmetal, -0.103 + side * 0.037, 0.487, 0.514, 0.014, 0.043, 0.248)
    for (let j = 0; j < 7; j++)
      box(
        rubber,
        -0.103 + side * 0.045,
        0.487,
        0.406 + j * 0.035,
        0.005,
        0.02,
        0.023,
      )
  }
  box(armor, -0.103, 0.527, 0.47, 0.05, 0.019, 0.327)
  for (let j = 0; j < 11; j++) {
    const z = 0.321 + j * 0.03
    box(gunmetal, -0.103, 0.543, z, 0.064, 0.017, 0.016)
    box(edge, -0.103, 0.552, z, 0.063, 0.004, 0.007)
  }
  for (const side of [-1, 1])
    link(
      gunmetal,
      [-0.103 + side * 0.028, 0.517, 0.629],
      [-0.103 + side * 0.023, 0.575, 0.629],
      0.008,
    )
  box(edge, -0.103, 0.548, 0.63, 0.009, 0.038, 0.01)
  link(armor, [-0.103, 0.48, 0.633], [-0.103, 0.48, 0.782], 0.022)
  link(gunmetal, [-0.103, 0.48, 0.747], [-0.103, 0.48, 0.807], 0.033)
  link(edge, [-0.103, 0.48, 0.793], [-0.103, 0.48, 0.803], 0.034)
  link(0x080908, [-0.103, 0.48, 0.807], [-0.103, 0.48, 0.812], 0.022)
  if (heavy) link(armor, [-0.103, 0.435, 0.592], [-0.103, 0.435, 0.774], 0.021)
  // The palm cups the underside. Each fingertip curls over the far edge.
  oval(0x625548, -0.092, 0.403, 0.519, 0.076, 0.045, 0.068)
  for (let j = 0; j < 4; j++) {
    const z = 0.473 + j * 0.03,
      top = 0.488 + 0.011 * Math.sin(j)
    link(0x8b7961, [-0.111, 0.407, z], [-0.161, 0.439, z], 0.015)
    link(0xb19c7d, [-0.161, 0.439, z], [-0.163, top, z], 0.014)
    link(0x736351, [-0.163, top, z], [-0.14, top + 0.017, z], 0.014)
    oval(armor, -0.174, 0.458, z, 0.006, 0.013, 0.011)
  }
  link(0x94846e, [-0.036, 0.411, 0.469], [-0.048, 0.492, 0.521], 0.022)
  link(0xb6a88a, [-0.048, 0.492, 0.521], [-0.065, 0.505, 0.562], 0.018)
  const arms = finish()
  arms.geometry.translate(0, -0.43, 0)
  arms.position.y = 0.43
  return { body, arms }
}

export function infantry(scene: T.Scene, gradient: T.Texture) {
  const weave = document.createElement('canvas')
  weave.width = weave.height = 128
  const brush = weave.getContext('2d')!
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      const v = 178 + (((x * 73) ^ (y * 59) ^ (x * y)) % 72)
      brush.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'
      brush.fillRect(x, y, 1, 1)
    }
  const texture = new T.CanvasTexture(weave)
  const mat = new T.MeshStandardMaterial({
    map: texture,
    bumpMap: texture,
    bumpScale: 0.0012,
    emissive: 0x161718,
    vertexColors: true,
    roughness: 0.76,
  })
  const jackets = {
    standard: uniform('standard', mat),
    scout: uniform('scout', mat),
    heavy: uniform('heavy', mat),
  }
  const { oval, box, garment, finish } = tailor(mat)
  garment(0xffffff, 0, 0, 1.06, [
    [-0.428, 0.072],
    [-0.387, 0.092],
    [-0.345, 0.087],
    [-0.297, 0.099],
    [-0.24, 0.094],
    [-0.153, 0.114],
    [-0.048, 0.117],
    [0, 0.1],
  ])
  garment(rubber, 0, 0, 1.08, [
    [-0.267, 0.1],
    [-0.235, 0.102],
  ])
  oval(cloth, 0, -0.04, 0, 0.115, 0.138, 0.115)
  box(webbing, 0, -0.208, 0.083, 0.147, 0.139, 0.057)
  const thigh = finish()
  garment(0xffffff, 0, 0, 1.08, [
    [-0.377, 0.064],
    [-0.322, 0.065],
    [-0.298, 0.084],
    [-0.274, 0.074],
    [-0.224, 0.086],
    [-0.171, 0.084],
    [-0.131, 0.096],
    [-0.088, 0.084],
    [0, 0.087],
  ])
  const shin = finish()
  // Keep rigid guards and boots separate from fabric UVs.
  garment(armor, 0, 0.057, 0.67, [
    [-0.105, 0.046],
    [-0.066, 0.083],
    [0.041, 0.087],
    [0.084, 0.057],
    [0.087, 0],
  ])
  for (let k = 0; k < 5; k++)
    box(0x69665b, 0, 0.036 - k * 0.021, 0.113, 0.102, 0.012, 0.012)
  const guard = finish()
  oval(rubber, 0, 0, 0, 0.074, 0.101, 0.084)
  oval(0x534c41, 0, -0.048, 0.064, 0.078, 0.059, 0.142)
  oval(rubber, 0, -0.087, 0.056, 0.082, 0.024, 0.154)
  for (let i = 0; i < 4; i++)
    box(webbing, 0, 0.035 - i * 0.017, 0.077 + i * 0.013, 0.081, 0.009, 0.01)
  const boot = finish()
  // Isolate patterned trousers from the matte chest rig and plate hardware.
  function trousers(palette: string[]) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = palette[0]
    ctx.fillRect(0, 0, 128, 128)
    let seed = 173
    const rand = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    for (let i = 0; i < 115; i++) {
      let x = rand() * 128,
        y = rand() * 128
      ctx.fillStyle = palette[1 + (i % 3)]
      for (let j = 0; j < 7; j++) {
        ctx.fillRect(x, y, rand() * 8 + 2, rand() * 6 + 1)
        x += rand() * 12 - 5
        y += rand() * 7 - 4
      }
    }
    const m = mat.clone()
    m.map = new T.CanvasTexture(canvas)
    m.map.colorSpace = T.SRGBColorSpace
    return m
  }
  const pants = {
    standard: trousers(['#393933', '#a44e32', '#5b5044', '#282c29']),
    scout: trousers(['#384247', '#8c543a', '#57686c', '#282c29']),
    heavy: trousers(['#59544b', '#49443e', '#605e56', '#363634']),
  }
  const lens = new T.Mesh(
    new T.SphereGeometry(0.021, 10, 8),
    new T.MeshBasicMaterial({ color: 0xff5324, toneMapped: false }),
  )
  const badge = new T.Mesh(
    new T.BoxGeometry(0.076, 0.029, 0.009),
    new T.MeshBasicMaterial({ color: 0x4ceaff, toneMapped: false }),
  )
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.65, 1.15),
    new T.MeshBasicMaterial({
      color: 0x160f0b,
      map: gradient,
      transparent: true,
      opacity: 1,
      depthWrite: false,
    }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.014
  function actor() {
    const node = new T.Group(),
      torso = jackets.standard.body.clone(),
      arms = jackets.standard.arms.clone()
    const contact = shadow.clone()
    node.add(torso, contact)
    const legs = [-1, 1].map((sign) => {
      const hip = thigh.clone(),
        knee = shin.clone()
      hip.position.set(sign * 0.119, 0.87, 0)
      knee.position.y = -0.417
      const foot = boot.clone()
      foot.position.y = -0.35
      const sole = shadow.clone()
      sole.scale.set(0.41, 0.7, 1)
      sole.position.set(0, -0.094, 0.037)
      foot.add(sole)
      knee.add(guard.clone(), foot)
      hip.add(knee)
      node.add(hip)
      return { hip, knee, foot, sign }
    })
    const signal = new T.Mesh(
      new T.SphereGeometry(0.034, 8, 6),
      new T.MeshBasicMaterial({ toneMapped: false }),
    )
    signal.position.set(-0.103, 0.05, 0.815)
    const eye = lens.clone(),
      status = badge.clone()
    eye.position.set(-0.062, 0.716, 0.24)
    status.position.set(0.076, 0.375, 0.232)
    const glint = new T.Sprite(
      new T.SpriteMaterial({
        map: gradient,
        color: 0xff4210,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    )
    glint.position.z = 0.024
    eye.add(glint)
    arms.add(signal)
    torso.add(arms, eye, status)
    scene.add(node)
    node.visible = false
    return {
      node,
      torso,
      arms,
      legs,
      signal,
      eye,
      status,
      glint,
      contact,
      id: -1,
      stride: 0,
      hit: 0,
      flash: 0,
      fall: 0,
    }
  }
  const slots = Array.from({ length: 5 }, actor)
  function event(e: EventFX) {
    const actor = slots.find((slot) => slot.id === e.enemyId)
    if (!actor) return
    if (e.kind === 'enemy') actor.flash = 0.08
    if (e.kind === 'hit') actor.hit = 0.13
    if (e.kind === 'kill') actor.fall = 0.85
  }
  function update(s: State, dt: number, reduced: boolean) {
    for (const a of slots) {
      if (a.fall > 0) {
        a.fall = Math.max(0, a.fall - dt)
        const t = Math.min(1, (0.85 - a.fall) / 0.55)
        a.contact.visible = false
        a.torso.rotation.x = 0.48 * Math.sin(t * Math.PI)
        for (const { hip, knee, sign } of a.legs) {
          hip.rotation.x = -0.4 - 0.63 * Math.sin(t * Math.PI)
          hip.rotation.z = sign * 0.22
          knee.rotation.x = 0.54 + Math.sin(t * Math.PI)
        }
        a.node.rotation.x = -1.54 * t * t
        a.node.position.y = 0.15 * t - Math.max(0, 0.25 - a.fall) * 2
        a.signal.visible = a.eye.visible = a.status.visible = false
        if (!a.fall) a.id = -1
      } else if (!s.enemies.some((d) => d.id === a.id)) a.id = -1
      a.node.visible = a.id !== -1
    }
    for (const d of s.enemies) {
      const a =
        slots.find((b) => b.id === d.id) ??
        slots.find((b) => b.id === -1) ??
        slots.find((b) => b.fall > 0)!
      const { node, torso, signal } = a
      if (a.id !== d.id) {
        a.id = d.id
        a.hit = a.flash = a.fall = a.stride = 0
        node.position.set(d.x, 0, d.z)
        a.contact.visible = node.visible = true
        const kind = d.kind ?? 'standard'
        torso.geometry = jackets[kind].body.geometry
        a.arms.geometry = jackets[kind].arms.geometry
        a.arms.rotation.x = 0.36
        a.status.visible = kind === 'heavy'
        for (const { hip, knee } of a.legs)
          hip.material = knee.material = pants[kind]
      }
      const yaw = Math.atan2(s.player.x - d.x, s.player.z - d.z)
      const dx = d.x - node.position.x,
        dz = d.z - node.position.z
      const travel = Math.hypot(dx, dz)
      a.stride += travel * 4.8
      node.position.set(d.x, 0, d.z)
      node.rotation.set(0, yaw, 0, 'YXZ')
      const stunned = !!d.stunned
      const gait = stunned
        ? 0
        : Math.min(1, travel / Math.max(0.0001, dt * 1.7))
      const wave = Math.sin(a.stride) * gait
      const forward = (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / (travel || 1)
      const sideways = (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / (travel || 1)
      // Solve each knee for a staggered stance and a planted sole.
      const heavy = d.kind === 'heavy',
        scout = d.kind === 'scout'
      const height =
        (heavy ? 0.802 : scout ? 0.785 : 0.825) - 0.026 * wave * wave
      for (const { hip, knee, foot, sign } of a.legs) {
        hip.position.y = height
        const lift = Math.max(0, Math.cos(a.stride) * sign) * gait
        const stride =
          sign * ((heavy ? 0.155 : 0.117) * (1 - gait) + 0.263 * wave * forward)
        const lateral = sign * (0.065 + 0.147 * wave * sideways)
        const down = height - 0.108 - 0.115 * lift
        const reach = Math.min(0.766, Math.hypot(down, lateral, stride))
        const bend = Math.acos(
          (reach * reach - 0.417 ** 2 - 0.35 ** 2) / (2 * 0.417 * 0.35),
        )
        hip.rotation.order = 'ZXY'
        hip.rotation.z = Math.atan2(lateral, down)
        hip.rotation.x =
          -Math.atan2(stride, Math.hypot(down, lateral)) -
          Math.atan2(0.35 * Math.sin(bend), 0.417 + 0.35 * Math.cos(bend))
        knee.rotation.x = bend
        foot.quaternion.copy(hip.quaternion).multiply(knee.quaternion).invert()
        foot.rotateY(sign * 0.147)
      }
      const ready =
        d.lock || a.flash ? -0.095 : heavy ? 0.49 : scout ? 0.39 : 0.277
      a.arms.rotation.x += (ready - a.arms.rotation.x) * Math.min(1, dt * 19)
      a.arms.rotation.y = -0.49 * Math.max(0, a.arms.rotation.x)
      a.hit = Math.max(0, a.hit - dt)
      a.flash = Math.max(0, a.flash - dt)
      torso.position.set(0, height + 0.061, 0)
      torso.rotation.x = stunned
        ? 0.38
        : reduced
          ? 0
          : (scout ? 0.168 : 0.098) + 0.04 * gait - a.hit * 1.7 - a.flash
      torso.rotation.z = stunned
        ? 0.12
        : (heavy ? -0.102 : scout ? 0.113 : -0.042) + 0.033 * wave
      a.eye.visible = !stunned
      a.glint.scale.setScalar(d.lock && !reduced ? 0.245 : 0.133)
      signal.visible = stunned || a.flash > 0
      signal.material.color.setHex(
        stunned ? 0x00d8ff : a.flash ? 0xffde91 : 0xff3722,
      )
      signal.scale.setScalar(a.flash && !reduced ? 1.65 : 1)
    }
  }
  function muzzle(id: number | undefined, point: T.Vector3) {
    const a = slots.find((slot) => slot.id === id)
    if (a) a.signal.getWorldPosition(point)
  }
  function reset() {
    for (const a of slots) {
      a.id = -1
      a.fall = 0
      a.node.visible = false
    }
  }
  return { update, event, reset, muzzle }
}
