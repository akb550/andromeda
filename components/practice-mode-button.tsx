'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Label } from '@/components/ui/label'
import { Play, Sparkles, Infinity as InfinityIcon } from 'lucide-react'

interface PracticeModeButtonProps {
  classes?: { id: string; name: string }[]
  defaultClassId?: string
  skills?: { id: string; name: string }[] // Optional, for skill-specific practice
  defaultPracticeType?: 'personalized' | 'class' | 'skill'
  defaultSkillId?: string
  className?: string
  variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link"
  size?: "default" | "sm" | "lg" | "icon"
  label?: string
}

export function PracticeModeButton({
  classes = [],
  defaultClassId,
  skills = [],
  defaultPracticeType = 'personalized',
  defaultSkillId,
  className,
  variant = "default",
  size = "default",
  label = "Practice"
}: PracticeModeButtonProps) {
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(false)
  const [practiceType, setPracticeType] = useState<string>(defaultPracticeType)
  const [selectedClassId, setSelectedClassId] = useState(defaultClassId || (classes.length > 0 ? classes[0].id : ''))
  const [selectedSkillId, setSelectedSkillId] = useState(defaultSkillId || (skills.length > 0 ? skills[0].id : ''))
  const [questionCount, setQuestionCount] = useState('10')

  const handleStartPractice = () => {
    // Construct query parameters
    const params = new URLSearchParams()
    params.set('mode', 'infinite')
    params.set('type', practiceType)
    params.set('count', questionCount)
    
    if (practiceType === 'class' && selectedClassId) {
      params.set('targetId', selectedClassId)
    } else if (practiceType === 'skill' && selectedSkillId) {
      params.set('targetId', selectedSkillId)
    }

    // Determine the base path. If we have a selected class ID, use it.
    // Otherwise, we might need a fallback or use the first available class.
    // For now, let's assume we can use the selectedClassId if available, or defaultClassId, or just 'all' if appropriate/supported.
    // Ideally, the practice page is under /s/[classId]/practice.
    
    let targetClassId = selectedClassId
    if (!targetClassId && defaultClassId) {
        targetClassId = defaultClassId
    }
    // If still no class ID (e.g. practicing a skill from a global context), we might need to handle that.
    // But for now, let's assume we're in a class context or can route to one.
    // If practicing a specific skill, we might want to route to the class that skill belongs to if known, or just the current context.
    
    // Fallback logic: if no specific class is selected/available, we might need to rely on the current page's context if this button is used there.
    // But this component is generic.
    
    // If we can't determine a class ID, we might need to error or use a placeholder.
    // However, the practice page route requires [classId].
    // Let's assume we use the passed defaultClassId or the first class in the list as the "context" for the URL.
    if (!targetClassId && classes.length > 0) {
        targetClassId = classes[0].id
    }

    if (targetClassId) {
        router.push(`/s/${targetClassId}/practice?${params.toString()}`)
        setIsOpen(false)
    } else {
        // Handle case where no class ID is available (shouldn't happen in current usage)
        console.error("No class ID available for practice route")
        alert("Please select a class to start practice.")
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant={variant} size={size} className={className}>
          <Play className="mr-2 h-4 w-4" />
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-indigo-500" />
            Practice Mode
          </DialogTitle>
          <DialogDescription>
            Customize your practice session to focus on what you need.
          </DialogDescription>
        </DialogHeader>
        
        <div className="grid gap-6 py-4">
          <div className="space-y-2">
            <Label>Practice Type</Label>
            <Select value={practiceType} onValueChange={setPracticeType}>
              <SelectTrigger>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="personalized">Personalized (Weaknesses)</SelectItem>
                <SelectItem value="class">Specific Class</SelectItem>
                <SelectItem value="skill">Specific Skill</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {practiceType === 'class' && classes.length > 0 && (
            <div className="space-y-2">
              <Label>Select Class</Label>
              <Select value={selectedClassId} onValueChange={setSelectedClassId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a class" />
                </SelectTrigger>
                <SelectContent>
                  {classes.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {practiceType === 'skill' && skills.length > 0 && (
            <div className="space-y-2">
              <Label>Select Skill</Label>
              <Select value={selectedSkillId} onValueChange={setSelectedSkillId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a skill" />
                </SelectTrigger>
                <SelectContent>
                  {skills.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          
          {practiceType === 'skill' && skills.length === 0 && (
            <div className="text-sm text-yellow-600">
              No skills available to select.
            </div>
          )}

          <div className="space-y-2">
            <Label>Number of Questions</Label>
            <RadioGroup value={questionCount} onValueChange={setQuestionCount} className="grid grid-cols-4 gap-2">
              <div>
                <RadioGroupItem value="10" id="q10" className="peer sr-only" />
                <Label
                  htmlFor="q10"
                  className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-2 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary"
                >
                  10
                </Label>
              </div>
              <div>
                <RadioGroupItem value="15" id="q15" className="peer sr-only" />
                <Label
                  htmlFor="q15"
                  className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-2 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary"
                >
                  15
                </Label>
              </div>
              <div>
                <RadioGroupItem value="20" id="q20" className="peer sr-only" />
                <Label
                  htmlFor="q20"
                  className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-2 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary"
                >
                  20
                </Label>
              </div>
              <div>
                <RadioGroupItem value="infinite" id="qInf" className="peer sr-only" />
                <Label
                  htmlFor="qInf"
                  className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-2 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary"
                >
                  <InfinityIcon className="h-4 w-4" />
                </Label>
              </div>
            </RadioGroup>
          </div>
        </div>

        <DialogFooter>
          <Button onClick={handleStartPractice} className="w-full">
            Start Practice
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

