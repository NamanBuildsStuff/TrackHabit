import { useState, type FormEvent } from 'react'
import { Check, Lock, X } from 'lucide-react'
import { supabase } from '../lib/supabase'

interface PasswordRecoveryModalProps {
  onComplete: () => void
  onClose: () => void
}

export function PasswordRecoveryModal({ onComplete, onClose }: PasswordRecoveryModalProps) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }

    setSaving(true)
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password })
      if (updateError) throw updateError
      setDone(true)
      setTimeout(() => onComplete(), 1200)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update password.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="th-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Set new password"
        className="th-card th-modal-panel w-full max-w-sm p-6 shadow-xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold tracking-tight" style={{ color: 'var(--th-text)' }}>
            Set a new password
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 opacity-70 hover:opacity-100"
            style={{ color: 'var(--th-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {done ? (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-3 text-xs text-emerald-700 dark:text-emerald-300">
            <Check className="h-4 w-4 shrink-0" />
            Password updated! Returning to your habits...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label
                className="mb-1.5 block text-xs font-medium"
                style={{ color: 'var(--th-muted)' }}
              >
                New password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
                  style={{ color: 'var(--th-muted)' }}
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="th-input w-full py-2.5 pr-3 pl-9 text-sm"
                />
              </div>
            </div>

            <div>
              <label
                className="mb-1.5 block text-xs font-medium"
                style={{ color: 'var(--th-muted)' }}
              >
                Confirm new password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
                  style={{ color: 'var(--th-muted)' }}
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Re-enter password"
                  className="th-input w-full py-2.5 pr-3 pl-9 text-sm"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="th-btn-primary w-full py-2.5 text-sm font-medium disabled:opacity-50"
            >
              {saving ? 'Updating...' : 'Update password'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
