/**
 * DOM/lifecycle integration for the original Venom button.
 *
 * The renderer draws into an oversized local canvas centred on the real link.
 * The link keeps its native anchor, focus ring, keyboard activation, and touch
 * behaviour; this module only adds the 3D scene, the scoped custom cursor, and
 * the responsive canvas sizing. The simulation itself lives in simulation.ts.
 */
import { VenomRenderer } from './renderer'
import { VenomSimulation } from './simulation'
import { LABEL_H, LABEL_PX, LABEL_W, SUB } from './types'

export interface VenomSceneOptions {
  label: string
  reduced: boolean
  onFail?: (reason: string) => void
}

export interface VenomSceneHandle {
  destroy(): void
}

const CURSOR_CLASS = 'venom-cursor-none'

export function createVenomScene(
  canvas: HTMLCanvasElement,
  link: HTMLElement,
  options: VenomSceneOptions,
): VenomSceneHandle | null {
  let sim: VenomSimulation | null = null
  let renderer: VenomRenderer | null = null
  let destroyed = false
  let running = false
  let raf = 0
  let last = 0
  let acc = 0
  let quality = 1
  let ema = 1 / 60
  let slowFor = 0
  let canvasW = 1
  let canvasH = 1
  let zoneRect = new DOMRect()
  let engaged = false
  let labelShown = false
  let canvasReady = false
  let iconsReady = false
  let layoutRaf = 0
  const cleanups: Array<() => void> = []

  const labelCanvas = document.createElement('canvas')
  labelCanvas.width = LABEL_W
  labelCanvas.height = LABEL_H
  const lctx = labelCanvas.getContext('2d')

  const add = (target: EventTarget, type: string, fn: (e: Event) => void, opts?: AddEventListenerOptions) => {
    target.addEventListener(type, fn as EventListener, opts)
    cleanups.push(() => target.removeEventListener(type, fn as EventListener, opts))
  }

  const setEngaged = (on: boolean) => {
    if (engaged === on) return
    engaged = on
    document.body.classList.toggle(CURSOR_CLASS, on)
  }

  const iconsDone = () => {
    iconsReady = true
    if (sim) sim.hand.ready = true
  }

  function onProgramsReady() {
    if (destroyed || !renderer || !sim) return
    layout()
    start()
    if (document.visibilityState !== 'visible') drawFrame()
  }

  function onProgramsError(err: Error) {
    if (destroyed) return
    options.onFail?.(err.message)
    stop()
    renderer?.dispose()
    renderer = null
  }

  try {
    renderer = new VenomRenderer(canvas, iconsDone, onProgramsReady, onProgramsError)
  } catch (err) {
    options.onFail?.(err instanceof Error ? err.message : String(err))
    return null
  }

  sim = new VenomSimulation(options.reduced, renderer.maxS, renderer.maxC)
  sim.hand.ready = iconsReady
  renderer.attach(sim)

  const drawLabel = () => {
    if (!lctx || !sim) return
    lctx.clearRect(0, 0, LABEL_W, LABEL_H)
    const fontPx = LABEL_PX
    lctx.font = `600 ${fontPx}px "Inter", system-ui, -apple-system, "Segoe UI", sans-serif`
    lctx.fillStyle = '#fff'
    lctx.strokeStyle = '#fff'
    lctx.lineWidth = 15
    lctx.lineCap = 'round'
    lctx.lineJoin = 'round'
    lctx.textAlign = 'left'
    lctx.textBaseline = 'alphabetic'
    const text = options.label
    const m = lctx.measureText(text)
    const inkW = m.actualBoundingBoxLeft + m.actualBoundingBoxRight || m.width
    const gap = 100
    const icon = 130
    const groupW = m.width + gap + icon
    const x = (LABEL_W - groupW) / 2
    const baseline = LABEL_H / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2
    lctx.fillText(text, x, baseline)

    const ix = x + m.width + gap
    const iy = (LABEL_H - icon) / 2
    const a = icon * 0.23
    const b = icon * 0.77
    lctx.beginPath()
    lctx.moveTo(ix + a, iy + b)
    lctx.lineTo(ix + b, iy + a)
    lctx.moveTo(ix + b * 0.55, iy + a)
    lctx.lineTo(ix + b, iy + a)
    lctx.lineTo(ix + b, iy + a + icon * 0.42)
    lctx.stroke()

    sim.labelInkW = inkW
    renderer?.uploadLabel(labelCanvas)
    sim.labelTarget = 1
  }

  const updateZoneRect = () => {
    if (!canvas || destroyed) return
    zoneRect = canvas.getBoundingClientRect()
  }

  const resizeCanvas = (force = false) => {
    if (!renderer || !sim || destroyed) return
    // The source caps at 2x. This is a secondary nav effect: at 2x the active
    // tendril/hand state drops frames on a mid-range GPU, while 1.5x still
    // gives more than one device pixel per CSS pixel and looks the same.
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5) * quality
    const cssW = sim.worldW * sim.scale
    const cssH = sim.worldH * sim.scale
    canvas.style.width = `${cssW}px`
    canvas.style.height = `${cssH}px`
    const w = Math.max(1, Math.round(cssW * dpr))
    const h = Math.max(1, Math.round(cssH * dpr))
    if (force || w !== canvasW || h !== canvasH) {
      canvasW = w
      canvasH = h
      renderer.resize(w, h)
      updateZoneRect()
    }
  }

  const layout = () => {
    if (!sim || destroyed) return
    const r = link.getBoundingClientRect()
    if (r.width < 8 || r.height < 8) return
    sim.setLayout(r.width, r.height)
    const fontSize = parseFloat(getComputedStyle(link).fontSize) || 12
    sim.labelCss = fontSize / sim.scale
    canvas.style.left = '50%'
    canvas.style.top = '50%'
    canvas.style.transform = 'translate(-50%, -50%)'
    drawLabel()
    resizeCanvas(true)
  }

  const point = (clientX: number, clientY: number) => {
    if (!sim) return { x: 0, y: 0, inside: false }
    const sx = zoneRect.width / Math.max(1, sim.worldW)
    const sy = zoneRect.height / Math.max(1, sim.worldH)
    const x = (clientX - zoneRect.left) / (sx || 1)
    const y = (clientY - zoneRect.top) / (sy || 1)
    return {
      x,
      y,
      inside: clientX >= zoneRect.left && clientX <= zoneRect.right && clientY >= zoneRect.top && clientY <= zoneRect.bottom,
    }
  }

  const onPointerMove = (e: Event) => {
    if (!sim || destroyed) return
    const ev = e as PointerEvent
    const p = point(ev.clientX, ev.clientY)
    const now = performance.now()
    const dts = Math.max(1, now - sim.cur.t) / 1000
    if (sim.cur.present && sim.cur.mouse) {
      sim.cur.vx = (p.x - sim.cur.lx) / dts
      sim.cur.vy = (p.y - sim.cur.ly) / dts
    }
    sim.cur.t = now
    sim.cur.x = sim.cur.lx = p.x
    sim.cur.y = sim.cur.ly = p.y
    sim.cur.mouse = ev.pointerType === 'mouse' || ev.pointerType === 'pen'
    // The oversized canvas overlaps neighbouring nav controls. Never let the
    // goo (or the drawn cursor) latch onto a control that is not this link.
    const target =
      ev.target instanceof Element
        ? ev.target.closest(
            'a, button, input, select, textarea, summary, [role="button"], [role="link"]',
          )
        : null
    const foreign = !!target && !link.contains(target)
    sim.cur.present = p.inside && !foreign && (sim.cur.mouse || sim.cur.down)
    if (!sim.cur.present) setEngaged(false)
  }

  const onRawMove = (e: Event) => {
    if (!sim || destroyed || !sim.cur.present || !sim.cur.mouse) return
    const ev = e as PointerEvent
    const p = point(ev.clientX, ev.clientY)
    sim.cur.x = p.x
    sim.cur.y = p.y
  }

  const onDocumentLeave = () => {
    if (!sim) return
    sim.cur.present = false
    sim.cur.down = false
    setEngaged(false)
  }

  const onWindowBlur = () => {
    if (!sim) return
    sim.cur.present = false
    sim.cur.down = false
    setEngaged(false)
  }

  const onPointerUp = (e: Event) => {
    if (!sim || destroyed) return
    const ev = e as PointerEvent
    const p = point(ev.clientX, ev.clientY)
    if (sim.btn.pressTarget) sim.press(false, p.x, p.y)
    sim.cur.down = false
    if (ev.pointerType === 'touch') {
      sim.cur.present = false
      setEngaged(false)
    }
  }

  const onLinkDown = (e: Event) => {
    if (!sim || destroyed) return
    const ev = e as PointerEvent
    const p = point(ev.clientX, ev.clientY)
    if (sim.isInside(p.x, p.y)) {
      sim.cur.down = true
      sim.cur.x = sim.cur.lx = p.x
      sim.cur.y = sim.cur.ly = p.y
      sim.cur.present = true
      sim.press(true)
    }
  }

  const onKeyDown = (e: Event) => {
    if (!sim || destroyed) return
    const ev = e as KeyboardEvent
    if ((ev.key === 'Enter' || ev.key === ' ') && !ev.repeat) sim.press(true)
  }

  const onKeyUp = (e: Event) => {
    if (!sim || destroyed) return
    const ev = e as KeyboardEvent
    if (ev.key === 'Enter' || ev.key === ' ') {
      const g = sim.geo()
      sim.press(false, g.cx, g.cy)
    }
  }

  const onVisibility = () => {
    if (document.visibilityState === 'visible') {
      start()
    } else {
      stop()
      if (sim) {
        sim.cur.present = false
        sim.cur.down = false
      }
      setEngaged(false)
    }
  }

  const onContextLost = (e: Event) => {
    e.preventDefault()
    stop()
    renderer?.dispose(false)
    renderer = null
    setEngaged(false)
    if (sim) {
      sim.cur.present = false
      sim.hand.ready = false
      sim.hand.on = false
    }
    iconsReady = false
    canvasReady = false
    labelShown = false
    canvas.removeAttribute('data-ready')
    delete link.dataset.venomReady
  }

  const onContextRestored = () => {
    if (destroyed || !sim) return
    try {
      renderer = new VenomRenderer(canvas, iconsDone, onProgramsReady, onProgramsError)
      renderer.attach(sim)
    } catch (err) {
      options.onFail?.(err instanceof Error ? err.message : String(err))
    }
  }

  add(window, 'pointermove', onPointerMove, { passive: true })
  if ('onpointerrawupdate' in window) add(window, 'pointerrawupdate', onRawMove, { passive: true })
  add(document.documentElement, 'pointerleave', onDocumentLeave)
  add(window, 'blur', onWindowBlur)
  add(window, 'pointerup', onPointerUp)
  add(window, 'pointercancel', onPointerUp)
  add(link, 'pointerdown', onLinkDown)
  add(link, 'keydown', onKeyDown)
  add(link, 'keyup', onKeyUp)
  add(document, 'visibilitychange', onVisibility)
  add(canvas, 'webglcontextlost', onContextLost)
  add(canvas, 'webglcontextrestored', onContextRestored)

  const onWindowResize = () => {
    if (layoutRaf) return
    layoutRaf = requestAnimationFrame(() => {
      layoutRaf = 0
      layout()
    })
  }
  add(window, 'resize', onWindowResize)
  add(window, 'orientationchange', onWindowResize)

  const ro = new ResizeObserver(() => {
    if (layoutRaf) return
    layoutRaf = requestAnimationFrame(() => {
      layoutRaf = 0
      layout()
    })
  })
  ro.observe(link)

  const drawFrame = () => {
    if (!renderer || !sim) return
    renderer.render()
    if (!canvasReady) {
      canvasReady = true
      canvas.dataset.ready = 'true'
    }
    if (!labelShown && sim.labelAmt > 0.35) {
      labelShown = true
      link.dataset.venomReady = 'true'
    }
  }

  const frame = (now: number) => {
    if (!running || destroyed) return
    raf = requestAnimationFrame(frame)
    let dt = (now - last) / 1000
    last = now
    if (dt > 0.1) dt = 0.1
    ema += (dt - ema) * 0.05
    acc += dt
    let n = 0
    if (sim) {
      while (acc >= SUB && n < 40) {
        sim.step(SUB)
        acc -= SUB
        n++
      }
      if (n === 40) acc = 0
      setEngaged(sim.hand.on)
    }
    drawFrame()
    if (ema > 1 / 40 && dt < 0.09 && document.visibilityState === 'visible') slowFor += dt
    else slowFor = 0
    if (slowFor > 2 && quality > 0.8) {
      quality = Math.max(0.8, quality - 0.1)
      slowFor = 0
      resizeCanvas(true)
    }
  }

  function start() {
    if (running || destroyed || !renderer?.ready || document.visibilityState !== 'visible') return
    running = true
    last = performance.now()
    raf = requestAnimationFrame(frame)
  }

  function stop() {
    running = false
    if (raf) cancelAnimationFrame(raf)
    raf = 0
  }

  layout()
  updateZoneRect()
  resizeCanvas(true)
  start()
  if (document.visibilityState !== 'visible') drawFrame()

  if ('fonts' in document) {
    document.fonts
      .load(`600 ${LABEL_PX}px "Inter"`)
      .then(() => {
        if (!destroyed) {
          drawLabel()
          resizeCanvas(true)
        }
      })
      .catch(() => {})
  }

  return {
    destroy() {
      destroyed = true
      stop()
      if (layoutRaf) cancelAnimationFrame(layoutRaf)
      ro.disconnect()
      for (const fn of cleanups) fn()
      setEngaged(false)
      sim = null
      renderer?.dispose()
      renderer = null
      canvas.removeAttribute('data-ready')
      delete link.dataset.venomReady
    },
  }
}
