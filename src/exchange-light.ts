import * as T from 'three'
import { arenaSight } from './sim'

// Kloppenheim 06's brightest cloud break is at (627,242) in the 1K HDR.
// Rotate it slightly above the roofline, then derive both keys from that ray.
const azimuth = (627 / 1024 - 0.5) * 2 * Math.PI
const elevation = (0.5 - 242 / 512) * Math.PI
const rotation = new T.Euler(0.34, azimuth + Math.PI / 2 - 0.255, 0, 'XYZ')
const direction = new T.Vector3(
  Math.cos(azimuth) * Math.cos(elevation),
  Math.sin(elevation),
  Math.sin(azimuth) * Math.cos(elevation),
).applyEuler(rotation)
const probeRotation = new T.Quaternion().setFromEuler(rotation)
const warmth = 0xffce96

export function streetLight(scene: T.Scene, sky: T.Texture, panorama:T.Texture) {
  scene.environment = sky
  scene.environmentRotation.copy(rotation)
  scene.environmentIntensity = 0.56
  // Draw the sharp panorama only on uncovered pixels at the far plane. Its
  // linear radiance uses the same transform as the filtered environment.
  const dome = new T.Mesh(new T.SphereGeometry(1,32,16), new T.ShaderMaterial({
    uniforms:{
      image:{value:panorama},
      worldToSky:{value:new T.Matrix3().setFromMatrix4(new T.Matrix4().makeRotationFromEuler(rotation)).transpose()},
    },
    vertexShader:`
    varying vec3 ray;
    void main(){
      ray=position;
      vec4 projected=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position=projected.xyww;
    }`,
    fragmentShader:`
    #include <common>
    varying vec3 ray;
    uniform mat3 worldToSky;
    uniform sampler2D image;
    void main() {
      vec3 cloud=texture2D(image,equirectUv(normalize(worldToSky*ray))).rgb;
      vec3 radiance=(exp2(7.*cloud)-1.)*.25;
      gl_FragColor=vec4(radiance*.214,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
    side:T.BackSide,
    depthWrite:false,
  }))
  dome.frustumCulled=false
  dome.renderOrder=100
  scene.add(dome)
  scene.fog = new T.FogExp2(0x8a9caa, 0.0175)
  const key = new T.DirectionalLight(warmth, 3.72)
  key.position.copy(direction).multiplyScalar(63)
  Object.assign(key.shadow.camera, {
    left: -27, right: 27, top: 22, bottom: -17, near: 18, far: 104,
  })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.bias = -0.00013
  key.shadow.normalBias = 0.017
  key.shadow.radius = 2.15
  const fill = new T.HemisphereLight(0xaed0ff, 0x635344, 0.68)
  scene.add(key, fill)
  return key
}

// The first-person mesh has a separate camera. Transform the light and
// environment into that space instead of attaching either to the weapon.
export function receiverLight(
  scene: T.Scene,
  sun: T.DirectionalLight,
  fill: T.HemisphereLight,
) {
  const original = scene.environment
  const inverse = new T.Quaternion()
  const origin = new T.Vector3()
  const target = new T.Vector3()
  let visibility = 0
  let active = false
  return (cam: T.PerspectiveCamera, environment: T.Texture | null, dt: number) => {
    if (!environment) {
      if (!active) return
      active = false
      scene.environment = original
      scene.environmentRotation.set(0,0,0)
      scene.environmentIntensity = .32
      sun.position.set(-3,5,-2)
      sun.color.setHex(0xdaf4ff)
      sun.intensity = 2.05
      fill.intensity = 1.05
      return
    }
    origin.set(.12,-.14,-.36).applyQuaternion(cam.quaternion).add(cam.position)
    target.copy(origin).addScaledVector(direction,30)
    const direct = Number(arenaSight(origin,target))
    visibility = active ? T.MathUtils.damp(visibility,direct,21,dt) : direct
    active = true
    inverse.copy(cam.quaternion).invert()
    scene.environment = environment
    scene.environmentRotation.setFromQuaternion(inverse.multiply(probeRotation))
    scene.environmentIntensity = .56 + visibility*.2
    sun.color.setHex(warmth)
    sun.position.copy(direction).applyQuaternion(inverse.copy(cam.quaternion).invert())
    sun.intensity = .13 + visibility*1.72
    fill.intensity = .47
  }
}

// Give the distant curtain walls a reflective sky, bands of cladding and rooms
// on an architectural scale, without a draw call per window or interior light.
export function skyline(texture: T.Texture) {
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  const mat = new T.MeshStandardMaterial({
    map:texture, roughness:.33, metalness:.62, envMapIntensity:.92
  })
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = `varying vec2 facade;
      varying float style;\n` + shader.vertexShader.replace(
      '#include <uv_vertex>',
      `
      #include <uv_vertex>
      float height = instanceMatrix[1].y;
      float width = abs(normal.x)>.5 ? instanceMatrix[2].z : instanceMatrix[0].x;
      style = fract(instanceMatrix[3].x*.183 + instanceMatrix[3].z*.021);
      facade = uv * vec2(floor(width/.98), floor(height/(2.2+style*.68)));
      vMapUv = (facade + vec2(floor(style*16.),floor(style*44.))) / vec2(16.,48.76);
      `,
    )
    shader.fragmentShader = 'varying vec2 facade; varying float style;\n' + shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec3 pane=texture2D(map,vMapUv).rgb;
        vec2 edge=abs(fract(facade)-.5);
        vec2 span=fwidth(facade)*.55;
        vec2 mullion=smoothstep(vec2(.467,.386)-span,vec2(.467,.386)+span,edge);
        float sill=max(mullion.x,mullion.y);
        vec3 shell=mix(vec3(.065,.076,.085),vec3(.32,.295,.26),smoothstep(.5,.96,style));
        vec3 glazing=mix(vec3(.048,.1,.153),vec3(.23,.28,.31),style);
        diffuseColor.rgb = mix(glazing + pane*.13,shell,sill);
        totalEmissiveRadiance+=pane*(1.-sill)*.56;
      `)
      .replace('#include <roughnessmap_fragment>',`
        float roughnessFactor = mix(.21+.12*style,.81,sill);
      `)
      .replace('#include <metalnessmap_fragment>',`
        float metalnessFactor = mix(.76,.15,sill);
      `)
  }
  return mat
}
