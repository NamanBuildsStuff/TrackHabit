import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Hash,
  Lock,
  Pencil,
  Plus,
  Type,
} from 'lucide-react'
import {
  addDays,
  calculateStreak,
  formatFullDate,
  formatMonthYear,
  formatTime12h,
  formatYearMonth,
  getCalendarWeek,
  getMonthCalendarGrid,
  getTimeGreeting,
  getTodayKey,
  isEntryCompleted,
  isEntryLogged,
  isHabitScheduledForDate,
  parseDateKey,
  shiftMonth,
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
}

const WEEKDAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const
const RING_RADIUS = 15.5
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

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
}: TodayViewProps) {
  const today = getTodayKey()
  const todayDate = useMemo(() => parseDateKey(today), [today])
  const isReadOnly = selectedDate !== today

  const [calendarExpanded, setCalendarExpanded] = useState(false)
  const [viewMonth, setViewMonth] = useState<{ year: number; monthIndex: number }>(() => {
    const d = parseDateKey(selectedDate)
    return { year: d.getFullYear(), monthIndex: d.getMonth() }
  })

  useEffect(() => {
    const d = parseDateKey(selectedDate)
    setViewMonth({ year: d.getFullYear(), monthIndex: d.getMonth() })
  }, [selectedDate])

  const calendarWeek = useMemo(() => getCalendarWeek(selectedDate), [selectedDate])
  const monthWeeks = useMemo(() => {
    const cells = getMonthCalendarGrid(viewMonth.year, viewMonth.monthIndex)
    const weeks: Array<typeof cells> = []
    for (let i = 0; i < cells.length; i += 7) {
      weeks.push(cells.slice(i, i + 7))
    }
    return weeks
  }, [viewMonth.year, viewMonth.monthIndex])

  const activeWeekIndex = useMemo(() => {
    const idx = monthWeeks.findIndex((row) => row.some((c) => c.dateKey === selectedDate))
    return idx >= 0 ? idx : 0
  }, [monthWeeks, selectedDate])

  function toggleCalendarExpanded() {
    setCalendarExpanded((prev) => {
      const next = !prev
      if (!next) {
        // Snap month back to selectedDate's month when collapsing
        const d = parseDateKey(selectedDate)
        setViewMonth({ year: d.getFullYear(), monthIndex: d.getMonth() })
      }
      return next
    })
  }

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

  const entryLookup = useMemo(() => {
    const map = new Map<string, HabitEntry>()
    for (const e of entries) {
      map.set(`${e.habit_id}:${e.entry_date}`, e)
    }
    return map
  }, [entries])

  const completedCount = useMemo(() => {
    return scheduledHabits.filter((h) => isEntryLogged(h, entryByHabit.get(h.id))).length
  }, [scheduledHabits, entryByHabit])

  const allCompleted = scheduledHabits.length > 0 && completedCount === scheduledHabits.length
  const progressPct =
    scheduledHabits.length > 0 ? Math.round((completedCount / scheduledHabits.length) * 100) : 0

  const greetingLine = getTimeGreeting()
  const resolvedName = displayName.trim() || 'there'

  const canGoNextWeek = calendarWeek[6] < today
  const canGoNextMonth =
    viewMonth.year < todayDate.getFullYear() ||
    (viewMonth.year === todayDate.getFullYear() && viewMonth.monthIndex < todayDate.getMonth())

  function handlePrevNav() {
    if (calendarExpanded) {
      setViewMonth((prev) => shiftMonth(prev.year, prev.monthIndex, -1))
    } else {
      onSelectDate(addDays(selectedDate, -7))
    }
  }

  function handleNextNav() {
    if (calendarExpanded) {
      if (!canGoNextMonth) return
      setViewMonth((prev) => shiftMonth(prev.year, prev.monthIndex, 1))
    } else {
      if (!canGoNextWeek) return
      const next = addDays(selectedDate, 7)
      onSelectDate(next > today ? today : next)
    }
  }

  function renderDayCell(dayKey: string, inCurrentMonth = true, rowOpen = true) {
    const d = parseDateKey(dayKey)
    const isSelected = dayKey === selectedDate
    const isFuture = dayKey > today

    const dayScheduled = habits.filter((h) => isHabitScheduledForDate(h, dayKey))
    const dayDone = dayScheduled.filter((h) =>
      isEntryLogged(h, entryLookup.get(`${h.id}:${dayKey}`))
    ).length

    const ratio = !isFuture && dayScheduled.length > 0 ? Math.min(1, dayDone / dayScheduled.length) : 0
    const dayAllDone = !isFuture && dayScheduled.length > 0 && dayDone === dayScheduled.length
    const dashOffset = RING_CIRCUMFERENCE * (1 - ratio)
    const dimOutOfMonth = calendarExpanded && !inCurrentMonth

    return (
      <button
        key={dayKey}
        type="button"
        disabled={isFuture || !rowOpen}
        tabIndex={rowOpen && !isFuture ? 0 : -1}
        onClick={() => onSelectDate(dayKey)}
        className={`group flex flex-col items-center py-1.5 transition-opacity duration-200 disabled:cursor-default ${
          isFuture ? 'opacity-30' : dimOutOfMonth ? 'opacity-35' : 'opacity-100'
        }`}
      >
        {/* Activity Ring + Date Number inside/paired cleanly like Fitness rings */}
        <div className="relative flex h-11 w-11 items-center justify-center">
          <svg
            viewBox="0 0 40 40"
            className="h-11 w-11 -rotate-90"
            aria-hidden="true"
          >
            {/* Ring track */}
            <circle
              cx="20"
              cy="20"
              r={RING_RADIUS}
              fill="none"
              stroke="var(--th-ring-track)"
              strokeWidth="4.5"
            />
            {/* Progress arc */}
            {ratio > 0 && (
              <circle
                cx="20"
                cy="20"
                r={RING_RADIUS}
                fill="none"
                stroke={dayAllDone ? '#10b981' : 'var(--th-ring)'}
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={dashOffset}
                className="th-ring-arc"
              />
            )}
          </svg>

          {/* Subtle center date or selection indicator */}
          <span
            className={`font-mono-nums absolute flex h-6 w-6 items-center justify-center rounded-full text-[13px] font-semibold transition-colors duration-200 ${
              isSelected ? 'shadow-xs' : 'group-hover:opacity-100'
            }`}
            style={
              isSelected
                ? {
                    backgroundColor: 'var(--th-accent)',
                    color: 'var(--th-accent-fg)',
                  }
                : { color: 'var(--th-text)' }
            }
          >
            {d.getDate()}
          </span>

          {/* Crisp green completion dot at top-right when 100% done (Apple Fitness style) */}
          {dayAllDone && (
            <span
              title="All habits completed"
              className="absolute top-0.5 right-0.5 h-2 w-2 rounded-full bg-emerald-500 ring-2"
              style={{ boxShadow: '0 0 0 1.5px var(--th-surface)' }}
            />
          )}
        </div>
      </button>
    )
  }

  return (
    <div className="space-y-6">
      {/* Minimalistic Editorial Greeting Header */}
      <section className="pt-1">
        <h1
          className="text-[30px] leading-[1.12] font-semibold tracking-[-0.03em] sm:text-[34px]"
          style={{ color: 'var(--th-text)' }}
        >
          <span className="block font-normal opacity-80">{greetingLine}</span>
          <span className="block">{resolvedName}</span>
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <p className="text-sm font-medium" style={{ color: 'var(--th-muted)' }}>
            {formatFullDate(selectedDate)}
          </p>
          {isReadOnly && (
            <span
              className="th-surface-alt inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
              style={{ color: 'var(--th-muted)' }}
            >
              <Lock className="h-3 w-3" />
              View only
            </span>
          )}
        </div>
      </section>

      {/* Expandable Mon–Sun Calendar Card */}
      <section
        className="th-card th-card-enter p-4 sm:p-5"
        style={{ '--stagger': 0 } as CSSProperties}
      >
        {/* Top bar: Clickable Month/Year toggle + Today jump + rounded arrow pills */}
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleCalendarExpanded}
              aria-expanded={calendarExpanded}
              aria-label={calendarExpanded ? 'Collapse month calendar' : 'Expand full month calendar'}
              className="th-press -ml-2 inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-base font-semibold tracking-tight sm:text-lg"
              style={{ color: 'var(--th-text)' }}
            >
              <span>
                {calendarExpanded
                  ? formatYearMonth(viewMonth.year, viewMonth.monthIndex)
                  : formatMonthYear(selectedDate)}
              </span>
              <ChevronDown
                className={`h-4.5 w-4.5 transition-transform duration-300 ${
                  calendarExpanded ? 'rotate-180' : ''
                }`}
                style={{ color: 'var(--th-muted)' }}
              />
            </button>

            {selectedDate !== today && (
              <button
                type="button"
                onClick={() => onSelectDate(today)}
                className="th-surface-alt th-press rounded-full px-3 py-1 text-xs font-medium"
                style={{ color: 'var(--th-text)' }}
              >
                Today
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrevNav}
              aria-label={calendarExpanded ? 'Previous month' : 'Previous week'}
              className="th-btn-secondary flex h-9 w-9 items-center justify-center rounded-full"
              style={{ color: 'var(--th-muted)' }}
            >
              <ChevronLeft className="h-4.5 w-4.5" />
            </button>
            <button
              type="button"
              onClick={handleNextNav}
              disabled={calendarExpanded ? !canGoNextMonth : !canGoNextWeek}
              aria-label={calendarExpanded ? 'Next month' : 'Next week'}
              className="th-btn-secondary flex h-9 w-9 items-center justify-center rounded-full disabled:opacity-30"
              style={{ color: 'var(--th-muted)' }}
            >
              <ChevronRight className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>

        {/* M T W T F S S weekday header (selected day highlighted in circular pill like Activity Rings) */}
        <div className="mb-1.5 grid grid-cols-7 gap-x-1 text-center">
          {WEEKDAY_LETTERS.map((letter, idx) => {
            const selectedDayOfWeek = parseDateKey(selectedDate).getDay()
            const selectedMonIdx = selectedDayOfWeek === 0 ? 6 : selectedDayOfWeek - 1
            const isSelectedCol = !calendarExpanded && idx === selectedMonIdx
            return (
              <div key={`${letter}-${idx}`} className="flex justify-center">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold transition-colors duration-200 ${
                    isSelectedCol ? 'shadow-xs' : ''
                  }`}
                  style={
                    isSelectedCol
                      ? {
                          backgroundColor: 'var(--th-ring)',
                          color: 'var(--th-ring-fg)',
                        }
                      : { color: 'var(--th-muted)' }
                  }
                >
                  {letter}
                </span>
              </div>
            )
          })}
        </div>

        {/* Unified Mon–Sun calendar: active week stays locked in place while sibling weeks glide open/closed */}
        <div>
          {monthWeeks.map((weekRow, rowIdx) => {
            const isRowOpen = calendarExpanded || rowIdx === activeWeekIndex
            return (
              <div
                key={weekRow[0].dateKey}
                className="th-week-row"
                data-open={isRowOpen}
                aria-hidden={!isRowOpen}
              >
                <div className="th-week-row-inner">
                  <div className="grid grid-cols-7 gap-x-1">
                    {weekRow.map((cell) => renderDayCell(cell.dateKey, cell.inCurrentMonth, isRowOpen))}
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {/* Daily completion bar with celebratory emerald tick when 100% completed */}
        <div
          className="mt-4 flex items-center gap-3.5 border-t pt-4"
          style={{ borderColor: 'var(--th-border)' }}
        >
          <div className="th-surface-alt h-2 flex-1 overflow-hidden rounded-full">
            <div
              className="h-full rounded-full transition-all duration-500 ease-out"
              style={{
                width: `${progressPct}%`,
                backgroundColor: allCompleted ? '#10b981' : 'var(--th-accent)',
              }}
            />
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {allCompleted && (
              <span
                aria-label="All habits completed"
                className="th-check-pop inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xs"
              >
                <Check className="h-3 w-3 stroke-[3.25]" />
              </span>
            )}
            <span
              className={`font-mono-nums text-sm font-semibold ${
                allCompleted ? 'text-emerald-600 dark:text-emerald-400' : ''
              }`}
              style={!allCompleted ? { color: 'var(--th-muted)' } : undefined}
            >
              {completedCount}/{scheduledHabits.length}
            </span>
          </div>
        </div>
      </section>

      {/* Habits list */}
      {scheduledHabits.length === 0 ? (
        <div
          className="th-card border-dashed px-6 py-12 text-center"
          style={{ backgroundColor: 'var(--th-surface)' }}
        >
          <p className="text-base font-medium" style={{ color: 'var(--th-text)' }}>
            {habits.filter((h) => !h.is_archived).length === 0
              ? 'No habits yet'
              : 'Nothing scheduled for this day'}
          </p>
          <p className="mt-1 text-sm" style={{ color: 'var(--th-muted)' }}>
            Add daily habits with checkboxes, digits (like weight), or text logs.
          </p>
          {!isReadOnly && (
            <button
              type="button"
              onClick={onAddHabit}
              className="th-btn-primary mt-4 inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-medium"
            >
              <Plus className="h-4 w-4" />
              Add habit
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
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
                key={habit.id}
                habit={habit}
                entry={entry}
                streak={streak.current}
                previousNumeric={previousNumeric}
                selectedDate={selectedDate}
                emojiStyle={emojiStyle}
                staggerIndex={idx + 1}
                isReadOnly={isReadOnly}
                onSaveEntry={onSaveEntry}
                onClearEntry={onClearEntry}
                onEdit={() => onEditHabit(habit)}
              />
            )
          })}

          {/* Add Habit button cleanly at the bottom of the habits group */}
          {!isReadOnly && (
            <button
              type="button"
              onClick={onAddHabit}
              className="th-card th-card-interactive th-press flex w-full items-center justify-center gap-2 border-dashed py-3.5 text-sm font-medium"
              style={{ color: 'var(--th-muted)' }}
            >
              <Plus className="h-4 w-4" />
              Add new habit
            </button>
          )}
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
  isReadOnly: boolean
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
  isReadOnly,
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
  const [justChecked, setJustChecked] = useState(false)

  useEffect(() => {
    setNumDraft(
      entry?.numeric_value !== null && entry?.numeric_value !== undefined
        ? String(entry.numeric_value)
        : ''
    )
    setTextDraft(entry?.text_value ?? '')
    setEditingText(false)
  }, [entry?.numeric_value, entry?.text_value, selectedDate])

  const logged = isEntryLogged(habit, entry)
  const targetMet = isEntryCompleted(habit, entry)
  const hasEmoji = Boolean(habit.emoji && habit.emoji.trim().length > 0)

  async function toggleCheckbox() {
    if (isReadOnly) return
    setSaving(true)
    try {
      if (logged) {
        await onClearEntry(habit.id, selectedDate)
      } else {
        setJustChecked(true)
        window.setTimeout(() => setJustChecked(false), 320)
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
    if (isReadOnly) return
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
    if (isReadOnly) return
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
      className={`th-card th-card-enter group p-4 ${
        isReadOnly ? 'opacity-90' : 'th-card-interactive'
      }`}
      style={{ '--stagger': staggerIndex } as CSSProperties}
    >
      <div className="flex items-start gap-3.5">
        {/* Left icon / checkbox control */}
        {habit.entry_type === 'checkbox' ? (
          <button
            type="button"
            disabled={saving || isReadOnly}
            onClick={toggleCheckbox}
            aria-label={
              isReadOnly
                ? `${habit.name}: ${logged ? 'completed' : 'not completed'} (past day locked)`
                : `Mark ${habit.name} as ${logged ? 'incomplete' : 'complete'}`
            }
            className={`relative mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              isReadOnly ? 'cursor-default' : 'th-press'
            } ${justChecked ? 'th-check-pop' : ''} ${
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
                  className={`text-xl leading-none ${emojiStyle === 'grayscale' ? 'emoji-grayscale' : ''} ${
                    logged ? 'opacity-90' : ''
                  }`}
                >
                  {habit.emoji}
                </span>
                {logged && (
                  <span
                    className="absolute -right-1 -bottom-1 flex h-4.5 w-4.5 items-center justify-center rounded-full text-white shadow-xs"
                    style={{ backgroundColor: habit.color }}
                  >
                    <Check className="h-2.5 w-2.5 stroke-[3.5]" />
                  </span>
                )}
              </>
            ) : (
              logged && <Check className="h-4.5 w-4.5 stroke-[3]" />
            )}
          </button>
        ) : (
          <div
            className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border"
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
                className={`text-xl leading-none ${emojiStyle === 'grayscale' ? 'emoji-grayscale' : ''}`}
              >
                {habit.emoji}
              </span>
            ) : habit.entry_type === 'number' ? (
              <Hash className="h-4.5 w-4.5" />
            ) : (
              <Type className="h-4.5 w-4.5" />
            )}
          </div>
        )}

        {/* Main content */}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  className={`truncate text-[15px] font-semibold tracking-tight sm:text-base ${
                    habit.entry_type === 'checkbox' && logged ? 'line-through opacity-50' : ''
                  }`}
                  style={{ color: 'var(--th-text)' }}
                >
                  {habit.name}
                </h3>
                {streak > 0 && (
                  <span
                    className="th-surface-alt font-mono-nums inline-flex items-center gap-0.5 rounded-full px-2.5 py-0.5 text-xs font-medium"
                    style={{ color: 'var(--th-muted)' }}
                  >
                    <Flame className="h-3.5 w-3.5 text-amber-500" />
                    {streak}d
                  </span>
                )}
              </div>
              {habit.description && (
                <p className="mt-0.5 text-[13px]" style={{ color: 'var(--th-muted)' }}>
                  {habit.description}
                </p>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {habit.reminder_times.length > 0 && (
                <span
                  className="th-surface-alt font-mono-nums hidden items-center gap-1 rounded-full px-2.5 py-1 text-xs sm:inline-flex"
                  style={{ color: 'var(--th-muted)' }}
                >
                  <Clock className="h-3 w-3" />
                  {formatTime12h(habit.reminder_times[0])}
                  {habit.reminder_times.length > 1 ? ` +${habit.reminder_times.length - 1}` : ''}
                </span>
              )}
              {!isReadOnly && (
                <button
                  type="button"
                  onClick={onEdit}
                  aria-label={`Edit ${habit.name}`}
                  className="th-press rounded-full p-1.5 opacity-60 hover:opacity-100"
                  style={{ color: 'var(--th-muted)' }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Mobile reminder times */}
          {habit.reminder_times.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5 sm:hidden">
              {habit.reminder_times.map((t) => (
                <span
                  key={t}
                  className="th-surface-alt font-mono-nums inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px]"
                  style={{ color: 'var(--th-muted)' }}
                >
                  <Clock className="h-3 w-3" />
                  {formatTime12h(t)}
                </span>
              ))}
            </div>
          )}

          {/* Numeric entry control (read-only on past days) */}
          {habit.entry_type === 'number' && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {isReadOnly ? (
                <span
                  className="th-surface-alt font-mono-nums inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm font-medium"
                  style={{
                    borderColor: 'var(--th-border)',
                    color: logged ? 'var(--th-text)' : 'var(--th-muted)',
                  }}
                >
                  {logged
                    ? `${entry?.numeric_value}${habit.unit ? ` ${habit.unit}` : ''}`
                    : 'Not logged'}
                </span>
              ) : (
                <>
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
                      className="th-input font-mono-nums w-36 py-2 pr-14 pl-3.5 text-sm font-medium"
                    />
                    {habit.unit && (
                      <span
                        className="pointer-events-none absolute right-3 text-xs font-medium"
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
                      className="th-btn-primary rounded-full px-4 py-2 text-xs font-medium disabled:opacity-40"
                    >
                      {saving ? '...' : 'Log'}
                    </button>
                  )}
                </>
              )}

              {habit.target_value !== null && (
                <span
                  className={`font-mono-nums text-xs ${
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
                <span className="font-mono-nums text-xs" style={{ color: 'var(--th-muted)' }}>
                  ({delta > 0 ? `+${delta}` : delta}
                  {habit.unit ? ` ${habit.unit}` : ''} vs prev)
                </span>
              )}
            </div>
          )}

          {/* Text entry control (read-only on past days) */}
          {habit.entry_type === 'text' && (
            <div className="mt-3">
              {isReadOnly ? (
                <div
                  className="th-surface-alt w-full rounded-xl border px-3.5 py-2.5 text-[13px] leading-relaxed"
                  style={{
                    borderColor: 'var(--th-border)',
                    color: logged ? 'var(--th-text)' : 'var(--th-muted)',
                  }}
                >
                  {logged ? entry?.text_value : 'No note logged'}
                </div>
              ) : !editingText && logged ? (
                <button
                  type="button"
                  onClick={() => setEditingText(true)}
                  className="th-surface-alt w-full rounded-xl border px-3.5 py-2.5 text-left text-[13px] leading-relaxed transition hover:opacity-90"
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
                    className="th-input flex-1 px-3.5 py-2 text-sm"
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void saveText()}
                      className="th-btn-primary rounded-full px-4 py-2 text-xs font-medium disabled:opacity-40"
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
                        className="rounded-full px-3 py-2 text-xs"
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
