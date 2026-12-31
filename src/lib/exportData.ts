import type { Habit, HabitEntry } from '../types/habit'

function csvEscape(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return ''
  const str = String(value)
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function exportEntriesAsCsv(habits: Habit[], entries: HabitEntry[]) {
  const habitById = new Map(habits.map((h) => [h.id, h]))
  const header = [
    'entry_date',
    'habit_id',
    'habit_name',
    'entry_type',
    'completed',
    'numeric_value',
    'unit',
    'target_value',
    'text_value',
    'logged_at',
  ]

  const sorted = [...entries].sort((a, b) => a.entry_date.localeCompare(b.entry_date))
  const rows = sorted.map((entry) => {
    const habit = habitById.get(entry.habit_id)
    return [
      entry.entry_date,
      entry.habit_id,
      habit?.name ?? 'Unknown',
      habit?.entry_type ?? '',
      entry.completed,
      entry.numeric_value ?? '',
      habit?.unit ?? '',
      habit?.target_value ?? '',
      entry.text_value ?? '',
      entry.logged_at,
    ]
      .map(csvEscape)
      .join(',')
  })

  const csv = [header.join(','), ...rows].join('\n')
  triggerDownload(csv, `trackhabit-export-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8')
}

export function exportAllAsJson(habits: Habit[], entries: HabitEntry[]) {
  const payload = {
    exported_at: new Date().toISOString(),
    schema_version: 1,
    habits,
    entries,
  }
  triggerDownload(
    JSON.stringify(payload, null, 2),
    `trackhabit-backup-${new Date().toISOString().slice(0, 10)}.json`,
    'application/json;charset=utf-8'
  )
}

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
