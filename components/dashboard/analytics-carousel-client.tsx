'use client'

import dynamic from 'next/dynamic'
import type { AnalyticsChartSpec } from './analytics-carousel'

const AnalyticsCarousel = dynamic(
  () =>
    import('./analytics-carousel').then((mod) => ({
      default: mod.AnalyticsCarousel,
    })),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[280px] items-center justify-center text-sm text-muted-foreground">
        Loading analytics…
      </div>
    ),
  }
)

export { AnalyticsCarousel }
export type { AnalyticsChartSpec }
