import type { ReactNode } from 'react'

export function BentoLabel({
  index,
  label,
  right,
}: {
  index: string
  label: string
  right?: ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <span className="font-mono text-[10px] tracking-[0.18em] text-[var(--text-3)]">
          {index}
        </span>
        <span className="h-px w-5 bg-[var(--line-strong)]" />
        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--text-3)]">
          {label}
        </span>
      </div>
      {right}
    </div>
  )
}

export function BentoCard({
  id,
  className = '',
  children,
}: {
  id?: string
  className?: string
  children: ReactNode
}) {
  return (
    <article id={id} className={`bento-card h-full ${className}`}>
      <span className="card-glow" aria-hidden="true" />
      {children}
    </article>
  )
}
