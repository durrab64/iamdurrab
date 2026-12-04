import { useEffect, useRef } from 'react'
import { fullscreenVertexShader } from '../shaders/common'
import {
  createFullscreenQuad,
  createShaderProgramAsync,
  setUniform,
  type Quad,
  type ShaderProgram,
  type UniformValue,
} from './webgl'

type FrameInfo = {
  time: number
  width: number
  height: number
  dpr: number
}

type Options = {
  fragmentShader: string
  getUniforms: (frame: FrameInfo) => Record<string, UniformValue>
  enabled?: boolean
  maxDpr?: number
  fps?: number
  staticFrame?: boolean
}

/**
 * Owns one WebGL2 context for a canvas. Rendering is capped by FPS and DPR,
 * pauses offscreen or in a hidden tab, and falls back silently when WebGL2
 * is unavailable. The canvas is marked with data-ready after the first draw.
 */
export function useShaderSurface({
  fragmentShader,
  getUniforms,
  enabled = true,
  maxDpr = 1.5,
  fps = 40,
  staticFrame = false,
}: Options) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const uniformsRef = useRef(getUniforms)

  useEffect(() => {
    uniformsRef.current = getUniforms
  })

  useEffect(() => {
    if (!enabled) return

    const canvas = canvasRef.current
    if (!canvas) return

    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      premultipliedAlpha: true,
    })

    if (!gl) return

    let bundle: ShaderProgram | null = null
    let quad: Quad | null = null
    let width = 0
    let height = 0
    let dpr = 1
    let running = true
    let cancelled = false
    let visible = true
    let frame = 0
    let lastDraw = 0
    const startedAt = performance.now()

    const render = (time: number) => {
      if (!bundle || !quad || !width || !height) return

      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.useProgram(bundle.program)
      gl.bindVertexArray(quad.vao)

      setUniform(gl, bundle, 'u_resolution', [width, height])
      setUniform(gl, bundle, 'u_time', time)

      const extra = uniformsRef.current({ time, width, height, dpr })
      for (const [name, value] of Object.entries(extra)) {
        setUniform(gl, bundle, name, value)
      }

      gl.drawArrays(gl.TRIANGLES, 0, 6)

      if (canvas.dataset.ready !== 'true') {
        canvas.dataset.ready = 'true'
      }
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const nextWidth = Math.max(1, Math.round(rect.width))
      const nextHeight = Math.max(1, Math.round(rect.height))
      const nextDpr = Math.min(window.devicePixelRatio || 1, maxDpr)

      width = nextWidth
      height = nextHeight
      dpr = nextDpr

      const pixelWidth = Math.max(1, Math.round(nextWidth * nextDpr))
      const pixelHeight = Math.max(1, Math.round(nextHeight * nextDpr))

      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth
        canvas.height = pixelHeight
      }

      gl.viewport(0, 0, pixelWidth, pixelHeight)

      if (staticFrame && bundle) render(0)
    }

    const loop = (now: number) => {
      if (!running) return
      frame = requestAnimationFrame(loop)

      if (!visible || document.hidden) return

      const interval = 1000 / Math.max(1, fps)
      if (now - lastDraw < interval) return
      lastDraw = now

      render((now - startedAt) / 1000)
    }

    const onContextLost = (event: Event) => {
      event.preventDefault()
      cancelled = true
      running = false
      cancelAnimationFrame(frame)
      delete canvas.dataset.ready
    }

    canvas.addEventListener('webglcontextlost', onContextLost)

    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(canvas)

    let intersectionObserver: IntersectionObserver | null = null
    if ('IntersectionObserver' in window) {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          visible = entries.some((entry) => entry.isIntersecting)
        },
        { rootMargin: '80px' },
      )
      intersectionObserver.observe(canvas)
    }

    resize()

    void (async () => {
      const nextBundle = await createShaderProgramAsync(
        gl,
        fullscreenVertexShader,
        fragmentShader,
        () => cancelled,
      )

      if (cancelled || !nextBundle) {
        if (nextBundle) gl.deleteProgram(nextBundle.program)
        return
      }

      bundle = nextBundle
      const nextQuad = createFullscreenQuad(gl)

      if (!nextQuad) {
        gl.deleteProgram(bundle.program)
        bundle = null
        return
      }

      quad = nextQuad

      if (cancelled) {
        gl.deleteVertexArray(quad.vao)
        gl.deleteBuffer(quad.buffer)
        quad = null
        gl.deleteProgram(bundle.program)
        bundle = null
        return
      }

      resize()

      if (!staticFrame) {
        frame = requestAnimationFrame(loop)
      } else {
        render(0)
      }
    })()

    return () => {
      cancelled = true
      running = false
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      intersectionObserver?.disconnect()
      canvas.removeEventListener('webglcontextlost', onContextLost)
      delete canvas.dataset.ready

      if (quad) {
        gl.bindVertexArray(null)
        gl.deleteVertexArray(quad.vao)
        gl.deleteBuffer(quad.buffer)
        quad = null
      }
      if (bundle) {
        gl.deleteProgram(bundle.program)
        bundle = null
      }
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }, [enabled, fragmentShader, maxDpr, fps, staticFrame])

  return { canvasRef }
}
