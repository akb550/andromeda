import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { EditorStepClient } from './editor-step-client'

export default async function NewAssignmentEditorPage({
  params,
  searchParams,
}: {
  params: { classId: string }
  searchParams: { draftId?: string }
}) {
  const session = await getSession()
  if (!session || session.role !== 'TEACHER') redirect('/login')

  const class_ = await prisma.class.findUnique({
    where: { id: params.classId },
    select: { name: true, period: true },
  })

  const className = class_?.name ?? 'Class'
  const classPeriod = class_?.period ?? null

  return (
    <EditorStepClient
      classId={params.classId}
      className={className}
      classPeriod={classPeriod}
      draftId={searchParams.draftId}
    />
  )
}
