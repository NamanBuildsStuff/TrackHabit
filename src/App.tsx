import { useCallback, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import {
  BarChart3,
  Bell,
  CalendarCheck2,
  ListTodo,
  Settings,
  X,
} from 'lucide-react'
import { AmbientBackground } from './components/AmbientBackground'
import { AuthGate } from './components/AuthGate'
import { BrandLogo } from './components/BrandLogo'
import { GraphsView } from './components/GraphsView'
import { HabitFormModal } from './components/HabitFormModal'
import { HabitsManageView } from './components/HabitsManageView'
import { LoadingSkeleton } from './components/LoadingSkeleton'
import { PasswordRecoveryModal } from './components/PasswordRecoveryModal'
import { SettingsView } from './components/SettingsView'
import { TodayView } from './components/TodayView'
import { getTodayKey } from './lib/dates'
import {
  checkDueReminders,
  requestNotificationPermission,
  type ReminderAlert,
} from './lib/notifications'
import {
  clearLocalData,
  createCloudHabit,
  deleteCloudAccount,
  deleteCloudEntry,
  deleteCloudHabit,
  fetchAllCloudEntries,
  fetchCloudData,
  getDefaultPrefs,
  hasLocalDataToMigrate,
  loadLocalData,
  migrateLocalDataToCloud,
  saveCloudPrefs,
  saveLocalEntries,
  saveLocalHabits,
  saveLocalPrefs,
  updateCloudHabit,
  upsertCloudEntry,
} from './lib/storage'
import { supabase } from './lib/supabase'
import { applyThemeToDocument } from './lib/themes'
import type {
  ActiveTab,
  Habit,
  HabitEntry,
  HabitEntryInput,
  HabitInput,
  UserPreferences,
} from './types/habit'

const LOCAL_MODE_KEY = 'trackhabit.useLocalMode.v1'

function deriveFallbackName(session?: Session | null): string {
  const meta = session?.user?.user_metadata as Record<string, unknown> | undefined
  const fullName = typeof meta?.full_name === 'string' ? meta.full_name.trim() : ''
  const givenName = typeof meta?.given_name === 'string' ? meta.given_name.trim() : ''
  if (givenName) return givenName
  if (fullName) return fullName.split(' ')[0]

  const email = session?.user?.email
  if (!email) return 'Friend'
  const prefix = email.split('@')[0]?.replace(/[0-9._-]+/g, ' ').trim()
  if (!prefix) return 'Friend'
  const first = prefix.split(' ')[0]
  return first.charAt(0).toUpperCase() + first.slice(1)
}

export function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [useLocalMode, setUseLocalMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(LOCAL_MODE_KEY) === 'true'
    } catch {
      return false
    }
  })
  const [showAuthModal, setShowAuthModal] = useState(false)

  const [tab, setTab] = useState<ActiveTab>('today')

  useEffect(() => {
    window.scrollTo({ top: 0 })
    setHeaderSidesHidden(false)
  }, [tab])

  const [selectedDate, setSelectedDate] = useState<string>(getTodayKey)
  const [habits, setHabits] = useState<Habit[]>([])
  const [entries, setEntries] = useState<HabitEntry[]>([])
  const [prefs, setPrefs] = useState<UserPreferences>(getDefaultPrefs)
  const [loadingData, setLoadingData] = useState(true)
  const [hasFullHistory, setHasFullHistory] = useState(true)
  const [loadingFullHistory, setLoadingFullHistory] = useState(false)
  const [syncError, setSyncError] = useState<string | null>(null)
  const [localMigrationAvailable, setLocalMigrationAvailable] = useState(false)
  const [showRecoveryModal, setShowRecoveryModal] = useState(false)

  const [habitModalOpen, setHabitModalOpen] = useState(false)
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null)
  const [activeAlerts, setActiveAlerts] = useState<ReminderAlert[]>([])
  const [dismissedReminderNudge, setDismissedReminderNudge] = useState(false)
  const [headerSidesHidden, setHeaderSidesHidden] = useState(false)

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY || 0
      setHeaderSidesHidden((prev) => {
        if (!prev && y > 14) return true
        if (prev && y < 6) return false
        return prev
      })
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const isCloud = Boolean(session?.user)

  // Listen to Supabase auth state
  useEffect(() => {
    let mounted = true
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return
        setSession(data.session)
        setAuthReady(true)
      })
      .catch(() => {
        if (!mounted) return
        setAuthReady(true)
      })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession)
      if (event === 'PASSWORD_RECOVERY') {
        setShowRecoveryModal(true)
      }
      if (nextSession) {
        setShowAuthModal(false)
      }
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  // Apply custom theme & CSS tokens to document root
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')

    const syncTheme = () => {
      applyThemeToDocument(prefs.ui_config, media.matches)
    }

    syncTheme()
    media.addEventListener('change', syncTheme)
    return () => media.removeEventListener('change', syncTheme)
  }, [prefs.ui_config])

  // Load data when auth state or mode changes
  const refreshData = useCallback(async () => {
    setSyncError(null)
    if (isCloud) {
      setLoadingData(true)
      try {
        const data = await fetchCloudData()
        setHabits(data.habits)
        setEntries(data.entries)
        const fallbackName = deriveFallbackName(session)
        if (!data.prefs.display_name.trim() && fallbackName && fallbackName !== 'Friend') {
          const seededPrefs: UserPreferences = { ...data.prefs, display_name: fallbackName }
          setPrefs(seededPrefs)
          void saveCloudPrefs(seededPrefs).catch(() => {})
        } else {
          setPrefs(data.prefs)
        }
        setHasFullHistory(false)
        setLocalMigrationAvailable(hasLocalDataToMigrate())
      } catch (err) {
        setSyncError(err instanceof Error ? err.message : 'Failed to load cloud data.')
      } finally {
        setLoadingData(false)
      }
    } else if (useLocalMode) {
      const local = loadLocalData()
      setHabits(local.habits)
      setEntries(local.entries)
      setPrefs(local.prefs)
      setHasFullHistory(true)
      setLoadingData(false)
    } else {
      setLoadingData(false)
    }
  }, [isCloud, useLocalMode, session])

  useEffect(() => {
    if (!authReady) return
    void refreshData()
  }, [authReady, refreshData])

  // Scheduled reminder checker (runs every 15s + whenever tab regains focus)
  useEffect(() => {
    if (!prefs.notifications_enabled || habits.length === 0) return

    const runCheck = () => {
      checkDueReminders(habits, entries, prefs.notifications_enabled, (alert) => {
        setActiveAlerts((prev) =>
          prev.some((a) => a.id === alert.id) ? prev : [...prev, alert]
        )
      })
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible') runCheck()
    }

    runCheck()
    const timer = window.setInterval(runCheck, 15_000)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('focus', runCheck)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('focus', runCheck)
    }
  }, [habits, entries, prefs.notifications_enabled])

  function handleContinueLocal() {
    localStorage.setItem(LOCAL_MODE_KEY, 'true')
    setUseLocalMode(true)
  }

  async function handleSignOut() {
    await supabase.auth.signOut()
    setSession(null)
    localStorage.removeItem(LOCAL_MODE_KEY)
    setUseLocalMode(false)
  }

  async function handleSaveHabit(input: HabitInput) {
    setSyncError(null)
    if (editingHabit) {
      if (isCloud) {
        const updated = await updateCloudHabit(editingHabit.id, input)
        setHabits((prev) => prev.map((h) => (h.id === updated.id ? updated : h)))
      } else {
        const next = habits.map((h) =>
          h.id === editingHabit.id
            ? {
                ...h,
                ...input,
                description: input.description ?? null,
                emoji: input.emoji?.trim() || null,
                unit: input.entry_type === 'number' ? input.unit ?? null : null,
                target_value:
                  input.entry_type === 'number' ? input.target_value ?? null : null,
                target_direction: input.target_direction ?? 'at_least',
                updated_at: new Date().toISOString(),
              }
            : h
        )
        setHabits(next)
        saveLocalHabits(next)
      }
      setEditingHabit(null)
      if (input.reminder_times.length > 0 && !prefs.notifications_enabled) {
        void requestNotificationPermission().then((p) => {
          if (p === 'granted') void handleUpdatePrefs({ notifications_enabled: true })
        })
      }
      return
    }

    if (isCloud) {
      const created = await createCloudHabit(input, habits.length)
      setHabits((prev) => [...prev, created])
    } else {
      const now = new Date().toISOString()
      const nextId = habits.reduce((max, h) => Math.max(max, h.id), 0) + 1
      const created: Habit = {
        id: nextId,
        name: input.name,
        description: input.description ?? null,
        emoji: input.emoji?.trim() || null,
        entry_type: input.entry_type,
        unit: input.entry_type === 'number' ? input.unit ?? null : null,
        target_value: input.entry_type === 'number' ? input.target_value ?? null : null,
        target_direction: input.target_direction ?? 'at_least',
        reminder_times: input.reminder_times,
        schedule_days: input.schedule_days,
        color: input.color,
        sort_order: habits.length,
        is_archived: false,
        created_at: now,
        updated_at: now,
      }
      const next = [...habits, created]
      setHabits(next)
      saveLocalHabits(next)
    }

    if (input.reminder_times.length > 0 && !prefs.notifications_enabled) {
      void requestNotificationPermission().then((p) => {
        if (p === 'granted') void handleUpdatePrefs({ notifications_enabled: true })
      })
    }
  }

  async function handleArchiveToggle(habit: Habit) {
    setSyncError(null)
    const nextArchived = !habit.is_archived
    if (isCloud) {
      const updated = await updateCloudHabit(habit.id, { is_archived: nextArchived })
      setHabits((prev) => prev.map((h) => (h.id === updated.id ? updated : h)))
    } else {
      const next = habits.map((h) =>
        h.id === habit.id ? { ...h, is_archived: nextArchived } : h
      )
      setHabits(next)
      saveLocalHabits(next)
    }
  }

  async function handleDeleteHabit(habit: Habit) {
    setSyncError(null)
    if (isCloud) {
      await deleteCloudHabit(habit.id)
      setHabits((prev) => prev.filter((h) => h.id !== habit.id))
      setEntries((prev) => prev.filter((e) => e.habit_id !== habit.id))
    } else {
      const nextHabits = habits.filter((h) => h.id !== habit.id)
      const nextEntries = entries.filter((e) => e.habit_id !== habit.id)
      setHabits(nextHabits)
      setEntries(nextEntries)
      saveLocalHabits(nextHabits)
      saveLocalEntries(nextEntries)
    }
  }

  async function handleSaveEntry(input: HabitEntryInput) {
    // Only allow logging/updating entries for today (past days are read-only)
    if (input.entry_date !== getTodayKey()) return
    setSyncError(null)
    if (isCloud) {
      const saved = await upsertCloudEntry(input)
      setEntries((prev) => {
        const filtered = prev.filter(
          (e) => !(e.habit_id === saved.habit_id && e.entry_date === saved.entry_date)
        )
        return [saved, ...filtered]
      })
    } else {
      const now = new Date().toISOString()
      const existing = entries.find(
        (e) => e.habit_id === input.habit_id && e.entry_date === input.entry_date
      )
      const nextEntry: HabitEntry = {
        id: existing?.id ?? entries.reduce((max, e) => Math.max(max, e.id), 0) + 1,
        habit_id: input.habit_id,
        entry_date: input.entry_date,
        completed: input.completed,
        numeric_value: input.numeric_value ?? null,
        text_value: input.text_value ?? null,
        logged_at: now,
        updated_at: now,
      }
      const nextEntries = [
        nextEntry,
        ...entries.filter(
          (e) => !(e.habit_id === input.habit_id && e.entry_date === input.entry_date)
        ),
      ]
      setEntries(nextEntries)
      saveLocalEntries(nextEntries)
    }
  }

  async function handleClearEntry(habitId: number, entryDate: string) {
    // Only allow modifying entries for today (past days are read-only)
    if (entryDate !== getTodayKey()) return
    setSyncError(null)
    if (isCloud) {
      await deleteCloudEntry(habitId, entryDate)
      setEntries((prev) =>
        prev.filter((e) => !(e.habit_id === habitId && e.entry_date === entryDate))
      )
    } else {
      const nextEntries = entries.filter(
        (e) => !(e.habit_id === habitId && e.entry_date === entryDate)
      )
      setEntries(nextEntries)
      saveLocalEntries(nextEntries)
    }
  }

  async function handleUpdatePrefs(patch: Partial<UserPreferences>) {
    const next: UserPreferences = {
      ...prefs,
      ...patch,
      ui_config: patch.ui_config ?? prefs.ui_config,
    }
    setPrefs(next)
    if (isCloud) {
      try {
        await saveCloudPrefs(next)
      } catch {
        // Keep optimistic UI state
      }
    } else {
      saveLocalPrefs(next)
    }
  }

  async function handleMigrateLocal() {
    await migrateLocalDataToCloud()
    clearLocalData()
    setLocalMigrationAvailable(false)
    await refreshData()
  }

  async function handleLoadAllHistory(): Promise<HabitEntry[]> {
    if (!isCloud || hasFullHistory) return entries
    setLoadingFullHistory(true)
    try {
      const all = await fetchAllCloudEntries()
      setEntries(all)
      setHasFullHistory(true)
      return all
    } finally {
      setLoadingFullHistory(false)
    }
  }

  async function handleDeleteAccount() {
    if (isCloud) {
      await deleteCloudAccount()
      await supabase.auth.signOut().catch(() => {})
      setSession(null)
    }
    clearLocalData()
    localStorage.removeItem(LOCAL_MODE_KEY)
    localStorage.removeItem('trackhabit.local.prefs.v1')
    setUseLocalMode(false)
    setHabits([])
    setEntries([])
    setPrefs(getDefaultPrefs())
    setTab('today')
  }

  if (!authReady) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <div
          className="h-5 w-5 animate-spin rounded-full border-2 border-t-transparent"
          style={{ borderColor: 'var(--th-accent)', borderTopColor: 'transparent' }}
        />
      </div>
    )
  }

  if (!isCloud && !useLocalMode) {
    return (
      <div className="relative min-h-dvh">
        <AmbientBackground enabled={prefs.ui_config.ambientGradient} />
        <div className="relative z-10">
          <AuthGate onContinueLocal={handleContinueLocal} />
        </div>
      </div>
    )
  }

  const navItems: Array<{ id: Exclude<ActiveTab, 'settings'>; label: string; icon: typeof CalendarCheck2 }> = [
    { id: 'today', label: 'Today', icon: CalendarCheck2 },
    { id: 'graphs', label: 'Activity', icon: BarChart3 },
    { id: 'habits', label: 'Habits', icon: ListTodo },
  ]

  const effectiveDisplayName =
    prefs.display_name.trim() || deriveFallbackName(session)

  const activeNavIndex = navItems.findIndex((i) => i.id === tab)

  return (
    <div className="relative min-h-dvh pb-28 sm:pb-12">
      <AmbientBackground enabled={prefs.ui_config.ambientGradient} />

      {/* Transparent Floating Top Bar: logo & settings trigger a complete fade once scrolling starts */}
      <header className="sticky top-0 z-30 pointer-events-none pt-3 pb-1 sm:pt-4">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Top-left floating BrandLogo */}
          <div
            aria-hidden={headerSidesHidden}
            className={`th-header-fade ${
              headerSidesHidden ? 'pointer-events-none' : 'pointer-events-auto'
            }`}
            style={{
              opacity: headerSidesHidden ? 0 : 1,
              transform: headerSidesHidden ? 'translate3d(0, -10px, 0)' : 'translate3d(0, 0, 0)',
            }}
          >
            <button
              type="button"
              onClick={() => setTab('today')}
              tabIndex={headerSidesHidden ? -1 : 0}
              className="th-press focus:outline-none"
              aria-label="Go to Today"
            >
              <BrandLogo />
            </button>
          </div>

          {/* Desktop Center Floating Pill Navigation Island */}
          <nav
            aria-label="Primary navigation"
            className="th-floating-island pointer-events-auto hidden items-center rounded-full p-1 sm:flex"
          >
            <div className="relative grid grid-cols-3">
              {activeNavIndex >= 0 && (
                <span
                  aria-hidden="true"
                  className="th-island-active-pill pointer-events-none absolute inset-y-0 left-0 w-1/3 rounded-full"
                  style={{
                    transform: `translateX(${activeNavIndex * 100}%)`,
                  }}
                />
              )}
              {navItems.map((item) => {
                const Icon = item.icon
                const active = tab === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className="th-press relative z-10 inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium"
                    style={{ color: active ? 'var(--th-text)' : 'var(--th-muted)' }}
                  >
                    <Icon className={`h-3.5 w-3.5 ${active ? 'stroke-[2.25]' : 'stroke-[1.85]'}`} />
                    {item.label}
                  </button>
                )
              })}
            </div>
          </nav>

          {/* Top-right rounded Settings cog island */}
          <div
            aria-hidden={headerSidesHidden}
            className={`th-header-fade shrink-0 ${
              headerSidesHidden ? 'pointer-events-none' : 'pointer-events-auto'
            }`}
            style={{
              opacity: headerSidesHidden ? 0 : 1,
              transform: headerSidesHidden ? 'translate3d(0, -10px, 0)' : 'translate3d(0, 0, 0)',
            }}
          >
            <button
              type="button"
              onClick={() => setTab(tab === 'settings' ? 'today' : 'settings')}
              tabIndex={headerSidesHidden ? -1 : 0}
              aria-label="Settings"
              title="Settings & cloud sync"
              className="th-floating-island th-press relative flex h-10 w-10 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-zinc-400"
              style={
                tab === 'settings'
                  ? {
                      backgroundColor: 'var(--th-accent)',
                      color: 'var(--th-accent-fg)',
                      borderColor: 'var(--th-accent)',
                    }
                  : { color: 'var(--th-text)' }
              }
            >
              <Settings
                className={`h-4.5 w-4.5 transition-transform duration-300 ${
                  tab === 'settings' ? 'rotate-45 stroke-[2.2]' : 'stroke-[1.85]'
                }`}
              />
              {isCloud && tab !== 'settings' && (
                <span
                  title="Synced to Supabase Cloud"
                  className="absolute top-2 right-2 h-1.5 w-1.5 rounded-full bg-emerald-500"
                  style={{ boxShadow: '0 0 0 1.5px var(--th-surface)' }}
                />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto max-w-3xl px-4 pt-5 sm:px-6">
        {/* In-app Reminder Alerts */}
        {activeAlerts.length > 0 && (
          <div className="mb-4 space-y-2">
            {activeAlerts.map((alert) => (
              <div
                key={alert.id}
                className="flex items-center justify-between gap-3 rounded-2xl px-4 py-3 shadow-sm"
                style={{
                  backgroundColor: 'var(--th-accent)',
                  color: 'var(--th-accent-fg)',
                }}
              >
                <div className="flex items-center gap-2.5">
                  <Bell className="h-4 w-4 shrink-0 text-emerald-400" />
                  <div>
                    <p className="text-xs font-semibold">
                      {alert.habitName} ·{' '}
                      <span className="font-mono-nums font-normal opacity-80">{alert.time}</span>
                    </p>
                    <p className="text-[11px] opacity-85">{alert.message}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setTab('today')
                      setSelectedDate(getTodayKey())
                      setActiveAlerts((prev) => prev.filter((a) => a.id !== alert.id))
                    }}
                    className="rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                    style={{
                      backgroundColor: 'var(--th-accent-fg)',
                      color: 'var(--th-accent)',
                    }}
                  >
                    Log
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveAlerts((prev) => prev.filter((a) => a.id !== alert.id))
                    }
                    className="rounded-lg p-1 opacity-70 hover:opacity-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Subtle one-tap nudge when habits have reminder times but reminders are off */}
        {!prefs.notifications_enabled &&
          !dismissedReminderNudge &&
          tab === 'today' &&
          habits.some((h) => !h.is_archived && h.reminder_times.length > 0) && (
            <div className="th-card mb-4 flex items-center justify-between gap-3 px-4 py-2.5">
              <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--th-muted)' }}>
                <Bell className="h-3.5 w-3.5 shrink-0" />
                <span>You have scheduled habit reminders. Turn on notifications?</span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={async () => {
                    await requestNotificationPermission()
                    await handleUpdatePrefs({ notifications_enabled: true })
                  }}
                  className="th-btn-primary px-2.5 py-1 text-[11px] font-medium"
                >
                  Enable
                </button>
                <button
                  type="button"
                  onClick={() => setDismissedReminderNudge(true)}
                  aria-label="Dismiss"
                  className="rounded-lg p-1 opacity-60 hover:opacity-100"
                  style={{ color: 'var(--th-muted)' }}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

        {syncError && (
          <div className="mb-4 flex items-center justify-between rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-600 dark:text-rose-300">
            <span>{syncError}</span>
            <button type="button" onClick={() => setSyncError(null)}>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {loadingData ? (
          <LoadingSkeleton />
        ) : (
          <div key={tab} className="th-page-enter">
            {tab === 'today' && (
              <TodayView
                habits={habits}
                entries={entries}
                selectedDate={selectedDate}
                displayName={effectiveDisplayName}
                emojiStyle={prefs.ui_config.emojiStyle}
                onSelectDate={setSelectedDate}
                onSaveEntry={handleSaveEntry}
                onClearEntry={handleClearEntry}
                onAddHabit={() => {
                  setEditingHabit(null)
                  setHabitModalOpen(true)
                }}
                onEditHabit={(habit) => {
                  setEditingHabit(habit)
                  setHabitModalOpen(true)
                }}
              />
            )}

            {tab === 'graphs' && (
              <GraphsView
                habits={habits}
                entries={entries}
                emojiStyle={prefs.ui_config.emojiStyle}
                hasFullHistory={hasFullHistory}
                loadingFullHistory={loadingFullHistory}
                onLoadAllHistory={handleLoadAllHistory}
              />
            )}

            {tab === 'habits' && (
              <HabitsManageView
                habits={habits}
                entries={entries}
                emojiStyle={prefs.ui_config.emojiStyle}
                onAdd={() => {
                  setEditingHabit(null)
                  setHabitModalOpen(true)
                }}
                onEdit={(habit) => {
                  setEditingHabit(habit)
                  setHabitModalOpen(true)
                }}
                onArchiveToggle={handleArchiveToggle}
                onDelete={handleDeleteHabit}
              />
            )}

            {tab === 'settings' && (
              <SettingsView
                userEmail={session?.user?.email ?? null}
                defaultDisplayName={effectiveDisplayName}
                habits={habits}
                entries={entries}
                prefs={prefs}
                hasLocalToMigrate={localMigrationAvailable}
                hasFullHistory={hasFullHistory}
                onUpdatePrefs={handleUpdatePrefs}
                onOpenAuth={() => setShowAuthModal(true)}
                onSignOut={handleSignOut}
                onMigrateLocal={handleMigrateLocal}
                onLoadAllHistory={handleLoadAllHistory}
                onDeleteAccount={handleDeleteAccount}
                onTriggerAlert={(alert) =>
                  setActiveAlerts((prev) => [...prev, alert])
                }
              />
            )}
          </div>
        )}
      </main>

      {/* Mobile Floating Pill Island Navigation (slim, refined 3-tab island) */}
      <div className="pb-safe pointer-events-none fixed inset-x-0 bottom-2 z-30 px-4 sm:hidden">
        <nav
          aria-label="Primary navigation"
          className="th-floating-island pointer-events-auto relative mx-auto max-w-[280px] rounded-full p-1"
        >
          <div className="relative grid grid-cols-3">
            {/* Smoothly gliding rounded active pill */}
            {activeNavIndex >= 0 && (
              <span
                aria-hidden="true"
                className="th-island-active-pill pointer-events-none absolute inset-y-0 left-0 w-1/3 rounded-full"
                style={{
                  transform: `translateX(${activeNavIndex * 100}%)`,
                }}
              />
            )}

            {navItems.map((item) => {
              const Icon = item.icon
              const active = tab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className="th-press relative z-10 flex flex-col items-center justify-center gap-0.5 rounded-full py-1.5 text-[11px] font-medium"
                  style={{
                    color: active ? 'var(--th-text)' : 'var(--th-muted)',
                  }}
                >
                  <Icon className={`h-4.5 w-4.5 transition-transform duration-200 ${active ? 'scale-105 stroke-[2.15]' : 'stroke-[1.7]'}`} />
                  <span className="leading-none">{item.label}</span>
                </button>
              )
            })}
          </div>
        </nav>
      </div>

      {/* Add/Edit Habit Modal */}
      {habitModalOpen && (
        <HabitFormModal
          initialHabit={editingHabit}
          emojiStyle={prefs.ui_config.emojiStyle}
          onChangeEmojiStyle={(emojiStyle) =>
            void handleUpdatePrefs({
              ui_config: { ...prefs.ui_config, emojiStyle },
            })
          }
          onSave={handleSaveHabit}
          onClose={() => {
            setHabitModalOpen(false)
            setEditingHabit(null)
          }}
        />
      )}

      {/* Auth Modal when upgrading from Local Mode */}
      {showAuthModal && (
        <AuthGate
          isModal
          onContinueLocal={() => setShowAuthModal(false)}
          onClose={() => setShowAuthModal(false)}
        />
      )}

      {/* Password Recovery Modal after clicking reset email link */}
      {showRecoveryModal && (
        <PasswordRecoveryModal
          onComplete={() => setShowRecoveryModal(false)}
          onClose={() => setShowRecoveryModal(false)}
        />
      )}
    </div>
  )
}

export default App
