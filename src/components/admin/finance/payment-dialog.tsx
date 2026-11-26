'use client'
import { useState } from 'react'
import { HandCoins } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input, Label, Select, Textarea } from '@/components/ui/input'
import { confirmPayment } from '@/features/finance/actions'
import { PAYMENT_METHODS, rp } from '@/features/finance/schema'
import { ProofField, useAct } from './common'

export interface OpenInvoice { id: string; number: string; addressed_to: string; total: number; paid_amount: number }
export interface AccountOption { id: string; name: string }

/** Konfirmasi pembayaran (Bendahara). Satu request_id per isian → kirim ulang tidak menggandakan kas. */
export function PaymentDialog({ invoices, accounts, today, fixedInvoice, triggerLabel = 'Catat pembayaran' }: {
  invoices: OpenInvoice[]; accounts: AccountOption[]; today: string; fixedInvoice?: string; triggerLabel?: string
}) {
  const { pending, act } = useAct()
  const [open, setOpen] = useState(false)
  const [req, setReq] = useState('')
  const [invoiceId, setInvoiceId] = useState(fixedInvoice ?? '')
  const inv = invoices.find((i) => i.id === invoiceId)
  const remaining = inv ? inv.total - inv.paid_amount : 0
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(today)
  const [method, setMethod] = useState<keyof typeof PAYMENT_METHODS>('transfer')
  const [account, setAccount] = useState(accounts.find((a) => a.name.toLowerCase().includes('bank'))?.id ?? accounts[0]?.id ?? '')
  const [proof, setProof] = useState('')
  const [note, setNote] = useState('')

  const openDialog = () => {
    setReq(crypto.randomUUID()); setInvoiceId(fixedInvoice ?? ''); setProof(''); setNote(''); setDate(today)
    const fi = invoices.find((i) => i.id === fixedInvoice); setAmount(fi ? String(fi.total - fi.paid_amount) : '')
    setOpen(true)
  }
  const onMethod = (m: keyof typeof PAYMENT_METHODS) => {
    setMethod(m)
    const want = m === 'tunai' ? 'tunai' : 'bank'
    const a = accounts.find((x) => x.name.toLowerCase().includes(want)); if (a) setAccount(a.id)
  }

  return (
    <>
      <Button onClick={openDialog} disabled={!accounts.length || (!fixedInvoice && !invoices.length)}><HandCoins />{triggerLabel}</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <DialogTitle className="font-display text-2xl text-forest">Konfirmasi pembayaran</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-ink-soft">Setiap pembayaran otomatis tercatat sebagai kas masuk. Invoice lunas otomatis membuat agenda kunjungan.</DialogDescription>
          <form className="mt-4 space-y-4" onSubmit={(e) => {
            e.preventDefault()
            act(() => confirmPayment({ request_id: req, invoice_id: invoiceId, amount: Number(amount), paid_at: date, method, account_id: account, proof_path: proof, note }), 'Pembayaran dikonfirmasi', () => setOpen(false))
          }}>
            {!fixedInvoice && (
              <div><Label htmlFor="pay-inv">Invoice</Label>
                <Select id="pay-inv" value={invoiceId} onChange={(e) => { setInvoiceId(e.target.value); const i = invoices.find((x) => x.id === e.target.value); setAmount(i ? String(i.total - i.paid_amount) : '') }} required>
                  <option value="" disabled>Pilih invoice belum lunas…</option>
                  {invoices.map((i) => <option key={i.id} value={i.id}>{i.number} — {i.addressed_to} (sisa {rp(i.total - i.paid_amount)})</option>)}
                </Select></div>
            )}
            {inv && <p className="rounded-xl bg-ivory px-4 py-3 text-sm">Total {rp(inv.total)} · sudah dibayar {rp(inv.paid_amount)} · <strong className="text-forest">sisa {rp(remaining)}</strong></p>}
            <div className="grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="pay-amt">Nominal</Label><Input id="pay-amt" type="number" min={1} max={remaining || undefined} step={1} value={amount} onChange={(e) => setAmount(e.target.value)} required />
                {inv && Number(amount) > 0 && Number(amount) < remaining && <p className="mt-1 text-xs text-amber-900">Pembayaran sebagian</p>}</div>
              <div><Label htmlFor="pay-date">Tanggal bayar</Label><Input id="pay-date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} required /></div>
              <div><Label htmlFor="pay-method">Metode</Label><Select id="pay-method" value={method} onChange={(e) => onMethod(e.target.value as keyof typeof PAYMENT_METHODS)}>{Object.entries(PAYMENT_METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
              <div><Label htmlFor="pay-acc">Masuk ke akun kas</Label><Select id="pay-acc" value={account} onChange={(e) => setAccount(e.target.value)} required>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></div>
            </div>
            <ProofField id="pay-proof" folder="pembayaran" value={proof} onChange={setProof} label="Bukti pembayaran (opsional)" />
            <div><Label htmlFor="pay-note">Catatan</Label><Textarea id="pay-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} className="min-h-16" /></div>
            <Button type="submit" size="lg" className="w-full" disabled={pending || !invoiceId}>{pending ? 'Menyimpan…' : 'Konfirmasi pembayaran'}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
