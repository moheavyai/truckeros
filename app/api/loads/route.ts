import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { requireAuthenticatedUser } from '@/lib/api-auth-rate-limit'

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedUser(request, 'Please sign in to save loads.')
  if (auth.ok === false) return auth.response

  try {
    const body = await request.json()
    const supabase = await createClient()

    const { data, error } = await supabase
      .from('loads')
      .insert([body])
      .select()
      .single()

    if (error) throw error

    return NextResponse.json({ success: true, data })
  } catch (error) {
    console.error('Error saving load:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to save load' },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedUser(request, 'Please sign in to view loads.')
  if (auth.ok === false) return auth.response

  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('loads')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(10)

    if (error) throw error

    return NextResponse.json({ success: true, data })
  } catch (error) {
    console.error('Error fetching loads:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch loads' },
      { status: 500 }
    )
  }
}
