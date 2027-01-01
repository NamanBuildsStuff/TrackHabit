import { useState } from 'react'
import { ShieldCheck, X } from 'lucide-react'

interface LegalModalProps {
  initialTab?: 'privacy' | 'terms'
  onClose: () => void
}

export function LegalModal({ initialTab = 'privacy', onClose }: LegalModalProps) {
  const [tab, setTab] = useState<'privacy' | 'terms'>(initialTab)

  return (
    <div className="th-modal-backdrop fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Privacy Policy and Terms"
        className="th-card th-modal-panel max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl p-5 shadow-xl sm:p-6"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4.5 w-4.5 text-emerald-500" />
            <h2 className="text-base font-semibold tracking-tight" style={{ color: 'var(--th-text)' }}>
              Privacy & Terms
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 opacity-70 transition hover:opacity-100"
            style={{ color: 'var(--th-muted)' }}
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="th-surface-alt mb-4 grid grid-cols-2 rounded-xl p-1 text-xs font-medium">
          {(
            [
              ['privacy', 'Privacy Policy'],
              ['terms', 'Terms & Disclaimer'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className="rounded-lg py-1.5 transition"
              style={
                tab === id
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

        {tab === 'privacy' ? (
          <div className="space-y-3 text-xs leading-relaxed" style={{ color: 'var(--th-muted)' }}>
            <p>
              <strong style={{ color: 'var(--th-text)' }}>What we store:</strong> When you create a
              cloud account, TrackHabit stores your email address (for login) and the habits, daily
              entries, and UI preferences you enter. In Local Mode, all data stays exclusively inside
              your browser&apos;s local storage and is never sent to a server.
            </p>
            <p>
              <strong style={{ color: 'var(--th-text)' }}>Security & isolation:</strong> Cloud data
              is stored in Supabase PostgreSQL (Mumbai / <code className="font-mono-nums">ap-south-1</code>)
              with strict Row-Level Security so only your authenticated session can read or modify
              your records.
            </p>
            <p>
              <strong style={{ color: 'var(--th-text)' }}>No ads or tracking:</strong> TrackHabit
              contains zero advertising SDKs, zero third-party behavioral trackers, and never sells
              or shares your data.
            </p>
            <p>
              <strong style={{ color: 'var(--th-text)' }}>Your rights (Export & Delete):</strong>{' '}
              You can export all your habits and logs anytime as CSV or JSON, or permanently delete
              your account and every associated record from <strong>Settings → Danger Zone</strong>.
            </p>
          </div>
        ) : (
          <div className="space-y-3 text-xs leading-relaxed" style={{ color: 'var(--th-muted)' }}>
            <p>
              <strong style={{ color: 'var(--th-text)' }}>Personal wellness tool only:</strong>{' '}
              TrackHabit is a personal habit and self-tracking utility. Any metrics you log (such as
              body weight, water intake, or mood notes) are for your own reflection and do{' '}
              <strong>not</strong> constitute medical or health advice.
            </p>
            <p>
              <strong style={{ color: 'var(--th-text)' }}>Provided &ldquo;as-is&rdquo;:</strong>{' '}
              TrackHabit is offered free of charge without warranties of uninterrupted availability.
              Please use the built-in JSON/CSV export periodically if you want offline backups.
            </p>
            <p>
              <strong style={{ color: 'var(--th-text)' }}>Fair use:</strong> Accounts are limited
              to 60 habits and 2,000 characters per text entry to keep the service fast and reliable
              for everyone. Automated abuse or spam accounts may be removed.
            </p>
          </div>
        )}

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="th-btn-primary px-4 py-2 text-xs font-medium"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  )
}
