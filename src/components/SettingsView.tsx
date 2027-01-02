import { useEffect, useState, type MouseEvent } from 'react'
import {
  AlertTriangle,
  Bell,
  Bot,
  CalendarPlus,
  Check,
  ChevronDown,
  Cloud,
  CloudOff,
  Copy,
  Database,
  Download,
  LogOut,
  Moon,
  Palette,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Sun,
  Trash2,
  Upload,
  User,
} from 'lucide-react'
import { LegalModal } from './LegalModal'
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
import {
  animateThemeTransition,
  applyThemeToDocument,
  isDarkColor,
  resolvePalette,
} from '../lib/themes'
import {
  DEFAULT_UI_CONFIG,
  type CornerRadius,
  type CustomThemeColors,
  type EmojiStyle,
  type Habit,
  type HabitEntry,
  type UserPreferences,
} from '../types/habit'

interface SettingsViewProps {
  userEmail: string | null
  defaultDisplayName: string
  habits: Habit[]
  entries: HabitEntry[]
  prefs: UserPreferences
  hasLocalToMigrate: boolean
  hasFullHistory: boolean
  onUpdatePrefs: (patch: Partial<UserPreferences>) => Promise<void> | void
  onOpenAuth: () => void
  onSignOut: () => Promise<void> | void
  onMigrateLocal: () => Promise<void>
  onLoadAllHistory: () => Promise<HabitEntry[]>
  onDeleteAccount: () => Promise<void>
  onTriggerAlert: (alert: ReminderAlert) => void
}

export function SettingsView({
  userEmail,
  defaultDisplayName,
  habits,
  entries,
  prefs,
  hasLocalToMigrate,
  hasFullHistory,
  onUpdatePrefs,
  onOpenAuth,
  onSignOut,
  onMigrateLocal,
  onLoadAllHistory,
  onDeleteAccount,
  onTriggerAlert,
}: SettingsViewProps) {
  const [perm, setPerm] = useState(getNotificationPermission)
  const [notifFeedback, setNotifFeedback] = useState<{
    tone: 'success' | 'warn'
    text: string
  } | null>(null)
  const [migrating, setMigrating] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [copiedSql, setCopiedSql] = useState(false)
  const [aiAgentOpen, setAiAgentOpen] = useState(false)
  const [nameDraft, setNameDraft] = useState(() => prefs.display_name.trim() || defaultDisplayName)
  const [nameSaved, setNameSaved] = useState(false)
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null)
  const [showDeletePanel, setShowDeletePanel] = useState(false)
  const [deleteConfirmText, setDeleteConfirmText] = useState('')
  const [deletingAccount, setDeletingAccount] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  useEffect(() => {
    setNameDraft(prefs.display_name.trim() || defaultDisplayName)
  }, [prefs.display_name, defaultDisplayName])

  const activeRemindersCount = habits.filter((h) => !h.is_archived && h.reminder_times.length > 0).length
  const nextReminder = getNextUpcomingReminder(habits, entries)
  const ui = prefs.ui_config

  const systemDark =
    typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
  const resolvedNow = resolvePalette(ui, systemDark)
  const activeThemeMode: 'light' | 'dark' | 'custom' =
    ui.preset === 'custom' ? 'custom' : isDarkColor(resolvedNow.bg) ? 'dark' : 'light'

  function updateUi(patch: Partial<typeof ui>) {
    void onUpdatePrefs({
      ui_config: {
        ...ui,
        ...patch,
      },
    })
  }

  function selectThemeMode(mode: 'light' | 'dark' | 'custom', e?: MouseEvent<HTMLButtonElement>) {
    const rect = e?.currentTarget.getBoundingClientRect()
    const origin =
      e && (e.clientX > 0 || e.clientY > 0)
        ? { x: e.clientX, y: e.clientY }
        : rect
          ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
          : undefined

    const nextUi =
      mode === 'custom'
        ? { ...ui, preset: 'custom' as const, customColors: resolvePalette(ui, systemDark) }
        : { ...ui, preset: (mode === 'dark' ? 'obsidian' : 'paper') as 'obsidian' | 'paper' }

    if (mode === activeThemeMode) {
      return
    }

    animateThemeTransition(() => {
      applyThemeToDocument(nextUi, systemDark)
      void onUpdatePrefs({ ui_config: nextUi })
    }, origin)
  }

  function handleResetUi(e: MouseEvent<HTMLButtonElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    const origin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
    const nextUi = { ...DEFAULT_UI_CONFIG }
    animateThemeTransition(() => {
      applyThemeToDocument(nextUi, systemDark)
      void onUpdatePrefs({ ui_config: nextUi })
    }, origin)
  }

  function updateCustomColor(key: keyof CustomThemeColors, value: string) {
    updateUi({
      preset: 'custom',
      customColors: {
        ...ui.customColors,
        [key]: value,
      },
    })
  }

  async function saveDisplayName() {
    await onUpdatePrefs({ display_name: nameDraft.trim() })
    setNameSaved(true)
    setTimeout(() => setNameSaved(false), 1800)
  }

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

  async function handleExport(kind: 'csv' | 'json') {
    setExporting(true)
    try {
      const fullEntries = hasFullHistory ? entries : await onLoadAllHistory()
      if (kind === 'csv') {
        exportEntriesAsCsv(habits, fullEntries)
      } else {
        exportAllAsJson(habits, fullEntries)
      }
    } finally {
      setExporting(false)
    }
  }

  async function handleConfirmDeleteAccount() {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') return
    setDeleteError(null)
    setDeletingAccount(true)
    try {
      await onDeleteAccount()
      setShowDeletePanel(false)
      setDeleteConfirmText('')
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Could not delete account.')
    } finally {
      setDeletingAccount(false)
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
        <h2 className="text-lg font-semibold tracking-tight" style={{ color: 'var(--th-text)' }}>
          Settings & Customization
        </h2>
        <p className="text-xs" style={{ color: 'var(--th-muted)' }}>
          Personalize your theme, greeting, emoji style, reminders, and cloud sync
        </p>
      </div>

      {/* Cloud Sync / Account (Top card for quick access) */}
      <section className="th-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                userEmail
                  ? 'bg-emerald-500/15 text-emerald-500'
                  : 'th-surface-alt'
              }`}
              style={!userEmail ? { color: 'var(--th-muted)' } : undefined}
            >
              {userEmail ? <Cloud className="h-5 w-5" /> : <CloudOff className="h-5 w-5" />}
            </div>
            <div>
              <h3 className="text-sm font-semibold" style={{ color: 'var(--th-text)' }}>
                {userEmail ? 'Supabase Cloud Connected' : 'Local Device Mode'}
              </h3>
              <p className="text-xs" style={{ color: 'var(--th-muted)' }}>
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
              className="th-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="th-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium"
            >
              <Cloud className="h-3.5 w-3.5" />
              Sign in / Sync
            </button>
          )}
        </div>

        {userEmail && hasLocalToMigrate && (
          <div
            className="th-surface-alt mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5"
            style={{ borderColor: 'var(--th-border)' }}
          >
            <p className="text-xs" style={{ color: 'var(--th-text)' }}>
              You have local habits saved on this device. Import them into your cloud account?
            </p>
            <button
              type="button"
              disabled={migrating}
              onClick={() => void handleMigrate()}
              className="th-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" />
              {migrating ? 'Importing...' : 'Import local data'}
            </button>
          </div>
        )}
      </section>

      {/* Profile Greeting Name */}
      <section className="th-card p-4 sm:p-5">
        <div className="mb-3 flex items-center gap-2.5">
          <div
            className="th-surface-alt flex h-9 w-9 items-center justify-center rounded-xl"
            style={{ color: 'var(--th-text)' }}
          >
            <User className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold" style={{ color: 'var(--th-text)' }}>
              Greeting Name
            </h3>
            <p className="text-xs" style={{ color: 'var(--th-muted)' }}>
              Shown in your minimalistic greeting at the top of Today
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            maxLength={40}
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void saveDisplayName()
            }}
            placeholder={defaultDisplayName || 'Your name'}
            className="th-input flex-1 px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={() => void saveDisplayName()}
            className="th-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium"
          >
            {nameSaved ? <Check className="h-3.5 w-3.5" /> : null}
            {nameSaved ? 'Saved' : 'Save'}
          </button>
        </div>
      </section>

      {/* Theme & UI Customization Studio */}
      <section className="th-card space-y-5 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className="th-surface-alt flex h-9 w-9 items-center justify-center rounded-xl"
              style={{ color: 'var(--th-text)' }}
            >
              <Palette className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold" style={{ color: 'var(--th-text)' }}>
                Themes & UI Customization
              </h3>
              <p className="text-xs" style={{ color: 'var(--th-muted)' }}>
                Switch between Light, Dark, or your own custom colors
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetUi}
            title="Reset UI customization to defaults"
            className="th-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>

        {/* Minimal 3-Option Theme Picker: Light, Dark, Custom */}
        <div className="grid grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={(e) => selectThemeMode('light', e)}
            aria-pressed={activeThemeMode === 'light'}
            className="th-control th-press flex flex-col items-start border p-3 text-left outline-none"
            style={{
              backgroundColor: '#f9f5ef',
              borderColor: activeThemeMode === 'light' ? '#1c1917' : 'var(--th-border)',
              boxShadow: activeThemeMode === 'light' ? '0 0 0 1.5px #1c1917' : undefined,
            }}
          >
            <div className="mb-2 flex h-7 w-7 items-center justify-center rounded-lg bg-white text-[#1c1917] shadow-2xs">
              <Sun className="h-4 w-4 stroke-[2]" />
            </div>
            <span className="text-xs font-semibold text-[#1c1917]">Light</span>
            <span className="text-[10px] text-[#78716c]">Warm & bright</span>
          </button>

          <button
            type="button"
            onClick={(e) => selectThemeMode('dark', e)}
            aria-pressed={activeThemeMode === 'dark'}
            className="th-control th-press flex flex-col items-start border p-3 text-left outline-none"
            style={{
              backgroundColor: '#0b0b0d',
              borderColor: activeThemeMode === 'dark' ? '#f4f4f5' : 'var(--th-border)',
              boxShadow: activeThemeMode === 'dark' ? '0 0 0 1.5px #f4f4f5' : undefined,
            }}
          >
            <div className="mb-2 flex h-7 w-7 items-center justify-center rounded-lg bg-[#1c1c21] text-[#f4f4f5]">
              <Moon className="h-4 w-4 stroke-[2]" />
            </div>
            <span className="text-xs font-semibold text-[#f4f4f5]">Dark</span>
            <span className="text-[10px] text-[#a1a1aa]">Matte dark</span>
          </button>

          <button
            type="button"
            onClick={(e) => selectThemeMode('custom', e)}
            aria-pressed={activeThemeMode === 'custom'}
            className="th-control th-press flex flex-col items-start border border-dashed p-3 text-left outline-none"
            style={{
              backgroundColor:
                activeThemeMode === 'custom' ? ui.customColors.bg : 'var(--th-surface-alt)',
              borderColor:
                activeThemeMode === 'custom' ? ui.customColors.accent : 'var(--th-border-strong)',
              boxShadow:
                activeThemeMode === 'custom' ? `0 0 0 1.5px ${ui.customColors.accent}` : undefined,
            }}
          >
            <div
              className="mb-2 flex h-7 w-7 items-center justify-center rounded-lg"
              style={{
                backgroundColor:
                  activeThemeMode === 'custom' ? ui.customColors.surface : 'var(--th-surface)',
                color: activeThemeMode === 'custom' ? ui.customColors.text : 'var(--th-text)',
              }}
            >
              <Sliders className="h-4 w-4 stroke-[2]" />
            </div>
            <span
              className="text-xs font-semibold"
              style={{
                color: activeThemeMode === 'custom' ? ui.customColors.text : 'var(--th-text)',
              }}
            >
              Custom
            </span>
            <span
              className="text-[10px] opacity-75"
              style={{
                color: activeThemeMode === 'custom' ? ui.customColors.text : 'var(--th-muted)',
              }}
            >
              Own colors
            </span>
          </button>
        </div>

        {/* Custom Color Pickers (smooth animated accordion when Custom is active) */}
        <div
          className="th-week-row"
          data-open={activeThemeMode === 'custom'}
          aria-hidden={activeThemeMode !== 'custom'}
        >
          <div className="th-week-row-inner">
            <div
              className="th-surface-alt grid grid-cols-2 gap-3 rounded-2xl border p-3.5 sm:grid-cols-4"
              style={{ borderColor: 'var(--th-border)' }}
            >
              {(
                [
                  ['bg', 'Background'],
                  ['surface', 'Cards'],
                  ['text', 'Text'],
                  ['accent', 'Accent'],
                ] as Array<[keyof CustomThemeColors, string]>
              ).map(([key, label]) => (
                <label key={key} className="flex flex-col gap-1.5 text-xs font-medium">
                  <span style={{ color: 'var(--th-muted)' }}>{label}</span>
                  <div
                    className="th-control flex items-center gap-2 border px-2 py-1.5"
                    style={{
                      backgroundColor: 'var(--th-surface)',
                      borderColor: 'var(--th-border)',
                    }}
                  >
                    <input
                      type="color"
                      tabIndex={activeThemeMode === 'custom' ? 0 : -1}
                      value={ui.customColors[key]}
                      onChange={(e) => updateCustomColor(key, e.target.value)}
                      className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                    <span
                      className="font-mono-nums text-[11px] uppercase"
                      style={{ color: 'var(--th-text)' }}
                    >
                      {ui.customColors[key]}
                    </span>
                  </div>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Emoji Style + Corner Roundness controls */}
        <div
          className="grid gap-4 border-t pt-4 sm:grid-cols-2"
          style={{ borderColor: 'var(--th-border)' }}
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold" style={{ color: 'var(--th-text)' }}>
                Icon Badge Style
              </p>
              <p className="text-[11px]" style={{ color: 'var(--th-muted)' }}>
                Colored badges or minimalist monochrome
              </p>
            </div>
            <div
              className="th-surface-alt inline-flex rounded-xl border p-1 text-xs font-medium"
              style={{ borderColor: 'var(--th-border)' }}
            >
              {(
                [
                  { id: 'color', label: 'Color' },
                  { id: 'grayscale', label: 'Grayscale' },
                ] as Array<{ id: EmojiStyle; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateUi({ emojiStyle: opt.id })}
                  className="rounded-lg px-2.5 py-1 transition"
                  style={
                    ui.emojiStyle === opt.id
                      ? { backgroundColor: 'var(--th-accent)', color: 'var(--th-accent-fg)' }
                      : { color: 'var(--th-muted)' }
                  }
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold" style={{ color: 'var(--th-text)' }}>
                Corner Style
              </p>
              <p className="text-[11px]" style={{ color: 'var(--th-muted)' }}>
                Card & button roundness
              </p>
            </div>
            <div
              className="th-surface-alt inline-flex rounded-xl border p-1 text-xs font-medium"
              style={{ borderColor: 'var(--th-border)' }}
            >
              {(['sharp', 'soft', 'round'] as CornerRadius[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => updateUi({ radius: r })}
                  className="th-press rounded-lg px-2.5 py-1 capitalize"
                  style={
                    ui.radius === r
                      ? { backgroundColor: 'var(--th-accent)', color: 'var(--th-accent-fg)' }
                      : { color: 'var(--th-muted)' }
                  }
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Moving Accent Aurora Gradient toggle */}
        <div
          className="flex items-center justify-between gap-3 border-t pt-4"
          style={{ borderColor: 'var(--th-border)' }}
        >
          <div>
            <p className="text-xs font-semibold" style={{ color: 'var(--th-text)' }}>
              Ambient Gradient Aura
            </p>
            <p className="text-[11px]" style={{ color: 'var(--th-muted)' }}>
              Soft moving color wash in the background matching your accent
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={ui.ambientGradient}
            onClick={() => updateUi({ ambientGradient: !ui.ambientGradient })}
            className="th-press relative inline-flex h-6 w-11 shrink-0 items-center rounded-full"
            style={{
              backgroundColor: ui.ambientGradient ? 'var(--th-accent)' : 'var(--th-border-strong)',
            }}
          >
            <span
              className={`inline-block h-4.5 w-4.5 transform rounded-full transition-transform duration-200 ${
                ui.ambientGradient ? 'translate-x-5.5' : 'translate-x-1'
              }`}
              style={{
                backgroundColor: ui.ambientGradient ? 'var(--th-accent-fg)' : 'var(--th-surface)',
              }}
            />
          </button>
        </div>
      </section>

      {/* Reminders */}
      <section className="th-card p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className="th-surface-alt flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              style={{ color: 'var(--th-text)' }}
            >
              <Bell className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold" style={{ color: 'var(--th-text)' }}>
                Reminders
              </h3>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--th-muted)' }}>
                {activeRemindersCount} active habit{activeRemindersCount === 1 ? '' : 's'} with scheduled times ·
                Permission:{' '}
                <span className="font-medium" style={{ color: 'var(--th-text)' }}>
                  {perm}
                </span>
                {nextReminder && (
                  <>
                    {' · '}Next:{' '}
                    <span className="font-medium" style={{ color: 'var(--th-text)' }}>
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
            className="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition"
            style={{
              backgroundColor: prefs.notifications_enabled
                ? 'var(--th-accent)'
                : 'var(--th-border-strong)',
            }}
          >
            <span
              className={`inline-block h-4.5 w-4.5 transform rounded-full transition ${
                prefs.notifications_enabled ? 'translate-x-5.5' : 'translate-x-1'
              }`}
              style={{
                backgroundColor: prefs.notifications_enabled
                  ? 'var(--th-accent-fg)'
                  : 'var(--th-surface)',
              }}
            />
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleTestNotification()}
            className="th-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium"
          >
            <Bell className="h-3.5 w-3.5" />
            Test notification
          </button>

          <button
            type="button"
            disabled={activeRemindersCount === 0}
            onClick={() => downloadRemindersIcs(habits)}
            className="th-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium disabled:opacity-40"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            Export phone calendar alerts (.ics)
          </button>
        </div>

        {notifFeedback && (
          <div
            className={`mt-3 rounded-xl border px-3 py-2 text-xs leading-relaxed ${
              notifFeedback.tone === 'success'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
            }`}
          >
            {notifFeedback.text}
          </div>
        )}

        <p className="mt-3 text-[11px] leading-relaxed" style={{ color: 'var(--th-muted)' }}>
          Tip for phones: Add TrackHabit to your Home Screen for app-like access. Browser reminders fire while
          the app is open; use <strong>Export phone calendar alerts (.ics)</strong> to add native recurring
          phone alerts that ring even when your browser is closed.
        </p>
      </section>

      {/* Data Export */}
      <section className="th-card p-4 sm:p-5">
        <div className="mb-3 flex items-center gap-2.5">
          <Database className="h-4.5 w-4.5" style={{ color: 'var(--th-muted)' }} />
          <div>
            <h3 className="text-sm font-semibold" style={{ color: 'var(--th-text)' }}>
              Portable Data Export
            </h3>
            <p className="text-xs" style={{ color: 'var(--th-muted)' }}>
              Download your neatly structured logs anytime for spreadsheets, Python, or backups
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExport('csv')}
            className="th-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            {exporting ? 'Preparing...' : `Export CSV (${entries.length}${hasFullHistory ? '' : '+'} rows)`}
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExport('json')}
            className="th-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export Full JSON
          </button>
        </div>
      </section>

      {/* AI Agent Integration (clean collapsible dropdown) */}
      <section className="th-card p-4 sm:p-5">
        <button
          type="button"
          onClick={() => setAiAgentOpen((v) => !v)}
          aria-expanded={aiAgentOpen}
          className="flex w-full items-center justify-between gap-3 text-left outline-none"
        >
          <div className="flex items-center gap-3">
            <div
              className="th-surface-alt flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{ color: 'var(--th-text)' }}
            >
              <Bot className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold" style={{ color: 'var(--th-text)' }}>
                AI Agent Access
              </h3>
              <p className="text-xs" style={{ color: 'var(--th-muted)' }}>
                Connect via Supabase MCP or REST API
              </p>
            </div>
          </div>

          <span
            className="th-btn-secondary inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium"
            style={{ color: 'var(--th-muted)' }}
          >
            {aiAgentOpen ? 'Hide' : 'Details'}
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-300 ${
                aiAgentOpen ? 'rotate-180' : ''
              }`}
            />
          </span>
        </button>

        <div className="th-week-row" data-open={aiAgentOpen} aria-hidden={!aiAgentOpen}>
          <div className="th-week-row-inner">
            <div
              className="mt-4 space-y-3 border-t pt-4 text-xs"
              style={{ borderColor: 'var(--th-border)' }}
            >
              <div
                className="th-surface-alt font-mono-nums space-y-1 rounded-xl px-3 py-2.5 text-[11px]"
                style={{ color: 'var(--th-text)' }}
              >
                <div className="truncate">
                  <span style={{ color: 'var(--th-muted)' }}>Endpoint: </span>
                  {SUPABASE_URL}
                </div>
                <div>
                  <span style={{ color: 'var(--th-muted)' }}>Tables: </span>
                  public.habits · public.habit_entries · public.habit_log_view
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span
                    className="text-[11px] font-medium"
                    style={{ color: 'var(--th-muted)' }}
                  >
                    Sample SQL query
                  </span>
                  <button
                    type="button"
                    tabIndex={aiAgentOpen ? 0 : -1}
                    onClick={copySql}
                    className="th-btn-secondary inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium"
                  >
                    {copiedSql ? (
                      <Check className="h-3 w-3 text-emerald-500" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    {copiedSql ? 'Copied' : 'Copy SQL'}
                  </button>
                </div>
                <pre className="font-mono-nums overflow-x-auto rounded-xl bg-zinc-950 p-3 text-[11px] leading-relaxed text-zinc-200">
                  {sampleSql}
                </pre>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Privacy, Terms & Danger Zone */}
      <section className="th-card space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4.5 w-4.5 text-emerald-500" />
            <div>
              <h3 className="text-sm font-semibold" style={{ color: 'var(--th-text)' }}>
                Privacy & Terms
              </h3>
              <p className="text-xs" style={{ color: 'var(--th-muted)' }}>
                No ads, no trackers, strict row-level data isolation
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="th-btn-secondary px-3 py-1.5 text-xs font-medium"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('terms')}
              className="th-btn-secondary px-3 py-1.5 text-xs font-medium"
            >
              Terms
            </button>
          </div>
        </div>

        <div className="border-t pt-4" style={{ borderColor: 'var(--th-border)' }}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-4.5 w-4.5 text-rose-500" />
              <div>
                <h4 className="text-sm font-semibold text-rose-600 dark:text-rose-400">
                  {userEmail ? 'Delete Account & All Data' : 'Erase Local Device Data'}
                </h4>
                <p className="text-xs" style={{ color: 'var(--th-muted)' }}>
                  {userEmail
                    ? 'Permanently removes your Supabase account, habits, logs, and settings.'
                    : 'Clears all habits, entries, and preferences stored in this browser.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowDeletePanel((v) => !v)
                setDeleteConfirmText('')
                setDeleteError(null)
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {userEmail ? 'Delete account' : 'Erase local data'}
            </button>
          </div>

          {showDeletePanel && (
            <div className="mt-3 space-y-2.5 rounded-xl border border-rose-500/30 bg-rose-500/5 p-3.5">
              <p className="text-xs leading-relaxed" style={{ color: 'var(--th-text)' }}>
                This action cannot be undone. Type{' '}
                <strong className="font-mono-nums text-rose-600 dark:text-rose-400">DELETE</strong>{' '}
                below to permanently erase everything.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="Type DELETE"
                  className="th-input font-mono-nums w-40 px-3 py-1.5 text-xs uppercase"
                />
                <button
                  type="button"
                  disabled={
                    deletingAccount || deleteConfirmText.trim().toUpperCase() !== 'DELETE'
                  }
                  onClick={() => void handleConfirmDeleteAccount()}
                  className="rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-rose-700 disabled:opacity-40"
                >
                  {deletingAccount ? 'Deleting...' : 'Confirm permanent delete'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowDeletePanel(false)
                    setDeleteConfirmText('')
                  }}
                  className="rounded-xl px-2.5 py-1.5 text-xs"
                  style={{ color: 'var(--th-muted)' }}
                >
                  Cancel
                </button>
              </div>
              {deleteError && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{deleteError}</p>
              )}
            </div>
          )}
        </div>
      </section>

      {legalModal && <LegalModal initialTab={legalModal} onClose={() => setLegalModal(null)} />}
    </div>
  )
}
