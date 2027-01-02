import { useRef, useState, type FormEvent, type TouchEvent } from 'react'
import { CheckSquare, Hash, Plus, Type, X } from 'lucide-react'
import {
  HABIT_COLORS,
  WEEKDAYS,
  type EmojiStyle,
  type EntryType,
  type Habit,
  type HabitInput,
  type TargetDirection,
} from '../types/habit'
import { formatTime12h } from '../lib/dates'
import { HabitIconBadge, VECTOR_HABIT_ICONS } from '../lib/habitIcons'

interface HabitFormModalProps {
  initialHabit?: Habit | null
  emojiStyle: EmojiStyle
  onChangeEmojiStyle: (style: EmojiStyle) => void
  onSave: (input: HabitInput) => Promise<void> | void
  onClose: () => void
}

const TEMPLATES: Array<{ label: string; preset: HabitInput }> = [
  {
    label: 'Weight Check (kg)',
    preset: {
      name: 'Weight Check',
      description: 'Morning weigh-in',
      emoji: 'icon:scale',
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
    label: 'Gym Workout',
    preset: {
      name: 'Gym Workout',
      description: 'Strength session',
      emoji: 'icon:dumbbell',
      entry_type: 'checkbox',
      reminder_times: ['18:00'],
      schedule_days: [1, 2, 3, 4, 5, 6],
      color: '#059669',
    },
  },
  {
    label: 'Water (L)',
    preset: {
      name: 'Drink Water',
      description: 'Daily hydration goal',
      emoji: 'icon:droplets',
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
      emoji: 'icon:sparkles',
      entry_type: 'text',
      reminder_times: ['21:30'],
      schedule_days: [0, 1, 2, 3, 4, 5, 6],
      color: '#d97706',
    },
  },
]

export function HabitFormModal({
  initialHabit,
  emojiStyle,
  onChangeEmojiStyle,
  onSave,
  onClose,
}: HabitFormModalProps) {
  const [name, setName] = useState(initialHabit?.name ?? '')
  const [description, setDescription] = useState(initialHabit?.description ?? '')
  const [emoji, setEmoji] = useState(initialHabit?.emoji ?? 'icon:check')
  const [showIconPicker, setShowIconPicker] = useState(false)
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
  const panelRef = useRef<HTMLDivElement | null>(null)
  const sheetTouchYRef = useRef<number | null>(null)
  const sheetDragYRef = useRef(0)
  const [sheetDragY, setSheetDragY] = useState(0)

  function handleSheetTouchStart(e: TouchEvent<HTMLDivElement>) {
    if (e.touches.length !== 1) return
    const el = panelRef.current
    if (el && el.scrollTop > 0) return
    sheetTouchYRef.current = e.touches[0].clientY
    sheetDragYRef.current = 0
  }

  function handleSheetTouchMove(e: TouchEvent<HTMLDivElement>) {
    if (sheetTouchYRef.current === null || e.touches.length !== 1) return
    const el = panelRef.current
    if (el && el.scrollTop > 0) {
      sheetTouchYRef.current = null
      sheetDragYRef.current = 0
      setSheetDragY(0)
      return
    }
    const dy = e.touches[0].clientY - sheetTouchYRef.current
    if (dy < -6) {
      sheetTouchYRef.current = null
      sheetDragYRef.current = 0
      setSheetDragY(0)
      return
    }
    if (dy <= 0) {
      sheetDragYRef.current = 0
      setSheetDragY(0)
      return
    }
    const next = Math.min(180, dy * 0.78)
    sheetDragYRef.current = next
    setSheetDragY(next)
  }

  function handleSheetTouchEnd() {
    if (sheetTouchYRef.current === null) return
    sheetTouchYRef.current = null
    const shouldClose = sheetDragYRef.current >= 85
    sheetDragYRef.current = 0
    setSheetDragY(0)
    if (shouldClose) {
      onClose()
    }
  }

  function applyTemplate(preset: HabitInput) {
    setName(preset.name)
    setDescription(preset.description ?? '')
    setEmoji(preset.emoji ?? 'icon:check')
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
      if (scheduleDays.length === 1) return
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
        emoji: emoji.trim() || null,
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
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className="th-modal-backdrop fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={initialHabit ? 'Edit habit' : 'New habit'}
        onTouchStart={handleSheetTouchStart}
        onTouchMove={handleSheetTouchMove}
        onTouchEnd={handleSheetTouchEnd}
        onTouchCancel={handleSheetTouchEnd}
        className="th-card th-modal-panel max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl p-5 shadow-xl sm:p-6"
        style={
          sheetDragY > 0
            ? { transform: `translate3d(0, ${sheetDragY}px, 0)`, transition: 'none' }
            : { transition: 'transform 220ms var(--th-ease-spring)' }
        }
      >
        {/* Mobile bottom-sheet swipe handle */}
        <div className="mb-3 flex justify-center sm:hidden" aria-hidden="true">
          <span
            className="h-1 w-10 rounded-full opacity-35"
            style={{ backgroundColor: 'var(--th-muted)' }}
          />
        </div>

        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold tracking-tight" style={{ color: 'var(--th-text)' }}>
            {initialHabit ? 'Edit habit' : 'New habit'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 opacity-70 transition hover:opacity-100"
            style={{ color: 'var(--th-muted)' }}
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {!initialHabit && (
          <div className="mb-5">
            <p
              className="mb-2 text-[11px] font-medium tracking-wider uppercase"
              style={{ color: 'var(--th-muted)' }}
            >
              Quick templates
            </p>
            <div className="flex flex-wrap gap-1.5">
              {TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => applyTemplate(tpl.preset)}
                  className="th-btn-secondary inline-flex items-center gap-1.5 rounded-full py-1 pr-3 pl-1.5 text-xs font-medium"
                >
                  <HabitIconBadge
                    emoji={tpl.preset.emoji}
                    entryType={tpl.preset.entry_type}
                    color={tpl.preset.color}
                    emojiStyle={emojiStyle}
                    size="sm"
                  />
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Vector Icon + Habit name row */}
          <div>
            <label
              className="mb-1.5 block text-xs font-medium"
              style={{ color: 'var(--th-muted)' }}
            >
              Vector icon & habit name
            </label>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowIconPicker((v) => !v)}
                aria-expanded={showIconPicker}
                title="Choose vector icon"
                aria-label="Choose habit icon"
                className="th-press shrink-0 rounded-xl outline-none"
                style={
                  showIconPicker
                    ? {
                        boxShadow: '0 0 0 2px var(--th-surface), 0 0 0 3.5px var(--th-accent)',
                      }
                    : undefined
                }
              >
                <HabitIconBadge
                  emoji={emoji}
                  entryType={entryType}
                  color={color}
                  emojiStyle={emojiStyle}
                />
              </button>

              <input
                type="text"
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Weight Check, Gym, Read 20 pages"
                className="th-input flex-1 px-3.5 py-2.5 text-sm"
              />
            </div>

            {/* Smooth animated accordion dropdown for vector icon picker */}
            <div className="th-week-row" data-open={showIconPicker} aria-hidden={!showIconPicker}>
              <div className="th-week-row-inner">
                <div
                  className="th-surface-alt mt-2.5 rounded-2xl border p-3"
                  style={{ borderColor: 'var(--th-border)' }}
                >
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-medium" style={{ color: 'var(--th-muted)' }}>
                      Choose a vector symbol
                    </span>

                    <div
                      className="inline-flex rounded-lg border p-0.5 text-[11px] font-medium"
                      style={{
                        backgroundColor: 'var(--th-surface)',
                        borderColor: 'var(--th-border)',
                      }}
                    >
                      <button
                        type="button"
                        tabIndex={showIconPicker ? 0 : -1}
                        onClick={() => onChangeEmojiStyle('color')}
                        className="th-press rounded-md px-2 py-0.5 outline-none"
                        style={
                          emojiStyle === 'color'
                            ? { backgroundColor: 'var(--th-accent)', color: 'var(--th-accent-fg)' }
                            : { color: 'var(--th-muted)' }
                        }
                      >
                        Color
                      </button>
                      <button
                        type="button"
                        tabIndex={showIconPicker ? 0 : -1}
                        onClick={() => onChangeEmojiStyle('grayscale')}
                        className="th-press rounded-md px-2 py-0.5 outline-none"
                        style={
                          emojiStyle === 'grayscale'
                            ? { backgroundColor: 'var(--th-accent)', color: 'var(--th-accent-fg)' }
                            : { color: 'var(--th-muted)' }
                        }
                      >
                        Grayscale
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8">
                    {VECTOR_HABIT_ICONS.map((item) => {
                      const IconComp = item.icon
                      const selected = emoji === item.id
                      const bg = emojiStyle === 'grayscale' ? '#27272a' : color
                      return (
                        <button
                          key={item.id}
                          type="button"
                          tabIndex={showIconPicker ? 0 : -1}
                          title={item.label}
                          aria-label={item.label}
                          onClick={() => {
                            setEmoji(item.id)
                            setShowIconPicker(false)
                          }}
                          className="th-press flex h-10 items-center justify-center rounded-xl outline-none"
                          style={
                            selected
                              ? {
                                  backgroundColor: bg,
                                  color: '#fafafa',
                                  boxShadow: '0 0 0 2px var(--th-surface), 0 0 0 3.5px var(--th-accent)',
                                }
                              : {
                                  backgroundColor: bg,
                                  color: '#fafafa',
                                  opacity: 0.82,
                                }
                          }
                        >
                          <IconComp className="h-[18px] w-[18px] stroke-[2]" />
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div>
            <label
              className="mb-1.5 block text-xs font-medium"
              style={{ color: 'var(--th-muted)' }}
            >
              Cue or short note <span className="opacity-70">(optional)</span>
            </label>
            <input
              type="text"
              maxLength={200}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe your habits"
              className="th-input w-full px-3.5 py-2 text-sm"
            />
          </div>

          {/* Entry type */}
          <div>
            <label
              className="mb-1.5 block text-xs font-medium"
              style={{ color: 'var(--th-muted)' }}
            >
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
                    className="th-control th-press flex flex-col items-start border p-2.5 text-left outline-none"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--th-accent)',
                            borderColor: 'var(--th-accent)',
                            color: 'var(--th-accent-fg)',
                          }
                        : {
                            backgroundColor: 'var(--th-surface)',
                            borderColor: 'var(--th-border)',
                            color: 'var(--th-text)',
                          }
                    }
                  >
                    <Icon className="mb-1.5 h-4 w-4" />
                    <span className="text-xs font-semibold">{item.label}</span>
                    <span className="text-[10px] opacity-70">{item.sub}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Smooth animated Digits config section */}
          <div className="th-week-row" data-open={entryType === 'number'} aria-hidden={entryType !== 'number'}>
            <div className="th-week-row-inner">
              <div
                className="th-surface-alt grid grid-cols-3 gap-2.5 rounded-xl border p-3"
                style={{ borderColor: 'var(--th-border)' }}
              >
                <div>
                  <label className="mb-1 block text-[11px] font-medium" style={{ color: 'var(--th-muted)' }}>
                    Unit
                  </label>
                  <input
                    type="text"
                    maxLength={20}
                    tabIndex={entryType === 'number' ? 0 : -1}
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="kg, min, L"
                    className="th-input w-full px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium" style={{ color: 'var(--th-muted)' }}>
                    Target
                  </label>
                  <input
                    type="number"
                    step="any"
                    tabIndex={entryType === 'number' ? 0 : -1}
                    value={targetValue}
                    onChange={(e) => setTargetValue(e.target.value)}
                    placeholder="e.g. 70"
                    className="th-input font-mono-nums w-full px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium" style={{ color: 'var(--th-muted)' }}>
                    Goal rule
                  </label>
                  <select
                    tabIndex={entryType === 'number' ? 0 : -1}
                    value={targetDirection}
                    onChange={(e) => setTargetDirection(e.target.value as TargetDirection)}
                    className="th-input w-full px-2 py-1.5 text-xs"
                  >
                    <option value="at_least">At least ≥</option>
                    <option value="at_most">At most ≤</option>
                    <option value="exact">Exact =</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Reminder times */}
          <div>
            <label
              className="mb-1.5 block text-xs font-medium"
              style={{ color: 'var(--th-muted)' }}
            >
              Reminder times <span className="opacity-70">(optional, add one or more)</span>
            </label>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <div className="min-w-0 overflow-hidden">
                <input
                  type="time"
                  value={newTime}
                  onChange={(e) => setNewTime(e.target.value)}
                  aria-label="Reminder time"
                  className="th-input th-time-input font-mono-nums h-10 w-full min-w-0 max-w-full px-3 text-sm"
                />
              </div>
              <button
                type="button"
                onClick={addReminderTime}
                className="th-btn-secondary inline-flex h-10 shrink-0 items-center justify-center gap-1 whitespace-nowrap px-3.5 text-xs font-medium"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                Add time
              </button>
            </div>
            {reminderTimes.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-2">
                {reminderTimes.map((t) => (
                  <span
                    key={t}
                    className="th-surface-alt font-mono-nums inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs"
                    style={{ color: 'var(--th-text)' }}
                  >
                    {formatTime12h(t)}
                    <button
                      type="button"
                      onClick={() => removeReminderTime(t)}
                      className="opacity-60 hover:opacity-100"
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
              <label className="text-xs font-medium" style={{ color: 'var(--th-muted)' }}>
                Repeat on
              </label>
              <div className="flex gap-2 text-[11px]" style={{ color: 'var(--th-muted)' }}>
                <button
                  type="button"
                  onClick={() => setScheduleDays([0, 1, 2, 3, 4, 5, 6])}
                  className="hover:underline"
                >
                  Every day
                </button>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => setScheduleDays([1, 2, 3, 4, 5])}
                  className="hover:underline"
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
                    className="th-control th-press border py-2 text-xs font-medium outline-none"
                    style={
                      selected
                        ? {
                            backgroundColor: 'var(--th-accent)',
                            borderColor: 'var(--th-accent)',
                            color: 'var(--th-accent-fg)',
                          }
                        : {
                            backgroundColor: 'var(--th-surface)',
                            borderColor: 'var(--th-border)',
                            color: 'var(--th-muted)',
                          }
                    }
                  >
                    {d.short}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Color accent */}
          <div>
            <label
              className="mb-1.5 block text-xs font-medium"
              style={{ color: 'var(--th-muted)' }}
            >
              Icon & graph color
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {HABIT_COLORS.map((swatch) => (
                <button
                  key={swatch.value}
                  type="button"
                  title={swatch.name}
                  onClick={() => setColor(swatch.value)}
                  className={`th-press h-7 w-7 rounded-full outline-none ${
                    color === swatch.value ? 'scale-110' : 'opacity-80 hover:opacity-100'
                  }`}
                  style={{
                    backgroundColor: swatch.value,
                    boxShadow:
                      color === swatch.value
                        ? '0 0 0 2px var(--th-surface), 0 0 0 4px var(--th-accent)'
                        : undefined,
                  }}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2.5 text-sm font-medium"
              style={{ color: 'var(--th-muted)' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="th-btn-primary rounded-full px-5 py-2.5 text-sm font-medium disabled:opacity-50"
            >
              {saving ? 'Saving...' : initialHabit ? 'Save changes' : 'Create habit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
