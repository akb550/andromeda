'use client'

import Link from 'next/link'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Card, CardContent } from '@/components/ui/card'
import { AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

export type MissingWorkItem = {
  id: string
  title: string
  dueAt: string | null
  classId: string
  className: string
  questions?: Array<{ id: string; attempts: Array<unknown> }>
}

type MissingWorkPopupProps = {
  items: MissingWorkItem[]
  trigger: React.ReactNode
  triggerClassName?: string
  /** Stop click propagation (use when trigger is inside a Link) */
  stopPropagation?: boolean
}

export function MissingWorkPopup({
  items,
  trigger,
  triggerClassName,
  stopPropagation: stopProp = false,
}: MissingWorkPopupProps) {
  if (items.length === 0) return null

  return (
    <Dialog>
      <DialogTrigger asChild>
        <div
          className={cn('cursor-pointer', triggerClassName)}
          onClick={stopProp ? (e) => e.stopPropagation() : undefined}
        >
          {trigger}
        </div>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-red-600" />
            Missing Work
          </DialogTitle>
        </DialogHeader>
        <div className="overflow-y-auto flex-1 -mx-1 px-1">
          <div className="grid gap-3 sm:grid-cols-2">
            {items.map((item) => {
              const totalQuestions = item.questions?.length ?? 0
              const completedQuestions =
                item.questions?.filter((q) => q.attempts.length > 0).length ?? 0
              const progress =
                totalQuestions > 0
                  ? Math.round((completedQuestions / totalQuestions) * 100)
                  : 0

              return (
                <Link
                  key={`${item.classId}-${item.id}`}
                  href={`/s/${item.classId}/assignments/${item.id}`}
                >
                  <Card className="hover:border-primary hover:shadow-md transition-all cursor-pointer h-full">
                    <CardContent className="p-4">
                      <div className="font-medium text-sm line-clamp-2">{item.title}</div>
                      <div className="text-xs text-muted-foreground mt-1">
                        {item.className}
                        {item.dueAt && (
                          <>
                            {' • '}
                            Due {new Date(item.dueAt).toLocaleDateString()}
                          </>
                        )}
                      </div>
                      {totalQuestions > 0 && (
                        <div className="mt-2">
                          <div className="flex justify-between text-xs text-muted-foreground mb-1">
                            <span>Progress</span>
                            <span>{progress}%</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-muted">
                            <div
                              className="h-1.5 rounded-full bg-primary transition-all"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </Link>
              )
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
