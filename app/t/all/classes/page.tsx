import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { TeacherClassSelector } from '@/app/t/[classId]/dashboard/teacher-class-selector'

export default async function TeacherAllClassesPage() {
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
          <h1 className="text-3xl font-bold">Classes</h1>
          <p className="text-gray-600">Overview of all your classes</p>
        </div>
        <TeacherClassSelector
          classes={allClasses}
          currentClassId="all"
          currentClassName="All Classes"
          pageType="classes"
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {allClasses.map((cls) => (
          <Link key={cls.id} href={`/t/${cls.id}/dashboard`}>
            <Card className="hover:border-primary transition-colors">
              <CardHeader>
                <CardTitle>{cls.name}</CardTitle>
                <CardDescription>
                  {cls.subject}
                  {cls.period && ` • Period ${cls.period}`}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-sm text-gray-600">
                  {cls.memberships.length} students
                </div>
                <div className="mt-3 flex gap-2">
                  <Link href={`/t/${cls.id}/dashboard`}>
                    <span className="text-sm text-primary hover:underline">Dashboard</span>
                  </Link>
                  <span className="text-gray-300">|</span>
                  <Link href={`/t/${cls.id}/insights`}>
                    <span className="text-sm text-primary hover:underline">Insights</span>
                  </Link>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </main>
  )
}
