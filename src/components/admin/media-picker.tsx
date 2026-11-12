'use client'
import { useEffect, useState, useTransition } from 'react'
import { Search } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { listMedia, type MediaRow } from '@/features/media/actions'

export function MediaPicker({ open, onOpenChange, onPick }: { open: boolean; onOpenChange: (o: boolean) => void; onPick: (m: MediaRow) => void }) {
  const [result, setResult] = useState<{ page: number; q: string; items: MediaRow[]; total: number } | null>(null)
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const [, start] = useTransition()
  // sedang memuat bila hasil tersimpan belum sesuai dengan halaman/pencarian saat ini
  const stale = !result || result.page !== page || result.q !== q
  const items = stale ? null : result.items
  const total = result?.total ?? 0

  useEffect(() => {
    if (!open) return
    start(async () => {
      try { const r = await listMedia(page, q); setResult({ page, q, items: r.items, total: r.total }) } catch { setResult({ page, q, items: [], total: 0 }) }
    })
  }, [open, page, q])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogTitle className="font-display text-2xl text-forest">Pustaka Media</DialogTitle>
        <DialogDescription className="sr-only">Pilih gambar dari pustaka media</DialogDescription>
        <div className="relative my-4"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft" /><Input className="pl-9" placeholder="Cari nama berkas…" value={q} onChange={(e) => { setPage(1); setQ(e.target.value) }} /></div>
        {items === null ? <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="aspect-square" />)}</div>
          : items.length === 0 ? <p className="py-10 text-center text-ink-soft">Belum ada media.</p>
          : <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">{items.map((m) => (
              <li key={m.id}><button type="button" onClick={() => { onPick(m); onOpenChange(false) }} className="group relative block aspect-square w-full overflow-hidden rounded-xl bg-sand ring-leaf focus-visible:ring-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={m.url} alt={m.alt_text || m.filename} loading="lazy" className="size-full object-cover transition group-hover:scale-105" /></button></li>
            ))}</ul>}
        <div className="mt-5 flex items-center justify-between text-sm text-ink-soft">
          <span>{total} berkas</span>
          <div className="flex gap-2"><Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Sebelumnya</Button><Button size="sm" variant="ghost" disabled={page * 24 >= total} onClick={() => setPage((p) => p + 1)}>Berikutnya</Button></div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
