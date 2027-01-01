import { useState } from 'react'
import {
  Bell,
  Bot,
  CalendarPlus,
  Check,
  Cloud,
  CloudOff,
  Copy,
  Database,
  Download,
  LogOut,
  Monitor,
  Moon,
  Sun,
  Upload,
} from 'lucide-react'
import { exportAllAsJson, exportEntriesAsCsv } from '../lib/exportData'
import {
  downloadRemindersIcs,
  getNextUpcomingReminder,
  getNotificationPermission,
  playReminderChime,
  requestNotificationPermission,
  sendBrowserNotification,
  type ReminderAlert,
} from '../lib/notifications'
import { SUPABASE_URL } from '../lib/supabase'
import type { Habit, HabitEntry, ThemeMode, UserPreferences } from '../types/habit'

interface SettingsViewProps {
  userEmail: string | null
  habits: Habit[]
  entries: HabitEntry[]
  prefs: UserPreferences
  hasLocalToMigrate: boolean
  onUpdatePrefs: (patch: Partial<UserPreferences>) => Promise<void> | void
  onOpenAuth: () => void
  onSignOut: () => Promise<void> | void
  onMigrateLocal: () => Promise<void>
  onTriggerAlert: (alert: ReminderAlert) => void
}

export function SettingsView({
  userEmail,
  habits,
  entries,
  prefs,
  hasLocalToMigrate,
  onUpdatePrefs,
  onOpenAuth,
  onSignOut,
  onMigrateLocal,
  onTriggerAlert,
}: SettingsViewProps) {
  const [perm, setPerm] = useState(getNotificationPermission)
  const [notifFeedback, setNotifFeedback] = useState<{
    tone: 'success' | 'warn'
    text: string
  } | null>(null)
  const [migrating, setMigrating] = useState(false)
  const [copiedSql, setCopiedSql] = useState(false)

  const activeRemindersCount = habits.filter((h) => !h.is_archived && h.reminder_times.length > 0).length
  const nextReminder = getNextUpcomingReminder(habits, entries)

  async function handleToggleNotifications() {
    setNotifFeedback(null)
    if (!prefs.notifications_enabled) {
      const nextPerm = await requestNotificationPermission()
      setPerm(nextPerm)
      await onUpdatePrefs({ notifications_enabled: true })
      if (nextPerm === 'granted') {
        setNotifFeedback({
          tone: 'success',
          text: 'Reminders enabled! Browser notifications and in-app chimes are active.',
        })
      } else if (nextPerm === 'denied') {
        setNotifFeedback({
          tone: 'warn',
          text: 'In-app reminders enabled, but browser notifications are blocked in site settings. Allow them in your browser or export .ics phone alerts.',
        })
      } else if (nextPerm === 'unsupported') {
        setNotifFeedback({
          tone: 'warn',
          text: 'In-app reminders enabled. For iOS/mobile system alerts, Add TrackHabit to Home Screen or use Export .ics below.',
        })
      }
    } else {
      await onUpdatePrefs({ notifications_enabled: false })
    }
  }

  async function handleTestNotification() {
    setNotifFeedback(null)
    let currentPerm = getNotificationPermission()
    if (currentPerm === 'default') {
      currentPerm = await requestNotificationPermission()
      setPerm(currentPerm)
    }

    if (!prefs.notifications_enabled) {
      await onUpdatePrefs({ notifications_enabled: true })
    }

    // Always trigger in-app banner + gentle chime for immediate feedback
    playReminderChime()
    onTriggerAlert({
      id: `test-${Date.now()}`,
      habitId: 0,
      habitName: 'Reminder Test',
      time: new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }),
      message: 'Notifications are working! You will be nudged at your scheduled habit times.',
    })

    const res = await sendBrowserNotification(
      'TrackHabit Reminder Test',
      'Notifications are ready! You will be nudged at your scheduled habit times.'
    )

    if (res.ok) {
      setNotifFeedback({
        tone: 'success',
        text: 'Test notification sent! If you didn’t see an OS popup, check that Do Not Disturb / Focus mode is off and your browser is allowed to notify in System Settings.',
      })
    } else {
      setNotifFeedback({
        tone: 'warn',
        text: res.error || 'System notification unavailable here, but the in-app banner & chime above worked.',
      })
    }
  }

  async function handleMigrate() {
    setMigrating(true)
    try {
      await onMigrateLocal()
    } finally {
      setMigrating(false)
    }
  }

  const sampleSql = `select entry_date, habit_name, entry_type, completed, numeric_value, unit, text_value
from public.habit_log_view
where entry_date >= current_date - interval '30 days'
order by entry_date desc;`

  function copySql() {
    void navigator.clipboard?.writeText(sampleSql)
    setCopiedSql(true)
    setTimeout(() => setCopiedSql(false), 2000)
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          Settings & Cloud
        </h2>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Sync, notifications, structured data exports, and AI agent access
        </p>
      </div>

      {/* Cloud Sync / Account */}
      <section className="rounded-2xl border border-zinc-200/80 bg-white p-4 sm:p-5 dark:border-zinc-800/90 dark:bg-zinc-900/70">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                userEmail
                  ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400'
                  : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'
              }`}
            >
              {userEmail ? <Cloud className="h-5 w-5" /> : <CloudOff className="h-5 w-5" />}
            </div>
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {userEmail ? 'Supabase Cloud Connected' : 'Local Device Mode'}
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {userEmail
                  ? `Signed in as ${userEmail}`
                  : 'Data is saved on this browser. Sign in to sync across phone & desktop.'}
              </p>
            </div>
          </div>

          {userEmail ? (
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
            >
              <Cloud className="h-3.5 w-3.5" />
              Sign in / Sync
            </button>
          )}
        </div>

        {userEmail && hasLocalToMigrate && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/60">
            <p className="text-xs text-zinc-600 dark:text-zinc-300">
              You have local habits saved on this device. Import them into your cloud account?
            </p>
            <button
              type="button"
              disabled={migrating}
              onClick={() => void handleMigrate()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950"
            >
              <Upload className="h-3.5 w-3.5" />
              {migrating ? 'Importing...' : 'Import local data'}
            </button>
          </div>
        )}
      </section>

      {/* Notifications ("Notify Me") */}
      <section className="rounded-2xl border border-zinc-200/80 bg-white p-4 sm:p-5 dark:border-zinc-800/90 dark:bg-zinc-900/70">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
              <Bell className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Notify Me (Reminders)
              </h3>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {activeRemindersCount} active habit{activeRemindersCount === 1 ? '' : 's'} with scheduled times ·
                Permission:{' '}
                <span className="font-medium text-zinc-700 dark:text-zinc-300">{perm}</span>
                {nextReminder && (
                  <>
                    {' · '}Next:{' '}
                    <span className="font-medium text-zinc-700 dark:text-zinc-300">
                      {nextReminder.habitName} ({nextReminder.timeLabel})
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={prefs.notifications_enabled}
            onClick={() => void handleToggleNotifications()}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
              prefs.notifications_enabled ? 'bg-zinc-900 dark:bg-zinc-100' : 'bg-zinc-200 dark:bg-zinc-700'
            }`}
          >
            <span
              className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white transition dark:bg-zinc-950 ${
                prefs.notifications_enabled ? 'translate-x-5.5' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleTestNotification()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Bell className="h-3.5 w-3.5" />
            Test notification
          </button>

          <button
            type="button"
            disabled={activeRemindersCount === 0}
            onClick={() => downloadRemindersIcs(habits)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            Export phone calendar alerts (.ics)
          </button>
        </div>

        {notifFeedback && (
          <div
            className={`mt-3 rounded-xl border px-3 py-2 text-xs leading-relaxed ${
              notifFeedback.tone === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300'
            }`}
          >
            {notifFeedback.text}
          </div>
        )}

        <p className="mt-3 text-[11px] leading-relaxed text-zinc-400 dark:text-zinc-500">
          Tip for phones: Add TrackHabit to your Home Screen for app-like access. Browser reminders fire while
          the app is open; use <strong>Export phone calendar alerts (.ics)</strong> to add native recurring
          phone alerts that ring even when your browser is closed.
        </p>
      </section>

      {/* Data Export */}
      <section className="rounded-2xl border border-zinc-200/80 bg-white p-4 sm:p-5 dark:border-zinc-800/90 dark:bg-zinc-900/70">
        <div className="mb-3 flex items-center gap-2.5">
          <Database className="h-4.5 w-4.5 text-zinc-500" />
          <div>
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Portable Data Export
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Download your neatly structured logs anytime for spreadsheets, Python, or backups
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => exportEntriesAsCsv(habits, entries)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3.5 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV ({entries.length} rows)
          </button>
          <button
            type="button"
            onClick={() => exportAllAsJson(habits, entries)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3.5 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Download className="h-3.5 w-3.5" />
            Export Full JSON
          </button>
        </div>
      </section>

      {/* AI Agent Integration */}
      <section className="rounded-2xl border border-zinc-200/80 bg-white p-4 sm:p-5 dark:border-zinc-800/90 dark:bg-zinc-900/70">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Bot className="h-4.5 w-4.5 text-zinc-500" />
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                AI Agent & Supabase SQL Access
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Query or log habits from your AI agent via Supabase MCP or REST API
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={copySql}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            {copiedSql ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
            {copiedSql ? 'Copied' : 'Copy SQL'}
          </button>
        </div>

        <div className="space-y-2 text-xs text-zinc-500 dark:text-zinc-400">
          <div className="font-mono-nums rounded-xl bg-zinc-50 px-3 py-2 text-[11px] text-zinc-700 dark:bg-zinc-950 dark:text-zinc-300">
            Endpoint: {SUPABASE_URL}
            <br />
            Tables: public.habits · public.habit_entries · public.habit_log_view
          </div>
          <pre className="font-mono-nums overflow-x-auto rounded-xl bg-zinc-950 p-3 text-[11px] leading-relaxed text-zinc-200">
            {sampleSql}
          </pre>
        </div>
      </section>

      {/* Appearance */}
      <section className="rounded-2xl border border-zinc-200/80 bg-white p-4 sm:p-5 dark:border-zinc-800/90 dark:bg-zinc-900/70">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Appearance</h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Choose light, dark, or match device</p>
          </div>
          <div className="inline-flex rounded-xl border border-zinc-200 bg-zinc-50 p-1 text-xs font-medium dark:border-zinc-800 dark:bg-zinc-950">
            {(
              [
                { id: 'light', label: 'Light', icon: Sun },
                { id: 'dark', label: 'Dark', icon: Moon },
                { id: 'system', label: 'System', icon: Monitor },
              ] as Array<{ id: ThemeMode; label: string; icon: typeof Sun }>
            ).map((opt) => {
              const Icon = opt.icon
              const active = prefs.theme === opt.id
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => void onUpdatePrefs({ theme: opt.id })}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition ${
                    active
                      ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
                      : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {opt.label}
                </button>
              )
            })}
          </div>
        </div>
      </section>
    </div>
  )
}
