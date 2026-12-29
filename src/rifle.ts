import { operators, weapons } from './loadout'
import { attachments } from './attachments'
import * as T from 'three'
import type { viewMotion } from './view-motion'
type Pose = ReturnType<ReturnType<typeof viewMotion>['update']>
const ease = (v: number, a: number, b: number) =>
  T.MathUtils.smoothstep(v, a, b)
export function rifle(model: T.Group, optic: T.Group) {
  const root = new T.Group()
  root.add(model, optic)
  root.scale.setScalar(0.5)
  const part = (name: string) => model.getObjectByName(name)!
  part('RearIronSight').visible = false
  optic.position.set(0, 0.28, 0.134)
  optic.scale.setScalar(1.22)
  const configure = attachments(model, optic)
  const arms = part('FPArms') as T.SkinnedMesh<
    T.BufferGeometry,
    T.MeshStandardMaterial
  >
  arms.material.normalScale.set(1.25, 1.25)
  const handle = part('ChargingHandle')
  const handleZ = handle.position.z
  const light = new T.DirectionalLight(0xffe2c0, 1.05)
  light.position.set(2, 3, 2)
  const fill = new T.HemisphereLight(0xf7fbff, 0xcebdae, 0.55)
  root.add(light, fill)
  const mag = part('Magazine'),
    magHome = mag.position.clone()
  const arm = part('Arm_L'),
    wrist = part('IK_Hand_Cntrl_L')
  const origin = arm.position.clone(),
    grip = wrist.position.clone()
  const rest = arm.quaternion.clone()
  const elbow = part('Forearm_L')
    .getWorldPosition(new T.Vector3())
    .multiplyScalar(2)
    .sub(grip)
    .normalize()
  const desired = new T.Vector3(),
    delta = new T.Quaternion(),
    inverse = new T.Quaternion()
  const identity = new T.Quaternion()
  const offset = new T.Vector3()
  const wristRest = wrist.quaternion.clone()
  const wristTurn = new T.Quaternion()
  const axis = new T.Vector3(0, 0, 1)
  const finger = part('Bone_R009')
  const triggerRest = finger.quaternion.clone()
  model.traverse((o) => {
    if (o instanceof T.SkinnedMesh) o.frustumCulled = false
  })
  const dot = new T.Mesh(
    new T.CircleGeometry(0.00185, 24),
    new T.MeshBasicMaterial({ color: 0xff3020, toneMapped: false }),
  )
  dot.position.z = 0.084
  const ring = new T.Mesh(
    new T.RingGeometry(0.009, 0.00965, 48),
    new T.MeshBasicMaterial({
      color: 0xff3425,
      transparent: true,
      opacity: 0.53,
      toneMapped: false,
    }),
  )
  dot.add(ring)
  dot.position.set(0, 0.28, 0.24)
  model.add(dot)
  const cross = new T.Group()
  for (let i = 0; i < 4; i++) {
    const mark = new T.Mesh(
      new T.BoxGeometry(0.0013, 0.035, 0.0003),
      new T.MeshBasicMaterial({ color: 0x151210 }),
    )
    const arm = new T.Group()
    arm.add(mark)
    mark.position.y = 0.028
    arm.rotation.z = i * Math.PI * 0.5
    cross.add(arm)
  }
  dot.add(cross)
  let equipped = -1,
    skin = -1
  return {
    root,
    setFieldLighting(active: boolean) {
      light.intensity = active ? 0 : 1.05
      fill.intensity = active ? 0 : 0.55
    },
    muzzle: part('MuzzleSocket'),
    port: part('EjectionPort'),
    update(
      m: Pose,
      remaining: number,
      t: number,
      reduced: boolean,
      index = 0,
      operator = 0,
    ) {
      if (equipped !== index) {
        configure(index)
        equipped = index
        ring.visible = index === 0
        cross.visible = index === 2
        dot.material.color.setHex(index === 1 ? 0x18ffff : 0xff3020)
        dot.scale.setScalar(index === 2 ? 0.87 : 1)
        mag.scale.y = [1, 1.18, 0.74][index]
      }
      if (skin !== operator) {
        arms.material.color
          .setHex(operators[operator].gloves)
          .multiplyScalar(1.28)
        skin = operator
      }
      // Phase is tied to simulation time, including interrupted reloads.
      const u = 1 - remaining / weapons[index].reload
      const raise = ease(u, 0, 0.2) - ease(u, 0.76, 1)
      const reach = ease(u, 0.04, 0.25) - ease(u, 0.7, 0.93)
      const pull = ease(u, 0.24, 0.45) - ease(u, 0.49, 0.69)
      const exchange = ease(u, 0.32, 0.47) - ease(u, 0.47, 0.67)
      const release = ease(u, 0.68, 0.75) - ease(u, 0.75, 0.9)

      const seat = ease(u, 0.65, 0.69) - ease(u, 0.69, 0.77)
      const hip = 1 - m.ads
      const run = m.sprint
      const swing = Math.sin(m.stride) * m.drive
      const plant =
        (Math.cos(m.stride * 2) - 0.23 * Math.cos(m.stride * 4)) * m.drive
      const arc = reduced ? 0 : Math.sin(m.ads * Math.PI)
      const latch = ease(u, 0.73, 0.805) - ease(u, 0.805, 0.866)
      handle.position.z = handleZ + 0.076 * latch + 0.025 * m.kick
      const breath = reduced
        ? 0
        : Math.sin(t * 2.2) * 0.0018 * hip * (1 - run) * (1 - raise)
      root.position.set(
        0.129 * hip +
          m.bobX +
          m.swayX -
          0.042 * raise +
          0.012 * pull -
          0.02 * run +
          0.016 * swing -
          0.012 * arc,
        breath -
          0.213 * hip -
          0.14 * m.ads +
          m.bobY +
          m.swayY +
          0.146 * raise -
          0.014 * pull -
          0.024 * run -
          0.18 * m.dive +
          0.011 * seat -
          0.009 * plant +
          0.008 * arc -
          0.011 * latch,
        -0.322 * hip -
          0.235 * m.ads +
          0.035 * m.kick -
          0.055 * raise +
          0.023 * run +
          0.012 * plant -
          0.008 * arc,
      )
      root.rotation.set(
        0.134 * hip +
          0.056 * m.kick -
          0.075 * raise -
          0.04 * pull +
          0.042 * run +
          0.029 * swing +
          0.023 * plant -
          0.025 * seat +
          m.swayY,
        0.185 * hip +
          0.48 * raise +
          0.048 * pull +
          0.51 * run -
          m.swayX +
          0.033 * swing +
          0.022 * arc,
        -0.045 * hip -
          0.77 * raise +
          0.038 * pull -
          0.024 * seat -
          0.32 * run +
          0.052 * swing +
          0.047 * arc -
          0.014 * m.kick,
      )
      mag.position.copy(magHome)
      mag.position.y -= 0.61 * pull
      mag.position.x -= 0.1 * pull + 0.042 * exchange
      mag.position.z += 0.12 * pull
      mag.rotation.z = -0.13 * pull
      mag.rotation.x = 0.13 * exchange
      mag.position.y += 0.022 * seat
      mag.position.x -= 0.042 * exchange
      mag.rotation.z -= 0.19 * exchange
      offset.set(
        -0.029 * reach -
          0.095 * pull -
          0.084 * exchange -
          0.083 * Math.sin(reach * Math.PI),
        -0.165 * reach - 0.61 * pull + 0.042 * release + 0.022 * seat,
        0.32 * reach + 0.12 * pull,
      )
      wrist.position.copy(grip).add(offset)
      wrist.quaternion
        .copy(wristRest)
        .premultiply(
          wristTurn.setFromAxisAngle(
            axis,
            -0.13 * pull - 0.19 * exchange + 0.12 * Math.sin(reach * Math.PI),
          ),
        )
      // Pivot the forearm chain around the wrist while the fingers follow the magazine.
      inverse.copy(root.quaternion).invert()
      desired.set(-0.21, -0.33, 0.24).applyQuaternion(inverse).normalize()
      delta.setFromUnitVectors(elbow, desired)
      delta.slerp(identity, 1 - Math.min(1, raise + run * 0.83))
      arm.quaternion.copy(rest).premultiply(delta)
      arm.position
        .copy(origin)
        .sub(grip)
        .applyQuaternion(delta)
        .add(wrist.position)
      finger.quaternion.copy(triggerRest)
      finger.rotateX(-0.14 * m.kick)
      dot.visible = m.ads > 0.87
    },
  }
}
