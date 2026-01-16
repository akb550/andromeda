import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { getAllPracticeSets, getPracticeSetAnalytics } from '@/lib/practice-set-utils'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { ClassSelector } from '@/app/s/[classId]/dashboard/class-selector'

export default async function PracticeHistoryPage({
  params,
}: {
  params: { classId: string }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

  // Get all user's classes for selector
  const allClasses = await prisma.class.findMany({
    where: {
      memberships: {
        some: { userId: session.id },
      },
    },
    select: { id: true, name: true, subject: true, period: true },
    orderBy: { name: 'asc' },
  })

  if (allClasses.length === 0) redirect('/classes')

  // Redirect to "all" view by default if not specified
  if (params.classId !== 'all' && !allClasses.find((c) => c.id === params.classId)) {
    redirect('/s/all/practice/history')
  }

  if (params.classId === 'all') {
    const allClasses = await prisma.class.findMany({
      where: {
        memberships: {
          some: { userId: session.id },
        },
      },
      select: { id: true, name: true },
    })

    const practiceSets = await getAllPracticeSets(session.id)
    const analytics = await getPracticeSetAnalytics(session.id)

    return (
      <div className="mx-auto max-w-7xl px-4 py-8">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Practice Set History - All Classes</h1>
            <p className="mt-2 text-gray-600">View your completed practice sets and progress</p>
          </div>
          <ClassSelector
            classes={allClasses}
            currentClassId="all"
            currentClassName="All Classes"
            showAllClassesOption={true}
            pageType="practice-history"
          />
        </div>

        {/* Analytics Summary */}
        <div className="mb-8 grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Total Sets</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{analytics.totalSets}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Completed</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{analytics.completedSets}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Skills Practiced</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{analytics.skillsPracticed}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Total Questions</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{analytics.totalQuestions}</div>
            </CardContent>
          </Card>
        </div>

        {/* Practice Sets List */}
        {practiceSets.length > 0 ? (
          <div className="space-y-4">
            {practiceSets.map((set) => {
              const class_ = allClasses.find((c) => c.id === set.classId) || { name: set.className || 'Unknown Class', id: set.classId }
              return (
                <Card key={set.setId}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle>Practice Set</CardTitle>
                        <CardDescription>
                          Created {new Date(set.createdAt).toLocaleDateString()}
                          {` • ${class_.name}`}
                        </CardDescription>
                      </div>
                      <div className="text-right">
                        <div
                          className={`inline-block rounded-full px-3 py-1 text-sm font-medium ${
                            set.status === 'DONE'
                              ? 'bg-green-100 text-green-800'
                              : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {set.status === 'DONE' ? 'Completed' : 'In Progress'}
                        </div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div>
                        <div className="mb-2 flex items-center justify-between text-sm">
                          <span className="text-gray-600">Progress</span>
                          <span className="font-medium">
                            {set.completedItems}/{set.totalItems} questions
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-gray-200">
                          <div
                            className={`h-2 rounded-full ${
                              set.status === 'DONE' ? 'bg-green-500' : 'bg-blue-500'
                            }`}
                            style={{ width: `${set.completionRate * 100}%` }}
                          />
                        </div>
                      </div>

                      {set.items.length > 0 && (
                        <div>
                          <p className="mb-2 text-sm font-medium">Skills Practiced:</p>
                          <div className="flex flex-wrap gap-2">
                            {Array.from(new Set(set.items.map((i) => i.skillName)))
                              .slice(0, 5)
                              .map((skillName) => (
                                <span
                                  key={skillName}
                                  className="rounded-full bg-gray-100 px-3 py-1 text-xs"
                                >
                                  {skillName}
                                </span>
                              ))}
                            {Array.from(new Set(set.items.map((i) => i.skillName))).length > 5 && (
                              <span className="rounded-full bg-gray-100 px-3 py-1 text-xs">
                                +{Array.from(new Set(set.items.map((i) => i.skillName))).length - 5} more
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      {set.status === 'OPEN' && (
                        <Link href={`/s/${class_?.id || 'all'}/practice`}>
                          <Button size="sm">Continue Practice</Button>
                        </Link>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        ) : (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-gray-600">
                No practice sets yet. Complete assignments to generate personalized practice sets.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    )
  }

  // Single class view
  const class_ = allClasses.find((c) => c.id === params.classId)
  if (!class_) redirect('/s/all/practice/history')

  const practiceSets = await getAllPracticeSets(session.id, params.classId)
  const analytics = await getPracticeSetAnalytics(session.id, params.classId)

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Practice Set History - {class_.name}</h1>
          <p className="mt-2 text-gray-600">View your completed practice sets and progress</p>
        </div>
        <ClassSelector
          classes={allClasses}
          currentClassId={params.classId}
          currentClassName={class_.name}
          showAllClassesOption={true}
          pageType="practice-history"
        />
      </div>

      {/* Analytics Summary */}
      <div className="mb-8 grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Total Sets</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{analytics.totalSets}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Completed</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{analytics.completedSets}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Skills Practiced</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{analytics.skillsPracticed}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Total Questions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{analytics.totalQuestions}</div>
          </CardContent>
        </Card>
      </div>

      {/* Practice Sets List */}
      {practiceSets.length > 0 ? (
        <div className="space-y-4">
          {practiceSets.map((set) => (
            <Card key={set.setId}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Practice Set</CardTitle>
                    <CardDescription>
                      Created {new Date(set.createdAt).toLocaleDateString()}
                    </CardDescription>
                  </div>
                  <div className="text-right">
                    <div
                      className={`inline-block rounded-full px-3 py-1 text-sm font-medium ${
                        set.status === 'DONE'
                          ? 'bg-green-100 text-green-800'
                          : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {set.status === 'DONE' ? 'Completed' : 'In Progress'}
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <div className="mb-2 flex items-center justify-between text-sm">
                      <span className="text-gray-600">Progress</span>
                      <span className="font-medium">
                        {set.completedItems}/{set.totalItems} questions
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-gray-200">
                      <div
                        className={`h-2 rounded-full ${
                          set.status === 'DONE' ? 'bg-green-500' : 'bg-blue-500'
                        }`}
                        style={{ width: `${set.completionRate * 100}%` }}
                      />
                    </div>
                  </div>

                  {set.items.length > 0 && (
                    <div>
                      <p className="mb-2 text-sm font-medium">Skills Practiced:</p>
                      <div className="flex flex-wrap gap-2">
                        {Array.from(new Set(set.items.map((i) => i.skillName)))
                          .slice(0, 5)
                          .map((skillName) => (
                            <span
                              key={skillName}
                              className="rounded-full bg-gray-100 px-3 py-1 text-xs"
                            >
                              {skillName}
                            </span>
                          ))}
                        {Array.from(new Set(set.items.map((i) => i.skillName))).length > 5 && (
                          <span className="rounded-full bg-gray-100 px-3 py-1 text-xs">
                            +{Array.from(new Set(set.items.map((i) => i.skillName))).length - 5} more
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {set.status === 'OPEN' && (
                    <Link href={`/s/${params.classId}/practice`}>
                      <Button size="sm">Continue Practice</Button>
                    </Link>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-gray-600">
              No practice sets yet. Complete assignments to generate personalized practice sets.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

