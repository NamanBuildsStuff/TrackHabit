import { formatTime12h, getTodayKey, isEntryLogged, isHabitScheduledForDate, normalizeTime } from './dates'
import type { Habit, HabitEntry } from '../types/habit'

const FIRED_REMINDERS_KEY = 'trackhabit.firedReminders.v1'

export interface ReminderAlert {
  id: string
  habitId: number
  habitName: string
  time: string
  message: string
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported'
  }
  return Notification.permission
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported'
  }
  try {
    return await Notification.requestPermission()
  } catch {
    return Notification.permission
  }
}

export async function sendBrowserNotification(title: string, body: string): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false
  if (Notification.permission !== 'granted') return false

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration()
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(title, {
          body,
          icon: './icon.svg',
          badge: './icon.svg',
          tag: `trackhabit-${Date.now()}`,
        })
        return true
      }
    }
    new Notification(title, {
      body,
      icon: './icon.svg',
    })
    return true
  } catch {
    return false
  }
}

function getFiredSet(): Set<string> {
  try {
    const raw = localStorage.getItem(FIRED_REMINDERS_KEY)
    if (!raw) return new Set()
    const parsed = JSON.parse(raw) as string[]
    const today = getTodayKey()
    // Keep only today's fired markers
    return new Set(parsed.filter((item) => item.startsWith(`${today}:`)))
  } catch {
    return new Set()
  }
}

function saveFiredSet(set: Set<string>) {
  try {
    localStorage.setItem(FIRED_REMINDERS_KEY, JSON.stringify(Array.from(set)))
  } catch {
    // Ignore storage quota errors
  }
}

export function checkDueReminders(
  habits: Habit[],
  entries: HabitEntry[],
  enabled: boolean,
  onInAppReminder: (alert: ReminderAlert) => void
) {
  if (!enabled) return

  const now = new Date()
  const today = getTodayKey()
  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  const fired = getFiredSet()
  let mutated = false

  for (const habit of habits) {
    if (!isHabitScheduledForDate(habit, today)) continue
    if (!habit.reminder_times || habit.reminder_times.length === 0) continue

    const todayEntry = entries.find((e) => e.habit_id === habit.id && e.entry_date === today)
    if (isEntryLogged(habit, todayEntry)) continue

    for (const rawTime of habit.reminder_times) {
      const normalized = normalizeTime(rawTime)
      const [hStr, mStr] = normalized.split(':')
      const targetMinutes = Number(hStr) * 60 + Number(mStr)
      if (Number.isNaN(targetMinutes)) continue

      // Fire within [0, 2] minutes of the scheduled time
      const diff = nowMinutes - targetMinutes
      if (diff >= 0 && diff <= 2) {
        const marker = `${today}:${habit.id}:${normalized}`
        if (fired.has(marker)) continue

        fired.add(marker)
        mutated = true

        const promptByType =
          habit.entry_type === 'number'
            ? `Log your ${habit.unit ? `${habit.unit} ` : ''}reading for ${habit.name}.`
            : habit.entry_type === 'text'
              ? `Write your note for ${habit.name}.`
              : `Time to check off ${habit.name}.`

        void sendBrowserNotification(`TrackHabit · ${habit.name}`, promptByType)
        onInAppReminder({
          id: marker,
          habitId: habit.id,
          habitName: habit.name,
          time: formatTime12h(normalized),
          message: promptByType,
        })
      }
    }
  }

  if (mutated) {
    saveFiredSet(fired)
  }
}

// Export recurring .ics calendar reminders for reliable phone alerts even when the browser is closed
const ICS_DAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']

export function downloadRemindersIcs(habits: Habit[]) {
  const activeWithReminders = habits.filter((h) => !h.is_archived && h.reminder_times.length > 0)
  if (activeWithReminders.length === 0) return

  const today = new Date()
  const y = today.getFullYear()
  const m = String(today.getMonth() + 1).padStart(2, '0')
  const d = String(today.getDate()).padStart(2, '0')
  const dateStamp = `${y}${m}${d}`

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//TrackHabit//Habit Reminders//EN',
    'CALSCALE:GREGORIAN',
    'X-WR-CALNAME:TrackHabit Reminders',
  ]

  for (const habit of activeWithReminders) {
    const byDay = (habit.schedule_days.length > 0 ? habit.schedule_days : [0, 1, 2, 3, 4, 5, 6])
      .map((dayIdx) => ICS_DAY_CODES[dayIdx])
      .filter(Boolean)
      .join(',')

    for (const rawTime of habit.reminder_times) {
      const [hh, mm] = normalizeTime(rawTime).split(':')
      const startTime = `${hh}${mm}00`
      const endDate = new Date(today.getFullYear(), today.getMonth(), today.getDate(), Number(hh), Number(mm) + 15)
      const endTime = `${String(endDate.getHours()).padStart(2, '0')}${String(endDate.getMinutes()).padStart(2, '0')}00`

      lines.push(
        'BEGIN:VEVENT',
        `UID:trackhabit-${habit.id}-${hh}${mm}@trackhabit.app`,
        `DTSTAMP:${dateStamp}T000000Z`,
        `DTSTART:${dateStamp}T${startTime}`,
        `DTEND:${dateStamp}T${endTime}`,
        `RRULE:FREQ=WEEKLY;BYDAY=${byDay}`,
        `SUMMARY:TrackHabit: ${habit.name.replace(/[,;\\]/g, '')}`,
        `DESCRIPTION:${(habit.description || `Log ${habit.name} in TrackHabit`).replace(/\n/g, ' ')}`,
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:Time for ${habit.name.replace(/[,;\\]/g, '')}`,
        'TRIGGER:PT0M',
        'END:VALARM',
        'END:VEVENT'
      )
    }
  }

  lines.push('END:VCALENDAR')

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'trackhabit-reminders.ics'
  a.click()
  URL.revokeObjectURL(url)
}
