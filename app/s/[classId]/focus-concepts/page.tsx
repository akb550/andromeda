import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { calculateSkillPerformance } from '@/lib/performance-analytics'
import { ClassSelector } from '../dashboard/class-selector'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

export default async function FocusConceptsPage({
  params,
}: {
  params: { classId: string }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

  // Handle "all classes" view
  if (params.classId === 'all') {
    const allClasses = await prisma.class.findMany({
      where: {
        memberships: {
          some: { userId: session.id },
        },
      },
      select: { id: true, name: true, subject: true },
    })

    if (allClasses.length === 0) redirect('/classes')

    // Get all focus concepts across all classes
    const focusConcepts = await prisma.focusConcept.findMany({
      where: {
        userId: session.id,
      },
      include: {
        skill: true,
        class: {
          select: { id: true, name: true, subject: true },
        },
      },
      orderBy: {
        priority: 'desc',
      },
    })

    // Get performance for all skills
    const performance = await calculateSkillPerformance(session.id)

    return (
      <div className="mx-auto max-w-7xl px-4 py-8">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Focus Concepts - All Classes</h1>
            <p className="mt-2 text-gray-600">
              Skills you should focus on to improve your performance
            </p>
          </div>
          <ClassSelector
            currentClassId="all"
            currentClassName="All Classes"
            classes={allClasses}
            showAllClassesOption={true}
            pageType="study"
          />
        </div>

        {focusConcepts.length > 0 ? (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>High Priority (Priority 3)</CardTitle>
                <CardDescription>These concepts need the most attention</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-2">
                  {focusConcepts
                    .filter((c) => c.priority === 3)
                    .map((concept) => {
                      const skillPerf = performance.find((p) => p.skillId === concept.skillId)
                      return (
                        <Card key={concept.id} className="border-l-4 border-l-red-500">
                          <CardHeader className="pb-3">
                            <CardTitle className="text-lg">{concept.skill.name}</CardTitle>
                            <p className="text-sm text-gray-600">
                              {concept.class.name} • {concept.class.subject}
                            </p>
                          </CardHeader>
                          <CardContent>
                            {skillPerf && (
                              <div className="space-y-2">
                                <div className="flex items-center justify-between text-sm">
                                  <span className="text-gray-600">Current Mastery:</span>
                                  <span className={`font-medium ${
                                    skillPerf.masteryLevel === 'mastered' ? 'text-green-600' :
                                    skillPerf.masteryLevel === 'proficient' ? 'text-blue-600' :
                                    skillPerf.masteryLevel === 'developing' ? 'text-yellow-600' :
                                    'text-red-600'
                                  }`}>
                                    {Math.round(skillPerf.accuracy * 100)}%
                                  </span>
                                </div>
                                <div className="h-2 w-full rounded-full bg-gray-200">
                                  <div
                                    className={`h-2 rounded-full ${
                                      skillPerf.masteryLevel === 'mastered' ? 'bg-green-500' :
                                      skillPerf.masteryLevel === 'proficient' ? 'bg-blue-500' :
                                      skillPerf.masteryLevel === 'developing' ? 'bg-yellow-500' :
                                      'bg-red-500'
                                    }`}
                                    style={{ width: `${skillPerf.accuracy * 100}%` }}
                                  />
                                </div>
                                <p className="text-sm text-gray-600">
                                  Level: {skillPerf.masteryLevel.replace('-', ' ')}
                                </p>
                              </div>
                            )}
                            <div className="mt-4">
                              <Link href={`/s/${concept.classId}/practice`}>
                                <Button size="sm" variant="outline">
                                  Practice This Skill
                                </Button>
                              </Link>
                            </div>
                          </CardContent>
                        </Card>
                      )
                    })}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Medium Priority (Priority 2)</CardTitle>
                <CardDescription>These concepts need attention</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-2">
                  {focusConcepts
                    .filter((c) => c.priority === 2)
                    .map((concept) => {
                      const skillPerf = performance.find((p) => p.skillId === concept.skillId)
                      return (
                        <Card key={concept.id} className="border-l-4 border-l-yellow-500">
                          <CardHeader className="pb-3">
                            <CardTitle className="text-lg">{concept.skill.name}</CardTitle>
                            <p className="text-sm text-gray-600">
                              {concept.class.name} • {concept.class.subject}
                            </p>
                          </CardHeader>
                          <CardContent>
                            {skillPerf && (
                              <div className="space-y-2">
                                <div className="flex items-center justify-between text-sm">
                                  <span className="text-gray-600">Current Mastery:</span>
                                  <span className="font-medium">
                                    {Math.round(skillPerf.accuracy * 100)}%
                                  </span>
                                </div>
                                <div className="h-2 w-full rounded-full bg-gray-200">
                                  <div
                                    className="h-2 rounded-full bg-yellow-500"
                                    style={{ width: `${skillPerf.accuracy * 100}%` }}
                                  />
                                </div>
                              </div>
                            )}
                            <div className="mt-4">
                              <Link href={`/s/${concept.classId}/practice`}>
                                <Button size="sm" variant="outline">
                                  Practice This Skill
                                </Button>
                              </Link>
                            </div>
                          </CardContent>
                        </Card>
                      )
                    })}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Low Priority (Priority 1)</CardTitle>
                <CardDescription>These concepts could use reinforcement</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-2">
                  {focusConcepts
                    .filter((c) => c.priority === 1)
                    .map((concept) => {
                      const skillPerf = performance.find((p) => p.skillId === concept.skillId)
                      return (
                        <Card key={concept.id} className="border-l-4 border-l-blue-500">
                          <CardHeader className="pb-3">
                            <CardTitle className="text-lg">{concept.skill.name}</CardTitle>
                            <p className="text-sm text-gray-600">
                              {concept.class.name} • {concept.class.subject}
                            </p>
                          </CardHeader>
                          <CardContent>
                            {skillPerf && (
                              <div className="space-y-2">
                                <div className="flex items-center justify-between text-sm">
                                  <span className="text-gray-600">Current Mastery:</span>
                                  <span className="font-medium">
                                    {Math.round(skillPerf.accuracy * 100)}%
                                  </span>
                                </div>
                                <div className="h-2 w-full rounded-full bg-gray-200">
                                  <div
                                    className="h-2 rounded-full bg-blue-500"
                                    style={{ width: `${skillPerf.accuracy * 100}%` }}
                                  />
                                </div>
                              </div>
                            )}
                            <div className="mt-4">
                              <Link href={`/s/${concept.classId}/practice`}>
                                <Button size="sm" variant="outline">
                                  Practice This Skill
                                </Button>
                              </Link>
                            </div>
                          </CardContent>
                        </Card>
                      )
                    })}
                </div>
              </CardContent>
            </Card>
          </div>
        ) : (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-gray-600">
                No focus concepts yet. Complete assignments to identify areas that need practice.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    )
  }

  // Single class view
  const class_ = await prisma.class.findUnique({
    where: { id: params.classId },
    select: { id: true, name: true, subject: true },
  })

  if (!class_) redirect('/classes')

  const allClasses = await prisma.class.findMany({
    where: {
      memberships: {
        some: { userId: session.id },
      },
    },
    select: { id: true, name: true, subject: true },
  })

  const focusConcepts = await prisma.focusConcept.findMany({
    where: {
      userId: session.id,
      classId: params.classId,
    },
    include: {
      skill: true,
    },
    orderBy: {
      priority: 'desc',
    },
  })

  const performance = await calculateSkillPerformance(session.id, params.classId)

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Focus Concepts - {class_.name}</h1>
          <p className="mt-2 text-gray-600">
            Skills you should focus on to improve your performance
          </p>
        </div>
        <ClassSelector
          currentClassId={params.classId}
          currentClassName={class_.name}
          classes={allClasses}
          showAllClassesOption={true}
          pageType="study"
        />
      </div>

      {focusConcepts.length > 0 ? (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>High Priority (Priority 3)</CardTitle>
              <CardDescription>These concepts need the most attention</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2">
                {focusConcepts
                  .filter((c) => c.priority === 3)
                  .map((concept) => {
                    const skillPerf = performance.find((p) => p.skillId === concept.skillId)
                    return (
                      <Card key={concept.id} className="border-l-4 border-l-red-500">
                        <CardHeader className="pb-3">
                          <CardTitle className="text-lg">{concept.skill.name}</CardTitle>
                        </CardHeader>
                        <CardContent>
                          {skillPerf && (
                            <div className="space-y-2">
                              <div className="flex items-center justify-between text-sm">
                                <span className="text-gray-600">Current Mastery:</span>
                                <span className={`font-medium ${
                                  skillPerf.masteryLevel === 'mastered' ? 'text-green-600' :
                                  skillPerf.masteryLevel === 'proficient' ? 'text-blue-600' :
                                  skillPerf.masteryLevel === 'developing' ? 'text-yellow-600' :
                                  'text-red-600'
                                }`}>
                                  {Math.round(skillPerf.accuracy * 100)}%
                                </span>
                              </div>
                              <div className="h-2 w-full rounded-full bg-gray-200">
                                <div
                                  className={`h-2 rounded-full ${
                                    skillPerf.masteryLevel === 'mastered' ? 'bg-green-500' :
                                    skillPerf.masteryLevel === 'proficient' ? 'bg-blue-500' :
                                    skillPerf.masteryLevel === 'developing' ? 'bg-yellow-500' :
                                    'bg-red-500'
                                  }`}
                                  style={{ width: `${skillPerf.accuracy * 100}%` }}
                                />
                              </div>
                              <p className="text-sm text-gray-600">
                                Level: {skillPerf.masteryLevel.replace('-', ' ')}
                              </p>
                            </div>
                          )}
                          <div className="mt-4">
                            <Link href={`/s/${params.classId}/practice`}>
                              <Button size="sm" variant="outline">
                                Practice This Skill
                              </Button>
                            </Link>
                          </div>
                        </CardContent>
                      </Card>
                    )
                  })}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Medium Priority (Priority 2)</CardTitle>
              <CardDescription>These concepts need attention</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2">
                {focusConcepts
                  .filter((c) => c.priority === 2)
                  .map((concept) => {
                    const skillPerf = performance.find((p) => p.skillId === concept.skillId)
                    return (
                      <Card key={concept.id} className="border-l-4 border-l-yellow-500">
                        <CardHeader className="pb-3">
                          <CardTitle className="text-lg">{concept.skill.name}</CardTitle>
                        </CardHeader>
                        <CardContent>
                          {skillPerf && (
                            <div className="space-y-2">
                              <div className="flex items-center justify-between text-sm">
                                <span className="text-gray-600">Current Mastery:</span>
                                <span className="font-medium">
                                  {Math.round(skillPerf.accuracy * 100)}%
                                </span>
                              </div>
                              <div className="h-2 w-full rounded-full bg-gray-200">
                                <div
                                  className="h-2 rounded-full bg-yellow-500"
                                  style={{ width: `${skillPerf.accuracy * 100}%` }}
                                />
                              </div>
                            </div>
                          )}
                          <div className="mt-4">
                            <Link href={`/s/${params.classId}/practice`}>
                              <Button size="sm" variant="outline">
                                Practice This Skill
                              </Button>
                            </Link>
                          </div>
                        </CardContent>
                      </Card>
                    )
                  })}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Low Priority (Priority 1)</CardTitle>
              <CardDescription>These concepts could use reinforcement</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2">
                {focusConcepts
                  .filter((c) => c.priority === 1)
                  .map((concept) => {
                    const skillPerf = performance.find((p) => p.skillId === concept.skillId)
                    return (
                      <Card key={concept.id} className="border-l-4 border-l-blue-500">
                        <CardHeader className="pb-3">
                          <CardTitle className="text-lg">{concept.skill.name}</CardTitle>
                        </CardHeader>
                        <CardContent>
                          {skillPerf && (
                            <div className="space-y-2">
                              <div className="flex items-center justify-between text-sm">
                                <span className="text-gray-600">Current Mastery:</span>
                                <span className="font-medium">
                                  {Math.round(skillPerf.accuracy * 100)}%
                                </span>
                              </div>
                              <div className="h-2 w-full rounded-full bg-gray-200">
                                <div
                                  className="h-2 rounded-full bg-blue-500"
                                  style={{ width: `${skillPerf.accuracy * 100}%` }}
                                />
                              </div>
                            </div>
                          )}
                          <div className="mt-4">
                            <Link href={`/s/${params.classId}/practice`}>
                              <Button size="sm" variant="outline">
                                Practice This Skill
                              </Button>
                            </Link>
                          </div>
                        </CardContent>
                      </Card>
                    )
                  })}
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-gray-600">
              No focus concepts yet. Complete assignments to identify areas that need practice.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

