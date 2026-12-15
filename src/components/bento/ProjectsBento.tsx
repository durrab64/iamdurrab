import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from 'react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { ArrowUpRight, Pause, Play } from 'lucide-react'
import { GithubIcon } from '../BrandIcons'
import { projects } from '../../data/projects'
import { PROJECT_IMAGE_SIZES, projectImageSrcSet } from '../../lib/projectImages'
import { BentoCard, BentoLabel } from './BentoPrimitives'

const AUTO_MS = 2000

export default function ProjectsBento() {
  const [active, setActive] = useState(0)
  const [outgoing, setOutgoing] = useState<number | null>(null)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [userPaused, setUserPaused] = useState(false)
  const [failed, setFailed] = useState<Record<string, boolean>>({})
  const [inView, setInView] = useState(true)
  const reduce = useReducedMotion() ?? false
  const paused = reduce || userPaused || hovered || focused || !inView

  const cardRef = useRef<HTMLDivElement | null>(null)
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const barRef = useRef<HTMLSpanElement | null>(null)
  const activeRef = useRef(0)

  const activeProject = projects[active]

  const selectProject = useCallback((index: number) => {
    const current = activeRef.current
    if (index === current) return
    setOutgoing(current)
    activeRef.current = index
    setActive(index)
  }, [])

  useEffect(() => {
    activeRef.current = active
  }, [active])

  // Stop the rotation (and its per-frame progress writes) while the card is
  // outside the viewport; it resumes on the current project when it returns.
  useEffect(() => {
    const element = cardRef.current
    if (!element || !('IntersectionObserver' in window)) return

    const observer = new IntersectionObserver(
      (entries) => setInView(entries.some((entry) => entry.isIntersecting)),
      { rootMargin: '80px' },
    )

    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  // Warm the next slide once the page is idle, using the same responsive
  // WebP source the picture will render so nothing is fetched twice.
  useEffect(() => {
    const next = projects[(active + 1) % projects.length]
    const srcSet = projectImageSrcSet(next)
    if (!next.image || !srcSet) return

    const preload = () => {
      const image = new Image()
      image.sizes = PROJECT_IMAGE_SIZES
      image.srcset = srcSet
      image.src = next.image!
    }

    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(preload, { timeout: 2500 })
      return () => window.cancelIdleCallback(id)
    }
    const id = setTimeout(preload, 1200)
    return () => clearTimeout(id)
  }, [active])

  useEffect(() => {
    if (paused) return
    const start = performance.now()
    let frame = 0

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / AUTO_MS)
      if (barRef.current) barRef.current.style.transform = `scaleX(${progress})`
      if (progress >= 1) {
        selectProject((active + 1) % projects.length)
        return
      }
      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [active, paused, selectProject])

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = index
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      next = (index + 1) % projects.length
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      next = (index - 1 + projects.length) % projects.length
    } else if (event.key === 'Home') {
      next = 0
    } else if (event.key === 'End') {
      next = projects.length - 1
    } else {
      return
    }
    event.preventDefault()
    selectProject(next)
    tabRefs.current[next]?.focus()
  }

  const stopPropagation = (event: MouseEvent) => event.stopPropagation()

  const renderProjectImage = (index: number, isActive: boolean) => {
    const project = projects[index]
    const webpSrcSet = projectImageSrcSet(project)
    return failed[project.id] ? (
      <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_50%_40%,rgba(84,38,168,0.34),rgba(8,7,13,0.96)_70%)]">
        <span className="font-serif text-7xl text-[var(--lavender)]/30">
          {project.name.charAt(0)}
        </span>
      </div>
    ) : (
      <picture className="block h-full w-full">
        {webpSrcSet && (
          <source srcSet={webpSrcSet} sizes={PROJECT_IMAGE_SIZES} type="image/webp" />
        )}
        <img
          src={project.image}
          alt={isActive ? project.imageAlt || `${project.name} preview` : ''}
          loading="eager"
          decoding="async"
          draggable={false}
          onError={() =>
            setFailed((current) => ({ ...current, [project.id]: true }))
          }
          style={{ objectPosition: project.imagePosition ?? 'top' }}
          className="h-full w-full object-cover"
        />
      </picture>
    )
  }

  return (
    <BentoCard
      id="work"
      className="project-card flex scroll-mt-[92px] flex-col"
    >
      <div
        ref={cardRef}
        className="flex h-full flex-col"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocusCapture={(event) => {
          const target = event.target as HTMLElement
          if (target.closest('[data-pause-control]')) return
          if (target.matches(':focus-visible')) setFocused(true)
        }}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            setFocused(false)
          }
        }}
      >
        <BentoLabel
          index="02"
          label="Selected Work"
          right={
            <div className="flex items-center gap-2">
              <span className="hidden font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-3)] sm:inline">
                {paused ? 'Paused' : 'Auto'}
              </span>
              {!reduce && (
                <button
                  type="button"
                  data-pause-control
                  onClick={() => {
                    setUserPaused((value) => !value)
                    setFocused(false)
                  }}
                  aria-label={
                    userPaused
                      ? 'Resume automatic project rotation'
                      : 'Pause automatic project rotation'
                  }
                  className="hit-area hit-area-lg inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[var(--line)] text-[var(--text-3)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--lavender)]"
                >
                  {userPaused ? <Play size={10} /> : <Pause size={10} />}
                </button>
              )}
            </div>
          }
        />

        <div className="project-frame">
          <div className="project-preview relative">
            {outgoing !== null && (
              <div aria-hidden className="absolute inset-0">
                {renderProjectImage(outgoing, false)}
              </div>
            )}
            <m.div
              key={activeProject.id}
              className="absolute inset-0"
              initial={reduce || outgoing === null ? false : { opacity: 0, scale: 1.015 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{
                duration: reduce ? 0 : 0.55,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              {renderProjectImage(active, true)}
            </m.div>

            <div className="project-caption pointer-events-none absolute inset-x-0 bottom-0 px-4 pb-3.5 pt-16">
              <AnimatePresence mode="wait" initial={false}>
                <m.div
                  key={activeProject.id}
                  initial={reduce ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduce ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: reduce ? 0 : 0.28, ease: 'easeOut' }}
                >
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-3)]">
                    0{active + 1} / {activeProject.year} ·{' '}
                    <span className="capitalize">{activeProject.kind}</span>
                  </p>
                  <h2 className="mt-1 font-serif text-[clamp(1.5rem,2.6vw,2.1rem)] leading-[0.95] text-[var(--text)]">
                    {activeProject.name}
                  </h2>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--lavender)]">
                    {activeProject.tagline}
                  </p>
                </m.div>
              </AnimatePresence>
            </div>
          </div>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={activeProject.id}
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: reduce ? 0 : 0.24, ease: 'easeOut' }}
            className="project-copy mt-3"
          >
            <p className="min-h-[2.4rem] text-[12px] leading-relaxed text-[var(--text-2)]">
              {activeProject.description}
            </p>
            <div className="mt-1.5 flex min-h-[1.4rem] flex-wrap gap-1.5">
              {activeProject.tags.slice(0, 5).map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-[var(--line)] px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em] text-[var(--text-3)]"
                >
                  {tag}
                </span>
              ))}
            </div>
          </m.div>
        </AnimatePresence>

        <div
          role="group"
          aria-label="Selected projects"
          className="mt-auto grid grid-cols-3 gap-1.5 pt-3"
        >
          {projects.map((project, index) => {
            const isActive = index === active
            return (
              <button
                key={project.id}
                ref={(element) => {
                  tabRefs.current[index] = element
                }}
                type="button"
                aria-pressed={isActive}
                aria-label={`Show ${project.name}`}
                onMouseEnter={() => selectProject(index)}
                onClick={() => selectProject(index)}
                onKeyDown={(event) => onTabKeyDown(event, index)}
                className={`relative overflow-hidden rounded-lg border px-2.5 py-2 text-left transition-[background-color,color] ${
                  isActive
                    ? 'border-[rgba(203,188,242,0.45)] bg-white/[0.05]'
                    : 'border-transparent hover:border-[var(--line)] hover:bg-white/[0.02]'
                }`}
              >
                <span className="font-mono text-[10px] tracking-[0.14em] text-[var(--text-3)]">
                  0{index + 1}
                </span>
                <span
                  className={`mt-0.5 block break-words text-[10px] font-medium leading-tight sm:text-[10px] ${
                    isActive ? 'text-[var(--text)]' : 'text-[var(--text-2)]'
                  }`}
                >
                  {project.name}
                </span>
                {isActive && !reduce && (
                  <span className="absolute inset-x-0 bottom-0 h-px bg-white/5">
                    <span
                      ref={barRef}
                      className="project-progress block h-full origin-left"
                      style={{ transform: 'scaleX(0)' }}
                    />
                  </span>
                )}
              </button>
            )
          })}
        </div>

        <div className="mt-2 flex items-center justify-between gap-3 border-t border-[var(--line)] pt-2.5">
          <div className="flex items-center gap-4">
            {activeProject.url && (
              <a
                href={activeProject.url}
                target="_blank"
                rel="noreferrer"
                onClick={stopPropagation}
                className="hit-area inline-flex items-center gap-1.5 text-[11px] text-[var(--text)] transition-colors hover:text-[var(--lavender)]"
              >
                Live site <ArrowUpRight size={11} />
              </a>
            )}
            {activeProject.github && (
              <a
                href={activeProject.github}
                target="_blank"
                rel="noreferrer"
                onClick={stopPropagation}
                className="hit-area inline-flex items-center gap-1.5 text-[11px] text-[var(--text-2)] transition-colors hover:text-[var(--lavender)]"
              >
                <GithubIcon size={11} /> Source
              </a>
            )}
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-3)]">
            0{active + 1} / 0{projects.length}
          </span>
        </div>
      </div>
    </BentoCard>
  )
}
