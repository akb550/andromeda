'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Nav } from '@/components/nav'

interface Class {
  id: string
  name: string
  subject: string
  period: string | null
  teacher: {
    name: string
  }
}

export function ClassesPageClient({
  classes,
  user,
}: {
  classes: Class[]
  user: { id: string; name: string; email: string; role: string }
}) {
  const router = useRouter()
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [showJoinDialog, setShowJoinDialog] = useState(false)
  const [joinCode, setJoinCode] = useState('')
  const [className, setClassName] = useState('')
  const [subject, setSubject] = useState('')
  const [period, setPeriod] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleCreateClass = async () => {
    if (!className || !subject) {
      setError('Name and subject are required')
      return
    }

    setLoading(true)
    setError('')

    try {
      const res = await fetch('/api/classes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: className,
          subject,
          period: period || undefined,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error || 'Failed to create class')
        return
      }

      router.push(`/t/${data.class.id}/dashboard`)
      router.refresh()
    } catch (err) {
      setError('An error occurred')
    } finally {
      setLoading(false)
    }
  }

  const handleJoinClass = async () => {
    if (!joinCode) {
      setError('Join code is required')
      return
    }

    setLoading(true)
    setError('')

    try {
      const res = await fetch('/api/classes/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ joinCode }),
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error || 'Failed to join class')
        return
      }

      router.push(`/s/${data.classId}/home`)
      router.refresh()
    } catch (err) {
      setError('An error occurred')
    } finally {
      setLoading(false)
    }
  }

  const handleSelectClass = (classId: string) => {
    const prefix = user.role === 'TEACHER' ? '/t' : '/s'
    router.push(`${prefix}/${classId}/dashboard`)
  }

  return (
    <div className="min-h-screen bg-background">
      <Nav user={user} classes={classes} />
      <main className="mx-auto max-w-7xl px-4 py-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">My Classes</h1>
            <p className="text-gray-600">Manage your classes and enrollments</p>
          </div>
          <div className="flex gap-2">
            {user.role === 'TEACHER' && (
              <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
                <DialogTrigger asChild>
                  <Button>Create Class</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create New Class</DialogTitle>
                    <DialogDescription>
                      Create a new class and get a join code for students
                    </DialogDescription>
                  </DialogHeader>
                  {error && (
                    <div className="rounded-md bg-red-50 p-3 text-sm text-red-800">
                      {error}
                    </div>
                  )}
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="className">Class Name</Label>
                      <Input
                        id="className"
                        value={className}
                        onChange={(e) => setClassName(e.target.value)}
                        placeholder="Algebra I"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="subject">Subject</Label>
                      <Input
                        id="subject"
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        placeholder="Mathematics"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="period">Period (optional)</Label>
                      <Input
                        id="period"
                        value={period}
                        onChange={(e) => setPeriod(e.target.value)}
                        placeholder="Period 1"
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button
                      onClick={handleCreateClass}
                      disabled={loading}
                    >
                      {loading ? 'Creating...' : 'Create'}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
            {user.role === 'STUDENT' && (
              <Dialog open={showJoinDialog} onOpenChange={setShowJoinDialog}>
                <DialogTrigger asChild>
                  <Button>Join Class</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Join Class</DialogTitle>
                    <DialogDescription>
                      Enter the join code provided by your teacher
                    </DialogDescription>
                  </DialogHeader>
                  {error && (
                    <div className="rounded-md bg-red-50 p-3 text-sm text-red-800">
                      {error}
                    </div>
                  )}
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="joinCode">Join Code</Label>
                      <Input
                        id="joinCode"
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                        placeholder="ABC12345"
                        maxLength={10}
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button onClick={handleJoinClass} disabled={loading}>
                      {loading ? 'Joining...' : 'Join'}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </div>

        {classes.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-gray-600">
                {user.role === 'TEACHER'
                  ? "You haven't created any classes yet. Create one to get started."
                  : "You haven't joined any classes yet. Join a class using a code from your teacher."}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {classes.map((cls) => (
              <Card
                key={cls.id}
                className="transition-shadow hover:shadow-md"
              >
                <CardHeader>
                  <CardTitle>{cls.name}</CardTitle>
                  <CardDescription>
                    {cls.teacher.name} {cls.period && `• ${cls.period}`}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="mb-4 text-sm text-gray-600">
                    {cls.subject}
                  </p>
                  <Button
                    className="w-full"
                    onClick={() => handleSelectClass(cls.id)}
                  >
                    Open
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}

