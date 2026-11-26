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
import { DEBT_KINDS, DEBT_STATUS, rp } from '@/features/finance/schema'
import { DebtDialog, DebtPayDialog, type DebtRow } from '@/components/admin/finance/debt-tools'
import { CancelButton } from '@/components/admin/finance/cancel-button'

export default async function DebtsPage({ searchParams }: { searchParams: Promise<{ kind?: string; all?: string }> }) {
  const user = await requirePermission('debts', 'read')
  const sp = await searchParams
  const supabase = await createClient()
  let q = supabase.from('debts').select('*, debt_payments(id,paid_at,amount,status,note,cancel_reason)')
  if (sp.kind === 'hutang' || sp.kind === 'piutang') q = q.eq('kind', sp.kind)
  if (!sp.all) q = q.in('status', ['open', 'partial'])
  const canUpdate = can(user.permissions, 'debts', 'update')
  const [{ data }, open, accounts] = await Promise.all([
    q.order('due_date', { ascending: true, nullsFirst: false }).order('created_at', { ascending: false }).limit(200),
    supabase.from('debts').select('kind,amount,paid_amount,due_date').in('status', ['open', 'partial']),
    canUpdate ? getActiveAccounts() : Promise.resolve([]),
  ])
  const today = jakartaDay(new Date())
  const sum = (k: string) => (open.data ?? []).filter((d) => d.kind === k).reduce((s, d) => s + Number(d.amount) - Number(d.paid_amount), 0)
  const overdue = (open.data ?? []).filter((d) => d.due_date && d.due_date < today).length
  const link = (patch: Record<string, string | undefined>) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries({ kind: sp.kind, all: sp.all, ...patch })) if (v) p.set(k, v); return `/admin/debts?${p}` }
  const chip = (active: boolean) => `rounded-full border px-3 py-1 ${active ? 'border-forest bg-forest text-white' : 'border-line bg-white text-forest'}`

  return (
    <>
      <PageHeader title="Hutang-Piutang" crumbs={[{ label: 'Hutang-Piutang' }]} description="Catat hutang dan piutang, jatuh tempo, serta pelunasan bertahap. Setiap pembayaran tercatat di buku kas."
        actions={can(user.permissions, 'debts', 'create') && <DebtDialog today={today} />} />
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-line bg-white p-4"><p className="text-sm text-ink-soft">Sisa hutang</p><p className="font-display text-3xl text-red-700">{rp(sum('hutang'))}</p></div>
        <div className="rounded-2xl border border-line bg-white p-4"><p className="text-sm text-ink-soft">Sisa piutang</p><p className="font-display text-3xl text-forest">{rp(sum('piutang'))}</p></div>
        <div className="rounded-2xl border border-line bg-white p-4"><p className="text-sm text-ink-soft">Lewat jatuh tempo</p><p className="font-display text-3xl text-forest">{overdue}</p></div>
      </div>
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        <Link href={link({ kind: undefined })} className={chip(!sp.kind)}>Semua</Link>
        {Object.entries(DEBT_KINDS).map(([k, v]) => <Link key={k} href={link({ kind: k })} className={chip(sp.kind === k)}>{v}</Link>)}
        <span className="mx-1 w-px bg-line" />
        <Link href={link({ all: sp.all ? undefined : '1' })} className={chip(!!sp.all)}>{sp.all ? 'Termasuk lunas & batal' : 'Tampilkan lunas & batal'}</Link>
      </div>
      {!data?.length ? <EmptyState title="Tidak ada catatan" description="Hutang dan piutang yang belum lunas tampil di sini." /> : (
        <ul className="space-y-3">
          {data.map((d) => {
            const row: DebtRow = { ...d, amount: Number(d.amount), paid_amount: Number(d.paid_amount) }
            const st = DEBT_STATUS[d.status as keyof typeof DEBT_STATUS]
            const late = d.due_date && d.due_date < today && (d.status === 'open' || d.status === 'partial')
            const pays = [...(d.debt_payments ?? [])].sort((a, b) => a.paid_at.localeCompare(b.paid_at))
            return (
              <li key={d.id} className="rounded-2xl border border-line bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2"><Badge variant={d.kind === 'hutang' ? 'danger' : 'default'}>{DEBT_KINDS[d.kind as keyof typeof DEBT_KINDS]}</Badge><Badge variant={st.variant}>{st.label}</Badge>{late && <Badge variant="demo">Lewat jatuh tempo</Badge>}</div>
                    <p className="mt-2 font-semibold text-forest">{d.party}</p>
                    {d.description && <p className="text-sm text-ink-soft">{d.description}</p>}
                    <p className="mt-1 text-xs text-ink-soft">{formatDate(d.issued_date)}{d.due_date ? ` · jatuh tempo ${formatDate(d.due_date)}` : ''}{d.status === 'cancelled' ? ` · dibatalkan: ${d.cancel_reason}` : ''}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-2xl text-forest">{rp(row.amount - row.paid_amount)}</p>
                    <p className="text-xs text-ink-soft">sisa dari {rp(row.amount)}</p>
                    <div className="mt-2 flex flex-wrap justify-end gap-1">
                      {d.attachment_path && <a href={`/api/finance-file?path=${encodeURIComponent(d.attachment_path)}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 px-2 text-xs font-semibold text-leaf hover:underline"><Paperclip className="size-3.5" />Lampiran</a>}
                      {canUpdate && (d.status === 'open' || d.status === 'partial') && <><DebtPayDialog debt={row} accounts={accounts} today={today} /><DebtDialog debt={row} today={today} /></>}
                      {can(user.permissions, 'debts', 'cancel') && d.status === 'open' && <CancelButton kind="debt" id={d.id} label={d.party} />}
                    </div>
                  </div>
                </div>
                {pays.length > 0 && (
                  <ul className="mt-3 divide-y divide-line border-t border-line text-sm">
                    {pays.map((p) => (
                      <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                        <span className={p.status === 'cancelled' ? 'text-ink-soft line-through' : ''}>{formatDate(p.paid_at)} · {rp(p.amount)}{p.note ? ` · ${p.note}` : ''}</span>
                        {p.status === 'cancelled' ? <span className="text-xs text-red-700">Dibatalkan: {p.cancel_reason}</span> : can(user.permissions, 'debts', 'cancel') && <CancelButton kind="debt_payment" id={p.id} label={`pembayaran ${rp(p.amount)}`} />}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
