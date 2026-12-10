import { Link } from 'react-router-dom'
import { ArrowUp } from 'lucide-react'
import { SocialLinks } from './ui/SocialIcon'

const currentYear = new Date().getFullYear()

export default function Footer() {
  return (
    <footer className="site-footer relative mt-3 border-t border-[var(--line)]">
      <div className="wrap py-6 md:py-7">
        <div className="grid gap-8 md:grid-cols-12 md:items-end">
          <div className="md:col-span-6">
            <p className="eyebrow">DURRAB — Full Stack Developer</p>
            <p className="display mt-3 text-3xl text-[var(--text)] lg:text-4xl">
              Code. Compete.{' '}
              <span className="italic text-[var(--lavender)]">Create.</span>
            </p>
          </div>

          <div className="md:col-span-3">
            <p className="eyebrow mb-3">Explore</p>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-[13px] text-[var(--text-2)]">
              <Link to="/#about" className="hit-area link-underline w-fit">About</Link>
              <Link to="/#work" className="hit-area link-underline w-fit">Work</Link>
              <Link to="/#skills" className="hit-area link-underline w-fit">Skills</Link>
              <Link to="/blog" className="hit-area link-underline w-fit">Writing</Link>
              <Link to="/#contact" className="hit-area link-underline w-fit">Contact</Link>
            </div>
          </div>

          <div className="md:col-span-3">
            <p className="eyebrow mb-3">Elsewhere</p>
            <SocialLinks />
          </div>
        </div>

        <div className="hairline mt-6 mb-4" />

        <div className="flex flex-col gap-3 text-[10px] font-mono uppercase tracking-[0.16em] text-[var(--text-3)] sm:flex-row sm:items-center sm:justify-between">
          <p>© {currentYear} Muhammad Durrab Rehan</p>
          <p className="hidden md:block">React · TypeScript · Vite</p>
          <button
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="hit-area inline-flex w-fit items-center gap-2 transition-colors hover:text-[var(--lavender)]"
          >
            Back to top <ArrowUp size={11} />
          </button>
        </div>
      </div>
    </footer>
  )
}
