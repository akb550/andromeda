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

interface ClassSelectorProps {
  classes: Class[]
  currentClassId: string
  currentClassName: string
  showAllClassesOption?: boolean
  pageType?: 'dashboard' | 'assignments' | 'study' | 'profile' | 'skills' | 'missing-work' | 'practice-history' | 'review' | 'teaching-assistant'
}

export function ClassSelector({ classes, currentClassId, currentClassName, showAllClassesOption = false, pageType = 'dashboard' }: ClassSelectorProps) {
  const router = useRouter()

  const handleClassSelect = (value: string) => {
    if (value === 'all-classes') {
      if (pageType === 'assignments') {
        router.push('/s/all/assignments')
      } else if (pageType === 'skills') {
        router.push('/s/all/skills')
      } else if (pageType === 'practice-history') {
        router.push('/s/all/practice/history')
      } else if (pageType === 'review') {
        router.push('/s/all/review')
      } else if (pageType === 'teaching-assistant') {
        router.push('/s/all/teaching-assistant')
      } else {
        router.push('/s/all/dashboard')
      }
    } else if (value !== currentClassId) {
      if (pageType === 'assignments') {
        router.push(`/s/${value}/assignments`)
      } else if (pageType === 'study') {
        router.push(`/s/${value}/study`)
      } else if (pageType === 'profile') {
        router.push(`/s/${value}/profile`)
      } else if (pageType === 'skills') {
        router.push(`/s/${value}/skills`)
      } else if (pageType === 'practice-history') {
        router.push(`/s/${value}/practice/history`)
      } else if (pageType === 'review') {
        router.push(`/s/${value}/review`)
      } else if (pageType === 'teaching-assistant') {
        router.push(`/s/${value}/teaching-assistant`)
      } else {
        router.push(`/s/${value}/dashboard`)
      }
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="gap-2 w-[300px] justify-between">
          {currentClassName}
          <ChevronDown className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[300px]">
        {showAllClassesOption && pageType !== 'teaching-assistant' && (
          <DropdownMenuItem
            onClick={() => handleClassSelect('all-classes')}
            className={currentClassId === 'all' ? 'bg-accent' : ''}
          >
            All Classes
          </DropdownMenuItem>
        )}
        {classes.map((cls) => (
          <DropdownMenuItem
            key={cls.id}
            onClick={() => handleClassSelect(cls.id)}
            className={cls.id === currentClassId ? 'bg-accent' : ''}
          >
            {cls.name} • {cls.subject}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

