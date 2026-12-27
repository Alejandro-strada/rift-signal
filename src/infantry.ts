import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Enemy, EventFX, State } from './types'

const V = T.Vector3
const cloth = 0x555341,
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
  function finish() {
    const mesh = new T.Mesh(mergeGeometries(parts), material)
    mesh.castShadow = mesh.receiveShadow = true
    parts.length = 0
    return mesh
  }
  return { oval, box, link, finish }
}

function uniform(kind: NonNullable<Enemy['kind']>, material: T.Material) {
  const { oval, box, link, finish } = tailor(material)
  const trim = colors[kind],
    heavy = kind === 'heavy'
  const fabric = kind === 'scout' ? 0x47545a : cloth
  // Torso origin is at the hips. Local +Z is the direction of fire.
  oval(fabric, 0, 0.24, 0, 0.216, 0.345, 0.148)
  oval(armor, 0, 0.32, 0, heavy ? 0.276 : 0.238, 0.249, 0.177)
  box(rubber, 0, 0.3, -0.155, 0.31, 0.38, 0.14)
  box(webbing, 0, 0.27, -0.226, 0.27, 0.19, 0.045)
  box(armor, 0, 0.285, 0.143, 0.34, 0.25, 0.081)
  box(trim, 0, 0.36, 0.186, 0.21, 0.036, 0.009)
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
    oval(
      heavy ? webbing : armor,
      side * 0.249,
      0.443,
      0,
      heavy ? 0.143 : 0.095,
      0.104,
      0.13,
    )
    oval(trim, side * 0.268, 0.41, 0.012, 0.091, 0.038, 0.127)
    if (heavy) box(armor, side * 0.23, 0.23, 0.035, 0.095, 0.245, 0.162)
  }
  // Balaclava, exposed nose and cheeks, wraparound goggles and comms helmet.
  oval(rubber, 0, 0.555, 0.025, 0.091, 0.156, 0.092)
  oval(0x99694b, 0, 0.685, 0.057, 0.109, 0.142, 0.113)
  oval(0xb78159, 0, 0.669, 0.163, 0.022, 0.032, 0.023)
  oval(rubber, 0, 0.615, 0.091, 0.099, 0.073, 0.091)
  oval(rubber, 0, 0.719, 0.108, 0.128, 0.061, 0.084)
  oval(0x843621, 0, 0.718, 0.125, 0.116, 0.046, 0.073)
  oval(0xf39142, 0, 0.733, 0.15, 0.105, 0.012, 0.05)
  oval(fabric, 0, 0.793, 0.035, 0.144, 0.109, 0.16)
  oval(armor, 0, 0.768, 0.071, 0.152, 0.034, 0.168)
  box(rubber, 0, 0.808, 0.191, 0.066, 0.068, 0.026)
  for (const side of [-1, 1]) {
    oval(armor, side * 0.124, 0.697, 0.023, 0.036, 0.072, 0.058)
    box(trim, side * 0.13, 0.697, 0.07, 0.037, 0.045, 0.019)
  }
  if (kind === 'scout')
    link(rubber, [0.18, 0.39, -0.2], [0.19, 0.86, -0.24], 0.009)
  // Shoulder, elbow, hands and compact carbine.
  for (const side of [-1, 1]) {
    const elbow = [side * 0.27, 0.22, side < 0 ? 0.115 : 0.22]
    const hand = [-0.08, 0.389, side < 0 ? 0.24 : 0.511]
    link(fabric, [side * 0.234, 0.43, 0], elbow, 0.092, 0.076)
    oval(armor, elbow[0], elbow[1], elbow[2], 0.086, 0.092, 0.086)
    link(fabric, elbow, hand, 0.078, 0.054)
    oval(rubber, hand[0], hand[1], hand[2], 0.071, 0.075, 0.082)
  }
  box(rubber, -0.103, 0.479, 0.31, 0.094, 0.111, 0.52)
  box(armor, -0.103, 0.467, 0.532, 0.081, 0.084, 0.24)
  box(rubber, -0.103, 0.374, 0.365, 0.064, 0.174, 0.086)
  box(rubber, -0.103, 0.562, 0.26, 0.067, 0.069, 0.082)
  link(rubber, [-0.103, 0.48, 0.58], [-0.103, 0.48, 0.781], 0.028)
  link(armor, [-0.103, 0.48, 0.744], [-0.103, 0.48, 0.808], 0.039)
  return finish()
}

export function infantry(scene: T.Scene, gradient: T.Texture) {
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.76,
  })
  const jackets = {
    standard: uniform('standard', mat),
    scout: uniform('scout', mat),
    heavy: uniform('heavy', mat),
  }
  const { oval, box, link, finish } = tailor(mat)
  link(cloth, [0, 0, 0], [0, -0.417, 0], 0.113, 0.085)
  oval(cloth, 0, -0.04, 0, 0.115, 0.138, 0.115)
  box(webbing, 0, -0.208, 0.083, 0.147, 0.139, 0.057)
  const thigh = finish()
  link(cloth, [0, 0, 0], [0, -0.386, 0], 0.086, 0.064)
  oval(armor, 0, -0.012, 0.048, 0.091, 0.112, 0.069)
  oval(rubber, 0, -0.351, 0, 0.083, 0.116, 0.089)
  oval(rubber, 0, -0.393, 0.054, 0.089, 0.072, 0.16)
  box(rubber, 0, -0.443, 0.055, 0.167, 0.041, 0.271)
  const shin = finish()
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.65, 1.15),
    new T.MeshBasicMaterial({
      color: 0x160f0b,
      map: gradient,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.014
  function actor() {
    const node = new T.Group(),
      torso = jackets.standard.clone()
    const contact = shadow.clone()
    node.add(torso, contact)
    const legs = [-1, 1].map((sign) => {
      const hip = thigh.clone(),
        knee = shin.clone()
      hip.position.set(sign * 0.119, 0.87, 0)
      knee.position.y = -0.417
      hip.add(knee)
      node.add(hip)
      return { hip, knee, sign }
    })
    const signal = new T.Mesh(
      new T.SphereGeometry(0.034, 8, 6),
      new T.MeshBasicMaterial({ toneMapped: false }),
    )
    signal.position.set(-0.103, 0.48, 0.815)
    torso.add(signal)
    scene.add(node)
    node.visible = false
    return {
      node,
      torso,
      legs,
      signal,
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
        a.signal.visible = false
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
        torso.geometry = jackets[d.kind ?? 'standard'].geometry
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
      // Lower the hips at full extension so the planted foot stays grounded.
      const height = 0.868 - 0.055 * wave * wave
      for (const { hip, knee, sign } of a.legs) {
        hip.position.y = height
        const lift = Math.max(0, Math.cos(a.stride) * sign) * gait
        hip.rotation.x = -0.15 - 0.38 * wave * sign * forward - 0.25 * lift
        hip.rotation.z = sign * (0.085 + 0.21 * wave * sideways)
        knee.rotation.x = 0.3 + 0.5 * lift
      }
      a.hit = Math.max(0, a.hit - dt)
      a.flash = Math.max(0, a.flash - dt)
      torso.position.set(0, height + 0.061, 0)
      torso.rotation.x = stunned ? 0.38 : reduced ? 0 : -a.hit * 1.7 - a.flash
      torso.rotation.z = stunned ? 0.12 : 0.033 * wave
      signal.visible = stunned || !!d.lock || a.flash > 0
      signal.material.color.setHex(
        stunned ? 0x00d8ff : a.flash ? 0xffde91 : 0xff3722,
      )
      signal.scale.setScalar(a.flash && !reduced ? 3 : 1)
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
