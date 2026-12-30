'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

export default function WebsiteQuotesLink({ userId }: { userId?: string }) {
  const [allowedUser, setAllowedUser] = useState<string | null>(null)

  useEffect(() => {
    if (!userId) return
    const controller = new AbortController()
    fetch('/api/website-quotes?access=1', { cache: 'no-store', signal: controller.signal })
      .then(response => {
        if (!controller.signal.aborted) setAllowedUser(response.ok ? userId : null)
      })
      .catch(() => {
        if (!controller.signal.aborted) setAllowedUser(null)
      })
    return () => controller.abort()
  }, [userId])

  if (!userId || allowedUser !== userId) return null
  return (
    <Link href="/website-quotes" className="mb-6 inline-flex min-h-11 items-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-900 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black">
      Website quote requests
    </Link>
  )
}
