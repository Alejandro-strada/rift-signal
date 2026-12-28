import * as T from 'three'

// Display-referred highlights after ACES. The HTML sights and HUD stay sharp.
export function finish(gl: T.WebGLRenderer) {
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const quad = new T.PlaneGeometry(2, 2)
  const bright = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
  let frame = new T.FramebufferTexture()
  frame.magFilter = frame.minFilter = T.LinearFilter
  const uniforms = {
    image: { value: frame },
    lights: { value: bright.texture },
    pixel: { value: new T.Vector2() },
  }
  function pass(fragment: string) {
    const mesh = new T.Mesh(
      quad,
      new T.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms,
        vertexShader:
          'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:
          'varying vec2 v; uniform sampler2D image,lights; uniform vec2 pixel;' +
          fragment,
      }),
    )
    mesh.frustumCulled = false
    return mesh
  }
  const threshold = pass(`
   vec3 sampleLight(vec2 offset){
     vec3 c=texture2D(image,v+pixel*offset).rgb;
     return c*smoothstep(.58,.95,max(c.r,max(c.g,c.b)));
   }
   void main(){
    gl_FragColor=vec4(.25*(sampleLight(vec2(1,1))+sampleLight(vec2(-1,1))+sampleLight(vec2(1,-1))+sampleLight(vec2(-1,-1))),1.);
   }`)
  const combine = pass(`
   void main(){
     vec3 c=texture2D(image,v).rgb;
     vec3 bloom=vec3(0.);
     for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
       bloom+=texture2D(lights,v+vec2(x,y)*pixel*5.5).rgb;
     }
     float l=dot(c,vec3(.2126,.7152,.0722));
     c=mix(vec3(l),c,1.06);
     c=(c-.4)*1.045+.4;
     c+=vec3(.019,.006,-.013)*l+vec3(-.002,.001,.004)*(1.-l);
     gl_FragColor=vec4(c+bloom*.015,1.);
   }`)
  return () => {
    const { width, height } = gl.domElement
    if (frame.image.width !== width || frame.image.height !== height) {
      frame.dispose()
      frame = new T.FramebufferTexture(width, height)
      frame.magFilter = frame.minFilter = T.LinearFilter
      uniforms.image.value = frame
      uniforms.pixel.value.set(1 / width, 1 / height)
      bright.setSize(Math.ceil(width / 4), Math.ceil(height / 4))
    }
    gl.copyFramebufferToTexture(frame)
    gl.setRenderTarget(bright)
    gl.render(threshold, camera)
    gl.setRenderTarget(null)
    gl.render(combine, camera)
  }
}
