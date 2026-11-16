'use client'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useRef, useTransition } from 'react'
import { Search } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Pencarian + filter kategori berbasis query string (dapat dibagikan & ramah SEO). */
export function FilterBar({ categories, placeholder = 'Cari…', showSearch = true }: { categories?: { name: string; slug: string }[]; placeholder?: string; showSearch?: boolean }) {
  const router = useRouter()
  const pathname = usePathname()
  const sp = useSearchParams()
  const [pending, start] = useTransition()
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const current = sp.get('kategori') ?? ''

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(sp.toString())
    next.delete('page')
    for (const [k, v] of Object.entries(patch)) { if (v) next.set(k, v); else next.delete(k) }
    start(() => router.push(`${pathname}${next.size ? `?${next}` : ''}`, { scroll: false }))
  }

  return (
    <div className={cn('mb-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between', pending && 'opacity-70')}>
      {categories && categories.length > 0 && (
        <div role="group" aria-label="Filter kategori" className="flex flex-wrap gap-2">
          {[{ name: 'Semua', slug: '' }, ...categories].map((c) => (
            <button key={c.slug} type="button" onClick={() => update({ kategori: c.slug || null })} aria-pressed={current === c.slug}
              className={cn('min-h-10 rounded-full px-4 text-sm font-semibold transition-colors', current === c.slug ? 'bg-forest text-white' : 'bg-white text-forest hover:bg-forest-50')}>{c.name}</button>
          ))}
        </div>
      )}
      {showSearch && (
        <form role="search" onSubmit={(e) => { e.preventDefault(); update({ q: (new FormData(e.currentTarget).get('q') as string) || null }) }} className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink-soft" />
          <input name="q" type="search" defaultValue={sp.get('q') ?? ''} placeholder={placeholder} aria-label={placeholder}
            onChange={(e) => { clearTimeout(timer.current); const v = e.target.value; timer.current = setTimeout(() => update({ q: v || null }), 450) }}
            className="h-11 w-full rounded-full border border-line bg-white pl-10 pr-4 text-sm focus-visible:border-leaf focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf/25" />
        </form>
      )}
    </div>
  )
}
