'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import Link from 'next/link'
import { Copy, Check } from 'lucide-react'
import { TeacherClassSelector } from '@/app/t/[classId]/dashboard/teacher-class-selector'

interface User {
  id: string
  name: string
  email: string
}

interface Membership {
  id: string
  user: User
}

interface Class {
  id: string
  name: string
  joinCode: string
  memberships: Membership[]
}

interface RosterClientProps {
  class_: Class
  allClasses: Array<{ id: string; name: string; subject: string; period?: string | null }>
  currentClassId: string
  currentClassName: string
  currentClassSubject: string
  currentClassPeriod?: string | null
  pageType: 'roster'
}

export function RosterClient({
  class_,
  allClasses,
  currentClassId,
  currentClassName,
  currentClassSubject,
  currentClassPeriod,
  pageType,
}: RosterClientProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<User[]>([])
  const [loading, setLoading] = useState(false)
  const [showSearchDialog, setShowSearchDialog] = useState(false)
  const [copied, setCopied] = useState(false)

  const students = class_.memberships
    .map((m) => m.user)

  const handleSearch = async () => {
    if (!searchQuery.trim()) return

    setLoading(true)
    try {
      const res = await fetch(`/api/users/search?q=${encodeURIComponent(searchQuery)}`)
      const data = await res.json()

      // Filter out students already in class
      const existingIds = new Set(class_.memberships.map((m) => m.user.id))
      setSearchResults(data.users.filter((u: User) => !existingIds.has(u.id)))
    } catch (err) {
      console.error('Search error:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleAddStudent = async (userId: string) => {
    try {
      const res = await fetch('/api/classes/add-student', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classId: class_.id,
          userId,
        }),
      })

      if (res.ok) {
        window.location.reload()
      }
    } catch (err) {
      console.error('Add student error:', err)
    }
  }

  const handleCopyJoinCode = () => {
    navigator.clipboard.writeText(class_.joinCode)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-8 flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold">{class_.name} - Roster</h1>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <TeacherClassSelector
            classes={allClasses}
            currentClassId={currentClassId}
            currentClassName={currentClassName}
            currentClassSubject={currentClassSubject}
            currentClassPeriod={currentClassPeriod}
            pageType={pageType}
          />
          <Button onClick={handleCopyJoinCode} variant="outline">
            {copied ? (
              <>
                <Check className="mr-2 h-4 w-4" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="mr-2 h-4 w-4" />
                Copy Join Code: {class_.joinCode}
              </>
            )}
          </Button>
          <Dialog open={showSearchDialog} onOpenChange={setShowSearchDialog}>
            <DialogTrigger asChild>
              <Button>Add Student</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Student</DialogTitle>
                <DialogDescription>
                  Search for a student by name or email
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="flex gap-2">
                  <Input
                    placeholder="Search by name or email"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                  />
                  <Button onClick={handleSearch} disabled={loading}>
                    {loading ? 'Searching...' : 'Search'}
                  </Button>
                </div>
                {searchResults.length > 0 && (
                  <div className="max-h-64 space-y-2 overflow-y-auto">
                    {searchResults.map((user) => (
                      <div
                        key={user.id}
                        className="flex items-center justify-between rounded-xl border p-2"
                      >
                        <div>
                          <div className="font-medium">{user.name}</div>
                          <div className="text-sm text-gray-600">{user.email}</div>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => handleAddStudent(user.id)}
                        >
                          Add
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Students ({students.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {students.length === 0 ? (
            <p className="text-center text-gray-600">No students enrolled yet.</p>
          ) : (
            <div className="space-y-2">
              {students.map((student) => (
                <Link
                  key={student.id}
                  href={`/t/${class_.id}/roster/${student.id}`}
                  className="block"
                >
                  <div className="flex items-center justify-between rounded-xl border p-3 hover:border-primary transition-colors">
                    <div>
                      <div className="font-medium">{student.name}</div>
                      <div className="text-sm text-gray-600">{student.email}</div>
                    </div>
                    <span className="text-sm text-muted-foreground">View details →</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  )
}

