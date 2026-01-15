import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'

export default async function ClassesPage() {
  try {
    const session = await getSession()
    if (!session) {
      redirect('/login')
      return null
    }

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
      orderBy: {
        name: 'asc',
      },
    })

    // Automatically redirect
    if (classes.length > 0) {
      if (session.role === 'TEACHER') {
        redirect(`/t/${classes[0].id}/dashboard`)
      } else {
        // Students go to "All Classes" view by default
        redirect('/s/all/dashboard')
      }
    }

    // If no classes, show empty state (would need a page for this)
    redirect('/login')
  } catch (error) {
    console.error('Classes page error:', error)
    throw error
  }
}

