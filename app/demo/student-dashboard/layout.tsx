import { StudentLayoutClient } from '@/components/student-layout-client'

export default function DemoStudentDashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <StudentLayoutClient classId="all">{children}</StudentLayoutClient>
}
