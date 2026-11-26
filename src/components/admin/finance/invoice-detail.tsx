'use client'
import Link from 'next/link'
import { useState } from 'react'
import { Ban, Paperclip, Pencil, Printer } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cancelInvoice, cancelPayment } from '@/features/finance/actions'
import { PAYMENT_METHODS, rp } from '@/features/finance/schema'
import { formatDate } from '@/lib/utils'
import { ReasonDialog, useAct, type CatalogItem } from './common'
import { InvoiceForm, type ConsumerHint, type InvoiceDraft } from './invoice-form'

export interface PaymentRow { id: string; paid_at: string; amount: number; method: string; account: string | null; proof_path: string | null; note: string | null; status: string; cancel_reason: string | null }

export function InvoiceToolbar({ id, canEdit, canCancel, draft, catalog, consumers, children }: {
  id: string; canEdit: boolean; canCancel: boolean; draft: InvoiceDraft; catalog: CatalogItem[]; consumers: ConsumerHint[]; children: React.ReactNode
}) {
  const [editing, setEditing] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const { pending, act } = useAct()
  if (editing) return <InvoiceForm initial={draft} catalog={catalog} consumers={consumers} onDone={() => setEditing(false)} />
  return (
    <>
      <div className="mb-6 flex flex-wrap gap-2">
        <Button asChild variant="secondary"><Link href={`/admin/print/invoice/${id}`} target="_blank"><Printer />Cetak / PDF</Link></Button>
        {canEdit && <Button variant="secondary" onClick={() => setEditing(true)}><Pencil />Ubah invoice</Button>}
        {canCancel && <Button variant="ghost" className="text-red-700" onClick={() => setCancelOpen(true)}><Ban />Batalkan invoice</Button>}
      </div>
      {children}
      <ReasonDialog open={cancelOpen} onOpenChange={setCancelOpen} title="Batalkan invoice?" pending={pending} confirmLabel="Batalkan invoice"
        description="Invoice tetap tersimpan dengan status Dibatalkan dan nomornya tidak dipakai ulang."
        onConfirm={(r) => act(() => cancelInvoice(id, r), 'Invoice dibatalkan', () => setCancelOpen(false))} />
    </>
  )
}

export function PaymentsTable({ invoiceId, rows, canCancel }: { invoiceId: string; rows: PaymentRow[]; canCancel: boolean }) {
  const [target, setTarget] = useState<PaymentRow | null>(null)
  const { pending, act } = useAct()
  if (!rows.length) return <p className="text-sm text-ink-soft">Belum ada pembayaran.</p>
  return (
    <>
      <ul className="divide-y divide-line">
        {rows.map((p) => (
          <li key={p.id} className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm">
            <div>
              <p className={p.status === 'cancelled' ? 'text-ink-soft line-through' : 'font-semibold text-forest'}>{rp(p.amount)}</p>
              <p className="text-xs text-ink-soft">{formatDate(p.paid_at)} · {PAYMENT_METHODS[p.method as keyof typeof PAYMENT_METHODS] ?? p.method}{p.account ? ` · ${p.account}` : ''}</p>
              {p.note && <p className="text-xs text-ink-soft">{p.note}</p>}
              {p.status === 'cancelled' && <p className="text-xs text-red-700">Dibatalkan: {p.cancel_reason}</p>}
            </div>
            <div className="flex items-center gap-2">
              {p.proof_path && <a href={`/api/finance-file?path=${encodeURIComponent(p.proof_path)}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-xs font-semibold text-leaf hover:underline"><Paperclip className="size-3.5" />Bukti</a>}
              {p.status === 'cancelled' ? <Badge variant="archived">Dibatalkan</Badge> : canCancel && <Button size="sm" variant="ghost" className="text-red-700" onClick={() => setTarget(p)}>Batalkan</Button>}
            </div>
          </li>
        ))}
      </ul>
      <ReasonDialog open={!!target} onOpenChange={(o) => !o && setTarget(null)} title="Batalkan pembayaran?" pending={pending} confirmLabel="Batalkan pembayaran"
        description="Kas masuk dari pembayaran ini akan dibalik (reversal) dan status invoice dihitung ulang. Agenda kunjungan yang sudah dibuat tetap ada."
        onConfirm={(r) => target && act(() => cancelPayment(target.id, r, invoiceId), 'Pembayaran dibatalkan', () => setTarget(null))} />
    </>
  )
}
