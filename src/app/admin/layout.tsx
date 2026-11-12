import type { Metadata } from 'next'

// Seluruh area admin bergantung pada sesi pengguna → tidak boleh di-prerender/di-cache secara statis.
export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: { default: 'Dashboard', template: '%s | Dashboard Cibiru Wetan' }, robots: { index: false, follow: false } }
export default function AdminRoot({ children }: { children: React.ReactNode }) { return children }
