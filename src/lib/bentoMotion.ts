import type { Variants } from 'framer-motion'

/** Shared choreography for the homepage bento assembly. */
export const BENTO_STAGGER = 0.2
export const BENTO_DURATION = 1.05
export const BENTO_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1]

export type BentoDirection =
  | 'left'
  | 'right'
  | 'above'
  | 'below'
  | 'diagonal-left'
  | 'diagonal-right'

const BENTO_OFFSETS: Record<BentoDirection, { x: number; y: number }> = {
  left: { x: -52, y: 0 },
  right: { x: 48, y: 0 },
  above: { x: 0, y: -44 },
  below: { x: 0, y: 46 },
  'diagonal-left': { x: -36, y: 32 },
  'diagonal-right': { x: 34, y: 36 },
}

/**
 * Fixed, art-directed direction map. Defined once at module scope so each
 * card keeps the same entrance direction for the entire page session.
 */
export const BENTO_DIRECTIONS = {
  identity: 'left',
  portrait: 'above',
  projects: 'right',
  about: 'diagonal-left',
  toolkit: 'diagonal-right',
  contact: 'below',
} as const satisfies Record<string, BentoDirection>

export const bentoCellVariants: Variants = {
  hidden: (direction: BentoDirection = 'below') => ({
    opacity: 0,
    ...BENTO_OFFSETS[direction],
    scale: 0.97,
  }),
  visible: {
    opacity: 1,
    x: 0,
    y: 0,
    scale: 1,
  },
}
