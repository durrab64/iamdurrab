import { useState } from 'react'
import { BentoCard, BentoLabel } from './BentoPrimitives'

type StackWord = {
  label: string
  group: string
  size: number
}

const stackWords: StackWord[] = [
  { label: 'TypeScript', group: 'Frontend', size: 1.5 },
  { label: 'React', group: 'Frontend', size: 1.65 },
  { label: 'JavaScript', group: 'Frontend', size: 1.1 },
  { label: 'HTML', group: 'Frontend', size: 0.95 },
  { label: 'CSS', group: 'Frontend', size: 0.95 },
  { label: '.NET Core', group: 'Backend', size: 1.3 },
  { label: '.NET Framework', group: 'Backend', size: 0.8 },
  { label: 'Spring Boot', group: 'Backend', size: 1.15 },
  { label: 'Spring Security', group: 'Backend', size: 0.8 },
  { label: 'REST APIs', group: 'Backend', size: 1.0 },
  { label: 'JWT', group: 'Backend', size: 0.85 },
  { label: 'OOP', group: 'Backend', size: 0.85 },
  { label: 'MCP', group: 'AI', size: 1.15 },
  { label: 'Claude Code', group: 'AI', size: 1.0 },
  { label: 'AI Pair Programming', group: 'AI', size: 0.8 },
  { label: 'SQL Server', group: 'Data', size: 1.1 },
  { label: 'Firebase', group: 'Data', size: 1.0 },
  { label: 'DBMS', group: 'Data', size: 0.85 },
  { label: 'C++', group: 'Languages', size: 1.05 },
  { label: 'C#', group: 'Languages', size: 1.0 },
  { label: 'Java', group: 'Languages', size: 1.0 },
  { label: 'Python', group: 'Languages', size: 1.0 },
  { label: 'Git', group: 'Tools', size: 0.9 },
  { label: 'GitHub', group: 'Tools', size: 0.9 },
  { label: 'Photoshop', group: 'Creative', size: 0.9 },
  { label: 'Illustrator', group: 'Creative', size: 0.9 },
  { label: 'After Effects', group: 'Creative', size: 0.85 },
  { label: 'Topaz', group: 'Creative', size: 0.8 },
]

export default function StackBento() {
  const [preview, setPreview] = useState<string | null>(null)
  const [pinned, setPinned] = useState<StackWord | null>(null)

  const activeGroup = preview ?? pinned?.group ?? null

  return (
    <BentoCard id="skills" className="pad-card-compact flex scroll-mt-[92px] flex-col">
      <BentoLabel
        index="03"
        label="Toolkit"
        right={
          <span className="toolkit-hint font-mono text-[8px] uppercase tracking-[0.14em] text-[var(--text-3)]">
            Hover / tap
          </span>
        }
      />

      <div className="stack-cloud relative mt-3 flex flex-1 flex-wrap content-center items-center justify-center gap-x-2.5 gap-y-1.5 py-3">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-48 w-48 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(109,40,217,0.2),transparent_70%)] blur-2xl"
        />

        {stackWords.map((word) => {
          const isPinned = pinned?.label === word.label
          return (
            <button
              key={word.label}
              type="button"
              aria-pressed={isPinned}
              onMouseEnter={() => setPreview(word.group)}
              onMouseLeave={() => setPreview(null)}
              onFocus={() => setPreview(word.group)}
              onBlur={() => setPreview(null)}
              onClick={() => setPinned((current) => (current?.label === word.label ? null : word))}
              style={{ fontSize: `max(0.75rem, min(${word.size}rem, ${word.size * 8}cqw))` }}
              className={`-mx-1 rounded-md px-1 py-0.5 font-mono leading-none transition-[transform,color,background-color] duration-300 hover:scale-110 hover:bg-white/[0.04] hover:text-white focus-visible:scale-110 focus-visible:bg-white/[0.04] focus-visible:text-white ${
                isPinned ? 'text-[var(--lavender)]' : 'text-[var(--text-2)]'
              }`}
            >
              {word.label}
            </button>
          )
        })}
      </div>

      <div className="mt-auto flex items-center justify-between gap-3 border-t border-[var(--line)] pt-3">
        <span className="inline-flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.14em] text-[var(--text-3)]">
          {pinned && <span className="h-1 w-1 rounded-full bg-[var(--lavender)]" />}
          {pinned ? `Pinned · ${activeGroup}` : activeGroup ?? 'Hover a technology'}
        </span>
        <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-[var(--text-3)]">
          {stackWords.length} tools
        </span>
      </div>
    </BentoCard>
  )
}
