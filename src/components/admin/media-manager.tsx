'use client'
import { useCallback, useEffect, useRef, useState, useTransition } from 'react'
import { Copy, Loader2, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { deleteMedia, listMedia, updateMediaAlt, type MediaRow } from '@/features/media/actions'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { EmptyState } from '@/components/shared/states'
import { Skeleton } from '@/components/ui/skeleton'
import { uploadImage } from './upload'

export function MediaManager({ canCreate, canUpdate, canDelete }: { canCreate: boolean; canUpdate: boolean; canDelete: boolean }) {
  const [items, setItems] = useState<MediaRow[] | null>(null)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [busy, setBusy] = useState(false)
  const [del, setDel] = useState<MediaRow | null>(null)
  const [, start] = useTransition()
  const input = useRef<HTMLInputElement>(null)

  const load = useCallback(() => start(async () => { try { const r = await listMedia(page); setItems(r.items); setTotal(r.total) } catch { setItems([]) } }), [page])
  useEffect(() => { load() }, [load])

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    let ok = 0
    for (const f of Array.from(files)) { try { await uploadImage(f, 'umum'); ok++ } catch (e) { toast.error(`${f.name}: ${(e as Error).message}`) } }
    setBusy(false)
    if (ok) { toast.success(`${ok} gambar terunggah`); setPage(1); load() }
    if (input.current) input.current.value = ''
  }

  return (
    <div>
      {canCreate && (
        <div className="mb-6">
          <input ref={input} type="file" multiple accept="image/*" hidden onChange={(e) => onFiles(e.target.files)} />
          <Button onClick={() => input.current?.click()} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Upload />}{busy ? 'Mengunggah…' : 'Unggah gambar (bisa banyak)'}</Button>
        </div>
      )}
      {items === null ? <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">{Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="aspect-square" />)}</div>
        : items.length === 0 ? <EmptyState title="Belum ada media" description="Unggah gambar pertama Anda." />
        : <ul className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">{items.map((m) => (
          <li key={m.id} className="overflow-hidden rounded-2xl border border-line bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={m.url} alt={m.alt_text || m.filename} loading="lazy" className="aspect-square w-full bg-sand object-cover" />
            <div className="space-y-2 p-3">
              <p className="truncate text-xs text-ink-soft" title={m.filename}>{m.filename} · {(m.size_bytes / 1024).toFixed(0)} KB</p>
              {canUpdate && <Input defaultValue={m.alt_text ?? ''} placeholder="Teks alternatif (alt)" className="h-9 text-xs" onBlur={async (e) => { if (e.target.value !== (m.alt_text ?? '')) { const r = await updateMediaAlt(m.id, e.target.value); if (r.ok) toast.success('Alt disimpan'); else toast.error(r.error) } }} />}
              <div className="flex gap-1">
                <Button size="sm" variant="secondary" className="flex-1" onClick={() => { navigator.clipboard.writeText(m.url); toast.success('URL disalin') }}><Copy />Salin URL</Button>
                {canDelete && <Button size="icon" variant="ghost" aria-label="Hapus" className="text-red-700" onClick={() => setDel(m)}><Trash2 /></Button>}
              </div>
            </div>
          </li>))}</ul>}
      <div className="mt-6 flex items-center justify-between text-sm text-ink-soft"><span>{total} berkas</span>
        <div className="flex gap-2"><Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Sebelumnya</Button><Button size="sm" variant="secondary" disabled={page * 24 >= total} onClick={() => setPage((p) => p + 1)}>Berikutnya</Button></div></div>
      <ConfirmDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} destructive title="Hapus gambar?" description="Berkas dihapus dari storage. Konten yang masih memakai gambar ini akan menampilkan gambar rusak." confirmLabel="Hapus"
        onConfirm={async () => { const m = del!; setDel(null); const r = await deleteMedia(m.id); if (r.ok) { toast.success('Dihapus'); load() } else toast.error(r.error) }} />
    </div>
  )
}
