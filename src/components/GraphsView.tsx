import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Calendar,
  CheckCircle2,
  Flame,
  Layers,
  ListChecks,
  Search,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import {
  calculateStreak,
  formatShortChartDate,
  getLastNDates,
  getTodayKey,
  isEntryLogged,
  isHabitScheduledForDate,
} from '../lib/dates'
import { resolveVectorIcon } from '../lib/habitIcons'
import type { EmojiStyle, Habit, HabitEntry } from '../types/habit'

interface GraphsViewProps {
  habits: Habit[]
  entries: HabitEntry[]
  emojiStyle: EmojiStyle
  hasFullHistory: boolean
  loadingFullHistory: boolean
  onLoadAllHistory: () => Promise<HabitEntry[]> | void
}

type RangeKey = '7d' | '30d' | '90d' | 'all'

export function GraphsView({
  habits,
  entries,
  emojiStyle,
  hasFullHistory,
  loadingFullHistory,
  onLoadAllHistory,
}: GraphsViewProps) {
  const activeHabits = useMemo(() => habits.filter((h) => !h.is_archived), [habits])
  const [range, setRange] = useState<RangeKey>('30d')
  const [selectedHabitId, setSelectedHabitId] = useState<number | null>(() => {
    const firstNumeric = activeHabits.find((h) => h.entry_type === 'number')
    return firstNumeric?.id ?? activeHabits[0]?.id ?? null
  })
  const [textSearch, setTextSearch] = useState('')
  const graphContentRef = useRef<HTMLDivElement | null>(null)
  const [graphHeight, setGraphHeight] = useState<number | null>(null)
  const [enableHeightTransition, setEnableHeightTransition] = useState(false)

  const effectiveHabitId =
    selectedHabitId && activeHabits.some((h) => h.id === selectedHabitId)
      ? selectedHabitId
      : activeHabits[0]?.id ?? null

  const selectedHabit = activeHabits.find((h) => h.id === effectiveHabitId) ?? null

  // Smoothly animate the per-habit graph box height whenever switching between habit types
  useEffect(() => {
    const el = graphContentRef.current
    if (!el) return

    const updateHeight = () => {
      const next = Math.ceil(el.getBoundingClientRect().height)
      if (next > 0) {
        setGraphHeight((prev) => {
          if (prev !== null && prev !== next) {
            setEnableHeightTransition(true)
          }
          return next
        })
      }
    }

    updateHeight()
    const observer = new ResizeObserver(updateHeight)
    observer.observe(el)
    return () => observer.disconnect()
  }, [effectiveHabitId, range])

  const rangeDays = range === '7d' ? 7 : range === '30d' ? 30 : range === '90d' ? 90 : 180
  const dateWindow = useMemo(() => getLastNDates(rangeDays), [rangeDays])
  const windowStart = dateWindow[0]

  // Overall KPI metrics for the selected range
  const overview = useMemo(() => {
    let scheduledTotal = 0
    let loggedTotal = 0
    const entryLookup = new Map<string, HabitEntry>()
    for (const e of entries) {
      entryLookup.set(`${e.habit_id}:${e.entry_date}`, e)
    }

    const datesToCheck = range === 'all' ? getLastNDates(90) : dateWindow
    for (const d of datesToCheck) {
      for (const h of activeHabits) {
        if (isHabitScheduledForDate(h, d)) {
          scheduledTotal++
          if (isEntryLogged(h, entryLookup.get(`${h.id}:${d}`))) {
            loggedTotal++
          }
        }
      }
    }

    let bestStreak = 0
    for (const h of activeHabits) {
      const s = calculateStreak(h, entries)
      if (s.current > bestStreak) bestStreak = s.current
    }

    const completionRate = scheduledTotal > 0 ? Math.round((loggedTotal / scheduledTotal) * 100) : 0
    return {
      completionRate,
      bestStreak,
      totalEntries: entries.length,
      activeCount: activeHabits.length,
    }
  }, [activeHabits, entries, dateWindow, range])

  // 84-day (12-week) overall activity heatmap
  const heatmapDays = useMemo(() => {
    const days = getLastNDates(84)
    const entryLookup = new Map<string, HabitEntry>()
    for (const e of entries) {
      entryLookup.set(`${e.habit_id}:${e.entry_date}`, e)
    }
    return days.map((dateKey) => {
      const scheduled = activeHabits.filter((h) => isHabitScheduledForDate(h, dateKey))
      const done = scheduled.filter((h) => isEntryLogged(h, entryLookup.get(`${h.id}:${dateKey}`))).length
      const ratio = scheduled.length > 0 ? done / scheduled.length : 0
      return { dateKey, done, total: scheduled.length, ratio }
    })
  }, [activeHabits, entries])

  // Per-habit series data
  const habitSeries = useMemo(() => {
    if (!selectedHabit) return []
    const habitEntries = entries.filter((e) => e.habit_id === selectedHabit.id)
    const byDate = new Map(habitEntries.map((e) => [e.entry_date, e]))

    if (selectedHabit.entry_type === 'number') {
      const filtered = habitEntries
        .filter((e) => e.numeric_value !== null && (range === 'all' || e.entry_date >= windowStart))
        .sort((a, b) => a.entry_date.localeCompare(b.entry_date))
      return filtered.map((e) => ({
        date: e.entry_date,
        label: formatShortChartDate(e.entry_date),
        value: e.numeric_value as number,
      }))
    }

    const dates =
      range === 'all'
        ? getLastNDates(Math.min(90, Math.max(14, habitEntries.length * 2)))
        : dateWindow
    return dates.map((d) => {
      const entry = byDate.get(d)
      const logged = isEntryLogged(selectedHabit, entry)
      return {
        date: d,
        label: formatShortChartDate(d),
        value: logged ? 1 : 0,
      }
    })
  }, [selectedHabit, entries, range, windowStart, dateWindow])

  // Numeric stats
  const numericStats = useMemo(() => {
    if (!selectedHabit || selectedHabit.entry_type !== 'number' || habitSeries.length === 0) {
      return null
    }
    const vals = habitSeries.map((p) => p.value)
    const latest = vals[vals.length - 1]
    const first = vals[0]
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length
    const min = Math.min(...vals)
    const max = Math.max(...vals)
    const change = Number((latest - first).toFixed(2))
    return {
      latest: Number(latest.toFixed(2)),
      avg: Number(avg.toFixed(2)),
      min: Number(min.toFixed(2)),
      max: Number(max.toFixed(2)),
      change,
    }
  }, [selectedHabit, habitSeries])

  // Text logs for text habit
  const textLogs = useMemo(() => {
    if (!selectedHabit || selectedHabit.entry_type !== 'text') return []
    const q = textSearch.trim().toLowerCase()
    return entries
      .filter(
        (e) =>
          e.habit_id === selectedHabit.id &&
          e.text_value &&
          e.text_value.trim().length > 0 &&
          (range === 'all' || e.entry_date >= windowStart) &&
          (!q || e.text_value.toLowerCase().includes(q) || e.entry_date.includes(q))
      )
      .sort((a, b) => b.entry_date.localeCompare(a.entry_date))
  }, [selectedHabit, entries, range, windowStart, textSearch])

  const selectedStreak = useMemo(() => {
    if (!selectedHabit) return { current: 0, best: 0 }
    return calculateStreak(selectedHabit, entries, getTodayKey())
  }, [selectedHabit, entries])

  if (activeHabits.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-300 bg-white/60 px-6 py-12 text-center dark:border-zinc-800 dark:bg-zinc-900/40">
        <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">No data to graph yet</p>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          Create a habit and log a few days to see trends, streaks, and heatmaps here.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Header + Range Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight" style={{ color: 'var(--th-text)' }}>
            Activity
          </h2>
          <p className="text-xs" style={{ color: 'var(--th-muted)' }}>
            Clean trends generated directly from your structured habit logs
          </p>
        </div>

        <div
          className="th-card inline-flex p-1 text-xs font-medium"
          style={{ borderRadius: 'var(--th-radius-control)' }}
        >
          {(['7d', '30d', '90d', 'all'] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setRange(key)
                if (key === 'all' && !hasFullHistory) {
                  void onLoadAllHistory()
                }
              }}
              className="rounded-lg px-2.5 py-1 uppercase transition"
              style={
                range === key
                  ? { backgroundColor: 'var(--th-accent)', color: 'var(--th-accent-fg)' }
                  : { color: 'var(--th-muted)' }
              }
            >
              {key === 'all' && loadingFullHistory ? '...' : key}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Strip — 4 crisp cards side by side on both mobile and desktop */}
      <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
        <StatCard
          label="Consistency"
          shortLabel="Rate"
          value={`${overview.completionRate}%`}
          icon={<CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 sm:h-4 sm:w-4" />}
          stagger={0}
        />
        <StatCard
          label="Best streak"
          shortLabel="Streak"
          value={`${overview.bestStreak}d`}
          icon={<Flame className="h-3.5 w-3.5 text-amber-500 sm:h-4 sm:w-4" />}
          stagger={1}
        />
        <StatCard
          label="Total logs"
          shortLabel="Logs"
          value={String(overview.totalEntries)}
          icon={<Layers className="h-3.5 w-3.5 text-sky-500 sm:h-4 sm:w-4" />}
          stagger={2}
        />
        <StatCard
          label="Active habits"
          shortLabel="Habits"
          value={String(overview.activeCount)}
          icon={<ListChecks className="h-3.5 w-3.5 text-violet-500 sm:h-4 sm:w-4" />}
          stagger={3}
        />
      </div>

      {/* Per-Habit Graph Card */}
      <section className="th-card th-card-enter p-4 sm:p-5" style={{ '--stagger': 4 } as React.CSSProperties}>
        {/* Habit selector pills */}
        <div className="-mx-1 mb-4 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {activeHabits.map((h) => {
            const active = h.id === selectedHabit?.id
            const PillIcon = resolveVectorIcon(h.emoji, h.entry_type)
            return (
              <button
                key={h.id}
                type="button"
                onClick={() => setSelectedHabitId(h.id)}
                className="th-press inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium"
                style={
                  active
                    ? {
                        backgroundColor: 'var(--th-accent)',
                        borderColor: 'var(--th-accent)',
                        color: 'var(--th-accent-fg)',
                      }
                    : {
                        backgroundColor: 'var(--th-surface-alt)',
                        borderColor: 'var(--th-border)',
                        color: 'var(--th-text)',
                      }
                }
              >
                {PillIcon ? (
                  <PillIcon
                    className="h-3.5 w-3.5 stroke-[2]"
                    style={{
                      color: active
                        ? 'var(--th-accent-fg)'
                        : emojiStyle === 'grayscale'
                          ? 'var(--th-muted)'
                          : h.color,
                    }}
                  />
                ) : (
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: h.color }}
                  />
                )}
                {h.name}
              </button>
            )
          })}
        </div>

        {selectedHabit && (
          <div
            className="overflow-hidden"
            style={{
              height: graphHeight !== null ? `${graphHeight}px` : 'auto',
              transition: enableHeightTransition
                ? 'height 340ms cubic-bezier(0.22, 1, 0.36, 1)'
                : undefined,
            }}
          >
            <div ref={graphContentRef} key={selectedHabit.id} className="th-chart-fade">
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold" style={{ color: 'var(--th-text)' }}>
                  {selectedHabit.name}
                </h3>
                <p className="text-xs" style={{ color: 'var(--th-muted)' }}>
                  {selectedHabit.entry_type === 'number'
                    ? `Numeric trend${selectedHabit.unit ? ` (${selectedHabit.unit})` : ''}`
                    : selectedHabit.entry_type === 'checkbox'
                      ? 'Daily completion history'
                      : 'Text log frequency & entries'}
                </p>
              </div>
              <div className="font-mono-nums flex items-center gap-3 text-xs" style={{ color: 'var(--th-muted)' }}>
                <span>Current: {selectedStreak.current}d</span>
                <span>Best: {selectedStreak.best}d</span>
              </div>
            </div>

            {/* Number Habit Line/Area Chart */}
            {selectedHabit.entry_type === 'number' && (
              <>
                {numericStats && (
                  <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <MiniMetric
                      label="Latest"
                      value={`${numericStats.latest}${selectedHabit.unit ? ` ${selectedHabit.unit}` : ''}`}
                    />
                    <MiniMetric
                      label="Average"
                      value={`${numericStats.avg}${selectedHabit.unit ? ` ${selectedHabit.unit}` : ''}`}
                    />
                    <MiniMetric
                      label="Min / Max"
                      value={`${numericStats.min} – ${numericStats.max}`}
                    />
                    <MiniMetric
                      label="Change"
                      value={`${numericStats.change > 0 ? '+' : ''}${numericStats.change}${selectedHabit.unit ? ` ${selectedHabit.unit}` : ''}`}
                      icon={
                        numericStats.change >= 0 ? (
                          <TrendingUp className="h-3.5 w-3.5 text-zinc-500" />
                        ) : (
                          <TrendingDown className="h-3.5 w-3.5 text-zinc-500" />
                        )
                      }
                    />
                  </div>
                )}

                {habitSeries.length < 2 ? (
                  <div className="flex h-52 items-center justify-center rounded-xl bg-zinc-50 text-xs text-zinc-500 dark:bg-zinc-950/60 dark:text-zinc-400">
                    Log at least 2 entries in this period to render a trend curve.
                  </div>
                ) : (
                  <div className="h-60 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={habitSeries} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                        <defs>
                          <linearGradient id="habitAreaFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={selectedHabit.color} stopOpacity={0.22} />
                            <stop offset="95%" stopColor={selectedHabit.color} stopOpacity={0.01} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(161,161,170,0.2)" vertical={false} />
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 11, fill: '#71717a' }}
                          axisLine={false}
                          tickLine={false}
                          minTickGap={24}
                        />
                        <YAxis
                          domain={['auto', 'auto']}
                          tick={{ fontSize: 11, fill: '#71717a' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            borderRadius: '12px',
                            border: '1px solid rgba(161,161,170,0.25)',
                            backgroundColor: '#18181b',
                            color: '#fafafa',
                            fontSize: '12px',
                          }}
                          formatter={(value: number) => [
                            `${value}${selectedHabit.unit ? ` ${selectedHabit.unit}` : ''}`,
                            selectedHabit.name,
                          ]}
                        />
                        {selectedHabit.target_value !== null && (
                          <ReferenceLine
                            y={selectedHabit.target_value}
                            stroke="#10b981"
                            strokeDasharray="4 4"
                            label={{
                              value: `Goal ${selectedHabit.target_value}`,
                              position: 'insideTopRight',
                              fill: '#10b981',
                              fontSize: 10,
                            }}
                          />
                        )}
                        <Area
                          type="monotone"
                          dataKey="value"
                          stroke={selectedHabit.color}
                          strokeWidth={2.25}
                          fill="url(#habitAreaFill)"
                          dot={{ r: 3, fill: selectedHabit.color, strokeWidth: 0 }}
                          activeDot={{ r: 5 }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </>
            )}

            {/* Checkbox or Text frequency bar chart */}
            {selectedHabit.entry_type !== 'number' && (
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={habitSeries} margin={{ top: 8, right: 6, left: -24, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(161,161,170,0.16)" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 10, fill: '#71717a' }}
                      axisLine={false}
                      tickLine={false}
                      minTickGap={22}
                    />
                    <YAxis
                      domain={[0, 1]}
                      ticks={[0, 1]}
                      tickFormatter={(v: number) => (v === 1 ? 'Done' : '')}
                      tick={{ fontSize: 10, fill: '#71717a' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid rgba(161,161,170,0.25)',
                        backgroundColor: '#18181b',
                        color: '#fafafa',
                        fontSize: '12px',
                      }}
                      formatter={(value: number) => [value === 1 ? 'Logged' : 'Not logged', selectedHabit.name]}
                    />
                    <Bar dataKey="value" fill={selectedHabit.color} radius={[6, 6, 0, 0]} maxBarSize={22} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Text journal timeline */}
            {selectedHabit.entry_type === 'text' && (
              <div className="mt-5 border-t border-zinc-100 pt-4 dark:border-zinc-800">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Saved entries ({textLogs.length})
                  </span>
                  <div className="relative w-48">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                    <input
                      type="text"
                      value={textSearch}
                      onChange={(e) => setTextSearch(e.target.value)}
                      placeholder="Filter notes..."
                      className="w-full rounded-lg border border-zinc-200 bg-zinc-50 py-1 pr-2.5 pl-8 text-xs text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-zinc-900 focus:bg-white dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-zinc-400 dark:focus:bg-zinc-950"
                    />
                  </div>
                </div>
                {textLogs.length === 0 ? (
                  <p className="py-4 text-center text-xs text-zinc-400">No text entries in this range.</p>
                ) : (
                  <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                    {textLogs.map((log) => (
                      <div
                        key={log.id}
                        className="rounded-xl border border-zinc-100 bg-zinc-50/70 px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/60"
                      >
                        <div className="font-mono-nums text-[10px] font-medium text-zinc-400">
                          {log.entry_date}
                        </div>
                        <p className="mt-0.5 text-xs leading-relaxed text-zinc-800 dark:text-zinc-200">
                          {log.text_value}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            </div>
          </div>
        )}
      </section>

      {/* Overall 12-week Activity Heatmap */}
      <section className="th-card th-card-enter p-4 sm:p-5" style={{ '--stagger': 5 } as React.CSSProperties}>
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4" style={{ color: 'var(--th-muted)' }} />
            <h3 className="text-sm font-semibold" style={{ color: 'var(--th-text)' }}>
              12-Week Activity Heatmap
            </h3>
          </div>
          <div className="flex items-center gap-1 text-[10px]" style={{ color: 'var(--th-muted)' }}>
            <span>Less</span>
            <span className="th-surface-alt h-2.5 w-2.5 rounded-xs" />
            <span className="h-2.5 w-2.5 rounded-xs bg-emerald-200 dark:bg-emerald-900/80" />
            <span className="h-2.5 w-2.5 rounded-xs bg-emerald-400 dark:bg-emerald-700" />
            <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600 dark:bg-emerald-500" />
            <span>More</span>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-1.5 sm:gap-2">
          {heatmapDays.map((cell) => {
            const tone =
              cell.ratio === 0
                ? 'th-surface-alt'
                : cell.ratio < 0.45
                  ? 'bg-emerald-200 dark:bg-emerald-900/70'
                  : cell.ratio < 0.85
                    ? 'bg-emerald-400 dark:bg-emerald-700'
                    : 'bg-emerald-600 dark:bg-emerald-500'
            return (
              <div
                key={cell.dateKey}
                title={`${cell.dateKey}: ${cell.done}/${cell.total} completed`}
                className={`aspect-square rounded-sm transition hover:scale-110 ${tone}`}
              />
            )
          })}
        </div>
      </section>
    </div>
  )
}

function StatCard({
  label,
  shortLabel,
  value,
  icon,
  stagger = 0,
}: {
  label: string
  shortLabel: string
  value: string
  icon: React.ReactNode
  stagger?: number
}) {
  return (
    <div
      className="th-card th-card-interactive th-card-enter flex flex-col items-center justify-center px-2 py-3 text-center sm:items-start sm:px-3.5 sm:py-3.5 sm:text-left"
      style={{ '--stagger': stagger } as React.CSSProperties}
    >
      <div className="th-surface-alt mb-1.5 flex h-7 w-7 items-center justify-center rounded-lg sm:mb-2">
        {icon}
      </div>
      <div
        className="font-mono-nums text-base leading-none font-semibold tracking-tight sm:text-xl"
        style={{ color: 'var(--th-text)' }}
      >
        {value}
      </div>
      <div
        className="mt-1 max-w-full truncate text-[10px] font-medium sm:text-[11px]"
        style={{ color: 'var(--th-muted)' }}
      >
        <span className="sm:hidden">{shortLabel}</span>
        <span className="hidden sm:inline">{label}</span>
      </div>
    </div>
  )
}

function MiniMetric({
  label,
  value,
  icon,
}: {
  label: string
  value: string
  icon?: React.ReactNode
}) {
  return (
    <div
      className="th-surface-alt rounded-xl border px-3 py-2"
      style={{ borderColor: 'var(--th-border)' }}
    >
      <div className="text-[10px] font-medium uppercase" style={{ color: 'var(--th-muted)' }}>
        {label}
      </div>
      <div
        className="font-mono-nums mt-0.5 flex items-center gap-1 text-xs font-semibold"
        style={{ color: 'var(--th-text)' }}
      >
        {icon}
        {value}
      </div>
    </div>
  )
}
