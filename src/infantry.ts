import { operatorPose } from './operator-pose'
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
      neck = joint('Neck'),
      arms = joint('Shoulders')
    const suits: T.SkinnedMesh[] = []
    node.traverse((m) => {
      if (m instanceof T.SkinnedMesh) {
        m.castShadow = m.receiveShadow = true
        m.frustumCulled = false
        suits.push(m)
      }
    })
    const marker = new T.Mesh(
      new T.OctahedronGeometry(0.108),
      new T.MeshBasicMaterial({ color: 0x35ffff, toneMapped: false }),
    )
    marker.position.y = 2.05
    node.add(marker)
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
      return { hip, knee, foot, sole, sign }
    })
    const signal = new T.Mesh(
      new T.SphereGeometry(0.034, 8, 6),
      new T.MeshBasicMaterial({ toneMapped: false }),
    )
    signal.position.set(-0.103, 0.05, 0.815)
    const eye = lens.clone(),
      status = badge.clone()
    eye.position.set(-0.062, 0.176, 0.24)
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
    neck.add(eye)
    torso.add(status)
    scene.add(node)
    node.visible = false
    return {
      node,
      marker,
      suits,
      torso,
      neck,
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
  const slots = Array.from({ length: 11 }, actor)
  function event(e: EventFX) {
    const actor = slots.find((slot) => slot.id === e.enemyId)
    if (!actor) return
    if (e.kind === 'enemy') actor.flash = 0.08
    if (e.kind === 'hit') actor.hit = 0.13
    if (e.kind === 'kill') actor.fall = 0.85
  }
  function update(s: State, dt: number, reduced: boolean) {
    for (const a of slots) {
      const missing = a.id !== -1 && !s.enemies.some((d) => d.id === a.id)
      // Squad kills have no player hit event, but still need a visible defeat.
      if (s.match && missing && !a.fall) a.fall = 0.85
      if (a.fall > 0) {
        a.fall = Math.max(0, a.fall - dt)
        const t = Math.min(1, (0.85 - a.fall) / 0.55)
        a.marker.visible = a.contact.visible = false
        a.signal.visible = a.eye.visible = a.status.visible = false
        if (s.match && a.torso.position.y < 0.58) {
          // Settle low poses in place instead of flipping extended legs upward.
          a.node.position.y =
            -t * t * a.torso.position.y * 0.6 - Math.max(0, 0.25 - a.fall) * 2
          a.torso.rotation.z = 0.46 * t
          if (!a.fall) {
            a.id = -1
            a.node.visible = false
          }
          continue
        }
        a.torso.rotation.x = 0.48 * Math.sin(t * Math.PI)
        for (const { hip, knee, sign } of a.legs) {
          hip.rotation.x = -0.4 - 0.63 * Math.sin(t * Math.PI)
          hip.rotation.z = sign * 0.22
          knee.rotation.x = 0.54 + Math.sin(t * Math.PI)
        }
        a.node.rotation.x = -1.54 * t * t
        a.node.position.y = 0.15 * t - Math.max(0, 0.25 - a.fall) * 2
        if (!a.fall) a.id = -1
      } else if (missing) a.id = -1
      a.node.visible = a.id !== -1
    }
    for (const d of s.enemies) {
      const a =
        slots.find((b) => b.id === d.id) ??
        slots.find((b) => b.id === -1) ??
        slots.find((b) => b.fall > 0)!
      const { node, torso, signal } = a
      if (a.id !== d.id) {
        a.marker.visible = !!d.ally
        a.glint.material.color.setHex(d.ally ? 0x27ffff : 0xff4210)
        a.eye.material = d.ally ? badge.material : lens.material
        a.id = d.id
        a.hit = a.flash = a.fall = a.stride = 0
        node.position.set(d.x, 0, d.z)
        a.neck.rotation.x = 0
        a.contact.visible = node.visible = true
        const kind = d.kind ?? 'standard'

        for (const mesh of a.suits) mesh.visible = mesh.name.startsWith(kind)
        a.arms.rotation.x = 0.36
        a.status.visible = kind === 'heavy'
      }
      const yaw = d.facing ?? Math.atan2(s.player.x - d.x, s.player.z - d.z)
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
      const { hipY, hipZ, tilt, slide, prone, crouch } = operatorPose(d)
      const height = s.match
        ? hipY - 0.02 * wave * wave * (1 - prone - slide)
        : (heavy ? 0.802 : scout ? 0.785 : 0.825) - 0.026 * wave * wave
      for (const { hip, knee, foot, sole, sign } of a.legs) {
        hip.position.y = height
        hip.position.z = hipZ
        sole.visible = prone + slide < 0.35
        const lift = Math.max(0, Math.cos(a.stride) * sign) * gait
        const stride =
          (0.7 + 0.045 * sign) * slide -
          0.737 * prone +
          (0.13 + sign * (0.145 + 0.13 * wave * forward)) * crouch +
          (1 - slide - prone - crouch) *
            sign *
            ((heavy ? 0.155 : 0.117) * (1 - gait) + 0.263 * wave * forward)
        const lateral = sign * (0.065 + 0.147 * wave * sideways)
        const down = Math.max(
          0.05,
          height - 0.108 - 0.115 * lift * (1 - slide - prone),
        )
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
        if (prone > 0) {
          hip.rotation.z *= 1 - prone
          hip.rotation.x += (1.45 - hip.rotation.x) * prone
          knee.rotation.x += (0.25 - knee.rotation.x) * prone
        }
        foot.quaternion.copy(hip.quaternion).multiply(knee.quaternion).invert()
        foot.rotateX(1.15 * prone - 0.55 * slide)
        foot.rotateY(sign * 0.147)
      }
      const ready = s.match
        ? (d.reloading ? 0.48 : d.lock || a.flash ? -0.09 : 0.16) +
          (d.aimPitch ?? 0) -
          tilt +
          0.1
        : d.lock || a.flash
          ? -0.095
          : heavy
            ? 0.49
            : scout
              ? 0.39
              : 0.277
      a.arms.rotation.x += (ready - a.arms.rotation.x) * Math.min(1, dt * 19)
      a.arms.rotation.y = -0.49 * Math.max(0, a.arms.rotation.x) * (1 - slide)
      a.hit = Math.max(0, a.hit - dt)
      a.flash = Math.max(0, a.flash - dt)
      a.marker.position.y = d.y + 0.4
      a.contact.position.z = hipZ
      a.contact.scale.y = 1 + prone * 0.75
      torso.position.set(0, height + 0.061, hipZ)
      torso.rotation.x = stunned
        ? 0.38
        : reduced
          ? 0
          : (scout ? 0.168 : 0.098) + 0.04 * gait - a.hit * 1.7 - a.flash
      if (s.match) {
        torso.rotation.x =
          tilt + (stunned ? 0.15 : reduced ? 0 : -a.hit * 0.45 - a.flash * 0.35)
        const pitch = torso.rotation.x
        a.neck.rotation.x =
          (d.aimPitch ?? 0) * 0.55 - 0.3 * crouch + 0.43 * slide - 1.28 * prone
        const gaze = pitch + a.neck.rotation.x
        torso.position.y =
          d.y -
          0.54 * Math.cos(pitch) -
          0.176 * Math.cos(gaze) +
          0.06 * Math.sin(gaze)
        a.arms.position.y = 0.43 + 0.08 * prone
      } else a.arms.position.y = 0.43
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
