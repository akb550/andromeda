import { cache } from 'react'
import { createClient } from './supabase/server'

export interface SessionUser {
  id: string
  email: string
  name: string
  role: string // 'STUDENT' or 'TEACHER'
}

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  try {
    const supabase = await createClient()
    
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError) {
      console.error('Auth error:', authError)
      return null
    }

    if (!user) return null

    // Get user profile from our users table
    // Note: PostgreSQL table names are case-sensitive when quoted
    // Prisma creates tables with the exact model name, so we use 'User'
    const { data: profile, error: profileError } = await supabase
      .from('User')
      .select('id, name, email, role')
      .eq('id', user.id)
      .single()

    if (profileError) {
      console.error('Profile query error:', profileError)
      // Try lowercase table name in case Prisma created it differently
      const { data: profileLower, error: profileErrorLower } = await supabase
        .from('user')
        .select('id, name, email, role')
        .eq('id', user.id)
        .single()
      
      if (profileErrorLower) {
        console.error('Profile query error (lowercase):', profileErrorLower)
        return null
      }
      
      if (!profileLower) return null
      
      return {
        id: profileLower.id,
        email: profileLower.email,
        name: profileLower.name,
        role: profileLower.role,
      }
    }

    if (!profile) return null

    return {
      id: profile.id,
      email: profile.email,
      name: profile.name,
      role: profile.role,
    }
  } catch (error) {
    console.error('getSessionUser error:', error)
    return null
  }
})

export async function getUserById(id: string): Promise<SessionUser | null> {
  const supabase = await createClient()
  
  const { data: profile } = await supabase
    .from('User')
    .select('id, name, email, role')
    .eq('id', id)
    .single()

  return profile || null
}
