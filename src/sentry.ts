import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import type { EventFX, State } from './types'

type Motion = 'Run' | 'Aim' | 'Fire' | 'Hit' | 'Death'
const V = T.Vector3
export function sentries(
  scene: T.Scene,
  asset: GLTF,
  gun: T.Group,
  gradient: T.Texture,
) {
  const finishes = new Set<T.MeshStandardMaterial>()
  asset.scene.traverse((o) => {
    if (o instanceof T.Mesh) finishes.add(o.material)
  })
  finishes.forEach((m) => m.color.multiplyScalar(2.15))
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
  function actor() {
    const node = new T.Group()
    const body = clone(asset.scene)
    const mixer = new T.AnimationMixer(body)
    const actions = new Map(
      asset.animations.map((c) => [c.name, mixer.clipAction(c)]),
    )
    const bones = new Map<string, T.Object3D>()
    body.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.castShadow = o.receiveShadow = true
        if (o instanceof T.SkinnedMesh) o.frustumCulled = false
      }
      if (o instanceof T.Bone)
        bones.set(o.name.replace(/^mixamorig/, '').replace(/_\d+$/, ''), o)
    })
    const right = bones.get('RightHand')!,
      left = bones.get('LeftHand')!
    // Only clone the rigid VX-24 parts. The player rig keeps its own transforms.
    const rifle = new T.Group(),
      model = new T.Group()
    for (const name of ['Receiver', 'Shroud', 'Magazine'])
      model.add(gun.getObjectByName(name)!.clone())
    model.position.set(-0.19, 0.276, 0.405)
    const muzzle = flash.clone()
    muzzle.position.set(0, 0.09, -0.575)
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
    const a = {
      node,
      id: -1,
      speed: 0,
      timer: 0,
      dead: false,
      flash: 0,
      muzzle,
      reset() {
        mixer.stopAllAction()
        motion = undefined
        a.id = -1
        a.speed = a.timer = a.flash = 0
        a.dead = node.visible = false
      },
      play(next: Motion) {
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
      update(dt: number, reduced: boolean) {
        mixer.update(dt)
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
        rifle.rotation.set(
          Math.atan2(dy + 0.061, 0.235),
          Math.PI - 0.07,
          0,
          'YXZ',
        )
        if (a.dead) {
          const drop = Math.max(0, actions.get('Death')!.time - 0.09)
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
  const slots = Array.from({ length: 5 }, actor)
  return {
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
        if (!a.dead && a.id !== -1 && !s.enemies.some((e) => a.id === e.id))
          a.reset()
      for (const d of s.enemies) {
        const a =
          slots.find((a) => a.id === d.id) ??
          slots.find((a) => a.id === -1) ??
          slots.find((a) => a.dead)!
        const { node } = a
        if (a.id !== d.id) {
          a.reset()
          a.id = d.id
          node.position.set(d.x, 0, d.z)
          node.visible = true
        }
        const speed =
          Math.hypot(node.position.x - d.x, node.position.z - d.z) /
          Math.max(0.0001, dt)
        node.position.set(d.x, 0, d.z)
        node.rotation.y = Math.atan2(s.player.x - d.x, s.player.z - d.z)
        a.speed = T.MathUtils.damp(a.speed, speed, 18, dt)
        if (!a.timer)
          a.play(!d.lock && !d.stunned && a.speed > 1.6 ? 'Run' : 'Aim')
      }
      for (const a of slots) if (a.id !== -1) a.update(dt, reduced)
    },
    muzzle(id: number | undefined, p: T.Vector3) {
      slots.find((a) => a.id === id)?.muzzle.getWorldPosition(p)
    },
    reset() {
      slots.forEach((a) => a.reset())
    },
  }
}
