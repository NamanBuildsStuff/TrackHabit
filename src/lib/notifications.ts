import {
  formatTime12h,
  getTodayKey,
  isEntryLogged,
  isHabitScheduledForDate,
  normalizeTime,
} from './dates'
import type { Habit, HabitEntry } from '../types/habit'

const FIRED_REMINDERS_KEY = 'trackhabit.firedReminders.v1'

export interface ReminderAlert {
  id: string
  habitId: number
  habitName: string
  time: string
  message: string
}

export interface NotificationResult {
  ok: boolean
  method?: 'sw' | 'window'
  error?: string
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported'
  }
  return Notification.permission
}

export function isIosSafariNotStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const ua = window.navigator.userAgent
  const isIos = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Mac') && 'ontouchend' in document)
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  return isIos && !isStandalone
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

export function playReminderChime() {
  if (typeof window === 'undefined') return
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const now = ctx.currentTime

    const playTone = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, start)
      gain.gain.setValueAtTime(0.001, start)
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(start)
      osc.stop(start + duration)
    }

    playTone(587.33, now, 0.18) // D5
    playTone(880.0, now + 0.12, 0.28) // A5
    window.setTimeout(() => {
      void ctx.close().catch(() => {})
    }, 600)
  } catch {
    // Ignore autoplay / audio context restrictions
  }
}

export async function sendBrowserNotification(
  title: string,
  body: string
): Promise<NotificationResult> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      ok: false,
      error: isIosSafariNotStandalone()
        ? 'iOS Safari only enables web notifications after you tap Share → Add to Home Screen.'
        : 'This browser does not support Web Notifications.',
    }
  }

  if (Notification.permission === 'denied') {
    return {
      ok: false,
      error:
        'Notifications are blocked for this site. Click the lock/site-settings icon in your browser address bar, allow Notifications, and reload.',
    }
  }

  if (Notification.permission !== 'granted') {
    return {
      ok: false,
      error: 'Notification permission was not granted yet.',
    }
  }

  const iconUrl = new URL('./icon-192.png', window.location.href).href

  // 1. Prefer an active Service Worker registration (required on Android/iOS PWA)
  if ('serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration()
      if (reg && reg.active && 'showNotification' in reg) {
        await reg.showNotification(title, {
          body,
          icon: iconUrl,
          badge: iconUrl,
          tag: `trackhabit-${Date.now()}`,
        })
        return { ok: true, method: 'sw' }
      }
    } catch {
      // Fall through to standard Window Notification
    }
  }

  // 2. Fallback to standard Window Notification API
  try {
    const n = new Notification(title, { body, icon: iconUrl })
    n.onclick = () => {
      window.focus()
      n.close()
    }
    return { ok: true, method: 'window' }
  } catch {
    try {
      const n = new Notification(title, { body })
      n.onclick = () => {
        window.focus()
        n.close()
      }
      return { ok: true, method: 'window' }
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? `Browser rejected notification: ${err.message}`
            : 'Browser could not display the notification.',
      }
    }
  }
}

function getFiredSet(): Set<string> {
  try {
    const raw = localStorage.getItem(FIRED_REMINDERS_KEY)
    if (!raw) return new Set()
    const parsed = JSON.parse(raw) as string[]
    const today = getTodayKey()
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

export function getNextUpcomingReminder(
  habits: Habit[],
  entries: HabitEntry[]
): { habitName: string; timeLabel: string } | null {
  const now = new Date()
  const today = getTodayKey()
  const nowMinutes = now.getHours() * 60 + now.getMinutes()

  let best: { minutes: number; habitName: string; timeLabel: string } | null = null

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
      if (targetMinutes >= nowMinutes && (!best || targetMinutes < best.minutes)) {
        best = {
          minutes: targetMinutes,
          habitName: habit.name,
          timeLabel: formatTime12h(normalized),
        }
      }
    }
  }

  return best ? { habitName: best.habitName, timeLabel: best.timeLabel } : null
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

      // Fire within [0, 60] minutes of scheduled time (handles background tab throttling)
      const diff = nowMinutes - targetMinutes
      if (diff >= 0 && diff <= 60) {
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
        playReminderChime()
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
      const endDate = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate(),
        Number(hh),
        Number(mm) + 15
      )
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
