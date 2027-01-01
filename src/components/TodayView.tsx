import { useEffect, useMemo, useState, type CSSProperties } from 'react'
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
  User,
} from 'lucide-react'
import {
  addDays,
  calculateStreak,
  formatFullDate,
  formatMonthYear,
  formatReadableDate,
  formatTime12h,
  getCalendarWeek,
  getTimeGreeting,
  getTodayKey,
  isEntryCompleted,
  isEntryLogged,
  isHabitScheduledForDate,
  parseDateKey,
} from '../lib/dates'
import type { EmojiStyle, Habit, HabitEntry, HabitEntryInput } from '../types/habit'

interface TodayViewProps {
  habits: Habit[]
  entries: HabitEntry[]
  selectedDate: string
  displayName: string
  emojiStyle: EmojiStyle
  onSelectDate: (dateKey: string) => void
  onSaveEntry: (input: HabitEntryInput) => Promise<void> | void
  onClearEntry: (habitId: number, entryDate: string) => Promise<void> | void
  onAddHabit: () => void
  onEditHabit: (habit: Habit) => void
  onOpenProfile: () => void
}

const WEEKDAY_LABELS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] as const

export function TodayView({
  habits,
  entries,
  selectedDate,
  displayName,
  emojiStyle,
  onSelectDate,
  onSaveEntry,
  onClearEntry,
  onAddHabit,
  onEditHabit,
  onOpenProfile,
}: TodayViewProps) {
  const today = getTodayKey()
  const calendarWeek = useMemo(() => getCalendarWeek(selectedDate), [selectedDate])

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

  const greetingLine = getTimeGreeting()
  const resolvedName = displayName.trim() || 'there'

  const canGoNextWeek = calendarWeek[6] < today

  return (
    <div className="space-y-6">
      {/* Minimalistic Editorial Greeting Header */}
      <section className="flex items-start justify-between gap-4 pt-1">
        <div>
          <h1
            className="text-[28px] leading-[1.14] font-semibold tracking-[-0.03em] sm:text-[32px]"
            style={{ color: 'var(--th-text)' }}
          >
            <span className="block font-normal opacity-80">{greetingLine}</span>
            <span className="block">{resolvedName}</span>
          </h1>
          <p className="mt-2 text-xs font-medium" style={{ color: 'var(--th-muted)' }}>
            {formatFullDate(selectedDate)}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenProfile}
          title="Personalize name, theme & settings"
          aria-label="Personalize profile and theme"
          className="th-press mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border backdrop-blur-md"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--th-surface) 84%, transparent)',
            borderColor: 'var(--th-border)',
            color: 'var(--th-text)',
          }}
        >
          <User className="h-5 w-5 stroke-[1.8]" />
        </button>
      </section>

      {/* Redesigned Mon–Sun Calendar Strip Card */}
      <section className="th-card th-card-enter p-4 sm:p-5" style={{ '--stagger': 0 } as CSSProperties}>
        {/* Top subtle bar: Month / Day label + arrows */}
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold tracking-tight" style={{ color: 'var(--th-text)' }}>
              {selectedDate === today ? formatMonthYear(selectedDate) : formatReadableDate(selectedDate)}
            </span>
            {selectedDate !== today && (
              <button
                type="button"
                onClick={() => onSelectDate(today)}
                className="th-surface-alt rounded-full px-2.5 py-0.5 text-[11px] font-medium transition hover:opacity-80"
                style={{ color: 'var(--th-text)' }}
              >
                Today
              </button>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onSelectDate(addDays(selectedDate, -7))}
              aria-label="Previous week"
              className="th-btn-secondary p-1.5"
              style={{ color: 'var(--th-muted)' }}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                const next = addDays(selectedDate, 7)
                onSelectDate(next > today ? today : next)
              }}
              disabled={!canGoNextWeek}
              aria-label="Next week"
              className="th-btn-secondary p-1.5 disabled:opacity-30"
              style={{ color: 'var(--th-muted)' }}
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* MON – SUN clean calendar row with circular selected pill & square completion pips */}
        <div className="grid grid-cols-7 gap-1">
          {calendarWeek.map((dayKey, idx) => {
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

            const greenPips = Math.min(dayDone, 4)
            const showMissedPip = !isFuture && !isToday && dayScheduled.length > 0 && dayDone === 0

            return (
              <button
                key={dayKey}
                type="button"
                disabled={isFuture}
                onClick={() => onSelectDate(dayKey)}
                className="group flex flex-col items-center py-1 transition disabled:cursor-default disabled:opacity-30"
              >
                <span
                  className="text-[10px] font-semibold tracking-[0.06em] uppercase"
                  style={{
                    color: isSelected ? 'var(--th-text)' : 'var(--th-muted)',
                    opacity: isSelected ? 1 : 0.85,
                  }}
                >
                  {WEEKDAY_LABELS[idx]}
                </span>

                <span
                  className={`font-mono-nums mt-2 flex h-9 w-9 items-center justify-center rounded-full text-sm font-medium transition-all duration-200 ${
                    isSelected
                      ? 'th-check-pop font-semibold shadow-xs'
                      : isToday
                        ? 'ring-1 ring-inset group-hover:scale-105'
                        : 'group-hover:scale-105 group-hover:bg-black/5 dark:group-hover:bg-white/8'
                  }`}
                  style={
                    isSelected
                      ? {
                          backgroundColor: 'var(--th-accent)',
                          color: 'var(--th-accent-fg)',
                        }
                      : isToday
                        ? {
                            color: 'var(--th-text)',
                            borderColor: 'var(--th-border-strong)',
                          }
                        : { color: 'var(--th-text)' }
                  }
                >
                  {d.getDate()}
                </span>

                {/* Tiny rounded-square activity pips */}
                <div className="mt-2 flex h-2 items-center justify-center gap-0.5">
                  {greenPips > 0 ? (
                    Array.from({ length: greenPips }).map((_, pipIdx) => (
                      <span
                        key={pipIdx}
                        className="h-1.5 w-1.5 rounded-[3px] bg-emerald-500 shadow-[inset_0_-1px_0_rgba(0,0,0,0.18)]"
                      />
                    ))
                  ) : showMissedPip ? (
                    <span
                      className="h-1.5 w-1.5 rounded-[3px] opacity-45"
                      style={{ backgroundColor: 'var(--th-muted)' }}
                    />
                  ) : null}
                </div>
              </button>
            )
          })}
        </div>

        {/* Sleek daily completion bar */}
        <div
          className="mt-4 flex items-center gap-3 border-t pt-3.5"
          style={{ borderColor: 'var(--th-border)' }}
        >
          <div className="th-surface-alt h-1.5 flex-1 overflow-hidden rounded-full">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${progressPct}%`,
                backgroundColor: 'var(--th-accent)',
              }}
            />
          </div>
          <span className="font-mono-nums text-xs font-medium" style={{ color: 'var(--th-muted)' }}>
            {completedCount}/{scheduledHabits.length}
          </span>
        </div>
      </section>

      {/* Habits list */}
      {scheduledHabits.length === 0 ? (
        <div
          className="th-card border-dashed px-6 py-12 text-center"
          style={{ backgroundColor: 'var(--th-surface)' }}
        >
          <p className="text-sm font-medium" style={{ color: 'var(--th-text)' }}>
            {habits.filter((h) => !h.is_archived).length === 0
              ? 'No habits yet'
              : 'Nothing scheduled for this day'}
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--th-muted)' }}>
            Add daily habits with checkboxes, digits (like weight), or text logs.
          </p>
          <button
            type="button"
            onClick={onAddHabit}
            className="th-btn-primary mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium"
          >
            <Plus className="h-3.5 w-3.5" />
            Add habit
          </button>
        </div>
      ) : (
        <div key={selectedDate} className="space-y-2.5">
          {scheduledHabits.map((habit, idx) => {
            const entry = entryByHabit.get(habit.id)
            const streak = calculateStreak(habit, entries, selectedDate)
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
                emojiStyle={emojiStyle}
                staggerIndex={idx + 1}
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
  emojiStyle: EmojiStyle
  staggerIndex: number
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
  emojiStyle,
  staggerIndex,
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
  const hasEmoji = Boolean(habit.emoji && habit.emoji.trim().length > 0)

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
      className="th-card th-card-interactive th-card-enter group p-4"
      style={{ '--stagger': staggerIndex } as CSSProperties}
    >
      <div className="flex items-start gap-3.5">
        {/* Left icon / checkbox control */}
        {habit.entry_type === 'checkbox' ? (
          <button
            type="button"
            disabled={saving}
            onClick={toggleCheckbox}
            aria-label={`Mark ${habit.name} as ${logged ? 'incomplete' : 'complete'}`}
            className={`th-press relative mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              logged ? 'th-check-pop' : ''
            } ${
              hasEmoji
                ? 'border'
                : logged
                  ? 'border-transparent text-white shadow-xs'
                  : 'border-2 bg-transparent'
            }`}
            style={
              hasEmoji
                ? {
                    backgroundColor: logged ? `${habit.color}1c` : 'var(--th-surface-alt)',
                    borderColor: logged ? habit.color : 'var(--th-border)',
                  }
                : logged
                  ? { backgroundColor: habit.color }
                  : { borderColor: 'var(--th-border-strong)' }
            }
          >
            {hasEmoji ? (
              <>
                <span
                  className={`text-lg leading-none ${emojiStyle === 'grayscale' ? 'emoji-grayscale' : ''} ${
                    logged ? 'opacity-90' : ''
                  }`}
                >
                  {habit.emoji}
                </span>
                {logged && (
                  <span
                    className="absolute -right-1 -bottom-1 flex h-4 w-4 items-center justify-center rounded-full text-white shadow-xs"
                    style={{ backgroundColor: habit.color }}
                  >
                    <Check className="h-2.5 w-2.5 stroke-[3.5]" />
                  </span>
                )}
              </>
            ) : (
              logged && <Check className="h-4 w-4 stroke-[3]" />
            )}
          </button>
        ) : (
          <div
            className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
            style={
              hasEmoji
                ? {
                    backgroundColor: logged ? `${habit.color}18` : 'var(--th-surface-alt)',
                    borderColor: logged ? `${habit.color}66` : 'var(--th-border)',
                  }
                : {
                    backgroundColor: logged ? habit.color : 'transparent',
                    borderColor: logged ? 'transparent' : `${habit.color}55`,
                    color: logged ? '#ffffff' : habit.color,
                  }
            }
          >
            {hasEmoji ? (
              <span
                className={`text-lg leading-none ${emojiStyle === 'grayscale' ? 'emoji-grayscale' : ''}`}
              >
                {habit.emoji}
              </span>
            ) : habit.entry_type === 'number' ? (
              <Hash className="h-4 w-4" />
            ) : (
              <Type className="h-4 w-4" />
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
                    habit.entry_type === 'checkbox' && logged ? 'line-through opacity-50' : ''
                  }`}
                  style={{ color: 'var(--th-text)' }}
                >
                  {habit.name}
                </h3>
                {streak > 0 && (
                  <span
                    className="th-surface-alt font-mono-nums inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-medium"
                    style={{ color: 'var(--th-muted)' }}
                  >
                    <Flame className="h-3 w-3 text-amber-500" />
                    {streak}d
                  </span>
                )}
              </div>
              {habit.description && (
                <p className="mt-0.5 text-xs" style={{ color: 'var(--th-muted)' }}>
                  {habit.description}
                </p>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {habit.reminder_times.length > 0 && (
                <span
                  className="th-surface-alt font-mono-nums hidden items-center gap-1 rounded-lg px-2 py-1 text-[11px] sm:inline-flex"
                  style={{ color: 'var(--th-muted)' }}
                >
                  <Clock className="h-3 w-3" />
                  {formatTime12h(habit.reminder_times[0])}
                  {habit.reminder_times.length > 1 ? ` +${habit.reminder_times.length - 1}` : ''}
                </span>
              )}
              <button
                type="button"
                onClick={onEdit}
                aria-label={`Edit ${habit.name}`}
                className="rounded-lg p-1.5 opacity-60 transition hover:opacity-100"
                style={{ color: 'var(--th-muted)' }}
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
                  className="th-surface-alt font-mono-nums inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px]"
                  style={{ color: 'var(--th-muted)' }}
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
                  className="th-input font-mono-nums w-36 py-1.5 pr-14 pl-3 text-sm font-medium"
                />
                {habit.unit && (
                  <span
                    className="pointer-events-none absolute right-3 text-xs"
                    style={{ color: 'var(--th-muted)' }}
                  >
                    {habit.unit}
                  </span>
                )}
              </div>

              {(numericDirty || !logged) && (
                <button
                  type="button"
                  disabled={saving || numDraft.trim() === ''}
                  onClick={() => void saveNumber()}
                  className="th-btn-primary px-3 py-1.5 text-xs font-medium disabled:opacity-40"
                >
                  {saving ? '...' : 'Log'}
                </button>
              )}

              {habit.target_value !== null && (
                <span
                  className={`font-mono-nums text-[11px] ${
                    logged && targetMet ? 'font-medium text-emerald-500' : ''
                  }`}
                  style={!(logged && targetMet) ? { color: 'var(--th-muted)' } : undefined}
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
                <span className="font-mono-nums text-[11px]" style={{ color: 'var(--th-muted)' }}>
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
                  className="th-surface-alt w-full rounded-xl border px-3 py-2 text-left text-xs leading-relaxed transition hover:opacity-90"
                  style={{
                    borderColor: 'var(--th-border)',
                    color: 'var(--th-text)',
                  }}
                >
                  {entry?.text_value}
                </button>
              ) : (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    maxLength={2000}
                    value={textDraft}
                    onChange={(e) => setTextDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void saveText()
                    }}
                    placeholder="Write a quick note..."
                    className="th-input flex-1 px-3 py-2 text-xs"
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void saveText()}
                      className="th-btn-primary px-3.5 py-2 text-xs font-medium disabled:opacity-40"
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
                        className="rounded-xl px-2.5 py-2 text-xs"
                        style={{ color: 'var(--th-muted)' }}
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
