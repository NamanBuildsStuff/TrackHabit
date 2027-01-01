export function LoadingSkeleton() {
  return (
    <div className="th-page-enter space-y-5" aria-busy="true" aria-label="Loading habits">
      {/* Greeting skeleton */}
      <div className="flex items-start justify-between pt-1">
        <div className="space-y-2">
          <div className="th-shimmer h-7 w-44 rounded-xl" />
          <div className="th-shimmer h-7 w-28 rounded-xl" />
          <div className="th-shimmer mt-2 h-3.5 w-36 rounded-lg" />
        </div>
        <div className="th-shimmer h-11 w-11 rounded-full" />
      </div>

      {/* Calendar strip skeleton */}
      <div className="th-card th-card-enter p-4 sm:p-5" style={{ '--stagger': 1 } as React.CSSProperties}>
        <div className="mb-4 flex items-center justify-between">
          <div className="th-shimmer h-4 w-28 rounded-lg" />
          <div className="flex gap-1.5">
            <div className="th-shimmer h-7 w-7 rounded-lg" />
            <div className="th-shimmer h-7 w-7 rounded-lg" />
          </div>
        </div>
        <div className="grid grid-cols-7 gap-2">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="flex flex-col items-center gap-2">
              <div className="th-shimmer h-2.5 w-7 rounded" />
              <div className="th-shimmer h-9 w-9 rounded-full" />
            </div>
          ))}
        </div>
        <div className="th-shimmer mt-5 h-1.5 w-full rounded-full" />
      </div>

      {/* Habit cards skeleton */}
      <div className="space-y-2.5">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className="th-card th-card-enter flex items-center gap-3.5 p-4"
            style={{ '--stagger': idx + 2 } as React.CSSProperties}
          >
            <div className="th-shimmer h-9 w-9 shrink-0 rounded-xl" />
            <div className="flex-1 space-y-2">
              <div className="th-shimmer h-4 w-36 rounded-lg" />
              <div className="th-shimmer h-3 w-52 rounded-lg" />
            </div>
            <div className="th-shimmer h-6 w-16 rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  )
}
