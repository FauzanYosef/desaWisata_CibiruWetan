'use client'
import { useState } from 'react'
import { Pencil, Plus, Tags, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input, Label, Select, Textarea } from '@/components/ui/input'
import { disposeAsset, saveAsset, saveAssetCategory } from '@/features/office/actions'
import { ASSET_CONDITIONS } from '@/features/office/schema'
import { ProofField, ReasonDialog, useAct } from '@/components/admin/finance/common'

export interface CategoryOption { id: string; code: string; name: string; is_active: boolean }
export interface AssetRow {
  id: string; number: string; category_id: string; name: string; year: number | null; acquired_date: string | null; acquisition_cost: number
  condition: string; location: string | null; notes: string | null; photo_path: string | null
}

export function AssetDialog({ asset, categories }: { asset?: AssetRow; categories: CategoryOption[] }) {
  const { pending, act } = useAct()
  const [open, setOpen] = useState(false)
  const active = categories.filter((c) => c.is_active)
  const init = () => ({
    category_id: asset?.category_id ?? active[0]?.id ?? '', name: asset?.name ?? '', year: asset?.year ? String(asset.year) : '',
    acquired_date: asset?.acquired_date ?? '', acquisition_cost: asset ? String(asset.acquisition_cost) : '', condition: asset?.condition ?? 'baik',
    location: asset?.location ?? '', notes: asset?.notes ?? '', photo_path: asset?.photo_path ?? '',
  })
  const [f, setF] = useState(init)
  const cat = categories.find((c) => c.id === f.category_id)
  return (
    <>
      {asset ? <Button size="icon" variant="ghost" aria-label={`Ubah ${asset.name}`} onClick={() => { setF(init()); setOpen(true) }}><Pencil /></Button>
        : <Button onClick={() => { setF(init()); setOpen(true) }} disabled={!active.length}><Plus />Tambah aset</Button>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <DialogTitle className="font-display text-2xl text-forest">{asset ? `Ubah aset ${asset.number}` : 'Tambah aset'}</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-ink-soft">{asset ? 'Kategori tidak dapat diubah karena menentukan kode aset.' : `Kode aset dibuat otomatis: ${cat?.code ?? ''} + nomor urut, mis. ${cat?.code ?? 'A'}012.`}</DialogDescription>
          <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); act(() => saveAsset({ id: asset?.id, ...f, acquisition_cost: Number(f.acquisition_cost || 0) }), 'Aset disimpan', () => setOpen(false)) }}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="as-cat">Kategori</Label><Select id="as-cat" value={f.category_id} disabled={!!asset} onChange={(e) => setF({ ...f, category_id: e.target.value })}>{(asset ? categories : active).map((c) => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}</Select></div>
              <div><Label htmlFor="as-name">Nama aset</Label><Input id="as-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required minLength={2} maxLength={160} placeholder="SmartTV 70 inch" /></div>
              <div><Label htmlFor="as-year">Tahun perolehan</Label><Input id="as-year" type="number" min={1900} max={2100} value={f.year} onChange={(e) => setF({ ...f, year: e.target.value })} /></div>
              <div><Label htmlFor="as-cost">Harga perolehan</Label><Input id="as-cost" type="number" min={0} step={1} value={f.acquisition_cost} onChange={(e) => setF({ ...f, acquisition_cost: e.target.value })} placeholder="0" /></div>
              <div><Label htmlFor="as-cond">Kondisi</Label><Select id="as-cond" value={f.condition} onChange={(e) => setF({ ...f, condition: e.target.value })}>{Object.entries(ASSET_CONDITIONS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></div>
              <div><Label htmlFor="as-loc">Lokasi</Label><Input id="as-loc" value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} maxLength={160} placeholder="Balai desa" /></div>
            </div>
            <div><Label htmlFor="as-notes">Keterangan</Label><Textarea id="as-notes" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} maxLength={2000} className="min-h-16" /></div>
            <ProofField id="as-photo" endpoint="/api/office-file" folder="aset" value={f.photo_path} onChange={(v) => setF({ ...f, photo_path: v })} label="Foto aset (opsional)" />
            <Button type="submit" size="lg" className="w-full" disabled={pending || !f.category_id}>Simpan</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}

export function DisposeAssetButton({ id, label }: { id: string; label: string }) {
  const { pending, act } = useAct()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button size="icon" variant="ghost" className="text-red-700" aria-label={`Hapuskan ${label}`} onClick={() => setOpen(true)}><Trash2 /></Button>
      <ReasonDialog open={open} onOpenChange={setOpen} title={`Hapuskan aset ${label}?`} confirmLabel="Hapuskan" pending={pending}
        description="Aset ditandai Dihapuskan (mis. dijual, rusak total, hilang). Data dan riwayatnya tetap tersimpan."
        onConfirm={(r) => act(() => disposeAsset(id, r), 'Aset dihapuskan', () => setOpen(false))} />
    </>
  )
}

/** Kategori aset (Admin Sistem). Kode yang sudah dipakai aset tidak bisa diubah. */
export function CategoryManager({ categories }: { categories: CategoryOption[] }) {
  const { pending, act } = useAct()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState({ code: '', name: '' })
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}><Tags />Kategori</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogTitle className="font-display text-2xl text-forest">Kategori aset</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-ink-soft">Huruf kode menjadi awalan kode aset. Kategori nonaktif tidak bisa dipilih untuk aset baru.</DialogDescription>
          <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
            {categories.map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                <span className="w-10 font-mono font-bold text-forest">{c.code}</span>
                <span className={`flex-1 ${c.is_active ? '' : 'text-ink-soft line-through'}`}>{c.name}</span>
                <Button size="sm" variant="ghost" disabled={pending} onClick={() => act(() => saveAssetCategory({ ...c, is_active: !c.is_active }), c.is_active ? 'Kategori dinonaktifkan' : 'Kategori diaktifkan')}>{c.is_active ? 'Nonaktifkan' : 'Aktifkan'}</Button>
              </li>
            ))}
          </ul>
          <form className="mt-4 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); act(() => saveAssetCategory({ ...draft, is_active: true }), 'Kategori ditambahkan', () => setDraft({ code: '', name: '' })) }}>
            <div className="w-20"><Label htmlFor="ac-code">Kode</Label><Input id="ac-code" value={draft.code} onChange={(e) => setDraft({ ...draft, code: e.target.value.toUpperCase() })} required pattern="[A-Za-z]{1,3}" maxLength={3} /></div>
            <div className="flex-1"><Label htmlFor="ac-name">Nama kategori</Label><Input id="ac-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} required minLength={2} maxLength={60} /></div>
            <Button type="submit" disabled={pending}><Plus />Tambah</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
