'use client'

import { Button } from '@/components/ui/button'
import { Bot } from 'lucide-react'
import { useAIAssistant } from './ai-assistant-provider'
import { cn } from '@/lib/utils'

interface AIAssistantButtonProps {
  context?: {
    skillId?: string
    skillName?: string
    questionId?: string
    assignmentId?: string
    classId?: string
  }
  className?: string
  variant?: 'default' | 'outline' | 'ghost' | 'secondary'
  size?: 'default' | 'sm' | 'lg' | 'icon'
  showLabel?: boolean
}

export function AIAssistantButton({
  context,
  className,
  variant = 'default',
  size = 'default',
  showLabel = false,
}: AIAssistantButtonProps) {
  const { openAssistant } = useAIAssistant()

  const handleClick = () => {
    openAssistant(context)
  }

  if (size === 'icon') {
    return (
      <Button
        onClick={handleClick}
        className={cn(className)}
        variant={variant}
        size={size}
        aria-label="Open AI Teaching Assistant"
      >
        <Bot className="h-4 w-4" />
      </Button>
    )
  }

  return (
    <Button
      onClick={handleClick}
      className={cn(className)}
      variant={variant}
      size={size}
    >
      <Bot className={cn('h-4 w-4', showLabel && 'mr-2')} />
      {showLabel && 'AI Assistant'}
    </Button>
  )
}

