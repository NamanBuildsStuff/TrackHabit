import type { Habit, HabitEntry } from '../types/habit'

export function toDateKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function getTodayKey(): string {
  return toDateKey(new Date())
}

export function addDays(dateKey: string, delta: number): string {
  const d = parseDateKey(dateKey)
  d.setDate(d.getDate() + delta)
  return toDateKey(d)
}

export function getDayOfWeek(dateKey: string): number {
  return parseDateKey(dateKey).getDay()
}

export function formatReadableDate(dateKey: string): string {
  const today = getTodayKey()
  if (dateKey === today) return 'Today'
  if (dateKey === addDays(today, -1)) return 'Yesterday'
  if (dateKey === addDays(today, 1)) return 'Tomorrow'
  return parseDateKey(dateKey).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

export function formatFullDate(dateKey: string): string {
  return parseDateKey(dateKey).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

export function formatShortChartDate(dateKey: string): string {
  return parseDateKey(dateKey).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  })
}

export function normalizeTime(time: string): string {
  // Supabase time columns return HH:MM:SS; normalize to HH:MM
  const parts = time.split(':')
  if (parts.length >= 2) {
    return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}`
  }
  return time
}

export function formatTime12h(time24: string): string {
  const [hStr, mStr] = normalizeTime(time24).split(':')
  const h = Number(hStr)
  const m = Number(mStr)
  if (Number.isNaN(h) || Number.isNaN(m)) return time24
  const suffix = h >= 12 ? 'PM' : 'AM'
  const hour12 = h % 12 === 0 ? 12 : h % 12
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`
}

export function isHabitScheduledForDate(habit: Habit, dateKey: string): boolean {
  if (habit.is_archived) return false
  if (!habit.schedule_days || habit.schedule_days.length === 0) return true
  return habit.schedule_days.includes(getDayOfWeek(dateKey))
}

export function isEntryCompleted(habit: Habit, entry?: HabitEntry): boolean {
  if (!entry) return false
  if (habit.entry_type === 'checkbox') return entry.completed
  if (habit.entry_type === 'number') {
    if (entry.numeric_value === null || entry.numeric_value === undefined) return false
    if (habit.target_value === null || habit.target_value === undefined) return true
    if (habit.target_direction === 'at_least') return entry.numeric_value >= habit.target_value
    if (habit.target_direction === 'at_most') return entry.numeric_value <= habit.target_value
    return entry.numeric_value === habit.target_value
  }
  return Boolean(entry.text_value && entry.text_value.trim().length > 0)
}

export function isEntryLogged(habit: Habit, entry?: HabitEntry): boolean {
  if (!entry) return false
  if (habit.entry_type === 'checkbox') return entry.completed
  if (habit.entry_type === 'number') {
    return entry.numeric_value !== null && entry.numeric_value !== undefined
  }
  return Boolean(entry.text_value && entry.text_value.trim().length > 0)
}

export function calculateStreak(habit: Habit, entries: HabitEntry[], referenceDate = getTodayKey()): {
  current: number
  best: number
} {
  const entryMap = new Map<string, HabitEntry>()
  for (const e of entries) {
    if (e.habit_id === habit.id) {
      entryMap.set(e.entry_date, e)
    }
  }

  // Current streak: walk backward from referenceDate (allowing today to be pending if yesterday was logged)
  let current = 0
  let cursor = referenceDate
  const todayLogged = isEntryLogged(habit, entryMap.get(cursor))
  if (!todayLogged) {
    cursor = addDays(cursor, -1)
  }

  for (let i = 0; i < 365; i++) {
    if (isHabitScheduledForDate(habit, cursor)) {
      if (isEntryLogged(habit, entryMap.get(cursor))) {
        current++
      } else {
        break
      }
    }
    cursor = addDays(cursor, -1)
  }

  // Best streak across all logged dates
  const loggedDates = Array.from(entryMap.values())
    .filter((e) => isEntryLogged(habit, e))
    .map((e) => e.entry_date)
    .sort()

  let best = current
  if (loggedDates.length > 0) {
    let run = 0
    let prevDate: string | null = null
    for (const d of loggedDates) {
      if (!prevDate) {
        run = 1
      } else {
        // Check if any scheduled day was missed strictly between prevDate and d
        let missed = false
        let check = addDays(prevDate, 1)
        while (check < d) {
          if (isHabitScheduledForDate(habit, check)) {
            missed = true
            break
          }
          check = addDays(check, 1)
        }
        run = missed ? 1 : run + 1
      }
      if (run > best) best = run
      prevDate = d
    }
  }

  return { current, best }
}

export function getLastNDates(count: number, endDate = getTodayKey()): string[] {
  const dates: string[] = []
  for (let i = count - 1; i >= 0; i--) {
    dates.push(addDays(endDate, -i))
  }
  return dates
}

export function getWeekStrip(anchorDate: string): string[] {
  const dates: string[] = []
  for (let i = -3; i <= 3; i++) {
    dates.push(addDays(anchorDate, i))
  }
  return dates
}

/**
 * Returns the Monday–Sunday calendar week containing `anchorDate`.
 */
export function getCalendarWeek(anchorDate: string): string[] {
  const d = parseDateKey(anchorDate)
  const day = d.getDay() // 0=Sun..6=Sat
  const offsetToMonday = day === 0 ? -6 : 1 - day
  const monday = addDays(anchorDate, offsetToMonday)
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}

export function formatMonthYear(dateKey: string): string {
  return parseDateKey(dateKey).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  })
}

export function formatYearMonth(year: number, monthIndex: number): string {
  return new Date(year, monthIndex, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  })
}

export function shiftMonth(year: number, monthIndex: number, delta: number): {
  year: number
  monthIndex: number
} {
  const d = new Date(year, monthIndex + delta, 1)
  return { year: d.getFullYear(), monthIndex: d.getMonth() }
}

export interface CalendarCell {
  dateKey: string
  inCurrentMonth: boolean
}

/**
 * Returns a Monday–Sunday aligned month calendar grid (35 or 42 cells).
 */
export function getMonthCalendarGrid(year: number, monthIndex: number): CalendarCell[] {
  const firstOfMonth = new Date(year, monthIndex, 1)
  const lastOfMonth = new Date(year, monthIndex + 1, 0)

  const firstDay = firstOfMonth.getDay() // 0=Sun..6=Sat
  const leadingDays = firstDay === 0 ? 6 : firstDay - 1

  const startDate = new Date(year, monthIndex, 1 - leadingDays)
  const totalDaysInMonth = lastOfMonth.getDate()
  const totalCells = leadingDays + totalDaysInMonth <= 35 ? 35 : 42

  const cells: CalendarCell[] = []
  for (let i = 0; i < totalCells; i++) {
    const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i)
    cells.push({
      dateKey: toDateKey(d),
      inCurrentMonth: d.getMonth() === monthIndex && d.getFullYear() === year,
    })
  }
  return cells
}

export function getTimeGreeting(): string {
  const hour = new Date().getHours()
  if (hour >= 5 && hour < 12) return 'Good morning,'
  if (hour >= 12 && hour < 17) return 'Good afternoon,'
  if (hour >= 17 && hour < 22) return 'Good evening,'
  return 'Welcome back,'
}
