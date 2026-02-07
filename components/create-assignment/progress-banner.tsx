'use client'

import { Button } from '@/components/ui/button'
import { Loader2, Pause, Square } from 'lucide-react'

interface ProgressBannerProps {
  current: number
  total: number
  onPause?: () => void
  onStop?: () => void
}

export function ProgressBanner({
  current,
  total,
  onPause,
  onStop,
}: ProgressBannerProps) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-stone-200 bg-stone-50/80 px-4 py-2.5">
      <div className="flex items-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin text-stone-600" />
        <span className="text-sm font-medium text-stone-700">
          Generating keys: {current} of {total} (one at a time)
        </span>
      </div>
      <div className="flex items-center gap-1">
        {onPause && (
          <Button variant="ghost" size="sm" onClick={onPause} className="h-7 text-xs">
            <Pause className="h-3.5 w-3.5 mr-1" />
            Pause
          </Button>
        )}
        {onStop && (
          <Button variant="ghost" size="sm" onClick={onStop} className="h-7 text-xs">
            <Square className="h-3.5 w-3.5 mr-1" />
            Stop
          </Button>
        )}
      </div>
    </div>
  )
}
