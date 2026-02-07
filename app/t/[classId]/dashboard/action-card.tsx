'use client'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface ActionCardProps {
  title: string
  description: string
  ctaLabel: string
  onCta?: () => void
  className?: string
}

export function ActionCard({
  title,
  description,
  ctaLabel,
  onCta,
  className,
}: ActionCardProps) {
  return (
    <div
      className={cn(
        'rounded-lg border border-stone-200 bg-white px-4 py-2.5',
        className
      )}
    >
      <h3 className="text-sm font-semibold text-stone-900">{title}</h3>
      <p className="mt-1 text-xs text-stone-600 line-clamp-1">{description}</p>
      <Button
        variant="outline"
        size="sm"
        className="mt-2.5 h-7 text-xs text-stone-700 hover:bg-stone-900 hover:text-white hover:border-stone-900"
        onClick={onCta}
      >
        {ctaLabel}
      </Button>
    </div>
  )
}
