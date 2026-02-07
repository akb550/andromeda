'use client'

import * as React from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { X } from 'lucide-react'

export interface ActionItem {
  title: string
  description: string
  ctaLabel: string
  onCta?: () => void
}

interface ActionModalProps {
  actions: ActionItem[]
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ActionModal({ actions, open, onOpenChange }: ActionModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>All Action Items</DialogTitle>
        </DialogHeader>
        <div className="flex-1 overflow-y-auto space-y-3 pr-2">
          {actions.map((action, i) => (
            <div
              key={i}
              className="rounded-lg border border-stone-200 bg-white px-4 py-3"
            >
              <h3 className="text-sm font-semibold text-stone-900">
                {action.title}
              </h3>
              <p className="mt-1 text-xs text-stone-600">{action.description}</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3 h-8 text-stone-700 hover:bg-stone-50"
                onClick={action.onCta}
              >
                {action.ctaLabel}
              </Button>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
