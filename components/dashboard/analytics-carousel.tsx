'use client'

import { useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { AnalyticsLineChart, AnalyticsBarChart } from './analytics-charts'
import type { ValueFormat } from './analytics-charts'

type ChartType = 'line' | 'bar'

export type AnalyticsChartSpec = {
  key: string
  title: string
  subtitle?: string
  type: ChartType
  values: number[]
  valueFormat: ValueFormat
  labels?: string[]
}

function clamp01(n: number) {
  if (Number.isNaN(n)) return 0
  return Math.max(0, Math.min(1, n))
}

function formatValue(v: number, fmt: ValueFormat) {
  if (fmt === 'percent') return `${Math.round(clamp01(v) * 100)}%`
  return `${Math.round(v)}`
}

export function AnalyticsCarousel({ charts }: { charts: AnalyticsChartSpec[] }) {
  const safeCharts = charts.filter((c) => c.values && c.values.length > 0)
  const [idx, setIdx] = useState(0)
  const touchStartX = useRef<number | null>(null)

  const count = safeCharts.length
  const chart = safeCharts[Math.min(idx, Math.max(0, count - 1))]

  const next = () => setIdx((i) => (count <= 1 ? 0 : (i + 1) % count))
  const prev = () => setIdx((i) => (count <= 1 ? 0 : (i - 1 + count) % count))

  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null
  }

  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current == null) return
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current
    const dx = endX - touchStartX.current
    touchStartX.current = null
    if (Math.abs(dx) < 40) return
    if (dx < 0) next()
    else prev()
  }

  const summary = useMemo(() => {
    if (!chart) return null
    const last = chart.values[chart.values.length - 1] ?? 0
    return formatValue(last, chart.valueFormat)
  }, [chart])

  if (!chart) {
    return (
      <div className="text-sm text-gray-500">
        No analytics yet.
      </div>
    )
  }

  return (
    <div
      className="select-none"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-sm font-medium">{chart.title}</div>
          {chart.subtitle && <div className="text-xs text-gray-500 mt-0.5">{chart.subtitle}</div>}
        </div>
        <div className="flex items-center gap-2">
          <div className="text-sm font-semibold tabular-nums">{summary}</div>
          {count > 1 && (
            <div className="flex items-center gap-1">
              <Button
                type="button"
                size="icon"
                variant="outline"
                className="h-8 w-8"
                onClick={prev}
                aria-label="Previous chart"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="outline"
                className="h-8 w-8"
                onClick={next}
                aria-label="Next chart"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      </div>

      <div className="mt-3 w-full">
        {chart.type === 'line' ? (
          <AnalyticsLineChart
            values={chart.values}
            labels={chart.labels}
            valueFormat={chart.valueFormat}
          />
        ) : (
          <AnalyticsBarChart
            values={chart.values}
            labels={chart.labels}
            valueFormat={chart.valueFormat}
          />
        )}
      </div>

      {count > 1 && (
        <div className="mt-3 flex items-center justify-center gap-1.5">
          {safeCharts.map((c, i) => (
            <button
              key={c.key}
              type="button"
              className={cn(
                'h-1.5 w-1.5 rounded-full transition-colors',
                i === idx ? 'bg-primary' : 'bg-muted-foreground/40'
              )}
              aria-label={`Select ${c.title}`}
              onClick={() => setIdx(i)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

