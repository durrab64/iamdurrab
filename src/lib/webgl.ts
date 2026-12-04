export type UniformValue = number | number[] | Float32Array

type ProgramBundle = {
  program: WebGLProgram
  uniforms: Map<string, WebGLUniformLocation | null>
}

export type ShaderProgram = ProgramBundle

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null

  gl.shaderSource(shader, source)
  gl.compileShader(shader)

  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    if (import.meta.env.DEV) {
      console.warn('Shader compile failed:', gl.getShaderInfoLog(shader))
    }
    gl.deleteShader(shader)
    return null
  }

  return shader
}

export function createShaderProgram(
  gl: WebGL2RenderingContext,
  vertexSource: string,
  fragmentSource: string,
): ShaderProgram | null {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, vertexSource)
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource)

  if (!vertex || !fragment) {
    if (vertex) gl.deleteShader(vertex)
    if (fragment) gl.deleteShader(fragment)
    return null
  }

  const program = gl.createProgram()
  if (!program) {
    gl.deleteShader(vertex)
    gl.deleteShader(fragment)
    return null
  }

  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.linkProgram(program)
  gl.deleteShader(vertex)
  gl.deleteShader(fragment)

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (import.meta.env.DEV) {
      console.warn('Shader link failed:', gl.getProgramInfoLog(program))
    }
    gl.deleteProgram(program)
    return null
  }

  return { program, uniforms: new Map() }
}

type ParallelShaderCompile = {
  COMPLETION_STATUS_KHR: number
}

const PROGRAM_POLL_MS = 100

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/**
 * Yields the first completion check until the browser has had a chance to
 * paint. Querying the driver during startup can itself block while the GPU
 * process is busy, which would delay first paint even though linking is
 * asynchronous.
 */
const waitForIdle = () =>
  new Promise<void>((resolve) => {
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      window.requestIdleCallback(() => resolve(), { timeout: 500 })
    } else {
      setTimeout(resolve, 100)
    }
  })

/**
 * Compiles a program without blocking the main thread while the driver links
 * it. Chrome exposes KHR_parallel_shader_compile; where it is unavailable this
 * falls back to the same synchronous link as createShaderProgram.
 */
export async function createShaderProgramAsync(
  gl: WebGL2RenderingContext,
  vertexSource: string,
  fragmentSource: string,
  isCancelled: () => boolean = () => false,
): Promise<ShaderProgram | null> {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, vertexSource)
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource)

  if (!vertex || !fragment) {
    if (vertex) gl.deleteShader(vertex)
    if (fragment) gl.deleteShader(fragment)
    return null
  }

  const program = gl.createProgram()
  if (!program) {
    gl.deleteShader(vertex)
    gl.deleteShader(fragment)
    return null
  }

  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.linkProgram(program)
  gl.deleteShader(vertex)
  gl.deleteShader(fragment)

  const parallel = gl.getExtension('KHR_parallel_shader_compile') as ParallelShaderCompile | null
  if (parallel) {
    await waitForIdle()
    if (isCancelled() || gl.isContextLost()) {
      gl.deleteProgram(program)
      return null
    }
    while (!gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
      if (isCancelled() || gl.isContextLost()) {
        gl.deleteProgram(program)
        return null
      }
      await wait(PROGRAM_POLL_MS)
    }
  }

  if (isCancelled() || gl.isContextLost()) {
    gl.deleteProgram(program)
    return null
  }

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (import.meta.env.DEV) {
      console.warn('Shader link failed:', gl.getProgramInfoLog(program))
    }
    gl.deleteProgram(program)
    return null
  }

  return { program, uniforms: new Map() }
}

export type Quad = {
  vao: WebGLVertexArrayObject
  buffer: WebGLBuffer
}

export function createFullscreenQuad(gl: WebGL2RenderingContext): Quad | null {
  const vao = gl.createVertexArray()
  const buffer = gl.createBuffer()
  if (!vao || !buffer) {
    if (vao) gl.deleteVertexArray(vao)
    if (buffer) gl.deleteBuffer(buffer)
    return null
  }

  const vertices = new Float32Array([
    -1, -1,
    1, -1,
    -1, 1,
    -1, 1,
    1, -1,
    1, 1,
  ])

  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.bindVertexArray(null)
  gl.bindBuffer(gl.ARRAY_BUFFER, null)

  return { vao, buffer }
}

export function setUniform(
  gl: WebGL2RenderingContext,
  bundle: ShaderProgram,
  name: string,
  value: UniformValue,
) {
  let location = bundle.uniforms.get(name)

  if (location === undefined) {
    location = gl.getUniformLocation(bundle.program, name)
    bundle.uniforms.set(name, location)
  }

  if (!location) return

  if (typeof value === 'number') {
    gl.uniform1f(location, value)
    return
  }

  if (value.length === 2) {
    gl.uniform2fv(location, value)
  } else if (value.length === 3) {
    gl.uniform3fv(location, value)
  } else if (value.length === 4) {
    gl.uniform4fv(location, value)
  }
}
