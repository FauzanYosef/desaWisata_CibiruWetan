'use client'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { FileUp, Paperclip, Plus, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input, Label, Select, Textarea } from '@/components/ui/input'
import { lineAmount, rp } from '@/features/finance/schema'

type Result = { ok: boolean; error?: string }

/** Jalankan aksi server: toast + refresh. Mengembalikan true bila berhasil. */
export function useAct() {
  const router = useRouter()
  const [pending, start] = useTransition()
  const act = (fn: () => Promise<Result>, msg: string, after?: () => void) => start(async () => {
    const r = await fn()
    if (r.ok) { toast.success(msg); after?.(); router.refresh() } else toast.error(r.error)
  })
  return { pending, act }
}


/** Dialog pembatalan yang mewajibkan alasan (tercatat di audit log). */
export function ReasonDialog({ open, onOpenChange, title, description, confirmLabel = 'Batalkan', onConfirm, pending }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: string; confirmLabel?: string; pending?: boolean
  onConfirm: (reason: string) => void
}) {
  const [reason, setReason] = useState('')
  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setReason('') }}>
      <DialogContent>
        <DialogTitle className="font-display text-2xl text-forest">{title}</DialogTitle>
        {description && <DialogDescription className="mt-1 text-sm text-ink-soft">{description}</DialogDescription>}
        <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); onConfirm(reason) }}>
          <div><Label htmlFor="reason">Alasan</Label><Textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} required minLength={3} maxLength={300} placeholder="Contoh: salah input nominal" /></div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Kembali</Button>
            <Button type="submit" variant="destructive" disabled={pending || reason.trim().length < 3}>{confirmLabel}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Unggah bukti (gambar/PDF) ke penyimpanan privat; nilai = path berkas.
 *  endpoint: /api/finance-file (bukti keuangan) atau /api/office-file (dokumen kantor). */
export function ProofField({ id, folder, value, onChange, label = 'Bukti (opsional)', endpoint = '/api/finance-file' }: {
  id: string; folder: string; value: string; onChange: (path: string) => void; label?: string; endpoint?: '/api/finance-file' | '/api/office-file'
}) {
  const [busy, setBusy] = useState(false)
  const [name, setName] = useState('')
  const upload = async (file: File) => {
    if (file.size > 4 * 1024 * 1024) { toast.error('Ukuran berkas maksimal 4 MB.'); return }
    setBusy(true)
    try {
      const fd = new FormData(); fd.set('file', file); fd.set('folder', folder)
      const res = await fetch(endpoint, { method: 'POST', body: fd })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json.error || 'Gagal mengunggah')
      onChange(json.path); setName(file.name)
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Gagal mengunggah') } finally { setBusy(false) }
  }
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      {value ? (
        <div className="flex items-center gap-2 rounded-xl border border-line bg-ivory px-3 py-2 text-sm">
          <Paperclip className="size-4 text-leaf" /><span className="min-w-0 flex-1 truncate">{name || 'Berkas terunggah'}</span>
          <button type="button" onClick={() => { onChange(''); setName('') }} aria-label="Hapus berkas" className="rounded-full p-1 hover:bg-sand"><X className="size-4" /></button>
        </div>
      ) : (
        <label htmlFor={id} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-line bg-white px-3 text-sm text-ink-soft hover:border-leaf">
          <FileUp className="size-4" />{busy ? 'Mengunggah…' : 'Pilih foto atau PDF (maks. 4 MB)'}
          <input id={id} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only" disabled={busy}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = '' }} />
        </label>
      )}
    </div>
  )
}

export interface EditLine { kind?: 'package' | 'product' | 'custom'; ref_id?: string; description: string; qty: string; unit_price: string }
export interface CatalogItem { kind: 'package' | 'product'; id: string; name: string; price: number | null }

/** Editor rincian (invoice / pengeluaran) dengan total otomatis. Katalog opsional: pilih paket/produk dari web. */
export function LinesEditor({ lines, onChange, catalog, idPrefix }: { lines: EditLine[]; onChange: (l: EditLine[]) => void; catalog?: CatalogItem[]; idPrefix: string }) {
  const set = (i: number, patch: Partial<EditLine>) => onChange(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)))
  const pick = (i: number, value: string) => {
    if (!value) { set(i, { kind: 'custom', ref_id: '' }); return }
    const c = catalog?.find((x) => `${x.kind}:${x.id}` === value)
    if (c) set(i, { kind: c.kind, ref_id: c.id, description: c.name, unit_price: c.price != null ? String(c.price) : lines[i].unit_price })
  }
  return (
    <div className="space-y-3">
      {lines.map((l, i) => (
        <fieldset key={i} className="rounded-xl border border-line p-3">
          <legend className="px-1 text-xs font-semibold text-ink-soft">Rincian {i + 1}</legend>
          {catalog && catalog.length > 0 && (
            <div className="mb-2">
              <Label htmlFor={`${idPrefix}-pick-${i}`} className="sr-only">Pilih dari data web</Label>
              <Select id={`${idPrefix}-pick-${i}`} className="h-10" value={l.ref_id ? `${l.kind}:${l.ref_id}` : ''} onChange={(e) => pick(i, e.target.value)}>
                <option value="">Ketik bebas…</option>
                <optgroup label="Paket wisata">{catalog.filter((c) => c.kind === 'package').map((c) => <option key={c.id} value={`package:${c.id}`}>{c.name}</option>)}</optgroup>
                <optgroup label="Produk UMKM">{catalog.filter((c) => c.kind === 'product').map((c) => <option key={c.id} value={`product:${c.id}`}>{c.name}</option>)}</optgroup>
              </Select>
            </div>
          )}
          <div className="grid gap-2 sm:grid-cols-[1fr_90px_140px_auto]">
            <div><Label htmlFor={`${idPrefix}-d-${i}`} className="sr-only">Keterangan</Label><Input id={`${idPrefix}-d-${i}`} value={l.description} onChange={(e) => set(i, { description: e.target.value })} placeholder="Keterangan" required maxLength={200} /></div>
            <div><Label htmlFor={`${idPrefix}-q-${i}`} className="sr-only">Jumlah</Label><Input id={`${idPrefix}-q-${i}`} type="number" inputMode="decimal" min={0.01} step="any" value={l.qty} onChange={(e) => set(i, { qty: e.target.value })} placeholder="Qty" required /></div>
            <div><Label htmlFor={`${idPrefix}-p-${i}`} className="sr-only">Harga satuan</Label><Input id={`${idPrefix}-p-${i}`} type="number" inputMode="numeric" min={0} step={1} value={l.unit_price} onChange={(e) => set(i, { unit_price: e.target.value })} placeholder="Harga satuan" required /></div>
            <div className="flex items-center justify-between gap-2 sm:justify-end">
              <span className="text-sm font-semibold tabular-nums text-forest sm:min-w-28 sm:text-right">{rp(lineAmount(l))}</span>
              <Button type="button" size="icon" variant="ghost" className="text-red-700" aria-label={`Hapus rincian ${i + 1}`} disabled={lines.length === 1} onClick={() => onChange(lines.filter((_, j) => j !== i))}><Trash2 /></Button>
            </div>
          </div>
        </fieldset>
      ))}
      {lines.length < 50 && <Button type="button" size="sm" variant="secondary" onClick={() => onChange([...lines, { kind: 'custom', description: '', qty: '1', unit_price: '' }])}><Plus />Tambah rincian</Button>}
    </div>
  )
}

export const emptyLine = (): EditLine => ({ kind: 'custom', description: '', qty: '1', unit_price: '' })
export const toPayloadLines = (lines: EditLine[]) => lines.map((l) => ({ kind: l.kind ?? 'custom', ref_id: l.ref_id ?? '', description: l.description, qty: Number(l.qty), unit_price: Number(l.unit_price) }))
