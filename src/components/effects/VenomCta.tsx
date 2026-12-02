import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { createVenomScene } from '../../venom/VenomScene'

interface VenomCtaProps {
  to: string
  label: string
  className?: string
}

/**
 * The original Venom button, mounted on the real navigation link.
 *
 * The canvas is oversized so the tendrils can leave the pill, but all input
 * still belongs to the link: click, Enter/Space, focus outline, and touch keep
 * working. If WebGL2 is unavailable the component keeps its styled HTML label.
 */
export default function VenomCta({ to, label, className = '' }: VenomCtaProps) {
  const linkRef = useRef<HTMLAnchorElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const link = linkRef.current
    const canvas = canvasRef.current
    if (!link || !canvas) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const handle = createVenomScene(canvas, link, {
      label,
      reduced,
      onFail: (reason) => {
        link.dataset.venomFailed = 'true'
        console.warn('Venom CTA fallback:', reason)
      },
    })
    return () => handle?.destroy()
  }, [label])

  return (
    <Link
      ref={linkRef}
      to={to}
      className={`symbiote-cta symbiote-cta--nav venom-cta inline-flex whitespace-nowrap btn-primary rounded-full px-3.5 lg:px-4 py-2.5 text-[12px] font-semibold tracking-[0.02em] ${className}`}
    >
      <canvas ref={canvasRef} className="venom-cta__canvas" aria-hidden="true" tabIndex={-1} />
      <span className="venom-cta__label">{label}</span>
      <ArrowUpRight className="venom-cta__arrow" size={13} aria-hidden="true" />
    </Link>
  )
}
