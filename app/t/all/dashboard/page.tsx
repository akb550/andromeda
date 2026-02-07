import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { TeacherDashboardAll } from '@/components/teacher-dashboard-all'

export default async function TeacherAllClassesDashboardPage() {
  const session = await getSession()
  if (!session || session.role !== 'TEACHER') redirect('/login')

  const dbClasses = await prisma.class.findMany({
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

  const classes = dbClasses.map((c) => ({
    id: c.id,
    name: c.name,
    period: c.period ? (c.period.toLowerCase().startsWith('period') ? c.period : `Period ${c.period}`) : undefined,
    todayDone: 0,
    todayTotal: c.memberships.length,
    behindCount: 0,
    completionDone: 0,
    completionTotal: 1,
  }))

  const firstName = session.name?.split(' ')[0] ?? 'Teacher'

  return (
    <div className="h-full min-h-0 flex flex-col">
      <TeacherDashboardAll classes={classes} firstName={firstName} />
    </div>
  )
}
