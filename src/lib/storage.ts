import { supabase } from './supabase'
import { addDays, getTodayKey, normalizeTime } from './dates'
import { mergeUiConfig } from './themes'
import type { Json } from '../types/database'
import {
  DEFAULT_UI_CONFIG,
  type EntryType,
  type Habit,
  type HabitEntry,
  type HabitEntryInput,
  type HabitInput,
  type TargetDirection,
  type ThemeMode,
  type UserPreferences,
} from '../types/habit'

const LOCAL_HABITS_KEY = 'trackhabit.local.habits.v1'
const LOCAL_ENTRIES_KEY = 'trackhabit.local.entries.v1'
const LOCAL_PREFS_KEY = 'trackhabit.local.prefs.v1'

function mapHabitRow(row: {
  id: number
  name: string
  description: string | null
  emoji?: string | null
  entry_type: string
  unit: string | null
  target_value: number | null
  target_direction: string
  reminder_times: string[]
  schedule_days: number[]
  color: string
  sort_order: number
  is_archived: boolean
  created_at: string
  updated_at: string
}): Habit {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    emoji: row.emoji ?? null,
    entry_type: row.entry_type as EntryType,
    unit: row.unit,
    target_value: row.target_value !== null ? Number(row.target_value) : null,
    target_direction: (row.target_direction || 'at_least') as TargetDirection,
    reminder_times: (row.reminder_times || []).map(normalizeTime),
    schedule_days: row.schedule_days || [0, 1, 2, 3, 4, 5, 6],
    color: row.color || '#18181b',
    sort_order: row.sort_order ?? 0,
    is_archived: row.is_archived ?? false,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }
}

function mapEntryRow(row: {
  id: number
  habit_id: number
  entry_date: string
  completed: boolean
  numeric_value: number | null
  text_value: string | null
  logged_at: string
  updated_at: string
}): HabitEntry {
  return {
    id: row.id,
    habit_id: row.habit_id,
    entry_date: row.entry_date,
    completed: row.completed,
    numeric_value: row.numeric_value !== null ? Number(row.numeric_value) : null,
    text_value: row.text_value,
    logged_at: row.logged_at,
    updated_at: row.updated_at,
  }
}

export function getDefaultPrefs(): UserPreferences {
  return {
    notifications_enabled: false,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    theme: 'system',
    display_name: '',
    ui_config: { ...DEFAULT_UI_CONFIG },
  }
}

export function buildDemoSeedData(): { habits: Habit[]; entries: HabitEntry[] } {
  const now = new Date().toISOString()
  const today = getTodayKey()

  const habits: Habit[] = [
    {
      id: 1,
      name: 'Morning Walk',
      description: '20 minutes outside before checking messages',
      emoji: 'icon:footprints',
      entry_type: 'checkbox',
      unit: null,
      target_value: null,
      target_direction: 'at_least',
      reminder_times: ['07:30'],
      schedule_days: [0, 1, 2, 3, 4, 5, 6],
      color: '#059669',
      sort_order: 0,
      is_archived: false,
      created_at: now,
      updated_at: now,
    },
    {
      id: 2,
      name: 'Weight Check',
      description: 'Morning weigh-in after waking up',
      emoji: 'icon:scale',
      entry_type: 'number',
      unit: 'kg',
      target_value: 71.0,
      target_direction: 'at_most',
      reminder_times: ['08:00'],
      schedule_days: [0, 1, 2, 3, 4, 5, 6],
      color: '#2563eb',
      sort_order: 1,
      is_archived: false,
      created_at: now,
      updated_at: now,
    },
    {
      id: 3,
      name: 'Deep Reading',
      description: 'Focused book reading before bed',
      emoji: 'icon:book-open',
      entry_type: 'number',
      unit: 'pages',
      target_value: 20,
      target_direction: 'at_least',
      reminder_times: ['21:30'],
      schedule_days: [0, 1, 2, 3, 4, 5, 6],
      color: '#7c3aed',
      sort_order: 2,
      is_archived: false,
      created_at: now,
      updated_at: now,
    },
    {
      id: 4,
      name: 'Daily Highlight',
      description: 'One line on what went well today',
      emoji: 'icon:sparkles',
      entry_type: 'text',
      unit: null,
      target_value: null,
      target_direction: 'at_least',
      reminder_times: ['22:00'],
      schedule_days: [0, 1, 2, 3, 4, 5, 6],
      color: '#d97706',
      sort_order: 3,
      is_archived: false,
      created_at: now,
      updated_at: now,
    },
  ]

  const entries: HabitEntry[] = []
  let entryId = 1
  const weightTrend = [
    73.2, 73.0, 73.1, 72.8, 72.9, 72.6, 72.5, 72.7, 72.4, 72.2, 72.3, 72.0, 71.9, 71.8,
  ]
  const pageCounts = [18, 24, 15, 30, 22, 20, 25, 12, 28, 21, 26, 20, 32, 24]
  const highlights = [
    'Finished deep work block before noon.',
    'Long walk with zero phone distractions.',
    'Cooked dinner from scratch and slept early.',
    'Cleared my entire backlog and felt calm.',
    'Caught up with a close friend over coffee.',
    'Hit my reading target effortlessly.',
    'Kept focus steady all afternoon.',
  ]

  for (let i = 13; i >= 1; i--) {
    const d = addDays(today, -i)
    const idx = 13 - i

    if (i !== 9 && i !== 5) {
      entries.push({
        id: entryId++,
        habit_id: 1,
        entry_date: d,
        completed: true,
        numeric_value: null,
        text_value: null,
        logged_at: now,
        updated_at: now,
      })
    }

    if (i !== 7) {
      entries.push({
        id: entryId++,
        habit_id: 2,
        entry_date: d,
        completed: true,
        numeric_value: weightTrend[idx] ?? 72.0,
        text_value: null,
        logged_at: now,
        updated_at: now,
      })
    }

    if (i !== 11 && i !== 6) {
      entries.push({
        id: entryId++,
        habit_id: 3,
        entry_date: d,
        completed: true,
        numeric_value: pageCounts[idx] ?? 20,
        text_value: null,
        logged_at: now,
        updated_at: now,
      })
    }

    if (i <= 7 && i !== 4) {
      entries.push({
        id: entryId++,
        habit_id: 4,
        entry_date: d,
        completed: true,
        numeric_value: null,
        text_value: highlights[idx % highlights.length],
        logged_at: now,
        updated_at: now,
      })
    }
  }

  return { habits, entries }
}

export function loadLocalData(): {
  habits: Habit[]
  entries: HabitEntry[]
  prefs: UserPreferences
} {
  const defaultPrefs = getDefaultPrefs()

  try {
    const rawHabits = localStorage.getItem(LOCAL_HABITS_KEY)
    const rawEntries = localStorage.getItem(LOCAL_ENTRIES_KEY)
    const rawPrefs = localStorage.getItem(LOCAL_PREFS_KEY)

    const parsedPrefs = rawPrefs ? (JSON.parse(rawPrefs) as Partial<UserPreferences>) : null
    const mergedPrefs: UserPreferences = {
      ...defaultPrefs,
      ...parsedPrefs,
      display_name: parsedPrefs?.display_name ?? '',
      ui_config: mergeUiConfig(parsedPrefs?.ui_config),
    }

    if (!rawHabits) {
      const seed = buildDemoSeedData()
      localStorage.setItem(LOCAL_HABITS_KEY, JSON.stringify(seed.habits))
      localStorage.setItem(LOCAL_ENTRIES_KEY, JSON.stringify(seed.entries))
      return { habits: seed.habits, entries: seed.entries, prefs: mergedPrefs }
    }

    const parsedHabits = (JSON.parse(rawHabits) as Habit[]).map((h) => ({
      ...h,
      emoji: h.emoji ?? null,
    }))

    return {
      habits: parsedHabits,
      entries: rawEntries ? (JSON.parse(rawEntries) as HabitEntry[]) : [],
      prefs: mergedPrefs,
    }
  } catch {
    const seed = buildDemoSeedData()
    return { habits: seed.habits, entries: seed.entries, prefs: defaultPrefs }
  }
}

export function saveLocalHabits(habits: Habit[]) {
  localStorage.setItem(LOCAL_HABITS_KEY, JSON.stringify(habits))
}

export function saveLocalEntries(entries: HabitEntry[]) {
  localStorage.setItem(LOCAL_ENTRIES_KEY, JSON.stringify(entries))
}

export function saveLocalPrefs(prefs: UserPreferences) {
  localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(prefs))
}

export function hasLocalDataToMigrate(): boolean {
  try {
    const raw = localStorage.getItem(LOCAL_HABITS_KEY)
    if (!raw) return false
    const parsed = JSON.parse(raw) as Habit[]
    return Array.isArray(parsed) && parsed.length > 0
  } catch {
    return false
  }
}

export function clearLocalData() {
  localStorage.removeItem(LOCAL_HABITS_KEY)
  localStorage.removeItem(LOCAL_ENTRIES_KEY)
}

export const DEFAULT_HISTORY_DAYS = 90

export async function fetchCloudData(daysWindow = DEFAULT_HISTORY_DAYS): Promise<{
  habits: Habit[]
  entries: HabitEntry[]
  prefs: UserPreferences
}> {
  const defaultPrefs = getDefaultPrefs()
  const cutoffDate = addDays(getTodayKey(), -daysWindow)

  const [habitsRes, entriesRes, prefsRes] = await Promise.all([
    supabase
      .from('habits')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true }),
    supabase
      .from('habit_entries')
      .select('*')
      .gte('entry_date', cutoffDate)
      .order('entry_date', { ascending: false }),
    supabase.from('user_preferences').select('*').maybeSingle(),
  ])

  if (habitsRes.error) throw habitsRes.error
  if (entriesRes.error) throw entriesRes.error

  const prefs: UserPreferences = prefsRes.data
    ? {
        notifications_enabled: prefsRes.data.notifications_enabled,
        timezone: prefsRes.data.timezone,
        theme: prefsRes.data.theme as ThemeMode,
        display_name: prefsRes.data.display_name ?? '',
        ui_config: mergeUiConfig(prefsRes.data.ui_config),
      }
    : defaultPrefs

  return {
    habits: (habitsRes.data || []).map(mapHabitRow),
    entries: (entriesRes.data || []).map(mapEntryRow),
    prefs,
  }
}

export async function fetchAllCloudEntries(): Promise<HabitEntry[]> {
  const { data, error } = await supabase
    .from('habit_entries')
    .select('*')
    .order('entry_date', { ascending: false })

  if (error) throw error
  return (data || []).map(mapEntryRow)
}

export async function deleteCloudAccount(): Promise<void> {
  const { data, error } = await supabase.functions.invoke('delete-account', {
    method: 'POST',
  })
  if (error) throw error
  if (data && typeof data === 'object' && 'error' in data && data.error) {
    throw new Error(String(data.error))
  }
}

export async function createCloudHabit(input: HabitInput, sortOrder: number): Promise<Habit> {
  const { data, error } = await supabase
    .from('habits')
    .insert({
      name: input.name.trim(),
      description: input.description?.trim() || null,
      emoji: input.emoji?.trim() || null,
      entry_type: input.entry_type,
      unit: input.entry_type === 'number' ? input.unit?.trim() || null : null,
      target_value:
        input.entry_type === 'number' && input.target_value !== undefined && input.target_value !== null
          ? input.target_value
          : null,
      target_direction: input.target_direction || 'at_least',
      reminder_times: input.reminder_times,
      schedule_days: input.schedule_days,
      color: input.color,
      sort_order: sortOrder,
    })
    .select()
    .single()

  if (error) throw error
  return mapHabitRow(data)
}

export async function updateCloudHabit(
  id: number,
  patch: Partial<HabitInput> & { is_archived?: boolean; sort_order?: number }
): Promise<Habit> {
  const updatePayload: Record<string, unknown> = {}
  if (patch.name !== undefined) updatePayload.name = patch.name.trim()
  if (patch.description !== undefined) updatePayload.description = patch.description?.trim() || null
  if (patch.emoji !== undefined) updatePayload.emoji = patch.emoji?.trim() || null
  if (patch.entry_type !== undefined) updatePayload.entry_type = patch.entry_type
  if (patch.unit !== undefined) updatePayload.unit = patch.unit?.trim() || null
  if (patch.target_value !== undefined) updatePayload.target_value = patch.target_value
  if (patch.target_direction !== undefined) updatePayload.target_direction = patch.target_direction
  if (patch.reminder_times !== undefined) updatePayload.reminder_times = patch.reminder_times
  if (patch.schedule_days !== undefined) updatePayload.schedule_days = patch.schedule_days
  if (patch.color !== undefined) updatePayload.color = patch.color
  if (patch.is_archived !== undefined) updatePayload.is_archived = patch.is_archived
  if (patch.sort_order !== undefined) updatePayload.sort_order = patch.sort_order

  const { data, error } = await supabase
    .from('habits')
    .update(updatePayload)
    .eq('id', id)
    .select()
    .single()

  if (error) throw error
  return mapHabitRow(data)
}

export async function deleteCloudHabit(id: number): Promise<void> {
  const { error } = await supabase.from('habits').delete().eq('id', id)
  if (error) throw error
}

export async function upsertCloudEntry(input: HabitEntryInput): Promise<HabitEntry> {
  const { data, error } = await supabase
    .from('habit_entries')
    .upsert(
      {
        habit_id: input.habit_id,
        entry_date: input.entry_date,
        completed: input.completed,
        numeric_value: input.numeric_value ?? null,
        text_value: input.text_value ?? null,
        logged_at: new Date().toISOString(),
      },
      { onConflict: 'habit_id,entry_date' }
    )
    .select()
    .single()

  if (error) throw error
  return mapEntryRow(data)
}

export async function deleteCloudEntry(habitId: number, entryDate: string): Promise<void> {
  const { error } = await supabase
    .from('habit_entries')
    .delete()
    .eq('habit_id', habitId)
    .eq('entry_date', entryDate)
  if (error) throw error
}

export async function saveCloudPrefs(prefs: UserPreferences): Promise<void> {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return

  const { error } = await supabase.from('user_preferences').upsert(
    {
      user_id: user.id,
      notifications_enabled: prefs.notifications_enabled,
      timezone: prefs.timezone,
      theme: prefs.theme,
      display_name: prefs.display_name.trim() || null,
      ui_config: prefs.ui_config as unknown as Json,
    },
    { onConflict: 'user_id' }
  )
  if (error) throw error
}

export async function migrateLocalDataToCloud(): Promise<{ importedHabits: number; importedEntries: number }> {
  const local = loadLocalData()
  let importedHabits = 0
  let importedEntries = 0

  for (let i = 0; i < local.habits.length; i++) {
    const h = local.habits[i]
    const created = await createCloudHabit(
      {
        name: h.name,
        description: h.description,
        emoji: h.emoji,
        entry_type: h.entry_type,
        unit: h.unit,
        target_value: h.target_value,
        target_direction: h.target_direction,
        reminder_times: h.reminder_times,
        schedule_days: h.schedule_days,
        color: h.color,
      },
      i
    )
    importedHabits++

    const matchingEntries = local.entries.filter((e) => e.habit_id === h.id)
    if (matchingEntries.length > 0) {
      const rows = matchingEntries.map((e) => ({
        habit_id: created.id,
        entry_date: e.entry_date,
        completed: e.completed,
        numeric_value: e.numeric_value,
        text_value: e.text_value,
        logged_at: e.logged_at,
      }))
      const { error } = await supabase
        .from('habit_entries')
        .upsert(rows, { onConflict: 'habit_id,entry_date' })
      if (!error) importedEntries += rows.length
    }
  }

  return { importedHabits, importedEntries }
}
