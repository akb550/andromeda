import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { TutorialClient } from './tutorial-client'

export default async function TutorialPage({
  params,
}: {
  params: { classId: string; tutorialId: string }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

  // In a real implementation, we would fetch the tutorial data here
  // const tutorial = await prisma.tutorial.findUnique(...)

  return (
    <TutorialClient 
      classId={params.classId} 
      tutorialId={params.tutorialId} 
    />
  )
}

