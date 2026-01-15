import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'

export default async function ClassPage({
  params,
}: {
  params: { classId: string }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

  const prefix = session.role === 'TEACHER' ? '/t' : '/s'
  redirect(`${prefix}/${params.classId}/dashboard`)
}

