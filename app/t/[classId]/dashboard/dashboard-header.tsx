'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Plus } from 'lucide-react'
import { SmallDropdown } from './small-dropdown'

export interface ClassOption {
  id: string
  name: string
  subject: string
  period?: string | null
}

interface DashboardHeaderProps {
  selectedClass: {
    name: string
    subject: string
    period?: string | null
  }
  classes: ClassOption[]
  currentClassId: string
  onClassSelect?: (classId: string) => void
}

export function DashboardHeader({
  selectedClass,
  classes,
  currentClassId,
  onClassSelect,
}: DashboardHeaderProps) {
  const router = useRouter()
  const handleClassSelect = (classId: string) => {
    if (classId === currentClassId) return
    onClassSelect?.(classId) ?? router.push(`/t/${classId}/dashboard`)
  }
  const classDropdownItems = classes.map((c) => ({
    label: c.period
      ? `${c.name} (${c.period})`
      : c.name,
    onClick: () => handleClassSelect(c.id),
  }))

  const displayLabel = selectedClass.period
    ? `${selectedClass.name} (${selectedClass.period})`
    : selectedClass.name

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-stone-200/80 px-6">
      <div className="flex shrink-0 items-center gap-3">
        <SmallDropdown
          trigger="button"
          label={displayLabel}
          items={classDropdownItems}
          align="start"
          className="w-[180px] justify-between"
        />
        <Link href={`/t/${currentClassId}/assignments/new`}>
          <Button
            size="sm"
            className="h-8 gap-1.5 bg-stone-900 hover:bg-stone-800 text-white px-3 text-xs font-medium"
          >
            <Plus className="h-3.5 w-3.5" />
            Create Assignment
          </Button>
        </Link>
      </div>
      <div className="min-w-0 flex-1" />
    </header>
  )
}
