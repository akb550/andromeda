import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { JoinClassForm } from './join-class-form'
import { ThemeToggle } from './theme-toggle'

export default async function StudentProfilePage({
  params,
}: {
  params: { classId: string }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

  // Handle "all classes" view - redirect to first class's profile page
  if (params.classId === 'all') {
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
      redirect(`/s/${classes[0].id}/profile`)
    } else {
      redirect('/classes')
    }
  }

  // Get user's classes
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
      name: true,
      subject: true,
      period: true,
      teacher: {
        select: {
          name: true,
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

        {/* Appearance Settings */}
        <Card>
          <CardHeader>
            <CardTitle>Appearance</CardTitle>
            <CardDescription>Customize your theme preferences</CardDescription>
          </CardHeader>
          <CardContent>
            <ThemeToggle />
          </CardContent>
        </Card>

        {/* My Classes */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>My Classes</CardTitle>
                <CardDescription>Classes you are currently enrolled in</CardDescription>
              </div>
              <JoinClassForm />
            </div>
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
                    {class_.subject} • {class_.teacher.name} {class_.period && `• ${class_.period}`}
                  </div>
                </div>
              ))}
              {classes.length === 0 && (
                <p className="py-4 text-center text-gray-600">
                  You are not enrolled in any classes yet.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  )
}

