'use client'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useRef, useTransition } from 'react'
import { Search } from 'lucide-react'
import { Select } from '@/components/ui/input'

export function ListToolbar({ hasStatus, softDelete }: { hasStatus: boolean; softDelete: boolean }) {
  const router = useRouter(); const pathname = usePathname(); const sp = useSearchParams()
  const [pending, start] = useTransition()
  const t = useRef<ReturnType<typeof setTimeout>>(undefined)
  const set = (patch: Record<string, string | null>) => {
    const n = new URLSearchParams(sp.toString()); n.delete('page')
    for (const [k, v] of Object.entries(patch)) { if (v) n.set(k, v); else n.delete(k) }
    start(() => router.push(`${pathname}${n.size ? `?${n}` : ''}`))
  }
  return (
    <div className={`mb-4 flex flex-wrap items-center gap-3 ${pending ? 'opacity-70' : ''}`}>
      <div className="relative min-w-60 flex-1 sm:max-w-sm">
        <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-soft" />
        <input type="search" aria-label="Cari" placeholder="Cari…" defaultValue={sp.get('q') ?? ''} onChange={(e) => { clearTimeout(t.current); const v = e.target.value; t.current = setTimeout(() => set({ q: v || null }), 400) }}
          className="h-11 w-full rounded-xl border border-line bg-white pl-10 pr-3 text-sm focus-visible:border-leaf focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf/25" />
      </div>
      {hasStatus && !sp.get('trash') && (
        <Select aria-label="Filter status" className="w-44" value={sp.get('status') ?? ''} onChange={(e) => set({ status: e.target.value || null })}>
          <option value="">Semua status</option><option value="draft">Draft</option><option value="review">Review</option><option value="published">Terbit</option><option value="archived">Arsip</option>
        </Select>
      )}
      {softDelete && (
        <div className="flex rounded-full bg-white p-1 ring-1 ring-line" role="group" aria-label="Tampilan">
          {[['', 'Aktif'], ['1', 'Sampah']].map(([v, l]) => <button key={l} type="button" aria-pressed={(sp.get('trash') ?? '') === v} onClick={() => set({ trash: v || null, status: null })} className={`min-h-9 rounded-full px-4 text-sm font-semibold ${(sp.get('trash') ?? '') === v ? 'bg-forest text-white' : 'text-forest'}`}>{l}</button>)}
        </div>
      )}
    </div>
  )
}
