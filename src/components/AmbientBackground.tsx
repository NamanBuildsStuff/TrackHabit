interface AmbientBackgroundProps {
  enabled: boolean
}

/**
 * Soft, accent-harmonized moving aurora gradient blooming from the top edge
 * and fading smoothly into the base background canvas.
 */
export function AmbientBackground({ enabled }: AmbientBackgroundProps) {
  if (!enabled) return null

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{ opacity: 'var(--th-aura-opacity)' }}
    >
      {/* Top-left drifting accent bloom */}
      <div className="th-aurora-orb-a absolute -top-28 -left-24 h-[420px] w-[420px] rounded-full blur-3xl sm:h-[540px] sm:w-[540px]" />

      {/* Top-right analogous accent bloom */}
      <div className="th-aurora-orb-b absolute -top-24 -right-24 h-[440px] w-[440px] rounded-full blur-3xl sm:h-[580px] sm:w-[580px]" />

      {/* Upper-center luminous wash */}
      <div className="th-aurora-orb-c absolute top-12 left-1/2 h-[360px] w-[480px] -translate-x-1/2 rounded-full blur-3xl sm:h-[420px] sm:w-[640px]" />

      {/* Soft fade mask so the lower half stays calm and ultra-readable */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, transparent 0%, color-mix(in srgb, var(--th-bg) 55%, transparent) 42%, var(--th-bg) 78%)',
        }}
      />
    </div>
  )
}
