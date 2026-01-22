'use client'

interface RadialProgressProps {
  /** Current value */
  value: number
  /** Maximum value */
  max: number
  /** Size in pixels (default: 64) */
  size?: number
  /** Stroke width (default: 6) */
  strokeWidth?: number
  /** Additional className */
  className?: string
}

export function RadialProgress({
  value,
  max,
  size = 64,
  strokeWidth = 6,
  className = '',
}: RadialProgressProps) {
  const progress = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0
  const percentage = Math.round(progress * 100)

  // Calculate radius and circumference for the ring
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - progress * circumference

  // Center position
  const center = size / 2

  return (
    <div
      className={`relative select-none ${className}`}
      style={{ width: size, height: size }}
    >
      {/* White circle background */}
      <div
        className="absolute rounded-full bg-card border border-gray-200 dark:border-gray-700"
        style={{
          width: size + 8,
          height: size + 8,
          left: -4,
          top: -4,
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
        }}
      />
      <svg width={size} height={size} className="transform -rotate-90 relative z-10">
        {/* Background ring */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="stroke-gray-200"
        />
        {/* Progress ring */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          className="stroke-blue-600 transition-all duration-300"
        />
      </svg>
      {/* Center text */}
      <div className="absolute inset-0 flex items-center justify-center z-10">
        <span className="text-sm font-semibold text-gray-900">{percentage}%</span>
      </div>
    </div>
  )
}

