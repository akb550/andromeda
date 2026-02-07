'use client'

import { cn } from '@/lib/utils'

interface StatCardProps {
  label: string
  value: string | number
  helperText?: string
  className?: string
  onClick?: () => void
}

export function StatCard({ label, value, helperText, className, onClick }: StatCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded-lg border border-stone-200 bg-stone-50/30 px-4 py-2.5 text-left w-full transition-colors hover:bg-stone-100/50 hover:border-stone-300 cursor-pointer',
        className
      )}
    >
      <p className="text-[10px] font-semibold text-stone-600 uppercase tracking-wider">
        {label}
      </p>
      <p className="mt-1 text-2xl font-semibold tracking-tight text-stone-900">
        {value}
      </p>
      {helperText && (
        <p className="mt-0.5 text-[10px] text-stone-500">{helperText}</p>
      )}
    </button>
  )
}
