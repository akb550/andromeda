'use client'

import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ChevronDown } from 'lucide-react'

interface Class {
  id: string
  name: string
  subject: string
  period?: string | null
}

interface TeacherClassSelectorProps {
  classes: Class[]
  currentClassId: string
  currentClassName: string
  currentClassSubject?: string
  currentClassPeriod?: string | null
  pageType?: 'dashboard' | 'assignments' | 'insights' | 'roster' | 'classes' | 'profile' | 'teaching-assistant'
}

function formatClassLabel(name: string, period?: string | null) {
  if (!period) return name
  const periodDisplay = period.toLowerCase().startsWith('period') ? period : `Period ${period}`
  return `${name} ${periodDisplay}`
}

export function TeacherClassSelector({
  classes,
  currentClassId,
  currentClassName,
  currentClassSubject,
  currentClassPeriod,
  pageType = 'dashboard',
}: TeacherClassSelectorProps) {
  const router = useRouter()

  const handleClassSelect = (value: string) => {
    if (value === 'all-classes') {
      if (pageType === 'assignments') {
        router.push('/t/all/assignments')
      } else if (pageType === 'insights') {
        router.push('/t/all/insights')
      } else if (pageType === 'roster') {
        router.push('/t/all/roster')
      } else if (pageType === 'teaching-assistant') {
        router.push('/t/all/teaching-assistant')
      } else {
        router.push('/t/all/dashboard')
      }
    } else if (value !== currentClassId) {
      if (pageType === 'assignments') {
        router.push(`/t/${value}/assignments`)
      } else if (pageType === 'insights') {
        router.push(`/t/${value}/insights`)
      } else if (pageType === 'roster') {
        router.push(`/t/${value}/roster`)
      } else if (pageType === 'classes') {
        router.push(`/t/${value}/classes`)
      } else if (pageType === 'profile') {
        router.push(`/t/${value}/profile`)
      } else if (pageType === 'teaching-assistant') {
        router.push(`/t/${value}/teaching-assistant`)
      } else {
        router.push(`/t/${value}/dashboard`)
      }
    }
  }

  const displayLabel =
    currentClassId === 'all'
      ? 'All Classes'
      : formatClassLabel(currentClassName, currentClassPeriod)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="gap-2 w-[300px] justify-between">
          {displayLabel}
          <ChevronDown className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[300px]">
        <DropdownMenuItem
          onClick={() => handleClassSelect('all-classes')}
          className={currentClassId === 'all' ? 'bg-accent' : ''}
        >
          All Classes
        </DropdownMenuItem>
        {classes.map((cls) => (
          <DropdownMenuItem
            key={cls.id}
            onClick={() => handleClassSelect(cls.id)}
            className={cls.id === currentClassId ? 'bg-accent' : ''}
          >
            {formatClassLabel(cls.name, cls.period)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
