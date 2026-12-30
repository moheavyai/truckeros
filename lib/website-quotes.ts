import type { User } from '@supabase/supabase-js'
import { isAdminUser } from '@/lib/admin-auth'

// These three websites belong to the platform owner, not to other TruckerOS carriers.
export const QUOTE_OWNER_EMAIL = 'andrehampton1@outlook.com'

export function canViewWebsiteQuotes(user: User): boolean {
  if (!user.email_confirmed_at) return false
  return user.email?.trim().toLowerCase() === QUOTE_OWNER_EMAIL || isAdminUser(user)
}

