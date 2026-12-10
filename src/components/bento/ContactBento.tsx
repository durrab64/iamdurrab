import { useState, type FormEvent } from 'react'
import { ArrowUpRight, Mail } from 'lucide-react'
import { profiles } from '../../data/profiles'
import { SocialLinks } from '../ui/SocialIcon'
import { BentoCard, BentoLabel } from './BentoPrimitives'

const profile = profiles[0]

export default function ContactBento() {
  const [form, setForm] = useState({ name: '', email: '', message: '' })
  const [sent, setSent] = useState(false)

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const subject = encodeURIComponent(`Portfolio enquiry from ${form.name || 'a visitor'}`)
    const body = encodeURIComponent(`${form.message}\n\n— ${form.name}\n${form.email}`)
    window.location.href = `mailto:${profile.email}?subject=${subject}&body=${body}`
    setSent(true)
  }

  return (
    <BentoCard id="contact" className="pad-card-compact flex scroll-mt-[92px] flex-col">
      <BentoLabel
        index="04"
        label="Contact"
        right={
          <a
            href={`mailto:${profile.email}`}
            aria-label={`Email ${profile.email}`}
            className="hit-area hit-area-lg inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[var(--line)] text-[var(--text-3)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--lavender)]"
          >
            <Mail size={11} />
          </a>
        }
      />

      <div className="mt-4 grid flex-1 gap-4 md:grid-cols-12 bento:grid-cols-1">
        <div className="md:col-span-4 bento:col-span-1">
          <h2 className="font-serif text-[clamp(1.7rem,2.6vw,2.15rem)] leading-[0.95] text-[var(--text)]">
            Have an idea?
            <br />
            <span className="italic text-[var(--lavender)]">Let&apos;s build it.</span>
          </h2>
          <p className="mt-2 hidden text-[12px] leading-relaxed text-[var(--text-2)] md:block bento:hidden">
            Tell me what you&apos;re making, or what you want to learn.
          </p>
          <a
            href={`mailto:${profile.email}`}
            className="hit-area hit-area-up mt-3 hidden items-center gap-1.5 text-[11px] text-[var(--text-2)] transition-colors hover:text-[var(--lavender)] md:inline-flex bento:hidden"
          >
            <Mail size={11} /> {profile.email}
          </a>
          <SocialLinks className="mt-4" />
        </div>

        <div className="md:col-span-8 bento:col-span-1">
          <form onSubmit={submit} className="contact-panel">
            <div className="grid grid-cols-1 gap-2 min-[370px]:grid-cols-2">
              <label htmlFor="contact-name" className="block">
                <span className="block font-mono text-[10px] uppercase leading-none tracking-[0.14em] text-[var(--text-3)]">
                  Name
                </span>
                <input
                  id="contact-name"
                  className="contact-input mt-1"
                  required
                  autoComplete="name"
                  placeholder="Your name"
                  value={form.name}
                  onChange={(event) => setForm((value) => ({ ...value, name: event.target.value }))}
                />
              </label>

              <label htmlFor="contact-email" className="block">
                <span className="block font-mono text-[10px] uppercase leading-none tracking-[0.14em] text-[var(--text-3)]">
                  Email
                </span>
                <input
                  id="contact-email"
                  className="contact-input mt-1"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@email.com"
                  value={form.email}
                  onChange={(event) => setForm((value) => ({ ...value, email: event.target.value }))}
                />
              </label>
            </div>

            <label htmlFor="contact-message" className="mt-2 block">
              <span className="block font-mono text-[10px] uppercase leading-none tracking-[0.14em] text-[var(--text-3)]">
                Message
              </span>
              <textarea
                id="contact-message"
                className="contact-input mt-1 resize-none"
                rows={3}
                required
                placeholder="What are you building?"
                value={form.message}
                onChange={(event) =>
                  setForm((value) => ({ ...value, message: event.target.value }))
                }
              />
            </label>

            <button
              type="submit"
              className="btn-primary mt-3 w-full rounded-full px-4 py-2.5 text-[12px] font-semibold"
            >
              Send message <ArrowUpRight size={12} />
            </button>

            <p className="mt-2 text-[10px] leading-relaxed text-[var(--text-3)]">
              Opens your email app — or write to{' '}
              <a href={`mailto:${profile.email}`} className="text-[var(--lavender)] hover:underline">
                {profile.email}
              </a>
              .
            </p>

            <p
              role="status"
              className="mt-1.5 min-h-[12px] font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--lavender)]"
            >
              {sent ? 'Email draft opened' : ''}
            </p>
          </form>
        </div>
      </div>
    </BentoCard>
  )
}
