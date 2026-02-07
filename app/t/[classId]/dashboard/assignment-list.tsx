'use client'

import Link from 'next/link'
import { SmallDropdown, type SmallDropdownItem } from './small-dropdown'
import { cn } from '@/lib/utils'

export interface AssignmentRowData {
  id: string
  title: string
  status: string
  completion: string
  progress: number
  classId: string
}

interface AssignmentRowProps {
  assignment: AssignmentRowData
}

function AssignmentRow({ assignment }: AssignmentRowProps) {
  const menuItems: SmallDropdownItem[] = [
    { label: 'View', onClick: () => {} },
    { label: 'Edit', onClick: () => {} },
    { label: 'Reassign', onClick: () => {} },
  ]

  // Status badge styling
  const statusColors: Record<string, string> = {
    Published: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Draft: 'bg-amber-50 text-amber-700 border-amber-200',
    Locked: 'bg-stone-100 text-stone-600 border-stone-200',
  }

  return (
    <div className="group flex items-center gap-3 rounded-md border border-transparent px-2 py-1.5 hover:bg-stone-50/50">
      <Link
        href={`/t/${assignment.classId}/assignments/${assignment.id}`}
        className="min-w-0 flex-1"
      >
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-medium text-stone-900">
            {assignment.title}
          </p>
          <span
            className={cn(
              'shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium border',
              statusColors[assignment.status] || 'bg-stone-100 text-stone-600 border-stone-200'
            )}
          >
            {assignment.status}
          </span>
        </div>
        <div className="mt-1 flex items-center gap-3">
          <span className="text-xs text-stone-500">{assignment.completion}</span>
          <div className="h-1 w-full max-w-[100px] overflow-hidden rounded-full bg-stone-200 group-hover:bg-stone-900 transition-colors">
            <div
              className="h-full rounded-full bg-stone-400 group-hover:bg-stone-900 transition-colors"
              style={{ width: `${Math.min(100, assignment.progress)}%` }}
            />
          </div>
        </div>
      </Link>
      <SmallDropdown
        trigger="icon"
        items={menuItems}
        align="end"
        className="opacity-40 group-hover:opacity-100 transition-opacity"
      />
    </div>
  )
}

interface AssignmentListProps {
  title: string
  assignments: AssignmentRowData[]
  emptyMessage?: string
  maxHeight?: string
  className?: string
}

export function AssignmentList({
  title,
  assignments,
  emptyMessage = 'No assignments',
  maxHeight = 'max-h-[140px]',
  className,
}: AssignmentListProps) {
  return (
    <div className={cn('flex min-w-0 flex-1 flex-col', className)}>
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
        {title}
      </h3>
      <div
        className={cn(
          'space-y-0.5 overflow-y-auto rounded-lg border border-stone-200 bg-white p-1.5 min-h-0',
          maxHeight
        )}
      >
        {assignments.length === 0 ? (
          <p className="py-4 text-center text-xs text-stone-400">
            {emptyMessage}
          </p>
        ) : (
          assignments.map((a) => <AssignmentRow key={a.id} assignment={a} />)
        )}
      </div>
    </div>
  )
}
