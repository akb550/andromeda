import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

export default async function HomePage() {
  const session = await getSession()
  
  // If logged in, redirect to appropriate dashboard
  if (session) {
    if (session.role === 'STUDENT') {
      redirect('/s/all/dashboard')
    } else {
      redirect('/classes')
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background">
      <div className="w-full max-w-2xl space-y-8 p-8 text-center">
        <h1 className="text-5xl font-bold">Andromeda</h1>
        <p className="text-xl text-gray-600">
          School-adoptable homework and personalized reinforcement platform
        </p>
        <div className="flex gap-4 justify-center">
          <Link href="/login">
            <Button size="lg">Login</Button>
          </Link>
          <Link href="/signup">
            <Button size="lg" variant="outline">
              Sign Up
            </Button>
          </Link>
        </div>
      </div>
    </div>
  )
}

