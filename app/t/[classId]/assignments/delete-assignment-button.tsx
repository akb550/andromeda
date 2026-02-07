'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Trash2 } from 'lucide-react'

export function DeleteAssignmentButton({
  assignmentId,
  assignmentTitle,
}: {
  assignmentId: string
  assignmentTitle: string
}) {
  const router = useRouter()
  const [deleting, setDeleting] = useState(false)

  const handleDelete = async () => {
    if (!confirm(`Delete "${assignmentTitle}"? This cannot be undone.`)) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/assignments/${assignmentId}`, {
        method: 'DELETE',
      })
      if (res.ok) {
        router.refresh()
      }
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      className="h-8 w-8 text-muted-foreground hover:text-destructive"
      onClick={handleDelete}
      disabled={deleting}
      title="Delete assignment"
    >
      <Trash2 className="h-4 w-4" />
    </Button>
  )
}
