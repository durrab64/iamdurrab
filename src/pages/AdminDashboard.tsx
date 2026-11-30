import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useBlog } from '../lib/BlogContext'
import { isAuthed, logout } from '../lib/auth'
import { downloadBackup, readStoredPosts } from '../lib/blogBackup'
import { Plus, Edit3, Save, X, LogOut, Download } from 'lucide-react'
import Reveal from '../components/Reveal'
import { routeSeo, useSeo } from '../lib/seo'

type ExportStatus =
  | { kind: 'success'; message: string }
  | { kind: 'error'; message: string; details: string[] }

export default function AdminDashboard() {
  useSeo(routeSeo.admin)
  const nav = useNavigate()
  const { posts, add, update, remove } = useBlog()
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState({ title: '', excerpt: '', content: '', tags: '', author: 'Muhammad Durrab Rehan' })
  const [creating, setCreating] = useState(false)
  const [exportStatus, setExportStatus] = useState<ExportStatus | null>(null)

  const handleExport = () => {
    const result = readStoredPosts(posts)

    if (!result.ok) {
      setExportStatus({
        kind: 'error',
        message: 'Backup not created. The stored blog data failed validation.',
        details: result.errors,
      })
      return
    }

    const { filename, bytes } = downloadBackup(result.posts)
    const size = `${(bytes / 1024).toFixed(1)} KB`

    setExportStatus({
      kind: 'success',
      message: `Backup downloaded: ${filename} — ${result.posts.length} post${result.posts.length === 1 ? '' : 's'}, ${size}. Keep this file outside the project.`,
    })
  }

  useEffect(() => {
    if (!isAuthed()) nav('/admin/login')
  }, [nav])

  const reset = () => {
    setDraft({ title: '', excerpt: '', content: '', tags: '', author: 'Muhammad Durrab Rehan' })
    setCreating(false)
    setEditing(null)
  }

  const handleCreate = () => {
    if (!draft.title || !draft.content) return
    add({
      title: draft.title,
      excerpt: draft.excerpt || draft.content.slice(0, 120),
      content: draft.content,
      tags: draft.tags.split(',').map((t) => t.trim()).filter(Boolean),
      author: draft.author,
    })
    reset()
  }

  const handleUpdate = (id: string) => {
    update(id, {
      title: draft.title,
      excerpt: draft.excerpt,
      content: draft.content,
      tags: draft.tags.split(',').map((t) => t.trim()).filter(Boolean),
      author: draft.author,
    })
    reset()
  }

  const startEdit = (id: string) => {
    const p = posts.find((x) => x.id === id)
    if (!p) return
    setEditing(id)
    setCreating(false)
    setDraft({ title: p.title, excerpt: p.excerpt, content: p.content, tags: p.tags.join(', '), author: p.author })
  }

  if (!isAuthed()) return null

  return (
    <div className="min-h-screen bg-[var(--bg)] py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="flex items-center justify-between gap-4 mb-8">
            <h1 className="text-3xl font-bold text-[var(--text)]">
              <span className="gradient-text">Admin Dashboard</span>
            </h1>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                onClick={() => { setCreating(true); setEditing(null) }}
                className="btn-primary px-4 py-2 rounded-xl text-sm inline-flex items-center gap-2"
              >
                <Plus size={14} /> New Post
              </button>
              <button
                onClick={handleExport}
                className="btn-ghost px-4 py-2 rounded-xl text-sm inline-flex items-center gap-2"
              >
                <Download size={14} /> Export backup
              </button>
              <button
                onClick={() => { logout(); nav('/admin/login') }}
                className="btn-ghost px-4 py-2 rounded-xl text-sm inline-flex items-center gap-2"
              >
                <LogOut size={14} /> Logout
              </button>
            </div>
          </div>
        </Reveal>

        {exportStatus && (
          <div
            role="status"
            aria-live="polite"
            className={`mt-4 rounded-2xl border px-4 py-3 text-sm ${
              exportStatus.kind === 'success'
                ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-200'
                : 'border-red-400/30 bg-red-400/10 text-red-200'
            }`}
          >
            <p>{exportStatus.message}</p>
            {exportStatus.kind === 'error' && exportStatus.details.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
                {exportStatus.details.slice(0, 8).map((detail) => (
                  <li key={detail}>{detail}</li>
                ))}
                {exportStatus.details.length > 8 && (
                  <li>…and {exportStatus.details.length - 8} more validation error(s).</li>
                )}
              </ul>
            )}
          </div>
        )}

        {(creating || editing) && (
          <Reveal className="mt-8 glass rounded-2xl p-6 mb-8 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">{creating ? 'Create post' : 'Edit post'}</h2>
              <button onClick={reset} className="btn-ghost p-2 rounded-lg"><X size={14} /></button>
            </div>
            <input
              placeholder="Title"
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              className="w-full rounded-xl border border-[var(--line)] bg-[rgba(9,5,18,0.6)] text-[var(--text)] py-3 px-4 text-sm mb-4 focus:border-[var(--violet)] focus:outline-none focus:bg-[rgba(16,9,28,0.8)] transition-colors"
            />
            <input
              placeholder="Excerpt"
              value={draft.excerpt}
              onChange={(e) => setDraft({ ...draft, excerpt: e.target.value })}
              className="w-full rounded-xl border border-[var(--line)] bg-[rgba(9,5,18,0.6)] text-[var(--text)] py-3 px-4 text-sm mb-4 focus:border-[var(--violet)] focus:outline-none focus:bg-[rgba(16,9,28,0.8)] transition-colors"
            />
            <input
              placeholder="Author"
              value={draft.author}
              onChange={(e) => setDraft({ ...draft, author: e.target.value })}
              className="w-full rounded-xl border border-[var(--line)] bg-[rgba(9,5,18,0.6)] text-[var(--text)] py-3 px-4 text-sm mb-4 focus:border-[var(--violet)] focus:outline-none focus:bg-[rgba(16,9,28,0.8)] transition-colors"
            />
            <input
              placeholder="Tags (comma separated)"
              value={draft.tags}
              onChange={(e) => setDraft({ ...draft, tags: e.target.value })}
              className="w-full rounded-xl border border-[var(--line)] bg-[rgba(9,5,18,0.6)] text-[var(--text)] py-3 px-4 text-sm mb-4 focus:border-[var(--violet)] focus:outline-none focus:bg-[rgba(16,9,28,0.8)] transition-colors"
            />
            <textarea
              rows={8}
              placeholder="Content (markdown)"
              value={draft.content}
              onChange={(e) => setDraft({ ...draft, content: e.target.value })}
              className="w-full rounded-xl border border-[var(--line)] bg-[rgba(9,5,18,0.6)] text-[var(--text)] py-4 px-4 text-sm focus:border-[var(--violet)] focus:outline-none focus:bg-[rgba(16,9,28,0.8)] transition-colors"
            />
            <button
              onClick={() => (creating ? handleCreate() : editing && handleUpdate(editing))}
              className="w-full rounded-xl bg-gradient-to-r from-[var(--royal)] to-[var(--violet)] py-3 px-5 text-xs font-semibold inline-flex items-center gap-2"
            >
              <Save size={14} /> {creating ? 'Publish' : 'Save'}
            </button>
          </Reveal>
        )}

        <Reveal className="mt-10">
          <div className="space-y-3">
            {posts.map((p) => (
              <div
                key={p.id}
                className="glass rounded-2xl p-4 flex items-center justify-between border-b border-[var(--line)] last:border-0"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-[var(--text)] truncate">{p.title}</p>
                  <p className="text-xs text-[var(--text-2)]">
                    {p.author} · {new Date(p.createdAt).toLocaleDateString()} · {p.likes} likes
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => startEdit(p.id)}
                    className="btn-ghost p-2 rounded-lg"
                  >
                    <Edit3 size={14} />
                  </button>
                  <button
                    onClick={() => remove(p.id)}
                    className="btn-ghost p-2 rounded-lg text-red-400"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </div>
  )
}