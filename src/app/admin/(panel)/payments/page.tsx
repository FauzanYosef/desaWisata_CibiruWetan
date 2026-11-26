import Link from 'next/link'
import { Paperclip } from 'lucide-react'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { getActiveAccounts } from '@/lib/data/finance'
import { can } from '@/lib/permissions'
import { formatDate, jakartaDay } from '@/lib/utils'
import { PageHeader } from '@/components/admin/page-header'
import { EmptyState } from '@/components/shared/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { PAYMENT_METHODS, rp } from '@/features/finance/schema'
import { PaymentDialog } from '@/components/admin/finance/payment-dialog'

const PER = 30
const one = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] : v)

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const user = await requirePermission('payments', 'read')
  const page = Math.max(1, Number((await searchParams).page) || 1)
  const supabase = await createClient()
  const canCreate = can(user.permissions, 'payments', 'create')
  const [{ data, count }, open, accounts] = await Promise.all([
    supabase.from('payments').select('id,paid_at,amount,method,proof_path,status,cancel_reason,invoices(id,number,addressed_to),cash_accounts(name)', { count: 'exact' })
      .order('paid_at', { ascending: false }).order('confirmed_at', { ascending: false }).range((page - 1) * PER, page * PER - 1),
    canCreate ? supabase.from('invoices').select('id,number,addressed_to,total,paid_amount').in('status', ['unpaid', 'partial']).order('issue_date') : Promise.resolve({ data: [] }),
    canCreate ? getActiveAccounts() : Promise.resolve([]),
  ])
  const total = count ?? 0
  return (
    <>
      <PageHeader title="Pembayaran" crumbs={[{ label: 'Pembayaran' }]} description="Konfirmasi pembayaran invoice. Setiap pembayaran menjadi satu kas masuk; pembatalan membalik kas, tidak menghapus jejak."
        actions={canCreate && <PaymentDialog today={jakartaDay(new Date())} accounts={accounts} invoices={(open.data ?? []).map((i) => ({ ...i, total: Number(i.total), paid_amount: Number(i.paid_amount) }))} />} />
      {!data?.length ? <EmptyState title="Belum ada pembayaran" /> : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-line bg-ivory text-xs uppercase tracking-wider text-ink-soft"><tr><th className="px-4 py-3">Tanggal</th><th className="px-4 py-3">Invoice</th><th className="px-4 py-3">Metode</th><th className="px-4 py-3 text-right">Nominal</th><th className="px-4 py-3">Status</th><th className="px-4 py-3" /></tr></thead>
            <tbody className="divide-y divide-line">{data.map((p) => {
              const inv = one(p.invoices) as { id: string; number: string; addressed_to: string } | null
              const acc = one(p.cash_accounts) as { name: string } | null
              return (
                <tr key={p.id}>
                  <td className="whitespace-nowrap px-4 py-3">{formatDate(p.paid_at, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                  <td className="px-4 py-3">{inv && <Link href={`/admin/sales/${inv.id}`} className="font-mono font-semibold text-forest hover:underline">{inv.number}</Link>}<p className="text-xs text-ink-soft">{inv?.addressed_to}</p></td>
                  <td className="px-4 py-3">{PAYMENT_METHODS[p.method as keyof typeof PAYMENT_METHODS] ?? p.method}<p className="text-xs text-ink-soft">{acc?.name}</p></td>
                  <td className={`px-4 py-3 text-right tabular-nums ${p.status === 'cancelled' ? 'text-ink-soft line-through' : 'font-semibold'}`}>{rp(p.amount)}</td>
                  <td className="px-4 py-3">{p.status === 'cancelled' ? <Badge variant="archived" title={p.cancel_reason ?? ''}>Dibatalkan</Badge> : <Badge variant="published">Terkonfirmasi</Badge>}</td>
                  <td className="px-4 py-3 text-right">{p.proof_path && <a href={`/api/finance-file?path=${encodeURIComponent(p.proof_path)}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-xs font-semibold text-leaf hover:underline"><Paperclip className="size-3.5" />Bukti</a>}</td>
                </tr>
              )
            })}</tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-sm text-ink-soft">Untuk membatalkan pembayaran, buka invoice terkait.</p>
      <div className="mt-5 flex items-center justify-between text-sm text-ink-soft"><span>{total} pembayaran</span>
        <div className="flex gap-2">{page > 1 && <Button asChild size="sm" variant="secondary"><Link href={`/admin/payments?page=${page - 1}`}>Sebelumnya</Link></Button>}{page * PER < total && <Button asChild size="sm" variant="secondary"><Link href={`/admin/payments?page=${page + 1}`}>Berikutnya</Link></Button>}</div></div>
    </>
  )
}
