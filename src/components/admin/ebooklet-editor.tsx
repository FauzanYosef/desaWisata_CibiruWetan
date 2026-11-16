'use client'
import { useState, useTransition } from 'react'
import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input, Label, Textarea } from '@/components/ui/input'
import { saveEbooklet } from '@/features/ebooklet/actions'
import type { Ebooklet } from '@/features/ebooklet/schema'
import { ImageField } from './image-field'

export function EbookletEditor({ initial, canEdit }: { initial: Ebooklet | null; canEdit: boolean }) {
  const [title, setTitle] = useState(initial?.title ?? 'E-Booklet Desa Wisata Edukasi Cibiru Wetan')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [download, setDownload] = useState(initial?.download_url ?? '')
  const [pages, setPages] = useState<(string | null)[]>(initial?.pages ?? [])
  const [pending, start] = useTransition()

  const swap = (k: number, d: -1 | 1) => setPages((all) => { const n = [...all]; [n[k], n[k + d]] = [n[k + d], n[k]]; return n })
  const save = () => start(async () => {
    const r = await saveEbooklet({ title, description, download_url: download, pages: pages.filter((p): p is string => !!p) })
    if (r.ok) toast.success('E-Booklet disimpan'); else toast.error(r.error ?? 'Gagal menyimpan')
  })

  return (
    <form onSubmit={(e) => { e.preventDefault(); save() }} className="space-y-8">
      <fieldset disabled={!canEdit} className="grid gap-5 rounded-2xl border border-line bg-white p-6 sm:grid-cols-2">
        <div><Label htmlFor="eb-title">Judul</Label><Input id="eb-title" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} /></div>
        <div><Label htmlFor="eb-dl">Tautan unduh PDF (opsional)</Label><Input id="eb-dl" value={download} placeholder="https://drive.google.com/…" onChange={(e) => setDownload(e.target.value)} /></div>
        <div className="sm:col-span-2"><Label htmlFor="eb-desc">Deskripsi singkat</Label><Textarea id="eb-desc" rows={2} maxLength={400} value={description} onChange={(e) => setDescription(e.target.value)} /></div>
      </fieldset>

      <fieldset disabled={!canEdit} className="rounded-2xl border border-line bg-white p-6">
        <legend className="px-1 font-semibold">Halaman ({pages.filter(Boolean).length})</legend>
        <p className="mb-4 text-sm text-ink-soft">Unggah satu gambar per halaman (JPG/PNG/WebP, orientasi potret). Halaman 1 adalah sampul.</p>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {pages.map((p, k) => (
            <li key={k} className="rounded-xl bg-ivory p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-semibold">Halaman {k + 1}</span>
                <span className="flex">
                  <Button type="button" size="icon" variant="ghost" disabled={k === 0} onClick={() => swap(k, -1)} aria-label={`Majukan halaman ${k + 1}`}><ArrowUp /></Button>
                  <Button type="button" size="icon" variant="ghost" disabled={k === pages.length - 1} onClick={() => swap(k, 1)} aria-label={`Mundurkan halaman ${k + 1}`}><ArrowDown /></Button>
                  <Button type="button" size="icon" variant="ghost" onClick={() => setPages((all) => all.filter((_, j) => j !== k))} aria-label={`Hapus halaman ${k + 1}`}><Trash2 /></Button>
                </span>
              </div>
              <ImageField value={p} onChange={(v) => setPages((all) => all.map((x, j) => (j === k ? v : x)))} folder="ebooklet" compact />
            </li>
          ))}
        </ol>
        {canEdit && <Button type="button" variant="secondary" size="sm" className="mt-4" onClick={() => setPages((all) => [...all, null])}><Plus />Tambah halaman</Button>}
      </fieldset>

      {canEdit && <Button type="submit" size="lg" disabled={pending}><Save />{pending ? 'Menyimpan…' : 'Simpan E-Booklet'}</Button>}
    </form>
  )
}
