import { useEffect, useLayoutEffect, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'
import { useMediaQuery } from '../../lib/useMediaQuery'
import { useShaderSurface } from '../../lib/useShaderSurface'
import { liquidFragmentShader } from '../../shaders/liquid'

type Props = {
  variant?: 'nav' | 'hero'
}

/**
 * Decorative liquid surface placed inside the CTA link. It never receives
 * pointer events; the link keeps its native hit area, focus ring, and action.
 */
export default function SymbioteSurface({ variant = 'nav' }: Props) {
  const reduce = useReducedMotion() ?? false
  const finePointer = useMediaQuery('(min-width: 768px) and (hover: hover) and (pointer: fine)')

  const buttonSize = useRef({ width: 120, height: 40 })
  const target = useRef({ x: 0.5, y: 0.5, hover: 0, press: 0 })
  const smooth = useRef({ x: 0.5, y: 0.5, hover: 0, press: 0 })

  const { canvasRef } = useShaderSurface({
    fragmentShader: liquidFragmentShader,
    enabled: finePointer,
    getUniforms: ({ width, height }) => {
      smooth.current.x += (target.current.x - smooth.current.x) * 0.14
      smooth.current.y += (target.current.y - smooth.current.y) * 0.14
      smooth.current.hover += (target.current.hover - smooth.current.hover) * 0.09
      smooth.current.press += (target.current.press - smooth.current.press) * 0.16

      return {
        u_button: [buttonSize.current.width, buttonSize.current.height],
        u_pointer: [smooth.current.x * width, smooth.current.y * height],
        u_hover: smooth.current.hover,
        u_press: smooth.current.press,
        u_reach: variant === 'nav' ? 0.55 : 1,
      }
    },
    maxDpr: 2,
    fps: 45,
    staticFrame: reduce,
  })

  useLayoutEffect(() => {
    if (!finePointer) return

    const host = canvasRef.current?.parentElement?.parentElement
    if (!host) return

    const measure = () => {
      const rect = host.getBoundingClientRect()
      buttonSize.current = {
        width: Math.max(1, rect.width),
        height: Math.max(1, rect.height),
      }
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(host)

    return () => observer.disconnect()
  }, [canvasRef, finePointer])

  useEffect(() => {
    if (!finePointer || reduce) return

    const surface = canvasRef.current?.parentElement
    const host = surface?.parentElement
    if (!surface || !host) return

    const maxMagnet = variant === 'nav' ? 2.2 : 4.5

    const resetMagnet = () => {
      host.style.setProperty('--mag-x', '0px')
      host.style.setProperty('--mag-y', '0px')
    }

    const onPointerMove = (event: PointerEvent) => {
      const hostRect = host.getBoundingClientRect()
      const surfaceRect = surface.getBoundingClientRect()

      const normalizedX = (event.clientX - (hostRect.left + hostRect.width / 2)) / (hostRect.width / 2)
      const normalizedY = (event.clientY - (hostRect.top + hostRect.height / 2)) / (hostRect.height / 2)

      host.style.setProperty(
        '--mag-x',
        `${Math.max(-maxMagnet, Math.min(maxMagnet, normalizedX * maxMagnet))}px`,
      )
      host.style.setProperty(
        '--mag-y',
        `${Math.max(-maxMagnet, Math.min(maxMagnet, normalizedY * maxMagnet))}px`,
      )

      target.current.x = (event.clientX - surfaceRect.left) / Math.max(1, surfaceRect.width)
      target.current.y = (event.clientY - surfaceRect.top) / Math.max(1, surfaceRect.height)
      target.current.hover = 1
    }

    const onPointerEnter = () => {
      target.current.hover = 1
    }

    const onPointerLeave = () => {
      target.current.hover = 0
      target.current.press = 0
      resetMagnet()
    }

    const onPointerDown = () => {
      target.current.press = 1
    }

    const onPointerUp = () => {
      target.current.press = 0
    }

    host.addEventListener('pointermove', onPointerMove, { passive: true })
    host.addEventListener('pointerenter', onPointerEnter)
    host.addEventListener('pointerleave', onPointerLeave)
    host.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointerup', onPointerUp)

    return () => {
      host.removeEventListener('pointermove', onPointerMove)
      host.removeEventListener('pointerenter', onPointerEnter)
      host.removeEventListener('pointerleave', onPointerLeave)
      host.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointerup', onPointerUp)
      resetMagnet()
    }
  }, [canvasRef, finePointer, reduce, variant])

  return (
    <span className={`symbiote-surface symbiote-surface--${variant}`} aria-hidden="true">
      {finePointer && <canvas ref={canvasRef} />}
    </span>
  )
}
