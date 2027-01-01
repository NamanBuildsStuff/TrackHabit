import { useEffect, useMemo, useState } from 'react'
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Hash,
  Pencil,
  Plus,
  Type,
} from 'lucide-react'
import {
  addDays,
  calculateStreak,
  formatFullDate,
  formatReadableDate,
  formatTime12h,
  getTodayKey,
  getWeekStrip,
  isEntryCompleted,
  isEntryLogged,
  isHabitScheduledForDate,
  parseDateKey,
} from '../lib/dates'
import type { Habit, HabitEntry, HabitEntryInput } from '../types/habit'

interface TodayViewProps {
  habits: Habit[]
  entries: HabitEntry[]
  selectedDate: string
  onSelectDate: (dateKey: string) => void
  onSaveEntry: (input: HabitEntryInput) => Promise<void> | void
  onClearEntry: (habitId: number, entryDate: string) => Promise<void> | void
  onAddHabit: () => void
  onEditHabit: (habit: Habit) => void
}

export function TodayView({
  habits,
  entries,
  selectedDate,
  onSelectDate,
  onSaveEntry,
  onClearEntry,
  onAddHabit,
  onEditHabit,
}: TodayViewProps) {
  const today = getTodayKey()
  const weekDays = useMemo(() => getWeekStrip(selectedDate), [selectedDate])

  const scheduledHabits = useMemo(() => {
    return habits
      .filter((h) => isHabitScheduledForDate(h, selectedDate))
      .sort((a, b) => {
        const aTime = a.reminder_times[0] || '99:99'
        const bTime = b.reminder_times[0] || '99:99'
        if (aTime !== bTime) return aTime.localeCompare(bTime)
        return a.sort_order - b.sort_order || a.id - b.id
      })
  }, [habits, selectedDate])

  const entryByHabit = useMemo(() => {
    const map = new Map<number, HabitEntry>()
    for (const e of entries) {
      if (e.entry_date === selectedDate) {
        map.set(e.habit_id, e)
      }
    }
    return map
  }, [entries, selectedDate])

  const completedCount = useMemo(() => {
    return scheduledHabits.filter((h) => isEntryLogged(h, entryByHabit.get(h.id))).length
  }, [scheduledHabits, entryByHabit])

  const progressPct =
    scheduledHabits.length > 0 ? Math.round((completedCount / scheduledHabits.length) * 100) : 0

  return (
    <div className="space-y-5">
      {/* Date header & quick switcher */}
      <section className="rounded-2xl border border-zinc-200/80 bg-white p-4 sm:p-5 dark:border-zinc-800/90 dark:bg-zinc-900/70">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                {formatReadableDate(selectedDate)}
              </h2>
              {selectedDate !== today && (
                <button
                  type="button"
                  onClick={() => onSelectDate(today)}
                  className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-medium text-zinc-700 transition hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                >
                  Back to today
                </button>
              )}
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{formatFullDate(selectedDate)}</p>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onSelectDate(addDays(selectedDate, -1))}
              aria-label="Previous day"
              className="rounded-xl border border-zinc-200 p-2 text-zinc-600 transition hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onSelectDate(addDays(selectedDate, 1))}
              disabled={selectedDate >= today}
              aria-label="Next day"
              className="rounded-xl border border-zinc-200 p-2 text-zinc-600 transition hover:bg-zinc-50 disabled:opacity-35 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 7-day interactive strip */}
        <div className="mt-4 grid grid-cols-7 gap-1.5">
          {weekDays.map((dayKey) => {
            const d = parseDateKey(dayKey)
            const isSelected = dayKey === selectedDate
            const isToday = dayKey === today
            const isFuture = dayKey > today
            const dayScheduled = habits.filter((h) => isHabitScheduledForDate(h, dayKey))
            const dayDone = dayScheduled.filter((h) =>
              isEntryLogged(
                h,
                entries.find((e) => e.habit_id === h.id && e.entry_date === dayKey)
              )
            ).length
            const allDone = dayScheduled.length > 0 && dayDone === dayScheduled.length

            return (
              <button
                key={dayKey}
                type="button"
                disabled={isFuture}
                onClick={() => onSelectDate(dayKey)}
                className={`flex flex-col items-center rounded-xl py-2 transition disabled:opacity-30 ${
                  isSelected
                    ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                    : 'hover:bg-zinc-100 dark:hover:bg-zinc-800/80'
                }`}
              >
                <span
                  className={`text-[10px] font-medium uppercase ${
                    isSelected ? 'text-zinc-300 dark:text-zinc-600' : 'text-zinc-400'
                  }`}
                >
                  {d.toLocaleDateString(undefined, { weekday: 'narrow' })}
                </span>
                <span className="font-mono-nums mt-0.5 text-sm font-semibold">{d.getDate()}</span>
                <span
                  className={`mt-1 h-1.5 w-1.5 rounded-full ${
                    allDone
                      ? 'bg-emerald-500'
                      : dayDone > 0
                        ? isSelected
                          ? 'bg-zinc-400 dark:bg-zinc-500'
                          : 'bg-zinc-400 dark:bg-zinc-600'
                        : isToday
                          ? 'bg-zinc-300 dark:bg-zinc-700'
                          : 'bg-transparent'
                  }`}
                />
              </button>
            )
          })}
        </div>

        {/* Daily progress bar */}
        <div className="mt-4 flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
            <div
              className="h-full rounded-full bg-zinc-900 transition-all duration-300 dark:bg-zinc-100"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span className="font-mono-nums text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {completedCount}/{scheduledHabits.length}
          </span>
        </div>
      </section>

      {/* Habits list */}
      {scheduledHabits.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white/60 px-6 py-12 text-center dark:border-zinc-800 dark:bg-zinc-900/40">
          <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
            {habits.filter((h) => !h.is_archived).length === 0
              ? 'No habits yet'
              : 'Nothing scheduled for this day'}
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Add daily habits with checkboxes, numbers (like weight), or text logs.
          </p>
          <button
            type="button"
            onClick={onAddHabit}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
          >
            <Plus className="h-3.5 w-3.5" />
            Add habit
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {scheduledHabits.map((habit) => {
            const entry = entryByHabit.get(habit.id)
            const streak = calculateStreak(habit, entries, selectedDate)
            // Find previous numeric entry for delta display
            const previousNumeric =
              habit.entry_type === 'number'
                ? entries
                    .filter(
                      (e) =>
                        e.habit_id === habit.id &&
                        e.entry_date < selectedDate &&
                        e.numeric_value !== null
                    )
                    .sort((a, b) => b.entry_date.localeCompare(a.entry_date))[0]?.numeric_value ?? null
                : null

            return (
              <HabitCard
                key={`${habit.id}-${selectedDate}`}
                habit={habit}
                entry={entry}
                streak={streak.current}
                previousNumeric={previousNumeric}
                selectedDate={selectedDate}
                onSaveEntry={onSaveEntry}
                onClearEntry={onClearEntry}
                onEdit={() => onEditHabit(habit)}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}

interface HabitCardProps {
  habit: Habit
  entry?: HabitEntry
  streak: number
  previousNumeric: number | null
  selectedDate: string
  onSaveEntry: (input: HabitEntryInput) => Promise<void> | void
  onClearEntry: (habitId: number, entryDate: string) => Promise<void> | void
  onEdit: () => void
}

function HabitCard({
  habit,
  entry,
  streak,
  previousNumeric,
  selectedDate,
  onSaveEntry,
  onClearEntry,
  onEdit,
}: HabitCardProps) {
  const [numDraft, setNumDraft] = useState(
    entry?.numeric_value !== null && entry?.numeric_value !== undefined
      ? String(entry.numeric_value)
      : ''
  )
  const [textDraft, setTextDraft] = useState(entry?.text_value ?? '')
  const [editingText, setEditingText] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setNumDraft(
      entry?.numeric_value !== null && entry?.numeric_value !== undefined
        ? String(entry.numeric_value)
        : ''
    )
    setTextDraft(entry?.text_value ?? '')
  }, [entry?.numeric_value, entry?.text_value, selectedDate])

  const logged = isEntryLogged(habit, entry)
  const targetMet = isEntryCompleted(habit, entry)

  async function toggleCheckbox() {
    setSaving(true)
    try {
      if (logged) {
        await onClearEntry(habit.id, selectedDate)
      } else {
        await onSaveEntry({
          habit_id: habit.id,
          entry_date: selectedDate,
          completed: true,
        })
      }
    } finally {
      setSaving(false)
    }
  }

  async function saveNumber() {
    const trimmed = numDraft.trim()
    setSaving(true)
    try {
      if (trimmed === '') {
        if (entry) await onClearEntry(habit.id, selectedDate)
        return
      }
      const parsed = Number(trimmed)
      if (Number.isNaN(parsed)) return
      await onSaveEntry({
        habit_id: habit.id,
        entry_date: selectedDate,
        completed: true,
        numeric_value: parsed,
      })
    } finally {
      setSaving(false)
    }
  }

  async function saveText() {
    const trimmed = textDraft.trim()
    setSaving(true)
    try {
      if (trimmed === '') {
        if (entry) await onClearEntry(habit.id, selectedDate)
      } else {
        await onSaveEntry({
          habit_id: habit.id,
          entry_date: selectedDate,
          completed: true,
          text_value: trimmed,
        })
      }
      setEditingText(false)
    } finally {
      setSaving(false)
    }
  }

  const numericDirty =
    numDraft.trim() !==
    (entry?.numeric_value !== null && entry?.numeric_value !== undefined
      ? String(entry.numeric_value)
      : '')

  const delta =
    habit.entry_type === 'number' &&
    entry?.numeric_value !== null &&
    entry?.numeric_value !== undefined &&
    previousNumeric !== null
      ? Number((entry.numeric_value - previousNumeric).toFixed(2))
      : null

  return (
    <div
      className={`group rounded-2xl border bg-white p-4 transition dark:bg-zinc-900/70 ${
        logged
          ? 'border-zinc-200/90 dark:border-zinc-800'
          : 'border-zinc-200/70 hover:border-zinc-300 dark:border-zinc-800/80 dark:hover:border-zinc-700'
      }`}
    >
      <div className="flex items-start gap-3.5">
        {/* Left control / indicator */}
        {habit.entry_type === 'checkbox' ? (
          <button
            type="button"
            disabled={saving}
            onClick={toggleCheckbox}
            aria-label={`Mark ${habit.name} as ${logged ? 'incomplete' : 'complete'}`}
            className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border-2 transition ${
              logged
                ? 'border-transparent text-white shadow-xs'
                : 'border-zinc-300 bg-transparent hover:border-zinc-500 dark:border-zinc-700 dark:hover:border-zinc-500'
            }`}
            style={logged ? { backgroundColor: habit.color } : undefined}
          >
            {logged && <Check className="h-4 w-4 stroke-[3]" />}
          </button>
        ) : (
          <div
            className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-white"
            style={{
              backgroundColor: logged ? habit.color : 'transparent',
              border: logged ? 'none' : `1.5px solid ${habit.color}55`,
              color: logged ? '#ffffff' : habit.color,
            }}
          >
            {habit.entry_type === 'number' ? (
              <Hash className="h-3.5 w-3.5" />
            ) : (
              <Type className="h-3.5 w-3.5" />
            )}
          </div>
        )}

        {/* Main content */}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  className={`truncate text-sm font-semibold tracking-tight ${
                    habit.entry_type === 'checkbox' && logged
                      ? 'text-zinc-400 line-through dark:text-zinc-500'
                      : 'text-zinc-900 dark:text-zinc-100'
                  }`}
                >
                  {habit.name}
                </h3>
                {streak > 0 && (
                  <span className="font-mono-nums inline-flex items-center gap-0.5 rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                    <Flame className="h-3 w-3 text-amber-500" />
                    {streak}d
                  </span>
                )}
              </div>
              {habit.description && (
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  {habit.description}
                </p>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {habit.reminder_times.length > 0 && (
                <span className="font-mono-nums hidden items-center gap-1 rounded-lg bg-zinc-100/90 px-2 py-1 text-[11px] text-zinc-500 sm:inline-flex dark:bg-zinc-800/80 dark:text-zinc-400">
                  <Clock className="h-3 w-3" />
                  {formatTime12h(habit.reminder_times[0])}
                  {habit.reminder_times.length > 1 ? ` +${habit.reminder_times.length - 1}` : ''}
                </span>
              )}
              <button
                type="button"
                onClick={onEdit}
                aria-label={`Edit ${habit.name}`}
                className="rounded-lg p-1.5 text-zinc-400 opacity-70 transition hover:bg-zinc-100 hover:text-zinc-700 hover:opacity-100 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Mobile reminder times */}
          {habit.reminder_times.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5 sm:hidden">
              {habit.reminder_times.map((t) => (
                <span
                  key={t}
                  className="font-mono-nums inline-flex items-center gap-1 rounded-md bg-zinc-100 px-1.5 py-0.5 text-[10px] text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
                >
                  <Clock className="h-2.5 w-2.5" />
                  {formatTime12h(t)}
                </span>
              ))}
            </div>
          )}

          {/* Numeric entry control */}
          {habit.entry_type === 'number' && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <div className="relative flex items-center">
                <input
                  type="number"
                  step="any"
                  inputMode="decimal"
                  value={numDraft}
                  onChange={(e) => setNumDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void saveNumber()
                  }}
                  placeholder={previousNumeric !== null ? `${previousNumeric}` : '0'}
                  className="font-mono-nums w-36 rounded-xl border border-zinc-200 bg-zinc-50/70 py-1.5 pr-14 pl-3 text-sm font-medium text-zinc-900 placeholder:text-zinc-400 outline-none transition focus:border-zinc-900 focus:bg-white dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-zinc-400 dark:focus:bg-zinc-950"
                />
                {habit.unit && (
                  <span className="pointer-events-none absolute right-3 text-xs text-zinc-400">
                    {habit.unit}
                  </span>
                )}
              </div>

              {(numericDirty || !logged) && (
                <button
                  type="button"
                  disabled={saving || numDraft.trim() === ''}
                  onClick={() => void saveNumber()}
                  className="rounded-xl bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
                >
                  {saving ? '...' : 'Log'}
                </button>
              )}

              {habit.target_value !== null && (
                <span
                  className={`font-mono-nums text-[11px] ${
                    logged && targetMet
                      ? 'font-medium text-emerald-600 dark:text-emerald-400'
                      : 'text-zinc-400'
                  }`}
                >
                  Goal:{' '}
                  {habit.target_direction === 'at_least'
                    ? '≥'
                    : habit.target_direction === 'at_most'
                      ? '≤'
                      : '='}{' '}
                  {habit.target_value}
                  {habit.unit ? ` ${habit.unit}` : ''}
                </span>
              )}

              {delta !== null && (
                <span className="font-mono-nums text-[11px] text-zinc-400">
                  ({delta > 0 ? `+${delta}` : delta}
                  {habit.unit ? ` ${habit.unit}` : ''} vs prev)
                </span>
              )}
            </div>
          )}

          {/* Text entry control */}
          {habit.entry_type === 'text' && (
            <div className="mt-3">
              {!editingText && logged ? (
                <button
                  type="button"
                  onClick={() => setEditingText(true)}
                  className="w-full rounded-xl border border-zinc-200/80 bg-zinc-50/70 px-3 py-2 text-left text-xs leading-relaxed text-zinc-700 transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950/70 dark:text-zinc-300"
                >
                  {entry?.text_value}
                </button>
              ) : (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={textDraft}
                    onChange={(e) => setTextDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void saveText()
                    }}
                    placeholder="Write a quick note..."
                    className="flex-1 rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 outline-none transition focus:border-zinc-900 focus:bg-white dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-zinc-400 dark:focus:bg-zinc-950"
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void saveText()}
                      className="rounded-xl bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-950"
                    >
                      {saving ? '...' : 'Save'}
                    </button>
                    {editingText && (
                      <button
                        type="button"
                        onClick={() => {
                          setTextDraft(entry?.text_value ?? '')
                          setEditingText(false)
                        }}
                        className="rounded-xl px-2.5 py-2 text-xs text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
