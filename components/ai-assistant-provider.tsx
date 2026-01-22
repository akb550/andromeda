'use client'

import { createContext, useContext, useState, ReactNode } from 'react'
import { AITeachingAssistant } from './ai-teaching-assistant'

interface AIContext {
  skillId?: string
  skillName?: string
  questionId?: string
  assignmentId?: string
  classId?: string
}

interface AIAssistantContextType {
  isOpen: boolean
  context: AIContext | null
  openAssistant: (context?: AIContext) => void
  closeAssistant: () => void
}

const AIAssistantContext = createContext<AIAssistantContextType | undefined>(undefined)

export function AIAssistantProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)
  const [context, setContext] = useState<AIContext | null>(null)

  const openAssistant = (newContext?: AIContext) => {
    setContext(newContext || null)
    setIsOpen(true)
  }

  const closeAssistant = () => {
    setIsOpen(false)
    // Keep context for a moment in case user reopens quickly
    setTimeout(() => setContext(null), 300)
  }

  return (
    <AIAssistantContext.Provider value={{ isOpen, context, openAssistant, closeAssistant }}>
      {children}
      {isOpen && <AITeachingAssistant context={context || undefined} onClose={closeAssistant} />}
    </AIAssistantContext.Provider>
  )
}

export function useAIAssistant() {
  const context = useContext(AIAssistantContext)
  if (context === undefined) {
    throw new Error('useAIAssistant must be used within an AIAssistantProvider')
  }
  return context
}

