import Link from 'next/link'
import { Search } from 'lucide-react'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { can } from '@/lib/permissions'
import { PageHeader } from '@/components/admin/page-header'
import { EmptyState } from '@/components/shared/states'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { rp } from '@/features/finance/schema'
import { ConsumerDialog } from '@/components/admin/finance/org-tools'

const PER = 30

export default async function ConsumersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const user = await requirePermission('consumers', 'read')
  const sp = await searchParams
  const page = Math.max(1, Number(sp.page) || 1)
  const supabase = await createClient()
  let q = supabase.from('consumers').select('id,name,institution,phone,city,email,notes', { count: 'exact' })
  const term = (sp.q ?? '').trim().replace(/[%,()]/g, ' ').slice(0, 60)
  if (term) q = q.or(`name.ilike.%${term}%,institution.ilike.%${term}%,city.ilike.%${term}%,phone.ilike.%${term}%`)
  const { data, count } = await q.order('updated_at', { ascending: false }).range((page - 1) * PER, page * PER - 1)
  const ids = (data ?? []).map((c) => c.id)
  const { data: inv } = ids.length && can(user.permissions, 'sales', 'read')
    ? await supabase.from('invoices').select('consumer_id,total,participants').in('consumer_id', ids).neq('status', 'cancelled')
    : { data: [] as { consumer_id: string; total: number; participants: number | null }[] }
  const stats = new Map<string, { n: number; total: number; pax: number }>()
  for (const r of inv ?? []) { const s = stats.get(r.consumer_id) ?? { n: 0, total: 0, pax: 0 }; s.n++; s.total += Number(r.total); s.pax += r.participants ?? 0; stats.set(r.consumer_id, s) }
  const total = count ?? 0
  const canUpdate = can(user.permissions, 'consumers', 'update')
  const link = (p: number) => `/admin/consumers?${new URLSearchParams({ ...(sp.q ? { q: sp.q } : {}), page: String(p) })}`

  return (
    <>
      <PageHeader title="Konsumen" crumbs={[{ label: 'Konsumen' }]} description="Tercatat otomatis dari invoice. Nomor HP yang sama selalu dianggap konsumen yang sama." />
      <form className="mb-4 flex gap-2" action="/admin/consumers">
        <div className="relative flex-1"><Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-soft" /><Input name="q" defaultValue={sp.q} placeholder="Cari nama, instansi, kota, nomor HP" className="pl-10" aria-label="Cari konsumen" /></div>
        <Button type="submit" variant="secondary">Cari</Button>
      </form>
      {!data?.length ? <EmptyState title="Belum ada konsumen" description="Konsumen tercatat saat invoice dibuat." /> : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-line bg-ivory text-xs uppercase tracking-wider text-ink-soft"><tr><th className="px-4 py-3">Konsumen</th><th className="px-4 py-3">Kontak</th><th className="px-4 py-3">Kota</th><th className="px-4 py-3 text-right">Invoice</th><th className="px-4 py-3 text-right">Peserta</th><th className="px-4 py-3 text-right">Nilai</th><th className="px-4 py-3" /></tr></thead>
            <tbody className="divide-y divide-line">{data.map((c) => {
              const s = stats.get(c.id)
              return (
                <tr key={c.id}>
                  <td className="px-4 py-3"><p className="font-medium">{c.name}</p>{c.institution && <p className="text-xs text-ink-soft">{c.institution}</p>}</td>
                  <td className="px-4 py-3">{c.phone ?? '—'}{c.email && <p className="text-xs text-ink-soft">{c.email}</p>}</td>
                  <td className="px-4 py-3">{c.city ?? '—'}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{s?.n ?? 0}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{s?.pax ?? 0}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{rp(s?.total ?? 0)}</td>
                  <td className="px-4 py-3 text-right">{canUpdate && <ConsumerDialog c={c} />}</td>
                </tr>
              )
            })}</tbody>
          </table>
        </div>
      )}
      <div className="mt-5 flex items-center justify-between text-sm text-ink-soft"><span>{total} konsumen</span>
        <div className="flex gap-2">{page > 1 && <Button asChild size="sm" variant="secondary"><Link href={link(page - 1)}>Sebelumnya</Link></Button>}{page * PER < total && <Button asChild size="sm" variant="secondary"><Link href={link(page + 1)}>Berikutnya</Link></Button>}</div></div>
    </>
  )
}
