import { motion, useReducedMotion } from 'framer-motion'
import type { ReactNode } from 'react'
import IdentityBento from '../components/bento/IdentityBento'
import ProjectsBento from '../components/bento/ProjectsBento'
import AboutBento from '../components/bento/AboutBento'
import StackBento from '../components/bento/StackBento'
import ContactBento from '../components/bento/ContactBento'
import { homeJsonLd, routeSeo, useSeo } from '../lib/seo'

export default function Home() {
  useSeo({ ...routeSeo.home, jsonLd: homeJsonLd })
  const reduce = useReducedMotion() ?? false

  return (
    <div className="wrap py-3 sm:py-4 lg:py-5">
      <div className="bento-layout">
        <Cell className="bento-identity" delay={0} reduce={reduce}>
          <IdentityBento />
        </Cell>

        <Cell className="bento-projects" delay={0.05} reduce={reduce}>
          <ProjectsBento />
        </Cell>

        <Cell className="bento-about" delay={0.1} reduce={reduce}>
          <AboutBento />
        </Cell>

        <Cell className="bento-toolkit" delay={0.15} reduce={reduce}>
          <StackBento />
        </Cell>

        <Cell className="bento-contact" delay={0.2} reduce={reduce}>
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
  reduce,
}: {
  children: ReactNode
  className: string
  delay: number
  reduce: boolean
}) {
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 18 }}
      animate={reduce ? undefined : { opacity: 1, y: 0 }}
      transition={{ duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  )
}
