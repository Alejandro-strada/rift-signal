import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import type { EventFX, State } from './types'
export function infantry(scene: T.Scene, gradient: T.Texture, rig: T.Group) {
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
    const node = clone(rig)
    const joint = (name: string) => node.getObjectByName(name) as T.Bone
    const torso = joint('Spine'),
      arms = joint('Shoulders')
    const suits: T.SkinnedMesh[] = []
    node.traverse((m) => {
      if (m instanceof T.SkinnedMesh) {
        m.castShadow = m.receiveShadow = true
        m.frustumCulled = false
        suits.push(m)
      }
    })
    const contact = shadow.clone()
    node.add(contact)
    const legs = [-1, 1].map((sign) => {
      const side = sign < 0 ? 'L' : 'R'
      const hip = joint('Hip' + side),
        knee = joint('Knee' + side),
        foot = joint('Foot' + side)
      const sole = shadow.clone()
      sole.scale.set(0.41, 0.7, 1)
      sole.position.set(0, -0.094, 0.037)
      foot.add(sole)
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
    torso.add(eye, status)
    scene.add(node)
    node.visible = false
    return {
      node,
      suits,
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

        for (const mesh of a.suits) mesh.visible = mesh.name.startsWith(kind)
        a.arms.rotation.x = 0.36
        a.status.visible = kind === 'heavy'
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
