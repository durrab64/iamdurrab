/**
 * WebGL2 renderer for the original Venom button.
 *
 * Three passes are preserved exactly: SDF G-buffer, studio shade, FXAA. The
 * differences are integration-only: a local oversized canvas, a transparent
 * premultiplied output for the dark site, and palette-adapted shading.
 */
import { ARROW_CURSOR, HAND_CURSOR } from './icons'
import { createSceneShader } from './shaders/scene'
import { createShadeShader } from './shaders/shade'
import { FXAA_SHADER } from './shaders/fxaa'
import type { VenomSimulation } from './simulation'
import {
  BEVEL,
  LABEL_H,
  LABEL_PX,
  LABEL_W,
  LIFT_H,
  MAXB,
  MAXBR,
  MAXR,
  NP,
  PEAK_H,
  WP,
} from './types'

/**
 * The source page puts its pill at the centre of a 1440x900 stage. The nav
 * stage is a crop with the pill at (344, 290), so the same world-space coat
 * noise would land on the cursor at a different phase. Anchor the patch field
 * to the source hotspot; the simulation and threshold themselves are untouched.
 */
const COAT_ANCHOR = { x: 720, y: 450 }

const VERT = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

type Program = { prog: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const sh = gl.createShader(type)
  if (!sh) throw new Error('Unable to allocate shader')
  gl.shaderSource(sh, src.trim())
  gl.compileShader(sh)
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh)
    console.error(log, '\n', src.split('\n').map((l, i) => `${i + 1}: ${l}`).join('\n'))
    gl.deleteShader(sh)
    throw new Error('shader compile failed: ' + log)
  }
  return sh
}

type ParallelShaderCompile = {
  COMPLETION_STATUS_KHR: number
}

const PROGRAM_POLL_MS = 100

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/**
 * The scene and shade programs can take seconds to link on a cold driver
 * cache. KHR_parallel_shader_compile lets the driver link them while the page
 * keeps painting; without it the browser falls back to the old synchronous
 * link so behaviour is unchanged on browsers that lack the extension.
 */
const waitForIdle = () =>
  new Promise<void>((resolve) => {
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      window.requestIdleCallback(() => resolve(), { timeout: 500 })
    } else {
      setTimeout(resolve, 100)
    }
  })

async function programAsync(
  gl: WebGL2RenderingContext,
  fs: string,
  names: string[],
  isCancelled: () => boolean,
): Promise<Program | null> {
  const prog = gl.createProgram()
  if (!prog) throw new Error('Unable to allocate program')

  const vertex = compile(gl, gl.VERTEX_SHADER, VERT)
  let fragment: WebGLShader
  try {
    fragment = compile(gl, gl.FRAGMENT_SHADER, fs)
  } catch (err) {
    gl.deleteShader(vertex)
    gl.deleteProgram(prog)
    throw err
  }

  gl.attachShader(prog, vertex)
  gl.attachShader(prog, fragment)
  gl.linkProgram(prog)
  gl.deleteShader(vertex)
  gl.deleteShader(fragment)

  const parallel = gl.getExtension('KHR_parallel_shader_compile') as ParallelShaderCompile | null
  if (parallel) {
    await waitForIdle()
    if (isCancelled() || gl.isContextLost()) {
      gl.deleteProgram(prog)
      return null
    }
    while (!gl.getProgramParameter(prog, parallel.COMPLETION_STATUS_KHR)) {
      if (isCancelled() || gl.isContextLost()) {
        gl.deleteProgram(prog)
        return null
      }
      await wait(PROGRAM_POLL_MS)
    }
  }

  if (isCancelled() || gl.isContextLost()) {
    gl.deleteProgram(prog)
    return null
  }

  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog)
    gl.deleteProgram(prog)
    throw new Error(log || 'link failed')
  }

  const u: Record<string, WebGLUniformLocation | null> = {}
  for (const n of names) u[n] = gl.getUniformLocation(prog, n)
  return { prog, u }
}

export class VenomRenderer {
  readonly gl: WebGL2RenderingContext
  readonly floatBuf: boolean
  readonly maxS: number
  readonly maxC: number
  ready = false

  sim: VenomSimulation | null = null
  W = 1
  H = 1
  private dpr = 1

  private p1: Program | null = null
  private p2: Program | null = null
  private p3: Program | null = null
  private onReady: (() => void) | undefined
  private onError: ((err: Error) => void) | undefined
  private vao: WebGLVertexArrayObject
  private fbo: WebGLFramebuffer
  private cFbo: WebGLFramebuffer
  private gTex: WebGLTexture | null = null
  private cTex: WebGLTexture | null = null
  private labelTex: WebGLTexture
  private handColTex: WebGLTexture
  private handSdfTex: WebGLTexture
  private arrowColTex: WebGLTexture
  private arrowSdfTex: WebGLTexture
  private iconsLoaded = 0
  private disposed = false

  private ptsBuf: Float32Array
  private boxBuf: Float32Array
  private ancBuf: Float32Array
  private ancDBuf: Float32Array
  private brBuf: Float32Array
  private coilBuf: Float32Array
  private cboxBuf: Float32Array
  private blobBuf: Float32Array
  private blobZBuf: Float32Array
  private ripBuf: Float32Array

  constructor(
    canvas: HTMLCanvasElement,
    onIconsReady: () => void,
    onReady?: () => void,
    onError?: (err: Error) => void,
  ) {
    const gl = canvas.getContext('webgl2', {
      antialias: false,
      alpha: true,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
    })
    if (!gl) throw new Error('WebGL2 unavailable')
    this.gl = gl
    this.floatBuf = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))
    let maxS = 18
    let maxC = 24
    if ((gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS) as number) < 900) {
      maxS = 6
      maxC = 3
    }
    this.maxS = maxS
    this.maxC = maxC
    this.onReady = onReady
    this.onError = onError

    this.vao = gl.createVertexArray() as WebGLVertexArrayObject
    this.fbo = gl.createFramebuffer() as WebGLFramebuffer
    this.cFbo = gl.createFramebuffer() as WebGLFramebuffer
    this.handColTex = gl.createTexture() as WebGLTexture
    this.handSdfTex = gl.createTexture() as WebGLTexture
    this.arrowColTex = gl.createTexture() as WebGLTexture
    this.arrowSdfTex = gl.createTexture() as WebGLTexture
    this.labelTex = gl.createTexture() as WebGLTexture

    gl.bindTexture(gl.TEXTURE_2D, this.labelTex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))

    this.ptsBuf = new Float32Array(maxS * NP * 4)
    this.boxBuf = new Float32Array(maxS * 4)
    this.ancBuf = new Float32Array(maxS * 4)
    this.ancDBuf = new Float32Array(maxS * 4)
    this.brBuf = new Float32Array(MAXBR * 12)
    this.coilBuf = new Float32Array(maxC * WP * 4)
    this.cboxBuf = new Float32Array(maxC * 4)
    this.blobBuf = new Float32Array(MAXB * 4)
    this.blobZBuf = new Float32Array(MAXB)
    this.ripBuf = new Float32Array(MAXR * 4)

    this.buildIcon(HAND_CURSOR, this.handColTex, this.handSdfTex, onIconsReady)
    this.buildIcon(ARROW_CURSOR, this.arrowColTex, this.arrowSdfTex, onIconsReady)
    void this.initPrograms()
  }

  private async initPrograms() {
    const gl = this.gl
    const cancelled = () => this.disposed

    try {
      const p1 = await programAsync(
        gl,
        createSceneShader(this.maxS, this.maxC, this.floatBuf),
        [
          'uArrowSDF', 'uMorph', 'uCoat', 'uCoatOff', 'uNC', 'uCoil', 'uCBox', 'uHandSDF', 'uHand', 'uHand2', 'uRes', 'uDpr',
          'uTime', 'uBtn', 'uBtnZ', 'uBtnZ2', 'uPull', 'uPeak', 'uNS', 'uPts', 'uBox', 'uAnc', 'uAncD', 'uNBr', 'uBr',
          'uNB', 'uBlob', 'uBlobZ', 'uRip', 'uLabel', 'uLabelBox', 'uEmboss', 'uZTop', 'uK',
        ],
        cancelled,
      )
      if (!p1 || cancelled()) {
        if (p1) gl.deleteProgram(p1.prog)
        return
      }
      this.p1 = p1

      const p2 = await programAsync(
        gl,
        createShadeShader(this.floatBuf),
        [
          'uG', 'uLabel', 'uRes', 'uDpr', 'uTime', 'uLabelBox', 'uLabelAmt', 'uLabelLod', 'uIri', 'uZMax', 'uLift',
          'uBtnP', 'uWin', 'uBtnH', 'uHandCol', 'uArrowCol', 'uMorph', 'uHand', 'uHand2',
        ],
        cancelled,
      )
      if (!p2 || cancelled()) {
        if (p2) gl.deleteProgram(p2.prog)
        return
      }
      this.p2 = p2

      const p3 = await programAsync(gl, FXAA_SHADER, ['uC', 'uRes'], cancelled)
      if (!p3 || cancelled()) {
        if (p3) gl.deleteProgram(p3.prog)
        return
      }
      this.p3 = p3

      this.ready = true
      this.onReady?.()
    } catch (err) {
      this.ready = false
      this.deletePrograms()
      if (!cancelled()) {
        this.onError?.(err instanceof Error ? err : new Error(String(err)))
      }
    }
  }

  private deletePrograms() {
    const gl = this.gl
    if (this.p1) gl.deleteProgram(this.p1.prog)
    if (this.p2) gl.deleteProgram(this.p2.prog)
    if (this.p3) gl.deleteProgram(this.p3.prog)
    this.p1 = null
    this.p2 = null
    this.p3 = null
  }

  attach(sim: VenomSimulation) {
    this.sim = sim
  }

  private iconDone(onIconsReady: () => void) {
    if (++this.iconsLoaded === 2) onIconsReady()
  }

  private buildIcon(raw: string, colTex: WebGLTexture, sdfTex: WebGLTexture, onIconsReady: () => void) {
    const gl = this.gl
    const svg = decodeURIComponent(raw.slice(raw.indexOf(',') + 1)).replace(/\sfilter=(["'])url\([^)]*\)\1/g, '')
    const img = new Image()
    img.onload = () => {
      if (this.disposed) return
      try {
        const C = 256
        const cv = document.createElement('canvas')
        cv.width = cv.height = C
        cv.getContext('2d')!.drawImage(img, 0, 0, C, C)
        gl.bindTexture(gl.TEXTURE_2D, colTex)
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv)
        gl.generateMipmap(gl.TEXTURE_2D)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)

        const N = 96
        const sc = document.createElement('canvas')
        sc.width = sc.height = N
        const sx = sc.getContext('2d', { willReadFrequently: true })!
        sx.drawImage(img, 0, 0, N, N)
        const a = sx.getImageData(0, 0, N, N).data
        const inside = new Uint8Array(N * N)
        for (let i = 0; i < N * N; i++) inside[i] = a[i * 4 + 3] > 127 ? 1 : 0
        const edge: number[] = []
        for (let y = 0; y < N; y++) {
          for (let x = 0; x < N; x++) {
            const v = inside[y * N + x]
            if (
              (x > 0 && inside[y * N + x - 1] !== v) ||
              (x < N - 1 && inside[y * N + x + 1] !== v) ||
              (y > 0 && inside[(y - 1) * N + x] !== v) ||
              (y < N - 1 && inside[(y + 1) * N + x] !== v)
            ) edge.push(x, y)
          }
        }
        const sdf = new Float32Array(N * N)
        const unit = 24 / N
        for (let y = 0; y < N; y++) {
          for (let x = 0; x < N; x++) {
            let best = 1e9
            for (let k = 0; k < edge.length; k += 2) {
              const dx = edge[k] - x
              const dy = edge[k + 1] - y
              const d = dx * dx + dy * dy
              if (d < best) best = d
            }
            const d = (Math.sqrt(best) + 0.5) * unit
            sdf[y * N + x] = inside[y * N + x] ? -d : d
          }
        }
        gl.bindTexture(gl.TEXTURE_2D, sdfTex)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, N, N, 0, gl.RED, gl.FLOAT, sdf)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        this.iconDone(onIconsReady)
      } catch (err) {
        console.error('Venom icon setup failed', err)
      }
    }
    img.onerror = () => console.error('Venom cursor artwork failed to load')
    img.src = 'data:image/svg+xml,' + encodeURIComponent(svg)
  }

  uploadLabel(canvas: HTMLCanvasElement) {
    const gl = this.gl
    gl.bindTexture(gl.TEXTURE_2D, this.labelTex)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  }

  resize(w: number, h: number) {
    const gl = this.gl
    this.W = Math.max(1, Math.round(w))
    this.H = Math.max(1, Math.round(h))
    const canvas = gl.canvas as HTMLCanvasElement
    canvas.width = this.W
    canvas.height = this.H
    const maxDim = Math.max(this.W, this.H)
    const levels = Math.floor(Math.log2(maxDim)) + 1

    if (this.gTex) gl.deleteTexture(this.gTex)
    this.gTex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, this.gTex)
    gl.texStorage2D(gl.TEXTURE_2D, levels, this.floatBuf ? gl.RGBA16F : gl.RGBA8, this.W, this.H)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.gTex, 0)

    if (this.cTex) gl.deleteTexture(this.cTex)
    this.cTex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, this.cTex)
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, this.W, this.H)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.cFbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.cTex, 0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }

  private setDpr(dpr: number) {
    this.dpr = dpr
  }

  render() {
    const sim = this.sim
    const p1 = this.p1
    const p2 = this.p2
    const p3 = this.p3
    if (!sim || this.disposed || !this.ready || !p1 || !p2 || !p3) return
    const gl = this.gl
    gl.viewport(0, 0, this.W, this.H)
    const g = sim.geo()
    this.setDpr(this.W / sim.worldW)
    const DPR = this.dpr
    let zTop = g.top + sim.btn.dome + sim.pull.amt + sim.peak.amt * PEAK_H * sim.P.pull + sim.btn.lift * LIFT_H + 4
    let maxMound = 0
    const K = [2.5, 6, 5]

    const ns = Math.min(sim.strands.length, this.maxS)
    for (let i = 0; i < ns; i++) {
      const s = sim.strands[i]
      let x0 = 1e9
      let y0 = 1e9
      let x1 = -1e9
      let y1 = -1e9
      let rMax = 0
      for (let j = 0; j < NP; j++) {
        const o = (i * NP + j) * 4
        const x = s.pos[j * 3]
        const y = s.pos[j * 3 + 1]
        const z = s.pos[j * 3 + 2]
        const r = s.rad[j]
        this.ptsBuf[o] = x
        this.ptsBuf[o + 1] = y
        this.ptsBuf[o + 2] = z
        this.ptsBuf[o + 3] = r
        x0 = Math.min(x0, x)
        y0 = Math.min(y0, y)
        x1 = Math.max(x1, x)
        y1 = Math.max(y1, y)
        rMax = Math.max(rMax, r)
        zTop = Math.max(zTop, z + r + K[1] * 0.3)
      }
      const pad = rMax + K[1] + 3
      this.boxBuf.set([x0 - pad, y0 - pad, x1 + pad, y1 + pad], i * 4)
      const ax = s.pin === 'anchor' ? g.cx + s.lx * g.hw : 0
      const ay = s.pin === 'anchor' ? g.cy + s.ly * g.hh : 0
      const m = s.pin === 'anchor' ? s.mound : 0
      maxMound = Math.max(maxMound, m)
      this.ancBuf.set([ax, ay, m, 17], i * 4)
      this.ancDBuf.set([s.dirX ?? 0, s.dirY ?? -1, s.elong || 0, 0], i * 4)
    }
    zTop += maxMound

    const held = sim.strands
      .filter((s) => s.kind === 'reach' && s.state === 'attached')
      .sort((a, b) => a.lat - b.lat)
    let nbr = 0
    for (let i = 0; i + 1 < held.length && nbr < MAXBR; i++) {
      const A = held[i]
      const B = held[i + 1]
      const grow = Math.min(1, Math.max(0, (Math.min(A.life, B.life) - 0.3) * 4))
      const taut = Math.min(1, Math.max(0.25, 2.3 - Math.max(A.stretch, B.stretch)))
      for (const sp of [0.22, 0.42, 0.62]) {
        if (nbr >= MAXBR) break
        const j = Math.round(sp * (NP - 1)) * 3
        const ax = A.pos[j]
        const ay = A.pos[j + 1]
        const az = A.pos[j + 2]
        const bx = B.pos[j]
        const by = B.pos[j + 1]
        const bz = B.pos[j + 2]
        const dist = Math.hypot(bx - ax, by - ay)
        const r = 0.22 * sim.P.thickness * Math.min(1, Math.max(0, 1.6 - dist / 70)) * grow * taut
        if (r < 0.2) continue
        const rx = (A.pos[0] + B.pos[0]) / 2
        const ry = (A.pos[1] + B.pos[1]) / 2
        let mx = (ax + bx) / 2
        let my = (ay + by) / 2
        const dl = Math.hypot(rx - mx, ry - my) || 1
        const sag = dist * 0.22
        mx += ((rx - mx) / dl) * sag
        my += ((ry - my) / dl) * sag
        this.brBuf.set([ax, ay, az, r, mx, my, (az + bz) / 2 - dist * 0.05, r * 0.75, bx, by, bz, r], nbr * 12)
        nbr++
      }
    }

    let nc = 0
    if (sim.hand.on && sim.hand.m > 0.6) {
      for (const hair of [false, true]) {
        for (const s of sim.strands) {
          if (nc >= this.maxC) break
          if (!s.wrap || s.wrap.prog < 0.02) continue
          let x0 = 1e9
          let y0 = 1e9
          let x1 = -1e9
          let y1 = -1e9
          for (let j = 0; j < WP; j++) {
            const q = sim.coilPoint(s, j / (WP - 1), hair)
            this.coilBuf.set(q, (nc * WP + j) * 4)
            x0 = Math.min(x0, q[0])
            y0 = Math.min(y0, q[1])
            x1 = Math.max(x1, q[0])
            y1 = Math.max(y1, q[1])
          }
          const pad = 4 + K[1]
          this.cboxBuf.set([x0 - pad, y0 - pad, x1 + pad, y1 + pad], nc * 4)
          nc++
        }
      }
    }
    if (sim.hand.on) zTop = Math.max(zTop, sim.CURZ + sim.handTh() + 6)
    for (const s of sim.strands) {
      if (s.kind !== 'reach' || s.state !== 'attached') continue
      const spread = Math.min(9, Math.max(0, (s.stretch - 0.8) * 18)) * Math.min(1, Math.max(0, (s.life - 0.4) * 3))
      if (spread < 0.5) continue
      for (const side of [-1, 1, 0.4]) {
        if (nc >= this.maxC) break
        let x0 = 1e9
        let y0 = 1e9
        let x1 = -1e9
        let y1 = -1e9
        const q = [0, 0, 0, 0]
        for (let j = 0; j < WP; j++) {
          const f = j / (WP - 1)
          const fi = f * (NP - 1)
          const i0 = Math.min(NP - 2, Math.floor(fi))
          const t = fi - i0
          const a = i0 * 3
          const b = a + 3
          const P0 = s.pos
          const tx = P0[b] - P0[a]
          const ty = P0[b + 1] - P0[a + 1]
          const tl = Math.hypot(tx, ty) || 1
          const env = Math.sin(Math.PI * f) ** 1.4
          const wob = 0.75 + 0.25 * Math.sin(sim.time * 3.1 + f * 7 + s.phase + side)
          const off = side * spread * env * wob * (side > 0 ? 1 : 0.7)
          q[0] = P0[a] + (P0[b] - P0[a]) * t - (ty / tl) * off
          q[1] = P0[a + 1] + (P0[b + 1] - P0[a + 1]) * t + (tx / tl) * off
          q[2] = P0[a + 2] + (P0[b + 2] - P0[a + 2]) * t - spread * (side === 0.4 ? -0.25 : 0.35) * env
          q[3] = (0.24 + 0.1 * (1 - env)) * sim.P.thickness
          this.coilBuf.set(q, (nc * WP + j) * 4)
          x0 = Math.min(x0, q[0])
          y0 = Math.min(y0, q[1])
          x1 = Math.max(x1, q[0])
          y1 = Math.max(y1, q[1])
        }
        const pad = 4 + K[1]
        this.cboxBuf.set([x0 - pad, y0 - pad, x1 + pad, y1 + pad], nc * 4)
        nc++
      }
    }
    const handOn = sim.hand.on && sim.hand.ready ? 1 : 0

    let nb = 0
    for (const c of sim.crawlers) {
      if (nb >= MAXB) break
      this.blobBuf.set([c.x, c.y, c.z, c.r], nb * 4)
      this.blobZBuf[nb] = c.state === 'fall' ? 1 : c.sq
      zTop = Math.max(zTop, c.z + c.r + 2)
      nb++
    }
    this.ripBuf.fill(0)
    sim.ripples.forEach((r, i) => this.ripBuf.set([r.x, r.y, r.age, r.amp], i * 4))

    const labelScale = sim.labelCss / LABEL_PX
    const lb = [g.cx, g.cy + 1, (LABEL_W * labelScale) / 2, (LABEL_H * labelScale) / 2]
    const time2 = sim.reduced ? 3 : sim.time

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo)
    gl.viewport(0, 0, this.W, this.H)
    gl.useProgram(p1.prog)
    gl.bindVertexArray(this.vao)
    const u1 = p1.u
    gl.uniform2f(u1.uRes, this.W, this.H)
    gl.uniform1f(u1.uDpr, DPR)
    gl.uniform1f(u1.uTime, time2)
    gl.uniform4f(u1.uBtn, g.cx, g.cy, g.hw, g.hh)
    gl.uniform4f(u1.uBtnZ2, sim.btn.lift * LIFT_H, BEVEL, 0, 0)
    gl.uniform4f(u1.uBtnZ, g.top, sim.btn.sink * Math.min(1, sim.btn.intro), sim.btn.dome * Math.min(1, sim.btn.intro), 0)
    gl.uniform4f(u1.uPull, sim.pull.x, sim.pull.y, sim.pull.amt, 34)
    gl.uniform4f(u1.uPeak, sim.peak.x, sim.peak.y, sim.peak.amt * PEAK_H * sim.P.pull, 24)
    gl.uniform1i(u1.uNS, ns)
    gl.uniform4fv(u1.uPts, this.ptsBuf)
    gl.uniform4fv(u1.uBox, this.boxBuf)
    gl.uniform4fv(u1.uAnc, this.ancBuf)
    gl.uniform4fv(u1.uAncD, this.ancDBuf)
    gl.uniform1i(u1.uNBr, nbr)
    gl.uniform4fv(u1.uBr, this.brBuf)
    gl.uniform1i(u1.uNB, nb)
    gl.uniform4fv(u1.uBlob, this.blobBuf)
    gl.uniform1fv(u1.uBlobZ, this.blobZBuf)
    gl.uniform4fv(u1.uRip, this.ripBuf)
    gl.uniform4f(u1.uLabelBox, lb[0], lb[1], lb[2], lb[3])
    gl.uniform1f(u1.uEmboss, 0)
    gl.uniform1f(u1.uZTop, zTop)
    gl.uniform3f(u1.uK, K[0], K[1], K[2])
    gl.uniform1i(u1.uLabel, 1)
    gl.uniform1i(u1.uNC, nc)
    gl.uniform4fv(u1.uCoil, this.coilBuf)
    gl.uniform4fv(u1.uCBox, this.cboxBuf)
    gl.uniform4f(u1.uHand, sim.cur.x + sim.hand.ox, sim.cur.y + sim.hand.oy, sim.hand.s, handOn)
    gl.uniform4f(u1.uHand2, Math.cos(sim.hand.ang), Math.sin(sim.hand.ang), sim.CURZ, sim.handTh())
    gl.uniform3f(u1.uCoat, sim.hand.coat, 22, sim.hand.thr)
    gl.uniform2f(u1.uCoatOff, COAT_ANCHOR.x - sim.btn.cx, COAT_ANCHOR.y - sim.btn.cy)
    gl.uniform1i(u1.uHandSDF, 2)
    gl.activeTexture(gl.TEXTURE2)
    gl.bindTexture(gl.TEXTURE_2D, this.handSdfTex)
    gl.uniform1i(u1.uArrowSDF, 5)
    gl.activeTexture(gl.TEXTURE5)
    gl.bindTexture(gl.TEXTURE_2D, this.arrowSdfTex)
    gl.uniform1f(u1.uMorph, sim.hand.m)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, this.labelTex)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.gTex)
    gl.generateMipmap(gl.TEXTURE_2D)

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.cFbo)
    gl.viewport(0, 0, this.W, this.H)
    gl.useProgram(p2.prog)
    const u2 = p2.u
    gl.uniform1i(u2.uG, 0)
    gl.uniform1i(u2.uLabel, 1)
    gl.uniform2f(u2.uRes, this.W, this.H)
    gl.uniform1f(u2.uDpr, DPR)
    gl.uniform1f(u2.uTime, time2)
    gl.uniform4f(u2.uLabelBox, lb[0], lb[1], lb[2], lb[3])
    gl.uniform1f(u2.uLabelAmt, sim.labelAmt)
    gl.uniform1f(u2.uLabelLod, Math.max(0, Math.log2(LABEL_W / (2 * lb[2] * DPR)) - 0.6))
    gl.uniform1f(u2.uIri, sim.P.sheen)
    gl.uniform1f(u2.uZMax, zTop)
    gl.uniform1f(u2.uLift, sim.btn.lift)
    gl.uniform4f(u2.uBtnP, g.cx, g.cy, g.hw, g.hh)
    const inkHalf = (sim.labelInkW * sim.labelCss) / LABEL_PX / 2
    gl.uniform2f(u2.uWin, -(inkHalf + 16) / g.hw, 15 / g.hw)
    gl.uniform2f(u2.uBtnH, g.top, sim.btn.lift * LIFT_H)
    gl.uniform4f(u2.uHand, sim.cur.x + sim.hand.ox, sim.cur.y + sim.hand.oy, sim.hand.s, handOn)
    gl.uniform4f(u2.uHand2, Math.cos(sim.hand.ang), Math.sin(sim.hand.ang), sim.CURZ, sim.handTh())
    gl.uniform1i(u2.uHandCol, 3)
    gl.activeTexture(gl.TEXTURE3)
    gl.bindTexture(gl.TEXTURE_2D, this.handColTex)
    gl.uniform1i(u2.uArrowCol, 6)
    gl.activeTexture(gl.TEXTURE6)
    gl.bindTexture(gl.TEXTURE_2D, this.arrowColTex)
    gl.uniform1f(u2.uMorph, sim.hand.m)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.useProgram(p3.prog)
    gl.uniform1i(p3.u.uC, 4)
    gl.uniform2f(p3.u.uRes, this.W, this.H)
    gl.activeTexture(gl.TEXTURE4)
    gl.bindTexture(gl.TEXTURE_2D, this.cTex)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  dispose(loseContext = true) {
    if (this.disposed) return
    this.disposed = true
    this.ready = false
    const gl = this.gl
    gl.deleteTexture(this.labelTex)
    gl.deleteTexture(this.handColTex)
    gl.deleteTexture(this.handSdfTex)
    gl.deleteTexture(this.arrowColTex)
    gl.deleteTexture(this.arrowSdfTex)
    if (this.gTex) gl.deleteTexture(this.gTex)
    if (this.cTex) gl.deleteTexture(this.cTex)
    gl.deleteFramebuffer(this.fbo)
    gl.deleteFramebuffer(this.cFbo)
    gl.deleteVertexArray(this.vao)
    this.deletePrograms()
    if (loseContext) {
      const lose = gl.getExtension('WEBGL_lose_context')
      lose?.loseContext()
    }
  }
}
