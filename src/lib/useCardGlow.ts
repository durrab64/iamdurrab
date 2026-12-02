import { useEffect } from 'react'

/**
 * A single delegated pointer listener that feeds a soft radial light into
 * whichever bento card is under the cursor. No per-card listeners, no render
 * loop; work is coalesced into one animation frame.
 */
export function useCardGlow(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return

    let active: HTMLElement | null = null
    let pointerX = 0
    let pointerY = 0
    let frame = 0

    const paint = () => {
      frame = 0
      if (!active) return

      const rect = active.getBoundingClientRect()
      active.style.setProperty('--glow-x', `${pointerX - rect.left}px`)
      active.style.setProperty('--glow-y', `${pointerY - rect.top}px`)
      active.style.setProperty('--glow-opacity', '1')
    }

    const reset = (card: HTMLElement | null) => {
      if (!card) return
      card.style.setProperty('--glow-opacity', '0')
    }

    const onPointerMove = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Element)) return

      const card = target.closest<HTMLElement>('.bento-card')

      if (card !== active) {
        reset(active)
        active = card
      }

      if (!active) return

      pointerX = event.clientX
      pointerY = event.clientY

      if (!frame) frame = requestAnimationFrame(paint)
    }

    const onPointerOut = (event: PointerEvent) => {
      if (!active) return

      const related = event.relatedTarget
      if (related instanceof Node && active.contains(related)) return

      reset(active)
      active = null
    }

    document.addEventListener('pointermove', onPointerMove, { passive: true })
    document.addEventListener('pointerout', onPointerOut, { passive: true })

    return () => {
      cancelAnimationFrame(frame)
      reset(active)
      active = null
      document.removeEventListener('pointermove', onPointerMove)
      document.removeEventListener('pointerout', onPointerOut)
    }
  }, [enabled])
}
