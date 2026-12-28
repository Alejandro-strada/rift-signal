import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { join } from 'node:path'
async function read(name) {
  const data = fs.readFileSync(join(process.argv[2], name + '.glb')),
    len = data.readUInt32LE(12),
    j = JSON.parse(data.toString('utf8', 20, 20 + len)),
    bin = data.subarray(28 + len)
  const copy = structuredClone(j)
  delete copy.images
  delete copy.textures
  delete copy.extensionsRequired
  copy.materials = copy.materials.map(() => ({}))
  copy.buffers[0].uri =
    'data:application/octet-stream;base64,' + bin.toString('base64')
  globalThis.ProgressEvent = class {}
  const { scene, animations } = await new GLTFLoader().parseAsync(
    JSON.stringify(copy),
    '',
  )
  scene.updateMatrixWorld(true)
  const bones = {}
  scene.traverse((o) => {
    if (o.isBone)
      bones[o.name.replace(/^mixamorig/, '').replace(/_\d+$/, '')] = o
  })
  return { scene, animations, bones, j, bin }
}

import fs from 'node:fs'
const source = await read('soldier'),
  target = await read('soldier_tac')
const { bones, j, bin, scene } = target
const V = T.Vector3,
  Q = T.Quaternion
const world = (o) => o.getWorldQuaternion(new Q())
const keys = Object.keys(bones)
  .filter((k) => source.bones[k] && k !== 'HeadTop_End')
  .sort((a, b) => depth(bones[a]) - depth(bones[b]))
function depth(b) {
  return b.parent ? 1 + depth(b.parent) : 0
}
// The source headset is in an exploded pose. Seat it on the cap in head space.
const ears = scene.getObjectByName('Object_111')
const inverse =
  ears.skeleton.boneInverses[ears.geometry.attributes.skinIndex.getX(0)]
const shift = new V(0, -0.231, -0.018).applyMatrix3(
  new T.Matrix3().setFromMatrix4(inverse).invert(),
)
const acc =
  j.accessors[
    j.meshes[j.nodes.find((n) => n.name === 'Object_111').mesh].primitives[0]
      .attributes.POSITION
  ]
const stream = j.bufferViews[acc.bufferView]
for (let c = 0; c < 3; c++) {
  const delta = shift.getComponent(c)
  for (let i = 0; i < acc.count; i++) {
    const at =
      stream.byteOffset + acc.byteOffset + i * stream.byteStride + 4 * c
    bin.writeFloatLE(bin.readFloatLE(at) + delta, at)
  }
  acc.min[c] += delta
  acc.max[c] += delta
}
const chunks = [bin]
let size = bin.length
j.animations = []
function store(data, width) {
  const bytes = Buffer.from(Float32Array.from(data).buffer)
  const bufferView =
    j.bufferViews.push({
      buffer: 0,
      byteOffset: size,
      byteLength: bytes.length,
    }) - 1
  chunks.push(bytes)
  size += bytes.length
  return (
    j.accessors.push({
      bufferView,
      componentType: 5126,
      count: data.length / width,
      type: width === 4 ? 'VEC4' : width === 3 ? 'VEC3' : 'SCALAR',
      ...(width === 1 ? { min: [0], max: [data.at(-1)] } : {}),
    }) - 1
  )
}
const mix = new T.AnimationMixer(source.scene)
function sample(name, t) {
  mix.stopAllAction()
  const action = mix.clipAction(source.animations.find((a) => a.name === name))
  action.reset().setLoop(T.LoopOnce, 1).play()
  action.clampWhenFinished = true
  mix.update(t)
  source.scene.updateMatrixWorld(true)
  return Object.fromEntries(keys.map((k) => [k, world(source.bones[k])]))
}
const aim = sample('aim_idle', 0)
const meshes = []
scene.traverse((o) => {
  if (o.isSkinnedMesh) meshes.push(o)
})
for (const [name, clip] of Object.entries({
  Run: 'ready_run',
  Aim: 'aim_idle',
  Fire: 'shoot',
  Hit: 'hit',
  Death: 'death',
})) {
  const duration = source.animations.find((a) => a.name === clip).duration
  const count = Math.round(duration * 30)
  const times = Array.from(
    { length: count + 1 },
    (_, i) => (i * duration) / count,
  )
  const anim = { name, channels: [], samplers: [] }
  j.animations.push(anim)
  const input = store(times, 1)
  const tracks = Object.fromEntries(keys.map((k) => [k, []])),
    positions = []
  for (const t of times) {
    const pose = sample(clip, t)
    let hip = source.bones.Hips.getWorldPosition(new V()).multiplyScalar(0.89)
    const kick = Math.sin(Math.min(1, t / 0.25) * Math.PI) * Math.exp(-t * 6)
    if (name === 'Fire' || name === 'Hit') {
      const weight =
        name === 'Fire' ? 0.44 : Math.cos((t / duration) * Math.PI * 0.5) * 0.67
      const spine = aim.Spine2.clone().slerp(pose.Spine2, weight)
      const delta = spine.multiply(aim.Spine2.clone().invert())
      if (name === 'Fire')
        delta.premultiply(
          new Q().setFromAxisAngle(new V(1, 0, 0), -0.21 * kick),
        )
      for (const k of keys) {
        if (/Arm|Shoulder|Hand/.test(k))
          pose[k] = aim[k].clone().premultiply(delta)
        else if (/Leg|Foot|Toe|Hips/.test(k)) pose[k] = aim[k].clone()
        else pose[k] = aim[k].clone().slerp(pose[k], weight)
      }
    }
    bones.Hips.position.copy(bones.Hips.parent.worldToLocal(hip))
    for (const k of keys) {
      if (k === 'Head' && name !== 'Death')
        pose[k].multiply(
          new Q().setFromAxisAngle(
            new V(1, 0, 0),
            name === 'Run' ? -0.15 : -0.36,
          ),
        )
      if (!['Run', 'Death'].includes(name)) {
        if (k === 'RightUpLeg' || k === 'RightLeg')
          pose[k].premultiply(new Q().setFromAxisAngle(new V(1, 0, 0), -0.075))
        if (k === 'RightFoot' || k === 'RightToeBase')
          pose[k].premultiply(new Q().setFromAxisAngle(new V(1, 0, 0), 0.19))
        if (/Arm/.test(k))
          pose[k].premultiply(
            new Q().setFromAxisAngle(
              new V(1, 0, 0),
              k.startsWith('Right') ? -0.28 : -0.15,
            ),
          )
      }
      const b = bones[k]
      b.quaternion.copy(world(b.parent).invert().multiply(pose[k])).normalize()
      tracks[k].push(...b.quaternion.toArray())
    }
    scene.updateMatrixWorld(true)
    let bottom = Infinity
    const v = new V()
    for (const mesh of meshes) {
      const a = mesh.geometry.attributes.position
      for (let i = 0; i < a.count; i += 3) {
        mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld)
        bottom = Math.min(bottom, v.y)
      }
    }
    hip = bones.Hips.getWorldPosition(new V())
    hip.y -= name === 'Run' ? Math.min(bottom, 0.045) : bottom - 0.004
    bones.Hips.position.copy(bones.Hips.parent.worldToLocal(hip))
    positions.push(...bones.Hips.position.toArray())
    if (t === 0) {
      console.log(
        name,
        bottom,
        [
          'Head',
          'RightHand',
          'LeftHand',
          'RightHandMiddle1',
          'LeftHandMiddle1',
        ].map((k) =>
          bones[k]
            .getWorldPosition(new V())
            .toArray()
            .map((n) => n.toFixed(2))
            .join(','),
        ),
      )
    }
  }
  function add(k, path, values, width) {
    const sampler =
      anim.samplers.push({
        input,
        output: store(values, width),
        interpolation: 'LINEAR',
      }) - 1
    const node = j.nodes.findIndex(
      (n) => n.name?.replace(':', '') === bones[k].name,
    )
    if (node < 0) throw Error(k)
    anim.channels.push({ sampler, target: { node, path } })
  }
  for (const k of keys) add(k, 'rotation', tracks[k], 4)
  add('Hips', 'translation', positions, 3)
}
j.buffers[0].byteLength = size
const json = JSON.stringify(j),
  data = Buffer.from(json + ' '.repeat((4 - (Buffer.byteLength(json) % 4)) % 4))
const words = (...w) => Buffer.from(new Uint32Array(w).buffer)
fs.writeFileSync(
  'public/models/sentry.glb',
  Buffer.concat([
    words(0x46546c67, 2, 28 + size + data.length, data.length, 0x4e4f534a),
    data,
    words(size, 0x004e4942),
    ...chunks,
  ]),
)
