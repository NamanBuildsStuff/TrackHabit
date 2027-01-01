interface BrandLogoProps {
  compact?: boolean
}

export function BrandLogo({ compact = false }: BrandLogoProps) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      {/* Custom geometric rhythm / ascending streak emblem */}
      <div
        className="relative flex h-8 w-8 items-center justify-center rounded-[10px] shadow-xs transition-transform duration-200 hover:scale-[1.03]"
        style={{
          backgroundColor: 'var(--th-accent)',
          color: 'var(--th-accent-fg)',
        }}
      >
        <svg
          viewBox="0 0 28 28"
          className="h-5 w-5"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Three ascending rhythm pills + momentum spark dot */}
          <rect x="4.5" y="15.5" width="4.5" height="8" rx="2.25" fill="currentColor" opacity="0.45" />
          <rect x="11.75" y="10.5" width="4.5" height="13" rx="2.25" fill="currentColor" opacity="0.78" />
          <rect x="19" y="5.5" width="4.5" height="18" rx="2.25" fill="currentColor" />
          <circle cx="6.75" cy="9.5" r="2.25" fill="#10b981" />
        </svg>
      </div>

      {!compact && (
        <div className="flex items-baseline gap-0.5 leading-none">
          <span
            className="text-[15px] font-semibold tracking-[-0.03em]"
            style={{ color: 'var(--th-text)' }}
          >
            Track
          </span>
          <span
            className="text-[15px] font-normal tracking-[-0.02em]"
            style={{ color: 'var(--th-muted)' }}
          >
            Habit
          </span>
          <span className="ml-0.5 inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
        </div>
      )}
    </div>
  )
}
