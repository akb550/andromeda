import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { StudentDashboard } from '@/components/student-dashboard'
import { DashboardPageWrapper } from '@/components/dashboard-page-wrapper'

export default async function AllClassesDashboardPage() {
  const session = await getSession()
  if (!session || session.role !== 'STUDENT') redirect('/login')

  // Extract first name from session (e.g. "Alice Johnson" -> "Alice")
  const firstName = session.name?.split(' ')[0] ?? 'Student'

  return (
    <DashboardPageWrapper>
      <StudentDashboard
        user={{
          firstName,
          fullName: session.name ?? 'Student',
          status: 'On Track',
        }}
      />
    </DashboardPageWrapper>
  )
}
