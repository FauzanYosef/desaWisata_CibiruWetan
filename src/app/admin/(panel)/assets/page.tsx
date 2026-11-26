import Link from 'next/link'
import { Search } from 'lucide-react'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { can } from '@/lib/permissions'
import { PageHeader } from '@/components/admin/page-header'
import { EmptyState } from '@/components/shared/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { rp } from '@/features/finance/schema'
import { ASSET_CONDITIONS } from '@/features/office/schema'
import { AssetDialog, CategoryManager, DisposeAssetButton, type AssetRow, type CategoryOption } from '@/components/admin/office/asset-tools'
import { FileLink } from '@/components/admin/office/file-link'

export default async function AssetsPage({ searchParams }: { searchParams: Promise<{ cat?: string; cond?: string; q?: string; gone?: string }> }) {
  const user = await requirePermission('assets', 'read')
  const sp = await searchParams
  const supabase = await createClient()
  const { data: cats } = await supabase.from('asset_categories').select('id,code,name,is_active').order('sort_order').order('code')
  const categories = (cats ?? []) as CategoryOption[]
  let q = supabase.from('assets').select('id,number,category_id,name,year,acquired_date,acquisition_cost,condition,location,notes,photo_path,status,dispose_reason,purchase_id,purchase_requests!assets_purchase_id_fkey(id,number)')
  q = q.eq('status', sp.gone ? 'dihapuskan' : 'aktif')
  if (sp.cat) q = q.eq('category_id', sp.cat)
  if (sp.cond && sp.cond in ASSET_CONDITIONS) q = q.eq('condition', sp.cond)
  const term = (sp.q ?? '').trim().replace(/[%,()]/g, ' ').slice(0, 60)
  if (term) q = q.or(`name.ilike.%${term}%,number.ilike.%${term}%,location.ilike.%${term}%`)
  const [{ data }, all] = await Promise.all([
    q.order('number').limit(500),
    supabase.from('assets').select('acquisition_cost,condition').eq('status', 'aktif'),
  ])
  const totalValue = (all.data ?? []).reduce((s, a) => s + Number(a.acquisition_cost), 0)
  const damaged = (all.data ?? []).filter((a) => a.condition !== 'baik').length
  const canUpdate = can(user.permissions, 'assets', 'update')
  const canDelete = can(user.permissions, 'assets', 'delete')
  const catName = new Map(categories.map((c) => [c.id, `${c.code} — ${c.name}`]))
  const link = (patch: Record<string, string | undefined>) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries({ cat: sp.cat, cond: sp.cond, q: sp.q, gone: sp.gone, ...patch })) if (v) p.set(k, v); return `/admin/assets?${p}` }
  const chip = (active: boolean) => `rounded-full border px-3 py-1 ${active ? 'border-forest bg-forest text-white' : 'border-line bg-white text-forest'}`

  return (
    <>
      <PageHeader title="Aset" crumbs={[{ label: 'Aset' }]} description="Inventaris barang milik desa wisata. Kode aset dibuat otomatis dari huruf kategori dan nomor urut."
        actions={<div className="flex gap-2">{can(user.permissions, 'numbering', 'update') && <CategoryManager categories={categories} />}{can(user.permissions, 'assets', 'create') && <AssetDialog categories={categories} />}</div>} />
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-line bg-white p-4"><p className="text-sm text-ink-soft">Aset aktif</p><p className="font-display text-3xl text-forest">{all.data?.length ?? 0}</p></div>
        <div className="rounded-2xl border border-line bg-white p-4"><p className="text-sm text-ink-soft">Nilai perolehan</p><p className="font-display text-3xl text-forest">{rp(totalValue)}</p></div>
        <div className="rounded-2xl border border-line bg-white p-4"><p className="text-sm text-ink-soft">Perlu perhatian (rusak/hilang)</p><p className="font-display text-3xl text-forest">{damaged}</p></div>
      </div>
      <form className="mb-3 flex gap-2" action="/admin/assets">
        {sp.cat && <input type="hidden" name="cat" value={sp.cat} />}{sp.cond && <input type="hidden" name="cond" value={sp.cond} />}{sp.gone && <input type="hidden" name="gone" value="1" />}
        <div className="relative flex-1"><Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-soft" /><Input name="q" defaultValue={sp.q} placeholder="Cari kode, nama, lokasi" className="pl-10" aria-label="Cari aset" /></div>
        <Button type="submit" variant="secondary">Cari</Button>
      </form>
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        <Link href={link({ cat: undefined })} className={chip(!sp.cat)}>Semua kategori</Link>
        {categories.map((c) => <Link key={c.id} href={link({ cat: c.id })} className={chip(sp.cat === c.id)}>{c.code} · {c.name}</Link>)}
        <span className="mx-1 w-px bg-line" />
        <Link href={link({ cond: sp.cond === 'rusak_berat' ? undefined : 'rusak_berat' })} className={chip(sp.cond === 'rusak_berat')}>Rusak berat</Link>
        <Link href={link({ gone: sp.gone ? undefined : '1' })} className={chip(!!sp.gone)}>Dihapuskan</Link>
      </div>
      {!data?.length ? <EmptyState title="Belum ada aset" description="Tambahkan aset atau catat dari pengajuan pembelian yang barangnya sudah diterima." /> : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-line bg-ivory text-xs uppercase tracking-wider text-ink-soft"><tr><th className="px-4 py-3">Kode</th><th className="px-4 py-3">Aset</th><th className="px-4 py-3">Tahun</th><th className="px-4 py-3 text-right">Harga perolehan</th><th className="px-4 py-3">Kondisi</th><th className="px-4 py-3">Lokasi</th><th className="px-4 py-3" /></tr></thead>
            <tbody className="divide-y divide-line">{data.map((a) => {
              const cond = ASSET_CONDITIONS[a.condition]
              const pr = (Array.isArray(a.purchase_requests) ? a.purchase_requests[0] : a.purchase_requests) as { id: string; number: string } | null
              return (
                <tr key={a.id} className="align-top">
                  <td className="px-4 py-3 font-mono font-semibold text-forest">{a.number}</td>
                  <td className="px-4 py-3"><p className="font-medium">{a.name}</p><p className="text-xs text-ink-soft">{catName.get(a.category_id)}</p>
                    <div className="mt-1 flex flex-wrap gap-3">{a.photo_path && <FileLink path={a.photo_path} label="Foto" />}{pr && <Link href={`/admin/purchases/${pr.id}`} className="text-xs font-semibold text-leaf hover:underline">Dari {pr.number}</Link>}</div>
                    {a.status === 'dihapuskan' && <p className="mt-1 text-xs text-red-700">Dihapuskan: {a.dispose_reason}</p>}</td>
                  <td className="px-4 py-3">{a.year ?? '—'}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{rp(a.acquisition_cost)}</td>
                  <td className="px-4 py-3"><Badge variant={cond?.variant}>{cond?.label ?? a.condition}</Badge></td>
                  <td className="px-4 py-3">{a.location ?? '—'}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">{a.status === 'aktif' && <>{canUpdate && <AssetDialog asset={{ ...a, acquisition_cost: Number(a.acquisition_cost) } as AssetRow} categories={categories} />}{canDelete && <DisposeAssetButton id={a.id} label={a.number} />}</>}</td>
                </tr>
              )
            })}</tbody>
          </table>
        </div>
      )}
    </>
  )
}
