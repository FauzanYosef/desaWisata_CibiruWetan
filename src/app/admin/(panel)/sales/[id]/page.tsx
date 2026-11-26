import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CalendarClock } from 'lucide-react'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { getActiveAccounts, getCatalog } from '@/lib/data/finance'
import { can } from '@/lib/permissions'
import { formatDate, jakartaDay } from '@/lib/utils'
import { PageHeader } from '@/components/admin/page-header'
import { Badge } from '@/components/ui/badge'
import { INVOICE_STATUS, rp, type InvoiceStatus } from '@/features/finance/schema'
import { InvoiceToolbar, PaymentsTable, type PaymentRow } from '@/components/admin/finance/invoice-detail'
import { PaymentDialog } from '@/components/admin/finance/payment-dialog'
import { ExpenseDialog } from '@/components/admin/finance/expense-dialog'

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePermission('sales', 'read')
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const supabase = await createClient()
  const { data: inv } = await supabase.from('invoices').select('*').eq('id', id).maybeSingle()
  if (!inv) notFound()
  const perms = user.permissions
  const canExp = can(perms, 'expenses', 'read')
  const [items, pays, exps, agenda, accounts] = await Promise.all([
    supabase.from('invoice_items').select('kind,ref_id,description,qty,unit_price,amount').eq('invoice_id', id).order('sort_order'),
    supabase.from('payments').select('id,paid_at,amount,method,proof_path,note,status,cancel_reason,cash_accounts(name)').eq('invoice_id', id).order('confirmed_at'),
    canExp ? supabase.from('expenses').select('id,expense_date,description,total,status').eq('invoice_id', id).order('expense_date') : Promise.resolve({ data: null }),
    can(perms, 'agendas', 'read') ? supabase.from('agendas').select('id,title,starts_at,status').eq('invoice_id', id).maybeSingle() : Promise.resolve({ data: null }),
    can(perms, 'payments', 'create') || can(perms, 'expenses', 'create') ? getActiveAccounts() : Promise.resolve([]),
  ])
  const st = INVOICE_STATUS[inv.status as InvoiceStatus]
  const own = inv.created_by === user.id || user.roleKey === 'super_admin'
  const editable = inv.status === 'unpaid' && Number(inv.paid_amount) === 0
  const canEdit = editable && own && can(perms, 'sales', 'update')
  const canCancel = editable && own && can(perms, 'sales', 'cancel')
  const today = jakartaDay(new Date())
  const [catalog, consumers] = canEdit ? await Promise.all([getCatalog(), supabase.from('consumers').select('name,institution,phone,city').not('phone', 'is', null).limit(1000)]) : [[], { data: [] }]
  const payments: PaymentRow[] = (pays.data ?? []).map((p) => {
    const acc = Array.isArray(p.cash_accounts) ? p.cash_accounts[0] : p.cash_accounts
    return { id: p.id, paid_at: p.paid_at, amount: Number(p.amount), method: p.method, account: (acc as { name?: string } | null)?.name ?? null, proof_path: p.proof_path, note: p.note, status: p.status, cancel_reason: p.cancel_reason }
  })
  const postedExp = (exps.data ?? []).filter((e) => e.status === 'posted')
  const cost = postedExp.reduce((s, e) => s + Number(e.total), 0)
  const remaining = Number(inv.total) - Number(inv.paid_amount)

  return (
    <>
      <PageHeader title={inv.number} crumbs={[{ label: 'Penjualan & Invoice', href: '/admin/sales' }, { label: inv.number }]}
        description={`${inv.institution ? `${inv.institution} · ` : ''}${inv.addressed_to}${inv.city ? ` · ${inv.city}` : ''}`}
        actions={<Badge variant={st.variant} className="px-3 py-1 text-sm">{st.label}</Badge>} />
      <InvoiceToolbar id={id} canEdit={canEdit} canCancel={canCancel} catalog={catalog} consumers={consumers.data ?? []}
        draft={{
          id, addressed_to: inv.addressed_to, institution: inv.institution ?? '', phone: inv.phone ?? '', city: inv.city ?? '', participants: inv.participants ? String(inv.participants) : '',
          issue_date: inv.issue_date, visit_date: inv.visit_date, due_date: inv.due_date ?? '', discount: String(inv.discount), notes: inv.notes ?? '',
          lines: (items.data ?? []).map((l) => ({ kind: l.kind, ref_id: l.ref_id ?? '', description: l.description, qty: String(l.qty), unit_price: String(l.unit_price) })),
        }}>
        {inv.status === 'cancelled' && <p role="status" className="mb-6 rounded-xl bg-stone-200 px-4 py-3 text-sm text-stone-700">Dibatalkan {formatDate(inv.cancelled_at)}: {inv.cancel_reason}</p>}
        <div className="grid gap-6 xl:grid-cols-3">
          <section className="rounded-2xl border border-line bg-white p-6 xl:col-span-2">
            <dl className="mb-5 grid gap-4 text-sm sm:grid-cols-4">
              <div><dt className="text-ink-soft">Tanggal invoice</dt><dd className="font-medium">{formatDate(inv.issue_date)}</dd></div>
              <div><dt className="text-ink-soft">Kunjungan</dt><dd className="font-medium">{formatDate(inv.visit_date)}</dd></div>
              <div><dt className="text-ink-soft">Peserta</dt><dd className="font-medium">{inv.participants ?? '—'}</dd></div>
              <div><dt className="text-ink-soft">Jatuh tempo</dt><dd className="font-medium">{inv.due_date ? formatDate(inv.due_date) : '—'}</dd></div>
            </dl>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead className="border-b border-line text-left text-xs uppercase tracking-wider text-ink-soft"><tr><th className="py-2">Keterangan</th><th className="py-2 text-right">Qty</th><th className="py-2 text-right">Harga</th><th className="py-2 text-right">Jumlah</th></tr></thead>
                <tbody className="divide-y divide-line">{(items.data ?? []).map((l, i) => <tr key={i}><td className="py-2.5">{l.description}</td><td className="py-2.5 text-right tabular-nums">{Number(l.qty)}</td><td className="py-2.5 text-right tabular-nums">{rp(l.unit_price)}</td><td className="py-2.5 text-right tabular-nums">{rp(l.amount)}</td></tr>)}</tbody>
                <tfoot className="text-sm">
                  {Number(inv.discount) > 0 && <><tr><td colSpan={3} className="pt-3 text-right text-ink-soft">Subtotal</td><td className="pt-3 text-right tabular-nums">{rp(inv.subtotal)}</td></tr><tr><td colSpan={3} className="text-right text-ink-soft">Diskon</td><td className="text-right tabular-nums">−{rp(inv.discount)}</td></tr></>}
                  <tr className="text-base font-bold text-forest"><td colSpan={3} className="pt-3 text-right">Total</td><td className="pt-3 text-right tabular-nums">{rp(inv.total)}</td></tr>
                </tfoot>
              </table>
            </div>
            {inv.notes && <p className="mt-5 whitespace-pre-line rounded-xl bg-ivory p-4 text-sm text-ink-soft">{inv.notes}</p>}
          </section>

          <div className="space-y-6">
            <section className="rounded-2xl border border-line bg-white p-6">
              <h2 className="mb-1 font-semibold text-forest">Pembayaran</h2>
              <p className="mb-4 text-sm text-ink-soft">Dibayar {rp(inv.paid_amount)} dari {rp(inv.total)}{inv.status !== 'cancelled' && remaining > 0 ? ` · sisa ${rp(remaining)}` : ''}</p>
              <PaymentsTable invoiceId={id} rows={payments} canCancel={can(perms, 'payments', 'cancel')} />
              {can(perms, 'payments', 'create') && inv.status !== 'cancelled' && remaining > 0 && (
                <div className="mt-4"><PaymentDialog fixedInvoice={id} today={today} accounts={accounts}
                  invoices={[{ id, number: inv.number, addressed_to: inv.addressed_to, total: Number(inv.total), paid_amount: Number(inv.paid_amount) }]} /></div>
              )}
            </section>
            {agenda.data && (
              <Link href="/admin/agendas" className="flex items-start gap-3 rounded-2xl border border-line bg-white p-5 hover:shadow-soft">
                <CalendarClock className="mt-0.5 size-5 text-leaf" />
                <span><span className="block font-semibold text-forest">{agenda.data.title}</span><span className="text-sm text-ink-soft">{formatDate(agenda.data.starts_at, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · agenda dibuat otomatis</span></span>
              </Link>
            )}
            {canExp && (
              <section className="rounded-2xl border border-line bg-white p-6">
                <h2 className="mb-3 font-semibold text-forest">Keuntungan kegiatan</h2>
                <dl className="space-y-1.5 text-sm">
                  <div className="flex justify-between"><dt className="text-ink-soft">Pendapatan</dt><dd className="tabular-nums">{rp(inv.status === 'cancelled' ? 0 : inv.total)}</dd></div>
                  <div className="flex justify-between"><dt className="text-ink-soft">Biaya kegiatan</dt><dd className="tabular-nums">−{rp(cost)}</dd></div>
                  <div className="flex justify-between border-t border-line pt-1.5 font-bold text-forest"><dt>Keuntungan</dt><dd className="tabular-nums">{rp((inv.status === 'cancelled' ? 0 : Number(inv.total)) - cost)}</dd></div>
                </dl>
                <p className="mt-2 text-xs text-ink-soft">Angka laporan; tidak dicatat lagi sebagai kas masuk.</p>
                {postedExp.length > 0 && <ul className="mt-4 space-y-1 border-t border-line pt-3 text-sm">{postedExp.map((e) => <li key={e.id} className="flex justify-between gap-2"><span className="text-ink-soft">{e.description}</span><span className="tabular-nums">{rp(e.total)}</span></li>)}</ul>}
                {can(perms, 'expenses', 'create') && inv.status !== 'cancelled' && <div className="mt-4"><ExpenseDialog accounts={accounts} today={today} invoices={[{ id, label: `${inv.number} — ${inv.addressed_to}` }]} fixedInvoice={id} triggerLabel="Catat biaya kegiatan" /></div>}
              </section>
            )}
          </div>
        </div>
      </InvoiceToolbar>
    </>
  )
}
