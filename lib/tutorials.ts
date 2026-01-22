import { prisma } from '@/lib/db'

export type TutorialStepType = 'explain' | 'example' | 'practice' | 'check'

export interface TutorialStep {
  id: string
  title: string
  content: string
  type: TutorialStepType
}

export interface Tutorial {
  id: string
  classId: string
  skillId: string
  title: string
  description: string
  steps: TutorialStep[]
}

export async function getTutorialsForSkill(
  userId: string,
  classId: string,
  skillId: string
): Promise<Tutorial[]> {
  const membership = await prisma.classMembership.findUnique({
    where: {
      classId_userId: {
        classId,
        userId,
      },
    },
  })

  if (!membership) return []

  // TODO: Replace with real tutorial data source
  return []
}

export async function getTutorialsForClass(
  userId: string,
  classId: string
): Promise<Tutorial[]> {
  const membership = await prisma.classMembership.findUnique({
    where: {
      classId_userId: {
        classId,
        userId,
      },
    },
  })

  if (!membership) return []

  // TODO: Replace with real tutorial data source
  return []
}

