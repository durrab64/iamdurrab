import { ArrowUpRight, Mail } from 'lucide-react'
import { GithubIcon, LinkedinIcon } from '../BrandIcons'
import { profiles } from '../../data/profiles'
import HeroSymbiote from '../effects/HeroSymbiote'
import SymbioteSurface from '../effects/SymbioteSurface'
import { BentoCard } from './BentoPrimitives'

const profile = profiles[0]

export default function IdentityBento() {
  return (
    <BentoCard className="identity-card pad-card flex flex-col">
      <div className="identity-atmosphere" aria-hidden="true">
        <HeroSymbiote />
        <span className="identity-orb" />
        <span className="identity-orbit identity-orbit--a" />
        <span className="identity-orbit identity-orbit--b" />
        <span className="identity-sweep" />
      </div>

      <span
        aria-hidden="true"
        className="identity-monogram pointer-events-none absolute -bottom-14 -right-6 select-none font-serif leading-none"
      >
        D
      </span>

      <div className="relative flex items-start justify-between gap-4">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-[var(--text-3)]">
            Portfolio / 2026
          </p>
          <p className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-[var(--lavender)]/80">
            Code. Compete. Create.
          </p>
        </div>

        <div className="identity-sigil relative flex h-12 w-12 shrink-0 items-center justify-center">
          <span className="absolute inset-0 rounded-full border border-[var(--line)]" />
          <span className="identity-sigil-ring absolute inset-1.5 rounded-full border border-dashed border-[var(--line-strong)]" />
          <span className="relative font-serif text-[1.35rem] leading-none">
            D<span className="text-[var(--lavender)]">.</span>
          </span>
        </div>
      </div>

      <h1 className="display relative mt-7 text-[clamp(2.6rem,5.2vw,4.4rem)] leading-[0.9] tracking-[-0.04em]">
        Muhammad{' '}
        <br />
        Durrab <span className="italic text-[var(--lavender)]">Rehan</span>
      </h1>

      <div className="relative mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--text)]">
          Full Stack Developer
        </span>
        <span className="hidden h-3 w-px bg-[var(--line-strong)] sm:block" />
        <span className="font-serif text-[1.05rem] tracking-[-0.02em] text-[var(--text-2)]">
          Code. Compete. Create.
        </span>
      </div>

      <p className="relative mt-5 max-w-[42ch] text-[13px] leading-relaxed text-[var(--text-2)] sm:text-sm">
        {profile.bio}
      </p>

      <div className="relative mt-6 flex flex-wrap items-center gap-2.5 bento:gap-2 lg:gap-2.5">
        <a
          href="#work"
          className="btn-primary w-auto rounded-full px-4 py-2.5 text-[12px] font-semibold max-[369px]:w-full bento:px-3.5 lg:px-4"
        >
          View selected work <ArrowUpRight size={13} />
        </a>
        <a
          href="#contact"
          className="symbiote-cta symbiote-cta--hero btn-ghost w-auto rounded-full px-4 py-2.5 text-[12px] font-medium max-[369px]:w-full bento:px-3.5 lg:px-4"
        >
          <SymbioteSurface variant="hero" />
          Get in touch
        </a>
      </div>

      <div className="relative mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[var(--line)] pt-4">
        <a
          href={profile.links.github}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-2)] transition-colors hover:text-[var(--lavender)]"
        >
          <GithubIcon size={13} /> GitHub
        </a>
        <a
          href={profile.links.linkedin}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-2)] transition-colors hover:text-[var(--lavender)]"
        >
          <LinkedinIcon size={13} /> LinkedIn
        </a>
        <a
          href={`mailto:${profile.email}`}
          className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-2)] transition-colors hover:text-[var(--lavender)]"
        >
          <Mail size={13} /> Email
        </a>
      </div>
    </BentoCard>
  )
}
