import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import { GithubIcon, LinkedinIcon } from './BrandIcons'

const links = [
  { label: 'About', to: '/#about' },
  { label: 'Work', to: '/#work' },
  { label: 'Skills', to: '/#skills' },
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

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => setOpen(false), [loc.pathname, loc.hash])

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 h-[76px] transition-all duration-500 ${
          scrolled
            ? 'bg-[rgba(9,5,18,0.86)] backdrop-blur-xl border-b border-[var(--line)]'
            : 'bg-transparent border-b border-transparent'
        }`}
      >
        <div className="wrap flex h-full items-center justify-between gap-4">
          <Link to="/" className="flex items-baseline gap-2.5" aria-label="DURRAB — home">
            <span className="font-serif text-[1.5rem] font-medium tracking-[-0.02em] text-[var(--text)]">
              DURRAB
            </span>
            <span className="hidden lg:inline font-mono text-[8px] uppercase tracking-[0.2em] text-[var(--text-3)]">
              Full Stack Developer
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-1 rounded-full border border-[var(--line)] bg-[rgba(25,16,39,0.55)] backdrop-blur-md px-2 py-1.5">
            {links.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                className="px-3 lg:px-4 py-2 rounded-full text-[11px] font-medium tracking-[0.12em] uppercase text-[var(--text-2)] hover:text-white hover:bg-white/[0.05] transition-colors"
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
                  className="p-2 lg:p-2.5 rounded-full text-[var(--text-2)] hover:text-white hover:bg-white/[0.05] transition-colors"
                >
                  <Icon size={16} />
                </a>
              ))}
            </div>

            <Link
              to="/#contact"
              className="inline-flex whitespace-nowrap btn-primary rounded-full px-3.5 lg:px-4 py-2.5 text-[12px] font-semibold tracking-[0.02em]"
            >
              Let&apos;s talk <ArrowUpRight size={13} />
            </Link>

            <button
              className="md:hidden p-2.5 rounded-full border border-[var(--line)] text-[var(--text-2)] hover:text-white transition-colors"
              onClick={() => setOpen((v) => !v)}
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
            >
              {open ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-x-0 top-[76px] z-40 md:hidden border-b border-[var(--line)] bg-[rgba(9,5,18,0.97)] backdrop-blur-xl"
          >
            <div className="wrap py-6 flex flex-col">
              {links.map((l) => (
                <Link
                  key={l.to}
                  to={l.to}
                  className="py-3.5 text-2xl font-serif border-b border-[var(--line)] last:border-0"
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
                    className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.12em] text-[var(--text-2)]"
                  >
                    <Icon size={14} /> {label}
                  </a>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
