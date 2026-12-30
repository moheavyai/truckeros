import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Website quote requests | MoHeavy AI',
  robots: { index: false, follow: false },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
