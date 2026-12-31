import { Archive, ArchiveRestore, CheckSquare, Clock, Hash, Pencil, Plus, Trash2, Type } from 'lucide-react'
import { calculateStreak, formatTime12h } from '../lib/dates'
import { WEEKDAYS, type Habit, type HabitEntry } from '../types/habit'

interface HabitsManageViewProps {
  habits: Habit[]
  entries: HabitEntry[]
  onAdd: () => void
  onEdit: (habit: Habit) => void
  onArchiveToggle: (habit: Habit) => void
  onDelete: (habit: Habit) => void
}

export function HabitsManageView({
  habits,
  entries,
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
        <span className="inline-flex items-center gap-1 rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
          <Hash className="h-3 w-3" />
          Digits{habit.unit ? ` (${habit.unit})` : ''}
        </span>
      )
    }
    if (habit.entry_type === 'text') {
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
          <Type className="h-3 w-3" />
          Text
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
        <CheckSquare className="h-3 w-3" />
        Checkbox
      </span>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Manage Habits
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Customize entry types, reminder times, schedules, and targets
          </p>
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
        >
          <Plus className="h-3.5 w-3.5" />
          New habit
        </button>
      </div>

      {active.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white/60 px-6 py-12 text-center dark:border-zinc-800 dark:bg-zinc-900/40">
          <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">No active habits</p>
          <p className="mt-1 text-xs text-zinc-500">Create your first habit to begin tracking.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {active.map((habit) => {
            const streak = calculateStreak(habit, entries)
            const totalLogs = entries.filter((e) => e.habit_id === habit.id).length
            return (
              <div
                key={habit.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-zinc-200/80 bg-white p-4 sm:flex-row sm:items-center dark:border-zinc-800/90 dark:bg-zinc-900/70"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: habit.color }}
                    />
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {habit.name}
                    </h3>
                    <TypeBadge habit={habit} />
                  </div>
                  {habit.description && (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">{habit.description}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-500 dark:text-zinc-400">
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
                    className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onArchiveToggle(habit)}
                    title="Archive habit (keeps historical data)"
                    className="rounded-xl p-2 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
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
                    className="rounded-xl p-2 text-zinc-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {archived.length > 0 && (
        <div className="space-y-2.5 pt-2">
          <h3 className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
            Archived ({archived.length})
          </h3>
          {archived.map((habit) => (
            <div
              key={habit.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-200/60 bg-zinc-50/70 px-4 py-3 dark:border-zinc-800/70 dark:bg-zinc-900/40"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="h-2.5 w-2.5 rounded-full opacity-50"
                  style={{ backgroundColor: habit.color }}
                />
                <span className="text-sm text-zinc-500 line-through">{habit.name}</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onArchiveToggle(habit)}
                  className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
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
                  className="rounded-xl p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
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
