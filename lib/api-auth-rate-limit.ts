import { NextRequest, NextResponse } from 'next/server'
import { createClient as createSupabaseJsClient, type User } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'

export type AuthResult =
  | { ok: true; user: User }
  | { ok: false; response: NextResponse }

/**
 * Verifies the caller via Supabase session cookie OR Authorization: Bearer <jwt>.
 * Returns 401 JSON when neither yields a valid signed-in user.
 */
export async function requireAuthenticatedUser(
  request: NextRequest,
  message = 'Please sign in to run route analysis.'
): Promise<AuthResult> {
  // 1. Check Authorization: Bearer token first (used by API/auto-save callers)
  const authHeader = request.headers.get('authorization')
  if (authHeader?.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim()
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (token && url && anonKey) {
      const client = createSupabaseJsClient(url, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
      const { data, error } = await client.auth.getUser(token)
      if (!error && data.user) {
        return { ok: true, user: data.user }
      }
    }
  }

  // 2. Fall back to Supabase session cookie
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (user) {
      return { ok: true, user }
    }
  } catch {
    // Fall through to 401
  }

  return {
    ok: false,
    response: NextResponse.json(
      { status: 'error', error: 'Unauthorized', message },
      { status: 401 }
    ),
  }
}

export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, number[]>()

  constructor(
    private readonly limit: number,
    private readonly windowMs: number
  ) {}

  tryConsume(key: string): { allowed: boolean; retryAfterSec: number } {
    const now = Date.now()
    const cutoff = now - this.windowMs
    const fresh = (this.buckets.get(key) ?? []).filter((t) => t > cutoff)

    if (fresh.length >= this.limit) {
      const oldest = fresh[0] ?? now
      const retryAfterSec = Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000))
      this.buckets.set(key, fresh)
      return { allowed: false, retryAfterSec }
    }

    fresh.push(now)
    this.buckets.set(key, fresh)
    return { allowed: true, retryAfterSec: 0 }
  }
}

const routeAnalysisLimiter = new SlidingWindowRateLimiter(10, 60_000)

export function checkRouteAnalysisRateLimit(userId: string): NextResponse | null {
  const rate = routeAnalysisLimiter.tryConsume(userId)
  if (!rate.allowed) {
    return NextResponse.json(
      {
        status: 'error',
        error: 'Too many route analysis requests. Please wait a moment and try again.',
        message: 'Too many route analysis requests. Please wait a moment and try again.',
      },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } }
    )
  }
  return null
}
