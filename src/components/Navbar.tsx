import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AnimatePresence, m } from 'framer-motion'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import { GithubIcon, LinkedinIcon } from './BrandIcons'

const links = [
  { label: 'About', to: '/#about' },
  { label: 'Work', to: '/#work' },
  { label: 'Skills', to: '/#skills' },
  { label: 'Writing', to: '/blog' },
  { label: 'Contact', to: '/#contact' },
]

const socials = [
  { label: 'GitHub', href: 'https://github.com/durrab64', Icon: GithubIcon },
  {
    label: 'LinkedIn',
    href: 'https://www.linkedin.com/in/muhammad-durrab-rehan-07b334328/',
    Icon: LinkedinIcon,
  },
]

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const loc = useLocation()
  const toggleRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Close the menu when the route changes. Adjusting state during render is
  // React's documented pattern for resetting state from props/context; the
  // previous location guard keeps it to a single extra render per navigation.
  const [prevLocation, setPrevLocation] = useState(loc)
  if (loc !== prevLocation) {
    setPrevLocation(loc)
    setOpen(false)
  }

  // Escape closes the menu and returns focus to its toggle.
  useEffect(() => {
    if (!open) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setOpen(false)
      toggleRef.current?.focus()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  // Close the menu on activation, then move focus to the destination
  // section (or the toggle) so keyboard context is never lost.
  const onMenuNavigate = (to: string) => {
    const sectionId = to.includes('#') ? to.split('#')[1] : null
    setOpen(false)

    if (!sectionId) return

    requestAnimationFrame(() => {
      const target = document.getElementById(sectionId)
      if (target) {
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
        target.focus({ preventScroll: true })
      } else {
        toggleRef.current?.focus()
      }
    })
  }

  return (
    <>
      <header
        className={`site-header fixed top-0 left-0 right-0 z-50 h-[76px] transition-all duration-500 ${
          scrolled
            ? 'bg-[rgba(8,7,13,0.82)] backdrop-blur-xl border-b border-[var(--line)] shadow-[0_12px_40px_rgba(0,0,0,0.28)]'
            : 'bg-transparent border-b border-transparent'
        }`}
      >
        <div className="wrap flex h-full items-center justify-between gap-4">
          <Link to="/" className="flex items-baseline gap-2.5" aria-label="DURRAB — home">
            <span className="font-serif text-[1.5rem] font-medium tracking-[-0.04em] text-[var(--text)]">
              DURRAB<span className="text-[var(--electric)]">.</span>
            </span>
            <span className="hidden lg:inline font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--text-3)]">
              Full Stack Developer
            </span>
          </Link>

          <nav className="nav-pill hidden md:flex items-center gap-1 rounded-full border border-[var(--line)] bg-[rgba(23,19,34,0.58)] backdrop-blur-md px-2 py-1.5">
            {links.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                className="nav-link px-3 lg:px-4 py-2 rounded-full text-[11px] font-medium tracking-[0.12em] uppercase text-[var(--text-2)] hover:text-[var(--lavender-soft)] hover:bg-white/[0.045] transition-colors"
              >
                {l.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-1.5">
            <div className="hidden md:flex items-center">
              {socials.map(({ label, href, Icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={label}
                  className="p-2 lg:p-2.5 rounded-full text-[var(--text-2)] hover:text-[var(--lavender-soft)] hover:bg-white/[0.045] transition-colors"
                >
                  <Icon size={16} />
                </a>
              ))}
            </div>

            <a href="/#contact" className="nav-cta whitespace-nowrap">
              Let's talk
              <ArrowUpRight size={13} aria-hidden="true" />
            </a>

            <button
              ref={toggleRef}
              className="md:hidden p-2.5 rounded-full border border-[var(--line)] text-[var(--text-2)] hover:text-white transition-colors"
              onClick={() => setOpen((v) => !v)}
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
              aria-controls="mobile-menu"
            >
              {open ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <m.div
            id="mobile-menu"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25 }}
            className="mobile-menu fixed inset-x-0 top-[76px] z-40 md:hidden border-b border-[var(--line)] bg-[rgba(8,7,13,0.97)] backdrop-blur-xl"
          >
            <nav aria-label="Mobile navigation" className="wrap flex flex-col py-6">
              {links.map((l) => (
                <Link
                  key={l.to}
                  to={l.to}
                  onClick={() => onMenuNavigate(l.to)}
                  className="border-b border-[var(--line)] py-3.5 font-serif text-2xl tracking-[-0.035em] last:border-0"
                >
                  {l.label}
                </Link>
              ))}

              <div className="mt-5 flex items-center gap-5">
                {socials.map(({ label, href, Icon }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--text-2)] transition-colors hover:text-[var(--lavender)]"
                  >
                    <Icon size={14} /> {label}
                  </a>
                ))}
              </div>
            </nav>
          </m.div>
        )}
      </AnimatePresence>
    </>
  )
}
