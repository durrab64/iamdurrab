import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import { useMediaQuery } from '../../lib/useMediaQuery'
import { useShaderSurface } from '../../lib/useShaderSurface'
import { heroFragmentShader } from '../../shaders/hero'

export default function HeroSymbiote() {
  const reduce = useReducedMotion() ?? false
  const compact = useMediaQuery('(max-width: 767px)')

  const target = useRef({ x: 0.72, y: 0.38, hover: 0 })
  const smooth = useRef({ x: 0.72, y: 0.38, hover: 0 })
  const [idle, setIdle] = useState(false)

  // The shader is decorative: wait for idle so compiling it never competes
  // with the first paint, then fade the canvas in exactly as before.
  useEffect(() => {
    const enable = () => setIdle(true)

    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(enable, { timeout: 1500 })
      return () => window.cancelIdleCallback(id)
    }

    const id = setTimeout(enable, 800)
    return () => clearTimeout(id)
  }, [])

  const { canvasRef } = useShaderSurface({
    fragmentShader: heroFragmentShader,
    enabled: idle,
    getUniforms: () => {
      smooth.current.x += (target.current.x - smooth.current.x) * 0.055
      smooth.current.y += (target.current.y - smooth.current.y) * 0.055
      smooth.current.hover += (target.current.hover - smooth.current.hover) * 0.045

      return {
        u_pointer: [smooth.current.x, smooth.current.y],
        u_hover: smooth.current.hover,
      }
    },
    maxDpr: compact ? 1 : 1.35,
    fps: compact ? 26 : 36,
    staticFrame: reduce,
  })

  useEffect(() => {
    if (reduce) return

    const canvas = canvasRef.current
    const host = canvas?.closest<HTMLElement>('.identity-card')
    if (!host) return

    const onPointerMove = (event: PointerEvent) => {
      const rect = host.getBoundingClientRect()
      target.current.x = (event.clientX - rect.left) / Math.max(1, rect.width)
      target.current.y = 1 - (event.clientY - rect.top) / Math.max(1, rect.height)
      target.current.hover = 1
    }

    const onPointerLeave = () => {
      target.current.hover = 0
    }

    host.addEventListener('pointermove', onPointerMove, { passive: true })
    host.addEventListener('pointerleave', onPointerLeave)

    return () => {
      host.removeEventListener('pointermove', onPointerMove)
      host.removeEventListener('pointerleave', onPointerLeave)
    }
  }, [canvasRef, reduce])

  return <canvas ref={canvasRef} className="hero-symbiote" aria-hidden="true" />
}
