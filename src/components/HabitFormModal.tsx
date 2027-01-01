import { useState, type FormEvent } from 'react'
import { CheckSquare, Clock, Hash, Plus, Type, X } from 'lucide-react'
import {
  HABIT_COLORS,
  WEEKDAYS,
  type EntryType,
  type Habit,
  type HabitInput,
  type TargetDirection,
} from '../types/habit'
import { formatTime12h } from '../lib/dates'

interface HabitFormModalProps {
  initialHabit?: Habit | null
  onSave: (input: HabitInput) => Promise<void> | void
  onClose: () => void
}

const TEMPLATES: Array<{ label: string; preset: HabitInput }> = [
  {
    label: 'Weight Check (kg)',
    preset: {
      name: 'Weight Check',
      description: 'Morning weigh-in',
      entry_type: 'number',
      unit: 'kg',
      target_value: 70,
      target_direction: 'at_most',
      reminder_times: ['08:00'],
      schedule_days: [0, 1, 2, 3, 4, 5, 6],
      color: '#2563eb',
    },
  },
  {
    label: 'Morning Walk',
    preset: {
      name: 'Morning Walk',
      description: '20 minutes outside',
      entry_type: 'checkbox',
      reminder_times: ['07:30'],
      schedule_days: [0, 1, 2, 3, 4, 5, 6],
      color: '#059669',
    },
  },
  {
    label: 'Water (L)',
    preset: {
      name: 'Drink Water',
      description: 'Daily hydration goal',
      entry_type: 'number',
      unit: 'L',
      target_value: 2.5,
      target_direction: 'at_least',
      reminder_times: ['10:00', '16:00'],
      schedule_days: [0, 1, 2, 3, 4, 5, 6],
      color: '#0d9488',
    },
  },
  {
    label: 'Daily Note',
    preset: {
      name: 'Daily Highlight',
      description: 'One line on what went well',
      entry_type: 'text',
      reminder_times: ['21:30'],
      schedule_days: [0, 1, 2, 3, 4, 5, 6],
      color: '#d97706',
    },
  },
]

export function HabitFormModal({ initialHabit, onSave, onClose }: HabitFormModalProps) {
  const [name, setName] = useState(initialHabit?.name ?? '')
  const [description, setDescription] = useState(initialHabit?.description ?? '')
  const [entryType, setEntryType] = useState<EntryType>(initialHabit?.entry_type ?? 'checkbox')
  const [unit, setUnit] = useState(initialHabit?.unit ?? '')
  const [targetValue, setTargetValue] = useState(
    initialHabit?.target_value !== null && initialHabit?.target_value !== undefined
      ? String(initialHabit.target_value)
      : ''
  )
  const [targetDirection, setTargetDirection] = useState<TargetDirection>(
    initialHabit?.target_direction ?? 'at_least'
  )
  const [reminderTimes, setReminderTimes] = useState<string[]>(initialHabit?.reminder_times ?? [])
  const [newTime, setNewTime] = useState('08:00')
  const [scheduleDays, setScheduleDays] = useState<number[]>(
    initialHabit?.schedule_days ?? [0, 1, 2, 3, 4, 5, 6]
  )
  const [color, setColor] = useState(initialHabit?.color ?? '#18181b')
  const [saving, setSaving] = useState(false)

  function applyTemplate(preset: HabitInput) {
    setName(preset.name)
    setDescription(preset.description ?? '')
    setEntryType(preset.entry_type)
    setUnit(preset.unit ?? '')
    setTargetValue(preset.target_value != null ? String(preset.target_value) : '')
    setTargetDirection(preset.target_direction ?? 'at_least')
    setReminderTimes(preset.reminder_times)
    setScheduleDays(preset.schedule_days)
    setColor(preset.color)
  }

  function addReminderTime() {
    if (!newTime) return
    if (!reminderTimes.includes(newTime)) {
      setReminderTimes([...reminderTimes, newTime].sort())
    }
  }

  function removeReminderTime(t: string) {
    setReminderTimes(reminderTimes.filter((item) => item !== t))
  }

  function toggleDay(day: number) {
    if (scheduleDays.includes(day)) {
      if (scheduleDays.length === 1) return // keep at least 1 day
      setScheduleDays(scheduleDays.filter((d) => d !== day))
    } else {
      setScheduleDays([...scheduleDays, day].sort((a, b) => a - b))
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setSaving(true)
    try {
      const parsedTarget =
        entryType === 'number' && targetValue.trim() !== '' && !Number.isNaN(Number(targetValue))
          ? Number(targetValue)
          : null

      await onSave({
        name: name.trim(),
        description: description.trim() || null,
        entry_type: entryType,
        unit: entryType === 'number' ? unit.trim() || null : null,
        target_value: parsedTarget,
        target_direction: targetDirection,
        reminder_times: reminderTimes,
        schedule_days: scheduleDays,
        color,
      })
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={initialHabit ? 'Edit habit' : 'New habit'}
        className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-zinc-200 bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            {initialHabit ? 'Edit habit' : 'New habit'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {!initialHabit && (
          <div className="mb-5">
            <p className="mb-2 text-[11px] font-medium tracking-wider text-zinc-400 uppercase">
              Quick templates
            </p>
            <div className="flex flex-wrap gap-1.5">
              {TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => applyTemplate(tpl.preset)}
                  className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700 transition hover:border-zinc-400 hover:bg-white dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:border-zinc-600"
                >
                  + {tpl.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Habit name
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Weight Check, Read 20 pages, Meditate"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none transition focus:border-zinc-900 focus:bg-white dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-zinc-400 dark:focus:bg-zinc-950"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Cue or short note <span className="text-zinc-400">(optional)</span>
            </label>
            <input
              type="text"
              maxLength={200}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Right after waking up"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none transition focus:border-zinc-900 focus:bg-white dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-zinc-400 dark:focus:bg-zinc-950"
            />
          </div>

          {/* Entry type */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Entry type
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'checkbox', label: 'Checkbox', sub: 'Done / Not done', icon: CheckSquare },
                  { id: 'number', label: 'Digits', sub: 'Weight, pages, L', icon: Hash },
                  { id: 'text', label: 'Text', sub: 'Notes & journal', icon: Type },
                ] as const
              ).map((item) => {
                const Icon = item.icon
                const active = entryType === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setEntryType(item.id)}
                    className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition ${
                      active
                        ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                        : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:border-zinc-700'
                    }`}
                  >
                    <Icon className="mb-1.5 h-4 w-4" />
                    <span className="text-xs font-semibold">{item.label}</span>
                    <span
                      className={`text-[10px] ${
                        active ? 'text-zinc-300 dark:text-zinc-600' : 'text-zinc-400'
                      }`}
                    >
                      {item.sub}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Number config */}
          {entryType === 'number' && (
            <div className="grid grid-cols-3 gap-2.5 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/60">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-zinc-500">Unit</label>
                <input
                  type="text"
                  maxLength={20}
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="kg, min, L"
                  className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-zinc-500">Target</label>
                <input
                  type="number"
                  step="any"
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                  placeholder="e.g. 70"
                  className="font-mono-nums w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-zinc-500">Goal rule</label>
                <select
                  value={targetDirection}
                  onChange={(e) => setTargetDirection(e.target.value as TargetDirection)}
                  className="w-full rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  <option value="at_least">At least ≥</option>
                  <option value="at_most">At most ≤</option>
                  <option value="exact">Exact =</option>
                </select>
              </div>
            </div>
          )}

          {/* Reminder times */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Reminder times <span className="text-zinc-400">(optional, add one or more)</span>
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Clock className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                <input
                  type="time"
                  value={newTime}
                  onChange={(e) => setNewTime(e.target.value)}
                  className="font-mono-nums w-full rounded-xl border border-zinc-200 bg-zinc-50/50 py-2 pr-3 pl-9 text-xs text-zinc-900 outline-none focus:border-zinc-900 focus:bg-white dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400 dark:focus:bg-zinc-950"
                />
              </div>
              <button
                type="button"
                onClick={addReminderTime}
                className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Add time
              </button>
            </div>
            {reminderTimes.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {reminderTimes.map((t) => (
                  <span
                    key={t}
                    className="font-mono-nums inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-2.5 py-1 text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                  >
                    {formatTime12h(t)}
                    <button
                      type="button"
                      onClick={() => removeReminderTime(t)}
                      className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-100"
                      aria-label={`Remove ${t}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Schedule days */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Repeat on
              </label>
              <div className="flex gap-2 text-[11px] text-zinc-500">
                <button
                  type="button"
                  onClick={() => setScheduleDays([0, 1, 2, 3, 4, 5, 6])}
                  className="hover:text-zinc-900 dark:hover:text-zinc-100"
                >
                  Every day
                </button>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => setScheduleDays([1, 2, 3, 4, 5])}
                  className="hover:text-zinc-900 dark:hover:text-zinc-100"
                >
                  Weekdays
                </button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {WEEKDAYS.map((d) => {
                const selected = scheduleDays.includes(d.day)
                return (
                  <button
                    key={d.day}
                    type="button"
                    onClick={() => toggleDay(d.day)}
                    className={`rounded-xl py-2 text-xs font-medium transition ${
                      selected
                        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                        : 'border border-zinc-200 bg-white text-zinc-500 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400'
                    }`}
                  >
                    {d.short}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Color accent */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Graph & accent color
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {HABIT_COLORS.map((swatch) => (
                <button
                  key={swatch.value}
                  type="button"
                  title={swatch.name}
                  onClick={() => setColor(swatch.value)}
                  className={`h-7 w-7 rounded-full transition ${
                    color === swatch.value
                      ? 'scale-110 ring-2 ring-zinc-900 ring-offset-2 dark:ring-zinc-100 dark:ring-offset-zinc-900'
                      : 'opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: swatch.value }}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2.5 text-sm font-medium text-zinc-600 transition hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              {saving ? 'Saving...' : initialHabit ? 'Save changes' : 'Create habit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
