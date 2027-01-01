import { useCallback, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import {
  BarChart3,
  Bell,
  CalendarCheck2,
  Check,
  Cloud,
  CloudOff,
  ListTodo,
  Plus,
  Settings,
  X,
} from 'lucide-react'
import { AuthGate } from './components/AuthGate'
import { GraphsView } from './components/GraphsView'
import { HabitFormModal } from './components/HabitFormModal'
import { HabitsManageView } from './components/HabitsManageView'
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
  deleteCloudEntry,
  deleteCloudHabit,
  fetchCloudData,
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
import type {
  ActiveTab,
  Habit,
  HabitEntry,
  HabitEntryInput,
  HabitInput,
  UserPreferences,
} from './types/habit'

const LOCAL_MODE_KEY = 'trackhabit.useLocalMode.v1'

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
  }, [tab])
  const [selectedDate, setSelectedDate] = useState<string>(getTodayKey)
  const [habits, setHabits] = useState<Habit[]>([])
  const [entries, setEntries] = useState<HabitEntry[]>([])
  const [prefs, setPrefs] = useState<UserPreferences>({
    notifications_enabled: false,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    theme: 'system',
  })
  const [loadingData, setLoadingData] = useState(true)
  const [syncError, setSyncError] = useState<string | null>(null)
  const [localMigrationAvailable, setLocalMigrationAvailable] = useState(false)

  const [habitModalOpen, setHabitModalOpen] = useState(false)
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null)
  const [activeAlerts, setActiveAlerts] = useState<ReminderAlert[]>([])
  const [dismissedReminderNudge, setDismissedReminderNudge] = useState(false)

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
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      if (nextSession) {
        setShowAuthModal(false)
      }
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  // Apply theme class to document root
  useEffect(() => {
    const root = document.documentElement
    const media = window.matchMedia('(prefers-color-scheme: dark)')

    const applyTheme = () => {
      const dark =
        prefs.theme === 'dark' || (prefs.theme === 'system' && media.matches)
      root.classList.toggle('dark', dark)
    }

    applyTheme()
    media.addEventListener('change', applyTheme)
    return () => media.removeEventListener('change', applyTheme)
  }, [prefs.theme])

  // Load data when auth state or mode changes
  const refreshData = useCallback(async () => {
    setSyncError(null)
    if (isCloud) {
      setLoadingData(true)
      try {
        const data = await fetchCloudData()
        setHabits(data.habits)
        setEntries(data.entries)
        setPrefs(data.prefs)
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
      setLoadingData(false)
    } else {
      setLoadingData(false)
    }
  }, [isCloud, useLocalMode])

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
    const next = { ...prefs, ...patch }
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

  if (!authReady) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-900 dark:border-zinc-700 dark:border-t-zinc-100" />
      </div>
    )
  }

  if (!isCloud && !useLocalMode) {
    return <AuthGate onContinueLocal={handleContinueLocal} />
  }

  const navItems: Array<{ id: ActiveTab; label: string; icon: typeof CalendarCheck2 }> = [
    { id: 'today', label: 'Today', icon: CalendarCheck2 },
    { id: 'graphs', label: 'Graphs', icon: BarChart3 },
    { id: 'habits', label: 'Habits', icon: ListTodo },
    { id: 'settings', label: 'Settings', icon: Settings },
  ]

  return (
    <div className="min-h-dvh pb-24 sm:pb-12">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-[#fafafa]/85 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#0b0b0d]/85">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950">
              <Check className="h-4 w-4 stroke-[2.75]" />
            </div>
            <span className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              TrackHabit
            </span>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-1 rounded-xl border border-zinc-200/80 bg-white p-1 sm:flex dark:border-zinc-800 dark:bg-zinc-900">
            {navItems.map((item) => {
              const Icon = item.icon
              const active = tab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                      : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              )
            })}
          </nav>

          {/* Right controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => (isCloud ? setTab('settings') : setShowAuthModal(true))}
              title={isCloud ? 'Synced to Supabase Cloud' : 'Local mode — click to sign in'}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-medium transition ${
                isCloud
                  ? 'border-emerald-200 bg-emerald-50/70 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300'
              }`}
            >
              {isCloud ? <Cloud className="h-3.5 w-3.5" /> : <CloudOff className="h-3.5 w-3.5" />}
              <span className="hidden xs:inline">{isCloud ? 'Synced' : 'Local'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingHabit(null)
                setHabitModalOpen(true)
              }}
              aria-label="Add habit"
              className="inline-flex items-center gap-1 rounded-xl bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Add</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-3xl px-4 pt-5 sm:px-6">
        {/* In-app Reminder Alerts */}
        {activeAlerts.length > 0 && (
          <div className="mb-4 space-y-2">
            {activeAlerts.map((alert) => (
              <div
                key={alert.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-900 bg-zinc-900 px-4 py-3 text-white shadow-sm dark:border-zinc-700 dark:bg-zinc-800"
              >
                <div className="flex items-center gap-2.5">
                  <Bell className="h-4 w-4 shrink-0 text-emerald-400" />
                  <div>
                    <p className="text-xs font-semibold">
                      {alert.habitName} · <span className="font-mono-nums font-normal opacity-80">{alert.time}</span>
                    </p>
                    <p className="text-[11px] text-zinc-300">{alert.message}</p>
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
                    className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-900"
                  >
                    Log
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveAlerts((prev) => prev.filter((a) => a.id !== alert.id))
                    }
                    className="rounded-lg p-1 text-zinc-400 hover:text-white"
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
            <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-zinc-200/90 bg-white px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/80">
              <div className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300">
                <Bell className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                <span>You have scheduled habit reminders. Turn on notifications?</span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={async () => {
                    await requestNotificationPermission()
                    await handleUpdatePrefs({ notifications_enabled: true })
                  }}
                  className="rounded-lg bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
                >
                  Enable
                </button>
                <button
                  type="button"
                  onClick={() => setDismissedReminderNudge(true)}
                  aria-label="Dismiss"
                  className="rounded-lg p-1 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

        {syncError && (
          <div className="mb-4 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
            <span>{syncError}</span>
            <button type="button" onClick={() => setSyncError(null)}>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {loadingData ? (
          <div className="flex flex-col items-center justify-center py-20 text-xs text-zinc-400">
            <div className="mb-3 h-5 w-5 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-900 dark:border-zinc-700 dark:border-t-zinc-100" />
            Loading your habits...
          </div>
        ) : (
          <>
            {tab === 'today' && (
              <TodayView
                habits={habits}
                entries={entries}
                selectedDate={selectedDate}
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

            {tab === 'graphs' && <GraphsView habits={habits} entries={entries} />}

            {tab === 'habits' && (
              <HabitsManageView
                habits={habits}
                entries={entries}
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
                habits={habits}
                entries={entries}
                prefs={prefs}
                hasLocalToMigrate={localMigrationAvailable}
                onUpdatePrefs={handleUpdatePrefs}
                onOpenAuth={() => setShowAuthModal(true)}
                onSignOut={handleSignOut}
                onMigrateLocal={handleMigrateLocal}
                onTriggerAlert={(alert) =>
                  setActiveAlerts((prev) => [...prev, alert])
                }
              />
            )}
          </>
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200/80 bg-white/95 px-2 pt-2 backdrop-blur-md sm:hidden dark:border-zinc-800/80 dark:bg-zinc-950/95">
        <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
          {navItems.map((item) => {
            const Icon = item.icon
            const active = tab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium transition ${
                  active
                    ? 'text-zinc-900 dark:text-zinc-50'
                    : 'text-zinc-400 hover:text-zinc-700 dark:text-zinc-500'
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
                <span>{item.label}</span>
              </button>
            )
          })}
        </div>
      </nav>

      {/* Add/Edit Habit Modal */}
      {habitModalOpen && (
        <HabitFormModal
          initialHabit={editingHabit}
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
    </div>
  )
}

export default App
