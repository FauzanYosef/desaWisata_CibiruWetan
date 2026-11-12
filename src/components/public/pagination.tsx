import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Pagination({ page, total, perPage, basePath, params = {} }: { page: number; total: number; perPage: number; basePath: string; params?: Record<string, string | undefined> }) {
  const pages = Math.ceil(total / perPage)
  if (pages <= 1) return null
  const href = (p: number) => {
    const sp = new URLSearchParams()
    for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v)
    if (p > 1) sp.set('page', String(p))
    const qs = sp.toString()
    return qs ? `${basePath}?${qs}` : basePath
  }
  const items = Array.from({ length: pages }, (_, i) => i + 1).filter((p) => p === 1 || p === pages || Math.abs(p - page) <= 1)
  const cls = 'flex size-11 items-center justify-center rounded-full text-sm font-semibold transition-colors'
  return (
    <nav aria-label="Paginasi" className="mt-14 flex items-center justify-center gap-2">
      {page > 1 && <Link href={href(page - 1)} className={cn(cls, 'bg-white hover:bg-forest hover:text-white')} aria-label="Sebelumnya"><ChevronLeft className="size-4" /></Link>}
      {items.map((p, i) => (
        <span key={p} className="flex items-center gap-2">
          {i > 0 && items[i - 1] !== p - 1 && <span className="text-ink-soft">…</span>}
          <Link href={href(p)} aria-current={p === page ? 'page' : undefined} className={cn(cls, p === page ? 'bg-forest text-white' : 'bg-white hover:bg-forest-50')}>{p}</Link>
        </span>
      ))}
      {page < pages && <Link href={href(page + 1)} className={cn(cls, 'bg-white hover:bg-forest hover:text-white')} aria-label="Berikutnya"><ChevronRight className="size-4" /></Link>}
    </nav>
  )
}
