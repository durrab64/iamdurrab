import { Suspense, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { m, useReducedMotion } from 'framer-motion'
import { useCardGlow } from '../lib/useCardGlow'
import Navbar from './Navbar'
import Footer from './Footer'

export function SectionHead({ index, label }: { index: string; label: string }) {
  return (
    <div className="flex items-center gap-4">
      <span className="font-mono text-[10px] tracking-[0.2em] text-[var(--text-3)]">{index}</span>
      <span className="h-px w-10 bg-[var(--line-strong)]" />
      <span className="eyebrow">{label}</span>
    </div>
  )
}

export default function Layout() {
  const loc = useLocation()
  const reduce = useReducedMotion() ?? false
  const isHome = loc.pathname === '/'

  useCardGlow(!reduce)

  useEffect(() => {
    if (loc.hash) {
      const id = loc.hash.replace('#', '')
      const timer = window.setTimeout(() => {
        const el = document.getElementById(id)
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 80)
      return () => window.clearTimeout(timer)
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [loc.pathname, loc.hash])

  return (
    <div className="min-h-screen flex flex-col relative">
      <div className="aura-field" aria-hidden="true">
        <span className="aura-bloom aura-bloom--right" />
        <span className="aura-bloom aura-bloom--left" />
        <span className="aura-bloom aura-bloom--ice" />
        <span className="aura-arc aura-arc--one" />
        <span className="aura-arc aura-arc--two" />
        <span className="aura-grain" />
      </div>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-[100] focus:py-3 btn-primary px-4 py-2 rounded-lg text-sm">Skip to content</a>
      <Navbar />
      <main id="main" className="flex-1 pt-[76px]">
        <m.div
          key={loc.pathname}
          initial={isHome || reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
        >
          <Suspense fallback={null}>
            <Outlet />
          </Suspense>
        </m.div>
      </main>
      <Footer />
    </div>
  )
}
