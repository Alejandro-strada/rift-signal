import * as T from 'three'
import { sentries } from './sentry'
import { operators } from './loadout'
import { attachments } from './attachments'
type Assets = Awaited<ReturnType<typeof import('./models').models>>

// Menu and gameplay use separate skeletons, sharing the texture and geometry buffers.
export function studio(
  gl: T.WebGLRenderer,
  assets: Assets,
  gradient: T.Texture,
) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(32, 1, 0.04, 20)
  const { hero } = sentries(
    scene,
    assets.sentry,
    assets.carbine,
    gradient,
    true,
  )
  hero.node.visible = true
  hero.play('Aim')
  hero.bands.forEach((b) => (b.visible = false))
  const optic = assets.sight.clone()
  optic.position.set(0, 0.28, 0.134)
  optic.scale.setScalar(1.22)
  hero.model.add(optic)
  const configure = attachments(hero.model, optic)
  const palettes = new Map<T.Material, T.MeshStandardMaterial>()
  for (const piece of hero.pieces) {
    if (!palettes.has(piece.material))
      palettes.set(
        piece.material,
        piece.material.clone() as T.MeshStandardMaterial,
      )
    piece.mesh.material = palettes.get(piece.material)!
  }
  const key = new T.DirectionalLight(0xffe4c3, 3.1)
  key.position.set(-2, 3, 3)
  const rim = new T.DirectionalLight(0x78d8ff, 5.2)
  rim.position.set(1.4, 1, -1.6)
  const edge = new T.DirectionalLight(0xff7a38, 2.9)
  edge.position.set(-2, 0, -2)
  scene.add(key, rim, edge, new T.HemisphereLight(0xabc5de, 0x6e798a, 0.85))
  scene.environment = assets.environment
  scene.environmentIntensity = 0.52
  const backdrop = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      vertexShader:
        'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader: `varying vec2 v;void main(){
    float t=distance(v,vec2(.68,.57));
    float n=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.99,78.23)))*43758.5);
    vec3 c=mix(vec3(.026,.048,.067),vec3(.29,.41,.47),exp(-t*t*10.));
    c+=vec3(.29,.117,.036)*exp(-20.*distance(v,vec2(.48,.28)));
    c+=.018*n;
    gl_FragColor=vec4(c,1.);
  }`,
    }),
  )
  backdrop.frustumCulled = false
  backdrop.renderOrder = -1
  scene.add(backdrop)
  let last = -1,
    previous = -1
  return (weapon: number, operator: number, time: number) => {
    if (previous !== weapon) {
      configure(weapon)
      previous = weapon
    }
    if (last !== operator) {
      for (const [source, m] of palettes) {
        m.color.copy((source as T.MeshStandardMaterial).color)
        if (!m.name.includes('Head'))
          m.color
            .multiply(new T.Color(operators[operator].color))
            .multiplyScalar(1.36)
      }
      hero.outfit(operator)
      last = operator
    }
    const w = innerWidth,
      h = innerHeight
    const ratio = Math.min(devicePixelRatio, 1.5)
    if (
      gl.domElement.width !== Math.floor(w * ratio) ||
      gl.domElement.height !== Math.floor(h * ratio) ||
      gl.getPixelRatio() !== ratio
    ) {
      gl.setPixelRatio(ratio)
      gl.setSize(w, h, false)
    }
    camera.aspect = w / h
    const narrow = w / h < 1
    camera.position.set(0, 1.33, narrow ? 3.65 : 2.66)
    camera.lookAt(0, narrow ? 1.31 : 1.27, 0)
    camera.setViewOffset(
      w,
      h,
      -w * (narrow ? 0.24 : 0.13),
      h * (narrow ? 0.08 : 0.01),
      w,
      h,
    )
    camera.updateProjectionMatrix()
    hero.node.rotation.y = 0.68 + Math.sin(time * 0.47) * 0.066
    hero.update(time ? 1 / 30 : 0, false)
    gl.clear()
    gl.render(scene, camera)
  }
}
