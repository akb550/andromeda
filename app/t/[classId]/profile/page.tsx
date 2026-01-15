import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default async function TeacherProfilePage({
  params,
}: {
  params: { classId: string }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

  // Get teacher's classes
  const classes = await prisma.class.findMany({
    where: {
      teacherId: session.id,
    },
    select: {
      id: true,
      name: true,
      subject: true,
      period: true,
      memberships: {
        where: {
          roleInClass: 'STUDENT',
        },
        select: {
          id: true,
        },
      },
    },
    orderBy: { name: 'asc' },
  })

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Profile</h1>
        <p className="text-gray-600">Your account information</p>
      </div>

      <div className="space-y-8">
        {/* Account Information */}
        <Card>
          <CardHeader>
            <CardTitle>Account Information</CardTitle>
            <CardDescription>Your personal details</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium text-gray-700">Name</label>
              <p className="mt-1 text-sm text-gray-900">{session.name}</p>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">Email</label>
              <p className="mt-1 text-sm text-gray-900">{session.email}</p>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">Role</label>
              <p className="mt-1 text-sm text-gray-900">{session.role}</p>
            </div>
          </CardContent>
        </Card>

        {/* My Classes */}
        <Card>
          <CardHeader>
            <CardTitle>My Classes</CardTitle>
            <CardDescription>Classes you teach</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {classes.map((class_) => (
                <div
                  key={class_.id}
                  className="rounded-lg border p-4"
                >
                  <div className="font-medium">{class_.name}</div>
                  <div className="text-sm text-gray-600">
                    {class_.subject} {class_.period && `• ${class_.period}`} • {class_.memberships.length} students
                  </div>
                </div>
              ))}
              {classes.length === 0 && (
                <p className="py-4 text-center text-gray-600">
                  You are not teaching any classes yet.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  )
}

