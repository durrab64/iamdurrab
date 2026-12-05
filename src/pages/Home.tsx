import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import IdentityBento from '../components/bento/IdentityBento'
import PortraitBento from '../components/bento/PortraitBento'
import ProjectsBento from '../components/bento/ProjectsBento'
import AboutBento from '../components/bento/AboutBento'
import StackBento from '../components/bento/StackBento'
import ContactBento from '../components/bento/ContactBento'
import {
  BENTO_DIRECTIONS,
  BENTO_DURATION,
  BENTO_EASE,
  BENTO_STAGGER,
  bentoCellVariants,
  type BentoDirection,
} from '../lib/bentoMotion'
import { homeJsonLd, routeSeo, useSeo } from '../lib/seo'

const canObserve = typeof IntersectionObserver !== 'undefined'

export default function Home() {
  useSeo({ ...routeSeo.home, jsonLd: homeJsonLd })
  const reduce = useReducedMotion() ?? false
  const reveal = !reduce && canObserve

  return (
    <div className="wrap py-3 sm:py-4 lg:py-5">
      <div className="bento-layout">
        <Cell
          className="bento-identity"
          direction={BENTO_DIRECTIONS.identity}
          delay={0}
          reveal={reveal}
        >
          <IdentityBento />
        </Cell>

        <Cell
          className="bento-portrait"
          direction={BENTO_DIRECTIONS.portrait}
          delay={BENTO_STAGGER}
          reveal={reveal}
        >
          <PortraitBento />
        </Cell>

        <Cell
          className="bento-projects"
          direction={BENTO_DIRECTIONS.projects}
          delay={BENTO_STAGGER * 2}
          reveal={reveal}
        >
          <ProjectsBento />
        </Cell>

        <Cell
          className="bento-about"
          direction={BENTO_DIRECTIONS.about}
          delay={0}
          reveal={reveal}
        >
          <AboutBento />
        </Cell>

        <Cell
          className="bento-toolkit"
          direction={BENTO_DIRECTIONS.toolkit}
          delay={BENTO_STAGGER}
          reveal={reveal}
        >
          <StackBento />
        </Cell>

        <Cell
          className="bento-contact"
          direction={BENTO_DIRECTIONS.contact}
          delay={BENTO_STAGGER * 2}
          reveal={reveal}
        >
          <ContactBento />
        </Cell>
      </div>
    </div>
  )
}

function Cell({
  children,
  className,
  delay,
  direction,
  reveal,
}: {
  children: ReactNode
  className: string
  delay: number
  direction: BentoDirection
  reveal: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [scrolledPast, setScrolledPast] = useState(false)

  // If a jump scroll skips a card entirely, its viewport observer never fires.
  // Reveal it once it is above the viewport so it cannot remain invisible.
  useEffect(() => {
    if (!reveal || scrolledPast) return

    const check = () => {
      if (ref.current && ref.current.getBoundingClientRect().top < 0) {
        setScrolledPast(true)
      }
    }

    check()
    window.addEventListener('scroll', check, { passive: true })
    window.addEventListener('resize', check)
    return () => {
      window.removeEventListener('scroll', check)
      window.removeEventListener('resize', check)
    }
  }, [reveal, scrolledPast])

  return (
    <motion.div
      ref={ref}
      className={className}
      custom={direction}
      initial={reveal ? 'hidden' : false}
      animate={reveal && scrolledPast ? 'visible' : undefined}
      whileInView={reveal ? 'visible' : undefined}
      viewport={{ once: true, amount: 0.18, margin: '0px 0px -6% 0px' }}
      variants={bentoCellVariants}
      transition={
        reveal ? { duration: BENTO_DURATION, delay, ease: BENTO_EASE } : undefined
      }
    >
      {children}
    </motion.div>
  )
}
