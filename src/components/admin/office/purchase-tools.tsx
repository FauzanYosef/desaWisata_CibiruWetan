'use client'
import { useState } from 'react'
import { Ban, Check, HandCoins, PackageCheck, Pencil, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input, Label, Select, Textarea } from '@/components/ui/input'
import { cancelPurchase, decidePurchase, payPurchase, receivePurchase, savePurchase } from '@/features/office/actions'
import { PURCHASE_METHODS } from '@/features/office/schema'
import { rp } from '@/features/finance/schema'
import { ProofField, ReasonDialog, useAct } from '@/components/admin/finance/common'
import type { AccountOption } from '@/components/admin/finance/payment-dialog'
import type { CategoryOption } from './asset-tools'

export interface PurchaseRow {
  id: string; number: string; category_id: string | null; item_name: string; qty: number; est_price: number; method: string
  description: string | null; reason: string; reference: string | null; photo_path: string | null
}

export function PurchaseDialog({ purchase, categories }: { purchase?: PurchaseRow; categories: CategoryOption[] }) {
  const { pending, act } = useAct()
  const [open, setOpen] = useState(false)
  const init = () => ({
    category_id: purchase?.category_id ?? '', item_name: purchase?.item_name ?? '', qty: String(purchase?.qty ?? 1), est_price: purchase ? String(purchase.est_price) : '',
    method: purchase?.method ?? 'offline', description: purchase?.description ?? '', reason: purchase?.reason ?? '', reference: purchase?.reference ?? '', photo_path: purchase?.photo_path ?? '',
  })
  const [f, setF] = useState(init)
  return (
    <>
      {purchase ? <Button variant="secondary" onClick={() => { setF(init()); setOpen(true) }}><Pencil />Ubah</Button>
        : <Button onClick={() => { setF(init()); setOpen(true) }}><Plus />Ajukan pembelian</Button>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <DialogTitle className="font-display text-2xl text-forest">{purchase ? `Ubah ${purchase.number}` : 'Ajukan pembelian barang'}</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-ink-soft">Pengajuan diteruskan ke Pimpinan untuk disetujui, lalu ke Bendahara untuk dibayar.</DialogDescription>
          <form className="mt-4 space-y-4" onSubmit={(e) => {
            e.preventDefault()
            act(() => savePurchase({ id: purchase?.id, ...f, qty: Number(f.qty), est_price: Number(f.est_price) }), purchase ? 'Pengajuan diperbarui' : 'Pengajuan dikirim ke Pimpinan',
              () => setOpen(false))
          }}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><Label htmlFor="pr-item">Nama barang</Label><Input id="pr-item" value={f.item_name} onChange={(e) => setF({ ...f, item_name: e.target.value })} required minLength={2} maxLength={160} placeholder="Sound portable" /></div>
              <div><Label htmlFor="pr-cat">Kategori</Label><Select id="pr-cat" value={f.category_id} onChange={(e) => setF({ ...f, category_id: e.target.value })}>
                <option value="">— Bukan aset / habis pakai —</option>{categories.filter((c) => c.is_active).map((c) => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}</Select></div>
              <div><Label htmlFor="pr-method">Metode pembelian</Label><Select id="pr-method" value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}>{Object.entries(PURCHASE_METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
              <div><Label htmlFor="pr-qty">Jumlah</Label><Input id="pr-qty" type="number" min={1} max={10000} value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} required /></div>
              <div><Label htmlFor="pr-price">Harga perkiraan (total)</Label><Input id="pr-price" type="number" min={1} step={1} value={f.est_price} onChange={(e) => setF({ ...f, est_price: e.target.value })} required /></div>
            </div>
            <div><Label htmlFor="pr-reason">Alasan pengajuan</Label><Textarea id="pr-reason" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} required minLength={3} maxLength={2000} className="min-h-16" placeholder="Untuk kebutuhan kegiatan …" /></div>
            <div><Label htmlFor="pr-desc">Deskripsi / spesifikasi</Label><Textarea id="pr-desc" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={2000} className="min-h-16" /></div>
            <div><Label htmlFor="pr-ref">Referensi (tautan toko / catatan)</Label><Input id="pr-ref" value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} maxLength={500} placeholder="https://…" /></div>
            <ProofField id="pr-photo" endpoint="/api/office-file" folder="pembelian" value={f.photo_path} onChange={(v) => setF({ ...f, photo_path: v })} label="Foto / referensi barang (opsional)" />
            <Button type="submit" size="lg" className="w-full" disabled={pending}>{purchase ? 'Simpan' : 'Kirim pengajuan'}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}

/** Keputusan Pimpinan: setujui atau tolak (alasan wajib saat menolak). */
export function DecidePurchase({ id }: { id: string }) {
  const { pending, act } = useAct()
  const [mode, setMode] = useState<'approve' | 'reject' | null>(null)
  const [note, setNote] = useState('')
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => { setNote(''); setMode('approve') }}><Check />Setujui</Button>
        <Button variant="destructive" onClick={() => { setNote(''); setMode('reject') }}><X />Tolak</Button>
      </div>
      <Dialog open={mode !== null} onOpenChange={(o) => !o && setMode(null)}>
        <DialogContent>
          <DialogTitle className="font-display text-2xl text-forest">{mode === 'approve' ? 'Setujui pengajuan?' : 'Tolak pengajuan?'}</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-ink-soft">{mode === 'approve' ? 'Pengajuan diteruskan ke Bendahara untuk dibayar.' : 'Alur berhenti; tidak ada transaksi kas.'}</DialogDescription>
          <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); act(() => decidePurchase({ id, approve: mode === 'approve', note }), mode === 'approve' ? 'Pengajuan disetujui' : 'Pengajuan ditolak', () => setMode(null)) }}>
            <div><Label htmlFor="dc-note">{mode === 'approve' ? 'Catatan (opsional)' : 'Alasan penolakan'}</Label>
              <Textarea id="dc-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} required={mode === 'reject'} minLength={mode === 'reject' ? 3 : undefined} className="min-h-16" /></div>
            <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setMode(null)}>Kembali</Button>
              <Button type="submit" variant={mode === 'reject' ? 'destructive' : 'default'} disabled={pending}>{mode === 'approve' ? 'Setujui' : 'Tolak'}</Button></div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}

/** Bendahara membayar pengajuan yang disetujui → pengeluaran "Pembelian barang" + kas keluar. */
export function PayPurchaseDialog({ id, estimate, accounts, today }: { id: string; estimate: number; accounts: AccountOption[]; today: string }) {
  const { pending, act } = useAct()
  const [open, setOpen] = useState(false)
  const blank = () => ({ request_id: crypto.randomUUID(), amount: String(estimate), paid_at: today, account_id: accounts[0]?.id ?? '', proof_path: '' })
  const [f, setF] = useState(blank)
  return (
    <>
      <Button disabled={!accounts.length} onClick={() => { setF(blank()); setOpen(true) }}><HandCoins />Catat pembayaran</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle className="font-display text-2xl text-forest">Bayar pembelian</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-ink-soft">Perkiraan {rp(estimate)}. Tercatat sebagai pengeluaran “Pembelian barang” dan kas keluar.</DialogDescription>
          <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); act(() => payPurchase({ ...f, id, amount: Number(f.amount) }), 'Pembayaran dicatat', () => setOpen(false)) }}>
            <div className="grid gap-4 sm:grid-cols-3">
              <div><Label htmlFor="pp-amt">Nominal dibayar</Label><Input id="pp-amt" type="number" min={1} step={1} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} required /></div>
              <div><Label htmlFor="pp-date">Tanggal</Label><Input id="pp-date" type="date" max={today} value={f.paid_at} onChange={(e) => setF({ ...f, paid_at: e.target.value })} required /></div>
              <div><Label htmlFor="pp-acc">Akun kas</Label><Select id="pp-acc" value={f.account_id} onChange={(e) => setF({ ...f, account_id: e.target.value })}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></div>
            </div>
            <ProofField id="pp-proof" folder="pengeluaran" value={f.proof_path} onChange={(v) => setF({ ...f, proof_path: v })} label="Nota / bukti bayar (opsional)" />
            <Button type="submit" size="lg" className="w-full" disabled={pending}>Simpan pembayaran</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}

export function ReceivePurchaseDialog({ id, itemName, categoryId, categories, today }: { id: string; itemName: string; categoryId: string | null; categories: CategoryOption[]; today: string }) {
  const { pending, act } = useAct()
  const [open, setOpen] = useState(false)
  const blank = () => ({ received_at: today, note: '', register: !!categoryId, category_id: categoryId ?? '', asset_name: itemName, location: '' })
  const [f, setF] = useState(blank)
  return (
    <>
      <Button onClick={() => { setF(blank()); setOpen(true) }}><PackageCheck />Barang diterima</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle className="font-display text-2xl text-forest">Konfirmasi barang diterima</DialogTitle>
          <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); act(() => receivePurchase({ id, ...f }), f.register ? 'Barang diterima dan dicatat sebagai aset' : 'Barang diterima', () => setOpen(false)) }}>
            <div><Label htmlFor="rc-date">Tanggal diterima</Label><Input id="rc-date" type="date" max={today} value={f.received_at} onChange={(e) => setF({ ...f, received_at: e.target.value })} required /></div>
            <div><Label htmlFor="rc-note">Catatan</Label><Textarea id="rc-note" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} maxLength={1000} className="min-h-16" placeholder="Kondisi barang, kelengkapan…" /></div>
            <label className="flex items-start gap-2 rounded-xl border border-line p-3 text-sm">
              <input type="checkbox" className="mt-0.5 size-4 accent-forest" checked={f.register} onChange={(e) => setF({ ...f, register: e.target.checked })} />
              <span><span className="font-semibold text-forest">Catat sebagai aset</span><span className="block text-ink-soft">Kode aset dibuat otomatis; harga perolehan = nominal yang dibayar.</span></span>
            </label>
            {f.register && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div><Label htmlFor="rc-cat">Kategori aset</Label><Select id="rc-cat" value={f.category_id} onChange={(e) => setF({ ...f, category_id: e.target.value })} required>
                  <option value="">Pilih…</option>{categories.filter((c) => c.is_active).map((c) => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}</Select></div>
                <div><Label htmlFor="rc-loc">Lokasi</Label><Input id="rc-loc" value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} maxLength={160} /></div>
                <div className="sm:col-span-2"><Label htmlFor="rc-name">Nama aset</Label><Input id="rc-name" value={f.asset_name} onChange={(e) => setF({ ...f, asset_name: e.target.value })} maxLength={160} /></div>
              </div>
            )}
            <Button type="submit" size="lg" className="w-full" disabled={pending}>Simpan</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}

export function CancelPurchaseButton({ id }: { id: string }) {
  const { pending, act } = useAct()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="ghost" className="text-red-700" onClick={() => setOpen(true)}><Ban />Batalkan</Button>
      <ReasonDialog open={open} onOpenChange={setOpen} title="Batalkan pengajuan?" description="Pengajuan ditandai Dibatalkan dan tidak diproses lagi." pending={pending}
        onConfirm={(r) => act(() => cancelPurchase(id, r), 'Pengajuan dibatalkan', () => setOpen(false))} />
    </>
  )
}
