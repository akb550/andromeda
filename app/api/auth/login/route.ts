import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export async function POST(request: NextRequest) {
  try {
    const { email, password } = await request.json()

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required' },
        { status: 400 }
      )
    }

    const cookieStore = await cookies()
    
    // Create a mutable response object to collect cookies
    let response = NextResponse.next()

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll()
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options)
              // Create new response with cookie
              response = NextResponse.next()
              response.cookies.set(name, value, {
                ...options,
                httpOnly: options?.httpOnly ?? true,
                secure: options?.secure ?? process.env.NODE_ENV === 'production',
                sameSite: (options?.sameSite as 'lax' | 'strict' | 'none') ?? 'lax',
                path: options?.path ?? '/',
              })
            })
          },
        },
      }
    )

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error || !data.user) {
      console.error('Login error:', error)
      return NextResponse.json(
        { error: error?.message || 'Invalid credentials' },
        { status: 401 }
      )
    }

    // Get user profile
    const { data: profile, error: profileError } = await supabase
      .from('User')
      .select('id, name, email, role')
      .eq('id', data.user.id)
      .single()

    if (profileError || !profile) {
      console.error('Profile error:', profileError)
      
      if (profileError?.code === 'PGRST301' || profileError?.message?.includes('permission denied') || profileError?.message?.includes('row-level security')) {
        return NextResponse.json(
          { error: 'Database access denied. Please disable Row Level Security (RLS) in Supabase for development.' },
          { status: 403 }
        )
      }
      
      return NextResponse.json(
        { error: profileError?.message || 'User profile not found. Please contact support.' },
        { status: 404 }
      )
    }

    // Create final response with data and cookies
    const finalResponse = NextResponse.json({
      success: true,
      user: profile,
    })

    // Copy all cookies from the supabase response
    response.cookies.getAll().forEach((cookie) => {
      finalResponse.cookies.set(cookie.name, cookie.value, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: cookie.maxAge,
      })
    })

    return finalResponse
  } catch (error) {
    console.error('Login error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
