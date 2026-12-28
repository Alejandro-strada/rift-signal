import * as T from 'three'
type Assets = Awaited<ReturnType<typeof import('./models').models>>
const direction = new T.Vector3(0.42, 0.54, -1).normalize()

// The equirectangular photograph is rotated toward the key light. Keep the
// reflection probe separate so the small solar disc does not alias in the IBL.
export function eveningSky(map: T.Texture) {
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { sky: { value: map }, sun: { value: direction } },
    vertexShader: `
 varying vec3 ray;
 void main(){
 ray=position;
 vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
 gl_Position=p.xyww;
 }`,
    fragmentShader: `
 varying vec3 ray;
 uniform sampler2D sky;
 uniform vec3 sun;
 void main(){
 vec3 d=normalize(ray);
 float y=asin(d.y);
 float longitude=atan(d.x,-d.z);
 vec2 uv=vec2(.63867+(longitude-.39763)/6.283185,.4678-(y-.462)/3.14159);
 vec3 cloud=texture2D(sky,uv).rgb;
 float h=1.-smoothstep(.08,.84,y);
 float r=distance(d,sun);
 vec3 base=pow(cloud,vec3(1.58))*vec3(.26,.44,.76);
 base=mix(base,vec3(.52,.34,.25),h*h*.42);
 vec3 light=vec3(1.,.44,.155);
 base+=light*(.005/(.009+r*r)+.35*exp(-r*14.)+14.*(1.-smoothstep(.009,.013,r)));
 gl_FragColor=vec4(base,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
  })
  const dome = new T.Mesh(new T.SphereGeometry(1, 40, 24), material)
  dome.frustumCulled = false
  dome.renderOrder = -10
  return dome
}

export function courtyard(
  scene: T.Scene,
  sun: T.DirectionalLight,
  slab: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>,
  finishes: Record<string, T.Material>,
  floor: Assets['floor'],
) {
  const sky = eveningSky(floor.sky)
  scene.add(sky)
  const original = scene.background,
    oldFog = scene.fog
  const haze = new T.FogExp2(0xa99a8c, 0.021)
  const day = sun.position.clone()
  const originalCamera = sun.shadow.camera.clone()
  const target = new T.WebGLRenderTarget(448, 252, {
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  })
  const camera = new T.PerspectiveCamera()
  const mirror = new T.Matrix4()
  const wet = { value: 0 }
  const intensity = { value: 0 }
  const shaderBase = slab.material.onBeforeCompile.bind(slab.material)
  slab.material.onBeforeCompile = (shader, renderer) => {
    shaderBase(shader, renderer)
    Object.assign(shader.uniforms, {
      reflection: { value: target.texture },
      mirror: { value: mirror },
      wet,
      intensity,
    })
    shader.vertexShader =
      'varying vec4 reflected;uniform mat4 mirror;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
 reflected=mirror*modelMatrix*vec4(transformed,1.);`,
      )
    shader.fragmentShader =
      'uniform sampler2D reflection;uniform float wet,intensity;varying vec4 reflected;\n' +
      shader.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          `
 #include <roughnessmap_fragment>
 vec2 tile=vAoMapUv;
 float wash=texture2D(concrete,tile*vec2(.36,.52)).g;
 wash+=.35*texture2D(concrete,tile*1.73).r;
 float pool=intensity*(1.-smoothstep(.164,.247,wash));
 diffuseColor.rgb*=1.-pool*.46;
 roughnessFactor=mix(roughnessFactor,.39,pool);
 `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
 // Compress direct highlights on wet concrete before the display transform.
 float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
 outgoingLight/=1.+intensity*max(0.,peak-.19)*1.38;
 if(wet>.5){
 vec2 p=reflected.xy/reflected.w*.5+.5;
 vec2 ripple=texture2D(normalMap,tile).xy-.5;
 p+=ripple*.05;
 vec3 light=textureLod(reflection,clamp(p,.002,.998),mix(3.5,1.1,pool)).rgb;
 float grazing=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
 outgoingLight=mix(outgoingLight,light,(.032+.4*pool)*(.37+grazing));
 }
 #include <opaque_fragment>`,
        )
  }
  // World-scaled weathering avoids stretching detail over long instanced walls.
  for (const name of ['cladding', 'paint', 'cargo']) {
    const mat = finishes[name] as T.MeshStandardMaterial
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        wearMap: { value: floor.steel },
        wearArm: { value: floor.steelArm },
        wearNormal: { value: floor.steelNormal },
        intensity,
      })
      shader.vertexShader =
        'varying vec3 yardPos; varying vec3 faceNormal;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
 #include <project_vertex>
 vec4 localPos=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 localPos=instanceMatrix*localPos;
 #endif
 yardPos=(modelMatrix*localPos).xyz;
 faceNormal=abs(inverseTransformDirection(transformedNormal,viewMatrix));
 `,
        )
      shader.fragmentShader =
        'varying vec3 yardPos; varying vec3 faceNormal; uniform sampler2D wearMap,wearArm,wearNormal;uniform float intensity;\n' +
        shader.fragmentShader
          .replace(
            '#include <map_fragment>',
            `
 #include <map_fragment>
 vec2 plate=(faceNormal.y>.65?yardPos.xz:vec2(faceNormal.x>.65?yardPos.z:yardPos.x,-yardPos.y))*.29;
 vec3 oxide=texture2D(wearMap,plate).rgb;
 float soil=1.-smoothstep(0.,.82,yardPos.y);
 float edge=smoothstep(.47,.50,max(abs(vMapUv.x-.5),abs(vMapUv.y-.5)));
 vec3 patina=clamp(oxide*4.+vec3(.44,.55,.62),.46,1.46);
 diffuseColor.rgb*=mix(vec3(1.),patina*(1.-soil*.55),intensity);
 diffuseColor.rgb+=intensity*edge*(.006+.055*oxide);
 `,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `
 #include <roughnessmap_fragment>
 roughnessFactor=mix(roughnessFactor,.16+.6*texture2D(wearArm,plate).g,intensity*.65);
 `,
          )
          .replace(
            '#include <normal_fragment_maps>',
            `
 #include <normal_fragment_maps>
 vec2 dent=texture2D(wearNormal,plate).xy-.5;
 normal=normalize(normal+intensity*vec3(dent*.47,0.));`,
          )
    }
  }
  const rock = finishes.canyon as T.MeshStandardMaterial
  const oldStone = rock.map,
    oldNormal = rock.normalMap
  const lamps = finishes.lamp as T.MeshBasicMaterial
  const extra: T.Object3D[] = []
  const containers: T.Mesh[] = []
  scene.traverse((o) => {
    if (o instanceof T.Mesh && o.material === finishes.cargo) containers.push(o)
  })
  scene.traverse((o) => {
    if (o.userData.utility) extra.push(o)
  })
  const glass = finishes.glass as T.MeshStandardMaterial
  glass.onBeforeCompile = (shader) => {
    shader.uniforms.intensity = intensity
    shader.vertexShader =
      'varying float office;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
 office=fract(sin(dot(instanceMatrix[3].xz,vec2(31.23,14.97)))*437.25);`,
      )
    shader.fragmentShader =
      'varying float office;uniform float intensity;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
 float blind=step(.8,fract(vMapUv.y*11.));
 vec3 interior=vec3(.59,.255,.07)*(.58+.42*blind)*smoothstep(.1,.65,vMapUv.y);
 outgoingLight=mix(outgoingLight,interior,intensity*step(.77,office)*.7);
 #include <opaque_fragment>`,
      )
  }
  let last: boolean | undefined
  function setMode(active: boolean, q: number) {
    wet.value = active && q >= 2 ? 1 : 0
    scene.environmentIntensity = active ? 0.33 : q > 0 ? 0.22 : 0.18
    if (last === active) return
    extra.forEach((o) => (o.visible = active))
    containers.forEach((o) => (o.castShadow = active))
    rock.map = active ? floor.rock : oldStone
    rock.normalMap = active ? floor.rockNormal : oldNormal
    rock.color.setScalar(active ? 2.85 : 1)
    lamps.color.setScalar(active ? 0.49 : 1)
    slab.material.metalness = active ? 0.035 : 0.19
    last = active
    intensity.value = active ? 1 : 0
    sky.visible = active
    scene.background = active ? null : original
    scene.fog = active ? haze : oldFog
    sun.color.setHex(active ? 0xffc48e : 0xffdab3)
    sun.intensity = active ? 3.6 : 2.2
    sun.position.copy(active ? direction : day)
    if (active) sun.position.multiplyScalar(57)
    sun.shadow.camera.copy(originalCamera)
    if (active) {
      sun.target.position.set(0, 0, 16)
      sun.target.updateMatrixWorld()
      sun.position.add(sun.target.position)
      Object.assign(sun.shadow.camera, {
        left: -19,
        right: 19,
        bottom: -16,
        top: 16,
      })
    } else {
      sun.target.position.setScalar(0)
      sun.target.updateMatrixWorld()
    }
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.normalBias = active ? 0.013 : 0.028
    sun.shadow.radius = active ? 2.6 : 2

    slab.material.emissiveIntensity = active ? 0.22 : 0.56
  }
  function draw(gl: T.WebGLRenderer, cam: T.PerspectiveCamera) {
    if (wet.value) {
      camera.copy(cam)
      camera.position.y *= -1
      camera.rotation.x *= -1
      camera.rotation.z *= -1
      camera.updateMatrixWorld()
      mirror.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      )
      slab.visible = false
      gl.setRenderTarget(target)
      gl.clear()
      gl.render(scene, camera)
      gl.setRenderTarget(null)
      slab.visible = true
      // Both views use the same directional shadow map.
      gl.shadowMap.autoUpdate = false
    }
    gl.clear()
    gl.render(scene, cam)
    gl.shadowMap.autoUpdate = true
  }
  return { setMode, draw }
}
