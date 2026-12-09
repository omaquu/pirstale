const vertexSource = `#version 300 es
out vec2 uv;
void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = vec2(corner.x, 1.0 - corner.y);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`

const fragmentSource = `#version 300 es
precision mediump float;
in vec2 uv;
uniform sampler2D artwork;
uniform sampler2D depthMap;
uniform vec2 motion;
out vec4 color;
void main() {
  float depth = texture(depthMap, uv).r;
  vec2 edge = smoothstep(vec2(0.0), vec2(0.06), min(uv, 1.0 - uv));
  vec2 offset = motion * (depth - 0.38) * edge.x * edge.y;
  color = texture(artwork, uv - offset);
}`

type DepthRenderer = ReturnType<typeof createDepthRenderer>
let sharedRenderer: DepthRenderer | null | undefined

// Share the GPU surface across cards. Each hovered card copies only its own frame.
function createDepthRenderer() {
  const surface = document.createElement('canvas')
  const context = surface.getContext('webgl2', { depth: false, antialias: false })
  if (!context) return
  const gl = context

  function compile(type: number, source: string) {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader
    gl.deleteShader(shader)
    return null
  }

  const vertex = compile(gl.VERTEX_SHADER, vertexSource)
  const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource)
  const program = gl.createProgram()
  if (!vertex || !fragment || !program) return
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.linkProgram(program)
  gl.deleteShader(vertex)
  gl.deleteShader(fragment)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return
  gl.useProgram(program)

  const artTexture = gl.createTexture()
  const depthTexture = gl.createTexture()
  if (!artTexture || !depthTexture) return
  let uploadedArtSource: string | undefined
  let uploadedDepth: HTMLImageElement | undefined
  const motion = gl.getUniformLocation(program, 'motion')
  gl.uniform1i(gl.getUniformLocation(program, 'artwork'), 0)
  gl.uniform1i(gl.getUniformLocation(program, 'depthMap'), 1)

  function upload(unit: number, texture: WebGLTexture, image: HTMLImageElement) {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
  }

  return (art: HTMLImageElement, depth: HTMLImageElement, x: number, y: number) => {
    if (gl.isContextLost()) return
    if (art.currentSrc !== uploadedArtSource) {
      upload(0, artTexture, art)
      uploadedArtSource = art.currentSrc
    }
    if (depth !== uploadedDepth) {
      upload(1, depthTexture, depth)
      uploadedDepth = depth
    }
    const { naturalWidth: width, naturalHeight: height } = art
    if (surface.width !== width || surface.height !== height) {
      surface.width = width
      surface.height = height
    }
    gl.viewport(0, 0, width, height)
    const reach = Math.min(width, height) * .065
    gl.uniform2f(motion, x * reach / width, y * reach / height)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    return surface
  }
}

export function attachEquipmentDepth(art: HTMLImageElement, canvas: HTMLCanvasElement, source: string) {
  let depth: HTMLImageElement | undefined
  let loading = false
  let disposed = false
  let frame = 0
  let x = 0, y = 0, targetX = 0, targetY = 0
  let previousTime = 0

  function show(visible: boolean) {
    canvas.hidden = !visible
    art.toggleAttribute('data-depth-hidden', visible)
  }

  function schedule() {
    if (!disposed && depth && !frame) frame = requestAnimationFrame(draw)
  }

  function draw(now: number) {
    frame = 0
    const easing = 1 - Math.exp(-Math.min(now - previousTime, 32) / 58)
    previousTime = now
    x += (targetX - x) * easing
    y += (targetY - y) * easing
    if (!targetX && !targetY && Math.hypot(x, y) < .015) {
      x = y = 0
      show(false)
      return
    }
    const surface = depth && sharedRenderer?.(art, depth, x, y)
    const context = canvas.getContext('2d')
    if (!surface || !context) {
      show(false)
      return
    }
    if (canvas.width !== surface.width || canvas.height !== surface.height) {
      canvas.width = surface.width
      canvas.height = surface.height
    }
    context.globalCompositeOperation = 'copy'
    context.drawImage(surface, 0, 0)
    show(true)
    if (Math.hypot(targetX - x, targetY - y) > .005) schedule()
  }

  return {
    move(nextX: number, nextY: number) {
      targetX = nextX
      targetY = nextY
      if (!loading) {
        loading = true
        if (sharedRenderer === undefined) sharedRenderer = createDepthRenderer() ?? null
        if (!sharedRenderer) return
        const map = new Image()
        map.src = source
        void Promise.all([art.decode(), map.decode()]).then(() => {
          if (disposed) return
          depth = map
          schedule()
        }).catch(() => { /* Keep the original art if a depth asset is unavailable. */ })
      }
      schedule()
    },
    reset() {
      targetX = targetY = 0
      schedule()
    },
    dispose() {
      disposed = true
      cancelAnimationFrame(frame)
      show(false)
    },
  }
}
