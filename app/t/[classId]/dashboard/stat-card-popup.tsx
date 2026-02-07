'use client'

import Link from 'next/link'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export interface StudentRef {
  id: string
  name: string
}

export interface TodayStudentRef extends StudentRef {
  completed: boolean
}

interface StatCardPopupProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  type: 'today' | 'stuck' | 'behind' | 'ahead'
  todayStudents?: TodayStudentRef[]
  students?: StudentRef[]
  classId: string
}

export function StatCardPopup({
  open,
  onOpenChange,
  title,
  type,
  todayStudents = [],
  students = [],
  classId,
}: StatCardPopupProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[80vh] overflow-hidden flex flex-col">
        <DialogHeader className="shrink-0">
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden pr-2 max-h-[60vh]">
          {type === 'today' && todayStudents.length > 0 && (
            <ul className="space-y-1.5">
              {todayStudents.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-4 py-1.5 border-b border-stone-100 last:border-0">
                  <Link
                    href={`/t/${classId}/roster/${s.id}`}
                    onClick={() => onOpenChange(false)}
                    className="text-sm font-medium text-stone-900 hover:text-stone-600 hover:underline truncate"
                  >
                    {s.name}
                  </Link>
                  <span className="text-xs text-stone-500 shrink-0">
                    {s.completed ? 'Completed' : 'Not yet'}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {type !== 'today' && students.length > 0 && (
            <ul className="space-y-1.5">
              {students.map((s) => (
                <li key={s.id} className="py-1.5 border-b border-stone-100 last:border-0">
                  <Link
                    href={`/t/${classId}/roster/${s.id}`}
                    onClick={() => onOpenChange(false)}
                    className="text-sm font-medium text-stone-900 hover:text-stone-600 hover:underline"
                  >
                    {s.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
