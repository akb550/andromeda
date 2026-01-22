import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/db'
import { getDueReviewItems, getReviewStatistics } from '@/lib/spaced-repetition'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

export default async function AllClassesReviewPage() {
  const session = await getSession()
  if (!session) redirect('/login')

  const allClasses = await prisma.class.findMany({
    where: {
      memberships: {
        some: { userId: session.id },
      },
    },
    select: { id: true, name: true },
  })

  if (allClasses.length === 0) redirect('/classes')

  const items = await getDueReviewItems(session.id)
  const stats = await getReviewStatistics(session.id)

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Spaced Repetition Review</h1>
        <p className="mt-2 text-gray-600">
          Review items to strengthen your memory and retention
        </p>
      </div>

      {/* Statistics */}
      <div className="mb-8 grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Recommended for Review</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.due}</div>
            <p className="text-sm text-gray-600 mt-2">Items ready to review now</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Upcoming</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.upcoming}</div>
            <p className="text-sm text-gray-600 mt-2">Due in next 3 days</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Total Items</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.total}</div>
            <p className="text-sm text-gray-600 mt-2">In your review schedule</p>
          </CardContent>
        </Card>
      </div>

      {/* Review Items */}
      {items.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Items Recommended for Review</CardTitle>
            <CardDescription>
              Review these items to strengthen your memory and improve retention.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {items.map((item) => {
                const class_ = allClasses.find((c) => c.id === item.classId)
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-lg border p-4"
                  >
                    <div>
                      <h3 className="font-semibold">{item.skill.name}</h3>
                      <p className="text-sm text-gray-600 mt-1">
                        {class_?.name || 'Unknown Class'}
                      </p>
                      <p className="text-sm text-gray-500 mt-1">
                        {item.question.prompt.substring(0, 100)}...
                      </p>
                    </div>
                      <div className="text-right">
                        <Link href={`/s/${item.classId}/review/${item.id}`}>
                          <Button size="sm">
                            Review Now
                          </Button>
                        </Link>
                      </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-gray-600">
              No items recommended for review right now. Keep completing assignments to build your review schedule!
            </p>
          </CardContent>
        </Card>
      )}

      <div className="mt-8">
        <Card>
          <CardHeader>
            <CardTitle>Step-by-Step Tutorials</CardTitle>
            <CardDescription>
              Review concepts with guided walkthroughs before you retry
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/s/all/skills">
              <Button variant="outline" className="w-full">
                Browse Tutorials by Skill
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

