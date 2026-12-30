'use client'

import { useCallback, useEffect, useState } from 'react'

export type NoticeTone = 'error' | 'success' | 'info'

export interface InlineNoticeState {
  message: string
  tone: NoticeTone
}

function inferTone(message: string): NoticeTone {
  const lower = message.toLowerCase()
  if (
    lower.includes('error') ||
    lower.includes('failed') ||
    lower.includes('cannot') ||
    lower.includes('unable') ||
    lower.includes('must ') ||
    lower.includes('please enter') ||
    lower.includes('please select') ||
    lower.includes('required') ||
    lower.includes('not found') ||
    lower.includes('invalid')
  ) {
    return 'error'
  }
  if (
    lower.includes('saved') ||
    lower.includes('updated') ||
    lower.includes('created') ||
    lower.includes('deleted') ||
    lower.includes('copied') ||
    lower.includes('success') ||
    lower.includes('sent') ||
    lower.includes('added')
  ) {
    return 'success'
  }
  return 'info'
}

export function useInlineNotice(autoDismissMs = 8000) {
  const [notice, setNotice] = useState<InlineNoticeState | null>(null)

  const clearNotice = useCallback(() => setNotice(null), [])

  const showNotice = useCallback((message: string, tone?: NoticeTone) => {
    const clean = String(message).trim()
    if (!clean) return
    setNotice({ message: clean, tone: tone ?? inferTone(clean) })
  }, [])

  useEffect(() => {
    if (!notice || autoDismissMs <= 0) return
    const timer = setTimeout(() => setNotice(null), autoDismissMs)
    return () => clearTimeout(timer)
  }, [notice, autoDismissMs])

  return { notice, showNotice, clearNotice }
}

export function InlineNotice({
  notice,
  onDismiss,
}: {
  notice: InlineNoticeState | null
  onDismiss: () => void
}) {
  if (!notice) return null

  const styles =
    notice.tone === 'error'
      ? 'border-red-300 bg-red-50 text-red-900'
      : notice.tone === 'success'
        ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
        : 'border-gray-300 bg-white text-gray-900'

  return (
    <div
      role={notice.tone === 'error' ? 'alert' : 'status'}
      aria-live={notice.tone === 'error' ? 'assertive' : 'polite'}
      className="fixed bottom-4 right-4 z-50 w-[min(28rem,calc(100vw-2rem))] rounded-lg border shadow-md"
    >
      <div className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${styles}`}>
        <p className="whitespace-pre-line leading-relaxed">{notice.message}</p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold opacity-75 hover:opacity-100"
        >
          Dismiss
        </button>
      </div>
    </div>
  )
}
