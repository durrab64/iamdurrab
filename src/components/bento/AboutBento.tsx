import { GithubIcon, LinkedinIcon } from '../BrandIcons'
import { profiles } from '../../data/profiles'
import { BentoCard, BentoLabel } from './BentoPrimitives'

const profile = profiles[0]

const currentRows = [
  { label: 'Focus', value: 'Full-stack web applications' },
  { label: 'Exploring', value: 'Creative WebGL & AI workflows' },
  { label: 'Approach', value: 'Clean architecture & detail' },
]

export default function AboutBento() {
  return (
    <BentoCard id="about" className="pad-card-compact flex scroll-mt-[92px] flex-col">
      <BentoLabel index="01" label="About" />

      <h2 className="mt-5 font-serif text-[clamp(1.55rem,2.4vw,2rem)] leading-[1.02] text-[var(--text)]">
        Interface to <span className="italic text-[var(--lavender)]">infrastructure.</span>
      </h2>

      <p className="mt-3 text-[13px] leading-relaxed text-[var(--text-2)]">
        I work across the interface and the systems behind it — designing frontends, shaping APIs,
        and structuring the data underneath.
      </p>

      <div className="mt-5 border-t border-[var(--line)] pt-4">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--text-3)]">
          Currently
        </p>
        <dl className="about-now mt-3">
          {currentRows.map((row) => (
            <div key={row.label} className="about-now-row">
              <dt className="shrink-0 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-3)]">
                {row.label}
              </dt>
              <dd className="mt-1 text-[11px] leading-snug text-[var(--text-2)] sm:mt-0 sm:text-right">
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="mt-auto flex items-center gap-5 border-t border-[var(--line)] pt-4">
        <a
          href={profile.links.github}
          target="_blank"
          rel="noreferrer"
          className="hit-area inline-flex items-center gap-1.5 text-[11px] text-[var(--text-2)] transition-colors hover:text-[var(--lavender)]"
        >
          <GithubIcon size={12} /> GitHub
        </a>
        <a
          href={profile.links.linkedin}
          target="_blank"
          rel="noreferrer"
          className="hit-area inline-flex items-center gap-1.5 text-[11px] text-[var(--text-2)] transition-colors hover:text-[var(--lavender)]"
        >
          <LinkedinIcon size={12} /> LinkedIn
        </a>
      </div>
    </BentoCard>
  )
}
