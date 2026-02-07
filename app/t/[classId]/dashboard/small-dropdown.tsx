'use client'

import * as React from 'react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { ChevronDown, MoreHorizontal } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface SmallDropdownItem {
  label: string
  onClick?: () => void
}

interface SmallDropdownProps {
  trigger: 'button' | 'icon'
  label?: string
  items: SmallDropdownItem[]
  className?: string
  align?: 'start' | 'center' | 'end'
}

export function SmallDropdown({
  trigger,
  label,
  items,
  className,
  align = 'end',
}: SmallDropdownProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {trigger === 'button' ? (
          <Button
            variant="outline"
            size="sm"
            className={cn('gap-2 h-9 font-normal', className)}
          >
            {label}
            <ChevronDown className="h-4 w-4 shrink-0 opacity-60" />
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="icon"
            className={cn('h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground', className)}
            aria-label="Open menu"
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="min-w-[140px]">
        {items.map((item) => (
          <DropdownMenuItem
            key={item.label}
            onClick={item.onClick}
          >
            {item.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
