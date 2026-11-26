import Link from 'next/link'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { can } from '@/lib/permissions'
import { formatDate } from '@/lib/utils'
import { staffNames } from '@/lib/data/office'
import { PageHeader } from '@/components/admin/page-header'
import { EmptyState } from '@/components/shared/states'
import { Badge } from '@/components/ui/badge'
import { rp } from '@/features/finance/schema'
import { PURCHASE_METHODS, PURCHASE_STATUS } from '@/features/office/schema'
import { PurchaseDialog } from '@/components/admin/office/purchase-tools'
import type { CategoryOption } from '@/components/admin/office/asset-tools'

const TABS = [
  { key: 'aktif', label: 'Dalam proses', statuses: ['diajukan', 'disetujui', 'dibayar'] },
  { key: 'diajukan', label: 'Menunggu persetujuan', statuses: ['diajukan'] },
  { key: 'disetujui', label: 'Menunggu pembayaran', statuses: ['disetujui'] },
  { key: 'selesai', label: 'Selesai', statuses: ['diterima'] },
  { key: 'semua', label: 'Semua', statuses: [] },
]

export default async function PurchasesPage({ searchParams }: { searchParams: Promise<{ tab?: string; mine?: string }> }) {
  const user = await requirePermission('purchases', 'read')
  const sp = await searchParams
  const perms = user.permissions
  const defaultTab = can(perms, 'purchases', 'approve') ? 'diajukan' : can(perms, 'purchases', 'update') ? 'disetujui' : 'aktif'
  const tab = TABS.find((t) => t.key === (sp.tab ?? defaultTab)) ?? TABS[0]
  const supabase = await createClient()
  let q = supabase.from('purchase_requests').select('id,number,item_name,qty,est_price,paid_amount,method,status,created_at,created_by,decision_note,asset_categories(code,name)')
  if (tab.statuses.length) q = q.in('status', tab.statuses)
  if (sp.mine) q = q.eq('created_by', user.id)
  const [{ data }, cats, counts, who] = await Promise.all([
    q.order('created_at', { ascending: false }).limit(300),
    supabase.from('asset_categories').select('id,code,name,is_active').order('sort_order'),
    supabase.from('purchase_requests').select('status').in('status', ['diajukan', 'disetujui', 'dibayar']),
    staffNames(),
  ])
  const n = (s: string) => (counts.data ?? []).filter((r) => r.status === s).length
  const link = (patch: Record<string, string | undefined>) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries({ tab: tab.key, mine: sp.mine, ...patch })) if (v) p.set(k, v); return `/admin/purchases?${p}` }
  const chip = (active: boolean) => `rounded-full border px-3 py-1 ${active ? 'border-forest bg-forest text-white' : 'border-line bg-white text-forest'}`

  return (
    <>
      <PageHeader title="Pengajuan Pembelian" crumbs={[{ label: 'Pengajuan Pembelian' }]}
        description="Anggota mengajukan → Pimpinan menyetujui atau menolak → Bendahara membayar → barang diterima dan dapat dicatat sebagai aset."
        actions={can(perms, 'purchases', 'create') && <PurchaseDialog categories={(cats.data ?? []) as CategoryOption[]} />} />
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-line bg-white p-4"><p className="text-sm text-ink-soft">Menunggu persetujuan Pimpinan</p><p className="font-display text-3xl text-forest">{n('diajukan')}</p></div>
        <div className="rounded-2xl border border-line bg-white p-4"><p className="text-sm text-ink-soft">Menunggu pembayaran Bendahara</p><p className="font-display text-3xl text-forest">{n('disetujui')}</p></div>
        <div className="rounded-2xl border border-line bg-white p-4"><p className="text-sm text-ink-soft">Menunggu barang diterima</p><p className="font-display text-3xl text-forest">{n('dibayar')}</p></div>
      </div>
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        {TABS.map((t) => <Link key={t.key} href={link({ tab: t.key })} className={chip(tab.key === t.key)}>{t.label}</Link>)}
        <span className="mx-1 w-px bg-line" />
        <Link href={link({ mine: sp.mine ? undefined : '1' })} className={chip(!!sp.mine)}>Pengajuan saya</Link>
      </div>
      {!data?.length ? <EmptyState title="Tidak ada pengajuan" description="Pengajuan pembelian barang tampil di sini." /> : (
        <ul className="space-y-3">
          {data.map((p) => {
            const st = PURCHASE_STATUS[p.status]
            const cat = (Array.isArray(p.asset_categories) ? p.asset_categories[0] : p.asset_categories) as { code: string; name: string } | null
            return (
              <li key={p.id}>
                <Link href={`/admin/purchases/${p.id}`} className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-line bg-white p-5 hover:shadow-soft">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2"><span className="font-mono text-sm font-semibold text-forest">{p.number}</span><Badge variant={st.variant}>{st.label}</Badge></div>
                    <p className="mt-1 font-semibold text-forest">{p.item_name}{p.qty > 1 ? ` × ${p.qty}` : ''}</p>
                    <p className="text-sm text-ink-soft">{[cat ? `${cat.code} · ${cat.name}` : 'Bukan aset', PURCHASE_METHODS[p.method as keyof typeof PURCHASE_METHODS], who(p.created_by), formatDate(p.created_at)].filter(Boolean).join(' · ')}</p>
                    {p.status === 'ditolak' && p.decision_note && <p className="mt-1 text-sm text-red-700">Ditolak: {p.decision_note}</p>}
                  </div>
                  <div className="text-right"><p className="font-display text-2xl text-forest">{rp(p.paid_amount ?? p.est_price)}</p><p className="text-xs text-ink-soft">{p.paid_amount ? 'dibayar' : 'perkiraan'}</p></div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
