import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, Cloud, KeyRound, Lock, Mail, Sparkles } from 'lucide-react'
import { BrandLogo } from './BrandLogo'
import { LegalModal } from './LegalModal'
import { GOOGLE_CLIENT_ID, supabase } from '../lib/supabase'

interface AuthGateProps {
  onContinueLocal: () => void
  onClose?: () => void
  isModal?: boolean
}

interface GoogleCredentialResponse {
  credential: string
}

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string
    nonce?: string
    use_fedcm_for_prompt?: boolean
    callback: (response: GoogleCredentialResponse) => void
  }) => void
  renderButton: (
    parent: HTMLElement,
    options: {
      type?: 'standard' | 'icon'
      theme?: 'outline' | 'filled_blue' | 'filled_black'
      size?: 'large' | 'medium' | 'small'
      text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin'
      shape?: 'rectangular' | 'pill' | 'circle' | 'square'
      width?: number
    }
  ) => void
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId
      }
    }
  }
}

let gsiScriptPromise: Promise<void> | null = null

function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'))
  if (window.google?.accounts?.id) return Promise.resolve()
  if (gsiScriptPromise) return gsiScriptPromise

  gsiScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    )
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true })
      existing.addEventListener('error', () => reject(new Error('Failed to load Google script')), {
        once: true,
      })
      return
    }
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Failed to load Google script'))
    document.head.appendChild(script)
  })

  return gsiScriptPromise
}

async function generateNoncePair(): Promise<[string, string]> {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  const rawNonce = btoa(String.fromCharCode(...bytes))
  const encoded = new TextEncoder().encode(rawNonce)
  const hashBuffer = await crypto.subtle.digest('SHA-256', encoded)
  const hashedNonce = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
  return [rawNonce, hashedNonce]
}

function GoogleMark() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.87-3a7.17 7.17 0 0 1-10.68-3.76H1.41v3.09A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.4 14.33a7.2 7.2 0 0 1 0-4.66V6.58H1.41a12 12 0 0 0 0 10.84l3.99-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.23 0 12 0 7.31 0 3.25 2.69 1.41 6.58l3.99 3.09A7.16 7.16 0 0 1 12 4.75z"
      />
    </svg>
  )
}

export function AuthGate({ onContinueLocal, onClose, isModal = false }: AuthGateProps) {
  const [mode, setMode] = useState<'signin' | 'signup' | 'magic' | 'reset'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [gsiReady, setGsiReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null)

  const googleBtnRef = useRef<HTMLDivElement | null>(null)
  const redirectUrl = window.location.origin + window.location.pathname

  // Initialize official Google Identity Services button (signs in via ID token -> shows your site domain, not supabase.co)
  useEffect(() => {
    if (mode === 'reset' || !GOOGLE_CLIENT_ID) return
    let cancelled = false

    async function setupGsi() {
      try {
        await loadGoogleIdentityScript()
        if (cancelled || !window.google?.accounts?.id || !googleBtnRef.current) return

        const [rawNonce, hashedNonce] = await generateNoncePair()
        if (cancelled || !googleBtnRef.current) return

        const isDark = document.documentElement.classList.contains('dark')
        const measured = googleBtnRef.current.parentElement?.clientWidth || 320
        const width = Math.max(220, Math.min(336, Math.floor(measured)))

        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          nonce: hashedNonce,
          use_fedcm_for_prompt: true,
          callback: async (response) => {
            setError(null)
            setNotice(null)
            setGoogleLoading(true)
            try {
              const { error: idTokenError } = await supabase.auth.signInWithIdToken({
                provider: 'google',
                token: response.credential,
                nonce: rawNonce,
              })
              if (idTokenError) throw idTokenError
              onClose?.()
            } catch (err) {
              setError(
                err instanceof Error
                  ? err.message
                  : 'Google sign-in failed. Please try again.'
              )
            } finally {
              setGoogleLoading(false)
            }
          },
        })

        googleBtnRef.current.innerHTML = ''
        window.google.accounts.id.renderButton(googleBtnRef.current, {
          type: 'standard',
          theme: isDark ? 'filled_black' : 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'rectangular',
          width,
        })
        setGsiReady(true)
      } catch {
        // Fallback button stays visible if Google script is blocked by browser/ad-blocker
        setGsiReady(false)
      }
    }

    void setupGsi()
    return () => {
      cancelled = true
    }
  }, [mode, onClose])

  async function handleGoogleFallbackRedirect() {
    setError(null)
    setNotice(null)
    setGoogleLoading(true)
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl,
          queryParams: {
            prompt: 'select_account',
          },
        },
      })
      if (oauthError) throw oauthError
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Google sign-in is not enabled yet. Enable Google provider in Supabase Auth settings.'
      )
      setGoogleLoading(false)
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setNotice(null)
    setLoading(true)

    try {
      const cleanEmail = email.trim()
      if (mode === 'reset') {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: redirectUrl,
        })
        if (resetError) throw resetError
        setNotice('Password reset link sent! Open the link in your email to choose a new password.')
      } else if (mode === 'magic') {
        const { error: otpError } = await supabase.auth.signInWithOtp({
          email: cleanEmail,
          options: {
            emailRedirectTo: redirectUrl,
          },
        })
        if (otpError) throw otpError
        setNotice('Magic link sent! Open the link in your email to sign in.')
      } else if (mode === 'signup') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: redirectUrl,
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
      <div className="mb-5 flex items-center justify-between">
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

      {mode !== 'reset' && (
        <>
          {/* Official Google Identity Services popup button (uses your domain instead of supabase.co) */}
          <div className="w-full">
            <div
              ref={googleBtnRef}
              className={`flex min-h-[42px] w-full items-center justify-center overflow-hidden rounded-xl ${
                gsiReady ? '' : 'hidden'
              }`}
            />
            {!gsiReady && (
              <button
                type="button"
                disabled={googleLoading || loading}
                onClick={() => void handleGoogleFallbackRedirect()}
                className="th-btn-secondary flex w-full items-center justify-center gap-2.5 py-2.5 text-sm font-medium disabled:opacity-60"
              >
                <GoogleMark />
                {googleLoading ? 'Signing in with Google...' : 'Continue with Google'}
              </button>
            )}
            {googleLoading && gsiReady && (
              <p className="mt-2 text-center text-xs" style={{ color: 'var(--th-muted)' }}>
                Completing Google sign-in...
              </p>
            )}
          </div>

          <div className="my-4 flex items-center gap-3">
            <span className="h-px flex-1" style={{ backgroundColor: 'var(--th-border)' }} />
            <span className="text-[11px] font-medium" style={{ color: 'var(--th-muted)' }}>
              or with email
            </span>
            <span className="h-px flex-1" style={{ backgroundColor: 'var(--th-border)' }} />
          </div>

          <div className="th-surface-alt mb-4 grid grid-cols-3 rounded-xl p-1 text-xs font-medium">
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
        </>
      )}

      {mode === 'reset' && (
        <div className="mb-4">
          <button
            type="button"
            onClick={() => {
              setMode('signin')
              setError(null)
              setNotice(null)
            }}
            className="mb-2 inline-flex items-center gap-1 text-xs font-medium"
            style={{ color: 'var(--th-muted)' }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to sign in
          </button>
          <h2 className="text-sm font-semibold" style={{ color: 'var(--th-text)' }}>
            Reset your password
          </h2>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--th-muted)' }}>
            Enter your email and we&apos;ll send a link to choose a new password.
          </p>
        </div>
      )}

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

        {(mode === 'signin' || mode === 'signup') && (
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-medium" style={{ color: 'var(--th-muted)' }}>
                Password
              </label>
              {mode === 'signin' && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('reset')
                    setError(null)
                    setNotice(null)
                  }}
                  className="text-[11px] font-medium hover:underline"
                  style={{ color: 'var(--th-muted)' }}
                >
                  Forgot password?
                </button>
              )}
            </div>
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
          disabled={loading || googleLoading}
          className="th-btn-primary flex w-full items-center justify-center gap-2 py-2.5 text-sm font-medium disabled:opacity-60"
        >
          {mode === 'magic' ? (
            <Sparkles className="h-4 w-4" />
          ) : mode === 'reset' ? (
            <KeyRound className="h-4 w-4" />
          ) : (
            <Cloud className="h-4 w-4" />
          )}
          {loading
            ? 'Working...'
            : mode === 'signin'
              ? 'Sign in'
              : mode === 'signup'
                ? 'Create cloud account'
                : mode === 'reset'
                  ? 'Send reset link'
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
            Try it instantly on this device. Sign in anytime to sync across phone & desktop.
          </p>
        </div>
      )}

      {/* Privacy & Terms footer */}
      <div className="mt-4 flex items-center justify-center gap-2 text-[11px]" style={{ color: 'var(--th-muted)' }}>
        <button
          type="button"
          onClick={() => setLegalModal('privacy')}
          className="hover:underline"
        >
          Privacy Policy
        </button>
        <span>·</span>
        <button
          type="button"
          onClick={() => setLegalModal('terms')}
          className="hover:underline"
        >
          Terms
        </button>
      </div>
    </div>
  )

  return (
    <>
      {isModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          {card}
        </div>
      ) : (
        <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
          {card}
        </div>
      )}

      {legalModal && <LegalModal initialTab={legalModal} onClose={() => setLegalModal(null)} />}
    </>
  )
}
