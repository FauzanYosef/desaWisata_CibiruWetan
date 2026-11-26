'use client'
import { useState } from 'react'
import { HandCoins, Pencil, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input, Label, Select, Textarea } from '@/components/ui/input'
import { payDebt, saveDebt } from '@/features/finance/actions'
import { DEBT_KINDS, rp } from '@/features/finance/schema'
import { ProofField, useAct } from './common'
import type { AccountOption } from './payment-dialog'

export interface DebtRow { id: string; kind: 'hutang' | 'piutang'; party: string; description: string | null; amount: number; issued_date: string; due_date: string | null; paid_amount: number; attachment_path: string | null }

export function DebtDialog({ debt, today }: { debt?: DebtRow; today: string }) {
  const { pending, act } = useAct()
  const [open, setOpen] = useState(false)
  const init = () => ({ kind: debt?.kind ?? 'hutang', party: debt?.party ?? '', description: debt?.description ?? '', amount: debt ? String(debt.amount) : '', issued_date: debt?.issued_date ?? today, due_date: debt?.due_date ?? '', attachment_path: '' })
  const [f, setF] = useState(init)
  return (
    <>
      {debt ? <Button size="icon" variant="ghost" aria-label={`Ubah ${debt.party}`} onClick={() => { setF(init()); setOpen(true) }}><Pencil /></Button>
        : <Button onClick={() => { setF(init()); setOpen(true) }}><Plus />Catat hutang / piutang</Button>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle className="font-display text-2xl text-forest">{debt ? 'Ubah catatan' : 'Catat hutang / piutang'}</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-ink-soft">Pencatatan saja; kas baru bergerak saat ada pembayaran.</DialogDescription>
          <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); act(() => saveDebt({ id: debt?.id, ...f, amount: Number(f.amount) }), 'Catatan disimpan', () => setOpen(false)) }}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="db-kind">Jenis</Label><Select id="db-kind" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as 'hutang' | 'piutang' })} disabled={!!debt}>{Object.entries(DEBT_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
                <p className="mt-1 text-xs text-ink-soft">{f.kind === 'hutang' ? 'Desa wisata berutang kepada pihak lain.' : 'Pihak lain berutang kepada desa wisata.'}</p></div>
              <div><Label htmlFor="db-party">Pihak terkait</Label><Input id="db-party" value={f.party} onChange={(e) => setF({ ...f, party: e.target.value })} required minLength={2} maxLength={160} /></div>
              <div><Label htmlFor="db-amt">Nominal</Label><Input id="db-amt" type="number" min={debt ? Math.max(1, debt.paid_amount) : 1} step={1} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} required /></div>
              <div><Label htmlFor="db-date">Tanggal</Label><Input id="db-date" type="date" value={f.issued_date} onChange={(e) => setF({ ...f, issued_date: e.target.value })} required /></div>
              <div><Label htmlFor="db-due">Jatuh tempo</Label><Input id="db-due" type="date" value={f.due_date} onChange={(e) => setF({ ...f, due_date: e.target.value })} /></div>
            </div>
            <div><Label htmlFor="db-desc">Keterangan</Label><Textarea id="db-desc" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={1000} className="min-h-16" /></div>
            <ProofField id="db-file" folder="hutang" value={f.attachment_path} onChange={(v) => setF({ ...f, attachment_path: v })} label={debt?.attachment_path ? 'Ganti lampiran (opsional)' : 'Lampiran (opsional)'} />
            <Button type="submit" size="lg" className="w-full" disabled={pending}>Simpan</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}

export function DebtPayDialog({ debt, accounts, today }: { debt: DebtRow; accounts: AccountOption[]; today: string }) {
  const { pending, act } = useAct()
  const [open, setOpen] = useState(false)
  const remaining = debt.amount - debt.paid_amount
  const [f, setF] = useState({ request_id: '', amount: '', paid_at: today, account_id: accounts[0]?.id ?? '', note: '' })
  return (
    <>
      <Button size="sm" variant="secondary" disabled={!accounts.length} onClick={() => { setF({ request_id: crypto.randomUUID(), amount: String(remaining), paid_at: today, account_id: accounts[0]?.id ?? '', note: '' }); setOpen(true) }}>
        <HandCoins />{debt.kind === 'hutang' ? 'Bayar' : 'Terima'}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle className="font-display text-2xl text-forest">{debt.kind === 'hutang' ? 'Bayar hutang' : 'Terima pelunasan piutang'}</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-ink-soft">{debt.party} · sisa {rp(remaining)}. Tercatat sebagai kas {debt.kind === 'hutang' ? 'keluar' : 'masuk'}.</DialogDescription>
          <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); act(() => payDebt({ ...f, debt_id: debt.id, amount: Number(f.amount) }), 'Pembayaran dicatat', () => setOpen(false)) }}>
            <div className="grid gap-4 sm:grid-cols-3">
              <div><Label htmlFor="dp-amt">Nominal</Label><Input id="dp-amt" type="number" min={1} max={remaining} step={1} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} required /></div>
              <div><Label htmlFor="dp-date">Tanggal</Label><Input id="dp-date" type="date" max={today} value={f.paid_at} onChange={(e) => setF({ ...f, paid_at: e.target.value })} required /></div>
              <div><Label htmlFor="dp-acc">Akun kas</Label><Select id="dp-acc" value={f.account_id} onChange={(e) => setF({ ...f, account_id: e.target.value })}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></div>
            </div>
            <div><Label htmlFor="dp-note">Catatan</Label><Input id="dp-note" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} maxLength={500} /></div>
            <Button type="submit" size="lg" className="w-full" disabled={pending}>Simpan</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
