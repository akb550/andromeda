import { TeacherDashboardPage } from './teacher-dashboard'

export default function TeacherDashboardRoute({
  params,
}: {
  params: { classId: string }
}) {
  return <TeacherDashboardPage classId={params.classId} />
}
