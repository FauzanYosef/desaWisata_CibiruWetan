'use client'
import { useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, Pencil, Plus, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input, Label, Select } from '@/components/ui/input'
import { addCashTransaction, reverseCashTransaction, saveCashAccount } from '@/features/finance/actions'
import { ACCOUNT_KINDS, CASH_IN_CATEGORIES, CASH_OUT_CATEGORIES } from '@/features/finance/schema'
import { ReasonDialog, useAct } from './common'
import type { AccountOption } from './payment-dialog'

/** Kas masuk/keluar di luar invoice & pengeluaran (mis. donasi, iuran, operasional kecil). */
export function CashEntryDialog({ accounts, today }: { accounts: AccountOption[]; today: string }) {
  const { pending, act } = useAct()
  const [open, setOpen] = useState(false)
  const [req, setReq] = useState('')
  const [dir, setDir] = useState<'in' | 'out'>('in')
  const [f, setF] = useState({ account_id: accounts[0]?.id ?? '', tx_date: today, amount: '', category: CASH_IN_CATEGORIES[1], description: '' })
  const start = (d: 'in' | 'out') => {
    setDir(d); setReq(crypto.randomUUID())
    setF({ account_id: accounts[0]?.id ?? '', tx_date: today, amount: '', category: d === 'in' ? CASH_IN_CATEGORIES[1] : CASH_OUT_CATEGORIES[1], description: '' }); setOpen(true)
  }
  return (
    <>
      <Button onClick={() => start('in')} disabled={!accounts.length}><ArrowDownLeft />Kas masuk</Button>
      <Button variant="secondary" onClick={() => start('out')} disabled={!accounts.length}><ArrowUpRight />Kas keluar</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle className="font-display text-2xl text-forest">{dir === 'in' ? 'Catat kas masuk' : 'Catat kas keluar'}</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-ink-soft">Pembayaran invoice dan pengeluaran kegiatan tercatat otomatis; gunakan ini untuk transaksi lain.</DialogDescription>
          <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); act(() => addCashTransaction({ request_id: req, direction: dir, ...f, amount: Number(f.amount) }), 'Transaksi dicatat', () => setOpen(false)) }}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="ct-amt">Nominal</Label><Input id="ct-amt" type="number" min={1} step={1} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} required /></div>
              <div><Label htmlFor="ct-date">Tanggal</Label><Input id="ct-date" type="date" max={today} value={f.tx_date} onChange={(e) => setF({ ...f, tx_date: e.target.value })} required /></div>
              <div><Label htmlFor="ct-acc">Akun kas</Label><Select id="ct-acc" value={f.account_id} onChange={(e) => setF({ ...f, account_id: e.target.value })}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></div>
              <div><Label htmlFor="ct-cat">Kategori</Label><Select id="ct-cat" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{(dir === 'in' ? CASH_IN_CATEGORIES : CASH_OUT_CATEGORIES).map((c) => <option key={c}>{c}</option>)}</Select></div>
            </div>
            <div><Label htmlFor="ct-desc">Keterangan</Label><Input id="ct-desc" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} required minLength={2} maxLength={300} /></div>
            <Button type="submit" size="lg" className="w-full" disabled={pending}>{pending ? 'Menyimpan…' : 'Simpan'}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}

export function ReverseButton({ id, label }: { id: string; label: string }) {
  const { pending, act } = useAct()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button size="sm" variant="ghost" className="text-red-700" onClick={() => setOpen(true)} aria-label={`Batalkan transaksi ${label}`}><Undo2 />Batalkan</Button>
      <ReasonDialog open={open} onOpenChange={setOpen} title="Batalkan transaksi kas?" pending={pending} confirmLabel="Buat pembalik"
        description="Transaksi tidak dihapus; sistem menambah transaksi pembalik dengan nominal yang sama sehingga saldo kembali."
        onConfirm={(r) => act(() => reverseCashTransaction(id, r), 'Transaksi dibatalkan', () => setOpen(false))} />
    </>
  )
}

export interface AccountRow { id: string; name: string; kind: string; opening_balance: number; opening_date: string; is_active: boolean }

export function AccountDialog({ account, today }: { account?: AccountRow; today: string }) {
  const { pending, act } = useAct()
  const [open, setOpen] = useState(false)
  const init = () => ({ name: account?.name ?? '', kind: account?.kind ?? 'bank', opening_balance: String(account?.opening_balance ?? 0), opening_date: account?.opening_date ?? today, is_active: account?.is_active ?? true })
  const [f, setF] = useState(init)
  return (
    <>
      {account ? <Button size="icon" variant="ghost" aria-label={`Ubah akun ${account.name}`} onClick={() => { setF(init()); setOpen(true) }}><Pencil /></Button>
        : <Button size="sm" variant="secondary" onClick={() => { setF(init()); setOpen(true) }}><Plus />Akun kas</Button>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle className="font-display text-2xl text-forest">{account ? 'Ubah akun kas' : 'Tambah akun kas'}</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-ink-soft">Saldo awal adalah saldo saat mulai memakai sistem. Saldo berjalan selalu dihitung dari buku kas.</DialogDescription>
          <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); act(() => saveCashAccount({ id: account?.id, ...f, opening_balance: Number(f.opening_balance) }), 'Akun disimpan', () => setOpen(false)) }}>
            <div><Label htmlFor="ac-name">Nama akun</Label><Input id="ac-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required minLength={2} maxLength={80} placeholder="Contoh: Rekening BJB" /></div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div><Label htmlFor="ac-kind">Jenis</Label><Select id="ac-kind" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>{Object.entries(ACCOUNT_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
              <div><Label htmlFor="ac-open">Saldo awal</Label><Input id="ac-open" type="number" step={1} value={f.opening_balance} onChange={(e) => setF({ ...f, opening_balance: e.target.value })} required /></div>
              <div><Label htmlFor="ac-date">Per tanggal</Label><Input id="ac-date" type="date" value={f.opening_date} onChange={(e) => setF({ ...f, opening_date: e.target.value })} required /></div>
            </div>
            {account && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_active} onChange={(e) => setF({ ...f, is_active: e.target.checked })} className="size-4 accent-[#174C3C]" />Akun aktif (bisa dipilih saat mencatat transaksi)</label>}
            <Button type="submit" size="lg" className="w-full" disabled={pending}>Simpan</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
