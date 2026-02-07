import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { TeacherClassSelector } from '@/app/t/[classId]/dashboard/teacher-class-selector'

export default async function TeacherAllProfilePage() {
  const session = await getSession()
  if (!session || session.role !== 'TEACHER') redirect('/login')

  const allClasses = await prisma.class.findMany({
    where: { teacherId: session.id },
    select: {
      id: true,
      name: true,
      subject: true,
      period: true,
    },
    orderBy: { name: 'asc' },
  })

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex items-start justify-between gap-4">
        <h1 className="text-3xl font-bold">Profile</h1>
        <TeacherClassSelector
          classes={allClasses}
          currentClassId="all"
          currentClassName="All Classes"
          pageType="profile"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <div>
              <span className="text-sm text-gray-500">Name</span>
              <p className="font-medium">{session.name}</p>
            </div>
            <div>
              <span className="text-sm text-gray-500">Email</span>
              <p className="font-medium">{session.email}</p>
            </div>
            <div>
              <span className="text-sm text-gray-500">Role</span>
              <p className="font-medium">Teacher</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </main>
  )
}
