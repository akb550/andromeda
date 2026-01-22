'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ArrowLeft, ArrowRight, CheckCircle, HelpCircle, BookOpen, Layers } from 'lucide-react'
import Link from 'next/link'
import ProgressIndicator from '@/components/ui/progress-indicator'

interface TutorialClientProps {
  classId: string
  tutorialId: string
  initialStep?: number
}

// Mock content for steps
const STEPS = [
  {
    id: 1,
    title: 'Concept Introduction',
    description: 'Understand the core principles.',
    content: (
      <div className="space-y-4">
        <div className="aspect-video bg-gray-100 rounded-lg flex items-center justify-center">
          <p className="text-gray-500">Video / Interactive Diagram Placeholder</p>
        </div>
        <div className="prose max-w-none">
          <h3>What is this concept?</h3>
          <p>
            Here we explain the fundamental concept. This section will be populated by the AI
            to provide a high-quality, step-by-step introduction tailored to the student's level.
          </p>
          <ul>
            <li>Key Point 1</li>
            <li>Key Point 2</li>
            <li>Key Point 3</li>
          </ul>
        </div>
      </div>
    )
  },
  {
    id: 2,
    title: 'Guided Practice',
    description: 'Apply what you just learned.',
    content: (
      <div className="space-y-6">
        <div className="bg-blue-50 border border-blue-100 rounded-lg p-6">
          <h4 className="font-semibold text-blue-900 mb-2">Example Problem</h4>
          <p className="text-blue-800 mb-4">
            Let's walk through a problem together.
          </p>
          <div className="bg-white p-4 rounded border border-blue-100">
            <code className="text-lg">Equation goes here...</code>
          </div>
        </div>
        
        <div className="space-y-4">
          <p>Try solving this step:</p>
          <div className="grid gap-2">
             {/* Interactive elements placeholder */}
             <div className="p-4 border rounded hover:bg-gray-50 cursor-pointer">Option A</div>
             <div className="p-4 border rounded hover:bg-gray-50 cursor-pointer">Option B</div>
             <div className="p-4 border rounded hover:bg-gray-50 cursor-pointer">Option C</div>
          </div>
        </div>
      </div>
    )
  },
  {
    id: 3,
    title: 'Summary & Check',
    description: 'Verify your understanding.',
    content: (
      <div className="text-center space-y-6 py-8">
        <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
          <CheckCircle className="h-8 w-8 text-green-600" />
        </div>
        <div className="space-y-2">
          <h3 className="text-2xl font-bold">Great work!</h3>
          <p className="text-gray-500">You've completed the tutorial steps.</p>
        </div>
        
        <div className="grid gap-4 max-w-md mx-auto text-left">
          <div className="rounded-lg border p-4">
            <h4 className="font-medium mb-2">Key Takeaways:</h4>
            <ul className="list-disc list-inside space-y-1 text-sm text-gray-600">
              <li>Concept A is defined by...</li>
              <li>Method B helps solve...</li>
              <li>Always remember to check...</li>
            </ul>
          </div>
        </div>
      </div>
    )
  }
]

export function TutorialClient({ classId, tutorialId, initialStep = 1 }: TutorialClientProps) {
  const [currentStep, setCurrentStep] = useState(initialStep)
  const router = useRouter()
  const totalSteps = STEPS.length

  const handleNext = () => {
    if (currentStep < totalSteps) {
      setCurrentStep(currentStep + 1)
    } else {
      // Completed
      router.push(`/s/${classId}/tutorials`)
    }
  }

  const handlePrevious = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1)
    }
  }

  const currentStepData = STEPS[currentStep - 1]

  return (
    <div className="max-w-4xl mx-auto py-8 px-4">
      {/* Header / Navigation */}
      <div className="mb-8 flex items-center justify-between">
        <Link 
          href={`/s/${classId}/tutorials`}
          className="text-sm text-gray-500 hover:text-gray-900 flex items-center gap-1"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Tutorials
        </Link>
        {/* Removed Progress Tracker from here */}
      </div>

      {/* Grid Layout with explicit rows/cols for precise alignment */}
      <div className="grid gap-x-8 gap-y-6 lg:grid-cols-[1fr_300px]">
        
        {/* Row 1: Title (Col 1) */}
        <div className="lg:col-start-1 lg:row-start-1">
          <div className="flex flex-col gap-2">
            <h1 className="text-3xl font-bold text-gray-900">{currentStepData.title}</h1>
            <p className="text-lg text-gray-600">{currentStepData.description}</p>
          </div>
        </div>

        {/* Row 1: Progress Tracker (Col 2) - Just above resources card */}
        <div className="flex items-center justify-end lg:col-start-2 lg:row-start-1">
           <div className="rounded-full bg-card border border-gray-200 px-3 py-3 shadow-sm">
             <ProgressIndicator currentStep={currentStep} totalSteps={totalSteps} />
           </div>
        </div>

        {/* Row 2: Cards */}
        
        {/* Main Content Card (Col 1, Row 2) */}
        <Card className="min-h-[400px] flex flex-col lg:col-start-1 lg:row-start-2 h-full">
          <CardContent className="p-6 flex-1">
            {currentStepData.content}
          </CardContent>
        </Card>

        {/* Sidebar (Col 2, Row 2) */}
        <div className="flex flex-col gap-6 lg:col-start-2 lg:row-start-2 h-full">
          {/* Secondary Tutorial Card - Grows to fill space */}
          <Card className="flex-1 flex flex-col">
             <CardHeader>
               <CardTitle className="text-sm font-medium flex items-center gap-2">
                 <Layers className="h-4 w-4" />
                 Resources
               </CardTitle>
             </CardHeader>
             <CardContent>
               <div className="text-sm text-gray-500">
                 Additional resources and AI-powered tools will appear here to help you master this concept.
               </div>
             </CardContent>
          </Card>

          {/* Help / Resources Card - Fixed height at bottom */}
          <Card className="shrink-0">
             <CardHeader>
               <CardTitle className="text-sm font-medium flex items-center gap-2">
                 <HelpCircle className="h-4 w-4" />
                 Need Help?
               </CardTitle>
             </CardHeader>
             <CardContent className="space-y-2">
               <Button variant="ghost" className="w-full justify-start h-auto py-2 px-2 text-sm font-normal">
                 <BookOpen className="h-4 w-4 mr-2 text-gray-500" />
                 View Related Concepts
               </Button>
               {/* Add AI Chat button here later */}
             </CardContent>
          </Card>
        </div>

        {/* Row 3: Buttons (Col 1) */}
        <div className="lg:col-start-1 lg:row-start-3">
          <div className="flex items-center justify-between pt-2">
            <Button
              variant="outline"
              onClick={handlePrevious}
              disabled={currentStep === 1}
            >
              Previous
            </Button>
            <Button onClick={handleNext}>
              {currentStep === totalSteps ? 'Finish Tutorial' : 'Next Step'}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </div>

      </div>
    </div>
  )
}
