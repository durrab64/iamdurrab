import { Link } from 'react-router-dom'
import Reveal from '../components/Reveal'
import { routeSeo, useSeo } from '../lib/seo'

export default function NotFound() {
  useSeo(routeSeo.notFound)
  return (
    <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center">
      <Reveal>
        <div className="text-center">
          <h1 className="display text-6xl font-bold text-[var(--lavender)] mb-6">404</h1>
          <p className="text-[var(--text-2)] mb-8">This page could not be found.</p>
          <Link
            to="/"
            className="btn-primary rounded-full px-8 py-3 text-xs font-semibold"
          >
            Go home
          </Link>
        </div>
      </Reveal>
    </div>
  )
}