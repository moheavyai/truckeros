import { NextRequest, NextResponse } from 'next/server'
import { createClient as createServiceClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { canViewWebsiteQuotes } from '@/lib/website-quotes'
import { isQuoteSite } from '@/lib/website-quote-data'

export const dynamic = 'force-dynamic'
const PAGE_SIZE = 20
const headers = { 'Cache-Control': 'private, no-store, max-age=0', Vary: 'Cookie' }

function reply(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers })
}

export async function GET(request: NextRequest) {
  try {
    const session = await createClient()
    const { data: { user }, error: authError } = await session.auth.getUser()
    if (authError || !user) return reply({ error: 'Please sign in to view quote requests.' }, 401)
    if (!canViewWebsiteQuotes(user)) {
      return reply({ error: "You don't have access to these quote requests." }, 403)
    }

    const params = request.nextUrl.searchParams
    if (params.get('access') === '1') return reply({ allowed: true })

    const site = params.get('site')
    const pageText = params.get('page') || '0'
    const search = (params.get('q') || '').trim()
    if ((site && site !== 'all' && !isQuoteSite(site)) ||
        !/^\d{1,4}$/.test(pageText) || search.length > 100) {
      return reply({ error: 'Please check your search and filters.' }, 400)
    }
    const page = Number(pageText)
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!url || !key) return reply({ error: 'Quote requests are temporarily unavailable. Please try again.' }, 503)

    const db = createServiceClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    let query = db.from('quote_requests').select(
      'id,site_slug,inquiry_type,origin,destination,cargo_length_ft,cargo_width_ft,cargo_height_ft,cargo_weight_lbs,crane_model,load_count,target_date,contact_name,contact_phone,contact_email,notes,osow_flag,osow_reasons,permit_status,created_at',
      { count: 'exact' }
    )
    if (isQuoteSite(site)) query = query.eq('site_slug', site)
    const term = search.replace(/[^\p{L}\p{N}\s@+&.-]/gu, ' ').replace(/\s+/g, ' ').trim()
    if (term) {
      const columns = ['contact_name', 'contact_email', 'contact_phone', 'origin', 'destination', 'inquiry_type', 'crane_model']
      query = query.or(columns.map(column => `${column}.ilike."%${term}%"`).join(','))
    }

    const from = page * PAGE_SIZE
    const { data, error, count } = await query
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + PAGE_SIZE - 1)

    if (error) {
      console.error('[website-quotes] Read failed', error.code)
      return reply({ error: "Couldn't load quote requests. Please try again." }, 500)
    }
    return reply({ quotes: data || [], total: count ?? 0, page, pageSize: PAGE_SIZE })
  } catch {
    return reply({ error: "Couldn't load quote requests. Please try again." }, 503)
  }
}
