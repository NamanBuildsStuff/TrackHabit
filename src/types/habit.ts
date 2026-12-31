export type EntryType = 'checkbox' | 'number' | 'text'
export type TargetDirection = 'at_least' | 'at_most' | 'exact'
export type ThemeMode = 'light' | 'dark' | 'system'
export type ActiveTab = 'today' | 'graphs' | 'habits' | 'settings'

export interface Habit {
  id: number
  name: string
  description: string | null
  entry_type: EntryType
  unit: string | null
  target_value: number | null
  target_direction: TargetDirection
  reminder_times: string[] // HH:mm format
  schedule_days: number[] // 0 (Sun) - 6 (Sat)
  color: string
  sort_order: number
  is_archived: boolean
  created_at: string
  updated_at: string
}

export interface HabitInput {
  name: string
  description?: string | null
  entry_type: EntryType
  unit?: string | null
  target_value?: number | null
  target_direction?: TargetDirection
  reminder_times: string[]
  schedule_days: number[]
  color: string
}

export interface HabitEntry {
  id: number
  habit_id: number
  entry_date: string // YYYY-MM-DD
  completed: boolean
  numeric_value: number | null
  text_value: string | null
  logged_at: string
  updated_at: string
}

export interface HabitEntryInput {
  habit_id: number
  entry_date: string
  completed: boolean
  numeric_value?: number | null
  text_value?: string | null
}

export interface UserPreferences {
  notifications_enabled: boolean
  timezone: string
  theme: ThemeMode
}

export const HABIT_COLORS = [
  { name: 'Ink', value: '#18181b' },
  { name: 'Emerald', value: '#059669' },
  { name: 'Ocean', value: '#2563eb' },
  { name: 'Amber', value: '#d97706' },
  { name: 'Rose', value: '#e11d48' },
  { name: 'Violet', value: '#7c3aed' },
  { name: 'Teal', value: '#0d9488' },
  { name: 'Slate', value: '#475569' },
] as const

export const WEEKDAYS = [
  { day: 0, short: 'S', label: 'Sun' },
  { day: 1, short: 'M', label: 'Mon' },
  { day: 2, short: 'T', label: 'Tue' },
  { day: 3, short: 'W', label: 'Wed' },
  { day: 4, short: 'T', label: 'Thu' },
  { day: 5, short: 'F', label: 'Fri' },
  { day: 6, short: 'S', label: 'Sat' },
] as const
