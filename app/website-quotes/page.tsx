'use client'

import { useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { QUOTE_SITES, isQuoteSite, type WebsiteQuote } from '@/lib/website-quote-data'

type State = 'loading' | 'ready' | 'signed-out' | 'forbidden' | 'error'

const button = 'inline-flex min-h-11 items-center justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-900 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black disabled:cursor-not-allowed disabled:opacity-50'
const field = 'min-h-11 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-base text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black'

function received(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago', month: 'short', day: 'numeric', year: 'numeric',
    hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
  }).format(date)
}

function jobDate(value: string) {
  const date = new Date(`${value}T12:00:00Z`)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric',
  }).format(date)
}

function siteName(slug: string) {
  return isQuoteSite(slug) ? QUOTE_SITES[slug] : 'Website'
}

function route(q: WebsiteQuote) {
  return [q.origin || 'Location not provided', q.destination].filter(Boolean).join(' to ')
}

function permit(q: WebsiteQuote) {
  if (q.osow_flag === true) return 'May need an oversize or overweight permit'
  if (q.osow_flag === false) return 'Within standard size and weight limits'
  return 'Dimensions or weight needed for pre-check'
}

function details(q: WebsiteQuote): [string, string][] {
  const entries: [string, string | null][] = [
    ['Job type', q.inquiry_type],
    ['Preferred date', q.target_date ? jobDate(q.target_date) : null],
    ['Length', q.cargo_length_ft != null ? `${q.cargo_length_ft} ft` : null],
    ['Width', q.cargo_width_ft != null ? `${q.cargo_width_ft} ft` : null],
    ['Height', q.cargo_height_ft != null ? `${q.cargo_height_ft} ft` : null],
    ['Weight', q.cargo_weight_lbs != null ? `${Number(q.cargo_weight_lbs).toLocaleString('en-US')} lbs` : null],
    ['Equipment', q.crane_model],
    ['Number of loads', q.load_count != null ? String(q.load_count) : null],
  ]
  return entries.filter((entry): entry is [string, string] => entry[1] !== null && entry[1] !== '')
}

export default function WebsiteQuotesPage() {
  const [site, setSite] = useState('all')
  const [input, setInput] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [refresh, setRefresh] = useState(0)
  const [state, setState] = useState<State>('loading')
  const [quotes, setQuotes] = useState<WebsiteQuote[]>([])
  const [total, setTotal] = useState(0)
  const [pageSize, setPageSize] = useState(20)
  const [copyMessage, setCopyMessage] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      setState('loading')
      setCopyMessage('')
      try {
        const params = new URLSearchParams({ site, page: String(page) })
        if (search) params.set('q', search)
        const response = await fetch(`/api/website-quotes?${params}`, {
          cache: 'no-store', signal: controller.signal,
        })
        if (controller.signal.aborted) return
        if (response.status === 401 || response.status === 403) {
          setQuotes([])
          setState(response.status === 401 ? 'signed-out' : 'forbidden')
          return
        }
        if (!response.ok) throw new Error('Unable to load')
        const data = await response.json()
        if (controller.signal.aborted) return
        setQuotes(data.quotes)
        setTotal(data.total)
        setPageSize(data.pageSize)
        setState('ready')
      } catch {
        if (!controller.signal.aborted) {
          setQuotes([])
          setState('error')
        }
      }
    }
    void load()
    return () => controller.abort()
  }, [site, search, page, refresh])

  function submit(event: FormEvent) {
    event.preventDefault()
    setPage(0)
    setSearch(input.trim())
  }

  async function copy(q: WebsiteQuote) {
    const lines = [
      `Website: ${siteName(q.site_slug)}`,
      `Received: ${received(q.created_at)}`,
      `Route: ${route(q)}`,
      `Contact: ${q.contact_name}`,
      q.contact_phone ? `Phone: ${q.contact_phone}` : '',
      q.contact_email ? `Email: ${q.contact_email}` : '',
      ...details(q).map(([label, value]) => `${label}: ${value}`),
      `Pre-check: ${permit(q)}`,
      ...(Array.isArray(q.osow_reasons) ? q.osow_reasons : []),
      q.notes ? `Notes: ${q.notes}` : '',
    ].filter(Boolean)
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      setCopyMessage(`Copied the quote request from ${q.contact_name}.`)
    } catch {
      setCopyMessage("Couldn't copy this request. Select the details and copy them instead.")
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link href="/dashboard" className="font-semibold focus-visible:outline-2 focus-visible:outline-offset-4">MoHeavy AI</Link>
          <Link href="/dashboard" className={button}>Back to dashboard</Link>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">Website quote requests</h1>
            <p className="mt-2 text-base text-gray-600">Requests from all three of your websites, newest first.</p>
          </div>
          {state !== 'signed-out' && state !== 'forbidden' && (
            <button type="button" className={button} disabled={state === 'loading'} onClick={() => setRefresh(n => n + 1)}>Refresh</button>
          )}
        </div>

        {state === 'signed-out' ? (
          <section className="rounded-lg border border-gray-200 bg-white p-6">
            <h2 className="text-lg font-semibold">Sign in to see your quote requests</h2>
            <p className="mt-2 text-gray-600">Only the website owner can view customer requests.</p>
            <Link className={`${button} mt-4`} href="/login?redirect=%2Fwebsite-quotes">Sign in</Link>
          </section>
        ) : state === 'forbidden' ? (
          <section className="rounded-lg border border-gray-200 bg-white p-6">
            <h2 className="text-lg font-semibold">This page is private</h2>
            <p className="mt-2 text-gray-600">Your account doesn't have access to these website quote requests.</p>
          </section>
        ) : (
          <>
            <form onSubmit={submit} className="mb-6 grid gap-4 rounded-lg border border-gray-200 bg-white p-4 sm:grid-cols-[1fr_1.4fr_auto] sm:items-end">
              <div>
                <label htmlFor="quote-site" className="mb-1 block text-sm font-medium">Website</label>
                <select id="quote-site" className={field} value={site} onChange={e => { setSite(e.target.value); setPage(0) }}>
                  <option value="all">All websites</option>
                  {Object.entries(QUOTE_SITES).map(([slug, name]) => <option key={slug} value={slug}>{name}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="quote-search" className="mb-1 block text-sm font-medium">Search requests</label>
                <input id="quote-search" type="search" maxLength={100} className={field} value={input}
                  onChange={e => setInput(e.target.value)} placeholder="Customer, location, or job type" />
              </div>
              <div className="flex gap-2">
                <button type="submit" className="min-h-11 flex-1 rounded-md bg-black px-4 py-2 text-sm font-medium text-white hover:bg-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black">Search</button>
                {(search || site !== 'all') && (
                  <button type="button" className={button} onClick={() => { setInput(''); setSearch(''); setSite('all'); setPage(0) }}>Clear</button>
                )}
              </div>
            </form>

            <p role="status" aria-live="polite" className={copyMessage ? 'mb-4 rounded-lg border border-gray-200 bg-white p-4 text-sm' : 'sr-only'}>{copyMessage}</p>

            {state === 'loading' && <p role="status" className="rounded-lg border border-gray-200 bg-white p-6 text-gray-600">Loading quote requests...</p>}
            {state === 'error' && (
              <div role="alert" className="rounded-lg border border-red-200 bg-white p-6">
                <p className="font-medium text-red-800">Couldn't load quote requests.</p>
                <p className="mt-1 text-sm text-gray-600">Check your connection and try again.</p>
                <button type="button" className={`${button} mt-4`} onClick={() => setRefresh(n => n + 1)}>Try again</button>
              </div>
            )}
            {state === 'ready' && quotes.length === 0 && (
              <section className="rounded-lg border border-gray-200 bg-white px-4 py-12 text-center">
                <h2 className="text-lg font-semibold">{search || site !== 'all' || page > 0 ? 'No matching quote requests' : 'No quote requests yet'}</h2>
                <p className="mt-2 text-gray-600">{search || site !== 'all' || page > 0 ? 'Try another website or clear your search.' : 'When a customer sends a request through one of your websites, it will appear here.'}</p>
              </section>
            )}
            {state === 'ready' && quotes.length > 0 && (
              <section aria-label="Quote requests">
                <p className="mb-3 text-sm text-gray-600">
                  {total <= pageSize ? `${total} ${total === 1 ? 'request' : 'requests'}` : `Showing ${page * pageSize + 1} to ${page * pageSize + quotes.length} of ${total} requests`}
                </p>
                <ul className="divide-y divide-gray-200 overflow-hidden rounded-lg border border-gray-200 bg-white">
                  {quotes.map(q => {
                    const phone = (q.contact_phone || '').replace(/[^\d+]/g, '')
                    const email = q.contact_email || ''
                    const validEmail = /^[^\s@<>?,;]+@[^\s@<>?,;]+\.[^\s@<>?,;]+$/.test(email)
                    return (
                      <li key={q.id} className="p-4 sm:p-6 [overflow-wrap:anywhere]">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <p className="text-sm font-medium text-gray-600">{siteName(q.site_slug)}</p>
                          <time dateTime={q.created_at} className="text-sm text-gray-600">{received(q.created_at)}</time>
                        </div>
                        <h2 className="mt-2 text-xl font-semibold tracking-tight">{route(q)}</h2>
                        <p className="mt-2 text-base">
                          <span className="font-medium">{q.contact_name}</span>
                          {q.contact_phone && <span className="text-gray-600"> · {q.contact_phone}</span>}
                          {q.contact_email && <span className="text-gray-600"> · {q.contact_email}</span>}
                        </p>
                        {details(q).length > 0 && (
                          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
                            {details(q).map(([label, value]) => (
                              <div key={label}>
                                <dt className="text-sm text-gray-600">{label}</dt>
                                <dd className="mt-1 text-sm font-medium">{value}</dd>
                              </div>
                            ))}
                          </dl>
                        )}
                        <div className="mt-4 text-sm">
                          <p className={q.osow_flag === true ? 'font-medium text-amber-800' : 'text-gray-700'}>{permit(q)}</p>
                          {Array.isArray(q.osow_reasons) && q.osow_reasons.length > 0 && (
                            <ul className="mt-1 list-disc pl-6 text-gray-600">
                              {q.osow_reasons.map((reason, i) => <li key={i}>{String(reason)}</li>)}
                            </ul>
                          )}
                        </div>
                        {q.notes && <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-gray-700"><span className="font-medium text-gray-900">Customer notes: </span>{q.notes}</p>}
                        <div className="mt-4 flex flex-wrap gap-2">
                          {phone && <a className={button} href={`tel:${phone}`} aria-label={`Call ${q.contact_name}`}>Call customer</a>}
                          {validEmail && <a className={button} href={`mailto:${encodeURIComponent(email).replace('%40', '@')}?subject=${encodeURIComponent('Your quote request')}`} aria-label={`Email ${q.contact_name}`}>Email customer</a>}
                          <button type="button" className={button} onClick={() => void copy(q)} aria-label={`Copy quote request from ${q.contact_name}`}>Copy details</button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
                <p className="mt-3 text-sm text-gray-600">The size and weight check is an initial screening. Confirm permit requirements for the actual route before quoting.</p>
              </section>
            )}
            {state === 'ready' && (page > 0 || total > pageSize) && (
              <nav aria-label="Quote request pages" className="mt-6 flex items-center justify-between gap-4">
                <button type="button" className={button} disabled={page === 0} onClick={() => setPage(n => Math.max(0, n - 1))}>Newer requests</button>
                <span className="text-sm text-gray-600">Page {page + 1}</span>
                <button type="button" className={button} disabled={(page + 1) * pageSize >= total} onClick={() => setPage(n => n + 1)}>Older requests</button>
              </nav>
            )}
          </>
        )}
      </main>
    </div>
  )
}
