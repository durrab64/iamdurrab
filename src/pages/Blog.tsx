import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useBlog } from '../lib/BlogContext'
import { ArrowUpRight, Search, X } from 'lucide-react'
import Reveal from '../components/Reveal'
import { routeSeo, useSeo, SITE_URL } from '../lib/seo'

export default function Blog() {
  const { posts } = useBlog()
  const [q, setQ] = useState('')
  const [tag, setTag] = useState<string | null>(null)

  const jsonLd = useMemo(
    () => ({
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      '@id': `${SITE_URL}/blog#collection`,
      url: `${SITE_URL}/blog`,
      name: routeSeo.blog.title,
      description: routeSeo.blog.description,
      isPartOf: { '@id': `${SITE_URL}/#website` },
      about: { '@id': `${SITE_URL}/#person` },
      inLanguage: 'en',
      mainEntity: {
        '@type': 'Blog',
        '@id': `${SITE_URL}/blog#blog`,
        name: 'DURRAB. Journal',
        url: `${SITE_URL}/blog`,
        blogPost: posts.map((post) => ({
          '@type': 'BlogPosting',
          '@id': `${SITE_URL}/blog/${post.slug}#article`,
          headline: post.title,
          description: post.excerpt,
          url: `${SITE_URL}/blog/${post.slug}`,
          datePublished: post.createdAt,
          author: { '@type': 'Person', name: post.author },
        })),
      },
    }),
    [posts],
  )

  useSeo({ ...routeSeo.blog, jsonLd })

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
      <section className="journal-hero relative overflow-hidden border-b border-[var(--line)]">
        <div className="journal-atmosphere" aria-hidden="true">
          <span className="journal-orb" />
          <span className="journal-thread" />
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
              className="journal-search-input w-full"
              placeholder="Search the journal..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Search journal entries"
            />
            {q && (
              <button onClick={() => setQ('')} className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 text-[var(--text-3)] hover:text-white" aria-label="Clear search">
                <X size={14} />
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <button
              onClick={() => setTag(null)}
              aria-pressed={!tag}
              className={`journal-filter inline-flex min-h-6 items-center text-[10px] font-mono uppercase tracking-[0.16em] transition-colors ${!tag ? 'text-[var(--lavender)]' : 'text-[var(--text-3)] hover:text-[var(--text-2)]'}`}
            >
              All
            </button>
            {allTags.map((t) => (
              <button
                key={t}
                onClick={() => setTag(tag === t ? null : t)}
                aria-pressed={tag === t}
                className={`journal-filter inline-flex min-h-6 items-center text-[10px] font-mono uppercase tracking-[0.16em] transition-colors ${tag === t ? 'text-[var(--lavender)]' : 'text-[var(--text-3)] hover:text-[var(--text-2)]'}`}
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
              <Link to={`/blog/${p.slug}`} className="journal-entry group grid items-start gap-5 py-9 md:grid-cols-12 lg:py-11">
                <div className="md:col-span-1">
                  <span className="font-mono text-[10px] text-[var(--text-3)]">{String(i + 1).padStart(2, '0')}</span>
                </div>
                <div className="md:col-span-7">
                  <div className="flex flex-wrap gap-x-3 gap-y-1 mb-4">
                    {p.tags.map((t) => (
                      <span key={t} className="text-[10px] font-mono uppercase tracking-[0.14em] text-[var(--text-3)]">{t}</span>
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
                  <span className="journal-arrow mt-5 inline-flex items-center gap-1 text-xs text-[var(--lavender)]">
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
