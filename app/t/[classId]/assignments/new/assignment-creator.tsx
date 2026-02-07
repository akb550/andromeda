'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'

interface Skill {
  id: string
  name: string
  subject: string
}

interface SkillSelection {
  skillId: string
  count: number
  difficulty: number
}

export function AssignmentCreator({
  classId,
  skills,
}: {
  classId: string
  skills: Skill[]
}) {
  const router = useRouter()
  const [title, setTitle] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [skillSelections, setSkillSelections] = useState<SkillSelection[]>([])
  const [previewQuestions, setPreviewQuestions] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [useAI, setUseAI] = useState(true)

  const handleAddSkill = () => {
    if (skills.length === 0) return
    setSkillSelections([
      ...skillSelections,
      {
        skillId: skills[0].id,
        count: 5,
        difficulty: 3,
      },
    ])
  }

  const handleUpdateSkill = (index: number, updates: Partial<SkillSelection>) => {
    const updated = [...skillSelections]
    updated[index] = { ...updated[index], ...updates }
    setSkillSelections(updated)
  }

  const handleRemoveSkill = (index: number) => {
    setSkillSelections(skillSelections.filter((_, i) => i !== index))
    setPreviewQuestions([])
  }

  const handleGeneratePreview = async () => {
    if (!title.trim() || skillSelections.length === 0) {
      setError('Title and at least one skill are required')
      return
    }

    setLoading(true)
    setError('')

    try {
      const endpoint = useAI ? '/api/ai/generate-questions' : '/api/assignments/generate-preview'
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          skillSelections,
          classId,
          useAI: useAI,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error || 'Failed to generate preview')
        return
      }

      setPreviewQuestions(data.questions)
    } catch (err) {
      setError('An error occurred')
    } finally {
      setLoading(false)
    }
  }

  const handleCreateAssignment = async (status: 'DRAFT' | 'LOCKED' | 'PUBLISHED') => {
    if (!title.trim() || skillSelections.length === 0 || previewQuestions.length === 0) {
      setError('Please generate a preview first')
      return
    }

    setLoading(true)
    setError('')

    try {
      const res = await fetch('/api/assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classId,
          title,
          dueAt: dueDate || null,
          status,
          skillSelections,
          questions: previewQuestions,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error || 'Failed to create assignment')
        return
      }

      router.push(`/t/${classId}/assignments/${data.assignment.id}`)
      router.refresh()
    } catch (err) {
      setError('An error occurred')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Create Assignment</h1>
      </div>

      {error && (
        <div className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Assignment Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="title">Title</Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Chapter 5 Review"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dueDate">Due Date (optional)</Label>
              <Input
                id="dueDate"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Skills & Questions</CardTitle>
            <CardDescription>
              Select skills and specify how many questions to generate for each
            </CardDescription>
            <div className="flex items-center justify-between rounded-lg border p-4 mt-4">
              <div>
                <Label htmlFor="ai-mode" className="text-base font-medium">AI Generated</Label>
                <p className="text-sm text-muted-foreground">
                  Use AI for varied, pedagogically sound questions. Turn off for template-based generation.
                </p>
              </div>
              <Switch
                id="ai-mode"
                checked={useAI}
                onCheckedChange={setUseAI}
              />
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {skillSelections.map((selection, index) => {
              const skill = skills.find((s) => s.id === selection.skillId)
              return (
                <div key={index} className="flex gap-4 rounded-xl border p-4">
                  <div className="flex-1 space-y-2">
                    <div className="space-y-2">
                      <Label>Skill</Label>
                      <select
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={selection.skillId}
                        onChange={(e) =>
                          handleUpdateSkill(index, { skillId: e.target.value })
                        }
                      >
                        {skills.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="w-32 space-y-2">
                    <Label>Count</Label>
                    <Input
                      type="number"
                      min="1"
                      max="20"
                      value={selection.count}
                      onChange={(e) =>
                        handleUpdateSkill(index, {
                          count: parseInt(e.target.value) || 1,
                        })
                      }
                    />
                  </div>
                  <div className="w-32 space-y-2">
                    <Label>Difficulty (1-5)</Label>
                    <Input
                      type="number"
                      min="1"
                      max="5"
                      value={selection.difficulty}
                      onChange={(e) =>
                        handleUpdateSkill(index, {
                          difficulty: parseInt(e.target.value) || 3,
                        })
                      }
                    />
                  </div>
                  <Button
                    variant="ghost"
                    onClick={() => handleRemoveSkill(index)}
                    className="mt-8"
                  >
                    Remove
                  </Button>
                </div>
              )
            })}

            <Button onClick={handleAddSkill} variant="outline">
              Add Skill
            </Button>

            {skillSelections.length > 0 && (
              <Button onClick={handleGeneratePreview} disabled={loading} className="w-full">
                {loading ? (useAI ? 'Generating with AI...' : 'Generating Preview...') : (useAI ? 'Generate with AI' : 'Generate Preview')}
              </Button>
            )}
          </CardContent>
        </Card>

        {previewQuestions.length > 0 && (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Preview ({previewQuestions.length} questions)</CardTitle>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleGeneratePreview}
                  disabled={loading}
                >
                  {loading ? 'Regenerating...' : 'Regenerate'}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4 max-h-96 overflow-y-auto">
                {previewQuestions.map((q, idx) => (
                  <div key={idx} className="rounded-xl border p-4">
                    <div className="mb-2 text-sm font-medium">
                      Question {idx + 1}
                    </div>
                    <div className="text-sm">{q.prompt}</div>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex gap-2">
                <Button
                  onClick={() => handleCreateAssignment('DRAFT')}
                  disabled={loading}
                  variant="outline"
                >
                  Save as Draft
                </Button>
                <Button
                  onClick={() => handleCreateAssignment('LOCKED')}
                  disabled={loading}
                  variant="outline"
                >
                  Lock & Publish
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </main>
  )
}

