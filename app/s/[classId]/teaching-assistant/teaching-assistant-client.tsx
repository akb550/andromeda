'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Bot, BookOpen, ArrowLeft, Send, History, Clock, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { cn } from '@/lib/utils'
import { ClassSelector } from '@/app/s/[classId]/dashboard/class-selector'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { AIMessageContentClient } from '@/components/ai-message-content-client'

interface Skill {
  id: string
  name: string
  description: string | null
  subject: string
}

interface TopicMenuItem extends Skill {
  classId: string
  className: string
  classSubject: string
}

interface PracticeHistoryItem {
  setId: string
  classId: string
  className?: string
  classSubject?: string
  skillId: string
  skillName: string
  questionPrompt: string
  difficulty: number
  createdAt: Date
}

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
}

interface ConversationHistory {
  id: string
  classId: string
  skillId: string | null
  skillName: string | null
  messages: Message[]
  createdAt: Date
  updatedAt: Date
  class?: {
    id: string
    name: string
    subject: string
  }
}

interface Class {
  id: string
  name: string
  subject: string
  period: string | null
}

interface TeachingAssistantClientProps {
  classId: string
  className: string
  subject: string
  skills: Skill[]
  allClasses: Class[]
  currentClassId: string
}

export function TeachingAssistantClient({
  classId,
  className,
  subject,
  skills,
  allClasses,
  currentClassId,
}: TeachingAssistantClientProps) {
  const [selectedSkill, setSelectedSkill] = useState<Skill | null>(null)
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'assistant',
      content: "Hi! I'm your teaching assistant. I can help you understand concepts, work through examples, and guide you through practice problems. What would you like to learn about today?",
      timestamp: new Date(),
    },
  ])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [conversationHistories, setConversationHistories] = useState<ConversationHistory[]>([])
  const [selectedHistoryId, setSelectedHistoryId] = useState<string | null>(null)
  const [isHistoryDialogOpen, setIsHistoryDialogOpen] = useState(false)
  const [isTopicsDialogOpen, setIsTopicsDialogOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null)
  const [historyClassFilterId, setHistoryClassFilterId] = useState<string>(currentClassId)
  const [topicsClassFilterId, setTopicsClassFilterId] = useState<string>(currentClassId)
  const [topicsMenuItems, setTopicsMenuItems] = useState<TopicMenuItem[]>([])
  const [isPracticeHistoryOpen, setIsPracticeHistoryOpen] = useState(false)
  const [practiceHistoryClassId, setPracticeHistoryClassId] = useState<string>(currentClassId)
  const [practiceHistoryItems, setPracticeHistoryItems] = useState<PracticeHistoryItem[]>([])
  const [isLoadingPracticeHistory, setIsLoadingPracticeHistory] = useState(false)

  // Load all conversations from database on mount
  useEffect(() => {
    loadConversations()
  }, [])

  useEffect(() => {
    const currentClassTopics = skills.map((skill) => ({
      ...skill,
      classId: currentClassId,
      className: className,
      classSubject: subject,
    }))
    setTopicsMenuItems(currentClassTopics)
  }, [skills, currentClassId, className, subject])

  const loadTopicsForClass = async (classId: string) => {
    try {
      const response = await fetch(`/api/teaching-assistant/skills?classId=${classId}`)
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }))
        console.error('Failed to load topics:', errorData)
        throw new Error(errorData.error || 'Failed to load topics')
      }
      const data = await response.json()
      setTopicsMenuItems(data.skills || [])
    } catch (error) {
      console.error('Error loading topics:', error)
    }
  }

  const loadPracticeHistoryItems = async (classId: string) => {
    try {
      setIsLoadingPracticeHistory(true)
      const response = await fetch(`/api/practice-history/items?classId=${classId}`)
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }))
        console.error('Failed to load practice history:', errorData)
        throw new Error(errorData.error || 'Failed to load practice history')
      }
      const data = await response.json()
      const items: PracticeHistoryItem[] = (data.items || []).map((item: any) => ({
        ...item,
        createdAt: new Date(item.createdAt),
      }))
      setPracticeHistoryItems(items)
    } catch (error) {
      console.error('Error loading practice history items:', error)
    } finally {
      setIsLoadingPracticeHistory(false)
    }
  }

  const loadConversations = async () => {
    try {
      const response = await fetch('/api/conversations')
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }))
        console.error('Failed to load conversations:', errorData)
        console.error('Response status:', response.status)
        console.error('Full error data:', JSON.stringify(errorData, null, 2))
        if (response.status === 401 || response.status === 403) {
          setConversationHistories([])
          return
        }
        throw new Error(errorData.error || 'Failed to load conversations')
      }
      const data = await response.json()
      
      const histories: ConversationHistory[] = data.conversations.map((conv: any) => ({
        id: conv.id,
        classId: conv.classId,
        skillId: conv.skillId,
        skillName: conv.skillName,
        messages: JSON.parse(conv.messages).map((m: any) => ({
          ...m,
          timestamp: new Date(m.timestamp),
        })),
        createdAt: new Date(conv.createdAt),
        updatedAt: new Date(conv.updatedAt),
        class: conv.class,
      }))
      
      setConversationHistories(histories.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()))
    } catch (error) {
      console.error('Error loading conversations:', error)
    }
  }

  // Save conversation to database when messages change
  useEffect(() => {
    if (messages.length <= 1) return // Don't save welcome message only
    if (isSaving) return // Prevent recursive saves

    const saveConversation = async () => {
      setIsSaving(true)
      try {
        // Only use conversationId if we're continuing an existing conversation
        // If both are null, it will create a new conversation
        const conversationIdToUse = currentConversationId || selectedHistoryId || null
        
        const response = await fetch('/api/conversations', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            conversationId: conversationIdToUse,
            classId: classId,
            skillId: selectedSkill?.id || null,
            skillName: selectedSkill?.name || null,
            messages: messages,
          }),
        })

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({ error: 'Unknown error' }))
          console.error('Failed to save conversation:', errorData)
          console.error('Response status:', response.status)
          console.error('Full error data:', JSON.stringify(errorData, null, 2))
          throw new Error(errorData.error || `Failed to save conversation (${response.status})`)
        }
        
        const data = await response.json()
        console.log('Conversation saved:', data.conversation.id)
        
        setCurrentConversationId(data.conversation.id)
        if (!selectedHistoryId) {
          setSelectedHistoryId(data.conversation.id)
        }
        
        // Reload conversations to update the list
        await loadConversations()
      } catch (error) {
        console.error('Error saving conversation:', error)
        // Show user-friendly error
        alert('Failed to save conversation. Please try again.')
      } finally {
        setIsSaving(false)
      }
    }

    // Debounce saves - wait 1.5 seconds after last message change
    const timeoutId = setTimeout(saveConversation, 1500)
    return () => clearTimeout(timeoutId)
  }, [messages, selectedSkill, classId, selectedHistoryId, currentConversationId, isSaving])

  const handleLoadHistory = async (history: ConversationHistory) => {
    setMessages(history.messages)
    setSelectedHistoryId(history.id)
    setCurrentConversationId(history.id)
    if (history.skillId) {
      const skill = skills.find(s => s.id === history.skillId)
      if (skill) {
        setSelectedSkill(skill)
      }
    } else {
      setSelectedSkill(null)
    }
    setIsHistoryDialogOpen(false)
  }

  const handleNewConversation = () => {
    setSelectedHistoryId(null)
    setCurrentConversationId(null)
    setSelectedSkill(null)
    setMessages([
      {
        id: '1',
        role: 'assistant',
        content: "Hi! I'm your teaching assistant. I can help you understand concepts, work through examples, and guide you through practice problems. What would you like to learn about today?",
        timestamp: new Date(),
      },
    ])
    setInput('')
    setIsHistoryDialogOpen(false)
  }

  const handleDeleteConversation = async (conversationId: string, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!confirm('Are you sure you want to delete this conversation?')) return

    try {
      const response = await fetch(`/api/conversations?id=${conversationId}`, {
        method: 'DELETE',
      })

      if (!response.ok) throw new Error('Failed to delete conversation')
      
      // If we deleted the current conversation, reset to new conversation
      if (conversationId === selectedHistoryId || conversationId === currentConversationId) {
        handleNewConversation()
      }
      
      // Reload conversations
      await loadConversations()
    } catch (error) {
      console.error('Error deleting conversation:', error)
      alert('Failed to delete conversation. Please try again.')
    }
  }

  const handleSkillSelect = (skill: Skill) => {
    // Clear conversation tracking to ensure a new conversation is created
    setSelectedHistoryId(null)
    setCurrentConversationId(null)
    setSelectedSkill(skill)
    // Start conversation with skill context
    const initialMessage: Message = {
      id: '1',
      role: 'assistant',
      content: `I'd be happy to help you with **${skill.name}**! 

What would you like to know about this topic? I can:
- Explain the concept in detail
- Help you work through examples
- Clarify any confusing parts
- Guide you through practice problems

What would you like to start with?`,
      timestamp: new Date(),
    }
    setMessages([initialMessage])
    setInput('')
  }

  const router = useRouter()

  const sendMessage = async (messageText: string) => {
    if (!messageText.trim() || isLoading) return

    // If this is the first user message and we don't have a conversation ID yet, mark for creation
    if (!selectedHistoryId && !currentConversationId && messages.filter(m => m.role === 'user').length === 0) {
      // Will be created when saved
    }

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: messageText.trim(),
      timestamp: new Date(),
    }

    setMessages((prev) => [...prev, userMessage])
    setIsLoading(true)

    try {
      const response = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: userMessage.content,
          context: {
            skillId: selectedSkill?.id || null,
            skillName: selectedSkill?.name || null,
            skillDescription: selectedSkill?.description || null,
            classId: classId,
            subject: subject,
          },
          conversationHistory: messages.slice(-10),
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to get AI response')
      }

      const data = await response.json()

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: data.response || "I'm sorry, I couldn't process that request. Please try again.",
        timestamp: new Date(),
      }

      setMessages((prev) => [...prev, assistantMessage])
      
      // Scroll to bottom after new message
      setTimeout(() => {
        const messagesContainer = document.querySelector('[data-messages-container]')
        if (messagesContainer) {
          messagesContainer.scrollTop = messagesContainer.scrollHeight
        }
      }, 100)
    } catch (error) {
      console.error('Error calling AI API:', error)
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: "I'm having trouble connecting right now. Please try again in a moment.",
        timestamp: new Date(),
      }
      setMessages((prev) => [...prev, errorMessage])
      // Scroll to bottom after error message
      setTimeout(() => {
        const messagesContainer = document.querySelector('[data-messages-container]')
        if (messagesContainer) {
          messagesContainer.scrollTop = messagesContainer.scrollHeight
        }
      }, 100)
    } finally {
      setIsLoading(false)
    }
  }

  // Scroll to bottom whenever messages change
  useEffect(() => {
    const messagesContainer = document.querySelector('[data-messages-container]')
    if (messagesContainer) {
      messagesContainer.scrollTop = messagesContainer.scrollHeight
    }
  }, [messages])

  const handleSend = async () => {
    if (!input.trim()) return
    const messageToSend = input.trim()
    setInput('')
    await sendMessage(messageToSend)
  }

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const suggestedQuestions = selectedSkill
    ? [
        `Explain ${selectedSkill.name} in simple terms`,
        `Give me an example of ${selectedSkill.name}`,
        `What are common mistakes with ${selectedSkill.name}?`,
        `Help me practice ${selectedSkill.name}`,
      ]
    : []

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href={`/s/${classId}/dashboard`}>
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-4xl font-bold">Teaching Assistant</h1>
          </div>
        </div>
        <ClassSelector
          classes={allClasses}
          currentClassId={currentClassId}
          currentClassName={className}
          showAllClassesOption={false}
          pageType="teaching-assistant"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3 lg:items-stretch">
        {/* Left Sidebar - Skill Selection */}
        <div className="space-y-4 flex flex-col lg:h-[calc(100vh-12rem)]">
          <Card className="flex-1 overflow-hidden flex flex-col">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-xl">
                <BookOpen className="h-5 w-5" />
                Select a Topic
              </CardTitle>
              <CardDescription>
                Choose a skill or topic you'd like help with
              </CardDescription>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col">
              {skills.length === 0 ? (
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  No skills available yet. Complete assignments to see topics here.
                </p>
              ) : (
                <div className="space-y-2">
                  <div className="relative h-24 overflow-visible">
                    {/* Stack of topic cards - max 4 visible. Selected is always front (bottom-left, top layer). */}
                    {(() => {
                      const first4 = skills.slice(0, 4)
                      const selected = selectedSkill && first4.find((s) => s.id === selectedSkill.id)
                      const displaySkills = selected
                        ? [selected, ...first4.filter((s) => s.id !== selected.id)]
                        : first4
                      return displaySkills.map((skill, index) => {
                        const isActive = selectedSkill?.id === skill.id
                        const rightPeek = 8
                        const topPeek = 6
                        const rightOffset = index * rightPeek
                        const topOffset = index * -topPeek
                        const heightOffset = index * topPeek
                        return (
                          <div
                            key={skill.id}
                            className="absolute cursor-pointer overflow-hidden"
                            style={{
                              left: `${rightOffset}px`,
                              top: `${topOffset}px`,
                              width: `calc(100% - ${rightOffset}px)`,
                              height: `calc(100% - ${heightOffset}px)`,
                              zIndex: isActive ? 50 : 4 - index,
                            }}
                            onClick={() => setIsTopicsDialogOpen(true)}
                          >
                            <div className={cn(
                              'h-full rounded-lg border-2 p-2 transition-all hover:shadow-lg',
                              isActive
                                ? 'border-primary shadow-md bg-card'
                                : 'border-gray-200 dark:border-gray-700 bg-card'
                            )}>
                              <div className="font-medium text-xs truncate">
                                {skill.name}
                              </div>
                              {skill.description && (
                                <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-2">
                                  {skill.description}
                                </div>
                              )}
                            </div>
                          </div>
                        )
                      })
                    })()}
                  </div>
                </div>
              )}
              <div className="mt-4">
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    setIsPracticeHistoryOpen(true)
                    loadPracticeHistoryItems(practiceHistoryClassId)
                  }}
                >
                  Practice History
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* History Section - Horizontally stacked cards */}
          <Card className="flex-shrink-0">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-xl">
                <History className="h-5 w-5" />
                Past Conversations
              </CardTitle>
              <CardDescription>
                Click to view all conversations
              </CardDescription>
            </CardHeader>
            <CardContent>
              {conversationHistories.length === 0 ? (
                <div className="text-sm text-gray-500 dark:text-gray-400 py-8 text-center">
                  No past conversations yet. Start chatting to see your history here.
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="relative h-20 overflow-visible">
                    {/* Stack of conversation cards - max 4 visible. Selected is always front (bottom-left, top layer). */}
                    {(() => {
                      const first4 = conversationHistories.slice(0, 4)
                      const selected = first4.find((h) => h.id === selectedHistoryId)
                      const display = selected
                        ? [selected, ...first4.filter((h) => h.id !== selected.id)]
                        : first4
                      return display.map((history, index) => {
                        const isActive = selectedHistoryId === history.id
                        const rightPeek = 8
                        const topPeek = 6
                        const rightOffset = index * rightPeek
                        const topOffset = index * -topPeek
                        const heightOffset = index * topPeek
                        return (
                          <div
                            key={history.id}
                            className="absolute cursor-pointer overflow-hidden"
                            style={{
                              left: `${rightOffset}px`,
                              top: `${topOffset}px`,
                              width: `calc(100% - ${rightOffset}px)`,
                              height: `calc(100% - ${heightOffset}px)`,
                              zIndex: isActive ? 50 : 4 - index,
                            }}
                            onClick={() => setIsHistoryDialogOpen(true)}
                          >
                            <div className={cn(
                              'h-full rounded-lg border-2 p-2 transition-all hover:shadow-lg',
                              isActive
                                ? 'border-primary shadow-md bg-card'
                                : 'border-gray-200 dark:border-gray-700 bg-card'
                            )}>
                              <div className="font-medium text-xs truncate">
                                {history.skillName || 'General Help'}
                              </div>
                              {history.class && (
                                <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 truncate">
                                  {history.class.name}
                                </div>
                              )}
                              <div className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                                {new Date(history.updatedAt).toLocaleDateString()}
                              </div>
                            </div>
                          </div>
                        )
                      })
                    })()}
                  </div>
                </div>
              )}
              <Button
                variant="outline"
                className="w-full mt-4"
                onClick={handleNewConversation}
              >
                <Bot className="h-4 w-4 mr-2" />
                New Conversation
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Main Conversation Area */}
        <div className="lg:col-span-2 flex lg:h-[calc(100vh-12rem)]">
          <Card className="flex flex-col flex-1">
            <CardHeader className="border-b">
              <CardTitle className="flex items-center gap-2">
                <Bot className="h-5 w-5" />
                {selectedSkill ? `Help with ${selectedSkill.name}` : 'Teaching Assistant'}
              </CardTitle>
              <CardDescription>
                {selectedSkill
                  ? 'Ask me anything about this topic!'
                  : 'You can ask me anything, or select a topic from the left for more focused help.'}
              </CardDescription>
            </CardHeader>

            <CardContent className="flex-1 overflow-y-auto p-4 space-y-4" data-messages-container>
                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={cn(
                        'flex gap-3',
                        message.role === 'user' ? 'justify-end' : 'justify-start'
                      )}
                    >
                      {message.role === 'assistant' && (
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
                          <Bot className="h-4 w-4 text-primary" />
                        </div>
                      )}
                      <div
                        className={cn(
                          'max-w-[80%] rounded-lg px-4 py-2',
                          message.role === 'user'
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-muted text-muted-foreground'
                        )}
                      >
                        <AIMessageContentClient
                          content={message.content}
                          plain={message.role === 'user'}
                        />
                      </div>
                    </div>
                  ))}
                  {isLoading && (
                    <div className="flex gap-3 justify-start">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
                        <Bot className="h-4 w-4 text-primary" />
                      </div>
                      <div className="bg-muted text-muted-foreground rounded-lg px-4 py-2">
                        <div className="flex gap-1">
                          <div className="h-2 w-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                          <div className="h-2 w-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                          <div className="h-2 w-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                        </div>
                      </div>
                    </div>
                  )}
              </CardContent>

              {/* Suggested Questions - Show when a skill is selected */}
              {suggestedQuestions.length > 0 && messages.length <= 1 && selectedSkill && (
                <div className="border-t p-4">
                  <div className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">
                    Suggested questions:
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {suggestedQuestions.map((question, idx) => (
                      <Button
                        key={idx}
                        variant="outline"
                        size="sm"
                        className="text-xs"
                        onClick={() => sendMessage(question)}
                      >
                        {question}
                      </Button>
                    ))}
                  </div>
                </div>
              )}

              {/* Input Area */}
              <div className="border-t p-4">
                <div className="flex gap-2">
                  <Input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyPress={handleKeyPress}
                    placeholder={selectedSkill ? `Ask about ${selectedSkill.name}...` : "Ask me anything or select a topic above..."}
                    disabled={isLoading}
                    className="flex-1"
                  />
                  <Button
                    onClick={handleSend}
                    disabled={!input.trim() || isLoading}
                    size="icon"
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </div>
          </Card>
        </div>
      </div>

      {/* History Dialog */}
      <Dialog open={isHistoryDialogOpen} onOpenChange={setIsHistoryDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>All Conversations</DialogTitle>
            <DialogDescription>
              Select a conversation to load or delete it
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4">
            <Select
              value={historyClassFilterId}
              onValueChange={setHistoryClassFilterId}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select class" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Classes</SelectItem>
                {allClasses.map((cls) => (
                  <SelectItem key={cls.id} value={cls.id}>
                    {cls.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2 mt-4">
            {conversationHistories.length === 0 ? (
              <div className="text-sm text-gray-500 dark:text-gray-400 py-8 text-center">
                No past conversations yet.
              </div>
            ) : (
              conversationHistories
                .filter((history) =>
                  historyClassFilterId === 'all' ? true : history.classId === historyClassFilterId
                )
                .map((history) => (
                <div
                  key={history.id}
                  className={cn(
                    'flex items-center justify-between p-4 rounded-lg border cursor-pointer transition-all hover:bg-accent',
                    selectedHistoryId === history.id
                      ? 'border-primary bg-card'
                      : 'border-gray-200 dark:border-gray-700'
                  )}
                  onClick={() => handleLoadHistory(history)}
                >
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-sm">
                      {history.skillName || 'General Help'}
                    </div>
                    {historyClassFilterId === 'all' && history.class && (
                      <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        {history.class.name} • {history.class.subject}
                      </div>
                    )}
                    <div className="flex items-center gap-1 text-xs text-gray-400 dark:text-gray-500 mt-1">
                      <Clock className="h-3 w-3" />
                      {new Date(history.updatedAt).toLocaleString()}
                    </div>
                    <div className="text-xs text-gray-500 dark:text-gray-400 mt-2 line-clamp-1">
                      {history.messages.find(m => m.role === 'user')?.content || 'No messages'}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950"
                    onClick={(e) => handleDeleteConversation(history.id, e)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={isTopicsDialogOpen} onOpenChange={setIsTopicsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>All Topics</DialogTitle>
            <DialogDescription>
              Choose a topic to start a new conversation
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4">
            <Select
              value={topicsClassFilterId}
              onValueChange={(value) => {
                setTopicsClassFilterId(value)
                loadTopicsForClass(value)
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select class" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Classes</SelectItem>
                {allClasses.map((cls) => (
                  <SelectItem key={cls.id} value={cls.id}>
                    {cls.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2 mt-4">
            {skills.length === 0 ? (
              <div className="text-sm text-gray-500 dark:text-gray-400 py-8 text-center">
                No topics available yet.
              </div>
            ) : (
              topicsMenuItems.map((skill) => (
                <button
                  key={skill.id}
                  onClick={() => {
                    handleSkillSelect(skill)
                    setIsTopicsDialogOpen(false)
                  }}
                  className={cn(
                    'w-full text-left rounded-lg border p-3 transition-all hover:border-primary hover:bg-primary/5',
                    selectedSkill?.id === skill.id
                      ? 'border-primary bg-card'
                      : 'border-gray-200 dark:border-gray-700 bg-card'
                  )}
                >
                  <div className="font-medium text-sm">{skill.name}</div>
                  {topicsClassFilterId === 'all' && (
                    <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      {skill.className} • {skill.classSubject}
                    </div>
                  )}
                  {skill.description && (
                    <div className="text-xs text-gray-500 dark:text-gray-400 mt-1 line-clamp-2">
                      {skill.description}
                    </div>
                  )}
                </button>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={isPracticeHistoryOpen} onOpenChange={setIsPracticeHistoryOpen}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Practice History</DialogTitle>
            <DialogDescription>
              Select a problem to ask the assistant about it
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4">
            <Select
              value={practiceHistoryClassId}
              onValueChange={(value) => {
                setPracticeHistoryClassId(value)
                loadPracticeHistoryItems(value)
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select class" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Classes</SelectItem>
                {allClasses.map((cls) => (
                  <SelectItem key={cls.id} value={cls.id}>
                    {cls.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2 mt-4">
            {isLoadingPracticeHistory ? (
              <div className="text-sm text-gray-500 dark:text-gray-400 py-8 text-center">
                Loading practice history...
              </div>
            ) : practiceHistoryItems.length === 0 ? (
              <div className="text-sm text-gray-500 dark:text-gray-400 py-8 text-center">
                No practice history items found.
              </div>
            ) : (
              practiceHistoryItems.map((item) => (
                <button
                  key={item.setId + item.questionPrompt}
                  onClick={() => {
                    const selectedSkill = skills.find((s) => s.id === item.skillId)
                    if (selectedSkill) {
                      setSelectedSkill(selectedSkill)
                    }
                    setInput(`Can you help me with this practice problem?\n\n${item.questionPrompt}`)
                    setIsPracticeHistoryOpen(false)
                  }}
                  className="w-full text-left rounded-lg border p-3 transition-all hover:border-primary hover:bg-primary/5"
                >
                  <div className="font-medium text-sm">{item.skillName}</div>
                  {practiceHistoryClassId === 'all' && item.className && (
                    <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      {item.className} • {item.classSubject}
                    </div>
                  )}
                  <div className="text-xs text-gray-500 dark:text-gray-400 mt-1 line-clamp-2">
                    {item.questionPrompt}
                  </div>
                  <div className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                    Difficulty {item.difficulty}
                  </div>
                </button>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </main>
  )
}

