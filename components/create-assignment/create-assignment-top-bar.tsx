'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ClassOption {
  id: string
  name: string
  period?: string | null
}

interface CreateAssignmentTopBarProps {
  classId: string
  classes: ClassOption[]
  currentClassName?: string
  currentClassPeriod?: string | null
  lockedClass?: boolean
  step: 1 | 2 | 3
  onSaveDraft?: () => void
  saveDisabled?: boolean
  onBack?: () => void
  onNext?: () => void
  nextLabel?: string
  nextDisabled?: boolean
  backHref?: string
  nextHref?: string
}

export function CreateAssignmentTopBar({
  classId,
  classes,
  currentClassName = 'Select class',
  currentClassPeriod,
  lockedClass = false,
  step,
  onSaveDraft,
  saveDisabled,
  onBack,
  onNext,
  nextLabel = 'Next',
  nextDisabled,
  backHref,
  nextHref,
}: CreateAssignmentTopBarProps) {
  const router = useRouter()
  const displayClass =
    currentClassPeriod && !currentClassPeriod.toLowerCase().startsWith('period')
      ? `${currentClassName} (Period ${currentClassPeriod})`
      : currentClassPeriod
        ? `${currentClassName} (${currentClassPeriod})`
        : currentClassName

  const handleClassSelect = (id: string) => {
    if (id === classId) return
    router.push(`/t/${id}/assignments/new`)
  }

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-stone-200/80 px-6 bg-background">
      <div className="flex items-center gap-4">
        <h1 className="text-base font-semibold text-stone-900">Create Assignment</h1>
        {lockedClass ? (
          <span className="rounded-full border border-stone-200 bg-stone-50 px-3 py-1 text-xs font-medium text-stone-700">
            {displayClass}
          </span>
        ) : (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-2 font-normal text-xs"
              >
                {displayClass}
                <ChevronDown className="h-3.5 w-3.5 opacity-60" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {classes.map((c) => (
                <DropdownMenuItem
                  key={c.id}
                  onClick={() => handleClassSelect(c.id)}
                >
                  {c.period ? `${c.name} (${c.period})` : c.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      <div className="flex items-center gap-2">
        {onSaveDraft && (
          <Button
            variant="secondary"
            size="sm"
            onClick={onSaveDraft}
            disabled={saveDisabled}
            className="h-8 text-xs"
          >
            Save as draft
          </Button>
        )}
        {onBack != null || backHref ? (
          backHref && !onBack ? (
            <Link href={backHref}>
              <Button variant="outline" size="sm" className="h-8 text-xs">
                Back
              </Button>
            </Link>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={onBack}
              className="h-8 text-xs"
            >
              Back
            </Button>
          )
        ) : null}
        {(onNext != null || nextHref) && (
          nextHref && !onNext ? (
            <Link href={nextHref}>
              <Button
                size="sm"
                className={cn(
                  'h-8 text-xs',
                  nextLabel === 'Publish' && 'bg-stone-900 hover:bg-stone-800'
                )}
              >
                {nextLabel}
              </Button>
            </Link>
          ) : (
            <Button
              size="sm"
              onClick={onNext}
              disabled={nextDisabled}
              className={cn(
                'h-8 text-xs',
                nextLabel === 'Publish' && 'bg-stone-900 hover:bg-stone-800'
              )}
            >
              {nextLabel}
            </Button>
          )
        )}
      </div>
    </header>
  )
}
