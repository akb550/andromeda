import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export async function POST(request: NextRequest) {
  try {
    const { name, email, password, role } = await request.json()

    if (!name || !email || !password || !role) {
      return NextResponse.json(
        { error: 'All fields are required' },
        { status: 400 }
      )
    }

    if (role !== 'STUDENT' && role !== 'TEACHER') {
      return NextResponse.json(
        { error: 'Invalid role' },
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

    // Sign up user with Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
    })

    if (authError || !authData.user) {
      console.error('Signup auth error:', authError)
      return NextResponse.json(
        { error: authError?.message || 'Failed to create account' },
        { status: 400 }
      )
    }

    // Create user profile in our users table
    const { data: profile, error: profileError } = await supabase
      .from('User')
      .insert({
        id: authData.user.id,
        name,
        email,
        role,
      })
      .select('id, name, email, role')
      .single()

    if (profileError || !profile) {
      console.error('Profile creation error:', profileError)
      return NextResponse.json(
        { error: profileError?.message || 'Failed to create user profile. Please contact support.' },
        { status: 500 }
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
    console.error('Signup error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
