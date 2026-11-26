import Link from 'next/link'
import { Plus, Search } from 'lucide-react'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { can } from '@/lib/permissions'
import { formatDate } from '@/lib/utils'
import { PageHeader } from '@/components/admin/page-header'
import { EmptyState } from '@/components/shared/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { INVOICE_STATUS, rp, type InvoiceStatus } from '@/features/finance/schema'

const PER = 25

export default async function SalesPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  const user = await requirePermission('sales', 'read')
  const sp = await searchParams
  const page = Math.max(1, Number(sp.page) || 1)
  const supabase = await createClient()
  let q = supabase.from('invoices').select('id,number,addressed_to,institution,city,visit_date,participants,total,paid_amount,status,issue_date', { count: 'exact' })
  if (sp.status && sp.status in INVOICE_STATUS) q = q.eq('status', sp.status)
  const term = (sp.q ?? '').trim().replace(/[%,()]/g, ' ').slice(0, 60)
  if (term) q = q.or(`number.ilike.%${term}%,addressed_to.ilike.%${term}%,institution.ilike.%${term}%,city.ilike.%${term}%`)
  const [{ data, count }, open] = await Promise.all([
    q.order('issue_date', { ascending: false }).order('number', { ascending: false }).range((page - 1) * PER, page * PER - 1),
    supabase.from('invoices').select('total,paid_amount').in('status', ['unpaid', 'partial']),
  ])
  const outstanding = (open.data ?? []).reduce((s, r) => s + Number(r.total) - Number(r.paid_amount), 0)
  const total = count ?? 0
  const link = (patch: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams(); for (const [k, v] of Object.entries({ q: sp.q, status: sp.status, ...patch })) if (v) p.set(k, String(v))
    return `/admin/sales?${p}`
  }

  return (
    <>
      <PageHeader title="Penjualan & Invoice" crumbs={[{ label: 'Penjualan & Invoice' }]} description="Invoice paket wisata. Pembayaran dikonfirmasi Bendahara; invoice lunas otomatis menjadi agenda kunjungan."
        actions={can(user.permissions, 'sales', 'create') && <Button asChild><Link href="/admin/sales/new"><Plus />Buat invoice</Link></Button>} />
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-line bg-white p-4"><p className="text-sm text-ink-soft">Belum lunas</p><p className="font-display text-3xl text-forest">{open.data?.length ?? 0}<span className="ml-2 font-sans text-sm text-ink-soft">invoice</span></p></div>
        <div className="rounded-2xl border border-line bg-white p-4 sm:col-span-2"><p className="text-sm text-ink-soft">Sisa tagihan</p><p className="font-display text-3xl text-forest">{rp(outstanding)}</p></div>
      </div>
      <form className="mb-4 flex flex-wrap items-center gap-2" action="/admin/sales">
        <div className="relative min-w-60 flex-1"><Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-soft" /><Input name="q" defaultValue={sp.q} placeholder="Cari nomor, nama, instansi, kota" className="pl-10" aria-label="Cari invoice" /></div>
        {sp.status && <input type="hidden" name="status" value={sp.status} />}
        <Button type="submit" variant="secondary">Cari</Button>
      </form>
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        <Link href={link({ status: undefined, page: undefined })} className={`rounded-full border px-3 py-1 ${!sp.status ? 'border-forest bg-forest text-white' : 'border-line bg-white text-forest'}`}>Semua</Link>
        {(Object.keys(INVOICE_STATUS) as InvoiceStatus[]).map((s) => <Link key={s} href={link({ status: s, page: undefined })} className={`rounded-full border px-3 py-1 ${sp.status === s ? 'border-forest bg-forest text-white' : 'border-line bg-white text-forest'}`}>{INVOICE_STATUS[s].label}</Link>)}
      </div>
      {!data?.length ? <EmptyState title="Belum ada invoice" description={term || sp.status ? 'Tidak ada invoice yang cocok dengan pencarian.' : 'Invoice yang dibuat akan tampil di sini.'} /> : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-line bg-ivory text-xs uppercase tracking-wider text-ink-soft"><tr><th className="px-4 py-3">Nomor</th><th className="px-4 py-3">Konsumen</th><th className="px-4 py-3">Kunjungan</th><th className="px-4 py-3 text-right">Total</th><th className="px-4 py-3 text-right">Sisa</th><th className="px-4 py-3">Status</th></tr></thead>
            <tbody className="divide-y divide-line">{data.map((r) => {
              const st = INVOICE_STATUS[r.status as InvoiceStatus]
              return (
                <tr key={r.id} className="hover:bg-ivory/60">
                  <td className="px-4 py-3 font-mono"><Link href={`/admin/sales/${r.id}`} className="font-semibold text-forest hover:underline">{r.number}</Link><p className="font-sans text-xs text-ink-soft">{formatDate(r.issue_date, { day: 'numeric', month: 'short', year: 'numeric' })}</p></td>
                  <td className="px-4 py-3"><p className="font-medium">{r.institution || r.addressed_to}</p><p className="text-xs text-ink-soft">{[r.institution ? r.addressed_to : null, r.city].filter(Boolean).join(' · ')}</p></td>
                  <td className="px-4 py-3">{formatDate(r.visit_date, { day: 'numeric', month: 'short', year: 'numeric' })}{r.participants ? <p className="text-xs text-ink-soft">{r.participants} peserta</p> : null}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{rp(r.total)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{r.status === 'cancelled' ? '—' : rp(Number(r.total) - Number(r.paid_amount))}</td>
                  <td className="px-4 py-3"><Badge variant={st.variant}>{st.label}</Badge></td>
                </tr>
              )
            })}</tbody>
          </table>
        </div>
      )}
      <div className="mt-5 flex items-center justify-between text-sm text-ink-soft"><span>{total} invoice</span>
        <div className="flex gap-2">{page > 1 && <Button asChild size="sm" variant="secondary"><Link href={link({ page: page - 1 })}>Sebelumnya</Link></Button>}{page * PER < total && <Button asChild size="sm" variant="secondary"><Link href={link({ page: page + 1 })}>Berikutnya</Link></Button>}</div></div>
    </>
  )
}
