import { headgear } from './headgear'
import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import type { Enemy, EventFX, State } from './types'

type Motion = 'Run' | 'Aim' | 'Fire' | 'Hit' | 'Death'
const V = T.Vector3
export function sentries(
  scene: T.Scene,
  asset: GLTF,
  gun: T.Group,
  gradient: T.Texture,
  preview = false,
) {
  const finishes = new Set<T.MeshStandardMaterial>()
  asset.scene.traverse((o) => {
    if (o instanceof T.Mesh) finishes.add(o.material)
  })
  if (!preview)
    finishes.forEach((m) => {
      m.color.multiplyScalar(2.15)
      m.envMapIntensity = 0.76
    })
  function uniform(tint: number) {
    const materials = new Map<T.Material, T.MeshStandardMaterial>()
    for (const m of finishes) {
      const copy = m.clone()
      if (!/Head/.test(m.name)) copy.color.multiply(new T.Color(tint))
      materials.set(m, copy)
    }
    return materials
  }
  const uniforms = [
    uniform(0x9ccbad),
    uniform(0xe0b297),
    uniform(0x90b3d5),
    uniform(0xe4c282),
  ]
  const diamond = new T.Mesh(
    new T.OctahedronGeometry(0.095),
    new T.MeshBasicMaterial({ color: 0x43faff, toneMapped: false }),
  )
  const band = new T.Mesh(
    new T.CylinderGeometry(0.074, 0.073, 0.062, 14),
    new T.MeshBasicMaterial({ color: 0x36e6fa }),
  )
  const red = new T.MeshBasicMaterial({ color: 0xff532c })
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.55, 1.25),
    new T.MeshBasicMaterial({
      map: gradient,
      color: 0x160f0b,
      transparent: true,
      depthWrite: false,
    }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.013
  const flash = new T.Mesh(
    new T.SphereGeometry(0.038, 8, 6),
    new T.MeshBasicMaterial({ color: 0xffdf96, toneMapped: false }),
  )
  const gear = headgear()
  function actor() {
    const node = new T.Group()
    const body = clone(asset.scene)
    const pieces: { mesh: T.Mesh; material: T.Material }[] = []
    const mixer = new T.AnimationMixer(body)
    const actions = new Map(
      asset.animations.map((c) => [c.name, mixer.clipAction(c)]),
    )
    const bones = new Map<string, T.Object3D>()
    body.traverse((o) => {
      if (o instanceof T.Mesh) {
        pieces.push({ mesh: o, material: o.material })
        o.castShadow = o.receiveShadow = true
        if (o instanceof T.SkinnedMesh) o.frustumCulled = false
      }
      if (o instanceof T.Bone)
        bones.set(o.name.replace(/^mixamorig/, '').replace(/_\d+$/, ''), o)
    })
    const right = bones.get('RightHand')!,
      left = bones.get('LeftHand')!
    const marker = diamond.clone()
    node.add(marker)
    const bands = ['LeftArm', 'RightArm'].map((n) => {
      const stripe = band.clone()
      stripe.position.y = 0.145
      bones.get(n)!.add(stripe)
      return stripe
    })

    const joints = [
      'Hips',
      'Neck',
      'LeftShoulder',
      'RightShoulder',
      'LeftUpLeg',
      'RightUpLeg',
      'LeftLeg',
      'RightLeg',
      'LeftFoot',
      'RightFoot',
    ].map((name) => {
      const bone = bones.get(name)!
      return { bone, rest: bone.quaternion.clone() }
    })

    const axis = new T.Vector3(1, 0, 0),
      rot = new T.Quaternion()
    function pitch(i: number, v: number) {
      joints[i].bone.quaternion.premultiply(rot.setFromAxisAngle(axis, v))
    }
    const head = bones.get('Head')!
    const helmet = gear.helmet.clone(),
      visor = gear.visor.clone()
    head.add(helmet, visor)
    const cap = pieces.find((p) => p.material.name === 'GreenCap')!.mesh
    function outfit(index: number) {
      cap.visible = index !== 2
      helmet.visible = index === 2
      visor.visible = index === 1
    }
    const hip = new V(),
      knee = new V(),
      ankle = new V(),
      target = new V(),
      bend = new V(),
      line = new V()
    const parentQ = new T.Quaternion(),
      align = new T.Quaternion()
    // Solve in the local operator frame so facing and world placement cancel out.
    function point(bone: T.Object3D, v: T.Vector3) {
      return node.worldToLocal(bone.getWorldPosition(v))
    }
    const oldAxis = new V(),
      newAxis = new V(),
      nodeQ = new T.Quaternion()
    function aimBone(
      bone: T.Object3D,
      old: T.Vector3,
      goal: T.Vector3,
      weight: number,
    ) {
      node.getWorldQuaternion(nodeQ)
      bone.parent!.getWorldQuaternion(parentQ).invert().multiply(nodeQ)
      align.setFromUnitVectors(
        oldAxis.copy(old).normalize().applyQuaternion(parentQ),
        newAxis.copy(goal).normalize().applyQuaternion(parentQ),
      )
      bone.quaternion.premultiply(rot.identity().slerp(align, weight))
    }
    function plant(i: number, c: number, l: number, p: number) {
      const upper = joints[4 + i].bone,
        lower = joints[6 + i].bone,
        foot = joints[8 + i].bone
      const side = i ? 1 : -1
      const weight = c + l + p
      if (weight < 0.001) return
      point(upper, hip)
      point(lower, knee)
      point(foot, ankle)
      const a = hip.distanceTo(knee),
        b = knee.distanceTo(ankle)
      target.set(
        side * 0.19,
        0.135,
        ((-0.19 + 0.32 * side) * c + (1.0 + 0.1 * side) * l - 1.54 * p) /
          weight,
      )
      line.subVectors(target, hip)
      const length = T.MathUtils.clamp(line.length(), 0.15, a + b - 0.002)
      line.normalize()
      const along = (length * length + a * a - b * b) / (2 * length)
      bend
        .set(side * 0.29, 1, 0.8 - 1.27 * p)
        .addScaledVector(line, -line.dot(bend))
        .normalize()
      bend
        .multiplyScalar(Math.sqrt(Math.max(0, a * a - along * along)))
        .addScaledVector(line, along)
      aimBone(upper, knee.sub(hip), bend, weight)
      point(lower, knee)
      point(foot, ankle)
      aimBone(lower, ankle.sub(knee), target.sub(knee), weight)
      const toe = bones.get(i ? 'LeftToeBase' : 'RightToeBase')!
      if (toe) {
        point(foot, ankle)
        point(toe, target)
        aimBone(
          foot,
          target.sub(ankle),
          line.set(side * 0.23, -0.37 + 0.75 * l, 1 - 2 * p),
          weight,
        )
      }
    }
    function pose(d: Enemy) {
      const c = d.crouchBlend ?? 0,
        l = d.slideBlend ?? 0,
        p = d.proneBlend ?? 0
      const tilt = 0.26 * c - 0.66 * l + 1.28 * p
      body.position.y = -0.55 * c - 0.69 * l - 0.76 * p
      body.position.z = -0.18 * c + 0.37 * l - 0.62 * p
      pitch(0, tilt)
      pitch(1, -tilt * 0.86)
      const aim =
        (d.aimPitch ?? 0) + (d.reloading ? 0.48 : 0) + (d.stunned ? 0.52 : 0)
      pitch(2, -tilt + aim)
      pitch(3, -tilt + aim)
      if (c + l + p > 0.001) {
        point(head, hip)
        body.position.y += (d.y - 0.095 - hip.y) * Math.min(1, (c + l + p) * 5)
        body.position.z += (-0.06 - hip.z) * Math.min(1, (c + l + p) * 5)
        plant(0, c, l, p)
        plant(1, c, l, p)
      }
      marker.position.y = d.y + 0.4
    }
    // Only clone the rigid VX-24 parts. The player rig keeps its own transforms.
    const rifle = new T.Group(),
      model = new T.Group()
    for (const name of ['Body', 'ChargingHandle', 'Magazine'])
      model.add(gun.getObjectByName(name)!.clone())
    const magazine = model.getObjectByName('Magazine')!
    const seated = magazine.position.y
    model.scale.setScalar(0.62)
    model.position.set(0, 0.018, -0.015)
    const muzzle = flash.clone()
    muzzle.position.set(0, 0.102, -0.362)
    rifle.add(model, muzzle)
    rifle.scale.setScalar(0.84)
    const contact = shadow.clone()
    contact.material = shadow.material.clone()
    contact.material.opacity = 0.52
    const soles = ['LeftFoot', 'RightFoot'].map((key) => {
      const sole = shadow.clone()
      sole.scale.set(0.39, 0.58, 1)
      node.add(sole)
      return { sole, foot: bones.get(key)! }
    })
    node.add(body, rifle, contact)
    node.visible = false
    scene.add(node)
    let motion: Motion | undefined
    let lastPose: Enemy | undefined
    let fallen: Enemy | undefined
    let collapse = 0
    const a = {
      node,
      body,
      rifle,
      model,
      head,
      bands,
      pieces,
      outfit,
      dress(d: Enemy) {
        outfit(d.kind === 'heavy' ? 2 : d.id % 3)
        const palette =
          uniforms[
            d.ally ? 0 : d.kind === 'scout' ? 2 : d.kind === 'heavy' ? 3 : 1
          ]
        for (const { mesh, material } of pieces)
          mesh.material = palette.get(material)!
        marker.visible = !!d.ally
        for (const stripe of bands)
          stripe.material = d.ally ? band.material : red
      },
      id: -1,
      speed: 0,
      timer: 0,
      dead: false,
      flash: 0,
      muzzle,
      reset() {
        mixer.stopAllAction()
        motion = lastPose = fallen = undefined
        collapse = 0
        a.id = -1
        a.speed = a.timer = a.flash = 0
        a.dead = node.visible = false
      },
      play(next: Motion) {
        // An upright death clip would make a prone soldier stand up on impact.
        if (next === 'Death' && lastPose && lastPose.y < 1.34) {
          fallen = { ...lastPose }
          a.timer = 1.32
          return
        }
        const loop = next === 'Run' || next === 'Aim'
        if (next === motion && loop) return
        const action = actions.get(next)!
        if (motion && motion !== next)
          actions.get(motion)!.fadeOut(loop ? 0.13 : 0.065)
        action
          .reset()
          .setLoop(loop ? T.LoopRepeat : T.LoopOnce, loop ? Infinity : 1)
        action.clampWhenFinished = !loop
        action.timeScale = next === 'Fire' ? 1.7 : next === 'Run' ? 1.19 : 1
        if (motion && motion !== next) action.fadeIn(loop ? 0.13 : 0.065)
        action.play()
        motion = next
        if (!loop) a.timer = action.getClip().duration / action.timeScale
      },
      update(dt: number, reduced: boolean, d?: Enemy) {
        if (d && motion === 'Run')
          actions.get('Run')!.timeScale = T.MathUtils.clamp(
            a.speed / 4.45,
            0.78,
            1.45,
          )
        for (const j of joints) j.bone.quaternion.copy(j.rest)

        body.position.setScalar(0)
        if (!fallen) mixer.update(dt)
        for (const j of joints) j.rest.copy(j.bone.quaternion)

        if (fallen && lastPose) {
          collapse += dt
          const t = T.MathUtils.smoothstep(collapse, 0, 0.42)
          fallen.crouchBlend = (lastPose.crouchBlend ?? 0) * (1 - t)
          fallen.slideBlend = (lastPose.slideBlend ?? 0) * (1 - t)
          fallen.proneBlend = (lastPose.proneBlend ?? 0) * (1 - t) + t
          fallen.y = T.MathUtils.lerp(lastPose.y, 0.33, t)
          fallen.aimPitch = T.MathUtils.lerp(lastPose.aimPitch ?? 0, 0.54, t)
          pose(fallen)
          pitch(1, 0.83 * t)
        } else if (d) {
          lastPose = d
          pose(d)
        }
        if (a.dead) marker.visible = false
        a.timer = Math.max(0, a.timer - dt)
        a.flash = Math.max(0, a.flash - dt)
        muzzle.visible = a.flash > 0 && !a.dead && !reduced
        contact.visible = !a.dead || a.timer > 1.3
        for (const { sole, foot } of soles) {
          foot.getWorldPosition(sole.position)
          node.worldToLocal(sole.position)
          sole.visible = sole.position.y < 0.26
          sole.position.y = 0.015
          sole.position.z += 0.055
        }
        right.getWorldPosition(hand)
        left.getWorldPosition(support)
        node.worldToLocal(hand)
        node.worldToLocal(support)
        rifle.position.copy(hand)
        rifle.position.x += 0.045
        rifle.position.y -= 0.045
        rifle.position.z += 0.012
        const dy = support.y - hand.y
        const progress = 1 - (d?.reloading ?? 0) / 1.35
        const pull =
          T.MathUtils.smoothstep(progress, 0.18, 0.42) -
          T.MathUtils.smoothstep(progress, 0.48, 0.7)
        magazine.position.y = seated - 0.31 * pull
        rifle.rotation.set(
          Math.atan2(dy + 0.061, 0.235),
          Math.PI - 0.07,
          0.44 * Math.sin(progress * Math.PI),
          'YXZ',
        )
        if (a.dead) {
          const drop = Math.max(
            0,
            (fallen ? collapse : actions.get('Death')!.time) - 0.09,
          )
          rifle.position.lerp(ground, Math.min(1, drop * 1.85))
          rifle.rotation.z = -Math.min(1, drop * 2) * 1.57
          rifle.rotation.x *= Math.max(0, 1 - drop * 2)
        }
        if (a.dead && !a.timer) a.reset()
      },
    }
    return a
  }
  const hand = new V(),
    support = new V(),
    ground = new V(-0.42, 0.055, 0.12)
  const slots = Array.from({ length: preview ? 1 : 11 }, actor)
  return {
    hero: slots[0],
    event(e: EventFX) {
      const a = slots.find((s) => s.id === e.enemyId)
      if (!a || a.dead) return
      if (e.kind === 'kill') {
        a.dead = true
        a.play('Death')
      } else if (e.kind === 'hit') a.play('Hit')
      else if (e.kind === 'enemy') {
        a.play('Fire')
        a.flash = 0.085
      }
    },
    update(s: State, dt: number, reduced: boolean) {
      for (const a of slots)
        if (!a.dead && a.id !== -1 && !s.enemies.some((e) => a.id === e.id)) {
          if (s.match) {
            a.dead = true
            a.play('Death')
          } else a.reset()
        }
      for (const d of s.enemies) {
        const a =
          slots.find((a) => a.id === d.id) ??
          slots.find((a) => a.id === -1) ??
          slots.find((a) => a.dead)!
        const { node } = a
        if (a.id !== d.id) {
          a.reset()
          a.id = d.id
          a.dress(d)
          node.position.set(d.x, 0, d.z)
          node.visible = true
        }
        const speed =
          Math.hypot(node.position.x - d.x, node.position.z - d.z) /
          Math.max(0.0001, dt)
        node.position.set(d.x, 0, d.z)
        node.rotation.y =
          d.facing ?? Math.atan2(s.player.x - d.x, s.player.z - d.z)
        a.speed = T.MathUtils.damp(a.speed, speed, 18, dt)
        if (!a.timer)
          a.play(
            !d.lock && !d.stunned && !d.reloading && d.y > 1.56 && a.speed > 2.6
              ? 'Run'
              : 'Aim',
          )
      }
      for (const a of slots)
        if (a.id !== -1)
          a.update(
            dt,
            reduced,
            s.enemies.find((d) => d.id === a.id),
          )
    },
    muzzle(id: number | undefined, p: T.Vector3) {
      slots.find((a) => a.id === id)?.muzzle.getWorldPosition(p)
    },
    reset() {
      slots.forEach((a) => a.reset())
    },
  }
}
