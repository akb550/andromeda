import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { GraduationCap, ArrowRight, Play, CheckCircle, Clock } from 'lucide-react'

// Mock data for tutorials
const MOCK_TUTORIALS = [
  {
    id: 'intro-to-algebra',
    title: 'Introduction to Algebra',
    description: 'Learn the basics of variables and equations.',
    steps: 3,
    progress: 0,
    status: 'NOT_STARTED',
    estimatedTime: '15 min'
  },
  {
    id: 'quadratic-equations',
    title: 'Solving Quadratic Equations',
    description: 'Master the quadratic formula and factoring.',
    steps: 3,
    progress: 33,
    status: 'IN_PROGRESS',
    estimatedTime: '20 min'
  },
  {
    id: 'geometry-basics',
    title: 'Geometry Basics',
    description: 'Understanding shapes, angles, and theorems.',
    steps: 3,
    progress: 100,
    status: 'COMPLETED',
    estimatedTime: '25 min'
  }
]

export default async function TutorialsPage({
  params,
}: {
  params: { classId: string }
}) {
  const session = await getSession()
  if (!session) redirect('/login')

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold">Tutorials</h1>
            <GraduationCap className="h-8 w-8 text-primary" />
          </div>
          <p className="text-gray-600 mt-1">Interactive step-by-step guides to master concepts.</p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {MOCK_TUTORIALS.map((tutorial) => (
          <Card key={tutorial.id} className="flex flex-col">
            <CardHeader>
              <div className="flex justify-between items-start">
                <CardTitle className="text-xl">{tutorial.title}</CardTitle>
                {tutorial.status === 'COMPLETED' ? (
                  <CheckCircle className="h-5 w-5 text-green-500" />
                ) : tutorial.status === 'IN_PROGRESS' ? (
                  <Clock className="h-5 w-5 text-yellow-500" />
                ) : (
                  <div className="h-5 w-5 rounded-full border-2 border-gray-300" />
                )}
              </div>
              <p className="text-sm text-gray-500 mt-2">{tutorial.description}</p>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col justify-end gap-4">
              <div className="flex items-center text-sm text-gray-500 gap-4">
                <div className="flex items-center gap-1">
                  <span className="font-medium">{tutorial.steps}</span> Steps
                </div>
                <div className="flex items-center gap-1">
                  <Clock className="h-4 w-4" />
                  {tutorial.estimatedTime}
                </div>
              </div>
              
              {tutorial.progress > 0 && tutorial.progress < 100 && (
                <div className="h-2 w-full rounded-full bg-gray-100">
                  <div 
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${tutorial.progress}%` }}
                  />
                </div>
              )}

              <Link href={`/s/${params.classId}/tutorials/${tutorial.id}`} className="w-full">
                <Button className="w-full group">
                  {tutorial.status === 'NOT_STARTED' ? 'Start Tutorial' : 
                   tutorial.status === 'COMPLETED' ? 'Review' : 'Continue'}
                  <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Button>
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>
    </main>
  )
}

