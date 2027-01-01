import { useState, type FormEvent } from 'react'
import { Cloud, Lock, Mail, Sparkles } from 'lucide-react'
import { BrandLogo } from './BrandLogo'
import { supabase } from '../lib/supabase'

interface AuthGateProps {
  onContinueLocal: () => void
  onClose?: () => void
  isModal?: boolean
}

export function AuthGate({ onContinueLocal, onClose, isModal = false }: AuthGateProps) {
  const [mode, setMode] = useState<'signin' | 'signup' | 'magic'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setNotice(null)
    setLoading(true)

    try {
      const cleanEmail = email.trim()
      if (mode === 'magic') {
        const { error: otpError } = await supabase.auth.signInWithOtp({
          email: cleanEmail,
          options: {
            emailRedirectTo: window.location.origin + window.location.pathname,
          },
        })
        if (otpError) throw otpError
        setNotice('Magic link sent! Open the link in your email to sign in.')
      } else if (mode === 'signup') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: window.location.origin + window.location.pathname,
          },
        })
        if (signUpError) throw signUpError
        if (!data.session) {
          setNotice('Account created! Check your email to confirm your address, then sign in.')
        } else {
          onClose?.()
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        })
        if (signInError) throw signInError
        onClose?.()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const card = (
    <div className="th-card w-full max-w-sm p-6 shadow-sm">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <BrandLogo />
          <p className="mt-1.5 text-xs" style={{ color: 'var(--th-muted)' }}>
            Cloud-synced minimalist habit tracker
          </p>
        </div>
        {isModal && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-xs font-medium"
            style={{ color: 'var(--th-muted)' }}
          >
            Close
          </button>
        )}
      </div>

      <div className="th-surface-alt mb-5 grid grid-cols-3 rounded-xl p-1 text-xs font-medium">
        {(
          [
            ['signin', 'Sign in'],
            ['signup', 'Create'],
            ['magic', 'Magic link'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setMode(key)
              setError(null)
              setNotice(null)
            }}
            className="rounded-lg py-1.5 transition"
            style={
              mode === key
                ? {
                    backgroundColor: 'var(--th-surface)',
                    color: 'var(--th-text)',
                    boxShadow: '0 1px 2px rgba(0,0,0,0.08)',
                  }
                : { color: 'var(--th-muted)' }
            }
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--th-muted)' }}>
            Email
          </label>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
              style={{ color: 'var(--th-muted)' }}
            />
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="th-input w-full py-2.5 pr-3 pl-9 text-sm"
            />
          </div>
        </div>

        {mode !== 'magic' && (
          <div>
            <label
              className="mb-1.5 block text-xs font-medium"
              style={{ color: 'var(--th-muted)' }}
            >
              Password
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
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="th-input w-full py-2.5 pr-3 pl-9 text-sm"
              />
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-300">
            {error}
          </div>
        )}

        {notice && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
            {notice}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="th-btn-primary flex w-full items-center justify-center gap-2 py-2.5 text-sm font-medium disabled:opacity-60"
        >
          {mode === 'magic' ? <Sparkles className="h-4 w-4" /> : <Cloud className="h-4 w-4" />}
          {loading
            ? 'Working...'
            : mode === 'signin'
              ? 'Sign in with Supabase'
              : mode === 'signup'
                ? 'Create cloud account'
                : 'Send magic link'}
        </button>
      </form>

      {!isModal && (
        <div className="mt-5 border-t pt-4" style={{ borderColor: 'var(--th-border)' }}>
          <button
            type="button"
            onClick={onContinueLocal}
            className="th-btn-secondary w-full py-2.5 text-xs font-medium"
          >
            Continue locally without signing in
          </button>
          <p
            className="mt-2.5 text-center text-[11px] leading-relaxed"
            style={{ color: 'var(--th-muted)' }}
          >
            Try it instantly on this device. You can sign in and sync your habits to Supabase cloud anytime.
          </p>
        </div>
      )}
    </div>
  )

  if (isModal) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
        {card}
      </div>
    )
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      {card}
    </div>
  )
}
