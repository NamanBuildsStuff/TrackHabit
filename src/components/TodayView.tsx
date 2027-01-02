import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Lock,
  Moon,
  Pencil,
  Plus,
  Sun,
  Sunrise,
  Sunset,
  type LucideIcon,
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
import {
  playAllCompleteFeedback,
  playHabitCompleteFeedback,
  playHabitUncheckFeedback,
  playSwipeTickFeedback,
  triggerHabitTickHaptic,
} from '../lib/feedback'
import { HabitIconBadge } from '../lib/habitIcons'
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

type TimeBucketId = 'morning' | 'afternoon' | 'evening' | 'night' | 'anytime'

const TIME_BUCKETS: Array<{ id: TimeBucketId; label: string; icon: LucideIcon }> = [
  { id: 'morning', label: 'Morning', icon: Sunrise },
  { id: 'afternoon', label: 'Afternoon', icon: Sun },
  { id: 'evening', label: 'Evening', icon: Sunset },
  { id: 'night', label: 'Night', icon: Moon },
  { id: 'anytime', label: 'Anytime', icon: Clock },
]

function getHabitTimeBucket(habit: Habit): TimeBucketId {
  const firstTime = habit.reminder_times[0]
  if (!firstTime) return 'anytime'
  const hour = Number(firstTime.split(':')[0])
  if (Number.isNaN(hour)) return 'anytime'
  if (hour >= 5 && hour < 12) return 'morning'
  if (hour >= 12 && hour < 17) return 'afternoon'
  if (hour >= 17 && hour < 21) return 'evening'
  return 'night'
}

// Micro-confetti burst radiating 360° directly over and around the completion tick mark
const CONFETTI_PIECES = [
  { cx: '0px', cy: '-34px', cr: '-95deg', color: '#10b981', w: 6, h: 3 },
  { cx: '18px', cy: '-30px', cr: '135deg', color: '#f59e0b', w: 5, h: 4 },
  { cx: '-18px', cy: '-30px', cr: '-135deg', color: '#38bdf8', w: 5, h: 4 },
  { cx: '32px', cy: '-16px', cr: '150deg', color: '#34d399', w: 6, h: 3 },
  { cx: '-32px', cy: '-16px', cr: '-150deg', color: '#f43f5e', w: 6, h: 3 },
  { cx: '36px', cy: '2px', cr: '115deg', color: '#a78bfa', w: 5, h: 3 },
  { cx: '-36px', cy: '2px', cr: '-115deg', color: '#fbbf24', w: 5, h: 3 },
  { cx: '26px', cy: '18px', cr: '140deg', color: '#10b981', w: 5, h: 3 },
  { cx: '-26px', cy: '18px', cr: '-140deg', color: '#60a5fa', w: 5, h: 3 },
  { cx: '10px', cy: '24px', cr: '95deg', color: '#f59e0b', w: 4, h: 4 },
  { cx: '-10px', cy: '24px', cr: '-95deg', color: '#34d399', w: 4, h: 4 },
  { cx: '12px', cy: '-14px', cr: '80deg', color: '#6ee7b7', w: 4, h: 4 },
  { cx: '-12px', cy: '-14px', cr: '-80deg', color: '#fb7185', w: 4, h: 4 },
  { cx: '0px', cy: '-20px', cr: '120deg', color: '#fde047', w: 5, h: 3 },
]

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
  const [editMode, setEditMode] = useState(false)
  const [celebrating, setCelebrating] = useState(false)
  const [confettiKey, setConfettiKey] = useState(0)
  const [barImpactReady, setBarImpactReady] = useState(false)
  const [viewMonth, setViewMonth] = useState<{ year: number; monthIndex: number }>(() => {
    const d = parseDateKey(selectedDate)
    return { year: d.getFullYear(), monthIndex: d.getMonth() }
  })

  // Unified Pointer swipe state for Calendar card (touch, pen, and mouse drag)
  const calSwipeRef = useRef<{
    pointerId: number
    x: number
    y: number
    t: number
    axis: 'none' | 'x' | 'y'
  } | null>(null)
  const suppressCalClickUntilRef = useRef(0)
  const [calDragX, setCalDragX] = useState(0)
  const [calSwipeAnim, setCalSwipeAnim] = useState<{ dir: 'left' | 'right'; seq: number } | null>(null)

  // Unified Pointer swipe state for Day-to-Day browsing on the habits area
  const daySwipeRef = useRef<{
    pointerId: number
    x: number
    y: number
    t: number
    axis: 'none' | 'x' | 'y'
  } | null>(null)
  const suppressCardClickUntilRef = useRef(0)
  const [dayDragX, setDayDragX] = useState(0)

  useEffect(() => {
    const d = parseDateKey(selectedDate)
    setViewMonth({ year: d.getFullYear(), monthIndex: d.getMonth() })
    if (selectedDate !== today) {
      setEditMode(false)
      setCelebrating(false)
    }
  }, [selectedDate, today])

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

  const groupedHabits = useMemo(() => {
    const byBucket = new Map<TimeBucketId, Habit[]>()
    for (const h of scheduledHabits) {
      const bucket = getHabitTimeBucket(h)
      const list = byBucket.get(bucket) ?? []
      list.push(h)
      byBucket.set(bucket, list)
    }
    return TIME_BUCKETS.map((b) => ({
      ...b,
      items: byBucket.get(b.id) ?? [],
    })).filter((g) => g.items.length > 0)
  }, [scheduledHabits])

  const completedCount = useMemo(() => {
    return scheduledHabits.filter((h) => isEntryLogged(h, entryByHabit.get(h.id))).length
  }, [scheduledHabits, entryByHabit])

  const allCompleted = scheduledHabits.length > 0 && completedCount === scheduledHabits.length
  const progressPct =
    scheduledHabits.length > 0 ? Math.round((completedCount / scheduledHabits.length) * 100) : 0

  // Trigger tick pop + confetti OVER/AROUND the tick + congratulatory jingle right when the progress bar hits 100%
  const prevStateRef = useRef<{ date: string; allDone: boolean }>({
    date: selectedDate,
    allDone: allCompleted,
  })

  useEffect(() => {
    const prev = prevStateRef.current
    const transitionedOnToday =
      prev.date === selectedDate && !isReadOnly && !prev.allDone && allCompleted

    prevStateRef.current = { date: selectedDate, allDone: allCompleted }

    if (!allCompleted) {
      setBarImpactReady(false)
      setCelebrating(false)
      setConfettiKey(0)
      return
    }

    if (transitionedOnToday) {
      // Wait until the 380ms progress bar reaches the end before popping the tick & bursting confetti
      setBarImpactReady(false)
      setConfettiKey(0)
      let endCelebrateTimer: number | undefined
      let clearConfettiTimer: number | undefined
      const impactTimer = window.setTimeout(() => {
        setBarImpactReady(true)
        setConfettiKey((k) => k + 1)
        playAllCompleteFeedback()
        setCelebrating(true)
        clearConfettiTimer = window.setTimeout(() => setConfettiKey(0), 950)
        endCelebrateTimer = window.setTimeout(() => setCelebrating(false), 2600)
      }, 360)

      return () => {
        window.clearTimeout(impactTimer)
        if (clearConfettiTimer !== undefined) window.clearTimeout(clearConfettiTimer)
        if (endCelebrateTimer !== undefined) window.clearTimeout(endCelebrateTimer)
      }
    }

    // Already completed on initial load or when viewing a past completed date
    setConfettiKey(0)
    setBarImpactReady(true)
  }, [allCompleted, isReadOnly, selectedDate])

  const greetingLine = getTimeGreeting()
  const resolvedName = displayName.trim() || 'there'

  const canGoNextWeek = calendarWeek[6] < today
  const canGoNextMonth =
    viewMonth.year < todayDate.getFullYear() ||
    (viewMonth.year === todayDate.getFullYear() && viewMonth.monthIndex < todayDate.getMonth())

  function handlePrevNav(fromSwipe = false) {
    if (fromSwipe) {
      playSwipeTickFeedback()
      setCalSwipeAnim((prev) => ({ dir: 'left', seq: (prev?.seq ?? 0) + 1 }))
    }
    if (calendarExpanded) {
      setViewMonth((prev) => shiftMonth(prev.year, prev.monthIndex, -1))
    } else {
      onSelectDate(addDays(selectedDate, -7))
    }
  }

  function handleNextNav(fromSwipe = false) {
    if (calendarExpanded) {
      if (!canGoNextMonth) return
      if (fromSwipe) {
        playSwipeTickFeedback()
        setCalSwipeAnim((prev) => ({ dir: 'right', seq: (prev?.seq ?? 0) + 1 }))
      }
      setViewMonth((prev) => shiftMonth(prev.year, prev.monthIndex, 1))
    } else {
      if (!canGoNextWeek) return
      if (fromSwipe) {
        playSwipeTickFeedback()
        setCalSwipeAnim((prev) => ({ dir: 'right', seq: (prev?.seq ?? 0) + 1 }))
      }
      const next = addDays(selectedDate, 7)
      onSelectDate(next > today ? today : next)
    }
  }

  // Calendar swipe handlers (left = next week/month, right = previous week/month)
  function handleCalendarPointerDown(e: PointerEvent<HTMLElement>) {
    e.stopPropagation()
    if (!e.isPrimary) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    calSwipeRef.current = {
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      t: Date.now(),
      axis: 'none',
    }
  }

  function handleCalendarPointerMove(e: PointerEvent<HTMLElement>) {
    e.stopPropagation()
    const st = calSwipeRef.current
    if (!st || e.pointerId !== st.pointerId) return
    const dx = e.clientX - st.x
    const dy = e.clientY - st.y

    if (st.axis === 'none') {
      // Bail out quickly to vertical scroll if vertical drift appears first
      if (Math.abs(dy) >= 14 && Math.abs(dx) < Math.abs(dy) * 2.0) {
        st.axis = 'y'
        return
      }
      if (Math.abs(dx) < 20) return
      if (Math.abs(dx) > Math.abs(dy) * 2.0) {
        st.axis = 'x'
        suppressCalClickUntilRef.current = Date.now() + 360
        try {
          e.currentTarget.setPointerCapture(e.pointerId)
        } catch {
          // Ignore if capture unsupported
        }
      } else {
        st.axis = 'y'
        return
      }
    }
    if (st.axis !== 'x') return

    suppressCalClickUntilRef.current = Date.now() + 360
    const effectiveDx = dx > 0 ? Math.max(0, dx - 20) : Math.min(0, dx + 20)
    const canAdvance = calendarExpanded ? canGoNextMonth : canGoNextWeek
    const resistance = effectiveDx < 0 && !canAdvance ? 0.2 : 0.6
    const clamped = Math.max(-72, Math.min(72, effectiveDx * resistance))
    setCalDragX(clamped)
  }

  function handleCalendarPointerUp(e: PointerEvent<HTMLElement>) {
    e.stopPropagation()
    const st = calSwipeRef.current
    if (!st || e.pointerId !== st.pointerId) return
    calSwipeRef.current = null
    setCalDragX(0)
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId)
      }
    } catch {
      // Ignore
    }
    if (st.axis !== 'x') return

    suppressCalClickUntilRef.current = Date.now() + 360
    const dx = e.clientX - st.x
    const dy = e.clientY - st.y
    const dt = Math.max(1, Date.now() - st.t)
    const velocity = Math.abs(dx) / dt
    const horizontalEnough = Math.abs(dx) > Math.abs(dy) * 1.8
    const triggered =
      horizontalEnough && (Math.abs(dx) >= 88 || (Math.abs(dx) >= 62 && velocity > 0.55))

    if (!triggered) return
    if (dx > 0) {
      handlePrevNav(true)
    } else {
      handleNextNav(true)
    }
  }

  function handleCalendarPointerCancel(e: PointerEvent<HTMLElement>) {
    if (calSwipeRef.current?.pointerId === e.pointerId) {
      calSwipeRef.current = null
      setCalDragX(0)
    }
  }

  // Day-to-day horizontal swipe on the habits section (swipe right = prev day, swipe left = next day)
  function handleDayAreaPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const target = e.target as HTMLElement | null
    if (target?.closest('input, textarea, select')) return
    daySwipeRef.current = {
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      t: Date.now(),
      axis: 'none',
    }
  }

  function handleDayAreaPointerMove(e: PointerEvent<HTMLDivElement>) {
    const st = daySwipeRef.current
    if (!st || e.pointerId !== st.pointerId) return
    const dx = e.clientX - st.x
    const dy = e.clientY - st.y

    if (st.axis === 'none') {
      // Strongly prefer vertical page scrolling to prevent accidental swipes
      if (Math.abs(dy) >= 14 && Math.abs(dx) < Math.abs(dy) * 2.2) {
        st.axis = 'y'
        return
      }
      if (Math.abs(dx) < 28) return
      if (Math.abs(dx) > Math.abs(dy) * 2.2) {
        st.axis = 'x'
        suppressCardClickUntilRef.current = Date.now() + 360
        try {
          e.currentTarget.setPointerCapture(e.pointerId)
        } catch {
          // Ignore
        }
      } else {
        st.axis = 'y'
        return
      }
    }
    if (st.axis !== 'x') return

    suppressCardClickUntilRef.current = Date.now() + 360
    const effectiveDx = dx > 0 ? Math.max(0, dx - 28) : Math.min(0, dx + 28)
    const canGoNextDay = selectedDate < today
    const resistance = effectiveDx < 0 && !canGoNextDay ? 0.16 : 0.45
    setDayDragX(Math.max(-56, Math.min(56, effectiveDx * resistance)))
  }

  function handleDayAreaPointerUp(e: PointerEvent<HTMLDivElement>) {
    const st = daySwipeRef.current
    if (!st || e.pointerId !== st.pointerId) return
    daySwipeRef.current = null
    setDayDragX(0)
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId)
      }
    } catch {
      // Ignore
    }
    if (st.axis !== 'x') return

    suppressCardClickUntilRef.current = Date.now() + 360
    const dx = e.clientX - st.x
    const dy = e.clientY - st.y
    const dt = Math.max(1, Date.now() - st.t)
    const velocity = Math.abs(dx) / dt
    const horizontalEnough = Math.abs(dx) > Math.abs(dy) * 2.0
    const triggered =
      horizontalEnough && (Math.abs(dx) >= 110 || (Math.abs(dx) >= 80 && velocity > 0.65))

    if (!triggered) return
    if (dx > 0) {
      playSwipeTickFeedback()
      onSelectDate(addDays(selectedDate, -1))
    } else if (selectedDate < today) {
      playSwipeTickFeedback()
      onSelectDate(addDays(selectedDate, 1))
    }
  }

  function handleDayAreaPointerCancel(e: PointerEvent<HTMLDivElement>) {
    if (daySwipeRef.current?.pointerId === e.pointerId) {
      daySwipeRef.current = null
      setDayDragX(0)
    }
  }

  const dayRingStats = useMemo(() => {
    const map = new Map<string, { ratio: number; dayAllDone: boolean; dayNum: number }>()
    for (const row of monthWeeks) {
      for (const cell of row) {
        const dayKey = cell.dateKey
        const d = parseDateKey(dayKey)
        const isFuture = dayKey > today
        if (isFuture) {
          map.set(dayKey, { ratio: 0, dayAllDone: false, dayNum: d.getDate() })
          continue
        }
        const dayScheduled = habits.filter((h) => isHabitScheduledForDate(h, dayKey))
        const dayDone = dayScheduled.filter((h) =>
          isEntryLogged(h, entryLookup.get(`${h.id}:${dayKey}`))
        ).length
        const ratio = dayScheduled.length > 0 ? Math.min(1, dayDone / dayScheduled.length) : 0
        const dayAllDone = dayScheduled.length > 0 && dayDone === dayScheduled.length
        map.set(dayKey, { ratio, dayAllDone, dayNum: d.getDate() })
      }
    }
    return map
  }, [monthWeeks, habits, entryLookup, today])

  function renderDayCell(dayKey: string, inCurrentMonth = true, rowOpen = true) {
    const isSelected = dayKey === selectedDate
    const isFuture = dayKey > today
    const stats = dayRingStats.get(dayKey)
    const ratio = stats?.ratio ?? 0
    const dayAllDone = stats?.dayAllDone ?? false
    const dayNum = stats?.dayNum ?? parseDateKey(dayKey).getDate()
    const dashOffset = RING_CIRCUMFERENCE * (1 - ratio)
    const dimOutOfMonth = calendarExpanded && !inCurrentMonth

    return (
      <button
        key={dayKey}
        type="button"
        disabled={isFuture || !rowOpen}
        tabIndex={rowOpen && !isFuture ? 0 : -1}
        onClick={() => {
          if (Date.now() < suppressCalClickUntilRef.current) return
          onSelectDate(dayKey)
        }}
        className={`group flex flex-col items-center py-1.5 outline-none transition-opacity duration-200 disabled:cursor-default ${
          isFuture ? 'opacity-30' : dimOutOfMonth ? 'opacity-35' : 'opacity-100'
        }`}
      >
        <div className="relative flex h-11 w-11 items-center justify-center">
          <svg viewBox="0 0 40 40" className="h-11 w-11 -rotate-90" aria-hidden="true">
            <circle
              cx="20"
              cy="20"
              r={RING_RADIUS}
              fill="none"
              stroke="var(--th-ring-track)"
              strokeWidth="4.25"
            />
            {ratio > 0 && (
              <circle
                cx="20"
                cy="20"
                r={RING_RADIUS}
                fill="none"
                stroke={dayAllDone ? '#10b981' : 'var(--th-ring)'}
                strokeWidth="4.25"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={dashOffset}
                className="th-ring-arc"
              />
            )}
          </svg>

          <span
            className={`font-mono-nums absolute text-[13px] transition-opacity duration-200 ${
              isSelected ? 'font-bold opacity-100' : 'font-medium opacity-80 group-hover:opacity-100'
            }`}
            style={{ color: 'var(--th-text)' }}
          >
            {dayNum}
          </span>

          {dayAllDone && (
            <span
              title="All habits completed"
              className="absolute top-0.5 right-0.5 h-2 w-2 rounded-full bg-emerald-500"
              style={{ boxShadow: '0 0 0 1.5px var(--th-surface)' }}
            />
          )}
        </div>
      </button>
    )
  }

  let runningStagger = 0

  return (
    <div className="space-y-6">
      {/* Minimalistic Editorial Greeting Header (morphs to Congratulations on 100% completion) */}
      <section className="pt-1">
        <h1
          key={celebrating ? 'congrats' : 'normal'}
          className="th-greeting-swap text-[30px] leading-[1.12] font-semibold tracking-[-0.03em] sm:text-[34px]"
          style={{ color: 'var(--th-text)' }}
        >
          <span
            className={`block font-normal ${celebrating ? 'text-emerald-500 opacity-100' : 'opacity-80'}`}
          >
            {celebrating ? 'Congratulations,' : greetingLine}
          </span>
          <span className="block">{resolvedName}</span>
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <p className="text-sm font-medium" style={{ color: 'var(--th-muted)' }}>
            {celebrating ? 'All habits completed for today!' : formatFullDate(selectedDate)}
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

      {/* Expandable Activity Ring Calendar Card (supports left/right swipe across touch & pointer) */}
      <section
        onPointerDown={handleCalendarPointerDown}
        onPointerMove={handleCalendarPointerMove}
        onPointerUp={handleCalendarPointerUp}
        onPointerCancel={handleCalendarPointerCancel}
        className="th-card th-card-enter touch-pan-y select-none p-4 sm:p-5"
        style={{ '--stagger': 0 } as CSSProperties}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleCalendarExpanded}
              aria-expanded={calendarExpanded}
              aria-label={calendarExpanded ? 'Collapse month calendar' : 'Expand full month calendar'}
              className="th-press -ml-2 inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-base font-semibold tracking-tight outline-none sm:text-lg"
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
                className="th-surface-alt th-press rounded-full px-3 py-1 text-xs font-medium outline-none"
                style={{ color: 'var(--th-text)' }}
              >
                Today
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handlePrevNav(false)}
              aria-label={calendarExpanded ? 'Previous month' : 'Previous week'}
              className="th-btn-secondary flex h-9 w-9 items-center justify-center rounded-full outline-none"
              style={{ color: 'var(--th-muted)' }}
            >
              <ChevronLeft className="h-4.5 w-4.5" />
            </button>
            <button
              type="button"
              onClick={() => handleNextNav(false)}
              disabled={calendarExpanded ? !canGoNextMonth : !canGoNextWeek}
              aria-label={calendarExpanded ? 'Next month' : 'Next week'}
              className="th-btn-secondary flex h-9 w-9 items-center justify-center rounded-full outline-none disabled:opacity-30"
              style={{ color: 'var(--th-muted)' }}
            >
              <ChevronRight className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>

        {/* M T W T F S S weekday header */}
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

        {/* Unified Mon–Sun Activity Ring rows (tracks horizontal touch drag & directional slide) */}
        <div className="overflow-hidden">
          <div
            key={calSwipeAnim ? `cal-${calSwipeAnim.seq}` : 'cal-static'}
            className={
              calSwipeAnim
                ? calSwipeAnim.dir === 'right'
                  ? 'th-swipe-from-right'
                  : 'th-swipe-from-left'
                : ''
            }
            style={{
              transform: calDragX !== 0 ? `translate3d(${calDragX}px, 0, 0)` : undefined,
              transition: calDragX === 0 ? 'transform 220ms var(--th-ease-spring)' : 'none',
            }}
          >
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
        </div>

        {/* Slim progress bar with confetti bursting over & around the tick right as the bar hits 100% */}
        <div
          className="mt-3.5 flex items-center gap-3 border-t pt-3"
          style={{ borderColor: 'var(--th-border)' }}
        >
          <div className="relative flex-1">
            <div className="th-surface-alt h-1 w-full overflow-hidden rounded-full">
              <div
                className="h-full rounded-full transition-all duration-[380ms] ease-out"
                style={{
                  width: `${progressPct}%`,
                  backgroundColor: isReadOnly
                    ? '#71717a'
                    : allCompleted
                      ? '#10b981'
                      : 'var(--th-accent)',
                }}
              />
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {allCompleted && barImpactReady && (
              <span className="relative inline-flex h-4 w-4 items-center justify-center">
                <span
                  aria-label="All habits completed"
                  className={`th-check-pop inline-flex h-4 w-4 items-center justify-center rounded-full text-white ${
                    isReadOnly ? 'bg-zinc-500' : 'bg-emerald-500'
                  }`}
                >
                  <Check className="h-2.5 w-2.5 stroke-[3.25]" />
                </span>

                {/* Confetti particles burst directly over and around the completion tick */}
                {!isReadOnly && confettiKey > 0 && (
                  <span
                    key={confettiKey}
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-1/2 z-20"
                  >
                    {CONFETTI_PIECES.map((p, idx) => (
                      <span
                        key={idx}
                        className="th-confetti-piece rounded-full"
                        style={
                          {
                            width: `${p.w}px`,
                            height: `${p.h}px`,
                            backgroundColor: p.color,
                            '--cx': p.cx,
                            '--cy': p.cy,
                            '--cr': p.cr,
                          } as CSSProperties
                        }
                      />
                    ))}
                  </span>
                )}
              </span>
            )}
            <span
              className={`font-mono-nums text-xs font-medium ${
                allCompleted && barImpactReady && !isReadOnly
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : ''
              }`}
              style={
                !(allCompleted && barImpactReady && !isReadOnly)
                  ? { color: 'var(--th-muted)' }
                  : undefined
              }
            >
              {completedCount}/{scheduledHabits.length}
            </span>
          </div>
        </div>
      </section>

      {/* Habits Section (grouped by alert time; supports left/right day swipe) */}
      <div
        onPointerDown={handleDayAreaPointerDown}
        onPointerMove={handleDayAreaPointerMove}
        onPointerUp={handleDayAreaPointerUp}
        onPointerCancel={handleDayAreaPointerCancel}
        className="touch-pan-y"
        style={{
          transform: dayDragX !== 0 ? `translate3d(${dayDragX}px, 0, 0)` : undefined,
          transition: dayDragX === 0 ? 'transform 220ms var(--th-ease-spring)' : 'none',
        }}
      >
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
              className="th-btn-primary mt-4 inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-medium outline-none"
            >
              <Plus className="h-4 w-4" />
              Add habit
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Top Habits row with single Edit / Done toggle */}
          <div className="flex items-center justify-between px-1">
            <span
              className="text-xs font-semibold tracking-wider uppercase"
              style={{ color: 'var(--th-muted)' }}
            >
              {editMode ? 'Tap any habit to edit' : isReadOnly ? 'Past Habits' : 'Today’s Habits'}
            </span>
            {!isReadOnly && (
              <button
                type="button"
                onClick={() => setEditMode((v) => !v)}
                className="th-press inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium outline-none"
                style={
                  editMode
                    ? { backgroundColor: 'var(--th-accent)', color: 'var(--th-accent-fg)' }
                    : { color: 'var(--th-muted)' }
                }
              >
                {!editMode && <Pencil className="h-3 w-3" />}
                {editMode ? 'Done' : 'Edit'}
              </button>
            )}
          </div>

          {groupedHabits.map((group) => {
            const GroupIcon = group.icon
            const groupDone = group.items.filter((h) =>
              isEntryLogged(h, entryByHabit.get(h.id))
            ).length
            const groupAllDone = groupDone === group.items.length

            return (
              <div key={group.id} className="space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <div
                    className="inline-flex items-center gap-1.5 text-xs font-medium"
                    style={{ color: 'var(--th-muted)' }}
                  >
                    <GroupIcon className="h-3.5 w-3.5 stroke-[2]" />
                    <span>{group.label}</span>
                  </div>
                  <span
                    className={`font-mono-nums text-[11px] font-medium ${
                      groupAllDone && !isReadOnly ? 'text-emerald-600 dark:text-emerald-400' : ''
                    }`}
                    style={
                      !(groupAllDone && !isReadOnly)
                        ? { color: 'var(--th-muted)', opacity: 0.75 }
                        : undefined
                    }
                  >
                    {groupDone}/{group.items.length}
                  </span>
                </div>

                {group.items.map((habit) => {
                  runningStagger += 1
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
                          .sort((a, b) => b.entry_date.localeCompare(a.entry_date))[0]
                          ?.numeric_value ?? null
                      : null

                  const alreadyLogged = isEntryLogged(habit, entry)
                  const willCompleteAll =
                    !alreadyLogged && completedCount + 1 === scheduledHabits.length

                  return (
                    <HabitCard
                      key={habit.id}
                      habit={habit}
                      entry={entry}
                      streak={streak.current}
                      previousNumeric={previousNumeric}
                      selectedDate={selectedDate}
                      emojiStyle={emojiStyle}
                      staggerIndex={runningStagger}
                      isReadOnly={isReadOnly}
                      editMode={editMode}
                      willCompleteAll={willCompleteAll}
                      suppressClickUntilRef={suppressCardClickUntilRef}
                      onSaveEntry={onSaveEntry}
                      onClearEntry={onClearEntry}
                      onEdit={() => onEditHabit(habit)}
                    />
                  )
                })}
              </div>
            )
          })}

          {/* Add Habit button cleanly at the bottom of the habits group */}
          {!isReadOnly && (
            <button
              type="button"
              onClick={onAddHabit}
              className="th-card th-card-interactive th-press flex w-full items-center justify-center gap-2 border-dashed py-3.5 text-sm font-medium outline-none"
              style={{ color: 'var(--th-muted)' }}
            >
              <Plus className="h-4 w-4" />
              Add new habit
            </button>
          )}
        </div>
      )}
      </div>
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
  editMode: boolean
  willCompleteAll: boolean
  suppressClickUntilRef: { current: number }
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
  editMode,
  willCompleteAll,
  suppressClickUntilRef,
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
  const [justCompleted, setJustCompleted] = useState(false)
  const numberInputRef = useRef<HTMLInputElement | null>(null)
  const textInputRef = useRef<HTMLInputElement | null>(null)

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

  function pulseAndDing() {
    setJustCompleted(true)
    window.setTimeout(() => setJustCompleted(false), 240)
    // Skip single ting when this completion triggers the full congratulatory jingle,
    // but still fire an immediate synchronous haptic on the tap gesture for mobile devices.
    if (willCompleteAll) {
      triggerHabitTickHaptic()
    } else {
      playHabitCompleteFeedback()
    }
  }

  async function toggleCheckbox() {
    if (isReadOnly || editMode) return
    setSaving(true)
    try {
      if (logged) {
        playHabitUncheckFeedback()
        await onClearEntry(habit.id, selectedDate)
      } else {
        pulseAndDing()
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
    if (isReadOnly || editMode) return
    const trimmed = numDraft.trim()
    setSaving(true)
    try {
      if (trimmed === '') {
        if (entry) {
          playHabitUncheckFeedback()
          await onClearEntry(habit.id, selectedDate)
        }
        return
      }
      const parsed = Number(trimmed)
      if (Number.isNaN(parsed)) return
      if (!logged) pulseAndDing()
      else playHabitCompleteFeedback()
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
    if (isReadOnly || editMode) return
    const trimmed = textDraft.trim()
    setSaving(true)
    try {
      if (trimmed === '') {
        if (entry) {
          playHabitUncheckFeedback()
          await onClearEntry(habit.id, selectedDate)
        }
      } else {
        if (!logged) pulseAndDing()
        else playHabitCompleteFeedback()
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

  const hasSubtitle =
    Boolean(habit.description?.trim()) ||
    habit.reminder_times.length > 0 ||
    (habit.entry_type === 'number' && (habit.target_value !== null || delta !== null))

  const showGreenState = logged && !editMode && !isReadOnly
  const showPastCompletedState = logged && isReadOnly
  const isCardInteractive = editMode || !isReadOnly

  function handleCardActivate() {
    if (Date.now() < suppressClickUntilRef.current) return
    if (saving) return
    if (editMode) {
      onEdit()
      return
    }
    if (isReadOnly) return
    if (habit.entry_type === 'checkbox') {
      void toggleCheckbox()
    } else if (habit.entry_type === 'number') {
      numberInputRef.current?.focus()
      numberInputRef.current?.select()
    } else if (habit.entry_type === 'text') {
      setEditingText((prev) => {
        const next = !prev
        if (next) {
          window.setTimeout(() => textInputRef.current?.focus(), 60)
        }
        return next
      })
    }
  }

  return (
    <div
      onClick={isCardInteractive ? handleCardActivate : undefined}
      role={isCardInteractive ? 'button' : undefined}
      tabIndex={isCardInteractive ? 0 : undefined}
      aria-pressed={!editMode && !isReadOnly && habit.entry_type === 'checkbox' ? logged : undefined}
      aria-label={
        editMode
          ? `Edit ${habit.name}`
          : !isReadOnly && habit.entry_type === 'checkbox'
            ? `Mark ${habit.name} as ${logged ? 'incomplete' : 'complete'}`
            : !isReadOnly && habit.entry_type === 'number'
              ? `Log ${habit.name} value`
              : !isReadOnly && habit.entry_type === 'text'
                ? `${editingText ? 'Close' : 'Edit'} ${habit.name} note`
                : undefined
      }
      onKeyDown={
        isCardInteractive
          ? (e) => {
              if (e.target !== e.currentTarget) return
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                handleCardActivate()
              }
            }
          : undefined
      }
      className={`th-card th-habit-card th-card-enter group px-4 py-3.5 outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
        isReadOnly
          ? `th-card-past ${showPastCompletedState ? 'th-card-past-completed' : ''}`
          : showGreenState
            ? 'th-card-completed'
            : ''
      } ${justCompleted ? 'scale-[1.012]' : ''} ${
        isCardInteractive
          ? 'th-card-interactive cursor-pointer select-none active:scale-[0.988]'
          : 'opacity-85'
      }`}
      style={{ '--stagger': staggerIndex } as CSSProperties}
    >
      {/* Main Horizontal Row: [Vector Logo (left)] — [Text (middle)] — [Checkbox / Input (right)] */}
      <div className={`relative z-10 flex items-center gap-3.5 ${isReadOnly ? 'grayscale-[0.9]' : ''}`}>
        <HabitIconBadge
          emoji={habit.emoji}
          entryType={habit.entry_type}
          color={habit.color}
          emojiStyle={isReadOnly ? 'grayscale' : emojiStyle}
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3
              className={`truncate text-[15px] font-semibold tracking-tight transition-opacity duration-200 ${
                !editMode && habit.entry_type === 'checkbox' && logged
                  ? 'line-through opacity-55'
                  : ''
              }`}
              style={{ color: isReadOnly ? 'var(--th-muted)' : 'var(--th-text)' }}
            >
              {habit.name}
            </h3>
            {streak > 0 && (
              <span
                className="th-surface-alt font-mono-nums inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-medium"
                style={{ color: 'var(--th-muted)' }}
              >
                <Flame className={`h-3 w-3 ${isReadOnly ? 'text-zinc-400' : 'text-amber-500'}`} />
                {streak}d
              </span>
            )}
          </div>

          {hasSubtitle && (
            <div className="mt-0.5 space-y-0.5">
              {habit.description && (
                <p className="truncate text-xs" style={{ color: 'var(--th-muted)' }}>
                  {habit.description}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px]">
                {habit.reminder_times.length > 0 && (
                  <span
                    className="font-mono-nums inline-flex items-center gap-1"
                    style={{ color: 'var(--th-muted)' }}
                  >
                    <Clock className="h-2.5 w-2.5" />
                    {formatTime12h(habit.reminder_times[0])}
                    {habit.reminder_times.length > 1 ? ` +${habit.reminder_times.length - 1}` : ''}
                  </span>
                )}

                {habit.entry_type === 'number' && habit.target_value !== null && (
                  <span
                    className={`font-mono-nums ${
                      logged && targetMet && !isReadOnly ? 'font-medium text-emerald-500' : ''
                    }`}
                    style={
                      !(logged && targetMet && !isReadOnly)
                        ? { color: 'var(--th-muted)' }
                        : undefined
                    }
                  >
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
                  <span className="font-mono-nums" style={{ color: 'var(--th-muted)' }}>
                    ({delta > 0 ? `+${delta}` : delta}
                    {habit.unit ? ` ${habit.unit}` : ''})
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right: Edit pill (in editMode) OR Checkbox / Numeric Input / Text Trigger */}
        <div className="shrink-0">
          {editMode ? (
            <span className="th-btn-secondary inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium">
              <Pencil className="h-3 w-3" />
              Edit
            </span>
          ) : habit.entry_type === 'checkbox' ? (
            <span
              aria-hidden="true"
              className={`flex h-7 w-7 items-center justify-center rounded-lg border-2 transition ${
                justCompleted ? 'th-check-pop' : ''
              }`}
              style={
                logged
                  ? {
                      backgroundColor: isReadOnly ? '#71717a' : '#10b981',
                      borderColor: isReadOnly ? '#71717a' : '#10b981',
                      color: '#ffffff',
                    }
                  : {
                      backgroundColor: 'transparent',
                      borderColor: 'var(--th-border-strong)',
                    }
              }
            >
              {logged && <Check className="h-4 w-4 stroke-[3]" />}
            </span>
          ) : habit.entry_type === 'number' ? (
            isReadOnly ? (
              <span
                className="th-surface-alt font-mono-nums inline-flex items-center rounded-xl border px-2.5 py-1.5 text-xs font-medium"
                style={{
                  borderColor: 'var(--th-border)',
                  color: logged ? 'var(--th-text)' : 'var(--th-muted)',
                }}
              >
                {logged
                  ? `${entry?.numeric_value}${habit.unit ? ` ${habit.unit}` : ''}`
                  : '—'}
              </span>
            ) : (
              <div
                className="flex items-center gap-1.5"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="relative flex items-center">
                  <input
                    ref={numberInputRef}
                    type="number"
                    step="any"
                    inputMode="decimal"
                    value={numDraft}
                    onChange={(e) => setNumDraft(e.target.value)}
                    onBlur={() => {
                      if (numericDirty) void saveNumber()
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void saveNumber()
                    }}
                    placeholder={previousNumeric !== null ? `${previousNumeric}` : '0'}
                    aria-label={`${habit.name} value`}
                    className="th-input font-mono-nums w-24 py-1.5 pr-9 pl-2.5 text-right text-sm font-medium sm:w-28 sm:pr-11"
                  />
                  {habit.unit && (
                    <span
                      className="pointer-events-none absolute right-2.5 text-[11px] font-medium"
                      style={{ color: 'var(--th-muted)' }}
                    >
                      {habit.unit}
                    </span>
                  )}
                </div>
                {numericDirty && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={(e) => {
                      e.stopPropagation()
                      void saveNumber()
                    }}
                    aria-label={`Save ${habit.name}`}
                    className="th-btn-primary flex h-8 w-8 items-center justify-center rounded-full outline-none"
                  >
                    <Check className="h-3.5 w-3.5 stroke-[2.75]" />
                  </button>
                )}
              </div>
            )
          ) : isReadOnly ? (
            <span
              className="th-surface-alt max-w-[130px] truncate rounded-xl border px-2.5 py-1.5 text-xs sm:max-w-[180px]"
              style={{
                borderColor: 'var(--th-border)',
                color: logged ? 'var(--th-text)' : 'var(--th-muted)',
              }}
            >
              {logged ? entry?.text_value : '—'}
            </span>
          ) : (
            <span
              className="th-btn-secondary inline-block max-w-[136px] truncate rounded-xl px-3 py-1.5 text-xs font-medium sm:max-w-[190px]"
              style={{ color: logged ? 'var(--th-text)' : 'var(--th-muted)' }}
            >
              {logged ? entry?.text_value : 'Write note'}
            </span>
          )}
        </div>
      </div>

      {/* Smooth animated inline text editor row */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="th-week-row relative z-10"
        data-open={!editMode && !isReadOnly && habit.entry_type === 'text' && editingText}
      >
        <div className="th-week-row-inner">
          <div
            className="mt-3 flex items-center gap-2 border-t pt-3"
            style={{ borderColor: 'var(--th-border)' }}
          >
            <input
              ref={textInputRef}
              type="text"
              maxLength={2000}
              value={textDraft}
              onChange={(e) => setTextDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void saveText()
                if (e.key === 'Escape') {
                  setTextDraft(entry?.text_value ?? '')
                  setEditingText(false)
                }
              }}
              placeholder="Write a quick note..."
              className="th-input flex-1 px-3 py-2 text-sm"
            />
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveText()}
              className="th-btn-primary rounded-full px-3.5 py-2 text-xs font-medium outline-none disabled:opacity-40"
            >
              {saving ? '...' : 'Save'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
