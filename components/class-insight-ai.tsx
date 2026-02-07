'use client'

import { useState, useEffect } from 'react'
import { Sparkles, Loader2 } from 'lucide-react'

interface ClassInsightAIProps {
  classId: string
  focus: 'atRisk' | 'topIssues'
}

export function ClassInsightAI({ classId, focus }: ClassInsightAIProps) {
  const [summary, setSummary] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    fetch('/api/ai/teacher-insights', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ classId, focus }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return
        if (!data.error) setSummary(data.recommendations ?? null)
        else setError(data.error)
      })
      .catch(() => {
        if (!cancelled) setError('Failed to load AI summary')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [classId, focus])

  if (loading) {
    return (
      <div className="flex items-center gap-2 rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
        <span>Analyzing with AI...</span>
      </div>
    )
  }

  if (error) {
    return (
      <p className="text-sm text-red-600">{error}</p>
    )
  }

  if (!summary) {
    return null
  }

  return (
    <div className="flex gap-2 rounded-lg border bg-muted/40 p-3">
      <Sparkles className="h-4 w-4 shrink-0 text-primary mt-0.5" />
      <div className="prose prose-sm max-w-none dark:prose-invert whitespace-pre-wrap text-sm">
        {summary}
      </div>
    </div>
  )
}
