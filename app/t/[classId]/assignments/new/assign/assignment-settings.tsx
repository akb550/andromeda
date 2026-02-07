'use client'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { AssignmentDraft } from '@/lib/create-assignment-mock'

/** Converts ISO string to local datetime string for datetime-local input (YYYY-MM-DDTHH:mm) */
function toLocalDatetimeString(isoString: string): string {
  const d = new Date(isoString)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

interface AssignmentSettingsProps {
  draft: AssignmentDraft
  onUpdate: (updates: Partial<AssignmentDraft>) => void
}

export function AssignmentSettings({ draft, onUpdate }: AssignmentSettingsProps) {
  return (
    <Card className="rounded-xl border-stone-200 bg-white">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Assignment Settings</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="title" className="text-sm">
            Title
          </Label>
          <Input
            id="title"
            value={draft.title}
            onChange={(e) => onUpdate({ title: e.target.value })}
            className="text-sm"
            placeholder="Homework title"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="dueAt" className="text-sm">
            Due date
          </Label>
          <Input
            id="dueAt"
            type="datetime-local"
            value={draft.dueAt ? toLocalDatetimeString(draft.dueAt) : ''}
            onChange={(e) =>
              onUpdate({
                dueAt: e.target.value
                  ? new Date(e.target.value).toISOString()
                  : null,
              })
            }
            className="text-sm"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="estimatedMinutes" className="text-sm">
            Estimated time (min)
          </Label>
          <Input
            id="estimatedMinutes"
            type="number"
            min={1}
            value={draft.estimatedMinutes}
            onChange={(e) =>
              onUpdate({ estimatedMinutes: parseInt(e.target.value) || 15 })
            }
            className="text-sm"
          />
        </div>

        <div className="flex items-center justify-between rounded-lg border border-stone-200 px-3 py-2">
          <Label htmlFor="allowCalc" className="text-sm">
            Calculator
          </Label>
          <Switch
            id="allowCalc"
            checked={draft.allowCalculator ?? true}
            onCheckedChange={(v) => onUpdate({ allowCalculator: v })}
          />
        </div>

        <div className="flex items-center justify-between rounded-lg border border-stone-200 px-3 py-2">
          <Label htmlFor="allowNotes" className="text-sm">
            Notes
          </Label>
          <Switch
            id="allowNotes"
            checked={draft.allowNotes ?? true}
            onCheckedChange={(v) => onUpdate({ allowNotes: v })}
          />
        </div>
      </CardContent>
    </Card>
  )
}
