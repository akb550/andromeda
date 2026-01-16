import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { getAllAssignmentProgress, hasMissingWork } from '@/lib/assignment-utils'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { ClassSelector } from '../dashboard/class-selector'
import { Alert, AlertDescription } from '@/components/ui/alert'

export default async function MissingWorkPage({
  params,
}: {
  params: { classId: string }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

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

    // Get all missing work across all classes
    const now = new Date()
    const missingWorkItems: Array<{
      assignmentId: string
      title: string
      classId: string
      className: string
      dueAt: Date
      completionRate: number
      daysOverdue: number
    }> = []

    for (const class_ of allClasses) {
      const progress = await getAllAssignmentProgress(session.id, class_.id)
      const assignments = await prisma.assignment.findMany({
        where: {
          classId: class_.id,
          status: 'PUBLISHED',
          dueAt: {
            lt: now,
          },
        },
      })

      for (const assignment of assignments) {
        const prog = progress.find((p) => p.assignmentId === assignment.id)
        if (prog && prog.status !== 'completed' && assignment.dueAt) {
          const daysOverdue = Math.floor(
            (now.getTime() - assignment.dueAt.getTime()) / (1000 * 60 * 60 * 24)
          )
          missingWorkItems.push({
            assignmentId: assignment.id,
            title: assignment.title,
            classId: class_.id,
            className: class_.name,
            dueAt: assignment.dueAt,
            completionRate: prog.completionRate,
            daysOverdue,
          })
        }
      }
    }

    missingWorkItems.sort((a, b) => b.daysOverdue - a.daysOverdue)

    const hasMissing = await hasMissingWork(session.id)

    return (
      <div className="mx-auto max-w-7xl px-4 py-8">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Missing Work - All Classes</h1>
            <p className="mt-2 text-gray-600">Assignments that are past due and not completed</p>
          </div>
          <ClassSelector
            currentClassId="all"
            currentClassName="All Classes"
            classes={allClasses}
            showAllClassesOption={true}
            pageType="assignments"
          />
        </div>

        {hasMissing ? (
          <>
            <Alert className="mb-6 border-red-200 bg-red-50">
              <AlertDescription className="text-red-800">
                You have {missingWorkItems.length} {missingWorkItems.length === 1 ? 'assignment' : 'assignments'} past due.
              </AlertDescription>
            </Alert>

            <div className="space-y-4">
              {missingWorkItems.map((item) => (
                <Card key={item.assignmentId} className="border-red-200">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-lg">{item.title}</CardTitle>
                        <CardDescription>
                          {item.className} • Due: {new Date(item.dueAt).toLocaleDateString()}
                        </CardDescription>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-medium text-red-600">
                          {item.daysOverdue} {item.daysOverdue === 1 ? 'day' : 'days'} overdue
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
                            {Math.round(item.completionRate * 100)}% complete
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-gray-200">
                          <div
                            className="h-2 rounded-full bg-red-500"
                            style={{ width: `${item.completionRate * 100}%` }}
                          />
                        </div>
                      </div>
                      <Link href={`/s/${item.classId}/assignments/${item.assignmentId}`}>
                        <Button className="w-full md:w-auto" variant="outline">
                          Complete Assignment
                        </Button>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </>
        ) : (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-gray-600">
                Great job! You have no missing work across all your classes.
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

  const progress = await getAllAssignmentProgress(session.id, params.classId)
  const now = new Date()

  const assignments = await prisma.assignment.findMany({
    where: {
      classId: params.classId,
      status: 'PUBLISHED',
      dueAt: {
        lt: now,
      },
    },
  })

  const missingWorkItems = assignments
    .map((assignment) => {
      const prog = progress.find((p) => p.assignmentId === assignment.id)
      if (prog && prog.status !== 'completed' && assignment.dueAt) {
        const daysOverdue = Math.floor(
          (now.getTime() - assignment.dueAt.getTime()) / (1000 * 60 * 60 * 24)
        )
        return {
          assignmentId: assignment.id,
          title: assignment.title,
          dueAt: assignment.dueAt,
          completionRate: prog.completionRate,
          daysOverdue,
        }
      }
      return null
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => b.daysOverdue - a.daysOverdue)

  const hasMissing = await hasMissingWork(session.id, params.classId)

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Missing Work - {class_.name}</h1>
          <p className="mt-2 text-gray-600">Assignments that are past due and not completed</p>
        </div>
        <ClassSelector
          currentClassId={params.classId}
          currentClassName={class_.name}
          classes={allClasses}
          showAllClassesOption={true}
          pageType="assignments"
        />
      </div>

      {hasMissing ? (
        <>
          <Alert className="mb-6 border-red-200 bg-red-50">
            <AlertDescription className="text-red-800">
              You have {missingWorkItems.length} {missingWorkItems.length === 1 ? 'assignment' : 'assignments'} past due.
            </AlertDescription>
          </Alert>

          <div className="space-y-4">
            {missingWorkItems.map((item) => (
              <Card key={item.assignmentId} className="border-red-200">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-lg">{item.title}</CardTitle>
                      <CardDescription>
                        Due: {new Date(item.dueAt).toLocaleDateString()}
                      </CardDescription>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-medium text-red-600">
                        {item.daysOverdue} {item.daysOverdue === 1 ? 'day' : 'days'} overdue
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
                          {Math.round(item.completionRate * 100)}% complete
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-gray-200">
                        <div
                          className="h-2 rounded-full bg-red-500"
                          style={{ width: `${item.completionRate * 100}%` }}
                        />
                      </div>
                    </div>
                    <Link href={`/s/${params.classId}/assignments/${item.assignmentId}`}>
                      <Button className="w-full md:w-auto" variant="outline">
                        Complete Assignment
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-gray-600">
              Great job! You have no missing work in this class.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

