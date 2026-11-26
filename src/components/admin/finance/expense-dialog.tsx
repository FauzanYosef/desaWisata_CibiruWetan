'use client'
import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input, Label, Select } from '@/components/ui/input'
import { createExpense } from '@/features/finance/actions'
import { CASH_OUT_CATEGORIES, invoiceTotals, rp } from '@/features/finance/schema'
import { LinesEditor, ProofField, emptyLine, toPayloadLines, useAct, type EditLine } from './common'
import type { AccountOption } from './payment-dialog'

/** Pengeluaran dengan rincian (qty × harga). Bila terkait invoice → masuk perhitungan keuntungan kegiatan. */
export function ExpenseDialog({ accounts, today, invoices, fixedInvoice, triggerLabel = 'Catat pengeluaran' }: {
  accounts: AccountOption[]; today: string; invoices: { id: string; label: string }[]; fixedInvoice?: string; triggerLabel?: string
}) {
  const { pending, act } = useAct()
  const [open, setOpen] = useState(false)
  const [req, setReq] = useState('')
  const [invoiceId, setInvoiceId] = useState(fixedInvoice ?? '')
  const [date, setDate] = useState(today)
  const [account, setAccount] = useState(accounts[0]?.id ?? '')
  const [category, setCategory] = useState(fixedInvoice ? 'Biaya kegiatan' : 'Operasional')
  const [description, setDescription] = useState('')
  const [proof, setProof] = useState('')
  const [lines, setLines] = useState<EditLine[]>([emptyLine()])
  const { total } = invoiceTotals(lines)

  const openDialog = () => {
    setReq(crypto.randomUUID()); setInvoiceId(fixedInvoice ?? ''); setDate(today); setDescription(''); setProof(''); setLines([emptyLine()])
    setCategory(fixedInvoice ? 'Biaya kegiatan' : 'Operasional'); setOpen(true)
  }

  return (
    <>
      <Button variant={fixedInvoice ? 'secondary' : 'default'} onClick={openDialog} disabled={!accounts.length}><Plus />{triggerLabel}</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogTitle className="font-display text-2xl text-forest">{triggerLabel}</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-ink-soft">Otomatis tercatat sebagai kas keluar. Untuk mengoreksi, batalkan lalu catat ulang.</DialogDescription>
          <form className="mt-4 space-y-4" onSubmit={(e) => {
            e.preventDefault()
            act(() => createExpense({ request_id: req, expense_date: date, account_id: account, invoice_id: invoiceId, category, description, proof_path: proof, items: toPayloadLines(lines).map(({ description: d, qty, unit_price }) => ({ description: d, qty, unit_price })) }),
              'Pengeluaran dicatat', () => setOpen(false))
          }}>
            <div><Label htmlFor="ex-desc">Keterangan</Label><Input id="ex-desc" value={description} onChange={(e) => setDescription(e.target.value)} required minLength={2} maxLength={300} placeholder="Contoh: Biaya studi komparatif Pemkab Tasikmalaya" /></div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div><Label htmlFor="ex-date">Tanggal</Label><Input id="ex-date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} required /></div>
              <div><Label htmlFor="ex-cat">Kategori</Label><Select id="ex-cat" value={category} onChange={(e) => setCategory(e.target.value)}>{CASH_OUT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select></div>
              <div><Label htmlFor="ex-acc">Dibayar dari</Label><Select id="ex-acc" value={account} onChange={(e) => setAccount(e.target.value)} required>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></div>
            </div>
            {!fixedInvoice && (
              <div><Label htmlFor="ex-inv">Terkait invoice (opsional)</Label>
                <Select id="ex-inv" value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)}><option value="">Tidak terkait invoice</option>{invoices.map((i) => <option key={i.id} value={i.id}>{i.label}</option>)}</Select>
                <p className="mt-1 text-xs text-ink-soft">Biaya yang terkait invoice dihitung dalam keuntungan kegiatan.</p></div>
            )}
            <div><p className="mb-2 text-[13px] font-semibold">Rincian biaya</p><LinesEditor idPrefix="ex" lines={lines} onChange={setLines} /></div>
            <p className="text-right text-base font-bold text-forest">Total {rp(total)}</p>
            <ProofField id="ex-proof" folder="pengeluaran" value={proof} onChange={setProof} label="Nota / bukti (opsional)" />
            <Button type="submit" size="lg" className="w-full" disabled={pending || total <= 0}>{pending ? 'Menyimpan…' : 'Simpan pengeluaran'}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
