import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { PracticeModeButton } from '@/components/practice-mode-button'
import Link from 'next/link'
import { calculateSkillPerformance } from '@/lib/performance-analytics'
import { getTutorialsForSkill } from '@/lib/tutorials'
import { LaTeXRenderer } from '@/components/create-assignment/latex-renderer'

export default async function SkillDetailPage({
  params,
}: {
  params: { classId: string; skillId: string }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

  // Get skill details
  const skill = await prisma.skill.findUnique({
    where: { id: params.skillId },
  })

  if (!skill) {
    redirect(`/s/${params.classId}/skills`)
  }

  // Get performance data for this skill
  const performance = await calculateSkillPerformance(session.id, params.classId)
  const skillPerformance = performance.find((p) => p.skillId === params.skillId)

  // Get example questions from this skill in this class
  const exampleQuestions = await prisma.question.findMany({
    where: {
      assignment: {
        classId: params.classId,
      },
      skillId: params.skillId,
    },
    include: {
      assignment: {
        select: {
          title: true,
          id: true,
        },
      },
    },
    take: 5,
    orderBy: {
      createdAt: 'desc',
    },
  })

  // Get assignments that use this skill
  const assignmentsWithSkill = await prisma.assignment.findMany({
    where: {
      classId: params.classId,
      questions: {
        some: {
          skillId: params.skillId,
        },
      },
    },
    select: {
      id: true,
      title: true,
      dueAt: true,
    },
    orderBy: {
      createdAt: 'desc',
    },
    take: 10,
  })

  const tutorials = await getTutorialsForSkill(session.id, params.classId, params.skillId)

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="mb-6">
        <Link href={`/s/${params.classId}/skills`}>
          <Button variant="ghost" size="sm" className="mb-4">
            ← Back to Skills
          </Button>
        </Link>
        <div className="flex items-center justify-between">
          <div>
        <h1 className="text-3xl font-bold">{skill.name}</h1>
        <p className="mt-2 text-gray-600">{skill.description || 'No description available'}</p>
          </div>
          <PracticeModeButton
            defaultPracticeType="skill"
            skills={[{ id: skill.id, name: skill.name }]}
            defaultSkillId={skill.id}
            defaultClassId={params.classId}
          />
        </div>
      </div>

      <div className="space-y-6">
        {/* Performance Summary */}
        {skillPerformance && (
          <Card>
            <CardHeader>
              <CardTitle>Your Performance</CardTitle>
              <CardDescription>How you're doing with this skill</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm text-gray-600">Mastery Level</span>
                    <span className={`text-lg font-bold ${
                      skillPerformance.masteryLevel === 'mastered' ? 'text-green-600' :
                      skillPerformance.masteryLevel === 'proficient' ? 'text-blue-600' :
                      skillPerformance.masteryLevel === 'developing' ? 'text-yellow-600' :
                      'text-red-600'
                    }`}>
                      {Math.round(skillPerformance.accuracy * 100)}%
                    </span>
                  </div>
                  <div className="h-4 w-full rounded-full bg-gray-200">
                    <div
                      className={`h-4 rounded-full ${
                        skillPerformance.masteryLevel === 'mastered' ? 'bg-green-500' :
                        skillPerformance.masteryLevel === 'proficient' ? 'bg-blue-500' :
                        skillPerformance.masteryLevel === 'developing' ? 'bg-yellow-500' :
                        'bg-red-500'
                      }`}
                      style={{ width: `${skillPerformance.accuracy * 100}%` }}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-600">Level:</span>
                    <span className="ml-2 font-medium capitalize">
                      {skillPerformance.masteryLevel.replace('-', ' ')}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-600">Attempts:</span>
                    <span className="ml-2 font-medium">{skillPerformance.totalAttempts}</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Tutorial */}
        <Card>
          <CardHeader>
            <CardTitle>Tutorial</CardTitle>
            <CardDescription>Interactive guidance and step-by-step instructions for this skill</CardDescription>
          </CardHeader>
          <CardContent>
            {/* Temporary mock tutorials for demonstration until AI generation is ready */}
              <div className="space-y-4">
              <Link 
                href={`/s/${params.classId}/tutorials/intro-to-${skill.name.toLowerCase().replace(/\s+/g, '-')}`}
                className="block group"
              >
                <div className="rounded-lg border p-4 transition-colors hover:border-primary hover:bg-primary/5">
                  <div className="flex items-center justify-between">
                    <div className="font-medium group-hover:text-primary">Mastering {skill.name}</div>
                    <Button variant="ghost" size="sm" className="opacity-0 group-hover:opacity-100 transition-opacity">
                      Start Tutorial →
                    </Button>
                  </div>
                  <div className="text-sm text-gray-600 mt-1">Step-by-step guide to understanding {skill.name}</div>
                    <div className="mt-3 space-y-2">
                    <div className="text-sm text-gray-600">Step 1: Concept Introduction</div>
                    <div className="text-sm text-gray-600">Step 2: Guided Practice</div>
                    <div className="text-sm text-gray-600">Step 3: Summary & Check</div>
                  </div>
                </div>
              </Link>
              </div>
          </CardContent>
        </Card>

        {/* Example Problems */}
        {exampleQuestions.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Example Problems</CardTitle>
              <CardDescription>Practice questions from your assignments</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {exampleQuestions.map((question) => (
                  <div key={question.id} className="rounded-lg border p-4">
                    <div className="mb-2 text-sm text-gray-600">
                      From: {question.assignment.title}
                    </div>
                    <div className="text-gray-900 [&_.katex]:text-inherit"><LaTeXRenderer content={question.prompt} /></div>
                    <div className="mt-2">
                      <Link href={`/s/${params.classId}/assignments/${question.assignment.id}`}>
                        <Button variant="outline" size="sm">
                          View Assignment
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Related Assignments */}
        {assignmentsWithSkill.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Assignments with This Skill</CardTitle>
              <CardDescription>Practice this skill by completing these assignments</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {assignmentsWithSkill.map((assignment) => (
                  <Link
                    key={assignment.id}
                    href={`/s/${params.classId}/assignments/${assignment.id}`}
                    className="flex items-center justify-between rounded-lg border p-3 hover:bg-gray-50 transition-colors"
                  >
                    <div>
                      <div className="font-medium">{assignment.title}</div>
                      {assignment.dueAt && (
                        <div className="text-sm text-gray-600">
                          Due: {new Date(assignment.dueAt).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                    <Button variant="ghost" size="sm">
                      View →
                    </Button>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Practice This Skill */}
        <Card>
          <CardHeader>
            <CardTitle>Practice This Skill</CardTitle>
            <CardDescription>Generate personalized practice problems</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="mb-4 text-gray-600">
              Complete assignments to generate personalized practice sets that focus on this skill.
            </p>
            <Link href={`/s/${params.classId}/practice`}>
              <Button>Go to Practice</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

