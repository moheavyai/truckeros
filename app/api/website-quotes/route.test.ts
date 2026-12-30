import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  service: vi.fn(),
  from: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  or: vi.fn(),
  order: vi.fn(),
  range: vi.fn(),
}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: mocks.getUser } }),
}))
vi.mock('@supabase/supabase-js', () => ({ createClient: mocks.service }))

import { GET } from './route'

function request(query = '') {
  return GET(new NextRequest(`http://localhost/api/website-quotes${query}`))
}

function signIn(email = 'andrehampton1@outlook.com', confirmed = true) {
  mocks.getUser.mockResolvedValue({
    data: { user: { id: 'test-user', email, email_confirmed_at: confirmed ? '2026-01-01T00:00:00Z' : null, app_metadata: {} } },
    error: null,
  })
}

describe('website quote requests', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.unstubAllEnvs()
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co')
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-service-key')
    vi.stubEnv('ADMIN_EMAILS', '')
    const chain: any = {
      select: mocks.select, eq: mocks.eq, or: mocks.or, order: mocks.order, range: mocks.range,
    }
    for (const fn of [mocks.select, mocks.eq, mocks.or, mocks.order]) fn.mockReturnValue(chain)
    mocks.from.mockReturnValue(chain)
    mocks.service.mockReturnValue({ from: mocks.from })
    mocks.range.mockResolvedValue({ data: [{ id: 'fixture', contact_name: 'Example Customer' }], error: null, count: 21 })
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null })
  })

  it('does not read requests for signed-out visitors', async () => {
    expect((await request()).status).toBe(401)
    expect(mocks.service).not.toHaveBeenCalled()
  })

  it('does not read requests for other signed-in users', async () => {
    signIn('other@example.com')
    expect((await request()).status).toBe(403)
    expect((await request('?access=1')).status).toBe(403)
    expect(mocks.service).not.toHaveBeenCalled()
  })

  it('requires a confirmed owner email', async () => {
    signIn('andrehampton1@outlook.com', false)
    expect((await request()).status).toBe(403)
    expect(mocks.service).not.toHaveBeenCalled()
  })

  it('returns requests to the owner without caching', async () => {
    signIn()
    const response = await request('?site=moheavy&page=1&q=Kansas')
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toContain('no-store')
    expect(mocks.from).toHaveBeenCalledWith('quote_requests')
    expect(mocks.eq).toHaveBeenCalledWith('site_slug', 'moheavy')
    expect(mocks.or).toHaveBeenCalledWith(expect.stringContaining('origin.ilike."%Kansas%"'))
    expect(mocks.range).toHaveBeenCalledWith(20, 39)
    expect((await response.json()).total).toBe(21)
  })

  it('checks dashboard access without reading customer data', async () => {
    signIn()
    const response = await request('?access=1')
    expect(await response.json()).toEqual({ allowed: true })
    expect(mocks.service).not.toHaveBeenCalled()
  })

  it('rejects invalid filters and pagination', async () => {
    signIn()
    for (const query of ['?site=other', '?page=-1', '?page=1.5', '?site=__proto__']) {
      expect((await request(query)).status).toBe(400)
    }
    expect(mocks.service).not.toHaveBeenCalled()
  })

  it('does not fall back to a public client when server access is missing', async () => {
    signIn()
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '')
    expect((await request()).status).toBe(503)
    expect(mocks.service).not.toHaveBeenCalled()
  })

  it('returns a plain error when reading requests fails', async () => {
    signIn()
    mocks.range.mockResolvedValue({ data: null, error: { code: '42501', message: 'private detail' }, count: null })
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const response = await request()
    expect(response.status).toBe(500)
    expect(await response.text()).not.toContain('private detail')
    log.mockRestore()
  })
})
