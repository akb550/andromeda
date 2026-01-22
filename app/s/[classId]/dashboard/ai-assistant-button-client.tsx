'use client'

import { Button } from '@/components/ui/button'
import { Bot } from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/lib/utils'

interface AIAssistantButtonClientProps {
  classId: string
  size?: 'default' | 'sm' | 'lg' | 'icon'
  className?: string
}

export function AIAssistantButtonClient({ 
  classId, 
  size = 'sm',
  className = 'w-full'
}: AIAssistantButtonClientProps) {
  return (
    <Link href={`/s/${classId}/teaching-assistant`}>
      <Button
        variant="default"
        size={size}
        className={cn(className)}
      >
        <Bot className={cn('h-4 w-4', size !== 'icon' && 'mr-2')} />
        {size !== 'icon' && 'Open Teaching Assistant'}
      </Button>
    </Link>
  )
}

