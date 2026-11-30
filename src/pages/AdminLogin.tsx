import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { login } from '../lib/auth'
import { Lock } from 'lucide-react'
import Reveal from '../components/Reveal'
import { routeSeo, useSeo } from '../lib/seo'

export default function AdminLogin() {
  useSeo(routeSeo.adminLogin)
  const [user, setUser] = useState('')
  const [pass, setPass] = useState('')
  const [err, setErr] = useState('')
  const nav = useNavigate()

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (login(user, pass)) {
      nav('/admin')
    } else {
      setErr('Invalid credentials. Try admin / purpleaura')
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] px-4 py-12">
      <div className="w-full max-w-md space-y-8">
        <Reveal>
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[var(--royal)] to-[var(--violet)] flex items-center justify-center">
              <Lock size={18} className="text-white" />
            </div>
            <h1 className="text-2xl font-bold text-[var(--text)]">Admin Login</h1>
          </div>
          <form onSubmit={onSubmit} className="glass rounded-2xl p-8 space-y-4">
            <input
              placeholder="Username"
              value={user}
              onChange={(e) => setUser(e.target.value)}
              aria-label="Username"
              className="w-full rounded-xl border border-[var(--line)] bg-[rgba(9,5,18,0.6)] text-[var(--text)] py-4 px-6 text-sm focus:border-[var(--violet)] focus:outline-none focus:bg-[rgba(16,9,28,0.8)] transition-colors"
            />
            <input
              type="password"
              placeholder="Password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              aria-label="Password"
              className="w-full rounded-xl border border-[var(--line)] bg-[rgba(9,5,18,0.6)] text-[var(--text)] py-4 px-6 text-sm focus:border-[var(--violet)] focus:outline-none focus:bg-[rgba(16,9,28,0.8)] transition-colors"
            />
            {err && (
              <p className="text-red-400 text-sm">{err}</p>
            )}
            <button
              type="submit"
              className="w-full rounded-xl bg-gradient-to-r from-[var(--royal)] to-[var(--violet)] py-4 px-6 text-xs font-semibold text-white transition-colors hover:opacity-95"
            >
              Sign in
            </button>
          </form>
          <p className="text-xs text-[var(--text-3)] text-center">
            Demo credentials: {' '}
            <span className="font-mono text-[var(--lavender)]">admin</span> /
            {' '}
            <span className="font-mono text-[var(--lavender)]">purpleaura</span>
          </p>
        </Reveal>
      </div>
    </div>
  )
}