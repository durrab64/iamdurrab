import React from 'react'
import { useParams, Link } from 'react-router-dom'
import { useBlog } from '../lib/blogContext'
import { ArrowLeft, ArrowUpRight, Heart } from 'lucide-react'
import Reveal from '../components/Reveal'
import NotFound from './NotFound'
import { routeSeo, useSeo, SITE_URL } from '../lib/seo'

function renderMarkdown(md: string, skipHeading?: string) {
  // minimal markdown: headings, bold, lists, blockquote
  const lines = md.split('\n')
  const out: React.ReactNode[] = []
  let list: string[] = []
  const flushList = () => {
    if (list.length) {
      out.push(
        <ul key={out.length} className="my-6 space-y-2.5 pl-0 list-none">
          {list.map((l, i) => (
            <li key={i} className="relative pl-6 text-[var(--text-2)] leading-[1.85]">
              <span className="absolute left-0 top-[0.72em] h-px w-3 bg-[var(--lavender)]/60" />
              {inline(l)}
            </li>
          ))}
        </ul>
      )
      list = []
    }
  }
  const inline = (s: string) => {
    const parts = s.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g)
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={i} className="text-[var(--text)] font-semibold">{part.slice(2, -2)}</strong>
        )
      }
      const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
      if (link) {
        const [, label, href] = link
        return href.startsWith('/') ? (
          <Link key={i} to={href}>{label}</Link>
        ) : (
          <a key={i} href={href} target="_blank" rel="noreferrer">{label}</a>
        )
      }
      return part
    })
  }
  for (const line of lines) {
    if (line.startsWith('# ')) {
      flushList()
      const heading = line.slice(2).trim()
      if (skipHeading && heading.toLowerCase() === skipHeading.trim().toLowerCase()) continue
      out.push(
        <h1 key={out.length} className="font-serif text-4xl sm:text-5xl text-[var(--text)] mt-12 mb-5 leading-[1.02]">
          {heading}
        </h1>
      )
    } else if (line.startsWith('## ')) {
      flushList()
      out.push(
        <h2 key={out.length} className="font-serif text-2xl sm:text-3xl text-[var(--text)] mt-10 mb-4 leading-tight">
          {line.slice(3)}
        </h2>
      )
    } else if (line.startsWith('> ')) {
      flushList()
      out.push(
        <blockquote key={out.length} className="article-pullquote">
          {line.slice(2)}
        </blockquote>
      )
    } else if (line.startsWith('- ')) {
      list.push(line.slice(2))
    } else if (line.trim() === '') {
      flushList()
    } else {
      flushList()
      out.push(
        <p key={out.length} className="my-5 text-[15px] sm:text-base text-[var(--text-2)] leading-[1.85]">
          {inline(line)}
        </p>
      )
    }
  }
  flushList()
  return out
}

export default function BlogPost() {
  const { slug } = useParams()
  const { toggleLike, getBySlug, posts } = useBlog()
  const post = slug ? getBySlug(slug) : undefined

  useSeo(
    post
      ? {
          title: `${post.title} — DURRAB. Journal`,
          description: post.excerpt,
          path: `/blog/${post.slug}`,
          keywords: `${post.tags.join(', ')}, DURRAB journal, Muhammad Durrab Rehan`,
          type: 'article',
          publishedTime: post.createdAt,
          modifiedTime: post.createdAt,
          tags: post.tags,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'BlogPosting',
            headline: post.title,
            description: post.excerpt,
            author: { '@type': 'Person', name: post.author },
            datePublished: post.createdAt,
            url: `${SITE_URL}/blog/${post.slug}`,
            mainEntityOfPage: { '@type': 'WebPage', '@id': `${SITE_URL}/blog/${post.slug}` },
            keywords: post.tags.join(', '),
            publisher: { '@type': 'Person', name: 'Muhammad Durrab Rehan' },
            inLanguage: 'en',
          },
        }
      : routeSeo.notFound
  )

  if (!post) return <NotFound />

  const more = posts.filter((p) => p.id !== post.id).slice(0, 2)

  return (
    <div>
      {/* header */}
      <section className="article-hero journal-hero relative overflow-hidden border-b border-[var(--line)]">
        <div className="journal-atmosphere" aria-hidden="true">
          <span className="journal-orb" />
          <span className="journal-thread" />
        </div>
        <div className="wrap relative py-16 lg:py-24">
          <Reveal>
            <Link
              to="/blog"
              className="inline-flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.18em] text-[var(--text-3)] hover:text-[var(--lavender)] transition-colors"
            >
              <ArrowLeft size={13} /> The journal
            </Link>
          </Reveal>

          <div className="mt-10 max-w-4xl">
            <Reveal delay={0.05}>
              <div className="flex flex-wrap gap-x-4 gap-y-2">
                {post.tags.map((t) => (
                  <span key={t} className="text-[10px] font-mono uppercase tracking-[0.16em] text-[var(--lavender)]/80">
                    {t}
                  </span>
                ))}
              </div>
            </Reveal>
            <Reveal delay={0.1}>
              <h1 className="display text-[clamp(2.6rem,6vw,5rem)] mt-6 text-[var(--text)]">{post.title}</h1>
            </Reveal>
            <Reveal delay={0.16}>
              <p className="mt-6 max-w-2xl text-[var(--text-2)] leading-relaxed">{post.excerpt}</p>
            </Reveal>
            <Reveal delay={0.22}>
              <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-[var(--line)] pt-6">
                <div>
                  <p className="eyebrow !text-[10px]">Written by</p>
                  <p className="mt-1 text-sm text-[var(--text)]">{post.author}</p>
                </div>
                <div>
                  <p className="eyebrow !text-[10px]">Published</p>
                  <p className="mt-1 text-sm text-[var(--text-2)]">
                    {new Date(post.createdAt).toLocaleDateString('en-US', {
                      month: 'long',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </p>
                </div>
                <div>
                  <p className="eyebrow !text-[10px]">Reading time</p>
                  <p className="mt-1 text-sm text-[var(--text-2)]">
                    {Math.max(1, Math.ceil(post.content.split(/\s+/).length / 200))} min
                  </p>
                </div>
                <button
                  onClick={() => toggleLike(post.id)}
                  aria-pressed={post.liked}
                  aria-label={post.liked ? 'Unlike this entry' : 'Like this entry'}
                  data-liked={post.liked}
                  className={`like-button ml-auto inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs ${
                    post.liked
                      ? 'border-[var(--lavender)]/50 text-[var(--lavender)] bg-[rgba(84,38,168,0.15)]'
                      : 'border-[var(--line)] text-[var(--text-3)] hover:text-[var(--lavender)] hover:border-[var(--line-strong)]'
                  }`}
                >
                  <Heart size={13} className={post.liked ? 'fill-current' : ''} /> {post.likes}
                </button>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* article */}
      <section className="wrap py-14 lg:py-20">
        <div className="grid lg:grid-cols-12 gap-12">
          <div className="article-sidebar order-2 lg:order-1 lg:col-span-3">
            <div className="lg:sticky lg:top-28 space-y-6">
              <div className="border-t border-[var(--line)] pt-5">
                <p className="eyebrow !text-[10px] mb-3">In this entry</p>
                <div className="space-y-2">
                  {post.content
                    .split('\n')
                    .filter((l) => l.startsWith('## '))
                    .slice(0, 5)
                    .map((l) => (
                      <p key={l} className="text-xs text-[var(--text-3)] leading-relaxed">
                        {l.slice(3)}
                      </p>
                    ))}
                  {!post.content.split('\n').some((l) => l.startsWith('## ')) && (
                    <p className="text-xs text-[var(--text-3)]">A single essay.</p>
                  )}
                </div>
              </div>
              <div className="border-t border-[var(--line)] pt-5">
                <p className="eyebrow !text-[10px] mb-3">Share</p>
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(window.location.href)
                  }}
                  className="hit-area text-xs text-[var(--text-2)] hover:text-[var(--lavender)] transition-colors inline-flex items-center gap-1.5"
                >
                  Copy link <ArrowUpRight size={11} />
                </button>
              </div>
            </div>
          </div>

          <article className="article-body order-1 max-w-3xl lg:order-2 lg:col-span-9">
            <div className="border-t border-[var(--line)] pt-4">
              {renderMarkdown(post.content, post.title)}
            </div>
            <div className="mt-14 border-t border-[var(--line)] pt-8 flex flex-wrap items-center justify-between gap-4">
              <p className="text-xs text-[var(--text-3)]">
                Written by <span className="text-[var(--text-2)]">{post.author}</span> · DURRAB
              </p>
              <button
                onClick={() => toggleLike(post.id)}
                aria-pressed={post.liked}
                aria-label={post.liked ? 'Unlike this entry' : 'Like this entry'}
                data-liked={post.liked}
                className={`like-button inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs ${
                  post.liked
                    ? 'border-[var(--lavender)]/50 text-[var(--lavender)] bg-[rgba(84,38,168,0.15)]'
                    : 'border-[var(--line)] text-[var(--text-3)] hover:text-[var(--lavender)] hover:border-[var(--line-strong)]'
                }`}
              >
                <Heart size={13} className={post.liked ? 'fill-current' : ''} /> {post.liked ? 'Liked' : 'Like'} · {post.likes}
              </button>
            </div>
          </article>
        </div>
      </section>

      {/* more */}
      {more.length > 0 && (
        <section className="border-t border-[var(--line)] py-16 lg:py-20">
          <div className="wrap">
            <div className="flex items-center gap-4">
              <span className="font-mono text-[10px] tracking-[0.2em] text-[var(--text-3)]">Next</span>
              <span className="h-px w-10 bg-[var(--line-strong)]" />
              <span className="eyebrow">Keep reading</span>
            </div>
            <div className="mt-10 grid md:grid-cols-2 gap-x-10">
              {more.map((p) => (
                <Link key={p.id} to={`/blog/${p.slug}`} className="journal-entry group block border-t border-[var(--line)] py-7">
                  <p className="eyebrow !text-[10px]">{p.tags[0] ?? 'Journal'}</p>
                  <h2 className="mt-4 text-2xl font-medium tracking-tight group-hover:text-[var(--lavender)] transition-colors">
                    {p.title}
                  </h2>
                  <p className="mt-2 text-sm text-[var(--text-2)] leading-relaxed">{p.excerpt}</p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-[var(--text-3)] group-hover:text-[var(--lavender)] transition-colors">
                    Read entry <ArrowUpRight size={11} />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
