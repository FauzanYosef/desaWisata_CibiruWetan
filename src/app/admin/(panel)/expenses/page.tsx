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
import { rp } from '@/features/finance/schema'
import { ExpenseDialog } from '@/components/admin/finance/expense-dialog'
import { CancelButton } from '@/components/admin/finance/cancel-button'

const PER = 30
const one = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] : v)

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const user = await requirePermission('expenses', 'read')
  const page = Math.max(1, Number((await searchParams).page) || 1)
  const supabase = await createClient()
  const canCreate = can(user.permissions, 'expenses', 'create')
  const [{ data, count }, invoices, accounts] = await Promise.all([
    supabase.from('expenses').select('id,expense_date,category,description,total,status,cancel_reason,proof_path,invoice_id,invoices(number),cash_accounts(name),expense_items(description,qty,unit_price,amount,sort_order)', { count: 'exact' })
      .order('expense_date', { ascending: false }).order('created_at', { ascending: false }).range((page - 1) * PER, page * PER - 1),
    canCreate ? supabase.from('invoices').select('id,number,addressed_to').neq('status', 'cancelled').order('issue_date', { ascending: false }).limit(200) : Promise.resolve({ data: [] }),
    canCreate ? getActiveAccounts() : Promise.resolve([]),
  ])
  const total = count ?? 0
  return (
    <>
      <PageHeader title="Pengeluaran" crumbs={[{ label: 'Pengeluaran' }]} description="Biaya kegiatan dan operasional dengan rincian. Biaya yang terkait invoice dihitung dalam keuntungan kegiatan."
        actions={canCreate && <ExpenseDialog accounts={accounts} today={jakartaDay(new Date())} invoices={(invoices.data ?? []).map((i) => ({ id: i.id, label: `${i.number} — ${i.addressed_to}` }))} />} />
      {!data?.length ? <EmptyState title="Belum ada pengeluaran" /> : (
        <ul className="space-y-3">
          {data.map((e) => {
            const inv = one(e.invoices) as { number: string } | null
            const acc = one(e.cash_accounts) as { name: string } | null
            const items = [...(e.expense_items ?? [])].sort((a, b) => a.sort_order - b.sort_order)
            const cancelled = e.status === 'cancelled'
            return (
              <li key={e.id} className="rounded-2xl border border-line bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className={`font-semibold ${cancelled ? 'text-ink-soft line-through' : 'text-forest'}`}>{e.description}</p>
                    <p className="text-sm text-ink-soft">{formatDate(e.expense_date)} · {e.category} · dari {acc?.name}{inv && <> · <Link href={`/admin/sales/${e.invoice_id}`} className="font-mono hover:underline">{inv.number}</Link></>}</p>
                    {cancelled && <p className="text-sm text-red-700">Dibatalkan: {e.cancel_reason}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <p className={`font-display text-2xl ${cancelled ? 'text-ink-soft line-through' : 'text-forest'}`}>{rp(e.total)}</p>
                    {cancelled ? <Badge variant="archived">Dibatalkan</Badge> : can(user.permissions, 'expenses', 'cancel') && <CancelButton kind="expense" id={e.id} label={e.description} />}
                  </div>
                </div>
                <details className="mt-2">
                  <summary className="cursor-pointer text-xs font-semibold text-leaf">{items.length} rincian</summary>
                  <table className="mt-2 w-full max-w-xl text-sm"><tbody className="divide-y divide-line">{items.map((it, i) => <tr key={i}><td className="py-1.5">{it.description}</td><td className="py-1.5 text-right tabular-nums text-ink-soft">{Number(it.qty)} × {rp(it.unit_price)}</td><td className="py-1.5 text-right tabular-nums">{rp(it.amount)}</td></tr>)}</tbody></table>
                  {e.proof_path && <a href={`/api/finance-file?path=${encodeURIComponent(e.proof_path)}`} target="_blank" rel="noopener" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-leaf hover:underline"><Paperclip className="size-3.5" />Lihat nota</a>}
                </details>
              </li>
            )
          })}
        </ul>
      )}
      <div className="mt-5 flex items-center justify-between text-sm text-ink-soft"><span>{total} pengeluaran</span>
        <div className="flex gap-2">{page > 1 && <Button asChild size="sm" variant="secondary"><Link href={`/admin/expenses?page=${page - 1}`}>Sebelumnya</Link></Button>}{page * PER < total && <Button asChild size="sm" variant="secondary"><Link href={`/admin/expenses?page=${page + 1}`}>Berikutnya</Link></Button>}</div></div>
    </>
  )
}
