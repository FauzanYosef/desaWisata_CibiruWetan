import Link from 'next/link'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { can } from '@/lib/permissions'
import { formatDate, jakartaDay } from '@/lib/utils'
import { PageHeader } from '@/components/admin/page-header'
import { EmptyState } from '@/components/shared/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/input'
import { ACCOUNT_KINDS, rp } from '@/features/finance/schema'
import { AccountDialog, CashEntryDialog, ReverseButton } from '@/components/admin/finance/cash-tools'

const PER = 40
const SOURCE: Record<string, string> = { payment: 'Pembayaran', expense: 'Pengeluaran', debt_payment: 'Hutang-piutang', manual: 'Manual', reversal: 'Pembalik' }

export default async function CashPage({ searchParams }: { searchParams: Promise<{ account?: string; month?: string; page?: string }> }) {
  const user = await requirePermission('cash', 'read')
  const sp = await searchParams
  const page = Math.max(1, Number(sp.page) || 1)
  const month = /^\d{4}-\d{2}$/.test(sp.month ?? '') ? sp.month! : ''
  const supabase = await createClient()
  let q = supabase.from('cash_transactions').select('id,tx_date,direction,amount,category,description,source_type,invoice_id,reversal_of,cash_accounts(name),invoices(number)', { count: 'exact' })
  if (sp.account && /^[0-9a-f-]{36}$/.test(sp.account)) q = q.eq('account_id', sp.account)
  if (month) { const [y, m] = month.split('-').map(Number); const end = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10); q = q.gte('tx_date', `${month}-01`).lt('tx_date', end) }
  const [balances, { data, count }, reversed] = await Promise.all([
    supabase.from('cash_balances').select('*').order('sort_order'),
    q.order('tx_date', { ascending: false }).order('created_at', { ascending: false }).range((page - 1) * PER, page * PER - 1),
    supabase.from('cash_transactions').select('reversal_of').not('reversal_of', 'is', null),
  ])
  const reversedIds = new Set((reversed.data ?? []).map((r) => r.reversal_of))
  const accounts = (balances.data ?? []) as { id: string; name: string; kind: string; opening_balance: number; opening_date: string; is_active: boolean; total_in: number; total_out: number; balance: number }[]
  const totalBalance = accounts.reduce((s, a) => s + Number(a.balance), 0)
  const canCreate = can(user.permissions, 'cash', 'create')
  const canCancel = can(user.permissions, 'cash', 'cancel')
  const today = jakartaDay(new Date())
  const total = count ?? 0
  const link = (patch: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams(); for (const [k, v] of Object.entries({ account: sp.account, month, ...patch })) if (v) p.set(k, String(v))
    return `/admin/cash?${p}`
  }

  return (
    <>
      <PageHeader title="Kas" crumbs={[{ label: 'Kas' }]} description="Saldo = saldo awal + kas masuk − kas keluar, dihitung dari buku kas. Transaksi tidak bisa diubah atau dihapus; koreksi memakai pembalik."
        actions={canCreate && <CashEntryDialog today={today} accounts={accounts.filter((a) => a.is_active).map((a) => ({ id: a.id, name: a.name }))} />} />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl bg-forest p-5 text-white"><p className="text-sm text-white/75">Total saldo kas</p><p className="mt-1 font-display text-3xl">{rp(totalBalance)}</p></div>
        {accounts.map((a) => (
          <div key={a.id} className={`rounded-2xl border border-line bg-white p-5 ${a.is_active ? '' : 'opacity-60'}`}>
            <div className="flex items-start justify-between gap-2"><div><p className="font-semibold text-forest">{a.name}</p><p className="text-xs text-ink-soft">{ACCOUNT_KINDS[a.kind as keyof typeof ACCOUNT_KINDS]}{a.is_active ? '' : ' · nonaktif'}</p></div>
              {canCreate && <AccountDialog today={today} account={{ ...a, opening_balance: Number(a.opening_balance) }} />}</div>
            <p className="mt-2 font-display text-2xl text-forest">{rp(a.balance)}</p>
            <p className="mt-1 text-xs text-ink-soft">Awal {rp(a.opening_balance)} · masuk {rp(a.total_in)} · keluar {rp(a.total_out)}</p>
          </div>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <form action="/admin/cash" className="flex flex-wrap items-center gap-2">
          <Select name="account" defaultValue={sp.account ?? ''} className="h-10 w-48" aria-label="Akun"><option value="">Semua akun</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select>
          <input type="month" name="month" defaultValue={month} aria-label="Bulan" className="h-10 rounded-xl border border-line bg-white px-3 text-sm" />
          <Button type="submit" size="sm" variant="secondary">Saring</Button>
          {(sp.account || month) && <Link href="/admin/cash" className="text-sm text-leaf underline">Hapus saringan</Link>}
        </form>
        {canCreate && <AccountDialog today={today} />}
      </div>

      {!data?.length ? <EmptyState title="Belum ada transaksi kas" /> : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="border-b border-line bg-ivory text-xs uppercase tracking-wider text-ink-soft"><tr><th className="px-4 py-3">Tanggal</th><th className="px-4 py-3">Keterangan</th><th className="px-4 py-3">Akun</th><th className="px-4 py-3">Sumber</th><th className="px-4 py-3 text-right">Masuk</th><th className="px-4 py-3 text-right">Keluar</th><th className="px-4 py-3" /></tr></thead>
            <tbody className="divide-y divide-line">{data.map((t) => {
              const acc = (Array.isArray(t.cash_accounts) ? t.cash_accounts[0] : t.cash_accounts) as { name: string } | null
              const inv = (Array.isArray(t.invoices) ? t.invoices[0] : t.invoices) as { number: string } | null
              const isReversed = reversedIds.has(t.id)
              return (
                <tr key={t.id} className={isReversed ? 'text-ink-soft' : ''}>
                  <td className="whitespace-nowrap px-4 py-3">{formatDate(t.tx_date, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                  <td className="px-4 py-3"><p className={isReversed ? 'line-through' : ''}>{t.description}</p><p className="text-xs text-ink-soft">{t.category}{inv && <> · <Link href={`/admin/sales/${t.invoice_id}`} className="font-mono hover:underline">{inv.number}</Link></>}</p></td>
                  <td className="px-4 py-3">{acc?.name}</td>
                  <td className="px-4 py-3"><Badge variant={t.source_type === 'reversal' ? 'archived' : 'outline'}>{SOURCE[t.source_type] ?? t.source_type}</Badge></td>
                  <td className="px-4 py-3 text-right tabular-nums text-forest">{t.direction === 'in' ? rp(t.amount) : ''}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-red-700">{t.direction === 'out' ? rp(t.amount) : ''}</td>
                  <td className="px-4 py-3 text-right">{canCancel && t.source_type === 'manual' && !isReversed ? <ReverseButton id={t.id} label={t.description} /> : isReversed ? <span className="text-xs">dibatalkan</span> : null}</td>
                </tr>
              )
            })}</tbody>
          </table>
        </div>
      )}
      <div className="mt-5 flex items-center justify-between text-sm text-ink-soft"><span>{total} transaksi</span>
        <div className="flex gap-2">{page > 1 && <Button asChild size="sm" variant="secondary"><Link href={link({ page: page - 1 })}>Sebelumnya</Link></Button>}{page * PER < total && <Button asChild size="sm" variant="secondary"><Link href={link({ page: page + 1 })}>Berikutnya</Link></Button>}</div></div>
    </>
  )
}
