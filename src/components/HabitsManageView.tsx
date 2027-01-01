import { Archive, ArchiveRestore, CheckSquare, Clock, Hash, Pencil, Plus, Trash2, Type } from 'lucide-react'
import { calculateStreak, formatTime12h } from '../lib/dates'
import { WEEKDAYS, type EmojiStyle, type Habit, type HabitEntry } from '../types/habit'

interface HabitsManageViewProps {
  habits: Habit[]
  entries: HabitEntry[]
  emojiStyle: EmojiStyle
  onAdd: () => void
  onEdit: (habit: Habit) => void
  onArchiveToggle: (habit: Habit) => void
  onDelete: (habit: Habit) => void
}

export function HabitsManageView({
  habits,
  entries,
  emojiStyle,
  onAdd,
  onEdit,
  onArchiveToggle,
  onDelete,
}: HabitsManageViewProps) {
  const active = habits.filter((h) => !h.is_archived)
  const archived = habits.filter((h) => h.is_archived)

  function formatDays(days: number[]): string {
    if (!days || days.length === 7) return 'Every day'
    if (days.length === 5 && [1, 2, 3, 4, 5].every((d) => days.includes(d))) return 'Weekdays'
    if (days.length === 2 && days.includes(0) && days.includes(6)) return 'Weekends'
    return days.map((d) => WEEKDAYS.find((w) => w.day === d)?.label ?? '').join(', ')
  }

  function TypeBadge({ habit }: { habit: Habit }) {
    if (habit.entry_type === 'number') {
      return (
        <span
          className="th-surface-alt inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium"
          style={{ color: 'var(--th-muted)' }}
        >
          <Hash className="h-3 w-3" />
          Digits{habit.unit ? ` (${habit.unit})` : ''}
        </span>
      )
    }
    if (habit.entry_type === 'text') {
      return (
        <span
          className="th-surface-alt inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium"
          style={{ color: 'var(--th-muted)' }}
        >
          <Type className="h-3 w-3" />
          Text
        </span>
      )
    }
    return (
      <span
        className="th-surface-alt inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium"
        style={{ color: 'var(--th-muted)' }}
      >
        <CheckSquare className="h-3 w-3" />
        Checkbox
      </span>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold tracking-tight" style={{ color: 'var(--th-text)' }}>
          Manage Habits
        </h2>
        <p className="text-xs" style={{ color: 'var(--th-muted)' }}>
          Customize emojis, entry types, reminder times, schedules, and targets
        </p>
      </div>

      {active.length === 0 ? (
        <div className="th-card border-dashed px-6 py-12 text-center">
          <p className="text-sm font-medium" style={{ color: 'var(--th-text)' }}>
            No active habits
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--th-muted)' }}>
            Create your first habit to begin tracking.
          </p>
          <button
            type="button"
            onClick={onAdd}
            className="th-btn-primary mt-4 inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-medium"
          >
            <Plus className="h-4 w-4" />
            Add new habit
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {active.map((habit, idx) => {
            const streak = calculateStreak(habit, entries)
            const totalLogs = entries.filter((e) => e.habit_id === habit.id).length
            return (
              <div
                key={habit.id}
                className="th-card th-card-interactive th-card-enter flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                style={{ '--stagger': idx } as React.CSSProperties}
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {habit.emoji ? (
                      <span
                        className={`text-base leading-none ${
                          emojiStyle === 'grayscale' ? 'emoji-grayscale' : ''
                        }`}
                      >
                        {habit.emoji}
                      </span>
                    ) : (
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: habit.color }}
                      />
                    )}
                    <h3 className="text-sm font-semibold" style={{ color: 'var(--th-text)' }}>
                      {habit.name}
                    </h3>
                    <TypeBadge habit={habit} />
                  </div>
                  {habit.description && (
                    <p className="text-xs" style={{ color: 'var(--th-muted)' }}>
                      {habit.description}
                    </p>
                  )}
                  <div
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]"
                    style={{ color: 'var(--th-muted)' }}
                  >
                    <span>{formatDays(habit.schedule_days)}</span>
                    {habit.reminder_times.length > 0 && (
                      <span className="font-mono-nums inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {habit.reminder_times.map(formatTime12h).join(', ')}
                      </span>
                    )}
                    <span className="font-mono-nums">
                      {totalLogs} logs · {streak.best}d best
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => onEdit(habit)}
                    className="th-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onArchiveToggle(habit)}
                    title="Archive habit (keeps historical data)"
                    className="rounded-xl p-2 opacity-70 transition hover:opacity-100"
                    style={{ color: 'var(--th-muted)' }}
                  >
                    <Archive className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Delete "${habit.name}" and all its logged entries?`)) {
                        onDelete(habit)
                      }
                    }}
                    title="Delete habit"
                    className="rounded-xl p-2 text-rose-500/70 transition hover:bg-rose-500/10 hover:text-rose-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )
          })}

          <button
            type="button"
            onClick={onAdd}
            className="th-card th-card-interactive th-press flex w-full items-center justify-center gap-2 border-dashed py-3.5 text-sm font-medium"
            style={{ color: 'var(--th-muted)' }}
          >
            <Plus className="h-4 w-4" />
            Add new habit
          </button>
        </div>
      )}

      {archived.length > 0 && (
        <div className="space-y-2.5 pt-2">
          <h3
            className="text-xs font-semibold tracking-wider uppercase"
            style={{ color: 'var(--th-muted)' }}
          >
            Archived ({archived.length})
          </h3>
          {archived.map((habit) => (
            <div
              key={habit.id}
              className="th-card flex items-center justify-between gap-3 px-4 py-3 opacity-75"
            >
              <div className="flex items-center gap-2.5">
                {habit.emoji ? (
                  <span
                    className={`text-sm opacity-60 ${
                      emojiStyle === 'grayscale' ? 'emoji-grayscale' : ''
                    }`}
                  >
                    {habit.emoji}
                  </span>
                ) : (
                  <span
                    className="h-2.5 w-2.5 rounded-full opacity-50"
                    style={{ backgroundColor: habit.color }}
                  />
                )}
                <span className="text-sm line-through" style={{ color: 'var(--th-muted)' }}>
                  {habit.name}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onArchiveToggle(habit)}
                  className="th-btn-secondary inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium"
                >
                  <ArchiveRestore className="h-3.5 w-3.5" />
                  Restore
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Permanently delete "${habit.name}" and its entries?`)) {
                      onDelete(habit)
                    }
                  }}
                  className="rounded-xl p-1.5 text-rose-500/70 hover:bg-rose-500/10 hover:text-rose-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
