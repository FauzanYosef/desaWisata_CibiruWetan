import Link from 'next/link'
import { Lock, Search } from 'lucide-react'
import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { can } from '@/lib/permissions'
import { formatDate, jakartaDay } from '@/lib/utils'
import { PageHeader } from '@/components/admin/page-header'
import { EmptyState } from '@/components/shared/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ARCHIVE_CATEGORIES, daysUntil } from '@/features/office/schema'
import { ArchiveDialog, DeleteArchiveButton, type ArchiveRow } from '@/components/admin/office/records-tools'
import { FileLink } from '@/components/admin/office/file-link'

export default async function ArchivesPage({ searchParams }: { searchParams: Promise<{ cat?: string; q?: string; exp?: string }> }) {
  const user = await requirePermission('archives', 'read')
  const sp = await searchParams
  const today = jakartaDay(new Date())
  const supabase = await createClient()
  let q = supabase.from('document_archives').select('id,doc_number,title,category,issued_date,valid_until,file_path,owner,access,notes').is('deleted_at', null)
  if (sp.cat && sp.cat in ARCHIVE_CATEGORIES) q = q.eq('category', sp.cat)
  if (sp.exp) q = q.not('valid_until', 'is', null).lte('valid_until', new Date(Date.parse(`${today}T00:00:00Z`) + 30 * 86_400_000).toISOString().slice(0, 10))
  const term = (sp.q ?? '').trim().replace(/[%,()]/g, ' ').slice(0, 60)
  if (term) q = q.or(`title.ilike.%${term}%,doc_number.ilike.%${term}%,owner.ilike.%${term}%`)
  const { data } = await q.order('issued_date', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }).limit(500)
  const canUpdate = can(user.permissions, 'archives', 'update'); const canDelete = can(user.permissions, 'archives', 'delete')
  const link = (patch: Record<string, string | undefined>) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries({ cat: sp.cat, q: sp.q, exp: sp.exp, ...patch })) if (v) p.set(k, v); return `/admin/archives?${p}` }
  const chip = (active: boolean) => `rounded-full border px-3 py-1 ${active ? 'border-forest bg-forest text-white' : 'border-line bg-white text-forest'}`

  return (
    <>
      <PageHeader title="Arsip Digital" crumbs={[{ label: 'Arsip Digital' }]} description="SK, AD/ART, legalitas, MoU, SOP, proposal, LPJ, perizinan, dan profil. Dokumen yang hampir habis masa berlakunya ditandai."
        actions={can(user.permissions, 'archives', 'create') && <ArchiveDialog />} />
      <form className="mb-3 flex gap-2" action="/admin/archives">
        {sp.cat && <input type="hidden" name="cat" value={sp.cat} />}
        <div className="relative flex-1"><Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-soft" /><Input name="q" defaultValue={sp.q} placeholder="Cari judul, nomor, pemilik" className="pl-10" aria-label="Cari arsip" /></div>
        <Button type="submit" variant="secondary">Cari</Button>
      </form>
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        <Link href={link({ cat: undefined })} className={chip(!sp.cat)}>Semua</Link>
        {Object.entries(ARCHIVE_CATEGORIES).map(([k, v]) => <Link key={k} href={link({ cat: k })} className={chip(sp.cat === k)}>{v}</Link>)}
        <span className="mx-1 w-px bg-line" />
        <Link href={link({ exp: sp.exp ? undefined : '1' })} className={chip(!!sp.exp)}>Habis ≤ 30 hari</Link>
      </div>
      {!data?.length ? <EmptyState title="Belum ada dokumen" /> : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-line bg-ivory text-xs uppercase tracking-wider text-ink-soft"><tr><th className="px-4 py-3">Dokumen</th><th className="px-4 py-3">Kategori</th><th className="px-4 py-3">Terbit</th><th className="px-4 py-3">Berlaku sampai</th><th className="px-4 py-3" /></tr></thead>
            <tbody className="divide-y divide-line">{data.map((d) => {
              const left = d.valid_until ? daysUntil(d.valid_until, today) : null
              return (
                <tr key={d.id} className="align-top">
                  <td className="px-4 py-3"><p className="flex items-center gap-1.5 font-medium">{d.access === 'terbatas' && <Lock className="size-3.5 text-amber-700" aria-label="Terbatas" />}{d.title}</p>
                    <p className="text-xs text-ink-soft">{[d.doc_number, d.owner].filter(Boolean).join(' · ')}</p><div className="mt-1"><FileLink path={d.file_path} label="Buka berkas" /></div></td>
                  <td className="px-4 py-3">{ARCHIVE_CATEGORIES[d.category as keyof typeof ARCHIVE_CATEGORIES]}</td>
                  <td className="whitespace-nowrap px-4 py-3">{d.issued_date ? formatDate(d.issued_date, { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}</td>
                  <td className="whitespace-nowrap px-4 py-3">{d.valid_until ? <>{formatDate(d.valid_until, { day: 'numeric', month: 'short', year: 'numeric' })}
                    {left !== null && left < 0 && <Badge variant="danger" className="ml-2">Kedaluwarsa</Badge>}{left !== null && left >= 0 && left <= 30 && <Badge variant="review" className="ml-2">{left === 0 ? 'Hari ini' : `H-${left}`}</Badge>}</> : 'Tanpa batas'}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">{canUpdate && <ArchiveDialog doc={d as ArchiveRow} />}{canDelete && <DeleteArchiveButton id={d.id} label={d.title} />}</td>
                </tr>
              )
            })}</tbody>
          </table>
        </div>
      )}
    </>
  )
}
