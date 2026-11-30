import { Link } from 'react-router-dom'
import { ArrowUp, ArrowUpRight, Mail } from 'lucide-react'
import { GithubIcon, LinkedinIcon } from './BrandIcons'
import { profiles } from '../data/profiles'

const profile = profiles[0]
const currentYear = new Date().getFullYear()

export default function Footer() {
  return (
    <footer className="relative mt-3 border-t border-[var(--line)]">
      <div className="wrap py-6 md:py-7">
        <div className="grid gap-8 md:grid-cols-12 md:items-end">
          <div className="md:col-span-6">
            <p className="eyebrow">DURRAB — Full Stack Developer</p>
            <p className="display mt-3 text-3xl text-[var(--text)] sm:text-4xl">
              Code. Compete.{' '}
              <span className="italic text-[var(--lavender)]">Create.</span>
            </p>
          </div>

          <div className="md:col-span-3">
            <p className="eyebrow mb-3">Explore</p>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-[13px] text-[var(--text-2)]">
              <Link to="/#about" className="link-underline w-fit">About</Link>
              <Link to="/#work" className="link-underline w-fit">Work</Link>
              <Link to="/#skills" className="link-underline w-fit">Skills</Link>
              <Link to="/blog" className="link-underline w-fit">Writing</Link>
              <Link to="/#contact" className="link-underline w-fit">Contact</Link>
            </div>
          </div>

          <div className="md:col-span-3">
            <p className="eyebrow mb-3">Elsewhere</p>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-[13px] text-[var(--text-2)]">
              <a
                href={profile.links.github}
                target="_blank"
                rel="noreferrer"
                className="link-underline inline-flex w-fit items-center gap-1.5"
              >
                <GithubIcon size={12} /> GitHub <ArrowUpRight size={10} />
              </a>
              <a
                href={profile.links.linkedin}
                target="_blank"
                rel="noreferrer"
                className="link-underline inline-flex w-fit items-center gap-1.5"
              >
                <LinkedinIcon size={12} /> LinkedIn <ArrowUpRight size={10} />
              </a>
              <a
                href={`mailto:${profile.email}`}
                className="link-underline inline-flex w-fit items-center gap-1.5"
              >
                <Mail size={12} /> Email
              </a>
              <Link to="/admin/login" className="link-underline w-fit text-[var(--text-3)]">
                Admin
              </Link>
            </div>
          </div>
        </div>

        <div className="hairline mt-6 mb-4" />

        <div className="flex flex-col gap-3 text-[9px] font-mono uppercase tracking-[0.16em] text-[var(--text-3)] sm:flex-row sm:items-center sm:justify-between">
          <p>© {currentYear} Muhammad Durrab Rehan</p>
          <p className="hidden md:block">React · TypeScript · Vite</p>
          <button
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="inline-flex w-fit items-center gap-2 transition-colors hover:text-[var(--lavender)]"
          >
            Back to top <ArrowUp size={11} />
          </button>
        </div>
      </div>
    </footer>
  )
}
