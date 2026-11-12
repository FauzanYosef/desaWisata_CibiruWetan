import { requirePermission } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { can } from '@/lib/permissions'
import { HOME_SECTIONS } from '@/config/homepage'
import { PageHeader } from '@/components/admin/page-header'
import { HomepageBuilder, type SectionState } from '@/components/admin/homepage-builder'
import { EmptyState } from '@/components/shared/states'
import type { Option } from '@/features/cms/types'

export default async function HomepageAdmin() {
  const user = await requirePermission('homepage', 'read')
  const supabase = await createClient()
  const { data } = await supabase.from('page_sections').select('*, pages!inner(template)').eq('pages.template', 'home').order('sort_order')
  const sections = (data as unknown as SectionState[]) ?? []

  // opsi konten untuk "konten unggulan" — satu query per tabel sumber
  const tables = [...new Set(HOME_SECTIONS.flatMap((s) => (s.source ? [s.source.table] : [])))]
  const byTable: Record<string, Option[]> = {}
  await Promise.all(tables.map(async (t) => {
    const col = HOME_SECTIONS.find((s) => s.source?.table === t)!.source!.labelColumn
    const { data: rows } = await supabase.from(t).select(`id, ${col}`).eq('status', 'published').is('deleted_at', null).order(col).limit(200)
    byTable[t] = ((rows as unknown as Record<string, string>[]) ?? []).map((r) => ({ value: r.id, label: r[col] }))
  }))
  const sources = Object.fromEntries(HOME_SECTIONS.filter((s) => s.source).map((s) => [s.key, byTable[s.source!.table] ?? []]))

  return (
    <>
      <PageHeader title="Homepage Builder" description="Susun beranda: aktifkan/nonaktifkan section, ubah urutan, teks, gambar, CTA, dan pilih konten unggulan." crumbs={[{ label: 'Homepage Builder' }]} />
      {sections.length === 0 ? <EmptyState title="Section belum tersedia" description="Jalankan supabase/seed/001_base.sql untuk membuat section bawaan." />
        : <HomepageBuilder initial={sections} sources={sources} canEdit={can(user.permissions, 'homepage', 'update')} />}
    </>
  )
}
