import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useBlog } from '../lib/BlogContext'
import { ArrowUpRight, Search, X } from 'lucide-react'
import Reveal from '../components/Reveal'
import { routeSeo, useSeo } from '../lib/seo'

export default function Blog() {
  useSeo(routeSeo.blog)
  const { posts } = useBlog()
  const [q, setQ] = useState('')
  const [tag, setTag] = useState<string | null>(null)

  const allTags = useMemo(() => Array.from(new Set(posts.flatMap((p) => p.tags))), [posts])

  const filtered = posts.filter((p) => {
    const mq =
      !q ||
      p.title.toLowerCase().includes(q.toLowerCase()) ||
      p.excerpt.toLowerCase().includes(q.toLowerCase()) ||
      p.author.toLowerCase().includes(q.toLowerCase())
    const mt = !tag || p.tags.includes(tag)
    return mq && mt
  })

  return (
    <div>
      <section className="relative overflow-hidden border-b border-[var(--line)]">
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <div className="absolute left-1/2 top-[-40%] -translate-x-1/2 w-[800px] h-[800px] rounded-full bg-[radial-gradient(circle,rgba(109,40,217,0.24),transparent_65%)] blur-2xl" />
        </div>
        <div className="wrap relative py-20 lg:py-28">
          <Reveal>
            <div className="flex items-center gap-4">
              <span className="font-mono text-[10px] tracking-[0.2em] text-[var(--text-3)]">05</span>
              <span className="h-px w-10 bg-[var(--line-strong)]" />
              <span className="eyebrow">Journal</span>
            </div>
          </Reveal>
          <Reveal delay={0.08}>
            <h1 className="display text-[clamp(3rem,7vw,6.4rem)] mt-8">
              Notes on craft,
              <br />
              <span className="italic text-[var(--lavender)]">systems & design.</span>
            </h1>
          </Reveal>
          <Reveal delay={0.16}>
            <p className="mt-8 max-w-xl text-[var(--text-2)] leading-relaxed">
              Working notes on backend architecture, interface design, and the decisions that make
              digital work feel considered.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="wrap py-12 lg:py-16">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 border-b border-[var(--line)] pb-8">
          <div className="relative w-full max-w-md">
            <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-3)]" />
            <input
              className="w-full pl-11 pr-10"
              placeholder="Search the journal..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Search journal entries"
            />
            {q && (
              <button onClick={() => setQ('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-3)] hover:text-white" aria-label="Clear search">
                <X size={14} />
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <button
              onClick={() => setTag(null)}
              className={`text-[10px] font-mono uppercase tracking-[0.16em] transition-colors ${!tag ? 'text-[var(--lavender)]' : 'text-[var(--text-3)] hover:text-[var(--text-2)]'}`}
            >
              All
            </button>
            {allTags.map((t) => (
              <button
                key={t}
                onClick={() => setTag(tag === t ? null : t)}
                className={`text-[10px] font-mono uppercase tracking-[0.16em] transition-colors ${tag === t ? 'text-[var(--lavender)]' : 'text-[var(--text-3)] hover:text-[var(--text-2)]'}`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 && (
          <div className="py-24 text-center">
            <p className="font-serif text-3xl text-[var(--text-2)]">No entries found.</p>
            <button onClick={() => { setQ(''); setTag(null) }} className="btn-ghost rounded-full px-5 py-2.5 text-xs mt-6">
              Clear filters
            </button>
          </div>
        )}

        <div className="divide-y divide-[var(--line)]">
          {filtered.map((p, i) => (
            <Reveal key={p.id} delay={i * 0.04}>
              <Link to={`/blog/${p.slug}`} className="group grid md:grid-cols-12 gap-5 py-9 lg:py-11 items-start">
                <div className="md:col-span-1">
                  <span className="font-mono text-[10px] text-[var(--text-3)]">{String(i + 1).padStart(2, '0')}</span>
                </div>
                <div className="md:col-span-7">
                  <div className="flex flex-wrap gap-x-3 gap-y-1 mb-4">
                    {p.tags.map((t) => (
                      <span key={t} className="text-[9px] font-mono uppercase tracking-[0.14em] text-[var(--text-3)]">{t}</span>
                    ))}
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-medium tracking-tight group-hover:text-[var(--lavender)] transition-colors">
                    {p.title}
                  </h2>
                  <p className="mt-3 text-sm text-[var(--text-2)] leading-relaxed max-w-2xl">{p.excerpt}</p>
                </div>
                <div className="md:col-span-3 md:text-right">
                  <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[var(--text-3)]">{p.author}</p>
                  <p className="text-[10px] text-[var(--text-3)] mt-1">
                    {new Date(p.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </p>
                  <span className="inline-flex items-center gap-1 text-xs text-[var(--lavender)] mt-5 opacity-0 group-hover:opacity-100 transition-opacity">
                    Read entry <ArrowUpRight size={12} />
                  </span>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>
    </div>
  )
}
