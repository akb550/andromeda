import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { TeacherClassSelector } from '@/app/t/[classId]/dashboard/teacher-class-selector'

export default async function TeacherAllRosterPage() {
  const session = await getSession()
  if (!session || session.role !== 'TEACHER') redirect('/login')

  const allClasses = await prisma.class.findMany({
    where: { teacherId: session.id },
    select: {
      id: true,
      name: true,
      subject: true,
      period: true,
      memberships: {
        where: { roleInClass: 'STUDENT' },
        select: { id: true },
      },
    },
    orderBy: { name: 'asc' },
  })

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Roster</h1>
          <p className="text-gray-600">Select a class to view and manage students</p>
        </div>
        <TeacherClassSelector
          classes={allClasses.map((c) => ({
            id: c.id,
            name: c.name,
            subject: c.subject,
            period: c.period,
          }))}
          currentClassId="all"
          currentClassName="All Classes"
          pageType="roster"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Class Rosters</CardTitle>
          <CardDescription>
            View and manage the roster for each class
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {allClasses.map((cls) => (
              <Link key={cls.id} href={`/t/${cls.id}/roster`}>
                <div className="rounded-xl border p-4 hover:border-primary transition-colors">
                  <div className="font-medium">{cls.name}{cls.period ? ` • Period ${cls.period}` : ''}</div>
                  <div className="text-sm text-gray-500">{cls.subject}</div>
                  <div className="text-sm text-gray-600 mt-1">
                    {cls.memberships.length} students
                  </div>
                  <Button variant="outline" size="sm" className="mt-3 w-full">
                    View Roster
                  </Button>
                </div>
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>
    </main>
  )
}
