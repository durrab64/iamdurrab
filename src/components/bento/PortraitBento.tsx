import { useState } from 'react'
import { BentoCard } from './BentoPrimitives'

const PORTRAIT_SIZES =
  '(min-width: 1200px) 280px, (min-width: 900px) 37vw, (min-width: 768px) 35vw, 100vw'

const imageProps = {
  alt: 'Muhammad Durrab Rehan photographed outdoors in violet light',
  width: 900,
  height: 1200,
  loading: 'eager',
  decoding: 'async',
  fetchPriority: 'high',
  draggable: false,
  className: 'portrait-card__image',
} as const

export default function PortraitBento() {
  const [jpegFallback, setJpegFallback] = useState(false)

  return (
    <BentoCard className="portrait-card">
      <div className="portrait-card__media">
        {jpegFallback ? (
          <img src="/images/portrait.jpg" {...imageProps} />
        ) : (
          <picture>
            <source
              srcSet="/images/portrait-480.webp 480w, /images/portrait-768.webp 768w, /images/portrait.webp 900w"
              sizes={PORTRAIT_SIZES}
              type="image/webp"
            />
            <img
              src="/images/portrait.jpg"
              {...imageProps}
              onError={() => setJpegFallback(true)}
            />
          </picture>
        )}
      </div>

      <span className="portrait-card__tint" aria-hidden="true" />
      <span className="portrait-card__glow" aria-hidden="true" />
      <span className="portrait-card__wash" aria-hidden="true" />
      <span className="aura-grain portrait-card__grain" aria-hidden="true" />

      <div className="portrait-card__top">
        <span className="portrait-card__eyebrow">01 / That&apos;s Me</span>
        <span className="portrait-card__meta">Portrait</span>
      </div>

      <div className="portrait-card__caption">
        <span className="portrait-card__rule" aria-hidden="true" />
        <p className="portrait-card__name">
          Muhammad
          <br />
          Durrab Rehan
        </p>
        <p className="portrait-card__role">Full Stack Developer</p>
      </div>
    </BentoCard>
  )
}
