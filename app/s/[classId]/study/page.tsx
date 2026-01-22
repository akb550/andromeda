import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { BookOpen, RefreshCw, MessageCircle } from 'lucide-react'
import { ClassSelector } from '@/app/s/[classId]/dashboard/class-selector'
import { AIAssistantButtonClient } from '@/app/s/[classId]/dashboard/ai-assistant-button-client'
import { PracticeModeButton } from '@/components/practice-mode-button'

export default async function StudyPage({
  params,
}: {
  params: { classId: string }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

  // Handle "all classes" view
  if (params.classId === 'all') {
    // Redirect to first class's study page, or show all classes study view
    const classes = await prisma.class.findMany({
      where: {
        memberships: {
          some: {
            userId: session.id,
          },
        },
      },
      select: {
        id: true,
      },
      orderBy: { name: 'asc' },
      take: 1,
    })

    if (classes.length > 0) {
      redirect(`/s/${classes[0].id}/study`)
    } else {
      redirect('/classes')
    }
  }

  // Get current class
  const class_ = await prisma.class.findUnique({
    where: { id: params.classId },
    select: {
      id: true,
      name: true,
    },
  })

  if (!class_) redirect('/classes')

  // Get all user's classes for selector
  const allClasses = await prisma.class.findMany({
    where: {
      memberships: {
        some: {
          userId: session.id,
        },
      },
    },
    select: {
      id: true,
      name: true,
      subject: true,
      period: true,
    },
    orderBy: { name: 'asc' },
  })

  // Get personalized practice set
  const practiceSet = await prisma.personalizedSet.findFirst({
    where: {
      classId: params.classId,
      userId: session.id,
      status: 'OPEN',
    },
    select: {
      id: true,
      requirementType: true,
      requirementValue: true,
      items: {
        select: {
          id: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  })

  // Get common mistakes (placeholder - would need actual mistake analysis)
  const commonMistakes: any[] = []
  try {
    // This would query mistake types from attempts
    // For now, placeholder
  } catch (error) {
    // Model might not exist yet
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Study</h1>
          <p className="text-gray-600">Personalized practice, review, and help resources</p>
        </div>
        <div className="flex items-center gap-2">
          <PracticeModeButton 
            classes={allClasses} 
            defaultClassId={params.classId}
            defaultPracticeType="class"
          />
          <ClassSelector 
            classes={allClasses} 
            currentClassId={params.classId} 
            currentClassName={class_.name}
            showAllClassesOption={false}
            pageType="study"
          />
        </div>
      </div>

      <div className="space-y-8">
        {/* Personalized Practice */}
        <div>
          <h2 className="mb-4 text-xl font-semibold">Personalized Practice</h2>
          {practiceSet ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BookOpen className="h-5 w-5" />
                  Today's Requirement
                </CardTitle>
                <CardDescription>
                  {practiceSet.requirementType === 'QUESTIONS'
                    ? `Complete ${practiceSet.requirementValue} questions`
                    : `Practice for ${practiceSet.requirementValue} minutes`}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="mb-4">
                  <p className="text-sm text-gray-600">
                    {practiceSet.items.length} questions ready
                  </p>
                </div>
                <Link href={`/s/${params.classId}/practice`}>
                  <Button className="w-full">
                    Start Practice
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="py-8 text-center text-gray-600">
                No personalized practice available. Complete assignments to generate practice sets.
              </CardContent>
            </Card>
          )}
        </div>

        {/* Review & Mistakes */}
        <div>
          <h2 className="mb-4 text-xl font-semibold">Review & Mistakes</h2>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <RefreshCw className="h-5 w-5" />
                Your Common Mistakes
              </CardTitle>
              <CardDescription>
                Top 3 mistake categories from recent work
              </CardDescription>
            </CardHeader>
            <CardContent>
              {commonMistakes.length > 0 ? (
                <div className="space-y-4">
                  {commonMistakes.map((mistake, index) => (
                    <div key={index} className="rounded-lg border p-4">
                      <div className="font-medium">{mistake.type}</div>
                      <div className="text-sm text-gray-600">{mistake.description}</div>
                    </div>
                  ))}
                  <Link href={`/s/${params.classId}/review`}>
                    <Button variant="outline" className="w-full">
                      View All Mistakes
                    </Button>
                  </Link>
                </div>
              ) : (
                <div className="py-4 text-center text-gray-600">
                  <p className="mb-4">No mistake data available yet.</p>
                  <Link href={`/s/${params.classId}/review`}>
                    <Button variant="outline">
                      Retry a Short Set
                    </Button>
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Teaching Assistant */}
        <div>
          <h2 className="mb-4 text-xl font-semibold">Teaching Assistant</h2>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageCircle className="h-5 w-5" />
                Get Help from Teaching Assistant
              </CardTitle>
              <CardDescription>
                Ask questions about concepts, get explanations, and work through similar problems
              </CardDescription>
            </CardHeader>
            <CardContent>
              <AIAssistantButtonClient
                classId={params.classId}
              />
              <p className="mt-2 text-xs text-gray-500">
                Note: Teaching Assistant will not provide direct answers to active assignments, but will help with concepts and similar examples.
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Step-by-step Tutorials */}
        <div>
          <h2 className="mb-4 text-xl font-semibold">Step-by-Step Tutorials</h2>
          <Card>
            <CardHeader>
              <CardTitle>Interactive Tutorials</CardTitle>
              <CardDescription>
                Learn a skill with guided, step-by-step walkthroughs
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link href={`/s/${params.classId}/tutorials`}>
                <Button variant="outline" className="w-full">
                  Browse Tutorials
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  )
}

