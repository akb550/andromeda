'use client'

import { cn } from '@/lib/utils'

export type ProgressStatus = 'not-started' | 'in-progress' | 'complete' | 'struggling'

interface BrainProgressProps {
  current: number
  total: number
  status?: ProgressStatus
  className?: string
}

export function BrainProgress({
  current,
  total,
  status = 'not-started',
  className,
}: BrainProgressProps) {
  const percentage = total > 0 ? Math.round((current / total) * 100) : 0
  const normalizedPercentage = Math.min(100, Math.max(0, percentage))

  // Determine status if not explicitly provided
  const actualStatus: ProgressStatus =
    status === 'not-started' && current > 0
      ? 'in-progress'
      : status === 'not-started' && current === 0
      ? 'not-started'
      : status === 'in-progress' && current === total && total > 0
      ? 'complete'
      : status

  // Color based on status
  const colorConfig = {
    'not-started': { fill: '#9CA3AF', stroke: '#6B7280' }, // gray
    'in-progress': { fill: '#3B82F6', stroke: '#2563EB' }, // blue
    complete: { fill: '#10B981', stroke: '#059669' }, // green
    struggling: { fill: '#EF4444', stroke: '#DC2626' }, // red
  }

  const colors = colorConfig[actualStatus]

  // Generate neural pathways (like Touch ID fingerprint lines)
  // These radiate from the center and fill outward based on progress
  const numPathways = 20
  const pathways = Array.from({ length: numPathways }, (_, i) => {
    const angle = (i * 360) / numPathways
    const radians = (angle * Math.PI) / 180
    const centerX = 50
    const centerY = 50
    const maxRadius = 40

    // Create a curved pathway (like neural pathway)
    const points: Array<{ x: number; y: number }> = []
    const segments = 8

    for (let j = 0; j <= segments; j++) {
      const t = j / segments
      const radius = t * maxRadius
      // Add some curvature to make it look more organic
      const curveOffset = Math.sin(t * Math.PI) * 3
      const x = centerX + (radius + curveOffset) * Math.cos(radians)
      const y = centerY + (radius + curveOffset) * Math.sin(radians)
      points.push({ x, y })
    }

    // Determine how much of this pathway should be filled
    // Pathways fill from center outward
    const pathwayProgress = (i / numPathways) * 100
    const shouldFill = pathwayProgress <= normalizedPercentage
    const fillAmount = shouldFill ? 1 : Math.max(0, (normalizedPercentage - pathwayProgress + 5) / 5)

    return {
      points,
      fillAmount,
      shouldFill,
    }
  })

  return (
    <div className={cn('fixed top-4 right-4 z-50', className)}>
      <div className="relative w-16 h-16">
        <svg
          width="64"
          height="64"
          viewBox="0 0 100 100"
          className="drop-shadow-lg"
        >
          {/* Brain outline (simplified brain shape) */}
          <path
            d="M50,20 C35,20 25,30 25,45 C25,50 27,55 30,58 C28,62 30,68 35,70 C33,75 38,80 45,80 C52,80 57,75 55,70 C60,68 62,62 60,58 C63,55 65,50 65,45 C65,30 55,20 50,20 Z"
            fill="none"
            stroke={colors.stroke}
            strokeWidth="1.5"
            className="transition-colors duration-300"
          />

          {/* Neural pathways (fill from center outward) */}
          {pathways.map((pathway, i) => {
            if (pathway.fillAmount <= 0) return null

            const pathData = pathway.points
              .slice(0, Math.ceil(pathway.points.length * pathway.fillAmount))
              .map((p, idx) => (idx === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`))
              .join(' ')

            return (
              <path
                key={i}
                d={pathData}
                fill="none"
                stroke={colors.fill}
                strokeWidth="1.2"
                strokeLinecap="round"
                opacity={pathway.fillAmount}
                className="transition-all duration-500"
              />
            )
          })}

          {/* Center core (always visible) */}
          <circle
            cx="50"
            cy="50"
            r="8"
            fill={colors.fill}
            className="transition-colors duration-300"
          />

          {/* Progress ring (outer) */}
          <circle
            cx="50"
            cy="50"
            r="45"
            fill="none"
            stroke={colors.stroke}
            strokeWidth="2"
            strokeDasharray={`${2 * Math.PI * 45}`}
            strokeDashoffset={`${2 * Math.PI * 45 * (1 - normalizedPercentage / 100)}`}
            className="transition-all duration-500"
            strokeLinecap="round"
            opacity="0.3"
          />
        </svg>

        {/* Percentage overlay */}
        <div
          className={cn(
            'absolute inset-0 flex items-center justify-center text-xs font-bold',
            actualStatus === 'not-started' && 'text-gray-600',
            actualStatus === 'in-progress' && 'text-blue-700',
            actualStatus === 'complete' && 'text-green-700',
            actualStatus === 'struggling' && 'text-red-700'
          )}
        >
          {percentage}%
        </div>
      </div>
    </div>
  )
}
